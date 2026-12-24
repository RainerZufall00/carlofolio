#!/usr/bin/env python3
"""Renders the App Store screenshots: simulator captures (screenshots-src/<lang>/) in a device
frame with headline, on the brand background, in German and English.

Output: screenshots/<locale>/<size>/NN_name.png in the sizes App Store Connect accepts:
iPhone 6.9" 1320x2868, iPhone 6.3" 1206x2622 (scaled from 6.9"), iPad 13" 2064x2752,
iPhone Duo 1398x2034 (outer display) and 2853x2007 (inner display).
Plus the product page header (21:9, 3840x1646) and the search result image (3:2, 3840x2560).

Needs a Chromium-based browser for the HTML -> PNG step: Google Chrome, or Playwright's
headless shell (`npx playwright install chromium`). Override with CHROME=/path/to/binary.
Off the Mac (no `sips`) it also needs Pillow, and the headlines use Inter instead of SF Pro.

    python3 store/render.py            # all languages
    python3 store/render.py en         # one language
"""

import glob
import html
import os
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'screenshots-src')
OUT = os.path.join(HERE, 'screenshots')

# lang -> (App Store locale, slides per device). Slide: (file name, source capture, tag, headline, subline, theme)
SLIDES = {
    'de': ('de-DE', {
        'iphone': [
            ('01_overview', 'p_depot_all', 'Für Großeltern', 'Das Depot der Enkel.<br>Einfach im Blick.',
             'Wert, Gewinn und Verlauf – groß und gut lesbar.', 'blue'),
            ('02_share', 'p_share', 'Ohne Konto', 'Per QR-Code<br>zu Oma &amp; Opa.',
             'Eltern richten ein, Großeltern scannen. Fertig.', 'blue'),
            ('03_purchases', 'p_mia_txns', 'Pro Enkelkind', 'Jede Anlage.<br>Jeder Kauf.',
             'Automatisch berechnet, auf den Cent genau.', 'blue'),
            ('04_plan', 'p_plan', 'In einer Minute', 'Sparplan anlegen<br>mit der ISIN.',
             'Monatlich oder einmalig, Kurse automatisch.', 'blue'),
            ('05_family', 'p_list', 'Die ganze Familie', 'Alle Großeltern.<br>Alle Enkel.',
             'Mehrere Depots an einem Ort, mit Gesamtwert.', 'blue'),
            ('06_dark', 'p_viewer_dark_ben', 'Hell &amp; dunkel', 'Angenehm<br>zu jeder Tageszeit.',
             'Dunkelmodus, große Zahlen, klare Pfeile.', 'dark'),
            ('07_privacy', 'p_welcome', 'Datenschutz', 'Kein Konto.<br>Kein Server.',
             'Alles bleibt auf dem Gerät. Ohne Werbung.', 'blue'),
        ],
        'ipad': [
            ('01_overview', 't_depot', 'Für Großeltern', 'Das Depot der Enkel.<br>Einfach im Blick.',
             'Auf dem iPad mit Verlauf, Anlagen und Käufen auf einen Blick.', 'blue'),
            ('02_dark', 't_dark', 'Hell &amp; dunkel', 'Groß, klar,<br>auch im Dunkelmodus.',
             'Großeltern sehen alles, ändern kann nur die Familie.', 'dark'),
            ('03_share', 't_share', 'Ohne Konto', 'Per QR-Code<br>zu Oma &amp; Opa.',
             'Eltern richten ein, Großeltern scannen. Fertig.', 'blue'),
        ],
        'duo_outer': [
            ('01_overview', 'd_outer_depot', 'Für Großeltern', 'Das Depot der Enkel.<br>Einfach im Blick.',
             'Zugeklappt: Wert, Gewinn und Verlauf.', 'blue'),
            ('02_family', 'd_outer_list', 'Die ganze Familie', 'Alle Großeltern.<br>Alle Enkel.',
             'Mehrere Depots an einem Ort, mit Gesamtwert.', 'blue'),
            ('03_dark', 'd_outer_dark', 'Hell &amp; dunkel', 'Angenehm<br>zu jeder Tageszeit.',
             'Dunkelmodus, große Zahlen, klare Pfeile.', 'dark'),
        ],
        'duo_inner': [
            ('01_overview', 'd_inner_depot_land', 'Für Großeltern', 'Das Depot der Enkel. Einfach im Blick.',
             'Aufgeklappt stehen Verlauf und Anlagen nebeneinander.', 'blue'),
            ('04_dark', 'd_inner_dark_land', 'Hell &amp; dunkel', 'Angenehm zu jeder Tageszeit.',
             'Dunkelmodus, große Zahlen, klare Pfeile.', 'dark'),
        ],
        'duo_inner_portrait': [
            ('02_child', 'd_inner_mia_port', 'Pro Enkelkind', 'Für jedes Kind<br>ein eigener Blick.',
             'Wert, Verlauf und Anlagen, auch im Hochformat.', 'blue'),
            ('03_family', 'd_inner_list_port', 'Die ganze Familie', 'Alle Großeltern.<br>Alle Enkel.',
             'Mehrere Depots an einem Ort, mit Gesamtwert.', 'blue'),
        ],
    }),
    'en': ('en-US', {
        'iphone': [
            ('01_overview', 'p_depot_all', 'For grandparents', 'Grandkids’ savings,<br>at a glance.',
             'Value, gains and history – big and easy to read.', 'blue'),
            ('02_share', 'p_share', 'No account', 'One QR code<br>to the grandparents.',
             'Parents set it up, grandparents scan. Done.', 'blue'),
            ('03_purchases', 'p_mia_txns', 'Per grandchild', 'Every holding.<br>Every purchase.',
             'Calculated automatically, to the cent.', 'blue'),
            ('04_plan', 'p_plan', 'In a minute', 'Add a savings plan<br>by ISIN.',
             'Monthly or one-off. Prices update daily.', 'blue'),
            ('05_family', 'p_list', 'The whole family', 'All grandparents.<br>All grandkids.',
             'Several portfolios in one place, with a total.', 'blue'),
            ('06_dark', 'p_viewer_dark_ben', 'Light &amp; dark', 'Easy on the eyes,<br>day and night.',
             'Dark mode, big numbers, clear arrows.', 'dark'),
            ('07_privacy', 'p_welcome', 'Privacy', 'No account.<br>No server.',
             'Everything stays on the device. No ads.', 'blue'),
        ],
        'ipad': [
            ('01_overview', 't_depot', 'For grandparents', 'Grandkids’ savings,<br>at a glance.',
             'On iPad with history, holdings and purchases side by side.', 'blue'),
            ('02_dark', 't_dark', 'Light &amp; dark', 'Big and clear,<br>also in dark mode.',
             'Grandparents see everything; only the family can edit.', 'dark'),
            ('03_share', 't_share', 'No account', 'One QR code<br>to the grandparents.',
             'Parents set it up, grandparents scan. Done.', 'blue'),
        ],
        'duo_outer': [
            ('01_overview', 'd_outer_depot', 'For grandparents', 'Grandkids’ savings,<br>at a glance.',
             'Folded: value, gains and history.', 'blue'),
            ('02_family', 'd_outer_list', 'The whole family', 'All grandparents.<br>All grandkids.',
             'Several portfolios in one place, with a total.', 'blue'),
            ('03_dark', 'd_outer_dark', 'Light &amp; dark', 'Easy on the eyes,<br>day and night.',
             'Dark mode, big numbers, clear arrows.', 'dark'),
        ],
        'duo_inner': [
            ('01_overview', 'd_inner_depot_land', 'For grandparents', 'Grandkids’ savings, at a glance.',
             'Unfolded, history and holdings sit side by side.', 'blue'),
            ('04_dark', 'd_inner_dark_land', 'Light &amp; dark', 'Easy on the eyes, day and night.',
             'Dark mode, big numbers, clear arrows.', 'dark'),
        ],
        'duo_inner_portrait': [
            ('02_child', 'd_inner_mia_port', 'Per grandchild', 'Every child<br>has their own view.',
             'Value, history and holdings, in portrait too.', 'blue'),
            ('03_family', 'd_inner_list_port', 'The whole family', 'All grandparents.<br>All grandkids.',
             'Several portfolios in one place, with a total.', 'blue'),
        ],
    }),
}

