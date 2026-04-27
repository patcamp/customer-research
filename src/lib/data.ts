import { subDays } from "date-fns";
import { prisma } from "@/lib/prisma";

export async function getDashboardSnapshot(companyId: string) {
  const [clusterCount, feedbackCount, uploads, topClusters, recentFeedback, responses] =
    await Promise.all([
      prisma.cluster.count({ where: { companyId } }),
      prisma.feedbackItem.count({ where: { companyId } }),
      prisma.upload.findMany({
        where: { companyId },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
      prisma.cluster.findMany({
        where: { companyId },
        orderBy: [{ frequency: "desc" }, { trendScore: "desc" }],
        take: 5,
      }),
      prisma.feedbackItem.findMany({
        where: {
          companyId,
          createdAt: { gte: subDays(new Date(), 7) },
        },
        select: {
          sentiment: true,
        },
      }),
      prisma.surveyResponse.findMany({
        where: { companyId },
        select: { completed: true },
      }),
    ]);

  const avgSentiment =
    recentFeedback.length > 0
      ? recentFeedback.reduce((sum, item) => sum + (item.sentiment ?? 0), 0) / recentFeedback.length
      : 0;

  const completionRate =
    responses.length > 0
      ? responses.filter((response) => response.completed).length / responses.length
      : 0;

  return {
    clusterCount,
    feedbackCount,
    uploads,
    topClusters,
    avgSentiment,
    totalResponses: responses.length,
    completionRate,
  };
}

export async function getWhatChangedThisWeek(companyId: string) {
  const since = subDays(new Date(), 7);
  const previous = subDays(new Date(), 14);
  const [recent, prior] = await Promise.all([
    prisma.feedbackItem.findMany({
      where: { companyId, createdAt: { gte: since }, clusterId: { not: null } },
      select: { clusterId: true },
    }),
    prisma.feedbackItem.findMany({
      where: { companyId, createdAt: { gte: previous, lt: since }, clusterId: { not: null } },
      select: { clusterId: true },
    }),
  ]);

  const countByCluster = (rows: { clusterId: string | null }[]) =>
    rows.reduce<Record<string, number>>((acc, row) => {
      if (!row.clusterId) return acc;
      acc[row.clusterId] = (acc[row.clusterId] ?? 0) + 1;
      return acc;
    }, {});

  const recentMap = countByCluster(recent);
  const priorMap = countByCluster(prior);

  const deltas = Object.entries(recentMap)
    .map(([clusterId, count]) => ({
      clusterId,
      delta: count - (priorMap[clusterId] ?? 0),
      count,
    }))
    .sort((a, b) => b.delta - a.delta)
    .slice(0, 5);

  const ids = deltas.map((entry) => entry.clusterId);
  const clusters = ids.length
    ? await prisma.cluster.findMany({
        where: { companyId, id: { in: ids } },
      })
    : [];
  const byId = new Map(clusters.map((cluster) => [cluster.id, cluster]));
  return deltas.map((delta) => ({
    ...delta,
    cluster: byId.get(delta.clusterId),
  }));
}

export async function getGlobalSummary(companyId: string) {
  const [clusters, totalFeedback] = await Promise.all([
    prisma.cluster.findMany({
      where: { companyId },
      orderBy: [{ frequency: "desc" }, { severityScore: "desc" }],
      take: 5,
    }),
    prisma.feedbackItem.count({ where: { companyId } }),
  ]);

  const lines = clusters.map((cluster, idx) => {
    const displayName = cluster.userLabel ?? cluster.aiLabel;
    return `${idx + 1}. ${displayName}: ${cluster.frequency} mentions, severity ${cluster.severityScore.toFixed(2)}, trend ${cluster.trendScore.toFixed(2)}.`;
  });

  return {
    totalFeedback,
    lines,
  };
}
