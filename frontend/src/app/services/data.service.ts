import { Injectable } from '@angular/core';
import { Observable, map, of, catchError, shareReplay, tap } from 'rxjs';
import { HttpClient, HttpParams } from '@angular/common/http';
import {
    Student, Course, Batch, FeeRecord, AttendanceRecord, Staff,
    DashboardStats, RecentActivity, QuestionBankItem, StudyMaterial, Expense, Branch
} from '../models';
import { API_URL, BACKEND_URL } from '../../environments/environment';


@Injectable({
    providedIn: 'root'
})
export class DataService {
    private apiUrl = API_URL;

    constructor(private http: HttpClient) { }

    getServerUrl(): string {
        return BACKEND_URL;
    }

    // Staff
    getStaff(): Observable<Staff[]> {
        return this.http.get<any>(`${this.apiUrl}/institute/staff`).pipe(
            map(res => {
                const data = res?.data || [];
                if (!Array.isArray(data)) return [];
                return data.map((s: any) => ({
                    id: s.id,
                    staff_id: s.staff_id,
                    name: s.name || 'Unnamed',
                    email: s.email || '',
                    mobile: s.mobile || '',
                    qualification: s.qualification || '',
                    experience: s.experience || '',
                    designation: s.designation || '',
                    joiningDate: s.joining_date || s.joiningDate || '',
                    status: s.status || 'active',
                    salary: Number(s.salary) || 0
                }));
            })
        );
    }

    addStaff(staff: any): Observable<any> {
        const payload = {
            id: staff.id,
            staff_id: staff.staff_id,
            name: staff.name,
            email: staff.email,
            mobile: staff.mobile,
            qualification: staff.qualification,
            experience: staff.experience,
            designation: staff.designation,
            joining_date: staff.joiningDate || new Date().toISOString().split('T')[0],
            status: staff.status || 'active',
            salary: staff.salary || 0
        };
        return this.http.post(`${this.apiUrl}/institute/save_staff`, payload);
    }

    deleteStaff(id: string): Observable<any> {
        return this.http.post(`${this.apiUrl}/institute/delete_staff`, { id });
    }

    // Students
    getStudents(): Observable<Student[]> {
        return this.http.get<any>(`${this.apiUrl}/institute/students`).pipe(
            map(res => {
                const data = res?.data || [];
                if (!Array.isArray(data)) return [];
                return data.map((s: any) => ({
                    id: String(s.id),
                    regNumber: s.reg_number,
                    name: s.name,
                    fatherName: s.father_name,
                    mobile: s.mobile,
                    parentMobile: s.parent_mobile,
                    dob: s.dob,
                    gender: s.gender,
                    qualification: s.qualification,
                    email: s.email,
                    courseId: s.course_id,
                    courseName: s.course_name,
                    batchId: s.batch_id,
                    batchName: s.batch_name,
                    joiningDate: s.joining_date,
                    feeStatus: s.fee_status || 'pending',
                    status: s.status || 'active',
                    referredBy: s.referred_by,
                    referralProfession: s.referral_profession,
                    address: s.address,
                    instructor: s.instructor,
                    instructorName: s.instructor_name,
                    timing: s.timing,
                    startDate: s.start_date,
                    selectedSubjects: s.selected_subjects ?? s.selectedSubjects,
                    photo: s.photo,
                    subjectAllocations: s.subject_allocations ?? s.subjectAllocations,
                    batchIds: s.batch_ids || [],
                    batchSubjects: s.batch_subjects || []
                }));
            })
        );
    }

    getPagedStudents(page: number = 1, size: number = 10, search: string = '', courseId: string = '', status: string = 'active'): Observable<any> {
        let params = new HttpParams()
            .set('page', (page - 1).toString())
            .set('size', size.toString());

        if (search) params = params.set('search', search);
        if (courseId) params = params.set('course_id', courseId);
        if (status) params = params.set('status', status);

        return this.http.get<any>(`${this.apiUrl}/institute/students`, { params }).pipe(
            map(res => {
                const data = res?.data;
                if (!data) return { content: [], totalElements: 0, totalPages: 1 };

                const mapItem = (s: any) => ({
                    id: String(s.id),
                    regNumber: s.reg_number,
                    name: s.name,
                    fatherName: s.father_name,
                    mobile: s.mobile,
                    parentMobile: s.parent_mobile,
                    dob: s.dob,
                    gender: s.gender,
                    qualification: s.qualification,
                    email: s.email,
                    courseId: String(s.course_id || ''),
                    batchId: String(s.batch_id || '0'),
                    joiningDate: s.joining_date,
                    status: s.status || 'active',
                    courseName: s.course_name,
                    batchName: s.batch_name,
                    feeStatus: s.fee_status || 'pending',
                    referredBy: s.referred_by,
                    referralProfession: s.referral_profession,
                    address: s.address,
                    photo: s.photo,
                    selectedSubjects: s.selected_subjects ?? s.selectedSubjects,
                    batchIds: s.batch_ids || [],
                    batchSubjects: s.batch_subjects || []
                });

                if (data.content && Array.isArray(data.content)) {
                    const mappedContent = data.content.map(mapItem);
                    return {
                        content: mappedContent,
                        totalElements: data.totalElements || mappedContent.length,
                        totalPages: data.totalPages || 1
                    };
                }

                if (Array.isArray(data)) {
                    const mapped = data.map(mapItem);
                    return {
                        content: mapped,
                        totalElements: mapped.length,
                        totalPages: Math.ceil(mapped.length / size) || 1
                    };
                }

                return { content: [], totalElements: 0, totalPages: 1 };
            })
        );
    }

    addStudent(student: any): Observable<any> {
        const payload = {
            id: student.id, // Include ID for updates
            name: student.name,
            father_name: student.fatherName,
            mobile: student.mobile,
            parent_mobile: student.parentMobile,
            dob: student.dob,
            gender: student.gender,
            qualification: student.qualification,
            email: student.email,
            course_id: student.courseId,
            batch_id: student.batchId === '0' ? null : student.batchId,
            reg_number: student.regNumber || null,
            status: student.status || 'active',
            joining_date: student.joiningDate || new Date().toISOString().split('T')[0],
            referred_by: student.referredBy,
            referral_profession: student.referralProfession,
            address: student.address,
            selected_subjects: student.selectedSubjects ?? student.selected_subjects,
            photo: student.photo
        };
        return this.http.post(`${this.apiUrl}/institute/save_student`, payload);
    }

    deleteStudent(id: string): Observable<any> {
        return this.http.post(`${this.apiUrl}/institute/delete_student`, { id });
    }

    getStudentsByBatch(batchId: string): Observable<any> {
        return this.http.get<any>(`${this.apiUrl}/institute/students?batch_id=${batchId}`);
    }

    // Multi-course enrollment
    getStudentCourses(studentId: string | number): Observable<any[]> {
        return this.http.get<any>(`${this.apiUrl}/institute/student_courses?student_id=${studentId}`).pipe(
            map(res => res?.data || [])
        );
    }

    enrollAdditionalCourse(studentId: string | number, data: any): Observable<any> {
        return this.http.post(`${this.apiUrl}/institute/enroll_additional_course`, {
            student_id: studentId,
            course_id: data.courseId,
            batch_id: data.batchId && data.batchId !== '0' ? data.batchId : null,
            joining_date: data.joiningDate || new Date().toISOString().split('T')[0],
            status: data.status || 'active',
            selected_subjects: data.selectedSubjects
        });
    }

