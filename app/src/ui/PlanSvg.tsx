// A precise top-down plan of the room: the Muat Pass, print, and the room editor (with drag).
import { useId, useRef } from 'react';
import type { Room } from '../data/types';
import { footprint, frontDir, itemDoorSwings, roomDoorSwings, type MuatResult, type Placed } from '../muat/roomChecks';
import { dirOf, matCorners, qiblaInRoom } from '../muat/prayer';

const WALL_T: [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, -1]];
export function wallStart(room: Pick<Room, 'width' | 'depth'>, wall: number): [number, number] {
  return wall === 0 ? [0, 0] : wall === 1 ? [room.width, 0] : wall === 2 ? [room.width, room.depth] : [0, room.depth];
}
/** Two plan points of a stretch along a wall, from `offset` for `len` cm. */
export function alongWall(room: Pick<Room, 'width' | 'depth'>, wall: number, offset: number, len: number): [[number, number], [number, number]] {
  const [sx, sy] = wallStart(room, wall), [tx, ty] = WALL_T[wall];
  return [[sx + tx * offset, sy + ty * offset], [sx + tx * (offset + len), sy + ty * (offset + len)]];
}

interface Props {
  room: Room;
  item: Placed | null;
  result: MuatResult | null;
  width?: number;
  /** Editor mode: highlight one fixed item and let the user drag fixed items. */
  selected?: string | null;
  onSelect?: (id: string | null) => void;
  onMoveFixed?: (id: string, x: number, y: number) => void;
  /** A corner to mark: the point a distance along a wall is measured from. */
  marker?: [number, number] | null;
}

