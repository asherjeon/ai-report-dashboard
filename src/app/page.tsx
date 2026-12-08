"use client";

import { useMemo, useRef, useState } from "react";
import ExcelJS from "exceljs";
import { toPng } from "html-to-image";
import type { DashboardResult, SourceRow } from "@/lib/types";

type Provider = "openai" | "anthropic";

const MODELS: Record<Provider, { label: string; value: string }[]> = {
  openai: [
    { label: "GPT-4.1 mini", value: "gpt-4.1-mini" },
    { label: "GPT-4.1", value: "gpt-4.1" }
  ],
  anthropic: [
    { label: "Claude Sonnet 4", value: "claude-sonnet-4-20250514" },
    { label: "Claude 3.7 Sonnet", value: "claude-3-7-sonnet-20250219" }
  ]
};

function cellText(value: ExcelJS.CellValue): string {
  if (value instanceof Date) return value.toLocaleString("ko-KR");
  if (value && typeof value === "object" && "text" in value) return String(value.text ?? "");
  if (value && typeof value === "object" && "result" in value) return String(value.result ?? "");
  return value == null ? "" : String(value);
}

async function readExcel(file: File): Promise<SourceRow[]> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await file.arrayBuffer());
  const sheet = workbook.worksheets[0];
  if (!sheet) throw new Error("엑셀 파일에 시트가 없습니다.");

  const headers: Record<string, number> = {};
  sheet.getRow(1).eachCell((cell, col) => {
    headers[cellText(cell.value).trim()] = col;
  });
  const required = ["날짜", "내용", "추가 내용"];
  const missing = required.filter((name) => !headers[name]);
  if (missing.length) throw new Error(`필수 컬럼을 찾을 수 없습니다: ${missing.join(", ")}`);

  const rows: SourceRow[] = [];
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const date = cellText(row.getCell(headers["날짜"]).value).trim();
    const content = cellText(row.getCell(headers["내용"]).value).trim();
    const additionalContent = cellText(row.getCell(headers["추가 내용"]).value).trim();
    if (!date && !content && !additionalContent) return;
    rows.push({ rowNumber, date, content, additionalContent });
  });
  if (!rows.length) throw new Error("분석할 데이터가 없습니다.");
  if (rows.length > 300) throw new Error("현재 MVP는 한 번에 최대 300건까지 분석할 수 있습니다.");
  return rows;
}

