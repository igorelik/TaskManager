export enum TaskItemStatus {
  Active = 0,
  Completed = 1,
}

export enum FilterStatus {
  All = 0,
  Active = 1,
  Completed = 2,
}

export const taskItemStatusLabels: Record<TaskItemStatus, string> = {
  [TaskItemStatus.Active]: 'Active',
  [TaskItemStatus.Completed]: 'Completed',
};

export const filterStatusLabels: Record<FilterStatus, string> = {
  [FilterStatus.All]: 'All',
  [FilterStatus.Active]: 'Active',
  [FilterStatus.Completed]: 'Completed',
};

export interface Task {
  id: string;
  title: string;
  description: string;
  status: TaskItemStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTaskRequest {
  title: string;
  description: string;
}

export interface UpdateTaskRequest {
  title: string;
  description: string;
  status: TaskItemStatus;
}
