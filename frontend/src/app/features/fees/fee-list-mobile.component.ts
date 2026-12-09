import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DataService } from '../../services/data.service';
import { ToastService } from '../../services/toast.service';
import { ModalComponent } from '../../shared/ui/modal.component';
import { CustomFieldsRendererComponent } from '../../shared/ui/custom-fields-renderer.component';
import { BadgeComponent } from '../../shared/ui/badge.component';
import { DatePickerComponent } from '../../shared/ui/date-picker.component';
import { DomSanitizer } from '@angular/platform-browser';
import { FeeListComponent } from './fee-list.component';

@Component({
  selector: 'app-fee-list-mobile',
  standalone: true,
  imports: [CommonModule, FormsModule, ModalComponent, CustomFieldsRendererComponent, DatePickerComponent, BadgeComponent],
  templateUrl: './fee-list-mobile.component.html'
})
export class FeeListMobileComponent extends FeeListComponent {
  constructor(dataService: DataService, toastService: ToastService, sanitizer: DomSanitizer) {
    super(dataService, toastService, sanitizer);
  }
}

