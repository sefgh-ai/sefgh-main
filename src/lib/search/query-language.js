// The language a search query names, matched by whole word. Substring
// matching read "react" as R and "google" as Go (bug register R-224).

/** The query's words, lowercased; + # and inner dots stay (c++, c#, next.js). */
export function queryWords(query) {
  return new Set(
    String(query ?? "")
      .toLowerCase()
      .split(/[^a-z0-9+#.]+/)
      .map((t) => t.replace(/^\.+|\.+$/g, ""))
      .filter(Boolean)
  );
}

/** The first entry of `languages` that the query names as a word, or null. */
export function findQueryLanguage(query, languages) {
  const words = queryWords(query);
  return languages.find((lang) => words.has(lang.toLowerCase())) ?? null;
}
