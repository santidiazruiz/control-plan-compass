/** Each content route owns its metadata; private pages inherit noindex from the app layout. */
export function pageMeta(title: string, description: string) {
  return {
    meta: [
      { title: `${title} — CONTROL` },
      { name: "description", content: description },
      { property: "og:title", content: `${title} — CONTROL` },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  };
}
