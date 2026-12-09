import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { DataService } from '../../services/data.service';
import { ThemeService } from '../../services/theme.service';
import { ToastService } from '../../services/toast.service';
import { BranchContextService } from '../../services/branch-context.service';
import { PlanService } from '../../services/plan.service';

import { ModalComponent } from '../../shared/ui/modal.component';
import { GoogleDriveService } from '../../services/gdrive.service';
import { GDriveImagePipe, GDriveEmbedPipe } from '../../shared/pipes/gdrive.pipe';
import { BACKEND_URL } from '../../../environments/environment';
import {
  Student, Course, Batch, FeeRecord, AttendanceRecord, Staff,
  DashboardStats, RecentActivity, QuestionBankItem, StudyMaterial, Expense, Branch
} from '../../models';

export type SettingsSection = 'general' | 'info' | 'automation' | 'operations' | 'basic' | string;
type GeneralPage = 'overview' | 'notifications' | 'appearance';
type AutomationPage = 'student-id' | 'staff-id' | 'course-id';
type InfoPage = 'institute-profile' | 'contact' | 'social';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule, FormsModule, ModalComponent, GDriveImagePipe, GDriveEmbedPipe],
  templateUrl: 'settings.component.html'
})
export class SettingsComponent implements OnInit {
  activeSection: SettingsSection = 'general';
  activePage: string = 'overview';
  saveStatus: '' | 'saving' | 'saved' | 'error' = '';
  loading = true;

  // Institute profile fields
  profile = {
    name: '',
    registrationId: '',
    email: '',
    phone: '',
    address: '',
    logoPath: ''
  };

  // ID Automation Settings
  regSettings = {
    prefix: 'STU',
    suffix: '',
    startFrom: 1,
    mode: 'auto' as 'auto' | 'manual',
    lastNumber: 0
  };

  staffSettings = {
    prefix: 'STF',
    suffix: '',
    startFrom: 1,
    mode: 'auto' as 'auto' | 'manual',
    lastNumber: 0
  };

  courseSettings = {
    prefix: 'CRS',
    suffix: '',
    startFrom: 1,
    mode: 'auto' as 'auto' | 'manual',
    lastNumber: 0
  };

  regPreview = '';
  staffPreview = '';
  coursePreview = '';

  // Appearance
  appearance = {
    color: '#3b82f6',
    mode: 'dark' as 'dark'
  };

  // Bulk Completion
  bulkComplete = {
    regStart: '',
    regEnd: '',
    status: 'saving' as any
  };

  advancedSettings = {
    adminAsStaff: false,
    allowPerformanceExams: false,
    enableMultipleBranches: false,
    enableStandardCourses: false,
    enableExams: true,
    enableExpenses: true,
    enableStudyMaterial: true,
    enablePrograms: true
  };

  // Basic Settings (Scheduling Class, Student/Staff Image storage, Study Material download, Login Settings)
  basicSettings = {
    allowSchedulePastDates: false,
    allowScheduleFutureDates: false,
    studentStaffImageStorageType: 'UPLOAD' as 'UPLOAD' | 'GDRIVE',
    studentCanDownloadStudyMaterial: true,
    staffAttendanceHalfDayHours: 4,
    staffAttendanceFullDayHours: 8,
    allowStudentLogin: false,
    allowStaffLogin: true
  };
  savingBasicSettings = false;

  // Custom Fields
  customFields: any[] = [];
  isCustomFieldModalOpen = false;
  editingField: any = null;
  newField = {
    location: 'student',
    field_label: '',
    field_type: 'text',
    is_required: false,
    options: ''
  };

  locations = [
    { id: 'student', name: 'Student Creation' },
    { id: 'course', name: 'Course Creation' },
    { id: 'batch', name: 'Batch Creation' },
    { id: 'question_template', name: 'Question Template' },
    { id: 'internal_exam', name: 'Internal Exam' },
    { id: 'external_exam', name: 'External Exam' },
    { id: 'invite_external', name: 'Invite External' },
    { id: 'expense', name: 'Expense' },
    { id: 'staff', name: 'Staff' },
    { id: 'collect_fee', name: 'Collect Fee' },
    { id: 'schedule_class', name: 'Schedule Class' },
    { id: 'substitute_schedule', name: 'Substitute Schedule' },
    { id: 'study_material', name: 'Study Material' }
  ];

