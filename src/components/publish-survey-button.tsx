"use client";

import { useState } from "react";
import { trpc } from "@/trpc/react";

export function PublishSurveyButton({
  surveyId,
  status,
}: {
  surveyId: string;
  status: string;
}) {
  const [loading, setLoading] = useState(false);
  const utils = trpc.useUtils();
  const togglePublishMutation = trpc.survey.togglePublish.useMutation();

  async function togglePublish() {
    setLoading(true);
    try {
      await togglePublishMutation.mutateAsync({ id: surveyId });
      await utils.survey.list.invalidate();
      await utils.survey.getById.invalidate({ id: surveyId });
      window.location.reload();
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={togglePublish}
      disabled={loading}
      className="rounded-md border border-[var(--border)] bg-white px-3 py-2 text-xs text-[var(--muted)] disabled:opacity-60"
    >
      {loading
        ? "Updating..."
        : status === "PUBLISHED"
          ? "Close Survey"
          : "Publish Survey"}
    </button>
  );
}
