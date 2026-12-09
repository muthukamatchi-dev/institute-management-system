import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, of, tap, catchError, map } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { User } from '../models';
import { TenantService } from './tenant.service';
import { PlanService } from './plan.service';
import { API_URL, TEST_CONFIG, database } from '../../environments/environment';

@Injectable({
    providedIn: 'root'
})
export class AuthService {
    private apiUrl = API_URL;
    private currentUserSubject = new BehaviorSubject<User | null>(null);
    public currentUser = this.currentUserSubject.asObservable();
    public get currentUserValue(): User | null {
        return this.currentUserSubject.value;
    }

    constructor(
        private http: HttpClient,
        private router: Router,
        private tenantService: TenantService,
        private planService: PlanService
    ) {
        // A browser session is required to remain logged in.
        // When the user starts the system / opens the browser fresh, sessionStorage is empty,
        // so we clear any stale localStorage data and force the login page.
        const hasActiveSession = sessionStorage.getItem('active_session') === 'true';

        if (hasActiveSession && this.isSessionValidToday()) {
            const savedUser = localStorage.getItem('currentUser');
            if (savedUser) {
                try {
                    this.currentUserSubject.next(JSON.parse(savedUser));
                } catch {
                    this.clearSession();
                }
            }
        } else {
            // New day, fresh browser start, or expired session: clear and require login
            this.clearSession();
        }

        // Auto Login if configured (default disabled)
        if (!this.currentUserSubject.value) {
            this.checkAutoLogin();
        }
    }

    public isTokenExpired(token: string | null): boolean {
        if (!token) return true;
        try {
            const parts = token.split('.');
            if (parts.length !== 3) {
                return false;
            }
            let base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
            while (base64.length % 4) {
                base64 += '=';
            }
            const payload = JSON.parse(decodeURIComponent(escape(atob(base64))));
            if (!payload.exp) {
                return false;
            }
            return (payload.exp * 1000) <= Date.now();
        } catch {
            return true;
        }
    }

    public isSessionValidToday(): boolean {
        const token = localStorage.getItem('token');
        const user = localStorage.getItem('currentUser');
        if (!token || !user) return false;

        const loginDate = localStorage.getItem('loginDate');
        if (!loginDate) return false;

        const today = new Date().toLocaleDateString('en-CA');
        if (loginDate !== today) {
            return false;
        }

        if (this.isTokenExpired(token)) {
            return false;
        }

        return true;
    }

    public clearSession() {
        sessionStorage.removeItem('active_session');
        localStorage.removeItem('currentUser');
        localStorage.removeItem('token');
        localStorage.removeItem('loginDate');
        localStorage.removeItem('tenantId');
        localStorage.removeItem('tenantSubdomain');
        localStorage.removeItem('selectedBranchId');
        localStorage.removeItem('targetDatabase');
        this.planService.clearPlan();
        this.currentUserSubject.next(null);
    }

    public isTestAutoLoginAllowed(): boolean {
        if (typeof window === 'undefined') return false;
        const hostname = window.location.hostname;
        // Strictly allow only bare localhost or 127.0.0.1
        const isBareLocalhost = hostname === 'localhost' || hostname === '127.0.0.1';
        // Strictly forbid on any client tenant subdomains (e.g. udhayam.localhost)
        const hasNoSubdomain = !this.tenantService.getSubdomain() && this.tenantService.isMainDomain();
        return isBareLocalhost && hasNoSubdomain;
    }

    public hasTestConfig(): boolean {
        // ONLY allow test auto login when on bare localhost (http://localhost:4200/#/login or 127.0.0.1)
        // NOT on client domains or tenant subdomains like udhayam.localhost!
        if (!this.isTestAutoLoginAllowed()) {
            return false;
        }
        return !!(TEST_CONFIG && TEST_CONFIG.enabled);
    }

    public executeTestAutoLogin(): Observable<any> {
        if (this.isTestAutoLoginAllowed() && TEST_CONFIG && TEST_CONFIG.enabled) {
            return this.testLogin(TEST_CONFIG.userId, TEST_CONFIG.database);
        }
        return of(null);
    }

    public testLogin(userId: number | string = 1, targetDb?: string): Observable<any> {
        if (!this.isTestAutoLoginAllowed()) {
            console.log('[AutoLogin] Skipped: test auto-login is only permitted on http://localhost:4200/#/login, not on client subdomains');
            return of(null);
        }

        const payload: any = { userId, database: targetDb || database };

        return this.http.post<any>(`${this.apiUrl}/auth/test-login`, payload).pipe(
            tap(res => {
                if (res?.status === 'success' && res.user) {
                    const user = res.user;
                    sessionStorage.setItem('active_session', 'true');
                    localStorage.setItem('currentUser', JSON.stringify(user));
                    const jwtToken = (user as any).jwt_token;
                    localStorage.setItem('token', jwtToken || user.token);
                    const today = new Date().toLocaleDateString('en-CA');
                    localStorage.setItem('loginDate', today);
                    localStorage.setItem('tenantId', user.tenant_code || user.tenant_id || 'DEFAULT');
                    if (targetDb || database) {
                        localStorage.setItem('targetDatabase', targetDb || database);
                    }
                    if (user.subdomain) {
                        localStorage.setItem('tenantSubdomain', user.subdomain);
                    }
                    const plan = (user as any).plan || 'enterprise';
                    this.planService.setPlan(plan);
                    this.currentUserSubject.next(user);
                    console.log(`[AutoLogin] Logged in as ${user.username || user.name} on DB: ${targetDb || database}`);
                    if (this.router.url.includes('/login') || this.router.url === '/') {
                        this.router.navigate(['/dashboard']);
                    }
                }
            })
        );
    }

