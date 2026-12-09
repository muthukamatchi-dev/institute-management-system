package com.institute.tenant;

import com.zaxxer.hikari.HikariDataSource;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.datasource.lookup.AbstractRoutingDataSource;

import javax.sql.DataSource;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Tenant DataSource Router
 * Routes requests to the correct datasource based on:
 * - SuperAdmin -> SuperAdmin_Classivo_Tenants (DB-1)
 * - Shared tenants -> Classivo_Shared_Tenants (DB-2)
 * - Dedicated tenants -> <tenant_name>_<tenantCode> (DB-3)
 */
@Slf4j
public class TenantDataSourceRouter extends AbstractRoutingDataSource {

    private final String baseUrl;
    private final String username;
    private final String password;
    private final String driverClassName;
    private final String superadminDbName;
    private final String sharedDbName;
    private final DataSource superadminDataSource;
    private final DataSource sharedDataSource;

    private final Map<String, DataSource> dynamicDataSources = new ConcurrentHashMap<>();

    public TenantDataSourceRouter(String baseUrl,
                                  String username,
                                  String password,
                                  String driverClassName,
                                  String superadminDbName,
                                  String sharedDbName,
                                  DataSource superadminDataSource,
                                  DataSource sharedDataSource) {
        this.baseUrl = baseUrl;
        this.username = username;
        this.password = password;
        this.driverClassName = driverClassName;
        this.superadminDbName = superadminDbName;
        this.sharedDbName = sharedDbName;
        this.superadminDataSource = superadminDataSource;
        this.sharedDataSource = sharedDataSource;
    }

    @Override
    protected Object determineCurrentLookupKey() {
        return TenantContext.getCurrentTenant();
    }

    @Override
    protected DataSource determineTargetDataSource() {
        Object lookupKey = determineCurrentLookupKey();
        String mode = TenantContext.getDatabaseMode();
        String keyStr = lookupKey != null ? lookupKey.toString().trim() : "default";

        // 1. SuperAdmin / SYSTEM requests -> DB-1 (SuperAdmin_Classivo_Tenants)
        if ("superadmin".equalsIgnoreCase(keyStr)
                || "SYSTEM".equalsIgnoreCase(keyStr)
                || superadminDbName.equalsIgnoreCase(keyStr)
                || "system".equalsIgnoreCase(mode)) {
            return superadminDataSource;
        }

        // 2. Shared tenants -> DB-2 (Classivo_Shared_Tenants)
        if ("shared".equalsIgnoreCase(mode)
                || "shared".equalsIgnoreCase(keyStr)
                || "default".equalsIgnoreCase(keyStr)
                || sharedDbName.equalsIgnoreCase(keyStr)
                || "Classivo_Shared_Tenants".equalsIgnoreCase(keyStr)) {
            return sharedDataSource;
        }

        // 3. Dedicated database -> DB-3 (<tenant_name>_<tenantCode>)
        log.info("Routing request to dedicated tenant database: {}", keyStr);
        return dynamicDataSources.computeIfAbsent(keyStr, this::createDataSourceForDatabase);
    }

    private DataSource createDataSourceForDatabase(String dbName) {
        log.info("Creating dynamic HikariDataSource for dedicated database: {}", dbName);

        String url = buildUrlForDatabase(dbName);

        HikariDataSource ds = new HikariDataSource();
        ds.setJdbcUrl(url);
        ds.setUsername(username);
        ds.setPassword(password);
        ds.setDriverClassName(driverClassName);
        ds.setMaximumPoolSize(10);
        ds.setIdleTimeout(300000);
        ds.setPoolName("Hikari-Dedicated-" + dbName);
        return ds;
    }

    private String buildUrlForDatabase(String dbName) {
        int queryIndex = baseUrl.indexOf('?');
        String params = queryIndex != -1 ? baseUrl.substring(queryIndex) : "";
        String baseWithoutParams = queryIndex != -1 ? baseUrl.substring(0, queryIndex) : baseUrl;
        int lastSlash = baseWithoutParams.lastIndexOf('/');
        String rootUrl = lastSlash != -1 ? baseWithoutParams.substring(0, lastSlash) : baseWithoutParams;
        return rootUrl + "/" + dbName + params;
    }
}
