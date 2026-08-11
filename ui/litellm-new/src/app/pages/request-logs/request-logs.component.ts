import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { ListPageBase } from '../../core/base/list-page.base';
import { SpendLogService, SpendLogQuery } from '../../core/services/spend-log.service';
import { ModelService } from '../../core/services/model.service';
import { TeamService } from '../../core/services/team.service';
import { KeyService } from '../../core/services/key.service';
import { SpendLog, SpendLogDetail, Team, KeyItem } from '../../core/models/api.types';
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
import { NzDatePickerModule } from 'ng-zorro-antd/date-picker';
import { NzDescriptionsModule } from 'ng-zorro-antd/descriptions';
import { NzModalModule } from 'ng-zorro-antd/modal';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzSwitchModule } from 'ng-zorro-antd/switch';
import { NzTabsModule } from 'ng-zorro-antd/tabs';
import { NzRadioModule } from 'ng-zorro-antd/radio';
import { NzCollapseModule } from 'ng-zorro-antd/collapse';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-request-logs',
  standalone: true,
  imports: [
    CommonModule, ReactiveFormsModule, FormsModule, NzFormModule, NzTableModule, NzButtonModule,
    NzInputModule, NzSelectModule, NzCardModule,
    NzTagModule, NzPaginationModule, NzSpinModule, NzMessageModule,
    NzIconModule, NzDescriptionsModule, NzModalModule, NzSwitchModule, NzTabsModule, NzRadioModule, NzCollapseModule,
    NzDatePickerModule
  ],
  templateUrl: './request-logs.component.html',
  styleUrls: ['./request-logs.component.less']
})
export class RequestLogsComponent extends ListPageBase implements OnInit {
  filterForm: FormGroup;
  dateRange: Date[] = [];
  logs: SpendLog[] = [];
  modelOptions: string[] = [];
  teams: Team[] = [];
  selectedTeamId: string = '';
  keys: KeyItem[] = [];
  selectedKeyAlias: string = '';
  selectedLog: SpendLog | null = null;
  detailModalVisible = false;
  detailData: SpendLogDetail | null = null;
  detailLoading = false;
  showRequestResponse = false;
  viewMode: 'pretty' | 'json' = 'pretty';

  constructor(
    private fb: FormBuilder,
    private spendLogService: SpendLogService,
    private modelService: ModelService,
    private teamService: TeamService,
    private keyService: KeyService,
    private message: NzMessageService
  ) {
    super();
    this.filterForm = this.fb.group({
      model: [''],
      status: ['']
    });
  }

  ngOnInit(): void {
    this.initDateRange();
    this.loadData();
    this.loadModels();
    this.loadTeams();
    this.loadKeys();
  }

