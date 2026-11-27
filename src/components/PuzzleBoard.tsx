import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Lock, Unlock } from 'lucide-react';
import {
  areLocksActive,
  DIRECTION_ROTATION_DEG,
  traceArrowPath,
} from '../game/engine';
import { ArrowPiece, Direction, PathResult, TileType, Waypoint } from '../game/types';

export interface ExitingArrowInfo {
  arrow: ArrowPiece;
  waypoints: Waypoint[];
}

interface BlockedFeedback {
  arrowId: string;
  dir: Direction;
  blockedR: number;
  blockedC: number;
  waypoints: Waypoint[];
  timestamp: number;
}

interface PuzzleBoardProps {
  gridSize: number;
  tiles: TileType[][];
  arrows: ArrowPiece[];
  exitingArrows: ExitingArrowInfo[];
  blockedFeedback: BlockedFeedback | null;
  hintArrowId: string | null;
  hintPath: PathResult | null;
  onArrowTap: (arrow: ArrowPiece) => void;
  disabled?: boolean;
  maxWidthClass?: string;
}

function ArrowGlyph({
  variant,
  dir,
  className = '',
}: {
  variant: ArrowPiece['variant'];
  dir: Direction;
  className?: string;
}) {
  const rot = DIRECTION_ROTATION_DEG[dir];
  const strokeColor = '#FFFFFF';

  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      className={`w-[64%] h-[64%] transition-transform duration-150 ${className}`}
      style={{ transform: `rotate(${rot}deg)` }}
      aria-hidden="true"
    >
      {variant === 'KEY' ? (
        <>
          <path
            d="M20 31V10M20 10L12.5 17.5M20 10L27.5 17.5"
            stroke={strokeColor}
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="20" cy="31.5" r="3" fill="#FEF08A" />
        </>
      ) : (
        <path
          d="M20 31V9.5M20 9.5L11.5 18M20 9.5L28.5 18"
          stroke={strokeColor}
          strokeWidth="4.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

function ExitingArrowGhost({
  info,
  cellSize,
  gapSize,
}: {
  info: ExitingArrowInfo;
  cellSize: number;
  gapSize: number;
}) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const wrapper = wrapperRef.current;
    const inner = innerRef.current;
    if (!wrapper || !inner || info.waypoints.length < 2 || cellSize <= 0) return;

    const step = cellSize + gapSize;
    const start = info.waypoints[0];
    const totalWps = info.waypoints.length;
    const duration = Math.min(320, 140 + totalWps * 28);

    const posKeyframes: Keyframe[] = info.waypoints.map((wp, idx) => {
      const dx = (wp.c - start.c) * step;
      const dy = (wp.r - start.r) * step;
      const isLast = idx === totalWps - 1;
      const isSecondLast = idx === totalWps - 2;
      return {
        transform: `translate3d(${dx}px, ${dy}px, 0) scale(${isLast ? 0.88 : 1})`,
        opacity: isLast ? 0 : isSecondLast ? 0.92 : 1,
      };
    });

    const rotKeyframes: Keyframe[] = info.waypoints.map((wp) => ({
      transform: `rotate(${DIRECTION_ROTATION_DEG[wp.dir]}deg)`,
    }));

    const anim1 = wrapper.animate(posKeyframes, {
      duration,
      easing: 'cubic-bezier(0.2, 0.85, 0.35, 1)',
      fill: 'forwards',
    });

    const anim2 = inner.animate(rotKeyframes, {
      duration,
      easing: 'linear',
      fill: 'forwards',
    });

    return () => {
      anim1.cancel();
      anim2.cancel();
    };
  }, [info, cellSize, gapSize]);

  const step = cellSize + gapSize;
  const top = info.arrow.r * step;
  const left = info.arrow.c * step;

  const tileStyle =
    info.arrow.variant === 'BLUE'
      ? 'bg-[#2563EB] shadow-[0_4px_0_#1D4ED8]'
      : info.arrow.variant === 'ORANGE'
        ? 'bg-[#F97316] shadow-[0_4px_0_#C2410C]'
        : 'bg-[#10B981] shadow-[0_4px_0_#047857]';

  return (
    <div
      ref={wrapperRef}
      style={{
        position: 'absolute',
        top,
        left,
        width: cellSize,
        height: cellSize,
        pointerEvents: 'none',
        zIndex: 30,
      }}
    >
      <div
        className={`w-full h-full rounded-xl flex items-center justify-center ${tileStyle}`}
      >
        <div ref={innerRef} className="w-[64%] h-[64%] flex items-center justify-center">
          <svg viewBox="0 0 40 40" fill="none" className="w-full h-full" aria-hidden="true">
            <path
              d="M20 31V9.5M20 9.5L11.5 18M20 9.5L28.5 18"
              stroke="#FFFFFF"
              strokeWidth="4.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>
    </div>
  );
}

