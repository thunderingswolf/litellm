import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { UserService } from '../../core/services/user.service';
import { UserInfo } from '../../core/models/api.types';
import { NzCardModule } from 'ng-zorro-antd/card';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzDescriptionsModule } from 'ng-zorro-antd/descriptions';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzSpinModule } from 'ng-zorro-antd/spin';
import { NzMessageModule, NzMessageService } from 'ng-zorro-antd/message';
import { NzTableModule } from 'ng-zorro-antd/table';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-account',
  standalone: true,
  imports: [
    CommonModule, NzCardModule, NzButtonModule, NzDescriptionsModule,
    NzTagModule, NzIconModule, NzSpinModule, NzMessageModule, NzTableModule
  ],
  templateUrl: './account.component.html',
  styleUrls: ['./account.component.less']
})
export class AccountComponent implements OnInit {
  userInfo: UserInfo | null = null;
  loading = false;

  constructor(
    private userService: UserService,
    private authService: AuthService,
    private router: Router,
    private message: NzMessageService
  ) {}

  ngOnInit(): void {
    this.loading = true;
    this.userService.getInfo().subscribe({
      next: (info) => {
        this.userInfo = info;
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.message.error('获取用户信息失败: ' + (err?.error?.detail || err.message));
      }
    });
  }

  logout(): void {
    this.authService.logout();
  }
}
