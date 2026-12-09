package com.institute.model;

import com.institute.context.BranchContext;
import com.institute.tenant.TenantContext;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import java.lang.reflect.Field;
import java.time.LocalDateTime;

public class BranchEntityListener {

    @PrePersist
    public void onPrePersist(Object entity) {
        setBranchId(entity, true);
        setTenantId(entity);
        setCreatedAtIfNull(entity);
        setUpdatedAtIfNull(entity);
    }

    @PreUpdate
    public void onPreUpdate(Object entity) {
        setBranchId(entity, false);
        setUpdatedAt(entity);
    }

    private void setBranchId(Object entity, boolean isCreate) {
        try {
            Field field = null;
            Class<?> clazz = entity.getClass();
            while (clazz != null && field == null) {
                try {
                    field = clazz.getDeclaredField("branchId");
                } catch (NoSuchFieldException e) {
                    clazz = clazz.getSuperclass();
                }
            }
            if (field == null) {
                return;
            }
            field.setAccessible(true);

            // On update, only set if current value is null (preserve existing branch assignment)
            if (!isCreate && field.get(entity) != null) {
                return;
            }

            String branchIdStr = BranchContext.getCurrentBranchId();
            Long targetBranchId = null;

            if (branchIdStr != null && !branchIdStr.isBlank() && !"all".equalsIgnoreCase(branchIdStr)) {
                try {
                    targetBranchId = Long.parseLong(branchIdStr.trim());
                } catch (NumberFormatException ignored) {}
            }

            // Fallback to tenant's main branch if "all" or not specified
            if (targetBranchId == null) {
                String tenantId = TenantContext.getTenantId();
                if (tenantId != null && !tenantId.isBlank()) {
                    targetBranchId = com.institute.service.BranchService.getTenantMainBranchId(tenantId);
                }
            }

            // Strictly enforce: created branch id must save on branch_id, never empty or wrong branch
            if (targetBranchId != null) {
                field.set(entity, targetBranchId);
            }
        } catch (Exception ignored) {
        }
    }

    private void setTenantId(Object entity) {
        String tenantId = TenantContext.getTenantId();
        if (tenantId != null && !tenantId.isEmpty()) {
            try {
                Field field = entity.getClass().getDeclaredField("tenantId");
                field.setAccessible(true);
                Object current = field.get(entity);
                if (current == null || "default".equals(current.toString())) {
                    field.set(entity, tenantId);
                }
            } catch (NoSuchFieldException | IllegalAccessException e) {
                // Entity doesn't have tenantId or it's already set
            }
        }
    }

    private void setCreatedAtIfNull(Object entity) {
        try {
            Field field = entity.getClass().getDeclaredField("createdAt");
            field.setAccessible(true);
            if (field.get(entity) == null) {
                field.set(entity, LocalDateTime.now());
            }
        } catch (NoSuchFieldException | IllegalAccessException e) {
            // Entity doesn't have createdAt field or not accessible
        }
    }

    private void setUpdatedAtIfNull(Object entity) {
        try {
            Field field = entity.getClass().getDeclaredField("updatedAt");
            field.setAccessible(true);
            if (field.get(entity) == null) {
                field.set(entity, LocalDateTime.now());
            }
        } catch (NoSuchFieldException | IllegalAccessException e) {
            // Entity doesn't have updatedAt field or not accessible
        }
    }

    private void setUpdatedAt(Object entity) {
        try {
            Field field = entity.getClass().getDeclaredField("updatedAt");
            field.setAccessible(true);
            field.set(entity, LocalDateTime.now());
        } catch (NoSuchFieldException | IllegalAccessException e) {
            // Entity doesn't have updatedAt field or not accessible
        }
    }
}
