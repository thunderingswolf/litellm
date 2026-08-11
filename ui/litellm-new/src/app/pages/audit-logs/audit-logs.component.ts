import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ListPageBase } from '../../core/base/list-page.base';
import { AuditLogService, AuditLogQuery } from '../../core/services/audit-log.service';
import { AuditLog } from '../../core/models/api.types';
import { NzTableModule } from 'ng-zorro-antd/table';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { NzCardModule } from 'ng-zorro-antd/card';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { NzPaginationModule } from 'ng-zorro-antd/pagination';
import { NzSpinModule } from 'ng-zorro-antd/spin';
import { NzMessageModule, NzMessageService } from 'ng-zorro-antd/message';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzDatePickerModule } from 'ng-zorro-antd/date-picker';
import { FormsModule } from '@angular/forms';
import { NzGridModule } from 'ng-zorro-antd/grid';
import { NzModalModule } from 'ng-zorro-antd/modal';
import { NzDescriptionsModule } from 'ng-zorro-antd/descriptions';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-audit-logs',
  standalone: true,
  imports: [
    CommonModule, ReactiveFormsModule, FormsModule, NzFormModule, NzTableModule, NzButtonModule,
    NzInputModule, NzSelectModule, NzCardModule,
    NzTagModule, NzPaginationModule, NzSpinModule, NzMessageModule, NzIconModule, NzGridModule, NzModalModule, NzDescriptionsModule,
    NzDatePickerModule
  ],
  templateUrl: './audit-logs.component.html',
  styleUrls: ['./audit-logs.component.less']
})
export class AuditLogsComponent extends ListPageBase implements OnInit {
  filterForm: FormGroup;
  dateRange: Date[] = [];
  logs: AuditLog[] = [];
  selectedLog: AuditLog | null = null;
  detailModalVisible = false;

  constructor(
    private fb: FormBuilder,
    private auditLogService: AuditLogService,
    private message: NzMessageService
  ) {
    super();
    this.filterForm = this.fb.group({
      action: [''],
      tableName: ['']
    });
  }

  ngOnInit(): void {
    this.initDateRange();
    this.loadData();
  }

  initDateRange(): void {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - 30);
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
    this.dateRange = [start, end];
  }

  loadData(): void {
    this.onSearch();
  }

  onSearch(): void {
    const v = this.filterForm.value;

    const formatDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

    let startDate: string | undefined;
    let endDate: string | undefined;

    if (this.dateRange && this.dateRange.length === 2 && this.dateRange[0] && this.dateRange[1]) {
      startDate = formatDate(this.dateRange[0]);
      endDate = formatDate(this.dateRange[1]);
    }

    const params: AuditLogQuery = {
      page: this.page,
      page_size: this.pageSize,
      action: v.action || undefined,
      table_name: v.tableName || undefined,
      start_date: startDate,
      end_date: endDate
    };

    this.loading = true;
    this.auditLogService.query(params).subscribe({
      next: (res) => {
        this.logs = res.audit_logs || [];
        this.total = res.total || 0;
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.message.error('查询失败: ' + (err?.error?.detail || err.message));
      }
    });
  }

  showDetail(log: AuditLog): void {
    this.selectedLog = log;
    this.detailModalVisible = true;
  }

  closeDetail(): void {
    this.detailModalVisible = false;
    this.selectedLog = null;
  }

  getActionLabel(action: string): string {
    const map: Record<string, string> = {
      created: '创建',
      updated: '更新',
      deleted: '删除',
      blocked: '禁用',
      unblocked: '启用',
      rotated: '轮换'
    };
    return map[action] || action;
  }

  getTableNameLabel(tableName: string): string {
    const map: Record<string, string> = {
      'LiteLLM_TeamTable': '团队',
      'LiteLLM_UserTable': '用户',
      'LiteLLM_VerificationToken': '密钥',
      'LiteLLM_ProxyModelTable': '模型',
      'LiteLLM_ManagedFileTable': '托管文件',
      'LiteLLM_ToolTable': '工具',
      'LiteLLM_CacheConfig': '缓存配置',
      'LiteLLM_ConfigOverrides': '配置覆盖'
    };
    return map[tableName] || tableName;
  }

  tableNameOptions = [
    { value: '', label: '全部' },
    { value: 'LiteLLM_TeamTable', label: '团队' },
    { value: 'LiteLLM_UserTable', label: '用户' },
    { value: 'LiteLLM_VerificationToken', label: '密钥' },
    { value: 'LiteLLM_ProxyModelTable', label: '模型' },
    { value: 'LiteLLM_ManagedFileTable', label: '托管文件' },
    { value: 'LiteLLM_ToolTable', label: '工具' },
    { value: 'LiteLLM_CacheConfig', label: '缓存配置' },
    { value: 'LiteLLM_ConfigOverrides', label: '配置覆盖' }
  ];

  getActionColor(action: string): string {
    switch (action) {
      case 'created': return 'success';
      case 'updated': return 'processing';
      case 'deleted': return 'error';
      default: return 'default';
    }
  }

  parseJson(v: string): any {
    try { return JSON.parse(v); } catch { return v; }
  }
}
