# 祭りの屋台の幕、ちょうちんの字、紅白幕、法被の柄を描く。使い方：python signs.py <出力フォルダ>
import sys, os, math; from PIL import Image, ImageDraw, ImageFont, ImageFilter
O = sys.argv[1]; os.makedirs(O, exist_ok=True); W = 'C:/Windows/Fonts/'; F = lambda n, s: ImageFont.truetype(W + n, s); POP, KAI = 'HGRPP1.TTC', 'HGRGY.TTC'
def text(d, s, xy, f, fill, stroke=0, sf=None): d.text(xy, s, font=f, fill=fill, anchor='mm', stroke_width=stroke, stroke_fill=sf)
for k, (s, bg, fg, st, edge) in {'kakigori': ('かき氷', '#eef4f6', '#c4281e', '#ffffff', '#2f7fb8'), 'takoyaki': ('たこ焼き', '#b8241a', '#fff4d8', '#5a0d08', '#f0c33c'), 'kingyo': ('金魚すくい', '#1f5f8f', '#ffffff', '#0d2f4c', '#e8583a'), 'wataame': ('わたあめ', '#f3b9c6', '#c22f62', '#ffffff', '#ffffff'), 'yakisoba': ('焼きそば', '#e9b22a', '#8f1c12', '#fff4d0', '#b8241a'), 'yoyo': ('ヨーヨー', '#2d7a55', '#fff6da', '#123c28', '#f0c33c')}.items():
    im = Image.new('RGB', (1024, 256), bg); d = ImageDraw.Draw(im); d.rectangle((0, 0, 1024, 16), fill=edge)
    for i in range(16): d.pieslice((i * 64, 216, i * 64 + 64, 296), 180, 360, fill=edge)
    f = F(POP, 172 if len(s) < 5 else 160); w = d.textlength(s, font=f); g = (900 - w) / max(1, len(s) - 1); x = 62
    for c in s: cw = d.textlength(c, font=f); text(d, c, (x + cw / 2, 118), f, fg, 9, st); x += cw + g
    im.save(f'{O}/{k}.png')
im = Image.new('RGB', (512, 256)); d = ImageDraw.Draw(im); [d.rectangle((i * 64, 0, i * 64 + 64, 256), fill='#b51d1d' if i % 2 else '#efe9dc') for i in range(8)]; im.save(f'{O}/kohaku.png')
for k, bg, fg, s in (('cho_w', '#f6e7c6', '#a31712', '祭'), ('cho_r', '#d8301c', '#fff0d0', '祭')):
    im = Image.new('RGB', (1024, 512), bg); d = ImageDraw.Draw(im)
    for y in range(0, 512, 32): d.rectangle((0, y, 1024, y + 3), fill=tuple(int(v * .82) for v in Image.new('RGB', (1, 1), bg).getpixel((0, 0))))
    for x in (128, 384, 640, 896): text(d, s, (x, 256), F(KAI, 250), fg, 4, fg)
    d.rectangle((0, 0, 1024, 60), fill='#1a1512'); d.rectangle((0, 452, 1024, 512), fill='#1a1512'); im.save(f'{O}/{k}.png')
im = Image.new('RGB', (512, 512), '#f1ead9'); d = ImageDraw.Draw(im); [d.pieslice((256 - 700, 256 - 700, 256 + 700, 256 + 700), a, a + 22.5, fill='#c3281e') for a in range(0, 360, 45)]; im.save(f'{O}/awning.png')
im = Image.new('RGB', (256, 256)); d = ImageDraw.Draw(im); [d.rectangle((i * 32, 0, i * 32 + 32, 256), fill='#c3281e' if i % 2 else '#f4eddc') for i in range(8)]; im.save(f'{O}/stripe_r.png')
im = Image.new('RGB', (256, 256)); d = ImageDraw.Draw(im); [d.rectangle((i * 32, 0, i * 32 + 32, 256), fill='#2466a0' if i % 2 else '#f4eddc') for i in range(8)]; im.save(f'{O}/stripe_b.png'); print('OK', os.listdir(O))
