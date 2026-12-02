"""Render the quiz's result-share UI to static JPEGs from existing official assets.

No browser or network is required. Pillow is the only Python dependency.
The quiz's own JS supplies both rank and legend identifiers.
"""

import argparse
import json
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageFilter


def metadata(site):
    source = r"""
const fs = require('node:fs');
const vm = require('node:vm');
const core = require('./site/quiz-core.js');
const context = {window:{}};
vm.runInNewContext(fs.readFileSync('./site/legends.js','utf8'),context);
process.stdout.write(JSON.stringify({ranks:core.ranks.map(rank=>({...rank,imagePath:core.rankImagePath(rank)})),legends:context.window.LEGENDS}));
"""
    result = subprocess.run(['node', '-e', source], cwd=site, capture_output=True, check=True, encoding='utf-8')
    return json.loads(result.stdout)


def typeface(path, size, weight=600):
    font = ImageFont.truetype(str(path), size)
    if hasattr(font, 'get_variation_axes'):
        axes = font.get_variation_axes()
        if axes:
            font.set_variation_by_axes([weight])
    return font


def fit_alpha(path, width, height):
    original = Image.open(path).convert('RGBA')
    bounds = original.getchannel('A').getbbox()
    assert bounds is not None, path
    artwork = original.crop(bounds)
    scale = min(width / artwork.width, height / artwork.height)
    return artwork.resize((round(artwork.width * scale), round(artwork.height * scale)), Image.Resampling.LANCZOS)


def centered_text(draw, text, center_x, top, font, fill):
    width = draw.textlength(text, font=font)
    draw.text((center_x - width / 2, top), text, font=font, fill=fill, anchor='lt')


def render_assets(site, destination, font_path, selected=None):
    data = metadata(site)
    dist = site / 'site'
    cream = '#fff0d8'
    font_title = typeface(font_path, 40, 650)
    font_label = typeface(font_path, 31, 550)
    font_rank = typeface(font_path, 74, 650)
    base = Image.new('RGB', (1600, 840), '#30383f')
    draw = ImageDraw.Draw(base)
    draw.polygon([(880, 0), (1600, 0), (1600, 840), (670, 840)], fill='#ae352f')
    draw.polygon([(1380, 0), (1600, 0), (1600, 840), (1160, 840)], fill='#c33f34')
    draw.text((42, 32), 'このセリフ、どのレジェンド？', font=font_title, fill=cream, anchor='lt')
    centered_text(draw, '私のランクは', 365, 126, font_label, '#e8d7be')
    portraits = {}
    for legend in data['legends']:
        portraits[legend['id']] = fit_alpha(dist / 'images/legends' / f"{legend['id']}.png", 850, 780)
    badges = {}
    for rank in data['ranks']:
        badges[rank['id']] = fit_alpha(dist / rank['imagePath'], 560, 500)
    files = []
    for rank in data['ranks']:
        for legend in data['legends']:
            key = (rank['id'], legend['id'])
            if selected and key not in selected:
                continue
            canvas = base.convert('RGBA')
            glow = Image.new('RGBA', canvas.size)
            glow_draw = ImageDraw.Draw(glow)
            color = tuple(int(rank['color'][index:index+2], 16) for index in (1,3,5))
            glow_draw.ellipse((155, 210, 575, 655), fill=(*color, 74))
            canvas = Image.alpha_composite(canvas, glow.filter(ImageFilter.GaussianBlur(75)))
            badge = badges[rank['id']]
            badge_xy = (round(365 - badge.width / 2), round(442 - badge.height / 2))
            canvas.alpha_composite(badge, badge_xy)
            art = portraits[legend['id']]
            art_xy = (round(1160 - art.width / 2), 840 - art.height)
            assert art_xy[0] >= 680 and art_xy[1] >= 55
            assert art_xy[0] + art.width <= 1600
            shadow = Image.new('RGBA', canvas.size)
            shadow.paste((22, 12, 19, 95), (art_xy[0]+6, art_xy[1]+10, art_xy[0]+6+art.width, art_xy[1]+10+art.height), art.getchannel('A'))
            canvas = Image.alpha_composite(canvas, shadow.filter(ImageFilter.GaussianBlur(12)))
            canvas.alpha_composite(art, art_xy)
            draw = ImageDraw.Draw(canvas)
            centered_text(draw, rank['name'], 365, 735, font_rank, cream)
            folder = destination / rank['id']
            folder.mkdir(parents=True, exist_ok=True)
            path = folder / f"{legend['id']}.jpg"
            canvas.convert('RGB').save(path, 'JPEG', quality=86, optimize=True, subsampling=0)
            files.append({'rank':rank['id'], 'legend':legend['id'], 'file':str(path), 'bytes':path.stat().st_size,
                          'characterHeight':art.height, 'badgeHeight':badge.height})
    return {'images':len(files), 'totalBytes':sum(x['bytes'] for x in files), 'maxBytes':max(x['bytes'] for x in files), 'files':files}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--site', required=True, type=Path)
    parser.add_argument('--font', required=True, type=Path)
    parser.add_argument('--destination', type=Path)
    parser.add_argument('--sample', action='store_true')
    parser.add_argument('--report', type=Path)
    options = parser.parse_args()
    destination = options.destination or options.site / 'site/images/results-v5'
    selected = {('gold','ash'),('apex-predator','lifeline'),('rookie','axle')} if options.sample else None
    report = render_assets(options.site, destination, options.font, selected)
    if options.report:
        options.report.write_text(json.dumps(report, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    print(json.dumps({k:v for k,v in report.items() if k!='files'}, ensure_ascii=False))
