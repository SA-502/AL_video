# AGENTS.md: اقرأ هذا الملف أولاً

هذا الملف موجّه لأي وكيل ذكاء اصطناعي (Claude، Gemini، ChatGPT، Cursor…) يشتغل على المشروع.
فيه كل ما توصلنا له: الهدف، والقرارات، وطريقة التشغيل، والأخطاء وحلولها، وملاحظات صاحب المشروع.
**حدّث هذا الملف في نهاية كل جلسة عمل** (الحالة، والدروس، وملاحظات المالك)، عشان اللي يجي بعدك يكمل بدون شرح.

صاحب المشروع يتكلم عربي (لهجة سعودية). كلّمه بالعربي.

---

## 1. الهدف

- **الشركة:** «طاقات بديلة» (Taqat Badila)، شركة طاقة شمسية سعودية تخدم البيوت والمزارع والمصانع.
- **المطلوب:** سلسلة فيديوهات قصيرة عمودية (Reels / TikTok / Shorts / Snapchat) بأسلوب
  **«مشكلة ← حل ← مشكلة ← حل … ← الحل النهائي»**. تستخدم كإعلان مباشر أو غير مباشر، أو كمحتوى مفيد يوصل المتابع لطاقات بديلة،
  وتنتهي بدعوة لمراسلة «مهندس طاقات بديلة» (وكيل ذكاء اصطناعي) على الواتساب.
- **الأسلوب المرجعي:** مقطع توربين رياح من قناة «ابنيها بنفسك». مواصفاته:
  عالم **3D كرتوني** (ألوان مسطحة بحدود سوداء، toon shading)، كاميرا تتحرك طول الوقت، الشي ينبني قطعة قطعة قدامك،
  كلمة كابشن وحدة كبيرة في نص الشاشة، خطوط هوا للسرعة، وتعليق صوتي حيوي فيه قصة.
- **مرفوض صراحة:** الأسلوب المسطّح 2D اللي يشبه البوربوينت (`SolarFridge`). بقي في المشروع كنسخة أولية فقط.

## 2. ملاحظات صاحب المشروع (الأهم: لا تكرر الأخطاء)

| التاريخ | الملاحظة |
|---|---|
| 2026-11-30 | يبي عالم 3D كرتوني بنفس مستوى المقطع المرجعي، مو رسم مسطح. ويبي مقطع كامل، مو تجربة قصيرة. |
| 2026-11-30 | يبي يستغل كرت الشاشة (RTX 4070 Laptop)، والتصدير بالـ GPU. |
| 2026-12-01 | **الصوت «فهد» (`YCN2uLvOoKxKJtRmeub3`) ما عجبه:** بدون مشاعر، هادي و«نايم»، ما يدخل المتابع في الجو، و**لهجته أقرب للشامي**. يبي صوت متحمس فيه حياة. وما عنده مانع من أصوات عالمية تتكلم عربي. |
| 2026-12-01 | يحس **إيقاع الحلقة الأولى بطيء**، وممكن هذا ظلم الصوت. يعتبرها «تجربة جيدة» مو نسخة نهائية. |
| 2026-12-01 | يبي **كل شي في GitHub** (الشغل، والقرارات، والأخطاء)، عشان أي وكيل يكمل من الريبو بدون شرح. |
| 2026-12-01 | **الأصوات العالمية (charlie وbrian) «ممتازة حتى بالعربي»**، ويعتبرها الأفضل. اعتمدنا صوت عالمي للحلقات الجاية. |
| 2026-12-01 | أعطانا مقطع مرجعي ممتاز (decodedtheworld: «Why do solar panels shut off in a blackout»، 2:54). يبي **نفس الفكرة الأساسية بتصميم مثله أو أحسن**، مو نسخة، ومكيّف للمشاهد السعودي (اتجاه الشمس عندنا جنوب، الغبار، خزان الماء، المكيف…). |
| 2026-12-01 | يبي الوكيل يشتغل من السحابة، و**الرندر النهائي يكون على لابتوبه (RTX 4070)**. |
| 2026-12-01 | انبهر بالرندر المتوازي على GitHub. يبي **يراكم الخبرات والتجارب في GitHub** (أدلة وسكلز واضحة للوكلاء) لين نوصل لأحسن نسخة مجرّبة. ناوي يشترك في باقة الطالب (Pro = 40 جهاز). **لا تعدّل وصفة شغالة بدون ما تقول له ليش، وجرّب التعديل قبل ما تعتمده.** |

