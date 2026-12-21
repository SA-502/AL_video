# مسار الليمون (Lemo-Opuscar) جنب مسار Remotion

هذا المجلد **مسار ثاني** لصناعة الفيديو، يشتغل **جنب** شغلنا القديم (Remotion في `src/`) ولا يلمسه.

- **الصورة:** من مكتبة الليمون ([lemomo-ai/lemo-opuscar](https://github.com/lemomo-ai/lemo-opuscar)): 99 أسلوب، وأدلة إخراج، وأدوات رندر وموسيقى.
- **الصوت العربي:** من مشروعنا كما هو: صوت ناصر على ElevenLabs (مهمة `voice-test` أو `voice-only` في «Make video»)، وفحص Whisper، وقاموس الشدّة.
- **بدون موسيقى أبداً:** مؤثرات صوتية بس (قرار المالك 2026-12-04). `mix.py` ما فيه أي آلة موسيقية، ولا تضيف موسيقى من المكتبة حتى لو الأسلوب يطلبها في `STYLE.md`.
- **الرندر:** workflow اسمه **Render Lemo (parallel)** يوزّع الإطارات على 19 جهاز في GitHub، ويسوي الموسيقى والدمج على جهاز إضافي، ويرفع الفيديو لصفحة الفيديوهات (Releases → `videos`).

## طريقة الاستخدام (للمالك)

ما تحتاج تختار أسلوب بنفسك. قل للوكيل الهدف بس، مثلاً:

> سو مقطع 45 ثانية بمكتبة الليمون عن «ليش الألواح تحتاج تنظيف من الغبار».

والوكيل (السكل `/lemo-video`):
1. يختار الأسلوب المناسب من الـ 99 ويقول لك ليش.
2. يكتب النص، ويولّد صوت ناصر على GitHub، ويفحص النطق بـ Whisper.
3. يبني المشاهد في `lemo/<اسم المقطع>/` ويراجع لقطات منها.
4. يشغّل الرندر بتعديل `lemo/render.json` ويعطيك رابط الفيديو.

ولو حاب تختار أسلوب بنفسك: [معرض الأساليب](https://lemomo-ai.github.io/lemo-opuscar/)، وقل اسمه للوكيل.

## الملفات

| الملف | وش هو |
|---|---|
| `render.json` | طلب الرندر. للأفقي: `"size": "1920x1080"`، ولجودة خاصة بالفيلم: `"q": "ssaa=1.25&dof=32"`. أي تعديل عليه + push يشغّل «Render Lemo (parallel)» على نفس الفرع. `"quality": "full"` (الافتراضي، أحسن شي، حوالي 30 دقيقة لمقطع 42 ثانية) أو `"fast"` (حوالي 15 دقيقة) |
| `tools/render-range.mjs` | يرندر مدى إطارات معيّن بمتصفح واحد (اللي يشغّله كل جهاز في GitHub) |
| `tools/dump-subs.mjs` | يطلّع ملف الكابشن `.srt` من الصفحة |
| `sun-roof/` | أول مقطع: «سطحك… محطة كهرباء» بأسلوب Tilt-Shift Miniature (حارة سعودية كأنها مجسّم) |
| `saudi-founding/` | فيلم وثائقي 14.6 دقيقة أفقي: «قصة تأسيس المملكة العربية السعودية» بأسلوب Paper-cut Lightbox (ورق مقصوص مضاء). نصه ومصادره في `FACTS.md`، ولقطاته في `src/plan.js` |
| `yarmouk/` | فيلم «اليرموك» 16.4 دقيقة أفقي. لوحات AI (Canva) بحركة كاميرا، وخرائط معارك متحركة بالكود (`src/maps.js`)، وأصوات متعددة (`story.json` + `prep_voice.py`). صفحة Canvas 2D، فالرندر سريع (~0.1 ثانية للإطار) |
| `tools/contact.mjs` | صورة فحص: لقطة من كل شوت في صورة وحدة (لأي فيلم) |

## مقطع جديد

1. انسخ `sun-roof/` باسم جديد (الأدوات `post.js` و`sky.js` و`geo.js` و`prep_voice.py` و`mix.py` تنفع لأغلب الأساليب الثلاثية الأبعاد).
2. النص في `src/videos/<video>/script.json` (نفس شكل حلقات Remotion)، والصوت بمهمة `voice-test` في `requests/run.json`.
3. الصفحة لازم تعرّف `window.render(t)` و`window.DUR` و`window.READY` (عقد مكتبة الليمون، `TECHNIQUE.md` §2)، وكل شي فيها **حتمي** (بدون `Math.random` و`Date.now`).
4. معاينة لقطات على أي جهاز فيه المكتبة:
   `cd <lemo-opuscar> && LEMO_ANGLE=swiftshader node core/render/still.mjs <AL_video>/lemo/<film> 3 12 25 --size 1080x1920 --q 'ssaa=1&noao'`
5. الرندر: عدّل `lemo/render.json` (film، video، take، output) وسوِّ push.

## الرندر على اللابتوب (كرت الشاشة)

من مجلد AL_video في PowerShell:

```powershell
git pull
powershell -ExecutionPolicy Bypass -File lemo\render-local.ps1 -Film sun-roof -Video lemo-sun-roof -Take nasser-v4 -Output lemo-sun-roof-laptop
```

أول مرة ينزّل حوالي 300 ميقا (المكتبة، والمتصفح، وبايثون، وffmpeg 7) في `%USERPROFILE%\lemo-opuscar`، وبعدها ما ينزّل شي.
الناتج `renders\<Output>.mp4` بالجودة الكاملة. ⚠️ ما انجرّب على ويندوز للحين: أول تشغيل هو التجربة.

## أرقام وقيود

- المكتبة مثبتة على commit محدد (`LEMO_SHA` في الـ workflow)، عشان تحديثاتها ما تخرّب مقطع مجرّب. حدّثه بقصد وجرّب بعدها.
- أجهزة GitHub بدون كرت شاشة: الرسم الثلاثي الأبعاد بـ SwiftShader. `sun-roof` بالجودة الكاملة ≈ 9 ثواني للإطار على جهاز بنواتين.
- ffmpeg لازم 7 أو أحدث للدمج (`mux.sh` في المكتبة)، والـ workflow ينزّل نسخة static.
- الأصوات الجاهزة في المكتبة إنجليزي وصيني بس، فالصوت العربي دايماً من مسارنا (ElevenLabs).