    unenrollFromCourse(studentId: string | number, courseId: string | number): Observable<any> {
        return this.http.post(`${this.apiUrl}/institute/unenroll_course`, {
            student_id: studentId,
            course_id: courseId
        });
    }

    updateStudentCourse(studentId: string | number, data: any): Observable<any> {
        return this.http.post(`${this.apiUrl}/institute/update_student_course`, {
            student_id: studentId,
            course_id: data.courseId || data.course_id,
            batch_id: data.batchId && data.batchId !== '0' ? data.batchId : (data.batch_id || null),
            joining_date: data.joiningDate || data.joining_date,
            status: data.status || 'active',
            selected_subjects: data.selectedSubjects ? (typeof data.selectedSubjects === 'string' ? data.selectedSubjects : JSON.stringify(data.selectedSubjects)) : (data.selected_subjects || null)
        });
    }

    // Enquiries
    getEnquiries(): Observable<any[]> {
        return this.http.get<any>(`${this.apiUrl}/institute/enquiries`).pipe(
            map(res => res?.data || [])
        );
    }

    createEnquiry(data: any): Observable<any> {
        return this.http.post(`${this.apiUrl}/institute/enquiries`, data);
    }

    updateEnquiry(id: string | number, data: any): Observable<any> {
        return this.http.put(`${this.apiUrl}/institute/enquiries/${id}`, data);
    }

    deleteEnquiry(id: string | number): Observable<any> {
        return this.http.delete(`${this.apiUrl}/institute/enquiries/${id}`);
    }

    updateEnquiryStatus(id: string | number, status: string): Observable<any> {
        return this.http.patch(`${this.apiUrl}/institute/enquiries/${id}/status`, { status });
    }


    // Courses
    getCourses(): Observable<Course[]> {
        return this.http.get<any>(`${this.apiUrl}/institute/courses`).pipe(
            map(res => {
                const data = res?.data || [];
                if (!Array.isArray(data)) return [];
                return data.map((c: any) => ({
                    id: c.id,
                    course_id: String(c.course_id ?? c.courseId ?? ''),
                    name: c.name,
                    description: c.description,
                    duration: c.duration,
                    category: c.category,
                    fees: Number(c.fees),
                    status: c.status,
                    syllabusPath: c.syllabus_path ?? c.syllabusPath,
                    imagePath: c.image_path ?? c.imagePath,
                    courseType: c.course_type ?? c.courseType,
                    subjects: c.subjects,
                    feePeriod: c.fee_period ?? c.feePeriod,
                    scheduleType: c.schedule_type ?? c.scheduleType,
                    customDays: c.custom_days ?? c.customDays,
                    isOnline: c.is_online ?? c.isOnline,
                    validFrom: c.valid_from ?? c.validFrom,
                    validTo: c.valid_to ?? c.validTo,
                    custom_fields: c.custom_fields
                }));
            })
        );
    }

    addCourse(course: any): Observable<any> {
        const payload = {
            id: course.id,
            course_id: course.course_id ?? course.courseId,
            name: course.name,
            description: course.description,
            category: course.category,
            duration: course.duration,
            fees: course.fees,
            status: course.status || 'active',
            syllabus_path: course.syllabusPath ?? course.syllabus_path,
            image_path: course.imagePath ?? course.image_path,
            course_type: course.courseType ?? course.course_type,
            courseType: course.courseType ?? course.course_type,
            subjects: course.subjects,
            fee_period: course.feePeriod ?? course.fee_period,
            feePeriod: course.feePeriod ?? course.fee_period,
            schedule_type: course.scheduleType ?? course.schedule_type,
            scheduleType: course.scheduleType ?? course.schedule_type,
            custom_days: typeof course.customDays === 'object' ? JSON.stringify(course.customDays) : (course.customDays ?? course.custom_days),
            customDays: typeof course.customDays === 'object' ? JSON.stringify(course.customDays) : (course.customDays ?? course.custom_days),
            is_online: course.isOnline ?? course.is_online,
            isOnline: course.isOnline ?? course.is_online,
            valid_from: course.validFrom ?? course.valid_from,
            validFrom: course.validFrom ?? course.valid_from,
            valid_to: course.validTo ?? course.valid_to,
            validTo: course.validTo ?? course.valid_to,
            custom_fields: course.custom_fields
        };
        return this.http.post(`${this.apiUrl}/institute/save_course`, payload);
    }

    deleteCourse(id: string): Observable<any> {
        return this.http.post(`${this.apiUrl}/institute/delete_course`, { id });
    }

    // Programs
    getPrograms(): Observable<any[]> {
        return this.http.get<any>(`${this.apiUrl}/programs`).pipe(
            map(res => res?.data || [])
        );
    }

    getProgram(id: string | number): Observable<any> {
        return this.http.get<any>(`${this.apiUrl}/programs/${id}`).pipe(
            map(res => res?.data)
        );
    }

    saveProgram(program: any): Observable<any> {
        return this.http.post(`${this.apiUrl}/programs/save`, program);
    }

    deleteProgram(id: string | number): Observable<any> {
        return this.http.post(`${this.apiUrl}/programs/delete`, { id });
    }

    saveProgramModule(programId: string | number, moduleData: any): Observable<any> {
        return this.http.post(`${this.apiUrl}/programs/${programId}/modules`, moduleData);
    }

    deleteProgramModule(moduleId: string | number): Observable<any> {
        return this.http.delete(`${this.apiUrl}/programs/modules/${moduleId}`);
    }

    reorderProgramModules(programId: string | number, moduleIds: (string | number)[]): Observable<any> {
        return this.http.post(`${this.apiUrl}/programs/${programId}/modules/reorder`, { moduleIds });
    }

    enrollStudentInProgram(studentId: string | number, programId: string | number): Observable<any> {
        return this.http.post(`${this.apiUrl}/programs/enroll`, { studentId, programId });
    }

    getStudentProgramProgress(studentId: string | number, programId: string | number): Observable<any> {
        return this.http.get<any>(`${this.apiUrl}/programs/student/${studentId}/progress?programId=${programId}`).pipe(
            map(res => res?.data)
        );
    }

    completeStudentModule(progressId: string | number): Observable<any> {
        return this.http.post(`${this.apiUrl}/programs/complete-module`, { progressId });
    }

    parseQuestionDoc(file: File): Observable<any> {
        const formData = new FormData();
        formData.append('file', file);
        return this.http.post<any>(`${this.apiUrl}/exams/parse_doc`, formData);
    }

    uploadSyllabus(file: File): Observable<any> {
        const formData = new FormData();
        formData.append('syllabus', file);
        return this.http.post<any>(`${this.apiUrl}/institute/upload_syllabus`, formData).pipe(
            map(res => ({
                ...res,
                file_path: res?.data?.path
            }))
        );
    }

    uploadCourseImage(file: File): Observable<any> {
        const formData = new FormData();
        formData.append('image', file);
        return this.http.post<any>(`${this.apiUrl}/institute/upload_course_image`, formData).pipe(
            map(res => ({
                ...res,
                file_path: res?.data?.path
            }))
        );
    }

