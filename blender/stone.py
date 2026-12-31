"""Stonework. Slots: A stone, B trim, C roof or accent, D deep shadow."""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import numpy as np
from sculpt import *

clear()
S = {"bind": "", "relax": 0}
TAU = 2 * np.pi


def fluted(c, r0, r1, h, n, cut=0.1):
    """Column shaft with rounded grooves and a slight swell."""
    c = np.array(c, F)

    def d(p):
        q = p - c
        t = np.clip(q[..., 1] / h, 0, 1)
        r = r0 + (r1 - r0) * t + 0.05 * r0 * np.sin(t * np.pi)
        g = np.abs(np.cos(np.arctan2(q[..., 0], q[..., 2]) * n / 2)) ** 0.7
        return np.maximum((np.hypot(q[..., 0], q[..., 2]) - r * (1 - cut + cut * g)) * 0.9, np.maximum(-q[..., 1], q[..., 1] - h))

    return d, c - [r0 * 1.1, 0, r0 * 1.1], c + [r0 * 1.1, h, r0 * 1.1]


def column(b, x, z, y, r, h, n=12):
    """`h` is the full height, base to top."""
    A = b.add
    A(block((x, y + r * 0.22, z), (r * 1.4, r * 0.24, r * 1.4), None, r * 0.08), "B")
    A(ring((x, y + r * 0.62, z), r * 1.02, r * 0.2), "A", 0.02 * r)
    A(ring((x, y + r * 0.92, z), r * 0.98, r * 0.11), "B")
    A(fluted((x, y + r * 0.6, z), r, r * 0.82, h - r * 1.5, n), "A", 0.02 * r)
    t = y + h
    A(ring((x, t - r * 1.15, z), r * 0.84, r * 0.1), "B")
    A(lathe([(0, -0.95 * r), (0.84 * r, -0.95 * r), (1.3 * r, -0.5 * r), (1.3 * r, -0.35 * r), (0, -0.35 * r)], (x, t, z)), "B")
    for m in (-1, 1):  # scroll capitals
        A(limb([(x + m * r * 1.18, t - r * 0.66, z - r * 1.0), (x + m * r * 1.18, t - r * 0.66, z + r * 1.0)], (r * 0.36, r * 0.36)), "B")
        for s in (-1, 1):
            b.cut(ring((x + m * r * 1.18, t - r * 0.66, z + s * r * 1.32), r * 0.2, r * 0.07, (np.pi / 2, 0, 0)), 0.02 * r)
    A(block((x, t - r * 0.2, z), (r * 1.5, r * 0.2, r * 1.5), None, r * 0.06), "A")


b = Kit((-1.7, -0.1, -1.7), (1.7, 12.7, 1.7), 0.075)
column(b, 0, 0, 0, 1, 12.5)
for i, (x, y, z, r) in enumerate(((1.1, 3.1, 0.4, 0.3), (-0.9, 7.6, 0.7, 0.34), (0.3, 9.4, 1.05, 0.26), (-1.4, 0.4, 1.4, 0.3), (1.5, 12.4, 1.45, 0.3))):
    b.cut(chunk((x, y, z), r, i), 0.03)
keep("column", b.mesh("c", 1500, **S))

for k, tilt in ((1, 0.5), (2, -0.7)):  # snapped columns
    b = Kit((-1.8, -0.1, -1.8), (1.8, 5.6, 1.8), 0.07)
    A = b.add
    A(block((0, 0.24, 0), (1.4, 0.26, 1.4), None, 0.08), "B")
    A(ring((0, 0.66, 0), 1.02, 0.2), "A", 0.02)
    A(ring((0, 0.95, 0), 0.98, 0.11), "B")
    A(fluted((0, 0.6, 0), 1, 0.9, 4.8, 12), "A", 0.02)
    for i in range(5):
        a = i * 1.35 + k
        b.cut(chunk((np.sin(a) * 0.75, 5.2 + 0.4 * np.sin(i * 2.3 + k), np.cos(a) * 0.75), (0.75, 1.1 + 0.35 * np.sin(i * 1.7 + k), 0.75), i + k * 10, 10), 0.02)
    b.cut(curve([(0.95, 4.6, 0.4 * k), (0.8, 3.4, 0.75), (1.0, 2.6, 0.3)], 0.1, 0.02, 6), 0.04)
    b.cut(chunk((-1.2 * tilt, 0.5, 1.3), 0.4, 3), 0.03)
    keep(f"broken{k}", b.mesh("c", 1100, whole=True, **S))


