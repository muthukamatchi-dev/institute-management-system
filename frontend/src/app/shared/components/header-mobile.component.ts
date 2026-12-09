import { Component, Input, OnInit, OnDestroy, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Subject, debounceTime, distinctUntilChanged, switchMap, of } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { DataService } from '../../services/data.service';
import { PlanService } from '../../services/plan.service';
import { BranchContextService } from '../../services/branch-context.service';
import { ToastService } from '../../services/toast.service';
import { User, Branch } from '../../models';

interface NavItem {
  label: string;
  path?: string;
  icon: string;
  isOpen?: boolean;
  children?: { label: string; path: string }[];
}

@Component({
  selector: 'app-header-mobile',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  template: `
    <header class="mobile-header">
      <div class="mobile-header-left">
        <!-- Hamburger Button -->
        <button (click)="showDrawer = !showDrawer" class="mobile-hamburger-btn" aria-label="Toggle navigation">
          <svg class="hamburger-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <line x1="3" y1="6" x2="21" y2="6"></line>
            <line x1="3" y1="12" x2="21" y2="12"></line>
            <line x1="3" y1="18" x2="21" y2="18"></line>
          </svg>
        </button>
        <h2 class="mobile-header-title">{{ title }}</h2>
      </div>
      
      <div class="mobile-header-right">
        <!-- Search Toggle -->
        <button (click)="showSearch = !showSearch" class="mobile-header-btn" title="Search">
          <span>🔍</span>
        </button>

        <!-- Notifications -->
        <button (click)="toggleNotifications($event)" class="mobile-header-btn" *ngIf="user">
          <span>🔔</span>
          <span *ngIf="unreadCount > 0" class="mobile-notif-badge">{{ unreadCount > 9 ? '9+' : unreadCount }}</span>
        </button>
        <!-- User Avatar -->
        <button (click)="showUserMenu = !showUserMenu; showNotifications = false" class="mobile-header-avatar" *ngIf="user">
          {{ userAvatarLetter }}
        </button>
      </div>

      <!-- Expandable Search Bar on Mobile -->
      <div *ngIf="showSearch" class="mobile-search-bar animate-in fade-in">
        <div class="mobile-search-wrap">
          <span class="mobile-search-icon">🔍</span>
          <input type="text" [(ngModel)]="searchQuery" (input)="onSearchInput($event)" placeholder="Search students, courses..." class="mobile-search-input" autofocus>
          <button (click)="clearSearch(); showSearch = false" class="mobile-search-clear">✕</button>
        </div>
        <div *ngIf="searchResults.length > 0" class="mobile-search-results">
          <a *ngFor="let result of searchResults" [routerLink]="result.path" [queryParams]="{id: result.id}" (click)="clearSearch(); showSearch = false" class="mobile-search-item">
            <span class="mobile-search-item-icon">{{ result.type ? result.type[0].toUpperCase() : '•' }}</span>
            <div class="min-w-0 flex-1">
              <p class="mobile-search-item-title">{{ result.name }}</p>
              <p class="mobile-search-item-sub">{{ result.code || result.type }}</p>
            </div>
          </a>
        </div>
      </div>

      <!-- User Menu Dropdown -->
      <div *ngIf="showUserMenu" class="mobile-user-menu">
        <div class="mobile-user-info">
          <div class="mobile-user-avatar-lg">{{ userAvatarLetter }}</div>
          <div>
            <p class="mobile-user-name">{{ user?.name }}</p>
            <p class="mobile-user-role">{{ user?.role_name || user?.role }}</p>
          </div>
        </div>
        <div class="mobile-menu-divider"></div>

        <!-- Branch Selector inside User Menu if enabled -->
        <div *ngIf="isBranchSelectorVisible && !isSuperAdmin()" class="px-4 py-2 bg-slate-50 dark:bg-slate-800/80 rounded-xl mx-2 mb-2">
          <label class="text-[10px] font-black text-slate-400 uppercase tracking-wider block mb-1">Active Branch</label>
          <select [ngModel]="selectedBranchId" (ngModelChange)="onBranchChange($event)" class="w-full text-xs font-bold bg-transparent text-slate-800 dark:text-white outline-none">
            <option value="all">🌐 All Branches</option>
            <option *ngFor="let branch of activeBranches" [value]="branch.id">
              {{ branch.isMain ? '⭐ ' : '' }}{{ branch.name }}
            </option>
          </select>
        </div>

        <a routerLink="/profile" (click)="showUserMenu = false" class="mobile-menu-item">👤 My Profile</a>
        <a *ngIf="isAdmin" routerLink="/settings" (click)="showUserMenu = false" class="mobile-menu-item">⚙️ Settings</a>
        <button (click)="openAboutModal(); showUserMenu = false" class="mobile-menu-item">🏢 About Institute & Backup</button>
        <button (click)="installPwa(); showUserMenu = false" class="mobile-menu-item text-primary-600 dark:text-primary-400 font-bold flex items-center justify-between">
          <span class="flex items-center gap-2">📲 Download as App</span>
          <span class="text-[9px] bg-primary-100 dark:bg-primary-900/40 text-primary-700 dark:text-primary-300 px-2 py-0.5 rounded-full font-black">PWA</span>
        </button>
        <div class="mobile-menu-divider"></div>
        <button (click)="logout()" class="mobile-menu-item mobile-menu-danger">🚪 Sign Out</button>
      </div>
      <div *ngIf="showUserMenu || showNotifications" (click)="showUserMenu = false; showNotifications = false" class="mobile-overlay"></div>

      <!-- Notifications Panel -->
      <div *ngIf="showNotifications" class="mobile-notif-panel">
        <div class="mobile-notif-header">
          <div style="display: flex; align-items: center; gap: 8px;">
            <span class="mobile-notif-title">Notifications</span>
            <span *ngIf="unreadCount > 0" class="mobile-notif-badge" style="position: relative; top: 0; right: 0;">{{ unreadCount }} New</span>
          </div>
          <div style="display: flex; align-items: center; gap: 8px;">
            <button *ngIf="notifications.length > 0" (click)="markAllRead()" style="border: none; background: none; color: #4f46e5; font-weight: 800; font-size: 11px; cursor: pointer;">
              Mark all read
            </button>
            <button (click)="showNotifications = false" class="mobile-notif-close">✕</button>
          </div>
        </div>
        <div *ngIf="notifications.length === 0" class="mobile-notif-empty">
          <span>🔕</span>
          <p>No notifications yet</p>
        </div>
        <div *ngFor="let n of notifications" class="mobile-notif-item" (click)="markAllRead()" style="cursor: pointer;">
          <p class="mobile-notif-text" [style.font-weight]="n.is_read ? '600' : '800'">
            {{ n.title ? n.title + ': ' : '' }}{{ n.message }}
          </p>
          <p class="mobile-notif-time">{{ n.created_at | date:'short' }}</p>
        </div>
      </div>
    </header>

    <!-- Navigation Drawer Overlay Backdrop -->
    <div *ngIf="showDrawer" (click)="showDrawer = false" class="mobile-drawer-backdrop"></div>

    <!-- Navigation Drawer Panel -->
    <div class="mobile-drawer-panel" [class.mobile-drawer-open]="showDrawer">
      <!-- Drawer Header -->
      <div class="mobile-drawer-header">
        <div class="mobile-drawer-brand">
          <div class="mobile-brand-icon">I</div>
          <div>
            <h3 class="mobile-brand-name">LearnNexa</h3>
            <p class="mobile-brand-sub">Institute Management</p>
          </div>
        </div>
        <button (click)="showDrawer = false" class="mobile-drawer-close">✕</button>
      </div>

      <!-- User Banner -->
      <div class="mobile-drawer-user" *ngIf="user">
        <div class="mobile-drawer-avatar">{{ userAvatarLetter }}</div>
        <div class="mobile-drawer-user-info">
          <p class="mobile-drawer-user-name">{{ user.name }}</p>
          <p class="mobile-drawer-user-role">{{ user.role_name || user.role }}</p>
        </div>
      </div>

      <!-- Branch Switcher in Drawer -->
      <div *ngIf="isBranchSelectorVisible && !isSuperAdmin()" class="px-4 py-2.5 mx-3 my-2 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
        <span class="text-[9px] font-black uppercase text-slate-400 tracking-wider block mb-1">Branch</span>
        <select [ngModel]="selectedBranchId" (ngModelChange)="onBranchChange($event)" class="w-full text-xs font-black bg-transparent text-slate-800 dark:text-white outline-none cursor-pointer">
          <option value="all">🌐 All Branches</option>
          <option *ngFor="let branch of activeBranches" [value]="branch.id">
            {{ branch.isMain ? '⭐ ' : '' }}{{ branch.name }}
          </option>
        </select>
      </div>

      <!-- Nav Items List -->
      <nav class="mobile-drawer-nav">
        <div *ngFor="let item of navItems" class="mobile-drawer-item-container">
          <!-- Single Link -->
          <a *ngIf="!item.children"
             [routerLink]="item.path"
             (click)="showDrawer = false"
             routerLinkActive="mobile-drawer-link-active"
             class="mobile-drawer-link">
            <span class="mobile-drawer-icon">{{ item.icon }}</span>
            <span class="mobile-drawer-label">{{ item.label }}</span>
          </a>

          <!-- Multi-level Dropdown -->
          <div *ngIf="item.children" class="mobile-drawer-dropdown">
            <button (click)="toggleDropdown(item)" class="mobile-drawer-link mobile-drawer-dropdown-btn">
              <div class="mobile-drawer-dropdown-left">
                <span class="mobile-drawer-icon">{{ item.icon }}</span>
                <span class="mobile-drawer-label">{{ item.label }}</span>
              </div>
              <span class="mobile-drawer-arrow" [class.mobile-drawer-arrow-open]="item.isOpen">▼</span>
            </button>
            <div *ngIf="item.isOpen" class="mobile-drawer-submenu">
              <a *ngFor="let child of item.children"
                 [routerLink]="child.path"
                 (click)="showDrawer = false"
                 routerLinkActive="mobile-drawer-sublink-active"
                 class="mobile-drawer-sublink">
                • {{ child.label }}
              </a>
            </div>
          </div>
        </div>
      </nav>

      <!-- Drawer Footer -->
      <div class="mobile-drawer-footer space-y-2">
        <button (click)="installPwa(); showDrawer = false" class="w-full text-xs font-bold py-2 bg-primary-50 dark:bg-primary-950/40 text-primary-600 dark:text-primary-400 border border-primary-200 dark:border-primary-800/40 rounded-xl flex items-center justify-center gap-1.5">
          <span>📲</span> Download as App (PWA)
        </button>
        <button (click)="openAboutModal(); showDrawer = false" class="w-full text-xs font-bold py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl flex items-center justify-center gap-1.5">
          <span>🏢</span> About Institute & Backup
        </button>
        <button (click)="logout(); showDrawer = false" class="mobile-drawer-logout-btn">
          <span>🚪 Sign Out</span>
        </button>
      </div>
    </div>

    <!-- PWA Download as App Modal Backdrop -->
    <div *ngIf="showPwaModal" class="fixed inset-0 bg-slate-900/80 backdrop-blur-sm z-50 flex items-center justify-center p-4" (click)="showPwaModal = false">
      <div class="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-sm max-h-[90vh] overflow-y-auto p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4" (click)="$event.stopPropagation()">
        
        <!-- Modal Header -->
        <div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div class="flex items-center gap-2.5">
            <div class="w-9 h-9 rounded-2xl bg-primary-50 dark:bg-primary-950/60 border border-primary-200 dark:border-primary-800/60 flex items-center justify-center text-lg shadow-xs">
              📲
            </div>
            <div>
              <h3 class="font-black text-slate-800 dark:text-white text-sm">Download as App</h3>
              <p class="text-[10px] text-slate-500 font-medium">Install LearnNexa PWA on this device</p>
            </div>
          </div>
          <button (click)="showPwaModal = false" class="w-7 h-7 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-xs font-bold flex items-center justify-center">✕</button>
        </div>

        <!-- Benefits -->
        <div class="grid grid-cols-2 gap-2 text-center">
          <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
            <span class="text-base">⚡</span>
            <p class="text-[11px] font-bold text-slate-700 dark:text-slate-300 mt-1">Instant Access</p>
            <p class="text-[9px] text-slate-400">Launch from Home Screen</p>
          </div>
          <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
            <span class="text-base">📱</span>
            <p class="text-[11px] font-bold text-slate-700 dark:text-slate-300 mt-1">Full Screen</p>
            <p class="text-[9px] text-slate-400">No browser address bar</p>
          </div>
        </div>

        <!-- Instructions per Platform -->
        <div class="space-y-3 bg-slate-50 dark:bg-slate-800/40 p-3.5 rounded-2xl border border-slate-100 dark:border-slate-800 text-xs">
          <div class="flex items-start gap-2.5">
            <span class="text-base">🤖</span>
            <div>
              <p class="font-bold text-slate-800 dark:text-slate-200 text-xs">Android / Chrome</p>
              <p class="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5 leading-relaxed">
                Tap browser menu (<strong>⋮</strong> at top right) &rarr; tap <strong>"Install app"</strong> or <strong>"Add to Home screen"</strong>.
              </p>
            </div>
          </div>

          <div class="border-t border-slate-200/60 dark:border-slate-700/60 my-1"></div>

          <div class="flex items-start gap-2.5">
            <span class="text-base">🍏</span>
            <div>
              <p class="font-bold text-slate-800 dark:text-slate-200 text-xs">iPhone / iPad (Safari)</p>
              <p class="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5 leading-relaxed">
                Tap <strong>Share</strong> button (<strong>⎋</strong> at bottom) &rarr; select <strong>"Add to Home Screen" ➕</strong>.
              </p>
            </div>
          </div>

          <div class="border-t border-slate-200/60 dark:border-slate-700/60 my-1"></div>

          <div class="flex items-start gap-2.5">
            <span class="text-base">💻</span>
            <div>
              <p class="font-bold text-slate-800 dark:text-slate-200 text-xs">Computer (Chrome / Edge)</p>
              <p class="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5 leading-relaxed">
                Click the <strong>Install</strong> icon (<strong>⊕</strong>) in the address bar to install to your desktop.
              </p>
            </div>
          </div>
        </div>

        <!-- Action Buttons -->
        <div class="space-y-2 pt-1">
          <button *ngIf="pwaDeferredPromptAvailable" (click)="triggerNativePrompt()" class="w-full py-2.5 bg-gradient-to-r from-primary-600 to-indigo-600 hover:from-primary-700 hover:to-indigo-700 text-white font-black text-xs rounded-xl shadow-lg shadow-primary-500/25 flex items-center justify-center gap-2">
            <span>📥 Install App Directly</span>
          </button>
          <button (click)="showPwaModal = false" class="w-full py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs rounded-xl transition-colors">
            Got it, thanks!
          </button>
        </div>

      </div>
    </div>

    <!-- About Institute & Backup Modal Backdrop -->
    <div *ngIf="showAboutModal" class="fixed inset-0 bg-slate-900/80 backdrop-blur-sm z-50 flex items-center justify-center p-3" (click)="closeAboutModal()">
      <div class="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-md max-h-[90vh] overflow-y-auto p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4" (click)="$event.stopPropagation()">
        <div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div class="flex items-center gap-2">
            <span class="text-xl">🏢</span>
            <h3 class="text-base font-black text-slate-900 dark:text-white">About & Backups</h3>
          </div>
          <button (click)="closeAboutModal()" class="w-7 h-7 rounded-full bg-slate-100 dark:bg-slate-800 text-xs font-bold">✕</button>
        </div>

        <div *ngIf="loadingAbout" class="text-center py-8 text-xs font-bold text-slate-400">
          Loading specifications...
        </div>

        <div *ngIf="!loadingAbout" class="space-y-3.5 text-xs">
          <div class="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-100 dark:border-slate-700 space-y-1">
            <p class="font-black text-slate-800 dark:text-white">{{ aboutDetails?.institute?.name || 'LearnNexa Institute' }}</p>
            <p class="text-slate-400 text-[10px]">Plan: <strong>{{ aboutDetails?.plan?.planName || 'Enterprise' }}</strong> • ID: {{ aboutDetails?.institute?.registrationId || 'INS-1001' }}</p>
          </div>

          <!-- Manual Backup Download Button -->
          <div class="p-3.5 bg-indigo-50 dark:bg-indigo-950/30 rounded-2xl border border-indigo-100 dark:border-indigo-900/50 space-y-2">
            <p class="font-black text-indigo-900 dark:text-indigo-200">Database Backup</p>
            <p class="text-[11px] text-indigo-700 dark:text-indigo-300">Download a full SQL database backup archive directly to your mobile device.</p>
            <button (click)="onDownloadManualBackup()" [disabled]="downloadingBackup" class="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs uppercase tracking-wider rounded-xl flex items-center justify-center gap-2">
              <span>📥</span> {{ downloadingBackup ? 'Exporting SQL...' : 'Download SQL Backup' }}
            </button>
          </div>

          <!-- Google Drive Sync URL -->
          <div class="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-100 dark:border-slate-700 space-y-2">
            <p class="font-black text-slate-800 dark:text-white">Automated Google Drive Backup</p>
            <input type="text" [(ngModel)]="gdriveBackupUrl" placeholder="Google Drive folder or script URL" class="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs">
            <div class="flex items-center justify-between">
              <select [(ngModel)]="backupFrequency" class="px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold">
                <option value="Daily">Daily</option>
                <option value="Weekly">Weekly</option>
                <option value="Monthly">Monthly</option>
              </select>
              <button (click)="onSaveBackupSettings()" [disabled]="savingBackupSettings" class="px-4 py-1.5 bg-primary-600 text-white font-bold text-xs rounded-lg">
                {{ savingBackupSettings ? 'Saving...' : 'Save Sync' }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .mobile-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 14px;
      background: rgba(255,255,255,0.97);
      border-bottom: 1px solid rgba(0,0,0,0.06);
      flex-shrink: 0;
      position: relative;
      z-index: 40;
      backdrop-filter: blur(20px);
    }
    :host-context(.dark) .mobile-header {
      background: rgba(15,23,42,0.97);
      border-bottom-color: rgba(255,255,255,0.06);
    }
    .mobile-header-left { display: flex; align-items: center; gap: 10px; }
    .mobile-hamburger-btn {
      width: 36px; height: 36px; border-radius: 10px; border: none;
      background: #f1f5f9; color: #0f172a; display: flex; align-items: center; justify-content: center; cursor: pointer;
    }
    :host-context(.dark) .mobile-hamburger-btn { background: #1e293b; color: white; }
    .hamburger-icon { width: 18px; height: 18px; }
    .mobile-header-title { font-size: 16px; font-weight: 900; color: #0f172a; margin: 0; }
    :host-context(.dark) .mobile-header-title { color: white; }
    .mobile-header-right { display: flex; align-items: center; gap: 6px; }
    .mobile-header-btn {
      position: relative; width: 36px; height: 36px; border-radius: 10px; border: none;
      background: #f1f5f9; display: flex; align-items: center; justify-content: center; font-size: 16px; cursor: pointer;
    }
    :host-context(.dark) .mobile-header-btn { background: #1e293b; color: white; }
    .mobile-notif-badge {
      position: absolute; top: 2px; right: 2px; min-width: 15px; height: 15px;
      border-radius: 99px; background: #ef4444; color: white; font-size: 9px; font-weight: 900;
      display: flex; align-items: center; justify-content: center;
    }
    .mobile-header-avatar {
      width: 36px; height: 36px; border-radius: 10px; background: #3b82f6; color: white;
      font-weight: 900; font-size: 14px; border: none; cursor: pointer;
    }
    .mobile-search-bar {
      position: absolute; top: 100%; left: 0; right: 0; background: white; padding: 8px 12px;
      border-bottom: 1px solid rgba(0,0,0,0.08); box-shadow: 0 10px 25px rgba(0,0,0,0.1); z-index: 50;
    }
    :host-context(.dark) .mobile-search-bar { background: #0f172a; border-bottom-color: rgba(255,255,255,0.08); }
    .mobile-search-wrap { display: flex; align-items: center; gap: 8px; background: #f8fafc; padding: 6px 12px; border-radius: 12px; border: 1px solid #e2e8f0; }
    :host-context(.dark) .mobile-search-wrap { background: #1e293b; border-color: #334155; }
    .mobile-search-input { flex: 1; border: none; background: transparent; font-size: 13px; font-weight: 600; outline: none; }
    :host-context(.dark) .mobile-search-input { color: white; }
    .mobile-search-clear { border: none; background: transparent; font-size: 12px; cursor: pointer; color: #94a3b8; }
    .mobile-search-results { max-height: 240px; overflow-y: auto; margin-top: 8px; border-radius: 12px; background: white; border: 1px solid #f1f5f9; }
    :host-context(.dark) .mobile-search-results { background: #1e293b; border-color: #334155; }
    .mobile-search-item { display: flex; align-items: center; gap: 10px; padding: 8px 12px; text-decoration: none; border-bottom: 1px solid #f8fafc; }
    :host-context(.dark) .mobile-search-item { border-bottom-color: #334155; }
    .mobile-search-item-icon { width: 24px; height: 24px; border-radius: 6px; background: #eff6ff; color: #3b82f6; font-weight: 900; font-size: 10px; display: flex; align-items: center; justify-content: center; }
    .mobile-search-item-title { font-size: 12px; font-weight: 700; color: #0f172a; margin: 0; }
    :host-context(.dark) .mobile-search-item-title { color: white; }
    .mobile-search-item-sub { font-size: 10px; color: #94a3b8; margin: 0; text-transform: uppercase; }

    .mobile-user-menu {
      position: absolute; top: calc(100% + 8px); right: 12px; width: 260px; background: white;
      border-radius: 18px; box-shadow: 0 20px 40px rgba(0,0,0,0.15); border: 1px solid #f1f5f9; padding: 8px; z-index: 50;
    }
    :host-context(.dark) .mobile-user-menu { background: #0f172a; border-color: #1e293b; }
    .mobile-user-info { display: flex; align-items: center; gap: 10px; padding: 10px; }
    .mobile-user-avatar-lg { width: 38px; height: 38px; border-radius: 12px; background: #3b82f6; color: white; font-weight: 900; font-size: 16px; display: flex; align-items: center; justify-content: center; }
    .mobile-user-name { font-size: 13px; font-weight: 800; color: #0f172a; margin: 0; }
    :host-context(.dark) .mobile-user-name { color: white; }
    .mobile-user-role { font-size: 10px; font-weight: 700; color: #94a3b8; text-transform: uppercase; margin: 0; }
    .mobile-menu-divider { height: 1px; background: #f1f5f9; margin: 6px 0; }
    :host-context(.dark) .mobile-menu-divider { background: #1e293b; }
    .mobile-menu-item { display: block; width: 100%; text-align: left; padding: 8px 12px; font-size: 12px; font-weight: 700; color: #334155; text-decoration: none; border-radius: 10px; background: none; border: none; cursor: pointer; }
    :host-context(.dark) .mobile-menu-item { color: #cbd5e1; }
    .mobile-menu-danger { color: #ef4444 !important; }
    .mobile-overlay { position: fixed; inset: 0; z-index: 45; }

    .mobile-notif-panel {
      position: absolute; top: calc(100% + 8px); right: 12px; width: 300px; background: white;
      border-radius: 18px; box-shadow: 0 20px 40px rgba(0,0,0,0.15); border: 1px solid #f1f5f9; z-index: 50; overflow: hidden;
    }
    :host-context(.dark) .mobile-notif-panel { background: #0f172a; border-color: #1e293b; }
    .mobile-notif-header { display: flex; align-items: center; justify-content: space-between; padding: 12px 14px; border-bottom: 1px solid #f1f5f9; }
    :host-context(.dark) .mobile-notif-header { border-bottom-color: #1e293b; }
    .mobile-notif-title { font-size: 13px; font-weight: 900; color: #0f172a; }
    :host-context(.dark) .mobile-notif-title { color: white; }
    .mobile-notif-close { border: none; background: #f1f5f9; border-radius: 50%; width: 22px; height: 22px; cursor: pointer; }
    :host-context(.dark) .mobile-notif-close { background: #1e293b; color: white; }
    .mobile-notif-empty { padding: 24px; text-align: center; color: #94a3b8; font-size: 12px; }
    .mobile-notif-item { padding: 10px 14px; border-bottom: 1px solid #f8fafc; }
    :host-context(.dark) .mobile-notif-item { border-bottom-color: #1e293b; }
    .mobile-notif-text { font-size: 11px; margin: 0; color: #334155; }
    :host-context(.dark) .mobile-notif-text { color: #cbd5e1; }
    .mobile-notif-time { font-size: 9px; color: #94a3b8; margin-top: 3px; margin-bottom: 0; }

    .mobile-drawer-backdrop { position: fixed; inset: 0; background: rgba(0,0,0,0.6); z-index: 60; }
    .mobile-drawer-panel {
      position: fixed; top: 0; bottom: 0; left: 0; width: 280px; background: white; z-index: 70;
      transform: translateX(-100%); transition: transform 0.25s ease-out; display: flex; flex-direction: column;
    }
    :host-context(.dark) .mobile-drawer-panel { background: #0f172a; }
    .mobile-drawer-open { transform: translateX(0); }
    .mobile-drawer-header { display: flex; align-items: center; justify-content: space-between; padding: 14px 16px; border-bottom: 1px solid #f1f5f9; }
    :host-context(.dark) .mobile-drawer-header { border-bottom-color: #1e293b; }
    .mobile-drawer-brand { display: flex; align-items: center; gap: 8px; }
    .mobile-brand-icon { width: 30px; height: 30px; border-radius: 8px; background: #3b82f6; color: white; font-weight: 900; display: flex; align-items: center; justify-content: center; }
    .mobile-brand-name { font-size: 14px; font-weight: 900; margin: 0; color: #0f172a; }
    :host-context(.dark) .mobile-brand-name { color: white; }
    .mobile-brand-sub { font-size: 9px; font-weight: 700; color: #94a3b8; text-transform: uppercase; margin: 0; }
    .mobile-drawer-close { border: none; background: #f1f5f9; border-radius: 50%; width: 26px; height: 26px; cursor: pointer; }
    :host-context(.dark) .mobile-drawer-close { background: #1e293b; color: white; }
    .mobile-drawer-user { display: flex; align-items: center; gap: 10px; padding: 12px 16px; border-bottom: 1px solid #f1f5f9; }
    :host-context(.dark) .mobile-drawer-user { border-bottom-color: #1e293b; }
    .mobile-drawer-avatar { width: 34px; height: 34px; border-radius: 10px; background: #3b82f6; color: white; font-weight: 900; font-size: 13px; display: flex; align-items: center; justify-content: center; }
    .mobile-drawer-user-name { font-size: 12px; font-weight: 800; color: #0f172a; margin: 0; }
    :host-context(.dark) .mobile-drawer-user-name { color: white; }
    .mobile-drawer-user-role { font-size: 9px; font-weight: 700; color: #94a3b8; text-transform: uppercase; margin: 0; }
    .mobile-drawer-nav { flex: 1; overflow-y: auto; padding: 10px; display: flex; flex-direction: column; gap: 2px; }
    .mobile-drawer-link { display: flex; align-items: center; padding: 9px 12px; border-radius: 10px; text-decoration: none; color: #334155; font-size: 13px; font-weight: 700; }
    :host-context(.dark) .mobile-drawer-link { color: #cbd5e1; }
    .mobile-drawer-link-active { background: #eff6ff !important; color: #2563eb !important; }
    :host-context(.dark) .mobile-drawer-link-active { background: #1e293b !important; color: #60a5fa !important; }
    .mobile-drawer-icon { font-size: 16px; margin-right: 10px; }
    .mobile-drawer-label { flex: 1; }
    .mobile-drawer-dropdown-btn { width: 100%; border: none; background: transparent; cursor: pointer; text-align: left; }
    .mobile-drawer-dropdown-left { display: flex; align-items: center; flex: 1; }
    .mobile-drawer-arrow { font-size: 9px; color: #94a3b8; }
    .mobile-drawer-arrow-open { transform: rotate(180deg); }
    .mobile-drawer-submenu { padding-left: 28px; display: flex; flex-direction: column; gap: 2px; }
    .mobile-drawer-sublink { display: block; padding: 7px 10px; font-size: 12px; font-weight: 600; text-decoration: none; color: #64748b; border-radius: 8px; }
    :host-context(.dark) .mobile-drawer-sublink { color: #94a3b8; }
    .mobile-drawer-sublink-active { color: #2563eb !important; font-weight: 800; }
    :host-context(.dark) .mobile-drawer-sublink-active { color: #60a5fa !important; }
    .mobile-drawer-footer { padding: 12px 16px; border-top: 1px solid #f1f5f9; }
    :host-context(.dark) .mobile-drawer-footer { border-top-color: #1e293b; }
    .mobile-drawer-logout-btn { width: 100%; padding: 9px; border-radius: 10px; border: 1px solid #fee2e2; background: #fef2f2; color: #ef4444; font-size: 12px; font-weight: 800; cursor: pointer; }
    :host-context(.dark) .mobile-drawer-logout-btn { background: rgba(239, 68, 68, 0.1); border-color: rgba(239, 68, 68, 0.2); }
  `]
})
export class HeaderMobileComponent implements OnInit, OnDestroy {
  private _title: string = 'Dashboard';
  @Input()
  get title(): string {
    return this._title;
  }
  set title(val: string) {
    if (!val) {
      this._title = 'Dashboard';
      return;
    }
    const clean = val.split('?')[0].split('#')[0].trim();
    this._title = clean || 'Dashboard';
  }

