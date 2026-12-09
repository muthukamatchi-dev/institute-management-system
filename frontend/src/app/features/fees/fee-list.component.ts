import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DataService } from '../../services/data.service';
import { ToastService } from '../../services/toast.service';
import { FeeRecord, Student, Batch } from '../../models';
import { BadgeComponent } from '../../shared/ui/badge.component';
import { ModalComponent } from '../../shared/ui/modal.component';
import { Observable, firstValueFrom } from 'rxjs';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

import { CustomFieldsRendererComponent } from '../../shared/ui/custom-fields-renderer.component';
import { ViewChild } from '@angular/core';
import { ExportHelper } from '../../shared/utils/export-helper';
import { DatePickerComponent } from '../../shared/ui/date-picker.component';
import { BACKEND_URL } from '../../../environments/environment';

import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

@Component({
  selector: 'app-fee-list',
  standalone: true,
  imports: [CommonModule, BadgeComponent, ModalComponent, FormsModule, CustomFieldsRendererComponent, DatePickerComponent],
  templateUrl: './fee-list.component.html',
})
export class FeeListComponent implements OnInit {
  @ViewChild(CustomFieldsRendererComponent) customFieldsRenderer!: CustomFieldsRendererComponent;
  fees: FeeRecord[] = [];
  students: Student[] = [];
  sortColumn = 'regNumber';
  sortDirection: 'asc' | 'desc' = 'desc';
  searchTerm = '';
  statusFilter = 'active'; // Default to active

  isCollectModalOpen = false;
  isReceiptModalOpen = false;
  selectedStudentId = '';
  selectedStudentName = '';
  selectedFeeInfo: FeeRecord | null = null;
  isDetailsModalOpen = false;
  feeHistory: any[] = [];
  reminderData = {
    date: '',
    enabled: false
  };

  // Receipt Preview Modal state
  isReceiptPreviewModalOpen = false;
  receiptPreviewUrl: SafeResourceUrl | null = null;
  receiptPreviewBlobUrl: string = '';
  currentReceiptDoc: any = null;
  currentReceiptFileName: string = '';

  isImportModalOpen = false;
  isGuidanceOpen = false;
  importFile: File | null = null;
  customFields: any[] = [];
  settings: any;
  studentSearchQuery = '';
  showStudentDropdown = false;

  feesMode: 'batchwise' | 'one-to-one' = 'one-to-one';
  selectedBatchId = '';
  fromDate = '';
  toDate = '';
  batches: Batch[] = [];

  // Pagination
  currentPage: number = 1;
  itemsPerPage: number = 10;

  paymentData = {
    studentId: '',
    amount: 0,
    method: 'Cash',
    refNo: '',
    date: new Date().toISOString().split('T')[0]
  };

  constructor(
    protected dataService: DataService,
    protected toastService: ToastService,
    protected sanitizer: DomSanitizer
  ) { }

  ngOnInit() {
    this.loadFees();
    this.dataService.getStudents().subscribe(data => this.students = data);
    this.dataService.getBatches().subscribe(data => this.batches = data);
    this.dataService.getSettings().subscribe(s => this.settings = s);
    this.dataService.getCustomFields('collect_fee').subscribe(fields => {
      this.customFields = fields;
    });
  }

  loadFees() {
    this.dataService.getFees().subscribe(data => this.fees = data);
  }

