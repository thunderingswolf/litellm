import { Component, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { CredentialService } from '../../core/services/credential.service';
import { TeamService } from '../../core/services/team.service';
import { KeyService } from '../../core/services/key.service';
import { NzCardModule } from 'ng-zorro-antd/card';
import { NzStatisticModule } from 'ng-zorro-antd/statistic';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzGridModule } from 'ng-zorro-antd/grid';
import { NzBadgeModule } from 'ng-zorro-antd/badge';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, NzCardModule, NzStatisticModule, NzIconModule, NzGridModule, NzBadgeModule],
  template: `
    <div class="dashboard">
      <h2 class="page-title">仪表盘</h2>
      <div nz-row [nzGutter]="[24, 24]">
        <div nz-col [nzXs]="24" [nzSm]="12" [nzLg]="6">
          <nz-card class="stat-card">
            <nz-statistic [nzValue]="stats.credentials" nzTitle="凭证">
              <ng-template #nzPrefix>
                <span nz-icon nzType="key" style="margin-right: 4px;"></span>
              </ng-template>
            </nz-statistic>
          </nz-card>
        </div>
        <div nz-col [nzXs]="24" [nzSm]="12" [nzLg]="6">
          <nz-card class="stat-card">
            <nz-statistic [nzValue]="stats.deployments" nzTitle="模型部署">
              <ng-template #nzPrefix>
                <span nz-icon nzType="api" style="margin-right: 4px;"></span>
              </ng-template>
            </nz-statistic>
          </nz-card>
        </div>
        <div nz-col [nzXs]="24" [nzSm]="12" [nzLg]="6">
          <nz-card class="stat-card">
            <nz-statistic [nzValue]="stats.teams" nzTitle="团队">
              <ng-template #nzPrefix>
                <span nz-icon nzType="team" style="margin-right: 4px;"></span>
              </ng-template>
            </nz-statistic>
          </nz-card>
        </div>
        <div nz-col [nzXs]="24" [nzSm]="12" [nzLg]="6">
          <nz-card class="stat-card">
            <nz-statistic [nzValue]="stats.keys" nzTitle="API Keys">
              <ng-template #nzPrefix>
                <span nz-icon nzType="lock" style="margin-right: 4px;"></span>
              </ng-template>
            </nz-statistic>
          </nz-card>
        </div>
      </div>
      <div nz-row [nzGutter]="[24, 24]" class="status-row">
        <div nz-col [nzSpan]="24">
          <nz-card title="服务状态" class="status-card">
            <p>
              <nz-badge [nzStatus]="proxyStatus === '正常' ? 'success' : 'error'" [nzText]="'Proxy API: ' + proxyStatus"></nz-badge>
            </p>
            <pre *ngIf="proxyResponse">{{ proxyResponse | json }}</pre>
          </nz-card>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .page-title {
      font-size: 20px;
      font-weight: 500;
      color: #1a1a2e;
      margin-bottom: 24px;
    }
    .stat-card {
      border-radius: 8px;
    }
    .status-row {
      margin-top: 24px;
    }
    .status-card pre {
      background: #f8f9fa;
      padding: 16px;
      border-radius: 4px;
      margin-top: 12px;
    }
  `]
})
export class DashboardComponent implements OnInit {
  stats = { credentials: 0, deployments: 0, teams: 0, keys: 0 };
  proxyStatus = '检测中...';
  proxyResponse: any = null;

  constructor(
    private http: HttpClient,
    private credentialService: CredentialService,
    private teamService: TeamService,
    private keyService: KeyService
  ) {}

  ngOnInit(): void {
    this.loadStats();
    this.checkHealth();
  }

  loadStats(): void {
    this.credentialService.list().subscribe({
      next: (res) => this.stats.credentials = res.credentials?.length || 0,
      error: () => this.stats.credentials = 0
    });
    this.teamService.list().subscribe({
      next: (res) => this.stats.teams = res?.length || 0,
      error: () => this.stats.teams = 0
    });
    this.keyService.list(1, 1).subscribe({
      next: (res) => this.stats.keys = res.total_count || 0,
      error: () => this.stats.keys = 0
    });
    this.http.get<{ data: any[] }>('/model/info').subscribe({
      next: (res) => this.stats.deployments = res.data?.length || 0,
      error: () => this.stats.deployments = 0
    });
  }

  checkHealth(): void {
    this.http.get('/health/liveliness', { responseType: 'text' }).subscribe({
      next: (res) => {
        this.proxyStatus = '正常';
        this.proxyResponse = res;
      },
      error: () => {
        this.proxyStatus = '异常';
        this.proxyResponse = null;
      }
    });
  }
}
