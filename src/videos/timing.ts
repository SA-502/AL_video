import { staticFile } from "remotion";

export type Word = { text: string; startMs: number; endMs: number };

export type SceneTiming = {
  id: string;
  durationInFrames: number;
  words: Word[];
  // Path to the scene's voiceover mp3, or null while no voice has been generated yet.
  audio: string | null;
};

export type ScriptScene = {
  id: string;
  kind: "hook" | "problem" | "solution" | "payoff" | "cta";
  title: string;
  text: string;
};

// Silence kept after each line before the next scene starts.
const TAIL_SECONDS = 0.35;
// Speaking rate used to estimate timing before a real voiceover exists.
const WORDS_PER_SECOND = 2.4;

// eleven_v3 audio tags such as [excited] steer the voice but are never shown or counted.
const spokenWords = (text: string) =>
  text.replace(/\[[^\]]*\]/g, " ").split(/\s+/).filter(Boolean);

const estimateWords = (text: string, durationMs: number): Word[] => {
  const words = spokenWords(text);
  const total = words.reduce((sum, w) => sum + w.length, 0);
  let cursor = 0;
  return words.map((w) => {
    const span = (w.length / total) * durationMs;
    const word = { text: w, startMs: cursor, endMs: cursor + span };
    cursor += span;
    return word;
  });
};

/**
 * Loads public/voiceover/<videoId>/<sceneId>.json (written by `npm run voice`).
 * Falls back to an estimate so the video can be previewed before any voice exists.
 */
export const loadTimings = async (
  videoId: string,
  scenes: ScriptScene[],
  fps: number,
  tailSeconds = TAIL_SECONDS,
): Promise<SceneTiming[]> => {
  return Promise.all(
    scenes.map(async (scene) => {
      try {
        const res = await fetch(
          staticFile(`voiceover/${videoId}/${scene.id}.json`),
        );
        if (res.ok) {
          const data = (await res.json()) as { durationMs: number; words: Word[] };
          return {
            id: scene.id,
            durationInFrames: Math.ceil(
              (data.durationMs / 1000 + tailSeconds) * fps,
            ),
            words: data.words,
            audio: staticFile(`voiceover/${videoId}/${scene.id}.mp3`),
          };
        }
      } catch {
        // No voiceover yet: use the estimate below.
      }
      const wordCount = spokenWords(scene.text).length;
      const seconds = wordCount / WORDS_PER_SECOND + 0.4;
      return {
        id: scene.id,
        durationInFrames: Math.ceil((seconds + tailSeconds) * fps),
        words: estimateWords(scene.text, seconds * 1000),
        audio: null,
      };
    }),
  );
};