# Product page header (21:9) and search result (3:2) images, new in App Store Connect since
# October 2026. lang -> texts; the devices show the same captures as the screenshots.
PROMO = {
    'de': dict(
        header=('Das Depot der Enkel.<br>Einfach im Blick.', 'Für Großeltern gemacht. Ohne Konto, ohne Server.'),
        search=('Für Oma &amp; Opa:<br>das Depot der Enkel.', 'Wert, Verlauf und Käufe – groß und klar.'),
    ),
    'en': dict(
        header=('Grandkids’ savings,<br>at a glance.', 'Made for grandparents. No account, no server.'),
        search=('For grandparents:<br>the grandkids’ savings.', 'Value, history and purchases – big and clear.'),
    ),
}
PROMO_SIZES = {'header': (3840, 1646, 'Header-21x9'), 'search': (3840, 2560, 'Search-3x2')}

DEVICES = {
    # canvas, device screen width on the canvas, bezel, screen corner radius, headline/subline size;
    # `also`: further sizes scaled from this one (same aspect ratio within 0.1 %);
    # `side`: width of a text column left of the device, instead of the headline above it
    'iphone': dict(w=1320, h=2868, src_w=1320, screen=900, bezel=26, radius=124, island=True,
                   h1=118, sub=52, tag=40, top=190, folder='iPhone-6.9', also={'iPhone-6.3': (1206, 2622)}),
    'ipad': dict(w=2064, h=2752, src_w=2064, screen=1320, bezel=38, radius=44, island=False,
                 h1=128, sub=58, tag=44, top=170, folder='iPad-13', also={}),
    'duo_outer': dict(w=1398, h=2034, src_w=1398, screen=890, bezel=24, radius=58, island=False,
                      h1=104, sub=46, tag=36, top=96, folder='iPhone-Duo-outer', also={}),
    # Both on the landscape canvas, so the set looks the same whichever way the phone was held.
    'duo_inner': dict(w=2853, h=2007, src_w=2853, screen=1870, bezel=30, radius=58, island=False,
                      h1=124, sub=58, tag=44, top=84, folder='iPhone-Duo-inner', also={}),
    'duo_inner_portrait': dict(w=2853, h=2007, src_w=2007, screen=1230, bezel=30, radius=58, island=False,
                               h1=148, sub=64, tag=48, top=0, folder='iPhone-Duo-inner', also={}, side=1360),
}