  get visibleLocations() {
    return this.locations.filter(loc => {
      switch (loc.id) {
        case 'question_template':
        case 'internal_exam':
        case 'external_exam':
        case 'invite_external':
          return this.planService.canUse('exams') && (this.advancedSettings.enableExams !== false);

        case 'expense':
          return this.planService.canUse('expenses') && (this.advancedSettings.enableExpenses !== false);

        case 'study_material':
          return this.planService.canUse('studyMaterial') && (this.advancedSettings.enableStudyMaterial !== false);

        case 'schedule_class':
        case 'substitute_schedule':
          return this.planService.canUse('scheduleClass');

        case 'staff':
          return this.planService.canUse('staffLogin');

        default:
          return true; // student, course, batch, collect_fee
      }
    });
  }

  colorPresets = [
    { name: 'Blue', hex: '#3b82f6', class: 'bg-[#3b82f6]' },
    { name: 'Purple', hex: '#8b5cf6', class: 'bg-[#8b5cf6]' },
    { name: 'Green', hex: '#10b981', class: 'bg-[#10b981]' },
    { name: 'Rose', hex: '#f43f5e', class: 'bg-[#f43f5e]' },
    { name: 'Amber', hex: '#f59e0b', class: 'bg-[#f59e0b]' }
  ];

  // Branch Management
  branches: Branch[] = [];
  isBranchModalOpen = false;
  editingBranch: Branch | null = null;
  newBranch: Branch = {
    name: '',
    code: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
    phone: '',
    email: '',
    isMain: false,
    status: 'active'
  };

  branchSharingSettings = {
    shareStudents: false,
    shareCourses: false,
    sharePrograms: false,
    shareBatches: false,
    shareQuestions: false,
    shareInternalExams: false,
    shareExternalExams: false,
    shareExamEntries: false,
    shareStaff: false,
    shareExpenses: false,
    shareStudyMaterial: false
  };
  savingBranchSettings = false;

  constructor(
    private dataService: DataService,
    private themeService: ThemeService,
    private toastService: ToastService,
    private branchContext: BranchContextService,
    public authService: AuthService,
    public planService: PlanService,
    public gdriveService: GoogleDriveService,
    private router: Router
  ) { }

