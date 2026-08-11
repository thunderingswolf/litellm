import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { ListPageBase } from '../../core/base/list-page.base';
import { CredentialService } from '../../core/services/credential.service';
import { TeamService } from '../../core/services/team.service';
import { KeyService } from '../../core/services/key.service';
import { ModelService } from '../../core/services/model.service';
import { Credential, Team, KeyItem, Deployment } from '../../core/models/api.types';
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
import { NzGridModule } from 'ng-zorro-antd/grid';
import { NzDescriptionsModule } from 'ng-zorro-antd/descriptions';
import { CommonModule } from '@angular/common';

export interface CredentialGroupItem {
  team: Team;
  credential?: Credential;
  keys: KeyItem[];
}

@Component({
  selector: 'app-credential-group',
  standalone: true,
  imports: [
    CommonModule, ReactiveFormsModule, NzFormModule, NzInputModule,
    NzButtonModule, NzCardModule, NzMessageModule, NzSpinModule,
    NzTableModule, NzTagModule, NzIconModule, NzModalModule,
    NzSelectModule, NzPopconfirmModule, NzGridModule, NzDescriptionsModule
  ],
  templateUrl: './credential-group.component.html',
  styleUrls: ['./credential-group.component.less']
})
export class CredentialGroupComponent extends ListPageBase implements OnInit {
  configForm: FormGroup;
  items: CredentialGroupItem[] = [];
  credentials: Credential[] = [];
  teams: Team[] = [];
  keys: KeyItem[] = [];
  deployments: Deployment[] = [];
  submitting = false;
  modalVisible = false;
  modalTitle = '新建API Key凭证';
  editMode = false;
  editingTeamId: string | null = null;
  editingCredentialName: string | null = null;
  detailModalVisible = false;
  selectedItem: CredentialGroupItem | null = null;

