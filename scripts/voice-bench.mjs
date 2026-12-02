// Voice bench (experiment 8): the same general Arabic test script through several engines,
// so the owner can pick the one with correct pronunciation by EAR, and Whisper can count real errors.
//
//   node scripts/voice-bench.mjs [video=voice-bench]
//
// Output: public/voiceover/<video>/<engine>/_full.mp3 (+ reports/voice-bench-engines.txt)
// Every engine is skipped (with a note) when its key is missing:
//   el-raw / el-light / el-full  ELEVENLABS_API_KEY  (Nasser AlJubaily, eleven_v3, one request)
//   el-auto                      + ANTHROPIC_API_KEY (an LLM adds diacritics only where a word has two readings)
//   az-raw / az-full             AZURE_SPEECH_KEY + AZURE_SPEECH_REGION (ar-SA-HamedNeural)
//   az-sts                       Azure audio converted to Nasser's voice (ElevenLabs speech-to-speech)
//   owner-sts                    requests/recordings/<video>.(m4a|mp3|wav) converted to Nasser's voice
//   oa-raw                       OPENAI_API_KEY (gpt-4o-mini-tts)

import fs from "node:fs";
import path from "node:path";

const video = process.argv[2] || "voice-bench";
const script = JSON.parse(fs.readFileSync(path.join("src", "videos", video, "script.json"), "utf8"));
const outRoot = path.join("public", "voiceover", video);
fs.mkdirSync(outRoot, { recursive: true });

const NASSER = process.env.ELEVENLABS_VOICE_ID || "cFUFIbKkO2iZFwS8cRnY";
const EL = process.env.ELEVENLABS_API_KEY;
const AZ = process.env.AZURE_SPEECH_KEY;
const AZR = process.env.AZURE_SPEECH_REGION;
const OA = process.env.OPENAI_API_KEY;
const AN = process.env.ANTHROPIC_API_KEY;
const log = [];
const note = (s) => {
  console.log(s);
  log.push(s);
};

const join = (field) => script.scenes.map((s) => s[field] ?? s.text).join("\n\n");
const save = (engine, buf) => {
  const dir = path.join(outRoot, engine);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "_full.mp3"), buf);
  note(`✓ ${engine}: ${(buf.length / 1024).toFixed(0)} KB`);
};
const fail = async (engine, res) => note(`✗ ${engine}: HTTP ${res.status} ${(await res.text()).slice(0, 300)}`);

const eleven = async (engine, text) => {
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${NASSER}?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": EL, "Content-Type": "application/json" },
    body: JSON.stringify({
      text,
      model_id: "eleven_v3",
      voice_settings: { stability: 0.5, similarity_boost: 0.8, style: 0.15, use_speaker_boost: true },
      seed: 20261201,
    }),
  });
  if (!res.ok) return fail(engine, res);
  save(engine, Buffer.from(await res.arrayBuffer()));
};

const xml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const azure = async (engine, field) => {
  const body = script.scenes.map((s) => xml(s[field] ?? s.text)).join('<break time="450ms"/>');
  const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="ar-SA"><voice name="ar-SA-HamedNeural">${body}</voice></speak>`;
  const res = await fetch(`https://${AZR}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: "POST",
    headers: {
      "Ocp-Apim-Subscription-Key": AZ,
      "Content-Type": "application/ssml+xml",
      "X-Microsoft-OutputFormat": "audio-24khz-96kbitrate-mono-mp3",
      "User-Agent": "al-video-bench",
    },
    body: ssml,
  });
  if (!res.ok) return fail(engine, res);
  save(engine, Buffer.from(await res.arrayBuffer()));
};

const sts = async (engine, file) => {
  const form = new FormData();
  form.append("audio", new Blob([fs.readFileSync(file)]), path.basename(file));
  form.append("model_id", "eleven_multilingual_sts_v2");
  form.append("seed", "20261201");
  const res = await fetch(`https://api.elevenlabs.io/v1/speech-to-speech/${NASSER}?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": EL },
    body: form,
  });
  if (!res.ok) return fail(engine, res);
  save(engine, Buffer.from(await res.arrayBuffer()));
};

const openai = async (engine, text) => {
  const res = await fetch("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: { Authorization: `Bearer ${OA}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "gpt-4o-mini-tts",
      voice: "onyx",
      input: text,
      instructions: "Male Saudi narrator. Natural white Saudi dialect (اللهجة السعودية البيضاء), confident and warm. Pronounce every word clearly and correctly.",
      response_format: "mp3",
    }),
  });
  if (!res.ok) return fail(engine, res);
  save(engine, Buffer.from(await res.arrayBuffer()));
};

