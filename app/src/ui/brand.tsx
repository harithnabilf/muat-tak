// The Muat Tak? logo. The mark is a room seen from above, as on a floor plan, with a golden sofa inside it: clear
// of the walls and with space in front of it to walk. It fits. The "?" shares the sofa's gold.

/** The room's outline, in a 64 × 64 box, and the sofa from above: its back along the bottom, an arm each side. */
const ROOM = { x: 7, y: 7, w: 50, h: 50, rx: 13 };
const SOFA = 'M16 33a3 3 0 0 1 3-3h3v10h20V30h3a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H19a3 3 0 0 1-3-3z';
export const MARK_PATH = `M${ROOM.x + ROOM.rx} ${ROOM.y}h${ROOM.w - 2 * ROOM.rx}a${ROOM.rx} ${ROOM.rx} 0 0 1 ${ROOM.rx} ${ROOM.rx}v${ROOM.h - 2 * ROOM.rx}a${ROOM.rx} ${ROOM.rx} 0 0 1 -${ROOM.rx} ${ROOM.rx}h-${ROOM.w - 2 * ROOM.rx}a${ROOM.rx} ${ROOM.rx} 0 0 1 -${ROOM.rx} -${ROOM.rx}v-${ROOM.h - 2 * ROOM.rx}a${ROOM.rx} ${ROOM.rx} 0 0 1 ${ROOM.rx} -${ROOM.rx}z`;

const WORD =
  'M131.41 90.75H146.16V56.18C146.16 51.35 145.91 43.2 145.72 35.48C148.21 43.63 150.65 51.69 152.16 56.18L164.62 90.75H176.82L189.13 56.18C190.69 51.54 193.23 42.95 195.72 34.46C195.52 42.46 195.23 51.11 195.23 56.18V90.75H209.93V18H188L176.14 51.89C174.82 56.18 172.53 63.85 170.77 70.1C169.01 63.85 166.71 56.18 165.35 51.89L153.34 18H131.41ZM235.59 91.83C243.01 91.83 248.24 88.51 251.7 82.65V90.75H265.81V39.19H251.46V67.85C251.46 75.86 247.31 79.43 241.35 79.43C235.35 79.43 231.88 75.76 231.88 68.83V39.19H217.47V71.47C217.47 84.5 224.6 91.83 235.59 91.83ZM288.79 91.63C296.7 91.63 301.14 88.51 303.88 83.48H304.07V90.75H318.14V55.79C318.14 44.76 310.03 38.12 295.92 38.12C281.76 38.12 273.36 44.86 272.73 55.5H286.25C286.59 51.54 290.11 48.81 295.48 48.81C300.75 48.81 303.93 51.45 303.93 55.26V55.6C303.93 58.92 300.61 59.36 291.18 60.29C280.44 61.26 271.07 64.58 271.07 76.2C271.07 86.51 278.49 91.63 288.79 91.63ZM292.8 81.62C287.96 81.62 284.84 79.47 284.84 75.81C284.84 71.71 288.74 69.81 293.67 69.07C298.31 68.34 302.37 67.66 304.03 66.73V71.91C304.03 77.47 299.73 81.62 292.8 81.62ZM354.93 39.19H344.38V25.13H329.98V39.19H321.09V50.47H329.98V77.08C329.98 86.46 335.21 90.75 346.53 90.75H354.93V79.47H349.41C345.51 79.47 344.38 78.35 344.38 74.84V50.47H354.93ZM374.71 30.89H396.78V90.75H411.82V30.89H433.84V18H374.71ZM453.89 91.63C461.8 91.63 466.24 88.51 468.98 83.48H469.17V90.75H483.24V55.79C483.24 44.76 475.13 38.12 461.02 38.12C446.86 38.12 438.46 44.86 437.83 55.5H451.35C451.69 51.54 455.21 48.81 460.58 48.81C465.85 48.81 469.03 51.45 469.03 55.26V55.6C469.03 58.92 465.71 59.36 456.28 60.29C445.54 61.26 436.17 64.58 436.17 76.2C436.17 86.51 443.59 91.63 453.89 91.63ZM457.89 81.62C453.06 81.62 449.94 79.47 449.94 75.81C449.94 71.71 453.84 69.81 458.77 69.07C463.41 68.34 467.46 67.66 469.13 66.73V71.91C469.13 77.47 464.83 81.62 457.89 81.62ZM490.39 90.75H504.8V74.4L508.95 69.81L524.13 90.75H540.98L519.74 61.55L539.9 39.19H523.01L504.94 58.92H504.8V18H490.39Z';
const QUESTION =
  'M560.75 69.32H573.69V66.24C573.69 60.58 577.06 58.14 583.17 54.08C589.66 49.74 592.98 43.78 592.98 36.46C592.98 25.03 583.02 16.93 568.71 16.93C553.58 16.93 543.47 26.59 543.47 40.31H557.29C557.29 33.14 561.58 28.69 568.57 28.69C574.91 28.69 578.97 32.26 578.97 37.73C578.97 41.54 576.96 45.15 571.98 48.18C564.37 52.62 560.75 55.55 560.75 65.27ZM567.39 91.63C571.98 91.63 575.7 87.97 575.7 83.33C575.7 78.74 571.98 75.03 567.39 75.03C562.8 75.03 559.09 78.74 559.09 83.33C559.09 87.97 562.8 91.63 567.39 91.63Z';

type Tone = 'light' | 'dark' | 'white';
const INK: Record<Tone, string> = { light: '#0A0A0A', dark: '#FFFFFF', white: '#FFFFFF' };
const ACC: Record<Tone, string> = { light: '#A0701F', dark: '#A0701F', white: '#FFFFFF' };

function MarkShapes({ tone }: { tone: Tone }) {
  return (
    <>
      <path className="mk-r" pathLength={1} d={MARK_PATH} fill="none" stroke={INK[tone]} strokeWidth={6} />
      <path className="mk-bx" d={SOFA} fill={ACC[tone]} />
    </>
  );
}

/** The mark alone. `draw` plays the reveal: the room is drawn, then the piece drops in. */
export function Mark({ size = 28, tone = 'light', draw = false, className }: { size?: number; tone?: Tone; draw?: boolean; className?: string }) {
  return (
    <svg viewBox="3 3 58 58" width={size} height={size} className={`${className ?? ''}${draw ? ' mk-draw' : ''}`} aria-hidden="true">
      <MarkShapes tone={tone} />
    </svg>
  );
}

/** Mark and wordmark together. */
export function Logo({ height = 26, tone = 'light', label = 'Muat Tak?' }: { height?: number; tone?: Tone; label?: string }) {
  return (
    <svg viewBox="18 10 578 89" height={height} width={height * (578 / 89)} role="img" aria-label={label} className="logo">
      <g transform="translate(14.5 6.5) scale(1.5)"><MarkShapes tone={tone} /></g>
      <path d={WORD} fill={INK[tone]} />
      <path d={QUESTION} fill={ACC[tone]} />
    </svg>
  );
}
