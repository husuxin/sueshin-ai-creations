"""Layered ink-and-gouache illustration of Bailuzhou Academy.

draw_academy accepts a Cairo context with its origin at ground centre.
The silhouette fits approximately x=-181..180, y=-142..1.
"""


INK = "#253e3b"
SLATE = "#425953"
JADE = "#63766a"
BURNISHED = "#af7850"
WOOD = "#944e3a"
DARK_WOOD = "#543f36"
STONE = "#a5a58b"
PLASTER = "#e4cd9e"


def paint(c, color):
    c.set_source_rgb(*(int(color[i:i + 2], 16) / 255 for i in (1, 3, 5)))


def rect(c, x, y, w, h, color):
    paint(c, color)
    c.rectangle(x, y, w, h)
    c.fill()


def poly(c, points, color):
    c.move_to(*points[0])
    for p in points[1:]:
        c.line_to(*p)
    c.close_path()
    paint(c, color)
    c.fill()


def stroke(c, points, color, width):
    c.move_to(*points[0])
    for p in points[1:]:
        c.line_to(*p)
    paint(c, color)
    c.set_line_width(width)
    c.stroke()


def roof(c, cx, y, half, rise):
    """Hipped front tiled plane, turned-up ends and a shaded east hip."""
    left, right = cx-half, cx+half
    rleft, rright = cx-half*.49, cx+half*.37
    crest = y-rise
    c.move_to(rleft, crest)
    c.line_to(rright, crest)
    c.curve_to(cx+half*.55, crest+rise*.65, right-9, y, right+3, y-9)
    c.curve_to(right-1, y-1, right-11, y+2, right-17, y+2)
    c.curve_to(cx+half*.45, y+5.5, cx-half*.6, y+5.2, left+12, y+1)
    c.curve_to(left+5, y, left-2, y-4, left-4, y-10)
    c.curve_to(left+10, y+1, rleft-9, crest+rise*.72, rleft, crest)
    c.close_path()
    paint(c, SLATE)
    c.fill_preserve()
    c.save()
    c.clip()
    # Perspective lines follow the flare of the tiled plane.
    for i in range(45):
        t = i/44
        x0 = rleft+(rright-rleft)*t
        x1 = left+(right-left)*t
        top = crest+1
        bot = y+4-5*abs(2*t-1)**3
        c.move_to(x0, top)
        c.curve_to(x0+(x1-x0)*.26, top+rise*.42, x1, bot-1.3, x1, bot)
        paint(c, JADE if i%3 else "#83917c")
        c.set_line_width(.48)
        c.stroke()
    c.restore()
    poly(c, [(rright, crest), (rright+6, crest-1), (right+3,y-9),
             (right-7,y-2), (rright+10,crest+rise*.63)], "#364c47")
    for direction in (-1, 1):
        x = left-3 if direction==-1 else right+3
        wh = 1 if direction==-1 else -1
        c.move_to(x+wh*15,y+1.6)
        c.curve_to(x+wh*8,y+.5,x+wh*3,y-2,x,y-8)
        paint(c, "#b9a37b")
        c.set_line_width(1)
        c.stroke()
    c.move_to(left-3,y-8)
    c.curve_to(left+4,y+1,cx-half*.65,y+3,cx-3,y+4.3)
    c.curve_to(cx+half*.6,y+4.5,right-4,y+4,right+3,y-8)
    paint(c, INK)
    c.set_line_width(2)
    c.stroke()
    # Row of engraved round tile ends.
    for i in range(1, int(half*.72)):
        t = i/(half*.72)
        x = left+9+(2*half-18)*t
        yy = y+4.1-1.8*abs(2*t-1)**2
        rect(c,x,yy-.2,.85,1.15,"#b3aa89")
    stroke(c,[(rleft-2.5,crest-3),(rleft,crest-1),(rright,crest-1),
              (rright+3,crest-3.3)],INK,2.2)
    stroke(c,[(rleft,crest-1.8),(rright,crest-1.8)],"#b0a383",.65)


def pane(c, x, y, w, h, glowing=False):
    rect(c,x-.7,y-.7,w+1.4,h+1.4,DARK_WOOD)
    rect(c,x,y,w,h,"#ca9c65" if glowing else "#b5ad86")
    # Three-bay carved lattice, with a tiny diamond at the fanlight.
    for n in (1,2):
        rect(c,x+n*w/3-.4,y,.8,h,DARK_WOOD)
    rect(c,x,y+h*.37,w,.8,DARK_WOOD)
    for n in range(3):
        mid=x+(n+.5)*w/3
        stroke(c,[(mid-w/7,y+h*.19),(mid,y+.4),(mid+w/7,y+h*.19),
                  (mid,y+h*.35),(mid-w/7,y+h*.19)],DARK_WOOD,.52)


