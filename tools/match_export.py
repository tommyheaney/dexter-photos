"""Match an Instagram data export to the public post list (tools/ig-index.tsv).

usage: python -I match_export.py <export_dir> <ig-index.tsv> <manifest_out.json>

Writes a manifest: one entry per public post with its code, timestamp, caption,
and the exported media files (with pixel sizes and a camera guess from the
file's native resolution). Posts in the export that are not on the public
profile (archived or hidden) are left out. GPS and device ids are never copied.
"""
import json, os, sys, struct, datetime, re, unicodedata

EXP, INDEX, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
MEDIA = os.path.join(EXP, 'your_instagram_activity', 'media')


def fix(s):
    # Meta exports UTF-8 text as Latin-1 escapes.
    try:
        return s.encode('latin-1').decode('utf-8')
    except Exception:
        return s or ''


def jpeg_size(path):
    with open(path, 'rb') as f:
        b = f.read()
    i = 2
    while i < len(b):
        if b[i] != 0xFF:
            i += 1
            continue
        m = b[i + 1]
        if m in (0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF):
            h, w = struct.unpack('>HH', b[i + 5:i + 9])
            return w, h
        if m in (0xD8, 0x01) or 0xD0 <= m <= 0xD7:
            i += 2
            continue
        seg = struct.unpack('>H', b[i + 2:i + 4])[0]
        i += 2 + seg
    return None


def camera_from(m, w, h):
    md = m.get('media_metadata') or {}
    for e in ((md.get('photo_metadata') or {}).get('exif_data') or []):
        lm = (e.get('lens_model') or '').lower()
        if 'iphone 11' in lm:
            return 'iPhone 11', 'exif'
        if e.get('focal_plane_x_resolution') and str(e.get('focal_length', '')).startswith('9.6'):
            return 'Canon PowerShot A80', 'exif'
    a, b = max(w, h), min(w, h)
    if (a, b) in ((2272, 1704), (2272, 1712)):
        return 'Canon PowerShot A80', 'size'
    if (a, b) == (4032, 3024):
        return 'iPhone 11', 'size'
    return '', ''


def norm(s):
    s = unicodedata.normalize('NFC', s or '')
    return re.sub(r'\s+', ' ', s).strip()


rows = []
with open(INDEX, encoding='utf-8') as f:
    next(f)
    for line in f:
        parts = line.rstrip('\n').split('\t')
        parts += [''] * (4 - len(parts))
        kind, code, date, cap = parts[:4]
        rows.append({'kind': kind, 'code': code, 'date': datetime.datetime.strptime(date, '%B %d, %Y').date(), 'cap': norm(cap)})

posts = json.load(open(os.path.join(MEDIA, 'posts_1.json'), encoding='utf-8'))
reels = json.load(open(os.path.join(MEDIA, 'reels.json'), encoding='utf-8'))['ig_reels_media']
items = [('p', p) for p in posts] + [('reel', r) for r in reels]

out, used = [], set()
for kind, p in items:
    media = p.get('media') or []
    if not media:
        continue
    ts = p.get('creation_timestamp') or media[0].get('creation_timestamp')
    title = fix(p.get('title') or media[0].get('title') or '')
    day = datetime.datetime.fromtimestamp(ts, datetime.UTC).date()
    cap = norm(title)
    best = None
    for r in rows:
        if r['code'] in used or r['kind'] != kind or abs((r['date'] - day).days) > 1:
            continue
        pre = r['cap'][:12].strip()
        if (pre and cap.startswith(pre)) or (not pre and not cap):
            best = r
            break
    if not best:
        print('not on public profile, skipped:', day, ascii(cap[:40]))
        continue
    used.add(best['code'])
    frames = []
    for m in media:
        src = os.path.join(EXP, m['uri'].replace('/', os.sep))
        if src.lower().endswith('.mp4'):
            frames.append({'src': src, 'video': True})
            continue
        w, h = jpeg_size(src)
        cam, how = camera_from(m, w, h)
        frames.append({'src': src, 'w': w, 'h': h, 'camera': cam, 'camera_from': how})
    out.append({'code': best['code'], 'kind': kind, 'timestamp': ts, 'caption': title, 'frames': frames})

missing = [r['code'] for r in rows if r['code'] not in used]
print('matched', len(out), 'of', len(rows), '| unmatched index rows:', missing)
json.dump(out, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
