package com.institute.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.Data;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Slf4j
@Component
public class BranchSettingsHelper {

    private static final ObjectMapper objectMapper = new ObjectMapper();
    private static final Map<String, BranchSharingConfig> cache = new ConcurrentHashMap<>();
    private static volatile JdbcTemplate jdbcTemplateInstance;

    public BranchSettingsHelper(JdbcTemplate jdbcTemplate) {
        jdbcTemplateInstance = jdbcTemplate;
    }

    @Data
    public static class BranchSharingConfig {
        private boolean shareStudents = false;
        private boolean shareCourses = false;
        private boolean sharePrograms = false;
        private boolean shareBatches = false;
        private boolean shareQuestions = false;
        private boolean shareInternalExams = false;
        private boolean shareExternalExams = false;
        private boolean shareExamEntries = false;
        private boolean shareStaff = false;
        private boolean shareExpenses = false;
        private boolean shareStudyMaterial = false;
    }

    public static BranchSharingConfig getConfig(String tenantId) {
        if (tenantId == null || tenantId.isBlank()) {
            tenantId = "DEFAULT";
        }
        String key = tenantId.trim().toUpperCase();
        BranchSharingConfig config = cache.get(key);
        if (config != null) {
            return config;
        }

        // Load from DB via jdbcTemplate
        if (jdbcTemplateInstance != null) {
            try {
                String sql = "SELECT branch_settings FROM institute_settings WHERE UPPER(tenant_id) = ? LIMIT 1";
                String json = jdbcTemplateInstance.query(sql, ps -> ps.setString(1, key), rs -> {
                    if (rs.next()) {
                        return rs.getString("branch_settings");
                    }
                    return null;
                });
                config = parseConfig(json);
                cache.put(key, config);
                return config;
            } catch (Exception e) {
                log.warn("Could not load branch_settings for tenant {}: {}", tenantId, e.getMessage());
            }
        }

        config = new BranchSharingConfig();
        cache.put(key, config);
        return config;
    }

    public static void updateCache(String tenantId, String json) {
        if (tenantId == null || tenantId.isBlank()) {
            tenantId = "DEFAULT";
        }
        String key = tenantId.trim().toUpperCase();
        BranchSharingConfig config = parseConfig(json);
        cache.put(key, config);
    }

    public static void invalidateCache(String tenantId) {
        if (tenantId != null) {
            cache.remove(tenantId.trim().toUpperCase());
        } else {
            cache.clear();
        }
    }

    private static BranchSharingConfig parseConfig(String json) {
        BranchSharingConfig config = new BranchSharingConfig();
        if (json == null || json.isBlank()) {
            return config;
        }
        try {
            Map<String, Object> map = objectMapper.readValue(json, Map.class);
            if (map != null) {
                config.setShareStudents(isTrue(map.get("shareStudents")));
                config.setShareCourses(isTrue(map.get("shareCourses")));
                config.setSharePrograms(isTrue(map.get("sharePrograms")));
                config.setShareBatches(isTrue(map.get("shareBatches")));
                config.setShareQuestions(isTrue(map.get("shareQuestions")));
                config.setShareInternalExams(isTrue(map.get("shareInternalExams")));
                config.setShareExternalExams(isTrue(map.get("shareExternalExams")));
                config.setShareExamEntries(isTrue(map.get("shareExamEntries")));
                config.setShareStaff(isTrue(map.get("shareStaff")));
                config.setShareExpenses(isTrue(map.get("shareExpenses")));
                config.setShareStudyMaterial(isTrue(map.get("shareStudyMaterial")));
            }
        } catch (Exception e) {
            log.warn("Failed to parse branch_settings JSON: {}", e.getMessage());
        }
        return config;
    }

    private static boolean isTrue(Object val) {
        if (val == null) return false;
        if (val instanceof Boolean b) return b;
        if (val instanceof Number n) return n.intValue() == 1;
        String s = val.toString().trim().toLowerCase();
        return "true".equals(s) || "1".equals(s) || "on".equals(s) || "yes".equals(s);
    }
}