def temple(name, cols, w, h, d, voxel, tris, side=0, n=8):
    top = 0.48 + h + 0.22
    b = Kit((-w / 2 - 0.65, -0.05, -d / 2 - 0.65), (w / 2 + 0.65, top + w * 0.5, d / 2 + 0.65), voxel)
    A = b.add
    for i in range(3):
        A(block((0, 0.08 + i * 0.16, 0), ((w + 0.95 - i * 0.34) / 2, 0.09, (d + 0.95 - i * 0.34) / 2), None, 0.025), "A", 0.01)
    r = min(w / cols / 3.3, h * 0.115)
    xs = [(i / (cols - 1) - 0.5) * (w - r * 2.6) for i in range(cols)]
    zs = d / 2 - r * 1.3
    for x in xs:
        for s in (-1, 1):
            column(b, x, s * zs, 0.48, r, h, n)
    for i in range(side):
        for s in (-1, 1):
            column(b, s * xs[-1], (-zs + (i + 1) / (side + 1) * 2 * zs), 0.48, r, h, n)
    A(block((0, 0.48 + h * 0.48, -d * 0.03), (w / 2 - r * 3.2, h * 0.5, d / 2 - r * 3.4), None, 0.03), "D")
    door = min(w * 0.11, 0.6)
    A(block((0, 0.48 + h * 0.36, d / 2 - r * 3.4 - d * 0.03), (door, h * 0.36, 0.05), None, 0.02), "B")
    b.cut(block((0, 0.48 + h * 0.33, d / 2 - r * 3.3 - d * 0.03), (door * 0.72, h * 0.34, 0.14), None, 0.02), 0.01)
    A(block((0, 0.48 + h + 0.02 * w, 0), (w / 2 + 0.06, 0.028 * w, d / 2 + 0.06), None, 0.02), "A")
    for i in range(cols * 2 - 1):  # frieze blocks
        x = (i / (cols * 2 - 2) - 0.5) * (w - r)
        for s in (-1, 1):
            A(block((x, 0.48 + h + 0.02 * w, s * (d / 2 + 0.07)), (w * 0.016, 0.022 * w, 0.03), None, 0.01), "B")
    A(block((0, top + 0.012 * w, 0), (w / 2 + 0.2, 0.017 * w, d / 2 + 0.2), None, 0.02), "B")
    y0 = top + 0.025 * w
    peak = w * 0.26
    half = w / 2 + 0.22
    A(prism([(-half, 0), (half, 0), (0, peak)], d / 2 + 0.05, (0, y0, 0), None, 0.015), "C")
    A(prism([(-half - 0.06, 0), (-half + 0.35 * w / 4, 0), (0, peak - 0.055 * w), (half - 0.35 * w / 4, 0), (half + 0.06, 0), (0, peak + 0.05 * w)], 0.07, (0, y0, d / 2 + 0.1), None, 0.012), "B")
    A(prism([(-half - 0.06, 0), (half + 0.06, 0), (0, peak + 0.05 * w)], 0.07, (0, y0, -d / 2 - 0.1), None, 0.012), "B")
    rows = max(3, int(d / 0.42))
    slope = np.arctan2(peak, half)
    for i in range(rows):  # roof ribs
        z = (i + 0.5) / rows * d - d / 2
        for m in (-1, 1):
            A(limb([(m * half * 0.98, y0 + 0.02 * w, z), (0, y0 + peak + 0.012 * w, z)], (0.016 * w, 0.016 * w)), "C")
    A(limb([(0, y0 + peak + 0.02 * w, -d / 2 - 0.1), (0, y0 + peak + 0.02 * w, d / 2 + 0.1)], (0.022 * w, 0.022 * w)), "B")
    z = d / 2 + 0.09
    A(ball((0, y0 + peak * 0.36, z), (w * 0.05, w * 0.05, 0.07)), "B")
    for i in range(7):  # sunburst in the gable
        a = (i / 6 - 0.5) * 2.7
        A(limb([(np.sin(a) * w * 0.062, y0 + peak * 0.36 + np.cos(a) * w * 0.062, z), (np.sin(a) * w * 0.115, y0 + peak * 0.36 + np.cos(a) * w * 0.09, z)], (w * 0.013, 0.004)), "B")
    A(limb([(0, y0 + peak, z), (0, y0 + peak + w * 0.15, z)], (w * 0.03, 0.006)), "B")
    for m in (-1, 1):
        A(limb([(0, y0 + peak + w * 0.03, z), (m * w * 0.055, y0 + peak + w * 0.1, z)], (w * 0.02, 0.006)), "B")
        for s in (-1, 1):
            A(limb([(m * half, y0, s * d / 2), (m * (half + 0.02 * w), y0 + w * 0.085, s * d / 2)], (w * 0.024, 0.006)), "B")
    keep(name, b.mesh("t", tris, **S))