  ngOnInit() {
    this.authService.currentUser.subscribe(user => {
      if (this.isStaffOrStudent(user)) {
        const role = (user?.role_name || user?.role || '').trim().toLowerCase();
        if (role === 'student') {
          this.router.navigate(['/my-progress']);
        } else {
          this.router.navigate(['/staff/my-attendance']);
        }
        return;
      }
    });

    this.dataService.getSettings().subscribe({
      next: s => {
        if (s) {
          this.profile.name = s.institute_name || 'Elite Tech Academy';
          this.profile.registrationId = s.registration_id || 'REG-2024-8892';
          this.profile.email = s.email || 'contact@institute.com';
          this.profile.phone = s.phone || '+91 98765 43210';
          this.profile.address = s.address || '';
          this.profile.logoPath = s.logo_path || '';
          this.regSettings.prefix = s.reg_prefix || 'STU';
          this.regSettings.suffix = s.reg_suffix || '';
          this.regSettings.startFrom = Number(s.reg_start_from) || 1;
          this.regSettings.mode = (s.reg_mode as 'auto' | 'manual') || 'auto';
          this.regSettings.lastNumber = Number(s.reg_last_number) || 0;

          this.staffSettings.prefix = s.staff_id_prefix || 'STF';
          this.staffSettings.suffix = s.staff_id_suffix || '';
          this.staffSettings.startFrom = Number(s.staff_id_start_from) || 1;
          this.staffSettings.mode = (s.staff_id_mode as 'auto' | 'manual') || 'auto';
          this.staffSettings.lastNumber = Number(s.staff_id_last_number) || 0;

          this.courseSettings.prefix = s.course_id_prefix || 'CRS';
          this.courseSettings.suffix = s.course_id_suffix || '';
          this.courseSettings.startFrom = Number(s.course_id_start_from) || 1;
          this.courseSettings.mode = (s.course_id_mode as 'auto' | 'manual') || 'auto';
          this.courseSettings.lastNumber = Number(s.course_id_last_number) || 0;

          this.appearance.color = s.appearance_color || '#3b82f6';
          this.appearance.mode = 'dark';
          this.advancedSettings.adminAsStaff = s.admin_as_staff == 1;
          this.advancedSettings.allowPerformanceExams = s.allow_performance_exams == 1;
          this.advancedSettings.enableMultipleBranches = s.enableMultipleBranches || s.enable_multiple_branches == 1;
          this.advancedSettings.enableStandardCourses = s.enableStandardCourses == 1 || s.enable_standard_courses == 1;
          this.advancedSettings.enableExams = s.enable_exams !== 0 && s.enable_exams !== '0';
          this.advancedSettings.enableExpenses = s.enable_expenses !== 0 && s.enable_expenses !== '0';
          this.advancedSettings.enableStudyMaterial = s.enable_study_material !== 0 && s.enable_study_material !== '0';
          this.advancedSettings.enablePrograms = s.enable_programs !== 0 && s.enable_programs !== '0' && s.enablePrograms !== 0 && s.enablePrograms !== '0';

          // Basic Settings load
          const rawBasic = s.basic_settings || s.basicSettings;
          if (rawBasic) {
            try {
              const parsed = typeof rawBasic === 'string' ? JSON.parse(rawBasic) : rawBasic;
              this.basicSettings.allowSchedulePastDates = parsed.allowPast === true || parsed.allowPast === 1 || parsed.allowPast === '1' || parsed.allowPast === 'true';
              this.basicSettings.allowScheduleFutureDates = parsed.allowFuture === true || parsed.allowFuture === 1 || parsed.allowFuture === '1' || parsed.allowFuture === 'true';
              if (parsed.studentStaffImageStorageType) {
                this.basicSettings.studentStaffImageStorageType = parsed.studentStaffImageStorageType;
              }
              if (parsed.studentCanDownloadStudyMaterial !== undefined) {
                this.basicSettings.studentCanDownloadStudyMaterial = parsed.studentCanDownloadStudyMaterial === true || parsed.studentCanDownloadStudyMaterial === 1 || parsed.studentCanDownloadStudyMaterial === '1' || parsed.studentCanDownloadStudyMaterial === 'true';
              } else if (parsed.allowStudentDownloadStudyMaterial !== undefined) {
                this.basicSettings.studentCanDownloadStudyMaterial = parsed.allowStudentDownloadStudyMaterial === true || parsed.allowStudentDownloadStudyMaterial === 1 || parsed.allowStudentDownloadStudyMaterial === '1' || parsed.allowStudentDownloadStudyMaterial === 'true';
              }
              if (parsed.staffAttendanceHalfDayHours !== undefined) {
                this.basicSettings.staffAttendanceHalfDayHours = Number(parsed.staffAttendanceHalfDayHours) || 4;
              }
              if (parsed.staffAttendanceFullDayHours !== undefined) {
                this.basicSettings.staffAttendanceFullDayHours = Number(parsed.staffAttendanceFullDayHours) || 8;
              }
              if (parsed.allowStudentLogin !== undefined) {
                this.basicSettings.allowStudentLogin = parsed.allowStudentLogin === true || parsed.allowStudentLogin === 1 || parsed.allowStudentLogin === '1' || parsed.allowStudentLogin === 'true';
              } else if (s.allow_student_login !== undefined) {
                this.basicSettings.allowStudentLogin = s.allow_student_login === true || s.allow_student_login === 1 || s.allow_student_login === '1' || s.allow_student_login === 'true';
              } else {
                this.basicSettings.allowStudentLogin = false;
              }
              if (parsed.allowStaffLogin !== undefined) {
                this.basicSettings.allowStaffLogin = parsed.allowStaffLogin === true || parsed.allowStaffLogin === 1 || parsed.allowStaffLogin === '1' || parsed.allowStaffLogin === 'true';
              } else if (s.allow_staff_login !== undefined) {
                this.basicSettings.allowStaffLogin = s.allow_staff_login === true || s.allow_staff_login === 1 || s.allow_staff_login === '1' || s.allow_staff_login === 'true';
              } else {
                this.basicSettings.allowStaffLogin = true;
              }
            } catch {
              this.basicSettings.allowSchedulePastDates = s.allow_schedule_past_dates == 1 || s.allowSchedulePastDates == 1;
              this.basicSettings.allowScheduleFutureDates = s.allow_schedule_future_dates == 1 || s.allowScheduleFutureDates == 1;
              this.basicSettings.allowStudentLogin = false;
              this.basicSettings.allowStaffLogin = true;
            }
          } else {
            this.basicSettings.allowSchedulePastDates = s.allow_schedule_past_dates == 1 || s.allowSchedulePastDates == 1;
            this.basicSettings.allowScheduleFutureDates = s.allow_schedule_future_dates == 1 || s.allowScheduleFutureDates == 1;
            this.basicSettings.allowStudentLogin = false;
            this.basicSettings.allowStaffLogin = true;
          }

          // Branch Sharing Settings load
          const rawBranch = s.branch_settings || s.branchSettings;
          if (rawBranch) {
            try {
              const bParsed = typeof rawBranch === 'string' ? JSON.parse(rawBranch) : rawBranch;
              this.branchSharingSettings = {
                shareStudents: !!bParsed.shareStudents,
                shareCourses: !!bParsed.shareCourses,
                sharePrograms: !!bParsed.sharePrograms,
                shareBatches: !!bParsed.shareBatches,
                shareQuestions: !!bParsed.shareQuestions,
                shareInternalExams: !!bParsed.shareInternalExams,
                shareExternalExams: !!bParsed.shareExternalExams,
                shareExamEntries: !!bParsed.shareExamEntries,
                shareStaff: !!bParsed.shareStaff,
                shareExpenses: !!bParsed.shareExpenses,
                shareStudyMaterial: !!bParsed.shareStudyMaterial
              };
            } catch {}
          }

          // SMTP Settings load
          this.smtpSettings.host = s.smtp_host || s.smtpHost || 'smtp.gmail.com';
          this.smtpSettings.port = Number(s.smtp_port || s.smtpPort) || 587;
          this.smtpSettings.username = s.smtp_username || s.smtpUsername || '';
          this.smtpSettings.password = s.smtp_password || s.smtpPassword || '';
          this.smtpSettings.fromEmail = s.smtp_from_email || s.smtpFromEmail || '';
          this.smtpSettings.fromName = s.smtp_from_name || s.smtpFromName || '';
          this.smtpSettings.encryption = s.smtp_encryption || s.smtpEncryption || 'TLS';
          this.smtpSettings.enableSmtp = s.enable_smtp == 1 || s.enableSmtp == 1;

          if (s.smtp_triggers || s.smtpTriggers) {
            const tr = String(s.smtp_triggers || s.smtpTriggers);
            this.smtpSettings.sendAttendanceAlerts = tr.includes('attendance');
            this.smtpSettings.sendFeeReminders = tr.includes('fee_reminders');
            this.smtpSettings.sendFeeReceipts = tr.includes('fee_receipts');
            this.smtpSettings.sendExamResults = tr.includes('exam_results');
          }
        }
        this.updatePreview('student');
        this.updatePreview('staff');
        this.updatePreview('course');
        this.loadCustomFields();
        if (this.advancedSettings.enableMultipleBranches) {
          this.loadBranches();
        }
        this.loading = false;
      },
      error: () => this.loading = false
    });
  }

