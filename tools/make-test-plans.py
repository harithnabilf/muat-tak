# Draws floor plans of rooms whose sizes we chose, so the plan reader can be scored against known
# numbers (validation/plan-check.md). Each plan gets a PNG and a .truth.json with where every corner,
# door, window and piece of furniture is in the image (pixels) and the lengths the plan labels (cm).
# These are our own drawings, not real homes.
#   python tools/make-test-plans.py            (from the repo root; writes validation/plan-inputs/)
#   python tools/make-test-plans.py --sample   (the app's sample plan, the wheelchair room: app/public/plans/)
import json, math, os, random, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

SAMPLE = '--sample' in sys.argv
ARGS = [a for a in sys.argv[1:] if not a.startswith('--')]
OUT = ARGS[0] if ARGS else os.path.join('app', 'public', 'plans') if SAMPLE else os.path.join('validation', 'plan-inputs')
os.makedirs(OUT, exist_ok=True)
FONTS = 'C:/Windows/Fonts/'
WALL = (38, 38, 42)
LINE = (70, 70, 76)
PALE = (232, 232, 236)


def font(name, size):
    return ImageFont.truetype(FONTS + name, size)


class Plan:
    """A plan drawn in cm, with y up (as the app's rooms are) and the image's y down."""

    def __init__(self, w_cm, h_cm, scale, margin=110, wall=12, bg=(255, 255, 255)):
        self.s, self.m, self.t, self.h_cm = scale, margin, wall, h_cm
        self.img = Image.new('RGB', (int(w_cm * scale + 2 * margin), int(h_cm * scale + 2 * margin)), bg)
        self.d = ImageDraw.Draw(self.img)
        self.rooms = []

    def p(self, x, y):
        return (self.m + x * self.s, self.m + (self.h_cm - y) * self.s)

    def box(self, x0, y0, x1, y1, **kw):
        (a, b), (c, d) = self.p(x0, y1), self.p(x1, y0)
        self.d.rectangle([a, b, c, d], **kw)

    def walls(self, rects):
        for (x0, y0, x1, y1) in rects:
            self.box(x0 - self.t, y0 - self.t, x1 + self.t, y1 + self.t, fill=WALL)
        for (x0, y0, x1, y1) in rects:
            self.box(x0, y0, x1, y1, fill=(255, 255, 255))

    def room(self, name, x0, y0, x1, y1, across, down):
        r = {'name': name, 'rect': (x0, y0, x1, y1), 'across': across, 'down': down, 'doors': [], 'windows': [], 'furniture': []}
        self.rooms.append(r)
        return r

    def door(self, r, wall, offset, width, hinge='start', swings_in=True, arc=True):
        """wall: 'bottom' | 'right' | 'top' | 'left' of the room's rect; offset from the rect's left or bottom end."""
        x0, y0, x1, y1 = r['rect']
        t = self.t
        if wall in ('bottom', 'top'):
            y = y0 if wall == 'bottom' else y1
            a, b = (x0 + offset, y), (x0 + offset + width, y)
            self.box(a[0], y - t - 1 if wall == 'bottom' else y, b[0], y if wall == 'bottom' else y + t + 1, fill=(255, 255, 255))
            inward = (0, 1) if wall == 'bottom' else (0, -1)
        else:
            x = x0 if wall == 'left' else x1
            a, b = (x, y0 + offset), (x, y0 + offset + width)
            self.box(x - t - 1 if wall == 'left' else x, a[1], x if wall == 'left' else x + t + 1, b[1], fill=(255, 255, 255))
            inward = (1, 0) if wall == 'left' else (-1, 0)
        h, o = (a, b) if hinge == 'start' else (b, a)
        n = inward if swings_in else (-inward[0], -inward[1])
        if arc:
            tip = (h[0] + n[0] * width, h[1] + n[1] * width)
            self.d.line([self.p(*h), self.p(*tip)], fill=LINE, width=3)
            pts = []
            cx, cy = (o[0] - h[0]) / width, (o[1] - h[1]) / width
            for k in range(0, 91, 3):
                c, s_ = math.cos(math.radians(k)), math.sin(math.radians(k))
                pts.append(self.p(h[0] + width * (cx * c + n[0] * s_), h[1] + width * (cy * c + n[1] * s_)))
            self.d.line(pts, fill=LINE, width=1)
        r['doors'].append({'a': self.p(*a), 'b': self.p(*b), 'hinge': 'a' if hinge == 'start' else 'b', 'swingsIn': swings_in})

    def window(self, r, wall, offset, width):
        x0, y0, x1, y1 = r['rect']
        t = self.t
        if wall in ('bottom', 'top'):
            y = y0 - t if wall == 'bottom' else y1
            a, b = (x0 + offset, y0 if wall == 'bottom' else y1), (x0 + offset + width, y0 if wall == 'bottom' else y1)
            self.box(a[0], y, b[0], y + t, fill=(255, 255, 255), outline=LINE)
            for k in (1, 2):
                self.d.line([self.p(a[0], y + t * k / 3), self.p(b[0], y + t * k / 3)], fill=LINE, width=1)
        else:
            x = x0 - t if wall == 'left' else x1
            a, b = (x0 if wall == 'left' else x1, y0 + offset), (x0 if wall == 'left' else x1, y0 + offset + width)
            self.box(x, a[1], x + t, b[1], fill=(255, 255, 255), outline=LINE)
            for k in (1, 2):
                self.d.line([self.p(x + t * k / 3, a[1]), self.p(x + t * k / 3, b[1])], fill=LINE, width=1)
        r['windows'].append({'a': self.p(*a), 'b': self.p(*b)})

    def furn(self, r, kind, label, x0, y0, x1, y1, head=None, text=None):
        """A piece as an axis-aligned rectangle, in cm from the room's bottom-left corner. head: which side a bed's pillows or a sofa's back is on."""
        ox, oy = r['rect'][0], r['rect'][1]
        x0, y0, x1, y1 = x0 + ox, y0 + oy, x1 + ox, y1 + oy
        self.box(x0, y0, x1, y1, fill=PALE, outline=LINE, width=2)
        w, h = x1 - x0, y1 - y0
        if kind == 'bed':
            if head in ('top', 'bottom'):
                py = y1 - 38 if head == 'top' else y0 + 8
                n = 2 if w > 130 else 1
                for i in range(n):
                    self.box(x0 + 8 + i * w / n, py, x0 + w / n - 8 + i * w / n, py + 30, fill=(255, 255, 255), outline=LINE)
                ly = y1 - 60 if head == 'top' else y0 + 60
                self.d.line([self.p(x0, ly), self.p(x1, ly)], fill=LINE, width=1)
            else:
                px = x0 + 8 if head == 'left' else x1 - 38
                n = 2 if h > 130 else 1
                for i in range(n):
                    self.box(px, y0 + 8 + i * h / n, px + 30, y0 + h / n - 8 + i * h / n, fill=(255, 255, 255), outline=LINE)
                lx = x0 + 60 if head == 'left' else x1 - 60
                self.d.line([self.p(lx, y0), self.p(lx, y1)], fill=LINE, width=1)
        elif kind == 'wardrobe':
            self.d.line([self.p(x0, y0), self.p(x1, y1)], fill=LINE, width=1)
            self.d.line([self.p(x0, y1), self.p(x1, y0)], fill=LINE, width=1)
        elif kind == 'sofa':
            b = 18
            if head == 'top': self.box(x0, y1 - b, x1, y1, fill=(214, 214, 220), outline=LINE)
            if head == 'bottom': self.box(x0, y0, x1, y0 + b, fill=(214, 214, 220), outline=LINE)
            if head == 'left': self.box(x0, y0, x0 + b, y1, fill=(214, 214, 220), outline=LINE)
            if head == 'right': self.box(x1 - b, y0, x1, y1, fill=(214, 214, 220), outline=LINE)
        if text:
            f = font('arial.ttf', 15)
            cx, cy = self.p((x0 + x1) / 2, (y0 + y1) / 2)
            self.d.text((cx, cy), text, fill=(90, 90, 96), font=f, anchor='mm')
        (a, b_), (c, d_) = self.p(x0, y1), self.p(x1, y0)
        r['furniture'].append({'kind': kind, 'label': label, 'left': a, 'top': b_, 'right': c, 'bottom': d_})

    def chair(self, r, x, y, rad=20):
        (cx, cy) = self.p(x + r['rect'][0], y + r['rect'][1])
        q = rad * self.s
        self.d.ellipse([cx - q, cy - q, cx + q, cy + q], outline=LINE, width=2, fill=(245, 245, 247))

    def truth(self, extra=None, warp=None):
        out = {'image': {'w': self.img.width, 'h': self.img.height}, 'rooms': []}
        f = (lambda pt: pt) if warp is None else warp
        for r in self.rooms:
            x0, y0, x1, y1 = r['rect']
            corners = [self.p(x0, y1), self.p(x1, y1), self.p(x1, y0), self.p(x0, y0)]  # clockwise from top-left on screen
            fr = []
            for it in r['furniture']:
                quad = [f((it['left'], it['top'])), f((it['right'], it['top'])), f((it['right'], it['bottom'])), f((it['left'], it['bottom']))]
                fr.append({'kind': it['kind'], 'label': it['label'], 'quad': quad})
            out['rooms'].append({
                'name': r['name'], 'acrossCm': r['across'], 'downCm': r['down'],
                'corners': [f(c) for c in corners],
                'doors': [{'a': f(d['a']), 'b': f(d['b']), 'hinge': d['hinge'], 'swingsIn': d['swingsIn']} for d in r['doors']],
                'windows': [{'a': f(w['a']), 'b': f(w['b'])} for w in r['windows']],
                'furniture': fr,
            })
        out.update(extra or {})
        return out


