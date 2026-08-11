import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { CredentialService } from '../../core/services/credential.service';
import { TeamService } from '../../core/services/team.service';
import { KeyService } from '../../core/services/key.service';
import { ModelService } from '../../core/services/model.service';
import { Credential, Team, KeyItem } from '../../core/models/api.types';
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
import { CommonModule } from '@angular/common';

export interface QuickConfigItem {
  team: Team;
  credential?: Credential;
  keys: KeyItem[];
}

const BUILTIN_MODELS = [
  'deepseek-chat',
  'deepseek-reasoner',
  'deepseek-v4-pro',
  'deepseek-v4-flash',
  'gpt-4o',
  'gpt-4o-mini',
  'gpt-4-turbo',
  'glm-4',
  'glm-4-plus',
  'glm-5.1',
  'glm-5.2',
  'qwen-max',
  'qwen-plus',
  'qwen-turbo',
  'ernie-4.0',
  'hy3-preview',
  'minimax-m2.7',
  'auto'
];

@Component({
  selector: 'app-quick-config',
  standalone: true,
  imports: [
    CommonModule, ReactiveFormsModule, NzFormModule, NzInputModule,
    NzButtonModule, NzCardModule, NzMessageModule, NzSpinModule,
    NzTableModule, NzTagModule, NzIconModule, NzModalModule,
    NzSelectModule, NzPopconfirmModule, NzGridModule
  ],
  templateUrl: './quick-config.component.html',
  styleUrls: ['./quick-config.component.less']
})
export class QuickConfigComponent implements OnInit {
  configForm: FormGroup;
  configs: QuickConfigItem[] = [];
  credentials: Credential[] = [];
  teams: Team[] = [];
  keys: KeyItem[] = [];
  loading = false;
  submitting = false;
  modalVisible = false;
  modalTitle = '新建配置';
  editMode = false;
  editingTeamId: string | null = null;
  editingCredentialName: string | null = null;
  builtinModels = BUILTIN_MODELS;
  keyModalVisible = false;
  generatedKey = '';

  constructor(
    private fb: FormBuilder,
    private credentialService: CredentialService,
    private teamService: TeamService,
    private keyService: KeyService,
    private modelService: ModelService,
    private message: NzMessageService,
    private modal: NzModalService
  ) {
    this.configForm = this.fb.group({
      credentialName: ['', Validators.required],
      apiBase: ['', Validators.required],
      apiKey: ['', Validators.required],
      teamName: ['', Validators.required],
      models: [[], Validators.required]
    });
  }

  ngOnInit(): void {
    this.loadAll();
  }

  loadAll(): void {
    this.loading = true;
    this.credentialService.list().subscribe({
      next: (credRes) => {
        this.credentials = credRes.credentials || [];
        this.teamService.list().subscribe({
          next: (teamRes) => {
            this.teams = teamRes || [];
            this.keyService.list(1, 200).subscribe({
              next: (keyRes) => {
                this.keys = keyRes.keys || [];
                this.buildConfigs();
                this.loading = false;
              },
              error: () => {
                this.keys = [];
                this.buildConfigs();
                this.loading = false;
              }
            });
          },
          error: () => {
            this.teams = [];
            this.buildConfigs();
            this.loading = false;
          }
        });
      },
      error: () => {
        this.credentials = [];
        this.buildConfigs();
        this.loading = false;
      }
    });
  }

  buildConfigs(): void {
    this.configs = this.teams.map(team => {
      const credName = team.metadata?.['model_config']?.['defaultconfig']?.['openai']?.['litellm_credentials'] as string | undefined;
      const credential = credName
        ? this.credentials.find(c => c.credential_name === credName)
        : undefined;
      const teamKeys = this.keys.filter(k => k.team_id === team.team_id);
      return { team, credential, keys: teamKeys };
    });
  }

  openModal(mode: 'create' | 'edit', item?: QuickConfigItem): void {
    this.editMode = mode === 'edit';
    this.modalTitle = this.editMode ? '编辑配置' : '新建配置';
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

  closeKeyModal(): void {
    this.keyModalVisible = false;
    this.generatedKey = '';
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
        const deploymentObservables = v.models.map((model: string) =>
          this.modelService.create({
            model_name: model,
            litellm_params: {
              model: model,
              api_base: 'https://api.example.com',
              api_key: 'sk-placeholder',
              custom_llm_provider: 'openai'
            }
          })
        );

        forkJoin(deploymentObservables).subscribe({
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
              next: (team) => {
                this.keyService.generate({
                  team_id: team.team_id,
                  key_alias: `${v.teamName}-key`,
                  models: v.models
                }).subscribe({
                  next: (res) => {
                    this.submitting = false;
                    this.generatedKey = res.key;
                    this.keyModalVisible = true;
                    this.closeModal();
                    this.loadAll();
                  },
                  error: (err) => {
                    this.submitting = false;
                    this.message.error('密钥生成失败: ' + (err?.error?.detail || err.message));
                  }
                });
              },
              error: (err) => {
                this.submitting = false;
                this.message.error('分组创建失败: ' + (err?.error?.detail || err.message));
              }
            });
          },
          error: (err) => {
            this.submitting = false;
            this.message.error('模型部署创建失败: ' + (err?.error?.detail || err.message));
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
          credential_name: credName,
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
                      litellm_credentials: credName
                    }
                  }
                }
              }
            }).subscribe({
              next: () => {
                this.submitting = false;
                this.message.success('配置更新成功');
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

  onDelete(item: QuickConfigItem): void {
    this.modal.confirm({
      nzTitle: '确认删除',
      nzContent: `确定要删除配置 "${item.team.team_alias}" 吗？此操作将同时删除关联的凭证、密钥和分组。`,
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
                this.message.error('删除密钥失败: ' + detail);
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
}
