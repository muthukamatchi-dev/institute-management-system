import { Component, OnInit, OnDestroy, AfterViewInit, ViewChild, ElementRef } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DataService } from '../../services/data.service';
import { BranchContextService } from '../../services/branch-context.service';
import { forkJoin, Subscription } from 'rxjs';
import jsPDF from 'jspdf';
import { ToastService } from '../../services/toast.service';
import 'jspdf-autotable';
import * as XLSX from 'xlsx';
import Chart from 'chart.js/auto';

import { SearchableSelectComponent } from '../../shared/ui/searchable-select.component';
import { ExportHelper } from '../../shared/utils/export-helper';
import { BrandingHeaderComponent } from '../../shared/ui/branding-header.component';
import { DatePickerComponent } from '../../shared/ui/date-picker.component';

export interface ReportItem {
  id: string;
  title: string;
  description: string;
  icon: string;
  category: 'Student' | 'Financial' | 'Attendance' | 'Academic' | 'Courses & Batches' | 'Faculty & Timetable' | 'Executive & Branches';
  badge?: string;
}

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [CommonModule, FormsModule, SearchableSelectComponent, DatePickerComponent, BrandingHeaderComponent],
  templateUrl: 'reports.component.html',
  styles: [`
    .fade-in {
      animation: fadeIn 0.35s cubic-bezier(0.16, 1, 0.3, 1);
    }
    @keyframes fadeIn {
      from { opacity: 0; transform: translateY(8px); }
      to { opacity: 1; transform: translateY(0); }
    }
    .shadow-soft {
      box-shadow: 0 10px 40px -10px rgba(0,0,0,0.06);
    }
    @media print {
      body * {
        visibility: hidden;
      }
      #printable-report-area, #printable-report-area * {
        visibility: visible;
      }
      #printable-report-area {
        position: absolute;
        left: 0;
        top: 0;
        width: 100%;
        padding: 0;
        margin: 0;
      }
      .no-print {
        display: none !important;
      }
    }
  `]
})
export class ReportsComponent implements OnInit, OnDestroy {
  @ViewChild('reportCanvas') reportCanvas?: ElementRef<HTMLCanvasElement>;
  private chartInstance: any = null;

  categories: ReportItem['category'][] = [
    'Student',
    'Financial',
    'Attendance',
    'Academic',
    'Courses & Batches',
    'Faculty & Timetable',
    'Executive & Branches'
  ];

  reports: ReportItem[] = [
    // 1. Student Reports
    { id: 'student-master', title: 'Student Master Directory', description: 'Comprehensive student directory with full contacts, courses & status.', icon: '👨‍🎓', category: 'Student', badge: 'Essential' },
    { id: 'student-admissions', title: 'New Admissions & Growth', description: 'Registration velocity and enrollment trends across time.', icon: '📈', category: 'Student' },
    { id: 'student-defaulters', title: 'Fee Defaulters & Overdue Dues', description: 'Actionable list of students with pending balances and overdue days.', icon: '⚠️', category: 'Student', badge: 'Actionable' },
    { id: 'student-demographics', title: 'Student Demographics & Map', description: 'Geographic, gender, and background distribution of students.', icon: '🗺️', category: 'Student' },

    // 2. Financial Reports
    { id: 'fees-collection', title: 'Fee Collection Register', description: 'Detailed receipt ledger with payment mode share (Cash, UPI, Card).', icon: '💳', category: 'Financial', badge: 'Live' },
    { id: 'fees-realization', title: 'Course Fee Realization', description: 'Expected fees vs collected vs outstanding by course & batch.', icon: '🎯', category: 'Financial' },
    { id: 'profit-loss', title: 'Profit & Loss Statement', description: 'Total revenue receipts versus operational expenses and net margins.', icon: '💰', category: 'Financial' },
    { id: 'expenses', title: 'Operational Expenses Register', description: 'Categorized breakdown of institute expenditures and vouchers.', icon: '💸', category: 'Financial' },

    // 3. Attendance Reports
    { id: 'attendance-summary', title: 'Student Attendance Summary', description: 'Longitudinal session presence, absence counts, and percentages.', icon: '📊', category: 'Attendance', badge: 'Core' },
    { id: 'daily-attendance', title: 'Daily Attendance & Absentees', description: 'Daily roll-call calling list with parent mobile numbers.', icon: '📋', category: 'Attendance', badge: 'Calling' },
    { id: 'low-attendance', title: 'Low Attendance Defaulters (<75%)', description: 'Early-warning radar for students falling below minimum presence.', icon: '🚨', category: 'Attendance', badge: 'Warning' },
    { id: 'batch-attendance', title: 'Batch Attendance Comparison', description: 'Compare attendance discipline and average presence across batches.', icon: '🏫', category: 'Attendance' },
    { id: 'staff-attendance', title: 'Staff Attendance & Punch Register', description: 'Faculty check-in/out logs, work hours, and punch records.', icon: '⏱️', category: 'Attendance' },

    // 4. Academic Reports
    { id: 'exam-results', title: 'Exam Results Master Register', description: 'Unified assessment scores from both online tests and classroom marks.', icon: '📝', category: 'Academic', badge: 'Exams' },
    { id: 'student-rankings', title: 'Merit & Toppers Rank List', description: 'Top performing students ranked by aggregate test scores.', icon: '🏆', category: 'Academic' },
    { id: 'batch-performance', title: 'Batch Academic Progress', description: 'Average test performance, pass percentage, and evaluation progress.', icon: '🎯', category: 'Academic' },

    // 5. Course & Batch Reports
    { id: 'course-index', title: 'Course Performance & Revenue', description: 'Course popularity, total enrollments, and revenue generated.', icon: '💎', category: 'Courses & Batches' },
    { id: 'batch-roster', title: 'Batch Capacity & Active Roster', description: 'Active student roster, timings, and instructor assignments per batch.', icon: '👥', category: 'Courses & Batches' },

    // 6. Faculty & Timetable Reports
    { id: 'faculty-workload', title: 'Faculty Workload & Performance', description: 'Lectures conducted, batches assigned, and exams created by faculty.', icon: '🧑‍🏫', category: 'Faculty & Timetable' },
    { id: 'schedule-log', title: 'Timetable Conduction Log', description: 'Timetable compliance log of scheduled vs conducted classes.', icon: '🗓️', category: 'Faculty & Timetable' },

    // 7. Executive & Branches
    { id: 'branch-compare', title: 'Multi-Branch Intelligence', description: 'Side-by-side comparison of revenue, strength, and attendance.', icon: '🏢', category: 'Executive & Branches', badge: 'Multi-Branch' },
    { id: 'executive-snapshot', title: 'Executive 360° KPI Snapshot', description: 'High-level executive dashboard with key KPIs and insights.', icon: '👑', category: 'Executive & Branches', badge: 'Executive' },
    { id: 'system-logs', title: 'System Audit Trail', description: 'System-wide administrative actions and operational audit events.', icon: '🛡️', category: 'Executive & Branches' }
  ];

