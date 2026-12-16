import React, { useMemo } from "react";
import { topConfusions } from "../engine/stats.js";
import { displayChar } from "../engine/lesson.js";
import { classifyError, ERROR_LABELS } from "../data/layouts.js";

/**
 * What you press instead of what you meant.
 *
 * A bare error count says "you miss the colon". The substitution matrix says
 * you press semicolon instead — which is a shift-release timing problem, not a
 * problem finding the key. Those need different practice, so they're worth
 * telling apart.
 */
export default function ConfusionPanel({ confusions, layout }) {
  const rows = useMemo(() => {
    const top = topConfusions(confusions, { limit: 7, minCount: 2 });
    return top.map((c) => ({ ...c, kind: classifyError(c.expected, c.typed, layout) }));
  }, [confusions, layout]);

  const summary = useMemo(() => {
    const counts = {};
    for (const [key, n] of Object.entries(confusions)) {
      const kind = classifyError(key[0], key[1], layout);
      counts[kind] = (counts[kind] || 0) + n;
    }
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    if (!total) return null;
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .map(([kind, n]) => ({ kind, share: Math.round((n / total) * 100) }))
      .filter((x) => x.share >= 5);
  }, [confusions, layout]);

  return (
    <div className="tt-card">
      <h3>What you press instead</h3>
      {rows.length ? (
        <>
          <table className="tt-table confusion-table">
            <thead>
              <tr>
                <th scope="col">Wanted</th>
                <th scope="col">Pressed</th>
                <th scope="col">Likely cause</th>
                <th scope="col" className="num">Times</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr className="confusion-row" key={c.expected + c.typed}>
                  <td>
                    <span className="keycap want">{displayChar(c.expected)}</span>
                  </td>
                  <td>
                    <span className="keycap got">{displayChar(c.typed)}</span>
                  </td>
                  <td className={`confusion-kind ${c.kind}`}>{ERROR_LABELS[c.kind]}</td>
                  <td className="num confusion-count">{c.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {summary && (
            <p className="confusion-summary">
              {summary.map((s, i) => (
                <span key={s.kind}>
                  {i > 0 && <span className="sep"> · </span>}
                  {ERROR_LABELS[s.kind]} <strong>{s.share}%</strong>
                </span>
              ))}
            </p>
          )}
        </>
      ) : (
        <p className="empty-note">No repeated mistakes yet. A substitution shows up here once it happens twice.</p>
      )}
    </div>
  );
}
