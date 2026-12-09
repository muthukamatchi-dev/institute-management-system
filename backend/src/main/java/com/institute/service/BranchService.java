package com.institute.service;

import com.institute.model.Branch;
import com.institute.repository.BranchRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;

@Service
@RequiredArgsConstructor
@Slf4j
public class BranchService {
    private final BranchRepository branchRepository;

    private static volatile BranchService instance;

    @jakarta.annotation.PostConstruct
    public void init() {
        instance = this;
    }

    public static Long getTenantMainBranchId(String tenantId) {
        if (instance != null && instance.branchRepository != null && tenantId != null) {
            try {
                return instance.branchRepository.findFirstByTenantIdIgnoreCaseAndIsMainTrue(tenantId.trim())
                        .map(Branch::getId)
                        .orElse(null);
            } catch (Exception ignored) {}
        }
        return null;
    }

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private org.springframework.jdbc.core.JdbcTemplate jdbcTemplate;

    private static String normalizeStatus(String status) {
        if (status == null || status.trim().isEmpty())
            return "Active";
        String s = status.trim();
        if ("active".equalsIgnoreCase(s))
            return "Active";
        if ("inactive".equalsIgnoreCase(s))
            return "Inactive";
        return s;
    }

    private String getCurrentTenantId() {
        String tenantId = com.institute.tenant.TenantContext.getTenantId();
        if (tenantId == null || tenantId.trim().isEmpty()) {
            tenantId = "default";
        }
        return tenantId.trim();
    }

    @Transactional
    public List<Branch> getAllBranches() {
        ensureMainBranchExists();
        String tenantId = getCurrentTenantId();
        if (!"default".equalsIgnoreCase(tenantId)) {
            List<Branch> list = branchRepository.findByTenantIdIgnoreCase(tenantId);
            if (list != null && !list.isEmpty()) {
                return list;
            }
        }
        return branchRepository.findAll();
    }

    @Transactional
    public List<Branch> getActiveBranches() {
        ensureMainBranchExists();
        String tenantId = getCurrentTenantId();
        if (!"default".equalsIgnoreCase(tenantId)) {
            List<Branch> list = branchRepository.findByTenantIdIgnoreCaseAndStatusIgnoreCaseOrderByCreatedAtDesc(tenantId, "Active");
            if (list != null && !list.isEmpty()) {
                return list;
            }
        }
        return branchRepository.findByStatusIgnoreCaseOrderByCreatedAtDesc("Active");
    }

    @Transactional
    public void ensureMainBranchExists() {
        try {
            String tenantId = getCurrentTenantId();
            Branch mainBranch = null;

            // 1. Check if a main branch already exists for this tenant
            Optional<Branch> tenantMainOpt = branchRepository.findFirstByTenantIdIgnoreCaseAndIsMainTrue(tenantId);
            if (tenantMainOpt.isPresent()) {
                mainBranch = tenantMainOpt.get();
            } else {
                List<Branch> tenantBranches = branchRepository.findByTenantIdIgnoreCase(tenantId);
                if (tenantBranches.isEmpty()) {
                    Branch main = Branch.builder()
                            .name("Main Branch")
                            .code("MAIN")
                            .isMain(true)
                            .status("Active")
                            .tenantId(tenantId)
                            .createdAt(LocalDateTime.now())
                            .updatedAt(LocalDateTime.now())
                            .build();
                    mainBranch = branchRepository.save(main);
                    log.info("Auto-created Main Branch for tenant: {}", tenantId);
                } else {
                    mainBranch = tenantBranches.get(0);
                    mainBranch.setMain(true);
                    mainBranch.setUpdatedAt(LocalDateTime.now());
                    mainBranch = branchRepository.save(mainBranch);
                    log.info("Set branch ID {} as Main Branch for tenant: {}", mainBranch.getId(), tenantId);
                }
            }

            if (mainBranch != null && mainBranch.getId() != null) {
                Long mainBranchId = mainBranch.getId();

                // Unset any accidental duplicate main branches for this tenant
                List<Branch> allTenantBranches = branchRepository.findByTenantIdIgnoreCase(tenantId);
                for (Branch b : allTenantBranches) {
                    if (!b.getId().equals(mainBranchId) && b.isMain()) {
                        b.setMain(false);
                        b.setUpdatedAt(LocalDateTime.now());
                        branchRepository.save(b);
                    }
                }

                // 2. Associate existing working session data for this tenant to this main branch!
                // Any records with branch_id IS NULL, 0, or pointing to a branch NOT belonging to this tenant
                List<Long> validBranchIds = allTenantBranches.stream().map(Branch::getId).toList();

                String[] tables = {
                        "students", "student_courses", "student_program_enrollments", "student_module_progress",
                        "courses", "batches", "fees", "expenses", "staff", "attendance",
                        "scheduled_classes", "study_materials", "exams", "exam_entries",
                        "exam_entry_student_results", "external_exams", "receipts",
                        "staff_attendance", "activity_logs", "notifications", "users", "enquiries",
                        "question_templates", "template_questions"
                };

                if (jdbcTemplate != null) {
                    String validIdsStr = validBranchIds.stream().map(String::valueOf).collect(java.util.stream.Collectors.joining(","));
                    for (String table : tables) {
                        try {
                            jdbcTemplate.update("UPDATE " + table + " SET branch_id = ? WHERE (branch_id IS NULL OR branch_id = 0) AND UPPER(tenant_id) = UPPER(?)",
                                    mainBranchId, tenantId);
                            if (!validIdsStr.isEmpty()) {
                                jdbcTemplate.update("UPDATE " + table + " SET branch_id = ? WHERE branch_id NOT IN (" + validIdsStr + ") AND UPPER(tenant_id) = UPPER(?)",
                                        mainBranchId, tenantId);
                            }
                        } catch (Exception ignored) {
                        }
                    }
                }
            }
        } catch (Exception e) {
            log.error("Error ensuring main branch exists for tenant", e);
        }
    }

