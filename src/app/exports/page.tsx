import { getGlobalSummary } from "@/lib/data";
import { getCompanyContext } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export default async function ExportsPage() {
  const { companyId } = await getCompanyContext();
  const summary = await getGlobalSummary(companyId);
  const markdown = `# Customer Research Brief

Total feedback analyzed: ${summary.totalFeedback}

## Top Themes
${summary.lines.join("\n")}

## Recommended Next Actions
1. Validate the highest-severity theme with support and CX stakeholders.
2. Segment the top theme by plan/customer tier and confirm blast radius.
3. Add follow-up instrumentation for weekly trend tracking.`;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold">Exports</h1>
        <p className="text-sm text-[var(--muted)]">Generate a concise shareable brief with top themes, trend movement, and evidence-backed recommendations.</p>
      </div>
      <section className="rounded-lg border border-[var(--border)] bg-white p-4">
        <h2 className="text-sm font-semibold">Research Brief (Markdown)</h2>
        <pre className="mt-3 overflow-x-auto rounded-md bg-[#0b1525] p-4 text-xs text-[#d6e0f5]">{markdown}</pre>
      </section>
      <form action="/api/exports/summary" method="get">
        <button type="submit" className="rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white">
          Download Brief
        </button>
      </form>
    </div>
  );
}