  get userAvatarLetter(): string {
    return this.user?.name ? this.user.name.charAt(0).toUpperCase() : 'U';
  }

  user: User | null = null;
  notifications: any[] = [];
  unreadCount = 0;
  showUserMenu = false;
  showNotifications = false;
  showDrawer = false;
  showSearch = false;
  navItems: NavItem[] = [];

  // Branch management
  isBranchSelectorVisible = false;
  isBranchContextEnabled = false;
  isHeaderHidden = false;
  selectedBranchId: any = 'all';
  activeBranches: Branch[] = [];
  private readonly branchSwitchToastKey = 'branchSwitchToast';

  // Search
  searchQuery = '';
  searchResults: any[] = [];
  searchTerms = new Subject<string>();

  // PWA Install
  isInstallable = false;
  deferredPrompt: any = null;

  // About & Backups Modal
  showAboutModal = false;
  aboutDetails: any = null;
  loadingAbout = false;
  savingBackupSettings = false;
  downloadingBackup = false;
  gdriveBackupUrl = '';
  backupFrequency = 'Daily';

  enableExams = true;
  enableExpenses = true;
  enableStudyMaterial = true;
  enablePrograms = true;
  adminAsStaffEnabled = false;

  private readonly seenNotificationsStorageKey = 'seenNotificationIds';
  private pollHandle: ReturnType<typeof setInterval> | null = null;

