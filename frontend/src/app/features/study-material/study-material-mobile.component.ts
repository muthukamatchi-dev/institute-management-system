import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DataService } from '../../services/data.service';
import { ToastService } from '../../services/toast.service';
import { StudyMaterialComponent } from './study-material.component';
import { ModalComponent } from '../../shared/ui/modal.component';
import { BadgeComponent } from '../../shared/ui/badge.component';
import { CustomFieldsRendererComponent } from '../../shared/ui/custom-fields-renderer.component';
import { GDriveEmbedPipe } from '../../shared/pipes/gdrive.pipe';

@Component({
  selector: 'app-study-material-mobile',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ModalComponent,
    BadgeComponent,
    CustomFieldsRendererComponent,
    GDriveEmbedPipe
  ],
  templateUrl: './study-material-mobile.component.html'
})
export class StudyMaterialMobileComponent extends StudyMaterialComponent {
  constructor(dataService: DataService, toastService: ToastService) {
    super(dataService, toastService);
  }
}