export const PuzzleBoard: React.FC<PuzzleBoardProps> = ({
  gridSize,
  tiles,
  arrows,
  exitingArrows,
  blockedFeedback,
  hintArrowId,
  hintPath,
  onArrowTap,
  disabled = false,
  maxWidthClass = 'max-w-[min(90vw,54dvh,480px)]',
}) => {
  const gridRef = useRef<HTMLDivElement>(null);
  const [metrics, setMetrics] = useState({ cellSize: 56, gapSize: 8 });
  const [prevLocksActive, setPrevLocksActive] = useState(() => areLocksActive(arrows));
  const [justUnlocked, setJustUnlocked] = useState(false);

  const locksActive = useMemo(() => areLocksActive(arrows), [arrows]);

  useEffect(() => {
    if (prevLocksActive && !locksActive) {
      setJustUnlocked(true);
      const t = window.setTimeout(() => setJustUnlocked(false), 600);
      setPrevLocksActive(false);
      return () => clearTimeout(t);
    }
    if (locksActive !== prevLocksActive) {
      setPrevLocksActive(locksActive);
    }
  }, [locksActive, prevLocksActive]);

  useLayoutEffect(() => {
    const el = gridRef.current;
    if (!el) return;

    const updateSize = () => {
      const width = el.clientWidth;
      const gap = gridSize >= 7 ? 6 : 8;
      const cell = (width - gap * (gridSize - 1)) / gridSize;
      setMetrics({ cellSize: cell, gapSize: gap });
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [gridSize]);

  const arrowByPos = useMemo(() => {
    const map = new Map<string, ArrowPiece>();
    for (const a of arrows) {
      map.set(`${a.r},${a.c}`, a);
    }
    return map;
  }, [arrows]);

  // Precompute valid exit arrows for subtle cursor affordance (not giving away solution via color!)
  const validIds = useMemo(() => {
    const s = new Set<string>();
    for (const a of arrows) {
      if (traceArrowPath(a, arrows, tiles, gridSize).canExit) {
        s.add(a.id);
      }
    }
    return s;
  }, [arrows, tiles, gridSize]);

  const gapPx = metrics.gapSize;
  const step = metrics.cellSize + gapPx;

  const buildSvgPoints = (waypoints: Waypoint[]) => {
    return waypoints
      .map((wp) => {
        const x = wp.c * step + metrics.cellSize / 2;
        const y = wp.r * step + metrics.cellSize / 2;
        return `${x},${y}`;
      })
      .join(' ');
  };

  const blockedLinePoints = useMemo(() => {
    if (!blockedFeedback) return null;
    const pts = [
      ...blockedFeedback.waypoints,
      { r: blockedFeedback.blockedR, c: blockedFeedback.blockedC, dir: blockedFeedback.dir },
    ];
    return buildSvgPoints(pts);
  }, [blockedFeedback, metrics]);

  return (
    <div
      className={`w-full ${maxWidthClass} mx-auto select-none`}
      role="region"
      aria-label={`${gridSize} by ${gridSize} arrow puzzle board`}
    >
      {/* Outer Board Frame */}
      <div className="relative bg-white rounded-[26px] p-3 sm:p-4 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.14),0_2px_6px_rgba(15,23,42,0.06)] border border-slate-200/80">
        {/* Exit Indicator Edge Notch Hints */}
        <div
          ref={gridRef}
          className="relative w-full aspect-square"
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${gridSize}, minmax(0, 1fr))`,
            gap: `${gapPx}px`,
          }}
        >
          {/* SVG Path Trace Overlay for Hint & Blocked Ray */}
          {metrics.cellSize > 0 && (hintPath || blockedLinePoints) && (
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none z-20 overflow-visible"
              aria-hidden="true"
            >
              {hintPath && hintPath.waypoints.length >= 2 && (
                <polyline
                  points={buildSvgPoints(hintPath.waypoints)}
                  fill="none"
                  stroke="#10B981"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray="7 6"
                  className="animate-dash-flow opacity-90"
                />
              )}
              {blockedLinePoints && (
                <polyline
                  points={blockedLinePoints}
                  fill="none"
                  stroke="#EF4444"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray="5 5"
                  className="opacity-65"
                />
              )}
            </svg>
          )}

          {/* Exiting Animated Ghost Arrows */}
          {exitingArrows.map((info) => (
            <ExitingArrowGhost
              key={info.arrow.id}
              info={info}
              cellSize={metrics.cellSize}
              gapSize={gapPx}
            />
          ))}

          {/* Grid Cells */}
          {Array.from({ length: gridSize }).map((_, r) =>
            Array.from({ length: gridSize }).map((__, c) => {
              const tile = tiles[r][c];
              const arrow = arrowByPos.get(`${r},${c}`);
              const isBlockerFlash =
                blockedFeedback &&
                blockedFeedback.blockedR === r &&
                blockedFeedback.blockedC === c;

              // Base cell floor styling
              if (tile === 'WALL') {
                return (
                  <div
                    key={`${r}-${c}`}
                    className={`relative rounded-xl bg-[#0F172A] shadow-[inset_0_-3px_0_rgba(255,255,255,0.08),0_2px_4px_rgba(15,23,42,0.18)] flex items-center justify-center`}
                    aria-label="Blocked wall"
                  >
                    <div className="w-2/5 h-2/5 rounded-md bg-slate-800/90 border border-slate-700/60" />
                  </div>
                );
              }

              if (tile === 'LOCK') {
                return (
                  <div
                    key={`${r}-${c}`}
                    className={`relative rounded-xl flex items-center justify-center transition-all duration-200 ${
                      locksActive
                        ? 'bg-[#FEF3C7] border-2 border-[#F59E0B] shadow-[0_3px_0_#D97706]'
                        : 'bg-[#ECFDF5] border border-[#A7F3D0]'
                    } ${justUnlocked ? 'scale-95' : ''}`}
                    aria-label={locksActive ? 'Locked gate' : 'Unlocked gate'}
                  >
                    {locksActive ? (
                      <Lock className="w-[46%] h-[46%] text-[#B45309]" strokeWidth={2.4} />
                    ) : (
                      <Unlock className="w-[42%] h-[42%] text-[#10B981] opacity-60" strokeWidth={2.2} />
                    )}
                    {isBlockerFlash && (
                      <span className="absolute inset-0 rounded-xl ring-4 ring-red-400/80 animate-blocker-flash pointer-events-none" />
                    )}
                  </div>
                );
              }

              if (tile === 'DEFLECT_NE' || tile === 'DEFLECT_NW') {
                return (
                  <div
                    key={`${r}-${c}`}
                    className="relative rounded-xl bg-[#E0F2FE] border border-[#BAE6FD] flex items-center justify-center shadow-[inset_0_1px_2px_rgba(255,255,255,0.8)]"
                    aria-label={
                      tile === 'DEFLECT_NE' ? 'Diagonal deflector slash' : 'Diagonal deflector backslash'
                    }
                  >
                    <svg viewBox="0 0 40 40" className="w-[72%] h-[72%]" aria-hidden="true">
                      {tile === 'DEFLECT_NE' ? (
                        <line
                          x1="9"
                          y1="31"
                          x2="31"
                          y2="9"
                          stroke="#0284C7"
                          strokeWidth="5.5"
                          strokeLinecap="round"
                        />
                      ) : (
                        <line
                          x1="9"
                          y1="9"
                          x2="31"
                          y2="31"
                          stroke="#0284C7"
                          strokeWidth="5.5"
                          strokeLinecap="round"
                        />
                      )}
                    </svg>
                  </div>
                );
              }

              // Empty Floor Cell (may contain an ArrowPiece)
              if (!arrow) {
                return (
                  <div
                    key={`${r}-${c}`}
                    className="rounded-xl bg-[#F1F5F9] border border-slate-200/70 shadow-[inset_0_1px_2px_rgba(15,23,42,0.04)]"
                  />
                );
              }

              const isBumping = blockedFeedback?.arrowId === arrow.id;
              const isHinted = hintArrowId === arrow.id;
              const isClear = validIds.has(arrow.id);

              const arrowBg =
                arrow.variant === 'BLUE'
                  ? 'bg-[#2563EB] hover:bg-[#1D4ED8] shadow-[0_4px_0_#1E40AF] active:translate-y-[2px] active:shadow-[0_2px_0_#1E40AF]'
                  : arrow.variant === 'ORANGE'
                    ? 'bg-[#F97316] hover:bg-[#EA580C] shadow-[0_4px_0_#C2410C] active:translate-y-[2px] active:shadow-[0_2px_0_#C2410C]'
                    : 'bg-[#10B981] hover:bg-[#059669] shadow-[0_4px_0_#047857] active:translate-y-[2px] active:shadow-[0_2px_0_#047857]';

              return (
                <div key={`${r}-${c}`} className="relative rounded-xl bg-[#F1F5F9]">
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onArrowTap(arrow)}
                    aria-label={`${arrow.variant.toLowerCase()} arrow at row ${r + 1} column ${c + 1} pointing ${arrow.dir.toLowerCase()}${isClear ? '' : ''}`}
                    className={`relative w-full h-full rounded-xl flex items-center justify-center transition-transform duration-150 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-slate-900 focus-visible:ring-offset-2 cursor-pointer ${arrowBg} ${
                      isBumping ? `animate-bump-${blockedFeedback.dir}` : ''
                    } ${isHinted ? 'ring-4 ring-emerald-400 ring-offset-2 z-20' : ''}`}
                  >
                    <ArrowGlyph variant={arrow.variant} dir={arrow.dir} />

                    {isHinted && (
                      <span
                        className="absolute -inset-1.5 rounded-2xl border-2 border-emerald-400 animate-hint-pulse pointer-events-none"
                        aria-hidden="true"
                      />
                    )}
                    {isBlockerFlash && (
                      <span
                        className="absolute inset-0 rounded-xl ring-4 ring-red-400/90 animate-blocker-flash pointer-events-none"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
