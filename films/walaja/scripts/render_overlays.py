#!/usr/bin/env python3
"""
Render studio-grade transparent 1920x1080 Arabic cinema graphics overlays
(Opening Title Card, 6 Upper-Right Act/Location Slates, Closing Epilogue Card)
using Headless Chrome + local Amiri/Cairo/Reem Kufi fonts.
"""
import json
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TIMING_PATH = ROOT / "timing.json"
FONTS_DIR = ROOT / "fonts"
OUT_DIR = ROOT / "overlays"
CHROME = "/usr/bin/google-chrome"


def font_css() -> str:
    amiri = (FONTS_DIR / "amiri-arabic-700-normal.ttf").resolve().as_uri()
    cairo = (FONTS_DIR / "cairo-arabic-700-normal.ttf").resolve().as_uri()
    kufi = (FONTS_DIR / "reem-kufi-arabic-700-normal.ttf").resolve().as_uri()
    return f"""
    @font-face {{ font-family: 'AmiriLocal'; src: url('{amiri}') format('truetype'); font-weight: 700; }}
    @font-face {{ font-family: 'CairoLocal'; src: url('{cairo}') format('truetype'); font-weight: 700; }}
    @font-face {{ font-family: 'KufiLocal';  src: url('{kufi}')  format('truetype'); font-weight: 700; }}
    * {{ box-sizing: border-box; margin: 0; padding: 0; }}
    html, body {{
        width: 1920px; height: 1080px;
        background: transparent !important;
        overflow: hidden;
        direction: rtl;
        font-family: 'CairoLocal', sans-serif;
        -webkit-font-smoothing: antialiased;
    }}
    """


