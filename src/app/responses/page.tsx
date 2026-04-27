import { prisma } from "@/lib/prisma";
import { getCompanyContext } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export default async function ResponsesPage() {
  const { companyId } = await getCompanyContext();
  const responses = await prisma.surveyResponse.findMany({
    where: { companyId },
    include: {
      survey: true,
      answers: {
        include: {
          question: true,
        },
      },
    },
    orderBy: { submittedAt: "desc" },
    take: 80,
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold">Response Explorer</h1>
        <p className="text-sm text-[var(--muted)]">Inspect raw survey answers and source evidence.</p>
      </div>
      <div className="space-y-3">
        {responses.map((response) => (
          <div key={response.id} className="rounded-lg border border-[var(--border)] bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold">{response.survey.title}</p>
              <p className="text-xs text-[var(--muted)]">{response.submittedAt.toLocaleString()}</p>
            </div>
            <div className="mt-2 space-y-2">
              {response.answers.map((answer) => (
                <div key={answer.id} className="rounded-md border border-[var(--border)] p-2">
                  <p className="text-xs text-[var(--muted)]">{answer.question.label}</p>
                  <p className="text-sm">
                    {answer.textValue ??
                      (Array.isArray(answer.choiceValues)
                        ? answer.choiceValues.map((item) => String(item)).join(", ")
                        : answer.numericValue ?? "No answer")}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ))}
        {responses.length === 0 && (
          <p className="rounded-lg border border-[var(--border)] bg-white p-4 text-sm text-[var(--muted)]">
            No responses yet. Publish a survey and collect submissions from your public link.
          </p>
        )}
      </div>
    </div>
  );
}
