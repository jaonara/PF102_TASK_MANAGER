// =============================================================
//  PF 102 Capstone — Task Manager
//  script.js
//  Reference: Week 3 (Callbacks, State), Week 4 (DOM),
//             Week 5 (setInterval, Debounce, Notifications),
//             Week 6 (Promises, async/await, fetch)
// =============================================================


// ─── APPLICATION STATE (Week 3) ───────────────────────────────
let tasks = [];         // Array-driven state
let nextId = 1;
let currentFilter = "all";
let currentSearch  = "";
let isProcessing   = false;

// Timer state — one interval reference per task id
const timerIntervals = {};


// ─── DOM SELECTION (Week 4) ───────────────────────────────────
const taskForm        = document.getElementById("taskForm");
const taskInput       = document.getElementById("taskInput");
const categorySelect  = document.getElementById("categorySelect");
const prioritySelect  = document.getElementById("prioritySelect");
const addBtn          = document.getElementById("addBtn");
const taskList        = document.getElementById("taskList");
const searchInput     = document.getElementById("searchInput");
const emptyMsg        = document.getElementById("emptyMsg");
const loadingBar      = document.getElementById("loadingIndicator");
const totalCount      = document.getElementById("totalCount");
const completedCount  = document.getElementById("completedCount");
const pendingCount    = document.getElementById("pendingCount");
const taskCounter     = document.getElementById("taskCounter");
const darkModeToggle  = document.getElementById("darkModeToggle");
const exportBtn       = document.getElementById("exportBtn");
const apiCategories   = document.getElementById("apiCategories");


// ─── NOTIFICATIONS (Week 5) ───────────────────────────────────
function showNotification(message, type = "info", duration = 3000) {
  const notification = document.createElement("div");
  notification.className = `notification ${type}`;
  notification.innerText = message;

  document.getElementById("notifications").appendChild(notification);

  setTimeout(() => {
    notification.classList.add("fade-out");
    setTimeout(() => notification.remove(), 300);
  }, duration);
}


// ─── LOADING STATE (Week 5) ───────────────────────────────────
function showLoading(elementId) {
  document.getElementById(elementId).classList.remove("hidden");
}

function hideLoading(elementId) {
  document.getElementById(elementId).classList.add("hidden");
}


// ─── DEBOUNCE (Week 5) ────────────────────────────────────────
function debounce(func, delay) {
  let timeoutId;
  return function (...args) {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => {
      func.apply(this, args);
    }, delay);
  };
}


// ─── LOCALSTORAGE PERSISTENCE (Tier 4) — wrapped in Promise ───
function saveToStorage() {
  return new Promise((resolve, reject) => {
    try {
      localStorage.setItem("pf102_tasks", JSON.stringify(tasks));
      localStorage.setItem("pf102_nextId", JSON.stringify(nextId));
      resolve(true);
    } catch (err) {
      reject(err);
    }
  });
}

function loadFromStorage() {
  return new Promise((resolve, reject) => {
    try {
      const stored = localStorage.getItem("pf102_tasks");
      const storedId = localStorage.getItem("pf102_nextId");
      if (stored) {
        tasks = JSON.parse(stored);
        nextId = storedId ? JSON.parse(storedId) : tasks.length + 1;
      }
      resolve(tasks);
    } catch (err) {
      reject(err);
    }
  });
}


// ─── RENDER (Week 4 — state-driven UI) ────────────────────────
function render() {
  // Filter tasks based on current category + search
  const filtered = tasks.filter(task => {
    const matchCategory =
      currentFilter === "all" || task.category === currentFilter;
    const matchSearch =
      task.text.toLowerCase().includes(currentSearch.toLowerCase());
    return matchCategory && matchSearch;
  });

  // Clear list
  taskList.innerHTML = "";

  // Show/hide empty message
  if (filtered.length === 0) {
    emptyMsg.classList.remove("hidden");
  } else {
    emptyMsg.classList.add("hidden");
  }

  // Render each task
  filtered.forEach(task => {
    const li = document.createElement("li");
    li.className = `task-item${task.completed ? " completed" : ""}`;
    li.dataset.id = task.id;

    // Checkmark icon (Week 3 — visual state toggle)
    const check = document.createElement("div");
    check.className = "task-check";
    check.title = "Toggle complete";
    check.innerHTML = task.completed ? "✓" : "";

    // Task body
    const body = document.createElement("div");
    body.className = "task-body";

    // Task text — contenteditable for inline edit (Feature 9)
    const textEl = document.createElement("div");
    textEl.className = "task-text";
    textEl.innerText = task.text;
    textEl.contentEditable = "false";
    textEl.title = "Double-click to edit";

    // Meta (category, priority)
    const meta = document.createElement("div");
    meta.className = "task-meta";

    const catBadge = document.createElement("span");
    catBadge.className = "category-badge";
    catBadge.innerText = task.category;

    const prioBadge = document.createElement("span");
    prioBadge.className = `priority-badge ${task.priority}`;
    prioBadge.innerText = task.priority;

    meta.appendChild(catBadge);
    meta.appendChild(prioBadge);

    // Timer display
    const timerDisplay = document.createElement("div");
    timerDisplay.className = "task-timer";
    timerDisplay.innerText = task.timerRunning
      ? formatTime(task.timeLeft)
      : task.timeLeft <= 0
        ? "Completed"
        : "⏱ 01:00";

    // Timer controls
    const timerControls = document.createElement("div");
    timerControls.className = "timer-controls";

    const startBtn = document.createElement("button");
    startBtn.className = "timer-btn start";
    startBtn.innerText = "▶ Start";

    const stopBtn = document.createElement("button");
    stopBtn.className = "timer-btn stop";
    stopBtn.innerText = "⏸ Pause";

    const resetTimerBtn = document.createElement("button");
    resetTimerBtn.className = "timer-btn reset";
    resetTimerBtn.innerText = "↺ Reset";

    timerControls.appendChild(startBtn);
    timerControls.appendChild(stopBtn);
    timerControls.appendChild(resetTimerBtn);

    body.appendChild(textEl);
    body.appendChild(meta);
    body.appendChild(timerDisplay);
    body.appendChild(timerControls);

    // Action buttons (edit + delete)
    const actions = document.createElement("div");
    actions.className = "task-actions";

    const editBtn = document.createElement("button");
    editBtn.className = "action-btn edit-btn";
    editBtn.innerText = "✏ Edit";

    const deleteBtn = document.createElement("button");
    deleteBtn.className = "action-btn delete-btn";
    deleteBtn.innerText = "✕ Delete";

    actions.appendChild(editBtn);
    actions.appendChild(deleteBtn);

    li.appendChild(check);
    li.appendChild(body);
    li.appendChild(actions);

    taskList.appendChild(li);
  });

  updateCounter();
}