  constructor(
    private authService: AuthService,
    private dataService: DataService,
    public planService: PlanService,
    private branchContextService: BranchContextService,
    private toastService: ToastService,
    private router: Router
  ) {}

  ngOnInit() {
    this.authService.currentUser.subscribe(u => {
      this.user = u;
      if (u) {
        this.loadNotifications();
        this.buildNavItems();
      }
    });

    this.pollHandle = setInterval(() => this.loadNotifications(), 30000);

    if (typeof window !== 'undefined' && (window as any).pwaDeferredPrompt) {
      this.deferredPrompt = (window as any).pwaDeferredPrompt;
      this.isInstallable = true;
    }

    // Search stream
    this.searchTerms.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      switchMap((term: string) => term ? this.dataService.search(term) : of([]))
    ).subscribe(results => {
      this.searchResults = results;
    });

    // Branch context
    this.branchContextService.isEnabled$.subscribe(enabled => {
      this.isBranchContextEnabled = enabled;
      this.updateBranchVisibility();
    });
    this.branchContextService.isHeaderHidden$.subscribe(hidden => {
      this.isHeaderHidden = hidden;
      this.updateBranchVisibility();
    });
    this.branchContextService.branches$.subscribe(branches => this.activeBranches = branches);
    this.branchContextService.selectedBranchId$.subscribe(id => this.selectedBranchId = id);