  sortedFees() {
    let filtered = this.fees.filter(f => {
      // Mode Filter
      if (this.feesMode === 'batchwise' && this.selectedBatchId) {
        if (f.batchId != this.selectedBatchId) return false;
      }

      // Search Filter
      const search = this.searchTerm.toLowerCase();
      const matchesSearch = this.feesMode === 'one-to-one' ?
        ((f.studentName?.toLowerCase() || '').includes(search) ||
          (f.regNumber?.toLowerCase() || '').includes(search)) : true;

      if (!matchesSearch) return false;

      // Date Filter
      if (this.fromDate && f.lastPaymentDate && f.lastPaymentDate < this.fromDate) return false;
      if (this.toDate && f.lastPaymentDate && f.lastPaymentDate > this.toDate) return false;

      // Status Filter
      if (this.statusFilter !== 'all') {
        if (f.studentStatus !== this.statusFilter) return false;
      }

      return true;
    });

    if (this.sortColumn) {
      filtered.sort((a: any, b: any) => {
        let valA = a[this.sortColumn];
        let valB = b[this.sortColumn];

        if (this.sortColumn === 'regNumber' || this.sortColumn === 'studentName' || this.sortColumn === 'courseName') {
          return this.sortDirection === 'asc'
            ? String(valA).localeCompare(String(valB), undefined, { numeric: true, sensitivity: 'base' })
            : String(valB).localeCompare(String(valA), undefined, { numeric: true, sensitivity: 'base' });
        }

        if (valA < valB) return this.sortDirection === 'asc' ? -1 : 1;
        if (valA > valB) return this.sortDirection === 'asc' ? 1 : -1;
        return 0;
      });
    }
    return filtered;
  }

  paginatedFees() {
    const filtered = this.sortedFees();
    const start = (this.currentPage - 1) * this.itemsPerPage;
    return filtered.slice(start, start + this.itemsPerPage);
  }

  totalPages() {
    return Math.ceil(this.sortedFees().length / this.itemsPerPage) || 1;
  }

  nextPage() { if (this.currentPage < this.totalPages()) this.currentPage++; }
  prevPage() { if (this.currentPage > 1) this.currentPage--; }
  getStartCount() { return (this.currentPage - 1) * this.itemsPerPage + 1; }
  getEndCount() { return Math.min(this.currentPage * this.itemsPerPage, this.sortedFees().length); }

  resetDates() {
    this.fromDate = '';
    this.toDate = '';
  }

  sort(column: string) {
    if (this.sortColumn === column) {
      this.sortDirection = this.sortDirection === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortColumn = column;
      this.sortDirection = 'asc';
    }
  }

  getStatusType(status: string): any {
    switch (status) {
      case 'paid': return 'success';
      case 'partially_paid':
      case 'partial': return 'warning';
      case 'pending': return 'danger';
      default: return 'neutral';
    }
  }

  viewDetails(fee: FeeRecord) {
    this.selectedFeeInfo = fee;
    this.isDetailsModalOpen = true;
    if (fee.studentId) {
      this.loadFeeHistory(fee.studentId);
    }

    // Load existing reminder
    this.reminderData = {
      date: (fee as any).reminder_date || '',
      enabled: !!(fee as any).is_reminder_enabled
    };
  }

  loadFeeHistory(studentId: string) {
    this.dataService.getStudentReceipts(studentId).subscribe(history => {
      this.feeHistory = history;
    });
  }

  saveReminder() {
    if (!this.selectedFeeInfo) return;

    const payload = {
      student_id: this.selectedFeeInfo.studentId,
      reminder_date: this.reminderData.date || null,
      is_enabled: this.reminderData.enabled ? 1 : 0
    };

    this.dataService.saveFeeReminder(payload).subscribe({
      next: () => {
        this.toastService.success('Fee reminder updated');
        // Update local object to reflect change without full reload
        if (this.selectedFeeInfo) {
          (this.selectedFeeInfo as any).reminder_date = payload.reminder_date;
          (this.selectedFeeInfo as any).is_reminder_enabled = payload.is_enabled;
        }
      },
      error: () => this.toastService.error('Failed to set reminder')
    });
  }

  viewReceipt(fee: FeeRecord) {
    this.viewDetails(fee);
  }

