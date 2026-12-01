---
name: github-parallel-render
description: Render a full-quality Remotion video of this project on free GitHub Actions machines in parallel (19 machines, ~7-8 min for a 3-minute 3D video). Use when the owner asks to render/export a video without his laptop, or to test render speed.
---

# الرندر المتوازي على GitHub (سكل المشروع)

الدليل الكامل والأرقام المقاسة: [`docs/github-parallel-render.md`](../../../docs/github-parallel-render.md). اقرأه قبل أي تعديل على الـ workflow.

## الخطوات

1. تأكد إن الصوت مولّد للتركيبة (`public/voiceover/<video>/...`). لو مو مولّد، شغّل **Make video** بمهمة `voice-only` أول (§6 في AGENTS.md).
2. شغّل الرندر على الفرع اللي فيه الكود:
   ```bash
   gh api -X POST repos/SA-502/AL_video/actions/workflows/render-parallel.yml/dispatches \
     -f ref=<branch> -f 'inputs[composition]=<CompositionId>' -f 'inputs[output]=<file-name>' \
     -f 'inputs[chunks]=19' -f 'inputs[pieces]=4' -f 'inputs[save]=yes'
   ```
   بدون `gh`: عدّل `requests/render.json` على نفس الفرع وسوِّ push بنفس الحقول.
3. تابع: `gh run list -R SA-502/AL_video -w render-parallel.yml -L 1`، ثم `gh run view <id> -R SA-502/AL_video`.
4. النتيجة: `renders/<output>.mp4` في نفس الفرع (إذا أقل من 95MB) + Artifact اسمه `video` (14 يوم).
5. **سجّل التجربة** في جدول §4 بالدليل (الإعداد، الوقت الكلي، أبطأ جهاز، ملاحظة).

## قواعد

- `chunks` ≤ 19 على الحساب المجاني (جهاز الصوت يكمل الـ 20). على Pro ≤ 39.
- تجارب السرعة دايماً `save=no` عشان ما تنحفظ فيديوهات تجربة في تاريخ الريبو.
- لا ترفع `pieces` فوق 4 إلا لمقاطع طويلة جداً: كل قطعة تكلف ~5 ثواني.
- الريبو لازم يبقى **عام** عشان الدقائق تكون مجانية. لا تستخدم الـ Actions كسيرفر دائم أو مزرعة رندر شغالة 24 ساعة (ضد شروط GitHub).