temple("temple4", 4, 4.0, 2.0, 2.8, 0.04, 3600)
temple("shrine1", 2, 1.15, 0.85, 0.9, 0.019, 1700)
temple("shrine2", 4, 1.75, 1.25, 1.3, 0.02, 3400)


# ---- brazier: bowl on three clawed legs. A metal, B dark iron
b = Kit((-0.6, -0.05, -0.6), (0.6, 1.42, 0.6), 0.017)
A = b.add
A(lathe([(0, 0.94), (0.16, 0.95), (0.36, 1.08), (0.47, 1.3), (0.4, 1.32), (0.3, 1.16), (0, 1.1)]), "A")
A(ring((0, 1.31, 0), 0.445, 0.035), "A", 0.01)
for i in range(12):
    a = i / 12 * TAU
    A(limb([(np.sin(a) * 0.2, 0.99, np.cos(a) * 0.2), (np.sin(a) * 0.42, 1.2, np.cos(a) * 0.42)], (0.016, 0.026)), "A", 0.01)
A(limb([(0, 0.18, 0), (0, 0.95, 0)], (0.05, 0.075)), "B")
A(ball((0, 0.6, 0), (0.11, 0.09, 0.11)), "A")
A(ball((0, 1.14, 0), (0.3, 0.06, 0.3)), "B")
for i in range(3):
    a = i / 3 * TAU
    o = np.array([np.sin(a), 0, np.cos(a)])
    A(curve([o * 0.2 + [0, 1.0, 0], o * 0.36 + [0, 0.74, 0], o * 0.17 + [0, 0.38, 0], o * 0.36 + [0, 0.06, 0]], 0.05, 0.042, 12), "A", 0.012)
    A(curve([o * 0.36 + [0, 0.76, 0], o * 0.47 + [0, 0.72, 0], o * 0.44 + [0, 0.62, 0]], 0.03, 0.02, 7), "A", 0.012)
    A(ball(o * 0.4 + [0, 0.05, 0], (0.075, 0.055, 0.075)), "A", 0.02)
    for t in (-0.5, 0, 0.5):
        A(ball(o * 0.46 + [np.cos(a) * t * 0.09, 0.03, -np.sin(a) * t * 0.09], (0.03, 0.03, 0.03)), "A", 0.008)
A(ring((0, 0.4, 0), 0.17, 0.02), "B")
keep("brazier", b.mesh("b", 2600, **S))

# ---- jar. A clay, B painted band
b = Kit((-0.4, -0.02, -0.4), (0.4, 1.0, 0.4), 0.0125)
A = b.add
A(lathe([(0, 0), (0.12, 0), (0.12, 0.03), (0.07, 0.07), (0.16, 0.2), (0.26, 0.4), (0.275, 0.52), (0.22, 0.65), (0.1, 0.74), (0.085, 0.86), (0.155, 0.93), (0.15, 0.96), (0.07, 0.95), (0.05, 0.8), (0, 0.8)], soft=0.006), "A")
A(lathe([(0.2, 0.36), (0.262, 0.385), (0.283, 0.45), (0.284, 0.53), (0.2, 0.55)]), "B")
A(ring((0, 0.76, 0), 0.098, 0.014), "B")
A(ring((0, 0.22, 0), 0.172, 0.01), "B")
for i in range(12):
    a = i / 12 * TAU
    A(ball((np.sin(a) * 0.284, 0.455, np.cos(a) * 0.284), (0.028, 0.028, 0.028)), "A")
b.both(A, lambda m: curve([(m * 0.09, 0.86, 0), (m * 0.25, 0.89, 0), (m * 0.31, 0.78, 0), (m * 0.225, 0.62, 0)], 0.026, 0.024, 10), "B")
keep("amphora", b.mesh("a", 1700, **S))

# ---- board space: carved drum with a beaded gold rim
b = Kit((-1.45, -0.6, -1.45), (1.45, 0.08, 1.45), 0.027)
A = b.add
A(lathe([(0, -0.55), (1.0, -0.55), (1.12, -0.46), (1.12, -0.38), (1.22, -0.3), (1.3, -0.12), (1.3, -0.03), (0, -0.03)], soft=0.01), "A")
for i in range(20):
    a = i / 20 * TAU
    b.cut(limb([(np.sin(a) * 1.16, -0.5, np.cos(a) * 1.16), (np.sin(a) * 1.33, -0.17, np.cos(a) * 1.33)], (0.045, 0.06)), 0.02)
