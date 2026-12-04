# مصنع فيديوهات طاقات بديلة (Remotion)

فيديوهات قصيرة عمودية بأسلوب «مشكلة ← حل»، في عالم 3D كرتوني، مع صوت ذكاء اصطناعي من ElevenLabs.
الخطة الكاملة للسلسلة في [SERIES-PLAN.md](SERIES-PLAN.md).

> **لأي وكيل ذكاء اصطناعي:** اقرأ [AGENTS.md](AGENTS.md) أولاً. فيه الهدف والحالة والقرارات والأخطاء وملاحظات صاحب المشروع.

## 🎬 شاهد الفيديوهات

### 👉 [اضغط هنا: صفحة الفيديوهات](https://github.com/SA-502/AL_video/releases/tag/videos)

في الصفحة، انزل تحت لـ **Assets** واضغط على اسم الفيديو: يفتح أو ينزل على جوالك كامل بدون تقطيع.
كل فيديو يخلص رندره ينضاف هناك تلقائياً.

| الحلقة | شاهد |
|---|---|
| 🍋 تجربة الليمون: سطحك… محطة كهرباء (Tilt-Shift، صوت ناصر v4) | [▶️ lemo-sun-roof-v1.mp4](https://github.com/SA-502/AL_video/releases/download/videos/lemo-sun-roof-v1.mp4) |
| 3. وش أرخص مصدر للكهرباء؟ (صوت ناصر) | [▶️ ep03-energy-cost-nasser.mp4](https://github.com/SA-502/AL_video/releases/download/videos/ep03-energy-cost-nasser.mp4) |
| 2. ليش الألواح الشمسية تطفى وقت انقطاع الكهرباء؟ (صوت ناصر، v5) | [▶️ ep02-v5-nasser.mp4](https://github.com/SA-502/AL_video/releases/download/videos/ep02-v5-nasser.mp4) |

## التراكيب في الكود

| المعرّف | المجلد | الوصف |
|---|---|---|
| `SolarHouse3D` | `src/videos/solar-house-3d` | الحلقة 1 بالـ 3D الكرتوني |
| `SolarFridge` | `src/videos/solar-fridge` | نسخة 2D أولية (مرفوضة كأسلوب، باقية كمرجع) |

## من الجوال: توليد الصوت والفيديو عن طريق GitHub

هذا الريبو فيه أداة اسمها **Make video** تشتغل على سيرفرات GitHub، فما تحتاج اللابتوب ولا تحتاج تفتح ElevenLabs من شبكتك.

### أول مرة بس
1. **حط مفتاح ElevenLabs كـ Secret:**
   الريبو ← Settings ← Secrets and variables ← Actions ← تبويب **Secrets** ← New repository secret
   - الاسم: `ELEVENLABS_API_KEY`
   - القيمة: مفتاحك (يبدأ بـ `sk_`)
2. **اختر الصوت:**
   Actions ← Make video ← Run workflow ← في خانة task اختر `saudi-voices` ← Run.
   افتح التشغيل لما يخلص، وتلقى قائمة أصوات سعودية لكل واحد منها رابط `listen` تسمعه منه.
3. أضف الصوت اللي عجبك إلى **My Voices** من تطبيق ElevenLabs.
4. **احفظ معرّف الصوت كـ Variable:**
   Settings ← Secrets and variables ← Actions ← تبويب **Variables** ← New repository variable
   - الاسم: `ELEVENLABS_VOICE_ID`
   - القيمة: الـ voice_id

### كل فيديو
Actions ← Make video ← Run workflow:
- `voice-and-render`: يولّد الصوت ويحفظه في الريبو، ويصدّر الفيديو. لما يخلص، تلقى الفيديو في أسفل صفحة التشغيل تحت **Artifacts** (ملف zip فيه الـ mp4).
- `voice-only`: الصوت بس، أسرع. بعدها تصدّر على اللابتوب بكرت الشاشة.
- `render-only`: تصدير بدون توليد صوت جديد.

> تطبيق GitHub على الجوال ممكن ما يعرض زر **Run workflow**. لو ما لقيته، افتح github.com من متصفح الجوال واختر عرض نسخة سطح المكتب.
> التصدير على سيرفرات GitHub بدون كرت شاشة، فيأخذ وقت أطول بكثير من اللابتوب (ممكن نص ساعة أو أكثر).

## على اللابتوب

```bash
npm install          # أول مرة
git pull             # يجيب ملفات الصوت اللي ولّدها GitHub
npm run dev          # المعاينة في Remotion Studio
npx remotion render SolarHouse3D out/solar-house-3d.mp4   # التصدير بكرت الشاشة
```

توليد الصوت من اللابتوب، إذا كانت الشبكة تفتح ElevenLabs: انسخ `.env.example` إلى `.env` وعبّه، وبعدها:

```bash
npm run voice -- solar-house-3d
```

## هيكل المشروع

- `src/three/`: الستايل الكرتوني (`toon.tsx`) والمجسمات (`objects.tsx`)، وهذي تنعاد في كل حلقة.
- `src/videos/<الحلقة>/script.json`: نص الحلقة. عدّل الكلام من هنا.
- `src/videos/<الحلقة>/story.ts`: وش يصير في كل لحظة، وحركة الكاميرا.
- `scripts/voiceover.mjs`: توليد الصوت مع توقيت كل كلمة.
- `public/voiceover/`: ملفات الصوت المولّدة.

## الترخيص

Remotion مجاني للأفراد والشركات اللي فيها 3 موظفين أو أقل. الشركات الأكبر تحتاج رخصة شركة: [الشروط](https://www.remotion.dev/docs/license).