  constructor(
    private fb: FormBuilder,
    private credentialService: CredentialService,
    private teamService: TeamService,
    private keyService: KeyService,
    private modelService: ModelService,
    private message: NzMessageService,
    private modal: NzModalService
  ) {
    super();
    this.configForm = this.fb.group({
      credentialName: ['', Validators.required],
      apiBase: ['', Validators.required],
      apiKey: ['', Validators.required],
      teamName: ['', Validators.required],
      models: [[], Validators.required]
    });
  }

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.loadAll();
  }

  override onPageChange(p: number): void {
    this.page = p;
    // 前端分页，nz-table 自动处理数据切片，无需重新加载
  }

  loadAll(): void {
    this.loading = true;
    this.credentialService.list().subscribe({
      next: (credRes) => {
        this.credentials = credRes.credentials || [];
        this.teamService.list().subscribe({
          next: (teamRes) => {
            this.teams = teamRes || [];
            this.keyService.list(1, 100).subscribe({
              next: (keyRes) => {
                this.keys = keyRes.keys || [];
                this.buildItems();
                this.loading = false;
              },
              error: () => {
                this.keys = [];
                this.buildItems();
                this.loading = false;
              }
            });
          },
          error: () => {
            this.teams = [];
            this.buildItems();
            this.loading = false;
          }
        });
      },
      error: () => {
        this.credentials = [];
        this.buildItems();
        this.loading = false;
      }
    });
    this.modelService.list().subscribe({
      next: (res) => {
        this.deployments = res.data || [];
      },
      error: () => {
        this.deployments = [];
      }
    });
  }

  get modelOptions(): string[] {
    const names = this.deployments.map(d => d.model_name).filter(Boolean);
    return Array.from(new Set(names));
  }

  buildItems(): void {
    this.items = this.teams.map(team => {
      const credName = team.metadata?.['model_config']?.['defaultconfig']?.['openai']?.['litellm_credentials'] as string | undefined;
      const credential = credName
        ? this.credentials.find(c => c.credential_name === credName)
        : undefined;
      const teamKeys = this.keys.filter(k => k.team_id === team.team_id);
      return { team, credential, keys: teamKeys };
    });
    this.total = this.items.length;
  }

  openModal(mode: 'create' | 'edit', item?: CredentialGroupItem): void {
    this.editMode = mode === 'edit';
    this.modalTitle = this.editMode ? '编辑API Key凭证' : '新建API Key凭证';
    this.modalVisible = true;

    if (this.editMode && item) {
      this.editingTeamId = item.team.team_id;
      this.editingCredentialName = item.credential?.credential_name || null;
      this.configForm.patchValue({
        credentialName: item.credential?.credential_name || '',
        apiBase: item.credential?.credential_values?.['api_base'] || '',
        apiKey: item.credential?.credential_values?.['api_key'] || '',
        teamName: item.team.team_alias || '',
        models: item.team.models || []
      });
      this.configForm.get('credentialName')?.disable();
    } else {
      this.editingTeamId = null;
      this.editingCredentialName = null;
      this.configForm.reset();
      this.configForm.get('credentialName')?.enable();
    }
  }

  closeModal(): void {
    this.modalVisible = false;
    this.configForm.reset();
  }

  onSubmit(): void {
    if (this.configForm.invalid) return;
    this.submitting = true;

    const v = this.configForm.getRawValue();

    if (this.editMode && this.editingTeamId && this.editingCredentialName) {
      this.doUpdate(v);
    } else {
      this.doCreate(v);
    }
  }

  private doCreate(v: any): void {
    this.credentialService.create({
      credential_name: v.credentialName,
      credential_values: { api_base: v.apiBase, api_key: v.apiKey },
      credential_info: { custom_llm_provider: 'openai' }
    }).subscribe({
      next: () => {
        this.teamService.create({
          team_alias: v.teamName,
          models: v.models,
          metadata: {
            model_config: {
              defaultconfig: {
                openai: {
                  litellm_credentials: v.credentialName
                }
              }
            }
          }
        }).subscribe({
          next: () => {
            this.submitting = false;
            this.message.success('API Key凭证创建成功');
            this.closeModal();
            this.loadAll();
          },
          error: (err) => {
            this.submitting = false;
            this.message.error('分组创建失败: ' + (err?.error?.detail || err.message));
          }
        });
      },
      error: (err) => {
        this.submitting = false;
        this.message.error('凭证创建失败: ' + (err?.error?.detail || err.message));
      }
    });
  }

  private doUpdate(v: any): void {
    const credName = this.editingCredentialName!;
    const teamId = this.editingTeamId!;

    this.credentialService.delete(credName).subscribe({
      next: () => {
        this.credentialService.create({
          credential_name: v.credentialName,
          credential_values: { api_base: v.apiBase, api_key: v.apiKey },
          credential_info: { custom_llm_provider: 'openai' }
        }).subscribe({
          next: () => {
            this.teamService.update({
              team_id: teamId,
              team_alias: v.teamName,
              models: v.models,
              metadata: {
                model_config: {
                  defaultconfig: {
                    openai: {
                      litellm_credentials: v.credentialName
                    }
                  }
                }
              }
            }).subscribe({
              next: () => {
                this.submitting = false;
                this.message.success('API Key凭证更新成功');
                this.closeModal();
                this.loadAll();
              },
              error: (err) => {
                this.submitting = false;
                this.message.error('分组更新失败: ' + (err?.error?.detail || err.message));
              }
            });
          },
          error: (err) => {
            this.submitting = false;
            this.message.error('凭证更新失败: ' + (err?.error?.detail || err.message));
          }
        });
      },
      error: (err) => {
        this.submitting = false;
        this.message.error('凭证更新失败: ' + (err?.error?.detail || err.message));
      }
    });
  }

  onDelete(item: CredentialGroupItem): void {
    this.modal.confirm({
      nzTitle: '确认删除',
      nzContent: `确定要删除API Key凭证 "${item.team.team_alias}" 吗？此操作将同时删除关联的凭证、所有内部密钥和分组。`,
      nzOkText: '删除',
      nzOkDanger: true,
      nzOnOk: () => {
        this.loading = true;
        const teamKeys = this.keys.filter(k => k.team_id === item.team.team_id);
        const keyTokens = teamKeys.map(k => k.token);

        const doDeleteCredential = () => {
          if (item.credential) {
            this.credentialService.delete(item.credential.credential_name).subscribe({
              next: () => {
                this.message.success('删除成功');
                this.loadAll();
              },
              error: (err) => {
                this.loading = false;
                this.message.error('删除凭证失败: ' + (err?.error?.detail || err.message));
              }
            });
          } else {
            this.message.success('删除成功');
            this.loadAll();
          }
        };

        const doDeleteKeys = () => {
          if (keyTokens.length > 0) {
            this.keyService.delete(keyTokens).subscribe({
              next: () => {
                doDeleteCredential();
              },
              error: (err) => {
                const status = err?.status;
                const detail = err?.error?.detail || err.message || '';
                if (status === 404 || String(detail).includes('No keys found')) {
                  doDeleteCredential();
                  return;
                }
                this.loading = false;
                this.message.error('删除内部密钥失败: ' + detail);
              }
            });
          } else {
            doDeleteCredential();
          }
        };

        this.teamService.delete([item.team.team_id]).subscribe({
          next: () => {
            doDeleteKeys();
          },
          error: (err) => {
            this.loading = false;
            this.message.error('删除分组失败: ' + (err?.error?.detail || err.message));
          }
        });
      }
    });
  }

  maskKey(key: string | undefined): string {
    if (!key) return '-';
    if (key.length <= 8) return key;
    return key.slice(0, 4) + '****' + key.slice(-4);
  }

  showDetail(item: CredentialGroupItem): void {
    this.selectedItem = item;
    this.detailModalVisible = true;
  }

  closeDetail(): void {
    this.detailModalVisible = false;
    this.selectedItem = null;
  }
}
