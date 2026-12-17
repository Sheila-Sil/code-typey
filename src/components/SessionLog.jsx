import React from "react";
import { LANGUAGES } from "../data/index.js";

const langLabel = (id) => LANGUAGES.find((l) => l.id === id)?.label ?? id;

const DAY = 86400000;

function whenLabel(ts) {
  const d = new Date(ts);
  const now = new Date();
  const hm = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (ts >= startOfToday) return `today ${hm}`;
  if (ts >= startOfToday - DAY) return `yesterday ${hm}`;
  return `${d.toLocaleDateString(undefined, { day: "numeric", month: "short" })} ${hm}`;
}

function minutes(ms) {
  const m = Math.round(ms / 60000);
  if (m < 1) return "under a minute";
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${m % 60} min`;
}

export default function SessionLog({ history, totals }) {
  return (
    <div className="tt-card log-card">
      <h3>recent runs</h3>
      {history.length ? (
        <>
          <p className="tt-totals">
            <span>
              <strong>{totals.lessons.toLocaleString()}</strong> runs
            </span>
            <span>
              <strong>{totals.keystrokes.toLocaleString()}</strong> keystrokes
            </span>
            <span>
              <strong>{minutes(totals.activeMs)}</strong> typing
            </span>
          </p>
          <table className="tt-table log-table">
            <thead>
              <tr>
                <th scope="col">when</th>
                <th scope="col">pool</th>
                <th scope="col" className="num">difficulty</th>
                <th scope="col" className="num">wpm</th>
                <th scope="col" className="num">accuracy</th>
              </tr>
            </thead>
            <tbody>
              {history.slice(0, 14).map((h) => (
                <tr className="log-row" key={h.ts}>
                  <td className="log-time">{whenLabel(h.ts)}</td>
                  <td className="tag">
                    {h.lang === "custom" ? "your code" : `${langLabel(h.lang)} / ${h.division}`}
                  </td>
                  <td className="num dim">{h.difficulty ?? "–"}</td>
                  <td className="num wpm">{h.netWpm}</td>
                  <td className={`num acc${h.accuracy >= 95 ? " good" : ""}`}>{h.accuracy}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : (
        <p className="empty-note">no runs yet</p>
      )}
    </div>
  );
}
