import { createTRPCRouter } from "@/server/api/trpc";
import { surveyRouter } from "@/server/api/routers/survey";
import { jobsRouter } from "@/server/api/routers/jobs";
import { aiRouter } from "@/server/api/routers/ai";

export const appRouter = createTRPCRouter({
  survey: surveyRouter,
  jobs: jobsRouter,
  ai: aiRouter,
});

export type AppRouter = typeof appRouter;
