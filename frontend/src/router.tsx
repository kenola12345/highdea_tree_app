import { type RefObject, useEffect, useRef, useState } from "react";
import {
  Navigate,
  Outlet,
  type RouteObject,
  ScrollRestoration,
  useLocation,
  useSearchParams,
} from "react-router";

import { AppHeader } from "./components/AppHeader";
import { Spinner } from "./components/Spinner";
import { useMe } from "./features/auth/useMe";
import { isSafeNextPath } from "./lib/urls";
import ExplorePage from "./pages/ExplorePage";
import LandingPage from "./pages/LandingPage";
import LoginPage from "./pages/LoginPage";
import MyTreesPage from "./pages/MyTreesPage";
import NotFoundPage from "./pages/NotFoundPage";
import SettingsPage from "./pages/SettingsPage";
import SignupPage from "./pages/SignupPage";
import TrashPage from "./pages/TrashPage";
import TreeEditorPage from "./pages/TreeEditorPage";
import TreeViewerPage from "./pages/TreeViewerPage";
import UserProfilePage from "./pages/UserProfilePage";

/**
 * 画面を移ったことを、スクリーンリーダーとキーボードの利用者に伝える。
 * 移動のたびに本文へフォーカスを移し（先頭へ戻る手間を省く）、新しいページの題名を読み上げる。最初の表示では何もしない。
 */
function RouteAnnouncer({ mainRef }: { mainRef: RefObject<HTMLElement | null> }) {
  const { pathname } = useLocation();
  const [announcement, setAnnouncement] = useState("");
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    mainRef.current?.focus({ preventScroll: true });
    // ページが題名を設定し終えてから読む
    const timer = window.setTimeout(() => {
      setAnnouncement(document.title);
    }, 150);
    return () => {
      window.clearTimeout(timer);
    };
  }, [pathname, mainRef]);
  return (
    <p role="status" aria-live="polite" className="sr-only">
      {announcement}
    </p>
  );
}

/** 全ページ共通の枠（スキップリンク＋ヘッダー＋本文） */
function RootLayout() {
  const mainRef = useRef<HTMLElement>(null);
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="bg-surface text-brand-700 focus-visible:ring-brand-500 sr-only z-50 rounded-full px-4 py-2 text-sm font-bold shadow-lg focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus-visible:ring-2"
      >
        Skip to main content
      </a>
      <AppHeader />
      <main id="main" ref={mainRef} tabIndex={-1} className="flex flex-1 flex-col outline-none">
        <Outlet />
      </main>
      <RouteAnnouncer mainRef={mainRef} />
      <ScrollRestoration />
    </div>
  );
}

/** ログイン必須のページ。ゲストは /login?next=<今のURL> へ送り、ログイン後に戻れるようにする（manifests/common.md §4） */
export function RequireAuth() {
  const { user, isLoading } = useMe();
  const location = useLocation();
  if (isLoading) return <Spinner />;
  if (!user) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }
  return <Outlet />;
}

/**
 * 未ログイン専用のページ（新規登録・ログイン）。ログイン済みなら /me へ（API も 403 ALREADY_AUTHENTICATED を返す）。
 * ログインした直後もこのガードが先に反応するため、安全な ?next= があればそちらへ送る（ログイン前の画面に戻すため）。
 */
export function GuestOnly() {
  const { user, isLoading } = useMe();
  const [searchParams] = useSearchParams();
  if (isLoading) return <Spinner />;
  if (user) {
    const next = searchParams.get("next");
    return <Navigate to={isSafeNextPath(next) ? next : "/me"} replace />;
  }
  return <Outlet />;
}

/**
 * ルート定義（manifests の各ページ一覧 P-01〜P-11）。
 * 中身は各 Phase でページファイルを差し替えるだけで、このファイルは編集しない。
 * /trees/:id/edit の「所有者以外はビューアへ」はツリー取得結果の isOwner で判断するため、エディタ側で行う。
 */
export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    children: [
      { path: "/", element: <LandingPage /> },
      { path: "/explore", element: <ExplorePage /> },
      { path: "/u/:username", element: <UserProfilePage /> },
      { path: "/trees/:id", element: <TreeViewerPage /> },
      {
        element: <GuestOnly />,
        children: [
          { path: "/signup", element: <SignupPage /> },
          { path: "/login", element: <LoginPage /> },
        ],
      },
      {
        element: <RequireAuth />,
        children: [
          { path: "/me", element: <MyTreesPage /> },
          { path: "/trash", element: <TrashPage /> },
          { path: "/settings", element: <SettingsPage /> },
          { path: "/trees/:id/edit", element: <TreeEditorPage /> },
        ],
      },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];