    public Optional<Branch> getMainBranch() {
        String tenantId = getCurrentTenantId();
        return branchRepository.findFirstByTenantIdIgnoreCaseAndIsMainTrue(tenantId);
    }

    @Transactional
    public Branch createBranch(Branch branch) {
        String tenantId = getCurrentTenantId();
        if (branch.getTenantId() == null || branch.getTenantId().trim().isEmpty() || "default".equalsIgnoreCase(branch.getTenantId())) {
            branch.setTenantId(tenantId);
        }

        if (branch.isMain()) {
            // Unset current main branch for this tenant
            List<Branch> tenantBranches = branchRepository.findByTenantIdIgnoreCase(branch.getTenantId());
            for (Branch b : tenantBranches) {
                if (b.isMain()) {
                    b.setMain(false);
                    b.setUpdatedAt(LocalDateTime.now());
                    branchRepository.save(b);
                }
            }
        }
        branch.setCreatedAt(LocalDateTime.now());
        branch.setUpdatedAt(LocalDateTime.now());
        branch.setStatus(normalizeStatus(branch.getStatus()));
        return branchRepository.save(branch);
    }

    @Transactional
    public Branch updateBranch(Branch branch) {
        Branch existing = branchRepository.findById(branch.getId())
                .orElseThrow(() -> new RuntimeException("Branch not found with id: " + branch.getId()));

        existing.setName(branch.getName());
        existing.setCode(branch.getCode());
        existing.setAddress(branch.getAddress());
        existing.setCity(branch.getCity());
        existing.setState(branch.getState());
        existing.setPincode(branch.getPincode());
        existing.setPhone(branch.getPhone());
        existing.setEmail(branch.getEmail());
        existing.setStatus(normalizeStatus(branch.getStatus()));
        existing.setUpdatedAt(LocalDateTime.now());

        if (branch.isMain()) {
            List<Branch> tenantBranches = branchRepository.findByTenantIdIgnoreCase(existing.getTenantId());
            for (Branch b : tenantBranches) {
                if (!b.getId().equals(branch.getId()) && b.isMain()) {
                    b.setMain(false);
                    b.setUpdatedAt(LocalDateTime.now());
                    branchRepository.save(b);
                }
            }
            existing.setMain(true);
        } else {
            existing.setMain(false);
        }

        return branchRepository.save(existing);
    }

    @Transactional
    public void setMainBranch(Long branchId) {
        String tenantId = getCurrentTenantId();
        List<Branch> tenantBranches = branchRepository.findByTenantIdIgnoreCase(tenantId);
        for (Branch b : tenantBranches) {
            if (b.getId().equals(branchId)) {
                b.setMain(true);
                b.setUpdatedAt(LocalDateTime.now());
                branchRepository.save(b);
            } else if (b.isMain()) {
                b.setMain(false);
                b.setUpdatedAt(LocalDateTime.now());
                branchRepository.save(b);
            }
        }
    }

    public void deleteBranch(Long id) {
        branchRepository.deleteById(id);
    }
}
