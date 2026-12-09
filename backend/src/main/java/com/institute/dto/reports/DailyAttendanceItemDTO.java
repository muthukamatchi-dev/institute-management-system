package com.institute.dto.reports;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DailyAttendanceItemDTO {
    private Long studentId;
    private String studentName;
    private String regNumber;
    private String mobile;
    private String parentMobile;
    private String courseName;
    private String batchName;
    private String branchName;
    private String status;
    private String remarks;

    public String getRollNo() {
        return regNumber;
    }

    public String getPhone() {
        return mobile;
    }

    public String getParentPhone() {
        return parentMobile != null ? parentMobile : mobile;
    }
}
