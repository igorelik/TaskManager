import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../environments/environment';
import { FilterStatus, Task, TaskItemStatus } from '../models/task.model';
import { TaskService } from './task.service';

const API_URL = `${environment.apiUrl}/tasks`;

const mockTask = (overrides: Partial<Task> = {}): Task => ({
  id: 'abc-123',
  title: 'Write unit tests',
  description: 'Cover the happy paths first',
  status: TaskItemStatus.Active,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  ...overrides,
});

describe('TaskService', () => {
  let service: TaskService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(TaskService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  // ── loadTasks ──────────────────────────────────────────────────────────────

  it('should load tasks and update signal', () => {
    const tasks = [mockTask(), mockTask({ id: 'def-456', title: 'Deploy' })];

    service.loadTasks();

    const req = httpMock.expectOne(API_URL);
    expect(req.request.method).toBe('GET');
    req.flush(tasks);

    expect(service.tasks()).toEqual(tasks);
    expect(service.loading()).toBeFalse();
    expect(service.error()).toBeNull();
  });

  it('should set error signal when loadTasks fails', () => {
    service.loadTasks();

    const req = httpMock.expectOne(API_URL);
    req.flush(null, { status: 0, statusText: 'Unknown Error' });

    expect(service.error()).toContain('Cannot reach the server');
    expect(service.tasks()).toEqual([]);
  });

  // ── createTask ─────────────────────────────────────────────────────────────

  it('should create a task and prepend it to the list', () => {
    const existing = mockTask({ id: 'existing' });
    const created = mockTask({ id: 'new-1', title: 'Brand new task' });

    // Seed existing tasks
    service.loadTasks();
    httpMock.expectOne(API_URL).flush([existing]);

    service.createTask({ title: 'Brand new task', description: '' }).subscribe();

    const req = httpMock.expectOne(API_URL);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ title: 'Brand new task', description: '' });
    req.flush(created);

    const tasks = service.tasks();
    expect(tasks.length).toBe(2);
    expect(tasks[0].id).toBe('new-1', 'new task should be at the front');
  });

  // ── updateTask ─────────────────────────────────────────────────────────────

  it('should update a task in place', () => {
    const original = mockTask({ id: 'upd-1', title: 'Old title' });
    const updated = { ...original, title: 'New title', status: TaskItemStatus.Completed };

    service.loadTasks();
    httpMock.expectOne(API_URL).flush([original]);

    service
      .updateTask('upd-1', {
        title: 'New title',
        description: '',
        status: TaskItemStatus.Completed,
      })
      .subscribe();

    const req = httpMock.expectOne(`${API_URL}/upd-1`);
    expect(req.request.method).toBe('PUT');
    req.flush(updated);

    expect(service.tasks()[0].title).toBe('New title');
    expect(service.tasks()[0].status).toBe(TaskItemStatus.Completed);
  });

  // ── deleteTask ─────────────────────────────────────────────────────────────

  it('should remove the task from the signal after deletion', () => {
    const task = mockTask({ id: 'del-1' });

    service.loadTasks();
    httpMock.expectOne(API_URL).flush([task]);

    service.deleteTask('del-1').subscribe();

    const req = httpMock.expectOne(`${API_URL}/del-1`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });

    expect(service.tasks()).toEqual([]);
  });

  // ── toggleStatus ───────────────────────────────────────────────────────────

  it('should toggle Active → Completed', () => {
    const task = mockTask({ id: 'tog-1', status: TaskItemStatus.Active });
    const toggled = { ...task, status: TaskItemStatus.Completed };

    service.loadTasks();
    httpMock.expectOne(API_URL).flush([task]);

    service.toggleStatus(task).subscribe();

    const req = httpMock.expectOne(`${API_URL}/tog-1`);
    expect(req.request.body.status).toBe(TaskItemStatus.Completed);
    req.flush(toggled);

    expect(service.tasks()[0].status).toBe(TaskItemStatus.Completed);
  });

  // ── filteredTasks ──────────────────────────────────────────────────────────

  it('should filter to active tasks only', () => {
    const active = mockTask({ id: '1', status: TaskItemStatus.Active });
    const done = mockTask({ id: '2', status: TaskItemStatus.Completed });

    service.loadTasks();
    httpMock.expectOne(API_URL).flush([active, done]);

    service.setFilter(FilterStatus.Active);

    expect(service.filteredTasks()).toEqual([active]);
  });

  it('should filter to completed tasks only', () => {
    const active = mockTask({ id: '1', status: TaskItemStatus.Active });
    const done = mockTask({ id: '2', status: TaskItemStatus.Completed });

    service.loadTasks();
    httpMock.expectOne(API_URL).flush([active, done]);

    service.setFilter(FilterStatus.Completed);

    expect(service.filteredTasks()).toEqual([done]);
  });

  it('should return all tasks when filter is "all"', () => {
    const tasks = [
      mockTask({ id: '1' }),
      mockTask({ id: '2', status: TaskItemStatus.Completed }),
    ];

    service.loadTasks();
    httpMock.expectOne(API_URL).flush(tasks);

    service.setFilter(FilterStatus.All);

    expect(service.filteredTasks().length).toBe(2);
  });

  // ── counts ─────────────────────────────────────────────────────────────────

  it('should compute counts correctly', () => {
    const tasks = [
      mockTask({ status: TaskItemStatus.Active }),
      mockTask({ status: TaskItemStatus.Active }),
      mockTask({ status: TaskItemStatus.Completed }),
    ];

    service.loadTasks();
    httpMock.expectOne(API_URL).flush(tasks);

    expect(service.counts()).toEqual({
      [FilterStatus.All]: 3,
      [FilterStatus.Active]: 2,
      [FilterStatus.Completed]: 1,
    });
  });
});
