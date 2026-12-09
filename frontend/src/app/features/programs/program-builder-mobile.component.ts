import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { DataService } from '../../services/data.service';
import { ToastService } from '../../services/toast.service';
import { ModalComponent } from '../../shared/ui/modal.component';
import { SearchableSelectComponent } from '../../shared/ui/searchable-select.component';
import { ProgramBuilderComponent } from './program-builder.component';

@Component({
  selector: 'app-program-builder-mobile',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, ModalComponent, SearchableSelectComponent],
  templateUrl: './program-builder-mobile.component.html'
})
export class ProgramBuilderMobileComponent extends ProgramBuilderComponent {
  constructor(
    route: ActivatedRoute,
    router: Router,
    dataService: DataService,
    toastService: ToastService
  ) {
    super(route, router, dataService, toastService);
  }
}
