import { PublicSurveyForm } from "@/components/public-survey-form";

export default async function PublicSurveyPage({
  params,
}: {
  params: Promise<{ publicId: string }>;
}) {
  const { publicId } = await params;
  return <PublicSurveyForm publicId={publicId} />;
}