    uploadLogo(file: File): Observable<any> {
        const formData = new FormData();
        formData.append('logo', file);
        return this.http.post<any>(`${this.apiUrl}/institute/upload_logo`, formData).pipe(
            map(res => ({
                ...res,
                file_path: res?.data?.path
            }))
        );
    }

    // Batches
    getBatches(): Observable<Batch[]> {
        return this.http.get<any>(`${this.apiUrl}/institute/batches`).pipe(
            map(res => {
                const data = res?.data || [];
                if (!Array.isArray(data)) return [];
                return data.map((b: any) => ({
                    id: String(b.id),
                    batchName: b.batch_name,
                    courseId: b.course_id,
                    courseName: b.course_name,
                    instructor: b.instructor,
                    instructorName: b.instructor_name,
                    timing: b.timing,
                    startDate: b.start_date,
                    status: b.status,
                    studentCount: parseInt(b.student_count) || 0,
                    subject: b.subject
                }));
            })
        );
    }

    addBatch(batch: any): Observable<any> {
        const payload = {
            id: batch.id || null,
            batch_name: batch.batchName,
            course_id: batch.courseId || null,
            instructor: batch.instructor,
            timing: batch.timing,
            start_date: batch.startDate,
            status: batch.status || 'upcoming',
            students: batch.students || [],
            subject: batch.subject
        };
        return this.http.post(`${this.apiUrl}/institute/save_batch`, payload);
    }

    deleteBatch(id: string): Observable<any> {
        return this.http.post(`${this.apiUrl}/institute/delete_batch`, { id });
    }

    updateAllocation(student: any): Observable<any> {
        return this.http.post(`${this.apiUrl}/institute/update_allocation`, {
            id: student.id,
            instructor: student.instructor,
            timing: student.timing,
            startDate: student.startDate,
            status: student.status,
            subjectAllocations: student.subjectAllocations
        });
    }

    // Fees
    getFees(): Observable<FeeRecord[]> {
        return this.http.get<any>(`${this.apiUrl}/operations/fees`).pipe(
            map(res => {
                const data = res?.data || [];
                if (!Array.isArray(data)) return [];
                return data.map((f: any) => ({
                    id: f.id,
                    studentId: f.student_id,
                    studentName: f.student_name,
                    regNumber: f.regNumber || f.reg_number,
                    batchId: f.batch_id,
                    batchName: f.batch_name,
                    courseName: f.course_name || f.courseName,
                    totalAmount: Number(f.total_amount),
                    paidAmount: Number(f.paid_amount),
                    balanceAmount: Number(f.balance_amount),
                    lastPaymentDate: f.last_payment_date,
                    status: f.status,
                    studentStatus: f.student_status,
                    batchStatus: f.batch_status,
                    paymentMethod: f.payment_method,
                    refNo: f.ref_no,
                    reminder_date: f.reminder_date,
                    is_reminder_enabled: f.is_reminder_enabled,
                    course_duration: f.course_duration,
                    course_fee_period: f.course_fee_period,
                    course_fee_flat: f.course_fee_flat != null ? Number(f.course_fee_flat) : undefined,
                    course_units: f.course_units != null ? Number(f.course_units) : undefined,
                    monthly_amount: f.monthly_amount != null ? Number(f.monthly_amount) : undefined,
                    fee_overdue: f.fee_overdue != null ? Number(f.fee_overdue) : undefined,
                    this_period_payable: f.this_period_payable != null ? Number(f.this_period_payable) : undefined
                }));
            })
        );
    }

    getFeesDiary(filters: any = {}): Observable<any[]> {
        const query = this.buildQuery(filters);
        return this.http.get<any>(`${this.apiUrl}/reports/fees_diary${query}`).pipe(
            map(res => res.data || [])
        );
    }

    getReceipts(): Observable<any[]> {
        return this.http.get<any>(`${this.apiUrl}/operations/receipts`).pipe(
            map(res => res.data.map((r: any) => ({
                receiptNo: r.receipt_no,
                studentName: r.student_name,
                courseName: r.course_name,
                amount: Number(r.amount_paid),
                date: r.payment_date,
                method: r.payment_method
            })))
        );
    }

    collectFee(payment: any): Observable<any> {
        return this.http.post(`${this.apiUrl}/operations/collect_fee`, {
            student_id: payment.studentId,
            amount: payment.amount,
            method: payment.method,
            ref_no: payment.refNo
        });
    }

    getStudentReceipts(studentId: string): Observable<any[]> {
        return this.http.get<any>(`${this.apiUrl}/operations/receipts?student_id=${studentId}`).pipe(
            map(res => {
                const data = res.data || [];
                // Client-side filter for extra safety
                return data.filter((r: any) =>
                    String(r.student_id || r.studentId) === String(studentId)
                ).map((r: any) => ({
                    id: r.id,
                    receiptNo: r.receipt_no || r.receiptNo,
                    amount: Number(r.amount_paid || r.amount),
                    date: r.payment_date || r.date,
                    method: r.payment_method || r.method,
                    refNo: r.ref_no || r.refNo
                }));
            })
        );
    }

    deleteReceipt(receiptId: string): Observable<any> {
        return this.http.post(`${this.apiUrl}/operations/delete_receipt`, { id: receiptId });
    }

    saveFeeReminder(data: any): Observable<any> {
        return this.http.post(`${this.apiUrl}/operations/save_fee_reminder`, data);
    }

    // Attendance (keeping it simple for now as it's a pass-through)
    getAttendance(batchId: string, date: string): Observable<AttendanceRecord[]> {
        return this.http.get<any>(`${this.apiUrl}/operations/get_attendance?batch_id=${batchId}&date=${date}`).pipe(
            map(res => res.data.map((a: any) => ({
                id: a.id,
                studentId: a.student_id,
                studentName: a.student_name,
                studentStatus: a.student_status,
                batchId: a.batch_id,
                date: a.attendance_date,
                status: a.status
            })))
        );
    }

    saveAttendance(data: any): Observable<any> {
        return this.http.post(`${this.apiUrl}/operations/save_attendance`, data);
    }

    getClassAttendance(classId: string): Observable<any> {
        return this.http.get<any>(`${this.apiUrl}/operations/get_class_attendance?class_id=${classId}`);
    }

    getStudentProgress(studentId: string): Observable<any> {
        return this.http.get<any>(`${this.apiUrl}/operations/student_progress?student_id=${studentId}`);
    }

    markCompleted(filters: any): Observable<any> {
        return this.http.post(`${this.apiUrl}/institute/mark_completed`, filters);
    }

    // Dashboard Stats
    getStats(filters: any = {}): Observable<DashboardStats> {
        const query = this.buildQuery(filters);
        return this.http.get<any>(`${this.apiUrl}/reports/dashboard_stats${query}`).pipe(
            map(res => {
                const d = res?.data || {};
                return {
                    totalStudents: Number(d.totalStudents || 0),
                    activeStudents: Number(d.activeStudents || 0),
                    completedStudents: Number(d.completedStudents || 0),
                    totalBatches: Number(d.totalBatches || 0),
                    totalCourses: Number(d.totalCourses || 0),
                    totalFeesCollected: Number(d.totalFeesCollected || 0)
                };
            })
        );
    }

    // Settings
    private settingsRequest$: Observable<any> | null = null;

