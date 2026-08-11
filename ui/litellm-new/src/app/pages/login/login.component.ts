import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzCardModule } from 'ng-zorro-antd/card';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzMessageModule, NzMessageService } from 'ng-zorro-antd/message';
import { NzSpinModule } from 'ng-zorro-antd/spin';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, NzFormModule, NzInputModule, NzButtonModule, NzCardModule, NzIconModule, NzMessageModule, NzSpinModule],
  template: `
    <div class="login-container">
      <div class="login-bg"></div>
      <nz-card class="login-card" [nzBordered]="false">
        <div class="login-header">
          <div class="logo">AI</div>
          <h2>天融信大模型网关系统</h2>
          <p>请使用管理员账号登录</p>
        </div>
        <form nz-form [formGroup]="loginForm" (ngSubmit)="onSubmit()">
          <nz-form-item>
            <nz-form-control nzErrorTip="请输入用户名">
              <nz-input-group nzPrefixIcon="user">
                <input type="text" nz-input formControlName="username" placeholder="用户名" />
              </nz-input-group>
            </nz-form-control>
          </nz-form-item>
          <nz-form-item>
            <nz-form-control nzErrorTip="请输入密码">
              <nz-input-group nzPrefixIcon="lock">
                <input type="password" nz-input formControlName="password" placeholder="密码" />
              </nz-input-group>
            </nz-form-control>
          </nz-form-item>
          <nz-form-item>
            <button nz-button nzType="primary" [nzLoading]="loading" [disabled]="loginForm.invalid" class="login-btn">
              登录
            </button>
          </nz-form-item>
        </form>
      </nz-card>
    </div>
  `,
  styles: [`
    .login-container {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      position: relative;
      overflow: hidden;
    }
    .login-bg {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: linear-gradient(135deg, #1a0a0c 0%, #3a1518 50%, #1a1a2e 100%);
    }
    .login-card {
      width: 400px;
      position: relative;
      z-index: 1;
      border-radius: 8px;
      box-shadow: 0 8px 32px rgba(0,0,0,0.25);
    }
    .login-header {
      text-align: center;
      margin-bottom: 32px;
    }
    .logo {
      width: 56px;
      height: 56px;
      background: #c41e24;
      color: #fff;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 8px;
      font-size: 20px;
      font-weight: bold;
      margin: 0 auto 16px;
    }
    .login-header h2 {
      color: #1a1a2e;
      font-size: 22px;
      margin-bottom: 8px;
    }
    .login-header p {
      color: #888;
      font-size: 14px;
    }
    .login-btn {
      width: 100%;
      height: 40px;
      font-size: 16px;
      border-radius: 4px;
    }
  `]
})
export class LoginComponent {
  loginForm: FormGroup;
  loading = false;

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private router: Router,
    private message: NzMessageService
  ) {
    this.loginForm = this.fb.group({
      username: ['', [Validators.required]],
      password: ['', [Validators.required]]
    });
  }

  onSubmit(): void {
    if (this.loginForm.invalid) return;
    this.loading = true;
    const { username, password } = this.loginForm.value;
    this.authService.login({ username, password }).subscribe({
      next: () => {
        this.loading = false;
        this.router.navigate(['/model-list']);
      },
      error: (err) => {
        this.loading = false;
        const msg = err?.error?.detail?.error || err?.error?.message || '登录失败，请检查用户名和密码';
        this.message.error(msg);
      }
    });
  }
}
