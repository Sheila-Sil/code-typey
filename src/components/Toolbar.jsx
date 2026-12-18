import React, { useRef } from "react";
import { LANGUAGES, DIVISIONS } from "../data/index.js";

const MODES = [
  { id: "snippets", label: "snippets", hint: "contest patterns" },
  { id: "drill", label: "drill", hint: "your weak keys" },
];

/**
 * Language and division are short, fixed lists, so they are laid out flat:
 * one click, and you can see every option without opening anything. Topic
 * varies per pool and can run to a dozen entries, so it stays a select.
 *
 * Every control hands focus back to the typing surface once it has done its
 * job, otherwise the next thing you type goes nowhere. The topic select only
 * does so after a pointer interaction, so arrowing through it still works.
 */
export default function Toolbar({
  lang,
  division,
  mode,
  topic,
  topics = [],
  onLang,
  onDivision,
  onMode,
  onTopic,
  onCustom,
  onRefocus,
  customActive,
  poolSize,
  loading,
}) {
  const pointerRef = useRef(false);

  const act = (fn) => () => {
    fn();
    onRefocus?.();
  };

  const drilling = mode === "drill" && !customActive;

  return (
    <nav className="tt-bar" aria-label="Practice settings">
      <div className="opts" role="group" aria-label="Language">
        {LANGUAGES.map((l) => (
          <button
            key={l.id}
            className={`opt${lang === l.id ? " on" : ""}`}
            aria-pressed={lang === l.id}
            data-lang={l.id}
            onClick={act(() => onLang(l.id))}
          >
            {l.label}
          </button>
        ))}
      </div>

      <div className="opts" role="group" aria-label="Division">
        {DIVISIONS.map((d) => (
          <button
            key={d.id}
            className={`opt${division === d.id ? " on" : ""}`}
            aria-pressed={division === d.id}
            data-division={d.id}
            onClick={act(() => onDivision(d.id))}
          >
            {d.label}
          </button>
        ))}
      </div>

      <div className="opts topic-opt">
        <label className="topic">
          <span className="topic-key">topic</span>
          <select
            value={topics.includes(topic) ? topic : "all"}
            aria-label="Topic"
            disabled={drilling}
            onPointerDown={() => {
              pointerRef.current = true;
            }}
            onKeyDown={() => {
              pointerRef.current = false;
            }}
            onChange={(e) => {
              onTopic(e.target.value);
              if (pointerRef.current) onRefocus?.();
              pointerRef.current = false;
            }}
          >
            <option value="all">all</option>
            {topics.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <span className="tt-pool">{loading || drilling ? "" : `${poolSize} snippet${poolSize === 1 ? "" : "s"}`}</span>
      </div>

      <div className="opts modes" role="group" aria-label="Practice mode">
        {MODES.map((m) => (
          <button
            key={m.id}
            className={`opt tt-mode${mode === m.id && !customActive ? " on" : ""}`}
            aria-pressed={mode === m.id && !customActive}
            title={m.hint}
            onClick={act(() => onMode(m.id))}
          >
            {m.label}
          </button>
        ))}
        <button
          className={`opt tt-mode${customActive ? " on" : ""}`}
          aria-pressed={customActive}
          title="code you paste in"
          onClick={onCustom}
        >
          paste
        </button>
      </div>
    </nav>
  );
}
