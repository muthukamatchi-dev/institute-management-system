package com.institute.dto.reports;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class BranchComparisonDTO {
    private Long branchId;
    private String branchName;
    private String branchCode;
    private Boolean isMain;
    private Long totalStudents;
    private Long activeStudents;
    private Long totalStaff;
    private Long totalCourses;
    private Long totalBatches;
    private BigDecimal totalCollections;
    private BigDecimal totalOutstanding;
    private Double averageAttendance;
}
