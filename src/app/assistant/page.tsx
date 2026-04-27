import { AiResearchChat } from "@/components/ai-research-chat";
import { getCompanyContext } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export default async function AssistantPage() {
  await getCompanyContext();

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold">AI Chat + Research</h1>
        <p className="text-sm text-[var(--muted)]">
          Ask grounded questions and inspect evidence-backed answers from your company feedback data.
        </p>
      </div>
      <AiResearchChat />
    </div>
  );
}
