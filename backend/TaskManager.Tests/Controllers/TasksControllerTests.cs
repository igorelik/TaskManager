using FluentAssertions;
using Microsoft.AspNetCore.Mvc;
using Moq;
using TaskManager.Api.Controllers;
using TaskManager.Api.DTOs;
using TaskManager.Api.Models;
using TaskManager.Api.Services;
using Xunit;

namespace TaskManager.Tests.Controllers;

public class TasksControllerTests
{
    private readonly Mock<ITaskService> _serviceMock;
    private readonly TasksController _sut;

    public TasksControllerTests()
    {
        _serviceMock = new Mock<ITaskService>();
        _sut = new TasksController(_serviceMock.Object);
    }

    // ── GET /api/tasks ───────────────────────────────────────────────────────

    [Fact]
    public async Task GetAll_Returns200WithTasks()
    {
        var dtos = new[] { MakeDto("Write tests"), MakeDto("Review PR") };
        _serviceMock.Setup(s => s.GetAllAsync()).ReturnsAsync(dtos);

        var result = await _sut.GetAll();

        var ok = result.Should().BeOfType<OkObjectResult>().Subject;
        ok.StatusCode.Should().Be(200);
        ok.Value.Should().BeEquivalentTo(dtos);
    }

    [Fact]
    public async Task GetAll_WhenNoTasks_Returns200WithEmptyList()
    {
        _serviceMock.Setup(s => s.GetAllAsync()).ReturnsAsync([]);

        var result = await _sut.GetAll();

        var ok = result.Should().BeOfType<OkObjectResult>().Subject;
        ok.Value.Should().BeAssignableTo<IEnumerable<TaskDto>>()
            .Which.Should().BeEmpty();
    }

    // ── GET /api/tasks/{id} ──────────────────────────────────────────────────

    [Fact]
    public async Task GetById_WhenFound_Returns200WithTask()
    {
        var dto = MakeDto("Refactor auth module");
        _serviceMock.Setup(s => s.GetByIdAsync(dto.Id)).ReturnsAsync(dto);

        var result = await _sut.GetById(dto.Id);

        var ok = result.Should().BeOfType<OkObjectResult>().Subject;
        ok.Value.Should().Be(dto);
    }

    [Fact]
    public async Task GetById_WhenNotFound_Returns404()
    {
        _serviceMock.Setup(s => s.GetByIdAsync(It.IsAny<Guid>())).ReturnsAsync((TaskDto?)null);

        var result = await _sut.GetById(Guid.NewGuid());

        result.Should().BeOfType<NotFoundResult>();
    }

    // ── POST /api/tasks ──────────────────────────────────────────────────────

    [Fact]
    public async Task Create_Returns201WithLocation()
    {
        var request = new CreateTaskRequest { Title = "New task", Description = "Some details" };
        var created = MakeDto(request.Title);
        _serviceMock.Setup(s => s.CreateAsync(request)).ReturnsAsync(created);

        var result = await _sut.Create(request);

        var createdAt = result.Should().BeOfType<CreatedAtActionResult>().Subject;
        createdAt.StatusCode.Should().Be(201);
        createdAt.ActionName.Should().Be(nameof(TasksController.GetById));
        createdAt.RouteValues!["id"].Should().Be(created.Id);
        createdAt.Value.Should().Be(created);
    }

    // ── PUT /api/tasks/{id} ──────────────────────────────────────────────────

    [Fact]
    public async Task Update_WhenFound_Returns200WithUpdatedTask()
    {
        var id = Guid.NewGuid();
        var request = new UpdateTaskRequest { Title = "Updated", Status = TaskItemStatus.Completed };
        var updated = MakeDto("Updated", TaskItemStatus.Completed) with { Id = id };
        _serviceMock.Setup(s => s.UpdateAsync(id, request)).ReturnsAsync(updated);

        var result = await _sut.Update(id, request);

        var ok = result.Should().BeOfType<OkObjectResult>().Subject;
        ok.Value.Should().Be(updated);
    }

    [Fact]
    public async Task Update_WhenNotFound_Returns404()
    {
        _serviceMock.Setup(s => s.UpdateAsync(It.IsAny<Guid>(), It.IsAny<UpdateTaskRequest>()))
            .ReturnsAsync((TaskDto?)null);

        var result = await _sut.Update(Guid.NewGuid(), new UpdateTaskRequest
        {
            Title = "Irrelevant",
            Status = TaskItemStatus.Active
        });

        result.Should().BeOfType<NotFoundResult>();
    }

    // ── DELETE /api/tasks/{id} ───────────────────────────────────────────────

    [Fact]
    public async Task Delete_WhenFound_Returns204()
    {
        var id = Guid.NewGuid();
        _serviceMock.Setup(s => s.DeleteAsync(id)).ReturnsAsync(true);

        var result = await _sut.Delete(id);

        result.Should().BeOfType<NoContentResult>()
            .Which.StatusCode.Should().Be(204);
    }

    [Fact]
    public async Task Delete_WhenNotFound_Returns404()
    {
        _serviceMock.Setup(s => s.DeleteAsync(It.IsAny<Guid>())).ReturnsAsync(false);

        var result = await _sut.Delete(Guid.NewGuid());

        result.Should().BeOfType<NotFoundResult>();
    }

    // ── Helpers ──────────────────────────────────────────────────────────────

    private static TaskDto MakeDto(string title, TaskItemStatus status = TaskItemStatus.Active) => new(
        Id: Guid.NewGuid(),
        Title: title,
        Description: string.Empty,
        Status: status,
        CreatedAt: DateTime.UtcNow,
        UpdatedAt: DateTime.UtcNow
    );
}