  // SMTP Configuration State
  smtpSettings = {
    host: 'smtp.gmail.com',
    port: 587,
    username: '',
    password: '',
    fromEmail: '',
    fromName: '',
    encryption: 'TLS',
    enableSmtp: false,
    sendAttendanceAlerts: true,
    sendFeeReminders: true,
    sendFeeReceipts: true,
    sendExamResults: false
  };
  showSmtpPassword = false;
  testingSmtp = false;
  savingSmtp = false;

  saveSmtpSettings() {
    this.savingSmtp = true;
    const triggers = [];
    if (this.smtpSettings.sendAttendanceAlerts) triggers.push('attendance');
    if (this.smtpSettings.sendFeeReminders) triggers.push('fee_reminders');
    if (this.smtpSettings.sendFeeReceipts) triggers.push('fee_receipts');
    if (this.smtpSettings.sendExamResults) triggers.push('exam_results');

    const payload = {
      smtp_host: this.smtpSettings.host,
      smtp_port: this.smtpSettings.port,
      smtp_username: this.smtpSettings.username,
      smtp_password: this.smtpSettings.password,
      smtp_from_email: this.smtpSettings.fromEmail,
      smtp_from_name: this.smtpSettings.fromName,
      smtp_encryption: this.smtpSettings.encryption,
      enable_smtp: this.smtpSettings.enableSmtp ? 1 : 0,
      smtp_triggers: triggers.join(',')
    };

    this.dataService.saveSettings(payload).subscribe({
      next: () => {
        this.savingSmtp = false;
        this.toastService.success('SMTP configuration saved successfully to database');
      },
      error: () => {
        this.savingSmtp = false;
        this.toastService.error('Failed to save SMTP settings');
      }
    });
  }

