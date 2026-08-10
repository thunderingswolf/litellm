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

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [RouterOutlet, SidebarComponent, NzLayoutModule, NzButtonModule, NzIconModule, NzDropDownModule, NzAvatarModule],
  template: `
    <nz-layout class="main-layout">
      <nz-sider [nzWidth]="220" [nzCollapsedWidth]="0" [nzBreakpoint]="'lg'" [nzCollapsed]="isCollapsed" (nzCollapsedChange)="isCollapsed = $event">
        <app-sidebar></app-sidebar>
      </nz-sider>
      <nz-layout>
        <nz-header class="main-header">
          <span class="trigger" nz-icon [nzType]="isCollapsed ? 'menu-unfold' : 'menu-fold'" (click)="isCollapsed = !isCollapsed"></span>
          <div class="header-right">
            <nz-avatar nzIcon="user" nzSize="small"></nz-avatar>
            <span class="username">{{ userInfo?.user_id || '管理员' }}</span>
            <a nz-dropdown [nzDropdownMenu]="menu">
              <span nz-icon nzType="down"></span>
            </a>
            <nz-dropdown-menu #menu="nzDropdownMenu">
              <ul nz-menu>
                <li nz-menu-item routerLink="/account">账号信息</li>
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
