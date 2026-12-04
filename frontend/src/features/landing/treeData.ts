// P-01 Landing: かわいい 3D の木と、枝に付くアイデアカードのデータ（毎回同じ形になるよう seed 固定の乱数で作る）
import { Vector3 } from "three";

/** 1 本の枝。start〜start+dur（0〜1 のスクロール進み具合）の間に、根元から先へ向かって伸びる */
export type Branch = {
  base: Vector3;
  /** 枝の向き（長さ 1） */
  dir: Vector3;
  length: number;
  /** 根元の太さ（半径）。先は 0.78 倍に細くなる */
  radius: number;
  depth: number;
  start: number;
  dur: number;
};

/** 枝先に付く、丸い葉のかたまりと花 */
export type Blob = {
  position: Vector3;
  radius: number;
  color: number;
  start: number;
};

/** 枝に付くアイデアカード（アプリのアイデアの種類: Core / Supporting / Important / Example / Question） */
export type IdeaCard = {
  kind: string;
  title: string;
  color: string;
  /** 付く枝先 */
  tip: Vector3;
  /** カードを置く位置（枝先の外側の上） */
  position: Vector3;
  start: number;
};

/** スクロールの段階。進み具合 p がこの値を超えると、その段階になる */
export const STAGES: { label: string; from: number }[] = [
  { label: "Seed", from: 0 },
  { label: "Sprout", from: 0.18 },
  { label: "Tree", from: 0.5 },
  { label: "Ideas", from: 0.76 },
];

/** 枝に付くアイデアの例。アプリで作れる種類（メモ・リンク・動画・画像・問い）を見せる */
const IDEAS = [
  { kind: "Core", title: "Launch plan", color: "#f6c945" },
  { kind: "Note", title: "Who is it for?", color: "#7ed957" },
  { kind: "Link", title: "Competitor research", color: "#5fb3f6" },
  { kind: "Video", title: "Demo walkthrough", color: "#ff8a7a" },
  { kind: "Image", title: "Mood board", color: "#c59cf2" },
  { kind: "Question", title: "What if we share it?", color: "#ffb347" },
];

const MAX_DEPTH = 3;
const GREENS = [0x7ed957, 0x9be564, 0x6cc24a, 0xa8e063, 0x86d65a];
const BLOSSOMS = [0xff9eb5, 0xffd166, 0xffffff, 0xff9eb5];

/** 同じ見た目を毎回再現するための乱数（seed 固定） */
export function createRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * ずんぐりした太めの枝が 3D の向きに分かれる、かわいい木。枝先にまるい葉のかたまりと花、
 * いくつかの枝先にはアイデアカードが付く。親の枝が伸び終わる頃に子が伸びる。
 */
export function buildTree(): {
  branches: Branch[];
  blobs: Blob[];
  blossoms: Blob[];
  cards: IdeaCard[];
} {
  const random = createRandom(11);
  const branches: Branch[] = [];
  const blobs: Blob[] = [];
  const blossoms: Blob[] = [];
  const tips: { position: Vector3; done: number }[] = [];

  const grow = (base: Vector3, dir: Vector3, length: number, radius: number, depth: number) => {
    const start = depth === 0 ? 0 : 0.18 + depth * 0.13 + random() * 0.03;
    const dur = depth === 0 ? 0.32 : 0.16;
    branches.push({ base, dir, length, radius, depth, start, dur });
    const tip = base.clone().add(dir.clone().multiplyScalar(length));
    const done = Math.min(0.74, start + dur);
    if (depth >= MAX_DEPTH - 1) {
      const size = depth === MAX_DEPTH ? 1.05 + random() * 0.3 : 0.75 + random() * 0.2;
      blobs.push({
        position: tip.clone(),
        radius: size,
        color: GREENS[Math.floor(random() * GREENS.length)] ?? 0x7ed957,
        start: done,
      });
      if (depth === MAX_DEPTH) {
        tips.push({ position: tip.clone(), done });
        for (let i = 0; i < 3; i += 1) {
          const out = new Vector3(random() - 0.5, random() - 0.2, random() - 0.5).normalize();
          blossoms.push({
            position: tip.clone().add(out.multiplyScalar(size * 0.95)),
            radius: 0.12 + random() * 0.06,
            color: BLOSSOMS[Math.floor(random() * BLOSSOMS.length)] ?? 0xff9eb5,
            start: done + 0.05,
          });
        }
      }
    }
    if (depth >= MAX_DEPTH) return;
    const children = depth < 2 ? 3 : 2;
    const around = random() * Math.PI * 2;
    // 親の軸に垂直な 2 方向（u, v）を作り、子を軸のまわりに均等な角度で外側へ傾ける（片側に偏らないように）
    const reference = Math.abs(dir.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0);
    const u = new Vector3().crossVectors(dir, reference).normalize();
    const v = new Vector3().crossVectors(dir, u).normalize();
    for (let i = 0; i < children; i += 1) {
      const azimuth = around + (i / children) * Math.PI * 2 + (random() - 0.5) * 0.3;
      const axis = u
        .clone()
        .multiplyScalar(Math.cos(azimuth))
        .add(v.clone().multiplyScalar(Math.sin(azimuth)));
      // axis まわりに回すと、子は azimuth と反対側へ倒れる。外側へ傾けたいので軸を逆にする
      const child = dir.clone().applyAxisAngle(axis.negate(), 0.55 + random() * 0.3);
      child.y += 0.2;
      child.normalize();
      grow(tip, child, length * (0.74 + random() * 0.05), radius * 0.66, depth + 1);
    }
  };

  grow(new Vector3(0, 0, 0), new Vector3(0, 1, 0), 2.6, 0.42, 0);

  // カードは木のまわりに楕円状に均等に散らし、いちばん近い枝先とつなぐ（画面のどこでも読めるように）
  const cards: IdeaCard[] = IDEAS.map((idea, i) => {
    const angle = (i / IDEAS.length) * Math.PI * 2;
    const position = new Vector3(
      Math.cos(angle) * 4.6,
      Math.max(4.4, 5.8 + Math.sin(angle) * 3.2),
      1.5,
    );
    let nearest = get(tips, 0).position;
    for (const tip of tips) {
      if (tip.position.distanceTo(position) < nearest.distanceTo(position)) nearest = tip.position;
    }
    return { ...idea, tip: nearest.clone(), position, start: 0.76 + i * 0.035 };
  });
  return { branches, blobs, blossoms, cards };
}

/** 配列の要素を取り出す。範囲外は起きない前提だが、起きたら気づけるよう例外にする */
function get<T>(items: readonly T[], index: number): T {
  const item = items[index];
  if (item === undefined) throw new Error(`index out of range: ${String(index)}`);
  return item;
}
