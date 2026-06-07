using System.Collections.Concurrent;
using TaskManager.Api.Models;

namespace TaskManager.Api.Repositories;

/// <summary>
/// Thread-safe in-memory store. Replace this with an EF Core or Dapper repository
/// by registering a different implementation against ITaskRepository in Program.cs.
/// </summary>
public class InMemoryTaskRepository : ITaskRepository
{
    private readonly ConcurrentDictionary<Guid, TaskItem> _store = new();

    public Task<IEnumerable<TaskItem>> GetAllAsync()
    {
        var tasks = _store.Values.OrderByDescending(t => t.CreatedAt);
        return Task.FromResult<IEnumerable<TaskItem>>(tasks);
    }

    public Task<TaskItem?> GetByIdAsync(Guid id)
    {
        _store.TryGetValue(id, out var task);
        return Task.FromResult(task);
    }

    public Task<TaskItem> CreateAsync(TaskItem task)
    {
        _store[task.Id] = task;
        return Task.FromResult(task);
    }

    public Task<TaskItem?> UpdateAsync(TaskItem task)
    {
        if (!_store.ContainsKey(task.Id))
            return Task.FromResult<TaskItem?>(null);

        _store[task.Id] = task;
        return Task.FromResult<TaskItem?>(task);
    }

    public Task<bool> DeleteAsync(Guid id)
    {
        var removed = _store.TryRemove(id, out _);
        return Task.FromResult(removed);
    }
}