    getSettings(forceRefresh = false): Observable<any> {
        if (!forceRefresh && this.cachedSettings) {
            return of(this.cachedSettings);
        }
        if (!forceRefresh && this.settingsRequest$) {
            return this.settingsRequest$;
        }
        this.settingsRequest$ = this.http.get<any>(`${this.apiUrl}/institute/settings`).pipe(
            map(res => {
                const norm = this.normalizeSettings(res?.data || {});
                this.cachedSettings = norm;
                this.settingsRequest$ = null;
                return norm;
            }),
            catchError(err => {
                this.settingsRequest$ = null;
                if (this.cachedSettings) return of(this.cachedSettings);
                throw err;
            }),
            shareReplay(1)
        );
        return this.settingsRequest$;
    }

    saveSettings(settings: any): Observable<any> {
        this.cachedSettings = null;
        this.settingsRequest$ = null;
        return this.http.post(`${this.apiUrl}/institute/save_settings`, settings).pipe(
            tap(res => {
                if (res && (res as any).data) {
                    this.cachedSettings = this.normalizeSettings((res as any).data);
                }
            })
        );
    }

    testSmtp(payload?: any): Observable<any> {
        return this.http.post(`${this.apiUrl}/institute/test_smtp`, payload || {});
    }

    getAboutInfo(): Observable<any> {
        return this.http.get<any>(`${this.apiUrl}/institute/about`).pipe(
            map(res => res?.data || {})
        );
    }

    saveBackupSettings(data: { gdrive_backup_url?: string; backup_frequency?: string }): Observable<any> {
        return this.http.post(`${this.apiUrl}/institute/save_backup_settings`, data);
    }

    downloadManualBackup(): Observable<Blob> {
        return this.http.get(`${this.apiUrl}/institute/backup/download`, {
            responseType: 'blob'
        });
    }

    getNextRegNumber(): Observable<any> {
        return this.http.get<any>(`${this.apiUrl}/institute/next_reg_number`).pipe(
            map(res => ({
                ...res,
                next: res?.data?.next
            }))
        );
    }

    getNextStaffId(): Observable<any> {
        return this.http.get<any>(`${this.apiUrl}/institute/next_staff_id`).pipe(
            map(res => ({
                ...res,
                next: res?.data?.next
            }))
        );
    }

    getNextCourseId(): Observable<any> {
        return this.http.get<any>(`${this.apiUrl}/institute/next_course_id`).pipe(
            map(res => ({
                ...res,
                next: res?.data?.next
            }))
        );
    }

    // Upcoming Deadlines — students with balance + ongoing batches
    getUpcomingDeadlines(): Observable<any[]> {
        return this.http.get<any>(`${this.apiUrl}/reports/upcoming_deadlines`).pipe(
            map(res => res.data)
        );
    }

    // Due Fee Reminders — for dashboard popup on login
    getDueReminders(): Observable<any[]> {
        return this.http.get<any>(`${this.apiUrl}/reports/due_reminders`).pipe(
            map(res => res.data || [])
        );
    }

    // Staff Dashboard
    getMyStudents(): Observable<any> {
        return this.http.get<any>(`${this.apiUrl}/institute/my_students`);
    }

    getMyCourses(): Observable<any> {
        return this.http.get<any>(`${this.apiUrl}/institute/my_courses`);
    }

    getMyBatches(): Observable<any> {
        return this.http.get<any>(`${this.apiUrl}/institute/my_batches`);
    }

    getStaffResources(staffId: string): Observable<any> {
        return this.http.get<any>(`${this.apiUrl}/institute/staff_resources?staff_id=${staffId}`);
    }

    scheduleClass(data: any): Observable<any> {
        return this.http.post(`${this.apiUrl}/institute/schedule_class`, data);
    }

    deleteSchedule(id: string): Observable<any> {
        return this.http.post(`${this.apiUrl}/institute/delete_schedule`, { id });
    }

    getMySchedule(date?: string): Observable<any> {
        return this.getMyScheduleWithStaff(date);
    }

    getMyScheduleWithStaff(date?: string, staffId?: string): Observable<any> {
        const params = new URLSearchParams();
        if (date) {
            params.set('date', date);
        }
        if (staffId && staffId !== 'all') {
            params.set('staff_id', staffId);
        }
        const query = params.toString() ? `?${params.toString()}` : '';
        return this.http.get<any>(`${this.apiUrl}/institute/my_schedule${query}`);
    }

    clonePreviousSchedule(date: string): Observable<any> {
        return this.http.get<any>(`${this.apiUrl}/institute/clone_previous_schedule?date=${date}`);
    }

    getTodayStaffAttendance(): Observable<any> {
        return this.http.get<any>(`${this.apiUrl}/staff-attendance/today`);
    }

    saveStaffAttendance(payload: any): Observable<any> {
        return this.http.post<any>(`${this.apiUrl}/staff-attendance/save`, payload);
    }

    // Exams (Reconstructed)
    getInternalExams(filters: any = {}): Observable<any> {
        let params = new HttpParams();
        if (filters.exam_date) params = params.set('exam_date', filters.exam_date);
        if (filters.date_from) params = params.set('date_from', filters.date_from);
        if (filters.date_to) params = params.set('date_to', filters.date_to);
        if (filters.created_from) params = params.set('created_from', filters.created_from);
        if (filters.created_to) params = params.set('created_to', filters.created_to);
        if (filters.q) params = params.set('q', filters.q);
        if (filters.page !== undefined && filters.page !== null) params = params.set('page', filters.page.toString());
        if (filters.size !== undefined && filters.size !== null) params = params.set('size', filters.size.toString());

        return this.http.get<any>(`${this.apiUrl}/exams/internal`, { params }).pipe(
            map(res => {
                if (res?.data?.content && Array.isArray(res.data.content)) {
                    return res.data;
                }
                if (Array.isArray(res?.data)) {
                    return {
                        content: res.data,
                        totalElements: res.data.length,
                        totalPages: 1,
                        currentPage: 1,
                        size: res.data.length
                    };
                }
                return { content: [], totalElements: 0, totalPages: 1, currentPage: 1, size: 10 };
            })
        );
    }

    getExternalExams(filters: any = {}): Observable<any> {
        let params = new HttpParams();
        if (filters.exam_date) params = params.set('exam_date', filters.exam_date);
        if (filters.date_from) params = params.set('date_from', filters.date_from);
        if (filters.date_to) params = params.set('date_to', filters.date_to);
        if (filters.created_from) params = params.set('created_from', filters.created_from);
        if (filters.created_to) params = params.set('created_to', filters.created_to);
        if (filters.q) params = params.set('q', filters.q);
        if (filters.page !== undefined && filters.page !== null) params = params.set('page', filters.page.toString());
        if (filters.size !== undefined && filters.size !== null) params = params.set('size', filters.size.toString());

        return this.http.get<any>(`${this.apiUrl}/exams/external`, { params }).pipe(
            map(res => {
                if (res?.data?.content && Array.isArray(res.data.content)) {
                    return res.data;
                }
                if (Array.isArray(res?.data)) {
                    return {
                        content: res.data,
                        totalElements: res.data.length,
                        totalPages: 1,
                        currentPage: 1,
                        size: res.data.length
                    };
                }
                return { content: [], totalElements: 0, totalPages: 1, currentPage: 1, size: 10 };
            })
        );
    }

