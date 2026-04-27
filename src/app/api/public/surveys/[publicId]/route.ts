import { NextResponse } from "next/server";
import { SurveyStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ publicId: string }> },
) {
  const { publicId } = await params;
  const survey = await prisma.survey.findUnique({
    where: { publicId },
    include: { questions: { orderBy: { orderIndex: "asc" } } },
  });
  if (!survey || survey.status !== SurveyStatus.PUBLISHED) {
    return NextResponse.json({ error: "Survey unavailable" }, { status: 404 });
  }
  return NextResponse.json({
    id: survey.id,
    publicId: survey.publicId,
    title: survey.title,
    description: survey.description,
    questions: survey.questions.map((question) => ({
      id: question.id,
      type: question.type,
      label: question.label,
      required: question.required,
      options: Array.isArray(question.options)
        ? question.options.map((option) => String(option))
        : [],
      orderIndex: question.orderIndex,
    })),
  });
}
