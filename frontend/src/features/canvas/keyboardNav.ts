export type NavPoint = { id: string; x: number; y: number };
export type NavDirection = "left" | "right" | "up" | "down";

/**
 * 矢印キーで次に選ぶアイデア。押した向きにあるアイデアのうち、向きの方向に近く、横のずれが小さいものを選ぶ
 * （横のずれは重く見て、まっすぐ先のアイデアを優先する）。その向きに何もなければ null。
 */
export function nextByDirection(
  points: readonly NavPoint[],
  fromId: string,
  direction: NavDirection,
): string | null {
  const from = points.find((p) => p.id === fromId);
  if (!from) return null;
  let best: { id: string; score: number } | null = null;
  for (const p of points) {
    if (p.id === fromId) continue;
    const dx = p.x - from.x;
    const dy = p.y - from.y;
    const along =
      direction === "right" ? dx : direction === "left" ? -dx : direction === "down" ? dy : -dy;
    if (along <= 1) continue;
    const across = direction === "left" || direction === "right" ? Math.abs(dy) : Math.abs(dx);
    // 向きから大きく外れたもの（斜め 56 度より横）は、その向きの候補にしない
    if (across > along * 1.5) continue;
    const score = along + across * 2;
    if (!best || score < best.score) best = { id: p.id, score };
  }
  return best?.id ?? null;
}

/** キーが矢印キーなら向きを返す */
export function arrowDirection(key: string): NavDirection | null {
  switch (key) {
    case "ArrowLeft":
      return "left";
    case "ArrowRight":
      return "right";
    case "ArrowUp":
      return "up";
    case "ArrowDown":
      return "down";
    default:
      return null;
  }
}