// Helper: format seconds to MM:SS
function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

// Update stat counters (Feature 14)
function updateCounter() {
  const total     = tasks.length;
  const completed = tasks.filter(t => t.completed).length;
  const pending   = total - completed;

  totalCount.innerText     = total;
  completedCount.innerText = completed;
  pendingCount.innerText   = pending;
  taskCounter.innerText    = `${total} task${total !== 1 ? "s" : ""}`;
}


// ─── ADD TASK — preventDefault (Week 3) ───────────────────────
// Feature 7: preventDefault, Feature 1: add task
taskForm.addEventListener("submit", function (event) {
  event.preventDefault(); // Week 3 — prevent form default refresh

  const text = taskInput.value.trim();
  if (!text) return;

  // Prevent double-click spam (Week 5 — async pattern)
  if (isProcessing) return;
  isProcessing = true;

  // Show loading state (Week 5 — Feature 16)
  addBtn.classList.add("loading");
  addBtn.innerText = "Adding…";
  showLoading("loadingIndicator");

  // Simulate async save (Week 5 — setTimeout async pattern)
  setTimeout(async () => {
    const newTask = {
      id:          nextId++,
      text:        text,
      completed:   false,
      category:    categorySelect.value,
      priority:    prioritySelect.value,
      timeLeft:    60,      // 60 seconds countdown
      timerRunning: false,
    };

    tasks.push(newTask); // State update (Week 3)

    try {
      await saveToStorage(); // Tier 4 — localStorage
    } catch (err) {
      showNotification("Could not save to storage.", "error");
    }

    render(); // Re-render UI (Week 4)
    taskInput.value = "";

    hideLoading("loadingIndicator");
    addBtn.classList.remove("loading");
    addBtn.innerText = "+ Add Task";
    isProcessing = false;

    showNotification("Task added!", "success"); // Week 5
  }, 600);
});


