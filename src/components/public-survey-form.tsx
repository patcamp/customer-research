"use client";

import { useEffect, useMemo, useState } from "react";
import { SurveyQuestionType } from "@prisma/client";

type PublicQuestion = {
  id: string;
  type: SurveyQuestionType;
  label: string;
  required: boolean;
  options?: string[];
  orderIndex: number;
};

type PublicSurvey = {
  id: string;
  publicId: string;
  title: string;
  description?: string;
  questions: PublicQuestion[];
};

export function PublicSurveyForm({ publicId }: { publicId: string }) {
  const [survey, setSurvey] = useState<PublicSurvey | null>(null);
  const [answers, setAnswers] = useState<Record<string, string | string[] | number>>({});
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch(`/api/public/surveys/${publicId}`)
      .then((response) => response.json())
      .then((payload) => {
        if (payload.error) {
          setError(payload.error);
          return;
        }
        setSurvey(payload as PublicSurvey);
      })
      .catch(() => setError("Unable to load survey"));
  }, [publicId]);

  const answeredCount = useMemo(
    () =>
      survey?.questions.filter((question) => {
        const value = answers[question.id];
        if (value === undefined || value === null) return false;
        if (typeof value === "string") return value.trim().length > 0;
        if (Array.isArray(value)) return value.length > 0;
        return true;
      }).length ?? 0,
    [survey, answers],
  );

  async function onSubmit() {
    if (!survey) return;
    setSubmitting(true);
    setError(null);
    const payload = {
      answers: survey.questions.map((question) => ({
        questionId: question.id,
        value: answers[question.id] ?? null,
      })),
    };
    const response = await fetch(`/api/public/surveys/${survey.publicId}/submit`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = (await response.json()) as { error?: string };
    if (!response.ok) {
      setError(body.error ?? "Submit failed");
      setSubmitting(false);
      return;
    }
    setSubmitted(true);
    setSubmitting(false);
  }

  if (submitted) {
    return (
      <div className="mx-auto flex min-h-screen w-full max-w-2xl items-center px-4 py-10">
        <div className="w-full rounded-lg border border-[var(--border)] bg-white p-6 text-center">
          <h1 className="text-xl font-semibold">Thanks for your response</h1>
          <p className="mt-2 text-sm text-[var(--muted)]">Your feedback has been recorded.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-8">
      <div className="rounded-lg border border-[var(--border)] bg-white p-5">
        <h1 className="text-xl font-semibold">{survey?.title ?? "Loading survey..."}</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">{survey?.description ?? "Please answer the questions below."}</p>
        {survey && (
          <p className="mt-3 text-xs text-[var(--muted)]">
            Progress: {answeredCount}/{survey.questions.length}
          </p>
        )}
      </div>

      {survey && (
        <div className="mt-4 space-y-3">
          {survey.questions.map((question) => (
            <div key={question.id} className="rounded-lg border border-[var(--border)] bg-white p-4">
              <p className="text-sm font-medium">
                {question.label}
                {question.required ? " *" : ""}
              </p>
              <div className="mt-2">
                {(question.type === SurveyQuestionType.SHORT_TEXT ||
                  question.type === SurveyQuestionType.LONG_TEXT) && (
                  <textarea
                    rows={question.type === SurveyQuestionType.LONG_TEXT ? 4 : 2}
                    className="w-full rounded-md border border-[var(--border)] px-3 py-2 text-sm"
                    value={String(answers[question.id] ?? "")}
                    onChange={(event) =>
                      setAnswers((prev) => ({ ...prev, [question.id]: event.target.value }))
                    }
                  />
                )}
                {question.type === SurveyQuestionType.SINGLE_CHOICE &&
                  question.options?.map((option) => (
                    <label key={option} className="mt-1 flex items-center gap-2 text-sm">
                      <input
                        type="radio"
                        name={question.id}
                        checked={answers[question.id] === option}
                        onChange={() => setAnswers((prev) => ({ ...prev, [question.id]: option }))}
                      />
                      {option}
                    </label>
                  ))}
                {question.type === SurveyQuestionType.MULTIPLE_CHOICE &&
                  question.options?.map((option) => (
                    <label key={option} className="mt-1 flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={
                          Array.isArray(answers[question.id]) &&
                          (answers[question.id] as string[]).includes(option)
                        }
                        onChange={(event) =>
                          setAnswers((prev) => {
                            const existing = Array.isArray(prev[question.id])
                              ? [...(prev[question.id] as string[])]
                              : [];
                            if (event.target.checked) {
                              existing.push(option);
                            } else {
                              const idx = existing.indexOf(option);
                              if (idx >= 0) existing.splice(idx, 1);
                            }
                            return { ...prev, [question.id]: existing };
                          })
                        }
                      />
                      {option}
                    </label>
                  ))}
                {(question.type === SurveyQuestionType.RATING || question.type === SurveyQuestionType.NPS) && (
                  <input
                    type="range"
                    min={question.type === SurveyQuestionType.NPS ? 0 : 1}
                    max={question.type === SurveyQuestionType.NPS ? 10 : 5}
                    value={Number(answers[question.id] ?? (question.type === SurveyQuestionType.NPS ? 5 : 3))}
                    onChange={(event) =>
                      setAnswers((prev) => ({ ...prev, [question.id]: Number(event.target.value) }))
                    }
                    className="w-full"
                  />
                )}
              </div>
            </div>
          ))}
          {error && <p className="text-sm text-[var(--danger)]">{error}</p>}
          <button
            type="button"
            onClick={onSubmit}
            disabled={submitting}
            className="w-full rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
          >
            {submitting ? "Submitting..." : "Submit"}
          </button>
        </div>
      )}
    </div>
  );
}