    getExam(id: string): Observable<any> {
        return this.http.get<any>(`${this.apiUrl}/exams/internal?id=${id}`).pipe(
            map(res => {
                const data = res?.data;
                if (Array.isArray(data)) return data[0] ?? null;
                if (data?.content && Array.isArray(data.content)) return data.content[0] ?? null;
                return data ?? null;
            })
        );
    }

    getExternalExam(id: string): Observable<any> {
        return this.http.get<any>(`${this.apiUrl}/exams/external?id=${id}`).pipe(
            map(res => {
                const data = res?.data;
                if (Array.isArray(data)) return data[0] ?? null;
                if (data?.content && Array.isArray(data.content)) return data.content[0] ?? null;
                return data ?? null;
            })
        );
    }

    getAssignedExams(): Observable<any[]> {
        return this.http.get<any>(`${this.apiUrl}/exams/assigned`).pipe(
            map(res => Array.isArray(res?.data) ? res.data : [])
        );
    }

    getStudentResults(): Observable<any[]> {
        return this.http.get<any>(`${this.apiUrl}/exams/results`).pipe(
            map(res => Array.isArray(res?.data) ? res.data : [])
        );
    }

    saveInternalExam(exam: any): Observable<any> {
        return this.http.post(`${this.apiUrl}/exams/save_internal`, {
            ...exam,
            course_id: exam.course_id ?? exam.courseId,
            exam_date: exam.exam_date ?? exam.examDate
        });
    }

    saveExternalExam(exam: any): Observable<any> {
        return this.http.post(`${this.apiUrl}/exams/save_external`, {
            ...exam,
            course_id: exam.course_id ?? exam.courseId,
            exam_date: exam.exam_date ?? exam.examDate
        });
    }

    deleteExam(id: string, type: 'internal' | 'external' = 'internal'): Observable<any> {
        return this.http.post(`${this.apiUrl}/exams/delete`, { id, type });
    }

    assignExam(examId: string, studentIds: string[]): Observable<any> {
        return this.http.post(`${this.apiUrl}/exams/assign`, { exam_id: examId, student_ids: studentIds });
    }

    reassignExam(examId: string, studentId: string): Observable<any> {
        return this.http.post(`${this.apiUrl}/exams/reassign`, { exam_id: examId, student_id: studentId });
    }

    unassignExam(examId: string, studentId: string): Observable<any> {
        return this.http.post(`${this.apiUrl}/exams/unassign`, { exam_id: examId, student_id: studentId });
    }

    saveExternalParticipant(data: any): Observable<any> {
        return this.http.post(`${this.apiUrl}/exams/save_participant`, data);
    }

    getExternalParticipants(examId: string): Observable<any> {
        return this.http.get(`${this.apiUrl}/exams/external_participants?exam_id=${examId}`);
    }

    bulkSaveParticipants(examId: string, participants: any[]): Observable<any> {
        return this.http.post(`${this.apiUrl}/exams/bulk_save_participants`, { exam_id: examId, participants });
    }

    getExternalSubmissions(examId?: string): Observable<any> {
        return this.http.get(`${this.apiUrl}/exams/external_submissions${examId ? '?exam_id=' + examId : ''}`);
    }

    getExternalSubmissionDetails(id: string): Observable<any> {
        return this.http.get(`${this.apiUrl}/exams/external_submission_details?id=${id}`);
    }

    evaluateExternalExam(payload: any): Observable<any> {
        return this.http.post(`${this.apiUrl}/exams/evaluate_external`, payload);
    }

    toggleExternalResults(examId: string, status: number): Observable<any> {
        return this.http.post(`${this.apiUrl}/exams/toggle_external_results`, { exam_id: examId, status });
    }

    getInstituteName(): Observable<any> {
        return this.http.get(`${this.apiUrl}/exams/institute_name`);
    }

    externalLogin(examId: any, email: any, password: any): Observable<any> {
        return this.http.post<any>(`${this.apiUrl}/exams/external_login`, { exam_id: examId, email, password }).pipe(
            map(res => res?.data ?? null)
        );
    }

    getExamSubmissions(examId: string): Observable<any[]> {
        return this.http.get<any>(`${this.apiUrl}/exams/submissions?exam_id=${examId}`).pipe(
            map(res => Array.isArray(res?.data) ? res.data : [])
        );
    }

    getPendingAssignments(examId: string): Observable<any[]> {
        return this.http.get<any>(`${this.apiUrl}/exams/pending_assignments?exam_id=${examId}`).pipe(
            map(res => Array.isArray(res?.data) ? res.data : [])
        );
    }

    getSubmissionDetails(id: string): Observable<any> {
        return this.http.get<any>(`${this.apiUrl}/exams/submission_details?id=${id}`).pipe(
            map(res => res?.data ?? null)
        );
    }

    evaluateSubmission(submissionId: string, evaluations: any): Observable<any> {
        return this.http.post(`${this.apiUrl}/exams/evaluate`, { submission_id: submissionId, evaluations });
    }

    savePerformanceSubmission(submission: any): Observable<any> {
        return this.http.post(`${this.apiUrl}/exams/save_performance`, submission);
    }

    submitInternalExam(submission: any): Observable<any> {
        return this.http.post(`${this.apiUrl}/exams/submit_internal`, submission);
    }

    submitExternalExam(submission: any): Observable<any> {
        return this.http.post(`${this.apiUrl}/exams/submit_external`, submission);
    }

    // Question Bank
    getQuestionBank(courseId?: string): Observable<QuestionBankItem[]> {
        const query = courseId ? `?course_id=${courseId}` : '';
        return this.http.get<any>(`${this.apiUrl}/exams/question_bank${query}`).pipe(
            map(res => (res.data || []).map((t: any) => ({
                id: t.id,
                title: t.title,
                courseId: t.course_id,
                subject: t.subject || t.subject_name || '',

                questions: t.questions?.map((q: any) => ({
                    ...q,
                    options: q.options?.map((o: any) => ({
                        ...o,
                        option_text: o.option_text ?? o.optionText ?? '',
                        is_correct: o.is_correct != null ? o.is_correct == 1 : o.isCorrect == 1
                    }))
                })) || []
            })))
        );
    }

    saveQuestionBankItem(item: any): Observable<any> {
        return this.http.post(`${this.apiUrl}/exams/save_question_bank`, {
            ...item,
            course_id: item.course_id ?? item.courseId,
            subject: item.subject ?? ''
        });
    }

    deleteQuestionBankItem(id: string): Observable<any> {
        return this.http.post(`${this.apiUrl}/exams/delete_question_bank`, { id });
    }

    // Offline Exam Entries
    getExamEntries(courseId?: string): Observable<any[]> {
        const query = courseId ? `?course_id=${courseId}` : '';
        return this.http.get<any>(`${this.apiUrl}/exams/entries${query}`).pipe(
            map(res => res?.data || [])
        );
    }

    getExamEntryDetails(id: string): Observable<any> {
        return this.http.get<any>(`${this.apiUrl}/exams/entry_details?id=${id}`).pipe(
            map(res => res?.data || null)
        );
    }

    saveExamEntry(entry: any): Observable<any> {
        return this.http.post(`${this.apiUrl}/exams/save_entry`, entry);
    }