THEMES = {
    'blue': dict(bg='linear-gradient(165deg, #4f8ff7 0%, #2563eb 42%, #1a44c4 100%)', text='#ffffff',
                 sub='rgba(255,255,255,.86)', tag_bg='rgba(255,255,255,.16)', tag='#ffffff',
                 line='#bfdbfe', line_op=.22, glow='rgba(255,255,255,.22)'),
    'dark': dict(bg='linear-gradient(165deg, #172554 0%, #0b1220 55%, #070b14 100%)', text='#f8fafc',
                 sub='rgba(226,232,240,.8)', tag_bg='rgba(96,165,250,.18)', tag='#93c5fd',
                 line='#60a5fa', line_op=.20, glow='rgba(59,130,246,.30)'),
}


def page(d, lang, slide):
    _, src, tag, h1, sub, theme = slide
    t = THEMES[theme]
    scale = d['screen'] / d['src_w']
    img = os.path.join(SRC, lang, src + '.png')
    # Island of the iPhone 18 Pro Max: ~375 x 110 px, 34 px from the top (screen pixels).
    island = (
        f'<div class="island" style="width:{375*scale:.0f}px;height:{110*scale:.0f}px;top:{34*scale:.0f}px;'
        f'border-radius:{55*scale:.0f}px"></div>' if d['island'] else ''
    )
    # The rising savings line of the app icon, large and faint behind the device.
    W, H = d['w'], d['h']
    pts = [(-.05, .93), (.2, .82), (.38, .87), (.62, .66), (.78, .72), (1.05, .45)]
    path = 'M' + ' L'.join(f'{x*W:.0f} {y*H:.0f}' for x, y in pts)
    side = f'''
header{{position:absolute;left:0;top:0;bottom:0;width:{d['side']}px;padding:0 0 0 150px;text-align:left;
  display:flex;flex-direction:column;justify-content:center;align-items:flex-start}}
p{{margin-left:0;margin-right:0;text-wrap:balance}}
.device{{left:auto;right:130px;top:50%;bottom:auto;transform:translateY(-50%)}}''' if d.get('side') else ''
    return f'''<!doctype html><html><head><meta charset="utf-8"><style>
*{{margin:0;padding:0;box-sizing:border-box}}
html,body{{width:{W}px;height:{H}px;overflow:hidden}}
body{{background:{t['bg']};font-family:-apple-system,"SF Pro Display","Inter Display",system-ui,sans-serif;
  -webkit-font-smoothing:antialiased;position:relative;text-align:center}}
.glow{{position:absolute;left:50%;top:-{H*.12:.0f}px;width:{W*1.2:.0f}px;height:{H*.5:.0f}px;
  transform:translateX(-50%);background:radial-gradient(closest-side,{t['glow']},transparent);}}
svg.deco{{position:absolute;inset:0}}
header{{position:relative;padding:{d['top']}px 80px 0}}
.tag{{display:inline-block;font-size:{d['tag']}px;font-weight:600;letter-spacing:.02em;color:{t['tag']};
  background:{t['tag_bg']};padding:{d['tag']*.32:.0f}px {d['tag']*.8:.0f}px;border-radius:999px;margin-bottom:{d['tag']*1.1:.0f}px}}
h1{{font-size:{d['h1']}px;line-height:1.06;font-weight:800;letter-spacing:-.025em;color:{t['text']}}}
p{{font-size:{d['sub']}px;line-height:1.3;font-weight:500;color:{t['sub']};margin:{d['sub']*.6:.0f}px auto 0;max-width:{W*.82:.0f}px}}
.device{{position:absolute;left:50%;bottom:{H*.045:.0f}px;transform:translateX(-50%);
  padding:{d['bezel']}px;background:#0a0a0d;border-radius:{d['radius']+d['bezel']}px;
  box-shadow:0 0 0 {d['bezel']*.18:.0f}px #3a3d46, 0 {H*.02:.0f}px {H*.05:.0f}px rgba(3,10,40,.45)}}
.device img{{display:block;width:{d['screen']}px;border-radius:{d['radius']}px}}
.island{{position:absolute;left:50%;transform:translateX(-50%);background:#000;margin-top:{d['bezel']}px}}{side}
</style></head><body>
<div class="glow"></div>
<svg class="deco" viewBox="0 0 {W} {H}" width="{W}" height="{H}"><path d="{path}" fill="none"
  stroke="{t['line']}" stroke-opacity="{t['line_op']}" stroke-width="{W*.045:.0f}" stroke-linecap="round" stroke-linejoin="round"/></svg>
<header><div class="tag">{tag}</div><h1>{h1}</h1><p>{sub}</p></header>
<div class="device"><img src="file://{html.escape(img)}">{island}</div>
</body></html>'''


