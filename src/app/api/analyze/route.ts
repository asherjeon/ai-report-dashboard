import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { SYSTEM_PROMPT, buildUserPrompt } from "@/lib/system-prompt";
import { extractJson, validateDashboard } from "@/lib/parse-dashboard";
import type { SourceRow } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

const RequestSchema = z.object({
  provider: z.enum(["openai", "anthropic"]),
  apiKey: z.string().min(10).max(500),
  model: z.string().min(1).max(100),
  rows: z.array(z.object({
    rowNumber: z.number().int(),
    date: z.string(),
    content: z.string(),
    additionalContent: z.string()
  })).min(1).max(300)
});

export async function POST(request: NextRequest) {
  try {
    const body = RequestSchema.parse(await request.json());
    const rows = body.rows as SourceRow[];
    const userPrompt = buildUserPrompt(rows);
    let rawText = "";

    if (body.provider === "openai") {
      const client = new OpenAI({ apiKey: body.apiKey });
      const response = await client.chat.completions.create({
        model: body.model,
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userPrompt }
        ]
      });
      rawText = response.choices[0]?.message?.content ?? "";
    } else {
      const client = new Anthropic({ apiKey: body.apiKey });
      const response = await client.messages.create({
        model: body.model,
        max_tokens: 8000,
        temperature: 0.2,
        system: SYSTEM_PROMPT,
        messages: [{ role: "user", content: userPrompt }]
      });
      rawText = response.content
        .filter((item) => item.type === "text")
        .map((item) => item.text)
        .join("\n");
    }

    const dashboard = validateDashboard(extractJson(rawText));
    if (dashboard.rows.length !== rows.length) {
      return NextResponse.json(
        { error: "AI 응답의 상세 건수가 원본 엑셀 행 수와 일치하지 않습니다. 다시 분석해 주세요." },
        { status: 422 }
      );
    }

    // 원본 순서가 유지되도록 입력 순서 기준으로 정렬
    dashboard.rows.sort((a, b) => a.sourceRow - b.sourceRow);
    return NextResponse.json({ dashboard });
  } catch (error) {
    const message = error instanceof Error ? error.message : "분석 중 오류가 발생했습니다.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
