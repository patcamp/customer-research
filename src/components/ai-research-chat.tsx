"use client";

import { FormEvent, useMemo } from "react";
import { Bot, ChevronDown, ChevronUp, Send } from "lucide-react";
import { trpc } from "@/trpc/react";
import { useAiChatStore } from "@/stores/ai-chat-store";

type Citation = {
  type: "feedback" | "cluster" | "insight";
  id: string;
  label: string;
  quote: string;
  score: number;
  sourceType?: string;
  occurredAt?: string;
};

export function AiResearchChat() {
  const utils = trpc.useUtils();
  const selectedSessionId = useAiChatStore((state) => state.selectedSessionId);
  const setSelectedSessionId = useAiChatStore((state) => state.setSelectedSessionId);
  const input = useAiChatStore((state) => state.input);
  const setInput = useAiChatStore((state) => state.setInput);
  const clearInput = useAiChatStore((state) => state.clearInput);
  const expandedEvidence = useAiChatStore((state) => state.expandedEvidence);
  const toggleEvidence = useAiChatStore((state) => state.toggleEvidence);

  const sessionsQuery = trpc.ai.listSessions.useQuery();
  const suggestionsQuery = trpc.ai.suggestedQuestions.useQuery();
  const activeSessionId = selectedSessionId ?? sessionsQuery.data?.[0]?.id ?? null;
  const sessionQuery = trpc.ai.getSession.useQuery(
    { sessionId: activeSessionId ?? "" },
    { enabled: Boolean(activeSessionId) },
  );
  const askMutation = trpc.ai.ask.useMutation();

  const messages = sessionQuery.data?.messages ?? [];
  const pending = askMutation.isPending;

  const headerSummary = useMemo(() => {
    const total = sessionsQuery.data?.length ?? 0;
    return `${total} research threads`;
  }, [sessionsQuery.data]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = input.trim();
    if (!question) return;

    const response = await askMutation.mutateAsync({
      sessionId: activeSessionId ?? undefined,
      question,
    });
    clearInput();
    setSelectedSessionId(response.sessionId);
    await Promise.all([
      utils.ai.listSessions.invalidate(),
      utils.ai.getSession.invalidate({ sessionId: response.sessionId }),
    ]);
  }

  return (
    <div className="grid gap-4 md:grid-cols-[280px,1fr]">
      <aside className="rounded-lg border border-[var(--border)] bg-white p-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Research Threads</h2>
          <span className="text-xs text-[var(--muted)]">{headerSummary}</span>
        </div>
        <div className="mt-3 space-y-2">
          {sessionsQuery.data?.map((session) => (
            <button
              key={session.id}
              type="button"
              onClick={() => setSelectedSessionId(session.id)}
              className={`w-full rounded-md border px-3 py-2 text-left text-sm ${
                activeSessionId === session.id
                  ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                  : "border-[var(--border)] hover:bg-[var(--surface)]"
              }`}
            >
              <p className="font-medium">{session.title ?? "Untitled thread"}</p>
              <p className="mt-1 text-xs text-[var(--muted)]">
                {(session.lastMessageAt ?? session.createdAt).toLocaleString()}
              </p>
            </button>
          ))}
          {sessionsQuery.data?.length === 0 && (
            <p className="text-xs text-[var(--muted)]">Start a chat to create your first thread.</p>
          )}
        </div>
      </aside>

      <section className="rounded-lg border border-[var(--border)] bg-white p-4">
        <div className="flex items-center gap-2">
          <Bot className="h-4 w-4 text-[var(--accent)]" />
          <h1 className="text-lg font-semibold">AI Research Assistant</h1>
        </div>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Grounded answers from your survey responses, feedback items, and clustered insights.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {suggestionsQuery.data?.map((question) => (
            <button
              key={question}
              type="button"
              className="rounded-md border border-[var(--border)] px-3 py-1 text-xs hover:bg-[var(--surface)]"
              onClick={() => setInput(question)}
            >
              {question}
            </button>
          ))}
        </div>

        <div className="mt-4 h-[460px] space-y-3 overflow-y-auto rounded-md border border-[var(--border)] bg-[var(--surface)]/40 p-3">
          {messages.map((message) => {
            const isAssistant = message.role === "ASSISTANT";
            const citations = (message.citations as Citation[] | null) ?? [];
            const expanded = expandedEvidence[message.id] ?? false;

            return (
              <div
                key={message.id}
                className={`max-w-[92%] rounded-md border p-3 ${
                  isAssistant
                    ? "border-[var(--border)] bg-white"
                    : "ml-auto border-[var(--accent)] bg-[var(--accent-soft)]"
                }`}
              >
                <p className="whitespace-pre-wrap text-sm">{message.content}</p>
                {isAssistant && citations.length > 0 && (
                  <div className="mt-2">
                    <button
                      type="button"
                      onClick={() => toggleEvidence(message.id)}
                      className="inline-flex items-center gap-1 text-xs text-[var(--accent)]"
                    >
                      Show evidence {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                    </button>
                    {expanded && (
                      <div className="mt-2 space-y-2">
                        {citations.map((citation) => (
                          <div key={`${citation.type}-${citation.id}`} className="rounded-md border border-[var(--border)] p-2">
                            <p className="text-xs font-medium">
                              {citation.type.toUpperCase()} • {citation.label}
                            </p>
                            <p className="mt-1 text-xs">{citation.quote}</p>
                            <p className="mt-1 text-[10px] text-[var(--muted)]">
                              score {citation.score.toFixed(2)}
                              {citation.sourceType ? ` • ${citation.sourceType}` : ""}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          {messages.length === 0 && !pending && (
            <p className="text-sm text-[var(--muted)]">
              Ask your first question. The assistant will answer only from your company data and include citations.
            </p>
          )}
          {pending && <p className="text-sm text-[var(--muted)]">Thinking with retrieved evidence...</p>}
        </div>

        <form onSubmit={onSubmit} className="mt-3 flex gap-2">
          <input
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Ask about trends, complaints, segments, or supporting quotes..."
            className="w-full rounded-md border border-[var(--border)] px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={pending || !input.trim()}
            className="inline-flex items-center gap-1 rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
          >
            <Send className="h-3.5 w-3.5" />
            Ask
          </button>
        </form>
      </section>
    </div>
  );
}
