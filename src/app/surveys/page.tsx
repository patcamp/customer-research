import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getCompanyContext } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export default async function SurveysPage() {
  const { companyId } = await getCompanyContext();
  const surveys = await prisma.survey.findMany({
    where: { companyId },
    include: { _count: { select: { responses: true } } },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold">Survey Builder</h1>
          <p className="text-sm text-[var(--muted)]">Create, publish, and manage customer surveys.</p>
        </div>
        <Link href="/surveys/new" className="rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white">
          New Survey
        </Link>
      </div>
      <div className="space-y-2">
        {surveys.map((survey) => (
          <div key={survey.id} className="rounded-lg border border-[var(--border)] bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <Link href={`/surveys/${survey.id}/edit`} className="text-base font-semibold hover:underline">
                  {survey.title}
                </Link>
                <p className="text-xs text-[var(--muted)]">{survey.description ?? "No description"}</p>
              </div>
              <div className="text-xs text-[var(--muted)]">
                <p>Status: {survey.status}</p>
                <p>Responses: {survey._count.responses}</p>
              </div>
            </div>
            <p className="mt-2 text-xs text-[var(--muted)]">
              Public link: <code>{`/s/${survey.publicId}`}</code>
            </p>
          </div>
        ))}
        {surveys.length === 0 && (
          <p className="rounded-lg border border-[var(--border)] bg-white p-4 text-sm text-[var(--muted)]">
            No surveys yet. Create one to start collecting feedback.
          </p>
        )}
      </div>
    </div>
  );
}
