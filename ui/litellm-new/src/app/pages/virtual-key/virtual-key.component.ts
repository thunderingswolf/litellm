import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { ListPageBase } from '../../core/base/list-page.base';
import { KeyService } from '../../core/services/key.service';
import { TeamService } from '../../core/services/team.service';
import { KeyItem, Team, GenerateKeyResponse } from '../../core/models/api.types';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzCardModule } from 'ng-zorro-antd/card';
import { NzMessageModule, NzMessageService } from 'ng-zorro-antd/message';
import { NzSpinModule } from 'ng-zorro-antd/spin';
import { NzTableModule } from 'ng-zorro-antd/table';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzModalModule, NzModalService } from 'ng-zorro-antd/modal';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { NzPopconfirmModule } from 'ng-zorro-antd/popconfirm';
import { NzDescriptionsModule } from 'ng-zorro-antd/descriptions';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-virtual-key',
  standalone: true,
  imports: [
    CommonModule, ReactiveFormsModule, NzFormModule, NzInputModule,
    NzButtonModule, NzCardModule, NzMessageModule, NzSpinModule,
    NzTableModule, NzTagModule, NzIconModule, NzModalModule,
    NzSelectModule, NzPopconfirmModule, NzDescriptionsModule
  ],
  templateUrl: './virtual-key.component.html',
  styleUrls: ['./virtual-key.component.less']
})
export class VirtualKeyComponent extends ListPageBase implements OnInit {
  keys: KeyItem[] = [];
  teams: Team[] = [];
  submitting = false;
  createModalVisible = false;
  keyDisplayModalVisible = false;
  generatedKey = '';
  detailModalVisible = false;
  selectedKey: KeyItem | null = null;
  totalPages = 1;

  createForm: FormGroup;

  constructor(
    private fb: FormBuilder,
    private keyService: KeyService,
    private teamService: TeamService,
    private message: NzMessageService,
    private modal: NzModalService
  ) {
    super();
    this.createForm = this.fb.group({
      keyAlias: ['', Validators.required],
      teamId: ['', Validators.required]
    });
  }

  ngOnInit(): void {
    this.loadData();
    this.loadTeams();
  }

  loadData(): void {
    this.loadKeys();
  }

  loadKeys(): void {
    this.loading = true;
    this.keyService.list(this.page, this.pageSize).subscribe({
      next: (res) => {
        this.keys = res.keys || [];
        this.total = res.total_count || 0;
        this.totalPages = res.total_pages || 1;
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.message.error('加载内部密钥失败: ' + (err?.error?.detail || err.message));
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

  openCreateModal(): void {
    this.createForm.reset();
    this.createModalVisible = true;
  }

  closeCreateModal(): void {
    this.createModalVisible = false;
    this.createForm.reset();
  }

  onCreateSubmit(): void {
    if (this.createForm.invalid) return;
    this.submitting = true;

    const v = this.createForm.value;
    this.keyService.generate({
      team_id: v.teamId,
      key_alias: v.keyAlias
    }).subscribe({
      next: (res: GenerateKeyResponse) => {
        this.submitting = false;
        this.generatedKey = res.key;
        this.createModalVisible = false;
        this.createForm.reset();
        this.keyDisplayModalVisible = true;
        this.loadKeys();
      },
      error: (err) => {
        this.submitting = false;
        this.message.error('内部密钥创建失败: ' + (err?.error?.detail || err.message));
      }
    });
  }

  closeKeyDisplayModal(): void {
    this.keyDisplayModalVisible = false;
    this.generatedKey = '';
  }

  copyToClipboard(text: string): void {
    navigator.clipboard.writeText(text).then(() => {
      this.message.success('已复制到剪贴板');
    }).catch(() => {
      this.message.error('复制失败');
    });
  }

  onDelete(key: KeyItem): void {
    this.modal.confirm({
      nzTitle: '确认删除',
      nzContent: `确定要删除内部密钥 "${key.key_name || key.token}" 吗？此操作不可恢复。`,
      nzOkText: '删除',
      nzOkDanger: true,
      nzOnOk: () => {
        this.keyService.delete([key.token]).subscribe({
          next: () => {
            this.message.success('删除成功');
            this.loadKeys();
          },
          error: (err) => {
            this.message.error('删除失败: ' + (err?.error?.detail || err.message));
          }
        });
      }
    });
  }

  getTeamAlias(teamId: string | undefined): string {
    if (!teamId) return '-';
    const team = this.teams.find(t => t.team_id === teamId);
    return team?.team_alias || teamId;
  }

  getKeyStatus(key: KeyItem): { text: string; color: string } {
    if (key.blocked === true) {
      return { text: 'Inactive', color: 'error' };
    }
    return { text: 'Active', color: 'success' };
  }

  getKeyModels(key: KeyItem): string[] {
    if (!key.team_id) return key.models || [];
    const team = this.teams.find(t => t.team_id === key.team_id);
    return team?.models || key.models || [];
  }

  showDetail(key: KeyItem): void {
    this.selectedKey = key;
    this.detailModalVisible = true;
  }

  closeDetail(): void {
    this.detailModalVisible = false;
    this.selectedKey = null;
  }

  maskToken(token: string): string {
    if (!token || token.length <= 12) return token;
    return token.slice(0, 6) + '...' + token.slice(-6);
  }
}
