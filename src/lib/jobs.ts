import {
  InsightType,
  JobStatus,
  JobType,
  Prisma,
  SourceType,
  UploadStatus,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { normalizeCsv, normalizeTranscript } from "@/lib/ingestion";
import {
  clusterLabel,
  cosineSimilarity,
  embedText,
  estimateSentiment,
  summarizeCluster,
} from "@/lib/ai";

type EmbeddableFeedback = {
  id: string;
  text: string;
  sentiment: number | null;
  customerSegment: string | null;
  occurredAt: Date | null;
  embedding: number[];
};

function getSourceTypeFromName(name: string): SourceType {
  const normalized = name.toLowerCase();
  if (normalized.endsWith(".csv")) return SourceType.CSV;
  if (normalized.includes("review")) return SourceType.REVIEW;
  if (normalized.includes("ticket")) return SourceType.TICKET;
  if (normalized.includes("survey")) return SourceType.SURVEY;
  return SourceType.TRANSCRIPT;
}

export async function enqueueIngestJob(uploadId: string, companyId: string) {
  return prisma.processingJob.create({
    data: {
      companyId,
      type: JobType.INGEST,
      status: JobStatus.PENDING,
      uploadId,
      payload: { uploadId, companyId },
    },
  });
}

export async function enqueueClusterJob(companyId: string, initiatedByUploadId?: string) {
  return prisma.processingJob.create({
    data: {
      companyId,
      type: JobType.CLUSTER,
      status: JobStatus.PENDING,
      payload: { companyId, initiatedByUploadId },
      uploadId: initiatedByUploadId,
    },
  });
}

export async function enqueueEmbedJob(companyId: string) {
  return prisma.processingJob.create({
    data: {
      companyId,
      type: JobType.EMBED,
      status: JobStatus.PENDING,
      payload: { companyId },
    },
  });
}

export async function enqueueResearchSummaryJob(companyId: string) {
  return prisma.processingJob.create({
    data: {
      companyId,
      type: JobType.RESEARCH,
      status: JobStatus.PENDING,
      payload: { companyId },
    },
  });
}

async function handleIngestJob(payload: Prisma.JsonObject) {
  const uploadId = String(payload.uploadId ?? "");
  const companyId = String(payload.companyId ?? "");
  if (!uploadId || !companyId) {
    throw new Error("Missing upload or company context in ingest job payload");
  }

  const upload = await prisma.upload.findFirst({
    where: { id: uploadId, companyId },
  });
  if (!upload) {
    throw new Error("Upload not found");
  }

  await prisma.upload.update({
    where: { id: upload.id },
    data: {
      status: UploadStatus.PROCESSING,
      startedAt: new Date(),
      error: null,
    },
  });

  const normalizedSourceType = upload.sourceType || getSourceTypeFromName(upload.fileName);
  const normalizedItems =
    upload.fileName.toLowerCase().endsWith(".csv") || normalizedSourceType === SourceType.CSV
      ? normalizeCsv(upload.rawContent, normalizedSourceType)
      : normalizeTranscript(upload.rawContent, normalizedSourceType);

  if (normalizedItems.length === 0) {
    throw new Error("No usable rows were found in this upload");
  }

  await prisma.feedbackItem.createMany({
    data: normalizedItems.map((item) => ({
      companyId,
      sourceType: item.sourceType,
      sourceUploadId: upload.id,
      externalId: item.externalId,
      text: item.text,
      customerSegment: item.customerSegment,
      occurredAt: item.occurredAt,
      sentiment: item.sentiment,
      embedding: item.embedding,
      summary: item.summary,
    })),
  });

  await prisma.upload.update({
    where: { id: upload.id },
    data: {
      status: UploadStatus.COMPLETED,
      completedAt: new Date(),
    },
  });

  await enqueueClusterJob(companyId, upload.id);
}

function buildClusters(items: EmbeddableFeedback[]) {
  const clusters: Array<{ ids: string[]; centroid: number[]; texts: string[] }> = [];
  const assignments: Record<string, number> = {};
  const threshold = 0.76;

  for (const item of items) {
    let bestIdx = -1;
    let bestSimilarity = -1;

    clusters.forEach((cluster, idx) => {
      const similarity = cosineSimilarity(item.embedding, cluster.centroid);
      if (similarity > bestSimilarity) {
        bestSimilarity = similarity;
        bestIdx = idx;
      }
    });

    if (bestIdx >= 0 && bestSimilarity >= threshold) {
      const current = clusters[bestIdx];
      const previousSize = current.ids.length;
      current.ids.push(item.id);
      current.texts.push(item.text);
      current.centroid = current.centroid.map(
        (value, i) => (value * previousSize + item.embedding[i]) / (previousSize + 1),
      );
      assignments[item.id] = bestIdx;
    } else {
      clusters.push({
        ids: [item.id],
        centroid: [...item.embedding],
        texts: [item.text],
      });
      assignments[item.id] = clusters.length - 1;
    }
  }

  return { clusters, assignments };
}

async function handleClusterJob(payload: Prisma.JsonObject) {
  const companyId = String(payload.companyId ?? "");
  if (!companyId) {
    throw new Error("Missing companyId in cluster job payload");
  }

  const feedback = await prisma.feedbackItem.findMany({
    where: { companyId },
    select: {
      id: true,
      text: true,
      sentiment: true,
      customerSegment: true,
      occurredAt: true,
      embedding: true,
    },
    orderBy: { createdAt: "asc" },
  });
  if (feedback.length === 0) {
    return;
  }

  const items: EmbeddableFeedback[] = feedback.map((item) => ({
    id: item.id,
    text: item.text,
    sentiment: item.sentiment,
    customerSegment: item.customerSegment,
    occurredAt: item.occurredAt,
    embedding: Array.isArray(item.embedding)
      ? item.embedding.map((v) => Number(v))
      : embedText(item.text),
  }));

  const { clusters, assignments } = buildClusters(items);
  await prisma.feedbackItem.updateMany({
    where: { companyId },
    data: { clusterId: null },
  });
  await prisma.clusterEvidence.deleteMany({
    where: {
      cluster: { companyId },
    },
  });

  const usedLabels: string[] = [];

  for (let idx = 0; idx < clusters.length; idx += 1) {
    const clusterItems = items.filter((item) => assignments[item.id] === idx);
    const label = clusterLabel(clusterItems.map((item) => item.text));
    usedLabels.push(label);
    const summary = summarizeCluster(label, clusterItems.map((item) => item.text).slice(0, 3));
    const avgSentiment =
      clusterItems.reduce((sum, item) => sum + (item.sentiment ?? 0), 0) /
      Math.max(clusterItems.length, 1);
    const severityScore = Math.max(0, 1 - avgSentiment);

    const affectedSegments = clusterItems.reduce<Record<string, number>>((acc, item) => {
      const key = item.customerSegment ?? "Unspecified";
      acc[key] = (acc[key] ?? 0) + 1;
      return acc;
    }, {});

    const now = new Date();
    const weekAgo = new Date(now);
    weekAgo.setDate(now.getDate() - 7);
    const recentCount = clusterItems.filter((item) => (item.occurredAt ?? now) >= weekAgo).length;
    const trendScore = recentCount / Math.max(clusterItems.length, 1);

    const cluster = await prisma.cluster.upsert({
      where: { companyId_aiLabel: { companyId, aiLabel: label } },
      update: {
        summary,
        frequency: clusterItems.length,
        severityScore,
        trendScore,
        confidence: Math.min(0.99, 0.55 + clusterItems.length / 50),
        affectedSegments,
      },
      create: {
        companyId,
        aiLabel: label,
        summary,
        frequency: clusterItems.length,
        severityScore,
        trendScore,
        confidence: Math.min(0.99, 0.55 + clusterItems.length / 50),
        affectedSegments,
      },
    });

    await prisma.feedbackItem.updateMany({
      where: { companyId, id: { in: clusterItems.map((item) => item.id) } },
      data: { clusterId: cluster.id },
    });

    await prisma.clusterEvidence.createMany({
      data: clusterItems.slice(0, 20).map((item) => ({
        clusterId: cluster.id,
        feedbackId: item.id,
        quote: item.text.slice(0, 400),
      })),
    });

    const existingInsight = await prisma.insight.findFirst({
      where: { companyId, clusterId: cluster.id, type: InsightType.THEME },
      select: { id: true },
    });
    if (existingInsight) {
      await prisma.insight.update({
        where: { id: existingInsight.id },
        data: {
          title: cluster.userLabel ?? cluster.aiLabel,
          summary: cluster.summary,
        },
      });
    } else {
      await prisma.insight.create({
        data: {
          companyId,
          clusterId: cluster.id,
          type: InsightType.THEME,
          title: cluster.userLabel ?? cluster.aiLabel,
          summary: cluster.summary,
        },
      });
    }
  }

  await prisma.cluster.deleteMany({
    where: {
      companyId,
      aiLabel: { notIn: usedLabels },
    },
  });

  await enqueueResearchSummaryJob(companyId);
}

async function handleEmbedJob(payload: Prisma.JsonObject) {
  const companyId = String(payload.companyId ?? "");
  if (!companyId) {
    throw new Error("Missing companyId in embed job payload");
  }

  const feedback = await prisma.feedbackItem.findMany({
    where: { companyId },
    select: { id: true, text: true, embedding: true, sentiment: true },
    take: 1200,
  });

  for (const item of feedback) {
    const hasEmbedding = Array.isArray(item.embedding);
    const hasSentiment = typeof item.sentiment === "number";
    if (hasEmbedding && hasSentiment) {
      continue;
    }
    await prisma.feedbackItem.update({
      where: { id: item.id },
      data: {
        embedding: hasEmbedding ? (item.embedding as number[]) : embedText(item.text),
        sentiment: hasSentiment ? item.sentiment : estimateSentiment(item.text),
      },
    });
  }
}

async function handleResearchJob(payload: Prisma.JsonObject) {
  const companyId = String(payload.companyId ?? "");
  if (!companyId) {
    throw new Error("Missing companyId in research job payload");
  }

  const [clusters, recentFeedback] = await Promise.all([
    prisma.cluster.findMany({
      where: { companyId },
      orderBy: [{ trendScore: "desc" }, { frequency: "desc" }],
      take: 8,
    }),
    prisma.feedbackItem.findMany({
      where: { companyId },
      orderBy: { createdAt: "desc" },
      take: 120,
      select: { sentiment: true },
    }),
  ]);

  const avgSentiment =
    recentFeedback.length > 0
      ? recentFeedback.reduce((sum, item) => sum + (item.sentiment ?? 0), 0) / recentFeedback.length
      : 0;

  const topTrend = clusters[0];
  if (topTrend) {
    const existingTrend = await prisma.insight.findFirst({
      where: { companyId, type: InsightType.TREND },
      orderBy: { createdAt: "desc" },
      select: { id: true },
    });
    const trendSummary = `Top moving theme is "${topTrend.userLabel ?? topTrend.aiLabel}" with trend score ${topTrend.trendScore.toFixed(2)} and ${topTrend.frequency} mentions.`;
    if (existingTrend) {
      await prisma.insight.update({
        where: { id: existingTrend.id },
        data: {
          title: "Top Trend Shift",
          summary: trendSummary,
          clusterId: topTrend.id,
        },
      });
    } else {
      await prisma.insight.create({
        data: {
          companyId,
          type: InsightType.TREND,
          title: "Top Trend Shift",
          summary: trendSummary,
          clusterId: topTrend.id,
        },
      });
    }
  }

  const existingSentiment = await prisma.insight.findFirst({
    where: { companyId, type: InsightType.SENTIMENT },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  const sentimentSummary =
    avgSentiment < -0.2
      ? `Overall sentiment is negative (${avgSentiment.toFixed(2)}). Investigate high-severity clusters.`
      : avgSentiment > 0.2
        ? `Overall sentiment is positive (${avgSentiment.toFixed(2)}), with fewer severe complaints.`
        : `Overall sentiment is mixed (${avgSentiment.toFixed(2)}). Watch for cluster-level spikes.`;

  if (existingSentiment) {
    await prisma.insight.update({
      where: { id: existingSentiment.id },
      data: {
        title: "Sentiment Watch",
        summary: sentimentSummary,
      },
    });
  } else {
    await prisma.insight.create({
      data: {
        companyId,
        type: InsightType.SENTIMENT,
        title: "Sentiment Watch",
        summary: sentimentSummary,
      },
    });
  }
}

async function markJobRunning(jobId: string) {
  return prisma.processingJob.update({
    where: { id: jobId },
    data: {
      status: JobStatus.PROCESSING,
      startedAt: new Date(),
      attempts: { increment: 1 },
      lastError: null,
    },
  });
}

async function markJobFailed(jobId: string, error: unknown) {
  return prisma.processingJob.update({
    where: { id: jobId },
    data: {
      status: JobStatus.FAILED,
      lastError: error instanceof Error ? error.message : "Unknown error",
    },
  });
}

async function markJobComplete(jobId: string) {
  return prisma.processingJob.update({
    where: { id: jobId },
    data: {
      status: JobStatus.COMPLETED,
      completedAt: new Date(),
    },
  });
}

export async function processPendingJobs(limit = 3, companyId?: string) {
  const jobs = await prisma.processingJob.findMany({
    where: { status: JobStatus.PENDING, companyId },
    orderBy: { createdAt: "asc" },
    take: limit,
  });
  let processed = 0;

  for (const job of jobs) {
    await markJobRunning(job.id);
    try {
      if (job.type === JobType.INGEST) {
        await handleIngestJob(job.payload as Prisma.JsonObject);
      } else if (job.type === JobType.CLUSTER) {
        await handleClusterJob(job.payload as Prisma.JsonObject);
      } else if (job.type === JobType.EMBED) {
        await handleEmbedJob(job.payload as Prisma.JsonObject);
      } else if (job.type === JobType.RESEARCH || job.type === JobType.SUMMARY) {
        await handleResearchJob(job.payload as Prisma.JsonObject);
      }
      await markJobComplete(job.id);
      processed += 1;
    } catch (error) {
      await markJobFailed(job.id, error);
    }
  }

  return { processed, remaining: Math.max(0, jobs.length - processed) };
}
