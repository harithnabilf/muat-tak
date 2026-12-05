// A precise top-down plan of the room, for the Muat Pass and print.
import type { Room } from '../data/types';
import { footprint, itemDoorSwings, roomDoorSwings, type MuatResult, type Placed } from '../muat/roomChecks';

export function PlanSvg({ room, item, result, width = 420 }: { room: Room; item: Placed | null; result: MuatResult; width?: number }) {
  const pad = 24;
  const scale = (width - 2 * pad) / room.width;
  const H = room.depth * scale + 2 * pad;
  const X = (x: number) => pad + x * scale;
  const Y = (y: number) => pad + (room.depth - y) * scale; // plan y up
  const rect = (r: { x0: number; y0: number; x1: number; y1: number }) => ({ x: X(r.x0), y: Y(r.y1), width: (r.x1 - r.x0) * scale, height: (r.y1 - r.y0) * scale });
  const swings = [...roomDoorSwings(room), ...room.fixed.flatMap(itemDoorSwings)];
  return (
    <svg viewBox={`0 0 ${width} ${H}`} width="100%" role="img" aria-label="Room plan">
      <rect x={X(0)} y={Y(room.depth)} width={room.width * scale} height={room.depth * scale} fill="#faf8f4" stroke="#1d1d1f" strokeWidth={3} />
      {room.doors.map((d) => {
        const along = d.wall === 0 ? [X(d.offset), Y(0), X(d.offset + d.width), Y(0)] : null;
        return along ? <line key={d.id} x1={along[0]} y1={along[1]} x2={along[2]} y2={along[3]} stroke="#faf8f4" strokeWidth={5} /> : null;
      })}
      {swings.map((s) => {
        const ok = (result.swings.find((r) => r.swing.id === s.id)?.maxAngle ?? 90) >= 90;
        const end = [s.hinge[0] + s.width * s.open[0], s.hinge[1] + s.width * s.open[1]];
        const start = [s.hinge[0] + s.width * s.closed[0], s.hinge[1] + s.width * s.closed[1]];
        const sweep = s.closed[0] * s.open[1] - s.closed[1] * s.open[0] > 0 ? 0 : 1;
        return (
          <g key={s.id}>
            <path d={`M ${X(s.hinge[0])} ${Y(s.hinge[1])} L ${X(start[0])} ${Y(start[1])} A ${s.width * scale} ${s.width * scale} 0 0 ${sweep} ${X(end[0])} ${Y(end[1])} Z`} fill={ok ? 'rgba(142,142,147,0.12)' : 'rgba(255,59,48,0.25)'} stroke={ok ? '#8e8e93' : '#d70015'} strokeDasharray={ok ? '4 3' : undefined} />
          </g>
        );
      })}
      {room.fixed.map((f) => {
        const r = rect(footprint(f));
        return (
          <g key={f.id}>
            <rect {...r} fill="#e9e4da" stroke="#86868b" />
            <text x={r.x + r.width / 2} y={r.y + r.height / 2} textAnchor="middle" dominantBaseline="middle" fontSize={12} fill="#515154">{f.label}</text>
          </g>
        );
      })}
      {item && (() => {
        const r = rect(footprint(item));
        const bad = result.overlaps.length > 0;
        return (
          <g>
            <rect {...r} fill={bad ? 'rgba(255,59,48,0.25)' : 'rgba(0,113,227,0.14)'} stroke={bad ? '#d70015' : '#1d1d1f'} strokeWidth={2} />
            <text x={r.x + r.width / 2} y={r.y + r.height / 2 - 7} textAnchor="middle" fontSize={12} fontWeight={700} fill="#1d1d1f">{item.label}</text>
            <text x={r.x + r.width / 2} y={r.y + r.height / 2 + 9} textAnchor="middle" fontSize={11} fill="#515154">{Math.round(item.l)} × {Math.round(item.w)} cm</text>
          </g>
        );
      })()}
      {result.walkways.filter((w) => w.pinch && w.width !== null).map((w) => (
        <g key={w.target}>
          <circle cx={X(w.pinch!.x)} cy={Y(w.pinch!.y)} r={w.pinch!.r * scale} fill="none" stroke={w.state === 'red' ? '#d70015' : w.state === 'amber' ? '#c77700' : '#1d7d3a'} strokeDasharray="3 3" />
          <text x={X(w.pinch!.x)} y={Y(w.pinch!.y) + 4} textAnchor="middle" fontSize={11} fontWeight={600} fill="#1d1d1f">{w.width}</text>
        </g>
      ))}
      <text x={X(room.width / 2)} y={H - 6} textAnchor="middle" fontSize={11} fill="#6e6e73">{room.width} cm</text>
      <text x={8} y={Y(room.depth / 2)} fontSize={11} fill="#6e6e73" transform={`rotate(-90 8 ${Y(room.depth / 2)})`} textAnchor="middle">{room.depth} cm</text>
    </svg>
  );
}
