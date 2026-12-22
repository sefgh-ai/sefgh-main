// Language dots: GitHub's hues, taken down so they mark a language without
// pulling the eye from the repository's name. All hold 3:1 on a card.
export const LANG_COLORS = {
  JavaScript: "#c9bd74",
  TypeScript: "#6f97c2",
  Python: "#6d92b5",
  Java: "#b08a55",
  Go: "#62a9b8",
  Rust: "#c9a184",
  "C++": "#c97f97",
  "C#": "#74a274",
  Ruby: "#b8716f",
  PHP: "#8c93bb",
  Swift: "#cf8a72",
  Kotlin: "#a893cf",
  C: "#8d8f93",
  HTML: "#c98a6f",
  CSS: "#8f7fc0",
  Shell: "#8fb078",
  Vue: "#7ab396",
  Dart: "#66a3a8",
};
export const languageColor = (language) => LANG_COLORS[language] || "var(--matte-quiet)";
