import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { SpendLogService, SpendLogQuery } from '../../core/services/spend-log.service';
import { SpendLog } from '../../core/models/api.types';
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
import { NzDescriptionsModule } from 'ng-zorro-antd/descriptions';
import { NzFormModule } from 'ng-zorro-antd/form';
import { CommonModule } from '@angular/common';
import { formatDate } from '@angular/common';

@Component({
  selector: 'app-request-logs',
  standalone: true,
  imports: [
    CommonModule, ReactiveFormsModule, NzFormModule, NzTableModule, NzButtonModule,
    NzDatePickerModule, NzInputModule, NzSelectModule, NzCardModule,
    NzTagModule, NzPaginationModule, NzSpinModule, NzMessageModule,
    NzIconModule, NzDescriptionsModule
  ],
  templateUrl: './request-logs.component.html',
  styleUrls: ['./request-logs.component.less']
})
export class RequestLogsComponent implements OnInit {
  filterForm: FormGroup;
  logs: SpendLog[] = [];
  loading = false;
  page = 1;
  pageSize = 50;
  total = 0;
  selectedLog: SpendLog | null = null;

  constructor(
    private fb: FormBuilder,
    private spendLogService: SpendLogService,
    private message: NzMessageService
  ) {
    this.filterForm = this.fb.group({
      dateRange: [[]],
      model: [''],
      status: ['']
    });
  }

  ngOnInit(): void {
    const today = new Date();
    const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);
    this.filterForm.patchValue({ dateRange: [yesterday, today] });
    this.onSearch();
  }

  onSearch(): void {
    const v = this.filterForm.value;
    const range = v.dateRange || [];
    const start = range[0] ? formatDate(range[0], 'yyyy-MM-dd', 'en-US') : formatDate(new Date(Date.now() - 86400000), 'yyyy-MM-dd', 'en-US');
    const end = range[1] ? formatDate(range[1], 'yyyy-MM-dd', 'en-US') : formatDate(new Date(), 'yyyy-MM-dd', 'en-US');

    const params: SpendLogQuery = {
      start_date: start,
      end_date: end,
      page: this.page,
      page_size: this.pageSize,
      model: v.model || undefined,
      status_filter: v.status || undefined
    };

    this.loading = true;
    this.spendLogService.query(params).subscribe({
      next: (res) => {
        this.logs = res.data || [];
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

  showDetail(log: SpendLog): void {
    this.selectedLog = log;
  }
}
