// Generates the AI voiceover for a video, one mp3 + word timings per scene.
//
//   npm run voice -- solar-fridge            generate missing / changed scenes
//   npm run voice -- solar-fridge --force    regenerate every scene
//   npm run voice -- --voices                list the voices in your ElevenLabs account
//   npm run voice -- --saudi                 list Saudi-accent voices from the Voice Library
//
// Reads ELEVENLABS_API_KEY, ELEVENLABS_VOICE_ID and (optional) ELEVENLABS_MODEL_ID from .env
// Output: public/voiceover/<video>/<scene>.mp3 and <scene>.json ({ durationMs, words[] })

import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

try {
  process.loadEnvFile(".env");
} catch {
  // No .env file: fall back to real environment variables.
}

const API = "https://api.elevenlabs.io/v1";
const key = process.env.ELEVENLABS_API_KEY;
const args = process.argv.slice(2);

if (!key) {
  console.error("Missing ELEVENLABS_API_KEY. Copy .env.example to .env and fill it in.");
  process.exit(1);
}

if (args.includes("--voices")) {
  const res = await fetch(`${API}/voices`, { headers: { "xi-api-key": key } });
  if (!res.ok) {
    console.error(`ElevenLabs ${res.status}: ${await res.text()}`);
    process.exit(1);
  }
  const { voices } = await res.json();
  for (const v of voices) {
    const labels = Object.values(v.labels ?? {}).join(", ");
    console.log(`${v.voice_id}  ${v.name}${labels ? `  (${labels})` : ""}`);
  }
  process.exit(0);
}

if (args.includes("--saudi")) {
  // Saudi-accent Arabic voices from the public Voice Library, with preview links to listen on the phone.
  const res = await fetch(`${API}/shared-voices?page_size=30&language=ar&accent=saudi`, {
    headers: { "xi-api-key": key },
  });
  if (!res.ok) {
    console.error(`ElevenLabs ${res.status}: ${await res.text()}`);
    process.exit(1);
  }
  const { voices } = await res.json();
  if (!voices?.length) console.log("No Saudi voices returned. Browse Voice Library → Arabic → Saudi in the app.");
  for (const v of voices ?? []) {
    console.log(`\n${v.name}  [${[v.gender, v.age, v.accent, v.use_case, v.category].filter(Boolean).join(", ")}]`);
    if (v.description) console.log(`  about:    ${v.description.replace(/\s+/g, " ").slice(0, 160)}`);
    console.log(`  voice_id: ${v.voice_id}`);
    console.log(`  owner_id: ${v.public_owner_id}`);
    if (v.cloned_by_count != null) console.log(`  used by:  ${v.cloned_by_count}`);
    if (v.preview_url) console.log(`  listen:   ${v.preview_url}`);
  }
  console.log("\nAdd the voice you like to \"My Voices\" (app, or --add <owner_id> <voice_id>), then set its voice_id.");
  process.exit(0);
}

if (args.includes("--arabic")) {
  // Most-used Arabic voices of ANY accent (international / Gulf / MSA …), plus the account's own voices.
  const base = `${API}/shared-voices?page_size=40&language=ar`;
  let res = await fetch(`${base}&sort=usage_character_count_1y`, { headers: { "xi-api-key": key } });
  if (!res.ok) res = await fetch(base, { headers: { "xi-api-key": key } });
  if (!res.ok) {
    console.error(`ElevenLabs ${res.status}: ${await res.text()}`);
    process.exit(1);
  }
  const { voices } = await res.json();
  console.log("### Voice Library: Arabic, all accents");
  for (const v of voices ?? []) {
    console.log(`\n${v.name}  [${[v.gender, v.age, v.accent, v.use_case].filter(Boolean).join(", ")}]  used by ${v.cloned_by_count ?? "?"}`);
    if (v.description) console.log(`  about:    ${v.description.replace(/\s+/g, " ").slice(0, 160)}`);
    console.log(`  voice_id: ${v.voice_id}`);
    if (v.preview_url) console.log(`  listen:   ${v.preview_url}`);
  }
  const mine = await fetch(`${API}/voices`, { headers: { "xi-api-key": key } });
  if (mine.ok) {
    console.log("\n### Account voices (multilingual premade voices can speak Arabic)");
    for (const v of (await mine.json()).voices) {
      console.log(`${v.voice_id}  ${v.name}  (${Object.values(v.labels ?? {}).join(", ")})`);
    }
  }
  process.exit(0);
}

