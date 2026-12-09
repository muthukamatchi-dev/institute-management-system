package com.institute.service;

import com.institute.model.Tenant;
import com.institute.tenant.TenantContext;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.springframework.stereotype.Service;

import java.io.File;
import java.sql.Connection;
import java.sql.DatabaseMetaData;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;

/**
 * Database provisioning for dedicated tenants.
 * Creates dedicated databases (<tenant_name>_<tenantCode>) and executes the schema table creation script.
 */
@Service
@Slf4j
public class DatabaseProvisioningService {

    private final JdbcTemplate jdbcTemplate;

    @Value("${spring.datasource.url}")
    private String baseUrl;

    @Value("${spring.datasource.username}")
    private String username;

    @Value("${spring.datasource.password}")
    private String password;

    @Value("${app.db.superadmin.name:SuperAdmin_Classivo_Tenants}")
    private String superadminDbName;

    @Value("${app.db.shared.name:Classivo_Shared_Tenants}")
    private String sharedDbName;

    public DatabaseProvisioningService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    /**
     * Checks if a database exists in MySQL.
     */
    public boolean databaseExists(String databaseName) {
        if (databaseName == null || databaseName.trim().isEmpty()) {
            return false;
        }
        try {
            Integer count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM information_schema.SCHEMATA WHERE LOWER(SCHEMA_NAME) = LOWER(?)",
                Integer.class,
                databaseName.trim()
            );
            return count != null && count > 0;
        } catch (Exception e) {
            log.error("Error checking database existence for: " + databaseName, e);
            return false;
        }
    }

    /**
     * Formats dedicated database name as <tenant_name>_<tenantCode>, sanitized for MySQL.
     */
    public String buildDedicatedDatabaseName(String tenantName, String tenantCode) {
        String cleanName = (tenantName != null && !tenantName.isBlank())
            ? tenantName.trim().toLowerCase().replaceAll("[^a-z0-9]+", "_").replaceAll("^_+|_+$", "")
            : "tenant";
        String cleanCode = (tenantCode != null && !tenantCode.isBlank())
            ? tenantCode.trim().replaceAll("[^A-Za-z0-9]+", "_").replaceAll("^_+|_+$", "")
            : "code";
        return (cleanName + "_" + cleanCode).toLowerCase();
    }

    /**
     * Resolves the dedicated database name for a tenant:
     * 1. Check if explicit database_name is configured and exists.
     * 2. Check standard <tenant_name>_<tenantCode>.
     * 3. Check legacy ims_<tenantCode>_db.
     * 4. Return standard name (which will be verified with databaseExists).
     */
    public String resolveDedicatedDatabaseName(Tenant tenant) {
        if (tenant == null) return null;

        // 1. If explicit database_name is provided and exists
        if (tenant.getDatabaseName() != null && !tenant.getDatabaseName().isBlank()) {
            if (databaseExists(tenant.getDatabaseName())) {
                return tenant.getDatabaseName();
            }
        }

        // 2. Standard format <tenant_name>_<tenantCode>
        String standardName = buildDedicatedDatabaseName(tenant.getTenantName(), tenant.getTenantCode());
        if (databaseExists(standardName)) {
            return standardName;
        }

        // 3. Check legacy ims_<tenantCode>_db
        String legacyName = "ims_" + (tenant.getTenantCode() != null ? tenant.getTenantCode().toLowerCase() : "") + "_db";
        if (databaseExists(legacyName)) {
            return legacyName;
        }

        return standardName;
    }

    public void createDatabaseIfMissing(String databaseName) {
        if (databaseName == null || !databaseName.matches("^[A-Za-z0-9_]+$")) {
            throw new IllegalArgumentException("Invalid database name: " + databaseName);
        }
        String previousTenant = TenantContext.getCurrentTenant();
        String previousMode = TenantContext.getDatabaseMode();
        String previousTenantId = TenantContext.getTenantId();
        try {
            TenantContext.setCurrentTenant("superadmin");
            TenantContext.setDatabaseMode("system");
            TenantContext.setTenantId("SYSTEM");
            log.info("Provisioning dedicated database: {}", databaseName);
            jdbcTemplate.execute("CREATE DATABASE IF NOT EXISTS `" + databaseName + "` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
            
            // Execute table creation SQL script on the target dedicated database
            executeSchemaScript(databaseName);
        } finally {
            TenantContext.setCurrentTenant(previousTenant);
            TenantContext.setDatabaseMode(previousMode);
            TenantContext.setTenantId(previousTenantId);
        }
    }

    public void executeSchemaScript(String databaseName) {
        String targetUrl = constructDbUrl(databaseName);

        try (Connection conn = DriverManager.getConnection(targetUrl, username, password)) {
            DatabaseMetaData metaData = conn.getMetaData();
            boolean hasUsersTable = false;
            try (ResultSet rs = metaData.getTables(databaseName, null, "users", new String[]{"TABLE"})) {
                if (rs.next()) {
                    hasUsersTable = true;
                }
            }

            Resource resource = new ClassPathResource("schema.sql");
            if (!resource.exists()) {
                File fallback = new File("database/schema.sql");
                if (fallback.exists()) {
                    resource = new FileSystemResource(fallback);
                }
            }

            if (resource.exists()) {
                log.info("Executing schema.sql on database {} (hasUsersTable: {})", databaseName, hasUsersTable);
                ResourceDatabasePopulator populator = new ResourceDatabasePopulator();
                populator.setContinueOnError(true);
                populator.setIgnoreFailedDrops(true);
                populator.setCommentPrefixes("--", "/*");
                populator.setSeparator(";");
                populator.addScript(resource);
                populator.populate(conn);
                log.info("Successfully executed schema.sql table creation script on dedicated database: {}", databaseName);
            } else {
                log.error("Database schema SQL file (schema.sql) not found on classpath or in database/schema.sql");
            }
        } catch (Exception e) {
            log.error("Failed to execute database schema script on " + databaseName, e);
            throw new RuntimeException("Failed to run schema SQL on database " + databaseName + ": " + e.getMessage(), e);
        }
    }

    /**
     * Initializes initial records (Admin role, Admin user, InstituteSetting, Main branch)
     * directly in the TARGET database (Classivo_Shared_Tenants or dedicated database).
     */
    public void provisionTenantInitialData(String targetDbName, String tenantCode, String tenantName,
                                          String adminUsername, String encodedPassword,
                                          String adminEmail, String adminPhone, String adminName) {
        if (targetDbName == null || targetDbName.isBlank()) {
            targetDbName = sharedDbName;
        }

        String targetUrl = constructDbUrl(targetDbName);
        log.info("Provisioning initial tenant records for [{}] into database [{}]", tenantCode, targetDbName);

        try (Connection conn = DriverManager.getConnection(targetUrl, username, password)) {
            conn.setAutoCommit(false);
            try {
                // 1. Admin Role
                long roleId = 1L;
                String checkRole = "SELECT id FROM roles WHERE role_name = 'Admin' AND tenant_id = ? LIMIT 1";
                try (PreparedStatement ps = conn.prepareStatement(checkRole)) {
                    ps.setString(1, tenantCode);
                    try (ResultSet rs = ps.executeQuery()) {
                        if (rs.next()) {
                            roleId = rs.getLong("id");
                        } else {
                            String insertRole = "INSERT INTO roles (role_name, created_at, tenant_id) VALUES ('Admin', NOW(), ?)";
                            try (PreparedStatement psIns = conn.prepareStatement(insertRole, java.sql.Statement.RETURN_GENERATED_KEYS)) {
                                psIns.setString(1, tenantCode);
                                psIns.executeUpdate();
                                try (ResultSet keys = psIns.getGeneratedKeys()) {
                                    if (keys.next()) {
                                        roleId = keys.getLong(1);
                                    }
                                }
                            }
                        }
                    }
                }

                // 2. Admin User
                String checkUser = "SELECT id FROM users WHERE username = ? AND tenant_id = ? LIMIT 1";
                boolean userExists = false;
                try (PreparedStatement ps = conn.prepareStatement(checkUser)) {
                    ps.setString(1, adminUsername);
                    ps.setString(2, tenantCode);
                    try (ResultSet rs = ps.executeQuery()) {
                        userExists = rs.next();
                    }
                }
                if (!userExists) {
                    String insertUser = "INSERT INTO users (username, password, email, full_name, role_id, status, created_at, tenant_id) " +
                            "VALUES (?, ?, ?, ?, ?, 'active', NOW(), ?)";
                    try (PreparedStatement ps = conn.prepareStatement(insertUser)) {
                        ps.setString(1, adminUsername);
                        ps.setString(2, encodedPassword);
                        ps.setString(3, adminEmail != null ? adminEmail : "");
                        ps.setString(4, adminName != null ? adminName : tenantName + " Admin");
                        ps.setLong(5, roleId);
                        ps.setString(6, tenantCode);
                        ps.executeUpdate();
                    }
                }

                // 3. Institute Settings
                String checkSettings = "SELECT id FROM institute_settings WHERE tenant_id = ? LIMIT 1";
                boolean settingsExists = false;
                try (PreparedStatement ps = conn.prepareStatement(checkSettings)) {
                    ps.setString(1, tenantCode);
                    try (ResultSet rs = ps.executeQuery()) {
                        settingsExists = rs.next();
                    }
                }
                if (!settingsExists) {
                    String insertSettings = "INSERT INTO institute_settings (name, institute_name, email, phone, reg_prefix, reg_start_from, reg_mode, reg_last_number, staff_id_prefix, staff_id_start_from, staff_id_mode, staff_id_last_number, course_id_prefix, course_id_start_from, course_id_mode, course_id_last_number, tenant_id, updated_at) " +
                            "VALUES (?, ?, ?, ?, 'STU', '1', 'auto', '0', 'STF', '1', 'auto', '0', 'CRS', '1', 'auto', '0', ?, NOW())";
                    try (PreparedStatement ps = conn.prepareStatement(insertSettings)) {
                        ps.setString(1, tenantName);
                        ps.setString(2, tenantName);
                        ps.setString(3, adminEmail != null ? adminEmail : "");
                        ps.setString(4, adminPhone != null ? adminPhone : "");
                        ps.setString(5, tenantCode);
                        ps.executeUpdate();
                    }
                }

                // 4. Main Branch
                String checkBranch = "SELECT id FROM branches WHERE tenant_id = ? LIMIT 1";
                boolean branchExists = false;
                try (PreparedStatement ps = conn.prepareStatement(checkBranch)) {
                    ps.setString(1, tenantCode);
                    try (ResultSet rs = ps.executeQuery()) {
                        branchExists = rs.next();
                    }
                }
                if (!branchExists) {
                    String insertBranch = "INSERT INTO branches (name, code, is_main, status, created_at, updated_at, tenant_id) " +
                            "VALUES ('Main Branch', 'MAIN', 1, 'Active', NOW(), NOW(), ?)";
                    try (PreparedStatement ps = conn.prepareStatement(insertBranch)) {
                        ps.setString(1, tenantCode);
                        ps.executeUpdate();
                    }
                }

                conn.commit();
                log.info("Successfully provisioned initial tenant records for [{}] into [{}]", tenantCode, targetDbName);
            } catch (Exception e) {
                conn.rollback();
                log.error("Failed to provision initial tenant records for " + tenantCode + " into " + targetDbName, e);
                throw e;
            }
        } catch (Exception e) {
            log.error("Database connection error while provisioning tenant initial records for " + targetDbName, e);
            throw new RuntimeException("Failed to provision tenant initial records in database " + targetDbName + ": " + e.getMessage(), e);
        }
    }

    /**
     * Synchronize initial tenant records (roles, admin user, settings, branch) from the shared DB to dedicated database.
     */
    public void syncTenantDataToDedicated(String databaseName, String tenantCode) {
        if (databaseName == null || tenantCode == null || databaseName.equalsIgnoreCase(sharedDbName)) return;

        String targetUrl = constructDbUrl(databaseName);

        try (Connection conn = DriverManager.getConnection(targetUrl, username, password)) {
            // 1. Sync Roles
            String copyRoles = "INSERT INTO `" + databaseName + "`.roles (id, role_name, created_at, tenant_id) " +
                    "SELECT id, role_name, created_at, tenant_id FROM `" + sharedDbName + "`.roles " +
                    "WHERE tenant_id = ? " +
                    "ON DUPLICATE KEY UPDATE role_name = VALUES(role_name)";
            try (PreparedStatement ps = conn.prepareStatement(copyRoles)) {
                ps.setString(1, tenantCode);
                ps.executeUpdate();
            }

            // 2. Sync Users
            String copyUsers = "INSERT INTO `" + databaseName + "`.users (id, username, password, email, role_id, full_name, status, created_at, tenant_id) " +
                    "SELECT id, username, password, email, role_id, full_name, status, created_at, tenant_id FROM `" + sharedDbName + "`.users " +
                    "WHERE tenant_id = ? " +
                    "ON DUPLICATE KEY UPDATE username = VALUES(username), password = VALUES(password)";
            try (PreparedStatement ps = conn.prepareStatement(copyUsers)) {
                ps.setString(1, tenantCode);
                ps.executeUpdate();
            }

            // 3. Sync Branches
            String copyBranches = "INSERT INTO `" + databaseName + "`.branches (id, name, code, is_main, status, created_at, tenant_id) " +
                    "SELECT id, name, code, is_main, status, created_at, tenant_id FROM `" + sharedDbName + "`.branches " +
                    "WHERE tenant_id = ? " +
                    "ON DUPLICATE KEY UPDATE name = VALUES(name)";
            try (PreparedStatement ps = conn.prepareStatement(copyBranches)) {
                ps.setString(1, tenantCode);
                ps.executeUpdate();
            }

            // 4. Sync Institute Settings
            String copySettings = "INSERT INTO `" + databaseName + "`.institute_settings (id, name, institute_name, email, phone, reg_prefix, reg_start_from, reg_mode, reg_last_number, staff_id_prefix, staff_id_start_from, staff_id_mode, staff_id_last_number, course_id_prefix, course_id_start_from, course_id_mode, course_id_last_number, tenant_id) " +
                    "SELECT id, name, institute_name, email, phone, reg_prefix, reg_start_from, reg_mode, reg_last_number, staff_id_prefix, staff_id_start_from, staff_id_mode, staff_id_last_number, course_id_prefix, course_id_start_from, course_id_mode, course_id_last_number, tenant_id FROM `" + sharedDbName + "`.institute_settings " +
                    "WHERE tenant_id = ? " +
                    "ON DUPLICATE KEY UPDATE name = VALUES(name)";
            try (PreparedStatement ps = conn.prepareStatement(copySettings)) {
                ps.setString(1, tenantCode);
                ps.executeUpdate();
            }

            log.info("Synchronized tenant initial records for {} to dedicated database {}", tenantCode, databaseName);
        } catch (Exception e) {
            log.error("Failed to sync tenant records to dedicated database " + databaseName, e);
        }
    }

    private String constructDbUrl(String databaseName) {
        int queryIndex = baseUrl.indexOf('?');
        String params = queryIndex != -1 ? baseUrl.substring(queryIndex) : "";
        String baseWithoutParams = queryIndex != -1 ? baseUrl.substring(0, queryIndex) : baseUrl;
        int lastSlash = baseWithoutParams.lastIndexOf('/');
        String rootUrl = lastSlash != -1 ? baseWithoutParams.substring(0, lastSlash) : baseWithoutParams;
        return rootUrl + "/" + databaseName + params;
    }
}
