// Google (Gemini) voice for a whole script in ONE request, so tone and dialect stay the same across scenes.
//   GOOGLE_API_KEY=... node scripts/gemini-tts.mjs <video> <take> --voice Charon [--model gemini-3.8-flash-tts] [--style "..."]
// A film with characters: every scene has a "speaker" (and may have its own acting note "style"), and script.speakers holds each character's base style.
//   --speaker <id> sends only that character's lines, each line as its own part with its own note, in one request: one steady person who can still act.
// Writes public/voiceover/<video>/<take>/_full.mp3. Google returns no word times: scripts/align-recording.py --refine cuts it into scenes.
import fs from "node:fs"; import path from "node:path"; import { spawnSync } from "node:child_process";
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i < 0 ? d : a.splice(i, 2)[1]; };
const voice = opt("--voice", "Charon"), model = opt("--model", "gemini-3.8-flash-tts");
const speaker = opt("--speaker", ""), given = opt("--style", "");
let style = given || "A Saudi man from Riyadh explaining something useful to a friend, in the white Saudi dialect. Warm, lively and confident, natural brisk pace, no long pauses. Pronounce the letter jeem as a soft j like Saudis do, never as an Egyptian hard g.";
const [video, take] = a, key = process.env.GOOGLE_API_KEY;
if (!video || !take) { console.error("usage: gemini-tts.mjs <video> <take> --voice <name>"); process.exit(2); }
if (!key) { console.error("GOOGLE_API_KEY is missing: add it in GitHub → Settings → Secrets and variables → Actions."); process.exit(3); }
const script = JSON.parse(fs.readFileSync(path.join("src/videos", video, "script.json"), "utf8"));
if (speaker) { script.scenes = script.scenes.filter((x) => x.speaker === speaker); if (!script.scenes.length) { console.error(`no lines for the speaker "${speaker}"`); process.exit(2); } style = given || script.speakers?.[speaker]?.style || style; }
const lex = JSON.parse(fs.readFileSync("src/videos/pronunciation.json", "utf8")).words ?? {};
// same shadda lexicon as voiceover.mjs (no shadda on a word's last letter)
const say = (s) => s.speak ?? s.text.split(/(\s+)/).map((w) => { const m = w.match(/^([^\p{L}]*)([\p{L}\p{M}]+)(.*)$/u); return m && lex[m[2]] ? m[1] + lex[m[2]].replace(/\u0651$/u, "") + m[3] : w; }).join("");
const text = script.scenes.map(say).join("\n\n");
const part = (text, style) => ({ type: "text", text, annotations: [{ type: "speech_metadata", style }] });
const content = script.scenes.some((x) => x.style) ? script.scenes.map((x, i) => part(say(x) + (i < script.scenes.length - 1 ? "\n\n" : ""), x.style ? `${style} This line: ${x.style}` : style)) : [part(text, style)];
const body = { model, input: [{ type: "user_input", content }], response_format: { type: "audio" }, generation_config: { speech_config: [{ voice }] } };
let res, raw;
for (let n = 1; n <= 3; n++) {
  res = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", { method: "POST", headers: { "x-goog-api-key": key, "content-type": "application/json" }, body: JSON.stringify(body) });
  raw = await res.text(); if (res.ok) break;
  console.error(`Google ${res.status} (try ${n}): ${raw.slice(0, 500).replaceAll(key, "***")}`);
  if (![429, 500, 503].includes(res.status) || n === 3) process.exit(1);
  await new Promise((r) => setTimeout(r, 25000 * n));
}
const audio = (JSON.parse(raw).steps ?? []).filter((s) => s.type === "model_output").flatMap((s) => s.content ?? []).filter((c) => c.type === "audio").at(-1)?.data;
if (!audio) { console.error("no audio in the answer: " + raw.slice(0, 400)); process.exit(1); }
const dir = path.join("public/voiceover", video, take); fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync("/tmp/gemini.wav", Buffer.from(audio, "base64"));
const r = spawnSync("ffmpeg", ["-v", "error", "-y", "-i", "/tmp/gemini.wav", "-ar", "44100", "-b:a", "192k", path.join(dir, "_full.mp3")], { stdio: "inherit" }); if (r.status) process.exit(1);
console.log(`✓ ${take}: ${voice}, ${model}, ${text.length} chars`);
