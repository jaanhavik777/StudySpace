import { API_URL as API } from "../config";
import React, { useState, useEffect } from "react";
import axios from "axios";
import "./Pomodoro.css";

const durations = { focus: "focusTime", short: "shortBreak", long: "longBreak" };

function secondsFor(settings, mode) {
  return Math.round(settings[durations[mode]] * 60);
}

async function persistStats(stats) {
  try {
    await axios.post(`${API}/api/pomodoro/update`, {
      ...stats,
      user: "guest",
      totalSessions: Number(stats.totalSessions || 0),
      totalStudyTime: Number(stats.totalStudyTime || 0),
      tasksDone: Number(stats.tasksDone || 0),
    });
  } catch {
    console.error("Failed to persist Pomodoro stats");
  }
}

export default function Pomodoro() {
  const [time, setTime] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [mode, setMode] = useState("focus");
  const [cycleCount, setCycleCount] = useState(0);
  const [stats, setStats] = useState({
    totalSessions: 0, totalStudyTime: 0, tasksDone: 0, todos: [], notes: "",
  });
  const [settings, setSettings] = useState({
    focusTime: 25, shortBreak: 5, longBreak: 15, cyclesBeforeLong: 3,
  });
  const [newTodo, setNewTodo] = useState("");
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    document.body.classList.add("pomodoro-active");
    const controller = new AbortController();
    const options = { signal: controller.signal };

    axios.get(`${API}/api/settings`, options)
      .then(({ data }) => {
        if (data && Object.values(durations).every(key => Number.isFinite(data[key]) && data[key] * 60 >= 1)
          && Number.isInteger(data.cyclesBeforeLong) && data.cyclesBeforeLong > 0) {
          setSettings(data);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) console.error("Failed to load Pomodoro settings");
      });

    axios.get(`${API}/api/pomodoro/guest`, options)
      .then(({ data }) => {
        if (!data || data.message) return;
        setStats({
          totalSessions: data.totalSessions || 0,
          totalStudyTime: data.totalStudyTime || 0,
          tasksDone: data.tasksDone || 0,
          todos: data.todos || [],
          notes: data.notes || "",
        });
      })
      .catch(() => {
        if (!controller.signal.aborted) console.error("Failed to load Pomodoro stats");
      });

    return () => {
      controller.abort();
      document.body.classList.remove("pomodoro-active");
    };
  }, []);

  useEffect(() => {
    setTime(secondsFor(settings, mode));
  }, [mode, settings]);

  useEffect(() => {
    if (!running || time <= 0) return;
    const tick = setTimeout(() => {
      setTime(time - 1);
      setElapsed(previous => previous + 1);
    }, 1000);
    return () => clearTimeout(tick);
  }, [running, time]);

  useEffect(() => {
    if (!running || time !== 0) return;
    const minutes = mode === "focus" ? Math.floor(elapsed / 60) : 0;
    const next = {
      ...stats,
      totalSessions: stats.totalSessions + 1,
      totalStudyTime: stats.totalStudyTime + minutes,
    };
    setStats(next);
    persistStats(next);

    const nextCycle = mode === "focus" ? cycleCount + 1 : cycleCount;
    const nextMode = mode !== "focus" ? "focus"
      : nextCycle % settings.cyclesBeforeLong === 0 ? "long" : "short";
    setCycleCount(nextCycle);
    setMode(nextMode);
    setTime(secondsFor(settings, nextMode));
    setElapsed(0);
    setRunning(false);
  }, [running, time, elapsed, mode, cycleCount, settings, stats]);

  function saveData() {
    const next = {
      ...stats,
      totalSessions: stats.totalSessions + 1,
      totalStudyTime: stats.totalStudyTime + Math.floor(elapsed / 60),
    };
    setStats(next);
    setElapsed(0);
    persistStats(next);
  }

  const formatTime = (t) =>
    `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(                  //timer format (converts sec to mins:sec)
      2,
      "0"
    )}`;

  const addTodo = () => {                                                                         //add task
    if (!newTodo.trim()) return;
    const newItem = { text: newTodo.trim(), done: false };
    const updatedTodos = [...stats.todos, newItem];
    
    const next = { ...stats, todos: updatedTodos };                                                   // tasksDone unchanged
    setStats(next);
    setNewTodo("");
    persistStats(next);
  };

  const toggleTodo = (index) => {                                                             //toggles todo
    const updated = stats.todos.map((t, i) =>
      i === index ? { ...t, done: !t.done } : t
    );


    const newTasksDone = updated.reduce((acc, t) => acc + (t.done ? 1 : 0), 0);                           //tasksDone changed

    const next = { ...stats, todos: updated, tasksDone: newTasksDone };                           
    setStats(next);
    persistStats(next);
  };
  const deleteTodo = (index) => {
    const updatedTodos = stats.todos.filter((_, todoIndex) => todoIndex !== index);
    const next = {
      ...stats,
      todos: updatedTodos,
      tasksDone: stats.tasksDone + 1,
    };
    setStats(next);
    persistStats(next);
  };


  return (
    <div className="pomodoro-page">
      <h1 className="pomodoro-title">
        {mode === "focus" ? "Focus Time" : mode === "short" ? "Short Break" : "Long Break"}
      </h1>

      <div className="pomodoro-layout">
        <div className="glass-card stats">
          <h2>Study Statistics</h2>
          <p>Total Sessions: {stats.totalSessions}</p>
          <p>Study Time: {stats.totalStudyTime}m</p>
          <p>Tasks Done: {stats.tasksDone}</p>
        </div>

        <div className="glass-card timer">
          <h2>{formatTime(time)}</h2>
          <div className="buttons">
            <button onClick={() => setRunning(!running)}>
              {running ? "Pause" : "Start"}
            </button>
            <button
              onClick={() => {
                setRunning(false);
                setElapsed(0);
                setTime(secondsFor(settings, mode));
              }}
            >
              Reset
            </button>
            <button onClick={saveData}>Save</button>
          </div>
        </div>

        <div className="right-cards">
          <div className="glass-card todo">
            <h3>To-Do List</h3>
            <div className="todo-input">
              <input
                type="text"
                placeholder="Add a new task..."
                value={newTodo}
                onChange={(e) => setNewTodo(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addTodo()}
              />
              <button onClick={addTodo}>+</button>
            </div>

            <div className="todo-list">
              {stats.todos.length === 0 ? (
                <p>No tasks yet</p>
              ) : (
                stats.todos.map((todo, i) => (
                  <div key={i} className="todo-item">
                    <span
                      onClick={() => toggleTodo(i)}
                      style={{
                        textDecoration: todo.done ? "line-through" : "none",
                        opacity: todo.done ? 0.6 : 1,
                        cursor: "pointer",
                      }}
                    >
                      {todo.text}
                    </span>
                    <button onClick={() => deleteTodo(i)}>✕</button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="glass-card quick-note">
            <h3>Quick Note</h3>
            <textarea
              value={stats.notes}
              onChange={(e) => {
                const next = { ...stats, notes: e.target.value };
                setStats(next);
                persistStats(next);
              }}
              placeholder="Write notes..."
            />
          </div>
        </div>
      </div>
    </div>
  );
}