if (args.includes("--add")) {
  // Adds a Voice Library voice to "My Voices" so the API can use it.
  const [ownerId, voiceId, name = "Taqat narrator"] = args.slice(args.indexOf("--add") + 1);
  const res = await fetch(`${API}/voices/add/${ownerId}/${voiceId}`, {
    method: "POST",
    headers: { "xi-api-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({ new_name: name }),
  });
  const body = await res.text();
  console.log(`ElevenLabs ${res.status}: ${body}`);
  process.exit(res.ok ? 0 : 1);
}

// Options with a value: --voice <voice_id> (override), --out <name> (subfolder for voice tests).
const opt = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const valueArgs = new Set(["--voice", "--out"].flatMap((n) => (opt(n) ? [opt(n)] : [])));
const videoId = args.find((a) => !a.startsWith("--") && !valueArgs.has(a));
if (!videoId) {
  console.error("Usage: npm run voice -- <video-id> [--force] [--voice <id>] [--out <name>]");
  process.exit(1);
}

const voiceId = opt("--voice") || process.env.ELEVENLABS_VOICE_ID;
if (!voiceId) {
  console.error("Missing ELEVENLABS_VOICE_ID. Run `npm run voice -- --voices` to list your voices.");
  process.exit(1);
}
const modelId = process.env.ELEVENLABS_MODEL_ID || "eleven_v3";
const voiceSettings = {
  stability: Number(process.env.ELEVENLABS_STABILITY ?? 0.5),
  similarity_boost: 0.8,
  style: Number(process.env.ELEVENLABS_STYLE ?? 0.35),
  use_speaker_boost: true,
};
// eleven_v3 only accepts stability 0.0 (Creative), 0.5 (Natural) or 1.0 (Robust).
if (modelId === "eleven_v3") {
  voiceSettings.stability = [0, 0.5, 1].reduce((a, b) => (Math.abs(b - voiceSettings.stability) < Math.abs(a - voiceSettings.stability) ? b : a));
}

const scriptPath = path.join("src", "videos", videoId, "script.json");
const script = JSON.parse(fs.readFileSync(scriptPath, "utf8"));
const outDir = path.join("public", "voiceover", videoId, ...(opt("--out") ? [opt("--out")] : []));
fs.mkdirSync(outDir, { recursive: true });

// Turns ElevenLabs character timings into word timings for the captions.
const toWords = (alignment) => {
  const words = [];
  let current = null;
  alignment.characters.forEach((ch, i) => {
    const start = alignment.character_start_times_seconds[i] * 1000;
    const end = alignment.character_end_times_seconds[i] * 1000;
    if (/\s/.test(ch)) {
      if (current) words.push(current);
      current = null;
      return;
    }
    if (!current) current = { text: "", startMs: start, endMs: end };
    current.text += ch;
    current.endMs = end;
  });
  if (current) words.push(current);
  // eleven_v3 audio tags like [excited] are performance hints, not captions.
  return words
    .map((w) => ({ ...w, text: w.text.replace(/\[[^\]]*\]/g, "") }))
    .filter((w) => w.text.trim().length > 0)
    .map((w) => ({ ...w, startMs: Math.round(w.startMs), endMs: Math.round(w.endMs) }));
};

