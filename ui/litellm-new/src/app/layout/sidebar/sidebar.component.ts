import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { NzMenuModule } from 'ng-zorro-antd/menu';
import { NzIconModule } from 'ng-zorro-antd/icon';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, NzMenuModule, NzIconModule],
  template: `
    <div class="sidebar-header">
      <div class="logo">
        <span class="logo-icon">L</span>
        <span class="logo-text">LiteLLM 管理</span>
      </div>
    </div>
    <ul nz-menu nzTheme="dark" nzMode="inline" class="sidebar-menu">
      <li nz-menu-item nzMatchRouter routerLink="/dashboard">
        <span nz-icon nzType="dashboard" nzTheme="outline"></span>
        <span>仪表盘</span>
      </li>
      <li nz-menu-item nzMatchRouter routerLink="/quick-config">
        <span nz-icon nzType="thunderbolt" nzTheme="outline"></span>
        <span>快速配置</span>
      </li>
      <li nz-menu-item nzMatchRouter routerLink="/request-logs">
        <span nz-icon nzType="file-text" nzTheme="outline"></span>
        <span>大模型访问记录</span>
      </li>
      <li nz-menu-item nzMatchRouter routerLink="/audit-logs">
        <span nz-icon nzType="safety" nzTheme="outline"></span>
        <span>审计日志</span>
      </li>
      <li nz-menu-item nzMatchRouter routerLink="/account">
        <span nz-icon nzType="user" nzTheme="outline"></span>
        <span>账号信息</span>
      </li>
    </ul>
  `,
  styles: [`
    :host {
      display: flex;
      flex-direction: column;
      height: 100%;
      background: #1a1a2e;
    }
    .sidebar-header {
      padding: 16px;
      border-bottom: 1px solid rgba(255,255,255,0.1);
    }
    .logo {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .logo-icon {
      width: 36px;
      height: 36px;
      background: #c41e24;
      color: #fff;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 4px;
      font-weight: bold;
      font-size: 18px;
    }
    .logo-text {
      color: #fff;
      font-size: 16px;
      font-weight: 500;
    }
    .sidebar-menu {
      flex: 1;
      border-right: none;
      background: transparent;
    }
    ::ng-deep .sidebar-menu .ant-menu-item {
      color: #a6b3c9;
      margin: 4px 8px;
      border-radius: 4px;
    }
    ::ng-deep .sidebar-menu .ant-menu-item:hover {
      color: #fff;
      background: rgba(196,30,36,0.15);
    }
    ::ng-deep .sidebar-menu .ant-menu-item-selected {
      color: #fff;
      background: #c41e24;
    }
  `]
})
export class SidebarComponent {}