def render_html_png(body_html: str, extra_css: str, out_png: Path):
    html = f"""<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>
{font_css()}
{extra_css}
</style></head><body>{body_html}</body></html>"""
    with tempfile.NamedTemporaryFile("w", suffix=".html", delete=False, encoding="utf-8") as tf:
        tf.write(html)
        html_path = Path(tf.name)
    try:
        subprocess.run(
            [
                CHROME,
                "--headless=new",
                "--no-sandbox",
                "--disable-gpu",
                "--hide-scrollbars",
                "--default-background-color=00000000",
                "--window-size=1920,1080",
                "--force-device-scale-factor=1",
                f"--screenshot={out_png.resolve()}",
                html_path.resolve().as_uri(),
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
    finally:
        html_path.unlink(missing_ok=True)


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    timing = json.load(open(TIMING_PATH, encoding="utf-8"))

    # 1. Opening Monumental Title Overlay (upper-center so zero clash with bottom subtitles)
    title_css = """
    .wrap {
        position: absolute; top: 0; left: 0; right: 0;
        display: flex; flex-direction: column; align-items: center; text-align: center;
        padding: 96px 90px 140px;
        background: radial-gradient(ellipse 52% 62% at 50% 42%, rgba(8, 10, 14, 0.74) 0%, rgba(8, 10, 14, 0.30) 52%, rgba(8, 10, 14, 0) 100%);
    }
    .eyebrow {
        font-family: 'CairoLocal', sans-serif;
        font-size: 25px; color: #e8c77b; letter-spacing: 0;
        text-shadow: 0 2px 14px rgba(0,0,0,0.95);
        margin-bottom: 10px;
    }
    .rule {
        width: 360px; height: 2px; margin: 12px auto 14px;
        background: linear-gradient(90deg, rgba(232,199,123,0), rgba(242,200,104,0.95), rgba(232,199,123,0));
    }
    .main-title {
        font-family: 'AmiriLocal', serif;
        font-size: 118px; line-height: 1.12;
        background: linear-gradient(180deg, #fff6db 0%, #f1c76b 55%, #b8822a 100%);
        -webkit-background-clip: text; -webkit-text-fill-color: transparent;
        filter: drop-shadow(0 6px 22px rgba(0,0,0,0.95));
    }
    .subtitle {
        font-family: 'CairoLocal', sans-serif;
        font-size: 33px; color: #f6f1e6;
        text-shadow: 0 3px 16px rgba(0,0,0,0.95);
    }
    """
    title_html = """
    <div class="wrap">
      <div class="eyebrow">صفر ١٢ هـ &nbsp;•&nbsp; مايو ٦٣٣ م &nbsp;•&nbsp; سهل الولجة — العراق</div>
      <div class="main-title">معركة الولجة</div>
      <div class="rule"></div>
      <div class="subtitle">الكمّاشة المزدوجة — عبقرية خالد بن الوليد</div>
    </div>
    """
    render_html_png(title_html, title_css, OUT_DIR / "title_card.png")
    print("Rendered title_card.png")

    # 2. Six Act / Location Slates (Upper-Right RTL Documentary Style -> zero clash with subtitles)
    act_css = """
    .slate {
        position: absolute; top: 64px; right: 76px;
        display: flex; flex-direction: row; align-items: stretch;
        padding: 18px 26px 20px 56px;
        background: linear-gradient(270deg, rgba(9, 11, 16, 0.84) 0%, rgba(9, 11, 16, 0.62) 72%, rgba(9, 11, 16, 0.0) 100%);
        border-right: 5px solid #e7b958;
        border-radius: 2px;
    }
    .content { display: flex; flex-direction: column; gap: 6px; }
    .chapter {
        font-family: 'CairoLocal', sans-serif;
        font-size: 21px; color: #e7b958;
        text-shadow: 0 2px 10px rgba(0,0,0,0.9);
    }
    .title {
        font-family: 'AmiriLocal', serif;
        font-size: 46px; line-height: 1.15; color: #fbf6ec;
        text-shadow: 0 3px 14px rgba(0,0,0,0.95);
    }
    .loc {
        font-family: 'CairoLocal', sans-serif;
        font-size: 22px; color: #d8cfc0;
        text-shadow: 0 2px 10px rgba(0,0,0,0.9);
    }
    """
    act_names = ["الفَصل الأوّل", "الفَصل الثّاني", "الفَصل الثّالث", "الفَصل الرّابع", "الفَصل الخامس", "الفَصل السّادس"]
    seen_acts = set()
    for b in timing["beats"]:
        act_num = int(b["act"])
        if b.get("act_title") and act_num not in seen_acts:
            seen_acts.add(act_num)
            label = act_names[act_num - 1] if 1 <= act_num <= 6 else f"الفصل {act_num}"
            html = f"""
            <div class="slate">
              <div class="content">
                <div class="chapter">{label}</div>
                <div class="title">{b['act_title']}</div>
                <div class="loc">{b.get('location', '')}</div>
              </div>
            </div>
            """
            out_p = OUT_DIR / f"act_{act_num:02d}.png"
            render_html_png(html, act_css, out_p)
            print(f"Rendered {out_p.name}: {b['act_title']}")

    # 3. Closing Epilogue Card (centered over dimmed sunset)
    end_css = """
    .scrim {
        position: absolute; inset: 0;
        background: radial-gradient(circle at 50% 48%, rgba(7, 9, 13, 0.72) 0%, rgba(7, 9, 13, 0.90) 100%);
        display: flex; flex-direction: column; align-items: center; justify-content: center;
        text-align: center; padding: 80px;
    }
    .tag { font-size: 26px; color: #e6bd64; margin-bottom: 14px; }
    .big {
        font-family: 'AmiriLocal', serif; font-size: 108px; line-height: 1.15;
        background: linear-gradient(180deg, #fff6db 0%, #f1c76b 55%, #b8822a 100%);
        -webkit-background-clip: text; -webkit-text-fill-color: transparent;
        filter: drop-shadow(0 6px 24px rgba(0,0,0,0.95));
    }
    .rule {
        width: 420px; height: 2px; margin: 22px auto 24px;
        background: linear-gradient(90deg, rgba(232,199,123,0), rgba(242,200,104,0.95), rgba(232,199,123,0));
    }
    .quote { font-size: 36px; color: #f5efe3; margin-bottom: 34px; }
    .src { font-size: 22px; color: #b9afa0; }
    """
    end_html = """
    <div class="scrim">
      <div class="tag">سيف الله المسلول — خالد بن الوليد</div>
      <div class="big">معركة الولجة</div>
      <div class="rule"></div>
      <div class="quote">الكمّاشة المزدوجة التي حطّمت أسطورة التفوّق العددي</div>
      <div class="src">صفر ١٢ هـ / مايو ٦٣٣ م &nbsp;•&nbsp; المصادر التاريخية: تاريخ الطبري • البداية والنهاية لابن كثير • فتوح البلدان للبلاذري</div>
    </div>
    """
    render_html_png(end_html, end_css, OUT_DIR / "end_card.png")
    print("Rendered end_card.png")


if __name__ == "__main__":
    main()
