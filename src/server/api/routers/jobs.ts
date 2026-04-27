import { z } from "zod";
import { enqueueEmbedJob, enqueueResearchSummaryJob, processPendingJobs } from "@/lib/jobs";
import { createTRPCRouter, protectedProcedure } from "@/server/api/trpc";

export const jobsRouter = createTRPCRouter({
  runPending: protectedProcedure
    .input(z.object({ limit: z.number().int().min(1).max(50).default(5) }).optional())
    .mutation(async ({ ctx, input }) => {
      const limit = input?.limit ?? 5;
      return processPendingJobs(limit, ctx.companyId);
    }),

  enqueueEmbeddingBackfill: protectedProcedure.mutation(async ({ ctx }) => {
    return enqueueEmbedJob(ctx.companyId);
  }),

  enqueueResearchSummary: protectedProcedure.mutation(async ({ ctx }) => {
    return enqueueResearchSummaryJob(ctx.companyId);
  }),
});
