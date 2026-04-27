import { NextResponse } from "next/server";
import { SourceType, SurveyQuestionType, SurveyStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { embedText, estimateSentiment } from "@/lib/ai";
import { enqueueClusterJob, processPendingJobs } from "@/lib/jobs";

const answerSchema = z.object({
  questionId: z.string(),
  value: z.union([z.string(), z.array(z.string()), z.number(), z.null()]),
});

const submitSchema = z.object({
  answers: z.array(answerSchema),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ publicId: string }> },
) {
  try {
    const { publicId } = await params;
    const payload = submitSchema.parse(await request.json());
    const survey = await prisma.survey.findUnique({
      where: { publicId },
      include: { questions: { orderBy: { orderIndex: "asc" } } },
    });
    if (!survey || survey.status !== SurveyStatus.PUBLISHED) {
      return NextResponse.json({ error: "Survey unavailable" }, { status: 404 });
    }

    const answerMap = new Map(payload.answers.map((answer) => [answer.questionId, answer.value]));
    for (const question of survey.questions) {
      const value = answerMap.get(question.id);
      const missing =
        value === undefined ||
        value === null ||
        (typeof value === "string" && value.trim().length === 0) ||
        (Array.isArray(value) && value.length === 0);
      if (question.required && missing) {
        return NextResponse.json(
          { error: `Missing required answer for "${question.label}"` },
          { status: 400 },
        );
      }
    }

    const response = await prisma.surveyResponse.create({
      data: {
        surveyId: survey.id,
        companyId: survey.companyId,
        completed: true,
      },
    });

    for (const question of survey.questions) {
      const value = answerMap.get(question.id);
      if (value === undefined || value === null) {
        continue;
      }
      let textValue: string | undefined;
      let numericValue: number | undefined;
      let choiceValues: string[] | undefined;

      if (
        question.type === SurveyQuestionType.SHORT_TEXT ||
        question.type === SurveyQuestionType.LONG_TEXT
      ) {
        textValue = String(value);
      } else if (
        question.type === SurveyQuestionType.SINGLE_CHOICE &&
        typeof value === "string"
      ) {
        choiceValues = [value];
      } else if (
        question.type === SurveyQuestionType.MULTIPLE_CHOICE &&
        Array.isArray(value)
      ) {
        choiceValues = value.map(String);
      } else if (
        (question.type === SurveyQuestionType.RATING || question.type === SurveyQuestionType.NPS) &&
        typeof value === "number"
      ) {
        numericValue = value;
      }

      const createdAnswer = await prisma.surveyAnswer.create({
        data: {
          surveyId: survey.id,
          responseId: response.id,
          questionId: question.id,
          companyId: survey.companyId,
          textValue,
          choiceValues,
          numericValue,
          sentiment: textValue ? estimateSentiment(textValue) : undefined,
          embedding: textValue ? embedText(textValue) : undefined,
        },
      });

      if (textValue && textValue.trim().length > 0) {
        const feedback = await prisma.feedbackItem.create({
          data: {
            companyId: survey.companyId,
            sourceType: SourceType.SURVEY,
            externalId: createdAnswer.id,
            text: textValue,
            customerSegment: "Survey Respondent",
            occurredAt: new Date(),
            sentiment: estimateSentiment(textValue),
            embedding: embedText(textValue),
          },
        });
        await prisma.surveyAnswer.update({
          where: { id: createdAnswer.id },
          data: { feedbackItemId: feedback.id },
        });
      }
    }

    await enqueueClusterJob(survey.companyId);
    await processPendingJobs(2, survey.companyId);

    return NextResponse.json({ ok: true, responseId: response.id }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to submit survey" },
      { status: 400 },
    );
  }
}