## 3. الحالة الحالية (2026-12-01)

- ✅ **الحلقة 1** `SolarHouse3D`: من ثلاجة ولوح لين حي كامل بالطاقة الشمسية. 67 ثانية، بصوت فهد.
  الملف: [`renders/ep01-solar-house-3d.mp4`](renders/ep01-solar-house-3d.mp4). تعتبر تجربة (الصوت والإيقاع ما عجبوا المالك).
- 🆕 **الحلقة 2** `SolarBlackout`: «ليش الألواح الشمسية تطفي وقت انقطاع الكهرباء؟» (انظر §9 تجربة 4).
  الكود جاهز، والصوت مولّد بصوتين عالميين (`charlie` و`brian`). مدتها حوالي 3:15 بسرعة 1.12.
  **الرندر الكامل 1080×1920:** [`renders/ep02-solar-blackout-charlie.mp4`](renders/ep02-solar-blackout-charlie.mp4) و`renders/ep02-solar-blackout-brian.mp4`
  (رندرها workflow «Render (parallel)» على GitHub في 7–9 دقائق، §5.1).
- ⏳ **ناقص:**
  1. المالك يختار بين `charlie` و`brian` ويعلّق على المعاينة.
  2. ~~رندر نهائي 1080×1920~~ ✅ على GitHub (§5.1).
  3. ~~الشعار الرسمي~~ ✅ أُضيف 2026-12-01 في `public/brand/logo.png` (PNG بخلفية شفافة 601×739).
     **الشعار فيه الاسم بالأبيض** («TAQAT BADEELA / طاقات بديلة»)، فما يظهر إلا على خلفية غامقة، ولا تكرر الاسم كنص جنبه.
     ألوان الشعار: أزرق سماوي `#5BC8F5` متدرج إلى أزرق ملكي `#2244B8`، وبرتقالي `#E8A040` متدرج إلى أصفر `#F5C518`.
     ألوان `src/brand.ts` قريبة منها، لكن الكحلي `#0B3D91` أغمق من أزرق الشعار.
  4. مراجعة مهندس الشركة للمعلومة التقنية، خصوصاً في الحلقة 2: زاوية 25° للرياض، و«الفايض ينحسب لك في الفاتورة» (نظام صافي القياس في السعودية)، وأمثلة الحماية من التشغيل المعزول.
  5. التحقق من رقم الواتساب `+966 57 949 9886` ومن أرقام المشاريع اللي ذكرها Gemini.
  6. ترخيص Remotion: الشركات اللي فيها أكثر من 3 موظفين تحتاج رخصة شركة.
  7. موسيقى خلفية مرخّصة (اختياري). الحلقة 2 فيها مؤثرات صوتية بس.

## 4. البيئة والقيود

- Windows 11، Node 24، npm 11، Git 2.52، وكرت NVIDIA RTX 4070 Laptop.
  مسار المشروع فيه حروف عربية وOneDrive، فاستخدم مسارات بين علامات تنصيص.
- **إنترنت المالك هوتسبوت جوال، وهذا الهوتسبوت يحجب ElevenLabs** (الاتصال ينقطع، وGoogle يفتح عادي).
  لذلك **كل استدعاءات ElevenLabs تمر عبر GitHub Actions** (§6).
- ما فيه `gh` CLI. الـ push يشتغل عن طريق Git Credential Manager.
- **إيميل الـ commit لازم يكون `207413237+SA-502@users.noreply.github.com`**، وإلا يرفض GitHub الـ push برسالة GH007 (خصوصية الإيميل).
- لا تقرأ توكنات git المحفوظة لتستدعي GitHub API (نظام الصلاحيات يرفض هذا). استخدم ملف الطلب (§6).
- الريبو: <https://github.com/SA-502/AL_video> (عام).
- **جلسات Claude السحابية (claude.ai/code):** تشتغل على Linux بدون GPU، والشبكة محدودة (ElevenLabs وremotion.media وGoogle Fonts محجوبة).
  - الرندر فيها ممكن بـ `--gl=swangle` مع Chromium الجاهز (`--browser-executable=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell`)، تقريباً **ثانية لكل إطار بنصف الدقة** (`--scale=0.5 --concurrency=4`). مناسب للمعاينة بس.
  - الصوت يتولد بتشغيل الـ workflow على الفرع (§6).
  - عشان يرندر الوكيل على اللابتوب مباشرة: المالك يفعّل Remote Control في تطبيق Claude على اللابتوب (Settings ← Claude Code ← Remote Control) ويضيف مجلد المشروع.

