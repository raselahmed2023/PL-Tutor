/** The `lang` of a course text, read from its script, so that screen readers pick the right voice. English needs none. */
export function textLang(text: string) {
  if (/[\u0980-\u09FF]/.test(text)) return "bn";
  if (/[\u4E00-\u9FFF]/.test(text)) return "zh-Hans";
  return /[\u0621-\u064A]/.test(text) ? "ar" : undefined;
}
