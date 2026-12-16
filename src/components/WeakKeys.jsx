import React, { useMemo } from "react";
import { errorRate } from "../engine/stats.js";
import { displayChar } from "../engine/lesson.js";

const MIN_ATTEMPTS = 6;

/**
 * The characters you miss most often, ranked. This is the list drill mode
 * builds its lessons from, so it doubles as an explanation of what a drill
 * will make you type.
 */
export default function WeakKeys({ charStats }) {
  const rows = useMemo(
    () =>
      Object.entries(charStats)
        .filter(([ch, s]) => s.attempts >= MIN_ATTEMPTS && s.errors > 0 && ch !== "\n")
        .map(([ch, s]) => ({ ch, rate: errorRate(s), raw: s.errors / s.attempts, ...s }))
        .sort((a, b) => b.rate - a.rate)
        .slice(0, 8),
    [charStats]
  );
  const peak = rows[0]?.raw || 1;

  return (
    <div className="tt-card">
      <h3>Weakest keys</h3>
      {rows.length ? (
        <table className="tt-table weak-table">
          <thead>
            <tr>
              <th scope="col">Key</th>
              <th scope="col" className="num">Missed</th>
              <th scope="col" className="bar-col">
                <span className="tt-sr-only">share</span>
              </th>
              <th scope="col" className="num">Of</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.ch}>
                <td>
                  <span className="keycap">{r.ch === " " ? "space" : displayChar(r.ch)}</span>
                </td>
                <td className="num">{Math.round(r.raw * 100)}%</td>
                <td className="bar-col">
                  <span className="bar">
                    <span style={{ width: `${(r.raw / peak) * 100}%` }} />
                  </span>
                </td>
                <td className="num dim">{r.attempts}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="empty-note">
          Nothing stands out yet. Keys need {MIN_ATTEMPTS} or more attempts before they’re ranked.
        </p>
      )}
    </div>
  );
}