export default function Home() {
  const [provider, setProvider] = useState<Provider>("openai");
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState(MODELS.openai[0].value);
  const [fileName, setFileName] = useState("");
  const [sourceRows, setSourceRows] = useState<SourceRow[]>([]);
  const [dashboard, setDashboard] = useState<DashboardResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const dashboardRef = useRef<HTMLDivElement>(null);

  const modelOptions = MODELS[provider];
  const canAnalyze = Boolean(apiKey.trim() && sourceRows.length && !loading);

  const statusTotal = useMemo(
    () => dashboard?.statusCounts.reduce((sum, item) => sum + item.count, 0) ?? 0,
    [dashboard]
  );

  async function handleFile(file?: File) {
    if (!file) return;
    setError("");
    setDashboard(null);
    try {
      const rows = await readExcel(file);
      setSourceRows(rows);
      setFileName(file.name);
    } catch (e) {
      setSourceRows([]);
      setFileName("");
      setError(e instanceof Error ? e.message : "파일을 읽지 못했습니다.");
    }
  }

  async function analyze() {
    if (!canAnalyze) return;
    setLoading(true);
    setError("");
    setDashboard(null);
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider, apiKey: apiKey.trim(), model, rows: sourceRows })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "AI 분석에 실패했습니다.");
      setDashboard(data.dashboard);
    } catch (e) {
      setError(e instanceof Error ? e.message : "분석 중 오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  }

  async function downloadPng() {
    if (!dashboardRef.current || !dashboard) return;
    try {
      const dataUrl = await toPng(dashboardRef.current, {
        pixelRatio: 2,
        backgroundColor: "#ffffff",
        cacheBust: true
      });
      const link = document.createElement("a");
      link.download = `보고현황_${new Date().toISOString().slice(0, 10)}.png`;
      link.href = dataUrl;
      link.click();
    } catch {
      setError("PNG 이미지 생성에 실패했습니다. 다시 시도해 주세요.");
    }
  }

  return (
    <main className="min-h-screen px-4 py-8 md:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-7 flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-sm font-bold tracking-[0.18em] text-blue-700">INTERNAL REPORT INTELLIGENCE</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">AI 보고 분석 대시보드</h1>
            <p className="mt-2 text-sm text-slate-500">엑셀 보고 데이터를 분석하고 한 장의 이미지로 저장합니다.</p>
          </div>
          <span className="w-fit rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-500">MVP · 내부용</span>
        </header>

        <section className="mb-6 grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-2">
          <div>
            <label className="mb-2 block text-sm font-bold text-slate-700">1. 엑셀 파일 업로드</label>
            <label className="flex min-h-28 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 text-center transition hover:border-blue-400 hover:bg-blue-50">
              <span className="text-sm font-bold text-slate-700">{fileName || "엑셀 파일을 선택하세요"}</span>
              <span className="mt-1 text-xs text-slate-500">.xlsx / .xls · 컬럼: 날짜, 내용, 추가 내용</span>
              <input
                type="file"
                accept=".xlsx,.xls"
                className="hidden"
                onChange={(event) => handleFile(event.target.files?.[0])}
              />
            </label>
            {sourceRows.length > 0 && <p className="mt-2 text-xs font-medium text-emerald-700">총 {sourceRows.length}건을 읽었습니다. 원본 행 순서를 유지합니다.</p>}
          </div>

          <div className="space-y-3">
            <div>
              <label className="mb-2 block text-sm font-bold text-slate-700">2. AI 제공자</label>
              <div className="grid grid-cols-2 gap-2">
                {(["openai", "anthropic"] as Provider[]).map((item) => (
                  <button key={item} onClick={() => { setProvider(item); setModel(MODELS[item][0].value); }}
                    className={`rounded-lg border px-3 py-2.5 text-sm font-bold ${provider === item ? "border-blue-600 bg-blue-50 text-blue-700" : "border-slate-200 text-slate-600"}`}>
                    {item === "openai" ? "OpenAI" : "Anthropic"}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-600">모델</label>
                <select value={model} onChange={(e) => setModel(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500">
                  {modelOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-600">본인 API 키</label>
                <input type="password" autoComplete="off" value={apiKey} onChange={(e) => setApiKey(e.target.value)}
                  placeholder={provider === "openai" ? "sk-..." : "sk-ant-..."}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500" />
              </div>
            </div>
            <p className="text-[11px] leading-5 text-slate-400">API 키는 저장하지 않으며 분석 요청 시 서버로 전달됩니다. 브라우저를 새로고침하면 입력한 키가 사라집니다.</p>
          </div>

          <div className="md:col-span-2 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-500">분석 전 엑셀의 컬럼명과 내용을 확인해 주세요.</p>
            <button disabled={!canAnalyze} onClick={analyze}
              className="rounded-xl bg-slate-900 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300">
              {loading ? "AI 분석 중..." : "AI 분석 및 대시보드 생성"}
            </button>
          </div>
        </section>

        {error && <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

        {loading && <div className="mb-5 rounded-xl border border-blue-100 bg-blue-50 p-5 text-sm text-blue-800">엑셀 데이터를 분석하고 있습니다. 데이터 건수에 따라 잠시 걸릴 수 있습니다.</div>}

        {dashboard && (
          <>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-slate-800">분석 결과</h2>
              <button onClick={downloadPng} className="rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-800">PNG 다운로드</button>
            </div>

            <div ref={dashboardRef} className="space-y-5 bg-white p-5 md:p-7">
              <div className="border-b-2 border-slate-900 pb-4">
                <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
                  <div>
                    <p className="text-xs font-bold tracking-[0.16em] text-blue-700">DAILY OPERATION REPORT</p>
                    <h2 className="mt-1 text-2xl font-extrabold text-slate-900">운항 및 현장 상황 보고</h2>
                  </div>
                  <p className="text-xs text-slate-500">보고 기준 시간: <strong className="text-slate-800">{dashboard.reportTime}</strong></p>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <SummaryCard label="총 보고 건수" value={`${dashboard.totalCount}건`} icon="▤" />
                {dashboard.statusCounts.slice(0, 3).map((item, index) => (
                  <SummaryCard key={item.label} label={item.label} value={`${item.count}건`} icon={["●", "◷", "✓"][index]} />
                ))}
              </div>

              <section className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                <h3 className="mb-2 text-sm font-extrabold text-amber-900">핵심 이슈</h3>
                {dashboard.keyIssues.length ? (
                  <ul className="space-y-1.5 text-sm leading-6 text-slate-800">
                    {dashboard.keyIssues.map((issue, index) => <li key={index}>• {issue}</li>)}
                  </ul>
                ) : <p className="text-sm text-slate-600">특이사항 없음</p>}
              </section>

              <section>
                <div className="mb-3 flex items-end justify-between">
                  <h3 className="text-base font-extrabold text-slate-900">건별 상세 현황</h3>
                  <span className="text-xs text-slate-500">원본 엑셀 순서 · {dashboard.rows.length}건</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[900px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="bg-slate-900 text-white">
                        {["구분", "시각", "편명/노선", "상세 현황", "현장 조치"].map((heading) =>
                          <th key={heading} className="border border-slate-700 px-3 py-3 font-bold">{heading}</th>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {dashboard.rows.map((row, index) => (
                        <tr key={`${row.sourceRow}-${index}`} className={index % 2 ? "bg-slate-50" : "bg-white"}>
                          <td className="border border-slate-200 px-3 py-3 font-bold text-slate-700">{row.category}</td>
                          <td className="whitespace-nowrap border border-slate-200 px-3 py-3 text-slate-600">{row.time}</td>
                          <td className="border border-slate-200 px-3 py-3 font-semibold text-slate-700">{row.flightRoute}</td>
                          <td className="min-w-[280px] border border-slate-200 px-3 py-3 leading-5 text-slate-700">{row.details}</td>
                          <td className="min-w-[220px] border border-slate-200 px-3 py-3 leading-5 text-slate-700">{row.action}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
              <div className="border-t border-slate-200 pt-3 text-right text-[10px] text-slate-400">AI 분석 결과 · 원문 대조 및 최종 확인 필요</div>
            </div>
          </>
        )}

        {!dashboard && !loading && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 px-6 py-12 text-center">
            <div className="text-3xl">▤</div>
            <p className="mt-3 text-sm font-bold text-slate-700">분석 결과가 여기에 표시됩니다.</p>
            <p className="mt-1 text-xs text-slate-500">엑셀 파일과 API 키를 입력한 후 분석을 시작하세요.</p>
          </div>
        )}

        <footer className="mt-6 text-center text-[11px] leading-5 text-slate-400">
          내부 업무용 MVP · AI 분석 결과는 반드시 원본 보고와 대조해 확인하세요.
        </footer>
      </div>
    </main>
  );
}

function SummaryCard({ label, value, icon }: { label: string; value: string; icon: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-500">{label}</span>
        <span className="text-lg font-bold text-blue-700">{icon}</span>
      </div>
      <p className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900">{value}</p>
    </div>
  );
}
