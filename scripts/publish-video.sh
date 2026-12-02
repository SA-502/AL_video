#!/usr/bin/env bash
# Puts finished videos on the repository's Videos page (GitHub Releases, tag "videos"), where the
# owner can watch or download them with one tap. Used by "Render (parallel)" and "Publish videos".
#   bash scripts/publish-video.sh renders/a.mp4 [renders/b.mp4 ...]     (needs GH_TOKEN)
set -euo pipefail
REPO="${GITHUB_REPOSITORY:-SA-502/AL_video}"
if ! gh release view videos -R "$REPO" >/dev/null 2>&1; then
  gh release create videos -R "$REPO" --target main --title "🎬 الفيديوهات" \
    --notes "كل فيديو جاهز ينحط هنا تلقائياً بعد الرندر. اضغط على اسم الفيديو تحت **Assets** يفتح أو ينزل على جوالك. الأحدث فوق."
fi
for f in "$@"; do
  [ -f "$f" ] || { echo "missing: $f"; continue; }
  gh release upload videos "$f" -R "$REPO" --clobber
  echo "Published: https://github.com/$REPO/releases/download/videos/$(basename "$f")"
done
