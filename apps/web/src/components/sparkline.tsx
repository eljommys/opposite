import type { SparkPoint } from "@/lib/types";

type Props = {
  points: SparkPoint[];
  width?: number;
  height?: number;
  color?: string;
};

export function Sparkline({
  points,
  width = 80,
  height = 24,
  color,
}: Props) {
  if (points.length < 2) {
    return (
      <span style={{ color: "var(--text-3)", fontSize: 11 }}>—</span>
    );
  }
  const xs = points.map((p) => p.t);
  const ys = points.map((p) => p.v);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const rangeX = maxX - minX || 1;
  const rangeY = maxY - minY || 1;
  const pad = 1.5;

  const path = points
    .map((p, i) => {
      const x = pad + ((p.t - minX) / rangeX) * (width - pad * 2);
      const y =
        height - pad - ((p.v - minY) / rangeY) * (height - pad * 2);
      return `${i === 0 ? "M" : "L"} ${x.toFixed(2)} ${y.toFixed(2)}`;
    })
    .join(" ");

  const positive = ys[ys.length - 1] >= ys[0];
  const stroke =
    color ?? (positive ? "var(--pos)" : "var(--neg)");

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      style={{ display: "inline-block", verticalAlign: "middle" }}
      aria-hidden="true"
    >
      <path
        d={path}
        fill="none"
        stroke={stroke}
        strokeWidth={1.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