def storey(c, x, y, half, h, bays, balcony=False):
    """Front wall, side wall, exposed beams and carved frames."""
    left,right=x-half,x+half
    rect(c,left,y,right-left,h,PLASTER)
    poly(c,[(right,y),(right+9,y-4),(right+9,y+h-4),(right,y+h)],"#ae9e7b")
    for i in range(3):
        stroke(c,[(right+2+i*2.7,y+.3-i*.7),
                  (right+2+i*2.7,y+h-2-i*.7)],DARK_WOOD,.85)
    bay=half*2/bays
    for i in range(bays):
        sx=left+bay*i
        pane(c,sx+3.5,y+3.7,bay-7,max(5,h-7.5),glowing=(i+bays)%3!=0)
    for i in range(bays+1):
        px=left+i*bay
        rect(c,px-1.5,y,3,h+1,WOOD)
        rect(c,px-1.25,y,.65,h,"#d09a69")
        rect(c,px-2,y+h-1.2,4,1.7,DARK_WOOD)
    rect(c,left-2,y-1,half*2+3,3,DARK_WOOD)
    if balcony:
        rect(c,left-5,y+h-7,2*half+11,.8,"#b78d60")
        for i in range(bays*4+1):
            xx=left-4+i*(2*half+8)/(bays*4)
            rect(c,xx,y+h-6,1,5.5,WOOD)
        rect(c,left-6,y+h-1,2*half+12,2.4,DARK_WOOD)
        rect(c,left-5,y+h-1,2*half+10,.65,BURNISHED)
    # Compact dougong brackets under overhanging eaves.
    for i in range(bays+1):
        px=left+bay*i
        poly(c,[(px-3,y-.5),(px-5,y-4.4),(px-1.5,y-3.4),
                (px,y-1.7),(px+1.5,y-3.4),(px+5,y-4.4),(px+3,y-.5)],BURNISHED)


def wing(c, x, h, width):
    """Low plaster wing with moon-like lattice openings and dark tiled coping."""
    y=-h
    rect(c,x,y,width,h-2,PLASTER)
    rect(c,x,y,width,2.4,"#c1ac84")
    rect(c,x,-5,width,3,"#969780")
    for i in range(int(width/17)):
        px=x+6+i*17
        pane(c,px,y+4.8,9.4,min(9,h-10))
    poly(c,[(x-4,y+1),(x+1,y-4),(x+width-1,y-4.4),(x+width+4,y),
            (x+width+3,y+1.6),(x-3,y+2)],SLATE)
    stroke(c,[(x-3,y+1.8),(x+width+3,y+1.4)],INK,1)
    for i in range(int(width/4)):
        px=x+i*4
        stroke(c,[(px+2,y-3.1),(px,y+.4)],"#89947f",.55)


def draw_academy(ctx):
    """Draw the building without clearing or moving the caller's context."""
    c=ctx
    c.save()
    c.new_path()
    wing(c,-175,22,108)
    wing(c,68,20,107)
    # Courtyard gates and traditional stepped fire walls anchor the wings.
    for x, side in ((-170,1),(164,-1)):
        wall=[(0,0),(0,-26),(-2,-26),(-2,-30),(2,-30),(2,-34),
              (6,-34),(6,-29),(11,-29),(11,-25),(18,-25),(18,0)]
        poly(c,[(x+side*a,b) for a,b in wall],"#d4c298")
        stroke(c,[(x+side*a,b) for a,b in wall[1:-1]],SLATE,1.6)
    poly(c,[(-73,-4),(-68,-8),(66,-8),(78,-5),(73,-1),(-73,-1)],STONE)
    rect(c,-70,-7,139,2,"#ccccb0")
    for i in range(3):
        rect(c,-25-i*2,-5+i*1.65,50+i*4,1.4,"#c8b48f" if i%2==0 else "#8b8a70")
    storey(c,-1,-42,62,34,7)
    # Open entrance set back behind a pair of fitted wooden doors.
    rect(c,-10,-32,17,24,DARK_WOOD)
    rect(c,-8.6,-30,6,20,"#805039")
    rect(c,-.8,-30,6,20,"#81553c")
    for x in (-4,1):
        rect(c,x,-19,1.2,1.7,"#d2af70")
    roof(c,-1,-45,77,19)
    storey(c,-2,-77,45,27,5,True)
    roof(c,-2,-81,61,16)
    storey(c,-3,-110,31,23,3,True)
    roof(c,-3,-113,48,21)
    # Finials are small carved animals keyed into the two ridge ends.
    for side,px in ((-1,-28),(1,16)):
        poly(c,[(px,-134),(px+side*2,-138),(px+side*4,-139),
                (px+side*3,-136),(px+side*7,-138.6),
                (px+side*5,-134),(px+side*2,-132)],INK)
        stroke(c,[(px+side*3,-136),(px+side*5,-137.2)],BURNISHED,.55)
    c.restore()
