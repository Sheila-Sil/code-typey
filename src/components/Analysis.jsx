import React from "react";
import TrendChart from "./TrendChart.jsx";
import WpmChart from "./WpmChart.jsx";
import ConfusionPanel from "./ConfusionPanel.jsx";
import WeakKeys from "./WeakKeys.jsx";
import BigramPanel from "./BigramPanel.jsx";
import SessionLog from "./SessionLog.jsx";
import ResetButton from "./ResetButton.jsx";

const TABS = [
  { id: "progress", label: "progress" },
  { id: "keys", label: "mistakes" },
  { id: "pace", label: "pace" },
  { id: "history", label: "history" },
];

/**
 * The report: everything that isn't needed mid-run. It sits below the
 * keyboard, so it's out of sight while you type and one scroll away when you
 * want it. Four sections behind tabs keep each view to one question.
 */
export default function Analysis({
  tab,
  onTab,
  summary,
  profile,
  series,
  lang,
  division,
  layout,
  trendScope,
  onTrendScope,
  onReset,
}) {
  return (
    <section className="tt-analysis" aria-label="Statistics">
      <div className="tt-analysis-head">
        <div className="tt-tabs opts" role="tablist" aria-label="Statistics">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              className={`opt tt-tab${tab === t.id ? " on" : ""}`}
              onClick={() => onTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
        {summary && <p className="tt-analysis-summary">{summary}</p>}
      </div>

      <div className={`tt-tabpanel tab-${tab}`} role="tabpanel">
        {tab === "progress" && (
          <TrendChart
            history={profile.history}
            lang={lang}
            division={division}
            scope={trendScope}
            onScope={onTrendScope}
          />
        )}

        {tab === "keys" && (
          <>
            <ConfusionPanel confusions={profile.confusions} layout={layout} />
            <WeakKeys charStats={profile.charStats} />
          </>
        )}

        {tab === "pace" && (
          <>
            <WpmChart series={series} />
            <BigramPanel bigrams={profile.bigrams} />
          </>
        )}

        {tab === "history" && (
          <>
            <SessionLog history={profile.history} totals={profile.totals} />
            <div className="tt-danger-zone">
              <span>erases runs, bests and key statistics in this browser</span>
              <ResetButton onReset={onReset} />
            </div>
          </>
        )}
      </div>
    </section>
  );
}
