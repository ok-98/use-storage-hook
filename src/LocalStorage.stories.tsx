import React, { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useLocalStorage } from "../lib";
import { dangerButton, deleteButton, Section } from "./Section";

const meta = {
  title: "localStorage",
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const UserNameDemo = () => {
  const [name, setName, removeName] = useLocalStorage<string>("userName", "");
  return (
    <Section
      title="User name"
      description="Type a name and reload the page: it persists in localStorage."
    >
      <input
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Enter your name"
        style={{ marginRight: "0.5rem" }}
      />
      <button onClick={removeName}>Clear name</button>
      {name && (
        <p>
          Hello, <strong>{name}</strong>! 👋
        </p>
      )}
    </Section>
  );
};

export const UserName: Story = { render: () => <UserNameDemo /> };

interface Todo {
  id: number;
  text: string;
  completed: boolean;
}

const TodoListDemo = () => {
  const [todos, setTodos, removeTodos] = useLocalStorage<Todo[]>("todos", []);
  const [newTodo, setNewTodo] = useState("");

  const addTodo = () => {
    if (!newTodo.trim()) return;
    setTodos((prev) => [...prev, { id: Date.now(), text: newTodo, completed: false }]);
    setNewTodo("");
  };

  return (
    <Section title="Todo list" description="An array of objects, stored as JSON.">
      <div style={{ marginBottom: "1rem" }}>
        <input
          type="text"
          value={newTodo}
          onChange={(e) => setNewTodo(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && addTodo()}
          placeholder="Add a new todo"
          style={{ marginRight: "0.5rem", width: "300px" }}
        />
        <button onClick={addTodo}>Add todo</button>
        {todos.length > 0 && (
          <button onClick={removeTodos} style={{ ...dangerButton, marginLeft: "0.5rem" }}>
            Clear all
          </button>
        )}
      </div>
      <ul style={{ listStyle: "none", padding: 0 }}>
        {todos.map((todo) => (
          <li
            key={todo.id}
            style={{
              padding: "0.75rem",
              marginBottom: "0.5rem",
              background: "#f5f5f5",
              borderRadius: "4px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <label style={{ display: "flex", alignItems: "center", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={todo.completed}
                onChange={() =>
                  setTodos((prev) =>
                    prev.map((t) => (t.id === todo.id ? { ...t, completed: !t.completed } : t)),
                  )
                }
                style={{ marginRight: "0.5rem" }}
              />
              <span style={{ textDecoration: todo.completed ? "line-through" : "none" }}>
                {todo.text}
              </span>
            </label>
            <button
              onClick={() => setTodos((prev) => prev.filter((t) => t.id !== todo.id))}
              style={deleteButton}
            >
              Delete
            </button>
          </li>
        ))}
      </ul>
      {todos.length === 0 && <p style={{ color: "#999" }}>No todos yet. Add one above!</p>}
    </Section>
  );
};

export const TodoList: Story = { render: () => <TodoListDemo /> };

const SyncedInput = ({ label }: { label: string }) => {
  const [text, setText] = useLocalStorage<string>("syncedText", "");
  return (
    <label style={{ display: "block", marginBottom: "0.5rem" }}>
      {label}: <input type="text" value={text} onChange={(e) => setText(e.target.value)} />
    </label>
  );
};

export const SyncedComponents: Story = {
  render: () => (
    <Section
      title="Synced components"
      description="Two separate components using the same key stay in sync. Open this story in a second tab: changes made there show up here too."
    >
      <SyncedInput label="Component A" />
      <SyncedInput label="Component B" />
    </Section>
  ),
};
