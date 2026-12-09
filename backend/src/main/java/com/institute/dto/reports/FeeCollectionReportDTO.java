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
public class FeeCollectionReportDTO {
    private Long receiptId;
    private String receiptNo;
    private Long studentId;
    private String studentName;
    private String regNumber;
    private String courseName;
    private String batchName;
    private String branchName;
    private LocalDate paymentDate;
    private BigDecimal amountPaid;
    private String paymentMethod;
    private String remarks;

    public String getReceiptNumber() {
        return receiptNo;
    }

    public BigDecimal getAmount() {
        return amountPaid;
    }

    public String getRollNo() {
        return regNumber;
    }
}
