const LANG_TAG: Record<string, string> = { en: 'en-IN', ta: 'ta-IN', hi: 'hi-IN' };

export const speechSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

/** Reads a warning aloud with the Web Speech API in the selected language. Returns false if unsupported. */
export function speak(text: string, lang: string): boolean {
  if (!speechSupported()) return false;
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const tag = LANG_TAG[lang] ?? 'en-IN';
  u.lang = tag;
  const voice =
    synth.getVoices().find((v) => v.lang === tag) ??
    synth.getVoices().find((v) => v.lang.startsWith(tag.slice(0, 2)));
  if (voice) u.voice = voice;
  u.rate = 0.95;
  synth.speak(u);
  return true;
}

export const stopSpeaking = () => {
  if (speechSupported()) window.speechSynthesis.cancel();
};
