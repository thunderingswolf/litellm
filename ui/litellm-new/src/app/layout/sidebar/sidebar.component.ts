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
        <span class="logo-icon">AI</span>
        <span class="logo-text">天融信大模型网关系统</span>
      </div>
    </div>
    <ul nz-menu nzTheme="dark" nzMode="inline" class="sidebar-menu">
      <li nz-menu-item nzMatchRouter routerLink="/model-list">
        <span nz-icon nzType="database" nzTheme="outline"></span>
        <span>模型管理</span>
      </li>
      <li nz-menu-item nzMatchRouter routerLink="/credential-group">
        <span nz-icon nzType="thunderbolt" nzTheme="outline"></span>
        <span>外部Key管理</span>
      </li>
      <li nz-menu-item nzMatchRouter routerLink="/virtual-key">
        <span nz-icon nzType="key" nzTheme="outline"></span>
        <span>内部Key管理</span>
      </li>
      <li nz-menu-item nzMatchRouter routerLink="/request-logs">
        <span nz-icon nzType="file-text" nzTheme="outline"></span>
        <span>调用记录</span>
      </li>
      <li nz-menu-item nzMatchRouter routerLink="/model-usage-stats">
        <span nz-icon nzType="bar-chart" nzTheme="outline"></span>
        <span>用量统计</span>
      </li>
      <li nz-menu-item nzMatchRouter routerLink="/audit-logs">
        <span nz-icon nzType="safety" nzTheme="outline"></span>
        <span>操作审计日志</span>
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
      padding: 12px 14px;
      border-bottom: 1px solid rgba(255,255,255,0.1);
    }
    .logo {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .logo-icon {
      padding: 4px 10px;
      background: #c41e24;
      color: #fff;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 4px;
      font-weight: bold;
      font-size: 16px;
      flex-shrink: 0;
    }
    .logo-text {
      color: #fff;
      font-size: 18px;
      font-weight: 600;
      white-space: nowrap;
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
