import React, { useRef } from "react";
import { LANGUAGES, DIVISIONS } from "../data/index.js";

const MODES = [
  { id: "snippets", label: "Snippets", hint: "contest patterns" },
  { id: "drill", label: "Drill", hint: "your weak keys" },
];

/**
 * The setup, written as a sentence: "Practise c++ at bronze, all topics."
 * Three selects read as one clause, so you can see what you're training at a
 * glance without scanning a row of labelled boxes.
 *
 * Every control hands focus back to the typing surface once it has done its
 * job, otherwise clicking "next" leaves focus on the button and the next
 * thing you type goes nowhere. Selects are the exception: a keyboard user
 * arrowing through options would be yanked out mid-choice, so focus only
 * returns when the interaction started with a pointer.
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
  onNext,
  onRetry,
  onCustom,
  onRefocus,
  customActive,
  poolSize,
  loading,
}) {
  const pointerRef = useRef(false);

  const selectProps = {
    onPointerDown: () => {
      pointerRef.current = true;
    },
    onKeyDown: () => {
      pointerRef.current = false;
    },
  };

  const afterSelect = () => {
    if (pointerRef.current) onRefocus?.();
    pointerRef.current = false;
  };

  const act = (fn) => () => {
    fn();
    onRefocus?.();
  };

  const drilling = mode === "drill" && !customActive;

  return (
    <div className="tt-bar">
      <div className="tt-setup">
        <span className="tt-setup-word">Practise</span>
        <label className="pick">
          <span className="pick-label" aria-hidden="true">
            {LANGUAGES.find((l) => l.id === lang)?.label}
          </span>
          <select
            {...selectProps}
            className="tt-select"
            value={lang}
            aria-label="Language"
            onChange={(e) => {
              onLang(e.target.value);
              afterSelect();
            }}
          >
            {LANGUAGES.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
        </label>
        <span className="tt-setup-word">at</span>
        <label className="pick">
          <span className="pick-label" aria-hidden="true">
            {division}
          </span>
          <select
            {...selectProps}
            className="tt-select"
            value={division}
            aria-label="Division"
            onChange={(e) => {
              onDivision(e.target.value);
              afterSelect();
            }}
          >
            {DIVISIONS.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>
        </label>
        <span className="tt-setup-word">on</span>
        <label className={`pick${drilling ? " off" : ""}`}>
          <span className="pick-label" aria-hidden="true">
            {drilling ? "your weak keys" : topics.includes(topic) ? topic : "all topics"}
          </span>
          <select
            {...selectProps}
            value={topics.includes(topic) ? topic : "all"}
            aria-label="Topic"
            className="tt-select tt-select-topic"
            disabled={mode === "drill"}
            onChange={(e) => {
              onTopic(e.target.value);
              afterSelect();
            }}
          >
            <option value="all">all topics</option>
            {topics.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <span className="tt-pool">
          {loading ? "loading…" : `${poolSize} snippet${poolSize === 1 ? "" : "s"}`}
        </span>
      </div>

      <div className="tt-bar-right">
        <span className="tt-modes" role="group" aria-label="Practice mode">
          {MODES.map((m) => (
            <button
              key={m.id}
              className={`tt-mode${mode === m.id && !customActive ? " on" : ""}`}
              aria-pressed={mode === m.id && !customActive}
              title={m.hint}
              onClick={act(() => onMode(m.id))}
            >
              {m.label}
            </button>
          ))}
          <button
            className={`tt-mode${customActive ? " on" : ""}`}
            aria-pressed={customActive}
            title="code you paste in"
            onClick={onCustom}
          >
            Your code
          </button>
        </span>

        <span className="tt-actions">
          <button className="tt-btn" onClick={act(onNext)}>
            Next
          </button>
          <button className="tt-btn ghost" onClick={act(onRetry)}>
            Retry <kbd>esc</kbd>
          </button>
        </span>
      </div>
    </div>
  );
}
