// Speech-to-speech: any recording → Nasser's voice, keeping the speaker's pronunciation, timing and emotion.
//   node scripts/sts.mjs <in-audio> <out.mp3> [voice_id]
// Long recordings are cut into ≤ 4-minute pieces at quiet points, converted one by one, then joined.
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const [input, output, voice = process.env.ELEVENLABS_VOICE_ID || "cFUFIbKkO2iZFwS8cRnY"] = process.argv.slice(2);
const key = process.env.ELEVENLABS_API_KEY;
if (!input || !output || !key) {
  console.error("Usage: ELEVENLABS_API_KEY=… node scripts/sts.mjs <in-audio> <out.mp3> [voice_id]");
  process.exit(1);
}
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sts-"));
// Clean mono 44.1 kHz WAV, then split at silences into pieces of at most ~4 min.
const wav = path.join(tmp, "in.wav");
execFileSync("ffmpeg", ["-v", "error", "-y", "-i", input, "-ac", "1", "-ar", "44100", wav]);
const dur = Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", wav]).toString());
const cuts = [0];
if (dur > 240) {
  // silencedetect prints to stderr
  const log = spawnSync("ffmpeg", ["-i", wav, "-af", "silencedetect=noise=-35dB:d=0.35", "-f", "null", "-"]).stderr.toString();
  const sil = [...(log.matchAll(/silence_end: ([\d.]+)/g) ?? [])].map((m) => Number(m[1]));
  let last = 0;
  for (const t of sil) if (t - last > 200 && t - last < 240) (cuts.push(t), (last = t));
}
cuts.push(dur);
const parts = [];
for (let i = 0; i < cuts.length - 1; i++) {
  const piece = path.join(tmp, `p${i}.wav`);
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", wav, "-ss", String(cuts[i]), "-to", String(cuts[i + 1]), piece]);
  const form = new FormData();
  form.append("audio", new Blob([fs.readFileSync(piece)]), `p${i}.wav`);
  form.append("model_id", "eleven_multilingual_sts_v2");
  form.append("remove_background_noise", "true");
  const res = await fetch(`https://api.elevenlabs.io/v1/speech-to-speech/${voice}?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": key },
    body: form,
  });
  if (!res.ok) {
    console.error(`ElevenLabs ${res.status}: ${await res.text()}`);
    process.exit(1);
  }
  const out = path.join(tmp, `o${i}.mp3`);
  fs.writeFileSync(out, Buffer.from(await res.arrayBuffer()));
  parts.push(out);
  console.log(`✓ piece ${i + 1}/${cuts.length - 1}: ${(cuts[i + 1] - cuts[i]).toFixed(1)}s`);
}
fs.mkdirSync(path.dirname(output), { recursive: true });
const list = path.join(tmp, "list.txt");
fs.writeFileSync(list, parts.map((p) => `file '${p}'`).join("\n"));
execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", list, "-c:a", "libmp3lame", "-b:a", "192k", output]);
console.log(`Done: ${output}`);