  deleteReceipt(receipt: any) {
    if (!confirm(`Are you sure you want to delete payment receipt ${receipt.receiptNo} of ₹${receipt.amount}?`)) {
      return;
    }

    this.dataService.deleteReceipt(receipt.id).subscribe({
      next: (res: any) => {
        if (res?.status === 'error') {
          this.toastService.error(res?.message || 'Failed to delete payment');
          return;
        }
        this.toastService.success('Payment deleted successfully!');

        // Reload fees list
        this.loadFees();

        // Reload history for details modal
        if (this.selectedFeeInfo && this.selectedFeeInfo.studentId) {
          this.loadFeeHistory(this.selectedFeeInfo.studentId);
          setTimeout(() => {
            if (this.selectedFeeInfo) {
              const updatedFee = this.fees.find(f => f.studentId === this.selectedFeeInfo?.studentId);
              if (updatedFee) {
                this.selectedFeeInfo = updatedFee;
              }
            }
          }, 300);
        }
      },
      error: (err: any) => {
        const errorMsg = err?.error?.message || err?.message || 'Error deleting payment';
        this.toastService.error(errorMsg);
      }
    });
  }

  getMonthlyPayable(fee: FeeRecord): number {
    if (!fee) return 0;
    if (fee.monthly_amount && fee.monthly_amount > 0) {
      return Number(fee.monthly_amount);
    }
    if (fee.course_fee_flat && fee.course_fee_flat > 0) {
      return Number(fee.course_fee_flat);
    }
    const units = fee.course_units || 1;
    return Math.round(fee.totalAmount / units);
  }

  isMonthlyBilling(fee: FeeRecord): boolean {
    if (!fee || !fee.course_fee_period) return false;
    const p = fee.course_fee_period.toLowerCase();
    return p.includes('month');
  }

  setQuickAmount(multiplier: number) {
    if (!this.selectedFeeInfo) return;
    if (multiplier === -1) {
      this.paymentData.amount = this.selectedFeeInfo.balanceAmount;
    } else {
      const monthlyPayable = this.getMonthlyPayable(this.selectedFeeInfo);
      this.paymentData.amount = Math.min(monthlyPayable * multiplier, this.selectedFeeInfo.balanceAmount);
    }
  }

  getPeriodLabel(fee: FeeRecord | null): string {
    if (!fee || !fee.course_fee_period) return 'Period';
    const p = fee.course_fee_period.toLowerCase().trim();
    if (p.includes('day') || p.includes('daily')) return 'Day';
    if (p.includes('week') || p.includes('weekly')) return 'Week';
    if (p.includes('month') || p.includes('monthly')) return 'Month';
    if (p.includes('year') || p.includes('yearly')) return 'Year';
    return 'Period';
  }

  setQuickAmountToPayable() {
    if (!this.selectedFeeInfo) return;
    this.paymentData.amount = this.selectedFeeInfo.this_period_payable !== undefined
      ? this.selectedFeeInfo.this_period_payable
      : this.selectedFeeInfo.balanceAmount;
  }

  openCollectModal(fee?: FeeRecord) {
    if (fee) {
      this.selectedFeeInfo = fee;
      const defaultAmount = fee.this_period_payable !== undefined
        ? fee.this_period_payable
        : fee.balanceAmount;

      this.paymentData = {
        studentId: fee.studentId,
        amount: defaultAmount,
        method: 'Cash',
        refNo: '',
        date: new Date().toISOString().split('T')[0]
      };
      this.selectedStudentName = fee.studentName || '';
    } else {
      this.selectedFeeInfo = null;
      this.paymentData = {
        studentId: '',
        amount: 0,
        method: 'Cash',
        refNo: '',
        date: new Date().toISOString().split('T')[0]
      };
      this.selectedStudentId = '';
      this.selectedStudentName = '';
      this.studentSearchQuery = '';
    }
    this.isCollectModalOpen = true;
  }

  get filteredStudentOptions() {
    if (!this.studentSearchQuery) return this.students;
    const q = this.studentSearchQuery.toLowerCase();
    return this.students.filter(s =>
      (s.name?.toLowerCase() || '').includes(q) ||
      (s.regNumber?.toLowerCase() || '').includes(q) ||
      (s.batchName?.toLowerCase() || '').includes(q)
    );
  }