  setSmtpEncryption(enc: string) {
    this.smtpSettings.encryption = enc;
    const protocol = (enc || '').toUpperCase();
    if (protocol === 'SSL') {
      this.smtpSettings.port = 465;
    } else if (protocol === 'TLS') {
      this.smtpSettings.port = 587;
    } else if (protocol === 'NONE') {
      this.smtpSettings.port = 25;
    }
  }

  testSmtpConnection() {
    if (!this.smtpSettings.host || !this.smtpSettings.username) {
      this.toastService.warning('Please enter SMTP Host and Username before testing connection');
      return;
    }
    this.testingSmtp = true;
    const recipient = this.smtpSettings.fromEmail || this.smtpSettings.username;
    this.dataService.testSmtp({ email: recipient }).subscribe({
      next: (res: any) => {
        this.testingSmtp = false;
        this.toastService.success(res?.message || `SMTP parameters verified! Successfully connected to ${this.smtpSettings.host}:${this.smtpSettings.port}`);
      },
      error: (err: any) => {
        this.testingSmtp = false;
        const msg = err?.error?.message || err?.message || 'SMTP connection failed';
        this.toastService.error(msg);
      }
    });
  }

  toggleSchedulePastDates() {
    this.basicSettings.allowSchedulePastDates = !this.basicSettings.allowSchedulePastDates;
  }

  toggleScheduleFutureDates() {
    this.basicSettings.allowScheduleFutureDates = !this.basicSettings.allowScheduleFutureDates;
  }

  toggleStudentLogin() {
    this.basicSettings.allowStudentLogin = !this.basicSettings.allowStudentLogin;
  }

  toggleStaffLogin() {
    this.basicSettings.allowStaffLogin = !this.basicSettings.allowStaffLogin;
  }

  saveBasicSettings() {
    this.savingBasicSettings = true;
    const basicObj = {
      allowPast: !!this.basicSettings.allowSchedulePastDates,
      allowFuture: !!this.basicSettings.allowScheduleFutureDates,
      studentStaffImageStorageType: this.basicSettings.studentStaffImageStorageType || 'UPLOAD',
      studentCanDownloadStudyMaterial: !!this.basicSettings.studentCanDownloadStudyMaterial,
      staffAttendanceHalfDayHours: Number(this.basicSettings.staffAttendanceHalfDayHours) || 4,
      staffAttendanceFullDayHours: Number(this.basicSettings.staffAttendanceFullDayHours) || 8,
      allowStudentLogin: !!this.basicSettings.allowStudentLogin,
      allowStaffLogin: !!this.basicSettings.allowStaffLogin
    };
    const basicJson = JSON.stringify(basicObj);
    const payload = {
      basic_settings: basicJson,
      basicSettings: basicJson,
      allowPast: basicObj.allowPast ? 1 : 0,
      allowFuture: basicObj.allowFuture ? 1 : 0,
      allowStudentLogin: basicObj.allowStudentLogin ? 1 : 0,
      allowStaffLogin: basicObj.allowStaffLogin ? 1 : 0
    };

    this.dataService.saveSettings(payload).subscribe({
      next: () => {
        this.savingBasicSettings = false;
        this.basicSettings.allowSchedulePastDates = basicObj.allowPast;
        this.basicSettings.allowScheduleFutureDates = basicObj.allowFuture;
        this.basicSettings.studentCanDownloadStudyMaterial = basicObj.studentCanDownloadStudyMaterial;
        this.basicSettings.staffAttendanceHalfDayHours = basicObj.staffAttendanceHalfDayHours;
        this.basicSettings.staffAttendanceFullDayHours = basicObj.staffAttendanceFullDayHours;
        this.basicSettings.allowStudentLogin = basicObj.allowStudentLogin;
        this.basicSettings.allowStaffLogin = basicObj.allowStaffLogin;
        this.toastService.success('Basic settings saved successfully!');
      },
      error: (err: any) => {
        this.savingBasicSettings = false;
        console.error('Failed to save basic settings:', err);
        this.toastService.error('Failed to save basic settings');
      }
    });
  }

  isStaffOrStudent(user: any): boolean {
    const role = (user?.role_name || user?.role || '').trim().toLowerCase();
    return role === 'staff' || role === 'student';
  }

  getUserRole(): string {
    const user = this.authService.currentUserValue;
    return (user?.role_name || user?.role || '').trim().toLowerCase();
  }

