import React from "react";
import { fmtTime } from "../engine/stats.js";

/**
 * The live scoreboard. One figure is set large, net wpm, because it is the
 * one you're chasing. Everything else is a ledger line underneath, quiet
 * enough to ignore while you type.
 */
export default function StatsStrip({ live, elapsedMs, paused, best, total, typedCount }) {
  const rows = [
    { key: "acc", value: `${live.accuracy}%`, label: "accuracy" },
    { key: "raw", value: live.rawWpm, label: "raw wpm" },
    { key: "time", value: fmtTime(elapsedMs), label: paused ? "paused" : "time", dim: paused },
    { key: "chars", value: `${typedCount}/${total}`, label: "characters" },
    { key: "back", value: live.backspaces, label: "backspaces" },
  ];

  const beat = best && live.netWpm > best.netWpm && typedCount > 20;

  return (
    <aside className="tt-strip" aria-label="Live statistics">
      <div className="tt-strip-cell hero">
        <div className={`tt-strip-value big${beat ? " ahead" : ""}`}>{live.netWpm}</div>
        <div className="tt-strip-label">net wpm</div>
      </div>
      <dl className="tt-ledger">
        {rows.map((c) => (
          <div className={`tt-strip-cell${c.dim ? " dim" : ""}`} key={c.key}>
            <dt className="tt-strip-label">{c.label}</dt>
            <dd className="tt-strip-value">{c.value}</dd>
          </div>
        ))}
        {best && (
          <div className="tt-strip-cell best">
            <dt className="tt-strip-label">best here</dt>
            <dd className="tt-strip-value">{best.netWpm}</dd>
          </div>
        )}
      </dl>
    </aside>
  );
}
