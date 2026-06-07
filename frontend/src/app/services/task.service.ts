import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, tap, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  CreateTaskRequest,
  FilterStatus,
  Task,
  TaskItemStatus,
  UpdateTaskRequest,
} from '../models/task.model';

@Injectable({ providedIn: 'root' })
export class TaskService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/tasks`;

  // Signal-based state. Components read from the public readonly signals;
  // only this service mutates the private ones.
  private readonly _tasks = signal<Task[]>([]);
  private readonly _loading = signal(false);
  private readonly _error = signal<string | null>(null);
  private readonly _filter = signal<FilterStatus>(FilterStatus.All);

  readonly tasks = this._tasks.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();
  readonly filter = this._filter.asReadonly();

  readonly filteredTasks = computed(() => {
    const filter = this._filter();
    const tasks = this._tasks();

    switch (filter) {
      case FilterStatus.Active:
        return tasks.filter((t) => t.status === TaskItemStatus.Active);
      case FilterStatus.Completed:
        return tasks.filter((t) => t.status === TaskItemStatus.Completed);
      default:
        return tasks;
    }
  });

  readonly counts = computed(() => {
    const tasks = this._tasks();
    return {
      [FilterStatus.All]: tasks.length,
      [FilterStatus.Active]: tasks.filter((t) => t.status === TaskItemStatus.Active).length,
      [FilterStatus.Completed]: tasks.filter((t) => t.status === TaskItemStatus.Completed).length,
    };
  });

  loadTasks(): void {
    this._loading.set(true);
    this._error.set(null);

    this.http
      .get<Task[]>(this.apiUrl)
      .pipe(
        tap((tasks) => {
          this._tasks.set(tasks);
          this._loading.set(false);
        }),
        catchError((err) => this.handleError(err)),
      )
      .subscribe();
  }

  createTask(request: CreateTaskRequest): Observable<Task> {
    return this.http.post<Task>(this.apiUrl, request).pipe(
      tap((created) => {
        this._tasks.update((tasks) => [created, ...tasks]);
      }),
      catchError((err) => this.handleError(err)),
    );
  }

  updateTask(id: string, request: UpdateTaskRequest): Observable<Task> {
    return this.http.put<Task>(`${this.apiUrl}/${id}`, request).pipe(
      tap((updated) => {
        this._tasks.update((tasks) =>
          tasks.map((t) => (t.id === id ? updated : t)),
        );
      }),
      catchError((err) => this.handleError(err)),
    );
  }

  deleteTask(id: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`).pipe(
      tap(() => {
        this._tasks.update((tasks) => tasks.filter((t) => t.id !== id));
      }),
      catchError((err) => this.handleError(err)),
    );
  }

  toggleStatus(task: Task): Observable<Task> {
    const request: UpdateTaskRequest = {
      title: task.title,
      description: task.description,
      status:
        task.status === TaskItemStatus.Active
          ? TaskItemStatus.Completed
          : TaskItemStatus.Active,
    };
    return this.updateTask(task.id, request);
  }

  setFilter(filter: FilterStatus): void {
    this._filter.set(filter);
  }

  clearError(): void {
    this._error.set(null);
  }

  private handleError(err: HttpErrorResponse): Observable<never> {
    let message = 'Something went wrong. Please try again.';

    if (err.status === 0) {
      message = 'Cannot reach the server. Is the backend running?';
    } else if (err.status === 404) {
      message = 'Task not found.';
    } else if (err.status === 400 && err.error?.errors) {
      // ASP.NET Core validation error shape
      const validationErrors = Object.values(err.error.errors).flat();
      message = (validationErrors as string[]).join(' ');
    } else if (err.error?.title) {
      message = err.error.title;
    }

    this._error.set(message);
    this._loading.set(false);
    return throwError(() => new Error(message));
  }
}
