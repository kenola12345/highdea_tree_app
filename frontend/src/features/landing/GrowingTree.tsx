// P-01 Landing: かわいい 3D の芽が、スクロールで木に育ち、アイデアのカードが付く（Three.js）
import { type RefObject, useEffect, useRef } from "react";
import {
  AdditiveBlending,
  AmbientLight,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Float32BufferAttribute,
  Fog,
  Group,
  HemisphereLight,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Points,
  PointsMaterial,
  Raycaster,
  Scene,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";

import { buildTree, createRandom } from "./treeData";

const HORIZON = "#fdebd0";
const FONT_FAMILY = '"Nunito Variable", ui-rounded, system-ui, sans-serif';

type GrowingTreeProps = {
  /** スクロールの進み具合（0〜1）。親がスクロールのたびに書き換え、ここでは毎フレーム読むだけ */
  progress: RefObject<number>;
  /** 最初の 1 枚を描き終えたときに呼ぶ（読み込みバーを消す合図。変わらない関数を渡す） */
  onReady?: () => void;
};

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};
/** ぽんっと少し行き過ぎて戻る（現れるときのはずみ） */
const pop = (x: number) => {
  const t = clamp01(x);
  const c = 1.9;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** 配列の要素を取り出す。範囲外は起きない前提だが、起きたら気づけるよう例外にする */
function get<T>(items: readonly T[], index: number): T {
  const item = items[index];
  if (item === undefined) throw new Error(`index out of range: ${String(index)}`);
  return item;
}

/** 空のグラデーション（上は晴れた水色、地平線近くはあたたかいクリーム色） */
function createSky(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 2;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const gradient = ctx.createLinearGradient(0, 0, 0, 256);
    gradient.addColorStop(0, "#8fd3f4");
    gradient.addColorStop(0.6, "#d8efe6");
    gradient.addColorStop(1, HORIZON);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 2, 256);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** 光の粒に使うやわらかい円のテクスチャ */
function createGlow(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.3, "rgba(255,255,255,0.5)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);
  }
  return new CanvasTexture(canvas);
}

