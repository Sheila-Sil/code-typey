import React from "react";
import TrendChart from "./TrendChart.jsx";
import WpmChart from "./WpmChart.jsx";
import ConfusionPanel from "./ConfusionPanel.jsx";
import WeakKeys from "./WeakKeys.jsx";
import BigramPanel from "./BigramPanel.jsx";
import SessionLog from "./SessionLog.jsx";
import ResetButton from "./ResetButton.jsx";

const TABS = [
  { id: "progress", label: "Progress" },
  { id: "keys", label: "Mistakes" },
  { id: "pace", label: "Pace" },
  { id: "history", label: "Ledger" },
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
    <section className="tt-analysis" aria-labelledby="report-heading">
      <header className="tt-analysis-head">
        <h2 id="report-heading" className="section-title">
          The report
        </h2>
        {summary && <p className="tt-analysis-summary">{summary}</p>}
      </header>

      <div className="tt-tabs" role="tablist" aria-label="Report sections">
        {TABS.map((t, i) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            className={`tt-tab${tab === t.id ? " on" : ""}`}
            onClick={() => onTab(t.id)}
          >
            <span className="tt-tab-num">{String(i + 1).padStart(2, "0")}</span>
            {t.label}
          </button>
        ))}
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
              <span>Clears runs, bests and weak-key statistics stored on this device.</span>
              <ResetButton onReset={onReset} />
            </div>
          </>
        )}
      </div>
    </section>
  );
}
