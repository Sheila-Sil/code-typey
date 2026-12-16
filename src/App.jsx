import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { loadPool, CORPUS_SIZE, LANGUAGES, poolSize as manifestPoolSize } from "./data/index.js";
import { pickSnippet } from "./engine/select.js";
import { useTypingSession } from "./engine/useTypingSession.js";
import {
  mergeCharStats,
  mergeBigrams,
  mergeConfusions,
  topConfusions,
  wpmSeries,
} from "./engine/stats.js";
import { displayChar } from "./engine/lesson.js";
import { difficultyScore, targetDifficulty } from "./engine/difficulty.js";
import { buildDrill } from "./engine/drills.js";
import { readUrlState, writeUrlState, readSharedRun, shareUrl } from "./engine/urlState.js";
import {
  loadProfile,
  saveProfile,
  clearProfile,
  pushHistory,
  pushRecent,
  updateBest,
  bucketKey,
} from "./engine/storage.js";

import Toolbar from "./components/Toolbar.jsx";
import TypingZone from "./components/TypingZone.jsx";
import StatsStrip from "./components/StatsStrip.jsx";
import Analysis from "./components/Analysis.jsx";
import Keyboard from "./components/Keyboard.jsx";
import CustomTextDialog from "./components/CustomTextDialog.jsx";

const CUSTOM = { id: "custom", topic: "custom", title: "your own code" };