    this.dataService.getSettings().subscribe((s: any) => {
      const notOff = (v: any) => v !== 0 && v !== '0' && v !== false;
      this.enableExams = s == null || notOff(s.enable_exams);
      this.enableExpenses = s == null || notOff(s.enable_expenses);
      this.enableStudyMaterial = s == null || notOff(s.enable_study_material);
      this.enablePrograms = s == null || (notOff(s.enable_programs) && notOff(s.enablePrograms));
      this.adminAsStaffEnabled = s != null && (s.admin_as_staff == 1 || s.admin_as_staff === true || s.adminAsStaff == 1 || s.adminAsStaff === true || s.admin_as_staff === '1');
      this.buildNavItems();
    });

    this.planService.plan$.subscribe(() => {
      this.buildNavItems();
    });
  }

  ngOnDestroy() {
    if (this.pollHandle) clearInterval(this.pollHandle);
  }

  private updateBranchVisibility() {
    this.isBranchSelectorVisible = this.isBranchContextEnabled && !this.isHeaderHidden;
  }

  onBranchChange(newId: any) {
    if (String(newId) === String(this.selectedBranchId)) return;
    const name = this.activeBranches.find(b => String(b.id) === String(newId))?.name || 'selected branch';
    localStorage.setItem(this.branchSwitchToastKey, 'Switched to ' + name + '. Updating view...');
    this.branchContextService.setSelectedBranchId(newId);
    window.location.reload();
  }

  onSearchInput(event: any) {
    this.searchQuery = event.target.value;
    this.searchTerms.next(this.searchQuery);
  }

  clearSearch() {
    this.searchQuery = '';
    this.searchResults = [];
    this.searchTerms.next('');
  }

  showPwaModal = false;

  get pwaDeferredPromptAvailable(): boolean {
    return !!(this.deferredPrompt || (typeof window !== 'undefined' && (window as any).pwaDeferredPrompt));
  }

  @HostListener('window:beforeinstallprompt', ['$event'])
  onBeforeInstallPrompt(e: any) {
    e.preventDefault();
    this.deferredPrompt = e;
    this.isInstallable = true;
  }

  @HostListener('window:pwa-prompt-ready')
  onPwaPromptReady() {
    if (typeof window !== 'undefined') {
      this.deferredPrompt = (window as any).pwaDeferredPrompt;
      this.isInstallable = true;
    }
  }

  installPwa() {
    const prompt = this.deferredPrompt || (typeof window !== 'undefined' ? (window as any).pwaDeferredPrompt : null);
    if (prompt) {
      this.triggerNativePrompt();
    } else {
      this.showPwaModal = true;
    }
  }

  triggerNativePrompt() {
    const prompt = this.deferredPrompt || (typeof window !== 'undefined' ? (window as any).pwaDeferredPrompt : null);
    if (!prompt) {
      this.showPwaModal = true;
      return;
    }
    prompt.prompt();
    prompt.userChoice.then((choiceResult: any) => {
      if (choiceResult.outcome === 'accepted') {
        this.isInstallable = false;
        this.showPwaModal = false;
        this.toastService.success('Thank you for installing the LearnNexa App!');
      }
      this.deferredPrompt = null;
      if (typeof window !== 'undefined') (window as any).pwaDeferredPrompt = null;
    });
  }

  openAboutModal() {
    this.showAboutModal = true;
    this.loadingAbout = true;
    this.dataService.getAboutInfo().subscribe({
      next: (data) => {
        this.aboutDetails = data;
        if (data?.backup) {
          this.gdriveBackupUrl = data.backup.gdriveBackupUrl || '';
          this.backupFrequency = data.backup.backupFrequency || 'Daily';
        }
        this.loadingAbout = false;
      },
      error: (err) => {
        console.error('Failed to load about details', err);
        this.loadingAbout = false;
      }
    });
  }

  closeAboutModal() {
    this.showAboutModal = false;
  }

  onSaveBackupSettings() {
    if (this.savingBackupSettings) return;
    this.savingBackupSettings = true;
    this.dataService.saveBackupSettings({
      gdrive_backup_url: this.gdriveBackupUrl,
      backup_frequency: this.backupFrequency
    }).subscribe({
      next: () => {
        this.savingBackupSettings = false;
        this.toastService.success('Automatic DB Backup schedule saved!');
      },
      error: () => {
        this.savingBackupSettings = false;
        this.toastService.error('Failed to save backup schedule');
      }
    });
  }

  onDownloadManualBackup() {
    if (this.downloadingBackup) return;
    this.downloadingBackup = true;
    this.toastService.info('Preparing database backup export...', 3000);
    this.dataService.downloadManualBackup().subscribe({
      next: (blob: Blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const now = new Date();
        const timestamp = now.toISOString().replace(/[-:T.]/g, '').slice(0, 14);
        a.download = `institute_db_backup_${timestamp}.sql`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
        this.downloadingBackup = false;
        this.toastService.success('Manual DB Backup downloaded successfully!');
      },
      error: () => {
        this.downloadingBackup = false;
        this.toastService.error('Failed to download database backup');
      }
    });
  }

  buildNavItems() {
    const role = (this.user?.role_name || this.user?.role || '').trim().toLowerCase();

    if (role === 'super admin' || role === 'super_admin') {
      this.navItems = [
        { label: 'Super Admin', path: '/super-admin', icon: '🏢' }
      ];
      return;
    }

    if (role === 'student') {
      this.navItems = [
        { label: 'My Progress', path: '/my-progress', icon: '📈' }
      ];
      if (this.planService.canUse('studyMaterial')) {
        this.navItems.push({ label: 'Study Material', path: '/my-study-material', icon: '📚' });
      }
      if (this.planService.canUse('exams')) {
        this.navItems.push({ label: 'My Exams', path: '/my-exams', icon: '📝' });
      }
      this.navItems.push({ label: 'My Profile', path: '/profile', icon: '👤' });
      return;
    }

    if (role === 'staff') {
      this.navItems = [];
      if (this.planService.canUse('attendance')) {
        this.navItems.push({ label: 'My Attendance', path: '/staff/my-attendance', icon: '⏰' });
      }
      if (this.planService.canUse('scheduleClass')) {
        this.navItems.push({ label: 'Schedule Class', path: '/staff/schedule', icon: '📅' });
      }
      this.navItems.push({ label: 'My Students', path: '/staff/students', icon: '👤' });
      this.navItems.push({ label: 'My Courses', path: '/staff/courses', icon: '📚' });
      this.navItems.push({ label: 'My Batches', path: '/staff/batches', icon: '⏱️' });

      if (this.planService.canUse('exams') && this.enableExams) {
        this.navItems.push({
          label: 'Exams', icon: '📝', isOpen: false,
          children: [
            { label: 'Questions', path: '/exams/questions' },
            { label: 'Internal Exams', path: '/exams/internal' },
            { label: 'External Exams', path: '/exams/external' },
            { label: 'Exam Entries', path: '/exams/entries' }
          ]
        });
      }

      if (this.planService.canUse('attendance')) {
        this.navItems.push({ label: 'Attendance', path: '/staff/attendance', icon: '✅' });
      }

      if (this.planService.canUse('studyMaterial') && this.enableStudyMaterial) {
        this.navItems.push({ label: 'Study Material', path: '/study-material', icon: '📁' });
      }

      this.navItems.push({ label: 'Profile', path: '/profile', icon: '👤' });
      return;
    }

    // Admin
    this.navItems = [
      { label: 'Dashboard', path: '/dashboard', icon: '📊' },
      { label: 'Enquiries', path: '/enquiries', icon: '📞' },
      { label: 'Day Book', path: '/day-book', icon: '📓' },
      { label: 'Students', path: '/students', icon: '👤' },
      { label: 'Courses', path: '/courses', icon: '📚' }
    ];

    if (this.planService.canUse('programs') && this.enablePrograms) {
      this.navItems.push({ label: 'Programs', path: '/programs', icon: '🎓' });
    }

    this.navItems.push({ label: 'Batches', path: '/batches', icon: '⏱️' });

    if (this.planService.canUse('exams') && this.enableExams) {
      this.navItems.push({
        label: 'Exams', icon: '📝', isOpen: false,
        children: [
          { label: 'Questions', path: '/exams/questions' },
          { label: 'Internal Exams', path: '/exams/internal' },
          { label: 'External Exams', path: '/exams/external' },
          { label: 'Exam Entries', path: '/exams/entries' }
        ]
      });
    }

    this.navItems.push({ label: 'Staff', path: '/staff', icon: '👥' });
    this.navItems.push({ label: 'Fees', path: '/fees', icon: '💰' });

    if (this.planService.canUse('expenses') && this.enableExpenses) {
      this.navItems.push({ label: 'Expenses', path: '/expenses', icon: '💸' });
    }

    if (this.planService.canUse('scheduleClass')) {
      this.navItems.push({ label: 'Schedule Class', path: '/staff/schedule', icon: '📅' });
    }

    if (this.planService.canUse('attendance')) {
      const isAttendanceActive = this.router.url.includes('/attendance');
      const attendanceChildren = [
        { label: 'Student Attendance Dashboard', path: '/attendance/student-dashboard' },
        { label: 'Staff Attendance Dashboard', path: '/attendance/staff-dashboard' }
      ];

      if (this.adminAsStaffEnabled) {
        attendanceChildren.push({ label: 'File Attendance', path: '/attendance/file' });
      }

      this.navItems.push({
        label: 'Attendance',
        icon: '✅',
        isOpen: isAttendanceActive,
        children: attendanceChildren
      });
    }

    if (this.planService.canUse('studyMaterial') && this.enableStudyMaterial) {
      this.navItems.push({ label: 'Study Material', path: '/study-material', icon: '📁' });
    }

    this.navItems.push({ label: 'Reports', path: '/reports', icon: '📈' });
    this.navItems.push({ label: 'Profile', path: '/profile', icon: '👤' });
    this.navItems.push({ label: 'Settings', path: '/settings', icon: '⚙️' });
  }

  get isAdmin(): boolean {
    const role = (this.user?.role_name || this.user?.role || '').trim().toLowerCase();
    return role === 'admin' || role === 'super admin' || role === 'super_admin';
  }

  toggleDropdown(item: NavItem) {
    item.isOpen = !item.isOpen;
  }

  toggleNotifications(event?: Event) {
    if (event) event.stopPropagation();
    this.showUserMenu = false;
    this.showNotifications = !this.showNotifications;
    if (this.showNotifications) {
      this.markAllRead();
    }
  }

  loadNotifications() {
    if (!this.dataService.getNotifications) return;
    this.dataService.getNotifications().subscribe({
      next: (res: any) => {
        const list = Array.isArray(res) ? res : (res?.data || []);
        const seenIds = this.getSeenNotificationIds();
        this.notifications = list;
        this.unreadCount = list.filter((n: any) => !n.is_read && !seenIds.has(String(n.id))).length;
      },
      error: () => {}
    });
  }

  markAllRead() {
    const seenIds = this.getSeenNotificationIds();
    this.notifications.forEach(n => {
      if (n?.id != null) {
        seenIds.add(String(n.id));
      }
      n.is_read = 1;
    });
    this.saveSeenNotificationIds(seenIds);
    this.unreadCount = 0;

    if (this.dataService.markNotificationsRead) {
      this.dataService.markNotificationsRead().subscribe({
        next: () => {
          this.unreadCount = 0;
        },
        error: () => {}
      });
    }
  }

  private getSeenNotificationIds(): Set<string> {
    try {
      const raw = localStorage.getItem(this.seenNotificationsStorageKey);
      if (!raw) return new Set<string>();
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return new Set<string>();
      return new Set(parsed.map(id => String(id)));
    } catch {
      return new Set<string>();
    }
  }

  private saveSeenNotificationIds(ids: Set<string>) {
    try {
      localStorage.setItem(
        this.seenNotificationsStorageKey,
        JSON.stringify(Array.from(ids).slice(-500))
      );
    } catch {}
  }

  isSuperAdmin(): boolean {
    const role = (this.user?.role_name || this.user?.role || '').trim().toLowerCase();
    return role === 'super admin' || role === 'super_admin';
  }

  logout() {
    this.showUserMenu = false;
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}
