"use client";

import { useEffect, useMemo } from "react";
import { SurveyQuestionType } from "@prisma/client";
import { trpc } from "@/trpc/react";
import { QuestionDraft, useSurveyEditorStore } from "@/stores/survey-editor-store";

type SurveyEditorProps = {
  mode: "create" | "edit";
  surveyId?: string;
  initialTitle?: string;
  initialDescription?: string | null;
  initialQuestions?: QuestionDraft[];
};

const QUESTION_TYPES = Object.values(SurveyQuestionType);

const OPTION_TYPES = new Set<SurveyQuestionType>([
  SurveyQuestionType.SINGLE_CHOICE,
  SurveyQuestionType.MULTIPLE_CHOICE,
]);

export function SurveyEditor({
  mode,
  surveyId,
  initialTitle = "",
  initialDescription = "",
  initialQuestions = [
    { type: SurveyQuestionType.SHORT_TEXT, label: "What feedback do you have?", required: true, optionsText: "" },
  ],
}: SurveyEditorProps) {
  const utils = trpc.useUtils();
  const title = useSurveyEditorStore((state) => state.title);
  const description = useSurveyEditorStore((state) => state.description);
  const questions = useSurveyEditorStore((state) => state.questions);
  const status = useSurveyEditorStore((state) => state.status);
  const initialize = useSurveyEditorStore((state) => state.initialize);
  const setTitle = useSurveyEditorStore((state) => state.setTitle);
  const setDescription = useSurveyEditorStore((state) => state.setDescription);
  const setStatus = useSurveyEditorStore((state) => state.setStatus);
  const addQuestion = useSurveyEditorStore((state) => state.addQuestion);
  const removeQuestion = useSurveyEditorStore((state) => state.removeQuestion);
  const setQuestionType = useSurveyEditorStore((state) => state.setQuestionType);
  const setQuestionLabel = useSurveyEditorStore((state) => state.setQuestionLabel);
  const setQuestionOptions = useSurveyEditorStore((state) => state.setQuestionOptions);
  const setQuestionRequired = useSurveyEditorStore((state) => state.setQuestionRequired);

  const createSurvey = trpc.survey.create.useMutation();
  const updateSurvey = trpc.survey.update.useMutation();

  useEffect(() => {
    const editorKey = mode === "create" ? "survey-create" : `survey-edit-${surveyId ?? "unknown"}`;
    initialize(editorKey, {
      title: initialTitle,
      description: initialDescription ?? "",
      questions: initialQuestions,
    });
  }, [initialize, initialDescription, initialQuestions, initialTitle, mode, surveyId]);

  const payload = useMemo(
    () => ({
      title,
      description,
      questions: questions.map((question) => ({
        id: question.id,
        type: question.type,
        label: question.label,
        required: question.required,
        options: OPTION_TYPES.has(question.type)
          ? question.optionsText
              .split(",")
              .map((item) => item.trim())
              .filter(Boolean)
          : [],
      })),
    }),
    [title, description, questions],
  );

  async function onSave() {
    setStatus(null);
    try {
      if (mode === "create") {
        const created = await createSurvey.mutateAsync(payload);
        await utils.survey.list.invalidate();
        window.location.href = `/surveys/${created.id}/edit`;
      } else {
        if (!surveyId) {
          throw new Error("Survey ID is required for update");
        }
        await updateSurvey.mutateAsync({ id: surveyId, ...payload });
        await utils.survey.getById.invalidate({ id: surveyId });
        await utils.survey.list.invalidate();
        setStatus("Saved");
      }
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Failed to save survey");
    }
  }

  const saving = createSurvey.isPending || updateSurvey.isPending;

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-[var(--border)] bg-white p-4">
        <label className="block text-sm">
          Survey title
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className="mt-1 w-full rounded-md border border-[var(--border)] px-3 py-2"
          />
        </label>
        <label className="mt-3 block text-sm">
          Description
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={3}
            className="mt-1 w-full rounded-md border border-[var(--border)] px-3 py-2"
          />
        </label>
      </div>

      {questions.map((question, index) => (
        <div key={index} className="rounded-lg border border-[var(--border)] bg-white p-4">
          <div className="grid gap-2 md:grid-cols-[0.8fr,2fr,auto]">
            <select
              value={question.type}
              onChange={(event) =>
                setQuestionType(index, event.target.value as SurveyQuestionType)
              }
              className="rounded-md border border-[var(--border)] px-3 py-2 text-sm"
            >
              {QUESTION_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
            <input
              value={question.label}
              onChange={(event) => setQuestionLabel(index, event.target.value)}
              placeholder="Question prompt"
              className="rounded-md border border-[var(--border)] px-3 py-2 text-sm"
            />
            <button
              type="button"
              onClick={() => removeQuestion(index)}
              className="rounded-md border border-[var(--border)] px-3 py-2 text-xs text-[var(--muted)]"
            >
              Remove
            </button>
          </div>
          {OPTION_TYPES.has(question.type) && (
            <input
              value={question.optionsText}
              onChange={(event) => setQuestionOptions(index, event.target.value)}
              placeholder="Options separated by commas"
              className="mt-2 w-full rounded-md border border-[var(--border)] px-3 py-2 text-sm"
            />
          )}
          <label className="mt-2 flex items-center gap-2 text-xs text-[var(--muted)]">
            <input
              type="checkbox"
              checked={question.required}
              onChange={(event) => setQuestionRequired(index, event.target.checked)}
            />
            Required
          </label>
        </div>
      ))}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={addQuestion}
          className="rounded-md border border-[var(--border)] bg-white px-3 py-2 text-sm"
        >
          Add question
        </button>
        <button
          type="button"
          onClick={onSave}
          disabled={saving}
          className="rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
        >
          {saving ? "Saving..." : "Save survey"}
        </button>
        {status && <span className="self-center text-sm text-[var(--muted)]">{status}</span>}
      </div>
    </div>
  );
}
