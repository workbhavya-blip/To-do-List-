(() => {
  const $ = (selector) => document.querySelector(selector);
  const shell = $("#widget-shell");
  const header = $("#widget-header");
  const statusEl = $("#widget-status");
  const progressLabel = $("#progress-label");
  const progressCounts = $("#progress-counts");
  const progressFill = $("#progress-fill");
  const todoList = $("#todo-list");
  const todoEmpty = $("#todo-empty");
  const doneList = $("#done-list");
  const doneEmpty = $("#done-empty");
  const collapseBtn = $("#widget-collapse");

  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  function setStatus(message, isError = false) {
    if (!message) {
      statusEl.hidden = true;
      return;
    }
    statusEl.textContent = message;
    statusEl.classList.toggle("is-error", isError);
    statusEl.hidden = false;
  }

  function renderTasks(payload) {
    if (!payload) return;
    if (payload.loading) {
      setStatus("Loading your tasks…", false);
    } else if (payload.offline) {
      setStatus("Offline — showing last synced tasks.", true);
    } else if (payload.error) {
      setStatus(payload.error, true);
    } else {
      setStatus("");
    }

    const tasks = Array.isArray(payload.tasks) ? payload.tasks : [];
    const done = tasks.filter((t) => t.done);
    const todo = tasks.filter((t) => !t.done);
    const total = tasks.length;
    const pct = total > 0 ? Math.round((done.length / total) * 100) : 0;

    progressLabel.textContent = `Today's Progress: ${done.length}/${total}`;
    progressCounts.textContent = `${done.length} done • ${todo.length} left`;
    progressFill.style.width = `${pct}%`;

    todoList.replaceChildren(
      ...todo.map((task) => {
        const li = document.createElement("li");
        li.className = "task-item";
        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.className = "task-check";
        cb.checked = false;
        cb.addEventListener("change", () => {
          cb.disabled = true;
          window.mossDesktop.toggleTask(task.id, true);
        });
        const span = document.createElement("span");
        span.className = "task-title";
        span.textContent = task.title || "Untitled task";
        li.append(cb, span);
        return li;
      })
    );
    todoEmpty.hidden = todo.length > 0;

    doneList.replaceChildren(
      ...done.map((task) => {
        const li = document.createElement("li");
        li.className = "task-item is-done";
        const check = document.createElement("span");
        check.textContent = "✓";
        check.style.color = "#5b8c61";
        check.style.fontWeight = "800";
        const span = document.createElement("span");
        span.className = "task-title";
        span.textContent = task.title || "Untitled task";
        li.append(check, span);
        return li;
      })
    );
    doneEmpty.hidden = done.length > 0;
  }

  window.mossDesktop.getTasks().then(renderTasks);
  window.mossDesktop.onTasksUpdated(renderTasks);

  header.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button")) return;
    dragging = true;
    lastX = event.screenX;
    lastY = event.screenY;
    header.setPointerCapture(event.pointerId);
  });

  header.addEventListener("pointermove", (event) => {
    if (!dragging) return;
    const dx = event.screenX - lastX;
    const dy = event.screenY - lastY;
    if (dx !== 0 || dy !== 0) {
      window.mossDesktop.moveWidget(dx, dy);
      lastX = event.screenX;
      lastY = event.screenY;
    }
  });

  header.addEventListener("pointerup", (event) => {
    if (!dragging) return;
    dragging = false;
    header.releasePointerCapture(event.pointerId);
    window.mossDesktop.saveWidgetPosition();
  });

  $("#widget-refresh").addEventListener("click", () => {
    setStatus("Refreshing…", false);
    window.mossDesktop.refreshTasks();
  });

  collapseBtn.addEventListener("click", () => {
    const collapsed = shell.classList.toggle("is-collapsed");
    collapseBtn.textContent = collapsed ? "+" : "−";
    window.mossDesktop.setWidgetCollapsed(collapsed);
  });

  $("#widget-close").addEventListener("click", () => {
    window.mossDesktop.hideWidget();
  });
})();
