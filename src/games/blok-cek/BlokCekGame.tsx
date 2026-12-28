"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Compass,
  HelpCircle,
  RotateCcw,
  Star,
  Volume2,
  VolumeX,
} from "lucide-react";
import AddToNotebookButton from "@/components/AddToNotebookButton";
import { useArcadeGameOnResult } from "@/components/games/ArcadeGameContext";
import { createGameAudio } from "@/games/audio";
import { GAME_MASCOT_ASSETS, type Difficulty, type GameResult, type Word } from "@/games/types";
import { calcReward } from "@/games/utils";
import {
  BASE_TOWER_LAYERS,
  MAX_WOBBLE,
  POINTS_PER_CORRECT,
  ROUND_SIZE,
  buildBlokCekClues,
  getInitialSeed,
  type BlockOption,
  type PullBlockClue,
} from "./logic";
import "./BlokCekGame.css";

export interface BlokCekGameProps {
  words: Word[];
  difficulty?: Difficulty;
  onBack: () => void;
  onOtherGame: () => void;
}

const BLOCK_HEIGHT = 58;
const BLOCK_PITCH = 121.5; // bw (117) + gap (4.5)
const TOWER_BASE_LAYERS = Array.from({ length: BASE_TOWER_LAYERS }, (_, i) => i);
const LAYER_COLS: Array<0 | 1 | 2> = [0, 1, 2];

interface StackedBlock {
  id: string;
  label: string;
  slotIndex: number;
  layerIndex: number;
  colIndex: 0 | 1 | 2;
}

interface FlyingBlock {
  id: string;
  label: string;
  originRow: number;
  originCol: 0 | 1 | 2;
  target: StackedBlock;
}

function getBlockLabelClass(label: string): string {
  const len = label.trim().length;
  if (len <= 7) return "bc-block-label bc-block-label--xl";
  if (len <= 9) return "bc-block-label bc-block-label--lg";
  if (len <= 11) return "bc-block-label bc-block-label--md";
  if (len <= 13) return "bc-block-label bc-block-label--sm";
  return "bc-block-label bc-block-label--xs";
}

function getWoodToneClass(row: number, col: number): string {
  const idx = (row * 3 + col * 2) % 4;
  if (idx === 0) return "";
  return `bc-block-3d--tone-${idx}`;
}

function getCollapseStyle(row: number, col: number, collapsed: boolean): CSSProperties | undefined {
  if (!collapsed) return undefined;
  const seed = (row + 1) * 37 + (col + 1) * 19;
  const dir = col === 0 ? -1 : col === 2 ? 1 : row % 2 === 0 ? -1 : 1;
  const fallX = dir * (90 + (seed % 160));
  const fallY = 180 + row * 38 + (seed % 90);
  const fallZ = ((seed % 2) === 0 ? 1 : -1) * (50 + (seed % 140));
  const fallRx = dir * (40 + (seed % 120));
  const fallRy = ((seed % 2) === 0 ? 1 : -1) * (25 + (seed % 80));
  const fallRz = dir * (55 + (seed % 130));
  const delay = Math.max(0, (BASE_TOWER_LAYERS - row) * 0.025);

  return {
    "--fall-x": `${fallX}px`,
    "--fall-y": `${fallY}px`,
    "--fall-z": `${fallZ}px`,
    "--fall-rx": `${fallRx}deg`,
    "--fall-ry": `${fallRy}deg`,
    "--fall-rz": `${fallRz}deg`,
    "--fall-delay": `${delay.toFixed(3)}s`,
  } as CSSProperties;
}

function BlockFaces({
  toneClass,
  stateClass,
  frontContent,
}: {
  toneClass?: string;
  stateClass?: string;
  frontContent?: React.ReactNode;
}) {
  return (
    <div className={`bc-block-3d ${toneClass ?? ""} ${stateClass ?? ""}`}>
      <div className="bc-face bc-face--front">{frontContent}</div>
      <div className="bc-face bc-face--back" aria-hidden="true" />
      <div className="bc-face bc-face--right" aria-hidden="true" />
      <div className="bc-face bc-face--left" aria-hidden="true" />
      <div className="bc-face bc-face--top" aria-hidden="true" />
      <div className="bc-face bc-face--bottom" aria-hidden="true" />
    </div>
  );
}