// LLM adds diacritics ONLY where a word has more than one reading in context (no word changes).
const autoDiacritize = async () => {
  const scenes = script.scenes.map((s) => s.text);
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": AN, "anthropic-version": "2023-06-01", "Content-Type": "application/json" },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5",
      max_tokens: 4000,
      messages: [
        {
          role: "user",
          content:
            "These are lines of a Saudi-dialect (white dialect) video narration, read by a text-to-speech voice that guesses the vowels. " +
            "For every word whose reading is ambiguous without diacritics (e.g. تطلّع = yiṭalliʿ 'produce' vs تطلع = tiṭlaʿ 'go out'; تصف = tṣuff vs tṣif; ركب = rikib vs rakkab), " +
            "add the Saudi-dialect diacritics that force the reading meant in context (shadda, and the vowels of that word). " +
            "Do NOT change, add, remove or reorder any word, and leave unambiguous words as they are. " +
            "Reply with ONLY a JSON array of strings, one per line, same order:\n" +
            JSON.stringify(scenes),
        },
      ],
    }),
  });
  if (!res.ok) {
    await fail("el-auto (diacritize)", res);
    return null;
  }
  const data = await res.json();
  const text = data.content?.map((c) => c.text ?? "").join("") ?? "";
  try {
    const arr = JSON.parse(text.slice(text.indexOf("["), text.lastIndexOf("]") + 1));
    const strip = (s) => s.replace(/[ً-ْٰـ]/g, "").split(/\s+/).length;
    if (arr.length !== scenes.length || arr.some((s, i) => strip(s) !== strip(scenes[i]))) throw new Error("word count changed");
    fs.writeFileSync(path.join(outRoot, "el-auto.diacritized.json"), JSON.stringify(arr, null, 2));
    return arr.join("\n\n");
  } catch (e) {
    note(`✗ el-auto: bad LLM answer (${e.message})`);
    return null;
  }
};

if (EL) {
  await eleven("el-raw", join("text"));
  await eleven("el-light", join("speak_light"));
  await eleven("el-full", join("speak_full"));
  if (AN) {
    const t = await autoDiacritize();
    if (t) await eleven("el-auto", t);
  } else note("– el-auto: skipped (no ANTHROPIC_API_KEY secret)");
} else note("– ElevenLabs engines: skipped (no ELEVENLABS_API_KEY)");

if (AZ && AZR) {
  await azure("az-raw", "text");
  await azure("az-full", "speak_full");
  const azFile = path.join(outRoot, "az-raw", "_full.mp3");
  if (EL && fs.existsSync(azFile)) await sts("az-sts", azFile);
} else note("– Azure engines (az-raw, az-full, az-sts): skipped (no AZURE_SPEECH_KEY / AZURE_SPEECH_REGION secrets)");

const rec = ["m4a", "mp3", "wav", "ogg", "aac"].map((e) => path.join("requests", "recordings", `${video}.${e}`)).find((f) => fs.existsSync(f));
if (rec && EL) await sts("owner-sts", rec);
else note(`– owner-sts: skipped (${rec ? "no ELEVENLABS_API_KEY" : `no recording at requests/recordings/${video}.m4a`})`);

if (OA) await openai("oa-raw", join("text"));
else note("– oa-raw: skipped (no OPENAI_API_KEY secret)");

fs.mkdirSync("reports", { recursive: true });
fs.writeFileSync(path.join("reports", "voice-bench-engines.txt"), log.join("\n") + "\n");
const made = fs.readdirSync(outRoot).filter((d) => fs.existsSync(path.join(outRoot, d, "_full.mp3")));
fs.writeFileSync(path.join(outRoot, "takes.txt"), made.join(" "));
console.log(`\nTakes: ${made.join(" ")}`);
