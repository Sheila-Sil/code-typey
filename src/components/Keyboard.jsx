import React, { useMemo, useState } from "react";
import { layoutRows, LAYOUTS } from "../data/layouts.js";
import { errorRate } from "../engine/stats.js";

/**
 * The keyboard: a heatmap of your profile and a guide to the next keystroke.
 *
 * Each keycap is split into halves. The upper half carries the shifted
 * character and the lower half the plain one, and each half is coloured on its
 * own. "You miss `:`" and "you miss `;`" are different problems (one is shift
 * timing), and a whole-key colour would hide which one you have.
 *
 * Three readings of the same profile:
 *   misses  smoothed first-try error rate
 *   speed   average time to reach the key from the one before it
 *   usage   how often you have actually typed it
 *
 * While a lesson runs, the next key is outlined. If it needs shift, the shift
 * key on the opposite hand is outlined too, which is how touch typists are
 * taught to do it.
 */

const MODES = [
  { id: "misses", label: "misses" },
  { id: "speed", label: "speed" },
  { id: "usage", label: "usage" },
];

const MIN_SPEED_SAMPLES = 3;

function keyName(ch) {
  if (ch === " ") return "space";
  if (ch === "\n") return "return";
  return ch;
}

/** Per-character metrics for every mode, computed once per profile change. */
function useMetrics(charStats, bigrams) {
  return useMemo(() => {
    const miss = {};
    const attempts = {};
    for (const [ch, stat] of Object.entries(charStats)) {
      miss[ch] = errorRate(stat);
      attempts[ch] = stat.attempts;
    }

    // A transition's time belongs to the key you arrive at.
    const acc = {};
    for (const [pair, v] of Object.entries(bigrams)) {
      const to = pair[1];
      if (to === undefined) continue;
      const a = acc[to] || (acc[to] = { n: 0, totalMs: 0 });
      a.n += v.n;
      a.totalMs += v.totalMs;
    }
    const speed = {};
    for (const [ch, a] of Object.entries(acc)) {
      if (a.n >= MIN_SPEED_SAMPLES) speed[ch] = { ms: a.totalMs / a.n, n: a.n };
    }

    const speeds = Object.values(speed).map((s) => s.ms);
    return {
      miss,
      attempts,
      speed,
      missPeak: Math.max(0.03, ...Object.values(miss)),
      usagePeak: Math.max(1, ...Object.values(attempts)),
      speedMin: speeds.length ? Math.min(...speeds) : 0,
      speedMax: speeds.length ? Math.max(...speeds) : 1,
    };
  }, [charStats, bigrams]);
}

/** 0..1 intensity for a single character under the current mode. */
function intensity(ch, mode, m) {
  if (ch === undefined) return 0;
  if (mode === "misses") {
    const r = m.miss[ch];
    return r ? r / m.missPeak : 0;
  }
  if (mode === "usage") {
    const n = m.attempts[ch];
    // Log scale, or the letter e drowns out every symbol on the board.
    return n ? Math.log1p(n) / Math.log1p(m.usagePeak) : 0;
  }
  const s = m.speed[ch];
  if (!s) return 0;
  const span = m.speedMax - m.speedMin;
  // The fastest key still gets a faint tint so "measured" reads differently
  // from "no data".
  return span > 0 ? 0.08 + 0.92 * ((s.ms - m.speedMin) / span) : 0.5;
}

function heat(t) {
  if (t <= 0) return undefined;
  const pct = Math.round(12 + t * 80);
  return `color-mix(in oklab, var(--heat) ${pct}%, var(--key))`;
}

function describe(ch, m) {
  if (ch === undefined) return null;
  const parts = [];
  const n = m.attempts[ch] || 0;
  if (!n) return "no data";
  parts.push(`${n.toLocaleString()} typed`);
  if (n) parts.push(`${Math.round((m.miss[ch] || 0) * 100)}% missed`);
  const s = m.speed[ch];
  if (s) parts.push(`${Math.round(s.ms)} ms`);
  return parts.join(" · ");
}

