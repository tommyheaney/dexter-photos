"""Write data/archive.json from the processed Instagram export.

usage: python -I build_archive.py <processed.json> <site_root>

processed.json comes from process_images.ps1. The site merges archive.json with
the live Behold feed, so posts older than Behold's latest few still show.
Titles, sections, locations and covers below were chosen by hand; anything in
config.js -> shoots still overrides them.
"""
import json, os, re, sys, datetime
from collections import Counter

PROC, SITE = sys.argv[1], sys.argv[2]

# code: (title, category, location, cover frame (original numbering), frames left out)
CURATION = {
    'DglMglfgEt_': ('Around Yarm', 'landscapes', 'Yarm', 1, []),
    'Dgk38roANYc': ('AC Cobra', 'cars', '', 1, []),
    'DgOIPTjkaPM': ('Porsche Centre Teesside', 'cars', 'Teesside', 1, []),
    'Df71wwTxgHM': ('Mk2 Ford Escort', 'cars', 'Wynyard Hall', 1, []),
    'DfsV73dkUEt': ('High Force', 'landscapes', 'Teesdale', 1, []),
    'DfaIfgBob0e': ('Darlington Walks', 'landscapes', 'Darlington', 1, []),
    'DfP5kTWxiTk': ('Darlington at Dusk', 'landscapes', 'Darlington', 1, []),
    'DfHwdvZgKk4': ('Yarm Bridge', 'landscapes', 'Yarm', 3, []),
    'DewxdnujUaF': None,  # "what should I upload next?" graphic, not a photo
    'DepEIvXCFjG': ('Riverbank', 'landscapes', '', 1, []),
    'DeezLxpAGhz': ('Under the Bridge', 'landscapes', '', 1, []),
    'DeUJDGkgD4R': ('Kirkleatham Animals', 'places', 'Kirkleatham', 1, []),
    'Dd4QLk5AL-E': ('Beverley', 'places', 'Beverley', 1, []),
    'Ddo4_LIgzlC': ('Yarm Reflections', 'landscapes', 'Yarm', 1, []),
    'DdRsxqCgSLR': ('Yarm on Tees', 'landscapes', 'Yarm', 1, []),
    'DdMjYwig6G_': ('Teesside Autodrome', 'cars', 'Middlesbrough', 1, []),
    'Dc4NbtYkRv7': ('Eden Camp', 'places', 'Malton', 4, []),
    'DcoH4qugIsk': ("Druid's Temple, Masham", 'landscapes', 'Masham', 1, []),
    'DcUGPFgEakh': ('Honda Prelude & VW Beetle', 'cars', '', 1, []),
    'Db6BsU0AKNf': ('BMW Z3', 'cars', '', 1, []),
    'Db5gv9nAJET': ('Lotus Emira', 'cars', '', 1, []),
    'Dbq7SAtRhto': ('Bishop Auckland in 4K', 'landscapes', 'Bishop Auckland', 1, []),
    'DblOrUKCFTv': ('Appleby', 'landscapes', 'Appleby', 1, []),
    'DbTe9T7AKMT': ('Bishop Auckland Viaduct', 'landscapes', 'Bishop Auckland', 3, []),
    'DbBM0BDCIpm': ('Porsche 911 Carrera S', 'cars', '', 1, []),
    'Da0rHY7gNUJ': ('Woodland Characters', 'places', "Druid's Temple", 1, []),
    'DaikseSALcu': ('Jensen Interceptor', 'cars', '', 1, []),
    'DaXryxYAR30': ('Day Trip to Bishop Auckland', 'landscapes', 'Bishop Auckland', 1, []),
    'DaLwHuKALs4': ("Druid's Temple", 'landscapes', 'Ripon', 1, []),
    'DZ5Sy_5AA7m': ('River Wear', 'landscapes', 'Bishop Auckland', 2, []),
    'DZnYeOzAKG1': ('Guisborough Walkway', 'landscapes', 'Guisborough', 1, []),
    'DZahm6Wg-6U': ('BMW Z3 Cabin', 'cars', '', 1, []),
    'DZDFmakCDob': ('Porsche 911 Turbo S', 'cars', 'Teesside', 1, []),
    'DZAbb9hiGsT': ('Beamish Gardens', 'places', 'Beamish', 1, []),
    'DY0Ag3lAPvS': ('Land Rover Dealership', 'cars', 'Teesside', 3, []),
    'DYdCvWkAHCV': ('BMW Dealership', 'cars', 'Teesside', 1, []),
    'DYPhK25CJBm': ('Into the Trees', 'landscapes', '', 1, []),
    'DYFqJqGAEBq': ("Robin Hood's Bay", 'places', "Robin Hood's Bay", 2, []),
    'DYFpWBTAItA': ('Bishop Auckland', 'places', 'Bishop Auckland', 1, []),
    'DXuVFnqiMXS': ('Beamish', 'places', 'Beamish', 5, []),
    'DXuSQ1biEd9': ('Whitby', 'places', 'Whitby', 7, []),
    'DWZ9zZBCqK8': ('Hardwick Park', 'landscapes', 'Sedgefield', 3, []),
    'DWM-Dl6gA7i': ('Guisborough Forest', 'landscapes', 'Guisborough', 1, []),
    'DQ4pm8PiAjf': ('Washington & New York', 'places', 'USA', 10, []),
    'DQ4o3n2CAKM': ('Autumn Leaves', 'landscapes', 'Darlington', 1, []),
    'DLxsRnFsw-7': ('DUMBO, Brooklyn', 'places', 'New York', 1, []),
    'DLxqDsjJExR': ('Chelsea Market', 'places', 'New York', 1, []),
    'DLu-f8sMx2u': ('America Trip', 'places', 'USA', 4, []),
    'DK7YFdpoyOe': ('Mount Grace Priory', 'places', 'Osmotherley', 12, [8, 17]),
    'DKuikw-ocDa': ('High Force Waterfall', 'landscapes', 'Teesdale', 7, [1, 2, 4, 8]),
    'DJjwk-3IEue': ('Hackfall Wood', 'landscapes', 'Hackfall', 9, [1, 2, 3, 6, 7]),
    'DJhiiBoAEGh': ('A Day at Hackfall', 'landscapes', 'Hackfall', 1, [4, 5, 8, 9]),
}
# Caption says "my phone"; his phone is the iPhone 11 named in his other posts.
CAMERA_NOTE = {'Dbq7SAtRhto': 'iPhone 11'}
CAPTION_CAMERA = re.compile(r'powershot\s*a80|canonpowershota80|iphone\s?11', re.I)

