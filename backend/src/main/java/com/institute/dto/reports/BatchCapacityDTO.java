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
public class BatchCapacityDTO {
    private Long batchId;
    private String batchName;
    private Long courseId;
    private String courseName;
    private String instructor;
    private String timing;
    private LocalDate startDate;
    private String status;
    private String branchName;
    private Long studentCount;
}