  initDateRange(): void {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - 30);
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
    this.dateRange = [start, end];
  }

  loadModels(): void {
    this.modelService.list().subscribe({
      next: (res) => {
        this.modelOptions = (res.data || []).map((d: any) => d.model_name).filter(Boolean);
      },
      error: () => {
        this.modelOptions = [];
      }
    });
  }

  loadTeams(): void {
    this.teamService.list().subscribe({
      next: (res) => {
        this.teams = res || [];
      },
      error: () => {
        this.teams = [];
      }
    });
  }

  loadKeys(): void {
    this.keyService.list(1, 100).subscribe({
      next: (res) => {
        this.keys = (res.keys || []).filter((k: KeyItem) => k.key_alias);
      },
      error: () => {
        this.keys = [];
      }
    });
  }

  loadData(): void {
    this.onSearch();
  }

  onSearch(): void {
    const v = this.filterForm.value;

    const formatDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

    let startDate: string;
    let endDate: string;

    if (this.dateRange && this.dateRange.length === 2 && this.dateRange[0] && this.dateRange[1]) {
      startDate = formatDate(this.dateRange[0]);
      endDate = formatDate(this.dateRange[1]);
    } else {
      const today = new Date();
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(today.getDate() - 30);
      startDate = formatDate(thirtyDaysAgo);
      endDate = formatDate(today);
    }

    const params: SpendLogQuery = {
      start_date: startDate,
      end_date: endDate,
      page: this.page,
      page_size: this.pageSize,
      model: v.model || undefined,
      status_filter: v.status || undefined,
      team_id: this.selectedTeamId || undefined,
      key_alias: this.selectedKeyAlias || undefined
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

  showDetail(log: SpendLog): void {
    this.selectedLog = log;
    this.detailModalVisible = true;
    this.detailData = null;
    this.showRequestResponse = false;
    this.detailLoading = true;
    this.spendLogService.getDetail(log.request_id).subscribe({
      next: (data) => {
        this.detailData = data;
        this.detailLoading = false;
      },
      error: () => {
        this.detailLoading = false;
      }
    });
  }

  closeDetail(): void {
    this.detailModalVisible = false;
    this.selectedLog = null;
    this.detailData = null;
    this.showRequestResponse = false;
  }

  getCallTypeLabel(callType: string | undefined): string {
    if (!callType) return 'LLM';
    if (callType.includes('agent')) return 'Agent';
    if (callType.includes('mcp')) return 'MCP';
    return 'LLM';
  }

  getTTFT(log: SpendLog): string {
    if (!log.completionStartTime || !log.startTime) return '-';
    if (log.completionStartTime === log.endTime) return '-';
    const ms = new Date(log.completionStartTime).getTime() - new Date(log.startTime).getTime();
    if (ms <= 0) return '-';
    return (ms / 1000).toFixed(2);
  }

  maskToken(token: string | undefined): string {
    if (!token || token.length <= 12) return token || '-';
    return token.slice(0, 6) + '...' + token.slice(-6);
  }

  formatTags(tags: Record<string, any> | undefined): string {
    if (!tags || Object.keys(tags).length === 0) return '-';
    const entries = Object.entries(tags);
    const first = entries[0];
    const rest = entries.length - 1;
    return `${first[0]}: ${String(first[1])}${rest > 0 ? ' +' + rest : ''}`;
  }

  getLogStatus(log: SpendLog): { text: string; color: string } {
    const status = log.metadata?.['status'] || log.status || 'success';
    if (status === 'success') return { text: '成功', color: 'success' };
    return { text: '失败', color: 'error' };
  }

  getProviderLogo(provider: string | undefined): string {
    const p = (provider || 'openai').toLowerCase();
    if (p.includes('openai')) return 'assets/logos/openai.svg';
    return 'assets/logos/openai.svg';
  }

  private isEmptyValue(val: any): boolean {
    if (val === null || val === undefined) return true;
    if (Array.isArray(val) && val.length === 0) return true;
    if (typeof val === 'object' && Object.keys(val).length === 0) return true;
    return false;
  }

  parseMessages(): Array<{ role: string; content: string }> {
    let msgs = this.detailData?.messages;

    // fallback 1: proxy_server_request.messages (对象形式)
    if (this.isEmptyValue(msgs) && !this.isEmptyValue(this.detailData?.proxy_server_request?.messages)) {
      msgs = this.detailData!.proxy_server_request.messages;
    }

    // fallback 2: proxy_server_request 可能是 JSON 字符串
    if (this.isEmptyValue(msgs) && this.detailData?.proxy_server_request) {
      const req = this.detailData.proxy_server_request;
      if (typeof req === 'string') {
        try {
          const parsed = JSON.parse(req);
          msgs = parsed.messages;
        } catch { /* ignore */ }
      } else if (typeof req === 'object' && !this.isEmptyValue(req)) {
        msgs = req.messages;
      }
    }

    if (this.isEmptyValue(msgs)) return [];
    const arr = Array.isArray(msgs) ? msgs : (msgs as any).messages;
    if (!Array.isArray(arr)) return [];
    return arr.map((m: any) => ({
      role: m.role || 'unknown',
      content: typeof m.content === 'string' ? m.content : JSON.stringify(m.content)
    }));
  }

  parseResponses(): Array<{ role: string; content: string }> {
    const resp = this.detailData?.response;
    if (!resp) return [];
    const choices = resp.choices || [];
    return choices.map((c: any) => {
      const msg = c.message || c.delta || {};
      return {
        role: msg.role || 'assistant',
        content: typeof msg.content === 'string' ? msg.content : JSON.stringify(msg.content)
      };
    });
  }

  getLiteLLMOverhead(): string {
    const ms = this.selectedLog?.metadata?.['litellm_overhead_time_ms'];
    if (ms === null || ms === undefined) return '-';
    return `${ms} ms`;
  }

  getRequestJson(): any {
    const req = this.detailData?.proxy_server_request;
    if (!req) return null;
    const cloned = { ...req };
    delete cloned.metadata;
    return cloned;
  }

  getResponseJson(): any {
    return this.detailData?.response || null;
  }

  copyCurrentView(): void {
    if (this.viewMode === 'pretty') {
      const lines: string[] = [];
      const msgs = this.parseMessages();
      if (msgs.length) {
        lines.push('=== Input ===');
        msgs.forEach(m => lines.push(`${m.role}: ${m.content}`));
      }
      const resps = this.parseResponses();
      if (resps.length) {
        lines.push('=== Output ===');
        resps.forEach(m => lines.push(`${m.role}: ${m.content}`));
      }
      if (!lines.length) {
        this.message.warning('没有可复制的内容');
        return;
      }
      const text = lines.join('\n');
      navigator.clipboard.writeText(text).then(() => {
        this.message.success('已复制到剪贴板');
      }).catch(() => {
        this.message.error('复制失败');
      });
    } else {
      const req = this.getRequestJson();
      const resp = this.getResponseJson();
      const payload = { request: req, response: resp };
      const text = JSON.stringify(payload, null, 2);
      navigator.clipboard.writeText(text).then(() => {
        this.message.success('已复制到剪贴板');
      }).catch(() => {
        this.message.error('复制失败');
      });
    }
  }

  copyJson(text: string): void {
    navigator.clipboard.writeText(text).then(() => {
      this.message.success('已复制到剪贴板');
    }).catch(() => {
      this.message.error('复制失败');
    });
  }
}
