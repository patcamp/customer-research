import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getCompanyContext } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export default async function InsightsPage() {
  const { companyId } = await getCompanyContext();
  const clusters = await prisma.cluster.findMany({
    where: { companyId },
    include: {
      evidence: {
        take: 3,
        orderBy: { createdAt: "desc" },
      },
    },
    orderBy: [{ trendScore: "desc" }, { frequency: "desc" }],
    take: 12,
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold">AI Insights</h1>
        <p className="text-sm text-[var(--muted)]">Theme clusters, trend movement, and representative quotes from survey feedback.</p>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {clusters.map((cluster) => (
          <div key={cluster.id} className="rounded-lg border border-[var(--border)] bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <Link href={`/clusters/${cluster.id}`} className="text-sm font-semibold hover:underline">
                {cluster.userLabel ?? cluster.aiLabel}
              </Link>
              <span className="text-xs text-[var(--muted)]">{cluster.frequency} mentions</span>
            </div>
            <p className="mt-1 text-xs text-[var(--muted)]">{cluster.summary}</p>
            <div className="mt-2 space-y-2">
              {cluster.evidence.map((evidence) => (
                <blockquote key={evidence.id} className="rounded-md bg-[var(--surface)] p-2 text-xs">
                  &quot;{evidence.quote}&quot;
                </blockquote>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
