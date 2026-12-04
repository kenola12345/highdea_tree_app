/** Explore の見出しの右に並ぶ、小さな木のイラスト（飾り。大きい画面だけ。ゆっくり揺れる） */
export function HeroTrees() {
  const trees = [
    { x: 40, h: 54, color: "#7dbb4f", delay: "0s" },
    { x: 100, h: 84, color: "#5fa83f", delay: "-1.2s" },
    { x: 160, h: 64, color: "#9be564", delay: "-2.4s" },
  ];
  return (
    <svg
      viewBox="0 0 200 100"
      aria-hidden="true"
      className="pointer-events-none absolute right-4 bottom-0 hidden h-28 md:block lg:right-10 lg:h-36"
    >
      {trees.map((t) => (
        <g
          key={t.x}
          className="canvas-card-breathe"
          style={{ transformOrigin: `${String(t.x)}px 100px`, animationDelay: t.delay }}
        >
          <line
            x1={t.x}
            y1={100}
            x2={t.x}
            y2={100 - t.h * 0.55}
            stroke="#a47148"
            strokeWidth={5}
            strokeLinecap="round"
          />
          <circle cx={t.x} cy={100 - t.h * 0.7} r={t.h * 0.34} fill={t.color} opacity={0.85} />
          <circle
            cx={t.x - t.h * 0.18}
            cy={100 - t.h * 0.55}
            r={t.h * 0.22}
            fill={t.color}
            opacity={0.7}
          />
          <circle
            cx={t.x + t.h * 0.2}
            cy={100 - t.h * 0.58}
            r={t.h * 0.2}
            fill={t.color}
            opacity={0.7}
          />
        </g>
      ))}
    </svg>
  );
}
