import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl, ReactiveFormsModule } from '@angular/forms';
import { NzDatePickerModule } from 'ng-zorro-antd/date-picker';

@Component({
  selector: 'app-date-range-filter',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, NzDatePickerModule],
  template: `
    <nz-range-picker
      [formControl]="$any(control)"
      [nzPlaceHolder]="placeHolder"
      [nzFormat]="format"
      nzPlacement="bottomLeft"
      [nzBackdrop]="true"
      style="width: 100%"
    ></nz-range-picker>
  `
})
export class DateRangeFilterComponent {
  @Input() control!: AbstractControl;
  @Input() placeHolder: string[] = ['开始日期', '结束日期'];
  @Input() format = 'yyyy-MM-dd';
}
