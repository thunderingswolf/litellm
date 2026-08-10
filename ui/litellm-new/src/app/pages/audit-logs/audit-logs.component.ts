import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { AuditLogService, AuditLogQuery } from '../../core/services/audit-log.service';
import { AuditLog } from '../../core/models/api.types';
import { NzTableModule } from 'ng-zorro-antd/table';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzDatePickerModule } from 'ng-zorro-antd/date-picker';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { NzCardModule } from 'ng-zorro-antd/card';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { NzPaginationModule } from 'ng-zorro-antd/pagination';
import { NzSpinModule } from 'ng-zorro-antd/spin';
import { NzMessageModule, NzMessageService } from 'ng-zorro-antd/message';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzGridModule } from 'ng-zorro-antd/grid';
import { CommonModule } from '@angular/common';
import { formatDate } from '@angular/common';

@Component({
  selector: 'app-audit-logs',
  standalone: true,
  imports: [
    CommonModule, ReactiveFormsModule, NzFormModule, NzTableModule, NzButtonModule,
    NzDatePickerModule, NzInputModule, NzSelectModule, NzCardModule,
    NzTagModule, NzPaginationModule, NzSpinModule, NzMessageModule, NzIconModule, NzGridModule
  ],
  templateUrl: './audit-logs.component.html',
  styleUrls: ['./audit-logs.component.less']
})
export class AuditLogsComponent implements OnInit {
  filterForm: FormGroup;
  logs: AuditLog[] = [];
  loading = false;
  page = 1;
  pageSize = 50;
  total = 0;
  expandedId: string | null = null;

  constructor(
    private fb: FormBuilder,
    private auditLogService: AuditLogService,
    private message: NzMessageService
  ) {
    this.filterForm = this.fb.group({
      dateRange: [[]],
      action: [''],
      tableName: [''],
      changedBy: ['']
    });
  }

  ngOnInit(): void {
    const today = new Date();
    const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
    this.filterForm.patchValue({ dateRange: [weekAgo, today] });
    this.onSearch();
  }

  onSearch(): void {
    const v = this.filterForm.value;
    const range = v.dateRange || [];
    const start = range[0] ? formatDate(range[0], 'yyyy-MM-dd', 'en-US') : undefined;
    const end = range[1] ? formatDate(range[1], 'yyyy-MM-dd', 'en-US') : undefined;

    const params: AuditLogQuery = {
      page: this.page,
      page_size: this.pageSize,
      action: v.action || undefined,
      table_name: v.tableName || undefined,
      changed_by: v.changedBy || undefined,
      start_date: start,
      end_date: end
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

  onPageChange(p: number): void {
    this.page = p;
    this.onSearch();
  }

  onPageSizeChange(size: number): void {
    this.pageSize = size;
    this.page = 1;
    this.onSearch();
  }

  toggleExpand(id: string): void {
    this.expandedId = this.expandedId === id ? null : id;
  }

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
