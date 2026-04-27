import { NextResponse } from "next/server";
import { SurveyQuestionType } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getServerAuthSession } from "@/lib/auth";

const questionSchema = z.object({
  id: z.string().optional(),
  type: z.nativeEnum(SurveyQuestionType),
  label: z.string().min(1),
  required: z.boolean().default(false),
  options: z.array(z.string()).optional(),
});

const updateSurveySchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  questions: z.array(questionSchema).min(1),
});

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getServerAuthSession();
  const companyId = session?.user?.companyId;
  if (!companyId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const survey = await prisma.survey.findFirst({
    where: { id, companyId },
    include: {
      questions: { orderBy: { orderIndex: "asc" } },
      _count: { select: { responses: true } },
    },
  });
  if (!survey) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json(survey);
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getServerAuthSession();
  const companyId = session?.user?.companyId;
  if (!companyId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const { id } = await params;
    const payload = updateSurveySchema.parse(await request.json());
    const survey = await prisma.survey.findFirst({
      where: { id, companyId },
      select: { id: true },
    });
    if (!survey) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    await prisma.$transaction([
      prisma.surveyQuestion.deleteMany({ where: { surveyId: id } }),
      prisma.survey.update({
        where: { id },
        data: {
          title: payload.title,
          description: payload.description,
          questions: {
            create: payload.questions.map((question, index) => ({
              type: question.type,
              label: question.label,
              required: question.required,
              options: question.options ?? [],
              orderIndex: index,
            })),
          },
        },
      }),
    ]);

    const updated = await prisma.survey.findUnique({
      where: { id },
      include: { questions: { orderBy: { orderIndex: "asc" } } },
    });
    return NextResponse.json(updated);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to update survey" },
      { status: 400 },
    );
  }
}
