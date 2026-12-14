// Multi-language text helper: Gladys picks the user's language and falls back
// on `en`, so every text shown by the code carries the four languages.
export function t(en, fr, de, es) {
  return { en, fr, de, es };
}
