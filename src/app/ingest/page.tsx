import { IngestForm } from "@/components/ingest-form";
import { getCompanyContext } from "@/lib/tenant";

export default async function IngestPage() {
  await getCompanyContext();

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-[var(--border)] bg-white p-5">
        <h1 className="text-lg font-semibold">Data Ingestion</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Upload CSVs or paste transcript text. Processing runs in background jobs.
        </p>
        <IngestForm />
      </section>
    </div>
  );
}
