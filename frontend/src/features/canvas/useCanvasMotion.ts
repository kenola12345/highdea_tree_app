import { useEffect, useState } from "react";

/** 自動操作（E2E など）のブラウザか。休みなく動く演出があると「止まるのを待つ」クリックが終わらないので、静かな揺れを止める */
export const IS_AUTOMATED = typeof navigator !== "undefined" && navigator.webdriver;

/**
 * 読み込み後に加わったアイデアの id（manifests/nodes.md §3.5 Living canvas）。最初に読み込んだアイデアや、
 * パンで見えてきただけのアイデアは含まない。ぽんっと弾んで出る間だけ入れて、少ししたら空に戻す。
 */
export function useFreshIds(nodes: readonly { id: string }[]): ReadonlySet<string> {
  const [state, setState] = useState(() => ({
    nodes,
    seen: new Set(nodes.map((n) => n.id)),
    fresh: new Set<string>(),
  }));
  // 描画中に前回との差を取る（Effect で setState しない）
  if (state.nodes !== nodes) {
    const seen = new Set(state.seen);
    const fresh = new Set(state.fresh);
    for (const n of nodes) {
      if (seen.has(n.id)) continue;
      seen.add(n.id);
      // 最初が空のとき（まだ読み込み中）は、全部が新しいわけではない
      if (state.seen.size > 0) fresh.add(n.id);
    }
    setState({ nodes, seen, fresh });
  }

  const hasFresh = state.fresh.size > 0;
  useEffect(() => {
    if (!hasFresh) return;
    const timer = window.setTimeout(() => {
      setState((s) => ({ ...s, fresh: new Set<string>() }));
    }, 900);
    return () => {
      window.clearTimeout(timer);
    };
  }, [hasFresh, state.fresh]);

  return state.fresh;
}

/** 文字を入力しているか（入力欄にフォーカスがあるあいだ、静かな揺れを止める） */
export function useIsTyping(): boolean {
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const check = () => {
      const el = document.activeElement;
      setTyping(
        el instanceof HTMLInputElement ||
          el instanceof HTMLTextAreaElement ||
          (el instanceof HTMLElement && el.isContentEditable),
      );
    };
    document.addEventListener("focusin", check);
    document.addEventListener("focusout", check);
    return () => {
      document.removeEventListener("focusin", check);
      document.removeEventListener("focusout", check);
    };
  }, []);
  return typing;
}