def dim_h(pl, x0, x1, y, text, f, below=True):
    (a, ya), (b, _) = pl.p(x0, y), pl.p(x1, y)
    pl.d.line([(a, ya), (b, ya)], fill=LINE, width=1)
    for x in (a, b):
        pl.d.line([(x - 5, ya + 5), (x + 5, ya - 5)], fill=LINE, width=2)
        pl.d.line([(x, ya - 9), (x, ya + 9)], fill=LINE, width=1)
    pl.d.text(((a + b) / 2, ya + (16 if below else -16)), text, fill=(30, 30, 34), font=f, anchor='mm')


def dim_v(pl, y0, y1, x, text, f):
    (xa, a), (_, b) = pl.p(x, y0), pl.p(x, y1)
    pl.d.line([(xa, a), (xa, b)], fill=LINE, width=1)
    for y in (a, b):
        pl.d.line([(xa - 5, y + 5), (xa + 5, y - 5)], fill=LINE, width=2)
        pl.d.line([(xa - 9, y), (xa + 9, y)], fill=LINE, width=1)
    tmp = Image.new('RGBA', (160, 40), (0, 0, 0, 0))
    ImageDraw.Draw(tmp).text((80, 20), text, fill=(30, 30, 34), font=f, anchor='mm')
    tmp = tmp.rotate(90, expand=True)
    pl.img.paste(tmp, (int(xa - 16 - tmp.width / 2), int((a + b) / 2 - tmp.height / 2)), tmp)