P = json.load(open(PROC, encoding='utf-8-sig'))
posts, left_out = [], 0
for p in P:
    cur = CURATION.get(p['code'], 'missing')
    if cur == 'missing':
        raise SystemExit('no curation entry for ' + p['code'])
    if cur is None:
        continue
    title, cat, loc, cover, drop = cur
    frames = p['frames'] if isinstance(p['frames'], list) else [p['frames']]
    kept = [(i + 1, f) for i, f in enumerate(frames) if (i + 1) not in drop]
    left_out += len(frames) - len(kept)
    numbers = [n for n, _ in kept]
    cover_at = numbers.index(cover) + 1 if cover in numbers else 1

    def item(f, n):
        size = lambda url, w, h: {'mediaUrl': url, 'width': w, 'height': h}
        return {'id': f"{p['code']}-{n}", 'mediaType': 'IMAGE',
                'sizes': {'small': size(f['small'], f['sw'], f['sh']), 'medium': size(f['small'], f['sw'], f['sh']),
                          'large': size(f['file'], f['w'], f['h']), 'full': size(f['file'], f['w'], f['h'])}}

    is_reel = p['kind'] == 'reel'
    cam = ''
    if not CAPTION_CAMERA.search(p['caption'] or ''):
        cam = CAMERA_NOTE.get(p['code'], '')
        if not cam and not is_reel:
            seen = Counter(f['camera'] for _, f in kept if f.get('camera'))
            if seen and seen.most_common(1)[0][1] * 2 >= len(kept):
                cam = seen.most_common(1)[0][0]
    meta = {'title': title, 'category': cat, 'cover': cover_at}
    if loc:
        meta['location'] = loc
    if cam:
        meta['camera'] = cam
    post = {
        'id': p['code'],
        'permalink': f"https://www.instagram.com/{'reel' if is_reel else 'p'}/{p['code']}/",
        'timestamp': datetime.datetime.fromtimestamp(p['timestamp'], datetime.UTC).strftime('%Y-%m-%dT%H:%M:%S+0000'),
        'caption': p['caption'] or '',
        'meta': meta,
    }
    if is_reel:
        f = kept[0][1]
        post.update({'mediaType': 'VIDEO', 'thumbnailUrl': f['file']}, **{k: v for k, v in item(f, 1).items() if k == 'sizes'})
    elif len(kept) == 1:
        post.update({'mediaType': 'IMAGE'}, **{k: v for k, v in item(kept[0][1], kept[0][0]).items() if k == 'sizes'})
    else:
        post.update({'mediaType': 'CAROUSEL_ALBUM', 'children': [item(f, n) for n, f in kept]})
    posts.append(post)

posts.sort(key=lambda x: x['timestamp'], reverse=True)
out = os.path.join(SITE, 'data', 'archive.json')
json.dump({'posts': posts}, open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(len(posts), 'posts,', sum(len(x.get('children') or [1]) for x in posts), 'frames written;', left_out, 'frames left out')
print('cameras:', Counter(x['meta'].get('camera', '(from caption)' if CAPTION_CAMERA.search(x['caption']) else '-') for x in posts))
