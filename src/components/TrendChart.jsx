import React, { useMemo, useState } from "react";
import { useWidth } from "../hooks/useWidth.js";
import { LANGUAGES } from "../data/index.js";

/**
 * Progress across sessions: am I better than last week?
 *
 * Speed and accuracy have different scales, so they get two charts sharing an
 * x-axis rather than one chart with two y-axes. Hovering either shows the run.
 */

function median(values) {
  if (!values.length) return 0;
  const sorted = values.slice().sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Centred rolling median, robust to the one run where you fumbled the keyboard. */
function rollingMedian(values, window = 5) {
  const half = Math.floor(window / 2);
  return values.map((_, i) =>
    median(values.slice(Math.max(0, i - half), Math.min(values.length, i + half + 1)))
  );
}

/**
 * A y-range fitted to the runs rather than pinned at zero: the question is
 * whether you are improving, and a 5 wpm gain is invisible on a 0-200 axis.
 */
function niceRange(lo, hi) {
  const span = Math.max(10, hi - lo);
  const step = span <= 20 ? 5 : span <= 50 ? 10 : span <= 120 ? 20 : 50;
  const min = Math.max(0, Math.floor((lo - step / 2) / step) * step);
  const max = Math.ceil((hi + step / 2) / step) * step;
  const ticks = [];
  for (let t = min; t <= max + 1e-9; t += step) ticks.push(t);
  return { min, max, ticks };
}

const H = 200;
const ACC_H = 64;
const PAD_L = 34;
const PAD_R = 12;
const PAD_T = 10;
const PAD_B = 8;

const ticks0 = (c) => c.ticks[0];

export default function TrendChart({ history, lang, division, scope, onScope }) {
  const [wrapRef, width] = useWidth(640);
  const [hover, setHover] = useState(null);

  const runs = useMemo(() => {
    const filtered =
      scope === "all" ? history : history.filter((h) => h.lang === lang && h.division === division);
    // Stored newest-first; charts read left-to-right through time.
    return filtered.slice(0, 40).reverse();
  }, [history, lang, division, scope]);

  const chart = useMemo(() => {
    if (runs.length < 2) return null;
    const W = Math.max(240, width);
    const plotW = W - PAD_L - PAD_R;

    const wpm = runs.map((r) => r.netWpm);
    const smooth = rollingMedian(wpm);
    const { min: lo, max: top, ticks } = niceRange(Math.min(...wpm), Math.max(...wpm));

    const x = (i) => PAD_L + (i / (runs.length - 1)) * plotW;
    const y = (v) => PAD_T + (1 - (v - lo) / (top - lo)) * (H - PAD_T - PAD_B);
    const line = (values, yf) =>
      values.map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${yf(v).toFixed(1)}`).join(" ");

    const accMin = Math.min(80, Math.floor(Math.min(...runs.map((r) => r.accuracy)) / 5) * 5);
    const ay = (v) => 6 + (1 - (v - accMin) / (100 - accMin)) * (ACC_H - 12);

    const third = Math.max(1, Math.floor(wpm.length / 3));
    const delta = Math.round(median(wpm.slice(-third)) - median(wpm.slice(0, third)));

    return {
      W,
      x,
      y,
      ay,
      ticks,
      accMin,
      raw: line(wpm, y),
      smooth: line(smooth, y),
      acc: line(
        runs.map((r) => r.accuracy),
        ay
      ),
      smoothVals: smooth,
      peak: Math.max(...wpm),
      delta,
      count: runs.length,
      step: plotW / (runs.length - 1),
    };
  }, [runs, width]);

  const onMove = (e) => {
    if (!chart) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const i = Math.round((px - PAD_L) / chart.step);
    setHover(Math.max(0, Math.min(runs.length - 1, i)));
  };

  const h = hover != null && chart ? runs[hover] : null;

  return (
    <div className="tt-card trend-card">
      <h3>
        Net speed, last {chart ? chart.count : 40} runs
        <span className="tt-scope">
          <button
            className={scope === "bucket" ? "on" : ""}
            onClick={() => onScope("bucket")}
            aria-pressed={scope === "bucket"}
          >
            {LANGUAGES.find((l) => l.id === lang)?.label ?? lang} · {division}
          </button>
          <button
            className={scope === "all" ? "on" : ""}
            onClick={() => onScope("all")}
            aria-pressed={scope === "all"}
          >
            everything
          </button>
        </span>
      </h3>

      <div ref={wrapRef} className="trend-wrap">
        {chart ? (
          <>
            <div className={`trend-delta${chart.delta >= 0 ? " up" : " down"}`}>
              <span className="trend-delta-num">
                {chart.delta >= 0 ? "+" : "−"}
                {Math.abs(chart.delta)}
              </span>
              <span className="trend-delta-text">
                wpm across {chart.count} runs, comparing the first third with the last.
                <span className="trend-peak"> Peak {chart.peak}.</span>
              </span>
            </div>

            <div className="trend-plot" onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
              <svg
                className="trend-chart"
                width={chart.W}
                height={H}
                role="img"
                aria-label={`Net words per minute across your last ${chart.count} runs, ${
                  chart.delta >= 0 ? "up" : "down"
                } ${Math.abs(chart.delta)} words per minute`}
              >
                {chart.ticks.map((t) => (
                  <g key={t}>
                    <line
                      className={`grid${t === ticks0(chart) ? " base" : ""}`}
                      x1={PAD_L}
                      x2={chart.W - PAD_R}
                      y1={chart.y(t)}
                      y2={chart.y(t)}
                    />
                    <text className="axis" x={PAD_L - 8} y={chart.y(t) + 4} textAnchor="end">
                      {t}
                    </text>
                  </g>
                ))}
                <path d={chart.raw} className="trend-raw" />
                <path d={chart.smooth} className="trend-smooth" />
                {h && (
                  <>
                    <line
                      className="crosshair"
                      x1={chart.x(hover)}
                      x2={chart.x(hover)}
                      y1={PAD_T}
                      y2={H - PAD_B}
                    />
                    <circle className="dot" cx={chart.x(hover)} cy={chart.y(h.netWpm)} r={4.5} />
                  </>
                )}
              </svg>
              {h && (
                <div
                  className="chart-tip"
                  style={{
                    left: Math.min(chart.x(hover) + 12, chart.W - 170),
                    top: 6,
                  }}
                >
                  <strong>{h.netWpm} wpm</strong> · {h.accuracy}%
                  <span>
                    {h.lang === "custom" ? "your code" : `${h.lang} · ${h.division}`} ·{" "}
                    {new Date(h.ts).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
                  </span>
                </div>
              )}
            </div>

            <div className="trend-legend">
              <span className="trend-key raw">each run</span>
              <span className="trend-key smooth">rolling median of five</span>
            </div>

            <h4 className="trend-sub">First-try accuracy</h4>
            <div className="trend-plot" onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
              <svg className="trend-chart" width={chart.W} height={ACC_H} role="img" aria-label="Accuracy per run">
                {[chart.accMin, 100].map((t) => (
                  <g key={t}>
                    <line className="grid" x1={PAD_L} x2={chart.W - PAD_R} y1={chart.ay(t)} y2={chart.ay(t)} />
                    <text className="axis" x={PAD_L - 8} y={chart.ay(t) + 4} textAnchor="end">
                      {t}%
                    </text>
                  </g>
                ))}
                <path d={chart.acc} className="trend-acc" />
                {h && (
                  <>
                    <line className="crosshair" x1={chart.x(hover)} x2={chart.x(hover)} y1={2} y2={ACC_H - 2} />
                    <circle className="dot acc" cx={chart.x(hover)} cy={chart.ay(h.accuracy)} r={3.5} />
                  </>
                )}
              </svg>
            </div>
          </>
        ) : (
          <p className="empty-note">
            The chart starts after two finished runs{scope === "bucket" ? " in this pool" : ""}.
          </p>
        )}
      </div>
    </div>
  );
}
