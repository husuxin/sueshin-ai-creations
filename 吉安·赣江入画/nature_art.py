"""Original riverbank motifs drawn in local coordinates with a Cairo context."""

import math
import random


def _ink(ctx, value):
    ctx.set_source_rgb(*(int(value[i:i + 2], 16) / 255 for i in (0, 2, 4)))


def _stroke(ctx, color, width):
    _ink(ctx, color)
    ctx.set_line_width(width)
    ctx.stroke()


def _leaf(ctx, x, y, dx, dy, width, color):
    length = math.hypot(dx, dy)
    nx, ny = -dy / length * width, dx / length * width
    ctx.move_to(x, y)
    ctx.curve_to(x + .24 * dx + nx, y + .24 * dy + ny,
                 x + .66 * dx + .65 * nx, y + .66 * dy + .65 * ny, x + dx, y + dy)
    ctx.curve_to(x + .57 * dx - nx, y + .57 * dy - ny,
                 x + .16 * dx - .28 * nx, y + .16 * dy - .28 * ny, x, y)
    _ink(ctx, color)
    ctx.fill()


def _willow_spray(ctx, x, y, reach, drop, seed, colors):
    rng = random.Random(seed)
    lean = rng.uniform(-8, 12)
    def point(t):
        return (x + reach * math.sin(t * 2.1) + lean * t * t,
                y + drop * t + 5 * math.sin(t * math.pi * 1.6))
    ctx.move_to(x, y)
    for i in range(1, 19):
        ctx.line_to(*point(i / 18))
    _stroke(ctx, colors[1], .9)
    count = max(5, round(drop / 9))
    for i in range(1, count):
        t = (i + rng.uniform(-.22, .22)) / count
        lx, ly = point(t)
        size = rng.uniform(13, 24) * (1 - .30 * t)
        aside = (1 if i % 2 else -1) * rng.uniform(.36, .78)
        _leaf(ctx, lx, ly, size * aside, size, size * rng.uniform(.085, .14),
              rng.choice(colors))
    lx, ly = point(1.)
    _leaf(ctx, lx, ly, -3, 12, 1.2, colors[0])


def draw_willow(ctx):
    """Hanging willow bough entering from the upper left, about 320 by 300."""
    ctx.save()
    # The higher silver-green twigs sit behind the forked foreground bough.
    pale = ('688774', '526f61', '809980', '73917a')
    dark = ('304f47', '36594d', '4a6b56', '426751', '567657')
    sprays = [
        (23, 4, -21, 204), (42, 8, 4, 168), (72, 12, 19, 181),
        (104, 9, 24, 136), (132, 12, 14, 99), (164, 13, 21, 111),
        (203, 17, 17, 73), (228, 12, 24, 56), (263, 8, 15, 42),
    ]
    for i, args in enumerate(sprays):
        _willow_spray(ctx, *args, i + 10, pale)

    ctx.move_to(-14, 1)
    ctx.curve_to(23, 4, 34, 29, 66, 30)
    ctx.curve_to(109, 33, 133, 8, 174, 13)
    ctx.curve_to(208, 16, 237, 22, 272, 9)
    ctx.curve_to(288, 3, 300, 7, 312, 12)
    ctx.curve_to(292, 3, 285, 2, 270, 6)
    ctx.curve_to(226, 19, 198, 8, 173, 7)
    ctx.curve_to(128, 0, 93, 24, 65, 21)
    ctx.curve_to(38, 19, 19, -8, -14, -12)
    ctx.close_path()
    _ink(ctx, '36483e')
    ctx.fill()
    ctx.move_to(-4, 1)
    ctx.curve_to(28, 4, 44, 35, 82, 25)
    _stroke(ctx, '6e7257', 1.7)
    ctx.move_to(2, 4)
    ctx.curve_to(11, 23, 15, 42, 7, 66)
    ctx.curve_to(19, 41, 17, 28, 12, 14)
    ctx.close_path()
    _ink(ctx, '394d40')
    ctx.fill()
    front = [
        (12, 45, 11, 235), (32, 18, 7, 205), (57, 26, -9, 148),
        (83, 27, 18, 206), (92, 25, -4, 138), (119, 17, 25, 134),
        (145, 12, 8, 109), (181, 13, 20, 124), (197, 14, -1, 79),
        (224, 15, 17, 94), (246, 13, 12, 65), (269, 8, 24, 69),
        (292, 5, 10, 50),
    ]
    for i, args in enumerate(front):
        _willow_spray(ctx, *args, i + 36, dark)
    ctx.restore()


def _crown(ctx, x, y, rx, ry, rng, color):
    pts = []
    for i in range(20):
        angle = math.tau * i / 20
        r = rng.uniform(.90, 1.07)
        pts.append((x + rx * math.cos(angle) * r, y + ry * math.sin(angle) * r))
    mid = lambda a, b: ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
    ctx.move_to(*mid(pts[-1], pts[0]))
    for i, pt in enumerate(pts):
        ctx.curve_to(*pt, *pt, *mid(pt, pts[(i + 1) % len(pts)]))
    ctx.close_path()
    _ink(ctx, color)
    ctx.fill()


