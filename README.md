# Task Manager

A small task management application built with Angular 19 and .NET 9 Web API.

---

## Running locally

### Prerequisites

| Tool | Version |
|------|---------|
| .NET SDK | 9.0+ |
| Node.js | 20+ |
| Angular CLI | `npm install -g @angular/cli` |

### Backend

```bash
cd backend/TaskManager.Api
dotnet run
```

The API will start at **http://localhost:5062**. Swagger UI is available at http://localhost:5062/swagger while running in Development mode.

### Frontend

```bash
cd frontend
npm install
ng serve
```

The app will be available at **http://localhost:4200**.

> Both need to be running at the same time. The frontend expects the API at `http://localhost:5062/api` (configured in `src/environments/environment.ts`).

---

## Running the tests

### Backend

```bash
cd backend
dotnet test --verbosity normal
```

### Frontend

```bash
cd frontend
ng test               # watch mode (default)
ng test --watch=false # single run
```

---

## Project structure

```
.
├── backend/
│   ├── TaskManager.Api/
│   │   ├── Controllers/     # HTTP layer — routing and response codes only
│   │   ├── Services/        # Business logic
│   │   ├── Repositories/    # Data access abstraction
│   │   ├── Models/          # Domain model
│   │   └── DTOs/            # Request/response shapes
│   └── TaskManager.Tests/
│       ├── Controllers/     # Controller unit tests
│       └── Services/        # Service unit tests
└── frontend/
    └── src/app/
        ├── components/
        │   ├── task-list/   # Main view: filter tabs, task rows, actions
        │   └── task-form/   # Create / edit modal
        ├── services/        # TaskService: HTTP calls + signal-based state
        └── models/          # TypeScript interfaces matching API DTOs
```

---

## Design decisions

### Backend

**Three-layer separation (Controller → Service → Repository)**

The controller handles HTTP concerns only: routing, parsing the request, choosing a status code, and returning a DTO. It doesn't know how tasks are stored, and it has no opinion about what "updating a task" means beyond calling the service. The service owns business logic — trimming whitespace, setting `UpdatedAt`, deciding what a "not found" means in context. The repository handles storage.

This means you can unit-test the service without standing up an HTTP server, and test the controller without worrying about persistence.

**`ITaskRepository` as the persistence seam**

Switching from in-memory to EF Core is a single-file addition (a new `EFTaskRepository`) and one line change in `Program.cs`. Nothing in the service or controller layer needs to change. The comment in `Program.cs` makes this explicit for whoever reads it next.

**`InMemoryTaskRepository` uses `ConcurrentDictionary`**

A plain `Dictionary` would have race conditions under concurrent requests. `ConcurrentDictionary` gives basic thread safety without locking overhead, which is appropriate for development/demo use. A real database would handle this properly.

**Records for DTOs, classes for domain models**

DTOs (`TaskDto`, `CreateTaskRequest`, `UpdateTaskRequest`) are records — they're immutable value objects that represent a message crossing the API boundary. The domain model `TaskItem` is a mutable class because it has a lifecycle: it gets created, modified over time, and eventually deleted.

**DataAnnotations over FluentValidation**

For this scope, `[Required]` and `[StringLength]` on the request DTOs are enough, and the `[ApiController]` attribute means invalid requests are rejected automatically with a 400 before they reach the controller method. FluentValidation would be the right call if validation rules became complex or conditional — easy to swap in by replacing the annotations with a validator class and registering it in `Program.cs`.

**`TaskItemStatus` enum name**

Named `TaskItemStatus` rather than `TaskStatus` to avoid a naming collision with `System.Threading.Tasks.TaskStatus`, which exists in the same implicit-using scope in .NET 9.

---

### Frontend

**Signal-based state in the service**

Angular's signals (introduced in v16, stable in v17) are the right fit here. The service exposes read-only signals for `tasks`, `loading`, `error`, and `filter`, and a `computed` signal for `filteredTasks` and `counts`. Components subscribe to these reactively without needing to manage subscriptions, call `markForCheck()`, or use `async` pipes everywhere. State mutations happen only inside the service — components call methods, they don't mutate data directly.

