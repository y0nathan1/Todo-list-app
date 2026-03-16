const STORAGE_KEY = "portfolio-todo-list:v1";

const elements = {
  form: document.getElementById("todoForm"),
  input: document.getElementById("todoInput"),
  list: document.getElementById("todoList"),
  emptyState: document.getElementById("emptyState"),
  filters: document.querySelectorAll(".filter__btn"),
  clearCompleted: document.getElementById("clearCompleted"),
  toast: document.getElementById("toast"),
  themeToggle: document.getElementById("themeToggle"),
  themeIcon: document.querySelector(".theme-toggle__icon"),
  themeLabel: document.querySelector(".theme-toggle__label"),
};

let todos = [];
let activeFilter = "all";
let toastTimeout = null;

function loadState() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) return;

  try {
    const parsed = JSON.parse(saved);
    if (Array.isArray(parsed.todos)) {
      todos = parsed.todos;
    }
    if (parsed.theme) {
      document.documentElement.setAttribute("data-theme", parsed.theme);
      updateThemeToggle(parsed.theme);
    }
  } catch (error) {
    console.warn("Could not load saved state", error);
  }
}

function saveState() {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ todos, theme: document.documentElement.dataset.theme || "light" })
  );
}

function showToast(message) {
  if (toastTimeout) {
    clearTimeout(toastTimeout);
    toastTimeout = null;
  }

  elements.toast.textContent = message;
  elements.toast.classList.add("toast--visible");

  toastTimeout = setTimeout(() => {
    elements.toast.classList.remove("toast--visible");
  }, 1800);
}

function setFilter(filterKey) {
  activeFilter = filterKey;
  elements.filters.forEach((btn) => {
    btn.classList.toggle("filter__btn--active", btn.dataset.filter === filterKey);
  });
  renderTodos();
}

function getFilteredTodos() {
  if (activeFilter === "active") {
    return todos.filter((todo) => !todo.completed);
  }

  if (activeFilter === "completed") {
    return todos.filter((todo) => todo.completed);
  }

  return todos;
}

function updateEmptyState() {
  const hasItems = todos.length > 0;
  elements.emptyState.style.display = hasItems ? "none" : "block";
}

function createTodoElement(todo) {
  const listItem = document.createElement("li");
  listItem.className = "todo-item";
  listItem.dataset.id = todo.id;
  listItem.setAttribute("role", "listitem");

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.className = "todo-item__checkbox";
  checkbox.checked = todo.completed;
  checkbox.setAttribute("aria-label", todo.completed ? "Mark as active" : "Mark as completed");
  checkbox.addEventListener("change", () => {
    toggleCompleted(todo.id);
  });

  const text = document.createElement("p");
  text.className = "todo-item__text";
  text.textContent = todo.text;
  if (todo.completed) text.classList.add("completed");
  text.tabIndex = 0;
  text.addEventListener("dblclick", () => startEditing(todo.id));
  text.addEventListener("keypress", (event) => {
    if (event.key === "Enter") {
      startEditing(todo.id);
    }
  });

  const actions = document.createElement("div");
  actions.className = "todo-item__actions";

  const editBtn = document.createElement("button");
  editBtn.className = "action-btn";
  editBtn.type = "button";
  editBtn.title = "Edit task";
  editBtn.innerHTML = `<svg class=\"action-btn__icon\" viewBox=\"0 0 24 24\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M16.5 3.5l4 4L8.5 19.5H4.5v-4L16.5 3.5z\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>`;
  editBtn.addEventListener("click", () => startEditing(todo.id));

  const deleteBtn = document.createElement("button");
  deleteBtn.className = "action-btn";
  deleteBtn.type = "button";
  deleteBtn.title = "Delete task";
  deleteBtn.innerHTML = `<svg class=\"action-btn__icon\" viewBox=\"0 0 24 24\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M18 6L6 18\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\"/><path d=\"M6 6l12 12\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\"/></svg>`;
  deleteBtn.addEventListener("click", () => removeTodo(todo.id));

  actions.append(editBtn, deleteBtn);

  listItem.append(checkbox, text, actions);
  return listItem;
}

function renderTodos() {
  elements.list.innerHTML = "";

  const filtered = getFilteredTodos();
  if (filtered.length === 0) {
    updateEmptyState();
    return;
  }

  updateEmptyState();
  const fragment = document.createDocumentFragment();

  filtered.forEach((todo) => {
    fragment.appendChild(createTodoElement(todo));
  });

  elements.list.appendChild(fragment);
}

function addTodo(text) {
  const trimmed = text.trim();
  if (!trimmed) {
    showToast("Please enter a task before adding.");
    return;
  }

  const newItem = {
    id: crypto.randomUUID(),
    text: trimmed,
    completed: false,
    createdAt: Date.now(),
  };

  todos.unshift(newItem);
  saveState();
  renderTodos();
  showToast("Task added.");
}

function toggleCompleted(id) {
  todos = todos.map((todo) => {
    if (todo.id !== id) return todo;
    return { ...todo, completed: !todo.completed };
  });

  saveState();
  renderTodos();
  showToast("Task updated.");
}

function removeTodo(id) {
  todos = todos.filter((todo) => todo.id !== id);
  saveState();
  renderTodos();
  showToast("Task removed.");
}

function clearCompleted() {
  const before = todos.length;
  todos = todos.filter((todo) => !todo.completed);
  if (todos.length === before) {
    showToast("No completed tasks to clear.");
    return;
  }

  saveState();
  renderTodos();
  showToast("Completed tasks cleared.");
}

function startEditing(id) {
  const target = todos.find((todo) => todo.id === id);
  if (!target) return;

  const input = document.createElement("input");
  input.type = "text";
  input.value = target.text;
  input.className = "todo-form__input";
  input.setAttribute("aria-label", "Edit task");

  const listItem = elements.list.querySelector(`li[data-id='${id}']`);
  if (!listItem) return;

  const textEl = listItem.querySelector(".todo-item__text");
  textEl.replaceWith(input);
  input.focus();
  input.setSelectionRange(input.value.length, input.value.length);

  const commit = () => {
    const newText = input.value.trim();
    if (!newText) {
      showToast("Task text cannot be empty.");
      input.focus();
      return;
    }

    todos = todos.map((todo) => {
      if (todo.id !== id) return todo;
      return { ...todo, text: newText };
    });

    saveState();
    renderTodos();
    showToast("Task updated.");
  };

  const cancel = () => {
    renderTodos();
  };

  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      commit();
    }
    if (event.key === "Escape") {
      cancel();
    }
  });

  input.addEventListener("blur", () => {
    cancel();
  });
}

function toggleTheme() {
  const current = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
  const next = current === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  updateThemeToggle(next);
  saveState();
}

function updateThemeToggle(theme) {
  const isDark = theme === "dark";
  elements.themeIcon.textContent = isDark ? "☀️" : "🌙";
  elements.themeLabel.textContent = isDark ? "Light" : "Dark";
}

function registerListeners() {
  elements.form.addEventListener("submit", (event) => {
    event.preventDefault();
    addTodo(elements.input.value);
    elements.input.value = "";
    elements.input.focus();
  });

  elements.filters.forEach((btn) => {
    btn.addEventListener("click", () => {
      setFilter(btn.dataset.filter);
    });
  });

  elements.clearCompleted.addEventListener("click", () => {
    clearCompleted();
  });

  elements.themeToggle.addEventListener("click", () => {
    toggleTheme();
  });

  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      elements.input.blur();
    }
  });
}

function init() {
  loadState();
  registerListeners();
  renderTodos();
  setFilter("all");
}

init();
