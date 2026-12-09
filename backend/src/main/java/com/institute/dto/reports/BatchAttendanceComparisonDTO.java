package com.institute.dto.reports;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class BatchAttendanceComparisonDTO {
    private Long batchId;
    private String batchName;
    private String courseName;
    private String instructor;
    private String branchName;
    private Long studentCount;
    private Long totalSessions;
    private Double presentPercentage;
    private Double absentPercentage;
}