export default function App() {
  const [profile, setProfile] = useState(loadProfile);

  // A shared link should show what it promises, so the URL beats saved settings.
  const initial = useMemo(() => readUrlState(profile.settings), []); // eslint-disable-line react-hooks/exhaustive-deps

  const [lang, setLang] = useState(initial.lang);
  const [division, setDivision] = useState(initial.division);
  const [mode, setMode] = useState(initial.mode);
  const [theme, setTheme] = useState(profile.settings.theme);
  const [layout, setLayout] = useState(profile.settings.layout || "qwerty");
  const [syntax, setSyntax] = useState(profile.settings.syntax !== false);
  const [topic, setTopic] = useState(initial.topic);

  const [pool, setPool] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const [snippet, setSnippet] = useState(null);
  const [drill, setDrill] = useState(null);
  const [customText, setCustomText] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const [series, setSeries] = useState([]);
  const [trendScope, setTrendScope] = useState("bucket");
  const [heatMode, setHeatMode] = useState(profile.settings.heatMode || "misses");
  const [showKeyboard, setShowKeyboard] = useState(profile.settings.keyboard !== false);
  const [lastPress, setLastPress] = useState(null);
  const [analysisTab, setAnalysisTab] = useState(profile.settings.analysisTab || "progress");
  const [sharedRun] = useState(readSharedRun);
  const [lastRun, setLastRun] = useState(null);
  const [copied, setCopied] = useState(false);

  // Bumped whenever a control finishes, to hand focus back to the typing input.
  const [focusToken, setFocusToken] = useState(0);
  const refocus = useCallback(() => setFocusToken((t) => t + 1), []);

  // Selection reads the profile, but re-picking whenever the profile changes
  // would swap the lesson out from under the user mid-run.
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const topicRef = useRef(topic);
  topicRef.current = topic;

  /* ------------------------- snippet + drill choice ------------------------ */

  const choose = useCallback((availablePool, { exclude = null } = {}) => {
    const p = profileRef.current;
    return pickSnippet(availablePool, {
      charStats: p.charStats,
      recent: p.recent,
      lang: availablePool[0]?.lang,
      division: availablePool[0]?.division,
      target: targetDifficulty(p.history),
      exclude,
    });
  }, []);

  const makeDrill = useCallback((forLang) => {
    const p = profileRef.current;
    return buildDrill({ lang: forLang, charStats: p.charStats, bigrams: p.bigrams });
  }, []);

  /* A topic filter narrows the pool; one that matches nothing is ignored. */
  const filterPool = useCallback((fullPool, wanted) => {
    if (wanted === "all") return fullPool;
    const narrowed = fullPool.filter((s) => s.topic === wanted);
    return narrowed.length ? narrowed : fullPool;
  }, []);

  const topics = useMemo(
    () => [...new Set(pool.map((s) => s.topic))].sort((a, b) => a.localeCompare(b)),
    [pool]
  );

  /* The corpus arrives per language as its own chunk. */
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);

    loadPool(lang, division)
      .then((loaded) => {
        if (cancelled) return;
        setPool(loaded);
        setLoading(false);
        let wanted = topicRef.current;
        if (wanted !== "all" && !loaded.some((s) => s.topic === wanted)) {
          wanted = "all";
          setTopic("all");
        }
        setSnippet(choose(filterPool(loaded, wanted)));
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(err);
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [lang, division, choose, filterPool]);

  /* Drills are generated locally, so they need no pool at all. */
  useEffect(() => {
    if (mode === "drill" && !drill) setDrill(makeDrill(lang));
  }, [mode, drill, lang, makeDrill]);

  /* Overscroll and the area behind the page should be the same paper. */
  useEffect(() => {
    document.documentElement.style.backgroundColor = theme === "dark" ? "#18110c" : "#f2ead9";
  }, [theme]);

  useEffect(() => {
    writeUrlState({ lang, division, mode, topic });
  }, [lang, division, mode, topic]);

  const nextLesson = useCallback(() => {
    setCustomText(null);
    setCopied(false);
    if (mode === "drill") {
      setDrill(makeDrill(lang));
    } else if (pool.length) {
      setSnippet(choose(filterPool(pool, topic), { exclude: snippet?.id }));
    }
  }, [mode, makeDrill, lang, pool, choose, snippet, topic, filterPool]);

  /* --------------------------- the active lesson --------------------------- */

  const isCustom = Boolean(customText);
  const isDrill = !isCustom && mode === "drill";

  const text = isCustom ? customText : isDrill ? drill?.text ?? "" : snippet?.code ?? "";

  const activeSnippet = useMemo(() => {
    if (isCustom) return { ...CUSTOM, difficulty: difficultyScore(customText) };
    if (isDrill) {
      return drill
        ? { id: "drill", topic: "drill", title: "weak-key drill", difficulty: difficultyScore(drill.text) }
        : null;
    }
    return snippet;
  }, [isCustom, isDrill, customText, drill, snippet]);

  const handleComplete = useCallback(
    ({ result, entries, text: lessonText, events, bigrams, confusions }) => {
      setSeries(wpmSeries(events));

      const run = {
        ts: Date.now(),
        lang: isCustom ? "custom" : lang,
        division: isCustom ? "custom" : isDrill ? "drill" : division,
        snippetId: activeSnippet?.id ?? "custom",
        difficulty: activeSnippet?.difficulty ?? difficultyScore(lessonText),
        netWpm: result.netWpm,
        rawWpm: result.rawWpm,
        accuracy: result.accuracy,
        backspaces: result.backspaces,
        ms: result.activeMs,
      };
      // Compared against the best as it stood *before* this run, so the result
      // panel can say by how much it moved.
      const counts = !isCustom && !isDrill && Boolean(activeSnippet);
      const prevBest = counts ? profileRef.current.best[bucketKey(lang, division)] ?? null : null;
      const isBest =
        counts && run.accuracy >= 90 && (!prevBest || run.netWpm > prevBest.netWpm);
      setLastRun({ ...run, lang, division, counts, prevBest, isBest });
      setCopied(false);

      setProfile((prev) => {
        const next = {
          ...prev,
          charStats: mergeCharStats(prev.charStats, entries, lessonText),
          bigrams: mergeBigrams(prev.bigrams, bigrams),
          confusions: mergeConfusions(prev.confusions, confusions),
          history: pushHistory(prev.history, run),
          totals: {
            lessons: prev.totals.lessons + 1,
            keystrokes: prev.totals.keystrokes + result.keystrokes,
            activeMs: prev.totals.activeMs + result.activeMs,
          },
        };

        // Recency and personal bests belong to real snippets — a generated
        // drill has no id worth remembering and no leaderboard to top.
        if (!isCustom && !isDrill && activeSnippet) {
          next.recent = pushRecent(prev.recent, lang, division, activeSnippet.id);
          next.best = updateBest(prev.best, lang, division, run);
        }

        saveProfile(next);
        return next;
      });
    },
    [lang, division, activeSnippet, isCustom, isDrill]
  );

  const session = useTypingSession(text, handleComplete);

  /* Every keystroke goes through here so the keyboard can flash the key. */
  const pressCount = useRef(0);
  const handleChar = useCallback(
    (ch) => {
      if (session.status !== "done") {
        pressCount.current += 1;
        setLastPress({ ch, ok: ch === text[session.cursor], n: pressCount.current });
      }
      session.pressChar(ch);
    },
    [session.status, session.cursor, session.pressChar, text] // eslint-disable-line react-hooks/exhaustive-deps
  );

  /* ------------------------------- settings ------------------------------- */

  const persistSettings = useCallback((patch) => {
    setProfile((prev) => {
      const next = { ...prev, settings: { ...prev.settings, ...patch } };
      saveProfile(next);
      return next;
    });
  }, []);

  const handleLang = useCallback(
    (value) => {
      setLang(value);
      setTopic("all");
      setCustomText(null);
      setDrill(null);
      persistSettings({ lang: value });
    },
    [persistSettings]
  );

  const handleDivision = useCallback(
    (value) => {
      setDivision(value);
      setTopic("all");
      setCustomText(null);
      persistSettings({ division: value });
    },
    [persistSettings]
  );

  const handleMode = useCallback(
    (value) => {
      setMode(value);
      setCustomText(null);
      if (value === "drill") setDrill(makeDrill(lang));
      persistSettings({ mode: value });
    },
    [persistSettings, makeDrill, lang]
  );

  const handleTopic = useCallback(
    (value) => {
      setTopic(value);
      setCustomText(null);
      if (mode !== "drill" && pool.length) setSnippet(choose(filterPool(pool, value)));
    },
    [mode, pool, choose, filterPool]
  );

  const toggleSyntax = useCallback(() => {
    setSyntax((on) => {
      persistSettings({ syntax: !on });
      return !on;
    });
    refocus();
  }, [persistSettings, refocus]);

  const handleLayout = useCallback(
    (value) => {
      setLayout(value);
      persistSettings({ layout: value });
    },
    [persistSettings]
  );

  const toggleTheme = useCallback(() => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    persistSettings({ theme: next });
    refocus();
  }, [theme, persistSettings, refocus]);

  const handleReset = useCallback(() => {
    const fresh = {
      ...clearProfile(),
      settings: { theme, lang, division, layout, mode, syntax, heatMode, keyboard: showKeyboard },
    };
    setProfile(fresh);
    saveProfile(fresh);
    setSeries([]);
    setLastRun(null);
  }, [theme, lang, division, layout, mode, syntax, heatMode, showKeyboard]);

  const handleUseCustom = useCallback(
    (value) => {
      setCustomText(value);
      setDialogOpen(false);
      refocus();
    },
    [refocus]
  );

  const closeDialog = useCallback(() => {
    setDialogOpen(false);
    refocus();
  }, [refocus]);

  const handleShare = useCallback(async () => {
    if (!lastRun) return;
    const url = shareUrl(lastRun);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      // Clipboard is blocked outside a secure context — put the link where it
      // can at least be copied by hand.
      window.prompt("Copy this link", url);
    }
  }, [lastRun]);

  /* ------------------------------ shortcuts ------------------------------ */

  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (dialogOpen) return;

      if (e.key === "Escape") {
        e.preventDefault();
        session.restart();
        refocus();
        return;
      }
      if (e.key === "Enter" && session.status === "done") {
        e.preventDefault();
        nextLesson();
        refocus();
        return;
      }

      // Focus having escaped the typing input is the usual reason a run stalls
      // — clicking or tabbing away is exactly what causes the idle pause in the
      // first place. Rather than leaving keystrokes going nowhere, take them.
      const el = document.activeElement;
      const tag = el?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el?.isContentEditable) return;
      // Space and Enter belong to a focused button; everything else does not.
      if (tag === "BUTTON" && (e.key === " " || e.key === "Enter")) return;

      if (e.key === "Backspace") {
        e.preventDefault();
        refocus();
        session.pressBackspace();
      } else if (e.key === "Enter") {
        e.preventDefault();
        refocus();
        handleChar("\n");
      } else if (e.key.length === 1) {
        e.preventDefault();
        refocus();
        handleChar(e.key);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    session.status,
    session.restart,
    handleChar,
    session.pressBackspace,
    nextLesson,
    dialogOpen,
    refocus,
  ]);

  const chooseHeatMode = useCallback(
    (value) => {
      setHeatMode(value);
      persistSettings({ heatMode: value });
    },
    [persistSettings]
  );

  const toggleKeyboard = useCallback(() => {
    setShowKeyboard((on) => {
      persistSettings({ keyboard: !on });
      return !on;
    });
    refocus();
  }, [persistSettings, refocus]);

  const chooseTab = useCallback(
    (id) => {
      setAnalysisTab(id);
      persistSettings({ analysisTab: id });
      refocus();
    },
    [persistSettings, refocus]
  );

  const best = profile.best[bucketKey(lang, division)];

  const analysisSummary = useMemo(() => {
    const parts = [];
    if (profile.totals.lessons)
      parts.push(`${profile.totals.lessons} run${profile.totals.lessons === 1 ? "" : "s"} so far`);
    if (best) parts.push(`best here ${best.netWpm} wpm`);
    const worst = topConfusions(profile.confusions, { limit: 1, minCount: 2 })[0];
    if (worst) parts.push(`most common slip ${displayChar(worst.expected)} for ${displayChar(worst.typed)}`);
    return parts.join("  ·  ");
  }, [profile.totals.lessons, profile.confusions, best]);
  const shownPoolSize = loading
    ? manifestPoolSize(lang, division)
    : filterPool(pool, topic).length;

  const running = session.status === "running" && !session.paused;
  const nextChar = session.status !== "done" && text ? text[session.cursor] : null;
  const poolLabel = isCustom ? "your code" : isDrill ? `drill · ${lang}` : `${langLabel(lang)} · ${division}`;

  return (
    <div className="tt-root" data-theme={theme} data-running={running ? "true" : undefined}>
      <div className="tt-page">
        <header className="tt-head">
          <div className="tt-masthead">
            <h1>
              CodeTypey
            </h1>
            <p className="tt-standfirst">
              Typing practice for contest code: the brackets, arrows and semicolons that cost
              you time on the clock.
            </p>
          </div>
          <div className="tt-dateline">
            <span>
              {CORPUS_SIZE} patterns · {LANGUAGES.length} languages · four divisions
            </span>
            <span className="tt-dateline-pool">{poolLabel}</span>
            <span className="tt-titlebar-actions">
              <button
                className="tt-syntax tt-link"
                onClick={toggleSyntax}
                aria-pressed={syntax}
                aria-label="Toggle syntax colouring"
              >
                Syntax colour <b>{syntax ? "on" : "off"}</b>
              </button>
              <button
                className="tt-link"
                onClick={toggleKeyboard}
                aria-pressed={showKeyboard}
                aria-label="Toggle keyboard"
              >
                Keyboard <b>{showKeyboard ? "on" : "off"}</b>
              </button>
              <button className="tt-theme tt-link" onClick={toggleTheme} aria-label="Toggle colour theme">
                {theme === "dark" ? "Light" : "Dark"} paper
              </button>
            </span>
          </div>
        </header>

        {sharedRun && (
          <div className="tt-shared">
            Someone sent you a run: <strong>{sharedRun.netWpm} wpm</strong> at {sharedRun.accuracy}%
            accuracy on {langLabel(sharedRun.lang)} · {sharedRun.division}. See if you can beat it.
          </div>
        )}

        <Toolbar
          lang={lang}
          division={division}
          mode={mode}
          topic={topic}
          topics={topics}
          poolSize={shownPoolSize}
          loading={loading}
          customActive={isCustom}
          onLang={handleLang}
          onDivision={handleDivision}
          onMode={handleMode}
          onTopic={handleTopic}
          onNext={nextLesson}
          onRetry={session.restart}
          onCustom={() => setDialogOpen(true)}
          onRefocus={refocus}
        />

        {loadError && (
          <div className="tt-error">
            Couldn’t load the {langLabel(lang)} snippets.
            <button className="tt-btn ghost" onClick={() => handleLang(lang)}>
              Try again
            </button>
          </div>
        )}

        <main className="tt-main">
          <div className="tt-stage">
            {text ? (
              <TypingZone
                text={text}
                entries={session.entries}
                autoMask={session.autoMask}
                cursor={session.cursor}
                status={session.status}
                paused={session.paused}
                progress={session.progress}
                live={session.live}
                snippet={activeSnippet}
                drill={isDrill ? drill : null}
                lang={lang}
                syntax={syntax}
                outcome={session.status === "done" ? lastRun : null}
                focusToken={focusToken}
                onChar={handleChar}
                onBackspace={session.pressBackspace}
                onRetry={() => {
                  session.restart();
                  refocus();
                }}
                onNext={() => {
                  nextLesson();
                  refocus();
                }}
                onShare={lastRun ? handleShare : null}
                copied={copied}
              />
            ) : (
              <div className="tt-zone tt-zone-empty">{loading ? "Loading…" : "No lesson"}</div>
            )}

            <StatsStrip
              live={session.live}
              elapsedMs={session.activeMs}
              paused={session.paused}
              best={best}
              total={session.total}
              typedCount={session.typedCount}
            />
          </div>

          {showKeyboard && (
            <Keyboard
              charStats={profile.charStats}
              bigrams={profile.bigrams}
              backspaces={session.backspaces}
              layout={layout}
              onLayout={handleLayout}
              mode={heatMode}
              onMode={chooseHeatMode}
              nextChar={nextChar}
              lastPress={lastPress}
              active={session.status === "running"}
              onRefocus={refocus}
            />
          )}

          <Analysis
            tab={analysisTab}
            onTab={chooseTab}
            summary={analysisSummary}
            profile={profile}
            series={series}
            lang={lang}
            division={division}
            layout={layout}
            trendScope={trendScope}
            onTrendScope={setTrendScope}
            onReset={handleReset}
          />
        </main>

        <footer className="tt-colophon">
          <p>
            <kbd>esc</kbd> restart · <kbd>⏎</kbd> next lesson when finished · indentation is filled in
            for you · the clock stops after three idle seconds
          </p>
          <p>Your profile lives in this browser only. Nothing is sent anywhere.</p>
        </footer>
      </div>

      <CustomTextDialog open={dialogOpen} onClose={closeDialog} onUse={handleUseCustom} />
    </div>
  );
}

function langLabel(id) {
  return LANGUAGES.find((l) => l.id === id)?.label ?? id;
}