  setSection(s: SettingsSection, defaultPage?: string) {
    if (this.isStaffOrStudent(this.authService.currentUserValue)) return;
    this.activeSection = s;
    if (defaultPage) this.activePage = defaultPage;
    else this.activePage = s === 'general' ? 'overview' : 'institute-profile';
    if (this.activePage === 'branches') {
      this.loadBranches();
    }
  }

  setPage(p: string) {
    if (this.isStaffOrStudent(this.authService.currentUserValue) && p !== 'appearance') return;
    this.activePage = p;
    if (p === 'branches') {
      this.loadBranches();
    }
  }

  updatePreview(type: 'student' | 'staff' | 'course') {
    let settings: any;
    let previewVar: string;

    if (type === 'student') {
      settings = this.regSettings;
      previewVar = 'regPreview';
    } else if (type === 'staff') {
      settings = this.staffSettings;
      previewVar = 'staffPreview';
    } else {
      settings = this.courseSettings;
      previewVar = 'coursePreview';
    }

    const pad = String(Math.max(settings.lastNumber + 1, settings.startFrom)).padStart(3, '0');
    const p = settings.prefix ? settings.prefix + '-' : '';
    const s = settings.suffix ? '-' + settings.suffix : '';
    (this as any)[previewVar] = p + pad + s;
  }

  saveProfile() {
    this.saveStatus = 'saving';
    const payload = {
      institute_name: this.profile.name,
      registration_id: this.profile.registrationId,
      email: this.profile.email,
      phone: this.profile.phone,
      address: this.profile.address,
      logo_path: this.profile.logoPath
    };
    this.dataService.saveSettings(payload).subscribe({
      next: () => { this.saveStatus = 'saved'; setTimeout(() => this.saveStatus = '', 2500); },
      error: () => { this.saveStatus = 'error'; setTimeout(() => this.saveStatus = '', 3000); }
    });
  }

  triggerLogoUpload() {
    const fileInput = document.getElementById('logoInput') as HTMLInputElement;
    if (fileInput) fileInput.click();
  }