  selectStudent(student: Student) {
    this.selectedStudentId = student.id;
    this.selectedStudentName = student.name;
    const regPart = student.regNumber ? student.regNumber + ' - ' : '';
    const namePart = student.name;
    const batchPart = student.batchName ? ' - ' + student.batchName : '';
    this.studentSearchQuery = `${regPart}${namePart}${batchPart}`;
    this.showStudentDropdown = false;

    // Auto-update balance info
    const feeInfo = this.fees.find(f => f.studentId === student.id);
    if (feeInfo) {
      this.selectedFeeInfo = feeInfo;
      this.paymentData.amount = feeInfo.this_period_payable !== undefined
        ? feeInfo.this_period_payable
        : feeInfo.balanceAmount;
    } else {
      this.selectedFeeInfo = null;
      this.paymentData.amount = 0;
    }
  }

  savePayment() {
    if (this.customFieldsRenderer && !this.customFieldsRenderer.isValid()) {
      this.toastService.warning('Please fill all required custom fields.');
      return;
    }

    const finalData: any = {
      ...this.paymentData,
      studentId: this.paymentData.studentId || this.selectedStudentId
    };

    if (!finalData.studentId || finalData.amount <= 0) return;

    if (this.selectedFeeInfo && finalData.amount > this.selectedFeeInfo.balanceAmount) {
      this.toastService.error(`Payment amount (${finalData.amount}) cannot exceed balance amount (${this.selectedFeeInfo.balanceAmount})`);
      return;
    }

    // Merge custom fields
    if (this.customFieldsRenderer) {
      finalData.custom_fields = this.customFieldsRenderer.getValues();
    }

    this.dataService.collectFee(finalData).subscribe({
      next: (res: any) => {
        if (res?.status === 'error') {
          this.toastService.error(res?.message || 'Failed to collect payment');
          return;
        }
        this.loadFees();
        this.isCollectModalOpen = false;
        this.toastService.success('Payment collected successfully!');
      },
      error: (err: any) => {
        const errorMsg = err?.error?.message || err?.message || 'Error collecting payment';
        this.toastService.error(errorMsg);
      }
    });
  }

  viewHistory() {
    this.toastService.info('Payment History feature coming soon!');
  }