    deleteExamEntry(id: string): Observable<any> {
        return this.http.post(`${this.apiUrl}/exams/delete_entry`, { id });
    }

    convertExamToEntry(examId: any, examType: 'internal' | 'external' = 'internal'): Observable<any> {
        return this.http.post<any>(`${this.apiUrl}/exams/convert_to_entry`, {
            exam_id: examId,
            exam_type: examType
        }).pipe(map(res => res?.data ?? res));
    }

    // Study Materials
    getStudyMaterials(filters: any = {}): Observable<StudyMaterial[]> {
        const query = this.buildQuery(filters);
        return this.http.get<any>(`${this.apiUrl}/operations/study_materials${query}`).pipe(
            map(res => (res.data || []).map((m: any) => ({
                id: String(m.id),
                title: m.title,
                description: m.description,
                courseId: m.course_id,
                courseName: m.course_name,
                fileUrl: m.file_url,
                fileName: m.file_name,
                fileType: m.file_type,
                targetType: m.target_type,
                targetIds: this.parseArrayField(m.target_ids || m.targetIds),
                batch_target_ids: this.parseArrayField(m.batch_target_ids || m.batch_ids || m.batchIds),
                student_target_ids: this.parseArrayField(m.student_target_ids || m.student_ids || m.studentIds),
                targetNames: this.parseArrayField(m.target_names),
                uploadedBy: m.uploaded_by,
                uploadedByName: m.uploaded_by_name,
                uploadedAt: m.uploaded_at
            })))
        );
    }

    getMyStudyMaterials(): Observable<StudyMaterial[]> {
        return this.http.get<any>(`${this.apiUrl}/operations/my_study_materials`).pipe(
            map(res => (res.data || []).map((m: any) => ({
                id: m.id,
                title: m.title,
                description: m.description,
                courseId: m.course_id,
                courseName: m.course_name,
                fileUrl: m.file_url,
                fileName: m.file_name,
                fileType: m.file_type,
                targetType: m.target_type,
                targetIds: this.parseArrayField(m.target_ids || m.targetIds),
                batch_target_ids: this.parseArrayField(m.batch_target_ids || m.batch_ids || m.batchIds),
                student_target_ids: this.parseArrayField(m.student_target_ids || m.student_ids || m.studentIds),
                targetNames: this.parseArrayField(m.target_names),
                uploadedBy: m.uploaded_by,
                uploadedByName: m.uploaded_by_name,
                uploadedAt: m.uploaded_at
            })))
        );
    }

    saveStudyMaterial(material: any): Observable<any> {
        return this.http.post(`${this.apiUrl}/operations/save_study_material`, material);
    }

    deleteStudyMaterial(id: string): Observable<any> {
        return this.http.post(`${this.apiUrl}/operations/delete_study_material`, { id });
    }

    uploadStudyMaterial(file: File): Observable<any> {
        const formData = new FormData();
        formData.append('material', file);
        return this.http.post<any>(`${this.apiUrl}/operations/upload_study_material`, formData).pipe(
            map(res => ({
                ...res,
                file_path: res?.data?.path,
                file_name: res?.data?.file_name,
                file_type: res?.data?.file_type
            }))
        );
    }

    // New Features
    search(query: string): Observable<any[]> {
        return this.http.get<any>(`${this.apiUrl}/institute/search?q=${query}`).pipe(map(res => res.data || []));
    }

    getNotifications(): Observable<any[]> {
        return this.http.get<any>(`${this.apiUrl}/institute/notifications`).pipe(map(res => res.data || []));
    }

    markNotificationsRead(): Observable<any> {
        return this.http.post(`${this.apiUrl}/institute/mark_notification_read`, {});
    }

    getAttendanceReport(filters: any = {}): Observable<any> {
        const query = this.buildQuery(filters);
        return this.http.get<any>(`${this.apiUrl}/reports/attendance_report${query}`).pipe(
            map(res => {
                const data = res?.data || {};
                if (data.content && Array.isArray(data.content)) {
                    data.content = data.content.map((s: any) => ({
                        ...s,
                        total_sessions: parseInt(s.total_sessions) || 0,
                        present_count: parseInt(s.present_count) || 0,
                        absent_count: parseInt(s.absent_count) || 0,
                        late_count: parseInt(s.late_count) || 0,
                        leave_count: parseInt(s.leave_count) || 0,
                        percentage: Number(s.percentage) || 0
                    }));
                }
                return data;
            })
        );
    }

    getAttendanceAnalytics(filters: any = {}): Observable<any> {
        const query = this.buildQuery(filters);
        return this.http.get<any>(`${this.apiUrl}/reports/attendance_analytics${query}`).pipe(
            map(res => res?.data || {})
        );
    }

    getDayBook(date: string): Observable<any> {
        return this.http.get<any>(`${this.apiUrl}/reports/day_book?date=${date}`).pipe(
            map(res => res.data || {})
        );
    }

    getProfitLoss(filters: any = {}): Observable<any> {
        const query = this.buildQuery(filters);
        return this.http.get<any>(`${this.apiUrl}/reports/profit_loss${query}`).pipe(map(r => r.data));
    }

    getExpensesReport(filters: any = {}): Observable<any[]> {
        const query = this.buildQuery(filters);
        return this.http.get<any>(`${this.apiUrl}/reports/expenses_report${query}`).pipe(map(r => r.data));
    }

    getBatchPerformance(filters: any = {}): Observable<any[]> {
        const query = this.buildQuery(filters);
        return this.http.get<any>(`${this.apiUrl}/reports/batch_performance${query}`).pipe(map(r => r.data || []));
    }

    getCourseRevenue(filters: any = {}): Observable<any[]> {
        const query = this.buildQuery(filters);
        return this.http.get<any>(`${this.apiUrl}/reports/course_revenue${query}`).pipe(map(r => r.data || []));
    }

    getEnrollmentTrends(filters: any = {}): Observable<any[]> {
        const query = this.buildQuery(filters);
        return this.http.get<any>(`${this.apiUrl}/reports/enrollment_trends${query}`).pipe(map(r => r.data || []));
    }

    getStudentMap(filters: any = {}): Observable<any[]> {
        const query = this.buildQuery(filters);
        return this.http.get<any>(`${this.apiUrl}/reports/student_map${query}`).pipe(map(r => r.data || []));
    }

    getAuditLogs(filters: any = {}): Observable<any[]> {
        const query = this.buildQuery(filters);
        return this.http.get<any>(`${this.apiUrl}/reports/audit_logs${query}`).pipe(map(r => r.data || []));
    }

    getRecentActivities(filters: any = {}): Observable<RecentActivity[]> {
        const query = this.buildQuery(filters);
        return this.http.get<any>(`${this.apiUrl}/reports/recent_activities${query}`).pipe(map(r => r.data || []));
    }

    getStaffWorklog(filters: any = {}): Observable<any[]> {
        const query = this.buildQuery(filters);
        return this.http.get<any>(`${this.apiUrl}/reports/staff_worklog${query}`).pipe(map(r => r.data || []));
    }

    // Comprehensive Reports Engine
    getStudentMasterReport(filters: any = {}): Observable<any> {
        const query = this.buildQuery(filters);
        return this.http.get<any>(`${this.apiUrl}/reports/students/master${query}`).pipe(map(r => r.data || { items: [], summary: {} }));
    }

