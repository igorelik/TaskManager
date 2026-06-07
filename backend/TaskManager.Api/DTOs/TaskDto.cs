using TaskManager.Api.Models;

namespace TaskManager.Api.DTOs;

public record TaskDto(
    Guid Id,
    string Title,
    string Description,
    TaskItemStatus Status,
    DateTime CreatedAt,
    DateTime UpdatedAt
);