  // --- Import / Export ---
  exportToExcel() {
    const rawData = this.sortedFees().map(f => ({
      'Student Name': f.studentName,
      'Course': f.courseName,
      'Total Fees': f.totalAmount,
      'Paid Amount': f.paidAmount,
      'Balance': f.balanceAmount,
      'Last Payment': f.lastPaymentDate,
      'Status': f.status
    }));

    const ws = ExportHelper.addExcelHeader(rawData, this.settings, 'FEE COLLECTION REPORT');
    const wb: XLSX.WorkBook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'FeeRegister');
    XLSX.writeFile(wb, 'Fee_List.xlsx');
  }

  async exportToPDF() {
    const doc = new jsPDF() as any;
    const data = this.sortedFees().map(f => [
      String(f.studentName || ''),
      String(f.totalAmount || 0),
      String(f.paidAmount || 0),
      String(f.balanceAmount || 0),
      String(f.status || '')
    ]);

    const startY = await ExportHelper.addPDFHeader(doc, this.settings, 'FEE COLLECTION REPORT');

    autoTable(doc, {
      startY: startY,
      head: [['Student', 'Total (₹)', 'Paid (₹)', 'Balance (₹)', 'Status']],
      body: data,
      theme: 'grid',
      headStyles: { fillColor: [16, 185, 129] } // Emerald-600 for finance
    });

    doc.save('Fee_Records.pdf');
  }

  triggerImport() {
    this.isImportModalOpen = true;
    this.importFile = null;
  }

  onFileChange(event: any) {
    this.importFile = event.target.files[0];
  }

  async processImport() {
    if (!this.importFile) {
      this.toastService.warning('Please select a file first.');
      return;
    }

    const reader = new FileReader();
    reader.onload = async (e: any) => {
      const bstr = e.target.result;
      const wb = XLSX.read(bstr, { type: 'binary' });
      const wsname = wb.SheetNames[0];
      const ws = wb.Sheets[wsname];
      const data: any[] = XLSX.utils.sheet_to_json(ws);

      if (data.length === 0) {
        this.toastService.warning('The uploaded file is empty.');
        return;
      }

      if (confirm(`Detected ${data.length} payment records. Proceed with sequential processing?`)) {
        let imported = 0;
        for (const row of data) {
          const payment = {
            studentId: row['Student ID'] || row['student_id'] || '',
            amount: Number(row['Amount'] || row['amount'] || 0),
            method: row['Method'] || row['method'] || 'Cash',
            refNo: row['Reference'] || row['ref_no'] || ''
          };

          // Map Custom Fields
          const customValues: any = {};
          this.customFields.forEach(cf => {
            if (row[cf.label] !== undefined) {
              customValues[cf.id] = row[cf.label];
            }
          });
          if (Object.keys(customValues).length > 0) {
            (payment as any).custom_fields = customValues;
          }

          if (payment.studentId && payment.amount > 0) {
            try {
              await firstValueFrom(this.dataService.collectFee(payment));
              imported++;
            } catch (err) {
              console.error('Failed to import payment:', payment.studentId, err);
            }
          }
        }
        this.loadFees();
        this.isImportModalOpen = false;
        if (imported > 0) {
          this.toastService.success(`${imported} payment records processed.`);
        } else {
          this.toastService.error('No payment records were processed.');
        }
      }
    };
    reader.readAsBinaryString(this.importFile);
  }

  toggleGuidance() {
    this.isGuidanceOpen = !this.isGuidanceOpen;
  }

  // --- Fee Receipt PDF Generation & Preview ---
  openPreviewInNewTab() {
    if (this.receiptPreviewBlobUrl) {
      window.open(this.receiptPreviewBlobUrl, '_blank');
    }
  }

  downloadCurrentReceipt() {
    if (this.currentReceiptDoc && this.currentReceiptFileName) {
      this.currentReceiptDoc.save(this.currentReceiptFileName);
      this.toastService.success('Fee receipt downloaded successfully.');
    }
  }

  closeReceiptPreviewModal() {
    this.isReceiptPreviewModalOpen = false;
    if (this.receiptPreviewBlobUrl) {
      URL.revokeObjectURL(this.receiptPreviewBlobUrl);
      this.receiptPreviewBlobUrl = '';
    }
    this.receiptPreviewUrl = null;
    this.currentReceiptDoc = null;
  }

  previewFeeReceipt(fee: FeeRecord, event?: Event) {
    if (event) event.stopPropagation();
    this.handleFeeRecordReceipt(fee, 'preview');
  }

  downloadFeeReceipt(fee: FeeRecord, event?: Event) {
    if (event) event.stopPropagation();
    this.handleFeeRecordReceipt(fee, 'download');
  }

  private handleFeeRecordReceipt(fee: FeeRecord, mode: 'preview' | 'download') {
    this.selectedFeeInfo = fee;
    this.dataService.getStudentReceipts(fee.studentId).subscribe({
      next: (receipts) => {
        this.feeHistory = receipts;
        if (receipts && receipts.length > 0) {
          // Use latest receipt
          this.generateReceiptPDF(receipts[0], mode, fee);
        } else {
          // Fallback if no individual receipts exist yet
          const pseudo = {
            receiptNo: 'REC-' + (fee.regNumber || fee.studentId),
            amount: fee.paidAmount,
            date: fee.lastPaymentDate || new Date().toISOString().split('T')[0],
            method: fee.paymentMethod || 'Cash',
            refNo: fee.refNo || '-'
          };
          this.generateReceiptPDF(pseudo, mode, fee);
        }
      },
      error: () => {
        const pseudo = {
          receiptNo: 'REC-' + (fee.regNumber || fee.studentId),
          amount: fee.paidAmount,
          date: fee.lastPaymentDate || new Date().toISOString().split('T')[0],
          method: fee.paymentMethod || 'Cash',
          refNo: fee.refNo || '-'
        };
        this.generateReceiptPDF(pseudo, mode, fee);
      }
    });
  }

  async generateReceiptPDF(receipt: any, mode: 'download' | 'preview' = 'download', feeOverride?: FeeRecord) {
    const fee = feeOverride || this.selectedFeeInfo;
    if (!fee) {
      this.toastService.warning('No fee record selected for receipt generation.');
      return;
    }

    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' }) as any;
    const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
    const pageHeight = doc.internal.pageSize.getHeight(); // 297mm
    const margin = 14;
    const contentWidth = pageWidth - margin * 2; // 182mm

    // Add Institutional Branding Header with logo and company header (matches standard format)
    const startY = await ExportHelper.addPDFHeader(doc, this.settings, 'FEE PAYMENT RECEIPT');

    let y = startY;

    // Look up student details if available
    const student = this.students?.find(s => String(s.id) === String(fee.studentId));

    const receiptNo = receipt.receiptNo || receipt.receipt_no || ('REC-' + (fee.regNumber || '001'));
    const paymentDate = receipt.date || receipt.payment_date || fee.lastPaymentDate || new Date().toISOString().split('T')[0];
    const paymentMethod = receipt.method || receipt.payment_method || fee.paymentMethod || 'Cash';
    const refNo = receipt.refNo || receipt.ref_no || fee.refNo || 'N/A';
    const amount = Number(receipt.amount || receipt.amount_paid || fee.paidAmount || 0);

    // ── Outer Framing Border ──
    doc.setDrawColor(226, 232, 240); // slate-200
    doc.setLineWidth(0.4);
    doc.roundedRect(margin - 4, 10, contentWidth + 8, pageHeight - 20, 3, 3);

    // ── Metadata Bar: Receipt No, Date, Status Badge ──
    doc.setFillColor(248, 250, 252); // slate-50
    doc.roundedRect(margin, y, contentWidth, 11, 2, 2, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, y, contentWidth, 11, 2, 2, 'S');

    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(30, 41, 59); // slate-800
    doc.text(`RECEIPT NO: ${receiptNo}`, margin + 5, y + 7.5);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139); // slate-500
    doc.text(`Payment Date: ${paymentDate}`, pageWidth / 2, y + 7.5, { align: 'center' });

    // Status Pill
    doc.setFillColor(16, 185, 129); // emerald-500
    doc.roundedRect(pageWidth - margin - 26, y + 2.2, 22, 6.5, 1.5, 1.5, 'F');
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(255, 255, 255);
    doc.text('PAID', pageWidth - margin - 15, y + 6.7, { align: 'center' });

    y += 16;

    // ── Student & Course Information Card ──
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(margin, y, contentWidth, 32, 2, 2, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, y, contentWidth, 32, 2, 2, 'S');

    const col1X = margin + 6;
    const col2X = pageWidth / 2 + 4;
    let cardY = y + 6.5;

    // Row 1
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(148, 163, 184); // slate-400
    doc.text('STUDENT NAME', col1X, cardY);
    doc.text('COURSE / PROGRAM', col2X, cardY);

    cardY += 4.5;
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42); // slate-900
    doc.text(fee.studentName || student?.name || 'N/A', col1X, cardY);
    doc.text(fee.courseName || student?.courseName || 'N/A', col2X, cardY);

    cardY += 8.5;
    // Row 2
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(148, 163, 184);
    doc.text('REGISTRATION NUMBER', col1X, cardY);
    doc.text('BATCH / SCHEDULE', col2X, cardY);

    cardY += 4.5;
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(fee.regNumber || student?.regNumber || 'N/A', col1X, cardY);
    const batchInfo = [fee.batchName || student?.batchName, student?.timing].filter(Boolean).join(' • ') || 'N/A';
    doc.text(batchInfo, col2X, cardY);

    y += 37;

    // ── Payment Particulars Table ──
    autoTable(doc, {
      startY: y,
      head: [['SL', 'PARTICULARS / DESCRIPTION', 'PAYMENT MODE', 'REF / TXN NO', 'AMOUNT (INR)']],
      body: [
        [
          '1',
          'Course / Tuition Fee Installment Payment',
          paymentMethod,
          refNo,
          `Rs. ${amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
        ]
      ],
      foot: [
        [
          '',
          'TOTAL AMOUNT RECEIVED IN THIS RECEIPT',
          '',
          '',
          `Rs. ${amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
        ]
      ],
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 8.5,
        cellPadding: 3.5,
        lineColor: [226, 232, 240],
        lineWidth: 0.3,
        textColor: [51, 65, 85]
      },
      headStyles: {
        fillColor: [59, 130, 246], // Primary blue matching header
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8.5
      },
      footStyles: {
        fillColor: [241, 245, 249], // slate-100
        textColor: [15, 23, 42],
        fontStyle: 'bold',
        fontSize: 9
      },
      columnStyles: {
        0: { cellWidth: 12, halign: 'center' },
        1: { cellWidth: 70 },
        2: { cellWidth: 32, halign: 'center' },
        3: { cellWidth: 34, halign: 'center' },
        4: { cellWidth: 34, halign: 'right', fontStyle: 'bold' }
      },
      margin: { left: margin, right: margin }
    });

    y = (doc as any).lastAutoTable.finalY + 7;

    // ── Student Fee Ledger / Account Balance Box ──
    doc.setFillColor(240, 253, 244); // emerald-50
    doc.roundedRect(margin, y, contentWidth, 30, 2, 2, 'F');
    doc.setDrawColor(187, 247, 208); // emerald-200
    doc.roundedRect(margin, y, contentWidth, 30, 2, 2, 'S');

    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(21, 128, 61); // emerald-700
    doc.text('FEE ACCOUNT SUMMARY & BALANCE STATEMENT', margin + 5, y + 6.5);

    // 4 metric columns inside ledger box
    const sumColWidth = contentWidth / 4;
    const sumRowY = y + 14.5;

    // Col 1: Total Fees
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text('TOTAL COURSE FEE', margin + 5, sumRowY);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(`Rs. ${(fee.totalAmount || 0).toLocaleString('en-IN')}`, margin + 5, sumRowY + 6.5);

    // Col 2: Total Paid to Date
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text('TOTAL PAID TO DATE', margin + sumColWidth + 2, sumRowY);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(16, 185, 129);
    doc.text(`Rs. ${(fee.paidAmount || 0).toLocaleString('en-IN')}`, margin + sumColWidth + 2, sumRowY + 6.5);

    // Col 3: Balance Due
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text('BALANCE DUE', margin + sumColWidth * 2 + 2, sumRowY);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    const isOverdue = (fee.balanceAmount || 0) > 0;
    doc.setTextColor(isOverdue ? 225 : 16, isOverdue ? 29 : 185, isOverdue ? 72 : 129);
    doc.text(`Rs. ${(fee.balanceAmount || 0).toLocaleString('en-IN')}`, margin + sumColWidth * 2 + 2, sumRowY + 6.5);

    // Col 4: Account Status
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text('ACCOUNT STATUS', margin + sumColWidth * 3 + 2, sumRowY);
    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(fee.balanceAmount <= 0 ? 16 : 217, fee.balanceAmount <= 0 ? 185 : 119, fee.balanceAmount <= 0 ? 129 : 6);
    doc.text(fee.balanceAmount <= 0 ? 'FULLY PAID' : 'PARTIALLY PAID', margin + sumColWidth * 3 + 2, sumRowY + 6.5);

    y += 35;

    // ── Amount in Words ──
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(margin, y, contentWidth, 12, 2, 2, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, y, contentWidth, 12, 2, 2, 'S');

    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(71, 85, 105);
    doc.text('Amount in Words:', margin + 4, y + 5);
    doc.setFont('helvetica', 'italic');
    doc.setTextColor(15, 23, 42);
    doc.text(this.numberToWords(amount), margin + 35, y + 5);

    y += 16;

    // ── Terms & Conditions ──
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(100, 116, 139);
    doc.text('TERMS & CONDITIONS:', margin, y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.text('1. Fees once paid are strictly non-refundable and non-transferable under any circumstances.', margin, y + 4.5);
    doc.text('2. This official receipt is valid subject to realization of cheque / digital bank transactions.', margin, y + 8.5);
    doc.text('3. Please preserve this receipt for future reference, test entry, and certificate issuance.', margin, y + 12.5);

    // ── Signatures ──
    const sigY = pageHeight - 38;
    const sigWidth = 52;

    doc.setDrawColor(148, 163, 184);
    doc.setLineWidth(0.4);

    // Left Signature: Student / Parent
    doc.line(margin + 5, sigY, margin + 5 + sigWidth, sigY);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(71, 85, 105);
    doc.text('Student / Parent Signature', margin + 5 + sigWidth / 2, sigY + 5, { align: 'center' });

    // Right Signature: Authorized Signatory
    const rightSigX = pageWidth - margin - 5 - sigWidth;
    doc.line(rightSigX, sigY, rightSigX + sigWidth, sigY);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(71, 85, 105);
    doc.text('Authorized Signatory', rightSigX + sigWidth / 2, sigY + 5, { align: 'center' });
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184);
    doc.text(this.settings?.institute_name || 'Accounts Department', rightSigX + sigWidth / 2, sigY + 9, { align: 'center' });

    // ── Footer ──
    const footerY = pageHeight - 16;
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(margin, footerY - 2, pageWidth - margin, footerY - 2);

    doc.setFontSize(7);
    doc.setFont('helvetica', 'italic');
    doc.setTextColor(148, 163, 184);
    doc.text('This is a computer-generated official receipt • LearnNexa Institute Management System', pageWidth / 2, footerY + 2, { align: 'center' });
    doc.text(`Generated on: ${new Date().toLocaleString()}`, pageWidth / 2, footerY + 5.5, { align: 'center' });

    const safeStudentName = (fee.studentName || 'Student').replace(/[^a-zA-Z0-9_-]/g, '_');
    const fileName = `Fee_Receipt_${receiptNo}_${safeStudentName}.pdf`;

    if (mode === 'preview') {
      const pdfBlob = doc.output('blob');
      const blobUrl = URL.createObjectURL(pdfBlob);
      this.receiptPreviewUrl = this.sanitizer.bypassSecurityTrustResourceUrl(blobUrl);
      this.receiptPreviewBlobUrl = blobUrl;
      this.currentReceiptDoc = doc;
      this.currentReceiptFileName = fileName;
      this.isReceiptPreviewModalOpen = true;
    } else {
      doc.save(fileName);
      this.toastService.success(`Receipt ${receiptNo} downloaded.`);
    }
  }

  private numberToWords(num: number): string {
    if (num === 0) return 'Zero Rupees Only';

    const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
      'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

    const convertGroup = (n: number): string => {
      if (n === 0) return '';
      if (n < 20) return ones[n];
      if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 ? ' ' + ones[n % 10] : '');
      return ones[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' and ' + convertGroup(n % 100) : '');
    };

    const absNum = Math.abs(Math.floor(num));
    let result = '';

    if (absNum >= 10000000) {
      result += convertGroup(Math.floor(absNum / 10000000)) + ' Crore ';
    }
    const lakhs = Math.floor((absNum % 10000000) / 100000);
    if (lakhs) {
      result += convertGroup(lakhs) + ' Lakh ';
    }
    const thousands = Math.floor((absNum % 100000) / 1000);
    if (thousands) {
      result += convertGroup(thousands) + ' Thousand ';
    }
    const remainder = absNum % 1000;
    if (remainder) {
      result += convertGroup(remainder);
    }

    return result.trim() + ' Rupees Only';
  }
}

