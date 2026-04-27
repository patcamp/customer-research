import Link from "next/link";
import { SourceType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCompanyContext } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; source?: string; segment?: string }>;
}) {
  const { companyId } = await getCompanyContext();
  const params = await searchParams;
  const q = params.q ?? "";
  const source = params.source ?? "";
  const segment = params.segment ?? "";
  const sourceFilter = Object.values(SourceType).find((item) => item === source);

  const rows = await prisma.feedbackItem.findMany({
    where: {
      companyId,
      text: q ? { contains: q, mode: "insensitive" } : undefined,
      sourceType: sourceFilter,
      customerSegment: segment ? { equals: segment, mode: "insensitive" } : undefined,
    },
    include: {
      cluster: true,
    },
    orderBy: { createdAt: "desc" },
    take: 150,
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold">Search / Explore</h1>
        <p className="text-sm text-[var(--muted)]">Run text queries and filter by source or segment across all normalized feedback.</p>
      </div>
      <form className="grid gap-2 rounded-lg border border-[var(--border)] bg-white p-4 md:grid-cols-[1.3fr,0.7fr,0.7fr,auto]">
        <input name="q" defaultValue={q} placeholder="Search feedback..." className="rounded-md border border-[var(--border)] px-3 py-2 text-sm" />
        <input name="source" defaultValue={source} placeholder="Source type" className="rounded-md border border-[var(--border)] px-3 py-2 text-sm" />
        <input name="segment" defaultValue={segment} placeholder="Segment" className="rounded-md border border-[var(--border)] px-3 py-2 text-sm" />
        <button type="submit" className="rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white">
          Search
        </button>
      </form>
      <div className="space-y-2">
        {rows.map((row) => (
          <div key={row.id} className="rounded-lg border border-[var(--border)] bg-white p-4">
            <p className="text-sm">{row.text}</p>
            <div className="mt-2 flex flex-wrap gap-3 text-xs text-[var(--muted)]">
              <span>Source: {row.sourceType}</span>
              <span>Segment: {row.customerSegment ?? "Unspecified"}</span>
              <span>Sentiment: {(row.sentiment ?? 0).toFixed(2)}</span>
              {row.cluster && <Link href={`/clusters/${row.cluster.id}`}>Cluster: {row.cluster.userLabel ?? row.cluster.aiLabel}</Link>}
            </div>
          </div>
        ))}
        {rows.length === 0 && (
          <p className="rounded-lg border border-[var(--border)] bg-white p-4 text-sm text-[var(--muted)]">No feedback matched your filters.</p>
        )}
      </div>
    </div>
  );
}
