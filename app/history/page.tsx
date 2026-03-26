"use client";
import { useState, useEffect } from "react";
import Link from "next/link";

export interface HistoryEntry {
  id: string;
  problem: string;
  answer: string;
  type: "text" | "image";
  imageThumb?: string;
  problemType: string;
  timestamp: number;
}

const STORAGE_KEY = "photomath_history";

export function saveToHistory(entry: Omit<HistoryEntry, "id" | "timestamp">) {
  if (typeof window === "undefined") return;
  const existing: HistoryEntry[] = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  const newEntry: HistoryEntry = {
    ...entry,
    id: crypto.randomUUID(),
    timestamp: Date.now(),
  };
  // Keep max 50 entries, newest first
  const updated = [newEntry, ...existing].slice(0, 50);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
}

function detectProblemType(problem: string): string {
  const p = problem.toLowerCase();
  if (/\b(sin|cos|tan|log|ln|sqrt|∫|dx|dy|lim|derivative|integral)\b/.test(p)) return "Calculus";
  if (/\b(x²|x\^2|quadratic|parabola|discriminant)\b/.test(p)) return "Quadratic";
  if (/\b(x|y|z|solve|equation|variable)\b/.test(p)) return "Algebra";
  if (/\b(circle|triangle|area|perimeter|volume|radius|angle|geometry)\b/.test(p)) return "Geometry";
  if (/\b(%|percent|percentage|ratio|proportion)\b/.test(p)) return "Percentage";
  if (/\b(probability|chance|odds)\b/.test(p)) return "Probability";
  if (/\b(matrix|vector|determinant)\b/.test(p)) return "Linear Algebra";
  if (/[+\-×÷*/]/.test(p) || /\d+\s*[\+\-\*\/]\s*\d+/.test(p)) return "Arithmetic";
  return "Math";
}

const TYPE_COLORS: Record<string, { bg: string; text: string }> = {
  Calculus:       { bg: "#fde8ff", text: "#7e22ce" },
  Quadratic:      { bg: "#e0f2fe", text: "#0369a1" },
  Algebra:        { bg: "#dbeafe", text: "#1d4ed8" },
  Geometry:       { bg: "#dcfce7", text: "#15803d" },
  Percentage:     { bg: "#fef9c3", text: "#854d0e" },
  Probability:    { bg: "#fff7ed", text: "#c2410c" },
  "Linear Algebra": { bg: "#f3e8ff", text: "#7c3aed" },
  Arithmetic:     { bg: "#e0f2fe", text: "#0369a1" },
  Math:           { bg: "#f1f5f9", text: "#475569" },
};