def save(pl, name, truth):
    pl.img.save(os.path.join(OUT, name + '.png'))
    json.dump(truth, open(os.path.join(OUT, name + '.truth.json'), 'w'), indent=1)
    print(name, pl.img.size)


# ---------- 1. One bedroom, labelled in mm with dimension lines (the app's example room: 3.0 x 3.4 m) ----------
def bedroom_mm():
    W, D = 300, 340
    pl = Plan(W, D, 2.0, margin=130)
    pl.walls([(0, 0, W, D)])
    r = pl.room('Bedroom', 0, 0, W, D, W, D)
    pl.door(r, 'bottom', 210, 76, hinge='end')
    pl.window(r, 'top', 110, 120)
    pl.furn(r, 'bed', 'Bed', 0, 150, 90, 340, head='top')
    pl.furn(r, 'wardrobe', 'Wardrobe', 245, 170, 300, 260)
    pl.furn(r, 'desk', 'Desk', 110, 290, 230, 340, text='DESK')
    pl.chair(r, 170, 258)
    f = font('arial.ttf', 22)
    dim_h(pl, 0, W, -48, '3000', f)
    dim_v(pl, 0, D, -48, '3400', f)
    pl.d.text(pl.p(W / 2 + 20, 120), 'BEDROOM', fill=(30, 30, 34), font=font('arialbd.ttf', 24), anchor='mm')
    pl.d.text((pl.img.width - 20, pl.img.height - 18), 'All dimensions in mm', fill=(110, 110, 116), font=font('arial.ttf', 16), anchor='rm')
    save(pl, 'bedroom-mm', pl.truth({'note': 'Single bedroom, dimension lines in mm.'}))


