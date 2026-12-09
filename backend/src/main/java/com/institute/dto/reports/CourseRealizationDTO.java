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
public class CourseRealizationDTO {
    private Long courseId;
    private String courseName;
    private Long studentCount;
    private Long batchCount;
    private BigDecimal totalExpected;
    private BigDecimal totalCollected;
    private BigDecimal totalOutstanding;
    private Double realizationPercentage;

    public Long getEnrolledStudents() {
        return studentCount;
    }

    public Double getRealizationRate() {
        return realizationPercentage;
    }
}