  catalogSearch: string = '';
  activeCategory: string = 'All';
  activeReport: string | null = null;
  isLoading: boolean = false;

  timeframe: 'today' | 'yesterday' | 'week' | 'last_week' | 'month' | 'last_month' | 'quarter' | 'last_6_months' | 'year' | 'academic_year' | 'all_time' | 'custom' = 'month';
  customStartDate: string = '';
  customEndDate: string = '';
  selectedBranchId: any = 'all';
  selectedCourseId: any = 'all';
  selectedBatchId: any = 'all';
  selectedStatus: string = 'all';
  selectedGender: string = 'all';
  selectedPaymentMethod: string = 'all';
  attendanceThreshold: number = 75;
  selectedDate: string = new Date().toISOString().split('T')[0];
  tableSearch: string = '';

  // Pagination & Sorting
  currentPage: number = 1;
  pageSize: number = 15;
  sortColumn: string = '';
  sortAscending: boolean = true;

  // Data Store
  reportItems: any[] = [];
  reportSummary: any = {};
  growthInsight: string = '+12%';
  growthPeriod: string = 'this month';

  // Global Context / Options
  batches: any[] = [];
  courses: any[] = [];
  allStudents: any[] = [];
  activeBranches: any[] = [];
  isMultiBranchEnabled: boolean = false;
  settings: any = null;

  courseOptions: { id: string | number; name: string }[] = [{ id: 'all', name: 'All Courses' }];
  batchOptions: { id: string | number; name: string }[] = [{ id: 'all', name: 'All Batches' }];

  constructor(
    protected dataService: DataService,
    protected route: ActivatedRoute,
    protected router: Router,
    protected toastService: ToastService,
    protected branchContextService: BranchContextService
  ) { }

  ngOnInit() {
    this.branchContextService.setHeaderHidden(true);
    this.branchContextService.isEnabled$.subscribe(e => this.isMultiBranchEnabled = e);
    this.branchContextService.branches$.subscribe(b => this.activeBranches = b);

    // Initial load of master entities
    forkJoin({
      batches: this.dataService.getBatches(),
      courses: this.dataService.getCourses(),
      students: this.dataService.getStudents(),
      settings: this.dataService.getSettings(),
      stats: this.dataService.getStats()
    }).subscribe({
      next: ({ batches, courses, students, settings, stats }) => {
        this.batches = batches || [];
        this.courses = courses || [];
        this.allStudents = students || [];
        this.settings = settings;

        this.courseOptions = [
          { id: 'all', name: 'All Courses' },
          ...this.courses.map(c => ({ id: c.id, name: c.name }))
        ];

        this.updateBatchOptions();

        if (stats && (stats as any).growthInsight) {
          const parts = (stats as any).growthInsight.split(' ');
          this.growthInsight = parts[0] || '+12%';
          this.growthPeriod = parts.slice(1).join(' ') || 'this month';
        }

        // Handle deep-link query parameter
        this.route.queryParams.subscribe(params => {
          if (params['report']) {
            const reportId = params['report'].replace(' ', '-');
            this.openReportById(reportId);
          }
        });
      },
      error: () => this.toastService.error('Failed to load institute metadata.')
    });
  }

  ngOnDestroy() {
    this.branchContextService.setHeaderHidden(false);
    this.destroyChart();
  }

  updateBatchOptions() {
    if (this.selectedCourseId === 'all') {
      this.batchOptions = [
        { id: 'all', name: 'All Batches' },
        ...this.batches.map(b => ({ id: b.id, name: b.batchName || b.name }))
      ];
    } else {
      const filtered = this.batches.filter(b => String(b.courseId) === String(this.selectedCourseId));
      this.batchOptions = [
        { id: 'all', name: 'All Batches' },
        ...filtered.map(b => ({ id: b.id, name: b.batchName || b.name }))
      ];
    }
  }

