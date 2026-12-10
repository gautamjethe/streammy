import React, { useEffect, useId, useMemo, useRef, useState } from 'react';

/**
 * Small dependency-free SVG charts for the analytics pages.
 * Single series each, in the brand purple (validated: contrast >= 3:1 on white).
 * Every chart has a hover/focus tooltip and a "Show as table" view, so no value depends on hover.
 */

const SERIES = '#A78BFA';
const GRID = '#232733';
const AXIS_TEXT = '#8A91A3';
const TEXT = '#ECEEF3';

export interface Point {
    x: number;
    y: number;
}

function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
    const ref = useRef<T | null>(null);
    const [width, setWidth] = useState(600);
    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        const ro = new ResizeObserver(([entry]) => setWidth(Math.max(240, Math.floor(entry.contentRect.width))));
        ro.observe(el);
        return () => ro.disconnect();
    }, []);
    return [ref, width];
}

/** 0, nice step, ... covering max with ~4 gridlines. */
function niceTicks(max: number, count = 4): number[] {
    if (max <= 0) return [0, 1];
    const raw = max / count;
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
    const ticks: number[] = [];
    for (let v = 0; v <= max + step * 0.001; v += step) ticks.push(Math.round(v * 1000) / 1000);
    if (ticks[ticks.length - 1] < max) ticks.push(ticks[ticks.length - 1] + step);
    return ticks;
}

function compact(n: number): string {
    return Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 }).format(n);
}

interface TableProps {
    caption: string;
    columns: [string, string];
    rows: [string, string][];
}