# ---------- 2. A small three-room flat, labelled in feet and inches inside each room ----------
def flat_ft():
    t = 12
    # Rooms in cm (labels below are the usual rounded feet-and-inches a listing shows).
    A = (0, 0, 520, 335)                 # living and dining, bottom
    B = (0, 335 + t, 335, 335 + t + 305)  # master bedroom, top left: 11'0" x 10'0"
    C = (335 + t, 335 + t, 335 + t + 275, 335 + t + 305)  # bedroom 2, top right: 9'0" x 10'0"
    Wt, Ht = 622, 652
    pl = Plan(Wt, Ht, 1.45, margin=90)
    pl.walls([A, B, C])
    ra = pl.room('Living / Dining', *A, 518.2, 335.3)   # 17'0" x 11'0"
    rb = pl.room('Master Bedroom', *B, 335.3, 304.8)    # 11'0" x 10'0"
    rc = pl.room('Bedroom 2', *C, 274.3, 304.8)         # 9'0" x 10'0"
    pl.door(ra, 'bottom', 400, 90, hinge='end')
    pl.window(ra, 'left', 90, 150)
    pl.furn(ra, 'sofa', 'Sofa', 30, 20, 230, 105, head='bottom')
    pl.furn(ra, 'tv', 'TV cabinet', 60, 290, 210, 335, text='TV')
    pl.furn(ra, 'table', 'Dining table', 330, 150, 470, 240, text='DINING')
    pl.door(rb, 'bottom', 230, 85, hinge='end')
    pl.window(rb, 'top', 100, 150)
    pl.furn(rb, 'bed', 'Bed', 0, 80, 200, 233, head='left')
    pl.furn(rb, 'wardrobe', 'Wardrobe', 180, 250, 335, 305)
    pl.door(rc, 'bottom', 20, 85, hinge='start')
    pl.window(rc, 'right', 90, 120)
    pl.furn(rc, 'bed', 'Bed', 175, 115, 275, 305, head='top')
    pl.furn(rc, 'desk', 'Desk', 0, 250, 110, 305, text='DESK')
    fb, fs = font('arialbd.ttf', 17), font('arial.ttf', 16)
    def label(r, name, dims, dx=0, dy=0):
        x0, y0, x1, y1 = r['rect']
        cx, cy = pl.p((x0 + x1) / 2 + dx, (y0 + y1) / 2 + dy)
        pl.d.text((cx, cy - 11), name, fill=(30, 30, 34), font=fb, anchor='mm')
        pl.d.text((cx, cy + 11), dims, fill=(60, 60, 66), font=fs, anchor='mm')
    label(ra, 'LIVING / DINING', '17\'0" x 11\'0"', dx=10, dy=-45)
    label(rb, 'MASTER BEDROOM', '11\'0" x 10\'0"', dx=60, dy=-105)
    # Written depth first, as many listings do: the reader has to tell which is which from the drawing.
    label(rc, 'BEDROOM 2', '10\'0" x 9\'0"', dx=-45, dy=-40)
    pl.d.text((pl.img.width / 2, pl.img.height - 30), 'TYPE B  ·  650 sq ft  ·  Plan not to scale, for illustration only', fill=(110, 110, 116), font=font('arial.ttf', 15), anchor='mm')
    save(pl, 'flat-ft', pl.truth({'note': 'Three rooms, labelled in feet and inches inside each room. Bedroom 2 is labelled depth first.'}))


