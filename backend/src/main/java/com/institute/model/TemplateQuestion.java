package com.institute.model;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.Filter;
import org.hibernate.annotations.Filters;

@Entity @Table(name = "template_questions")
@Data @NoArgsConstructor @AllArgsConstructor @Builder
@EntityListeners(BranchEntityListener.class)
@Filters({
    @Filter(name = "questionBranchFilter", condition = "(branch_id = :branchId OR branch_id IS NULL)"),
    @Filter(name = "tenantFilter", condition = "tenant_id = :tenantId")
})
public class TemplateQuestion {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "template_id", nullable = false) private Long templateId;
    @Column(name = "question_type", length = 50) private String questionType = "mcq";
    @Column(name = "question_text", columnDefinition = "TEXT", nullable = false) private String questionText;
    @Column(name = "correct_answer", columnDefinition = "TEXT") private String correctAnswer;
    @Column(name = "is_section_title") private Boolean isSectionTitle = false;
    @Column(name = "match_pairs_json", columnDefinition = "TEXT") private String matchPairsJson;
    @Column private Integer marks = 1;
    @Column(name = "order_index") private Integer orderIndex = 0;
    @Column(name = "branch_id") private Long branchId;
    @Builder.Default
    @Column(name = "tenant_id", length = 100)
    private String tenantId = "default";
}