// ---------------------------------------------------------------------------------------------
// Pronunciation: shadda on the words that need it (src/videos/pronunciation.json), applied to the
// spoken text only. Captions keep the clean text. Light diacritics only: full tashkeel turns the
// dialect into MSA.
// ---------------------------------------------------------------------------------------------
const lexicon = (() => {
  try {
    return JSON.parse(fs.readFileSync(path.join("src", "videos", "pronunciation.json"), "utf8")).words ?? {};
  } catch {
    return {};
  }
})();
const PUNCT = /^([«"(]*)(.*?)([.,،؛:؟?!…»")]*)$/u;
// A shadda on the LAST letter makes the voice add a vowel ("الكلّ" → "al-kulla", Whisper hears "الكله").
// Arabic drops it in pausal form anyway, so strip it.
const dropFinalShadda = (w) => w.replace(/\u0651(?=[\u064B-\u0652]*$)/u, "");
const toSpoken = (scene) =>
  scene.speak ??
  scene.text
    .split(/(\s+)/)
    .map((tok) => {
      const m = tok.match(PUNCT);
      if (!m) return tok;
      const word = dropFinalShadda(lexicon[m[2]] ?? m[2]);
      return m[1] + word + m[3];
    })
    .join("");

const SEED = Number(process.env.ELEVENLABS_SEED ?? 20261201);
const tts = async (text, extra = {}) => {
  const res = await fetch(`${API}/text-to-speech/${voiceId}/with-timestamps?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({ text, model_id: modelId, voice_settings: voiceSettings, seed: SEED, ...extra }),
  });
  if (!res.ok) {
    console.error(`\nElevenLabs ${res.status}: ${await res.text()}`);
    process.exit(1);
  }
  return res.json();
};

// ---------------------------------------------------------------------------------------------
// Homograph guard: words with more than one reading (src/videos/homographs.json). The voice picks
// the wrong one even with a shadda (owner 2026-12-02: «تطلّع» read as «تطلَع», «تصفّ» as «تصِف»/«تُصفّى»).
// Refuse the script before spending credits. --allow-homographs skips it.
// ---------------------------------------------------------------------------------------------
{
  const strip = (w) => w.replace(/[ً-ْٰـ]/g, "");
  let homographs = {};
  try {
    homographs = JSON.parse(fs.readFileSync(path.join("src", "videos", "homographs.json"), "utf8")).words ?? {};
  } catch {
    // no list: nothing to check
  }
  const banned = new Map(Object.entries(homographs).map(([w, alt]) => [strip(w), alt]));
  const hits = [];
  for (const scene of script.scenes) {
    for (const tok of scene.text.split(/\s+/)) {
      const core = strip(tok.match(PUNCT)?.[2] ?? tok);
      // also with a leading و (and): «وفتركّبها»
      const hit = [core, core.replace(/^و/, "")].find((w) => banned.has(w));
      if (hit) hits.push(`  ${scene.id}: «${core}» → ${banned.get(hit)}`);
    }
  }
  if (hits.length && !args.includes("--allow-homographs")) {
    console.error(`Script has words with more than one reading (src/videos/homographs.json):\n${hits.join("\n")}`);
    console.error("Rewrite them (lesson 25 in AGENTS.md), or pass --allow-homographs if the default reading is the one you want.");
    process.exit(1);
  }
}

// ---------------------------------------------------------------------------------------------
// Default mode: the WHOLE script in ONE request, then cut per scene.
// One generation = one performance: the tone, accent and loudness cannot drift between scenes
// (the old one-request-per-scene mode made 19 separate "performances").
// ---------------------------------------------------------------------------------------------
if (!args.includes("--per-scene")) {
  const { execFileSync } = await import("node:child_process");
  const { splitScenes } = await import("./voice-split.mjs");
  const spoken = script.scenes.map(toSpoken);
  // A blank line between scenes gives a natural breath; we trim it when cutting.
  const full = spoken.join("\n\n");
  const hash = createHash("sha1").update(JSON.stringify([full, voiceId, modelId, voiceSettings, SEED, "single-v2"])).digest("hex");
  const allSame =
    !args.includes("--force") &&
    script.scenes.every((s) => {
      try {
        return JSON.parse(fs.readFileSync(path.join(outDir, `${s.id}.json`), "utf8")).hash === hash;
      } catch {
        return false;
      }
    });
  if (allSame) {
    console.log("✓ unchanged (single request)");
    process.exit(0);
  }
  console.log(`… one request: ${full.length} chars, ${script.scenes.length} scenes, model ${modelId}, seed ${SEED}`);
  const data = await tts(full);
  const alignment = data.alignment ?? data.normalized_alignment;
  const fullMp3 = path.join(outDir, "_full.mp3");
  fs.writeFileSync(fullMp3, Buffer.from(data.audio_base64, "base64"));
  const parts = splitScenes({ alignment, spoken, captions: script.scenes.map((s) => s.text) });
  for (const [i, scene] of script.scenes.entries()) {
    const p = parts[i];
    if (p.warning) console.warn(`! ${scene.id}: ${p.warning}`);
    execFileSync("ffmpeg", [
      "-v", "error", "-y", "-i", fullMp3,
      "-ss", (p.cutStartMs / 1000).toFixed(3), "-to", (p.cutEndMs / 1000).toFixed(3),
      "-af", "afade=t=in:d=0.02,areverse,afade=t=in:d=0.04,areverse",
      "-c:a", "libmp3lame", "-b:a", "192k",
      path.join(outDir, `${scene.id}.mp3`),
    ]);
    fs.writeFileSync(
      path.join(outDir, `${scene.id}.json`),
      JSON.stringify({ hash, mode: "single", model: modelId, seed: SEED, spoken: spoken[i], durationMs: p.durationMs, words: p.words }, null, 2),
    );
    console.log(`✓ ${scene.id} ${(p.durationMs / 1000).toFixed(1)}s, ${p.words.length} words`);
  }
  console.log(`\nDone (single request). Full take kept in ${fullMp3}`);
  process.exit(0);
}

// Legacy mode (--per-scene): one request per scene. Kept for comparison only.
for (const scene of script.scenes) {
  const jsonPath = path.join(outDir, `${scene.id}.json`);
  const mp3Path = path.join(outDir, `${scene.id}.mp3`);
  const hash = createHash("sha1")
    .update(JSON.stringify([scene.text, voiceId, modelId, voiceSettings]))
    .digest("hex");

  if (!args.includes("--force") && fs.existsSync(jsonPath) && fs.existsSync(mp3Path)) {
    const existing = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
    if (existing.hash === hash) {
      console.log(`✓ ${scene.id} (unchanged)`);
      continue;
    }
  }

  process.stdout.write(`… ${scene.id} `);
  const res = await fetch(
    `${API}/text-to-speech/${voiceId}/with-timestamps?output_format=mp3_44100_128`,
    {
      method: "POST",
      headers: { "xi-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({ text: scene.text, model_id: modelId, voice_settings: voiceSettings }),
    },
  );
  if (!res.ok) {
    const body = await res.text();
    console.error(`\nElevenLabs ${res.status}: ${body}`);
    if (/voice_not_found|not found/i.test(body)) {
      console.error("Tip: add this voice to \"My Voices\" in the ElevenLabs app first, then run again.");
    }
    if (modelId === "eleven_v3") {
      console.error("Tip: if this model rejects timestamps, set ELEVENLABS_MODEL_ID=eleven_multilingual_v2 in .env");
    }
    process.exit(1);
  }
  const data = await res.json();
  const alignment = data.alignment ?? data.normalized_alignment;
  const words = toWords(alignment);
  const durationMs = Math.round(alignment.character_end_times_seconds.at(-1) * 1000);

  fs.writeFileSync(mp3Path, Buffer.from(data.audio_base64, "base64"));
  fs.writeFileSync(jsonPath, JSON.stringify({ hash, durationMs, words }, null, 2));
  console.log(`✓ ${(durationMs / 1000).toFixed(1)}s, ${words.length} words`);
}

console.log(`\nDone. Refresh Remotion Studio to hear the voice in sync.`);