/** アイデアカードの絵（種類のタグと、タイトル）。影を絵に焼き込み、3D 側は 1 枚の板として貼る */
function drawCard(canvas: HTMLCanvasElement, kind: string, title: string, color: string) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { width, height } = canvas;
  ctx.clearRect(0, 0, width, height);
  const pad = 28;
  const w = width - pad * 2;
  const h = height - pad * 2;
  ctx.save();
  ctx.shadowColor = "rgba(31, 58, 36, 0.28)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.roundRect(pad, pad, w, h, 28);
  ctx.fill();
  ctx.restore();
  // 種類のタグ（色つきの丸いラベル）
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(pad + 22, pad + 22, 150, 40, 20);
  ctx.fill();
  ctx.fillStyle = "#1f3a24";
  ctx.font = `800 22px ${FONT_FAMILY}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.letterSpacing = "2px";
  ctx.fillText(kind.toUpperCase(), pad + 22 + 75, pad + 43);
  // タイトル
  ctx.textAlign = "left";
  ctx.letterSpacing = "0px";
  ctx.fillStyle = "#1f3a24";
  ctx.font = `900 40px ${FONT_FAMILY}`;
  ctx.fillText(title, pad + 24, pad + 112, w - 48);
}

/**
 * 画面いっぱいの 3D の世界。まるくてかわいい芽が、スクロールに合わせて木に育ち（幹・枝・まるい葉・花）、
 * 最後に枝へアイデアのカード（メモ・リンク・動画・画像・問い）が付く。目をまばたきし、風でゆれる。
 */
export function GrowingTree({ progress, onReady }: GrowingTreeProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ antialias: true, powerPreference: "low-power" });
    } catch {
      return;
    }
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    const canvas = renderer.domElement;
    canvas.className = "absolute inset-0 block size-full";
    container.appendChild(canvas);

    const disposables: { dispose: () => void }[] = [];
    const track = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    const scene = new Scene();
    scene.background = track(createSky());
    scene.fog = new Fog(HORIZON, 22, 80);
    const camera = new PerspectiveCamera(42, 1, 0.1, 160);

    // 光: 明るくやわらかい、昼間の日差し
    scene.add(new HemisphereLight("#ffffff", "#bfe39a", 1.6));
    scene.add(new AmbientLight("#fff4e0", 0.5));
    const sun = new DirectionalLight("#fff0cc", 2.4);
    sun.position.set(6, 12, 8);
    scene.add(sun);

    const soft = (color: string, roughness = 0.6) =>
      track(new MeshStandardMaterial({ color, roughness }));
    const sphere = track(new SphereGeometry(1, 24, 16));

    // 地面となだらかな丘（パステルの緑）
    const groundGeometry = track(new CircleGeometry(120, 48));
    groundGeometry.rotateX(-Math.PI / 2);
    scene.add(new Mesh(groundGeometry, soft("#b9e57e", 1)));
    const hillColors = ["#a6dc6d", "#c4ec8c", "#94d36a", "#b2e27a"];
    const hillRandom = createRandom(3);
    for (let i = 0; i < 9; i += 1) {
      const hill = new Mesh(sphere, soft(get(hillColors, i % hillColors.length), 1));
      const x = (i - 4) * 14 + (hillRandom() - 0.5) * 6;
      hill.position.set(x, -2, -26 - hillRandom() * 20);
      hill.scale.set(10 + hillRandom() * 6, 5 + hillRandom() * 3, 9);
      scene.add(hill);
    }

    // 遠くの小さな木: 透けた木を奥にいくつか並べる（顔はなし。手前の主役の木より控えめに）
    const farBark = track(
      new MeshStandardMaterial({
        color: "#c9a27a",
        roughness: 0.9,
        transparent: true,
        opacity: 0.5,
      }),
    );
    const farLeaves = ["#8fd36a", "#a8e063", "#7ed957"].map((color) =>
      track(new MeshStandardMaterial({ color, roughness: 0.8, transparent: true, opacity: 0.5 })),
    );
    for (const material of [farBark, ...farLeaves]) material.depthWrite = false;
    const farRandom = createRandom(23);
    const farTrunk = track(new CylinderGeometry(0.16, 0.22, 1, 8));
    farTrunk.translate(0, 0.5, 0);
    const farTrees = Array.from({ length: 20 }, (_, i) => {
      const tree = new Group();
      const trunk = new Mesh(farTrunk, farBark);
      trunk.scale.set(1, 1.3 + farRandom() * 0.8, 1);
      const top = trunk.scale.y;
      tree.add(trunk);
      const puffs = 2 + Math.floor(farRandom() * 2);
      for (let k = 0; k < puffs; k += 1) {
        const puff = new Mesh(sphere, get(farLeaves, Math.floor(farRandom() * farLeaves.length)));
        puff.position.set(
          (farRandom() - 0.5) * 0.9,
          top + 0.3 + k * 0.45,
          (farRandom() - 0.5) * 0.5,
        );
        puff.scale.setScalar(0.85 - k * 0.15 + farRandom() * 0.25);
        tree.add(puff);
      }
      const side = i % 2 === 0 ? -1 : 1;
      tree.position.set(side * (3.5 + farRandom() * 10), 0, -8 - farRandom() * 18);
      tree.scale.setScalar(0.7 + farRandom() * 0.7);
      tree.renderOrder = -1;
      scene.add(tree);
      return { tree, phase: farRandom() * Math.PI * 2 };
    });

    // 雲: 白いまるを寄せ集め、ゆっくり流す
    const cloudMaterial = track(new MeshStandardMaterial({ color: "#ffffff", roughness: 1 }));
    cloudMaterial.fog = false;
    const clouds = [0, 1, 2, 3].map((i) => {
      const cloud = new Group();
      [
        [0, 0, 1],
        [1.1, -0.1, 0.8],
        [-1.1, -0.15, 0.75],
        [0.4, 0.45, 0.7],
      ].forEach(([x, y, s]) => {
        const puff = new Mesh(sphere, cloudMaterial);
        puff.position.set(x ?? 0, y ?? 0, 0);
        puff.scale.set((s ?? 1) * 1.4, (s ?? 1) * 0.9, (s ?? 1) * 0.9);
        cloud.add(puff);
      });
      cloud.position.set(-26 + i * 18, 11 + (i % 2) * 3, -30 - i * 3);
      cloud.scale.setScalar(2 + (i % 3) * 0.6);
      scene.add(cloud);
      return cloud;
    });

    const { branches, blobs, blossoms, cards } = buildTree();
    const tree = new Group();
    scene.add(tree);

    // 土の盛り上がり
    const mound = new Mesh(sphere, soft("#a47148", 1));
    mound.scale.set(1.5, 0.4, 1.5);
    tree.add(mound);

    // 枝: 先が細くなる筒と、先端のまるい関節（ずんぐりかわいく）
    const branchGeometry = track(new CylinderGeometry(0.78, 1, 1, 14, 1));
    branchGeometry.translate(0, 0.5, 0);
    const bark = soft("#c9976a", 0.8);
    const up = new Vector3(0, 1, 0);
    const parts = branches.map((branch) => {
      const stick = new Mesh(branchGeometry, bark);
      stick.position.copy(branch.base);
      stick.quaternion.setFromUnitVectors(up, branch.dir);
      const joint = new Mesh(sphere, bark);
      stick.visible = false;
      joint.visible = false;
      tree.add(stick, joint);
      return { stick, joint };
    });

    // ふたばの葉（芽のとき幹の先に出て、木になるとしぼむ）
    const leafMaterial = soft("#7ed957", 0.5);
    const leafPair = [-1, 1].map((side) => {
      const leaf = new Mesh(sphere, leafMaterial);
      leaf.visible = false;
      tree.add(leaf);
      return { leaf, side };
    });

    // 顔: 目・ほっぺ（幹の正面に付く）
    const eyeMaterial = soft("#1f3a24", 0.3);
    const cheekMaterial = soft("#ff9eb5", 0.8);
    const eyes = [-1, 1].map((side) => {
      const eye = new Mesh(sphere, eyeMaterial);
      tree.add(eye);
      return { eye, side };
    });
    const cheeks = [-1, 1].map((side) => {
      const cheek = new Mesh(sphere, cheekMaterial);
      tree.add(cheek);
      return { cheek, side };
    });

    // 枝先のまるい葉のかたまりと、花
    const blobMeshes = blobs.map((blob) => {
      const mesh = new Mesh(sphere, soft(`#${new Color(blob.color).getHexString()}`, 0.7));
      mesh.position.copy(blob.position);
      mesh.visible = false;
      tree.add(mesh);
      return mesh;
    });
    const blossomMeshes = blossoms.map((blossom) => {
      const mesh = new Mesh(sphere, soft(`#${new Color(blossom.color).getHexString()}`, 0.6));
      mesh.position.copy(blossom.position);
      mesh.visible = false;
      tree.add(mesh);
      return mesh;
    });

    // アイデアのカード（常にこちらを向く板）と、枝先からカードへのつなぎ線
    const cardTextures: { canvas: HTMLCanvasElement; texture: CanvasTexture; index: number }[] = [];
    const cardMaterials: SpriteMaterial[] = [];
    const cardSprites = cards.map((card, index) => {
      const cardCanvas = document.createElement("canvas");
      cardCanvas.width = 480;
      cardCanvas.height = 240;
      drawCard(cardCanvas, card.kind, card.title, card.color);
      const texture = track(new CanvasTexture(cardCanvas));
      texture.colorSpace = SRGBColorSpace;
      cardTextures.push({ canvas: cardCanvas, texture, index });
      const material = track(
        new SpriteMaterial({ map: texture, transparent: true, fog: false, depthTest: false }),
      );
      cardMaterials.push(material);
      const sprite = new Sprite(material);
      sprite.position.copy(card.position);
      // 枝や葉に隠れないよう、いちばん最後に重ねて描く
      sprite.renderOrder = 10;
      sprite.visible = false;
      tree.add(sprite);
      return sprite;
    });
    // マウスを乗せたカード（なければ -1）と、カードごとの「乗せている度合い」（0〜1、なめらかに変わる）
    const raycaster = new Raycaster();
    const ndc = new Vector2();
    const hover = cards.map(() => 0);
    let hovered = -1;
    const linkPositions: number[] = [];
    for (const card of cards) {
      linkPositions.push(
        card.tip.x,
        card.tip.y,
        card.tip.z,
        card.position.x,
        card.position.y - 0.7,
        card.position.z,
      );
    }
    const linkGeometry = track(new BufferGeometry());
    const linkAttribute = new Float32BufferAttribute(linkPositions, 3);
    linkGeometry.setAttribute("position", linkAttribute);
    const linkMaterial = track(
      new LineBasicMaterial({ color: "#1f3a24", transparent: true, opacity: 0, depthTest: false }),
    );
    const links = new LineSegments(linkGeometry, linkMaterial);
    links.frustumCulled = false;
    links.renderOrder = 9;
    links.visible = false;
    tree.add(links);

    // 空中に漂う光の粒（花粉のように）
    const glow = track(createGlow());
    const FLY = 70;
    const flyRandom = createRandom(17);
    const flyBase: number[] = [];
    const flyAttribute = new Float32BufferAttribute(new Float32Array(FLY * 3), 3);
    for (let i = 0; i < FLY; i += 1) {
      const x = (flyRandom() - 0.5) * 22;
      const y = flyRandom() * 11;
      const z = (flyRandom() - 0.5) * 14;
      flyBase.push(x, y, z, flyRandom() * Math.PI * 2);
      flyAttribute.setXYZ(i, x, y, z);
    }
    const flyGeometry = track(new BufferGeometry());
    flyGeometry.setAttribute("position", flyAttribute);
    const flyMaterial = track(
      new PointsMaterial({
        size: 0.4,
        map: glow,
        color: "#fff2b0",
        transparent: true,
        opacity: 0.9,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    );
    const flies = new Points(flyGeometry, flyMaterial);
    flies.frustumCulled = false;
    scene.add(flies);

    let shown = progress.current;
    let clock = 0;
    let aspect = 1;
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const target = new Vector3();

    /** 進み具合 p に合わせて、芽・幹・枝・葉・花・カードの大きさを更新する（毎フレーム） */
    const applyGrowth = (p: number, blink: number) => {
      let trunkLength = 0;
      let trunkThick = 0.15;
      branches.forEach((branch, i) => {
        const part = get(parts, i);
        // 幹は最初から少しだけ生えていて、種から芽が出ている状態で始まる
        const g = clamp01((p - branch.start + (branch.depth === 0 ? 0.1 : 0)) / branch.dur);
        part.stick.visible = g > 0;
        part.joint.visible = g > 0;
        if (g <= 0) return;
        const eased = smooth(g);
        // 幹は芽のうちは細く、育つほど太くなる
        const thick =
          branch.depth === 0
            ? lerp(0.15, branch.radius, smooth(p / 0.5))
            : branch.radius * (0.4 + 0.6 * eased);
        part.stick.scale.set(thick, branch.length * eased, thick);
        part.joint.position
          .copy(branch.base)
          .add(branch.dir.clone().multiplyScalar(branch.length * eased));
        part.joint.scale.setScalar(thick * 0.78);
        if (branch.depth === 0) {
          trunkLength = branch.length * eased;
          trunkThick = thick;
        }
      });
      mound.scale.set(1.5, 0.4, 1.5);

      // ふたば: 幹の先に出て、木になるとしぼむ。少しぱたぱた動く
      const leafGrow = smooth((p + 0.08) / 0.12) * (1 - smooth((p - 0.3) / 0.14));
      leafPair.forEach(({ leaf, side }) => {
        leaf.visible = leafGrow > 0.01;
        leaf.position.set(side * 0.34 * leafGrow, trunkLength + 0.04, 0);
        leaf.scale.set(0.5 * leafGrow, 0.11 * leafGrow, 0.3 * leafGrow);
        leaf.rotation.z = side * (0.5 + Math.sin(clock * 2.2 + side) * 0.06);
      });

      // 顔: 幹が少し伸びたら現れ、ときどきまばたきする
      const face = smooth((trunkLength - 0.5) / 0.6);
      eyes.forEach(({ eye, side }) => {
        eye.visible = face > 0.01;
        eye.position.set(side * trunkThick * 0.42, trunkLength * 0.5, trunkThick * 0.84);
        const size = trunkThick * 0.2 * face;
        eye.scale.set(size, size * blink, size * 0.6);
      });
      cheeks.forEach(({ cheek, side }) => {
        cheek.visible = face > 0.01;
        cheek.position.set(side * trunkThick * 0.7, trunkLength * 0.42, trunkThick * 0.66);
        const size = trunkThick * 0.17 * face;
        cheek.scale.set(size, size * 0.65, size * 0.4);
      });

      blobs.forEach((blob, i) => {
        const mesh = get(blobMeshes, i);
        const g = pop((p - blob.start) / 0.1);
        mesh.visible = p > blob.start;
        mesh.scale.setScalar(Math.max(0.0001, blob.radius * g));
      });
      blossoms.forEach((blossom, i) => {
        const mesh = get(blossomMeshes, i);
        mesh.visible = p > blossom.start;
        mesh.scale.setScalar(Math.max(0.0001, blossom.radius * pop((p - blossom.start) / 0.06)));
      });
      cards.forEach((card, i) => {
        const sprite = get(cardSprites, i);
        const g = pop((p - card.start) / 0.07);
        sprite.visible = p > card.start;
        // 縦長の画面では、カードを木に寄せて小さくし、左右で切れないようにする
        const narrowView = aspect < 1 ? 0.5 + aspect * 0.5 : 1;
        const x = card.position.x * narrowView;
        // 少しふわふわ上下する。マウスを乗せると、持ち上がって大きくなり、ぷるっと揺れる
        const h = get(hover, i);
        const y = card.position.y + Math.sin(clock * 1.4 + i) * 0.1 + h * 0.35;
        sprite.position.set(x, y, card.position.z + h * 0.5);
        get(cardMaterials, i).rotation = Math.sin(clock * 9) * 0.045 * h;
        const size = Math.max(0.0001, g) * narrowView * (1 + 0.16 * h);
        sprite.scale.set(3.2 * size, 1.6 * size, 1);
        linkAttribute.setXYZ(i * 2 + 1, x, y, card.position.z);
      });
      linkAttribute.needsUpdate = true;
      const linkOpacity = smooth((p - 0.78) / 0.1);
      linkMaterial.opacity = linkOpacity * 0.5;
      links.visible = linkOpacity > 0.01;
    };

    const fit = () => {
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (width === 0 || height === 0) return;
      renderer.setSize(width, height, false);
      aspect = width / height;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    };
    const update = (delta: number) => {
      if (!reduceMotion) clock += delta;
      shown += (progress.current - shown) * (1 - Math.exp(-delta * 5));
      // まばたき: 約 4 秒に 1 回、一瞬だけ目を閉じる
      const blink = reduceMotion ? 1 : clock % 4 > 3.88 ? 0.12 : 1;
      hover.forEach((value, i) => {
        hover[i] = value + ((i === hovered ? 1 : 0) - value) * (1 - Math.exp(-delta * 14));
      });
      applyGrowth(shown, blink);
      pointer.x += (pointer.tx - pointer.x) * 0.05;
      pointer.y += (pointer.ty - pointer.y) * 0.05;

      // カメラ: スクロールでは動かさず、完成した木とカードが全部入る位置に固定する（木だけが地面から育つ）。マウスでほんの少しだけ傾く
      const narrow = aspect < 1 ? 1 + (1 - aspect) * 0.9 : 1;
      const distance = 17 * narrow;
      const angle = 0.12 + pointer.x * 0.1;
      camera.position.set(
        Math.sin(angle) * distance,
        5.4 + pointer.y * 0.4,
        Math.cos(angle) * distance,
      );
      camera.lookAt(target.set(0, 4.4, 0));

      // 風と呼吸: 木全体がほんの少しゆれ、ふくらむ
      farTrees.forEach(({ tree: far, phase }) => {
        far.rotation.z = Math.sin(clock * 0.6 + phase) * 0.015;
      });
      tree.rotation.z = Math.sin(clock * 0.8) * 0.012;
      tree.rotation.x = Math.sin(clock * 0.6 + 1) * 0.008;
      tree.scale.setScalar(1 + Math.sin(clock * 1.6) * 0.008);
      clouds.forEach((cloud, i) => {
        cloud.position.x += delta * (0.25 + i * 0.05);
        if (cloud.position.x > 48) cloud.position.x = -48;
      });
      for (let i = 0; i < FLY; i += 1) {
        const phase = get(flyBase, i * 4 + 3) + clock * 0.3;
        flyAttribute.setXYZ(
          i,
          get(flyBase, i * 4) + Math.sin(phase) * 0.6,
          get(flyBase, i * 4 + 1) + Math.sin(phase * 1.3) * 0.5,
          get(flyBase, i * 4 + 2) + Math.cos(phase) * 0.6,
        );
      }
      flyAttribute.needsUpdate = true;
    };

    let frame = 0;
    let visible = true;
    let last = performance.now();
    const tick = (now: number) => {
      update(Math.min((now - last) / 1000, 0.1));
      last = now;
      renderer.render(scene, camera);
      frame = requestAnimationFrame(tick);
    };
    const start = () => {
      if (frame !== 0 || !visible || document.hidden) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };
    const onVisibility = () => {
      if (document.hidden) stop();
      else start();
    };
    /** 画面の位置にあるカード（いちばん手前）の番号。なければ -1 */
    const pickCard = (clientX: number, clientY: number): number => {
      const rect = canvas.getBoundingClientRect();
      ndc.set(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(cardSprites.filter((sprite) => sprite.visible));
      const first = hits[0];
      return first ? cardSprites.findIndex((sprite) => sprite === first.object) : -1;
    };
    const setHovered = (index: number) => {
      hovered = index;
      canvas.style.cursor = index >= 0 ? "pointer" : "";
    };
    const onCanvasMove = (event: PointerEvent) => {
      setHovered(pickCard(event.clientX, event.clientY));
    };
    const onCanvasLeave = () => {
      setHovered(-1);
    };
    const onPointer = (event: PointerEvent) => {
      pointer.tx = (event.clientX / window.innerWidth - 0.5) * 2;
      pointer.ty = -(event.clientY / window.innerHeight - 0.5) * 2;
    };
    fit();
    update(0);
    renderer.render(scene, camera);
    onReady?.();
    // フォントが読み込まれたら、カードの文字を描き直す
    let disposed = false;
    void document.fonts
      .load(`800 22px ${FONT_FAMILY}`)
      .then(() => {
        if (disposed) return;
        for (const item of cardTextures) {
          const card = get(cards, item.index);
          drawCard(item.canvas, card.kind, card.title, card.color);
          item.texture.needsUpdate = true;
        }
      })
      .catch(() => undefined);
    const resizeObserver = new ResizeObserver(() => {
      fit();
      renderer.render(scene, camera);
    });
    resizeObserver.observe(container);
    const observer = new IntersectionObserver((entries) => {
      visible = entries.some((entry) => entry.isIntersecting);
      if (visible) start();
      else stop();
    });
    observer.observe(container);
    document.addEventListener("visibilitychange", onVisibility);
    if (!reduceMotion) window.addEventListener("pointermove", onPointer, { passive: true });
    // カードにふれる（マウスを乗せる・スマホでタップする）と反応する
    canvas.addEventListener("pointermove", onCanvasMove);
    canvas.addEventListener("pointerdown", onCanvasMove);
    canvas.addEventListener("pointerleave", onCanvasLeave);
    start();

    return () => {
      disposed = true;
      stop();
      observer.disconnect();
      resizeObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pointermove", onPointer);
      canvas.removeEventListener("pointermove", onCanvasMove);
      canvas.removeEventListener("pointerdown", onCanvasMove);
      canvas.removeEventListener("pointerleave", onCanvasLeave);
      for (const item of disposables) item.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    };
  }, [progress, onReady]);

  return <div ref={containerRef} aria-hidden="true" className="absolute inset-0" />;
}
