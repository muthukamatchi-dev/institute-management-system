package com.institute.tenant;

import com.zaxxer.hikari.HikariDataSource;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;

import javax.sql.DataSource;
import java.util.HashMap;
import java.util.Map;

@Configuration
public class MultiTenantDataSourceConfiguration {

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

    @Bean
    @Primary
    public DataSource dataSource() {
        DataSource superadminDataSource = createDataSourceForDb(superadminDbName, "Hikari-SuperAdmin-Pool");
        DataSource sharedDataSource = createDataSourceForDb(sharedDbName, "Hikari-Shared-Pool");

        TenantDataSourceRouter routingDataSource = new TenantDataSourceRouter(
                baseUrl, username, password, driverClassName, superadminDbName, sharedDbName, superadminDataSource, sharedDataSource
        );

        Map<Object, Object> dataSources = new HashMap<>();
        // Superadmin mappings (DB-1)
        dataSources.put("superadmin", superadminDataSource);
        dataSources.put(superadminDbName, superadminDataSource);
        dataSources.put(superadminDbName.toLowerCase(), superadminDataSource);
        dataSources.put("SYSTEM", superadminDataSource);
        dataSources.put("system", superadminDataSource);

        // Shared tenant mappings (DB-2)
        dataSources.put("shared", sharedDataSource);
        dataSources.put(sharedDbName, sharedDataSource);
        dataSources.put(sharedDbName.toLowerCase(), sharedDataSource);
        dataSources.put("Classivo_Shared_Tenants", sharedDataSource);
        dataSources.put("classivo_shared_tenants", sharedDataSource);
        dataSources.put("default", sharedDataSource);

        routingDataSource.setTargetDataSources(dataSources);
        routingDataSource.setDefaultTargetDataSource(superadminDataSource);
        routingDataSource.afterPropertiesSet();

        return routingDataSource;
    }

    private DataSource createDataSourceForDb(String dbName, String poolName) {
        String url = buildUrlForDatabase(dbName);

        HikariDataSource dataSource = new HikariDataSource();
        dataSource.setJdbcUrl(url);
        dataSource.setUsername(username);
        dataSource.setPassword(password);
        dataSource.setDriverClassName(driverClassName);
        dataSource.setMaximumPoolSize(15);
        dataSource.setPoolName(poolName);
        return dataSource;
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