  onCourseChange() {
    this.updateBatchOptions();
    this.selectedBatchId = 'all';
    this.loadCurrentReport();
  }

  onBranchFilterChange() {
    this.loadCurrentReport();
  }

  // Filter Catalog
  getFilteredCatalog(): ReportItem[] {
    return this.reports.filter(r => {
      const matchesCategory = this.activeCategory === 'All' || r.category === this.activeCategory;
      const matchesSearch = !this.catalogSearch.trim() ||
        r.title.toLowerCase().includes(this.catalogSearch.toLowerCase()) ||
        r.description.toLowerCase().includes(this.catalogSearch.toLowerCase()) ||
        r.category.toLowerCase().includes(this.catalogSearch.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }

  openReport(report: ReportItem) {
    this.openReportById(report.id);
  }

  openReportById(id: string) {
    const item = this.reports.find(r => r.id === id);
    if (!item) return;
    this.activeReport = item.id;
    this.currentPage = 1;
    this.tableSearch = '';
    if (['student-admissions', 'course-index', 'profit-loss', 'fees-realization'].includes(id)) {
      if (this.timeframe === 'month') {
        this.timeframe = 'academic_year';
      }
    }
    this.loadCurrentReport();
  }

  closeReport() {
    this.activeReport = null;
    this.reportItems = [];
    this.reportSummary = {};
    this.destroyChart();
  }

  getActiveReportData(): ReportItem | undefined {
    return this.reports.find(r => r.id === this.activeReport);
  }

  buildFilterPayload(): any {
    const rangeMap: Record<string, string> = {
      'today': 'today',
      'yesterday': 'yesterday',
      'week': 'this_week',
      'last_week': 'last_week',
      'month': 'this_month',
      'last_month': 'last_month',
      'quarter': 'this_quarter',
      'last_6_months': 'last_6_months',
      'year': 'this_year',
      'academic_year': 'this_fiscal_year',
      'all_time': 'all_time',
      'custom': 'custom'
    };
    const mappedRange = rangeMap[this.timeframe] || this.timeframe;

    return {
      range: mappedRange,
      from: this.customStartDate,
      to: this.customEndDate,
      date_from: this.customStartDate,
      date_to: this.customEndDate,
      branch_id: this.selectedBranchId,
      course_id: this.selectedCourseId,
      batch_id: this.selectedBatchId,
      status: this.selectedStatus,
      gender: this.selectedGender,
      payment_method: this.selectedPaymentMethod,
      threshold: this.attendanceThreshold,
      date: this.selectedDate,
      search: this.tableSearch
    };
  }

  loadCurrentReport() {
    if (!this.activeReport) return;
    this.isLoading = true;
    const filters = this.buildFilterPayload();

    switch (this.activeReport) {
      // 1. Student Reports
      case 'student-master':
        this.dataService.getStudentMasterReport(filters).subscribe({
          next: (res) => { this.handleReportResponse(res); this.renderChartStudentMaster(); },
          error: () => this.handleReportError()
        });
        break;
      case 'student-admissions':
        this.dataService.getStudentAdmissionsReport(filters).subscribe({
          next: (res) => { this.handleReportResponse(res); this.renderChartAdmissions(); },
          error: () => this.handleReportError()
        });
        break;
      case 'student-defaulters':
        this.dataService.getFeeDefaultersReport(filters).subscribe({
          next: (res) => { this.handleReportResponse(res); this.renderChartDefaulters(); },
          error: () => this.handleReportError()
        });
        break;
      case 'student-demographics':
        this.dataService.getStudentMap(filters).subscribe({
          next: (data) => { this.reportItems = data || []; this.isLoading = false; this.renderChartDemographics(); },
          error: () => this.handleReportError()
        });
        break;

      // 2. Financial Reports
      case 'fees-collection':
        this.dataService.getFeeCollectionRegister(filters).subscribe({
          next: (res) => { this.handleReportResponse(res); this.renderChartFeeCollection(); },
          error: () => this.handleReportError()
        });
        break;
      case 'fees-realization':
        this.dataService.getCourseRealizationReport(filters).subscribe({
          next: (res) => { this.handleReportResponse(res); this.renderChartRealization(); },
          error: () => this.handleReportError()
        });
        break;
      case 'profit-loss':
        this.dataService.getProfitLoss(filters).subscribe({
          next: (res) => {
            this.reportSummary = res || {};
            this.reportItems = res?.monthlyTrends || [];
            this.isLoading = false;
            this.renderChartProfitLoss();
          },
          error: () => this.handleReportError()
        });
        break;
      case 'expenses':
        this.dataService.getExpensesReport(filters).subscribe({
          next: (data) => {
            this.reportItems = data || [];
            const total = this.reportItems.reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
            this.reportSummary = { totalExpenses: total, count: this.reportItems.length };
            this.isLoading = false;
            this.renderChartExpenses();
          },
          error: () => this.handleReportError()
        });
        break;

      // 3. Attendance Reports
      case 'attendance-summary':
        this.dataService.getAttendanceReport(filters).subscribe({
          next: (res) => {
            const list = res?.content || res?.items || (Array.isArray(res) ? res : []);
            this.reportItems = list;
            this.reportSummary = res?.stats || {};
            this.isLoading = false;
            this.renderChartAttendanceSummary();
          },
          error: () => this.handleReportError()
        });
        break;
      case 'daily-attendance':
        this.dataService.getDailyAttendanceReport(filters).subscribe({
          next: (res) => { this.handleReportResponse(res); this.renderChartDailyAttendance(); },
          error: () => this.handleReportError()
        });
        break;
      case 'low-attendance':
        this.dataService.getLowAttendanceAlertReport(filters).subscribe({
          next: (res) => { this.handleReportResponse(res); this.renderChartLowAttendance(); },
          error: () => this.handleReportError()
        });
        break;
      case 'batch-attendance':
        this.dataService.getBatchAttendanceComparison(filters).subscribe({
          next: (res) => { this.handleReportResponse(res); this.renderChartBatchAttendance(); },
          error: () => this.handleReportError()
        });
        break;
      case 'staff-attendance':
        this.dataService.getStaffAttendanceReport(filters).subscribe({
          next: (res) => { this.handleReportResponse(res); this.isLoading = false; },
          error: () => this.handleReportError()
        });
        break;

      // 4. Academic Reports
      case 'exam-results':
        this.dataService.getExamResultsMasterReport(filters).subscribe({
          next: (res) => { this.handleReportResponse(res); this.renderChartExamResults(); },
          error: () => this.handleReportError()
        });
        break;
      case 'student-rankings':
        this.dataService.getStudentRankingsReport(filters).subscribe({
          next: (res) => { this.handleReportResponse(res); this.renderChartRankings(); },
          error: () => this.handleReportError()
        });
        break;
      case 'batch-performance':
        this.dataService.getBatchPerformance(filters).subscribe({
          next: (data) => { this.reportItems = data || []; this.isLoading = false; },
          error: () => this.handleReportError()
        });
        break;

      // 5. Course & Batch Reports
      case 'course-index':
        this.dataService.getCourseRevenue(filters).subscribe({
          next: (data) => { this.reportItems = data || []; this.isLoading = false; this.renderChartCourseRevenue(); },
          error: () => this.handleReportError()
        });
        break;
      case 'batch-roster':
        this.dataService.getBatchCapacityRoster(filters).subscribe({
          next: (res) => { this.handleReportResponse(res); this.isLoading = false; },
          error: () => this.handleReportError()
        });
        break;

      // 6. Faculty & Timetable Reports
      case 'faculty-workload':
        this.dataService.getFacultyWorkloadReport(filters).subscribe({
          next: (res) => { this.handleReportResponse(res); this.isLoading = false; },
          error: () => this.handleReportError()
        });
        break;
      case 'schedule-log':
        this.dataService.getScheduleTimetableLog(filters).subscribe({
          next: (res) => { this.handleReportResponse(res); this.isLoading = false; },
          error: () => this.handleReportError()
        });
        break;

      // 7. Executive & Branches
      case 'branch-compare':
        this.dataService.getBranchComparisonReport().subscribe({
          next: (res) => { this.handleReportResponse(res); this.renderChartBranchCompare(); },
          error: () => this.handleReportError()
        });
        break;
      case 'executive-snapshot':
        this.dataService.getExecutiveSnapshot(filters).subscribe({
          next: (res) => {
            this.reportSummary = res?.kpis || {};
            this.reportItems = (res?.insights || []).map((text: string, i: number) => ({ id: i + 1, insight: text }));
            this.isLoading = false;
          },
          error: () => this.handleReportError()
        });
        break;
      case 'system-logs':
        this.dataService.getAuditLogs(filters).subscribe({
          next: (data) => { this.reportItems = data || []; this.isLoading = false; },
          error: () => this.handleReportError()
        });
        break;

      default:
        this.isLoading = false;
    }
  }

  private handleReportResponse(res: any) {
    let rawItems: any[] = [];
    if (res && res.items) {
      rawItems = res.items || [];
      this.reportSummary = res.summary || {};
    } else if (Array.isArray(res)) {
      rawItems = res;
      this.reportSummary = {};
    } else {
      rawItems = [];
      this.reportSummary = res || {};
    }
    this.reportItems = rawItems.map(item => this.normalizeReportItem(item));
    this.isLoading = false;
  }

  private normalizeReportItem(item: any): any {
    if (!item || typeof item !== 'object') return item;
    const name = item.studentName || item.name || '';
    const roll = item.rollNo || item.regNumber || (item.studentId ? 'REG-' + item.studentId : (item.id ? 'REG-' + item.id : ''));
    const phone = item.phone || item.mobile || item.parentMobile || '';
    const parentPhone = item.parentPhone || item.parentMobile || phone;
    const date = item.admissionDate || item.joiningDate || '';

    return {
      ...item,
      studentName: name,
      name: name,
      rollNo: roll,
      regNumber: item.regNumber || roll,
      studentId: item.studentId || item.id || roll,
      phone: phone,
      mobile: item.mobile || phone,
      parentPhone: parentPhone,
      parentMobile: item.parentMobile || parentPhone,
      admissionDate: date,
      joiningDate: item.joiningDate || date,
      courseName: item.courseName || '-',
      batchName: item.batchName || '-',
      status: item.status || 'Active',
      outstandingBalance: item.outstandingBalance ?? item.balanceAmount ?? item.overdueAmount ?? 0,
      balanceAmount: item.balanceAmount ?? item.outstandingBalance ?? item.overdueAmount ?? 0,
      overdueDays: item.overdueDays ?? item.daysOverdue ?? 0,
      daysOverdue: item.daysOverdue ?? item.overdueDays ?? 0,
      amount: item.amount ?? item.amountPaid ?? 0,
      amountPaid: item.amountPaid ?? item.amount ?? 0,
      receiptNumber: item.receiptNumber || item.receiptNo || (item.receiptId ? '#' + item.receiptId : ''),
      receiptNo: item.receiptNo || item.receiptNumber || '',
      enrolledStudents: item.enrolledStudents ?? item.studentCount ?? 0,
      studentCount: item.studentCount ?? item.enrolledStudents ?? 0,
      realizationRate: item.realizationRate ?? item.realizationPercentage ?? 0,
      realizationPercentage: item.realizationPercentage ?? item.realizationRate ?? 0,
      score: item.score ?? item.marksObtained ?? 0,
      marksObtained: item.marksObtained ?? item.score ?? 0,
      passed: item.passed !== undefined ? item.passed : (item.resultStatus ? String(item.resultStatus).toUpperCase() === 'PASS' : undefined),
      totalExams: item.totalExams ?? item.examsAppeared ?? 0,
      examsAppeared: item.examsAppeared ?? item.totalExams ?? 0,
      percentage: item.percentage ?? item.attendancePercentage ?? 0,
      attendancePercentage: item.attendancePercentage ?? item.percentage ?? 0,
      attendedSessions: item.attendedSessions ?? item.presentCount ?? 0,
      presentCount: item.presentCount ?? item.attendedSessions ?? 0
    };
  }

  private handleReportError() {
    this.isLoading = false;
    this.toastService.error('Failed to load report data.');
  }

  resetFilters() {
    this.timeframe = 'month';
    this.customStartDate = '';
    this.customEndDate = '';
    this.selectedBranchId = 'all';
    this.selectedCourseId = 'all';
    this.selectedBatchId = 'all';
    this.selectedStatus = 'all';
    this.selectedGender = 'all';
    this.selectedPaymentMethod = 'all';
    this.attendanceThreshold = 75;
    this.selectedDate = new Date().toISOString().split('T')[0];
    this.tableSearch = '';
    this.currentPage = 1;
    this.loadCurrentReport();
  }

  // Table Data Processing (Search, Sort, Pagination)
  getProcessedTableItems(): any[] {
    let list = [...this.reportItems];

    if (this.tableSearch.trim()) {
      const q = this.tableSearch.toLowerCase().trim();
      list = list.filter(item => {
        return Object.values(item).some(val =>
          val !== null && val !== undefined && String(val).toLowerCase().includes(q)
        );
      });
    }

    if (this.sortColumn) {
      list.sort((a, b) => {
        const valA = a[this.sortColumn];
        const valB = b[this.sortColumn];
        if (valA === valB) return 0;
        if (valA === null || valA === undefined) return 1;
        if (valB === null || valB === undefined) return -1;
        const cmp = valA > valB ? 1 : -1;
        return this.sortAscending ? cmp : -cmp;
      });
    }

    return list;
  }

  getPaginatedItems(): any[] {
    const list = this.getProcessedTableItems();
    const startIndex = (this.currentPage - 1) * this.pageSize;
    return list.slice(startIndex, startIndex + this.pageSize);
  }

  getTotalPages(): number {
    const total = this.getProcessedTableItems().length;
    return Math.max(1, Math.ceil(total / this.pageSize));
  }

  setSort(column: string) {
    if (this.sortColumn === column) {
      this.sortAscending = !this.sortAscending;
    } else {
      this.sortColumn = column;
      this.sortAscending = true;
    }
  }

  prevPage() {
    if (this.currentPage > 1) {
      this.currentPage--;
    }
  }

  nextPage() {
    if (this.currentPage < this.getTotalPages()) {
      this.currentPage++;
    }
  }

  goToPage(page: number) {
    if (page >= 1 && page <= this.getTotalPages()) {
      this.currentPage = page;
    }
  }

  getStartIndex(): number {
    const total = this.getProcessedTableItems().length;
    if (total === 0) return 0;
    return (this.currentPage - 1) * this.pageSize + 1;
  }

  getEndIndex(): number {
    const total = this.getProcessedTableItems().length;
    return Math.min(this.currentPage * this.pageSize, total);
  }

  getPageNumbers(): number[] {
    const total = this.getTotalPages();
    const current = this.currentPage;
    const pages: number[] = [];
    const maxButtons = 5;

    let start = Math.max(1, current - Math.floor(maxButtons / 2));
    let end = Math.min(total, start + maxButtons - 1);
    if (end - start + 1 < maxButtons) {
      start = Math.max(1, end - maxButtons + 1);
    }

    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    return pages;
  }

  hasChart(): boolean {
    return [
      'student-master', 'student-admissions', 'student-defaulters', 'student-demographics',
      'fees-collection', 'fees-realization', 'profit-loss', 'expenses',
      'attendance-summary', 'daily-attendance', 'low-attendance', 'batch-attendance',
      'exam-results', 'student-rankings', 'course-index', 'branch-compare'
    ].includes(this.activeReport || '');
  }

  formatCurrency(val: any): string {
    if (val === null || val === undefined || isNaN(Number(val))) return '₹0';
    return '₹' + Number(val).toLocaleString('en-IN', { maximumFractionDigits: 0 });
  }

  formatPercent(val: any): string {
    if (val === null || val === undefined || isNaN(Number(val))) return '0%';
    return Number(val).toFixed(1) + '%';
  }

  getObjectKeys(obj: any): string[] {
    if (!obj || typeof obj !== 'object') return [];
    return Object.keys(obj);
  }

  getPeakMonth(): string {
    const trend = this.reportSummary?.monthlyTrend;
    if (!trend || typeof trend !== 'object') return '-';
    let peakMonth = '';
    let maxCount = -1;
    for (const [m, count] of Object.entries(trend)) {
      const num = Number(count) || 0;
      if (num > maxCount) {
        maxCount = num;
        peakMonth = m;
      }
    }
    return maxCount > 0 ? `${peakMonth} (${maxCount})` : '-';
  }

  getTopAdmissionsCourse(): string {
    if (!this.reportItems || this.reportItems.length === 0) return '-';
    const counts: Record<string, number> = {};
    for (const item of this.reportItems) {
      const c = item.courseName;
      if (c && c !== '-') {
        counts[c] = (counts[c] || 0) + 1;
      }
    }
    let topCourse = '-';
    let max = 0;
    for (const [c, cnt] of Object.entries(counts)) {
      if (cnt > max) {
        max = cnt;
        topCourse = c;
      }
    }
    return topCourse;
  }

  getActiveRatio(): string {
    if (!this.reportItems || this.reportItems.length === 0) return '100%';
    const active = this.reportItems.filter(i => (i.status || '').toLowerCase() === 'active' || (i.status || '').toLowerCase() === 'enrolled').length;
    const pct = (active * 100) / this.reportItems.length;
    return `${Math.round(pct)}%`;
  }

  getFilteredSummaryKeys(): string[] {
    if (!this.reportSummary || typeof this.reportSummary !== 'object') return [];
    return Object.keys(this.reportSummary).filter(k => {
      const val = this.reportSummary[k];
      return val !== null && val !== undefined && typeof val !== 'object';
    });
  }

  formatMetricTitle(key: string): string {
    if (!key) return '';
    let cleaned = key.replace(/[_-]/g, ' ');
    cleaned = cleaned.replace(/([a-z])([A-Z])/g, '$1 $2');
    return cleaned.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  }

  formatMetricValue(val: any): string {
    if (val === null || val === undefined) return '-';
    if (typeof val === 'number') {
      return val.toLocaleString('en-IN');
    }
    return String(val);
  }

  private getChartScaleConfig(zeroBased = true): any {
    const isDark = document.documentElement.classList.contains('dark');
    const textColor = isDark ? '#94a3b8' : '#64748b';
    const gridColor = isDark ? 'rgba(148, 163, 184, 0.08)' : 'rgba(0, 0, 0, 0.05)';

    return {
      x: {
        grid: { color: gridColor },
        ticks: { color: textColor, font: { weight: '600' } }
      },
      y: {
        beginAtZero: zeroBased,
        grid: { color: gridColor },
        ticks: { color: textColor, precision: 0 }
      }
    };
  }

  // =========================================================================
  // 📊 CHART.JS RENDERING ENGINE
  // =========================================================================

  private destroyChart() {
    if (this.chartInstance) {
      this.chartInstance.destroy();
      this.chartInstance = null;
    }
  }

  private initCanvas(): CanvasRenderingContext2D | null {
    this.destroyChart();
    if (!this.reportCanvas?.nativeElement) return null;
    return this.reportCanvas.nativeElement.getContext('2d');
  }

  private renderChartStudentMaster() {
    setTimeout(() => {
      const ctx = this.initCanvas();
      if (!ctx || !this.reportSummary) return;

      this.chartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
          labels: ['Active', 'Completed', 'Inactive'],
          datasets: [{
            data: [
              this.reportSummary.activeStudents || 0,
              this.reportSummary.completedStudents || 0,
              this.reportSummary.inactiveStudents || 0
            ],
            backgroundColor: ['#10b981', '#3b82f6', '#f43f5e'],
            borderWidth: 0
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { position: 'bottom' } }
        }
      });
    }, 100);
  }

  private renderChartAdmissions() {
    setTimeout(() => {
      const ctx = this.initCanvas();
      if (!ctx) return;

      const monthlyTrend = this.reportSummary?.monthlyTrend || {};
      const labels = Object.keys(monthlyTrend);
      const values = Object.values(monthlyTrend);

      const isDark = document.documentElement.classList.contains('dark');
      const gradient = ctx.createLinearGradient(0, 0, 0, 260);
      gradient.addColorStop(0, 'rgba(59, 130, 246, 0.35)');
      gradient.addColorStop(1, 'rgba(59, 130, 246, 0.0)');

      this.chartInstance = new Chart(ctx, {
        type: 'line',
        data: {
          labels: labels.length ? labels : ['Current Period'],
          datasets: [{
            label: 'Admissions',
            data: values.length ? values : [0],
            borderColor: '#3b82f6',
            backgroundColor: gradient,
            fill: true,
            tension: 0.35,
            borderWidth: 3,
            pointRadius: 5,
            pointHoverRadius: 8,
            pointBackgroundColor: '#3b82f6',
            pointBorderColor: isDark ? '#0f172a' : '#ffffff',
            pointBorderWidth: 2
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: isDark ? '#1e293b' : '#0f172a',
              titleColor: '#ffffff',
              bodyColor: '#e2e8f0',
              padding: 10,
              cornerRadius: 10
            }
          },
          scales: this.getChartScaleConfig(true)
        }
      });
    }, 100);
  }

  private renderChartDefaulters() {
    setTimeout(() => {
      const ctx = this.initCanvas();
      if (!ctx || this.reportItems.length === 0) return;

      const top5 = this.reportItems.slice(0, 5);
      this.chartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
          labels: top5.map(i => i.studentName),
          datasets: [{
            label: 'Outstanding Due (₹)',
            data: top5.map(i => i.balanceAmount),
            backgroundColor: '#f43f5e',
            borderRadius: 8
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: { y: { beginAtZero: true } }
        }
      });
    }, 100);
  }