export default function Keyboard({
  charStats,
  bigrams,
  backspaces,
  layout,
  onLayout,
  mode,
  onMode,
  nextChar,
  lastPress,
  active,
  onRefocus,
}) {
  const rows = useMemo(() => layoutRows(layout), [layout]);
  const m = useMetrics(charStats, bigrams);
  const [hover, setHover] = useState(null);

  // Find the key the next character lives on, and which hand it belongs to.
  const target = useMemo(() => {
    if (nextChar == null) return null;
    if (nextChar === "\n") return { enter: true };
    let found = null;
    rows.forEach((keys, r) => {
      let x = 0;
      const total = keys.reduce((n, k) => n + (k.wide || 1), 0);
      keys.forEach((k, i) => {
        const w = k.wide || 1;
        if (k.u === nextChar || k.s === nextChar) {
          found = {
            r,
            i,
            shifted: k.s === nextChar && k.u !== nextChar,
            left: x + w / 2 < total / 2,
          };
        }
        x += w;
      });
    });
    return found;
  }, [nextChar, rows]);

  const hasData = Object.keys(charStats).length > 0;
  const empty =
    mode === "speed" ? Object.keys(m.speed).length === 0 : !hasData;

  const legend = useMemo(() => {
    if (mode === "misses") return { lo: "0%", hi: `${Math.round(m.missPeak * 100)}%` };
    if (mode === "usage") return { lo: "0", hi: m.usagePeak.toLocaleString() };
    return {
      lo: `${Math.round(m.speedMin)} ms`,
      hi: `${Math.round(m.speedMax)} ms`,
    };
  }, [mode, m]);

  const readout = hover
    ? hover.mod
      ? hover.mod
      : hover.chars.map((c) => `${keyName(c)}  ${describe(c, m)}`).join("    ")
    : empty
    ? mode === "speed"
      ? "no timing data yet"
      : "no data yet — finish a run"
    : "hover a key for detail";

  const pick = (fn) => () => {
    fn();
    onRefocus?.();
  };

  return (
    <section className="kbd-section" aria-label="Keyboard">
      <div className="kbd-head">
        <div className="opts" role="group" aria-label="Heatmap shows">
          {MODES.map((x) => (
            <button
              key={x.id}
              className={`opt seg-btn${mode === x.id ? " on" : ""}`}
              aria-pressed={mode === x.id}
              onClick={pick(() => onMode(x.id))}
            >
              {x.label}
            </button>
          ))}
        </div>
        <div className="opts" role="group" aria-label="Keyboard layout">
          {Object.values(LAYOUTS).map((l) => (
            <button
              key={l.id}
              className={`opt layout-opt${layout === l.id ? " on" : ""}`}
              aria-pressed={layout === l.id}
              onClick={pick(() => onLayout(l.id))}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>

      <div className={`kb${active ? " live" : ""}`} onMouseLeave={() => setHover(null)}>
        {rows.map((row, ri) => (
          <div className="kb-row" key={ri}>
            {row.map((k, ki) => {
              const flex = k.wide || 1;

              if (k.label && !k.u) {
                const isShift = k.label === "shift";
                const isLeftShift = isShift && ki === 0;
                const guided =
                  (k.enter && target?.enter) ||
                  (isShift && target?.shifted && (target.left ? !isLeftShift : isLeftShift));
                let bg;
                if (k.backspace && mode === "misses" && backspaces > 0) {
                  bg = heat(Math.min(1, backspaces / 24));
                }
                const flash = lastPress && k.enter && lastPress.ch === "\n" ? lastPress : null;
                return (
                  <div
                    key={ki}
                    className={`kb-key mod${guided ? " next" : ""}`}
                    style={{ flex, background: bg }}
                    onMouseEnter={() =>
                      setHover({
                        mod: k.backspace ? `backspace  ${backspaces} this run` : k.label,
                      })
                    }
                  >
                    <span className="kb-mod">{k.backspace ? "⌫" : k.enter ? "↵" : k.label}</span>
                    {flash && <i key={flash.n} className={`kb-flash${flash.ok ? "" : " bad"}`} />}
                  </div>
                );
              }

              const isSpace = k.u === " ";
              const tU = intensity(k.u, mode, m);
              const tS = k.s ? intensity(k.s, mode, m) : 0;
              const isNext = target && !target.enter && target.r === ri && target.i === ki;
              const flash =
                lastPress && (lastPress.ch === k.u || lastPress.ch === k.s) ? lastPress : null;
              const letter = /[a-z]/.test(k.u);
              const chars = letter ? [k.u] : k.s ? [k.u, k.s] : [k.u];
              const split = k.s && !letter;

              return (
                <div
                  key={ki}
                  className={`kb-key${isSpace ? " space" : ""}${isNext ? " next" : ""}${
                    tU > 0.6 ? " hot-u" : ""
                  }${(split ? tS : tU) > 0.6 ? " hot-s" : ""}`}
                  style={{
                    flex,
                    // Shifted and plain characters are coloured separately:
                    // missing ":" and missing ";" are different problems.
                    background: split
                      ? `linear-gradient(${heat(tS) || "var(--key)"} 50%, ${heat(tU) || "var(--key)"} 50%)`
                      : heat(Math.max(tU, tS)),
                  }}
                  data-heat={Math.round(Math.max(tU, tS) * 100)}
                  onMouseEnter={() => setHover({ chars })}
                >
                  {split && <span className="s">{k.s}</span>}
                  <span className="u">{isSpace ? "" : k.u}</span>
                  {flash && <i key={flash.n} className={`kb-flash${flash.ok ? "" : " bad"}`} />}
                </div>
              );
            })}
          </div>
        ))}
      </div>

      <div className="kbd-foot">
        <p className="kbd-readout">{readout}</p>
        {!empty && (
          <div className="kbd-legend" aria-hidden="true">
            <span>{legend.lo}</span>
            <span className="kbd-ramp" />
            <span>{legend.hi}</span>
          </div>
        )}
      </div>
    </section>
  );
}
