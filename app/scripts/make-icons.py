# Draws the tray icons (a snowflake) as PNGs with no image libraries.
import math, struct, zlib, sys, os

def png(path, size, pixel):
    rows = b''.join(b'\x00' + b''.join(bytes(pixel(x, y)) for x in range(size)) for y in range(size))
    def chunk(t, d): return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    data = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 6, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(rows, 9)) + chunk(b'IEND', b'')
    open(path, 'wb').write(data)

def seg_dist(px, py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay
    t = max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - (ax + t * dx), py - (ay + t * dy))

def flake_cover(x, y, size):
    s = 4  # supersample
    hit = 0
    c = size / 2; R = size * 0.44; w = size * 0.055
    segs = []
    for k in range(6):
        a = k * math.pi / 3
        ex, ey = c + R * math.cos(a), c + R * math.sin(a)
        segs.append((c, c, ex, ey))
        for f in (0.55,):
            bx, by = c + R * f * math.cos(a), c + R * f * math.sin(a)
            for sgn in (-1, 1):
                b = a + sgn * math.pi / 4
                segs.append((bx, by, bx + R * 0.32 * math.cos(b), by + R * 0.32 * math.sin(b)))
    for i in range(s):
        for j in range(s):
            px, py = x + (i + .5) / s, y + (j + .5) / s
            if any(seg_dist(px, py, *sg) <= w for sg in segs): hit += 1
    return hit / (s * s)

out = sys.argv[1]
for size, name in ((16, 'trayTemplate.png'), (32, 'trayTemplate@2x.png')):
    png(os.path.join(out, name), size, lambda x, y, size=size: (0, 0, 0, int(255 * flake_cover(x, y, size))))
def win(x, y, size=32):
    d = math.hypot(x + .5 - 16, y + .5 - 16)
    a = flake_cover(x, y, size)
    if a > 0: return (255, 255, 255, 255)
    if d < 15.5: return (200, 50, 45, 255)
    return (0, 0, 0, 0)
png(os.path.join(out, 'tray-win.png'), 32, win)