## 5. التشغيل

```bash
npm install
npm run dev                                              # Remotion Studio على localhost:3000
npx remotion render SolarHouse3D out/x.mp4               # تصدير بالـ GPU (~50 ثانية لفيديو 67 ثانية)
npx remotion render SolarHouse3D out/check --frames=100,400,900 --image-format=jpeg --scale=0.5 --muted   # لقطات للفحص
```

```bash
# الحلقة 2: تركيبة لكل صوت (السرعة 1.12 افتراضياً، تتغير من Studio أو --props)
npx remotion render SolarBlackout out/ep02-charlie.mp4
npx remotion render SolarBlackout-Brian out/ep02-brian.mp4
```

- `remotion.config.ts` يحدد `setChromiumOpenGlRenderer("angle")` عشان يستخدم الـ GPU.
- **الخط والمؤثرات محلية الحين:** خط Cairo في `public/fonts/` (من حزمة `@fontsource/cairo`، رخصة OFL)، والمؤثرات في `public/sfx/` نولّدها بـ `python3 scripts/make-sfx.py` (صناعية، بدون حقوق). يعني الرندر ما يعتمد على Google Fonts.
- **لقطات الفحص لازم تكون مع `--muted`**. بدونه يطلع خطأ `EINVAL ... inline-audio-mixing` على ويندوز. تصدير MP4 الكامل ما فيه هالمشكلة.

## 5.1 الرندر الكامل على GitHub (الأسرع، بدون اللابتوب)

workflow **Render (parallel)** (`.github/workflows/render-parallel.yml`) يوزّع الفيديو على **19 جهاز** يرندرون بنفس الوقت (بدون GPU، بـ swangle)،
بقطع صغيرة موزعة مثل ورق اللعب، ويرندر الصوت على جهاز منفصل، ثم يدمجهم ويحفظ `renders/<output>.mp4` في نفس الفرع (إذا أقل من 95MB) وكـ Artifact.
الحلقة 2 كاملة (5837 إطار) تاخذ **7 إلى 8 دقائق**، مجاناً لأن الريبو عام.
- **السكل:** `.claude/skills/github-parallel-render/SKILL.md` (خطوات التشغيل والقواعد).
- **الدليل والأرقام المقاسة والدروس:** [`docs/github-parallel-render.md`](docs/github-parallel-render.md). سجّل فيه كل تجربة رندر جديدة.
- التشغيل من أي فرع: عدّل `requests/render.json` وسوِّ push: `{"composition": "SolarBlackout", "output": "ep02-...", "chunks": 19, "pieces": 4, "save": "yes"}`.
- أو من تبويب Actions: Render (parallel) ← Run workflow (الـ workflow موجود حالياً في فرع `claude/gracious-feynman-dkc0ht` بس، مو في main).
- **لازم `--gl=swangle` حتى لمهمة الصوت**، لأن التركيبة تفتح WebGL (وإلا: «Error creating WebGL context»).

## 6. الصوت (ElevenLabs) عن طريق GitHub Actions

الـ workflow في `.github/workflows/make-video.yml` اسمه **Make video**. يشتغل بطريقتين:
1. **ملف طلب**: عدّل `requests/run.json` وسوِّ commit وpush، والـ workflow يشتغل لحاله.
2. يدوياً من تبويب Actions (جوال أو متصفح): Make video ← Run workflow.

```json
{ "task": "voice-only", "video": "solar-house-3d", "voice_id": "<اختياري>", "owner_id": "<لـ add-voice فقط>" }
```

