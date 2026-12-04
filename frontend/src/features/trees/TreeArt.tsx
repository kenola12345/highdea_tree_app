import { useMemo } from "react";

type TreeArtProps = {
  /** 木の id（同じ id なら毎回同じ形になる） */
  seed: string;
  /** アイデアの数（多いほど枝が増える） */
  nodeCount: number;
  /** 枝と葉の色（カテゴリの色。なければ若葉色） */
  color?: string;
};

type Segment = { x1: number; y1: number; x2: number; y2: number; width: number };
type Tip = { x: number; y: number; r: number };

const WIDTH = 300;
const HEIGHT = 96;

/** 文字列から作る、再現できる乱数 */
function randomFrom(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (const ch of seed) {
    h = Math.imul(h ^ ch.charCodeAt(0), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let state = h >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 枝を再帰的に分けて、線と枝先（葉）を作る。大きいツリーほど深く・広く分かれる */
function buildArt(seed: string, nodeCount: number): { segments: Segment[]; tips: Tip[] } {
  const random = randomFrom(seed);
  const maxDepth = nodeCount < 4 ? 2 : nodeCount < 15 ? 3 : nodeCount < 60 ? 4 : 5;
  const segments: Segment[] = [];
  const tips: Tip[] = [];
  const grow = (x: number, y: number, angle: number, length: number, depth: number) => {
    const x2 = x + Math.sin(angle) * length;
    const y2 = y - Math.cos(angle) * length;
    segments.push({ x1: x, y1: y, x2, y2, width: Math.max(1, 3.2 - depth * 0.6) });
    if (depth >= maxDepth) {
      tips.push({ x: x2, y: y2, r: 2.6 + random() * 2 });
      return;
    }
    const spread = 0.45 + random() * 0.35;
    grow(x2, y2, angle - spread, length * (0.72 + random() * 0.08), depth + 1);
    grow(x2, y2, angle + spread, length * (0.72 + random() * 0.08), depth + 1);
    if (depth < 2 && random() > 0.45)
      grow(x2, y2, angle + (random() - 0.5) * 0.3, length * 0.7, depth + 1);
  };
  grow(WIDTH / 2, HEIGHT + 2, (random() - 0.5) * 0.2, 14 + maxDepth * 2, 0);
  return { segments, tips };
}

/**
 * Explore のカード上部の、小さな木の絵。ツリーごとに形が決まり（id とアイデア数から生成）、
 * カテゴリの色に染まる。カードにホバーすると枝先がふくらむ（親に group/art を付ける）。
 */
export function TreeArt({ seed, nodeCount, color = "#7dbb4f" }: TreeArtProps) {
  const { segments, tips } = useMemo(() => buildArt(seed, nodeCount), [seed, nodeCount]);
  return (
    <svg
      viewBox={`0 0 ${String(WIDTH)} ${String(HEIGHT)}`}
      preserveAspectRatio="xMidYMax meet"
      aria-hidden="true"
      data-testid="tree-art"
      className="h-24 w-full"
    >
      <g stroke={color} strokeLinecap="round" opacity={0.75}>
        {segments.map((s, i) => (
          <line key={i} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} strokeWidth={s.width} />
        ))}
      </g>
      <g fill={color}>
        {tips.map((t, i) => (
          <circle
            key={i}
            cx={t.x}
            cy={t.y}
            r={t.r}
            opacity={0.85}
            className="origin-center transition-transform duration-300 group-hover/art:scale-150"
            style={{ transformBox: "fill-box", transitionDelay: `${String((i % 6) * 25)}ms` }}
          />
        ))}
      </g>
    </svg>
  );
}
