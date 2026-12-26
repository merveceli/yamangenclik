"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import GameShell from "@/components/games/GameShell";
import { createGameAudio } from "@/games/audio";
import type { Difficulty, GameResult, Word } from "@/games/types";
import { splitTargetAndDistractors } from "@/games/utils";
import {
  CATEGORY_SWITCH_SEC,
  GAME_DURATION_SEC,
  MAX_LIVES,
  MOLE_DIFFICULTY,
  getCategoryPrompt,
  getFriendlyShortCategory,
  inferUnitCategoryForWord,
  isTechnicalCategory,
  pickNextHole,
  pickNextMoleCandidate,
  type ActiveMole,
} from "./logic";
import "./KostebekYakalaGame.css";

interface KostebekYakalaGameProps {
  words: Word[];
  distractors?: Word[];
  targetLabel?: string;
  difficulty: Difficulty;
  onBack: () => void;
  onOtherGame: () => void;
}

interface HitEffect {
  key: number;
  holeIndex: number;
  kind: "correct" | "wrong";
  label: string;
}

function isValidImgUrl(url?: string | null): url is string {
  if (!url) return false;
  const trimmed = url.trim();
  return trimmed.startsWith("https://") || trimmed.startsWith("/");
}

export default function KostebekYakalaGame({
  words,
  distractors = [],
  targetLabel,
  difficulty,
  onBack,
  onOtherGame,
}: KostebekYakalaGameProps) {
  const audio = useMemo(() => createGameAudio(), []);
  const cfg = MOLE_DIFFICULTY[difficulty];
  const totalHoles = cfg.cols * cfg.rows;

  const [activeWords, setActiveWords] = useState<Word[]>(words);
  const [brokenImgUrls, setBrokenImgUrls] = useState<Set<string>>(() => new Set());

  // Enrich any word missing a unit (or tagged with technical "Ortak Havuz") from curriculum map
  const enrichedWords = useMemo(
    () =>
      activeWords.map((w) => {
        const inferred = inferUnitCategoryForWord(w);
        return inferred && inferred !== w.category ? { ...w, category: inferred } : w;
      }),
    [activeWords]
  );

  const enrichedDistractors = useMemo(
    () =>
      distractors.map((w) => {
        const inferred = inferUnitCategoryForWord(w);
        return inferred && inferred !== w.category ? { ...w, category: inferred } : w;
      }),
    [distractors]
  );

  // Only treat real, student-friendly unit names as selectable target categories
  const realCategories = useMemo(() => {
    const labels = new Map<string, { label: string; count: number }>();
    for (const w of enrichedWords) {
      const raw = (w.category ?? "").trim();
      if (!raw || isTechnicalCategory(raw)) continue;
      const key = raw.toLocaleLowerCase("tr-TR");
      const prev = labels.get(key);
      labels.set(key, { label: prev?.label ?? raw, count: (prev?.count ?? 0) + 1 });
    }
    return Array.from(labels.values())
      .filter((entry) => entry.count >= 2)
      .map((entry) => entry.label);
  }, [enrichedWords]);

  const safeTargetLabel =
    targetLabel && !isTechnicalCategory(targetLabel) ? targetLabel.trim() : null;

  const isLockedUnitMode = Boolean(safeTargetLabel) || realCategories.length <= 1;

  const [catIdx, setCatIdx] = useState(0);
  const [ruleAlert, setRuleAlert] = useState(false);
  const [wrongAlert, setWrongAlert] = useState<{ key: number; text: string } | null>(null);
  const [shakingHole, setShakingHole] = useState<{ idx: number; key: number } | null>(null);
  const [hitEffects, setHitEffects] = useState<HitEffect[]>([]);
  const [moles, setMoles] = useState<ActiveMole[]>([]);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(MAX_LIVES);
  const [streak, setStreak] = useState(0);
  const [wrongIds, setWrongIds] = useState<string[]>([]);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [paused, setPaused] = useState(false);
  const [result, setResult] = useState<GameResult | null>(null);
  const [feedbackAnim, setFeedbackAnim] = useState<"correct" | "wrong" | null>(null);
  const [feedbackKey, setFeedbackKey] = useState(0);

  const lastHoleRef = useRef<number | null>(null);
  const lastWordRef = useRef<string | null>(null);
  const spawnCountsRef = useRef<{ target: number; distractor: number }>({
    target: 0,
    distractor: 0,
  });
  const startTimeRef = useRef<number>(0);
  const finishedRef = useRef(false);
  const gameOverTimerRef = useRef<number | null>(null);
  const wrongAlertTimerRef = useRef<number | null>(null);
  const statsRef = useRef({
    correct: 0,
    wrong: 0,
    wrongIds: [] as string[],
    score: 0,
    lives: MAX_LIVES,
  });

  const targetCategory = isLockedUnitMode
    ? safeTargetLabel ?? realCategories[0] ?? ""
    : realCategories[catIdx % Math.max(1, realCategories.length)] ?? "";

  // Split pool strictly into Target (selected unit) vs Distractor (other units)
  const {
    targets: targetPool,
    distractors: distractorPool,
    usedFallbackMeaning,
  } = useMemo(
    () =>
      splitTargetAndDistractors(
        enrichedWords,
        enrichedDistractors,
        targetCategory || null
      ),
    [enrichedWords, enrichedDistractors, targetCategory]
  );

  // Keep spawn counter balanced when switching rotating unit category
  useEffect(() => {
    spawnCountsRef.current = { target: 0, distractor: 0 };
  }, [targetCategory]);

  // Initialize start timestamp on mount & clean up pending timers on unmount
  useEffect(() => {
    startTimeRef.current = Date.now();
    return () => {
      if (gameOverTimerRef.current !== null) {
        window.clearTimeout(gameOverTimerRef.current);
      }
      if (wrongAlertTimerRef.current !== null) {
        window.clearTimeout(wrongAlertTimerRef.current);
      }
    };
  }, []);

  const finishGame = useCallback(
    (c: number, w: number, wIds: string[], s: number) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      audio.sfx("finish");
      setResult({
        correct: c,
        wrong: w,
        wrongItemIds: Array.from(new Set(wIds)),
        score: s,
        durationMs: startTimeRef.current ? Date.now() - startTimeRef.current : 0,
      });
    },
    [audio]
  );

  // 1-second timer + 20-second category rotation (only when multiple real units exist)
  useEffect(() => {
    if (paused || result) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => {
        const next = prev + 1;
        if (next >= GAME_DURATION_SEC) {
          const st = statsRef.current;
          finishGame(st.correct, st.wrong, st.wrongIds, st.score);
          return GAME_DURATION_SEC;
        }
        if (
          !isLockedUnitMode &&
          next > 0 &&
          next % CATEGORY_SWITCH_SEC === 0 &&
          realCategories.length > 1
        ) {
          setCatIdx((c) => c + 1);
          setRuleAlert(true);
          window.setTimeout(() => setRuleAlert(false), 2200);
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [paused, result, isLockedUnitMode, realCategories.length, finishGame]);

  // Mole spawner & expiry loop (~50% target, ~50% distractor, balanced)
  useEffect(() => {
    if (paused || result) return;
    const spawnTick = () => {
      if (finishedRef.current) return;
      const now = Date.now();
      setMoles((prev) => {
        const active = prev.filter((m) => m.expiresAt > now);
        if (active.length >= cfg.maxActive) return active;

        const occupied = new Set(active.map((m) => m.holeIndex));
        const hole = pickNextHole(totalHoles, occupied, lastHoleRef.current);
        if (hole === null) return active;

        const activeWordIds = new Set(active.map((m) => m.word.id));
        const candidate = pickNextMoleCandidate(
          targetPool,
          distractorPool,
          lastWordRef.current,
          0.5,
          {
            targetSpawned: spawnCountsRef.current.target,
            distractorSpawned: spawnCountsRef.current.distractor,
            activeWordIds,
          }
        );
        if (!candidate) return active;

        if (candidate.isTarget) {
          spawnCountsRef.current.target += 1;
        } else {
          spawnCountsRef.current.distractor += 1;
        }
        lastHoleRef.current = hole;
        lastWordRef.current = candidate.word.id;

        return [
          ...active,
          {
            holeIndex: hole,
            word: candidate.word,
            isTarget: candidate.isTarget,
            spawnedAt: now,
            expiresAt: now + cfg.stayMs,
            caught: false,
          },
        ];
      });
    };

    // Immediate first mole so the meadow feels alive right away
    spawnTick();
    const id = window.setInterval(spawnTick, 360);
    return () => window.clearInterval(id);
  }, [paused, result, cfg.maxActive, cfg.stayMs, totalHoles, targetPool, distractorPool]);

  // Clean up finished hit effects
  useEffect(() => {
    if (hitEffects.length === 0) return;
    const timer = window.setTimeout(() => {
      const now = Date.now();
      setHitEffects((prev) => prev.filter((fx) => now - fx.key < 720));
    }, 760);
    return () => window.clearTimeout(timer);
  }, [hitEffects]);

  const handleTapHole = useCallback(
    (holeIndex: number) => {
      if (paused || result || finishedRef.current) return;
      const mole = moles.find((m) => m.holeIndex === holeIndex && !m.caught);
      if (!mole) return;

      const isHitCorrect = mole.isTarget;
      const now = Date.now();

      setMoles((prev) =>
        prev.map((m) =>
          m.holeIndex === holeIndex
            ? {
                ...m,
                caught: true,
                tapResult: isHitCorrect ? "correct" : "wrong",
                expiresAt: now + (isHitCorrect ? 340 : 440),
              }
            : m
        )
      );

      if (isHitCorrect) {
        audio.sfx("correct");
        const nextStreak = streak + 1;
        const mult = nextStreak >= 3 ? 2 : 1;
        const nextScore = statsRef.current.score + 100 * mult;
        const nextCorrect = statsRef.current.correct + 1;
        statsRef.current.score = nextScore;
        statsRef.current.correct = nextCorrect;

        setStreak(nextStreak);
        setScore(nextScore);
        setFeedbackAnim("correct");
        setFeedbackKey((k) => k + 1);
        setWrongAlert(null);
        setHitEffects((prev) => [
          ...prev,
          {
            key: now,
            holeIndex,
            kind: "correct",
            label: nextStreak >= 3 ? "+10 · 2x" : "+10",
          },
        ]);
      } else {
        audio.sfx("wrong");
        const nextScore = Math.max(0, statsRef.current.score - 50);
        const nextWrong = statsRef.current.wrong + 1;
        const nextWrongIds = [...statsRef.current.wrongIds, mole.word.id];
        const nextLives = Math.max(0, statsRef.current.lives - 1);

        statsRef.current.score = nextScore;
        statsRef.current.wrong = nextWrong;
        statsRef.current.wrongIds = nextWrongIds;
        statsRef.current.lives = nextLives;

        setStreak(0);
        setScore(nextScore);
        setWrongIds(nextWrongIds);
        setLives(nextLives);
        setFeedbackAnim("wrong");
        setFeedbackKey((k) => k + 1);
        setShakingHole({ idx: holeIndex, key: now });

        const shortUnit = getFriendlyShortCategory(mole.word.category);
        const alertText = usedFallbackMeaning
          ? `"${mole.word.en}" hedef grupta değil.`
          : shortUnit && shortUnit !== getFriendlyShortCategory(targetCategory)
            ? `"${mole.word.en}" ${shortUnit} ünitesinden.`
            : `"${mole.word.en}" başka üniteden.`;

        setWrongAlert({ key: now, text: `Yanlış! ${alertText}` });
        if (wrongAlertTimerRef.current !== null) {
          window.clearTimeout(wrongAlertTimerRef.current);
        }
        wrongAlertTimerRef.current = window.setTimeout(() => {
          setWrongAlert((cur) => (cur?.key === now ? null : cur));
        }, 2000);

        setHitEffects((prev) => [
          ...prev,
          {
            key: now,
            holeIndex,
            kind: "wrong",
            label: "-1 ♥",
          },
        ]);

        if (nextLives <= 0) {
          if (gameOverTimerRef.current !== null) {
            window.clearTimeout(gameOverTimerRef.current);
          }
          gameOverTimerRef.current = window.setTimeout(() => {
            const st = statsRef.current;
            finishGame(st.correct, st.wrong, st.wrongIds, st.score);
          }, 460);
        }
      }
    },
    [paused, result, moles, audio, streak, usedFallbackMeaning, targetCategory, finishGame]
  );

  // Silent keyboard 1-9 support for desktop accessibility (no visible numbers on holes)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (paused || result) return;
      const num = Number(e.key);
      if (num >= 1 && num <= 9 && num <= totalHoles) {
        e.preventDefault();
        handleTapHole(num - 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [paused, result, totalHoles, handleTapHole]);

  const resetGame = (customWords: Word[]) => {
    if (gameOverTimerRef.current !== null) {
      window.clearTimeout(gameOverTimerRef.current);
      gameOverTimerRef.current = null;
    }
    if (wrongAlertTimerRef.current !== null) {
      window.clearTimeout(wrongAlertTimerRef.current);
      wrongAlertTimerRef.current = null;
    }
    finishedRef.current = false;
    statsRef.current = {
      correct: 0,
      wrong: 0,
      wrongIds: [],
      score: 0,
      lives: MAX_LIVES,
    };
    spawnCountsRef.current = { target: 0, distractor: 0 };
    lastHoleRef.current = null;
    lastWordRef.current = null;
    startTimeRef.current = Date.now();

    setActiveWords(customWords.length >= 2 ? customWords : words);
    setCatIdx(0);
    setRuleAlert(false);
    setWrongAlert(null);
    setShakingHole(null);
    setHitEffects([]);
    setMoles([]);
    setScore(0);
    setLives(MAX_LIVES);
    setStreak(0);
    setWrongIds([]);
    setElapsedSec(0);
    setPaused(false);
    setResult(null);
    setFeedbackAnim(null);
  };

  const targetKicker = targetCategory
    ? "Sadece bu üniteye ait kelimelere dokun"
    : "Doğru kelimelere dokun, yanlışlardan kaçın";

  return (
    <GameShell
      title="Köstebek Yakala"
      variant="meadow"
      score={score}
      lives={lives}
      maxLives={MAX_LIVES}
      progressPct={Math.round(
        ((GAME_DURATION_SEC - elapsedSec) / Math.max(1, GAME_DURATION_SEC)) * 100
      )}
      combo={streak}
      xpBurst={null}
      feedbackAnim={feedbackAnim}
      feedbackKey={feedbackKey}
      elapsedSec={Math.max(0, GAME_DURATION_SEC - elapsedSec)}
      paused={paused}
      onTogglePause={() => setPaused((p) => !p)}
      onBack={onBack}
      howToPlaySteps={[
        "Üstteki ahşap tabelada yazan hedef üniteyi oku.",
        "Deliklerden çıkan köstebeklerin tuttuğu kelimelerden sadece hedef üniteye ait olanlara dokun.",
        "Diğer ünitelerden gelen çeldirici kelimelere dokunursan 1 can kaybedersin!",
      ]}
      result={result}
      onReplay={() => resetGame(words)}
      onReplayWrong={() => {
        const wrongWords = [...words, ...distractors].filter((w) =>
          (result?.wrongItemIds ?? wrongIds).includes(w.id)
        );
        resetGame(wrongWords.length >= 2 ? wrongWords : words);
      }}
      onOtherGame={onOtherGame}
    >
      <div className="ky-root">
        <section className="ky-scene" aria-label="Köstebek Yakala çayır oyun alanı">
          {/* Arka plan güneş, bulutlar, tepeler ve küçük papatyalar */}
          <div className="ky-sky-decor" aria-hidden="true">
            <span className="ky-sun" />
            <span className="ky-cloud ky-cloud--left" />
            <span className="ky-cloud ky-cloud--mid" />
            <span className="ky-hill ky-hill--back-left" />
            <span className="ky-hill ky-hill--back-right" />
            <span className="ky-flower ky-flower--1" />
            <span className="ky-flower ky-flower--2" />
            <span className="ky-flower ky-flower--3" />
            <span className="ky-flower ky-flower--4" />
          </div>

          {/* Üst Krem/Ahşap Hedef Tabelası */}
          <div className="ky-target-banner">
            <div className="ky-target-copy">
              <div className="ky-target-kicker">{targetKicker}</div>
              <h2 className="ky-target-title">{getCategoryPrompt(targetCategory)}</h2>
            </div>

            {(ruleAlert || wrongAlert) && (
              <div className="ky-banner-alerts">
                {ruleAlert && (
                  <span className="ky-rule-alert" role="status">
                    Ünite değişti!
                  </span>
                )}
                {wrongAlert && (
                  <span key={wrongAlert.key} role="status" className="ky-wrong-alert">
                    {wrongAlert.text}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* 3x3 Sıcak Çayır Yuvaları */}
          <div
            className="ky-grid"
            style={{
              gridTemplateColumns: `repeat(${cfg.cols}, minmax(0, 1fr))`,
            }}
          >
            {Array.from({ length: totalHoles }).map((_, idx) => {
              const mole = moles.find((m) => m.holeIndex === idx);
              const isShaking = shakingHole?.idx === idx && mole?.tapResult === "wrong";
              const cellEffects = hitEffects.filter((fx) => fx.holeIndex === idx);
              const validImg =
                mole && isValidImgUrl(mole.word.imageUrl) && !brokenImgUrls.has(mole.word.imageUrl)
                  ? mole.word.imageUrl.trim()
                  : null;

              return (
                <button
                  key={idx}
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    handleTapHole(idx);
                  }}
                  aria-label={mole ? `${mole.word.en} köstebeğine dokun` : `Toprak yuva`}
                  className={`ky-hole-cell ${isShaking ? "ky-hole-cell--shake" : ""}`}
                >
                  <div className="ky-mole-slot">
                    {/* Karanlık iç yuva */}
                    <span className="ky-burrow-back" aria-hidden="true" />

                    {/* Doğru / Yanlış yıldız ve +10 / -1 efekti */}
                    {cellEffects.map((fx) => (
                      <span key={fx.key} className="ky-hit-fx" aria-hidden="true">
                        {fx.kind === "correct" && (
                          <span className="ky-sparkles">
                            <span className="ky-spark ky-spark--1" />
                            <span className="ky-spark ky-spark--2" />
                            <span className="ky-spark ky-spark--3" />
                            <span className="ky-spark ky-spark--4" />
                            <span className="ky-spark ky-spark--5" />
                          </span>
                        )}
                        <span
                          className={`ky-float-score ${
                            fx.kind === "wrong" ? "ky-float-score--wrong" : ""
                          }`}
                        >
                          {fx.label}
                        </span>
                      </span>
                    ))}

                    {/* Delikten yaylanarak çıkan şirin köstebek + ahşap tabela */}
                    {mole && (
                      <div
                        key={`${mole.holeIndex}-${mole.spawnedAt}`}
                        className={`ky-mole-pop-wrap ${
                          mole.caught
                            ? mole.tapResult === "wrong"
                              ? "ky-mole-pop-wrap--wrong"
                              : "ky-mole-pop-wrap--correct"
                            : ""
                        }`}
                      >
                        {/* Ahşap Tabela */}
                        <div className="ky-sign-holder">
                          <div
                            className={`ky-signboard ${
                              mole.caught && mole.tapResult === "correct"
                                ? "ky-signboard--correct"
                                : mole.caught && mole.tapResult === "wrong"
                                  ? "ky-signboard--wrong"
                                  : ""
                            }`}
                          >
                            {validImg && (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={validImg}
                                alt=""
                                referrerPolicy="no-referrer"
                                className="ky-sign-thumb"
                                onError={() => {
                                  setBrokenImgUrls((prev) => {
                                    const next = new Set(prev);
                                    next.add(validImg);
                                    return next;
                                  });
                                }}
                              />
                            )}
                            <span
                              className={`ky-sign-word ${
                                mole.word.en.trim().length > 14
                                  ? "ky-sign-word--xlong"
                                  : mole.word.en.trim().length > 9 ||
                                      mole.word.en.trim().includes(" ")
                                    ? "ky-sign-word--long"
                                    : ""
                              }`}
                            >
                              {mole.word.en}
                            </span>
                          </div>
                          <span className="ky-sign-pole" aria-hidden="true" />
                        </div>

                        {/* CSS Köstebek Karakteri */}
                        <div
                          className={`ky-mole ${
                            mole.caught && mole.tapResult === "correct"
                              ? "ky-mole--happy"
                              : mole.caught && mole.tapResult === "wrong"
                                ? "ky-mole--sad"
                                : ""
                          }`}
                          aria-hidden="true"
                        >
                          <span className="ky-mole-tuft" />
                          <span className="ky-mole-ear ky-mole-ear--left" />
                          <span className="ky-mole-ear ky-mole-ear--right" />
                          <div className="ky-mole-body">
                            <span className="ky-mole-stitch" />
                            <div className="ky-mole-eyes">
                              <span className="ky-mole-eye" />
                              <span className="ky-mole-eye" />
                            </div>
                            <span className="ky-mole-cheek ky-mole-cheek--left" />
                            <span className="ky-mole-cheek ky-mole-cheek--right" />
                            <div className="ky-mole-muzzle">
                              <span className="ky-mole-nose" />
                              <span className="ky-mole-smile" />
                            </div>
                            <span className="ky-mole-belly" />
                          </div>
                          <span className="ky-mole-paw ky-mole-paw--left" />
                          <span className="ky-mole-paw ky-mole-paw--right" />
                        </div>
                      </div>
                    )}

                    {/* Ön toprak tepe ve yosunlu çim kenarı */}
                    <div className="ky-mound" aria-hidden="true">
                      <span className="ky-mound-shadow" />
                      <span className="ky-mound-moss" />
                      <div className="ky-mound-earth" />
                      <span className="ky-mound-pebble" />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </GameShell>
  );
}