    getStudentAdmissionsReport(filters: any = {}): Observable<any> {
        const query = this.buildQuery(filters);
        return this.http.get<any>(`${this.apiUrl}/reports/students/admissions${query}`).pipe(map(r => r.data || { items: [], summary: {} }));
    }

    getFeeDefaultersReport(filters: any = {}): Observable<any> {
        const query = this.buildQuery(filters);
        return this.http.get<any>(`${this.apiUrl}/reports/students/defaulters${query}`).pipe(map(r => r.data || { items: [], summary: {} }));
    }

    getFeeCollectionRegister(filters: any = {}): Observable<any> {
        const query = this.buildQuery(filters);
        return this.http.get<any>(`${this.apiUrl}/reports/fees/collections${query}`).pipe(map(r => r.data || { items: [], summary: {} }));
    }

    getCourseRealizationReport(filters: any = {}): Observable<any> {
        const query = this.buildQuery(filters);
        return this.http.get<any>(`${this.apiUrl}/reports/fees/course_realization${query}`).pipe(map(r => r.data || { items: [], summary: {} }));
    }

    getDailyAttendanceReport(filters: any = {}): Observable<any> {
        const query = this.buildQuery(filters);
        return this.http.get<any>(`${this.apiUrl}/reports/attendance/daily${query}`).pipe(map(r => r.data || { items: [], summary: {} }));
    }

    getLowAttendanceAlertReport(filters: any = {}): Observable<any> {
        const query = this.buildQuery(filters);
        return this.http.get<any>(`${this.apiUrl}/reports/attendance/low_attendance${query}`).pipe(map(r => r.data || { items: [], summary: {} }));
    }

    getBatchAttendanceComparison(filters: any = {}): Observable<any> {
        const query = this.buildQuery(filters);
        return this.http.get<any>(`${this.apiUrl}/reports/attendance/batches${query}`).pipe(map(r => r.data || { items: [] }));
    }

    getStaffAttendanceReport(filters: any = {}): Observable<any> {
        const query = this.buildQuery(filters);
        return this.http.get<any>(`${this.apiUrl}/reports/attendance/staff${query}`).pipe(map(r => r.data || { items: [], summary: {} }));
    }

    getExamResultsMasterReport(filters: any = {}): Observable<any> {
        const query = this.buildQuery(filters);
        return this.http.get<any>(`${this.apiUrl}/reports/exams/results_master${query}`).pipe(map(r => r.data || { items: [], summary: {} }));
    }

    getStudentRankingsReport(filters: any = {}): Observable<any> {
        const query = this.buildQuery(filters);
        return this.http.get<any>(`${this.apiUrl}/reports/exams/rankings${query}`).pipe(map(r => r.data || { items: [] }));
    }

    getBatchCapacityRoster(filters: any = {}): Observable<any> {
        const query = this.buildQuery(filters);
        return this.http.get<any>(`${this.apiUrl}/reports/batches/roster${query}`).pipe(map(r => r.data || { items: [], summary: {} }));
    }

    getFacultyWorkloadReport(filters: any = {}): Observable<any> {
        const query = this.buildQuery(filters);
        return this.http.get<any>(`${this.apiUrl}/reports/staff/workload${query}`).pipe(map(r => r.data || { items: [] }));
    }

    getScheduleTimetableLog(filters: any = {}): Observable<any> {
        const query = this.buildQuery(filters);
        return this.http.get<any>(`${this.apiUrl}/reports/schedule/timetable_log${query}`).pipe(map(r => r.data || { items: [], summary: {} }));
    }

    getBranchComparisonReport(): Observable<any> {
        return this.http.get<any>(`${this.apiUrl}/reports/executive/branch_compare`).pipe(map(r => r.data || { items: [] }));
    }

    getExecutiveSnapshot(filters: any = {}): Observable<any> {
        const query = this.buildQuery(filters);
        return this.http.get<any>(`${this.apiUrl}/reports/executive/kpi_snapshot${query}`).pipe(map(r => r.data || { kpis: {}, insights: [] }));
    }

    // Expenses
    getExpenses(filters: any = {}): Observable<Expense[]> {
        const query = this.buildQuery(filters);
        return this.http.get<any>(`${this.apiUrl}/operations/expenses${query}`).pipe(
            map(res => {
                const raw = res.data || [];
                return raw.map((ex: any) => ({
                    ...ex,
                    expense_date: ex.expense_date || ex.expenseDate,
                    payment_method: ex.payment_method || ex.paymentMethod,
                    reference_no: ex.reference_no || ex.referenceNo,
                    created_by: ex.created_by || ex.createdBy
                }));
            })
        );
    }

    saveExpense(expense: Expense): Observable<any> {
        return this.http.post(`${this.apiUrl}/operations/save_expense`, expense);
    }

    deleteExpense(id: string): Observable<any> {
        return this.http.post(`${this.apiUrl}/operations/delete_expense`, { id });
    }

    getExpenseStats(filters: any = {}): Observable<any[]> {
        const query = this.buildQuery(filters);
        return this.http.get<any>(`${this.apiUrl}/operations/expense_stats${query}`).pipe(map(res => res.data || []));
    }

    getCustomFields(location?: string): Observable<any[]> {
        const query = location ? `?location=${location}` : '';
        return this.http.get<any>(`${this.apiUrl}/customfields${query}`).pipe(
            map(res => (res.data || []).map((f: any) => ({
                ...f,
                id: f.id || f.field_id || f.custom_field_id || f.fieldId,
                location: f.location,
                field_label: f.field_label || f.label || f.name || f.field_name || f.fieldLabel || f.fieldName || '',
                field_type: f.field_type || f.type || f.input_type || f.fieldType || f.inputType || 'text',
                is_required: !!f.is_required || !!f.isRequired,
                options: f.options || ''
            })))
        );
    }

    getCustomFieldValues(location: string, entityId: string): Observable<any[]> {
        return this.http.get<any>(`${this.apiUrl}/customfields/entity_values?location=${location}&entity_id=${entityId}`).pipe(map(res => res.data || []));
    }

    saveCustomField(field: any): Observable<any> {
        return this.http.post(`${this.apiUrl}/customfields/save`, field);
    }

    deleteCustomField(id: string): Observable<any> {
        return this.http.get(`${this.apiUrl}/customfields/delete?id=${id}`);
    }

    private buildQuery(filters: any): string {
        let params = new URLSearchParams();
        Object.keys(filters).forEach(key => {
            if (filters[key] !== null && filters[key] !== undefined) {
                params.set(key, filters[key]);
            }
        });
        return params.toString() ? '?' + params.toString() : '';
    }

    // Branches
    getBranches(): Observable<Branch[]> {
        return this.http.get<Branch[]>(`${this.apiUrl}/branches`).pipe(
            map(branches => [...branches].sort((a, b) => {
                if (a.isMain && !b.isMain) return -1;
                if (!a.isMain && b.isMain) return 1;
                return a.name.localeCompare(b.name);
            }))
        );
    }

    getActiveBranches(): Observable<Branch[]> {
        return this.http.get<Branch[]>(`${this.apiUrl}/branches/active`).pipe(
            map(branches => [...branches].sort((a, b) => {
                if (a.isMain && !b.isMain) return -1;
                if (!a.isMain && b.isMain) return 1;
                return a.name.localeCompare(b.name);
            }))
        );
    }

