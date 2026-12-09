package com.institute.controller;

import com.institute.dto.ApiResponse;
import com.institute.model.Tenant;
import com.institute.repository.TenantRepository;
import com.institute.service.AuthService;
import com.institute.service.TenantService;
import com.institute.tenant.TenantContext;
import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import lombok.extern.slf4j.Slf4j;

import java.io.File;
import java.nio.file.Files;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Auth Controller — Subdomain-Based Multi-Tenant Authentication
 * 
 * Tenant is resolved by the TenantInterceptor from the subdomain in the Host header.
 * Login no longer requires a tenant_code field — it uses the request context.
 */
@RestController
@Slf4j
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final TenantService tenantService;
    private final TenantRepository tenantRepository;
    private final com.institute.service.DatabaseProvisioningService databaseProvisioningService;
    private final com.institute.service.InstituteService instituteService;

    @Value("${app.test.enabled:true}")
    private boolean testEnabled;

    @Value("${app.test.user-id:1}")
    private Long defaultTestUserId;

    @Value("${app.test.database:institute_db}")
    private String defaultTestDatabase;

    public AuthController(AuthService authService, TenantService tenantService,
                          TenantRepository tenantRepository,
                          com.institute.service.DatabaseProvisioningService databaseProvisioningService,
                          com.institute.service.InstituteService instituteService) {
        this.authService = authService;
        this.tenantService = tenantService;
        this.tenantRepository = tenantRepository;
        this.databaseProvisioningService = databaseProvisioningService;
        this.instituteService = instituteService;
    }

    @PostConstruct
    public void initEnvConfig() {
        loadEnvFile(new File(System.getProperty("user.dir"), ".env"));
        loadEnvFile(new File(System.getProperty("user.dir"), "../.env"));
        File parentDir = new File(System.getProperty("user.dir")).getParentFile();
        if (parentDir != null) {
            loadEnvFile(new File(parentDir, ".env"));
        }
    }

    private void loadEnvFile(File envFile) {
        if (!envFile.exists() || !envFile.isFile()) {
            return;
        }
        try {
            List<String> lines = Files.readAllLines(envFile.toPath());
            for (String line : lines) {
                line = line.trim();
                if (line.isEmpty() || line.startsWith("#") || line.startsWith("//")) {
                    continue;
                }
                // Match: database = 'any database'; or database = "any database"
                if (line.toLowerCase().startsWith("database")) {
                    String[] parts = line.split("=", 2);
                    if (parts.length == 2) {
                        String dbVal = parts[1].replace(";", "").replace("'", "").replace("\"", "").trim();
                        if (!dbVal.isEmpty()) {
                            this.defaultTestDatabase = dbVal;
                            log.info("[.env] Detected database override: {}", dbVal);
                        }
                    }
                }
                // Match: IS_TEST(user_id); or IS_TEST = user_id; or IS_TEST(1)
                if (line.toUpperCase().contains("IS_TEST")) {
                    String clean = line.replace(";", "").trim();
                    Matcher m = Pattern.compile("IS_TEST\\s*\\(?\\s*=?\\s*['\"]?(\\d+)['\"]?\\s*\\)?").matcher(clean);
                    if (m.find()) {
                        try {
                            this.defaultTestUserId = Long.parseLong(m.group(1));
                            this.testEnabled = true;
                            log.info("[.env] Detected IS_TEST with user_id: {}", this.defaultTestUserId);
                        } catch (NumberFormatException ignored) {}
                    }
                }
            }
        } catch (Exception e) {
            log.warn("Could not read .env file: {}", e.getMessage());
        }
    }

    /**
     * GET /api/auth/test-config
     * Returns server-detected test configuration (.env and application.properties).
     * Strictly disabled when requested from client subdomains (e.g. udhayam.localhost).
     */
    @GetMapping("/test-config")
    public ResponseEntity<Map<String, Object>> getTestConfig(jakarta.servlet.http.HttpServletRequest request) {
        Map<String, Object> config = new LinkedHashMap<>();
        String host = request.getHeader("Host");
        String subdomain = request.getHeader("X-Tenant-Subdomain");
        boolean isClientSubdomain = (subdomain != null && !subdomain.trim().isEmpty() && !"www".equalsIgnoreCase(subdomain))
                || (host != null && host.contains(".localhost") && !host.startsWith("localhost"));

        config.put("testEnabled", testEnabled && !isClientSubdomain);
        config.put("userId", defaultTestUserId);
        config.put("database", defaultTestDatabase);
        return ResponseEntity.ok(config);
    }

    /**
     * POST /api/auth/test-login
     * Dev / Test Auto-login endpoint:
     * Connects to specified database and authenticates directly as user_id.
     * Strictly allowed ONLY on bare localhost (http://localhost:4200/#/login).
     */
    @PostMapping("/test-login")
    public ResponseEntity<ApiResponse> testLogin(jakarta.servlet.http.HttpServletRequest request,
                                                 @RequestBody(required = false) Map<String, Object> body) {
        if (!testEnabled) {
            return ResponseEntity.status(403).body(ApiResponse.error("Test auto-login is disabled in production"));
        }

        // Only allow test-login on bare localhost (http://localhost:4200/#/login), NOT on client domains (e.g. udhayam.localhost)
        String host = request.getHeader("Host");
        String subdomain = request.getHeader("X-Tenant-Subdomain");
        if (subdomain != null && !subdomain.trim().isEmpty() && !"www".equalsIgnoreCase(subdomain)) {
            log.warn("Test auto-login rejected: request contains client subdomain: {}", subdomain);
            return ResponseEntity.status(400).body(ApiResponse.error("Test auto-login is only allowed on bare localhost (http://localhost:4200/#/login), not on client domains."));
        }
        if (host != null && host.contains(".localhost") && !host.startsWith("localhost")) {
            log.warn("Test auto-login rejected: request host is client subdomain: {}", host);
            return ResponseEntity.status(400).body(ApiResponse.error("Test auto-login is only allowed on bare localhost (http://localhost:4200/#/login), not on client domains."));
        }

        String targetDb = null;
        Long targetUserId = defaultTestUserId;
        String userType = "user";

        if (body != null) {
            if (body.get("database") != null && !body.get("database").toString().trim().isEmpty()) {
                targetDb = body.get("database").toString().trim();
            }
            if (body.get("userId") != null) {
                targetUserId = Long.valueOf(body.get("userId").toString().trim());
            } else if (body.get("user_id") != null) {
                targetUserId = Long.valueOf(body.get("user_id").toString().trim());
            } else if (body.get("IS_TEST") != null) {
                try {
                    targetUserId = Long.valueOf(body.get("IS_TEST").toString().trim());
                } catch (NumberFormatException ignored) {}
            }
            if (body.get("userType") != null) {
                userType = body.get("userType").toString().trim();
            }
        }

        if (targetDb == null || targetDb.isEmpty()) {
            targetDb = defaultTestDatabase;
        }

        // Configure database routing
        if (targetDb != null && !targetDb.isEmpty()) {
            if ("superadmin".equalsIgnoreCase(targetDb) || "SuperAdmin_Classivo_Tenants".equalsIgnoreCase(targetDb)) {
                TenantContext.setCurrentTenant("superadmin");
                TenantContext.setDatabaseMode("system");
                TenantContext.setTenantId("SYSTEM");
            } else if ("Classivo_Shared_Tenants".equalsIgnoreCase(targetDb) || "shared".equalsIgnoreCase(targetDb)) {
                TenantContext.setCurrentTenant("Classivo_Shared_Tenants");
                TenantContext.setDatabaseMode("shared");
                TenantContext.setTenantId("DEFAULT");
            } else {
                TenantContext.setCurrentTenant(targetDb);
                TenantContext.setDatabaseMode("dedicated");

                Optional<Tenant> tenantOpt = tenantRepository.findByDatabaseNameIgnoreCase(targetDb);
                if (tenantOpt.isEmpty()) {
                    tenantOpt = tenantRepository.findBySubdomainIgnoreCase(targetDb);
                }
                if (tenantOpt.isEmpty()) {
                    tenantOpt = tenantRepository.findByTenantCodeIgnoreCase(targetDb);
                }

                if (tenantOpt.isPresent()) {
                    TenantContext.setTenantId(tenantOpt.get().getTenantCode());
                } else {
                    TenantContext.setTenantId("DEFAULT");
                }
            }
        }

        Map<String, Object> user = authService.loginAsUserId(targetUserId, userType);
        if (user == null) {
            return ResponseEntity.status(404).body(ApiResponse.error("Test user not found with ID " + targetUserId + " in database '" + (targetDb != null ? targetDb : "default") + "'"));
        }

        user.put("target_database", targetDb);
        log.info("Test auto-login successful for user ID: {} on database: {}", targetUserId, targetDb);
        return ResponseEntity.ok(ApiResponse.builder()
                .status("success")
                .data(user)
                .message("Auto-login as user ID " + targetUserId + " on database " + (targetDb != null ? targetDb : "default") + " successful")
                .build().withAdditional("user", user));
    }

    /**
     * POST /api/auth/login
     * 
     * Tenant is already resolved by TenantInterceptor from the subdomain.
     * Body only needs: username + password (no institute code).
     */
    @PostMapping("/login")
    public ResponseEntity<ApiResponse> login(@RequestBody Map<String, String> body) {
        String username = body.get("username");
        String password = body.get("password");

        log.info("Login attempt for user: {} | tenant context: {}", username, TenantContext.getTenantId());

        if (username == null || password == null) {
            return ResponseEntity.badRequest().body(ApiResponse.error("Username and password are required"));
        }

        String tenantId = TenantContext.getTenantId();
        boolean isSuperAdminUsername = "superadmin".equalsIgnoreCase(username) || "systemadmin".equalsIgnoreCase(username);

        // 1. If username is superadmin / systemadmin OR on main domain (DEFAULT/no subdomain/SYSTEM), try Super Admin first
        if (isSuperAdminUsername || "DEFAULT".equalsIgnoreCase(tenantId) || "SYSTEM".equalsIgnoreCase(tenantId) || tenantId == null) {
            // Also check if tenant_code was sent in body for backward compatibility
            String tenantCode = body.containsKey("tenantCode") ? body.get("tenantCode") : body.get("tenant_code");
            
            if (isSuperAdminUsername || tenantCode == null || tenantCode.trim().isEmpty() || "SYSTEM".equalsIgnoreCase(tenantCode)) {
                // Try Super Admin login
                log.info("Attempting Super Admin auth for: {}", username);
                try {
                    TenantContext.setCurrentTenant("default");
                    TenantContext.setDatabaseMode("shared");
                    TenantContext.setTenantId("SYSTEM");

                    Map<String, Object> user = authService.loginSuperAdmin(username, password);
                    if (user != null) {
                        user.put("tenant_code", "SYSTEM");
                        log.info("Super Admin login successful: {}", username);
                        return ResponseEntity.ok(ApiResponse.builder()
                            .status("success")
                            .data(user)
                            .message("Super Admin login successful")
                            .build().withAdditional("user", user));
                    }
                } finally {
                    // Reset context
                    TenantContext.setTenantId("DEFAULT");
                    TenantContext.setCurrentTenant("default");
                    TenantContext.setDatabaseMode("shared");
                }

                if (isSuperAdminUsername) {
                    log.warn("Super Admin login failed for user: {}", username);
                    return ResponseEntity.status(401).body(ApiResponse.error("Invalid username or password"));
                }

                // Fallback: try DEFAULT institute login
                if (tenantCode == null || tenantCode.trim().isEmpty()) {
                    tenantCode = "DEFAULT";
                }
            }
            
            // Route to specific tenant if code provided (backward compat)
            if (tenantCode != null && !tenantCode.trim().isEmpty() && !"DEFAULT".equalsIgnoreCase(tenantCode)) {
                return loginWithTenantCode(username, password, tenantCode.trim().toUpperCase());
            }
        }

        // 2. Subdomain-resolved tenant login (primary path)
        log.info("Subdomain login for tenant: {}", tenantId);
        
        // Validate tenant exists
        try {
            TenantContext.setCurrentTenant("default");
            TenantContext.setDatabaseMode("shared");
            Tenant tenant = tenantService.validateTenantForLogin(tenantId);

            // Route to correct database based on database_type
            TenantContext.setTenantId(tenant.getTenantCode());
            String dbName;
            if ("dedicated".equalsIgnoreCase(tenant.getDatabaseType())) {
                dbName = databaseProvisioningService.resolveDedicatedDatabaseName(tenant);
                if (!databaseProvisioningService.databaseExists(dbName)) {
                    log.error("Dedicated database '{}' not found for institute '{}' ({})", dbName, tenant.getTenantName(), tenant.getTenantCode());
                    return ResponseEntity.status(500).body(ApiResponse.error(
                        "Dedicated database '" + dbName + "' not found for institute '" + tenant.getTenantName() + "' (" + tenant.getTenantCode() + "). Please contact Super Admin."
                    ));
                }
                TenantContext.setCurrentTenant(dbName);
                TenantContext.setDatabaseMode("dedicated");
            } else {
                dbName = "Classivo_Shared_Tenants";
                TenantContext.setCurrentTenant(dbName);
                TenantContext.setDatabaseMode("shared");
            }

            log.info("Routing login for user {} to database: {} (mode: {}, tenantCode: {})", username, dbName, tenant.getDatabaseType(), tenant.getTenantCode());

            Map<String, Object> user = authService.login(username, password);
            if (user != null) {
                String plan = tenant.getPlan() != null ? tenant.getPlan().trim().toLowerCase() : "basic";
                String role = (String) user.get("role_name");
                if (role == null) role = (String) user.get("role");
                if (role != null) role = role.trim().toLowerCase();

                if (tenant.isTrialExpired()) {
                    boolean isAdmin = "admin".equals(role) || "super admin".equals(role) || "super_admin".equals(role);
                    if (!isAdmin) {
                        log.warn("Trial expired login blocked for non-admin user: {} (role: {}) in tenant: {}", username, role, tenantId);
                        return ResponseEntity.status(403).body(ApiResponse.error("Institute trial period has expired. Only the Admin can log in to view data. Please contact your administrator."));
                    }
                    user.put("is_read_only", true);
                }

                if ("basic".equals(plan)) {
                    if ("staff".equals(role)) {
                        log.warn("Staff login blocked on Basic plan for user: {} in tenant: {}", username, tenantId);
                        return ResponseEntity.status(403).body(ApiResponse.error("Staff login is not available on the Basic plan. Please upgrade your institute plan to unlock Staff access."));
                    }
                    if ("student".equals(role)) {
                        log.warn("Student login blocked on Basic plan for user: {} in tenant: {}", username, tenantId);
                        return ResponseEntity.status(403).body(ApiResponse.error("Student login is not available on the Basic plan. Please upgrade your institute plan to unlock Student portal."));
                    }
                }

                if ("staff".equals(role) && !instituteService.isStaffLoginEnabled()) {
                    log.warn("Staff login blocked: disabled in Basic Settings for user: {} in tenant: {}", username, tenantId);
                    clearLoginSession(user);
                    return ResponseEntity.status(403).body(ApiResponse.error("Staff login is currently disabled by your institute. Please contact your administrator."));
                }

                if ("student".equals(role) && !instituteService.isStudentLoginEnabled()) {
                    log.warn("Student login blocked: disabled in Basic Settings for user: {} in tenant: {}", username, tenantId);
                    clearLoginSession(user);
                    return ResponseEntity.status(403).body(ApiResponse.error("Student login is currently disabled by your institute. Please contact your administrator."));
                }

                user.put("tenant_code", tenantId);
                user.put("subdomain", tenant.getSubdomain());
                user.put("plan", plan);
                log.info("Institute login successful: {} for tenant: {}", username, tenantId);
                return ResponseEntity.ok(ApiResponse.builder()
                    .status("success")
                    .data(user)
                    .message("Login successful")
                    .build().withAdditional("user", user));
            }

            log.warn("Invalid credentials for user: {} in tenant: {}", username, tenantId);
            return ResponseEntity.status(401).body(ApiResponse.error("Invalid username or password"));
        } catch (RuntimeException e) {
            log.warn("Tenant validation failed for {}: {}", tenantId, e.getMessage());
            return ResponseEntity.status(403).body(ApiResponse.error(e.getMessage()));
        }
    }

    /**
     * Backward-compatible login with explicit tenant code.
     */
    private ResponseEntity<ApiResponse> loginWithTenantCode(String username, String password, String tenantCode) {
        log.info("Legacy login with tenant_code: {}", tenantCode);
        
        TenantContext.setCurrentTenant("default");
        TenantContext.setDatabaseMode("shared");
        TenantContext.setTenantId("default");

        Tenant tenant;
        try {
            tenant = tenantService.validateTenantForLogin(tenantCode);
        } catch (RuntimeException e) {
            return ResponseEntity.status(403).body(ApiResponse.error(e.getMessage()));
        }

        try {
            TenantContext.setTenantId(tenantCode);
            String dbName;
            if ("dedicated".equalsIgnoreCase(tenant.getDatabaseType())) {
                dbName = databaseProvisioningService.resolveDedicatedDatabaseName(tenant);
                if (!databaseProvisioningService.databaseExists(dbName)) {
                    log.error("Dedicated database '{}' not found for institute '{}' ({})", dbName, tenant.getTenantName(), tenant.getTenantCode());
                    return ResponseEntity.status(500).body(ApiResponse.error(
                        "Dedicated database '" + dbName + "' not found for institute '" + tenant.getTenantName() + "' (" + tenant.getTenantCode() + "). Please contact Super Admin."
                    ));
                }
                TenantContext.setCurrentTenant(dbName);
                TenantContext.setDatabaseMode("dedicated");
            } else {
                dbName = "Classivo_Shared_Tenants";
                TenantContext.setCurrentTenant(dbName);
                TenantContext.setDatabaseMode("shared");
            }

            Map<String, Object> user = authService.login(username, password);
            if (user != null) {
                String plan = tenant.getPlan() != null ? tenant.getPlan().trim().toLowerCase() : "basic";
                String role = (String) user.get("role_name");
                if (role == null) role = (String) user.get("role");
                if (role != null) role = role.trim().toLowerCase();

                if (tenant.isTrialExpired()) {
                    boolean isAdmin = "admin".equals(role) || "super admin".equals(role) || "super_admin".equals(role);
                    if (!isAdmin) {
                        return ResponseEntity.status(403).body(ApiResponse.error("Institute trial period has expired. Only the Admin can log in to view data. Please contact your administrator."));
                    }
                    user.put("is_read_only", true);
                }

                if ("basic".equals(plan)) {
                    if ("staff".equals(role)) {
                        return ResponseEntity.status(403).body(ApiResponse.error("Staff login is not available on the Basic plan. Please upgrade your institute plan to unlock Staff access."));
                    }
                    if ("student".equals(role)) {
                        return ResponseEntity.status(403).body(ApiResponse.error("Student login is not available on the Basic plan. Please upgrade your institute plan to unlock Student portal."));
                    }
                }

                if ("staff".equals(role) && !instituteService.isStaffLoginEnabled()) {
                    log.warn("Staff login blocked: disabled in Basic Settings for user: {} in tenant: {}", username, tenantCode);
                    clearLoginSession(user);
                    return ResponseEntity.status(403).body(ApiResponse.error("Staff login is currently disabled by your institute. Please contact your administrator."));
                }

                if ("student".equals(role) && !instituteService.isStudentLoginEnabled()) {
                    log.warn("Student login blocked: disabled in Basic Settings for user: {} in tenant: {}", username, tenantCode);
                    clearLoginSession(user);
                    return ResponseEntity.status(403).body(ApiResponse.error("Student login is currently disabled by your institute. Please contact your administrator."));
                }

                user.put("tenant_code", tenantCode);
                user.put("subdomain", tenant.getSubdomain());
                user.put("plan", plan);
                return ResponseEntity.ok(ApiResponse.builder()
                    .status("success")
                    .data(user)
                    .message("Login successful")
                    .build().withAdditional("user", user));
            }

            return ResponseEntity.status(401).body(ApiResponse.error("Invalid username or password"));
        } finally {
            TenantContext.clear();
        }
    }

    /**
     * POST /api/auth/superadmin/login
     * Super Admin login using shared/master database.
     */
    @PostMapping("/superadmin/login")
    public ResponseEntity<ApiResponse> superAdminLogin(@RequestBody Map<String, String> body) {
        String username = body.get("username");
        String password = body.get("password");

        if (username == null || password == null) {
            return ResponseEntity.badRequest().body(ApiResponse.error("Username and password required"));
        }

        try {
            TenantContext.setCurrentTenant("default");
            TenantContext.setDatabaseMode("shared");
            TenantContext.setTenantId("SYSTEM");
            Map<String, Object> user = authService.loginSuperAdmin(username, password);
            if (user != null) {
                user.put("tenant_code", "SYSTEM");
                return ResponseEntity.ok(ApiResponse.builder()
                    .status("success")
                    .data(user)
                    .message("Login successful")
                    .build().withAdditional("user", user));
            }
            return ResponseEntity.status(401).body(ApiResponse.error("Invalid credentials"));
        } finally {
            TenantContext.clear();
        }
    }

    /**
     * GET /api/auth/tenant-info
     * Returns tenant branding/info based on the subdomain in the request.
     * Used by the frontend to display institute name, logo, etc. on the login page.
     */
    @GetMapping("/tenant-info")
    public ResponseEntity<ApiResponse> getTenantInfo() {
        String tenantId = TenantContext.getTenantId();
        if ("DEFAULT".equalsIgnoreCase(tenantId) || tenantId == null) {
            // Main domain — no specific tenant
            Map<String, Object> info = new LinkedHashMap<>();
            info.put("is_main_domain", true);
            info.put("message", "Welcome to LearnNexa. Please use your institute URL to login.");
            return ResponseEntity.ok(ApiResponse.success(info, "Main domain"));
        }

        try {
            TenantContext.setCurrentTenant("default");
            TenantContext.setDatabaseMode("shared");
            Optional<Tenant> tenantOpt = tenantService.getTenantByCode(tenantId);
            if (tenantOpt.isEmpty()) {
                return ResponseEntity.status(404).body(ApiResponse.error("Institute not found"));
            }

            Tenant tenant = tenantOpt.get();
            Map<String, Object> info = new LinkedHashMap<>();
            info.put("is_main_domain", false);
            info.put("tenant_name", tenant.getTenantName());
            info.put("subdomain", tenant.getSubdomain());
            info.put("status", tenant.getStatus());
            info.put("is_trial_active", tenant.getIsTrialActive());
            info.put("trial_end_date", tenant.getTrialEndDate() != null ? tenant.getTrialEndDate().toString() : null);
            info.put("plan", tenant.getPlan() != null ? tenant.getPlan() : "basic");

            return ResponseEntity.ok(ApiResponse.success(info, "Tenant info loaded"));
        } finally {
            TenantContext.clear();
        }
    }

    /**
     * POST /api/auth/find-institute
     * Allows users on the main domain to search for their institute.
     * Returns matching institutes with their subdomain URLs.
     */
    @PostMapping("/find-institute")
    public ResponseEntity<ApiResponse> findInstitute(@RequestBody Map<String, String> body) {
        String query = body.get("query");
        if (query == null || query.trim().length() < 2) {
            return ResponseEntity.badRequest().body(ApiResponse.error("Please enter at least 2 characters to search."));
        }

        try {
            TenantContext.setCurrentTenant("default");
            TenantContext.setDatabaseMode("shared");
            TenantContext.setTenantId("default");

            List<Map<String, Object>> results = tenantService.searchInstitutes(query.trim());
            return ResponseEntity.ok(ApiResponse.success(results, results.size() + " institute(s) found"));
        } finally {
            TenantContext.clear();
        }
    }

    /**
     * POST /api/auth/validate-tenant — Public endpoint to check tenant validity
     * Kept for backward compatibility.
     */
    @PostMapping("/validate-tenant")
    public ResponseEntity<ApiResponse> validateTenant(@RequestBody Map<String, String> body) {
        String tenantCode = body.get("tenant_code");
        String subdomain = body.get("subdomain");
        
        // Support both tenant_code and subdomain lookup
        String lookup = subdomain != null ? subdomain : tenantCode;
        if (lookup == null || lookup.isEmpty()) {
            return ResponseEntity.badRequest().body(ApiResponse.error("tenant_code or subdomain is required"));
        }
        
        try {
            TenantContext.setCurrentTenant("default");
            TenantContext.setDatabaseMode("shared");
            TenantContext.setTenantId("default");
            
            Tenant tenant;
            if (subdomain != null) {
                tenant = tenantService.validateTenantBySubdomain(subdomain);
            } else {
                tenant = tenantService.validateTenantForLogin(tenantCode);
            }
            
            Map<String, Object> info = new LinkedHashMap<>();
            info.put("tenant_name", tenant.getTenantName());
            info.put("tenant_code", tenant.getTenantCode());
            info.put("subdomain", tenant.getSubdomain());
            info.put("status", tenant.getStatus());
            info.put("trial_end_date", tenant.getTrialEndDate() != null ? tenant.getTrialEndDate().toString() : null);
            info.put("is_trial_active", tenant.getIsTrialActive());
            return ResponseEntity.ok(ApiResponse.success(info, "Tenant is valid."));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(ApiResponse.error(e.getMessage()));
        } finally {
            TenantContext.clear();
        }
    }

    /**
     * POST /api/auth/logout
     */
    @PostMapping("/logout")
    public ResponseEntity<ApiResponse> logout(Authentication auth) {
        if (auth != null && auth.getPrincipal() instanceof Map) {
            Map<String, Object> details = (Map<String, Object>) auth.getPrincipal();
            Long userId = Long.valueOf(details.get("id").toString());
            String userType = details.get("type").toString();
            authService.logout(userId, userType);
        }
        return ResponseEntity.ok(ApiResponse.success(null, "Logged out"));
    }

    /**
     * GET /api/auth/me
     */
    @GetMapping("/me")
    public ResponseEntity<ApiResponse> me(Authentication auth) {
        if (auth != null && auth.getPrincipal() instanceof Map) {
            return ResponseEntity.ok(ApiResponse.success(auth.getPrincipal()));
        }
        return ResponseEntity.status(401).body(ApiResponse.error("Not authenticated"));
    }

    /**
     * POST /api/auth/change_password
     */
    @PostMapping("/change_password")
    public ResponseEntity<ApiResponse> changePassword(@RequestBody Map<String, String> body, Authentication auth) {
        if (auth == null) return ResponseEntity.status(401).body(ApiResponse.error("Not authenticated"));

        Map<String, Object> details = (Map<String, Object>) auth.getPrincipal();
        Long userId = Long.valueOf(details.get("id").toString());
        String userType = details.get("type").toString();
        String newPassword = body.get("new_password");

        boolean success = authService.changePassword(userId, userType, newPassword);
        if (success) {
            return ResponseEntity.ok(ApiResponse.success(null, "Password changed"));
        }
        return ResponseEntity.badRequest().body(ApiResponse.error("Failed to change password"));
    }

    /**
     * POST /api/auth/update_profile
     */
    @PostMapping("/update_profile")
    public ResponseEntity<ApiResponse> updateProfile(@RequestBody Map<String, String> body, Authentication auth) {
        if (auth == null) return ResponseEntity.status(401).body(ApiResponse.error("Not authenticated"));

        Map<String, Object> details = (Map<String, Object>) auth.getPrincipal();
        Long userId = Long.valueOf(details.get("id").toString());
        String userType = details.get("type").toString();

        boolean success = authService.updateProfile(userId, userType, body.get("name"), body.get("email"));
        if (success) {
            return ResponseEntity.ok(ApiResponse.success(null, "Profile updated"));
        }
        return ResponseEntity.badRequest().body(ApiResponse.error("Failed to update profile"));
    }

    private void clearLoginSession(Map<String, Object> user) {
        if (user == null) return;
        try {
            Long id = null;
            Object idObj = user.get("id");
            if (idObj instanceof Number n) {
                id = n.longValue();
            } else if (idObj != null) {
                id = Long.valueOf(idObj.toString());
            }
            String type = (String) user.get("type");
            authService.logout(id, type);
        } catch (Exception e) {
            log.warn("Could not clear session after blocking login: {}", e.getMessage());
        }
    }
}
