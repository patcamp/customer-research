"use client";

import { FormEvent, useState } from "react";
import { UploadCloud, Loader2 } from "lucide-react";
import { trpc } from "@/trpc/react";

type UploadResult = {
  uploadId: string;
  jobId: string;
};

export function IngestForm() {
  const runJobs = trpc.jobs.runPending.useMutation();
  const [file, setFile] = useState<File | null>(null);
  const [sourceType, setSourceType] = useState("CSV");
  const [rawText, setRawText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<UploadResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setResult(null);
    setIsSubmitting(true);
    try {
      const form = new FormData();
      form.append("sourceType", sourceType);
      if (file) {
        form.append("file", file);
      } else if (rawText.trim().length > 0) {
        form.append("rawText", rawText);
      } else {
        throw new Error("Add a CSV file or transcript text");
      }

      const response = await fetch("/api/uploads", {
        method: "POST",
        body: form,
      });
      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        throw new Error(body.error ?? "Upload failed");
      }
      const body = (await response.json()) as UploadResult;
      setResult(body);
      await runJobs.mutateAsync({ limit: 5 });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-5 space-y-4">
      <label className="block text-sm">
        Source Type
        <select
          value={sourceType}
          onChange={(event) => setSourceType(event.target.value)}
          className="mt-1 block w-full rounded-md border border-[var(--border)] bg-white px-3 py-2"
        >
          {["CSV", "TRANSCRIPT", "SURVEY", "REVIEW", "TICKET", "OTHER"].map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-sm">
        Upload file
        <input
          type="file"
          accept=".csv,.txt"
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          className="mt-1 block w-full rounded-md border border-[var(--border)] bg-white px-3 py-2"
        />
      </label>
      <label className="block text-sm">
        Or paste text
        <textarea
          rows={7}
          value={rawText}
          onChange={(event) => setRawText(event.target.value)}
          className="mt-1 block w-full rounded-md border border-[var(--border)] bg-white px-3 py-2"
          placeholder="Paste call transcript, survey comments, or ticket text."
        />
      </label>
      <button
        type="submit"
        disabled={isSubmitting}
        className="inline-flex items-center gap-2 rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
      >
        {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />}
        Ingest Feedback
      </button>
      {error && <p className="text-sm text-[var(--danger)]">{error}</p>}
      {result && (
        <p className="text-sm text-[var(--accent)]">
          Upload queued. Upload ID: <code>{result.uploadId}</code>, Job ID: <code>{result.jobId}</code>
        </p>
      )}
    </form>
  );
}
