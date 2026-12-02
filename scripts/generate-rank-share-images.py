"""Render the quiz's result-share UI to static JPEGs from existing official assets.

No browser or network is required. Pillow is the only Python dependency.
The quiz's own JS supplies both rank and legend identifiers.
"""

import argparse
import json
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageOps


def metadata(site):
    source = r"""
const fs = require('node:fs');
const vm = require('node:vm');
const core = require('./site/quiz-core.js');
const context = {window:{}};
vm.runInNewContext(fs.readFileSync('./site/legends.js','utf8'),context);
vm.runInNewContext(fs.readFileSync('./site/result-data.js','utf8'),context);
process.stdout.write(JSON.stringify({ranks:core.ranks.map(rank=>({...rank,imagePath:core.rankImagePath(rank)})),legends:context.window.LEGENDS,faceFrames:context.window.FAVORITE_ART_BOUNDS}));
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


def render_assets(site, destination, font_path, selected=None, rank_assets=None):
    data = metadata(site)
    source = site / 'site'
    cream = '#f4ecd9'
    title_font = typeface(font_path, 96, 750)
    texture = Image.open(source / 'images/apex-grit.jpg').convert('L').resize((1600, 1048), Image.Resampling.LANCZOS).crop((0, 100, 1600, 940))
    charcoal = ImageOps.colorize(texture, '#20252a', '#32383e')
    red = ImageOps.colorize(texture, '#94272a', '#c43e37')
    base = Image.blend(Image.new('RGB', (1600, 840), '#272c31'), charcoal, .30)
    mask = Image.new('L', base.size)
    ImageDraw.Draw(mask).polygon([(936, 0), (1600, 0), (1600, 840), (489, 840)], fill=255)
    base.paste(red, (0, 0), mask)
    ImageDraw.Draw(base).polygon([(1560, 0), (1600, 0), (1600, 840), (1113, 840)], fill='#aa3031')
    # Upper-body frames are calibrated from the visible art, not PNG dimensions.
    # Wide weapons and Lifeline's drone need additional clearance for the title.
    horizontal_adjustments = {'alter': 160, 'ballistic': 210, 'lifeline': 220, 'valkyrie': 220}
    portraits, portrait_positions = {}, {}
    for legend in data['legends']:
        original = Image.open(source / 'images/legends' / f"{legend['id']}.png").convert('RGBA')
        bounds = original.getchannel('A').getbbox()
        face_x, face_top, face_width, _ = data['faceFrames'][legend['id']]
        scale = max(430 / face_width, 800 / (bounds[3] - face_top))
        if legend['id'] == 'ash':
            scale = 900 / (bounds[3] - bounds[1])
        art = original.crop(bounds)
        art = art.resize((round(art.width * scale), round(art.height * scale)), Image.Resampling.LANCZOS)
        portraits[legend['id']] = art
        portrait_positions[legend['id']] = (round(1150 + horizontal_adjustments.get(legend['id'], 0) - (face_x + face_width / 2 - bounds[0]) * scale), round(40 + (bounds[1] - face_top) * scale))
    badges = {}
    badge_sources = {}
    for rank in data['ranks']:
        original = source / rank['imagePath']
        override = rank_assets / f"{rank['id']}.png" if rank_assets else None
        badge_sources[rank['id']] = override if override and override.exists() else original
        badges[rank['id']] = fit_alpha(badge_sources[rank['id']], 500, 460)
    files = []
    for rank in data['ranks']:
        for legend in data['legends']:
            if selected and (rank['id'], legend['id']) not in selected:
                continue
            canvas = base.convert('RGBA')
            art = portraits[legend['id']]
            art_xy = portrait_positions[legend['id']]
            shadow = Image.new('RGBA', canvas.size)
            shadow.paste((14, 18, 22, 100), (art_xy[0]+7, art_xy[1]+8, art_xy[0]+7+art.width, art_xy[1]+8+art.height), art.getchannel('A'))
            canvas = Image.alpha_composite(canvas, shadow.filter(ImageFilter.GaussianBlur(16)))
            canvas.alpha_composite(art, art_xy)
            badge = badges[rank['id']]
            badge_xy = (round(630 - badge.width / 2), round(555 - badge.height / 2))
            shadow = Image.new('RGBA', canvas.size)
            shadow.paste((12, 15, 18, 150), (badge_xy[0], badge_xy[1]+8, badge_xy[0]+badge.width, badge_xy[1]+8+badge.height), badge.getchannel('A'))
            canvas = Image.alpha_composite(canvas, shadow.filter(ImageFilter.GaussianBlur(14)))
            canvas.alpha_composite(badge, badge_xy)
            draw = ImageDraw.Draw(canvas)
            draw.text((64, 56), 'このセリフ、', font=title_font, fill=cream, anchor='lt')
            draw.text((64, 164), 'どのレジェンド？', font=title_font, fill=cream, anchor='lt')
            folder = destination / rank['id']
            folder.mkdir(parents=True, exist_ok=True)
            path = folder / f"{legend['id']}.jpg"
            canvas.convert('RGB').save(path, 'JPEG', quality=92, optimize=True, subsampling=0)
            files.append({'rank':rank['id'], 'legend':legend['id'], 'file':str(path), 'bytes':path.stat().st_size,
                          'characterHeight':art.height, 'badgeHeight':badge.height, 'titleFontSize':96,
                          'characterTop':art_xy[1], 'characterLeft':art_xy[0], 'badgeSource':str(badge_sources[rank['id']])})
    return {'images':len(files), 'totalBytes':sum(x['bytes'] for x in files), 'maxBytes':max(x['bytes'] for x in files), 'files':files}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--site', required=True, type=Path)
    parser.add_argument('--font', required=True, type=Path)
    parser.add_argument('--destination', type=Path)
    parser.add_argument('--sample', action='store_true')
    parser.add_argument('--rank-assets', type=Path)
    parser.add_argument('--rank')
    parser.add_argument('--report', type=Path)
    options = parser.parse_args()
    destination = options.destination or options.site / 'site/images/results-v6'
    selected = {('gold','ash'),('apex-predator','lifeline'),('rookie','axle')} if options.sample else None
    if options.rank:
        selected = {(options.rank, legend['id']) for legend in metadata(options.site)['legends']}
    rank_assets = options.rank_assets or options.site / 'scripts/assets/share-ranks'
    report = render_assets(options.site, destination, options.font, selected, rank_assets)
    if options.report:
        options.report.write_text(json.dumps(report, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    print(json.dumps({k:v for k,v in report.items() if k!='files'}, ensure_ascii=False))
