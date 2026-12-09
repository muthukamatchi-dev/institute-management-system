package com.institute.dto.reports;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.math.BigDecimal;
import java.time.LocalDate;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StudentMasterReportDTO {
    private Long id;
    private String regNumber;
    private String name;
    private String mobile;
    private String email;
    private String gender;
    private String fatherName;
    private String parentMobile;
    private Long courseId;
    private String courseName;
    private Long batchId;
    private String batchName;
    private Long branchId;
    private String branchName;
    private LocalDate joiningDate;
    private String status;
    private String feeStatus;
    private BigDecimal balanceAmount;
    private Double attendancePercentage;

    public String getRollNo() {
        return regNumber != null ? regNumber : (id != null ? "REG-" + id : "-");
    }

    public Long getStudentId() {
        return id;
    }

    public String getStudentName() {
        return name;
    }

    public String getPhone() {
        return mobile;
    }

    public LocalDate getAdmissionDate() {
        return joiningDate;
    }
}