| task | وش يسوي |
|---|---|
| `saudi-voices` | يجيب 30 صوت سعودي من Voice Library ← `reports/saudi-voices.txt` (فيه روابط استماع) |
| `my-voices` | أصوات الحساب ← `reports/my-voices.txt` |
| `arabic-voices` | أكثر 40 صوت عربي استخداماً بكل اللهجات + أصوات الحساب ← `reports/arabic-voices.txt` |
| `voice-test` | نفس النص بعدة أصوات ← `public/voiceover/<video>/<name>/` (قائمة `voices` في الطلب، مع `stability`/`style` اختياري) |
| `add-voice` | يضيف صوت من المكتبة لحساب المالك. **ما يشتغل**: المفتاح ما عنده صلاحية `voices_write` |
| `voice-only` | يولّد صوت كل مشهد وتوقيت كل كلمة ← `public/voiceover/<video>/` |
| `voice-and-render` | نفس `voice-only` + تصدير على GitHub (بطيء، `--gl=swangle` على المعالج) ← Artifact |
| `render-only` | تصدير فقط |

- الـ workflow يرجع يسوي commit للنتائج (`reports/` و`public/voiceover/`) **في نفس الفرع اللي اشتغل منه** (main للـ push). بعدها اسحبها بـ `git pull` وصدّر محلياً بالـ GPU.
- **من فرع غير main** (مثل فروع وكلاء Claude): شغّل الـ workflow يدوياً بمهمة `request`، فيقرأ `requests/run.json` من نفس الفرع:
  `gh api -X POST repos/SA-502/AL_video/actions/workflows/make-video.yml/dispatches -f ref=<branch> -f 'inputs[task]=request'`
- تتابع حالة التشغيل بدون توكن (الريبو عام): `https://api.github.com/repos/SA-502/AL_video/actions/runs?per_page=1`
- **السر:** `ELEVENLABS_API_KEY` في Secrets (أضافه المالك). **المتغيرات (اختيارية):** `ELEVENLABS_VOICE_ID` و`ELEVENLABS_MODEL_ID`.
  إذا ما انحدد صوت، يستخدم فهد افتراضياً (عدّل هذا الافتراضي إذا تغيّر الصوت المعتمد).
- الموديل الافتراضي `eleven_v3`، والإعدادات `stability 0.5` و`style 0.35`.
- **TTS يشتغل مباشرة بـ voice_id من Voice Library بدون ما تضيفه لحسابك** (جربناه وشغال).
- الصوت يتخزّن حسب hash (النص + الصوت + الموديل + الإعدادات). تعديل نص مشهد واحد يعيد توليد هذا المشهد بس، و`--force` يعيد توليد الكل.
- الاختصارات اللاتينية تنكتب بالنطق في النص المقروء (مثل «دي سي» و«إيه سي»)، والعناوين على الشاشة تبقى بـ DC/AC.
- محلياً (لو الشبكة تفتح ElevenLabs): `.env` (موجود في gitignore) ثم `npm run voice -- <video>`.

## 7. هيكل الكود

```
src/
  brand.ts                 ألوان الهوية + خط Cairo
  Root.tsx                 تسجيل التراكيب: Taqat-Badila/SolarHouse3D و SolarFridge، و Practice/TitleCard
  three/toon.tsx           Part (مادة toon بـ 3 درجات + حد أسود بطريقة inverted hull بـ normals ملحومة)، Cable (سلك يتمدد)، Flow (نقاط تيار)
  three/objects.tsx        المجسمات: SolarPanel, Fridge, Inverter, Battery, House (فيلا سعودية), Pylon, PalmTree, Cloud, Dune, Ground, NeighborHouse
  components/BigCaption.tsx  كابشن كلمة وحدة كبيرة + SpeedLines
  components/Overlays.tsx    ChainProgress (شريط ✕/✓)، CtaCard (بطاقة الواتساب)، وعناصر الـ 2D القديمة
  videos/timing.ts         loadTimings: يقرأ ملفات الصوت JSON، ولو ما وجدها يقدّر التوقيت بمعدل 2.4 كلمة/ثانية
  videos/solar-house-3d/
    script.json            نص المشاهد (kind: hook/problem/solution/payoff/cta) + بيانات بطاقة الختام
    story.ts               worldAt(frame): حالة العالم كدالة في رقم الإطار + POSES (وضع الكاميرا في نهاية كل مشهد)
    World.tsx              المشهد الثلاثي الأبعاد (الإضاءة، السما، الشمس والقمر، المجسمات)
    SolarHouse3D.tsx       التركيب: السما، ThreeCanvas، الكابشن، المؤثرات الصوتية، calculateMetadata
  videos/solar-blackout/   الحلقة 2 (SolarBlackout)
    script.json            19 مشهد
    cues.ts                ساعة القصة: cue(clock, scene, "كلمة") = إطار نطق الكلمة. كل حدث مربوط بكلمة، فيتزامن مع أي صوت
    story.ts               eventsOf (كل الأحداث) + worldAt (حالة العالم) + قائمة اللقطات (shots: قطع حاد + حركة)
    World.tsx              الفيلا والسطح والشارع ومعمل اللقطات القريبة (أسلاك DC/AC ومحرك الضاغط عند x=1000)
    Overlays2D.tsx         ملصق المصطلح، أشرطة القدرة، الفاتورة، مثال الزحمة، إطار «لو ما فصل…»
    SolarBlackout.tsx      التركيب + المؤثرات الصوتية + الخاصية voice وspeed
  three/villa.tsx          مجسمات السطح: Panel (ميلان، غبار، ظل، هيكل)، Villa، WaterTank، AcOutdoor، WallInverter، Meter، PowerPole، BucketTruck، Worker، BatteryStack، MotorCutaway
  three/canvasTexture.ts   نصوص وشاشات داخل الـ 3D (العداد، شاشة الإنفيرتر، خلايا اللوح)
  components/PhraseCaption.tsx  كابشن جمل قصيرة (الكلمة المنطوقة تصفر، والمصطلحات بخلفية)
scripts/voiceover.mjs      ElevenLabs: --saudi | --voices | --add | <video> [--force]
scripts/make-sfx.py        يولّد المؤثرات الصوتية في public/sfx
```

