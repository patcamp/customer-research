"use client";

import { useState } from "react";

export function RenameClusterForm({
  clusterId,
  currentName,
}: {
  clusterId: string;
  currentName?: string | null;
}) {
  const [value, setValue] = useState(currentName ?? "");
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("saving");
    try {
      const response = await fetch(`/api/clusters/${clusterId}`, {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({ userLabel: value.trim() || null }),
      });
      if (!response.ok) {
        throw new Error("Unable to rename cluster");
      }
      setStatus("saved");
      setTimeout(() => setStatus("idle"), 2000);
    } catch {
      setStatus("error");
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-3 flex items-center gap-2">
      <input
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Rename this theme"
        className="w-full rounded-md border border-[var(--border)] bg-white px-3 py-2 text-sm"
      />
      <button type="submit" className="rounded-md bg-[var(--accent)] px-3 py-2 text-xs font-medium text-white">
        Save
      </button>
      {status === "saving" && <span className="text-xs text-[var(--muted)]">Saving...</span>}
      {status === "saved" && <span className="text-xs text-[var(--accent)]">Saved</span>}
      {status === "error" && <span className="text-xs text-[var(--danger)]">Retry</span>}
    </form>
  );
}
