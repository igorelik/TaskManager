import {
  Component,
  EventEmitter,
  Input,
  OnInit,
  Output,
  inject,
} from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Task } from '../../models/task.model';
import { TaskService } from '../../services/task.service';

@Component({
  selector: 'app-task-form',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './task-form.component.html',
  styleUrl: './task-form.component.scss',
})
export class TaskFormComponent implements OnInit {
  /** When provided, the form is in edit mode; otherwise create mode. */
  @Input() task: Task | null = null;

  @Output() saved = new EventEmitter<void>();
  @Output() cancelled = new EventEmitter<void>();

  private readonly fb = inject(FormBuilder);
  private readonly taskService = inject(TaskService);

  saving = false;
  submitError: string | null = null;

  form = this.fb.group({
    title: ['', [Validators.required, Validators.maxLength(200)]],
    description: ['', [Validators.maxLength(2000)]],
  });

  get isEditMode(): boolean {
    return this.task !== null;
  }

  get title(): AbstractControl {
    return this.form.controls['title'];
  }

  get description(): AbstractControl {
    return this.form.controls['description'];
  }

  ngOnInit(): void {
    if (this.task) {
      this.form.setValue({
        title: this.task.title,
        description: this.task.description,
      });
    }
  }

  submit(): void {
    if (this.form.invalid || this.saving) return;

    this.saving = true;
    this.submitError = null;

    const { title, description } = this.form.getRawValue();
    const trimmedTitle = (title ?? '').trim();
    const trimmedDesc = (description ?? '').trim();

    const request$ = this.isEditMode
      ? this.taskService.updateTask(this.task!.id, {
          title: trimmedTitle,
          description: trimmedDesc,
          status: this.task!.status,
        })
      : this.taskService.createTask({
          title: trimmedTitle,
          description: trimmedDesc,
        });

    request$.subscribe({
      next: () => {
        this.saving = false;
        this.saved.emit();
      },
      error: (err: Error) => {
        this.saving = false;
        this.submitError = err.message;
      },
    });
  }

  cancel(): void {
    this.cancelled.emit();
  }
}
