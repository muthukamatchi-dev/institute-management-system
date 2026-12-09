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
public class ScheduleLogDTO {
    private Long id;
    private LocalDate classDate;
    private String startTime;
    private String endTime;
    private String topic;
    private Long staffId;
    private String staffName;
    private Long batchId;
    private String batchName;
    private Long studentId;
    private String studentName;
    private String branchName;
    private String status;
}
