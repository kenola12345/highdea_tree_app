import { useEffect } from "react";

const SITE = "Highdea Tree";
const DEFAULT_DESCRIPTION = "Highdea Tree: visualize and organize your ideas as a tree.";

/** <meta> を探して、なければ作る */
function metaTag(selector: string, attr: "name" | "property", key: string): HTMLMetaElement {
  const found = document.head.querySelector<HTMLMetaElement>(selector);
  if (found) return found;
  const created = document.createElement("meta");
  created.setAttribute(attr, key);
  document.head.append(created);
  return created;
}

/**
 * ページごとのタブの題名と説明（検索・シェア・スクリーンリーダー向け）。
 * 題名は「ページ名 · Highdea Tree」、null のときはサイト名だけ。ページを離れたら元に戻す。
 */
export function useDocumentMeta(title: string | null, description?: string | null): void {
  useEffect(() => {
    const fullTitle = title ? `${title} · ${SITE}` : SITE;
    const text = description?.trim() || DEFAULT_DESCRIPTION;
    document.title = fullTitle;
    const tags = [
      metaTag('meta[name="description"]', "name", "description"),
      metaTag('meta[property="og:description"]', "property", "og:description"),
    ];
    const ogTitle = metaTag('meta[property="og:title"]', "property", "og:title");
    for (const tag of tags) tag.content = text;
    ogTitle.content = fullTitle;
    return () => {
      document.title = SITE;
      for (const tag of tags) tag.content = DEFAULT_DESCRIPTION;
      ogTitle.content = SITE;
    };
  }, [title, description]);
}
