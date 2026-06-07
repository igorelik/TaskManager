using FluentAssertions;
using Moq;
using TaskManager.Api.DTOs;
using TaskManager.Api.Models;
using TaskManager.Api.Repositories;
using TaskManager.Api.Services;
using Xunit;

namespace TaskManager.Tests.Services;

public class TaskServiceTests
{
    private readonly Mock<ITaskRepository> _repositoryMock;
    private readonly TaskService _sut;

    public TaskServiceTests()
    {
        _repositoryMock = new Mock<ITaskRepository>();
        _sut = new TaskService(_repositoryMock.Object);
    }

    // ── GetAllAsync ──────────────────────────────────────────────────────────

    [Fact]
    public async Task GetAllAsync_ReturnsMappedDtos()
    {
        var items = new List<TaskItem>
        {
            MakeTask("Fix login bug"),
            MakeTask("Write release notes")
        };
        _repositoryMock.Setup(r => r.GetAllAsync()).ReturnsAsync(items);

        var result = await _sut.GetAllAsync();

        result.Should().HaveCount(2);
        result.Should().AllSatisfy(dto => dto.Should().BeOfType<TaskDto>());
        result.Select(d => d.Title).Should().BeEquivalentTo(["Fix login bug", "Write release notes"]);
    }

    [Fact]
    public async Task GetAllAsync_WhenNoTasks_ReturnsEmptyCollection()
    {
        _repositoryMock.Setup(r => r.GetAllAsync()).ReturnsAsync([]);

        var result = await _sut.GetAllAsync();

        result.Should().BeEmpty();
    }

    // ── GetByIdAsync ─────────────────────────────────────────────────────────

    [Fact]
    public async Task GetByIdAsync_WhenTaskExists_ReturnsMappedDto()
    {
        var task = MakeTask("Deploy to staging");
        _repositoryMock.Setup(r => r.GetByIdAsync(task.Id)).ReturnsAsync(task);

        var result = await _sut.GetByIdAsync(task.Id);

        result.Should().NotBeNull();
        result!.Id.Should().Be(task.Id);
        result.Title.Should().Be("Deploy to staging");
        result.Status.Should().Be(TaskItemStatus.Active);
    }

    [Fact]
    public async Task GetByIdAsync_WhenTaskDoesNotExist_ReturnsNull()
    {
        _repositoryMock.Setup(r => r.GetByIdAsync(It.IsAny<Guid>())).ReturnsAsync((TaskItem?)null);

        var result = await _sut.GetByIdAsync(Guid.NewGuid());

        result.Should().BeNull();
    }

    // ── CreateAsync ──────────────────────────────────────────────────────────

    [Fact]
    public async Task CreateAsync_PersistsAndReturnsNewTask()
    {
        var request = new CreateTaskRequest { Title = "  Add dark mode  ", Description = "High priority" };

        _repositoryMock
            .Setup(r => r.CreateAsync(It.IsAny<TaskItem>()))
            .ReturnsAsync((TaskItem t) => t);

        var result = await _sut.CreateAsync(request);

        result.Title.Should().Be("Add dark mode", "leading/trailing whitespace should be trimmed");
        result.Description.Should().Be("High priority");
        result.Status.Should().Be(TaskItemStatus.Active);

        _repositoryMock.Verify(r => r.CreateAsync(It.Is<TaskItem>(t =>
            t.Title == "Add dark mode" &&
            t.Status == TaskItemStatus.Active
        )), Times.Once);
    }

    [Fact]
    public async Task CreateAsync_TrimsWhitespaceFromTitleAndDescription()
    {
        var request = new CreateTaskRequest
        {
            Title = "   Cleanup logs   ",
            Description = "   remove old entries   "
        };

        _repositoryMock
            .Setup(r => r.CreateAsync(It.IsAny<TaskItem>()))
            .ReturnsAsync((TaskItem t) => t);

        var result = await _sut.CreateAsync(request);

        result.Title.Should().Be("Cleanup logs");
        result.Description.Should().Be("remove old entries");
    }

    // ── UpdateAsync ──────────────────────────────────────────────────────────

    [Fact]
    public async Task UpdateAsync_WhenTaskExists_UpdatesAndReturnsDto()
    {
        var existing = MakeTask("Old title");
        var request = new UpdateTaskRequest
        {
            Title = "New title",
            Description = "Updated description",
            Status = TaskItemStatus.Completed
        };

        _repositoryMock.Setup(r => r.GetByIdAsync(existing.Id)).ReturnsAsync(existing);
        _repositoryMock
            .Setup(r => r.UpdateAsync(It.IsAny<TaskItem>()))
            .ReturnsAsync((TaskItem t) => t);

        var result = await _sut.UpdateAsync(existing.Id, request);

        result.Should().NotBeNull();
        result!.Title.Should().Be("New title");
        result.Status.Should().Be(TaskItemStatus.Completed);
    }

    [Fact]
    public async Task UpdateAsync_WhenTaskDoesNotExist_ReturnsNull()
    {
        _repositoryMock.Setup(r => r.GetByIdAsync(It.IsAny<Guid>())).ReturnsAsync((TaskItem?)null);

        var result = await _sut.UpdateAsync(Guid.NewGuid(), new UpdateTaskRequest
        {
            Title = "Doesn't matter",
            Status = TaskItemStatus.Active
        });

        result.Should().BeNull();
        _repositoryMock.Verify(r => r.UpdateAsync(It.IsAny<TaskItem>()), Times.Never);
    }

    [Fact]
    public async Task UpdateAsync_SetsUpdatedAtToNow()
    {
        var existing = MakeTask("Original");
        var before = DateTime.UtcNow.AddSeconds(-1);

        _repositoryMock.Setup(r => r.GetByIdAsync(existing.Id)).ReturnsAsync(existing);
        _repositoryMock
            .Setup(r => r.UpdateAsync(It.IsAny<TaskItem>()))
            .ReturnsAsync((TaskItem t) => t);

        await _sut.UpdateAsync(existing.Id, new UpdateTaskRequest
        {
            Title = "Updated",
            Status = TaskItemStatus.Active
        });

        _repositoryMock.Verify(r => r.UpdateAsync(It.Is<TaskItem>(t =>
            t.UpdatedAt >= before
        )), Times.Once);
    }

    // ── DeleteAsync ──────────────────────────────────────────────────────────

    [Fact]
    public async Task DeleteAsync_WhenTaskExists_ReturnsTrue()
    {
        var id = Guid.NewGuid();
        _repositoryMock.Setup(r => r.DeleteAsync(id)).ReturnsAsync(true);

        var result = await _sut.DeleteAsync(id);

        result.Should().BeTrue();
    }

    [Fact]
    public async Task DeleteAsync_WhenTaskDoesNotExist_ReturnsFalse()
    {
        _repositoryMock.Setup(r => r.DeleteAsync(It.IsAny<Guid>())).ReturnsAsync(false);

        var result = await _sut.DeleteAsync(Guid.NewGuid());

        result.Should().BeFalse();
    }

    // ── Helpers ──────────────────────────────────────────────────────────────

    private static TaskItem MakeTask(string title) => new()
    {
        Title = title,
        Description = string.Empty
    };
}
