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
public class FeeDefaulterDTO {
    private Long studentId;
    private String studentName;
    private String regNumber;
    private String mobile;
    private String parentMobile;
    private String courseName;
    private String batchName;
    private String branchName;
    private BigDecimal totalFee;
    private BigDecimal paidAmount;
    private BigDecimal balanceAmount;
    private LocalDate lastPaymentDate;
    private Long daysOverdue;
    private BigDecimal overdueAmount;
    private String feeStatus;

    public String getRollNo() {
        return regNumber != null ? regNumber : (studentId != null ? "REG-" + studentId : "-");
    }

    public String getPhone() {
        return mobile;
    }

    public String getParentPhone() {
        return parentMobile != null ? parentMobile : mobile;
    }

    public BigDecimal getOutstandingBalance() {
        return balanceAmount != null ? balanceAmount : overdueAmount;
    }

    public Long getOverdueDays() {
        return daysOverdue != null ? daysOverdue : 0L;
    }
}