def frame(img, screen, bezel, radius, island, style=''):
    """A device frame around one capture; `screen` = width of the screen on the canvas."""
    k = screen / 1320
    isl = (f'<div class="island" style="width:{375*k:.0f}px;height:{110*k:.0f}px;top:{34*k + bezel:.0f}px;'
           f'border-radius:{55*k:.0f}px"></div>' if island else '')
    return (f'<div class="dev" style="padding:{bezel}px;border-radius:{radius + bezel}px;{style}">'
            f'<img src="file://{html.escape(img)}" style="width:{screen}px;border-radius:{radius}px">{isl}</div>')


def promo_page(kind, lang):
    W, H, _ = PROMO_SIZES[kind]
    h1, sub = PROMO[lang][kind]
    t = THEMES['blue']
    src = lambda name: os.path.join(SRC, lang, name + '.png')
    if kind == 'header':
        # Text left, iPad + iPhone right, both bleeding off the bottom edge.
        devices = (
            frame(src('t_depot'), 1080, 30, 36, False, 'left:2420px;top:250px')
            + frame(src('p_depot_all'), 560, 18, 78, True, 'left:2040px;top:430px')
        )
        text = (f'<div class="txt" style="left:300px;top:0;bottom:0;width:1700px;justify-content:center">'
                f'<h1 style="font-size:168px">{h1}</h1><p style="font-size:76px">{sub}</p></div>')
    else:
        # Headline on top, three phones below, bleeding off the bottom edge.
        w = 900
        devices = (
            frame(src('p_share'), w, 26, 124, True, f'left:{W/2 - w*1.62:.0f}px;top:1080px;transform:rotate(-4deg)')
            + frame(src('p_viewer_dark_ben'), w, 26, 124, True, f'left:{W/2 + w*0.62:.0f}px;top:1080px;transform:rotate(4deg)')
            + frame(src('p_depot_all'), w, 26, 124, True, f'left:{W/2 - w/2 - 26:.0f}px;top:900px;z-index:2')
        )
        text = (f'<div class="txt" style="left:0;right:0;top:170px;align-items:center;text-align:center">'
                f'<h1 style="font-size:180px">{h1}</h1><p style="font-size:84px">{sub}</p></div>')
    pts = [(-.05, .9), (.2, .78), (.38, .84), (.62, .6), (.78, .68), (1.05, .35)]
    path = 'M' + ' L'.join(f'{x*W:.0f} {y*H:.0f}' for x, y in pts)
    return f"""<!doctype html><html><head><meta charset="utf-8"><style>
*{{margin:0;padding:0;box-sizing:border-box}}
html,body{{width:{W}px;height:{H}px;overflow:hidden}}
body{{background:{t['bg']};font-family:-apple-system,"SF Pro Display","Inter Display",system-ui,sans-serif;-webkit-font-smoothing:antialiased;position:relative}}
.glow{{position:absolute;left:30%;top:-{H*.3:.0f}px;width:{W*.9:.0f}px;height:{H:.0f}px;background:radial-gradient(closest-side,{t['glow']},transparent)}}
svg{{position:absolute;inset:0}}
.txt{{position:absolute;display:flex;flex-direction:column;color:{t['text']}}}
h1{{line-height:1.05;font-weight:800;letter-spacing:-.025em}}
p{{margin-top:.55em;line-height:1.3;font-weight:500;color:{t['sub']}}}
.dev{{position:absolute;background:#0a0a0d;box-shadow:0 0 0 5px #3a3d46,0 40px 120px rgba(3,10,40,.5)}}
.dev img{{display:block}}
.island{{position:absolute;left:50%;transform:translateX(-50%);background:#000}}
</style></head><body><div class="glow"></div>
<svg viewBox="0 0 {W} {H}" width="{W}" height="{H}"><path d="{path}" fill="none" stroke="{t['line']}" stroke-opacity="{t['line_op']}"
 stroke-width="{H*.07:.0f}" stroke-linecap="round" stroke-linejoin="round"/></svg>
{devices}{text}</body></html>"""


