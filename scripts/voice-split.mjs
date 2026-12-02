// Cuts ONE ElevenLabs take (whole script, one request) back into scenes.
// Pure function, so it can be tested without the API: node scripts/test-voice-split.mjs
//
// alignment: { characters[], character_start_times_seconds[], character_end_times_seconds[] }
//            for the text spoken.join("\n\n").
// spoken:    the text sent per scene (may carry shadda / diacritics).
// captions:  the clean caption text per scene (same words, no diacritics).

const DIACRITICS = /[ً-ْٰـ]/g;
const DIACRITIC = /^[\u064B-\u0652\u0670\u0640]$/u;
const PUNCT_ONLY = /^[\s.,،؛:؟?!…«»"()\-–—]+$/u;
const LEAD_MS = 70; // keep a breath of attack before the first word
const TAIL_MS = 160; // keep the release after the last word

export const stripDiacritics = (s) => s.replace(DIACRITICS, "");

/** Maps every index of `full` to an index in alignment.characters (null when unknown). */
const mapIndexes = (full, chars) => {
  if (chars.join("") === full) return [...full].map((_, i) => i);
  // Model normalised some whitespace: match non-space characters in order.
  const map = new Array(full.length).fill(null);
  let j = 0;
  for (let i = 0; i < full.length; i++) {
    if (/\s/.test(full[i])) continue;
    while (j < chars.length && /\s/.test(chars[j])) j++;
    if (j < chars.length && chars[j] === full[i]) {
      map[i] = j;
      j++;
    } else {
      // Unknown character: try to resync on the next few characters.
      const k = chars.indexOf(full[i], j);
      if (k !== -1 && k - j < 4) {
        map[i] = k;
        j = k + 1;
      }
    }
  }
  return map;
};

export const splitScenes = ({ alignment, spoken, captions }) => {
  const full = spoken.join("\n\n");
  const chars = alignment.characters;
  const st = alignment.character_start_times_seconds.map((s) => s * 1000);
  const en = alignment.character_end_times_seconds.map((s) => s * 1000);
  const map = mapIndexes(full, chars);

  // Words with absolute times.
  let offset = 0;
  const scenes = spoken.map((text) => {
    const words = [];
    const re = /\S+/gu;
    let m;
    while ((m = re.exec(text))) {
      const a = offset + m.index;
      const b = a + m[0].length;
      let start = null;
      let end = null;
      for (let i = a; i < b; i++) {
        const k = map[i];
        if (k == null) continue;
        const isLetter = !PUNCT_ONLY.test(full[i]) && !DIACRITIC.test(full[i]);
        if (start == null && isLetter) start = st[k];
        if (isLetter) end = en[k];
      }
      words.push({ text: m[0], startMs: start, endMs: end });
    }
    offset += text.length + 2;
    return words;
  });

  // Fill any unknown times by interpolation inside the scene.
  for (const words of scenes) {
    for (let i = 0; i < words.length; i++) {
      if (words[i].startMs == null || words[i].endMs == null) {
        const prev = words.slice(0, i).reverse().find((w) => w.endMs != null);
        const next = words.slice(i + 1).find((w) => w.startMs != null);
        const s = prev?.endMs ?? next?.startMs ?? 0;
        const e = next?.startMs ?? s + 300;
        words[i].startMs ??= s;
        words[i].endMs ??= Math.max(words[i].startMs + 80, e);
      }
    }
  }

  return scenes.map((words, i) => {
    const speechStart = words[0].startMs;
    const speechEnd = words[words.length - 1].endMs;
    const prevEnd = i > 0 ? scenes[i - 1].at(-1).endMs : 0;
    const nextStart = i < scenes.length - 1 ? scenes[i + 1][0].startMs : Infinity;
    const cutStartMs = Math.max(prevEnd, speechStart - LEAD_MS, 0);
    const cutEndMs = Math.min(nextStart, speechEnd + TAIL_MS);

    const capWords = captions[i].replace(/\[[^\]]*\]/g, " ").split(/\s+/).filter(Boolean);
    const sameCount = capWords.length === words.length;
    const out = words.map((w, k) => ({
      text: sameCount ? capWords[k] : stripDiacritics(w.text),
      startMs: Math.round(w.startMs - cutStartMs),
      endMs: Math.round(w.endMs - cutStartMs),
    }));
    return {
      cutStartMs,
      cutEndMs,
      durationMs: Math.round(speechEnd - cutStartMs + 60),
      words: out,
      warning: sameCount ? null : `caption has ${capWords.length} words, speech has ${words.length}`,
    };
  });
};
