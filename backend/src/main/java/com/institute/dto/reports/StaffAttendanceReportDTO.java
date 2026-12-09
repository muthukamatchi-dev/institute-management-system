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
public class StaffAttendanceReportDTO {
    private Long id;
    private Long staffId;
    private String staffName;
    private String staffCode;
    private String designation;
    private String branchName;
    private LocalDate attendanceDate;
    private String loginTime;
    private String logoutTime;
    private String status;
    private String hoursWorked;
}
