import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { FilterStatus, Task, TaskItemStatus } from '../../models/task.model';
import { TaskService } from '../../services/task.service';
import { TaskListComponent } from './task-list.component';

const makeTask = (overrides: Partial<Task> = {}): Task => ({
  id: 'task-1',
  title: 'Sample task',
  description: '',
  status: TaskItemStatus.Active,
  createdAt: '2025-01-15T10:00:00Z',
  updatedAt: '2025-01-15T10:00:00Z',
  ...overrides,
});

describe('TaskListComponent', () => {
  let fixture: ComponentFixture<TaskListComponent>;
  let component: TaskListComponent;
  let taskServiceSpy: jasmine.SpyObj<TaskService>;

  beforeEach(async () => {
    taskServiceSpy = jasmine.createSpyObj('TaskService', [
      'loadTasks',
      'setFilter',
      'toggleStatus',
      'deleteTask',
      'clearError',
    ]);

    // Wire up the signal-based properties the template reads
    const tasks = [makeTask()];
    Object.defineProperty(taskServiceSpy, 'filteredTasks', {
      get: () => tasks,
    });
    Object.defineProperty(taskServiceSpy, 'filter', {
      get: () => signal(FilterStatus.All).asReadonly(),
    });
    Object.defineProperty(taskServiceSpy, 'counts', {
      get: () =>
        signal({
          [FilterStatus.All]: 1,
          [FilterStatus.Active]: 1,
          [FilterStatus.Completed]: 0,
        }).asReadonly(),
    });
    Object.defineProperty(taskServiceSpy, 'loading', {
      get: () => signal(false).asReadonly(),
    });
    Object.defineProperty(taskServiceSpy, 'error', {
      get: () => signal(null).asReadonly(),
    });

    await TestBed.configureTestingModule({
      imports: [TaskListComponent],
      providers: [{ provide: TaskService, useValue: taskServiceSpy }],
    }).compileComponents();

    fixture = TestBed.createComponent(TaskListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should call loadTasks on init', () => {
    expect(taskServiceSpy.loadTasks).toHaveBeenCalledOnceWith();
  });

  it('should render task titles', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.textContent).toContain('Sample task');
  });

  it('should open create form when "New task" button is clicked', () => {
    const button = fixture.nativeElement.querySelector('.btn.btn-primary');
    button.click();
    expect(component.showForm).toBeTrue();
    expect(component.editingTask).toBeNull();
  });

  it('should open edit form with the correct task', () => {
    const task = makeTask({ title: 'Task to edit' });
    component.openEditForm(task);
    expect(component.showForm).toBeTrue();
    expect(component.editingTask).toEqual(task);
  });

  it('should close form on cancel', () => {
    component.showForm = true;
    component.editingTask = makeTask();
    component.closeForm();
    expect(component.showForm).toBeFalse();
    expect(component.editingTask).toBeNull();
  });

  it('should call toggleStatus on the service', () => {
    const task = makeTask();
    taskServiceSpy.toggleStatus.and.returnValue(of(task));
    component.toggleStatus(task);
    expect(taskServiceSpy.toggleStatus).toHaveBeenCalledWith(task);
  });

  it('should call deleteTask and clear deletingId on success', () => {
    const task = makeTask({ id: 'del-1' });
    taskServiceSpy.deleteTask.and.returnValue(of(void 0));

    component.deleteTask(task);

    expect(taskServiceSpy.deleteTask).toHaveBeenCalledWith('del-1');
    expect(component.deletingId).toBeNull();
  });

  it('should clear deletingId if deleteTask errors', () => {
    const task = makeTask({ id: 'err-1' });
    taskServiceSpy.deleteTask.and.returnValue(
      throwError(() => new Error('Network error')),
    );

    component.deleteTask(task);

    expect(component.deletingId).toBeNull();
  });

  it('should not start a second delete while one is in progress', () => {
    const task = makeTask({ id: 'busy-1' });
    component.deletingId = 'busy-1';
    component.deleteTask(task);
    expect(taskServiceSpy.deleteTask).not.toHaveBeenCalled();
  });

  it('should set filter on service when tab is clicked', () => {
    component.setFilter(FilterStatus.Completed);
    expect(taskServiceSpy.setFilter).toHaveBeenCalledWith(FilterStatus.Completed);
  });
});
