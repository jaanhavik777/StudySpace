import React, { useEffect, useState } from "react";
import axios from "axios";
import { API_URL } from "../config";
import "./StudyPlanner.css";

const blankTask = { title: "", subject: "", dueDate: "" };
const filters = [
  ["open", "Open"],
  ["soon", "Next 7 days"],
  ["overdue", "Overdue"],
  ["completed", "Completed"],
  ["all", "All"],
];

function dateKey(date) {
  return [
    String(date.getFullYear()).padStart(4, "0"),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function orderTasks(a, b) {
  return Number(a.completed) - Number(b.completed) ||
    (a.dueDate || "9999-12-31").localeCompare(b.dueDate || "9999-12-31");
}

function matchesFilter(task, filter, today, weekEnd) {
  switch (filter) {
    case "open": return !task.completed;
    case "completed": return task.completed;
    case "overdue": return !task.completed && task.dueDate && task.dueDate < today;
    case "soon": return !task.completed && task.dueDate >= today && task.dueDate <= weekEnd;
    default: return true;
  }
}

function requestTasks(method, id, data, signal) {
  const path = id ? `/${encodeURIComponent(id)}` : "";
  return axios({
    method,
    url: `${API_URL}/api/tasks${path}`,
    headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
    data,
    signal,
  });
}

export default function StudyPlanner() {
  const [tasks, setTasks] = useState([]);
  const [filter, setFilter] = useState("open");
  const [form, setForm] = useState(blankTask);
  const [editingId, setEditingId] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reload, setReload] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadFailed(false);
    requestTasks("get", null, undefined, controller.signal)
      .then(({ data }) => setTasks(data))
      .catch(() => { if (!controller.signal.aborted) setLoadFailed(true); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [reload]);

  const now = new Date();
  const today = dateKey(now);
  now.setDate(now.getDate() + 6);
  const weekEnd = dateKey(now);
  const visibleTasks = tasks.filter(task => matchesFilter(task, filter, today, weekEnd)).sort(orderTasks);
  const openCount = tasks.filter(task => !task.completed).length;
  const overdueCount = tasks.filter(task => matchesFilter(task, "overdue", today, weekEnd)).length;

  function updateField(event) {
    const { name, value } = event.target;
    setForm(previous => ({ ...previous, [name]: value }));
  }

  function clearForm() {
    setForm(blankTask);
    setEditingId(null);
  }

  async function changeTask(method, id, body, onSuccess) {
    setSaving(true);
    setError("");
    try {
      const { data } = await requestTasks(method, id, body);
      setTasks(previous => {
        if (method === "post") return [data, ...previous];
        if (method === "delete") return previous.filter(task => task._id !== id);
        return previous.map(task => task._id === id ? data : task);
      });
      onSuccess?.();
    } catch (err) {
      setError(err.response?.data?.message || "Could not save your change. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  function saveTask(event) {
    event.preventDefault();
    const title = form.title.trim();
    if (!title) {
      setError("Enter a task title.");
      return;
    }
    changeTask(editingId ? "put" : "post", editingId, {
      title,
      subject: form.subject,
      dueDate: form.dueDate || null,
    }, () => {
      if (!editingId) setFilter("open");
      clearForm();
    });
  }

  function startEdit(task) {
    setEditingId(task._id);
    setForm({ title: task.title, subject: task.subject, dueDate: task.dueDate || "" });
    setPendingDelete(null);
    setError("");
    document.getElementById("planner-title")?.focus();
  }

  return (
    <main className="app-shell study-planner">
      <header className="planner-header">
        <h1>Study Planner</h1>
        {!loading && !loadFailed && (
          <p aria-live="polite">{openCount} open · {overdueCount} overdue</p>
        )}
      </header>

      <form className="planner-panel planner-form" onSubmit={saveTask}>
        <h2>{editingId ? "Edit task" : "Add a task"}</h2>
        <fieldset disabled={loading || loadFailed || saving}>
          <label htmlFor="planner-title">Task
            <input id="planner-title" name="title" value={form.title} onChange={updateField}
              placeholder="Read chapter 4" required maxLength={160} />
          </label>
          <label htmlFor="planner-subject">Subject <span>(optional)</span>
            <input id="planner-subject" name="subject" value={form.subject} onChange={updateField}
              placeholder="Biology" maxLength={60} />
          </label>
          <label htmlFor="planner-due-date">Due date <span>(optional)</span>
            <input id="planner-due-date" name="dueDate" type="date" value={form.dueDate}
              onChange={updateField} min="0001-01-01" max="9999-12-31" />
          </label>
          <div className="planner-actions">
            <button type="submit" className="btn">{editingId ? "Save changes" : "Add task"}</button>
            {editingId && <button type="button" onClick={clearForm}>Cancel</button>}
          </div>
        </fieldset>
      </form>

      <section className="planner-panel" aria-labelledby="planner-tasks">
        <div className="planner-list-header">
          <h2 id="planner-tasks">Your tasks</h2>
          <label>Show
            <select value={filter} onChange={event => setFilter(event.target.value)}>
              {filters.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select>
          </label>
        </div>
        {error && <p role="alert" className="planner-error">{error}</p>}
        {loading && <p role="status">Loading tasks…</p>}
        {loadFailed && (
          <div className="planner-actions">
            <p role="alert">Could not load your tasks.</p>
            <button type="button" onClick={() => setReload(previous => previous + 1)}>Retry</button>
          </div>
        )}
        {!loading && !loadFailed && !visibleTasks.length && (
          <p>{tasks.length ? "No tasks match this filter." : "Add your first task to get started."}</p>
        )}
        <ul className="planner-tasks">
          {visibleTasks.map(task => {
            const overdue = matchesFilter(task, "overdue", today, weekEnd);
            return (
              <li key={task._id} className="planner-task">
                <label className="planner-task-main">
                  <input type="checkbox" checked={task.completed} disabled={saving}
                    onChange={event => changeTask("patch", task._id, { completed: event.target.checked })} />
                  <span>
                    <span className={task.completed ? "planner-task-completed" : undefined}>{task.title}</span>
                    <span className="planner-task-meta">
                      {task.subject && <span>{task.subject}</span>}
                      {task.dueDate && (
                        <time className={overdue ? "planner-overdue" : undefined} dateTime={task.dueDate}>
                          {overdue ? "Overdue · " : "Due "}
                          {new Date(`${task.dueDate}T12:00:00`).toLocaleDateString(undefined, { dateStyle: "medium" })}
                        </time>
                      )}
                    </span>
                  </span>
                </label>
                <div className="planner-actions">
                  {pendingDelete === task._id ? (
                    <>
                      <button type="button" disabled={saving}
                        onClick={() => changeTask("delete", task._id, undefined, () => {
                          setPendingDelete(null);
                          if (editingId === task._id) clearForm();
                        })}>Confirm delete</button>
                      <button type="button" disabled={saving} onClick={() => setPendingDelete(null)}>Keep task</button>
                    </>
                  ) : (
                    <>
                      <button type="button" disabled={saving} aria-label={`Edit ${task.title}`}
                        onClick={() => startEdit(task)}>Edit</button>
                      <button type="button" disabled={saving} aria-label={`Delete ${task.title}`}
                        onClick={() => setPendingDelete(task._id)}>Delete</button>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </main>
  );
}
