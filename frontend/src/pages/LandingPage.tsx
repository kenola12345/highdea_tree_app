// P-01 Landing
import {
  type CSSProperties,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { Link } from "react-router";

import { Logo } from "../components/AppHeader";
import { useMe } from "../features/auth/useMe";
import { STAGES } from "../features/landing/treeData";

// three は大きいので、トップページを開いたときだけ別ファイルとして読み込む（ほかのページには影響しない）
const GrowingTree = lazy(() =>
  import("../features/landing/GrowingTree").then((module) => ({ default: module.GrowingTree })),
);

/** WebGL が使えない環境（古いブラウザ・テストなど）では、重い three を読み込まず、空の背景だけにする */
const CAN_RENDER_3D = typeof WebGLRenderingContext !== "undefined";

/** 共通ヘッダーの高さ（px）。画面はこの下に固定し、ヘッダーに隠れたり、スクロールで位置がずれたりしないようにする */
const HEADER = 64;

/**
 * トップページ（manifests/common.md P-01）。かわいい 3D の芽が、ページをスクロールすると木に育ち、
 * 最後に枝へアイデアのカードが付く。画面は固定したまま、縦に長い領域のスクロール量が進み具合になる。
 * 見出しや説明の文章は今は置いていない（あとで差し替える）。
 */
export default function LandingPage() {
  const { user, isLoading } = useMe();
  const trackRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const progress = useRef(0);
  const [stage, setStage] = useState(0);
  // 3D の読み込み（ファイルの取得と最初の 1 枚）が終わるまで、上に読み込みバーを出す
  const [sceneReady, setSceneReady] = useState(!CAN_RENDER_3D);
  const onSceneReady = useCallback(() => {
    setSceneReady(true);
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const update = () => {
      // ヘッダー（4rem）の下に固定した画面が、領域の中を動く距離に対する、スクロールした量
      const rect = track.getBoundingClientRect();
      const range = rect.height - (window.innerHeight - HEADER);
      const scrolled = HEADER - rect.top;
      const p = range <= 0 ? 0 : Math.min(1, Math.max(0, scrolled / range));
      progress.current = p;
      // 下の線の伸びは CSS で決める（スクロールのたびに React を再描画しない）
      stageRef.current?.style.setProperty("--p", String(p));
      let current = 0;
      STAGES.forEach((item, i) => {
        if (p >= item.from) current = i;
      });
      setStage(current);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  const intro = stage === 0;
  const ended = stage === STAGES.length - 1;
  const signedIn = user !== null;
  const primary =
    "rounded-full bg-[#1f3a24] px-8 py-4 whitespace-nowrap text-base font-extrabold text-[#fff6dc] shadow-[0_10px_30px_-8px_rgb(31_58_36/0.5)] transition-transform hover:-translate-y-0.5";

  return (
    <>
      <div ref={trackRef} className="relative h-[480svh]">
        <div
          ref={stageRef}
          style={{ "--p": 0 } as CSSProperties}
          className="sticky top-16 h-[calc(100svh-4rem)] overflow-hidden bg-[#d8efe6]"
        >
          {CAN_RENDER_3D ? (
            <Suspense fallback={null}>
              <GrowingTree progress={progress} onReady={onSceneReady} />
            </Suspense>
          ) : null}

          {/* 3D を読み込んでいるあいだ、画面の上に流れる細いバー（終わるとすっと消える） */}
          <div
            role="progressbar"
            aria-label="Loading the 3D tree"
            aria-hidden={sceneReady ? true : undefined}
            className={`pointer-events-none absolute inset-x-0 top-0 z-10 h-1 overflow-hidden bg-[#1f3a24]/10 transition-opacity duration-500 ${sceneReady ? "opacity-0" : ""}`}
          >
            <div className="animate-load-bar h-full w-1/3 rounded-full bg-[#1f3a24]/70" />
          </div>

          {/* 最初の画面のキャッチコピー（スクロールが始まると消える） */}
          <h1
            className={`pointer-events-none absolute inset-x-0 top-8 px-4 text-center text-4xl leading-[1.05] font-black tracking-tight text-balance text-[#1f3a24] transition-opacity duration-500 md:top-14 md:px-8 md:text-7xl ${intro ? "" : "opacity-0"}`}
          >
            Let your Highdea <br className="hidden md:block" />
            grow into a tree!
          </h1>

          {/* 最初の画面: 導線だけ（スクロールが始まると消える） */}
          <div
            className={`absolute inset-x-0 bottom-20 flex flex-wrap items-center justify-center gap-x-8 gap-y-4 px-4 transition-opacity duration-500 md:top-64 md:bottom-auto md:px-8 ${intro ? "" : "pointer-events-none opacity-0"}`}
          >
            {isLoading ? null : signedIn ? (
              <Link to="/me" className={primary} data-testid="go-to-my-trees">
                Go to My Trees
              </Link>
            ) : (
              <Link to="/signup" className={primary} data-testid="landing-signup">
                Sign up free
              </Link>
            )}
            <Link
              to="/explore"
              className="border-b-2 border-[#1f3a24] pb-0.5 text-sm font-extrabold tracking-wide text-[#1f3a24] uppercase"
            >
              Explore ideas
            </Link>
          </div>

          {/* いちばん育ったら出る導線: 自分の Highdea Tree を作る */}
          <div
            className={`absolute inset-x-0 bottom-20 flex justify-center px-4 transition-opacity duration-500 md:bottom-24 md:px-8 ${ended ? "" : "pointer-events-none opacity-0"}`}
          >
            <Link
              to={signedIn ? "/me" : "/signup"}
              className={primary}
              tabIndex={ended ? 0 : -1}
              aria-hidden={ended ? undefined : true}
            >
              Create your own Highdea Tree
            </Link>
          </div>

          {/* 下の段: 左に今どこにいるかを示す短くて薄い線（段階ごとに 1 本）、右に最初だけ出る案内 */}
          <div className="pointer-events-none absolute inset-x-0 bottom-6 flex items-center justify-between px-4 md:bottom-8 md:px-8">
            <div aria-hidden="true" className="flex w-28 gap-1.5 md:w-40">
              {STAGES.map((item, i) => {
                const end = STAGES[i + 1]?.from ?? 1;
                return (
                  <div
                    key={item.label}
                    className="h-[2px] flex-1 overflow-hidden rounded-full bg-[#1f3a24]/10"
                  >
                    <div
                      className="h-full rounded-full bg-[#1f3a24]/45"
                      style={{
                        width: `clamp(0%, calc((var(--p) - ${String(item.from)}) / ${String(end - item.from)} * 100%), 100%)`,
                      }}
                    />
                  </div>
                );
              })}
            </div>
            <p
              aria-hidden="true"
              className={`font-mono text-[11px] tracking-[0.22em] text-[#1f3a24]/60 uppercase transition-opacity duration-500 ${intro ? "" : "opacity-0"}`}
            >
              Scroll to grow <span className="inline-block animate-bounce">↓</span>
            </p>
          </div>
        </div>
      </div>

      {/* フッター: ロゴ・主なリンク・著作表示（ヘッダーと同じ左右の余白） */}
      <footer className="bg-[#1f3a24] text-[#fff6dc]">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-10 md:flex-row md:items-center md:justify-between md:px-8">
          <Link to="/" className="flex items-center gap-3">
            <Logo />
            <span className="text-lg font-extrabold">Highdea Tree</span>
          </Link>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-8 gap-y-3 text-sm font-bold">
            <Link to="/explore" className="hover:underline">
              Explore trees
            </Link>
            {signedIn ? (
              <Link to="/me" className="hover:underline">
                Your trees
              </Link>
            ) : (
              <>
                <Link to="/login" className="hover:underline">
                  Login
                </Link>
                <Link to="/signup" className="hover:underline">
                  Create account
                </Link>
              </>
            )}
          </nav>
          <p className="text-xs text-[#fff6dc]/60">© {new Date().getFullYear()} Highdea Tree</p>
        </div>
      </footer>
    </>
  );
}