function ChartTable({ caption, columns, rows }: TableProps) {
    return (
        <details className="mt-2 text-xs">
            <summary className="cursor-pointer select-none font-semibold text-[#A78BFA] w-fit">Show as table</summary>
            <div className="mt-2 max-h-64 overflow-auto rounded-xl border border-[#1C1F28]">
                <table className="w-full text-left">
                    <caption className="sr-only">{caption}</caption>
                    <thead className="bg-[#0D0F14] sticky top-0">
                        <tr>
                            <th scope="col" className="px-3 py-1.5 font-bold text-[#9AA1B2]">{columns[0]}</th>
                            <th scope="col" className="px-3 py-1.5 font-bold text-[#9AA1B2] text-right">{columns[1]}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map(([a, b], i) => (
                            <tr key={i} className="border-t border-[#1C1F28]">
                                <td className="px-3 py-1 text-[#ECEEF3]">{a}</td>
                                <td className="px-3 py-1 text-[#ECEEF3] text-right tabular-nums">{b}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </details>
    );
}

function Tooltip({ left, top, value, label, width }: { left: number; top: number; value: string; label: string; width: number }) {
    // Keep it inside the chart box
    const flip = left > width - 140;
    return (
        <div
            className="pointer-events-none absolute z-10 rounded-lg bg-[#12141A] border border-[#232733] shadow-lg px-2.5 py-1.5 text-xs whitespace-nowrap"
            style={{ left, top, transform: `translate(${flip ? 'calc(-100% - 10px)' : '10px'}, -50%)` }}
            role="status"
        >
            <div className="font-bold text-[#ECEEF3] tabular-nums">{value}</div>
            <div className="text-[#9AA1B2]">{label}</div>
        </div>
    );
}

interface SeriesChartProps {
    points: Point[];
    /** Label for an x value, e.g. "1:05 in" */
    formatX: (x: number) => string;
    /** Value text, e.g. "42 viewers" */
    formatY: (y: number) => string;
    /** Accessible name / table caption */
    title: string;
    columns: [string, string];
    height?: number;
    /** Domain end for x (defaults to the last point) */
    xMax?: number;
}

const PAD = { top: 12, right: 12, bottom: 26, left: 40 };

function xTicks(xMax: number, plotW: number): number[] {
    const count = Math.max(2, Math.min(6, Math.floor(plotW / 110)));
    return niceTicks(xMax, count).filter((t) => t <= xMax);
}

/** Line + soft area over time, crosshair tooltip that snaps to the nearest point. */
export function AreaChart({ points, formatX, formatY, title, columns, height = 220, xMax }: SeriesChartProps) {
    const [ref, width] = useWidth<HTMLDivElement>();
    const [active, setActive] = useState<number | null>(null);
    const gradId = useId().replace(/:/g, '');

    const domainX = Math.max(1, xMax ?? points[points.length - 1]?.x ?? 1);
    const ticksY = niceTicks(Math.max(1, ...points.map((p) => p.y)));
    const maxY = ticksY[ticksY.length - 1];
    const plotW = width - PAD.left - PAD.right;
    const plotH = height - PAD.top - PAD.bottom;
    const sx = (x: number) => PAD.left + (x / domainX) * plotW;
    const sy = (y: number) => PAD.top + plotH - (y / maxY) * plotH;

    const line = points.map((p, i) => `${i ? 'L' : 'M'}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join('');
    const area = points.length
        ? `${line}L${sx(points[points.length - 1].x).toFixed(1)},${sy(0)}L${sx(points[0].x).toFixed(1)},${sy(0)}Z`
        : '';

    const nearest = (clientX: number, rect: DOMRect) => {
        const x = ((clientX - rect.left - PAD.left) / plotW) * domainX;
        let best = 0;
        points.forEach((p, i) => {
            if (Math.abs(p.x - x) < Math.abs(points[best].x - x)) best = i;
        });
        return best;
    };

    const p = active !== null ? points[active] : null;

    return (
        <div ref={ref} className="relative w-full">
            <svg
                width={width}
                height={height}
                role="img"
                aria-label={title}
                tabIndex={0}
                className="block outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] rounded-lg"
                onPointerMove={(e) => points.length && setActive(nearest(e.clientX, e.currentTarget.getBoundingClientRect()))}
                onPointerLeave={() => setActive(null)}
                onBlur={() => setActive(null)}
                onKeyDown={(e) => {
                    if (!points.length) return;
                    if (e.key === 'ArrowRight') setActive((a) => Math.min(points.length - 1, (a ?? -1) + 1));
                    if (e.key === 'ArrowLeft') setActive((a) => Math.max(0, (a ?? points.length) - 1));
                }}
            >
                <defs>
                    <linearGradient id={gradId} x1="0" x2="0" y1="0" y2="1">
                        <stop offset="0%" stopColor={SERIES} stopOpacity={0.18} />
                        <stop offset="100%" stopColor={SERIES} stopOpacity={0.02} />
                    </linearGradient>
                </defs>
                {ticksY.map((t) => (
                    <g key={t}>
                        <line x1={PAD.left} x2={width - PAD.right} y1={sy(t)} y2={sy(t)} stroke={GRID} strokeWidth={1} />
                        <text x={PAD.left - 6} y={sy(t)} dy="0.32em" textAnchor="end" fontSize={10} fill={AXIS_TEXT}>
                            {compact(t)}
                        </text>
                    </g>
                ))}
                {xTicks(domainX, plotW).map((t) => (
                    <text key={t} x={sx(t)} y={height - 8} textAnchor="middle" fontSize={10} fill={AXIS_TEXT}>
                        {formatX(t)}
                    </text>
                ))}
                {points.length > 0 && (
                    <>
                        <path d={area} fill={`url(#${gradId})`} />
                        <path d={line} fill="none" stroke={SERIES} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                    </>
                )}
                {p && (
                    <>
                        <line x1={sx(p.x)} x2={sx(p.x)} y1={PAD.top} y2={PAD.top + plotH} stroke={AXIS_TEXT} strokeWidth={1} />
                        <circle cx={sx(p.x)} cy={sy(p.y)} r={4.5} fill={SERIES} stroke="#12141A" strokeWidth={2} />
                    </>
                )}
            </svg>
            {p && <Tooltip left={sx(p.x)} top={sy(p.y)} value={formatY(p.y)} label={formatX(p.x)} width={width} />}
            <ChartTable caption={title} columns={columns} rows={points.map((q) => [formatX(q.x), formatY(q.y)])} />
        </div>
    );
}

/** Vertical bars, one per bucket (x = bucket start, width = bucket size). Each bar is its own hover target. */
export function BarChart({ points, formatX, formatY, title, columns, height = 200, xMax, bucket = 1 }: SeriesChartProps & { bucket?: number }) {
    const [ref, width] = useWidth<HTMLDivElement>();
    const [active, setActive] = useState<number | null>(null);

    const domainX = Math.max(bucket, xMax ?? (points[points.length - 1]?.x ?? 0) + bucket);
    const ticksY = niceTicks(Math.max(1, ...points.map((p) => p.y)));
    const maxY = ticksY[ticksY.length - 1];
    const plotW = width - PAD.left - PAD.right;
    const plotH = height - PAD.top - PAD.bottom;
    const sx = (x: number) => PAD.left + (x / domainX) * plotW;
    const sy = (y: number) => PAD.top + plotH - (y / maxY) * plotH;
    const slot = (bucket / domainX) * plotW;
    // 2px surface gap between neighbours; never thinner than 1px
    // Capped at 56px so a handful of bars doesn't turn into wide blocks; centred in its slot
    const barW = Math.min(56, Math.max(1, slot - 2));
    const inset = (slot - barW) / 2;
    const r = Math.min(4, barW / 2);

    const p = active !== null ? points[active] : null;

    return (
        <div ref={ref} className="relative w-full">
            <svg width={width} height={height} role="img" aria-label={title} className="block" onPointerLeave={() => setActive(null)}>
                {ticksY.map((t) => (
                    <g key={t}>
                        <line x1={PAD.left} x2={width - PAD.right} y1={sy(t)} y2={sy(t)} stroke={GRID} strokeWidth={1} />
                        <text x={PAD.left - 6} y={sy(t)} dy="0.32em" textAnchor="end" fontSize={10} fill={AXIS_TEXT}>
                            {compact(t)}
                        </text>
                    </g>
                ))}
                {xTicks(domainX, plotW).map((t) => (
                    <text key={t} x={sx(t)} y={height - 8} textAnchor="middle" fontSize={10} fill={AXIS_TEXT}>
                        {formatX(t)}
                    </text>
                ))}
                {points.map((q, i) => {
                    const x = sx(q.x) + Math.max(1, inset);
                    const y = sy(q.y);
                    const h = Math.max(0, sy(0) - y);
                    const rr = Math.min(r, h);
                    // Rounded top, square base anchored to the baseline
                    const d = `M${x},${sy(0)}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + barW - rr}Q${x + barW},${y} ${x + barW},${y + rr}V${sy(0)}Z`;
                    return (
                        <g key={q.x}>
                            <path d={d} fill={SERIES} opacity={active === null || active === i ? 1 : 0.55} />
                            {/* Hit target taller and wider than the bar */}
                            <rect
                                x={sx(q.x)}
                                y={PAD.top}
                                width={Math.max(slot, 6)}
                                height={plotH}
                                fill="transparent"
                                tabIndex={0}
                                aria-label={`${formatX(q.x)}: ${formatY(q.y)}`}
                                onPointerEnter={() => setActive(i)}
                                onFocus={() => setActive(i)}
                                onBlur={() => setActive(null)}
                                className="outline-none"
                            />
                        </g>
                    );
                })}
            </svg>
            {p && <Tooltip left={sx(p.x) + slot / 2} top={sy(p.y)} value={formatY(p.y)} label={formatX(p.x)} width={width} />}
            <ChartTable caption={title} columns={columns} rows={points.map((q) => [formatX(q.x), formatY(q.y)])} />
        </div>
    );
}

/** Ranked horizontal bars with labels and values as text (no hover needed). */
export function RankedBars({ items, formatValue, title }: { items: { label: string; value: number }[]; formatValue: (v: number) => string; title: string }) {
    const max = Math.max(1, ...items.map((i) => i.value));
    const sorted = useMemo(() => [...items].sort((a, b) => b.value - a.value), [items]);
    return (
        <ul className="space-y-2.5" aria-label={title}>
            {sorted.map((item) => (
                <li key={item.label} className="text-xs">
                    <div className="flex justify-between gap-3 mb-1">
                        <span className="font-semibold truncate" style={{ color: TEXT }}>{item.label}</span>
                        <span className="font-bold tabular-nums shrink-0" style={{ color: TEXT }}>{formatValue(item.value)}</span>
                    </div>
                    <div className="h-2 rounded-full bg-[#181B23]">
                        <div className="h-2 rounded-full" style={{ width: `${(item.value / max) * 100}%`, backgroundColor: SERIES }} />
                    </div>
                </li>
            ))}
        </ul>
    );
}

/** "1:05" style offset from minutes into the stream. */
export function formatMinutesIn(minutes: number): string {
    const m = Math.max(0, Math.round(minutes));
    return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
}

export function formatDuration(seconds: number): string {
    const s = Math.max(0, Math.round(seconds));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}m ${s % 60}s`;
    return `${s}s`;
}
