import { Cluster, FeedbackItem } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { cosineSimilarity, embedText } from "@/lib/ai";

export type ResearchCitation = {
  type: "feedback" | "cluster" | "insight";
  id: string;
  label: string;
  quote: string;
  score: number;
  sourceType?: string;
  occurredAt?: string;
};

type ContextBundle = {
  query: string;
  queryEmbedding: number[];
  feedback: Array<{ item: FeedbackItem; score: number }>;
  clusters: Array<{ cluster: Cluster; score: number }>;
  insights: Array<{ id: string; title: string; summary: string; score: number }>;
};

function numericEmbedding(raw: unknown, fallbackText: string) {
  if (Array.isArray(raw)) {
    return raw.map((v) => Number(v));
  }
  return embedText(fallbackText);
}

export async function getOrCreatePromptVersion(companyId: string) {
  const existing = await prisma.promptVersion.findFirst({
    where: {
      companyId,
      name: "grounded_chat",
      active: true,
    },
    orderBy: { version: "desc" },
  });

  if (existing) {
    return existing;
  }

  return prisma.promptVersion.create({
    data: {
      companyId,
      name: "grounded_chat",
      version: 1,
      active: true,
      systemPrompt:
        "You are a research assistant for a customer feedback platform. Answer only from provided company evidence. Keep responses concise, factual, and cited. If evidence is weak, say so clearly and do not guess.",
    },
  });
}

export async function retrieveResearchContext(
  companyId: string,
  query: string,
  limits = { feedback: 14, clusters: 8, insights: 8 },
): Promise<ContextBundle> {
  const queryEmbedding = embedText(query);

  const [feedbackItems, clusters, insights] = await Promise.all([
    prisma.feedbackItem.findMany({
      where: { companyId },
      select: {
        id: true,
        text: true,
        sourceType: true,
        customerSegment: true,
        occurredAt: true,
        embedding: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      take: 600,
    }),
    prisma.cluster.findMany({
      where: { companyId },
      orderBy: [{ trendScore: "desc" }, { frequency: "desc" }],
      take: 200,
    }),
    prisma.insight.findMany({
      where: { companyId },
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        id: true,
        title: true,
        summary: true,
      },
    }),
  ]);

  const scoredFeedback = feedbackItems
    .map((item) => ({
      item: item as FeedbackItem,
      score: cosineSimilarity(queryEmbedding, numericEmbedding(item.embedding, item.text)),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limits.feedback);

  const scoredClusters = clusters
    .map((cluster) => {
      const composite = `${cluster.userLabel ?? cluster.aiLabel} ${cluster.summary}`;
      return {
        cluster,
        score: cosineSimilarity(queryEmbedding, embedText(composite)),
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limits.clusters);

  const scoredInsights = insights
    .map((insight) => {
      const composite = `${insight.title} ${insight.summary}`;
      return {
        ...insight,
        score: cosineSimilarity(queryEmbedding, embedText(composite)),
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limits.insights);

  return {
    query,
    queryEmbedding,
    feedback: scoredFeedback,
    clusters: scoredClusters,
    insights: scoredInsights,
  };
}

export function buildGroundedContextText(bundle: ContextBundle) {
  const lines: string[] = [];
  lines.push(`User query: ${bundle.query}`);
  lines.push("Top feedback snippets:");
  bundle.feedback.forEach((entry, idx) => {
    lines.push(
      `${idx + 1}. [score=${entry.score.toFixed(3)}][${entry.item.sourceType}] ${entry.item.text}`,
    );
  });
  lines.push("Top clusters:");
  bundle.clusters.forEach((entry, idx) => {
    lines.push(
      `${idx + 1}. [score=${entry.score.toFixed(3)}] ${entry.cluster.userLabel ?? entry.cluster.aiLabel}: ${entry.cluster.summary}`,
    );
  });
  lines.push("Top prior insights:");
  bundle.insights.forEach((entry, idx) => {
    lines.push(`${idx + 1}. [score=${entry.score.toFixed(3)}] ${entry.title}: ${entry.summary}`);
  });
  return lines.join("\n");
}

export function buildCitations(bundle: ContextBundle): ResearchCitation[] {
  const feedbackCitations = bundle.feedback.slice(0, 5).map((entry) => ({
    type: "feedback" as const,
    id: entry.item.id,
    label: entry.item.customerSegment ?? "Unspecified segment",
    quote: entry.item.text.slice(0, 280),
    score: entry.score,
    sourceType: String(entry.item.sourceType),
    occurredAt: (entry.item.occurredAt ?? entry.item.createdAt)?.toISOString(),
  }));

  const clusterCitations = bundle.clusters.slice(0, 3).map((entry) => ({
    type: "cluster" as const,
    id: entry.cluster.id,
    label: entry.cluster.userLabel ?? entry.cluster.aiLabel,
    quote: entry.cluster.summary.slice(0, 280),
    score: entry.score,
  }));

  const insightCitations = bundle.insights.slice(0, 2).map((entry) => ({
    type: "insight" as const,
    id: entry.id,
    label: entry.title,
    quote: entry.summary.slice(0, 280),
    score: entry.score,
  }));

  return [...feedbackCitations, ...clusterCitations, ...insightCitations].sort(
    (a, b) => b.score - a.score,
  );
}

export function hasSufficientEvidence(citations: ResearchCitation[]) {
  const strong = citations.filter((citation) => citation.score >= 0.68);
  return strong.length >= 2;
}
