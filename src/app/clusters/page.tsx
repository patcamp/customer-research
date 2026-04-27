import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { RenameClusterForm } from "@/components/rename-cluster-form";
import { getCompanyContext } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export default async function ClustersPage() {
  const { companyId } = await getCompanyContext();
  const clusters = await prisma.cluster.findMany({
    where: { companyId },
    orderBy: [{ frequency: "desc" }, { severityScore: "desc" }],
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold">Cluster Review</h1>
        <p className="text-sm text-[var(--muted)]">Review AI-generated themes, confidence, and rename clusters to match your taxonomy.</p>
      </div>
      <div className="space-y-3">
        {clusters.map((cluster) => (
          <div key={cluster.id} className="rounded-lg border border-[var(--border)] bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <Link href={`/clusters/${cluster.id}`} className="text-base font-semibold hover:underline">
                  {cluster.userLabel ?? cluster.aiLabel}
                </Link>
                <p className="mt-1 text-sm text-[var(--muted)]">{cluster.summary}</p>
              </div>
              <div className="text-xs text-[var(--muted)]">
                <p>{cluster.frequency} mentions</p>
                <p>Confidence {Math.round(cluster.confidence * 100)}%</p>
                <p>Severity {cluster.severityScore.toFixed(2)}</p>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <button type="button" className="rounded-md border border-[var(--border)] px-2 py-1 text-xs text-[var(--muted)]">
                Merge
              </button>
              <button type="button" className="rounded-md border border-[var(--border)] px-2 py-1 text-xs text-[var(--muted)]">
                Split
              </button>
            </div>
            <RenameClusterForm clusterId={cluster.id} currentName={cluster.userLabel} />
          </div>
        ))}
        {clusters.length === 0 && (
          <p className="rounded-lg border border-[var(--border)] bg-white p-4 text-sm text-[var(--muted)]">
            No clusters yet. Upload data in Data Ingestion to generate themes.
          </p>
        )}
      </div>
    </div>
  );
}
