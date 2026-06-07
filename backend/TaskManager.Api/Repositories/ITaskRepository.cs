using TaskManager.Api.Models;

namespace TaskManager.Api.Repositories;

/// <summary>
/// Abstracts data access for tasks. Swap out the implementation to move from
/// in-memory to a database without touching any business logic or controller code.
/// </summary>
public interface ITaskRepository
{
    Task<IEnumerable<TaskItem>> GetAllAsync();
    Task<TaskItem?> GetByIdAsync(Guid id);
    Task<TaskItem> CreateAsync(TaskItem task);
    Task<TaskItem?> UpdateAsync(TaskItem task);
    Task<bool> DeleteAsync(Guid id);
}
