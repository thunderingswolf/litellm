import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NgxEchartsDirective } from 'ngx-echarts';
import type { EChartsOption } from 'echarts';
import { NzCardModule } from 'ng-zorro-antd/card';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzDatePickerModule } from 'ng-zorro-antd/date-picker';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { NzTableModule } from 'ng-zorro-antd/table';
import { NzSpinModule } from 'ng-zorro-antd/spin';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzMessageModule, NzMessageService } from 'ng-zorro-antd/message';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzStatisticModule } from 'ng-zorro-antd/statistic';
import { NzGridModule } from 'ng-zorro-antd/grid';
import { NzDividerModule } from 'ng-zorro-antd/divider';
import { NzFormModule } from 'ng-zorro-antd/form';
import { TeamUsageService, TeamUsageQuery } from '../../core/services/team-usage.service';
import { TeamService } from '../../core/services/team.service';
import {
  DailySpendData,
  DailySpendMetadata,
  SpendMetrics,
  MetricWithMetadata,
  Team
} from '../../core/models/api.types';

interface AggregatedItem {
  name: string;
  apiRequests: number;
  successfulRequests: number;
  failedRequests: number;
  totalTokens: number;
  promptTokens: number;
  completionTokens: number;
}

@Component({
  selector: 'app-model-usage-stats',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    NgxEchartsDirective,
    NzCardModule,
    NzButtonModule,
    NzDatePickerModule,
    NzSelectModule,
    NzTableModule,
    NzSpinModule,
    NzAlertModule,
    NzMessageModule,
    NzIconModule,
    NzStatisticModule,
    NzGridModule,
    NzDividerModule,
    NzFormModule
  ],
  templateUrl: './model-usage-stats.component.html',
  styleUrls: ['./model-usage-stats.component.less']
})
export class ModelUsageStatsComponent implements OnInit {
  // 日期范围（声明时初始化默认值，确保 nz-range-picker 渲染前就有值）
  dateRange: Date[] = (() => {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - 6);
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
    return [start, end];
  })();
  maxDateRangeDays = 180;

  // 团队筛选
  teams: Team[] = [];
  selectedTeamIds: string[] = [];

  // 数据
  dailyData: DailySpendData[] = [];
  metadata: DailySpendMetadata | null = null;
  modelStats: AggregatedItem[] = [];
  teamStats: AggregatedItem[] = [];
  providerStats: AggregatedItem[] = [];

  // 状态
  loading = false;
  loadingProgress = '';

  // 图表配置
  tokensTrendOption: EChartsOption = {};
  requestsTrendOption: EChartsOption = {};
  topModelsOption: EChartsOption = {};
  topTeamsOption: EChartsOption = {};
  providerPieOption: EChartsOption = {};

  // 表格分页
  modelTablePage = 1;
  modelTablePageSize = 10;
  teamTablePage = 1;
  teamTablePageSize = 10;
  providerTablePage = 1;
  providerTablePageSize = 10;

  // 颜色主题
  private readonly PRIMARY_COLOR = '#c41e24';
  private readonly SUCCESS_COLOR = '#52c41a';
  private readonly ERROR_COLOR = '#ff4d4f';
  private readonly BLUE_COLOR = '#1890ff';
  private readonly CYAN_COLOR = '#13c2c2';
  private readonly CHART_COLORS = ['#c41e24', '#1890ff', '#52c41a', '#faad14', '#722ed1', '#eb2f96', '#13c2c2', '#fa8c16'];

  constructor(
    private teamUsageService: TeamUsageService,
    private teamService: TeamService,
    private message: NzMessageService
  ) {}

  ngOnInit(): void {
    this.loadTeams();
    this.loadData();
  }

  initDateRange(): void {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - 6);
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
    this.dateRange = [start, end];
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

  onDateChange(dates: Date[]): void {
    if (!dates || dates.length !== 2 || !dates[0] || !dates[1]) {
      return;
    }
    const diffDays = (dates[1].getTime() - dates[0].getTime()) / (1000 * 60 * 60 * 24);
    if (diffDays > this.maxDateRangeDays) {
      this.message.warning(`日期范围不能超过 ${this.maxDateRangeDays} 天`);
      this.initDateRange();
      return;
    }
    this.dateRange = dates;
  }

  onSearch(): void {
    this.loadData();
  }

  loadData(): void {
    if (!this.dateRange || this.dateRange.length !== 2) {
      this.initDateRange();
    }
    if (!this.dateRange || this.dateRange.length !== 2) {
      return;
    }

    this.loading = true;
    this.loadingProgress = '正在加载数据...';

    const formatDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

    const params: TeamUsageQuery = {
      start_date: formatDate(this.dateRange[0]),
      end_date: formatDate(this.dateRange[1]),
      team_ids: this.selectedTeamIds.length > 0 ? this.selectedTeamIds : undefined,
      page_size: 100
    };

    this.teamUsageService.queryAll(params).subscribe({
      next: (res) => {
        this.dailyData = res.results;
        this.metadata = res.metadata;
        this.aggregateData();
        this.updateCharts();
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.message.error('加载数据失败: ' + (err?.error?.detail || err.message));
      }
    });
  }

  aggregateData(): void {
    const modelMap = new Map<string, AggregatedItem>();
    const teamMap = new Map<string, AggregatedItem>();
    const providerMap = new Map<string, AggregatedItem>();

    for (const day of this.dailyData) {
      // 模型维度
      for (const [modelName, data] of Object.entries(day.breakdown.models || {})) {
        this._accumulate(modelMap, modelName, data);
      }
      // 团队维度
      for (const [teamId, data] of Object.entries(day.breakdown.entities || {})) {
        const alias = data.metadata?.['team_alias'] || teamId;
        this._accumulate(teamMap, alias, data);
      }
      // Provider维度
      for (const [providerName, data] of Object.entries(day.breakdown.providers || {})) {
        this._accumulate(providerMap, providerName, data);
      }
    }

    this.modelStats = this._sortAndSlice(Array.from(modelMap.values()));
    this.teamStats = this._sortAndSlice(Array.from(teamMap.values()));
    this.providerStats = this._sortAndSlice(Array.from(providerMap.values()));
  }

  private _accumulate(map: Map<string, AggregatedItem>, name: string, data: MetricWithMetadata): void {
    const m = data.metrics;
    const existing = map.get(name);
    if (existing) {
      existing.apiRequests += m.api_requests;
      existing.successfulRequests += m.successful_requests;
      existing.failedRequests += m.failed_requests;
      existing.totalTokens += m.total_tokens;
      existing.promptTokens += m.prompt_tokens;
      existing.completionTokens += m.completion_tokens;
    } else {
      map.set(name, {
        name,
        apiRequests: m.api_requests,
        successfulRequests: m.successful_requests,
        failedRequests: m.failed_requests,
        totalTokens: m.total_tokens,
        promptTokens: m.prompt_tokens,
        completionTokens: m.completion_tokens
      });
    }
  }

  private _sortAndSlice(items: AggregatedItem[]): AggregatedItem[] {
    return items.sort((a, b) => b.totalTokens - a.totalTokens);
  }

  updateCharts(): void {
    this.updateTokensTrendChart();
    this.updateRequestsTrendChart();
    this.updateTopModelsChart();
    this.updateTopTeamsChart();
    this.updateProviderPieChart();
  }

  updateTokensTrendChart(): void {
    const sorted = [...this.dailyData].sort((a, b) => a.date.localeCompare(b.date));
    const dates = sorted.map(d => d.date);
    const totalTokens = sorted.map(d => d.metrics.total_tokens);
    const promptTokens = sorted.map(d => d.metrics.prompt_tokens);
    const completionTokens = sorted.map(d => d.metrics.completion_tokens);

    this.tokensTrendOption = {
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      legend: { data: ['总Tokens消耗', '输入Tokens消耗', '输出Tokens消耗'], bottom: 0 },
      grid: { left: '3%', right: '4%', bottom: '15%', top: '10%', containLabel: true },
      xAxis: { type: 'category', data: dates, axisLabel: { rotate: 30 } },
      yAxis: { type: 'value', name: 'Tokens消耗' },
      series: [
        { name: '总Tokens消耗', type: 'line', data: totalTokens, smooth: true, itemStyle: { color: this.PRIMARY_COLOR }, areaStyle: { opacity: 0.1 } },
        { name: '输入Tokens消耗', type: 'bar', stack: 'tokens', data: promptTokens, itemStyle: { color: this.BLUE_COLOR } },
        { name: '输出Tokens消耗', type: 'bar', stack: 'tokens', data: completionTokens, itemStyle: { color: this.CYAN_COLOR } }
      ]
    };
  }

  updateRequestsTrendChart(): void {
    const sorted = [...this.dailyData].sort((a, b) => a.date.localeCompare(b.date));
    const dates = sorted.map(d => d.date);
    const successful = sorted.map(d => d.metrics.successful_requests);
    const failed = sorted.map(d => d.metrics.failed_requests);

    this.requestsTrendOption = {
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      legend: { data: ['成功请求', '失败请求'], bottom: 0 },
      grid: { left: '3%', right: '4%', bottom: '15%', top: '10%', containLabel: true },
      xAxis: { type: 'category', data: dates, axisLabel: { rotate: 30 } },
      yAxis: { type: 'value', name: '请求数' },
      series: [
        { name: '成功请求', type: 'bar', stack: 'requests', data: successful, itemStyle: { color: this.SUCCESS_COLOR } },
        { name: '失败请求', type: 'bar', stack: 'requests', data: failed, itemStyle: { color: this.ERROR_COLOR } }
      ]
    };
  }

  updateTopModelsChart(): void {
    const top10 = this.modelStats.slice(0, 10);
    const names = top10.map(i => i.name);
    const tokens = top10.map(i => i.totalTokens);

    this.topModelsOption = {
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      grid: { left: '3%', right: '8%', bottom: '5%', top: '5%', containLabel: true },
      xAxis: { type: 'value', name: 'Tokens消耗' },
      yAxis: { type: 'category', data: names.reverse(), axisLabel: { width: 180, overflow: 'truncate' } },
      series: [
        { name: 'Tokens消耗', type: 'bar', data: tokens.reverse(), itemStyle: { color: this.PRIMARY_COLOR }, barMaxWidth: 24 }
      ]
    };
  }

  updateTopTeamsChart(): void {
    const top10 = this.teamStats.slice(0, 10);
    const names = top10.map(i => i.name);
    const tokens = top10.map(i => i.totalTokens);

    this.topTeamsOption = {
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      grid: { left: '3%', right: '8%', bottom: '5%', top: '5%', containLabel: true },
      xAxis: { type: 'value', name: 'Tokens消耗' },
      yAxis: { type: 'category', data: names.reverse(), axisLabel: { width: 180, overflow: 'truncate' } },
      series: [
        { name: 'Tokens消耗', type: 'bar', data: tokens.reverse(), itemStyle: { color: this.BLUE_COLOR }, barMaxWidth: 24 }
      ]
    };
  }

  updateProviderPieChart(): void {
    const data = this.providerStats.slice(0, 8).map((item, index) => ({
      name: item.name,
      value: item.totalTokens
    }));

    this.providerPieOption = {
      tooltip: { trigger: 'item', formatter: '{b}: {c} Tokens消耗 ({d}%)' },
      legend: { orient: 'vertical', right: 10, top: 'center', type: 'scroll' },
      series: [
        {
          name: 'Tokens消耗',
          type: 'pie',
          radius: ['40%', '70%'],
          center: ['35%', '50%'],
          avoidLabelOverlap: false,
          itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
          label: { show: false },
          emphasis: { label: { show: true, fontSize: 14, fontWeight: 'bold' } },
          data,
          color: this.CHART_COLORS
        }
      ]
    };
  }

  exportData(): void {
    if (!this.dailyData.length) {
      this.message.warning('暂无数据可导出');
      return;
    }

    const lines: string[] = [];

    // Sheet 1: 每日汇总
    lines.push('日期,请求数,成功数,失败数,Tokens消耗,输入Tokens消耗,输出Tokens消耗');
    const sorted = [...this.dailyData].sort((a, b) => a.date.localeCompare(b.date));
    for (const day of sorted) {
      const m = day.metrics;
      lines.push(`${day.date},${m.api_requests},${m.successful_requests},${m.failed_requests},${m.total_tokens},${m.prompt_tokens},${m.completion_tokens}`);
    }

    lines.push('');
    lines.push('模型名称,请求数,成功数,失败数,Tokens消耗,输入Tokens消耗,输出Tokens消耗');
    for (const item of this.modelStats) {
      lines.push(`${this._csvEscape(item.name)},${item.apiRequests},${item.successfulRequests},${item.failedRequests},${item.totalTokens},${item.promptTokens},${item.completionTokens}`);
    }

    lines.push('');
    lines.push('团队名称,请求数,成功数,失败数,Tokens消耗,输入Tokens消耗,输出Tokens消耗');
    for (const item of this.teamStats) {
      lines.push(`${this._csvEscape(item.name)},${item.apiRequests},${item.successfulRequests},${item.failedRequests},${item.totalTokens},${item.promptTokens},${item.completionTokens}`);
    }

    const csvContent = '\uFEFF' + lines.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `用量统计_${this._formatDateFile(new Date())}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    this.message.success('导出成功');
  }

  private _csvEscape(str: string): string {
    if (str.includes(',') || str.includes('\n') || str.includes('"')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  private _formatDateFile(d: Date): string {
    return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  }
}