    private checkAutoLogin() {
        // ONLY allow test auto-login on bare localhost (http://localhost:4200/#/login)
        // NEVER on client subdomains like udhayam.localhost:4200!
        if (!this.isTestAutoLoginAllowed()) {
            return;
        }

        // Priority 1: Check environment TEST_CONFIG (e.g. database = '...', IS_TEST(1))
        if (this.hasTestConfig()) {
            this.executeTestAutoLogin().subscribe({
                error: (err) => console.warn('[AutoLogin] Environment test-login fallback', err)
            });
            return;
        }

        // Priority 2: Fetch config.json from public directory
        fetch('config.json')
            .then(res => res.json())
            .then(config => {
                if (!this.isTestAutoLoginAllowed()) return;
                const isTestUserId = config.IS_TEST || config.autoLogin?.userId;
                const targetDb = config.database || config.autoLogin?.database;
                const isTestEnabled = (config.IS_TEST !== undefined && config.IS_TEST !== false && config.IS_TEST !== null)
                    || config.autoLogin?.enabled;

                if (isTestEnabled && isTestUserId) {
                    this.testLogin(isTestUserId, targetDb).subscribe();
                } else if (config.autoLogin?.enabled && config.autoLogin?.username) {
                    const { username, password } = config.autoLogin;
                    this.login(username, password).subscribe();
                } else {
                    this.fetchBackendTestConfig();
                }
            })
            .catch(() => {
                if (this.isTestAutoLoginAllowed()) {
                    this.fetchBackendTestConfig();
                }
            });
    }

    private fetchBackendTestConfig() {
        if (!this.isTestAutoLoginAllowed()) return;
        this.http.get<any>(`${this.apiUrl}/auth/test-config`).subscribe({
            next: (cfg) => {
                if (!this.isTestAutoLoginAllowed()) return;
                if (cfg && cfg.testEnabled && cfg.userId) {
                    this.testLogin(cfg.userId, cfg.database).subscribe();
                }
            },
            error: () => {}
        });
    }

    /**
     * Login — no tenant code needed.
     * Tenant is resolved by the backend from the subdomain in the Host header.
     */
    login(username: string, password: string): Observable<any> {
        const payload: any = { username, password };

        return this.http.post<any>(`${this.apiUrl}/auth/login`, payload).pipe(
            tap(res => {
                if (res.status === 'success') {
                    const user = res.user;
                    // Mark current browser session active
                    sessionStorage.setItem('active_session', 'true');
                    localStorage.setItem('currentUser', JSON.stringify(user));
                    const jwtToken = (user as any).jwt_token;
                    localStorage.setItem('token', jwtToken || user.token);
                    // Store today's date so session expires when starting system the next day
                    const today = new Date().toLocaleDateString('en-CA');
                    localStorage.setItem('loginDate', today);
                    // Store tenant info from response
                    localStorage.setItem('tenantId', user.tenant_code || 'SYSTEM');
                    if (user.subdomain) {
                        localStorage.setItem('tenantSubdomain', user.subdomain);
                    }
                    // Store plan for feature gating
                    const plan = (user as any).plan || 'basic';
                    this.planService.setPlan(plan);
                    this.currentUserSubject.next(user);
                }
            })
        );
    }

    logout() {
        // Call backend logout first
        this.http.post(`${this.apiUrl}/auth/logout`, {}).subscribe({
            error: () => {}
        });

        this.clearSession();
        this.router.navigate(['/login']);
    }

    getToken(): string | null {
        return localStorage.getItem('token');
    }

    isLoggedIn(): boolean {
        const hasActiveSession = sessionStorage.getItem('active_session') === 'true';
        return hasActiveSession && this.isSessionValidToday() && !!this.currentUserSubject.value;
    }

    setTenantId(id: string) {
        localStorage.setItem('tenantId', id);
    }

    getTenantId(): string {
        return localStorage.getItem('tenantId') || 'default';
    }

    validateTenant(tenantCode: string): Observable<any> {
        return this.http.post<any>(`${this.apiUrl}/auth/validate-tenant`, { tenant_code: tenantCode });
    }

    isSuperAdmin(): boolean {
        const user = this.currentUserSubject.value;
        if (!user) return false;
        const role = (user.role_name || user.role || '').trim().toLowerCase();
        return role === 'super admin' || role === 'super_admin';
    }

    changePassword(newPassword: string): Observable<any> {
        return this.http.post<any>(`${this.apiUrl}/auth/change_password`, { new_password: newPassword });
    }

    updateProfile(data: { name: string, email: string }): Observable<any> {
        return this.http.post<any>(`${this.apiUrl}/auth/update_profile`, data).pipe(
            tap(res => {
                if (res.status === 'success') {
                    const currentUser = this.currentUserSubject.value;
                    if (currentUser) {
                        const newUser = { ...currentUser, name: data.name, email: data.email };
                        this.currentUserSubject.next(newUser);
                        localStorage.setItem('currentUser', JSON.stringify(newUser));
                    }
                }
            })
        );
    }
}
