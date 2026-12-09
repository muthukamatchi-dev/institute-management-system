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
public class ExamResultItemDTO {
    private Long examId;
    private String examTitle;
    private String examType;
    private LocalDate examDate;
    private Long studentId;
    private String studentName;
    private String regNumber;
    private String courseName;
    private String batchName;
    private String branchName;
    private BigDecimal totalMarks;
    private BigDecimal marksObtained;
    private Double percentage;
    private String resultStatus; // PASS / FAIL
    private Integer rank;

    public BigDecimal getScore() {
        return marksObtained;
    }

    public boolean isPassed() {
        return "PASS".equalsIgnoreCase(resultStatus);
    }
}