A(ring((0, -0.035, 0), 1.28, 0.062, None, (1, 1), 1.1), "B")
A(ring((0, -0.46, 0), 1.1, 0.035), "B")
for i in range(28):
    a = i / 28 * TAU
    A(ball((np.sin(a) * 1.335, -0.05, np.cos(a) * 1.335), 0.036), "B")
keep("space", b.mesh("p", 1500, **S))

# ---- small altar beside a shrine space
b = Kit((-1.3, -0.4, -1.3), (1.3, 0.5, 1.3), 0.026)
A = b.add
oct8 = lambda r0, r1, y0, y1: custom(lambda p: np.maximum(np.max([(p[..., 0] * np.sin(a) + p[..., 2] * np.cos(a)) - (r0 + (r1 - r0) * (p[..., 1] - y0) / (y1 - y0)) for a in np.arange(8) * TAU / 8], 0), np.maximum(y0 - p[..., 1], p[..., 1] - y1)), (-1.25, y0, -1.25), (1.25, y1, 1.25))
A(oct8(1.12, 1.08, -0.34, -0.18), "A")
A(oct8(0.96, 0.92, -0.2, -0.02), "A", 0.02)
A(oct8(0.36, 0.3, -0.04, 0.3), "A", 0.03)
A(oct8(0.42, 0.44, 0.28, 0.37), "B")
A(ring((0, 0.0, 0), 0.4, 0.03), "B")
for i in range(8):
    a = (i + 0.5) / 8 * TAU
    A(ball((np.sin(a) * 0.98, -0.16, np.cos(a) * 0.98), 0.05), "B")
b.cut(chunk((0.95, -0.2, 0.55), 0.24, 5), 0.02).cut(chunk((-0.6, -0.1, 0.95), 0.2, 8), 0.02)
keep("altar", b.mesh("p", 900, **S))

# ---- the gate behind the hound, feet at y = 0
b = Kit((-7.2, -0.1, -1.9), (7.2, 18.2, 1.9), 0.085)
A = b.add
for m in (-1, 1):
    column(b, m * 3.6, 0, 0, 0.95, 11.2, 12)
    A(block((m * 3.6, 0.15, 0), (1.75, 0.3, 1.75), None, 0.08), "A")
A(block((0, 11.75, 0), (5.6, 0.62, 1.15), None, 0.1), "A")
A(block((0, 12.55, 0), (5.95, 0.24, 1.35), None, 0.07), "B")
for i in range(9):
    A(block(((i - 4) * 1.25, 11.75, 1.15), (0.2, 0.42, 0.12), None, 0.05), "B")
for m in (-1, 1):
    A(curve([(m * 3.7, 12.6, 0), (m * 5.7, 13.9, 0), (m * 5.9, 15.9, 0), (m * 4.6, 17.6, 0)], 0.78, 0.05, 14), "B", 0.05)
    for j in range(5):
        a = [(4.7, 13.15), (5.45, 13.8), (5.85, 14.7), (5.8, 15.5), (5.4, 16.4)][j]
        A(ring((m * a[0], a[1], 0), 0.62 - j * 0.1, 0.09, (0, 0, m * (-1.0 + j * 0.42))), "B", 0.04)
K = np.array([0, 12.3, 1.25])  # horned skull on the lintel
A(ball(K + [0, 0.35, 0], (0.78, 0.72, 0.5)), "B")
A(limb([K + [0, 0.0, 0.1], K + [0, -0.75, 0.22]], (0.5, 0.3)), "B", 0.12)
b.both(b.cut, lambda m: ball(K + [m * 0.3, 0.2, 0.48], (0.2, 0.16, 0.28), (0, 0, m * 0.4)), 0.04)
b.cut(limb([K + [0, -0.12, 0.62], K + [0, -0.3, 0.62]], (0.05, 0.13)), 0.03)
for x in (-0.24, -0.08, 0.08, 0.24):
    b.cut(limb([K + [x, -0.62, 0.55], K + [x, -1.1, 0.45]], (0.028, 0.03)), 0.02)
b.both(A, lambda m: curve([K + [m * 0.6, 0.55, 0], K + [m * 1.35, 0.75, 0.05], K + [m * 1.6, 1.5, 0.1]], 0.22, 0.02, 9), "B", 0.06)
b.cut(chunk((5.4, 11.3, 1.0), 0.6, 2), 0.04).cut(chunk((-2.4, 12.2, 1.2), 0.45, 9), 0.04)
keep("gate", b.mesh("g", 9000, **S))

