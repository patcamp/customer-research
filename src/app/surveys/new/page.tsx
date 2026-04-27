import { SurveyEditor } from "@/components/survey-editor";
import { getCompanyContext } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export default async function NewSurveyPage() {
  await getCompanyContext();

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold">Create Survey</h1>
        <p className="text-sm text-[var(--muted)]">Build a publishable survey for customers.</p>
      </div>
      <SurveyEditor mode="create" />
    </div>
  );
}
