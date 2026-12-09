package com.institute.controller;

import com.institute.dto.ApiResponse;
import com.institute.service.ReportsService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.*;

/**
 * Reports Controller
 * Migrated from: controllers/api/Reports.php (202 lines)
 */
@RestController
@RequestMapping("/api/reports")
public class ReportsController {

    private final ReportsService service;

    public ReportsController(ReportsService service) {
        this.service = service;
    }

    @GetMapping("/dashboard_stats")
    public ResponseEntity<ApiResponse> dashboardStats(@RequestParam(required = false) Map<String, String> filters) {
        return ResponseEntity.ok(ApiResponse.success(service.getDashboardStats(filters)));
    }

    @GetMapping("/recent_activities")
    public ResponseEntity<ApiResponse> recentActivities() {
        return ResponseEntity.ok(ApiResponse.success(service.getRecentActivities()));
    }

    @GetMapping("/upcoming_deadlines")
    public ResponseEntity<ApiResponse> upcomingDeadlines() {
        return ResponseEntity.ok(ApiResponse.success(service.getUpcomingDeadlines()));
    }

    @GetMapping("/attendance_report")
    public ResponseEntity<ApiResponse> attendanceReport(@RequestParam(required = false) Map<String, String> filters) {
        return ResponseEntity.ok(ApiResponse.success(service.getAttendanceReport(filters)));
    }

    @GetMapping("/attendance_analytics")
    public ResponseEntity<ApiResponse> attendanceAnalytics(@RequestParam(required = false) Map<String, String> filters) {
        return ResponseEntity.ok(ApiResponse.success(service.getAttendanceAnalytics(filters)));
    }

    @GetMapping("/profit_loss")
    public ResponseEntity<ApiResponse> profitLoss(@RequestParam(required = false) Map<String, String> filters) {
        return ResponseEntity.ok(ApiResponse.success(service.getProfitLoss(filters)));
    }

    @GetMapping("/fees_diary")
    public ResponseEntity<ApiResponse> feesDiary(@RequestParam(required = false) Map<String, String> filters) {
        return ResponseEntity.ok(ApiResponse.success(service.getFeesDiary(filters)));
    }

    @GetMapping("/expenses_report")
    public ResponseEntity<ApiResponse> expensesReport(@RequestParam(required = false) Map<String, String> filters) {
        return ResponseEntity.ok(ApiResponse.success(service.getExpensesReport(filters)));
    }

    @GetMapping("/batch_performance")
    public ResponseEntity<ApiResponse> batchPerformance(@RequestParam(required = false) Map<String, String> filters) {
        return ResponseEntity.ok(ApiResponse.success(service.getBatchPerformance(filters)));
    }

    @GetMapping("/course_revenue")
    public ResponseEntity<ApiResponse> courseRevenue(@RequestParam(required = false) Map<String, String> filters) {
        return ResponseEntity.ok(ApiResponse.success(service.getCourseRevenue(filters)));
    }

    @GetMapping("/enrollment_trends")
    public ResponseEntity<ApiResponse> enrollmentTrends(@RequestParam(required = false) Map<String, String> filters) {
        String tenantId = com.institute.tenant.TenantContext.getTenantId();
        return ResponseEntity.ok(ApiResponse.success(service.getEnrollmentTrends(filters, tenantId)));
    }

    @GetMapping("/student_map")
    public ResponseEntity<ApiResponse> studentMap(@RequestParam(required = false) Map<String, String> filters) {
        return ResponseEntity.ok(ApiResponse.success(service.getStudentMap(filters)));
    }

    @GetMapping("/audit_logs")
    public ResponseEntity<ApiResponse> auditLogs(@RequestParam(required = false) Map<String, String> filters) {
        return ResponseEntity.ok(ApiResponse.success(service.getAuditLogs(filters)));
    }

    @GetMapping("/staff_worklog")
    public ResponseEntity<ApiResponse> staffWorklog(@RequestParam(required = false) Map<String, String> filters) {
        return ResponseEntity.ok(ApiResponse.success(service.getStaffWorklog(filters)));
    }

    @GetMapping("/day_book")
    public ResponseEntity<ApiResponse> dayBook(@RequestParam(name = "date", required = false) String dateStr) {
        java.time.LocalDate date = dateStr != null && !dateStr.isBlank() ? java.time.LocalDate.parse(dateStr) : java.time.LocalDate.now();
        return ResponseEntity.ok(ApiResponse.success(service.getDayBookData(date)));
    }

    @GetMapping("/due_reminders")
    public ResponseEntity<ApiResponse> dueReminders() {
        return ResponseEntity.ok(ApiResponse.success(service.getDueReminders()));
    }

    // =========================================================================
    // 🚀 NEW COMPREHENSIVE REPORTS ENGINE ENDPOINTS
    // =========================================================================

    @GetMapping("/students/master")
    public ResponseEntity<ApiResponse> studentMasterReport(@RequestParam(required = false) Map<String, String> filters) {
        return ResponseEntity.ok(ApiResponse.success(service.getStudentMasterReport(filters)));
    }