  private renderChartFeeCollection() {
    setTimeout(() => {
      const ctx = this.initCanvas();
      if (!ctx || !this.reportSummary) return;

      this.chartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
          labels: ['Cash', 'UPI', 'Card', 'Bank Transfer', 'Other'],
          datasets: [{
            data: [
              this.reportSummary.cashAmount || 0,
              this.reportSummary.upiAmount || 0,
              this.reportSummary.cardAmount || 0,
              this.reportSummary.bankAmount || 0,
              this.reportSummary.otherAmount || 0
            ],
            backgroundColor: ['#10b981', '#6366f1', '#f59e0b', '#06b6d4', '#94a3b8'],
            borderWidth: 0
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { position: 'bottom' } }
        }
      });
    }, 100);
  }

  private renderChartRealization() {
    setTimeout(() => {
      const ctx = this.initCanvas();
      if (!ctx || this.reportItems.length === 0) return;

      this.chartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
          labels: this.reportItems.map(i => i.courseName),
          datasets: [
            { label: 'Collected (₹)', data: this.reportItems.map(i => i.totalCollected), backgroundColor: '#10b981', borderRadius: 6 },
            { label: 'Outstanding (₹)', data: this.reportItems.map(i => i.totalOutstanding), backgroundColor: '#f43f5e', borderRadius: 6 }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: { y: { beginAtZero: true } }
        }
      });
    }, 100);
  }

  private renderChartProfitLoss() {
    setTimeout(() => {
      const ctx = this.initCanvas();
      if (!ctx || this.reportItems.length === 0) return;

      this.chartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
          labels: this.reportItems.map(i => i.month),
          datasets: [
            { label: 'Revenue (₹)', data: this.reportItems.map(i => i.revenue), backgroundColor: '#10b981', borderRadius: 6 },
            { label: 'Expenses (₹)', data: this.reportItems.map(i => i.expenses), backgroundColor: '#f43f5e', borderRadius: 6 }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: { y: { beginAtZero: true } }
        }
      });
    }, 100);
  }

  private renderChartExpenses() {
    setTimeout(() => {
      const ctx = this.initCanvas();
      if (!ctx || this.reportItems.length === 0) return;

      const catMap: { [cat: string]: number } = {};
      this.reportItems.forEach(e => {
        const c = e.category || 'General';
        catMap[c] = (catMap[c] || 0) + (Number(e.amount) || 0);
      });

      this.chartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
          labels: Object.keys(catMap),
          datasets: [{
            data: Object.values(catMap),
            backgroundColor: ['#f43f5e', '#f59e0b', '#3b82f6', '#8b5cf6', '#10b981', '#64748b'],
            borderWidth: 0
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { position: 'bottom' } }
        }
      });
    }, 100);
  }

  private renderChartAttendanceSummary() {
    setTimeout(() => {
      const ctx = this.initCanvas();
      if (!ctx || this.reportItems.length === 0) return;

      let high = 0;
      let med = 0;
      let low = 0;
      this.reportItems.forEach(i => {
        const p = Number(i.percentage) || 0;
        if (p >= 85) high++;
        else if (p >= 75) med++;
        else low++;
      });

      this.chartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
          labels: ['High (>85%)', 'Average (75-84%)', 'Low (<75%)'],
          datasets: [{
            data: [high, med, low],
            backgroundColor: ['#10b981', '#f59e0b', '#f43f5e'],
            borderWidth: 0
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { position: 'bottom' } }
        }
      });
    }, 100);
  }

  private renderChartDailyAttendance() {
    setTimeout(() => {
      const ctx = this.initCanvas();
      if (!ctx || !this.reportSummary) return;

      this.chartInstance = new Chart(ctx, {
        type: 'pie',
        data: {
          labels: ['Present', 'Absent'],
          datasets: [{
            data: [this.reportSummary.presentCount || 0, this.reportSummary.absentCount || 0],
            backgroundColor: ['#10b981', '#f43f5e'],
            borderWidth: 0
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { position: 'bottom' } }
        }
      });
    }, 100);
  }

  private renderChartLowAttendance() {
    setTimeout(() => {
      const ctx = this.initCanvas();
      if (!ctx || !this.reportSummary) return;

      this.chartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
          labels: ['Critical (<50%)', 'At Risk (50-74%)'],
          datasets: [{
            data: [this.reportSummary.criticalCount || 0, this.reportSummary.warningCount || 0],
            backgroundColor: ['#ef4444', '#f59e0b'],
            borderWidth: 0
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { position: 'bottom' } }
        }
      });
    }, 100);
  }

  private renderChartBatchAttendance() {
    setTimeout(() => {
      const ctx = this.initCanvas();
      if (!ctx || this.reportItems.length === 0) return;

      this.chartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
          labels: this.reportItems.map(i => i.batchName),
          datasets: [{
            label: 'Attendance Rate (%)',
            data: this.reportItems.map(i => i.presentPercentage),
            backgroundColor: '#3b82f6',
            borderRadius: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: { y: { beginAtZero: true, max: 100 } }
        }
      });
    }, 100);
  }

  private renderChartExamResults() {
    setTimeout(() => {
      const ctx = this.initCanvas();
      if (!ctx || !this.reportSummary) return;

      this.chartInstance = new Chart(ctx, {
        type: 'pie',
        data: {
          labels: ['Passed', 'Failed'],
          datasets: [{
            data: [this.reportSummary.passedCount || 0, this.reportSummary.failedCount || 0],
            backgroundColor: ['#10b981', '#f43f5e'],
            borderWidth: 0
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { position: 'bottom' } }
        }
      });
    }, 100);
  }

  private renderChartRankings() {
    setTimeout(() => {
      const ctx = this.initCanvas();
      if (!ctx || this.reportItems.length === 0) return;

      const top5 = this.reportItems.slice(0, 5);
      this.chartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
          labels: top5.map(i => i.studentName),
          datasets: [{
            label: 'Score Percentage (%)',
            data: top5.map(i => i.averagePercentage),
            backgroundColor: '#8b5cf6',
            borderRadius: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: { y: { beginAtZero: true, max: 100 } }
        }
      });
    }, 100);
  }

  private renderChartCourseRevenue() {
    setTimeout(() => {
      const ctx = this.initCanvas();
      if (!ctx || this.reportItems.length === 0) return;

      this.chartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
          labels: this.reportItems.map(i => i.name),
          datasets: [{
            label: 'Revenue (₹)',
            data: this.reportItems.map(i => i.total_revenue || 0),
            backgroundColor: '#06b6d4',
            borderRadius: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: { y: { beginAtZero: true } }
        }
      });
    }, 100);
  }

  private renderChartBranchCompare() {
    setTimeout(() => {
      const ctx = this.initCanvas();
      if (!ctx || this.reportItems.length === 0) return;

      this.chartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
          labels: this.reportItems.map(i => i.branchName),
          datasets: [
            { label: 'Students', data: this.reportItems.map(i => i.totalStudents), backgroundColor: '#3b82f6', borderRadius: 6 },
            { label: 'Revenue (₹)', data: this.reportItems.map(i => i.totalCollections), backgroundColor: '#10b981', borderRadius: 6 }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: { y: { beginAtZero: true } }
        }
      });
    }, 100);
  }

  private renderChartDemographics() {
    setTimeout(() => {
      const ctx = this.initCanvas();
      if (!ctx || this.reportItems.length === 0) return;

      this.chartInstance = new Chart(ctx, {
        type: 'pie',
        data: {
          labels: this.reportItems.map(i => i.region),
          datasets: [{
            data: this.reportItems.map(i => i.student_count),
            backgroundColor: ['#3b82f6', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#64748b'],
            borderWidth: 0
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { position: 'bottom' } }
        }
      });
    }, 100);
  }

  // =========================================================================
  // 📤 EXPORTS & PRINT ENGINE
  // =========================================================================

  exportToExcel() {
    if (!this.reportItems.length) {
      this.toastService.warning('No records available to export.');
      return;
    }
    const reportTitle = this.getActiveReportData()?.title || 'LearnNexa Intelligence Report';
    const ws = ExportHelper.addExcelHeader(this.reportItems, this.settings, reportTitle);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Report Data');
    XLSX.writeFile(wb, `${this.activeReport}_${new Date().toISOString().split('T')[0]}.xlsx`);
    this.toastService.success('Excel report downloaded successfully.');
  }

  async exportToPDF() {
    if (!this.reportItems.length) {
      this.toastService.warning('No records available to export.');
      return;
    }
    const doc = new jsPDF('landscape');
    const title = this.getActiveReportData()?.title || 'LearnNexa Intelligence Report';
    const startY = await ExportHelper.addPDFHeader(doc, this.settings, title);

    const keys = Object.keys(this.reportItems[0] || {}).slice(0, 8);
    const headers = [keys.map(k => k.replace(/_/g, ' ').toUpperCase())];
    const rows = this.reportItems.map(item => keys.map(k => String(item[k] ?? '-')));

    (doc as any).autoTable({
      head: headers,
      body: rows,
      startY: startY,
      theme: 'grid',
      styles: { fontSize: 8, font: 'helvetica' },
      headStyles: { fillColor: [59, 130, 246], textColor: 255 }
    });

    doc.save(`${this.activeReport}_${new Date().toISOString().split('T')[0]}.pdf`);
    this.toastService.success('PDF report downloaded successfully.');
  }

  exportToCSV() {
    if (!this.reportItems.length) {
      this.toastService.warning('No records available to export.');
      return;
    }
    const keys = Object.keys(this.reportItems[0]);
    const csvRows = [
      keys.join(','),
      ...this.reportItems.map(row =>
        keys.map(k => `"${String(row[k] ?? '').replace(/"/g, '""')}"`).join(',')
      )
    ];

    const blob = new Blob(['\ufeff' + csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${this.activeReport}_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    this.toastService.success('CSV report downloaded successfully.');
  }

  printReport() {
    window.print();
  }
}
