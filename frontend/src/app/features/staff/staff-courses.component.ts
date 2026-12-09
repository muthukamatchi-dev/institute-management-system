import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DataService } from '../../services/data.service';
import { ToastService } from '../../services/toast.service';
import { BACKEND_URL } from '../../../environments/environment';

@Component({
  selector: 'app-staff-courses',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="p-4 sm:p-6 space-y-8">
      <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <h1 class="text-2xl sm:text-3xl font-black text-slate-800 dark:text-white tracking-tight">Assigned Subjects</h1>
          <p class="text-slate-500 dark:text-slate-400 font-medium text-xs sm:text-sm mt-1">Courses you are currently instructing</p>
        </div>

        <div class="relative w-full lg:w-96">
          <span class="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">🔍</span>
          <input type="text" [(ngModel)]="searchTerm" placeholder="Search assigned courses..."
                 class="w-full pl-12 pr-4 py-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl outline-none focus:ring-4 focus:ring-primary-500/5 transition-all font-black text-[10px] uppercase tracking-widest text-slate-800 dark:text-white">
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
        <div *ngFor="let course of filteredCourses()" 
             class="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-soft overflow-hidden group hover:border-primary-500/30 transition-all relative flex flex-col justify-between">
          <div>
            <div class="aspect-video relative overflow-hidden">
              <img [src]="course.image_url || 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=800&auto=format&fit=crop&q=60'" 
                   class="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700">
              <div class="absolute inset-0 bg-gradient-to-t from-slate-900/90 via-slate-900/30 to-transparent"></div>
              <div class="absolute bottom-5 left-6 right-6">
                <div class="flex items-center gap-2 flex-wrap mb-1">
                  <span class="px-3 py-1 bg-white/10 backdrop-blur-md text-white text-[9px] font-black rounded-lg uppercase tracking-[0.2em] border border-white/10">
                    {{ course.course_id }}
                  </span>
                  <span *ngIf="isStandardCourse(course)" 
                        class="px-2.5 py-1 bg-indigo-500/30 backdrop-blur-md text-indigo-200 text-[9px] font-black rounded-lg uppercase tracking-wider border border-indigo-400/30">
                    Standard Course
                  </span>
                </div>
                <h3 class="text-white font-black text-xl sm:text-2xl mt-1.5 truncate group-hover:text-primary-400 transition-colors">{{ course.name }}</h3>
              </div>
              
              <button (click)="viewSyllabus(course)" 
                      class="absolute top-5 right-5 w-11 h-11 bg-white/10 backdrop-blur-md rounded-2xl flex items-center justify-center text-white border border-white/10 hover:bg-white/20 transition-all sm:opacity-0 group-hover:opacity-100"
                      title="View Syllabus">
                👁️
              </button>
            </div>

            <div class="p-6 sm:p-7 space-y-5">
              <div class="flex items-center justify-between">
                <span class="text-slate-400 font-black uppercase tracking-[0.2em] text-[10px]">Course Duration</span>
                <span class="px-3.5 py-1.5 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-white font-black text-xs rounded-xl">{{ course.duration || 'N/A' }}</span>
              </div>

              <!-- Standard Course Subjects -->
              <div *ngIf="isStandardCourse(course)" class="pt-4 border-t border-slate-100 dark:border-slate-800/80 space-y-3">
                <div class="flex items-center justify-between">
                  <span class="text-slate-400 font-black uppercase tracking-[0.2em] text-[10px] flex items-center gap-1.5">
                    <span>📖</span> Course Subjects
                  </span>
                  <span *ngIf="getHandledSubjects(course).length > 0" 
                        class="px-2.5 py-0.5 bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-[9px] font-black rounded-lg uppercase tracking-wider flex items-center gap-1.5 shadow-sm">
                    <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    Handling {{ getHandledSubjects(course).length }}
                  </span>
                </div>

                <!-- Subject Badges -->
                <div class="flex flex-wrap gap-2 pt-1">
                  <ng-container *ngFor="let sub of getCourseSubjects(course)">
                    <!-- Handled Subject (Prominently Highlighted) -->
                    <div *ngIf="isSubjectHandled(course, sub)" 
                         class="px-3 py-1.5 bg-gradient-to-r from-emerald-500/20 via-teal-500/15 to-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-2 border-emerald-500/50 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-md shadow-emerald-500/10 ring-2 ring-emerald-500/20">
                      <span class="text-xs">✨</span>
                      <span>{{ sub }}</span>
                      <span class="px-1.5 py-0.5 bg-emerald-500 text-white text-[8px] font-black uppercase tracking-wider rounded-md ml-0.5">
                        Handling
                      </span>
                    </div>

                    <!-- Other Subjects of the Course (Muted) -->
                    <div *ngIf="!isSubjectHandled(course, sub)" 
                         class="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800/40 text-slate-400 dark:text-slate-500 border border-slate-200/80 dark:border-slate-800 rounded-xl text-xs font-bold">
                      {{ sub }}
                    </div>
                  </ng-container>

                  <div *ngIf="getCourseSubjects(course).length === 0" class="text-slate-400 text-xs italic">
                    No subjects defined
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div *ngIf="filteredCourses().length === 0" class="py-20 flex flex-col items-center justify-center text-center opacity-40">
        <span class="text-6xl mb-6">📚</span>
        <p class="text-slate-500 font-black text-xl uppercase tracking-widest">No Courses Found</p>
      </div>
    </div>
  `
})
export class StaffCoursesComponent implements OnInit {
  courses: any[] = [];
  myBatches: any[] = [];
  searchTerm: string = '';

  constructor(protected dataService: DataService, protected toastService: ToastService) { }

  ngOnInit() {
    this.dataService.getMyCourses().subscribe(res => {
      this.courses = res?.data || [];
    });
    this.dataService.getMyBatches().subscribe(res => {
      this.myBatches = res?.data || [];
    });
  }

  filteredCourses() {
    if (!this.searchTerm) return this.courses;
    const term = this.searchTerm.toLowerCase();
    return this.courses.filter(c =>
      (c.name && c.name.toLowerCase().includes(term)) ||
      (c.course_id && c.course_id.toLowerCase().includes(term))
    );
  }

  isStandardCourse(course: any): boolean {
    const type = course?.course_type || course?.courseType;
    return String(type || '').toLowerCase() === 'standard';
  }

  getCourseSubjects(course: any): string[] {
    if (!course?.subjects) return [];
    if (Array.isArray(course.subjects)) {
      return course.subjects.map((s: any) => typeof s === 'string' ? s : s?.name).filter(Boolean);
    }
    if (typeof course.subjects === 'string') {
      try {
        const parsed = JSON.parse(course.subjects);
        if (Array.isArray(parsed)) {
          return parsed.map((s: any) => typeof s === 'string' ? s : s?.name).filter(Boolean);
        }
      } catch {
        return course.subjects.split(',').map((s: string) => s.trim()).filter(Boolean);
      }
    }
    return [];
  }

  getHandledSubjects(course: any): string[] {
    const handledSet = new Set<string>();

    // 1. From course.handled_subjects or course.handledSubjects (from backend)
    const backendHandled = course?.handled_subjects || course?.handledSubjects || [];
    if (Array.isArray(backendHandled)) {
      backendHandled.forEach((s: any) => {
        if (s) handledSet.add(String(s).trim().toLowerCase());
      });
    }

    // 2. From assigned batches
    if (this.myBatches && this.myBatches.length > 0) {
      this.myBatches.forEach((batch: any) => {
        if (!batch?.subject) return;
        const batchSub = String(batch.subject).trim().toLowerCase();
        // Check if batch is for this course or a cross-grade batch (course_id is null or matches)
        if (!batch.course_id || String(batch.course_id) === String(course.id)) {
          handledSet.add(batchSub);
        }
      });
    }

    const courseSubs = this.getCourseSubjects(course);
    return courseSubs.filter(sub => handledSet.has(sub.trim().toLowerCase()));
  }

  isSubjectHandled(course: any, subjectName: string): boolean {
    if (!subjectName) return false;
    const handled = this.getHandledSubjects(course);
    const target = subjectName.trim().toLowerCase();
    return handled.some(h => h.trim().toLowerCase() === target);
  }

  viewSyllabus(course: any) {
    if (course.syllabus_path) {
      const normalizedPath = course.syllabus_path.startsWith('/') ? course.syllabus_path.slice(1) : course.syllabus_path;
      window.open(`${BACKEND_URL}/${normalizedPath}`, '_blank');
      this.toastService.info(`Opening syllabus for ${course.name}`);
    } else {
      this.toastService.warning('Syllabus not uploaded for this course yet.');
    }
  }
}
