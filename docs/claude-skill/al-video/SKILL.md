---
name: al-video
description: Entry point for the owner's AL_video project (SA-502/AL_video): high-quality Arabic 3D explainer videos for ANY topic (YouTube, Reels, TikTok), first client Taqat Badila (solar). Use whenever the owner asks for a video, a voice, a render, a fix to an episode, or to continue the AL_video work, in any new conversation. Loads the repo and its living docs (AGENTS.md, docs/experiments.md, quality-bar skill), which hold every decision, owner note and lesson.
---

# AL_video: مدخل المشروع (اقرأ قبل أي شي)

هذا السكل **مدخل بس**. كل القرارات وملاحظات المالك والدروس والأرقام موجودة في المستودع وتتحدث هناك.
لا تعتمد على ذاكرتك ولا على هذا الملف للتفاصيل.

## 1. جهّز المستودع
1. أضف المستودع: `add_repo` مع owner `SA-502` وrepo `AL_video` وaccess `push`. ثم clone زي ما تقول الأداة، وسجّله بـ `register_repo_root`.
2. اشتغل على **أحدث فرع فيه الشغل**. الفروع المفتوحة: `git ls-remote --heads origin`.
   آخر فرع معروف: `claude/focused-lovelace-c51tjv`. إذا فيه فرع أحدث، شوف آخر commit فيه.
3. اقرأ **بهالترتيب**:
   - `AGENTS.md`: الهدف، وملاحظات المالك §2، و**الحالة الحالية §3 (ابدأ من هنا)**، والقيود، والدروس §8.
   - `.claude/skills/quality-bar/SKILL.md`: **معيار الجودة الإلزامي** للصوت والرسم وقائمة الفحص.
   - `docs/experiments.md`: كل تجربة ونتيجتها ورأي المالك. **آخر تجربة هي الشغل الجاري.**
   - للرندر: `docs/github-parallel-render.md` و`.claude/skills/github-parallel-render/SKILL.md`.

## 2. المشروع باختصار (التفاصيل في AGENTS.md)
- **فيديوهات عربية 3D لأي موضوع.** أي حل لازم يكون **عام** لكل المقاطع، مو تعديل خاص بمقطع واحد.
- **الصوت المعتمد:** ناصر الجبيلي على ElevenLabs `eleven_v3`، **بطلب واحد للمقطع كامل** (`scripts/voiceover.mjs`).
  ElevenLabs محجوب من الجلسات السحابية ومن هوتسبوت المالك، فالصوت يتولد على **GitHub Actions** («Make video» + `requests/run.json`).
- **الرسم:** شكل `studio` + `src/three/studio.tsx` (مجسمات واقعية). **ممنوع** الرجوع لمكعبات الـ toon.
- **الرندر:** «Render (parallel)» على GitHub، أو على لابتوب المالك بكرت RTX 4070.

## 3. خطوات أي مقطع
1. **النص:** بلهجة سعودية بيضاء طبيعية، بدون صراخ ولا مبالغة (تجربة 2). **لا تبدّل كلمات المالك عشان تتفادى خطأ نطق** (درس 26).
2. **الصوت:** **الطريق المعتمد لنطق صحيح 100%** (فكرة المالك): المالك يسجّل النص بجواله، ثم مهمة `voice-from-recording`
   تحوّله لصوت ناصر (ElevenLabs Speech-to-Speech)، وWhisper يعطي توقيت الكابشن. أعطه النص فقرة فقرة، مثل `requests/recordings/ep02.md`.
   **البديل بدون تسجيل:** ElevenLabs TTS بطلب واحد، ثم `asr-check` و`voice-consistency`. بس هذا فيه أخطاء نطق في الكلمات الملتبسة (تجربة 8).
3. **اللقطات:** `node scripts/check-stills.mjs <Composition> out/check`، وشيّك كل خانة على قائمة quality-bar.
4. **الرندر:** «Render (parallel)»، ثم فحص الإطارات والصوت.
5. **التسليم:** أرسل الفيديو والعيّنات للمالك بـ **SendUserFile** (ما يقدر يفتح ملفات الحاوية). وأرسل معها رابط GitHub.
6. **التوثيق:** ملاحظات المالك في `AGENTS.md` §2، والحالة في §3، والدروس في §8، والتجربة في `docs/experiments.md`. ثم commit وpush.

## 4. قواعد التعامل مع المالك
- كلّمه **بالعربي (لهجة سعودية)**، بأسلوب طبيعي مو تقرير. والمصطلح الإنجليزي بين قوسين.
- **الحكم الأخير على النطق والجودة بأذنه وعينه.** Whisper ما يسمع الشدّة. فلا تقول «صفر أخطاء» إلا لو وافق المالك.
- **لا تعدّل وصفة شغالة بدون ما تقول له ليش، وجرّب التعديل قبل ما تعتمده.**
- **إيميل الـ commit:** `207413237+SA-502@users.noreply.github.com`.
- **إذا انقطعت المحادثة أو طالت:** كل شي في الريبو. هذا السكل وAGENTS.md يكفون عشان تكمل من نفس النقطة.