  onLogoSelected(event: any) {
    const file = event.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        this.toastService.error('Logo file size must be less than 2MB');
        return;
      }
      this.saveStatus = 'saving';
      this.dataService.uploadLogo(file).subscribe({
        next: (res) => {
          this.profile.logoPath = res.file_path;
          this.saveStatus = 'saved';
          this.toastService.success('Logo uploaded successfully! Click "Save Profile" to commit changes.');
          setTimeout(() => this.saveStatus = '', 2000);
        },
        error: (err) => {
          this.saveStatus = 'error';
          this.toastService.error('Failed to upload logo.');
          setTimeout(() => this.saveStatus = '', 3000);
        }
      });
    }
  }

  removeLogo() {
    if (confirm('Are you sure you want to remove the institute logo?')) {
      this.profile.logoPath = '';
      this.toastService.info('Logo removed. Remember to save your profile.');
    }
  }

  saveAutomationSettings(type: 'student' | 'staff' | 'course') {
    this.saveStatus = 'saving';
    let payload: any = {};

    if (type === 'student') {
      payload = {
        reg_prefix: this.regSettings.prefix,
        reg_suffix: this.regSettings.suffix,
        reg_start_from: this.regSettings.startFrom,
        reg_mode: this.regSettings.mode,
        reg_last_number: this.regSettings.lastNumber
      };
    } else if (type === 'staff') {
      payload = {
        staff_id_prefix: this.staffSettings.prefix,
        staff_id_suffix: this.staffSettings.suffix,
        staff_id_start_from: this.staffSettings.startFrom,
        staff_id_mode: this.staffSettings.mode,
        staff_id_last_number: this.staffSettings.lastNumber
      };
    } else {
      payload = {
        course_id_prefix: this.courseSettings.prefix,
        course_id_suffix: this.courseSettings.suffix,
        course_id_start_from: this.courseSettings.startFrom,
        course_id_mode: this.courseSettings.mode,
        course_id_last_number: this.courseSettings.lastNumber
      };
    }

    this.dataService.saveSettings(payload).subscribe({
      next: () => { this.saveStatus = 'saved'; setTimeout(() => this.saveStatus = '', 2500); },
      error: () => { this.saveStatus = 'error'; setTimeout(() => this.saveStatus = '', 3000); }
    });
  }

  selectTheme(color: string) {
    this.appearance.color = color;
    this.themeService.applySettings({ appearance_color: color });
  }

  selectMode(mode: 'dark' = 'dark') {
    this.appearance.mode = 'dark';
    this.themeService.applySettings({ appearance_mode: 'dark' });
  }

  saveAppearance() {
    this.saveStatus = 'saving';
    const payload = {
      appearance_color: this.appearance.color,
      appearance_mode: 'dark'
    };
    this.dataService.saveSettings(payload).subscribe({
      next: () => { this.saveStatus = 'saved'; setTimeout(() => this.saveStatus = '', 2500); },
      error: () => { this.saveStatus = 'error'; setTimeout(() => this.saveStatus = '', 3000); }
    });
  }

  onBulkComplete() {
    if (!this.bulkComplete.regStart || !this.bulkComplete.regEnd) {
      this.toastService.warning('Please provide both Start and End Register Numbers');
      return;
    }
    if (confirm(`Are you sure you want to mark all students from ${this.bulkComplete.regStart} to ${this.bulkComplete.regEnd} as course completed?`)) {
      this.saveStatus = 'saving';
      this.dataService.markCompleted({
        reg_start: this.bulkComplete.regStart,
        reg_end: this.bulkComplete.regEnd
      }).subscribe({
        next: () => {
          this.saveStatus = 'saved';
          this.bulkComplete.regStart = '';
          this.bulkComplete.regEnd = '';
          setTimeout(() => this.saveStatus = '', 2500);
          this.toastService.success('Bulk completion process completed successfully.');
        },
        error: () => {
          this.saveStatus = 'error';
          setTimeout(() => this.saveStatus = '', 3000);
          this.toastService.error('Failed to process bulk completion.');
        }
      });
    }
  }

  saveAdvancedSettings() {
    this.saveStatus = 'saving';
    const enableMultipleBranches = this.advancedSettings.enableMultipleBranches ? 1 : 0;
    const enableStandardCourses = this.advancedSettings.enableStandardCourses ? 1 : 0;
    const payload = {
      admin_as_staff: this.advancedSettings.adminAsStaff ? 1 : 0,
      allow_performance_exams: this.advancedSettings.allowPerformanceExams ? 1 : 0,
      // Keep snake_case for backwards compatibility; also send camelCase for the Spring Boot backend.
      enable_multiple_branches: enableMultipleBranches,
      enableMultipleBranches: enableMultipleBranches,
      enable_standard_courses: enableStandardCourses,
      enableStandardCourses: enableStandardCourses,
      enable_exams: this.advancedSettings.enableExams ? 1 : 0,
      enableExams: this.advancedSettings.enableExams ? 1 : 0,
      enable_expenses: this.advancedSettings.enableExpenses ? 1 : 0,
      enableExpenses: this.advancedSettings.enableExpenses ? 1 : 0,
      enable_study_material: this.advancedSettings.enableStudyMaterial ? 1 : 0,
      enableStudyMaterial: this.advancedSettings.enableStudyMaterial ? 1 : 0,
      enable_programs: this.advancedSettings.enablePrograms ? 1 : 0,
      enablePrograms: this.advancedSettings.enablePrograms ? 1 : 0
    };
    this.dataService.saveSettings(payload).subscribe({
      next: () => {
        this.saveStatus = 'saved';
        if (enableMultipleBranches) {
          sessionStorage.removeItem('branchExplicitlyAll');
          localStorage.removeItem('selectedBranchId');
        }
        this.toastService.success('Advanced settings saved! Reloading...');
        setTimeout(() => window.location.reload(), 1200);
      },
      error: () => {
        this.saveStatus = 'error';
        setTimeout(() => this.saveStatus = '', 3000);
      }
    });
  }

  // Custom Fields Methods
  loadCustomFields() {
    this.dataService.getCustomFields().subscribe(fields => {
      this.customFields = fields;
    });
  }

  openCustomFieldModal(field?: any) {
    if (field) {
      this.editingField = { ...field };
      this.newField = { ...field };
    } else {
      this.editingField = null;
      this.newField = {
        location: 'student',
        field_label: '',
        field_type: 'text',
        is_required: false,
        options: ''
      };
    }
    this.isCustomFieldModalOpen = true;
  }

  saveCustomField() {
    if (!this.newField.field_label) {
      this.toastService.warning('Field label is required');
      return;
    }
    this.saveStatus = 'saving';
    const fieldId = (this.newField as any).id;
    const payload = {
      ...this.newField,
      id: fieldId,
      fieldId: fieldId,            // camelCase variant
      field_id: fieldId,          // Variant id 2
      custom_field_id: fieldId,   // Variant id 3
      label: this.newField.field_label,      // Legacy alias 1
      fieldLabel: this.newField.field_label, // camelCase variant
      name: this.newField.field_label,       // Legacy alias 2
      field_name: this.newField.field_label, // Legacy alias 3
      type: this.newField.field_type,        // Legacy alias 4
      fieldType: this.newField.field_type,   // camelCase variant
      input_type: this.newField.field_type,  // Legacy alias 5
      inputType: this.newField.field_type,   // camelCase variant
      is_required: this.newField.is_required ? 1 : 0,
      isRequired: this.newField.is_required ? 1 : 0  // camelCase variant
    };
    this.dataService.saveCustomField(payload).subscribe({
      next: () => {
        this.saveStatus = 'saved';
        this.isCustomFieldModalOpen = false;
        this.loadCustomFields();
        setTimeout(() => this.saveStatus = '', 2500);
      },
      error: () => {
        this.saveStatus = 'error';
        setTimeout(() => this.saveStatus = '', 3000);
      }
    });
  }

  deleteCustomField(id: string) {
    if (confirm('Are you sure you want to delete this custom field? All saved data for this field will be lost.')) {
      this.dataService.deleteCustomField(id).subscribe(() => {
        this.loadCustomFields();
      });
    }
  }

  getFieldsByLocation(loc: string) {
    return this.customFields.filter(f => f.location === loc);
  }

  // Branch Management Methods
  loadBranches() {
    this.dataService.getBranches().subscribe({
      next: branches => {
        this.branches = branches || [];
      },
      error: err => {
        console.error('Failed to load branches', err);
      }
    });
  }

  openBranchModal(branch?: Branch) {
    if (branch) {
      this.editingBranch = branch;
      this.newBranch = { ...branch };
    } else {
      this.editingBranch = null;
      this.newBranch = {
        name: '',
        code: '',
        address: '',
        city: '',
        state: '',
        pincode: '',
        phone: '',
        email: '',
        isMain: false,
        status: 'active'
      };
    }
    this.isBranchModalOpen = true;
  }

  saveBranch() {
    if (!this.newBranch.name || !this.newBranch.code) {
      this.toastService.warning('Branch name and code are required');
      return;
    }
    this.saveStatus = 'saving';
    this.dataService.saveBranch(this.newBranch).subscribe({
      next: () => {
        this.saveStatus = 'saved';
        this.isBranchModalOpen = false;
        this.loadBranches();
        this.branchContext.refreshContext();
        this.toastService.success(`Branch ${this.editingBranch ? 'updated' : 'created'} successfully!`);
        setTimeout(() => this.saveStatus = '', 2500);
      },
      error: () => {
        this.saveStatus = 'error';
        this.toastService.error('Failed to save branch.');
        setTimeout(() => this.saveStatus = '', 3000);
      }
    });
  }

  deleteBranch(id: any) {
    const branch = this.branches.find(b => b.id === id);
    if (branch?.isMain) {
      this.toastService.error('Main branch cannot be deleted. Set another branch as main first.');
      return;
    }
    if (confirm('Are you sure you want to delete this branch? This action cannot be undone.')) {
      this.dataService.deleteBranch(id).subscribe({
        next: () => {
          this.loadBranches();
          this.toastService.success('Branch deleted successfully');
        },
        error: () => this.toastService.error('Failed to delete branch')
      });
    }
  }

  setMainBranch(id: any) {
    if (confirm('Set this branch as the primary (main) branch?')) {
      this.dataService.setMainBranch(id).subscribe({
        next: () => {
          this.loadBranches();
          this.branchContext.refreshContext();
          this.toastService.success('Main branch updated successfully');
        },
        error: () => this.toastService.error('Failed to set main branch')
      });
    }
  }

  saveBranchSharingSettings() {
    this.savingBranchSettings = true;
    this.dataService.saveSettings({
      branch_settings: JSON.stringify(this.branchSharingSettings)
    }).subscribe({
      next: () => {
        this.savingBranchSettings = false;
        this.toastService.success('Branch sharing preferences saved successfully!');
      },
      error: () => {
        this.savingBranchSettings = false;
        this.toastService.error('Failed to save branch sharing preferences');
      }
    });
  }

  getImageUrl(imagePath: string | undefined): string {
    if (!imagePath) return '';
    if (imagePath.startsWith('http')) return imagePath;
    const normalizedPath = imagePath.startsWith('/') ? imagePath.slice(1) : imagePath;
    return `${BACKEND_URL}/${normalizedPath}`;
  }
}
