import { NextResponse } from "next/server";
import { SurveyQuestionType, SurveyStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getServerAuthSession } from "@/lib/auth";

const questionSchema = z.object({
  type: z.nativeEnum(SurveyQuestionType),
  label: z.string().min(1),
  required: z.boolean().default(false),
  options: z.array(z.string()).optional(),
});

const createSurveySchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  questions: z.array(questionSchema).min(1),
});

export async function GET() {
  const session = await getServerAuthSession();
  const companyId = session?.user?.companyId;
  if (!companyId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const surveys = await prisma.survey.findMany({
    where: { companyId },
    include: {
      _count: { select: { responses: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(
    surveys.map((survey) => ({
      id: survey.id,
      title: survey.title,
      description: survey.description,
      status: survey.status,
      publicId: survey.publicId,
      publishedAt: survey.publishedAt,
      createdAt: survey.createdAt,
      responses: survey._count.responses,
    })),
  );
}

export async function POST(request: Request) {
  const session = await getServerAuthSession();
  const companyId = session?.user?.companyId;
  if (!companyId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const payload = createSurveySchema.parse(await request.json());
    const survey = await prisma.survey.create({
      data: {
        companyId,
        title: payload.title,
        description: payload.description,
        status: SurveyStatus.DRAFT,
        questions: {
          create: payload.questions.map((question, index) => ({
            type: question.type,
            label: question.label,
            required: question.required,
            orderIndex: index,
            options: question.options ?? [],
          })),
        },
      },
      include: { questions: { orderBy: { orderIndex: "asc" } } },
    });
    return NextResponse.json(survey, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to create survey" },
      { status: 400 },
    );
  }
}
