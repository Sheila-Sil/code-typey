import React from "react";
import { fmtTime } from "../engine/stats.js";

/**
 * One row of numbers under the code. It is the same row during a run and
 * after it, so there is a single place to look and nothing is shown twice.
 */
export default function StatsStrip({ live, elapsedMs, paused, best, total, typedCount }) {
  const cells = [
    { key: "net", value: live.netWpm, label: "wpm", lead: true },
    { key: "acc", value: `${live.accuracy}%`, label: "accuracy" },
    { key: "raw", value: live.rawWpm, label: "raw" },
    { key: "time", value: fmtTime(elapsedMs), label: paused ? "paused" : "time", dim: paused },
    { key: "chars", value: `${typedCount}/${total}`, label: "characters" },
    { key: "back", value: live.backspaces, label: "backspaces" },
  ];
  if (best) cells.push({ key: "best", value: best.netWpm, label: "best", best: true });

  return (
    <dl className="tt-strip" aria-label="Live statistics">
      {cells.map((c) => (
        <div
          className={`tt-strip-cell${c.lead ? " lead" : ""}${c.dim ? " dim" : ""}${c.best ? " best" : ""}`}
          key={c.key}
        >
          <dt className="tt-strip-label">{c.label}</dt>
          <dd className="tt-strip-value">{c.value}</dd>
        </div>
      ))}
    </dl>
  );
}
