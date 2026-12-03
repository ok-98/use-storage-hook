import React, { ReactNode } from "react";

export const Section = ({
  title,
  description,
  background,
  children,
}: {
  title: string;
  description?: ReactNode;
  background?: string;
  children: ReactNode;
}) => (
  <div
    style={{
      maxWidth: "800px",
      padding: "1rem",
      border: "1px solid #ccc",
      borderRadius: "8px",
      background,
    }}
  >
    <h2>{title}</h2>
    {description && <p style={{ fontSize: "0.9rem", color: "#666" }}>{description}</p>}
    {children}
  </div>
);

export const dangerButton = { background: "#ff4444", color: "white" } as const;

export const deleteButton = {
  padding: "0.25rem 0.75rem",
  background: "#ff6b6b",
  color: "white",
  border: "none",
  borderRadius: "4px",
  cursor: "pointer",
} as const;