def chrome():
    if os.environ.get('CHROME'):
        return os.environ['CHROME']
    cands = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
    cands += sorted(glob.glob(os.path.expanduser(
        '~/Library/Caches/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-*/chrome-headless-shell')), reverse=True)
    cands += [shutil.which(n) for n in ('google-chrome', 'chromium', 'chromium-browser')]
    for c in cands:
        if c and os.path.exists(c):
            return c
    sys.exit('No Chromium found; set CHROME=/path/to/chrome')


def render(lang):
    store_locale, devices = SLIDES[lang]
    exe = chrome()
    for name, slides in devices.items():
        d = DEVICES[name]
        out = os.path.join(OUT, store_locale, d['folder'])
        os.makedirs(out, exist_ok=True)
        with tempfile.TemporaryDirectory() as tmp:
            for slide in slides:
                if not os.path.exists(os.path.join(SRC, lang, slide[1] + '.png')):
                    print(f'skipped {store_locale}/{d["folder"]}/{slide[0]}: no capture {lang}/{slide[1]}.png')
                    continue
                png = os.path.join(out, slide[0] + '.png')
                shoot(exe, d, page(d, lang, slide), os.path.join(tmp, slide[0] + '.html'), png)
                for folder, (w, h) in d['also'].items():
                    os.makedirs(os.path.join(OUT, store_locale, folder), exist_ok=True)
                    small = os.path.join(OUT, store_locale, folder, slide[0] + '.png')
                    resize(png, w, h, small)
                    print(small)
    for kind, (w, h, folder) in PROMO_SIZES.items():
        out = os.path.join(OUT, store_locale, folder)
        os.makedirs(out, exist_ok=True)
        with tempfile.TemporaryDirectory() as tmp:
            shoot(exe, dict(w=w, h=h), promo_page(kind, lang), os.path.join(tmp, kind + '.html'), os.path.join(out, kind + '.png'))


def resize(png, w, h, out):
    if shutil.which('sips'):
        subprocess.run(['sips', '-z', str(h), str(w), png, '--out', out], check=True, capture_output=True)
    else:
        from PIL import Image
        with Image.open(png) as im:
            im.resize((w, h), Image.Resampling.LANCZOS).save(out)


def drop_alpha(png):
    """App Store Connect rejects screenshots with an alpha channel."""
    if shutil.which('sips'):  # a round trip through BMP drops it
        subprocess.run(['sips', '-s', 'format', 'bmp', png, '--out', png + '.bmp'], check=True, capture_output=True)
        subprocess.run(['sips', '-s', 'format', 'png', png + '.bmp', '--out', png], check=True, capture_output=True)
        os.remove(png + '.bmp')
    else:
        from PIL import Image
        with Image.open(png) as im:
            rgb = im.convert('RGB')
        rgb.save(png)


def shoot(exe, d, page_html, f, png):
    with open(f, 'w') as fh:
        fh.write(page_html)
    subprocess.run([exe, '--headless', '--hide-scrollbars', '--force-device-scale-factor=1',
                    '--allow-file-access-from-files', f'--window-size={d["w"]},{d["h"]}',
                    f'--screenshot={png}', 'file://' + f], check=True, capture_output=True)
    drop_alpha(png)
    print(png)


if __name__ == '__main__':
    for lang in sys.argv[1:] or SLIDES:
        render(lang)
