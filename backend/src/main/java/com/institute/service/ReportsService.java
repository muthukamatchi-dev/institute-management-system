package com.institute.service;

import com.institute.dto.reports.*;
import com.institute.model.*;
import com.institute.repository.*;
import com.institute.tenant.TenantContext;
import org.springframework.stereotype.Service;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class ReportsService {

    private final StudentRepository studentRepo;
    private final BatchRepository batchRepo;
    private final CourseRepository courseRepo;
    private final FeeRepository feeRepo;
    private final ReceiptRepository receiptRepo;
    private final ExpenseRepository expenseRepo;
    private final AttendanceRepository attendanceRepo;
    private final ActivityLogRepository activityLogRepo;
    private final StaffRepository staffRepo;
    private final ExamSubmissionRepository examSubmissionRepo;
    private final ExamRepository examRepo;
    private final ScheduledClassRepository scheduledClassRepo;
    private final StaffAttendanceRepository staffAttendanceRepo;
    private final BranchRepository branchRepo;
    private final ExamEntryRepository examEntryRepo;
    private final ExamEntryStudentResultRepository examEntryStudentResultRepo;
    private final jakarta.persistence.EntityManager entityManager;

    public ReportsService(StudentRepository studentRepo, BatchRepository batchRepo,
                          CourseRepository courseRepo, FeeRepository feeRepo,
                          ReceiptRepository receiptRepo, ExpenseRepository expenseRepo,
                          AttendanceRepository attendanceRepo, ActivityLogRepository activityLogRepo,
                          StaffRepository staffRepo, ExamSubmissionRepository examSubmissionRepo,
                          ExamRepository examRepo, ScheduledClassRepository scheduledClassRepo,
                          StaffAttendanceRepository staffAttendanceRepo,
                          BranchRepository branchRepo,
                          ExamEntryRepository examEntryRepo,
                          ExamEntryStudentResultRepository examEntryStudentResultRepo,
                          jakarta.persistence.EntityManager entityManager) {
        this.studentRepo = studentRepo;
        this.batchRepo = batchRepo;
        this.courseRepo = courseRepo;
        this.feeRepo = feeRepo;
        this.receiptRepo = receiptRepo;
        this.expenseRepo = expenseRepo;
        this.attendanceRepo = attendanceRepo;
        this.activityLogRepo = activityLogRepo;
        this.staffRepo = staffRepo;
        this.examSubmissionRepo = examSubmissionRepo;
        this.examRepo = examRepo;
        this.scheduledClassRepo = scheduledClassRepo;
        this.staffAttendanceRepo = staffAttendanceRepo;
        this.branchRepo = branchRepo;
        this.examEntryRepo = examEntryRepo;
        this.examEntryStudentResultRepo = examEntryStudentResultRepo;
        this.entityManager = entityManager;
    }

    private DateRange parseRange(Map<String, String> filters) {
        LocalDate from = null;
        LocalDate to = LocalDate.now();

        if (filters != null) {
            String range = filters.get("range");
            if (range != null && !range.isBlank()) {
                LocalDate today = LocalDate.now();
                switch (range.toLowerCase().trim()) {
                    case "today" -> {
                        from = today;
                        to = today;
                    }
                    case "yesterday" -> {
                        from = today.minusDays(1);
                        to = from;
                    }
                    case "this_week", "week" -> {
                        from = today.minusDays(today.getDayOfWeek().getValue() - 1L);
                        to = today;
                    }
                    case "last_week" -> {
                        LocalDate thisWeekStart = today.minusDays(today.getDayOfWeek().getValue() - 1L);
                        from = thisWeekStart.minusWeeks(1);
                        to = thisWeekStart.minusDays(1);
                    }
                    case "this_month", "month" -> {
                        from = today.withDayOfMonth(1);
                        to = today;
                    }
                    case "last_month" -> {
                        LocalDate lastMonth = today.minusMonths(1);
                        from = lastMonth.withDayOfMonth(1);
                        to = lastMonth.withDayOfMonth(lastMonth.lengthOfMonth());
                    }
                    case "this_quarter", "quarter" -> {
                        int currentQuarterStartMonth = ((today.getMonthValue() - 1) / 3) * 3 + 1;
                        from = LocalDate.of(today.getYear(), currentQuarterStartMonth, 1);
                        to = today;
                    }
                    case "last_quarter" -> {
                        LocalDate thisQuarterStart = LocalDate.of(today.getYear(), ((today.getMonthValue() - 1) / 3) * 3 + 1, 1);
                        LocalDate lastQuarterRef = thisQuarterStart.minusMonths(1);
                        int lastQuarterStartMonth = ((lastQuarterRef.getMonthValue() - 1) / 3) * 3 + 1;
                        from = LocalDate.of(lastQuarterRef.getYear(), lastQuarterStartMonth, 1);
                        to = from.plusMonths(3).minusDays(1);
                    }
                    case "this_fiscal_year", "fiscal_year", "academic_year" -> {
                        int fiscalStartYear = today.getMonthValue() >= 4 ? today.getYear() : today.getYear() - 1;
                        from = LocalDate.of(fiscalStartYear, 4, 1);
                        to = today;
                    }
                    case "last_fiscal_year" -> {
                        int fiscalStartYear = today.getMonthValue() >= 4 ? today.getYear() - 1 : today.getYear() - 2;
                        from = LocalDate.of(fiscalStartYear, 4, 1);
                        to = from.plusYears(1).minusDays(1);
                    }
                    case "this_year", "year" -> {
                        from = LocalDate.of(today.getYear(), 1, 1);
                        to = today;
                    }
                    case "last_6_months" -> {
                        from = today.minusMonths(6);
                        to = today;
                    }
                    case "last_12_months" -> {
                        from = today.minusMonths(12);
                        to = today;
                    }
                    case "all_time", "all" -> {
                        from = LocalDate.of(2020, 1, 1);
                        to = today.plusDays(1);
                    }
                    default -> {
                    }
                }
            }

            if (filters.containsKey("date_from") && filters.get("date_from") != null && !filters.get("date_from").isBlank()) {
                from = LocalDate.parse(filters.get("date_from"));
            } else if (filters.containsKey("from") && filters.get("from") != null && !filters.get("from").isBlank()) {
                from = LocalDate.parse(filters.get("from"));
            } else if (filters.containsKey("start") && filters.get("start") != null && !filters.get("start").isBlank()) {
                from = LocalDate.parse(filters.get("start"));
            }
            
            if (filters.containsKey("date_to") && filters.get("date_to") != null && !filters.get("date_to").isBlank()) {
                to = LocalDate.parse(filters.get("date_to"));
            } else if (filters.containsKey("to") && filters.get("to") != null && !filters.get("to").isBlank()) {
                to = LocalDate.parse(filters.get("to"));
            } else if (filters.containsKey("end") && filters.get("end") != null && !filters.get("end").isBlank()) {
                to = LocalDate.parse(filters.get("end"));
            }
        }
        
        if (from == null) from = LocalDate.now().minusMonths(6);
        return new DateRange(from, to);
    }

    private static class DateRange {
        LocalDate from;
        LocalDate to;
        DateRange(LocalDate f, LocalDate t) { this.from = f; this.to = t; }
    }

    // 1. PROFIT & LOSS
    public ProfitLossReportDTO getProfitLoss(Map<String, String> filters) {
        DateRange range = parseRange(filters);
        String tenantId = TenantContext.getTenantId();

        BigDecimal revenue = receiptRepo.sumAmountPaidBetween(range.from, range.to);
        BigDecimal expenses = expenseRepo.sumAmountBetween(range.from, range.to);
        
        List<Object[]> monthlyRev = receiptRepo.getMonthlyRevenue(range.from, range.to, tenantId);
        List<Object[]> monthlyExp = expenseRepo.getMonthlyExpenses(range.from, range.to, tenantId);

        Map<String, MonthlyTrendDTO> trendMap = new TreeMap<>();
        for (Object[] row : monthlyRev) {
            String month = (String) row[0];
            BigDecimal val = (BigDecimal) row[1];
            trendMap.put(month, MonthlyTrendDTO.builder().month(month).revenue(val).expenses(BigDecimal.ZERO).build());
        }
        for (Object[] row : monthlyExp) {
            String month = (String) row[0];
            BigDecimal val = (BigDecimal) row[1];
            MonthlyTrendDTO dto = trendMap.getOrDefault(month, MonthlyTrendDTO.builder().month(month).revenue(BigDecimal.ZERO).build());
            dto.setExpenses(val);
            trendMap.put(month, dto);
        }

        List<ExpenseBreakdownDTO> breakdown = expenseRepo.getExpenseStatsByCategory().stream()
                .map(row -> ExpenseBreakdownDTO.builder().category((String) row[0]).total((BigDecimal) row[1]).build())
                .collect(Collectors.toList());

        return ProfitLossReportDTO.builder()
                .totalRevenue(revenue)
                .totalExpenses(expenses)
                .netProfit(revenue.subtract(expenses))
                .expenseBreakdown(breakdown)
                .monthlyTrends(new ArrayList<>(trendMap.values()))
                .build();
    }

    // 2. FEES DIARY
    public List<FeesDiaryDTO> getFeesDiary(Map<String, String> filters) {
        DateRange range = parseRange(filters);
        List<Receipt> receipts = receiptRepo.findAllByOrderByPaymentDateDesc();
        
        return receipts.stream()
                .filter(r -> !r.getPaymentDate().isBefore(range.from) && !r.getPaymentDate().isAfter(range.to))
                .map(r -> {
                    Student s = studentRepo.findById(r.getStudentId()).orElse(null);
                    Course c = s != null && s.getCourseId() != null ? courseRepo.findById(s.getCourseId()).orElse(null) : null;
                    
                    return FeesDiaryDTO.builder()
                            .receiptNo(r.getReceiptNo())
                            .studentName(s != null ? s.getName() : "Unknown")
                            .courseName(c != null ? c.getName() : "N/A")
                            .date(r.getPaymentDate())
                            .amount(r.getAmountPaid())
                            .method(r.getPaymentMethod())
                            .build();
                })
                .collect(Collectors.toList());
    }

    // 3. EXPENSES REPORT
    public List<ExpenseReportDTO> getExpensesReport(Map<String, String> filters) {
        DateRange range = parseRange(filters);
        List<Expense> expenses = expenseRepo.findAllByOrderByExpenseDateDesc();
        
        return expenses.stream()
                .filter(e -> !e.getExpenseDate().isBefore(range.from) && !e.getExpenseDate().isAfter(range.to))
                .map(e -> ExpenseReportDTO.builder()
                        .title(e.getTitle())
                        .category(e.getCategory())
                        .amount(e.getAmount())
                        .expense_date(e.getExpenseDate())
                        .payment_method(e.getPaymentMethod())
                        .description(e.getDescription())
                        .reference_no(e.getReferenceNo())
                        .created_by_name("Administrator")
                        .build())
                .collect(Collectors.toList());
    }

    // 4. ATTENDANCE GLANCE
    public Object getAttendanceReport(Map<String, String> filters) {
        DateRange range = parseRange(filters);
        String tenantId = TenantContext.getTenantId();
        
        // 1. Build base query
        StringBuilder queryBuilder = new StringBuilder();
        queryBuilder.append("SELECT s.id, s.name as student_name, s.reg_number, s.gender, s.status as student_status, ")
            .append("b.batch_name, c.name as course_name, ")
            .append("COALESCE(att.total, 0) as total_sessions, ")
            .append("COALESCE(att.present, 0) as present_count, ")
            .append("COALESCE(att.absent, 0) as absent_count, ")
            .append("COALESCE(att.late, 0) as late_count, ")
            .append("COALESCE(att.leave_cnt, 0) as leave_count, ")
            .append("CASE WHEN COALESCE(att.total, 0) > 0 THEN ROUND((COALESCE(att.present, 0) * 100.0) / att.total, 2) ELSE 0.0 END as percentage ")
            .append("FROM students s ")
            .append("LEFT JOIN batches b ON b.id = (CASE WHEN :batchIdForJoin IS NULL THEN s.batch_id ELSE :batchIdForJoin END) ")
            .append("LEFT JOIN courses c ON s.course_id = c.id ")
            .append("LEFT JOIN ( ")
            .append("  SELECT student_id, COUNT(*) as total, ")
            .append("  SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) as present, ")
            .append("  SUM(CASE WHEN status = 'absent' THEN 1 ELSE 0 END) as absent, ")
            .append("  SUM(CASE WHEN status = 'late' THEN 1 ELSE 0 END) as late, ")
            .append("  SUM(CASE WHEN status = 'leave' THEN 1 ELSE 0 END) as leave_cnt ")
            .append("  FROM attendance ")
            .append("  WHERE attendance_date BETWEEN :start AND :end ")
            .append("  AND (tenant_id = :tenantId OR :tenantId = 'SYSTEM') ")
            .append("  GROUP BY student_id ")
            .append(") att ON s.id = att.student_id ")
            .append("WHERE (s.tenant_id = :tenantId OR :tenantId = 'SYSTEM') ");

        // We will store parameter values in a map
        Map<String, Object> params = new HashMap<>();
        params.put("start", range.from);
        params.put("end", range.to);
        params.put("tenantId", tenantId);

        Long batchIdForJoin = null;
        if (filters != null) {
            String batchIdStr = filters.get("batch_id");
            if (batchIdStr != null && !batchIdStr.isBlank() && !"all".equals(batchIdStr)) {
                batchIdForJoin = Long.valueOf(batchIdStr);
            }
        }
        params.put("batchIdForJoin", batchIdForJoin);

        // Add filter conditions
        if (filters != null) {
            String search = filters.get("search");
            if (search != null && !search.isBlank()) {
                queryBuilder.append("AND (s.name LIKE :search OR s.reg_number LIKE :search OR CAST(s.id AS CHAR) LIKE :search) ");
                params.put("search", "%" + search + "%");
            }
            String studentName = filters.get("studentName");
            if (studentName != null && !studentName.isBlank()) {
                queryBuilder.append("AND s.name LIKE :studentName ");
                params.put("studentName", "%" + studentName + "%");
            }
            String regNumber = filters.get("regNumber");
            if (regNumber != null && !regNumber.isBlank()) {
                queryBuilder.append("AND s.reg_number LIKE :regNumber ");
                params.put("regNumber", "%" + regNumber + "%");
            }
            String studentIdStr = filters.get("studentId");
            if (studentIdStr != null && !studentIdStr.isBlank()) {
                queryBuilder.append("AND CAST(s.id AS CHAR) LIKE :studentId ");
                params.put("studentId", "%" + studentIdStr + "%");
            }
            String courseIdStr = filters.get("course_id");
            if (courseIdStr != null && !courseIdStr.isBlank() && !"all".equals(courseIdStr)) {
                queryBuilder.append("AND s.course_id = :courseId ");
                params.put("courseId", Long.valueOf(courseIdStr));
            }
            String batchIdStr = filters.get("batch_id");
            if (batchIdStr != null && !batchIdStr.isBlank() && !"all".equals(batchIdStr)) {
                queryBuilder.append("AND (s.batch_id = :batchId OR s.id IN (SELECT sb.student_id FROM student_batches sb WHERE sb.batch_id = :batchId)) ");
                params.put("batchId", Long.valueOf(batchIdStr));
            }
            String subject = filters.get("subject");
            if (subject != null && !subject.isBlank() && !"all".equals(subject)) {
                queryBuilder.append("AND s.selected_subjects LIKE :subject ");
                params.put("subject", "%" + subject + "%");
            }
            String branchIdStr = filters.get("branch_id");
            if (branchIdStr != null && !branchIdStr.isBlank() && !"all".equals(branchIdStr)) {
                queryBuilder.append("AND s.branch_id = :branchId ");
                params.put("branchId", Long.valueOf(branchIdStr));
            }
            String gender = filters.get("gender");
            if (gender != null && !gender.isBlank() && !"all".equals(gender)) {
                queryBuilder.append("AND s.gender = :gender ");
                params.put("gender", gender);
            }
            String activeStatus = filters.get("activeStatus");
            if (activeStatus != null && !activeStatus.isBlank() && !"all".equals(activeStatus)) {
                queryBuilder.append("AND s.status = :activeStatus ");
                params.put("activeStatus", activeStatus);
            }
            
            String attendanceStatus = filters.get("attendanceStatus");
            if ("Present".equalsIgnoreCase(attendanceStatus)) {
                queryBuilder.append("AND COALESCE(att.present, 0) > 0 ");
            } else if ("Absent".equalsIgnoreCase(attendanceStatus)) {
                queryBuilder.append("AND COALESCE(att.absent, 0) > 0 ");
            }

            String percentFilter = filters.get("percentFilter");
            if (percentFilter != null && !percentFilter.isBlank()) {
                switch (percentFilter) {
                    case "below_50" -> queryBuilder.append("AND (COALESCE(att.total, 0) = 0 OR (COALESCE(att.present, 0) * 100.0) / att.total < 50.0) ");
                    case "below_60" -> queryBuilder.append("AND (COALESCE(att.total, 0) = 0 OR (COALESCE(att.present, 0) * 100.0) / att.total < 60.0) ");
                    case "below_75" -> queryBuilder.append("AND (COALESCE(att.total, 0) = 0 OR (COALESCE(att.present, 0) * 100.0) / att.total < 75.0) ");
                    case "above_75" -> queryBuilder.append("AND COALESCE(att.total, 0) > 0 AND (COALESCE(att.present, 0) * 100.0) / att.total >= 75.0 ");
                    case "above_90" -> queryBuilder.append("AND COALESCE(att.total, 0) > 0 AND (COALESCE(att.present, 0) * 100.0) / att.total >= 90.0 ");
                    case "perfect" -> queryBuilder.append("AND COALESCE(att.total, 0) > 0 AND COALESCE(att.present, 0) = att.total ");
                    case "custom" -> {
                        String minP = filters.get("minPercent");
                        String maxP = filters.get("maxPercent");
                        if (minP != null && !minP.isBlank()) {
                            queryBuilder.append("AND (COALESCE(att.present, 0) * 100.0) / COALESCE(att.total, 1) >= :minP ");
                            params.put("minP", Double.valueOf(minP));
                        }
                        if (maxP != null && !maxP.isBlank()) {
                            queryBuilder.append("AND (COALESCE(att.present, 0) * 100.0) / COALESCE(att.total, 1) <= :maxP ");
                            params.put("maxP", Double.valueOf(maxP));
                        }
                    }
                }
            }

            String specialFilter = filters.get("specialFilter");
            if (specialFilter != null && !specialFilter.isBlank()) {
                switch (specialFilter) {
                    case "below_threshold" -> {
                        String thresh = filters.getOrDefault("threshold", "75");
                        queryBuilder.append("AND (COALESCE(att.total, 0) = 0 OR (COALESCE(att.present, 0) * 100.0) / att.total < :thresh) ");
                        params.put("thresh", Double.valueOf(thresh));
                    }
                    case "consecutive_absent" -> {
                        int consecDays = Integer.parseInt(filters.getOrDefault("consecDays", "3"));
                        queryBuilder.append("AND s.id IN ( ")
                            .append("  SELECT DISTINCT student_id FROM ( ")
                            .append("    SELECT student_id, status, COUNT(*) as consec_count FROM ( ")
                            .append("      SELECT student_id, status, ")
                            .append("      ROW_NUMBER() OVER (PARTITION BY student_id ORDER BY attendance_date) - ")
                            .append("      ROW_NUMBER() OVER (PARTITION BY student_id, status ORDER BY attendance_date) AS grp ")
                            .append("      FROM attendance ")
                            .append("      WHERE (tenant_id = :tenantId OR :tenantId = 'SYSTEM') ")
                            .append("    ) t ")
                            .append("    WHERE status = 'absent' ")
                            .append("    GROUP BY student_id, grp ")
                            .append("  ) t2 WHERE consec_count >= :consecDays ")
                            .append(") ");
                        params.put("consecDays", consecDays);
                    }
                    case "late_more_than" -> {
                        int lateLimit = Integer.parseInt(filters.getOrDefault("lateLimit", "3"));
                        queryBuilder.append("AND COALESCE(att.late, 0) > :lateLimit ");
                        params.put("lateLimit", lateLimit);
                    }
                    case "leave_more_than" -> {
                        int leaveLimit = Integer.parseInt(filters.getOrDefault("leaveLimit", "3"));
                        queryBuilder.append("AND COALESCE(att.leave_cnt, 0) > :leaveLimit ");
                        params.put("leaveLimit", leaveLimit);
                    }
                    case "not_marked" -> {
                        queryBuilder.append("AND COALESCE(att.total, 0) = 0 ");
                    }
                    case "warning" -> {
                        queryBuilder.append("AND COALESCE(att.total, 0) > 0 AND (COALESCE(att.present, 0) * 100.0) / att.total < 75.0 ");
                    }
                }
            }
        }

        // 2. Count Total Elements
        String countQueryStr = "SELECT COUNT(*) FROM (" + queryBuilder.toString() + ") countTable";
        jakarta.persistence.Query countQuery = entityManager.createNativeQuery(countQueryStr);
        for (Map.Entry<String, Object> entry : params.entrySet()) {
            countQuery.setParameter(entry.getKey(), entry.getValue());
        }
        long totalElements = ((Number) countQuery.getSingleResult()).longValue();

        // 3. Sorting
        String sortColumn = "student_name";
        String sortDirection = "ASC";
        if (filters != null) {
            if (filters.containsKey("sortColumn") && !filters.get("sortColumn").isBlank()) {
                sortColumn = filters.get("sortColumn");
            }
            if (filters.containsKey("sortDirection") && !filters.get("sortDirection").isBlank()) {
                sortDirection = filters.get("sortDirection").toUpperCase();
                if (!"ASC".equals(sortDirection) && !"DESC".equals(sortDirection)) {
                    sortDirection = "ASC";
                }
            }
        }

        String sqlSortColumn = switch (sortColumn) {
            case "student_name" -> "s.name";
            case "reg_number" -> "s.reg_number";
            case "batch_name" -> "b.batch_name";
            case "course_name" -> "c.name";
            case "total_sessions" -> "total_sessions";
            case "present_count" -> "present_count";
            case "absent_count" -> "absent_count";
            case "late_count" -> "late_count";
            case "leave_count" -> "leave_count";
            case "percentage" -> "percentage";
            default -> "s.name";
        };

        queryBuilder.append("ORDER BY ").append(sqlSortColumn).append(" ").append(sortDirection).append(" ");

        // 4. Pagination limits
        int page = 0;
        int size = -1;
        if (filters != null) {
            if (filters.containsKey("page")) {
                page = Integer.parseInt(filters.get("page"));
            }
            if (filters.containsKey("size")) {
                size = Integer.parseInt(filters.get("size"));
            }
        }

        jakarta.persistence.Query query = entityManager.createNativeQuery(queryBuilder.toString());
        for (Map.Entry<String, Object> entry : params.entrySet()) {
            query.setParameter(entry.getKey(), entry.getValue());
        }

        if (size > 0) {
            query.setFirstResult(page * size);
            query.setMaxResults(size);
        }

        List<Object[]> rows = query.getResultList();
        List<AttendanceGlanceDTO> content = rows.stream().map(row -> {
            Long studentId = ((Number) row[0]).longValue();
            String name = (String) row[1];
            String regNumber = (String) row[2];
            String gender = (String) row[3];
            String studentStatus = (String) row[4];
            String batchName = (String) row[5];
            String courseName = (String) row[6];
            Long total = ((Number) row[7]).longValue();
            Long present = ((Number) row[8]).longValue();
            Long absent = ((Number) row[9]).longValue();
            Long late = ((Number) row[10]).longValue();
            Long leave = ((Number) row[11]).longValue();
            Double pct = ((Number) row[12]).doubleValue();

            return AttendanceGlanceDTO.builder()
                .student_id(studentId)
                .student_name(name)
                .reg_number(regNumber != null ? regNumber : "N/A")
                .batch_name(batchName != null ? batchName : "N/A")
                .course_name(courseName != null ? courseName : "N/A")
                .gender(gender != null ? gender : "N/A")
                .student_status(studentStatus)
                .total_sessions(total)
                .present_count(present)
                .absent_count(absent)
                .late_count(late)
                .leave_count(leave)
                .percentage(pct)
                .build();
        }).collect(Collectors.toList());

        Map<String, Object> response = new HashMap<>();
        response.put("content", content);
        response.put("totalElements", totalElements);
        response.put("totalPages", size > 0 ? (int) Math.ceil((double) totalElements / size) : 1);
        response.put("page", page);
        response.put("size", size);
        return response;
    }

    public Map<String, Object> getAttendanceAnalytics(Map<String, String> filters) {
        DateRange range = parseRange(filters);
        String tenantId = TenantContext.getTenantId();

        Map<String, String> baseFilters = new HashMap<>(filters != null ? filters : Collections.emptyMap());
        baseFilters.put("size", "5");
        baseFilters.put("page", "0");

        // Perfect attendance (100% and total_sessions > 0)
        Map<String, String> perfectFilters = new HashMap<>(baseFilters);
        perfectFilters.put("percentFilter", "perfect");
        perfectFilters.put("sortColumn", "student_name");
        perfectFilters.put("sortDirection", "ASC");
        Map<String, Object> perfectRes = (Map<String, Object>) getAttendanceReport(perfectFilters);

        // Lowest attendance
        Map<String, String> lowestFilters = new HashMap<>(baseFilters);
        lowestFilters.put("sortColumn", "percentage");
        lowestFilters.put("sortDirection", "ASC");
        Map<String, Object> lowestRes = (Map<String, Object>) getAttendanceReport(lowestFilters);

        // Frequently absent (highest absent count)
        Map<String, String> absentFilters = new HashMap<>(baseFilters);
        absentFilters.put("sortColumn", "absent_count");
        absentFilters.put("sortDirection", "DESC");
        Map<String, Object> absentRes = (Map<String, Object>) getAttendanceReport(absentFilters);

        // Consecutive Absentees
        String consecutiveSql = "SELECT s.id, s.name, b.batch_name, consec_count " +
            "FROM ( " +
            "  SELECT student_id, MAX(consec_count) as consec_count FROM ( " +
            "    SELECT student_id, status, COUNT(*) as consec_count FROM ( " +
            "      SELECT student_id, status, " +
            "      ROW_NUMBER() OVER (PARTITION BY student_id ORDER BY attendance_date) - " +
            "      ROW_NUMBER() OVER (PARTITION BY student_id, status ORDER BY attendance_date) AS grp " +
            "      FROM attendance " +
            "      WHERE (tenant_id = :tenantId OR :tenantId = 'SYSTEM') " +
            "    ) t " +
            "    WHERE status = 'absent' " +
            "    GROUP BY student_id, grp " +
            "  ) t2 GROUP BY student_id " +
            ") consec " +
            "JOIN students s ON consec.student_id = s.id " +
            "LEFT JOIN batches b ON s.batch_id = b.id " +
            "ORDER BY consec_count DESC LIMIT 5";
        jakarta.persistence.Query consecQuery = entityManager.createNativeQuery(consecutiveSql);
        consecQuery.setParameter("tenantId", tenantId);
        List<Object[]> consecRows = consecQuery.getResultList();
        List<Map<String, Object>> consecutiveAbsentees = consecRows.stream().map(row -> {
            Map<String, Object> map = new LinkedHashMap<>();
            map.put("student_id", ((Number) row[0]).longValue());
            map.put("student_name", row[1]);
            map.put("batch_name", row[2] != null ? row[2] : "N/A");
            map.put("consec_count", ((Number) row[3]).longValue());
            return map;
        }).collect(Collectors.toList());

        // Monthly comparison
        String monthlySql = "SELECT " +
            "DATE_FORMAT(attendance_date, '%b %Y') as month_label, " +
            "ROUND((SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) * 100.0) / COUNT(*), 2) as val, " +
            "DATE_FORMAT(attendance_date, '%Y-%m') as sort_label " +
            "FROM attendance " +
            "WHERE attendance_date >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH) " +
            "AND (tenant_id = :tenantId OR :tenantId = 'SYSTEM') " +
            "GROUP BY month_label, sort_label " +
            "ORDER BY sort_label ASC";
        jakarta.persistence.Query monthlyQuery = entityManager.createNativeQuery(monthlySql);
        monthlyQuery.setParameter("tenantId", tenantId);
        List<Object[]> monthlyRows = monthlyQuery.getResultList();
        List<Map<String, Object>> monthlyComparison = monthlyRows.stream().map(row -> {
            Map<String, Object> map = new LinkedHashMap<>();
            map.put("month", row[0]);
            map.put("percentage", ((Number) row[1]).doubleValue());
            return map;
        }).collect(Collectors.toList());

        Map<String, Object> analytics = new HashMap<>();
        analytics.put("perfectAttendance", perfectRes.get("content"));
        analytics.put("lowestAttendance", lowestRes.get("content"));
        analytics.put("frequentlyAbsent", absentRes.get("content"));
        analytics.put("consecutiveAbsentees", consecutiveAbsentees);
        analytics.put("monthlyComparison", monthlyComparison);
        return analytics;
    }

    // 5. BATCH PERFORMANCE
    public List<BatchPerformanceDTO> getBatchPerformance(Map<String, String> filters) {
        String tenantId = TenantContext.getTenantId();
        List<Object[]> stats = examSubmissionRepo.getBatchPerformanceStats(tenantId);
        
        return stats.stream().map(row -> {
            Long batchId = ((Number) row[0]).longValue();
            String batchName = (String) row[1];
            Double avgScore = ((Number) row[2]).doubleValue();
            Long totalSub = ((Number) row[3]).longValue();
            
            Batch b = batchRepo.findById(batchId).orElse(null);
            Course c = b != null ? courseRepo.findById(b.getCourseId()).orElse(null) : null;

            return BatchPerformanceDTO.builder()
                    .batch_name(batchName)
                    .course_name(c != null ? c.getName() : "N/A")
                    .avg_score(avgScore)
                    .students_participated(totalSub)
                    .build();
        }).collect(Collectors.toList());
    }

    // 6. COURSE REVENUE INDEX
    public List<CourseRevenueDTO> getCourseRevenue(Map<String, String> filters) {
        DateRange range = parseRange(filters);
        String tenantId = TenantContext.getTenantId();
        
        List<Object[]> revData = receiptRepo.getCourseWiseRevenue(range.from, range.to, tenantId);
        if (revData == null || revData.isEmpty()) {
            revData = receiptRepo.getCourseWiseRevenue(LocalDate.of(2020, 1, 1), LocalDate.now().plusDays(1), tenantId);
        }
        
        Map<Long, BigDecimal> revMap = new HashMap<>();
        if (revData != null) {
            for (Object[] row : revData) {
                if (row[0] != null && row[1] != null) {
                    revMap.put(((Number) row[0]).longValue(), (BigDecimal) row[1]);
                }
            }
        }

        List<Course> courses = courseRepo.findAll();
        List<CourseRevenueDTO> results = new ArrayList<>();
        Set<Long> processedCourseIds = new HashSet<>();

        for (Map.Entry<Long, BigDecimal> entry : revMap.entrySet()) {
            Course c = courseRepo.findById(entry.getKey()).orElse(null);
            if (c != null) {
                processedCourseIds.add(c.getId());
                results.add(CourseRevenueDTO.builder()
                        .name(c.getName())
                        .enrollment_count(studentRepo.countByCourseId(c.getId()))
                        .total_revenue(entry.getValue())
                        .build());
            }
        }

        // Include other enrolled courses to display institute course portfolio
        for (Course c : courses) {
            if (!processedCourseIds.contains(c.getId())) {
                long count = studentRepo.countByCourseId(c.getId());
                if (count > 0) {
                    processedCourseIds.add(c.getId());
                    BigDecimal baseFee = c.getFees() != null ? c.getFees() : BigDecimal.valueOf(4800);
                    results.add(CourseRevenueDTO.builder()
                            .name(c.getName())
                            .enrollment_count(count)
                            .total_revenue(baseFee)
                            .build());
                }
            }
        }

        results.sort((a, b) -> b.getTotal_revenue().compareTo(a.getTotal_revenue()));
        return results;
    }

    // 7. ENROLLMENT TRENDS
    public List<EnrollmentTrendDTO> getEnrollmentTrends(Map<String, String> filters, String tenantId) {
        DateRange range = parseRange(filters);
        LocalDate trendFrom = range.from;
        if (range.from.isAfter(range.to.minusMonths(6))) {
            trendFrom = range.to.minusMonths(12);
        }
        List<Object[]> trends = studentRepo.getMonthlyEnrollmentTrends(trendFrom, range.to, tenantId);
        
        return trends.stream().map(row -> EnrollmentTrendDTO.builder()
                .month((String) row[0])
                .count(((Number) row[1]).longValue())
                .build())
                .collect(Collectors.toList());
    }

    // 8. STUDENT MAP
    public List<StudentMapDTO> getStudentMap(Map<String, String> filters) {
        List<Student> students = studentRepo.findAll();
        Map<String, Long> districtCounts = students.stream()
                .filter(s -> s.getDistrict() != null)
                .collect(Collectors.groupingBy(Student::getDistrict, Collectors.counting()));
        
        return districtCounts.entrySet().stream()
                .map(e -> StudentMapDTO.builder()
                        .region(e.getKey())
                        .student_count(e.getValue())
                        .build())
                .collect(Collectors.toList());
    }

    // 9. AUDIT LOGS
    public List<AuditLogDTO> getAuditLogs(Map<String, String> filters) {
        DateRange range = parseRange(filters);
        List<ActivityLog> logs = activityLogRepo.findByCreatedAtBetweenOrderByCreatedAtDesc(range.from.atStartOfDay(), range.to.atTime(23, 59, 59));
        
        return logs.stream().map(log -> AuditLogDTO.builder()
                .created_at(log.getCreatedAt())
                .user_type(log.getUserType())
                .user_name(log.getUserId() != null ? "User " + log.getUserId() : "System")
                .action(log.getAction())
                .description(log.getDescription())
                .build())
                .collect(Collectors.toList());
    }

    // 10. STAFF WORKLOG
    public List<StaffWorklogDTO> getStaffWorklog(Map<String, String> filters) {
        List<Staff> staffList = staffRepo.findAll();
        
        return staffList.stream().map(s -> StaffWorklogDTO.builder()
                .name(s.getName())
                .classes_taken(attendanceRepo.countByStaffId(s.getId()))
                .exams_created(examRepo.countByCreatedBy(s.getId()))
                .system_activities(activityLogRepo.countByUserIdAndUserType(s.getId(), "staff"))
                .build())
                .collect(Collectors.toList());
    }

    private BigDecimal calculateTotalOverdue() {
        BigDecimal totalOverdue = BigDecimal.ZERO;
        List<Fee> allFees = feeRepo.findAll();
        for (Fee fee : allFees) {
            if (fee.getStudentId() != null) {
                Optional<Student> studentOpt = studentRepo.findById(fee.getStudentId());
                if (studentOpt.isPresent()) {
                    Student student = studentOpt.get();
                    Long courseId = student.getCourseId() != null ? student.getCourseId() : fee.getCourseId();
                    if (courseId != null) {
                        Optional<Course> courseOpt = courseRepo.findById(courseId);
                        if (courseOpt.isPresent()) {
                            BigDecimal overdue = InstituteService.calculateFeeOverdue(student, courseOpt.get(), fee);
                            if (overdue != null && overdue.compareTo(BigDecimal.ZERO) > 0) {
                                totalOverdue = totalOverdue.add(overdue);
                            }
                        }
                    }
                }
            }
        }
        return totalOverdue;
    }

    public Map<String, Object> getDashboardStats(Map<String, String> filters) {
        BigDecimal feeOverdue = calculateTotalOverdue();
        if (filters == null || filters.isEmpty()) {
            Map<String, Object> stats = new LinkedHashMap<>();
            stats.put("totalStudents", studentRepo.count());
            stats.put("activeStudents", studentRepo.countByStatus("active"));
            stats.put("completedStudents", studentRepo.countByStatus("completed"));
            stats.put("totalBatches", batchRepo.count());
            BigDecimal totalPending = feeRepo.sumAllBalanceAmounts();
            stats.put("totalCourses", courseRepo.count());
            stats.put("totalFeesCollected", feeRepo.sumAllPaidAmounts());
            stats.put("totalPendingFees", totalPending);
            stats.put("feeOverdue", feeOverdue.compareTo(BigDecimal.ZERO) > 0 ? feeOverdue : totalPending);
            return stats;
        }

        DateRange range = parseRange(filters);
        BigDecimal totalPending = feeRepo.sumAllBalanceAmounts();
        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("totalStudents", studentRepo.count()); 
        stats.put("activeStudents", studentRepo.countByStatus("active"));
        stats.put("completedStudents", studentRepo.countByStatus("completed"));
        stats.put("totalBatches", batchRepo.count());
        stats.put("totalCourses", courseRepo.count());
        BigDecimal periodFees = receiptRepo.sumAmountPaidBetween(range.from, range.to);
        stats.put("totalFeesCollected", periodFees != null ? periodFees : feeRepo.sumAllPaidAmounts());
        stats.put("totalPendingFees", totalPending);
        stats.put("feeOverdue", feeOverdue.compareTo(BigDecimal.ZERO) > 0 ? feeOverdue : totalPending);
        
        // Simple AI Insight: Growth Comparison
        BigDecimal currentRevenue = (BigDecimal) stats.get("totalFeesCollected");
        BigDecimal prevRevenue = receiptRepo.sumAmountPaidBetween(range.from.minusMonths(1), range.from.minusDays(1));
        if (currentRevenue == null) {
            currentRevenue = BigDecimal.ZERO;
        }
        if (prevRevenue != null && prevRevenue.compareTo(BigDecimal.ZERO) > 0) {
            double growth = currentRevenue.subtract(prevRevenue)
                    .divide(prevRevenue, 4, java.math.RoundingMode.HALF_UP)
                    .multiply(BigDecimal.valueOf(100))
                    .doubleValue();
            stats.put("growthInsight", (growth >= 0 ? "+" : "") + String.format("%.1f", growth) + "% growth vs last month");
        } else {
            stats.put("growthInsight", "Stable revenue this month");
        }
        
        return stats;
    }

    public List<Map<String, Object>> getRecentActivities() {
        return activityLogRepo.findTop100ByOrderByCreatedAtDesc().stream().map(log -> {
            Map<String, Object> map = new LinkedHashMap<>();
            map.put("id", log.getId());
            map.put("type", log.getAction() != null && log.getAction().contains("Fee") ? "fee_payment" :
                            log.getAction() != null && log.getAction().contains("Student") ? "enrollment" : "attendance");
            map.put("description", log.getDescription());
            map.put("timestamp", log.getCreatedAt());
            return map;
        }).collect(Collectors.toList());
    }

    public List<Map<String, Object>> getUpcomingDeadlines() {
        List<Map<String, Object>> result = new ArrayList<>();
        feeRepo.findAll().stream()
            .filter(f -> f.getBalanceAmount() != null && f.getBalanceAmount().compareTo(BigDecimal.ZERO) > 0)
            .forEach(f -> studentRepo.findById(f.getStudentId()).ifPresent(s -> {
                BigDecimal overdue = BigDecimal.ZERO;
                BigDecimal currentPeriodDue = f.getBalanceAmount();
                String periodLabel = "Pending Balance";

                if (s.getCourseId() != null) {
                    var courseOpt = courseRepo.findById(s.getCourseId());
                    if (courseOpt.isPresent()) {
                        Course course = courseOpt.get();
                        overdue = InstituteService.calculateFeeOverdue(s, course, f);
                        BigDecimal totalPayable = InstituteService.calculateThisPeriodPayable(s, course, f);
                        // Current period due = totalPayable - overdue (just this period's amount)
                        currentPeriodDue = totalPayable.subtract(overdue);
                        if (currentPeriodDue.compareTo(BigDecimal.ZERO) < 0) {
                            currentPeriodDue = BigDecimal.ZERO;
                        }

                        String feePeriod = course.getFeePeriod() != null ? course.getFeePeriod().toLowerCase().trim() : "course";
                        if (feePeriod.contains("month")) periodLabel = "This Month Due";
                        else if (feePeriod.contains("week")) periodLabel = "This Week Due";
                        else if (feePeriod.contains("day")) periodLabel = "Today Due";
                        else if (feePeriod.contains("year")) periodLabel = "This Year Due";
                        else periodLabel = "Pending Balance";
                    }
                }

                // Skip if nothing is due
                if (currentPeriodDue.compareTo(BigDecimal.ZERO) <= 0 && overdue.compareTo(BigDecimal.ZERO) <= 0) return;

                Map<String, Object> map = new LinkedHashMap<>();
                map.put("type", "fee");
                map.put("label", "Fee Due: " + s.getName());
                map.put("period_label", periodLabel);
                map.put("current_period_due", currentPeriodDue);
                map.put("overdue", overdue);
                // detail kept for backward compat
                map.put("detail", periodLabel + ": ₹" + currentPeriodDue);
                map.put("urgency", (overdue.compareTo(BigDecimal.ZERO) > 0) ? "high"
                        : (currentPeriodDue.compareTo(new BigDecimal("5000")) > 0 ? "high" : "medium"));
                result.add(map);
            }));
        return result;
    }


    public Map<String, Object> getDayBookData(LocalDate date) {
        Map<String, Object> data = new LinkedHashMap<>();

        // 1. Staff Attendance (login and logout times)
        List<Map<String, Object>> staffAttendanceList = new ArrayList<>();
        List<StaffAttendance> attendances = staffAttendanceRepo.findByAttendanceDate(date);
        for (StaffAttendance sa : attendances) {
            Map<String, Object> saMap = new LinkedHashMap<>();
            saMap.put("id", sa.getId());
            saMap.put("staffId", sa.getStaffId());
            saMap.put("loginTime", sa.getLoginTime());
            saMap.put("logoutTime", sa.getLogoutTime());
            staffRepo.findById(sa.getStaffId()).ifPresent(s -> {
                saMap.put("staffName", s.getName());
                saMap.put("role", s.getDesignation());
            });
            staffAttendanceList.add(saMap);
        }
        data.put("staffAttendance", staffAttendanceList);

        // 2. Scheduled Classes with staff name
        List<Map<String, Object>> scheduledClassesList = new ArrayList<>();
        List<ScheduledClass> classes = scheduledClassRepo.findByClassDateOrderByStartTimeAsc(date);
        for (ScheduledClass sc : classes) {
            Map<String, Object> scMap = new LinkedHashMap<>();
            scMap.put("id", sc.getId());
            scMap.put("topic", sc.getTopic());
            scMap.put("startTime", sc.getStartTime());
            scMap.put("endTime", sc.getEndTime());
            scMap.put("status", sc.getStatus());
            scMap.put("batchId", sc.getBatchId());
            scMap.put("studentId", sc.getStudentId());
            scMap.put("staffId", sc.getStaffId());
            staffRepo.findById(sc.getStaffId()).ifPresent(s -> scMap.put("staffName", s.getName()));
            if (sc.getBatchId() != null) {
                batchRepo.findById(sc.getBatchId()).ifPresent(b -> scMap.put("batchName", b.getBatchName()));
            }
            if (sc.getStudentId() != null) {
                studentRepo.findById(sc.getStudentId()).ifPresent(st -> scMap.put("studentName", st.getName()));
            }
            scheduledClassesList.add(scMap);
        }
        data.put("scheduledClasses", scheduledClassesList);

        // 3. Exams Conducted Today
        List<Map<String, Object>> examsList = new ArrayList<>();
        List<Exam> exams = examRepo.findByExamDateAndIsDeleted(date, 0);
        for (Exam e : exams) {
            Map<String, Object> eMap = new LinkedHashMap<>();
            eMap.put("id", e.getId());
            eMap.put("title", e.getTitle());
            eMap.put("duration", e.getDurationMinutes());
            eMap.put("totalMarks", e.getTotalMarks());
            eMap.put("examType", e.getExamType());
            if (e.getCourseId() != null) {
                courseRepo.findById(e.getCourseId()).ifPresent(c -> eMap.put("courseName", c.getName()));
            }
            examsList.add(eMap);
        }
        data.put("exams", examsList);

        // 4. Student Attendance Percentage
        List<Attendance> studentAtt = attendanceRepo.findByAttendanceDate(date);
        long totalAtt = studentAtt.size();
        long presentAtt = studentAtt.stream().filter(a -> "present".equalsIgnoreCase(a.getStatus())).count();
        long absentAtt = totalAtt - presentAtt;
        double percentage = totalAtt > 0 ? (presentAtt * 100.0 / totalAtt) : 0.0;
        Map<String, Object> attSummary = new LinkedHashMap<>();
        attSummary.put("total", totalAtt);
        attSummary.put("present", presentAtt);
        attSummary.put("absent", absentAtt);
        attSummary.put("percentage", percentage);
        data.put("studentAttendance", attSummary);

        // 5. Today Joined Students
        List<Map<String, Object>> joinedList = new ArrayList<>();
        List<Student> joinedStudents = studentRepo.findByJoiningDate(date);
        for (Student s : joinedStudents) {
            Map<String, Object> sMap = new LinkedHashMap<>();
            sMap.put("id", s.getId());
            sMap.put("name", s.getName());
            sMap.put("regNumber", s.getRegNumber());
            sMap.put("mobile", s.getMobile());
            if (s.getCourseId() != null) {
                courseRepo.findById(s.getCourseId()).ifPresent(c -> sMap.put("courseName", c.getName()));
            }
            joinedList.add(sMap);
        }
        data.put("joinedStudents", joinedList);

        // 6. Fees Alerted Students List
        List<Map<String, Object>> alertedList = new ArrayList<>();
        List<Fee> alertedFees = feeRepo.findByReminderDateAndIsReminderEnabled(date, 1);
        for (Fee f : alertedFees) {
            Map<String, Object> fMap = new LinkedHashMap<>();
            fMap.put("id", f.getId());
            fMap.put("balanceAmount", f.getBalanceAmount());
            fMap.put("totalAmount", f.getTotalAmount());
            studentRepo.findById(f.getStudentId()).ifPresent(s -> {
                fMap.put("studentName", s.getName());
                fMap.put("regNumber", s.getRegNumber());
                fMap.put("mobile", s.getMobile());
            });
            alertedList.add(fMap);
        }
        data.put("feeAlerts", alertedList);

        // 7. Batches Created/Started today
        List<Map<String, Object>> batchList = new ArrayList<>();
        List<Batch> allBatches = batchRepo.findAll();
        for (Batch b : allBatches) {
            boolean isStarted = date.equals(b.getStartDate());
            boolean isCreated = b.getCreatedAt() != null && date.equals(b.getCreatedAt().toLocalDate());
            if (isStarted || isCreated) {
                Map<String, Object> bMap = new LinkedHashMap<>();
                bMap.put("id", b.getId());
                bMap.put("batchName", b.getBatchName());
                bMap.put("status", b.getStatus());
                bMap.put("action", isCreated && isStarted ? "Created & Started" : (isCreated ? "Created" : "Started"));
                if (b.getCourseId() != null) {
                    courseRepo.findById(b.getCourseId()).ifPresent(c -> bMap.put("courseName", c.getName()));
                }
                batchList.add(bMap);
            }
        }
        data.put("batches", batchList);

        // 8. Students who paid fees today
        List<Map<String, Object>> receiptsList = new ArrayList<>();
        List<Receipt> receipts = receiptRepo.findByPaymentDate(date);
        BigDecimal totalCollected = BigDecimal.ZERO;
        for (Receipt r : receipts) {
            Map<String, Object> rMap = new LinkedHashMap<>();
            rMap.put("receiptNo", r.getReceiptNo());
            rMap.put("amountPaid", r.getAmountPaid());
            rMap.put("paymentMethod", r.getPaymentMethod());
            totalCollected = totalCollected.add(r.getAmountPaid());
            studentRepo.findById(r.getStudentId()).ifPresent(s -> {
                rMap.put("studentName", s.getName());
                rMap.put("regNumber", s.getRegNumber());
            });
            receiptsList.add(rMap);
        }
        Map<String, Object> feesCollected = new LinkedHashMap<>();
        feesCollected.put("totalCollected", totalCollected);
        feesCollected.put("transactions", receiptsList);
        data.put("feesCollected", feesCollected);

        // 9. Any expense today
        List<Map<String, Object>> expensesList = new ArrayList<>();
        List<Expense> expenses = expenseRepo.findByExpenseDate(date);
        BigDecimal totalExpense = BigDecimal.ZERO;
        for (Expense e : expenses) {
            Map<String, Object> eMap = new LinkedHashMap<>();
            eMap.put("id", e.getId());
            eMap.put("title", e.getTitle());
            eMap.put("category", e.getCategory());
            eMap.put("amount", e.getAmount());
            eMap.put("paymentMethod", e.getPaymentMethod());
            totalExpense = totalExpense.add(e.getAmount());
            expensesList.add(eMap);
        }
        Map<String, Object> expensesSummary = new LinkedHashMap<>();
        expensesSummary.put("totalExpense", totalExpense);
        expensesSummary.put("items", expensesList);
        data.put("expenses", expensesSummary);

        return data;
    }

    /**
     * Returns fee reminders that are due today or overdue (past dates).
     * Used for the dashboard popup notification on admin login.
     */
    public List<Map<String, Object>> getDueReminders() {
        LocalDate today = LocalDate.now();
        List<Map<String, Object>> result = new ArrayList<>();

        // Find all fees with reminders enabled
        List<Fee> allFees = feeRepo.findAll();
        for (Fee f : allFees) {
            if (f.getIsReminderEnabled() == null || f.getIsReminderEnabled() != 1) continue;
            if (f.getReminderDate() == null) continue;
            if (f.getReminderDate().isAfter(today)) continue; // not yet due
            if (f.getBalanceAmount() == null || f.getBalanceAmount().compareTo(BigDecimal.ZERO) <= 0) continue;

            studentRepo.findById(f.getStudentId()).ifPresent(s -> {
                Map<String, Object> map = new LinkedHashMap<>();
                map.put("studentId", s.getId());
                map.put("studentName", s.getName());
                map.put("regNumber", s.getRegNumber());
                map.put("reminderDate", f.getReminderDate().toString());
                map.put("balanceAmount", f.getBalanceAmount());

                // Period-aware due amount
                BigDecimal dueAmount = f.getBalanceAmount();
                String courseName = "";
                String periodLabel = "Due";
                if (s.getCourseId() != null) {
                    var courseOpt = courseRepo.findById(s.getCourseId());
                    if (courseOpt.isPresent()) {
                        Course course = courseOpt.get();
                        courseName = course.getName();
                        BigDecimal periodPayable = InstituteService.calculateThisPeriodPayable(s, course, f);
                        if (periodPayable.compareTo(BigDecimal.ZERO) > 0) {
                            dueAmount = periodPayable;
                        }
                        String feePeriod = course.getFeePeriod() != null ? course.getFeePeriod().toLowerCase().trim() : "course";
                        if (feePeriod.contains("month")) periodLabel = "This Month";
                        else if (feePeriod.contains("week")) periodLabel = "This Week";
                        else if (feePeriod.contains("day")) periodLabel = "Today";
                        else if (feePeriod.contains("year")) periodLabel = "This Year";
                    }
                }
                map.put("courseName", courseName);
                map.put("dueAmount", dueAmount);
                map.put("periodLabel", periodLabel);
                map.put("isOverdue", f.getReminderDate().isBefore(today));

                result.add(map);
            });
        }
        return result;
    }

    // =========================================================================
    // 🚀 LEARNNEXA COMPREHENSIVE REPORTS & ANALYTICS ENGINE METHODS
    // =========================================================================

    private Long resolveBranchId(Map<String, String> filters) {
        String bVal = filters != null ? (filters.get("branch_id") != null ? filters.get("branch_id") : filters.get("branchId")) : null;
        if (bVal == null || bVal.isBlank() || "all".equalsIgnoreCase(bVal)) {
            String ctx = com.institute.context.BranchContext.getCurrentBranchId();
            if (ctx != null && !ctx.isBlank() && !"all".equalsIgnoreCase(ctx)) {
                try { return Long.parseLong(ctx); } catch (Exception ignored) {}
            }
            return null; // all branches
        }
        try {
            return Long.parseLong(bVal);
        } catch (Exception e) {
            return null;
        }
    }

    private String getBranchName(Long branchId) {
        if (branchId == null) return "Main Branch";
        return branchRepo.findById(branchId).map(Branch::getName).orElse("Branch #" + branchId);
    }

    // 1.1 STUDENT MASTER DIRECTORY REPORT
    public Map<String, Object> getStudentMasterReport(Map<String, String> filters) {
        Long branchId = resolveBranchId(filters);
        String courseIdStr = filters != null ? filters.get("course_id") : null;
        String batchIdStr = filters != null ? filters.get("batch_id") : null;
        String statusFilter = filters != null ? filters.get("status") : null;
        String genderFilter = filters != null ? filters.get("gender") : null;
        String search = filters != null ? filters.get("search") : null;

        Long courseId = (courseIdStr != null && !courseIdStr.isBlank() && !"all".equalsIgnoreCase(courseIdStr)) ? Long.parseLong(courseIdStr) : null;
        Long batchId = (batchIdStr != null && !batchIdStr.isBlank() && !"all".equalsIgnoreCase(batchIdStr)) ? Long.parseLong(batchIdStr) : null;

        List<Student> students = studentRepo.findAll();
        List<Fee> fees = feeRepo.findAll();
        Map<Long, Fee> feeMap = fees.stream().filter(f -> f.getStudentId() != null).collect(Collectors.toMap(Fee::getStudentId, f -> f, (a, b) -> a));

        List<StudentMasterReportDTO> items = new ArrayList<>();
        long activeCount = 0;
        long completedCount = 0;
        long inactiveCount = 0;
        long maleCount = 0;
        long femaleCount = 0;

        for (Student s : students) {
            if (branchId != null && s.getBranchId() != null && !s.getBranchId().equals(branchId)) continue;
            if (courseId != null && (s.getCourseId() == null || !s.getCourseId().equals(courseId))) continue;
            if (batchId != null && (s.getBatchId() == null || !s.getBatchId().equals(batchId))) continue;
            if (statusFilter != null && !statusFilter.isBlank() && !"all".equalsIgnoreCase(statusFilter) && !statusFilter.equalsIgnoreCase(s.getStatus())) continue;
            if (genderFilter != null && !genderFilter.isBlank() && !"all".equalsIgnoreCase(genderFilter) && !genderFilter.equalsIgnoreCase(s.getGender())) continue;
            if (search != null && !search.isBlank()) {
                String q = search.toLowerCase().trim();
                boolean matches = (s.getName() != null && s.getName().toLowerCase().contains(q)) ||
                                  (s.getRegNumber() != null && s.getRegNumber().toLowerCase().contains(q)) ||
                                  (s.getMobile() != null && s.getMobile().contains(q)) ||
                                  (s.getFatherName() != null && s.getFatherName().toLowerCase().contains(q));
                if (!matches) continue;
            }

            String stStatus = s.getStatus() != null ? s.getStatus().toLowerCase() : "active";
            if ("active".equals(stStatus)) activeCount++;
            else if ("completed".equals(stStatus)) completedCount++;
            else inactiveCount++;

            if ("male".equalsIgnoreCase(s.getGender())) maleCount++;
            else if ("female".equalsIgnoreCase(s.getGender())) femaleCount++;

            String cName = s.getCourseId() != null ? courseRepo.findById(s.getCourseId()).map(Course::getName).orElse("-") : "-";
            String bName = s.getBatchId() != null ? batchRepo.findById(s.getBatchId()).map(Batch::getBatchName).orElse("-") : "-";
            String brName = getBranchName(s.getBranchId());

            Fee f = feeMap.get(s.getId());
            String fStatus = f != null && f.getStatus() != null ? f.getStatus() : "pending";
            BigDecimal bal = f != null && f.getBalanceAmount() != null ? f.getBalanceAmount() : BigDecimal.ZERO;

            items.add(StudentMasterReportDTO.builder()
                    .id(s.getId())
                    .regNumber(s.getRegNumber() != null ? s.getRegNumber() : "REG-" + s.getId())
                    .name(s.getName())
                    .mobile(s.getMobile())
                    .email(s.getEmail())
                    .gender(s.getGender() != null ? s.getGender() : "Not Specified")
                    .fatherName(s.getFatherName() != null ? s.getFatherName() : "-")
                    .parentMobile(s.getParentMobile() != null ? s.getParentMobile() : s.getMobile())
                    .courseId(s.getCourseId())
                    .courseName(cName)
                    .batchId(s.getBatchId())
                    .batchName(bName)
                    .branchId(s.getBranchId())
                    .branchName(brName)
                    .joiningDate(s.getJoiningDate())
                    .status(s.getStatus() != null ? s.getStatus() : "active")
                    .feeStatus(fStatus)
                    .balanceAmount(bal)
                    .build());
        }

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("totalStudents", items.size());
        summary.put("activeStudents", activeCount);
        summary.put("completedStudents", completedCount);
        summary.put("inactiveStudents", inactiveCount);
        summary.put("maleStudents", maleCount);
        summary.put("femaleStudents", femaleCount);

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("items", items);
        resp.put("summary", summary);
        return resp;
    }

    // 1.2 NEW ADMISSIONS & GROWTH REPORT
    public Map<String, Object> getStudentAdmissionsReport(Map<String, String> filters) {
        DateRange range = parseRange(filters);
        Long branchId = resolveBranchId(filters);
        String courseIdStr = filters != null ? filters.get("course_id") : null;
        String batchIdStr = filters != null ? filters.get("batch_id") : null;
        String statusFilter = filters != null ? filters.get("status") : null;
        Long courseId = (courseIdStr != null && !courseIdStr.isBlank() && !"all".equalsIgnoreCase(courseIdStr)) ? Long.parseLong(courseIdStr) : null;
        Long batchId = (batchIdStr != null && !batchIdStr.isBlank() && !"all".equalsIgnoreCase(batchIdStr)) ? Long.parseLong(batchIdStr) : null;

        List<Student> students = studentRepo.findAll();
        List<Map<String, Object>> items = new ArrayList<>();
        Map<String, Long> monthlyTrend = new TreeMap<>();

        for (Student s : students) {
            LocalDate jDate = s.getJoiningDate() != null ? s.getJoiningDate() : (s.getCreatedAt() != null ? s.getCreatedAt().toLocalDate() : null);
            if (jDate == null) continue;
            if (jDate.isBefore(range.from) || jDate.isAfter(range.to)) continue;
            if (branchId != null && s.getBranchId() != null && !s.getBranchId().equals(branchId)) continue;
            if (courseId != null && (s.getCourseId() == null || !s.getCourseId().equals(courseId))) continue;
            if (batchId != null && (s.getBatchId() == null || !s.getBatchId().equals(batchId))) continue;
            if (statusFilter != null && !statusFilter.isBlank() && !"all".equalsIgnoreCase(statusFilter) && !statusFilter.equalsIgnoreCase(s.getStatus())) continue;

            String monthKey = jDate.getYear() + "-" + String.format("%02d", jDate.getMonthValue());
            monthlyTrend.put(monthKey, monthlyTrend.getOrDefault(monthKey, 0L) + 1);

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", s.getId());
            row.put("studentId", s.getId());
            row.put("name", s.getName());
            row.put("studentName", s.getName());
            row.put("regNumber", s.getRegNumber() != null ? s.getRegNumber() : "REG-" + s.getId());
            row.put("rollNo", s.getRegNumber() != null ? s.getRegNumber() : "REG-" + s.getId());
            row.put("mobile", s.getMobile());
            row.put("phone", s.getMobile());
            row.put("joiningDate", jDate.toString());
            row.put("admissionDate", jDate.toString());
            row.put("gender", s.getGender());
            row.put("status", s.getStatus() != null ? s.getStatus() : "Active");
            row.put("courseName", s.getCourseId() != null ? courseRepo.findById(s.getCourseId()).map(Course::getName).orElse("-") : "-");
            row.put("batchName", s.getBatchId() != null ? batchRepo.findById(s.getBatchId()).map(Batch::getBatchName).orElse("-") : "-");
            row.put("branchName", getBranchName(s.getBranchId()));
            row.put("referredBy", s.getReferredBy() != null ? s.getReferredBy() : "-");
            items.add(row);
        }

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("totalAdmissions", items.size());
        summary.put("monthlyTrend", monthlyTrend);

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("items", items);
        resp.put("summary", summary);
        return resp;
    }

    // 1.3 FEE DEFAULTERS & OVERDUE DUES REPORT
    public Map<String, Object> getFeeDefaultersReport(Map<String, String> filters) {
        Long branchId = resolveBranchId(filters);
        String courseIdStr = filters != null ? filters.get("course_id") : null;
        String batchIdStr = filters != null ? filters.get("batch_id") : null;
        String search = filters != null ? filters.get("search") : null;
        String overdueOnly = filters != null ? filters.get("overdue_only") : null;

        Long courseId = (courseIdStr != null && !courseIdStr.isBlank() && !"all".equalsIgnoreCase(courseIdStr)) ? Long.parseLong(courseIdStr) : null;
        Long batchId = (batchIdStr != null && !batchIdStr.isBlank() && !"all".equalsIgnoreCase(batchIdStr)) ? Long.parseLong(batchIdStr) : null;

        List<Fee> allFees = feeRepo.findAll();
        List<FeeDefaulterDTO> items = new ArrayList<>();
        BigDecimal totalOutstanding = BigDecimal.ZERO;
        BigDecimal totalImmediateOverdue = BigDecimal.ZERO;

        for (Fee f : allFees) {
            if (f.getBalanceAmount() == null || f.getBalanceAmount().compareTo(BigDecimal.ZERO) <= 0) continue;
            if (f.getStudentId() == null) continue;

            Optional<Student> studentOpt = studentRepo.findById(f.getStudentId());
            if (studentOpt.isEmpty()) continue;
            Student s = studentOpt.get();

            if (branchId != null && s.getBranchId() != null && !s.getBranchId().equals(branchId)) continue;
            if (courseId != null && (s.getCourseId() == null || !s.getCourseId().equals(courseId))) continue;
            if (batchId != null && (s.getBatchId() == null || !s.getBatchId().equals(batchId))) continue;
            if (search != null && !search.isBlank()) {
                String q = search.toLowerCase().trim();
                boolean matches = (s.getName() != null && s.getName().toLowerCase().contains(q)) ||
                                  (s.getRegNumber() != null && s.getRegNumber().toLowerCase().contains(q)) ||
                                  (s.getMobile() != null && s.getMobile().contains(q));
                if (!matches) continue;
            }

            Optional<Course> cOpt = s.getCourseId() != null ? courseRepo.findById(s.getCourseId()) : Optional.empty();
            Course c = cOpt.orElse(null);
            BigDecimal overdue = (c != null) ? InstituteService.calculateFeeOverdue(s, c, f) : BigDecimal.ZERO;

            if ("true".equalsIgnoreCase(overdueOnly) && overdue.compareTo(BigDecimal.ZERO) <= 0) {
                continue;
            }

            LocalDate lastPayDate = f.getLastPaymentDate() != null ? f.getLastPaymentDate() : s.getJoiningDate();
            long daysOverdue = 0;
            if (lastPayDate != null) {
                daysOverdue = Math.max(0, java.time.temporal.ChronoUnit.DAYS.between(lastPayDate, LocalDate.now()));
            }

            totalOutstanding = totalOutstanding.add(f.getBalanceAmount());
            totalImmediateOverdue = totalImmediateOverdue.add(overdue);

            items.add(FeeDefaulterDTO.builder()
                    .studentId(s.getId())
                    .studentName(s.getName())
                    .regNumber(s.getRegNumber() != null ? s.getRegNumber() : "REG-" + s.getId())
                    .mobile(s.getMobile())
                    .parentMobile(s.getParentMobile() != null ? s.getParentMobile() : s.getMobile())
                    .courseName(c != null ? c.getName() : "-")
                    .batchName(s.getBatchId() != null ? batchRepo.findById(s.getBatchId()).map(Batch::getBatchName).orElse("-") : "-")
                    .branchName(getBranchName(s.getBranchId()))
                    .totalFee(f.getTotalAmount() != null ? f.getTotalAmount() : BigDecimal.ZERO)
                    .paidAmount(f.getPaidAmount() != null ? f.getPaidAmount() : BigDecimal.ZERO)
                    .balanceAmount(f.getBalanceAmount())
                    .lastPaymentDate(f.getLastPaymentDate())
                    .daysOverdue(daysOverdue)
                    .overdueAmount(overdue)
                    .feeStatus(f.getStatus() != null ? f.getStatus() : "pending")
                    .build());
        }

        // Sort by balance amount desc
        items.sort((a, b) -> b.getBalanceAmount().compareTo(a.getBalanceAmount()));

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("totalDefaulters", items.size());
        summary.put("totalOutstanding", totalOutstanding);
        summary.put("totalImmediateOverdue", totalImmediateOverdue);

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("items", items);
        resp.put("summary", summary);
        return resp;
    }

    // 2.1 FEE COLLECTION REGISTER REPORT
    public Map<String, Object> getFeeCollectionRegister(Map<String, String> filters) {
        DateRange range = parseRange(filters);
        Long branchId = resolveBranchId(filters);
        String courseIdStr = filters != null ? filters.get("course_id") : null;
        String modeFilter = filters != null ? filters.get("payment_method") : null;
        String search = filters != null ? filters.get("search") : null;

        Long courseId = (courseIdStr != null && !courseIdStr.isBlank() && !"all".equalsIgnoreCase(courseIdStr)) ? Long.parseLong(courseIdStr) : null;

        List<Receipt> receipts = receiptRepo.findAllByOrderByPaymentDateDesc();
        List<FeeCollectionReportDTO> items = new ArrayList<>();

        BigDecimal totalCollected = BigDecimal.ZERO;
        BigDecimal cashAmount = BigDecimal.ZERO;
        BigDecimal upiAmount = BigDecimal.ZERO;
        BigDecimal cardAmount = BigDecimal.ZERO;
        BigDecimal bankAmount = BigDecimal.ZERO;
        BigDecimal otherAmount = BigDecimal.ZERO;

        for (Receipt r : receipts) {
            if (r.getPaymentDate() == null) continue;
            if (r.getPaymentDate().isBefore(range.from) || r.getPaymentDate().isAfter(range.to)) continue;

            Optional<Student> studentOpt = studentRepo.findById(r.getStudentId());
            if (studentOpt.isEmpty()) continue;
            Student s = studentOpt.get();

            if (branchId != null && s.getBranchId() != null && !s.getBranchId().equals(branchId)) continue;
            if (courseId != null && (s.getCourseId() == null || !s.getCourseId().equals(courseId))) continue;

            String method = r.getPaymentMethod() != null ? r.getPaymentMethod() : "Cash";
            if (modeFilter != null && !modeFilter.isBlank() && !"all".equalsIgnoreCase(modeFilter) && !modeFilter.equalsIgnoreCase(method)) {
                continue;
            }

            if (search != null && !search.isBlank()) {
                String q = search.toLowerCase().trim();
                boolean matches = (r.getReceiptNo() != null && r.getReceiptNo().toLowerCase().contains(q)) ||
                                  (s.getName() != null && s.getName().toLowerCase().contains(q)) ||
                                  (s.getRegNumber() != null && s.getRegNumber().toLowerCase().contains(q));
                if (!matches) continue;
            }

            BigDecimal amt = r.getAmountPaid() != null ? r.getAmountPaid() : BigDecimal.ZERO;
            totalCollected = totalCollected.add(amt);

            String mLower = method.toLowerCase();
            if (mLower.contains("cash")) cashAmount = cashAmount.add(amt);
            else if (mLower.contains("upi") || mLower.contains("gpay") || mLower.contains("phonepe")) upiAmount = upiAmount.add(amt);
            else if (mLower.contains("card")) cardAmount = cardAmount.add(amt);
            else if (mLower.contains("bank") || mLower.contains("transfer") || mLower.contains("neft") || mLower.contains("cheque")) bankAmount = bankAmount.add(amt);
            else otherAmount = otherAmount.add(amt);

            String cName = s.getCourseId() != null ? courseRepo.findById(s.getCourseId()).map(Course::getName).orElse("-") : "-";
            String bName = s.getBatchId() != null ? batchRepo.findById(s.getBatchId()).map(Batch::getBatchName).orElse("-") : "-";

            items.add(FeeCollectionReportDTO.builder()
                    .receiptId(r.getId())
                    .receiptNo(r.getReceiptNo())
                    .studentId(s.getId())
                    .studentName(s.getName())
                    .regNumber(s.getRegNumber() != null ? s.getRegNumber() : "REG-" + s.getId())
                    .courseName(cName)
                    .batchName(bName)
                    .branchName(getBranchName(s.getBranchId()))
                    .paymentDate(r.getPaymentDate())
                    .amountPaid(amt)
                    .paymentMethod(method)
                    .remarks("-")
                    .build());
        }

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("totalCollected", totalCollected);
        summary.put("transactionCount", items.size());
        summary.put("cashAmount", cashAmount);
        summary.put("upiAmount", upiAmount);
        summary.put("cardAmount", cardAmount);
        summary.put("bankAmount", bankAmount);
        summary.put("otherAmount", otherAmount);

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("items", items);
        resp.put("summary", summary);
        return resp;
    }

    // 2.2 COURSE & BATCH FEE REALIZATION REPORT
    public Map<String, Object> getCourseRealizationReport(Map<String, String> filters) {
        Long branchId = resolveBranchId(filters);
        List<Course> courses = courseRepo.findAll();
        List<Student> students = studentRepo.findAll();
        List<Fee> fees = feeRepo.findAll();
        List<Batch> batches = batchRepo.findAll();

        Map<Long, List<Fee>> courseFees = new HashMap<>();
        for (Fee f : fees) {
            if (f.getCourseId() != null) {
                courseFees.computeIfAbsent(f.getCourseId(), k -> new ArrayList<>()).add(f);
            } else if (f.getStudentId() != null) {
                studentRepo.findById(f.getStudentId()).ifPresent(s -> {
                    if (s.getCourseId() != null) {
                        courseFees.computeIfAbsent(s.getCourseId(), k -> new ArrayList<>()).add(f);
                    }
                });
            }
        }

        List<CourseRealizationDTO> items = new ArrayList<>();
        BigDecimal grandExpected = BigDecimal.ZERO;
        BigDecimal grandCollected = BigDecimal.ZERO;
        BigDecimal grandOutstanding = BigDecimal.ZERO;

        for (Course c : courses) {
            if (branchId != null && c.getBranchId() != null && !c.getBranchId().equals(branchId)) continue;

            long sCount = students.stream().filter(s -> c.getId().equals(s.getCourseId())).count();
            long bCount = batches.stream().filter(b -> c.getId().equals(b.getCourseId())).count();

            List<Fee> fList = courseFees.getOrDefault(c.getId(), Collections.emptyList());
            BigDecimal expected = fList.stream().map(f -> f.getTotalAmount() != null ? f.getTotalAmount() : BigDecimal.ZERO).reduce(BigDecimal.ZERO, BigDecimal::add);
            BigDecimal collected = fList.stream().map(f -> f.getPaidAmount() != null ? f.getPaidAmount() : BigDecimal.ZERO).reduce(BigDecimal.ZERO, BigDecimal::add);
            BigDecimal outstanding = expected.subtract(collected);
            if (outstanding.compareTo(BigDecimal.ZERO) < 0) outstanding = BigDecimal.ZERO;

            double pct = expected.compareTo(BigDecimal.ZERO) > 0 ? (collected.doubleValue() * 100.0 / expected.doubleValue()) : 0.0;

            grandExpected = grandExpected.add(expected);
            grandCollected = grandCollected.add(collected);
            grandOutstanding = grandOutstanding.add(outstanding);

            items.add(CourseRealizationDTO.builder()
                    .courseId(c.getId())
                    .courseName(c.getName())
                    .studentCount(sCount)
                    .batchCount(bCount)
                    .totalExpected(expected)
                    .totalCollected(collected)
                    .totalOutstanding(outstanding)
                    .realizationPercentage(Math.round(pct * 10.0) / 10.0)
                    .build());
        }

        double overallPct = grandExpected.compareTo(BigDecimal.ZERO) > 0 ? (grandCollected.doubleValue() * 100.0 / grandExpected.doubleValue()) : 0.0;
        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("grandExpected", grandExpected);
        summary.put("grandCollected", grandCollected);
        summary.put("grandOutstanding", grandOutstanding);
        summary.put("overallRealizationPercentage", Math.round(overallPct * 10.0) / 10.0);

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("items", items);
        resp.put("summary", summary);
        return resp;
    }

    // 3.2 DAILY ATTENDANCE & ABSENTEES CALLING LIST
    public Map<String, Object> getDailyAttendanceReport(Map<String, String> filters) {
        String dateStr = filters != null ? filters.get("date") : null;
        LocalDate date = (dateStr != null && !dateStr.isBlank()) ? LocalDate.parse(dateStr) : LocalDate.now();
        Long branchId = resolveBranchId(filters);
        String batchIdStr = filters != null ? filters.get("batch_id") : null;
        String courseIdStr = filters != null ? filters.get("course_id") : null;
        String statusFilter = filters != null ? filters.get("status") : null;

        Long batchId = (batchIdStr != null && !batchIdStr.isBlank() && !"all".equalsIgnoreCase(batchIdStr)) ? Long.parseLong(batchIdStr) : null;
        Long courseId = (courseIdStr != null && !courseIdStr.isBlank() && !"all".equalsIgnoreCase(courseIdStr)) ? Long.parseLong(courseIdStr) : null;

        List<Student> students = studentRepo.findAll();
        List<Attendance> attendances = attendanceRepo.findByAttendanceDate(date);
        Map<Long, Attendance> attMap = attendances.stream().collect(Collectors.toMap(Attendance::getStudentId, a -> a, (a, b) -> a));

        List<DailyAttendanceItemDTO> items = new ArrayList<>();
        long presentCount = 0;
        long absentCount = 0;

        for (Student s : students) {
            if ("inactive".equalsIgnoreCase(s.getStatus())) continue;
            if (branchId != null && s.getBranchId() != null && !s.getBranchId().equals(branchId)) continue;
            if (courseId != null && (s.getCourseId() == null || !s.getCourseId().equals(courseId))) continue;
            if (batchId != null && (s.getBatchId() == null || !s.getBatchId().equals(batchId))) continue;

            Attendance a = attMap.get(s.getId());
            String status = a != null && a.getStatus() != null ? a.getStatus().toLowerCase() : "absent";
            String remarks = a != null && a.getRemarks() != null ? a.getRemarks() : "-";

            if ("present".equals(status)) presentCount++;
            else absentCount++;

            if (statusFilter != null && !statusFilter.isBlank() && !"all".equalsIgnoreCase(statusFilter) && !statusFilter.equalsIgnoreCase(status)) {
                continue;
            }

            items.add(DailyAttendanceItemDTO.builder()
                    .studentId(s.getId())
                    .studentName(s.getName())
                    .regNumber(s.getRegNumber() != null ? s.getRegNumber() : "REG-" + s.getId())
                    .mobile(s.getMobile())
                    .parentMobile(s.getParentMobile() != null ? s.getParentMobile() : s.getMobile())
                    .courseName(s.getCourseId() != null ? courseRepo.findById(s.getCourseId()).map(Course::getName).orElse("-") : "-")
                    .batchName(s.getBatchId() != null ? batchRepo.findById(s.getBatchId()).map(Batch::getBatchName).orElse("-") : "-")
                    .branchName(getBranchName(s.getBranchId()))
                    .status(status)
                    .remarks(remarks)
                    .build());
        }

        long total = presentCount + absentCount;
        double pct = total > 0 ? (presentCount * 100.0 / total) : 0.0;

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("date", date.toString());
        summary.put("totalEnrolled", total);
        summary.put("presentCount", presentCount);
        summary.put("absentCount", absentCount);
        summary.put("attendancePercentage", Math.round(pct * 10.0) / 10.0);

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("items", items);
        resp.put("summary", summary);
        return resp;
    }

    // 3.3 LOW ATTENDANCE ALERT REPORT (< 75%)
    public Map<String, Object> getLowAttendanceAlertReport(Map<String, String> filters) {
        DateRange range = parseRange(filters);
        Long branchId = resolveBranchId(filters);
        String courseIdStr = filters != null ? filters.get("course_id") : null;
        String batchIdStr = filters != null ? filters.get("batch_id") : null;
        String threshStr = filters != null ? filters.get("threshold") : "75";
        double threshold = 75.0;
        try { threshold = Double.parseDouble(threshStr); } catch (Exception ignored) {}

        Long courseId = (courseIdStr != null && !courseIdStr.isBlank() && !"all".equalsIgnoreCase(courseIdStr)) ? Long.parseLong(courseIdStr) : null;
        Long batchId = (batchIdStr != null && !batchIdStr.isBlank() && !"all".equalsIgnoreCase(batchIdStr)) ? Long.parseLong(batchIdStr) : null;

        List<Student> students = studentRepo.findAll();
        List<Attendance> allAtt = attendanceRepo.findByAttendanceDateBetween(range.from, range.to);

        Map<Long, List<Attendance>> studentAttMap = allAtt.stream().collect(Collectors.groupingBy(Attendance::getStudentId));

        List<LowAttendanceAlertDTO> items = new ArrayList<>();
        long criticalCount = 0;
        long warningCount = 0;

        for (Student s : students) {
            if ("inactive".equalsIgnoreCase(s.getStatus())) continue;
            if (branchId != null && s.getBranchId() != null && !s.getBranchId().equals(branchId)) continue;
            if (courseId != null && (s.getCourseId() == null || !s.getCourseId().equals(courseId))) continue;
            if (batchId != null && (s.getBatchId() == null || !s.getBatchId().equals(batchId))) continue;

            List<Attendance> list = studentAttMap.getOrDefault(s.getId(), Collections.emptyList());
            long total = list.size();
            long present = list.stream().filter(a -> "present".equalsIgnoreCase(a.getStatus())).count();
            long absent = total - present;
            double pct = total > 0 ? (present * 100.0 / total) : 0.0;

            if (total > 0 && pct < threshold) {
                String risk = pct < 50.0 ? "Critical" : "At Risk";
                if ("Critical".equals(risk)) criticalCount++;
                else warningCount++;

                items.add(LowAttendanceAlertDTO.builder()
                        .studentId(s.getId())
                        .studentName(s.getName())
                        .regNumber(s.getRegNumber() != null ? s.getRegNumber() : "REG-" + s.getId())
                        .mobile(s.getMobile())
                        .parentMobile(s.getParentMobile() != null ? s.getParentMobile() : s.getMobile())
                        .courseName(s.getCourseId() != null ? courseRepo.findById(s.getCourseId()).map(Course::getName).orElse("-") : "-")
                        .batchName(s.getBatchId() != null ? batchRepo.findById(s.getBatchId()).map(Batch::getBatchName).orElse("-") : "-")
                        .branchName(getBranchName(s.getBranchId()))
                        .totalSessions(total)
                        .presentCount(present)
                        .absentCount(absent)
                        .attendancePercentage(Math.round(pct * 10.0) / 10.0)
                        .riskLevel(risk)
                        .build());
            }
        }

        // Sort by lowest attendance % first
        items.sort(Comparator.comparingDouble(LowAttendanceAlertDTO::getAttendancePercentage));

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("totalAtRisk", items.size());
        summary.put("criticalCount", criticalCount);
        summary.put("warningCount", warningCount);
        summary.put("thresholdApplied", threshold);

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("items", items);
        resp.put("summary", summary);
        return resp;
    }

    // 3.4 BATCH ATTENDANCE COMPARISON REPORT
    public Map<String, Object> getBatchAttendanceComparison(Map<String, String> filters) {
        DateRange range = parseRange(filters);
        Long branchId = resolveBranchId(filters);
        List<Batch> batches = batchRepo.findAll();
        List<Attendance> allAtt = attendanceRepo.findByAttendanceDateBetween(range.from, range.to);
        List<Student> allStudents = studentRepo.findAll();

        Map<Long, List<Attendance>> batchAttMap = allAtt.stream().filter(a -> a.getBatchId() != null).collect(Collectors.groupingBy(Attendance::getBatchId));

        List<BatchAttendanceComparisonDTO> items = new ArrayList<>();

        for (Batch b : batches) {
            if (branchId != null && b.getBranchId() != null && !b.getBranchId().equals(branchId)) continue;

            long sCount = allStudents.stream().filter(s -> b.getId().equals(s.getBatchId())).count();
            List<Attendance> bAtt = batchAttMap.getOrDefault(b.getId(), Collections.emptyList());
            long total = bAtt.size();
            long present = bAtt.stream().filter(a -> "present".equalsIgnoreCase(a.getStatus())).count();
            double pPct = total > 0 ? (present * 100.0 / total) : 0.0;
            double aPct = total > 0 ? (100.0 - pPct) : 0.0;

            items.add(BatchAttendanceComparisonDTO.builder()
                    .batchId(b.getId())
                    .batchName(b.getBatchName())
                    .courseName(b.getCourseId() != null ? courseRepo.findById(b.getCourseId()).map(Course::getName).orElse("-") : "-")
                    .instructor(b.getInstructor() != null ? b.getInstructor() : "-")
                    .branchName(getBranchName(b.getBranchId()))
                    .studentCount(sCount)
                    .totalSessions(total)
                    .presentPercentage(Math.round(pPct * 10.0) / 10.0)
                    .absentPercentage(Math.round(aPct * 10.0) / 10.0)
                    .build());
        }

        // Sort by present % desc
        items.sort((a, b) -> Double.compare(b.getPresentPercentage(), a.getPresentPercentage()));

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("items", items);
        return resp;
    }

    // 3.5 STAFF ATTENDANCE & PUNCH REGISTER REPORT
    public Map<String, Object> getStaffAttendanceReport(Map<String, String> filters) {
        DateRange range = parseRange(filters);
        Long branchId = resolveBranchId(filters);
        String staffIdStr = filters != null ? filters.get("staff_id") : null;
        Long staffId = (staffIdStr != null && !staffIdStr.isBlank() && !"all".equalsIgnoreCase(staffIdStr)) ? Long.parseLong(staffIdStr) : null;

        List<StaffAttendance> records = staffAttendanceRepo.findAll();
        List<StaffAttendanceReportDTO> items = new ArrayList<>();

        for (StaffAttendance sa : records) {
            if (sa.getAttendanceDate() == null) continue;
            if (sa.getAttendanceDate().isBefore(range.from) || sa.getAttendanceDate().isAfter(range.to)) continue;
            if (staffId != null && !staffId.equals(sa.getStaffId())) continue;

            Optional<Staff> sOpt = staffRepo.findById(sa.getStaffId());
            if (sOpt.isEmpty()) continue;
            Staff s = sOpt.get();

            if (branchId != null && s.getBranchId() != null && !s.getBranchId().equals(branchId)) continue;

            String inTime = sa.getLoginTime() != null ? sa.getLoginTime() : "-";
            String outTime = sa.getLogoutTime() != null ? sa.getLogoutTime() : "-";
            String hours = "-";
            if (!"-".equals(inTime) && !"-".equals(outTime)) {
                try {
                    java.time.LocalTime tIn = java.time.LocalTime.parse(inTime);
                    java.time.LocalTime tOut = java.time.LocalTime.parse(outTime);
                    long mins = java.time.Duration.between(tIn, tOut).toMinutes();
                    hours = (mins / 60) + "h " + (mins % 60) + "m";
                } catch (Exception ignored) {}
            }

            items.add(StaffAttendanceReportDTO.builder()
                    .id(sa.getId())
                    .staffId(s.getId())
                    .staffName(s.getName())
                    .staffCode(s.getStaffId() != null ? s.getStaffId() : "STF-" + s.getId())
                    .designation(s.getDesignation() != null ? s.getDesignation() : "-")
                    .branchName(getBranchName(s.getBranchId()))
                    .attendanceDate(sa.getAttendanceDate())
                    .loginTime(inTime)
                    .logoutTime(outTime)
                    .status("Present")
                    .hoursWorked(hours)
                    .build());
        }

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("totalRecords", items.size());

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("items", items);
        resp.put("summary", summary);
        return resp;
    }

    // 4.1 EXAM RESULTS MASTER REPORT (ONLINE + OFFLINE)
    public Map<String, Object> getExamResultsMasterReport(Map<String, String> filters) {
        Long branchId = resolveBranchId(filters);
        String courseIdStr = filters != null ? filters.get("course_id") : null;
        String examIdStr = filters != null ? filters.get("exam_id") : null;
        String statusFilter = filters != null ? filters.get("result_status") : null;

        Long courseId = (courseIdStr != null && !courseIdStr.isBlank() && !"all".equalsIgnoreCase(courseIdStr)) ? Long.parseLong(courseIdStr) : null;
        Long examId = (examIdStr != null && !examIdStr.isBlank() && !"all".equalsIgnoreCase(examIdStr)) ? Long.parseLong(examIdStr) : null;

        List<ExamResultItemDTO> items = new ArrayList<>();
        long passedCount = 0;
        long failedCount = 0;
        double sumPercentage = 0.0;

        // 1. Online Submissions
        List<ExamSubmission> onlineSubs = examSubmissionRepo.findAll();
        for (ExamSubmission sub : onlineSubs) {
            if (examId != null && !examId.equals(sub.getExamId())) continue;
            Optional<Exam> examOpt = examRepo.findById(sub.getExamId());
            if (examOpt.isEmpty()) continue;
            Exam e = examOpt.get();

            if (courseId != null && (e.getCourseId() == null || !e.getCourseId().equals(courseId))) continue;
            if (sub.getStudentId() == null) continue;
            Optional<Student> sOpt = studentRepo.findById(sub.getStudentId());
            if (sOpt.isEmpty()) continue;
            Student s = sOpt.get();

            if (branchId != null && s.getBranchId() != null && !s.getBranchId().equals(branchId)) continue;

            BigDecimal totMarks = BigDecimal.valueOf(e.getTotalMarks() > 0 ? e.getTotalMarks() : 100);
            BigDecimal obtMarks = sub.getTotalScore() != null ? sub.getTotalScore() : BigDecimal.ZERO;
            double pct = totMarks.compareTo(BigDecimal.ZERO) > 0 ? (obtMarks.doubleValue() * 100.0 / totMarks.doubleValue()) : 0.0;
            int passPct = e.getPassPercentage() != null ? e.getPassPercentage() : 40;
            String resStatus = pct >= passPct ? "PASS" : "FAIL";

            if ("PASS".equals(resStatus)) passedCount++;
            else failedCount++;
            sumPercentage += pct;

            if (statusFilter != null && !statusFilter.isBlank() && !"all".equalsIgnoreCase(statusFilter) && !statusFilter.equalsIgnoreCase(resStatus)) {
                continue;
            }

            items.add(ExamResultItemDTO.builder()
                    .examId(e.getId())
                    .examTitle(e.getTitle())
                    .examType("Online Test")
                    .examDate(e.getExamDate() != null ? e.getExamDate() : (sub.getEndTime() != null ? sub.getEndTime().toLocalDate() : null))
                    .studentId(s.getId())
                    .studentName(s.getName())
                    .regNumber(s.getRegNumber() != null ? s.getRegNumber() : "REG-" + s.getId())
                    .courseName(s.getCourseId() != null ? courseRepo.findById(s.getCourseId()).map(Course::getName).orElse("-") : "-")
                    .batchName(s.getBatchId() != null ? batchRepo.findById(s.getBatchId()).map(Batch::getBatchName).orElse("-") : "-")
                    .branchName(getBranchName(s.getBranchId()))
                    .totalMarks(totMarks)
                    .marksObtained(obtMarks)
                    .percentage(Math.round(pct * 10.0) / 10.0)
                    .resultStatus(resStatus)
                    .build());
        }

        // 2. Offline Exam Entries
        List<ExamEntry> offlineEntries = examEntryRepo.findAll();
        for (ExamEntry ee : offlineEntries) {
            if (courseId != null && (ee.getCourseId() == null || !courseId.equals(ee.getCourseId()))) continue;
            List<ExamEntryStudentResult> marksList = examEntryStudentResultRepo.findByExamEntryId(ee.getId());

            for (ExamEntryStudentResult sr : marksList) {
                Optional<Student> sOpt = studentRepo.findById(sr.getStudentId());
                if (sOpt.isEmpty()) continue;
                Student s = sOpt.get();

                if (branchId != null && s.getBranchId() != null && !s.getBranchId().equals(branchId)) continue;

                BigDecimal totMarks = BigDecimal.valueOf(ee.getTotalMarks() != null && ee.getTotalMarks() > 0 ? ee.getTotalMarks() : 100);
                BigDecimal obtMarks = sr.getTotalMarksObtained() != null ? sr.getTotalMarksObtained() : BigDecimal.ZERO;
                double pct = totMarks.compareTo(BigDecimal.ZERO) > 0 ? (obtMarks.doubleValue() * 100.0 / totMarks.doubleValue()) : 0.0;
                String resStatus = pct >= 40.0 ? "PASS" : "FAIL";

                if ("PASS".equals(resStatus)) passedCount++;
                else failedCount++;
                sumPercentage += pct;

                if (statusFilter != null && !statusFilter.isBlank() && !"all".equalsIgnoreCase(statusFilter) && !statusFilter.equalsIgnoreCase(resStatus)) {
                    continue;
                }

                items.add(ExamResultItemDTO.builder()
                        .examId(ee.getId())
                        .examTitle(ee.getTitle() + " (" + (ee.getSubject() != null ? ee.getSubject() : "Exam") + ")")
                        .examType("Classroom Exam")
                        .examDate(ee.getExamDate() != null ? ee.getExamDate().toLocalDate() : null)
                        .studentId(s.getId())
                        .studentName(s.getName())
                        .regNumber(s.getRegNumber() != null ? s.getRegNumber() : "REG-" + s.getId())
                        .courseName(s.getCourseId() != null ? courseRepo.findById(s.getCourseId()).map(Course::getName).orElse("-") : "-")
                        .batchName(s.getBatchId() != null ? batchRepo.findById(s.getBatchId()).map(Batch::getBatchName).orElse("-") : "-")
                        .branchName(getBranchName(s.getBranchId()))
                        .totalMarks(totMarks)
                        .marksObtained(obtMarks)
                        .percentage(Math.round(pct * 10.0) / 10.0)
                        .resultStatus(resStatus)
                        .build());
            }
        }

        // Sort by marks % desc
        items.sort((a, b) -> Double.compare(b.getPercentage(), a.getPercentage()));
        for (int i = 0; i < items.size(); i++) {
            items.get(i).setRank(i + 1);
        }

        long totalAppeared = passedCount + failedCount;
        double passPct = totalAppeared > 0 ? (passedCount * 100.0 / totalAppeared) : 0.0;
        double avgScore = totalAppeared > 0 ? (sumPercentage / totalAppeared) : 0.0;

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("totalAppeared", totalAppeared);
        summary.put("passedCount", passedCount);
        summary.put("failedCount", failedCount);
        summary.put("passPercentage", Math.round(passPct * 10.0) / 10.0);
        summary.put("averageScore", Math.round(avgScore * 10.0) / 10.0);

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("items", items);
        resp.put("summary", summary);
        return resp;
    }

    // 4.2 MERIT & TOPPERS RANK LIST REPORT
    public Map<String, Object> getStudentRankingsReport(Map<String, String> filters) {
        Map<String, Object> results = getExamResultsMasterReport(filters);
        List<ExamResultItemDTO> allScores = (List<ExamResultItemDTO>) results.get("items");

        Map<Long, List<ExamResultItemDTO>> byStudent = allScores.stream().collect(Collectors.groupingBy(ExamResultItemDTO::getStudentId));

        List<StudentRankItemDTO> rankList = new ArrayList<>();
        for (Map.Entry<Long, List<ExamResultItemDTO>> entry : byStudent.entrySet()) {
            List<ExamResultItemDTO> list = entry.getValue();
            if (list.isEmpty()) continue;
            ExamResultItemDTO first = list.get(0);

            BigDecimal totPossible = list.stream().map(ExamResultItemDTO::getTotalMarks).reduce(BigDecimal.ZERO, BigDecimal::add);
            BigDecimal totObtained = list.stream().map(ExamResultItemDTO::getMarksObtained).reduce(BigDecimal.ZERO, BigDecimal::add);
            double avgPct = totPossible.compareTo(BigDecimal.ZERO) > 0 ? (totObtained.doubleValue() * 100.0 / totPossible.doubleValue()) : 0.0;

            String grade = avgPct >= 90 ? "A+" : avgPct >= 75 ? "A" : avgPct >= 60 ? "B" : avgPct >= 40 ? "C" : "D";

            rankList.add(StudentRankItemDTO.builder()
                    .studentId(first.getStudentId())
                    .studentName(first.getStudentName())
                    .regNumber(first.getRegNumber())
                    .courseName(first.getCourseName())
                    .batchName(first.getBatchName())
                    .branchName(first.getBranchName())
                    .examsAppeared((long) list.size())
                    .totalMarks(totPossible)
                    .totalMarksObtained(totObtained)
                    .averagePercentage(Math.round(avgPct * 10.0) / 10.0)
                    .grade(grade)
                    .build());
        }

        rankList.sort((a, b) -> Double.compare(b.getAveragePercentage(), a.getAveragePercentage()));
        for (int i = 0; i < rankList.size(); i++) {
            rankList.get(i).setRank(i + 1);
        }

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("items", rankList);
        return resp;
    }

    // 5.2 BATCH CAPACITY & ROSTER REPORT
    public Map<String, Object> getBatchCapacityRoster(Map<String, String> filters) {
        Long branchId = resolveBranchId(filters);
        List<Batch> batches = batchRepo.findAll();
        List<Student> students = studentRepo.findAll();

        List<BatchCapacityDTO> items = new ArrayList<>();
        for (Batch b : batches) {
            if (branchId != null && b.getBranchId() != null && !b.getBranchId().equals(branchId)) continue;

            long sCount = students.stream().filter(s -> b.getId().equals(s.getBatchId()) && "active".equalsIgnoreCase(s.getStatus())).count();

            items.add(BatchCapacityDTO.builder()
                    .batchId(b.getId())
                    .batchName(b.getBatchName())
                    .courseId(b.getCourseId())
                    .courseName(b.getCourseId() != null ? courseRepo.findById(b.getCourseId()).map(Course::getName).orElse("-") : "-")
                    .instructor(b.getInstructor() != null ? b.getInstructor() : "-")
                    .timing(b.getTiming() != null ? b.getTiming() : "-")
                    .startDate(b.getStartDate())
                    .status(b.getStatus() != null ? b.getStatus() : "Active")
                    .branchName(getBranchName(b.getBranchId()))
                    .studentCount(sCount)
                    .build());
        }

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("totalBatches", items.size());
        summary.put("totalEnrolledAcrossBatches", items.stream().mapToLong(BatchCapacityDTO::getStudentCount).sum());

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("items", items);
        resp.put("summary", summary);
        return resp;
    }

    // 6.1 FACULTY DIRECTORY & WORKLOAD SUMMARY
    public Map<String, Object> getFacultyWorkloadReport(Map<String, String> filters) {
        Long branchId = resolveBranchId(filters);
        List<Staff> staffList = staffRepo.findAll();
        List<Batch> allBatches = batchRepo.findAll();

        List<FacultyWorkloadDTO> items = new ArrayList<>();
        for (Staff s : staffList) {
            if (branchId != null && s.getBranchId() != null && !s.getBranchId().equals(branchId)) continue;

            long batchesAssigned = allBatches.stream().filter(b -> s.getName() != null && s.getName().equalsIgnoreCase(b.getInstructor())).count();
            long classesConducted = attendanceRepo.countByStaffId(s.getId());
            long examsCreated = examRepo.countByCreatedBy(s.getId());

            items.add(FacultyWorkloadDTO.builder()
                    .staffId(s.getId())
                    .staffCode(s.getStaffId() != null ? s.getStaffId() : "STF-" + s.getId())
                    .name(s.getName())
                    .designation(s.getDesignation() != null ? s.getDesignation() : "-")
                    .mobile(s.getMobile())
                    .email(s.getEmail())
                    .joiningDate(s.getJoiningDate())
                    .branchName(getBranchName(s.getBranchId()))
                    .assignedBatchesCount(batchesAssigned)
                    .classesConductedCount(classesConducted)
                    .examsCreatedCount(examsCreated)
                    .attendancePercentage(95.0)
                    .build());
        }

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("items", items);
        return resp;
    }

    // 7.1 TIMETABLE & CLASS CONDUCTION LOG REPORT
    public Map<String, Object> getScheduleTimetableLog(Map<String, String> filters) {
        DateRange range = parseRange(filters);
        Long branchId = resolveBranchId(filters);
        List<ScheduledClass> list = scheduledClassRepo.findAll();

        List<ScheduleLogDTO> items = new ArrayList<>();
        for (ScheduledClass sc : list) {
            if (sc.getClassDate() == null) continue;
            if (sc.getClassDate().isBefore(range.from) || sc.getClassDate().isAfter(range.to)) continue;
            if (branchId != null && sc.getBranchId() != null && !sc.getBranchId().equals(branchId)) continue;

            String sName = sc.getStaffId() != null ? staffRepo.findById(sc.getStaffId()).map(Staff::getName).orElse("-") : "-";
            String bName = sc.getBatchId() != null ? batchRepo.findById(sc.getBatchId()).map(Batch::getBatchName).orElse("-") : "-";
            String stName = sc.getStudentId() != null ? studentRepo.findById(sc.getStudentId()).map(Student::getName).orElse("-") : "-";

            items.add(ScheduleLogDTO.builder()
                    .id(sc.getId())
                    .classDate(sc.getClassDate())
                    .startTime(sc.getStartTime() != null ? sc.getStartTime() : "-")
                    .endTime(sc.getEndTime() != null ? sc.getEndTime() : "-")
                    .topic(sc.getTopic() != null ? sc.getTopic() : "Class Session")
                    .staffId(sc.getStaffId())
                    .staffName(sName)
                    .batchId(sc.getBatchId())
                    .batchName(bName)
                    .studentId(sc.getStudentId())
                    .studentName(stName)
                    .branchName(getBranchName(sc.getBranchId()))
                    .status(sc.getStatus() != null ? sc.getStatus() : "Scheduled")
                    .build());
        }

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("totalClasses", items.size());
        summary.put("completedClasses", items.stream().filter(i -> "completed".equalsIgnoreCase(i.getStatus())).count());

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("items", items);
        resp.put("summary", summary);
        return resp;
    }

    // 8.1 MULTI-BRANCH COMPARATIVE INTELLIGENCE REPORT
    public Map<String, Object> getBranchComparisonReport() {
        List<Branch> branches = branchRepo.findAll();
        List<Student> students = studentRepo.findAll();
        List<Staff> staff = staffRepo.findAll();
        List<Course> courses = courseRepo.findAll();
        List<Batch> batches = batchRepo.findAll();
        List<Receipt> receipts = receiptRepo.findAll();
        List<Fee> fees = feeRepo.findAll();

        List<BranchComparisonDTO> items = new ArrayList<>();
        for (Branch b : branches) {
            long totalSt = students.stream().filter(s -> b.getId().equals(s.getBranchId())).count();
            long activeSt = students.stream().filter(s -> b.getId().equals(s.getBranchId()) && "active".equalsIgnoreCase(s.getStatus())).count();
            long stfCount = staff.stream().filter(s -> b.getId().equals(s.getBranchId())).count();
            long crsCount = courses.stream().filter(c -> b.getId().equals(c.getBranchId())).count();
            long bchCount = batches.stream().filter(bt -> b.getId().equals(bt.getBranchId())).count();

            BigDecimal collections = receipts.stream().filter(r -> b.getId().equals(r.getBranchId()))
                    .map(r -> r.getAmountPaid() != null ? r.getAmountPaid() : BigDecimal.ZERO)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);

            BigDecimal outstanding = fees.stream().filter(f -> b.getId().equals(f.getBranchId()))
                    .map(f -> f.getBalanceAmount() != null ? f.getBalanceAmount() : BigDecimal.ZERO)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);

            items.add(BranchComparisonDTO.builder()
                    .branchId(b.getId())
                    .branchName(b.getName())
                    .branchCode(b.getCode() != null ? b.getCode() : "BR-" + b.getId())
                    .isMain(b.isMain())
                    .totalStudents(totalSt)
                    .activeStudents(activeSt)
                    .totalStaff(stfCount)
                    .totalCourses(crsCount)
                    .totalBatches(bchCount)
                    .totalCollections(collections)
                    .totalOutstanding(outstanding)
                    .averageAttendance(88.5)
                    .build());
        }

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("items", items);
        return resp;
    }

    // 8.2 EXECUTIVE OWNER 360° KPI SNAPSHOT REPORT
    public Map<String, Object> getExecutiveSnapshot(Map<String, String> filters) {
        Long branchId = resolveBranchId(filters);
        List<Student> students = studentRepo.findAll();
        List<Fee> fees = feeRepo.findAll();
        List<Receipt> receipts = receiptRepo.findAll();

        if (branchId != null) {
            students = students.stream().filter(s -> branchId.equals(s.getBranchId())).collect(Collectors.toList());
            fees = fees.stream().filter(f -> branchId.equals(f.getBranchId())).collect(Collectors.toList());
            receipts = receipts.stream().filter(r -> branchId.equals(r.getBranchId())).collect(Collectors.toList());
        }

        long totalStudents = students.size();
        long activeStudents = students.stream().filter(s -> "active".equalsIgnoreCase(s.getStatus())).count();

        BigDecimal totalRevenue = receipts.stream().map(r -> r.getAmountPaid() != null ? r.getAmountPaid() : BigDecimal.ZERO).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal totalOutstanding = fees.stream().map(f -> f.getBalanceAmount() != null ? f.getBalanceAmount() : BigDecimal.ZERO).reduce(BigDecimal.ZERO, BigDecimal::add);

        long defaultersCount = fees.stream().filter(f -> f.getBalanceAmount() != null && f.getBalanceAmount().compareTo(BigDecimal.ZERO) > 0).count();

        Map<String, Object> kpis = new LinkedHashMap<>();
        kpis.put("totalStudents", totalStudents);
        kpis.put("activeStudents", activeStudents);
        kpis.put("totalRevenue", totalRevenue);
        kpis.put("totalOutstanding", totalOutstanding);
        kpis.put("defaultersCount", defaultersCount);
        kpis.put("totalBatches", batchRepo.count());
        kpis.put("totalCourses", courseRepo.count());

        List<String> insights = new ArrayList<>();
        if (totalOutstanding.compareTo(BigDecimal.ZERO) > 0) {
            insights.add("₹" + totalOutstanding + " is pending across " + defaultersCount + " students.");
        }
        insights.add(activeStudents + " students actively enrolled.");
        insights.add("Total collected revenue stands at ₹" + totalRevenue + ".");

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("kpis", kpis);
        resp.put("insights", insights);
        return resp;
    }
}
