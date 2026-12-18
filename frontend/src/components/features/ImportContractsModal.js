"use client";

import { useState } from "react";
import { importContractsCsv } from "@/lib/contractApi";

function parseCsvText(csvText) {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const splitLine = (line) => {
    const out = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === "," && !inQuotes) {
        out.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    out.push(current.trim());
    return out;
  };

  const headers = splitLine(lines[0]);
  return lines.slice(1).map((line) => {
    const cols = splitLine(line);
    const row = {};
    headers.forEach((h, idx) => {
      row[h] = cols[idx] ?? "";
    });
    return row;
  });
}

const SAMPLE_CSV = `title,vendor,category,amount,billingFrequency,startDate,renewalDate,noticeDays,status
Slack Business+,Slack,SaaS & Productivity,150000,yearly,2026-01-01,2027-01-01,30,active`;

export default function ImportContractsModal({ open, onClose, onImported }) {
  const [csvText, setCsvText] = useState(SAMPLE_CSV);
  const [previewResult, setPreviewResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  async function handleFileSelect(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setCsvText(text);
    setPreviewResult(null);
  }

  async function handleRun(previewOnly) {
    setError("");
    const rows = parseCsvText(csvText);
    if (rows.length === 0) {
      setError("Provide a CSV header row plus at least one data row.");
      return;
    }

    setLoading(true);
    try {
      const res = await importContractsCsv({ preview: previewOnly, rows });
      setPreviewResult(res.data);
      if (!previewOnly && res.data?.errorCount === 0) {
        onImported();
      }
    } catch (err) {
      setError(err.message || "CSV import failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 py-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h2 className="text-lg font-semibold text-white">Import Contracts from CSV</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <p className="text-xs text-slate-400">
          Required columns: <code>title, vendor, category, amount (minor units), billingFrequency, startDate, renewalDate, noticeDays, status</code>.
        </p>

        <input
          type="file"
          accept=".csv,text/csv"
          onChange={handleFileSelect}
          className="block w-full text-xs text-slate-300 file:mr-3 file:rounded-xl file:border file:border-slate-700/80 file:bg-slate-950 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-slate-200"
        />

        <textarea
          rows={5}
          value={csvText}
          onChange={(e) => {
            setCsvText(e.target.value);
            setPreviewResult(null);
          }}
          className="rf-input w-full rounded-xl border border-slate-700/80 bg-slate-950/90 p-3 font-mono text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
        />

        {error && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
            {error}
          </div>
        )}

        {previewResult && (
          <div className="max-h-48 overflow-y-auto rounded-lg border border-slate-800 bg-slate-950 p-3 text-xs space-y-2">
            <div className="flex items-center justify-between text-slate-300">
              <span>
                Valid: <strong className="text-emerald-300">{previewResult.validCount}</strong> | Errors:{" "}
                <strong className="text-rose-300">{previewResult.errorCount}</strong>
              </span>
            </div>
            {previewResult.results.map((r) => (
              <div
                key={r.rowNumber}
                className={`rounded px-2.5 py-1.5 ${
                  r.valid ? "bg-emerald-500/10 text-emerald-200" : "bg-rose-500/10 text-rose-200"
                }`}
              >
                Row {r.rowNumber}:{" "}
                {r.valid
                  ? `${r.parsed.title} (${r.parsed.vendorName}) — OK`
                  : r.errors.join("; ")}
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center justify-end gap-3 border-t border-slate-800 pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rf-btn-secondary rounded-xl border border-slate-700/80 px-4 py-2 text-xs font-medium text-slate-200"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => handleRun(true)}
            disabled={loading}
            className="rounded-xl border border-indigo-500/50 bg-indigo-500/10 px-4 py-2 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/20"
          >
            {loading ? "Checking..." : "Preview & Validate"}
          </button>
          <button
            type="button"
            onClick={() => handleRun(false)}
            disabled={loading || !previewResult || previewResult.errorCount > 0}
            className="rf-btn-primary rounded-xl bg-indigo-500 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-400 disabled:opacity-40"
          >
            Commit Import
          </button>
        </div>
      </div>
    </div>
  );
}
