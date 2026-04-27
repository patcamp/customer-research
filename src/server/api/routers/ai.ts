import { MessageRole, Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { generateGroundedAnswer } from "@/lib/llm";
import {
  buildCitations,
  buildGroundedContextText,
  getOrCreatePromptVersion,
  hasSufficientEvidence,
  retrieveResearchContext,
} from "@/lib/research";
import { createTRPCRouter, protectedProcedure } from "@/server/api/trpc";

const askInputSchema = z.object({
  sessionId: z.string().optional(),
  question: z.string().min(2),
});

export const aiRouter = createTRPCRouter({
  suggestedQuestions: protectedProcedure.query(() => [
    "What are the top complaints this month?",
    "Which customer segment asks for cluster merge/split most often?",
    "Show quotes that support the top negative trend.",
    "What changed since last quarter in sentiment?",
  ]),

  listSessions: protectedProcedure.query(async ({ ctx }) => {
    return prisma.chatSession.findMany({
      where: { companyId: ctx.companyId },
      orderBy: [{ lastMessageAt: "desc" }, { createdAt: "desc" }],
      take: 40,
      select: {
        id: true,
        title: true,
        createdAt: true,
        lastMessageAt: true,
      },
    });
  }),

  getSession: protectedProcedure
    .input(z.object({ sessionId: z.string() }))
    .query(async ({ ctx, input }) => {
      const session = await prisma.chatSession.findFirst({
        where: { id: input.sessionId, companyId: ctx.companyId },
        include: {
          messages: {
            orderBy: { createdAt: "asc" },
            take: 120,
          },
        },
      });
      return session;
    }),

  createSession: protectedProcedure
    .input(z.object({ title: z.string().optional() }).optional())
    .mutation(async ({ ctx, input }) => {
      const session = await prisma.chatSession.create({
        data: {
          companyId: ctx.companyId,
          userId: ctx.userId,
          title: input?.title?.trim() || "New research thread",
          lastMessageAt: new Date(),
        },
      });
      return session;
    }),

  ask: protectedProcedure.input(askInputSchema).mutation(async ({ ctx, input }) => {
    const started = Date.now();

    const session =
      (input.sessionId
        ? await prisma.chatSession.findFirst({
            where: { id: input.sessionId, companyId: ctx.companyId },
          })
        : null) ??
      (await prisma.chatSession.create({
        data: {
          companyId: ctx.companyId,
          userId: ctx.userId,
          title: input.question.slice(0, 72),
          lastMessageAt: new Date(),
        },
      }));

    await prisma.chatMessage.create({
      data: {
        companyId: ctx.companyId,
        sessionId: session.id,
        role: MessageRole.USER,
        content: input.question,
      },
    });

    const promptVersion = await getOrCreatePromptVersion(ctx.companyId);
    const retrieved = await retrieveResearchContext(ctx.companyId, input.question);
    const citations = buildCitations(retrieved);
    const groundedContext = buildGroundedContextText(retrieved);

    const generation = await generateGroundedAnswer({
      question: input.question,
      systemPrompt: promptVersion.systemPrompt,
      groundedContext,
      citations,
    });

    const assistant = await prisma.chatMessage.create({
      data: {
        companyId: ctx.companyId,
        sessionId: session.id,
        role: MessageRole.ASSISTANT,
        content: generation.answer,
        citations,
        metadata: {
          model: generation.model,
          insufficientEvidence: generation.insufficientEvidence,
        },
      },
    });

    await prisma.chatSession.update({
      where: { id: session.id },
      data: {
        lastMessageAt: new Date(),
        title:
          session.title && session.title !== "New research thread"
            ? session.title
            : input.question.slice(0, 72),
      },
    });

    const trace = await prisma.retrievalTrace.create({
      data: {
        companyId: ctx.companyId,
        sessionId: session.id,
        query: input.question,
        queryEmbedding: retrieved.queryEmbedding,
        context: {
          feedback: retrieved.feedback.map((entry) => ({
            id: entry.item.id,
            score: entry.score,
            sourceType: entry.item.sourceType,
            quote: entry.item.text.slice(0, 300),
          })),
          clusters: retrieved.clusters.map((entry) => ({
            id: entry.cluster.id,
            score: entry.score,
            label: entry.cluster.userLabel ?? entry.cluster.aiLabel,
          })),
          insights: retrieved.insights.map((entry) => ({
            id: entry.id,
            score: entry.score,
            title: entry.title,
          })),
        },
        citations,
        promptVersion: `${promptVersion.name}@${promptVersion.version}`,
        model: generation.model,
        answer: generation.answer,
        latencyMs: Date.now() - started,
      },
    });

    if (!hasSufficientEvidence(citations)) {
      await prisma.evalEvent.create({
        data: {
          companyId: ctx.companyId,
          retrievalTraceId: trace.id,
          kind: "insufficient_evidence",
          score: 0,
          payload: { reason: "low_retrieval_confidence" },
        },
      });
    }

    return {
      sessionId: session.id,
      message: assistant,
      citations,
      traceId: trace.id,
      insufficientEvidence: generation.insufficientEvidence,
    };
  }),

  logEvaluation: protectedProcedure
    .input(
      z.object({
        retrievalTraceId: z.string(),
        kind: z.string().min(1),
        score: z.number().min(-1).max(1).optional(),
        payload: z.record(z.string(), z.unknown()).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      return prisma.evalEvent.create({
        data: {
          companyId: ctx.companyId,
          retrievalTraceId: input.retrievalTraceId,
          kind: input.kind,
          score: input.score,
          payload: (input.payload ?? {}) as Prisma.InputJsonValue,
        },
      });
    }),
});
