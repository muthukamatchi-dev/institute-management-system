package com.institute.repository;

import com.institute.model.StudentCourse;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.Optional;

@Repository
public interface StudentCourseRepository extends JpaRepository<StudentCourse, Long> {

    List<StudentCourse> findByStudentId(Long studentId);

    Optional<StudentCourse> findByStudentIdAndCourseId(Long studentId, Long courseId);

    /**
     * Native query that bypasses Hibernate filters (branch filter).
     * Used in syncStudentCourseRecord to avoid duplicate-insert errors
     * when a branch filter hides existing records during student edit.
     */
    @Query(value = "SELECT * FROM student_courses WHERE student_id = :studentId AND course_id = :courseId LIMIT 1", nativeQuery = true)
    Optional<StudentCourse> findByStudentIdAndCourseIdUnfiltered(@Param("studentId") Long studentId, @Param("courseId") Long courseId);

    @Query(value = "SELECT * FROM student_courses WHERE student_id = :studentId", nativeQuery = true)
    List<StudentCourse> findByStudentIdUnfiltered(@Param("studentId") Long studentId);

    List<StudentCourse> findByCourseId(Long courseId);

    List<StudentCourse> findByBatchId(Long batchId);

    void deleteByStudentId(Long studentId);

    void deleteByStudentIdAndCourseId(Long studentId, Long courseId);
}
