-- CreateEnum
CREATE TYPE "public"."MessageRole" AS ENUM ('USER', 'ASSISTANT', 'SYSTEM');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "public"."JobType" ADD VALUE 'EMBED';
ALTER TYPE "public"."JobType" ADD VALUE 'RESEARCH';

-- CreateTable
CREATE TABLE "public"."PromptVersion" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "systemPrompt" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PromptVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."ChatSession" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT,
    "lastMessageAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChatSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."ChatMessage" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "role" "public"."MessageRole" NOT NULL,
    "content" TEXT NOT NULL,
    "citations" JSONB,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChatMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."RetrievalTrace" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "sessionId" TEXT,
    "query" TEXT NOT NULL,
    "queryEmbedding" JSONB,
    "context" JSONB NOT NULL,
    "citations" JSONB,
    "promptVersion" TEXT NOT NULL,
    "model" TEXT,
    "answer" TEXT,
    "latencyMs" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RetrievalTrace_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."EvalEvent" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "retrievalTraceId" TEXT,
    "kind" TEXT NOT NULL,
    "score" DOUBLE PRECISION,
    "payload" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EvalEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PromptVersion_companyId_name_active_idx" ON "public"."PromptVersion"("companyId", "name", "active");

-- CreateIndex
CREATE UNIQUE INDEX "PromptVersion_companyId_name_version_key" ON "public"."PromptVersion"("companyId", "name", "version");

-- CreateIndex
CREATE INDEX "ChatSession_companyId_createdAt_idx" ON "public"."ChatSession"("companyId", "createdAt");

-- CreateIndex
CREATE INDEX "ChatSession_companyId_lastMessageAt_idx" ON "public"."ChatSession"("companyId", "lastMessageAt");

-- CreateIndex
CREATE INDEX "ChatMessage_companyId_createdAt_idx" ON "public"."ChatMessage"("companyId", "createdAt");

-- CreateIndex
CREATE INDEX "ChatMessage_sessionId_createdAt_idx" ON "public"."ChatMessage"("sessionId", "createdAt");

-- CreateIndex
CREATE INDEX "RetrievalTrace_companyId_createdAt_idx" ON "public"."RetrievalTrace"("companyId", "createdAt");

-- CreateIndex
CREATE INDEX "EvalEvent_companyId_createdAt_idx" ON "public"."EvalEvent"("companyId", "createdAt");

-- CreateIndex
CREATE INDEX "EvalEvent_retrievalTraceId_idx" ON "public"."EvalEvent"("retrievalTraceId");

-- AddForeignKey
ALTER TABLE "public"."PromptVersion" ADD CONSTRAINT "PromptVersion_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "public"."Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ChatSession" ADD CONSTRAINT "ChatSession_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "public"."Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ChatMessage" ADD CONSTRAINT "ChatMessage_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "public"."Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."ChatMessage" ADD CONSTRAINT "ChatMessage_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "public"."ChatSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."RetrievalTrace" ADD CONSTRAINT "RetrievalTrace_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "public"."Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."RetrievalTrace" ADD CONSTRAINT "RetrievalTrace_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "public"."ChatSession"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."EvalEvent" ADD CONSTRAINT "EvalEvent_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "public"."Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