    saveBranch(branch: Branch): Observable<Branch> {
        if (branch.id) {
            return this.http.put<Branch>(`${this.apiUrl}/branches/${branch.id}`, branch);
        }
        return this.http.post<Branch>(`${this.apiUrl}/branches`, branch);
    }

    deleteBranch(id: string | number): Observable<void> {
        return this.http.delete<void>(`${this.apiUrl}/branches/${id}`);
    }

    setMainBranch(id: string | number): Observable<void> {
        return this.http.post<void>(`${this.apiUrl}/branches/${id}/set-main`, {});
    }

    private parseArrayField(value: unknown): string[] {
        if (Array.isArray(value)) {
            return value.map(item => String(item));
        }
        if (typeof value !== 'string' || !value.trim()) {
            return [];
        }
        try {
            const parsed = JSON.parse(value);
            return Array.isArray(parsed) ? parsed.map(item => String(item)) : [];
        } catch {
            return [];
        }
    }

    private cachedSettings: any = null;

    private normalizeSettings(settings: any): any {
        let allowPast = settings?.allow_schedule_past_dates ?? settings?.allowSchedulePastDates;
        let allowFuture = settings?.allow_schedule_future_dates ?? settings?.allowScheduleFutureDates;
        let studentStaffImageStorageType = 'UPLOAD';
        let studentCanDownloadStudyMaterial = true;
        let allowStudentLogin = false;
        let allowStaffLogin = true;

        const rawBasic = settings?.basic_settings ?? settings?.basicSettings;
        if (rawBasic) {
            try {
                const parsed = typeof rawBasic === 'string' ? JSON.parse(rawBasic) : rawBasic;
                if (parsed.allowPast !== undefined) {
                    allowPast = (parsed.allowPast === true || parsed.allowPast === 1 || parsed.allowPast === '1' || parsed.allowPast === 'true') ? 1 : 0;
                }
                if (parsed.allowFuture !== undefined) {
                    allowFuture = (parsed.allowFuture === true || parsed.allowFuture === 1 || parsed.allowFuture === '1' || parsed.allowFuture === 'true') ? 1 : 0;
                }
                if (parsed.studentStaffImageStorageType) {
                    studentStaffImageStorageType = parsed.studentStaffImageStorageType;
                }
                if (parsed.studentCanDownloadStudyMaterial !== undefined) {
                    studentCanDownloadStudyMaterial = (parsed.studentCanDownloadStudyMaterial === true || parsed.studentCanDownloadStudyMaterial === 1 || parsed.studentCanDownloadStudyMaterial === '1' || parsed.studentCanDownloadStudyMaterial === 'true');
                } else if (parsed.allowStudentDownloadStudyMaterial !== undefined) {
                    studentCanDownloadStudyMaterial = (parsed.allowStudentDownloadStudyMaterial === true || parsed.allowStudentDownloadStudyMaterial === 1 || parsed.allowStudentDownloadStudyMaterial === '1' || parsed.allowStudentDownloadStudyMaterial === 'true');
                }
                if (parsed.allowStudentLogin !== undefined) {
                    allowStudentLogin = (parsed.allowStudentLogin === true || parsed.allowStudentLogin === 1 || parsed.allowStudentLogin === '1' || parsed.allowStudentLogin === 'true');
                }
                if (parsed.allowStaffLogin !== undefined) {
                    allowStaffLogin = (parsed.allowStaffLogin === true || parsed.allowStaffLogin === 1 || parsed.allowStaffLogin === '1' || parsed.allowStaffLogin === 'true');
                }
            } catch { }
        }

        const normalized = {
            ...settings,
            basic_settings: rawBasic,
            basicSettings: rawBasic,
            allow_student_login: allowStudentLogin,
            allowStudentLogin: allowStudentLogin,
            allow_staff_login: allowStaffLogin,
            allowStaffLogin: allowStaffLogin,
            student_staff_image_storage_type: studentStaffImageStorageType,
            studentStaffImageStorageType: studentStaffImageStorageType,
            student_can_download_study_material: studentCanDownloadStudyMaterial,
            studentCanDownloadStudyMaterial: studentCanDownloadStudyMaterial,
            institute_name: settings?.institute_name ?? settings?.instituteName,
            registration_id: settings?.registration_id ?? settings?.registrationId,
            logo_path: settings?.logo_path ?? settings?.logoPath,
            reg_prefix: settings?.reg_prefix ?? settings?.regPrefix,
            reg_suffix: settings?.reg_suffix ?? settings?.regSuffix,
            reg_start_from: settings?.reg_start_from ?? settings?.regStartFrom,
            reg_mode: settings?.reg_mode ?? settings?.regMode,
            reg_last_number: settings?.reg_last_number ?? settings?.regLastNumber,
            staff_id_prefix: settings?.staff_id_prefix ?? settings?.staffIdPrefix,
            staff_id_suffix: settings?.staff_id_suffix ?? settings?.staffIdSuffix,
            staff_id_start_from: settings?.staff_id_start_from ?? settings?.staffIdStartFrom,
            staff_id_mode: settings?.staff_id_mode ?? settings?.staffIdMode,
            staff_id_last_number: settings?.staff_id_last_number ?? settings?.staffIdLastNumber,
            course_id_prefix: settings?.course_id_prefix ?? settings?.courseIdPrefix,
            course_id_suffix: settings?.course_id_suffix ?? settings?.courseIdSuffix,
            course_id_start_from: settings?.course_id_start_from ?? settings?.courseIdStartFrom,
            course_id_mode: settings?.course_id_mode ?? settings?.courseIdMode,
            course_id_last_number: settings?.course_id_last_number ?? settings?.courseIdLastNumber,
            appearance_color: settings?.appearance_color ?? settings?.appearanceColor,
            appearance_mode: settings?.appearance_mode ?? settings?.appearanceMode,
            admin_as_staff: settings?.admin_as_staff ?? settings?.adminAsStaff,
            allow_performance_exams: settings?.allow_performance_exams ?? settings?.allowPerformanceExams,
            enableMultipleBranches: settings?.enableMultipleBranches ?? settings?.enable_multiple_branches,
            enableStandardCourses: settings?.enableStandardCourses ?? settings?.enable_standard_courses,
            enable_standard_courses: settings?.enableStandardCourses ?? settings?.enable_standard_courses,
            allow_schedule_past_dates: allowPast ? 1 : 0,
            allowSchedulePastDates: allowPast ? 1 : 0,
            allow_schedule_future_dates: allowFuture ? 1 : 0,
            allowScheduleFutureDates: allowFuture ? 1 : 0,
            branch_settings: settings?.branch_settings ?? settings?.branchSettings,
            branchSettings: settings?.branch_settings ?? settings?.branchSettings
        };

        this.cachedSettings = normalized;
        return normalized;
    }

    getCachedStudentStaffImageStorageType(): 'UPLOAD' | 'GDRIVE' {
        return this.cachedSettings?.studentStaffImageStorageType || 'UPLOAD';
    }

    getCachedStudentCanDownloadStudyMaterial(): boolean {
        return this.cachedSettings?.studentCanDownloadStudyMaterial !== false;
    }
}