export default function BlokCekGame({
  words,
  difficulty = "medium",
  onBack,
  onOtherGame,
}: BlokCekGameProps) {
  const onGameResult = useArcadeGameOnResult();
  const audio = useMemo(() => createGameAudio(), []);

  const [seed, setSeed] = useState<number>(() => getInitialSeed(words, difficulty));
  const [clues, setClues] = useState<PullBlockClue[]>(() =>
    buildBlokCekClues(words, getInitialSeed(words, difficulty), ROUND_SIZE, false)
  );
  const [isRetryMode, setIsRetryMode] = useState(false);

  const [clueIndex, setClueIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [scoreBumpKey, setScoreBumpKey] = useState(0);
  const [burstKey, setBurstKey] = useState(0);
  const [wobbleCount, setWobbleCount] = useState(0);
  const [wobbleAnimKey, setWobbleAnimKey] = useState(0);
  const [settleAnimKey, setSettleAnimKey] = useState(0);

  const [stackedBlocks, setStackedBlocks] = useState<StackedBlock[]>([]);
  const [flyingBlock, setFlyingBlock] = useState<FlyingBlock | null>(null);

  const [solvedOptionId, setSolvedOptionId] = useState<string | null>(null);
  const [failedOptionIds, setFailedOptionIds] = useState<Record<string, true>>({});
  const [wrongShakeKey, setWrongShakeKey] = useState<Record<string, number>>({});
  const [lastWrongLabel, setLastWrongLabel] = useState<string | null>(null);
  const [towerCollapsed, setTowerCollapsed] = useState(false);

  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [wrongWords, setWrongWords] = useState<Word[]>([]);

  const [muted, setMuted] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [finishedResult, setFinishedResult] = useState<GameResult | null>(null);
  const [endReason, setEndReason] = useState<"completed" | "collapsed" | null>(null);

  const [towerScale, setTowerScale] = useState(0.9);
  const viewportRef = useRef<HTMLDivElement | null>(null);

  const startTimeRef = useRef<number>(0);
  const reportedRef = useRef(false);
  const collapseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const landTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pointerLockRef = useRef(false);

  const totalClues = clues.length;
  const activeClue = clues[clueIndex] ?? null;

  // Dynamic count of layers including stacked bonus layers and active flying target
  const visibleExtraLayers = useMemo(() => {
    const landedCount = stackedBlocks.length;
    const totalPlaced = flyingBlock ? landedCount + 1 : landedCount;
    return Math.ceil(totalPlaced / 3);
  }, [stackedBlocks.length, flyingBlock]);

  const effectiveLayers = BASE_TOWER_LAYERS + Math.max(1, visibleExtraLayers);
  const scalerHeight = effectiveLayers * BLOCK_HEIGHT + 132;

  // Keep the whole 3D tower + round pedestal cleanly framed across mobile & desktop
  useEffect(() => {
    const node = viewportRef.current;
    if (!node) return;

    const recompute = () => {
      const rect = node.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const isNarrow = rect.width <= 640;
      const nativeW = isNarrow ? 452 : 536;
      const scaleX = (rect.width - (isNarrow ? 12 : 28)) / nativeW;
      const scaleY = (rect.height - (isNarrow ? 8 : 16)) / scalerHeight;
      const next = Math.max(0.56, Math.min(isNarrow ? 0.96 : 1.06, Math.min(scaleX, scaleY)));
      setTowerScale(Number(next.toFixed(3)));
    };

    recompute();
    const ro = new ResizeObserver(recompute);
    ro.observe(node);
    return () => ro.disconnect();
  }, [scalerHeight]);

  useEffect(() => {
    startTimeRef.current = Date.now();
    queueMicrotask(() => {
      setMuted(audio.isMuted());
    });
    return () => {
      if (collapseTimerRef.current) clearTimeout(collapseTimerRef.current);
      if (landTimerRef.current) clearTimeout(landTimerRef.current);
    };
  }, [audio]);

  const clearFlightTimer = useCallback(() => {
    if (landTimerRef.current) {
      clearTimeout(landTimerRef.current);
      landTimerRef.current = null;
    }
  }, []);

  const commitFlyingBlockIfAny = useCallback(() => {
    clearFlightTimer();
    setFlyingBlock((current) => {
      if (!current) return null;
      setStackedBlocks((prev) =>
        prev.some((b) => b.id === current.target.id) ? prev : [...prev, current.target]
      );
      return null;
    });
  }, [clearFlightTimer]);

  const finishGame = useCallback(
    (
      reason: "completed" | "collapsed",
      finalCorrect: number,
      finalWrong: number,
      finalScore: number,
      finalWrongWords: Word[]
    ) => {
      const durationMs =
        startTimeRef.current > 0 ? Math.max(1000, Date.now() - startTimeRef.current) : 1000;
      const result: GameResult = {
        correct: finalCorrect,
        wrong: finalWrong,
        wrongItemIds: finalWrongWords.map((w) => w.id),
        score: finalScore,
        durationMs,
      };
      setEndReason(reason);
      setFinishedResult(result);
      audio.sfx("finish");
      if (!reportedRef.current) {
        reportedRef.current = true;
        onGameResult?.(result);
      }
    },
    [audio, onGameResult]
  );

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    audio.setMuted(next);
  };

  const handlePullBlock = (opt: BlockOption) => {
    if (!activeClue || solvedOptionId || towerCollapsed || finishedResult) return;
    if (failedOptionIds[opt.id]) return;

    if (opt.isCorrect) {
      const nextScore = score + POINTS_PER_CORRECT;
      const nextCorrect = correctCount + 1;

      const slotIndex = stackedBlocks.length;
      const targetLayerIndex = BASE_TOWER_LAYERS + Math.floor(slotIndex / 3);
      const targetCol = (slotIndex % 3) as 0 | 1 | 2;
      const target: StackedBlock = {
        id: `${activeClue.id}_${opt.id}`,
        label: opt.label,
        slotIndex,
        layerIndex: targetLayerIndex,
        colIndex: targetCol,
      };

      setSolvedOptionId(opt.id);
      setLastWrongLabel(null);
      setScore(nextScore);
      setCorrectCount(nextCorrect);
      setScoreBumpKey((k) => k + 1);
      setBurstKey((k) => k + 1);
      setFlyingBlock({
        id: target.id,
        label: opt.label,
        originRow: activeClue.activeRowIndex,
        originCol: opt.colIndex,
        target,
      });
      audio.sfx("correct");

      clearFlightTimer();
      landTimerRef.current = setTimeout(() => {
        setStackedBlocks((prev) =>
          prev.some((b) => b.id === target.id) ? prev : [...prev, target]
        );
        setFlyingBlock(null);
        setSettleAnimKey((k) => k + 1);
        landTimerRef.current = null;
      }, 1220);
    } else {
      const nextWobble = Math.min(MAX_WOBBLE, wobbleCount + 1);
      const nextWrong = wrongCount + 1;
      const alreadyRecorded = wrongWords.some((w) => w.id === activeClue.word.id);
      const nextWrongWords = alreadyRecorded ? wrongWords : [...wrongWords, activeClue.word];

      setFailedOptionIds((prev) => ({ ...prev, [opt.id]: true }));
      setWrongShakeKey((prev) => ({ ...prev, [opt.id]: (prev[opt.id] ?? 0) + 1 }));
      setLastWrongLabel(opt.label);
      setWobbleCount(nextWobble);
      setWobbleAnimKey((k) => k + 1);
      setWrongCount(nextWrong);
      setWrongWords(nextWrongWords);
      audio.sfx("wrong");

      if (nextWobble >= MAX_WOBBLE) {
        setTowerCollapsed(true);
        if (collapseTimerRef.current) clearTimeout(collapseTimerRef.current);
        collapseTimerRef.current = setTimeout(() => {
          finishGame("collapsed", correctCount, nextWrong, score, nextWrongWords);
        }, 1180);
      }
    }
  };

  const handleNextClue = useCallback(() => {
    if (!solvedOptionId || towerCollapsed || finishedResult) return;
    commitFlyingBlockIfAny();
    audio.sfx("click");
    const nextIndex = clueIndex + 1;
    if (nextIndex >= totalClues) {
      finishGame("completed", correctCount, wrongCount, score, wrongWords);
      return;
    }
    setClueIndex(nextIndex);
    setSolvedOptionId(null);
    setFailedOptionIds({});
    setWrongShakeKey({});
    setLastWrongLabel(null);
  }, [
    solvedOptionId,
    towerCollapsed,
    finishedResult,
    commitFlyingBlockIfAny,
    audio,
    clueIndex,
    totalClues,
    finishGame,
    correctCount,
    wrongCount,
    score,
    wrongWords,
  ]);

  // Allow Enter/Space to advance cleanly once a block has been solved
  useEffect(() => {
    if (!solvedOptionId || towerCollapsed || finishedResult || showHelp) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        handleNextClue();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [solvedOptionId, towerCollapsed, finishedResult, showHelp, handleNextClue]);

  const handleListenWord = () => {
    if (!activeClue) return;
    audio.speak(activeClue.correctSpelling);
  };

  const resetRound = (nextClues: PullBlockClue[], nextSeed: number, retryMode: boolean) => {
    if (collapseTimerRef.current) {
      clearTimeout(collapseTimerRef.current);
      collapseTimerRef.current = null;
    }
    clearFlightTimer();
    audio.sfx("click");
    setSeed(nextSeed);
    setClues(nextClues);
    setIsRetryMode(retryMode);
    setClueIndex(0);
    setScore(0);
    setWobbleCount(0);
    setWobbleAnimKey(0);
    setSettleAnimKey(0);
    setStackedBlocks([]);
    setFlyingBlock(null);
    setSolvedOptionId(null);
    setFailedOptionIds({});
    setWrongShakeKey({});
    setLastWrongLabel(null);
    setTowerCollapsed(false);
    setCorrectCount(0);
    setWrongCount(0);
    setWrongWords([]);
    setFinishedResult(null);
    setEndReason(null);
    startTimeRef.current = Date.now();
    reportedRef.current = false;
  };

  const handleNewRound = () => {
    const nextSeed = seed + 73129 + Math.floor(Math.random() * 5000);
    resetRound(buildBlokCekClues(words, nextSeed, ROUND_SIZE, false), nextSeed, false);
  };

  const handleReplayWrong = () => {
    if (wrongWords.length === 0) return;
    const nextSeed = seed + 3917 + Math.floor(Math.random() * 1000);
    resetRound(buildBlokCekClues(wrongWords, nextSeed, ROUND_SIZE, true), nextSeed, true);
  };

  // Group permanently stacked blocks by their tower layer index
  const stackedByLayer = useMemo(() => {
    const map = new Map<number, StackedBlock[]>();
    for (const blk of stackedBlocks) {
      const list = map.get(blk.layerIndex) ?? [];
      list.push(blk);
      map.set(blk.layerIndex, list);
    }
    return map;
  }, [stackedBlocks]);

  const activeLayerIndex = activeClue?.activeRowIndex ?? -1;
  const reward = finishedResult ? calcReward(finishedResult) : null;

  // Turntable class & lean angle escalate cleanly with mistakes
  const towerLean = towerCollapsed ? "0deg" : wobbleCount === 2 ? "2.1deg" : wobbleCount === 1 ? "0.7deg" : "0deg";
  const turntableAnimKey = towerCollapsed
    ? "collapsed"
    : wobbleAnimKey > 0 && !solvedOptionId
      ? `wobble-${wobbleAnimKey}`
      : settleAnimKey > 0
        ? `settle-${settleAnimKey}`
        : "steady";
  const turntableAnimClass = towerCollapsed
    ? "bc-turntable--collapsed"
    : wobbleAnimKey > 0 && !solvedOptionId
      ? wobbleCount >= 2
        ? "bc-turntable--wobble-2"
        : "bc-turntable--wobble-1"
      : settleAnimKey > 0
        ? "bc-turntable--settle"
        : "";

  // Compute exact 3D flight coordinates for the pulled block inside .bc-tower-core
  const flyingStyle = useMemo<CSSProperties | undefined>(() => {
    if (!flyingBlock) return undefined;
    const startX = (flyingBlock.originCol - 1) * BLOCK_PITCH;
    const startY = -(flyingBlock.originRow * BLOCK_HEIGHT);
    const endY = -(flyingBlock.target.layerIndex * BLOCK_HEIGHT);
    const isTargetOdd = flyingBlock.target.layerIndex % 2 === 1;
    const endX = isTargetOdd ? 0 : (flyingBlock.target.colIndex - 1) * BLOCK_PITCH;
    const endZ = isTargetOdd ? (1 - flyingBlock.target.colIndex) * BLOCK_PITCH : 0;
    const endRY = isTargetOdd ? 90 : 0;

    return {
      bottom: 0,
      top: "auto",
      "--start-x": `${startX}px`,
      "--start-y": `${startY}px`,
      "--end-x": `${endX}px`,
      "--end-y": `${endY}px`,
      "--end-z": `${endZ}px`,
      "--end-ry": `${endRY}deg`,
    } as CSSProperties;
  }, [flyingBlock]);

  const balanceRemaining = MAX_WOBBLE - wobbleCount;

  return (
    <div className="bc-root">
      {/* Sunny blue studio atmosphere */}
      <div className="bc-studio-sunbeam" aria-hidden="true" />
      <div className="bc-cloud bc-cloud--a" aria-hidden="true" />
      <div className="bc-cloud bc-cloud--b" aria-hidden="true" />
      <div className="bc-studio-floor" aria-hidden="true" />

      {/* Clean Modern Top Game HUD */}
      <header className="bc-topbar">
        <div className="bc-topbar-inner">
          <div className="bc-hud-left">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                onBack();
              }}
              aria-label="Oyunlara dön"
              className="bc-hud-btn bc-hud-btn--square"
            >
              <ArrowLeft size={19} />
            </button>

            <div className="bc-hud-metrics">
              <div
                key={scoreBumpKey}
                className={`bc-metric bc-metric--score ${scoreBumpKey > 0 ? "bc-metric--bump" : ""}`}
                aria-label={`Skor: ${score}`}
              >
                <span className="bc-metric-label">Skor</span>
                <span className="bc-metric-value">{score}</span>
              </div>
              <span className="bc-metric-sep" aria-hidden="true" />
              <div className="bc-metric" aria-live="polite">
                <span className="bc-metric-label">{isRetryMode ? "Tekrar" : "Soru"}</span>
                <span className="bc-metric-value">
                  {totalClues > 0 ? `${Math.min(clueIndex + 1, totalClues)}/${totalClues}` : "0/0"}
                </span>
              </div>
            </div>
          </div>

          <div className="bc-hud-right">
            <div
              className="bc-balance-card"
              aria-label={`Denge: ${wobbleCount} / ${MAX_WOBBLE} hata`}
            >
              <span className="bc-metric-label bc-balance-label">Denge</span>
              <div className="bc-balance-bars" aria-hidden="true">
                {Array.from({ length: MAX_WOBBLE }).map((_, idx) => {
                  const filled = idx < wobbleCount;
                  const isDanger = filled && wobbleCount >= 2;
                  return (
                    <span
                      key={idx}
                      className={`bc-balance-bar ${
                        filled ? (isDanger ? "bc-balance-bar--danger" : "bc-balance-bar--warn") : ""
                      }`}
                    />
                  );
                })}
              </div>
              <span className="bc-balance-count">
                {wobbleCount}/{MAX_WOBBLE}
              </span>
            </div>

            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                audio.sfx("click");
                setShowHelp(true);
              }}
              aria-label="Yardım"
              className="bc-hud-btn"
            >
              <HelpCircle size={18} />
              <span className="bc-hud-btn-label">Nasıl Oynanır</span>
            </button>

            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                handleToggleMute();
              }}
              aria-label={muted ? "Sesi aç" : "Sesi kapat"}
              className={`bc-hud-btn bc-hud-btn--square ${muted ? "bc-hud-btn--muted" : ""}`}
            >
              {muted ? <VolumeX size={19} /> : <Volume2 size={19} />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Play Stage */}
      <main className="bc-main">
        {/* Turkish Clue Prompt */}
        {activeClue && (
          <section className="bc-clue-banner" aria-label="İpucu">
            {burstKey > 0 && solvedOptionId && (
              <div key={burstKey} className="bc-score-burst" aria-hidden="true">
                +{POINTS_PER_CORRECT}
              </div>
            )}
            <div className="bc-clue-kicker">Aşağıdaki kulede doğru yazılışı taşıyan bloğu çek</div>
            <h1 className="bc-clue-text">{activeClue.clueText}</h1>
          </section>
        )}

        {/* TRUE 3D CSS JENGA TOWER ON ROUND WOODEN PLATFORM */}
        <div
          ref={viewportRef}
          className="bc-tower-viewport"
          aria-label="3D Jenga kulesi"
        >
          <div
            className="bc-tower-scaler"
            style={{ "--tower-scale": towerScale, height: `${scalerHeight}px` } as CSSProperties}
          >
            <div className="bc-scene">
              <div
                key={turntableAnimKey}
                className={`bc-turntable ${turntableAnimClass}`}
                style={{ "--tower-lean": towerLean } as CSSProperties}
              >
                {/* Round Turned Wooden Platform */}
                <div className="bc-platform-3d" aria-hidden="true">
                  <div className="bc-platform-floor-shadow" />
                  <div className="bc-platform-ring bc-platform-ring--1" />
                  <div className="bc-platform-ring bc-platform-ring--2" />
                  <div className="bc-platform-ring bc-platform-ring--3" />
                  <div className="bc-platform-ring bc-platform-ring--4" />
                  <div className="bc-platform-ring bc-platform-ring--5" />
                  <div className="bc-platform-ring bc-platform-ring--6" />
                  <div className="bc-platform-top">
                    <div className="bc-platform-groove" />
                    <div className="bc-platform-contact-shadow" />
                  </div>
                </div>

                {/* Stacked Wooden Layers (alternating 90°) */}
                <div className="bc-tower-core">
                  {TOWER_BASE_LAYERS.map((rowIdx) => {
                    const isOdd = rowIdx % 2 === 1;
                    const isActiveRow = Boolean(activeClue && rowIdx === activeLayerIndex);

                    return (
                      <div
                        key={`layer-${rowIdx}`}
                        className={`bc-layer ${isActiveRow ? "bc-layer--active" : ""}`}
                        style={
                          {
                            "--row": rowIdx,
                            "--layer-rot": isOdd ? "90deg" : "0deg",
                          } as CSSProperties
                        }
                      >
                        {LAYER_COLS.map((colIdx) => {
                          const bx = (colIdx - 1) * BLOCK_PITCH;
                          const toneClass = getWoodToneClass(rowIdx, colIdx);
                          const option = isActiveRow
                            ? activeClue?.options.find((o) => o.colIndex === colIdx) ?? null
                            : null;

                          if (option) {
                            const isSolvedThis = solvedOptionId === option.id;
                            const isFailedThis = Boolean(failedOptionIds[option.id]);
                            const isDimmed = Boolean(solvedOptionId && !isSolvedThis);
                            const shakeCount = wrongShakeKey[option.id] ?? 0;

                            // When solved, render a physical hollow recess in the slot while the real block flies up to the top
                            if (isSolvedThis) {
                              return (
                                <div
                                  key={`gap-${option.id}`}
                                  className="bc-gap-shadow"
                                  style={{ "--bx": `${bx}px` } as CSSProperties}
                                  aria-hidden="true"
                                >
                                  <div className="bc-gap-shadow-front" />
                                </div>
                              );
                            }

                            const slotClass = towerCollapsed
                              ? "bc-block-slot--collapsing"
                              : isFailedThis && shakeCount > 0
                                ? "bc-block-slot--wrong-shake"
                                : isDimmed
                                  ? "bc-block-slot--dim"
                                  : "bc-block-slot--active-nudge";

                            const blockStateClass = isFailedThis
                              ? "bc-block-3d--wrong"
                              : isDimmed
                                ? "bc-block-3d--dim"
                                : "bc-block-3d--selectable";

                            return (
                              <div
                                key={`${activeClue?.id}-${option.id}-${shakeCount}`}
                                className={`bc-block-slot ${slotClass}`}
                                style={
                                  {
                                    "--bx": `${bx}px`,
                                    ...getCollapseStyle(rowIdx, colIdx, towerCollapsed),
                                  } as CSSProperties
                                }
                              >
                                <BlockFaces
                                  toneClass={toneClass}
                                  stateClass={blockStateClass}
                                  frontContent={
                                    <button
                                      type="button"
                                      disabled={Boolean(solvedOptionId) || isFailedThis || towerCollapsed}
                                      onPointerDown={(e) => {
                                        e.preventDefault();
                                        pointerLockRef.current = true;
                                        handlePullBlock(option);
                                      }}
                                      onClick={() => {
                                        if (pointerLockRef.current) {
                                          pointerLockRef.current = false;
                                          return;
                                        }
                                        handlePullBlock(option);
                                      }}
                                      aria-label={`${option.label} bloğunu çek`}
                                      className="bc-block-hit"
                                    >
                                      <span className={getBlockLabelClass(option.label)}>
                                        {option.label}
                                      </span>
                                    </button>
                                  }
                                />
                              </div>
                            );
                          }

                          return (
                            <div
                              key={`blk-${rowIdx}-${colIdx}`}
                              className={`bc-block-slot ${towerCollapsed ? "bc-block-slot--collapsing" : ""}`}
                              style={
                                {
                                  "--bx": `${bx}px`,
                                  ...getCollapseStyle(rowIdx, colIdx, towerCollapsed),
                                } as CSSProperties
                              }
                              aria-hidden="true"
                            >
                              <BlockFaces toneClass={toneClass} />
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}

                  {/* Landed Pulled Blocks Permanently Stacked on Top (real alternating 90° layers) */}
                  {Array.from(stackedByLayer.entries()).map(([layerIdx, layerBlocks]) => {
                    const isOdd = layerIdx % 2 === 1;
                    return (
                      <div
                        key={`stacked-layer-${layerIdx}`}
                        className="bc-layer"
                        style={
                          {
                            "--row": layerIdx,
                            "--layer-rot": isOdd ? "90deg" : "0deg",
                          } as CSSProperties
                        }
                        aria-hidden="true"
                      >
                        {layerBlocks.map((blk) => {
                          const bx = (blk.colIndex - 1) * BLOCK_PITCH;
                          return (
                            <div
                              key={blk.id}
                              className={`bc-block-slot ${towerCollapsed ? "bc-block-slot--collapsing" : ""}`}
                              style={
                                {
                                  "--bx": `${bx}px`,
                                  ...getCollapseStyle(layerIdx, blk.colIndex, towerCollapsed),
                                } as CSSProperties
                              }
                            >
                              <BlockFaces
                                toneClass={getWoodToneClass(layerIdx, blk.colIndex)}
                                stateClass="bc-block-3d--stacked"
                                frontContent={<span className="bc-stacked-label">{blk.label}</span>}
                              />
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}

                  {/* Active Correct Block Sliding Out & Moving Up to the Top of the Tower */}
                  {flyingBlock && flyingStyle && (
                    <div
                      key={`fly-${flyingBlock.id}`}
                      className="bc-block-slot bc-block-slot--flying"
                      style={flyingStyle}
                      aria-hidden="true"
                    >
                      <BlockFaces
                        stateClass="bc-block-3d--correct"
                        frontContent={
                          <span className="bc-block-hit">
                            <span className={getBlockLabelClass(flyingBlock.label)}>
                              {flyingBlock.label}
                            </span>
                          </span>
                        }
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Clean Bottom Status / Next Action Bar */}
        <section className="bc-feedback-area" aria-live="polite">
          {solvedOptionId && activeClue ? (
            <div className="bc-feedback-card bc-feedback-card--correct">
              <div className="bc-feedback-text">
                Doğru! &lsquo;{activeClue.correctSpelling}&rsquo; bloğu tepeye yerleşti.
              </div>
              <div className="bc-feedback-actions">
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    handleListenWord();
                  }}
                  aria-label="Kelimeyi dinle"
                  className="bc-btn-listen"
                >
                  <Volume2 size={18} />
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    handleNextClue();
                  }}
                  className="bc-btn-next"
                >
                  Sonraki
                  <ArrowRight size={17} />
                </button>
              </div>
            </div>
          ) : towerCollapsed ? (
            <div className="bc-feedback-card bc-feedback-card--wrong">
              <div className="bc-feedback-text">
                Kule dengesini kaybetti ve devrildi! Sonuçlar açılıyor...
              </div>
            </div>
          ) : lastWrongLabel ? (
            <div className="bc-feedback-card bc-feedback-card--wrong">
              <div className="bc-feedback-text">
                &lsquo;{lastWrongLabel}&rsquo; yanlış yazılış. Kule sallandı! ({balanceRemaining} denge hakkı kaldı)
              </div>
            </div>
          ) : (
            <div className="bc-feedback-card bc-feedback-card--idle">
              Işıklı katmandaki 3 ahşap bloktan doğru yazılışa dokunarak kuleden çek.
            </div>
          )}
        </section>
      </main>

      {/* Help Modal */}
      {showHelp && (
        <div
          className="bc-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bc-help-title"
          onClick={() => setShowHelp(false)}
        >
          <div className="bc-modal" onClick={(e) => e.stopPropagation()}>
            <h2 id="bc-help-title" className="bc-modal-title">
              Blok Çek Nasıl Oynanır?
            </h2>
            <ol className="bc-steps-list">
              <li className="bc-step-item">
                <span className="bc-step-num">1</span>
                <span>Üstteki Türkçe ipucunu dikkatlice oku.</span>
              </li>
              <li className="bc-step-item">
                <span className="bc-step-num">2</span>
                <span>Jenga kulesindeki aynı katmanda parlayan 3 ahşap bloktan doğru yazılışlı olanına dokun.</span>
              </li>
              <li className="bc-step-item">
                <span className="bc-step-num">3</span>
                <span>Doğru blok kuleden çekilip en üste taşınır (+10 puan). 3 yanlış çekişte kule devrilir!</span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowHelp(false)}
              className="bc-action-btn bc-action-btn--green"
            >
              Anladım
            </button>
          </div>
        </div>
      )}

      {/* Result Screen */}
      {finishedResult && reward && (
        <div
          className="bc-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bc-result-title"
        >
          <div className="bc-modal">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={
                endReason === "completed" && reward.stars >= 2
                  ? GAME_MASCOT_ASSETS.celebratingSrc
                  : endReason === "collapsed"
                    ? GAME_MASCOT_ASSETS.thinkingSrc
                    : GAME_MASCOT_ASSETS.happySrc
              }
              alt="Maskot baykuş"
              referrerPolicy="no-referrer"
              className="bc-modal-mascot"
            />
            <div>
              <h2 id="bc-result-title" className="bc-modal-title">
                {endReason === "collapsed"
                  ? "Kule Devrildi!"
                  : wrongWords.length === 0
                    ? "Muhteşem! Kusursuz Denge!"
                    : "Tebrikler! 12 İpucu Tamamlandı"}
              </h2>
              <p className="bc-modal-sub">
                {endReason === "collapsed"
                  ? `${correctCount} bloğu tepeye taşıdın · Tekrar deneyip kuleyi ayakta tut!`
                  : `${totalClues} ipucunda ${correctCount} doğru blok çektin · +${reward.xp} XP`}
              </p>
            </div>

            <div className="bc-stats-grid">
              <div className="bc-stat-tile bc-stat-tile--green">
                <span className="bc-tile-label">Doğru</span>
                <span className="bc-tile-value">{correctCount}</span>
              </div>
              <div className="bc-stat-tile bc-stat-tile--red">
                <span className="bc-tile-label">Yanlış</span>
                <span className="bc-tile-value">{wrongCount}</span>
              </div>
              <div className="bc-stat-tile">
                <span className="bc-tile-label">Skor</span>
                <span className="bc-tile-value">{score}</span>
              </div>
              <div className="bc-stat-tile bc-stat-tile--amber">
                <span className="bc-tile-label">Yıldız</span>
                <span className="bc-tile-value">
                  <Star size={17} fill="#F59E0B" color="#F59E0B" />
                  {reward.stars}
                </span>
              </div>
            </div>

            {wrongWords.length > 0 && (
              <div className="bc-wrong-list">
                <div className="bc-wrong-title">
                  Zorlandığın Kelimeler ({wrongWords.length})
                </div>
                {wrongWords.map((w) => (
                  <div key={w.id} className="bc-wrong-row">
                    <div>
                      <div className="bc-wrong-en">{w.en}</div>
                      <div className="bc-wrong-tr">{w.tr}</div>
                    </div>
                    <AddToNotebookButton
                      word={w.en}
                      meaning={w.tr}
                      unit={w.category}
                      variant="light"
                      compact
                    />
                  </div>
                ))}
              </div>
            )}

            <div className="bc-result-actions">
              <button
                type="button"
                onClick={handleNewRound}
                className="bc-action-btn bc-action-btn--green"
              >
                <RotateCcw size={17} />
                Yeni Tur Oyna
              </button>
              <button
                type="button"
                onClick={handleReplayWrong}
                disabled={wrongWords.length === 0}
                className="bc-action-btn bc-action-btn--orange"
              >
                Yanlışlarımla Tekrar Oyna
                {wrongWords.length > 0 ? ` (${wrongWords.length})` : ""}
              </button>
              <button
                type="button"
                onClick={onOtherGame}
                className="bc-action-btn bc-action-btn--cream"
              >
                <Compass size={17} />
                Farklı Oyun Seç
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