def draw_camphor(ctx, seed=1):
    """Mature camphor tree. The trunk foot is at 0,0."""
    ctx.save()
    rng = random.Random(seed)
    ctx.move_to(-7, 0)
    ctx.curve_to(-1, -8, -4, -17, -7, -27)
    ctx.curve_to(-10, -39, -22, -47, -34, -53)
    ctx.curve_to(-18, -50, -12, -44, -6, -37)
    ctx.curve_to(-10, -51, -7, -57, -7, -67)
    ctx.curve_to(-3, -54, -6, -48, 0, -36)
    ctx.curve_to(11, -41, 17, -49, 22, -61)
    ctx.curve_to(22, -48, 13, -36, 4, -30)
    ctx.curve_to(0, -23, 0, -6, 7, 0)
    ctx.close_path()
    _ink(ctx, '554f3f')
    ctx.fill()
    ctx.move_to(-1, -2)
    ctx.curve_to(-5, -14, 1, -25, -11, -40)
    _stroke(ctx, '8a8160', 1.2)
    masses = [(-31,-53,26,16),(-41,-63,20,17),(-21,-73,28,20),
              (12,-75,30,21),(34,-63,26,18),(26,-49,23,12),
              (-3,-62,34,20),(-12,-84,24,15),(7,-85,20,16)]
    palette = ('456055','486657','5e7560','57735f','597761',
               '456456','516f5d','678168','6c8368')
    for (x,y,rx,ry), color in zip(masses,palette):
        _crown(ctx,x,y,rx,ry,rng,color)
    # Directional short flecks suggesting reflected light on groups of leaves.
    for cx, cy, rx, ry in masses[2:]:
        for _ in range(7):
            ang = rng.uniform(math.pi, math.tau)
            rad = rng.uniform(.2, .84)
            x = cx + math.cos(ang)*rx*rad
            y = cy + math.sin(ang)*ry*rad
            for k in range(rng.randint(1, 3)):
                _leaf(ctx, x+k*2.4, y+rng.uniform(-1.2,1.2),
                      2.7, -1.4, .69, rng.choice(('839071','768c71','729075')))
    ctx.restore()


def draw_egret(ctx, phase=0):
    """Right-facing little egret, with wings swept diagonally across the body."""
    ctx.save()
    flap = math.sin(phase)
    # Far wing is cool in shade, near wing catches the light.
    ctx.move_to(1,-2)
    ctx.curve_to(-1,-6, 4,-8-7*flap, 7,-10-9*flap)
    ctx.curve_to(11,-9-9*flap, 17,-10-10*flap, 21,-11-10*flap)
    ctx.curve_to(16,-7-8*flap, 12,-5-6*flap, 9,-5-5*flap)
    ctx.curve_to(6,-1, 3,1, 0,1)
    _ink(ctx,'b6c9bb')
    ctx.fill()
    for d in (0,1.5):
        ctx.move_to(-6,1+d)
        ctx.curve_to(-11,1+d,-14,2+d,-19,1.5+d)
        _stroke(ctx,'52685b',.69)
    ctx.move_to(-11,1)
    ctx.curve_to(-9,-1,-3,-4,3,-3)
    ctx.curve_to(7,-2,8,1,10,-2)
    ctx.curve_to(11,-5,12,-6,15,-5.5)
    ctx.curve_to(18,-5.5,18,-3,15,-3)
    ctx.curve_to(13,-3.7,13,3,9,3.6)
    ctx.curve_to(6,5,4,2,2,2.4)
    ctx.curve_to(-3,4,-8,2,-11,1)
    _ink(ctx,'fcf5de')
    ctx.fill()
    ctx.move_to(16.5,-5)
    ctx.line_to(24,-4.3)
    ctx.line_to(16.4,-3.8)
    _ink(ctx,'967e50')
    ctx.fill()
    # Coordinates remain continuous as the nearer wing turns at either extreme.
    a, b = -7-8*flap, -10-12*flap
    ctx.move_to(3,-1)
    ctx.curve_to(-1,-5,-6,a,-10,a-1)
    ctx.curve_to(-16,b+1,-20,b,-24,b-2)
    ctx.curve_to(-22,b+1,-19,b+3,-15,b+4)
    ctx.line_to(-19,b+2.8)
    ctx.curve_to(-15,b+6,-11,a+5,-9,a+5.5)
    ctx.curve_to(-5,a+7,0,2,3,-1)
    _ink(ctx,'faf5df')
    ctx.fill_preserve()
    _stroke(ctx,'a2b4a5',.45)
    ctx.move_to(-2,-1)
    ctx.curve_to(-8,a+1,-9,a+1,-13,a+1)
    _stroke(ctx,'c7cfb9',.55)
    ctx.arc(15.9,-4.75,.38,0,math.tau)
    _ink(ctx,'46544a')
    ctx.fill()
    ctx.restore()
