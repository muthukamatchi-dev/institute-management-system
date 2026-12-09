package com.institute.tenant;

import com.zaxxer.hikari.HikariDataSource;
import lombok.extern.slf4j.Slf4j;
import org.hibernate.engine.jdbc.connections.spi.MultiTenantConnectionProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.SQLException;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Component
@Slf4j
public class MultiTenantConnectionProviderImpl implements MultiTenantConnectionProvider<Object> {

    @Value("${spring.datasource.url}")
    private String baseUrl;

    @Value("${spring.datasource.username}")
    private String username;

    @Value("${spring.datasource.password}")
    private String password;

    @Value("${spring.datasource.driver-class-name}")
    private String driverClassName;

    @Value("${app.db.superadmin.name:SuperAdmin_Classivo_Tenants}")
    private String superadminDbName;

    @Value("${app.db.shared.name:Classivo_Shared_Tenants}")
    private String sharedDbName;

    private final Map<Object, DataSource> tenantDataSources = new ConcurrentHashMap<>();

    @Override
    public Connection getAnyConnection() throws SQLException {
        return getConnection("default");
    }

    @Override
    public void releaseAnyConnection(Connection connection) throws SQLException {
        if (connection != null && !connection.isClosed()) {
            connection.close();
        }
    }

    @Override
    public Connection getConnection(Object tenantIdentifier) throws SQLException {
        DataSource dataSource = tenantDataSources.computeIfAbsent(tenantIdentifier, this::createDataSourceForTenant);
        return dataSource.getConnection();
    }

    @Override
    public void releaseConnection(Object tenantIdentifier, Connection connection) throws SQLException {
        if (connection != null && !connection.isClosed()) {
            connection.close();
        }
    }

    @Override
    public boolean supportsAggressiveRelease() {
        return false;
    }

    @Override
    public boolean isUnwrappableAs(Class<?> unwrapType) {
        return false;
    }

    @Override
    public <T> T unwrap(Class<T> unwrapType) {
        return null;
    }

    private DataSource createDataSourceForTenant(Object tenantIdentifier) {
        String tenantId = tenantIdentifier != null ? tenantIdentifier.toString().trim() : "default";
        String dbName;

        if ("default".equalsIgnoreCase(tenantId)
                || "superadmin".equalsIgnoreCase(tenantId)
                || "SYSTEM".equalsIgnoreCase(tenantId)
                || superadminDbName.equalsIgnoreCase(tenantId)) {
            dbName = superadminDbName;
        } else if ("shared".equalsIgnoreCase(tenantId)
                || "Classivo_Shared_Tenants".equalsIgnoreCase(tenantId)
                || sharedDbName.equalsIgnoreCase(tenantId)) {
            dbName = sharedDbName;
        } else {
            dbName = tenantId;
        }

        String url = buildUrlForDatabase(dbName);
        log.info("MultiTenantConnectionProvider: creating pool for [{}] -> URL: {}", tenantId, url);

        HikariDataSource hikari = new HikariDataSource();
        hikari.setJdbcUrl(url);
        hikari.setUsername(username);
        hikari.setPassword(password);
        hikari.setDriverClassName(driverClassName);
        hikari.setMaximumPoolSize(10);
        hikari.setIdleTimeout(300000);
        hikari.setPoolName("Hikari-Pool-" + tenantId);

        return hikari;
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
