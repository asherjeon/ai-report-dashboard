import { z } from "zod";
import type { DashboardResult } from "./types";

const DashboardSchema = z.object({
  reportTime: z.string().default("미확인"),
  totalCount: z.number().int().nonnegative(),
  statusCounts: z.array(z.object({
    label: z.string(),
    count: z.number().int().nonnegative()
  })),
  keyIssues: z.array(z.string()),
  rows: z.array(z.object({
    sourceRow: z.number().int(),
    category: z.string(),
    time: z.string(),
    flightRoute: z.string(),
    details: z.string(),
    action: z.string(),
    status: z.string()
  }))
});

export function validateDashboard(value: unknown): DashboardResult {
  const parsed = DashboardSchema.parse(value);
  return {
    ...parsed,
    totalCount: parsed.rows.length
  };
}

export function extractJson(text: string): unknown {
  const cleaned = text.trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  return JSON.parse(cleaned);
}