# ---- the hound's dais and the round arena, tops at y = 0
b = Kit((-7.7, -1.5, -5.6), (7.7, 0.1, 5.6), 0.075)
A = b.add
q = (1, 0.72)
A(lathe([(0, -1.4), (7.2, -1.4), (7.35, -1.0), (7.0, -0.86), (7.0, -0.55), (0, -0.55)], squash=q, soft=0.03), "A")
A(lathe([(0, -0.7), (6.55, -0.7), (6.6, -0.12), (6.45, 0), (0, 0)], squash=q, soft=0.03), "A", 0.03)
A(ring((0, -0.62, 0), 6.75, 0.09, None, q), "B")
for i in range(26):
    a = i / 26 * TAU
    b.cut(limb([(np.sin(a) * 6.4, 0.06, np.cos(a) * 6.4 * 0.72), (np.sin(a) * 4.9, 0.06, np.cos(a) * 4.9 * 0.72)], (0.07, 0.07)), 0.03)
b.cut(ring((0, 0.04, 0), 4.9, 0.075, None, q), 0.03)
for i in range(10):
    a = i * 2.39
    b.cut(chunk((np.sin(a) * 7.0, -0.35 - 0.5 * (i % 2), np.cos(a) * 7.0 * 0.72), 0.55, i), 0.05)
keep("dais", b.mesh("d", 5200, **S))

RX, RZ = 11.55, 6.95
q = (1, RZ / RX)
b = Kit((-12.1, -2.0, -7.5), (12.1, 0.14, 7.5), 0.085)
A = b.add
A(lathe([(0, -1.9), (10.4, -1.9), (10.9, -1.2), (11.35, -0.9), (11.45, 0), (0, 0)], squash=q, soft=0.02), "A")
A(ring((0, -0.03, 0), 11.4, 0.13, None, q), "B")
A(ring((0, -1.0, 0), 11.3, 0.12, None, q), "B")
for i in range(36):
    a = i / 36 * TAU
    b.cut(limb([(np.sin(a) * 11.6, -0.3, np.cos(a) * 11.6 * q[1]), (np.sin(a) * 11.3, -0.8, np.cos(a) * 11.3 * q[1])], (0.16, 0.12)), 0.05)
for r in (3.4, 7.0, 9.4):
    b.cut(ring((0, 0.03, 0), r, 0.06, None, q), 0.02)
for i in range(18):
    a = (i + 0.5) / 18 * TAU
    b.cut(limb([(np.sin(a) * 7.0, 0.03, np.cos(a) * 7.0 * q[1]), (np.sin(a) * 11.2, 0.03, np.cos(a) * 11.2 * q[1])], (0.055, 0.055)), 0.02)
    if i % 2:
        b.cut(limb([(np.sin(a) * 3.4, 0.03, np.cos(a) * 3.4 * q[1]), (np.sin(a) * 7.0, 0.03, np.cos(a) * 7.0 * q[1])], (0.05, 0.05)), 0.02)
for r in (3.4, 7.0):  # gold inlay
    A(ring((0, -0.1, 0), r, 0.165, None, q), "B")
for i in range(9):
    a = (i + 0.5) / 9 * TAU
    A(limb([(np.sin(a) * 7.0, -0.1, np.cos(a) * 7.0 * q[1]), (np.sin(a) * 11.3, -0.1, np.cos(a) * 11.3 * q[1])], (0.155, 0.155)), "B")
keep("arena", b.mesh("d", 14000, **S))

# ---- palace tower, 10 tall
b = Kit((-2.5, -0.1, -2.4), (2.5, 10.6, 2.4), 0.085)
A = b.add
A(block((0, 5, 0), (2.0, 5.0, 1.9), None, 0.08), "A")
for x in (-1.95, 1.95):
    A(block((x, 4.6, 1.75), (0.34, 4.6, 0.34), None, 0.08), "A")
for y in (0.4, 6.6, 9.75):
    A(block((0, y, 0), (2.3, 0.2, 2.2), None, 0.06), "B")
for x in (-0.85, 0, 0.85):
    for y in (2.6, 5.0, 8.1):
        b.cut(block((x, y, 1.95), (0.2, 0.62, 0.3), None, 0.12), 0.04)
keep("tower", b.mesh("t", 620, **S))
save(raw("stone"))
