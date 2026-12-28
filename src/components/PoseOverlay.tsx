import type { PosePoint } from "../local/pose";

// pairs of BlazePose landmark indices
const CONNECTIONS = [
  // face
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 7],
  [0, 4],
  [4, 5],
  [5, 6],
  [6, 8],
  [9, 10],
  // torso
  [11, 12],
  [11, 23],
  [12, 24],
  [23, 24],
  // arms and hands
  [11, 13],
  [13, 15],
  [15, 17],
  [15, 19],
  [15, 21],
  [17, 19],
  [12, 14],
  [14, 16],
  [16, 18],
  [16, 20],
  [16, 22],
  [18, 20],
  // legs and feet
  [23, 25],
  [25, 27],
  [27, 29],
  [27, 31],
  [29, 31],
  [24, 26],
  [26, 28],
  [28, 30],
  [28, 32],
  [30, 32],
];

export const LEFT_COLOR = "#22d3ee";
export const RIGHT_COLOR = "#fb923c";
const CENTER_COLOR = "#ffffff";

// from the shoulders down, odd landmarks are the subject's left side and even their right
const LEFT_FACE = [1, 2, 3, 7, 9];

function sideColor(i: number): string {
  if (i === 0) return CENTER_COLOR;
  const left = i < 11 ? LEFT_FACE.includes(i) : i % 2 === 1;
  return left ? LEFT_COLOR : RIGHT_COLOR;
}

function lineColor(a: number, b: number): string {
  if (a === 0) return sideColor(b);
  return sideColor(a) === sideColor(b) ? sideColor(a) : CENTER_COLOR;
}

// joints the model thinks are hidden or out of frame are drawn faint
const opacity = (visibility: number) => (visibility < 0.5 ? 0.35 : 1);

/**
 * Draw a BlazePose skeleton over an image. Absolutely positioned, so the parent must be
 * relative and sized to the image
 */
export function PoseOverlay({ points }: { points: PosePoint[] }) {
  return (
    <svg
      viewBox="0 0 1 1"
      preserveAspectRatio="none"
      strokeLinecap="round"
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      {CONNECTIONS.map(([a, b]) => (
        <Stroke
          key={`${a}-${b}`}
          d={`M${points[a].x} ${points[a].y}L${points[b].x} ${points[b].y}`}
          color={lineColor(a, b)}
          width={3}
          opacity={opacity(
            Math.min(points[a].visibility, points[b].visibility),
          )}
        />
      ))}
      {/* a zero-length line with round caps is a dot that keeps its size as the svg stretches */}
      {points.map((p, i) => (
        <Stroke
          key={i}
          d={`M${p.x} ${p.y}h0`}
          color={sideColor(i)}
          width={7}
          opacity={opacity(p.visibility)}
        />
      ))}
    </svg>
  );
}

// a dark outline under the color keeps it readable on any image
function Stroke({
  d,
  color,
  width,
  opacity,
}: {
  d: string;
  color: string;
  width: number;
  opacity: number;
}) {
  return (
    <g opacity={opacity}>
      <path
        d={d}
        stroke="#000000"
        strokeOpacity={0.6}
        strokeWidth={width + 2}
        vectorEffect="non-scaling-stroke"
      />
      <path
        d={d}
        stroke={color}
        strokeWidth={width}
        vectorEffect="non-scaling-stroke"
      />
    </g>
  );
}
