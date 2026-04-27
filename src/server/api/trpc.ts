import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import { z } from "zod";
import { getServerAuthSession } from "@/lib/auth";

export async function createTRPCContext() {
  const session = await getServerAuthSession();
  return {
    session,
  };
}

const t = initTRPC.context<Awaited<ReturnType<typeof createTRPCContext>>>().create({
  transformer: superjson,
});

export const createTRPCRouter = t.router;
export const publicProcedure = t.procedure;

const enforceAuthed = t.middleware(({ ctx, next }) => {
  if (!ctx.session?.user?.companyId) {
    throw new TRPCError({ code: "UNAUTHORIZED" });
  }
  return next({
    ctx: {
      ...ctx,
      companyId: ctx.session.user.companyId,
      userId: ctx.session.user.id,
    },
  });
});

export const protectedProcedure = t.procedure.use(enforceAuthed);
export const zodEnumArray = <T extends [string, ...string[]]>(values: T) => z.enum(values);