// ─── EVENT DELEGATION (Week 4) ────────────────────────────────
// Features 2, 3, 9, 17, 18 — all handled via one parent listener
taskList.addEventListener("click", function (event) {
  const li = event.target.closest(".task-item");
  if (!li) return;

  const id   = Number(li.dataset.id);
  const task = tasks.find(t => t.id === id);
  if (!task) return;

  // ── Feature 3: Toggle Complete ──
  if (
    event.target.classList.contains("task-check") ||
    event.target.closest(".task-check")
  ) {
    task.completed = !task.completed;
    saveToStorage();
    render();
    showNotification(
      task.completed ? "Task completed! ✓" : "Task marked pending.",
      task.completed ? "success" : "info"
    );
    return;
  }

  // ── Feature 2: Delete Task ──
  if (event.target.classList.contains("delete-btn")) {
    // Stop timer if running
    if (timerIntervals[id]) {
      clearInterval(timerIntervals[id]);
      delete timerIntervals[id];
    }
    tasks = tasks.filter(t => t.id !== id); // State update
    saveToStorage();
    render();
    showNotification("Task deleted.", "error");
    return;
  }

  // ── Feature 9: Edit Task ──
  if (event.target.classList.contains("edit-btn")) {
    const textEl = li.querySelector(".task-text");
    if (textEl.contentEditable === "true") {
      // Save edit
      const newText = textEl.innerText.trim();
      if (newText) {
        task.text = newText;
        saveToStorage();
        render();
        showNotification("Task updated!", "info");
      }
    } else {
      textEl.contentEditable = "true";
      textEl.focus();
      event.target.innerText = "💾 Save";
    }
    return;
  }

  // ── Feature 17 & 18: Start Timer ──
  if (event.target.classList.contains("start")) {
    if (timerIntervals[id]) return; // Already running
    task.timerRunning = true;

    // setInterval countdown (Week 5)
    timerIntervals[id] = setInterval(() => {
      task.timeLeft--;

      // Update only the timer display inside this specific li (performance)
      const currentLi = taskList.querySelector(`[data-id="${id}"]`);
      if (currentLi) {
        const display = currentLi.querySelector(".task-timer");
        if (display) {
          if (task.timeLeft <= 0) {
            clearInterval(timerIntervals[id]);
            delete timerIntervals[id];
            task.timerRunning = false;
            display.innerText = "Completed";
            display.classList.add("expired");
            showNotification(`Timer done: "${task.text}"`, "warning");
            saveToStorage();
          } else {
            display.innerText = formatTime(task.timeLeft);
          }
        }
      }
    }, 1000);
    return;
  }

  // ── Feature 18: Pause Timer ──
  if (event.target.classList.contains("stop")) {
    if (timerIntervals[id]) {
      clearInterval(timerIntervals[id]);
      delete timerIntervals[id];
      task.timerRunning = false;
    }
    return;
  }

  // ── Feature 18: Reset Timer ──
  if (event.target.classList.contains("reset")) {
    if (timerIntervals[id]) {
      clearInterval(timerIntervals[id]);
      delete timerIntervals[id];
    }
    task.timeLeft    = 60;
    task.timerRunning = false;
    saveToStorage();
    render();
    return;
  }
});

// Double-click to edit (Feature 9 — alternate trigger)
taskList.addEventListener("dblclick", function (event) {
  const textEl = event.target.closest(".task-text");
  if (!textEl) return;

  const li = event.target.closest(".task-item");
  const editBtn = li.querySelector(".edit-btn");

  textEl.contentEditable = "true";
  textEl.focus();
  if (editBtn) editBtn.innerText = "💾 Save";
});


// ─── FILTER BUTTONS (Feature 11) — Event delegation ───────────
document.querySelector(".filter-btns").addEventListener("click", function (event) {
  if (!event.target.classList.contains("filter-btn")) return;

  // Update active state using event.target (Week 2 — event object)
  document.querySelectorAll(".filter-btn").forEach(btn =>
    btn.classList.remove("active")
  );
  event.target.classList.add("active");

  currentFilter = event.target.dataset.filter;
  render();
});


// ─── DEBOUNCED SEARCH (Feature 12 & 13 — Week 5) ──────────────
function handleSearch(event) {
  currentSearch = event.target.value;
  render();
}

// Wrap with debounce — 300ms delay (Week 5)
searchInput.addEventListener("input", debounce((e) => handleSearch(e), 300));


// ─── DARK MODE TOGGLE (Tier 4 — Feature 22) ───────────────────
darkModeToggle.addEventListener("click", function () {
  document.body.classList.toggle("dark");
  const isDark = document.body.classList.contains("dark");
  darkModeToggle.innerText = isDark ? "☀ Light" : "🌙";
  localStorage.setItem("pf102_theme", isDark ? "dark" : "light");
});


// ─── EXPORT TASKS AS JSON (Tier 4 — Feature 25) ───────────────
exportBtn.addEventListener("click", function () {
  const json     = JSON.stringify(tasks, null, 2);
  const blob     = new Blob([json], { type: "application/json" });
  const url      = URL.createObjectURL(blob);
  const anchor   = document.createElement("a");
  anchor.href     = url;
  anchor.download = "tasks.json";
  anchor.click();
  URL.revokeObjectURL(url);
  showNotification("Tasks exported!", "success");
});


// ─── FETCH CATEGORIES FROM API (Feature 19, 20, 21) ──────────
// Week 6 — fetch, async/await, try/catch
async function getUsers() {
  try {
    const response = await fetch("https://jsonplaceholder.typicode.com/users");
    const users = await response.json();

    console.log(users);

    apiCategories.innerHTML =
      "<span style='font-size:0.75rem;color:var(--text-muted);font-weight:600;'>API tags:</span>";

    users.forEach(user => {
      const tag = document.createElement("span");
      tag.className = "api-tag";
      tag.innerText = `#${user.id}`;
      apiCategories.appendChild(tag);
    });

  } catch (error) {
    console.error("Fetch error:", error);
    showNotification("Could not load API data. Check your connection.", "error");
  } finally {
    hideLoading("loadingIndicator");
  }
}


// ─── INIT — async startup (Week 6) ────────────────────────────
async function init() {
  // Load persisted tasks (Tier 4 — localStorage wrapped in Promise)
  try {
    await loadFromStorage();
  } catch (err) {
    console.error("Could not load from storage:", err);
  }

  // Restore theme
  const savedTheme = localStorage.getItem("pf102_theme");
  if (savedTheme === "dark") {
    document.body.classList.add("dark");
    darkModeToggle.innerText = "☀ Light";
  }

  render(); // Initial render (Week 4)

  // Fetch categories from API (Feature 19)
  await getUsers();
}

init();