**حلقة جديدة:** انسخ `src/videos/solar-house-3d`، وعدّل `script.json`، وأعد كتابة `story.ts` (الأحداث والكاميرا)، وسجّلها في `Root.tsx`.

## 8. دروس وأخطاء (لا تعيدها)

1. **الإطار العمودي 9:16 ضيّق.** خل العناصر ضمن ±2 متر تقريباً والكاميرا على بعد 8 إلى 9 أمتار، بزاوية رؤية `fov 50`. في المحاولة الأولى انقصّت الثلاجة واللوح من الأطراف.
2. داخل Remotion + R3F: **ممنوع `useFrame`**. كل حركة لازم تكون مبنية على `useCurrentFrame`، والكاميرا تنضبط في `useLayoutEffect` (`CameraRig`).
3. Three r187 يعطي تحذير «PCFSoftShadowMap has been removed»، وهو غير مؤثر.
4. نسخة ffmpeg اللي مع Remotion ناقصها فلاتر (`fps` و`hstack` و`volumedetect`). استخدم `-r` و`-s` بدالها.
5. أمر `npx remotion gpu` يفشل (لأن headless shell يمنع chrome://gpu). جرّب الـ GPU بتصدير فعلي.
6. **العربي:** حط `dir="rtl"` وحرّك كلمة كلمة، مو حرف حرف. والخط Cairo من `@remotion/google-fonts`.
7. تصدير الـ 3D على GitHub Actions بطيء لأنه بدون GPU. الأفضل `voice-only` ثم تصدير محلي.
8. **الصوت:** فهد بإعدادات `stability 0.5` طلع هادي وبدون حماس (§2). أفكار للتجربة الجاية:
   - أصوات سعودية أكثر حيوية من القائمة: Bader AlEnezy (`M7K7PORtDHQ4jggWnT0E`)، Nawaf Al-Enezi – Upbeat (`yEYsYg0uw4fWwUeTSSyC`)،
     Anas – Lively (`HEZ0bAXRVkfF27mtNQmG`)، Yousef – Warm & Trustworthy (`nhJWWCFdNdusuVUT3x19`)، Raed Alotaibi – نجدي من الرياض (`lBgZD85rJJVmqahd7yzK`)،
     Rashed – Narrator (`32VOws2aqnoZSe3MV44q`)، أو أصوات عالمية متعددة اللغات.
   - `eleven_v3` مع `stability` أقل (0.0 = Creative) ووسوم صوتية داخل النص مثل `[excited]` و`[whispers]`.
     لازم تشيلها من الكابشن، و**هذا غير مطبّق حالياً**.
   - سوِّ مقارنة A/B على مشهدين (hook + problem1) بعدة أصوات قبل ما تعتمد صوت.
9. **الإيقاع:** المشاهد الحين تمشي على طول الكلام. لتسريعها: كلام أقصر وأحمس، وقطعات كاميرا أسرع، ومؤثرات صوتية أكثر، وموسيقى خلفية.
10. **eleven_v3 بالعربي بطيء** (~2 كلمة/ثانية، والوقفات داخل توقيت الكلمات). الحل: الخاصية `speed` في `SolarBlackout` (Audio playbackRate، والتوقيتات تنضغط معه). 1.12 افتراضياً.
11. **اربط الأحداث بالكلمات مو بالثواني** (`cue(...)` في `cues.ts`). أي صوت أو سرعة يجي، المشهد يبقى متزامن.
12. **سور البيت ارتفاعه 2.2م:** أي لقطة للإنفيرتر أو اللوحة لازم الكاميرا تكون داخل الحوش (z < 6.6)، وإلا يغطيها السور.
13. **العناصر القريبة من الكاميرا** (نقاط التيار، النخل، أسلاك الشارع) تطلع ضخمة وتغطي اللقطة. شيّك لقطات الفحص قبل الرندر.
14. أسرع طريقة للفحص: سكربت يسوي bundle مرة وحدة ويرندر عدة إطارات (`renderStill`)، ثم اجمعها في صورة وحدة بـ ffmpeg `tile`.

## 9. سجل التجارب (كل تجربة تبني على اللي قبلها)

### تجربة 1 (2026-12-01): الحلقة الأولى، صوت فهد، إيقاع بطيء
- الإعدادات: `eleven_v3`، `stability 0.5`، `style 0.35`، ونص طويل بدون وسوم.
- **النتيجة:** المالك ما أعجبه. الصوت «نايم» وبدون مشاعر وأقرب للشامي، والإيقاع بطيء.

### تجربة 2 (2026-12-01): فيديو سريع 10 ثواني × 6 أصوات (`FastTest`)
- **الفكرة:** نعالج «النوم» من 4 جهات مع بعض:
  1. `stability 0.0` (أقصى تعبير) و`style 0.6`.
  2. وسوم نبرة داخل النص: `[excited]` و`[shouting]` و`[happy]` و`[confident]`.
  3. جمل قصيرة وحماسية.
  4. مونتاج سريع.
- **المونتاج:** قطع حاد في كل مشهد (`SHOTS` في `src/videos/test-10s/FastTest.tsx`)، واندفاع كاميرا خلال 0.45 إلى 0.7 ثانية،
  واهتزاز كاميرا في مشهد المشكلة، وفلاش أحمر وقت الضربة وأبيض لما يشتغل الجهاز، وصوت مؤثر على كل ضربة،
  والفاصل بين الجمل 0.12 ثانية بس (بدل 0.35).
- **الأصوات:** nawaf (`yEYsYg0uw4fWwUeTSSyC`)، anas (`HEZ0bAXRVkfF27mtNQmG`)، bader (`M7K7PORtDHQ4jggWnT0E`)،
  raed (`lBgZD85rJJVmqahd7yzK`)، yousef (`nhJWWCFdNdusuVUT3x19`)، fahad (`YCN2uLvOoKxKJtRmeub3`) للمقارنة.
- **الملفات:** `renders/voice-test/<name>.mp4` (12 إلى 13 ثانية لكل صوت). ملفات الصوت في `public/voiceover/test-10s/<name>/`.
- **تأكدنا:** الوسوم ما تنقرأ بصوت عالي (أول كلمة تبدأ قبل 0.5 ثانية)، والسكربت يشيلها من الكابشن.
- **النتيجة (رأي المالك):** ❌ ما فاز ولا صوت.
  - «بعضهم مايعين»: ناعمين وضعاف وما فيهم رجولة ولا ثقة.
  - «وبعضهم يبالغون»: صراخ مفتعل.
  - **جملة «لا لا لا!» غبية من الأساس**: الكتابة نفسها مفتعلة (cringe).
- **الدروس:**
  1. لا تكتب صراخ ولا مبالغة ولا تكرار (لا لا لا). المطلوب حماس **طبيعي** وفضول، مثل راوي قصة واثق، مو مهرج.
  2. `stability 0` مع وسوم `[shouting]` يطلّع مبالغة. لا تستخدمها مرة ثانية.
  3. أصوات المكتبة «السعودية» بالذكاء الاصطناعي ما أقنعت المالك لا بالإعدادات الهادية ولا بالحماسية.
     الخيار الجاي: صوت بشري (صوت المالك نفسه، أو مع Voice Changer)، أو أصوات عالمية متعددة اللغات (§10).
- **التصدير:** `npx remotion render FastTest out/x.mp4 --props='{"voice":"bader"}'`
- **التوليد:** `requests/run.json` بمهمة `voice-test` وقائمة `voices` و`stability`/`style` (انظر §6).

### تجربة 3 (2026-12-01): أصوات عالمية + الأكثر استخداماً بكل اللهجات
- **طلب المالك:** «International voices».
- **النص:** أعدت كتابته بشكل طبيعي، بدون صراخ ولا وسوم ولا «لا لا لا». مثال: «هنا المشكلة: اللوح يطلّع تيار مستمر، والثلاجة تبي متردد… فتخرب.»
- **الإعدادات:** `eleven_v3`، `stability 0.5` (طبيعي)، `style 0.3`.
- **مهمة جديدة:** `arabic-voices` تجيب أكثر 40 صوت عربي استخداماً بكل اللهجات، مع أصوات الحساب ← `reports/arabic-voices.txt`.
- **الأصوات:**

  | الاسم | المعرّف | الوصف |
  |---|---|---|
  | jeddawi | `yXEnnEln9armDCyhkXcA` | أكثر صوت سعودي استخداماً (55k)، عميق وواثق |
  | nasser | `cFUFIbKkO2iZFwS8cRnY` | Nasser AlJubaily، لهجة بيضاء، «high-energy hooks for social media ads» |
  | mazen | `rPNcQ53R703tTmtue1AT` | Mazen Lawand، فصحى، عميق واحترافي (183k) |
  | abdullah | `pCKbQ4EPGE06zpEPGNvS` | فصحى، حيوي (122k) |
  | charlie | `IKne3meq5aSn9XLyUdCD` | صوت عالمي (إنجليزي أسترالي) يتكلم عربي |
  | brian | `nPczCjzI2devNBz1zQrb` | صوت عالمي (أمريكي) يتكلم عربي |

- **الملفات:** `renders/voice-test-3/<name>.mp4`. طولها من 16 إلى 23 ثانية، لأن النص صار أطول والأصوات أهدأ.
- **النتيجة:** ⏳ بانتظار رأي المالك.

### تجربة 4 (2026-12-01): الحلقة 2 على فكرة مقطع decodedtheworld، بصوت عالمي
- **المرجع:** «Why do solar panels shut off in a blackout» (decodedtheworld، 2:54). نبني النظام قطعة قطعة على سطح بيت:
  لوح ولمبة ← توالي ← ميلان للجنوب ← تيار مستمر/متردد ← إنفيرتر ← الليل ← الشبكة ← العداد ثنائي الاتجاه ← الظل ← دايودات التجاوز ← فني الكهرباء ← الحماية من التشغيل المعزول ← البطاريات ← الهجين.
- **التكييف السعودي:** فيلا بسور وغرفة درج وخزان ماء ومكيفات سبليت. الغبار بدل المطر (مع عجاج). الألواح مايلة للجنوب **بزاوية 25° للرياض**.
  المكيف بدل الثلاجة. ظل **خزان الماء** بدل وحدة المكيف. ومثال **سيارة واقفة بنص المسار** بدل خرطوم الحديقة. والختام «أرسله لصاحبك اللي كل سنة يقول بركّب طاقة شمسية» مع دعوة للواتساب.
- **الصوت:** charlie وbrian (`eleven_v3`، `stability 0.5`، `style 0.3`)، ونص طبيعي بدون صراخ.
- **التصميم:** نفس عالم الـ toon، مع قطعات حادة ولقطات قريبة (الوصلات، الضاغط من الداخل، شاشة الإنفيرتر، أرقام العداد)، وكابشن جمل مثل المرجع (الكلمة المنطوقة تصفر)، وملصق باسم كل حل، ومؤثرات صوتية لكل حدث.
- **النتيجة:** ⏳ بانتظار رأي المالك على المعاينة.

## 10. المراجع

- خطة السلسلة وبنك الأفكار: [SERIES-PLAN.md](SERIES-PLAN.md)
- الرندر المتوازي على GitHub: [docs/github-parallel-render.md](docs/github-parallel-render.md) والسكل `github-parallel-render`.
- سكلز Remotion الرسمية: `.agents/skills/` (و`.claude/skills/`). اقرأ `remotion-markup/3d.md` و`arabic-text.md` و`remotion-render`.
