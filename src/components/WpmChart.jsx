import React, { useMemo, useState } from "react";
import { useWidth } from "../hooks/useWidth.js";

const H = 150;
const PAD_L = 34;
const PAD_R = 12;
const PAD_T = 10;
const PAD_B = 22;

/**
 * Rolling WPM across the last completed attempt. A four-second window means a
 * stall shows up as a visible dip instead of disappearing into the average.
 */
export default function WpmChart({ series }) {
  const [wrapRef, width] = useWidth(480);
  const [hover, setHover] = useState(null);

  const chart = useMemo(() => {
    if (series.length < 2) return null;
    const W = Math.max(220, width);
    const max = Math.max(20, ...series.map((p) => p.wpm));
    const top = Math.ceil(max / 20) * 20;
    const span = series[series.length - 1].t || 1;
    const x = (t) => PAD_L + (t / span) * (W - PAD_L - PAD_R);
    const y = (v) => PAD_T + (1 - v / top) * (H - PAD_T - PAD_B);
    const line = series.map((p, i) => `${i ? "L" : "M"}${x(p.t).toFixed(1)},${y(p.wpm).toFixed(1)}`).join(" ");
    const area = `${line} L${x(span)},${y(0)} L${x(0)},${y(0)} Z`;
    return { W, x, y, top, line, area, span, peak: max };
  }, [series, width]);

  const onMove = (e) => {
    if (!chart) return;
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
    let best = 0;
    series.forEach((p, i) => {
      if (Math.abs(chart.x(p.t) - px) < Math.abs(chart.x(series[best].t) - px)) best = i;
    });
    setHover(best);
  };
  const h = hover != null && chart ? series[hover] : null;

  return (
    <div className="tt-card">
      <h3>Last run, second by second</h3>
      <div ref={wrapRef}>
        {chart ? (
          <div className="trend-plot" onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
            <svg className="wpm-chart" width={chart.W} height={H} role="img" aria-label="Words per minute over the last attempt">
              {[0, chart.top / 2, chart.top].map((t) => (
                <g key={t}>
                  <line className={`grid${t === 0 ? " base" : ""}`} x1={PAD_L} x2={chart.W - PAD_R} y1={chart.y(t)} y2={chart.y(t)} />
                  <text className="axis" x={PAD_L - 8} y={chart.y(t) + 4} textAnchor="end">
                    {t}
                  </text>
                </g>
              ))}
              <text className="axis" x={PAD_L} y={H - 4}>
                0 s
              </text>
              <text className="axis" x={chart.W - PAD_R} y={H - 4} textAnchor="end">
                {Math.round(chart.span / 1000)} s
              </text>
              <path d={chart.area} className="wpm-area" />
              <path d={chart.line} className="wpm-line" />
              {h && (
                <>
                  <line className="crosshair" x1={chart.x(h.t)} x2={chart.x(h.t)} y1={PAD_T} y2={H - PAD_B} />
                  <circle className="dot" cx={chart.x(h.t)} cy={chart.y(h.wpm)} r={4.5} />
                </>
              )}
            </svg>
            {h && (
              <div className="chart-tip" style={{ left: Math.min(chart.x(h.t) + 12, chart.W - 130), top: 4 }}>
                <strong>{h.wpm} wpm</strong>
                <span>at {(h.t / 1000).toFixed(1)} s</span>
              </div>
            )}
          </div>
        ) : (
          <p className="empty-note">Finish a run to see where it sped up and where it stalled.</p>
        )}
      </div>
    </div>
  );
}