# ---------- 3. A hand-drawn sketch in metres, photographed at a slight angle ----------
def sketch_m():
    random.seed(7)
    W, D = 320, 290
    pl = Plan(W, D, 2.1, margin=150, wall=3, bg=(250, 248, 240))
    r = pl.room('My room', 0, 0, W, D, W, D)
    ink = (40, 50, 110)
    def wob(a, b, width=3):
        (x0, y0), (x1, y1) = a, b
        n = max(2, int(math.hypot(x1 - x0, y1 - y0) / 24))
        pts = [(x0 + (x1 - x0) * i / n + random.uniform(-1.6, 1.6), y0 + (y1 - y0) * i / n + random.uniform(-1.6, 1.6)) for i in range(n + 1)]
        pl.d.line(pts, fill=ink, width=width, joint='curve')
    def rect(x0, y0, x1, y1, width=3):
        c = [pl.p(x0, y0), pl.p(x1, y0), pl.p(x1, y1), pl.p(x0, y1)]
        for i in range(4): wob(c[i], c[(i + 1) % 4], width)
    # Walls, leaving the door gap on the bottom wall and marking the window on the right wall.
    wob(pl.p(0, 0), pl.p(40, 0)); wob(pl.p(120, 0), pl.p(W, 0))
    wob(pl.p(W, 0), pl.p(W, D)); wob(pl.p(W, D), pl.p(0, D)); wob(pl.p(0, D), pl.p(0, 0))
    wob(pl.p(40, 0), pl.p(40, 80), 2)
    pts = [pl.p(40 + 80 * math.cos(math.radians(k)), 80 * math.sin(math.radians(k))) for k in range(0, 91, 6)]
    pl.d.line([(x + random.uniform(-1, 1), y + random.uniform(-1, 1)) for x, y in pts], fill=ink, width=2)
    r['doors'].append({'a': pl.p(40, 0), 'b': pl.p(120, 0), 'hinge': 'a', 'swingsIn': True})
    for dx in (-5, 5):
        wob(pl.p(W + dx, 100), pl.p(W + dx, 210), 2)
    r['windows'].append({'a': pl.p(W, 100), 'b': pl.p(W, 210)})
    hand = font('segoepr.ttf', 26)
    def piece(kind, label, x0, y0, x1, y1):
        rect(x0, y0, x1, y1, 2)
        cx, cy = pl.p((x0 + x1) / 2, (y0 + y1) / 2)
        pl.d.text((cx, cy), label.lower(), fill=ink, font=hand, anchor='mm')
        (a, b_), (c, d_) = pl.p(x0, y1), pl.p(x1, y0)
        r['furniture'].append({'kind': kind, 'label': label, 'left': a, 'top': b_, 'right': c, 'bottom': d_})
    piece('bed', 'Bed', 0, 100, 190, 190)  # 190 x 90 cm, its head against the left wall
    piece('wardrobe', 'Almari', 220, 235, 320, 290)
    piece('desk', 'Desk', 200, 0, 320, 55)
    pl.d.text(pl.p(W / 2, -36), '3.2 m', fill=ink, font=hand, anchor='mm')
    pl.d.text(pl.p(-52, D / 2), '2.9 m', fill=ink, font=hand, anchor='mm')
    pl.d.text(pl.p(80, -30), 'door', fill=ink, font=font('segoepr.ttf', 20), anchor='mm')
    pl.d.text(pl.p(W + 50, 155), 'window', fill=ink, font=font('segoepr.ttf', 20), anchor='mm')
    # "Photograph" it: a perspective tilt, soft shadow across the page, a little blur.
    w, h = pl.img.size
    src = np.array([[0, 0], [w, 0], [w, h], [0, h]], float)
    dst = np.array([[38, 22], [w - 16, 8], [w - 44, h - 14], [12, h - 40]], float)
    def homog(a, b):
        M = []
        for (x, y), (u, v) in zip(a, b):
            M.append([x, y, 1, 0, 0, 0, -u * x, -u * y]); M.append([0, 0, 0, x, y, 1, -v * x, -v * y])
        return np.append(np.linalg.solve(np.array(M), b.reshape(8)), 1).reshape(3, 3)
    Hf = homog(src, dst)
    back = homog(dst, src).reshape(9)[:8]
    photo = pl.img.transform((w, h), Image.PERSPECTIVE, list(back), Image.BICUBIC, fillcolor=(96, 84, 70))
    shade = Image.linear_gradient('L').rotate(-28, expand=False).resize((w, h))
    photo = Image.composite(photo, Image.new('RGB', (w, h), (150, 140, 128)), shade.point(lambda v: 255 - int(v * 0.22)))
    photo = photo.filter(ImageFilter.GaussianBlur(0.7))
    pl.img = photo
    def warp(pt):
        v = Hf @ np.array([pt[0], pt[1], 1.0])
        return (float(v[0] / v[2]), float(v[1] / v[2]))
    save(pl, 'sketch-m', pl.truth({'note': 'Hand-drawn sketch in metres, photographed at an angle.'}, warp))


