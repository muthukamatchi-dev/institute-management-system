import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { DataService } from '../../services/data.service';
import { ToastService } from '../../services/toast.service';
import { ModalComponent } from '../../shared/ui/modal.component';
import { ProgramListComponent } from './program-list.component';

@Component({
  selector: 'app-program-list-mobile',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, ModalComponent],
  templateUrl: './program-list-mobile.component.html'
})
export class ProgramListMobileComponent extends ProgramListComponent {
  constructor(
    dataService: DataService,
    toastService: ToastService,
    router: Router
  ) {
    super(dataService, toastService, router);
  }
}
