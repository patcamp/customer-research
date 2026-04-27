import { notFound } from "next/navigation";
import { SurveyEditor } from "@/components/survey-editor";
import { PublishSurveyButton } from "@/components/publish-survey-button";
import { prisma } from "@/lib/prisma";
import { getCompanyContext } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export default async function EditSurveyPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { companyId } = await getCompanyContext();
  const survey = await prisma.survey.findFirst({
    where: { id, companyId },
    include: { questions: { orderBy: { orderIndex: "asc" } }, _count: { select: { responses: true } } },
  });
  if (!survey) {
    notFound();
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-[var(--border)] bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-lg font-semibold">{survey.title}</h1>
            <p className="text-xs text-[var(--muted)]">
              Status: {survey.status} | Responses: {survey._count.responses}
            </p>
          </div>
          <PublishSurveyButton surveyId={survey.id} status={survey.status} />
        </div>
        <p className="mt-2 text-xs text-[var(--muted)]">
          Public link:{" "}
          <a className="underline" href={`/s/${survey.publicId}`} target="_blank" rel="noreferrer">
            {`/s/${survey.publicId}`}
          </a>
        </p>
      </div>
      <SurveyEditor
        mode="edit"
        surveyId={survey.id}
        initialTitle={survey.title}
        initialDescription={survey.description}
        initialQuestions={survey.questions.map((question) => ({
          id: question.id,
          type: question.type,
          label: question.label,
          required: question.required,
          optionsText: Array.isArray(question.options)
            ? question.options.map((item) => String(item)).join(", ")
            : "",
        }))}
      />
    </div>
  );
}
