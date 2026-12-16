import React, { useMemo } from "react";
import { slowestBigrams } from "../engine/stats.js";
import { displayChar } from "../engine/lesson.js";

/**
 * Where the time actually goes. Miss counts tell you what you get wrong;
 * transition timings tell you what you get *slowly* — usually the two-symbol
 * sequences that define a language (`->`, `::`, `>>`, `});`, `[-1]`).
 */
export default function BigramPanel({ bigrams }) {
  const slowest = useMemo(() => slowestBigrams(bigrams), [bigrams]);
  const peak = slowest.length ? slowest[0].avgMs : 1;

  return (
    <div className="tt-card">
      <h3>Slowest transitions</h3>
      {slowest.length ? (
        <table className="tt-table bigram-table">
          <thead>
            <tr>
              <th scope="col">Pair</th>
              <th scope="col" className="bar-col">
                <span className="tt-sr-only">relative time</span>
              </th>
              <th scope="col" className="num">Avg</th>
            </tr>
          </thead>
          <tbody>
            {slowest.map(({ pair, avgMs, n }) => (
              <tr className="bigram-row" key={pair}>
                <td>
                  <span className="keycap">
                    {displayChar(pair[0])}
                    {displayChar(pair[1])}
                  </span>
                </td>
                <td className="bar-col">
                  <span className="bar">
                    <span style={{ width: `${(avgMs / peak) * 100}%` }} />
                  </span>
                </td>
                <td className="num" title={`${n} samples`}>
                  {avgMs} ms
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="empty-note">Not enough timing data yet. A pair needs three samples.</p>
      )}
    </div>
  );
}