export function PlanSvg({ room, item, result, width = 420, selected, onSelect, onMoveFixed, marker }: Props) {
  const pad = 30;
  const scale = (width - 2 * pad) / Math.max(room.width, 1);
  const H = room.depth * scale + 2 * pad;
  const X = (x: number) => pad + x * scale;
  const Y = (y: number) => pad + (room.depth - y) * scale; // plan y up
  const rect = (r: { x0: number; y0: number; x1: number; y1: number }) => ({ x: X(r.x0), y: Y(r.y1), width: (r.x1 - r.x0) * scale, height: (r.y1 - r.y0) * scale });
  const swings = [...roomDoorSwings(room), ...room.fixed.flatMap(itemDoorSwings)];
  // A small arrow inside the front edge: the side you stand at to use it. Beds get none (either long side).
  const front = (it: Pick<Placed, 'x' | 'y' | 'l' | 'w' | 'rot'>, fill: string) => {
    const f = footprint(it), [fx, fy] = frontDir(it.rot);
    const dx = fx, dy = -fy; // plan y is up, svg y is down
    const tip = [X((f.x0 + f.x1) / 2 + fx * (f.x1 - f.x0) / 2) - dx * 3, Y((f.y0 + f.y1) / 2 + fy * (f.y1 - f.y0) / 2) - dy * 3];
    const base = [tip[0] - dx * 8, tip[1] - dy * 8];
    const pts = [tip, [base[0] - dy * 6, base[1] + dx * 6], [base[0] + dy * 6, base[1] - dx * 6]].map((p) => p.join(',')).join(' ');
    return <polygon points={pts} fill={fill} pointerEvents="none"><title>Front</title></polygon>;
  };
  const svg = useRef<SVGSVGElement>(null);
  // Marker ids unique to this plan: a page can show several, and a hidden one's markers don't draw.
  const uid = useId().replace(/:/g, '');
  const head = (tight: boolean) => `url(#${uid}-qibla${tight ? '-tight' : ''})`;
  const drag = useRef<{ id: string; dx: number; dy: number } | null>(null);

  const toPlan = (e: React.PointerEvent): [number, number] => {
    const r = svg.current!.getBoundingClientRect();
    const sx = ((e.clientX - r.left) / r.width) * width, sy = ((e.clientY - r.top) / r.height) * H;
    return [(sx - pad) / scale, room.depth - (sy - pad) / scale];
  };
  const onMove = (e: React.PointerEvent) => {
    if (!drag.current || !onMoveFixed) return;
    const [px, py] = toPlan(e);
    const f = room.fixed.find((x) => x.id === drag.current!.id);
    if (!f) return;
    const fp = footprint({ ...f, x: 0, y: 0 });
    const x = Math.min(room.width - fp.x1, Math.max(fp.x1, Math.round((px - drag.current.dx) / 5) * 5));
    const y = Math.min(room.depth - fp.y1, Math.max(fp.y1, Math.round((py - drag.current.dy) / 5) * 5));
    onMoveFixed(f.id, x, y);
  };

  return (
    <svg ref={svg} viewBox={`0 0 ${width} ${H}`} width="100%" role="img" aria-label="Room plan" style={{ touchAction: onMoveFixed ? 'none' : undefined, userSelect: 'none' }}
      onPointerMove={onMove} onPointerUp={() => { drag.current = null; }} onPointerLeave={() => { drag.current = null; }}
      onPointerDown={(e) => { if (e.target === svg.current) onSelect?.(null); }}>
      <defs>
        {[[`${uid}-qibla`, '#1d7d3a'], [`${uid}-qibla-tight`, '#9a5b00']].map(([id, c]) => (
          <marker key={id} id={id} viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4" markerHeight="4" orient="auto">
            <path d="M0 0 L10 5 L0 10 z" fill={c} />
          </marker>
        ))}
      </defs>
      <rect x={X(0)} y={Y(room.depth)} width={room.width * scale} height={room.depth * scale} fill="#faf8f4" stroke="#1d1d1f" strokeWidth={3} />
      {room.windows.map((w) => {
        const [a, b] = alongWall(room, w.wall, w.offset, w.width);
        return <line key={w.id} x1={X(a[0])} y1={Y(a[1])} x2={X(b[0])} y2={Y(b[1])} stroke="#64a8f0" strokeWidth={6} />;
      })}
      {room.doors.map((d) => {
        const [a, b] = alongWall(room, d.wall, d.offset, d.width);
        return <line key={d.id} x1={X(a[0])} y1={Y(a[1])} x2={X(b[0])} y2={Y(b[1])} stroke="#faf8f4" strokeWidth={6} />;
      })}
      {swings.map((s) => {
        const ok = (result?.swings.find((r) => r.swing.id === s.id)?.maxAngle ?? 90) >= 90;
        const end = [s.hinge[0] + s.width * s.open[0], s.hinge[1] + s.width * s.open[1]];
        const start = [s.hinge[0] + s.width * s.closed[0], s.hinge[1] + s.width * s.closed[1]];
        const sweep = s.closed[0] * s.open[1] - s.closed[1] * s.open[0] > 0 ? 0 : 1;
        return (
          <path key={s.id} d={`M ${X(s.hinge[0])} ${Y(s.hinge[1])} L ${X(start[0])} ${Y(start[1])} A ${s.width * scale} ${s.width * scale} 0 0 ${sweep} ${X(end[0])} ${Y(end[1])} Z`}
            fill={ok ? 'rgba(142,142,147,0.12)' : 'rgba(255,59,48,0.25)'} stroke={ok ? '#8e8e93' : '#d70015'} strokeDasharray={ok ? '4 3' : undefined} pointerEvents="none" />
        );
      })}
      {room.doors.filter((d) => !d.swingsIn).map((d) => {
        const [a, b] = alongWall(room, d.wall, d.offset, d.width);
        return <text key={`${d.id}-out`} x={X((a[0] + b[0]) / 2)} y={Y((a[1] + b[1]) / 2) + (d.wall === 0 ? 14 : -6)} textAnchor="middle" fontSize={10} fill="#6e6e73">opens out</text>;
      })}
      {result?.prayer?.spot && (() => {
        // The prayer mat on its clear spot, the arrow from its back to its front (towards the qibla).
        const sp = result.prayer.spot, tight = result.prayer.state === 'close';
        const c = matCorners(sp.x, sp.y, sp.angle, sp.w, sp.l);
        const [ux, uy] = dirOf(sp.angle), a = sp.l * 0.32;
        const col = tight ? '#9a5b00' : '#1d7d3a';
        return (
          <g pointerEvents="none" aria-label="Prayer mat facing the qibla">
            <polygon points={c.map(([x, y]) => `${X(x)},${Y(y)}`).join(' ')} fill={tight ? 'rgba(199,119,0,0.14)' : 'rgba(29,125,58,0.13)'} stroke={col} strokeWidth={1.5} />
            <line x1={X(sp.x - ux * a)} y1={Y(sp.y - uy * a)} x2={X(sp.x + ux * a)} y2={Y(sp.y + uy * a)} stroke={col} strokeWidth={2} markerEnd={head(tight)} />
          </g>
        );
      })()}
      {room.fixed.map((f) => {
        const r = rect(footprint(f));
        const sel = selected === f.id;
        // The name sits a little back from the front arrow so the two don't overlap.
        const [bx, by] = f.kind === 'bed' ? [0, 0] : frontDir(f.rot);
        return (
          <g key={f.id} style={{ cursor: onMoveFixed ? 'grab' : undefined }}
            onPointerDown={(e) => {
              if (!onMoveFixed) return;
              e.stopPropagation();
              (e.target as Element).setPointerCapture?.(e.pointerId);
              const [px, py] = toPlan(e);
              drag.current = { id: f.id, dx: px - f.x, dy: py - f.y };
              onSelect?.(f.id);
            }}>
            <rect {...r} fill={sel ? 'rgba(160,112,31,0.16)' : '#e9e4da'} stroke={sel ? '#a0701f' : '#86868b'} strokeWidth={sel ? 2 : 1} />
            <text x={r.x + r.width / 2 - bx * 5} y={r.y + r.height / 2 + by * 5} textAnchor="middle" dominantBaseline="middle" fontSize={12} fill="#515154" pointerEvents="none">{f.label}</text>
            {f.kind !== 'bed' && front(f, sel ? '#a0701f' : '#86868b')}
          </g>
        );
      })}
      {item && result && (() => {
        const r = rect(footprint(item));
        const bad = result.overlaps.length > 0;
        return (
          <g>
            <rect {...r} fill={bad ? 'rgba(217,58,54,0.22)' : 'rgba(160,112,31,0.16)'} stroke={bad ? '#d70015' : '#1d1d1f'} strokeWidth={2} />
            <text x={r.x + r.width / 2} y={r.y + r.height / 2 - 7} textAnchor="middle" fontSize={12} fontWeight={700} fill="#1d1d1f">{item.label}</text>
            <text x={r.x + r.width / 2} y={r.y + r.height / 2 + 9} textAnchor="middle" fontSize={11} fill="#515154">{Math.round(item.l)} × {Math.round(item.w)} cm</text>
            {!item.bothSides && front(item, '#1d1d1f')}
          </g>
        );
      })()}
      {result?.walkways.filter((w) => w.pinch && w.width !== null).map((w) => (
        <g key={w.target} pointerEvents="none">
          <circle cx={X(w.pinch!.x)} cy={Y(w.pinch!.y)} r={w.pinch!.r * scale} fill="none" stroke={w.state === 'red' ? '#d70015' : w.state === 'amber' ? '#c77700' : '#1d7d3a'} strokeDasharray="3 3" />
          <text x={X(w.pinch!.x)} y={Y(w.pinch!.y) + 4} textAnchor="middle" fontSize={11} fontWeight={600} fill="#1d1d1f">{w.width}</text>
        </g>
      ))}
      {room.prayer && (() => {
        // Which way the qibla is, in the top corner, whether or not a mat fits.
        const ang = qiblaInRoom({ ...room.prayer, heading: room.prayer.heading ?? room.heading ?? null });
        const cx = width - 20, cy = 16, r = 11;
        if (ang === null) return <text x={width - 6} y={20} textAnchor="end" fontSize={10} fill="#6e6e73">Qibla not set</text>;
        const [ux, uy] = dirOf(ang);
        return (
          <g pointerEvents="none" aria-label={`Qibla direction, ${Math.round(ang)} degrees clockwise from facing the far wall`}>
            <circle cx={cx} cy={cy} r={r} fill="#fff" stroke="#c7c7cc" />
            <line x1={cx - ux * (r - 3)} y1={cy + uy * (r - 3)} x2={cx + ux * (r - 4)} y2={cy - uy * (r - 4)} stroke="#1d7d3a" strokeWidth={2} markerEnd={head(false)} />
            <text x={cx - r - 4} y={cy + 4} textAnchor="end" fontSize={10} fontWeight={600} fill="#1d7d3a">Qibla</text>
          </g>
        );
      })()}
      {marker && <circle cx={X(marker[0])} cy={Y(marker[1])} r={7} fill="#0a84ff" stroke="#fff" strokeWidth={2} pointerEvents="none" />}
      <text x={X(room.width / 2)} y={H - 8} textAnchor="middle" fontSize={11} fill="#6e6e73">{Math.round(room.width)} cm</text>
      <text x={12} y={Y(room.depth / 2)} fontSize={11} fill="#6e6e73" transform={`rotate(-90 12 ${Y(room.depth / 2)})`} textAnchor="middle">{Math.round(room.depth)} cm</text>
    </svg>
  );
}