I chose this over NgRx because NgRx adds significant boilerplate (actions, reducers, selectors, effects) that isn't justified for an app of this size. If the app grew to have multiple feature modules with shared state, or needed time-travel debugging, NgRx would be the right move.

**Client-side filtering rather than server-side**

For a small task list, loading everything once and filtering in the computed signal is simpler and snappier — no extra network round trips when switching filter tabs. The backend API doesn't need a `?status=` query param. If task lists grew large (thousands of records), pushing filtering to the server would be the right trade-off.

**No UI component library**

I wrote the CSS from scratch using custom properties (design tokens) defined in `styles.scss`. This keeps the bundle small, avoids version-mismatch headaches, and means the styling is fully legible in the codebase. The trade-off is that it takes longer to build initially — Angular Material or a headless library like Radix would be appropriate if the team had a shared design system to integrate with.

**Reactive forms over template-driven**

The form validation state is more predictable and easier to test programmatically. `FormBuilder` and validators are explicit in the component class rather than buried in the template.

**`TaskFormComponent` handles both create and edit**

The component accepts an optional `@Input() task`. When `null`, it renders in create mode; when set, it pre-populates the fields and calls `updateTask` on submit. This avoids having two near-identical form components. The trade-off is a slightly more complex `ngOnInit`, which is a reasonable exchange.

---

## Assumptions

- **Single user, no authentication.** The assessment scope doesn't call for it, but the section below covers how I'd add it.
- **In-memory storage resets on restart.** This is acceptable for the assessment; the architecture makes replacing it straightforward.
- **Task IDs are UUIDs generated server-side.** The client never generates IDs — it receives them in the response after creation.
- **"Updated date" only changes when the task is actually modified**, not on every GET. The backend sets `UpdatedAt` in the service layer at the moment of update.
- **No pagination.** Reasonable for a personal task list. Would be needed at scale.

---

## What I would add next

**Persistence**

Register an EF Core repository against `ITaskRepository`:

```csharp
// In Program.cs — one line change
builder.Services.AddScoped<ITaskRepository, EFTaskRepository>();
```

Add the `DbContext`, run migrations, done. No other code changes needed.

**Authentication**

The most natural addition would be JWT bearer tokens. The flow:
1. Add an `AuthController` with `/login` and `/register`.
2. Add `[Authorize]` to `TasksController`.
3. Filter tasks by `userId` in the repository — `GetAllAsync` would take the current user's ID as a parameter.
4. On the frontend, an `AuthService` manages the token and an `HttpInterceptor` attaches it to every request.

The current design makes this tractable without restructuring anything — the controller is already thin, and adding a user filter to the repository is a localised change.

**Optimistic updates**

Currently, toggling a task status waits for the API response before updating the UI. For snappier UX, you'd update the signal immediately, fire the request, and roll back on error. The signal-based state makes this straightforward to implement.

**Drag-to-reorder**

Tasks would need an `order` field. The repository would need an `UpdateOrderAsync` method. The frontend would integrate a library like `@angular/cdk/drag-drop`.

**Error boundary / global error handler**

An Angular `ErrorHandler` and an HTTP interceptor would centralise error logging, avoiding the per-service `catchError` approach. Fine at this scale; at production scale you'd also pipe errors to something like Sentry.

**E2E tests**

Playwright or Cypress tests covering the full create → view → edit → complete → delete workflow would complement the unit tests here.

**Docker Compose**

A `docker-compose.yml` that builds both containers and wires them together would make local setup a single command.

---

## References

- [Angular Signals documentation](https://angular.dev/guide/signals)
- [Angular Reactive Forms](https://angular.dev/guide/forms/reactive-forms)
- [ASP.NET Core ProblemDetails](https://learn.microsoft.com/en-us/aspnet/core/fundamentals/error-handling)
- [xUnit documentation](https://xunit.net/)
- [Moq documentation](https://github.com/devlooped/moq/wiki)
- [FluentAssertions documentation](https://fluentassertions.com/introduction)
- [ConcurrentDictionary — thread safety notes](https://learn.microsoft.com/en-us/dotnet/api/system.collections.concurrent.concurrentdictionary-2)
