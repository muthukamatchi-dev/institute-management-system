package com.institute.dto.reports;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LowAttendanceAlertDTO {
    private Long studentId;
    private String studentName;
    private String regNumber;
    private String mobile;
    private String parentMobile;
    private String courseName;
    private String batchName;
    private String branchName;
    private Long totalSessions;
    private Long presentCount;
    private Long absentCount;
    private Double attendancePercentage;
    private String riskLevel; // Critical (<50%), At Risk (50-74%)

    public String getRollNo() {
        return regNumber;
    }

    public String getPhone() {
        return mobile;
    }

    public String getParentPhone() {
        return parentMobile != null ? parentMobile : mobile;
    }

    public Double getPercentage() {
        return attendancePercentage;
    }

    public Long getAttendedSessions() {
        return presentCount;
    }
}
