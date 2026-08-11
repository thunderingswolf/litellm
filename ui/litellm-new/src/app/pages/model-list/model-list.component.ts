import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ListPageBase } from '../../core/base/list-page.base';
import { ModelService } from '../../core/services/model.service';
import { Deployment } from '../../core/models/api.types';
import { NzCardModule } from 'ng-zorro-antd/card';
import { NzTableModule } from 'ng-zorro-antd/table';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { NzSpinModule } from 'ng-zorro-antd/spin';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzModalModule } from 'ng-zorro-antd/modal';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { NzPopconfirmModule } from 'ng-zorro-antd/popconfirm';
import { NzMessageModule, NzMessageService } from 'ng-zorro-antd/message';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-model-list',
  standalone: true,
  imports: [
    CommonModule, ReactiveFormsModule, NzCardModule, NzTableModule, NzTagModule,
    NzSpinModule, NzIconModule, NzButtonModule, NzModalModule, NzFormModule,
    NzInputModule, NzSelectModule, NzPopconfirmModule, NzMessageModule
  ],
  templateUrl: './model-list.component.html',
  styleUrls: ['./model-list.component.less']
})
export class ModelListComponent extends ListPageBase implements OnInit {
  models: Deployment[] = [];
  addModalVisible = false;
  detailModalVisible = false;
  addForm: FormGroup;
  selectedModel: Deployment | null = null;

  constructor(
    private fb: FormBuilder,
    private modelService: ModelService,
    private message: NzMessageService
  ) {
    super();
    this.addForm = this.fb.group({
      model_name: ['']
    });
  }

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.loadModels();
  }

  override onPageChange(p: number): void {
    this.page = p;
    // 前端分页，nz-table 自动处理数据切片，无需重新加载
  }

  loadModels(): void {
    this.loading = true;
    this.modelService.list().subscribe({
      next: (res) => {
        this.models = res.data || [];
        this.total = this.models.length;
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.message.error('加载模型列表失败: ' + (err?.error?.detail || err.message));
      }
    });
  }

  getProvider(model: Deployment): string {
    return model.litellm_params?.custom_llm_provider || 'openai';
  }

  getApiBase(model: Deployment): string {
    return model.litellm_params?.api_base || '-';
  }

  isDbModel(model: Deployment): boolean {
    return model.model_info?.db_model === true;
  }

  openAddModal(): void {
    this.addForm.reset();
    this.addModalVisible = true;
  }

  closeAddModal(): void {
    this.addModalVisible = false;
  }

  onAddSubmit(): void {
    const v = this.addForm.value;
    if (!v.model_name) {
      this.message.warning('请填写模型名称');
      return;
    }
    const payload: Deployment = {
      model_name: v.model_name,
      litellm_params: {
        model: v.model_name,
        api_base: 'https://placeholder.example.com',
        api_key: '123456',
        custom_llm_provider: 'openai'
      }
    };
    this.modelService.create(payload).subscribe({
      next: () => {
        this.message.success('添加成功');
        this.closeAddModal();
        this.loadModels();
      },
      error: (err) => {
        this.message.error('添加失败: ' + (err?.error?.detail || err.message));
      }
    });
  }

  showDetail(model: Deployment): void {
    this.selectedModel = model;
    this.detailModalVisible = true;
  }

  closeDetail(): void {
    this.detailModalVisible = false;
    this.selectedModel = null;
  }

  onDelete(model: Deployment): void {
    const id = model.model_info?.id;
    if (!id) {
      this.message.warning('该模型没有ID，无法删除');
      return;
    }
    this.modelService.delete(id).subscribe({
      next: () => {
        this.message.success('删除成功');
        this.loadModels();
      },
      error: (err) => {
        this.message.error('删除失败: ' + (err?.error?.detail || err.message));
      }
    });
  }
}
