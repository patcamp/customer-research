import type { SourceType } from "@prisma/client";
import Papa from "papaparse";
import { parseISO } from "date-fns";
import { estimateSentiment, normalizeText, embedText } from "@/lib/ai";

export type NormalizedFeedback = {
  sourceType: SourceType;
  externalId?: string;
  text: string;
  customerSegment?: string;
  occurredAt?: Date;
  sentiment?: number;
  embedding?: number[];
  summary?: string;
};

function coerceDate(input?: string) {
  if (!input) {
    return undefined;
  }
  const parsed = parseISO(input);
  if (Number.isNaN(parsed.getTime())) {
    return undefined;
  }
  return parsed;
}

export function normalizeTranscript(raw: string, sourceType: SourceType): NormalizedFeedback[] {
  return raw
    .split("\n")
    .map((line) => normalizeText(line))
    .filter((line) => line.length > 0)
    .map((text, idx) => ({
      sourceType,
      externalId: `line-${idx + 1}`,
      text,
      sentiment: estimateSentiment(text),
      embedding: embedText(text),
    }));
}

export function normalizeCsv(raw: string, sourceType: SourceType): NormalizedFeedback[] {
  const parsed = Papa.parse<Record<string, string>>(raw, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (header) => header.trim().toLowerCase(),
  });

  const rows = (parsed.data ?? [])
    .map<NormalizedFeedback | null>((row, idx) => {
      const text =
        row.text ??
        row.comment ??
        row.feedback ??
        row.message ??
        row.transcript ??
        Object.values(row).join(" ");
      const cleaned = normalizeText(text);
      if (!cleaned) {
        return null;
      }
      const segment = row.customer_segment ?? row.segment ?? row.plan ?? row.account_type;
      const occurredAt = coerceDate(row.date ?? row.created_at ?? row.timestamp);
      return {
        sourceType,
        externalId: row.id ?? `csv-${idx + 1}`,
        text: cleaned,
        customerSegment: segment ? normalizeText(segment) : undefined,
        occurredAt,
        sentiment: estimateSentiment(cleaned),
        embedding: embedText(cleaned),
      };
    });

  return rows.filter((item): item is NormalizedFeedback => item !== null);
}
