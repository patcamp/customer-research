import Link from "next/link";
import { TrendingUp, AlertTriangle, Upload, Smile, ClipboardList, MessageSquareText } from "lucide-react";
import { getDashboardSnapshot, getWhatChangedThisWeek } from "@/lib/data";
import { getCompanyContext } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const { company, companyId } = await getCompanyContext();
  const [snapshot, deltas] = await Promise.all([
    getDashboardSnapshot(companyId),
    getWhatChangedThisWeek(companyId),
  ]);
  const topIssue = snapshot.topClusters[0];

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-[var(--border)] bg-white p-4">
        <p className="text-xs uppercase text-[var(--muted)]">Company</p>
        <p className="mt-2 text-sm font-semibold">{company.name}</p>
      </section>
      <section className="grid gap-4 md:grid-cols-4">
        <div className="rounded-lg border border-[var(--border)] bg-white p-4">
          <p className="text-xs uppercase text-[var(--muted)]">Total Feedback</p>
          <p className="mt-2 text-2xl font-semibold">{snapshot.feedbackCount}</p>
        </div>
        <div className="rounded-lg border border-[var(--border)] bg-white p-4">
          <p className="text-xs uppercase text-[var(--muted)]">Active Clusters</p>
          <p className="mt-2 text-2xl font-semibold">{snapshot.clusterCount}</p>
        </div>
        <div className="rounded-lg border border-[var(--border)] bg-white p-4">
          <p className="text-xs uppercase text-[var(--muted)]">Sentiment (7d)</p>
          <p className="mt-2 text-2xl font-semibold">{snapshot.avgSentiment.toFixed(2)}</p>
        </div>
        <div className="rounded-lg border border-[var(--border)] bg-white p-4">
          <p className="text-xs uppercase text-[var(--muted)]">Top Theme</p>
          <p className="mt-2 text-sm font-semibold">{topIssue ? topIssue.userLabel ?? topIssue.aiLabel : "No data yet"}</p>
        </div>
        <div className="rounded-lg border border-[var(--border)] bg-white p-4">
          <p className="text-xs uppercase text-[var(--muted)]">Total Responses</p>
          <p className="mt-2 text-2xl font-semibold">{snapshot.totalResponses}</p>
        </div>
        <div className="rounded-lg border border-[var(--border)] bg-white p-4">
          <p className="text-xs uppercase text-[var(--muted)]">Completion Rate</p>
          <p className="mt-2 text-2xl font-semibold">{Math.round(snapshot.completionRate * 100)}%</p>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-[1.1fr,0.9fr]">
        <div className="rounded-lg border border-[var(--border)] bg-white p-4">
          <h2 className="text-sm font-semibold">Top Issues</h2>
          <div className="mt-4 space-y-3">
            {snapshot.topClusters.map((cluster) => (
              <Link
                key={cluster.id}
                href={`/clusters/${cluster.id}`}
                className="flex items-center justify-between rounded-md border border-[var(--border)] p-3 hover:bg-[var(--surface)]"
              >
                <div>
                  <p className="text-sm font-medium">{cluster.userLabel ?? cluster.aiLabel}</p>
                  <p className="text-xs text-[var(--muted)]">{cluster.frequency} mentions</p>
                </div>
                <div className="text-right text-xs text-[var(--muted)]">
                  <p>Severity: {cluster.severityScore.toFixed(2)}</p>
                  <p>Trend: {cluster.trendScore.toFixed(2)}</p>
                </div>
              </Link>
            ))}
            {snapshot.topClusters.length === 0 && (
              <p className="text-sm text-[var(--muted)]">Upload data to see AI-generated themes.</p>
            )}
          </div>
        </div>
        <div className="rounded-lg border border-[var(--border)] bg-white p-4">
          <h2 className="text-sm font-semibold">What Changed This Week</h2>
          <div className="mt-4 space-y-3">
            {deltas.map((entry) => (
              <div key={entry.clusterId} className="rounded-md border border-[var(--border)] p-3">
                <p className="text-sm font-medium">{entry.cluster?.userLabel ?? entry.cluster?.aiLabel ?? "Unknown cluster"}</p>
                <p className="text-xs text-[var(--muted)]">
                  {entry.delta >= 0 ? "+" : ""}
                  {entry.delta} vs prior week ({entry.count} mentions this week)
                </p>
              </div>
            ))}
            {deltas.length === 0 && <p className="text-sm text-[var(--muted)]">No week-over-week movement yet.</p>}
          </div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-6">
        <Link href="/surveys" className="rounded-lg border border-[var(--border)] bg-white p-4 hover:bg-[var(--surface)]">
          <ClipboardList className="h-4 w-4 text-[var(--accent)]" />
          <p className="mt-2 text-sm font-semibold">Manage Surveys</p>
        </Link>
        <Link href="/responses" className="rounded-lg border border-[var(--border)] bg-white p-4 hover:bg-[var(--surface)]">
          <MessageSquareText className="h-4 w-4 text-[var(--accent)]" />
          <p className="mt-2 text-sm font-semibold">Response Explorer</p>
        </Link>
        <Link href="/ingest" className="rounded-lg border border-[var(--border)] bg-white p-4 hover:bg-[var(--surface)]">
          <Upload className="h-4 w-4 text-[var(--accent)]" />
          <p className="mt-2 text-sm font-semibold">Add Feedback</p>
        </Link>
        <Link href="/clusters" className="rounded-lg border border-[var(--border)] bg-white p-4 hover:bg-[var(--surface)]">
          <TrendingUp className="h-4 w-4 text-[var(--accent)]" />
          <p className="mt-2 text-sm font-semibold">Review Clusters</p>
        </Link>
        <Link href="/search" className="rounded-lg border border-[var(--border)] bg-white p-4 hover:bg-[var(--surface)]">
          <Smile className="h-4 w-4 text-[var(--accent)]" />
          <p className="mt-2 text-sm font-semibold">Explore Evidence</p>
        </Link>
        <Link href="/exports" className="rounded-lg border border-[var(--border)] bg-white p-4 hover:bg-[var(--surface)]">
          <AlertTriangle className="h-4 w-4 text-[var(--accent)]" />
          <p className="mt-2 text-sm font-semibold">Export Briefs</p>
        </Link>
      </section>
    </div>
  );
}
