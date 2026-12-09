package com.institute.dto.reports;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StudentRankItemDTO {
    private Integer rank;
    private Long studentId;
    private String studentName;
    private String regNumber;
    private String courseName;
    private String batchName;
    private String branchName;
    private Long examsAppeared;
    private BigDecimal totalMarks;
    private BigDecimal totalMarksObtained;
    private Double averagePercentage;
    private String grade;

    public Long getTotalExams() {
        return examsAppeared != null ? examsAppeared : 0L;
    }

    public String getRollNo() {
        return regNumber;
    }
}
