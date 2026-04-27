import { SurveyQuestionType, SurveyStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createTRPCRouter, protectedProcedure } from "@/server/api/trpc";

const questionSchema = z.object({
  type: z.nativeEnum(SurveyQuestionType),
  label: z.string().min(1),
  required: z.boolean().default(false),
  options: z.array(z.string()).default([]),
});

export const surveyRouter = createTRPCRouter({
  list: protectedProcedure.query(async ({ ctx }) => {
    const surveys = await prisma.survey.findMany({
      where: { companyId: ctx.companyId },
      include: { _count: { select: { responses: true } } },
      orderBy: { createdAt: "desc" },
    });
    return surveys.map((survey) => ({
      id: survey.id,
      title: survey.title,
      description: survey.description,
      status: survey.status,
      publicId: survey.publicId,
      createdAt: survey.createdAt,
      publishedAt: survey.publishedAt,
      responses: survey._count.responses,
    }));
  }),

  getById: protectedProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ ctx, input }) => {
      const survey = await prisma.survey.findFirst({
        where: { id: input.id, companyId: ctx.companyId },
        include: {
          questions: { orderBy: { orderIndex: "asc" } },
          _count: { select: { responses: true } },
        },
      });
      return survey;
    }),

  create: protectedProcedure
    .input(
      z.object({
        title: z.string().min(1),
        description: z.string().optional(),
        questions: z.array(questionSchema).min(1),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const survey = await prisma.survey.create({
        data: {
          companyId: ctx.companyId,
          title: input.title,
          description: input.description,
          status: SurveyStatus.DRAFT,
          questions: {
            create: input.questions.map((question, index) => ({
              type: question.type,
              label: question.label,
              required: question.required,
              options: question.options,
              orderIndex: index,
            })),
          },
        },
      });
      return { id: survey.id };
    }),

  update: protectedProcedure
    .input(
      z.object({
        id: z.string(),
        title: z.string().min(1),
        description: z.string().optional(),
        questions: z.array(questionSchema).min(1),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const existing = await prisma.survey.findFirst({
        where: { id: input.id, companyId: ctx.companyId },
        select: { id: true },
      });
      if (!existing) {
        throw new Error("Survey not found");
      }
      await prisma.$transaction([
        prisma.surveyQuestion.deleteMany({ where: { surveyId: input.id } }),
        prisma.survey.update({
          where: { id: input.id },
          data: {
            title: input.title,
            description: input.description,
            questions: {
              create: input.questions.map((question, index) => ({
                type: question.type,
                label: question.label,
                required: question.required,
                options: question.options,
                orderIndex: index,
              })),
            },
          },
        }),
      ]);
      return { ok: true };
    }),

  togglePublish: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const survey = await prisma.survey.findFirst({
        where: { id: input.id, companyId: ctx.companyId },
      });
      if (!survey) {
        throw new Error("Survey not found");
      }
      const updated = await prisma.survey.update({
        where: { id: survey.id },
        data: {
          status: survey.status === SurveyStatus.PUBLISHED ? SurveyStatus.CLOSED : SurveyStatus.PUBLISHED,
          publishedAt: new Date(),
        },
      });
      return { id: updated.id, status: updated.status };
    }),
});