    @GetMapping("/students/admissions")
    public ResponseEntity<ApiResponse> studentAdmissionsReport(@RequestParam(required = false) Map<String, String> filters) {
        return ResponseEntity.ok(ApiResponse.success(service.getStudentAdmissionsReport(filters)));
    }

    @GetMapping("/students/defaulters")
    public ResponseEntity<ApiResponse> feeDefaultersReport(@RequestParam(required = false) Map<String, String> filters) {
        return ResponseEntity.ok(ApiResponse.success(service.getFeeDefaultersReport(filters)));
    }

    @GetMapping("/students/demographics")
    public ResponseEntity<ApiResponse> studentDemographicsReport(@RequestParam(required = false) Map<String, String> filters) {
        return ResponseEntity.ok(ApiResponse.success(service.getStudentMap(filters)));
    }

    @GetMapping("/fees/collections")
    public ResponseEntity<ApiResponse> feeCollectionRegister(@RequestParam(required = false) Map<String, String> filters) {
        return ResponseEntity.ok(ApiResponse.success(service.getFeeCollectionRegister(filters)));
    }

    @GetMapping("/fees/course_realization")
    public ResponseEntity<ApiResponse> courseRealizationReport(@RequestParam(required = false) Map<String, String> filters) {
        return ResponseEntity.ok(ApiResponse.success(service.getCourseRealizationReport(filters)));
    }

    @GetMapping("/fees/daily_book")
    public ResponseEntity<ApiResponse> dailyBookReport(@RequestParam(name = "date", required = false) String dateStr) {
        java.time.LocalDate date = dateStr != null && !dateStr.isBlank() ? java.time.LocalDate.parse(dateStr) : java.time.LocalDate.now();
        return ResponseEntity.ok(ApiResponse.success(service.getDayBookData(date)));
    }

    @GetMapping("/attendance/daily")
    public ResponseEntity<ApiResponse> dailyAttendanceReport(@RequestParam(required = false) Map<String, String> filters) {
        return ResponseEntity.ok(ApiResponse.success(service.getDailyAttendanceReport(filters)));
    }

    @GetMapping("/attendance/low_attendance")
    public ResponseEntity<ApiResponse> lowAttendanceAlertReport(@RequestParam(required = false) Map<String, String> filters) {
        return ResponseEntity.ok(ApiResponse.success(service.getLowAttendanceAlertReport(filters)));
    }

    @GetMapping("/attendance/batches")
    public ResponseEntity<ApiResponse> batchAttendanceComparison(@RequestParam(required = false) Map<String, String> filters) {
        return ResponseEntity.ok(ApiResponse.success(service.getBatchAttendanceComparison(filters)));
    }

    @GetMapping("/attendance/staff")
    public ResponseEntity<ApiResponse> staffAttendanceReport(@RequestParam(required = false) Map<String, String> filters) {
        return ResponseEntity.ok(ApiResponse.success(service.getStaffAttendanceReport(filters)));
    }

    @GetMapping("/exams/results_master")
    public ResponseEntity<ApiResponse> examResultsMasterReport(@RequestParam(required = false) Map<String, String> filters) {
        return ResponseEntity.ok(ApiResponse.success(service.getExamResultsMasterReport(filters)));
    }

    @GetMapping("/exams/rankings")
    public ResponseEntity<ApiResponse> studentRankingsReport(@RequestParam(required = false) Map<String, String> filters) {
        return ResponseEntity.ok(ApiResponse.success(service.getStudentRankingsReport(filters)));
    }

    @GetMapping("/batches/roster")
    public ResponseEntity<ApiResponse> batchCapacityRoster(@RequestParam(required = false) Map<String, String> filters) {
        return ResponseEntity.ok(ApiResponse.success(service.getBatchCapacityRoster(filters)));
    }

    @GetMapping("/staff/workload")
    public ResponseEntity<ApiResponse> facultyWorkloadReport(@RequestParam(required = false) Map<String, String> filters) {
        return ResponseEntity.ok(ApiResponse.success(service.getFacultyWorkloadReport(filters)));
    }

    @GetMapping("/schedule/timetable_log")
    public ResponseEntity<ApiResponse> scheduleTimetableLog(@RequestParam(required = false) Map<String, String> filters) {
        return ResponseEntity.ok(ApiResponse.success(service.getScheduleTimetableLog(filters)));
    }

    @GetMapping("/executive/branch_compare")
    public ResponseEntity<ApiResponse> branchComparisonReport() {
        return ResponseEntity.ok(ApiResponse.success(service.getBranchComparisonReport()));
    }

    @GetMapping("/executive/kpi_snapshot")
    public ResponseEntity<ApiResponse> executiveSnapshot(@RequestParam(required = false) Map<String, String> filters) {
        return ResponseEntity.ok(ApiResponse.success(service.getExecutiveSnapshot(filters)));
    }
}