function formatDate(ts: number) {
  const d = new Date(ts);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  const diffHr = Math.floor(diffMs / 3600000);
  const diffDay = Math.floor(diffMs / 86400000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHr < 24) return `${diffHr}h ago`;
  if (diffDay === 1) return "Yesterday";
  if (diffDay < 7) return `${diffDay} days ago`;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default function HistoryPage() {
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) setHistory(JSON.parse(raw));
  }, []);

  function deleteEntry(id: string) {
    const updated = history.filter(h => h.id !== id);
    setHistory(updated);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    setDeleteConfirm(null);
    if (expanded === id) setExpanded(null);
  }

  function clearAll() {
    setHistory([]);
    localStorage.removeItem(STORAGE_KEY);
    setDeleteConfirm(null);
  }

  const allTypes = ["All", ...Array.from(new Set(history.map(h => h.problemType)))];

  const filtered = history.filter(h => {
    const matchSearch = h.problem.toLowerCase().includes(search.toLowerCase()) ||
      h.answer.toLowerCase().includes(search.toLowerCase());
    const matchFilter = filter === "All" || h.problemType === filter;
    return matchSearch && matchFilter;
  });

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }

        .hp-root {
          min-height: 100vh;
          background: linear-gradient(145deg, #dff3ff 0%, #c8eaff 40%, #d6f0ff 70%, #e8f9ff 100%);
          font-family: 'Plus Jakarta Sans', sans-serif;
          position: relative; overflow-x: hidden;
        }

        .blob { position: fixed; border-radius: 50%; filter: blur(80px); pointer-events: none; z-index: 0; }
        .blob-1 { width: 420px; height: 420px; background: radial-gradient(circle, #7dd3fc, #38bdf8); top: -120px; right: -100px; opacity: 0.3; animation: drift1 10s ease-in-out infinite; }
        .blob-2 { width: 300px; height: 300px; background: radial-gradient(circle, #bae6fd, #7dd3fc); bottom: -80px; left: -60px; opacity: 0.35; animation: drift2 13s ease-in-out infinite; }
        @keyframes drift1 { 0%,100% { transform: translate(0,0); } 50% { transform: translate(-20px,30px); } }
        @keyframes drift2 { 0%,100% { transform: translate(0,0); } 50% { transform: translate(25px,-30px); } }

        .hp-topbar {
          background: rgba(255,255,255,0.85); backdrop-filter: blur(20px);
          border-bottom: 2px solid rgba(56,189,248,0.15);
          padding: 0 36px; height: 70px;
          display: flex; align-items: center; justify-content: space-between;
          position: sticky; top: 0; z-index: 200;
          box-shadow: 0 4px 30px rgba(14,165,233,0.1);
          animation: slideDown 0.6s cubic-bezier(0.22,1,0.36,1) both;
        }
        @keyframes slideDown { from { opacity:0; transform: translateY(-24px); } to { opacity:1; transform: translateY(0); } }

        .hp-back { display: inline-flex; align-items: center; gap: 6px; color: #0369a1; text-decoration: none; font-size: 13px; font-weight: 700; padding: 10px 20px; background: white; border-radius: 14px; transition: all 0.2s cubic-bezier(0.34,1.56,0.64,1); box-shadow: 0 3px 0 rgba(14,165,233,0.2), 0 6px 18px rgba(14,165,233,0.1); }
        .hp-back:hover { background: #f0faff; color: #0284c7; transform: translateY(-3px) scale(1.04); box-shadow: 0 6px 0 rgba(14,165,233,0.25), 0 12px 24px rgba(14,165,233,0.16); }

        .hp-logo { font-family: 'Syne', sans-serif; font-size: 22px; font-weight: 800; color: #0c4a6e; letter-spacing: -0.02em; }
        .hp-logo span { background: linear-gradient(135deg, #0ea5e9, #38bdf8); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text; }

        .hp-topbar-right { display: flex; align-items: center; gap: 12px; }

        .hp-clear-btn { font-size: 12px; font-weight: 700; color: #ef4444; background: #fef2f2; border: 1.5px solid rgba(239,68,68,0.2); padding: 8px 16px; border-radius: 12px; cursor: pointer; font-family: 'Plus Jakarta Sans', sans-serif; transition: all 0.2s; }
        .hp-clear-btn:hover { background: #fee2e2; transform: translateY(-2px); box-shadow: 0 4px 12px rgba(239,68,68,0.2); }

        .hp-main { max-width: 900px; margin: 0 auto; padding: 40px 24px 60px; position: relative; z-index: 1; }

        .hp-hero { margin-bottom: 36px; animation: riseUp 0.7s cubic-bezier(0.22,1,0.36,1) both; }
        @keyframes riseUp { from { opacity: 0; transform: translateY(28px); } to { opacity: 1; transform: translateY(0); } }

        .hp-title { font-family: 'Syne', sans-serif; font-size: 36px; font-weight: 800; color: #0c4a6e; line-height: 1.15; margin-bottom: 8px; }
        .hp-title span { background: linear-gradient(135deg, #0ea5e9, #38bdf8); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text; }
        .hp-subtitle { font-size: 15px; color: #4a9cb8; font-weight: 500; }

        .hp-stats { display: flex; gap: 16px; margin-bottom: 32px; flex-wrap: wrap; animation: riseUp 0.7s 0.1s cubic-bezier(0.22,1,0.36,1) both; }
        .hp-stat { background: white; border-radius: 18px; padding: 18px 24px; box-shadow: 0 3px 0 rgba(14,165,233,0.12), 0 10px 28px rgba(14,165,233,0.08); flex: 1; min-width: 120px; }
        .hp-stat-num { font-family: 'Syne', sans-serif; font-size: 28px; font-weight: 800; color: #0ea5e9; line-height: 1; }
        .hp-stat-label { font-size: 12px; color: #7dd3fc; font-weight: 700; margin-top: 4px; letter-spacing: 0.05em; }

        .hp-controls { display: flex; gap: 12px; margin-bottom: 28px; flex-wrap: wrap; animation: riseUp 0.7s 0.15s cubic-bezier(0.22,1,0.36,1) both; }

        .hp-search { flex: 1; min-width: 200px; position: relative; }
        .hp-search input { width: 100%; padding: 14px 18px 14px 44px; background: white; border: 2px solid rgba(56,189,248,0.2); border-radius: 16px; color: #0c4a6e; font-family: 'Plus Jakarta Sans', sans-serif; font-size: 14px; font-weight: 600; outline: none; transition: all 0.25s; box-shadow: 0 3px 0 rgba(14,165,233,0.1), 0 8px 20px rgba(14,165,233,0.07); }
        .hp-search input:focus { border-color: #38bdf8; box-shadow: 0 0 0 4px rgba(56,189,248,0.12), 0 3px 0 rgba(14,165,233,0.1); }
        .hp-search input::placeholder { color: #bae6fd; font-weight: 500; }
        .hp-search-icon { position: absolute; left: 16px; top: 50%; transform: translateY(-50%); font-size: 16px; pointer-events: none; }

        .hp-filters { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
        .hp-filter { padding: 10px 16px; background: white; border: 2px solid rgba(56,189,248,0.15); border-radius: 12px; color: #7dd3fc; font-family: 'Plus Jakarta Sans', sans-serif; font-size: 12px; font-weight: 700; cursor: pointer; transition: all 0.2s cubic-bezier(0.34,1.56,0.64,1); box-shadow: 0 2px 0 rgba(14,165,233,0.1); white-space: nowrap; }
        .hp-filter:hover { color: #0369a1; border-color: rgba(56,189,248,0.4); transform: translateY(-2px); }
        .hp-filter.active { color: white; background: linear-gradient(135deg, #38bdf8, #0ea5e9); border-color: transparent; box-shadow: 0 4px 0 #0369a1, 0 8px 20px rgba(14,165,233,0.3); transform: translateY(-1px); }

        .hp-list { display: flex; flex-direction: column; gap: 14px; }

        .hp-card { background: white; border-radius: 22px; overflow: hidden; box-shadow: 0 3px 0 rgba(14,165,233,0.1), 0 10px 32px rgba(14,165,233,0.08); transition: transform 0.25s cubic-bezier(0.34,1.56,0.64,1), box-shadow 0.25s ease; animation: cardIn 0.5s cubic-bezier(0.22,1,0.36,1) both; cursor: pointer; }
        .hp-card:hover { transform: translateY(-3px); box-shadow: 0 3px 0 rgba(14,165,233,0.18), 0 18px 44px rgba(14,165,233,0.14); }
        @keyframes cardIn { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }

        .hp-card-header { padding: 20px 22px 16px; display: flex; align-items: flex-start; gap: 14px; }

        .hp-thumb { width: 52px; height: 52px; border-radius: 14px; overflow: hidden; flex-shrink: 0; background: #e0f2fe; display: flex; align-items: center; justify-content: center; font-size: 22px; }
        .hp-thumb img { width: 100%; height: 100%; object-fit: cover; }

        .hp-card-meta { flex: 1; min-width: 0; }
        .hp-card-top { display: flex; align-items: center; gap: 10px; margin-bottom: 6px; flex-wrap: wrap; }
        .hp-type-badge { font-size: 10px; font-weight: 800; padding: 4px 10px; border-radius: 8px; letter-spacing: 0.06em; text-transform: uppercase; flex-shrink: 0; }
        .hp-time { font-size: 11px; color: #bae6fd; font-weight: 700; }
        .hp-problem { font-size: 15px; font-weight: 700; color: #0c4a6e; line-height: 1.4; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .hp-problem-full { font-size: 15px; font-weight: 700; color: #0c4a6e; line-height: 1.5; white-space: pre-wrap; word-break: break-word; }

        .hp-card-actions { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
        .hp-expand-btn { width: 34px; height: 34px; border-radius: 10px; background: #f0faff; border: 1.5px solid rgba(56,189,248,0.2); color: #38bdf8; font-size: 14px; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: all 0.2s cubic-bezier(0.34,1.56,0.64,1); }
        .hp-expand-btn:hover { background: #e0f2fe; transform: scale(1.12); }
        .hp-expand-btn.open { background: #e0f2fe; transform: rotate(180deg); }
        .hp-delete-btn { width: 34px; height: 34px; border-radius: 10px; background: #fef2f2; border: 1.5px solid rgba(239,68,68,0.15); color: #fca5a5; font-size: 14px; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: all 0.2s cubic-bezier(0.34,1.56,0.64,1); }
        .hp-delete-btn:hover { background: #fee2e2; color: #ef4444; transform: scale(1.12); }

        .hp-card-body { border-top: 2px solid #f0faff; padding: 20px 22px; background: #f8fbff; animation: expandIn 0.3s cubic-bezier(0.22,1,0.36,1) both; }
        @keyframes expandIn { from { opacity: 0; transform: translateY(-8px); } to { opacity: 1; transform: translateY(0); } }

        .hp-answer-label { font-size: 10px; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; color: #38bdf8; margin-bottom: 10px; }
        .hp-answer-text { font-size: 14px; color: #0c4a6e; font-weight: 600; line-height: 1.85; white-space: pre-wrap; word-break: break-word; }

        .hp-card-footer { padding: 14px 22px; background: #f0faff; border-top: 2px solid #e0f2fe; display: flex; gap: 10px; }
        .hp-reuse-btn { flex: 1; padding: 10px; background: linear-gradient(135deg, #38bdf8, #0ea5e9); border: none; border-radius: 12px; color: white; font-family: 'Plus Jakarta Sans', sans-serif; font-size: 12px; font-weight: 800; cursor: pointer; text-decoration: none; display: flex; align-items: center; justify-content: center; gap: 6px; transition: all 0.15s; box-shadow: 0 3px 0 #075985, 0 6px 16px rgba(14,165,233,0.28); }
        .hp-reuse-btn:hover { transform: translateY(-2px); box-shadow: 0 5px 0 #075985, 0 10px 24px rgba(14,165,233,0.35); }
        .hp-copy-btn { padding: 10px 16px; background: white; border: 2px solid rgba(56,189,248,0.2); border-radius: 12px; color: #0369a1; font-family: 'Plus Jakarta Sans', sans-serif; font-size: 12px; font-weight: 700; cursor: pointer; transition: all 0.2s; }
        .hp-copy-btn:hover { background: #e0f2fe; transform: translateY(-2px); }

        .hp-empty { text-align: center; padding: 80px 24px; }
        .hp-empty-icon { font-size: 64px; margin-bottom: 20px; display: block; opacity: 0.5; }
        .hp-empty-title { font-family: 'Syne', sans-serif; font-size: 24px; font-weight: 800; color: #0c4a6e; margin-bottom: 10px; }
        .hp-empty-desc { font-size: 15px; color: #7dd3fc; font-weight: 500; margin-bottom: 28px; }
        .hp-empty-cta { display: inline-flex; align-items: center; gap: 8px; padding: 14px 28px; background: linear-gradient(135deg, #38bdf8, #0ea5e9); color: white; text-decoration: none; border-radius: 16px; font-size: 14px; font-weight: 800; font-family: 'Plus Jakarta Sans', sans-serif; box-shadow: 0 4px 0 #075985, 0 8px 24px rgba(14,165,233,0.35); transition: all 0.15s; }
        .hp-empty-cta:hover { transform: translateY(-3px); box-shadow: 0 7px 0 #075985, 0 14px 32px rgba(14,165,233,0.4); }

        .hp-confirm-overlay { position: fixed; inset: 0; background: rgba(12,74,110,0.35); backdrop-filter: blur(6px); z-index: 500; display: flex; align-items: center; justify-content: center; padding: 24px; animation: fadeIn 0.2s ease; }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        .hp-confirm-box { background: white; border-radius: 24px; padding: 32px; max-width: 360px; width: 100%; text-align: center; box-shadow: 0 20px 60px rgba(0,0,0,0.2); animation: popIn 0.3s cubic-bezier(0.34,1.56,0.64,1) both; }
        @keyframes popIn { from { opacity: 0; transform: scale(0.92); } to { opacity: 1; transform: scale(1); } }
        .hp-confirm-icon { font-size: 40px; margin-bottom: 14px; display: block; }
        .hp-confirm-title { font-family: 'Syne', sans-serif; font-size: 20px; font-weight: 800; color: #0c4a6e; margin-bottom: 8px; }
        .hp-confirm-desc { font-size: 13px; color: #7dd3fc; font-weight: 500; margin-bottom: 24px; line-height: 1.6; }
        .hp-confirm-btns { display: flex; gap: 10px; }
        .hp-confirm-cancel { flex: 1; padding: 12px; background: #f0faff; border: 2px solid rgba(56,189,248,0.2); border-radius: 14px; color: #0369a1; font-family: 'Plus Jakarta Sans', sans-serif; font-size: 14px; font-weight: 700; cursor: pointer; transition: all 0.2s; }
        .hp-confirm-cancel:hover { background: #e0f2fe; }
        .hp-confirm-delete { flex: 1; padding: 12px; background: #ef4444; border: none; border-radius: 14px; color: white; font-family: 'Plus Jakarta Sans', sans-serif; font-size: 14px; font-weight: 800; cursor: pointer; box-shadow: 0 3px 0 #b91c1c; transition: all 0.15s; }
        .hp-confirm-delete:hover { transform: translateY(-2px); box-shadow: 0 5px 0 #b91c1c, 0 10px 20px rgba(239,68,68,0.3); }
        .hp-confirm-delete:active { transform: translateY(2px); box-shadow: 0 1px 0 #b91c1c; }

        .hp-footer { background: rgba(255,255,255,0.7); backdrop-filter: blur(14px); border-top: 1px solid rgba(56,189,248,0.15); padding: 16px 36px; text-align: center; }
        .hp-footer-text { font-size: 11px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: #7dd3fc; }

        .no-results { text-align: center; padding: 48px; color: #7dd3fc; font-weight: 700; font-size: 15px; }
      `}</style>

      <div className="hp-root">
        <div className="blob blob-1" />
        <div className="blob blob-2" />

        {/* Topbar */}
        <div className="hp-topbar">
          <Link href="/solve" className="hp-back">← Solver</Link>
          <div className="hp-logo">Photo<span>Math</span></div>
          <div className="hp-topbar-right">
            {history.length > 0 && (
              <button className="hp-clear-btn" onClick={() => setDeleteConfirm("ALL")}>
                🗑 Clear All
              </button>
            )}
          </div>
        </div>

        <div className="hp-main">
          {/* Hero */}
          <div className="hp-hero">
            <h1 className="hp-title">Solution <span>History</span></h1>
            <p className="hp-subtitle">
              {mounted && history.length > 0
                ? `${history.length} problem${history.length !== 1 ? "s" : ""} solved — your math journey so far`
                : "Your solved problems will appear here"}
            </p>
          </div>

          {mounted && history.length > 0 && (
            <>
              {/* Stats */}
              <div className="hp-stats">
                <div className="hp-stat">
                  <div className="hp-stat-num">{history.length}</div>
                  <div className="hp-stat-label">Total Solved</div>
                </div>
                <div className="hp-stat">
                  <div className="hp-stat-num">{history.filter(h => h.type === "image").length}</div>
                  <div className="hp-stat-label">From Photos</div>
                </div>
                <div className="hp-stat">
                  <div className="hp-stat-num">{new Set(history.map(h => h.problemType)).size}</div>
                  <div className="hp-stat-label">Topic Types</div>
                </div>
                <div className="hp-stat">
                  <div className="hp-stat-num">
                    {history.filter(h => {
                      const d = new Date(h.timestamp);
                      const now = new Date();
                      return d.toDateString() === now.toDateString();
                    }).length}
                  </div>
                  <div className="hp-stat-label">Today</div>
                </div>
              </div>

              {/* Controls */}
              <div className="hp-controls">
                <div className="hp-search">
                  <span className="hp-search-icon">🔍</span>
                  <input
                    type="text"
                    placeholder="Search problems or solutions..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                  />
                </div>
                <div className="hp-filters">
                  {allTypes.map(t => (
                    <button
                      key={t}
                      className={`hp-filter ${filter === t ? "active" : ""}`}
                      onClick={() => setFilter(t)}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* List */}
          {!mounted ? null : history.length === 0 ? (
            <div className="hp-empty">
              <span className="hp-empty-icon">📭</span>
              <div className="hp-empty-title">No history yet</div>
              <p className="hp-empty-desc">Solve a math problem and it will automatically<br />appear here for future reference.</p>
              <Link href="/solve" className="hp-empty-cta">✦ Solve a Problem</Link>
            </div>
          ) : filtered.length === 0 ? (
            <div className="no-results">No problems match your search.</div>
          ) : (
            <div className="hp-list">
              {filtered.map((entry, i) => {
                const typeColor = TYPE_COLORS[entry.problemType] || TYPE_COLORS["Math"];
                const isOpen = expanded === entry.id;
                return (
                  <div
                    key={entry.id}
                    className="hp-card"
                    style={{ animationDelay: `${i * 0.05}s` }}
                  >
                    <div className="hp-card-header" onClick={() => setExpanded(isOpen ? null : entry.id)}>
                      {/* Thumb */}
                      <div className="hp-thumb">
                        {entry.type === "image" && entry.imageThumb
                          ? <img src={entry.imageThumb} alt="math" />
                          : <span>📐</span>}
                      </div>

                      {/* Meta */}
                      <div className="hp-card-meta">
                        <div className="hp-card-top">
                          <span
                            className="hp-type-badge"
                            style={{ background: typeColor.bg, color: typeColor.text }}
                          >
                            {entry.problemType}
                          </span>
                          <span className="hp-time">{formatDate(entry.timestamp)}</span>
                        </div>
                        {isOpen
                          ? <div className="hp-problem-full">{entry.problem}</div>
                          : <div className="hp-problem">{entry.problem}</div>
                        }
                      </div>

                      {/* Actions */}
                      <div className="hp-card-actions" onClick={e => e.stopPropagation()}>
                        <button
                          className={`hp-expand-btn ${isOpen ? "open" : ""}`}
                          onClick={() => setExpanded(isOpen ? null : entry.id)}
                          title={isOpen ? "Collapse" : "Expand"}
                        >▼</button>
                        <button
                          className="hp-delete-btn"
                          onClick={() => setDeleteConfirm(entry.id)}
                          title="Delete"
                        >🗑</button>
                      </div>
                    </div>

                    {isOpen && (
                      <>
                        <div className="hp-card-body">
                          <div className="hp-answer-label">Solution</div>
                          <div className="hp-answer-text">{entry.answer}</div>
                        </div>
                        <div className="hp-card-footer">
                          <Link
                            href={`/solve?q=${encodeURIComponent(entry.problem)}`}
                            className="hp-reuse-btn"
                          >
                            ↻ Re-solve this
                          </Link>
                          <button
                            className="hp-copy-btn"
                            onClick={() => {
                              navigator.clipboard.writeText(`Problem: ${entry.problem}\n\nSolution:\n${entry.answer}`);
                            }}
                          >
                            📋 Copy
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="hp-footer">
          <span className="hp-footer-text">PhotoMath · History · Stored locally on your device</span>
        </div>
      </div>

      {/* Delete confirm modal */}
      {deleteConfirm && (
        <div className="hp-confirm-overlay" onClick={() => setDeleteConfirm(null)}>
          <div className="hp-confirm-box" onClick={e => e.stopPropagation()}>
            <span className="hp-confirm-icon">{deleteConfirm === "ALL" ? "🗑️" : "⚠️"}</span>
            <div className="hp-confirm-title">
              {deleteConfirm === "ALL" ? "Clear all history?" : "Delete this entry?"}
            </div>
            <p className="hp-confirm-desc">
              {deleteConfirm === "ALL"
                ? "This will permanently delete all your saved solutions. This cannot be undone."
                : "This solution will be permanently removed from your history."}
            </p>
            <div className="hp-confirm-btns">
              <button className="hp-confirm-cancel" onClick={() => setDeleteConfirm(null)}>Cancel</button>
              <button
                className="hp-confirm-delete"
                onClick={() => deleteConfirm === "ALL" ? clearAll() : deleteEntry(deleteConfirm)}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}