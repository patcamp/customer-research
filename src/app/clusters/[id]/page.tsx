import { notFound } from "next/navigation";
import { format } from "date-fns";
import { prisma } from "@/lib/prisma";
import { truncate } from "@/lib/utils";
import { getCompanyContext } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export default async function ClusterDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { companyId } = await getCompanyContext();
  const cluster = await prisma.cluster.findUnique({
    where: { id },
    include: {
      evidence: {
        include: { feedback: true },
        orderBy: { createdAt: "desc" },
      },
      feedbackItems: true,
    },
  });

  if (!cluster) {
    notFound();
  }
  if (cluster.companyId !== companyId) {
    notFound();
  }

  return (
    <div className="space-y-5">
      <section className="rounded-lg border border-[var(--border)] bg-white p-5">
        <h1 className="text-lg font-semibold">{cluster.userLabel ?? cluster.aiLabel}</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">{cluster.summary}</p>
        <div className="mt-3 flex flex-wrap gap-3 text-xs text-[var(--muted)]">
          <span>Frequency: {cluster.frequency}</span>
          <span>Trend: {cluster.trendScore.toFixed(2)}</span>
          <span>Severity: {cluster.severityScore.toFixed(2)}</span>
          <span>Confidence: {Math.round(cluster.confidence * 100)}%</span>
        </div>
      </section>

      <section className="rounded-lg border border-[var(--border)] bg-white p-5">
        <h2 className="text-sm font-semibold">Affected Segments</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {Object.entries((cluster.affectedSegments as Record<string, number>) ?? {}).map(([segment, count]) => (
            <span key={segment} className="rounded-md bg-[var(--surface)] px-2 py-1 text-xs">
              {segment}: {count}
            </span>
          ))}
        </div>
      </section>

      <section className="rounded-lg border border-[var(--border)] bg-white p-5">
        <h2 className="text-sm font-semibold">Supporting Evidence</h2>
        <div className="mt-3 max-h-[420px] space-y-3 overflow-y-auto pr-1">
          {cluster.evidence.map((entry) => (
            <div key={entry.id} className="rounded-md border border-[var(--border)] p-3">
              <p className="text-sm">{truncate(entry.quote, 320)}</p>
              <div className="mt-2 flex flex-wrap gap-3 text-xs text-[var(--muted)]">
                <span>Source: {entry.feedback.sourceType}</span>
                <span>Segment: {entry.feedback.customerSegment ?? "Unspecified"}</span>
                <span>
                  Date:{" "}
                  {entry.feedback.occurredAt
                    ? format(entry.feedback.occurredAt, "MMM d, yyyy")
                    : format(entry.feedback.createdAt, "MMM d, yyyy")}
                </span>
              </div>
            </div>
          ))}
          {cluster.evidence.length === 0 && (
            <p className="text-sm text-[var(--muted)]">No evidence records available yet.</p>
          )}
        </div>
      </section>
    </div>
  );
}
