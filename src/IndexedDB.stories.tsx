import React, { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useIndexedDBStorage } from "../lib";
import { dangerButton, deleteButton, Section } from "./Section";

const meta = {
  title: "IndexedDB",
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

interface Note {
  id: number;
  title: string;
  content: string;
  createdAt: number;
}

const NotesDemo = () => {
  const [notes, setNotes, removeNotes] = useIndexedDBStorage<Note[]>("notes", []);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");

  const addNote = () => {
    if (!title.trim() && !content.trim()) return;
    setNotes((prev) => [
      ...prev,
      { id: Date.now(), title: title || "Untitled note", content, createdAt: Date.now() },
    ]);
    setTitle("");
    setContent("");
  };

  return (
    <Section
      title="Notes manager"
      background="#f9f9ff"
      description="IndexedDB can store much more data than localStorage (typically 50 MB+), as structured clones rather than JSON. See DevTools → Application → IndexedDB → AppStorage."
    >
      <div style={{ marginBottom: "1rem" }}>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Note title"
          style={{ width: "300px" }}
        />
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Note content..."
          rows={3}
          style={{ display: "block", marginTop: "0.5rem", width: "100%", maxWidth: "600px" }}
        />
        <button onClick={addNote} style={{ marginTop: "0.5rem" }}>
          Add note
        </button>
        {notes.length > 0 && (
          <button onClick={removeNotes} style={{ ...dangerButton, marginLeft: "0.5rem" }}>
            Clear all notes
          </button>
        )}
      </div>
      <div style={{ display: "grid", gap: "1rem" }}>
        {notes.map((note) => (
          <div
            key={note.id}
            style={{
              padding: "1rem",
              background: "white",
              borderRadius: "4px",
              border: "1px solid #ddd",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "start",
                marginBottom: "0.5rem",
              }}
            >
              <h3 style={{ margin: 0, fontSize: "1.2rem" }}>{note.title}</h3>
              <button
                onClick={() => setNotes((prev) => prev.filter((n) => n.id !== note.id))}
                style={deleteButton}
              >
                Delete
              </button>
            </div>
            <p style={{ margin: "0.5rem 0", whiteSpace: "pre-wrap" }}>{note.content}</p>
            <small style={{ color: "#999" }}>
              Created: {new Date(note.createdAt).toLocaleString()}
            </small>
          </div>
        ))}
      </div>
      {notes.length === 0 && <p style={{ color: "#999" }}>No notes yet. Create one above!</p>}
    </Section>
  );
};

export const Notes: Story = { render: () => <NotesDemo /> };

interface UserPreferences {
  theme: "light" | "dark" | "auto";
  fontSize: number;
  notifications: boolean;
}

const defaultPreferences: UserPreferences = { theme: "light", fontSize: 14, notifications: true };

const PreferencesDemo = () => {
  const [preferences, setPreferences, removePreferences] = useIndexedDBStorage<UserPreferences>(
    "userPreferences",
    defaultPreferences,
  );

  const update = <K extends keyof UserPreferences>(key: K, value: UserPreferences[K]) =>
    setPreferences((prev) => ({ ...prev, [key]: value }));

  return (
    <Section
      title="User preferences"
      background="#fff9f9"
      description="A settings object stored in IndexedDB."
    >
      <div style={{ display: "grid", gap: "1rem", maxWidth: "500px" }}>
        <label>
          <strong>Theme</strong>
          <select
            value={preferences.theme}
            onChange={(e) => update("theme", e.target.value as UserPreferences["theme"])}
            style={{ display: "block", width: "100%" }}
          >
            <option value="light">Light</option>
            <option value="dark">Dark</option>
            <option value="auto">Auto</option>
          </select>
        </label>
        <label>
          <strong>Font size: {preferences.fontSize}px</strong>
          <input
            type="range"
            min="12"
            max="24"
            value={preferences.fontSize}
            onChange={(e) => update("fontSize", Number(e.target.value))}
            style={{ display: "block", width: "100%" }}
          />
        </label>
        <label style={{ display: "flex", alignItems: "center", cursor: "pointer" }}>
          <input
            type="checkbox"
            checked={preferences.notifications}
            onChange={(e) => update("notifications", e.target.checked)}
            style={{ marginRight: "0.5rem" }}
          />
          <strong>Enable notifications</strong>
        </label>
        <div style={{ padding: "1rem", background: "#f5f5f5", borderRadius: "4px" }}>
          <strong>Current preferences:</strong>
          <pre style={{ margin: "0.5rem 0 0 0", fontSize: "0.9rem" }}>
            {JSON.stringify(preferences, null, 2)}
          </pre>
        </div>
        <button onClick={removePreferences} style={dangerButton}>
          Reset to defaults
        </button>
      </div>
    </Section>
  );
};

export const Preferences: Story = { render: () => <PreferencesDemo /> };
