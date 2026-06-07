import { Component, OnInit, inject } from '@angular/core';
import { DatePipe, LowerCasePipe } from '@angular/common';
import {
  FilterStatus,
  Task,
  filterStatusLabels,
  TaskItemStatus,
} from '../../models/task.model';
import { TaskService } from '../../services/task.service';
import { TaskFormComponent } from '../task-form/task-form.component';

@Component({
  selector: 'app-task-list',
  standalone: true,
  imports: [TaskFormComponent, DatePipe, LowerCasePipe],
  templateUrl: './task-list.component.html',
  styleUrl: './task-list.component.scss',
})
export class TaskListComponent implements OnInit {
  readonly taskService = inject(TaskService);

  showForm = false;
  editingTask: Task | null = null;
  deletingId: string | null = null;

  ngOnInit(): void {
    this.taskService.loadTasks();
  }

  openCreateForm(): void {
    this.editingTask = null;
    this.showForm = true;
  }

  openEditForm(task: Task): void {
    this.editingTask = task;
    this.showForm = true;
  }

  closeForm(): void {
    this.showForm = false;
    this.editingTask = null;
  }

  onFormSaved(): void {
    this.closeForm();
  }

  toggleStatus(task: Task): void {
    this.taskService.toggleStatus(task).subscribe();
  }

  deleteTask(task: Task): void {
    if (this.deletingId) return;
    this.deletingId = task.id;

    this.taskService.deleteTask(task.id).subscribe({
      next: () => (this.deletingId = null),
      error: () => (this.deletingId = null),
    });
  }

  setFilter(filter: FilterStatus): void {
    this.taskService.setFilter(filter);
  }

  readonly FilterStatus = FilterStatus;
  readonly TaskItemStatus = TaskItemStatus;
  readonly filterLabels = filterStatusLabels;

  readonly filters: FilterStatus[] = [
    FilterStatus.All,
    FilterStatus.Active,
    FilterStatus.Completed,
  ];
}
