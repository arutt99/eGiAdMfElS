"""Turns the renders into the game's pictures. usage: python finish.py renders upscaled assets"""
import glob, os, sys
from PIL import Image, ImageChops, ImageEnhance, ImageFilter

src, up, out = sys.argv[1:4]
INK = (43, 16, 40)


def save(im, name, q=86):
    im.save(f'{out}/{name}.webp', quality=q, method=6)


for f in sorted(glob.glob(f'{src}/fort-*.png')):  # trim, give it the toys' dark outline, stand it on the bottom edge
    im = Image.open(f).convert('RGBA'); a = im.getchannel('A'); b = a.getbbox(); pad = 9
    im = im.crop((b[0] - pad, b[1] - pad, b[2] + pad, b[3] + pad)); a = im.getchannel('A')
    ink = Image.new('RGBA', im.size, INK + (0,)); ink.putalpha(a.filter(ImageFilter.MaxFilter(11)).filter(ImageFilter.GaussianBlur(1)))
    rgb = ImageEnhance.Color(ImageEnhance.Contrast(im.convert('RGB')).enhance(1.08)).enhance(1.14); rgb.putalpha(a)
    ink.alpha_composite(rgb); s = max(ink.size); sq = Image.new('RGBA', (s, s), INK + (0,)); sq.alpha_composite(ink, ((s - ink.width) // 2, s - ink.height))
    save(sq.resize((360, 360), Image.LANCZOS), os.path.basename(f)[:-4])
for f in sorted(glob.glob(f'{src}/board-*.png')):
    im = Image.open(f).convert('RGB'); n = os.path.basename(f)[:-4]; save(im, n, 82)
    if n.endswith('wide'):
        save(im.resize((560, 336), Image.LANCZOS), 'thumb-' + n.split('-')[1], 80)
for f in sorted(glob.glob(f'{up}/*.png')):
    n = os.path.basename(f)[:-4]
    if not n.startswith('map'):
        im = Image.open(f).convert('RGBA'); im.thumbnail((512, 512), Image.LANCZOS); save(im, n)
