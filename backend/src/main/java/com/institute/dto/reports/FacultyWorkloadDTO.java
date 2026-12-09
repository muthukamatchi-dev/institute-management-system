package com.institute.dto.reports;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.time.LocalDate;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FacultyWorkloadDTO {
    private Long staffId;
    private String staffCode;
    private String name;
    private String designation;
    private String mobile;
    private String email;
    private LocalDate joiningDate;
    private String branchName;
    private Long assignedBatchesCount;
    private Long classesConductedCount;
    private Long examsCreatedCount;
    private Double attendancePercentage;
}
