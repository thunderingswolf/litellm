import { Component, OnInit } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SidebarComponent } from '../sidebar/sidebar.component';
import { AuthService } from '../../core/services/auth.service';
import { UserService } from '../../core/services/user.service';
import { UserInfo } from '../../core/models/api.types';
import { NzLayoutModule } from 'ng-zorro-antd/layout';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzDropDownModule } from 'ng-zorro-antd/dropdown';
import { NzAvatarModule } from 'ng-zorro-antd/avatar';
import { NzModalModule } from 'ng-zorro-antd/modal';
import { NzDescriptionsModule } from 'ng-zorro-antd/descriptions';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [RouterOutlet, SidebarComponent, NzLayoutModule, NzButtonModule, NzIconModule, NzDropDownModule, NzAvatarModule, NzModalModule, NzDescriptionsModule],
  template: `
    <nz-layout class="main-layout">
      <nz-sider [nzWidth]="260" [nzCollapsedWidth]="0" [nzBreakpoint]="'lg'" [nzCollapsed]="isCollapsed" (nzCollapsedChange)="isCollapsed = $event">
        <app-sidebar></app-sidebar>
      </nz-sider>
      <nz-layout>
        <nz-header class="main-header">
          <span class="trigger" nz-icon [nzType]="isCollapsed ? 'menu-unfold' : 'menu-fold'" (click)="isCollapsed = !isCollapsed"></span>
          <div class="header-right">
            <a nz-dropdown [nzDropdownMenu]="menu" class="user-menu-trigger">
              <span
                class="user-avatar-circle"
                [style.backgroundColor]="avatarColor"
                aria-hidden="true">
                {{ userInitials }}
              </span>
              <span class="username">{{ userInfo?.user_info?.['user_alias'] || userInfo?.user_id || '管理员' }}</span>
              <span nz-icon nzType="down" class="dropdown-icon"></span>
            </a>
            <nz-dropdown-menu #menu="nzDropdownMenu">
              <ul nz-menu>
                <li nz-menu-item (click)="accountModalVisible = true">账号信息</li>
                <li nz-menu-item (click)="logout()">退出登录</li>
              </ul>
            </nz-dropdown-menu>
          </div>
        </nz-header>
        <nz-content class="main-content">
          <router-outlet></router-outlet>
        </nz-content>
      </nz-layout>
    </nz-layout>

    <nz-modal [(nzVisible)]="accountModalVisible" nzTitle="账号信息" nzOkText="确定" (nzOnOk)="accountModalVisible = false" (nzOnCancel)="accountModalVisible = false">
      <ng-container *nzModalContent>
        <nz-descriptions nzBordered nzSize="small" [nzColumn]="1">
          <nz-descriptions-item nzTitle="用户别名">{{ userInfo?.user_info?.['user_alias'] || '-' }}</nz-descriptions-item>
          <nz-descriptions-item nzTitle="用户ID">{{ userInfo?.user_id || '-' }}</nz-descriptions-item>
          <nz-descriptions-item nzTitle="角色">管理员</nz-descriptions-item>
        </nz-descriptions>
      </ng-container>
    </nz-modal>
  `,
  styles: [`
    .main-layout {
      min-height: 100vh;
    }
    .main-header {
      background: #fff;
      padding: 0 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      box-shadow: 0 1px 4px rgba(0,0,0,0.05);
      position: sticky;
      top: 0;
      z-index: 10;
    }
    .trigger {
      font-size: 18px;
      cursor: pointer;
      color: #333;
    }
    .header-right {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .username {
      color: #333;
      font-size: 14px;
    }
    .user-menu-trigger {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px 4px 6px;
      border-radius: 6px;
      cursor: pointer;
      transition: background-color 0.2s;
      text-decoration: none;
      color: inherit;
    }
    .user-menu-trigger:hover {
      background-color: rgba(0, 0, 0, 0.04);
    }
    .dropdown-icon {
      font-size: 16px;
      color: #666;
    }
    .user-avatar-circle {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 28px;
      height: 28px;
      border-radius: 50%;
      font-size: 11px;
      font-weight: 600;
      color: #fff;
      flex-shrink: 0;
      box-shadow: inset 0 1px 2px rgba(0,0,0,0.15);
    }
    .main-content {
      margin: 24px;
      background: #f0f2f5;
      min-height: calc(100vh - 112px);
    }
  `]
})
export class MainLayoutComponent implements OnInit {
  isCollapsed = false;
  userInfo: UserInfo | null = null;
  accountModalVisible = false;

  get userInitials(): string {
    const alias = this.userInfo?.user_info?.['user_alias'];
    const userId = this.userInfo?.user_id;
    if (alias) {
      const parts = alias.replace(/[^a-zA-Z0-9\u4e00-\u9fa5]+/g, ' ').trim().split(/\s+/).filter(Boolean);
      if (parts.length >= 2) {
        return `${parts[0]!.charAt(0)}${parts[1]!.charAt(0)}`.toUpperCase();
      }
      if (parts.length === 1) {
        const p = parts[0]!;
        return p.length >= 2 ? p.slice(0, 2).toUpperCase() : p.charAt(0).toUpperCase();
      }
    }
    if (userId && userId.length >= 2) {
      return userId.slice(0, 2).toUpperCase();
    }
    if (userId && userId.length === 1) {
      return `${userId.toUpperCase()}•`;
    }
    return '管';
  }

  get avatarColor(): string {
    const seed = this.userInfo?.user_info?.['user_alias'] || this.userInfo?.user_id || 'user';
    let h = 0;
    for (let i = 0; i < seed.length; i++) {
      h = seed.charCodeAt(i) + ((h << 5) - h);
    }
    const hue = Math.abs(h) % 360;
    return `hsl(${hue} 46% 38%)`;
  }

  constructor(private authService: AuthService, private userService: UserService) {}

  ngOnInit(): void {
    this.userService.getInfo().subscribe({
      next: (info) => this.userInfo = info,
      error: () => this.userInfo = null
    });
  }

  logout(): void {
    this.authService.logout();
  }
}