# ---------- 4. A studio labelled in cm, thinner walls, a sliding window wall: drawn after the reader and the
# line-snapping were tuned on plans 1 to 3, and scored once without changing anything (the holdout). ----------
def studio_cm():
    W, D = 420, 365
    pl = Plan(W, D, 1.7, margin=120, wall=9)
    pl.walls([(0, 0, W, D)])
    r = pl.room('Studio', 0, 0, W, D, W, D)
    pl.door(r, 'right', 40, 90, hinge='end')
    pl.window(r, 'left', 120, 160)
    pl.window(r, 'top', 250, 100)
    pl.furn(r, 'bed', 'Katil', 0, 0, 200, 153, head='left')
    pl.furn(r, 'wardrobe', 'Almari', 0, 305, 180, 365)
    pl.furn(r, 'sofa', 'Sofa', 215, 290, 395, 365, head='top')
    pl.furn(r, 'desk', 'Meja', 300, 165, 420, 225, text='MEJA')
    f = font('arial.ttf', 19)
    dim_h(pl, 0, W, D + 42, '420 cm', f, below=False)
    dim_v(pl, 0, D, W + 62, '365 cm', f)
    pl.d.text(pl.p(250, 120), 'STUDIO', fill=(30, 30, 34), font=font('arialbd.ttf', 20), anchor='mm')
    save(pl, 'studio-cm', pl.truth({'note': 'Holdout: a studio labelled in cm with Malay furniture labels, the door in a side wall.'}))


# ---------- The app's sample plan: the wheelchair user's room (src/data/fixtures.ts, ACCESS) as a plan ----------
# 3.8 x 4.0 m with a 100 cm door. As the example starts: the desk stands in the door's swing and the
# wardrobe in front of the window, so the room opens with the door blocked. No chair: the wheelchair is
# the desk's chair. Labelled as a plain bedroom, as a real plan would be; the app names the room it makes
# "Wheelchair room" (samplePlan.ts). Not part of the scored validation set; it is the plan the demo uploads.
def wheelchair_room():
    W, D = 380, 400
    pl = Plan(W, D, 2.0, margin=130)
    pl.walls([(0, 0, W, D)])
    r = pl.room('Bedroom', 0, 0, W, D, W, D)
    pl.door(r, 'bottom', 260, 100, hinge='end')
    pl.window(r, 'top', 110, 140)
    pl.furn(r, 'bed', 'Bed', 0, 105, 100, 295, head='top')
    pl.furn(r, 'wardrobe', 'Wardrobe', 140, 345, 240, 400, text='WARDROBE')
    pl.furn(r, 'desk', 'Desk', 320, 70, 380, 180, text='DESK')
    f = font('arial.ttf', 22)
    dim_h(pl, 0, W, -48, '3800', f)
    dim_v(pl, 0, D, -48, '4000', f)
    pl.d.text(pl.p(W / 2 + 10, 230), 'BEDROOM', fill=(30, 30, 34), font=font('arialbd.ttf', 24), anchor='mm')
    pl.d.text((pl.img.width - 20, pl.img.height - 18), 'All dimensions in mm', fill=(110, 110, 116), font=font('arial.ttf', 16), anchor='rm')
    pl.img.save(os.path.join(OUT, 'wheelchair-room.png'), optimize=True)
    print('wheelchair-room', pl.img.size)


if SAMPLE:
    wheelchair_room()
else:
    bedroom_mm()
    flat_ft()
    sketch_m()
    studio_cm()
