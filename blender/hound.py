"""The three-headed hound. Joint positions match the `Hound` class in src/client/scene/hound.ts."""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import importlib

import numpy as np
import sculpt

importlib.reload(sculpt)
from sculpt import *

FUR, DEEP, BELLY, MANE, TIP = "#6e3a6c", "#3c1c42", "#8c4868", "#97203e", "#f03c44"
GOLD, DARK, IVORY, GUM = "#f4b63c", "#8c4a16", "#ffeccc", "#5a0c1c"
clear()
bones = {"root": ((0, 0, 0), None)}
neck_at, head_at, jaw_at = {}, {}, {}
for i in (-1, 0, 1):
    n = np.array([i * 1.5, 3.0 if i else 3.6, 0.5])
    neck_at[i], head_at[i], jaw_at[i] = n, n + [i * 0.5, 1.6, 0.85], n + [i * 0.5, 1.38, 1.15]
    bones[f"neck{i + 1}"] = (n, "root")
    bones[f"head{i + 1}"] = (head_at[i], f"neck{i + 1}")
    bones[f"jaw{i + 1}"] = (jaw_at[i], f"head{i + 1}")
rng = np.random.default_rng(7)

b = Clay((-4.6, -0.15, -6.4), (4.6, 6.6, 3.1), 0.062)
A = b.add
A(ball((0, 2.55, -1.3), (1.5, 1.35, 2.0)), FUR, 0.3)
A(ball((0, 2.75, 0.2), (1.8, 1.6, 1.35)), FUR, 0.4)
A(ball((0, 2.3, -2.9), (1.15, 1.05, 1.1)), FUR, 0.4)
A(ball((0, 2.4, 1.0), (1.35, 1.1, 0.72)), FUR, 0.3)
b.both(A, lambda m: ball((m * 1.92, 2.75, 0.35), (0.84, 1.25, 1.02), (0.25, 0, m * 0.2)), FUR, 0.2)
b.both(A, lambda m: ball((m * 1.42, 1.95, -3.0), (0.78, 1.3, 1.2), (-0.35, 0, 0)), FUR, 0.25)
for j in range(4):  # ribs
    b.both(A, lambda m: curve([(m * 1.15, 3.2, -0.9 - j * 0.42), (m * 1.62, 2.4, -0.8 - j * 0.42), (m * 1.0, 1.4, -0.55 - j * 0.4)], 0.12, 0.09, 7), FUR, 0.16)
# legs
b.both(A, lambda m: limb([(m * 2.0, 2.4, 0.55), (m * 2.12, 1.5, 0.6), (m * 1.95, 0.62, 1.1)], (0.7, 0.5, 0.42)), FUR, 0.16)
b.both(A, lambda m: ball((m * 2.38, 1.75, 0.72), (0.3, 0.62, 0.42)), FUR, 0.1)
b.both(A, lambda m: limb([(m * 1.55, 1.7, -2.7), (m * 1.8, 1.15, -2.0), (m * 1.85, 0.75, -3.1), (m * 1.85, 0.25, -2.75)], (0.6, 0.42, 0.28, 0.3)), FUR, 0.14)
for z, x, s in ((1.62, 1.95, 1.0), (-2.4, 1.85, 0.82)):
    b.both(A, lambda m: ball((m * x, 0.36, z), (0.62 * s, 0.4 * s, 0.7 * s)), FUR, 0.12)
    for t in (-0.45, -0.15, 0.15, 0.45):
        b.both(A, lambda m: ball((m * x + t * s, 0.24, z + (0.62 - abs(t) * 0.35) * s), (0.19 * s, 0.24 * s, 0.34 * s)), FUR, 0.045)
# tail
A(curve([(0, 2.7, -3.7), (0.9, 3.0, -4.7), (2.2, 3.1, -5.0), (3.2, 4.0, -4.9), (3.3, 5.0, -4.6)], 0.42, 0.13, 14), FUR, 0.2)
for j in range(5):
    A(curve([(2.4 + j * 0.2, 3.3 + j * 0.42, -4.95), (2.7 + j * 0.22, 3.9 + j * 0.42, -5.3)], 0.16, 0.01, 5), TIP, 0.05)


def tuft(root, tip, r, color, lift=0.25, k=0.07):
    root, tip = np.array(root, float), np.array(tip, float)
    mid = (root + tip) / 2 + np.array([0, lift * np.linalg.norm(tip - root), 0])
    A(curve([root, mid, tip], r, 0.012, 9, power=1.3), color, k)


for i in (-1, 0, 1):
    n, h = neck_at[i], head_at[i]
    A(curve([(i * 1.0, 2.5, -0.35), n + [i * 0.12, 0.45, -0.05], h + [0, -0.35, -0.3], h + [0, 0.02, -0.1]], 1.02, 0.52, 10), FUR, 0.2)
    b.both(A, lambda m: curve([n + [m * 0.45, -0.3, 0.45], n + [i * 0.3 + m * 0.42, 0.7, 0.62], h + [m * 0.3, -0.3, 0.1]], 0.2, 0.12, 7), BELLY, 0.12)
    # mane: rows of swept locks down the back of each neck
    for row in range(5):
        u = row / 4
        c = n * (1 - u) + (h + [0, 0.3, -0.2]) * u
        for a in np.linspace(-1.75, 1.75, 7):
            r = 0.78 - u * 0.26
            root = c + np.array([np.sin(a) * r, 0.05 + np.cos(a) * 0.18, -0.12 - np.cos(a) * r * 0.75])
            l = (0.95 + rng.random() * 0.45) * (1 - 0.25 * abs(a) / 1.75)
            tip = root + np.array([np.sin(a) * 0.5 + (rng.random() - 0.5) * 0.25, 0.12 - 0.42 * l * (0.4 + 0.6 * u), -l * (0.45 + 0.55 * np.cos(a * 0.7))])
            tuft(root, tip, 0.21, TIP if (row + int(a * 3)) % 3 == 0 else MANE)
for j in range(9):  # ridge down the spine
    z = -0.7 - j * 0.38
    for x in (-0.45, 0, 0.45):
        s = 1.0 - j * 0.06
        tuft((x, 3.75 - j * 0.09 - abs(x) * 0.4, z), (x * 1.5, 4.25 * 1.0 - j * 0.13 - abs(x) * 0.5, z - 0.95 * s), 0.22 * s, TIP if (j + int(x * 3)) % 2 else MANE)
for row in range(5):  # chest ruff: overlapping locks that narrow to a point
    n = 7 - row
    for i in range(n):
        x = (i - (n - 1) / 2) * 0.36
        y, z = 3.25 - row * 0.36 - abs(x) * 0.1, 1.55 + 0.1 * np.sin(row) - x * x * 0.22
        l = 0.72 - abs(x) * 0.12
        A(curve([(x, y, z - 0.12), (x * 1.08, y - l * 0.5, z + 0.2), (x * 1.12, y - l, z + 0.17)], 0.25, 0.012, 8, power=1.4), (BELLY, "#7a3f62")[(i + row) % 2], 0.03)
b.both(A, lambda m: curve([(m * 2.3, 2.0, 0.1), (m * 2.65, 1.75, -0.7)], 0.24, 0.012, 6), MANE, 0.08)
b.both(A, lambda m: curve([(m * 1.9, 1.3, -3.2), (m * 2.1, 1.1, -3.9)], 0.2, 0.012, 6), MANE, 0.08)
segs = {"root": [((0, 2.5, 0.3), (0, 2.3, -3), 1.6), ((-2, 2.6, 0.4), (-2, 0.2, 1.4), 0.7), ((2, 2.6, 0.4), (2, 0.2, 1.4), 0.7), ((-1.7, 1.6, -2.9), (-1.8, 0.2, -2.6), 0.6), ((1.7, 1.6, -2.9), (1.8, 0.2, -2.6), 0.6), ((0.5, 3, -4.5), (3.3, 5, -4.6), 0.4)]}
for i in (-1, 0, 1):
    segs[f"neck{i + 1}"] = [(neck_at[i] + [0, 0.35, -0.1], head_at[i] + [0, -0.45, -0.35], 0.72)]
parts = [b.mesh("body", 21000, (segs, 5.0))]

for i in (-1, 0, 1):
    h = head_at[i]
    at = lambda x, y, z: h + np.array([x, y, z])
    s = Clay(h - [1.5, 1.05, 1.5], h + [1.5, 1.95, 2.15], 0.033)
    S = s.add
    S(ball(at(0, 0.12, 0), (0.6, 0.54, 0.74)), FUR, 0.1)
    s.both(S, lambda m: ball(at(m * 0.44, -0.04, 0.26), (0.3, 0.38, 0.46), (0, m * 0.2, 0)), FUR, 0.1)
    S(limb([at(0, 0.16, 0.45), at(0, 0.06, 1.0), at(0, 0.0, 1.62)], (0.46, 0.37, 0.27)), FUR, 0.12)
    s.both(S, lambda m: limb([at(m * 0.2, 0.0, 0.8), at(m * 0.17, -0.04, 1.6)], (0.24, 0.19)), FUR, 0.07)
    S(limb([at(0, 0.44, 0.5), at(0, 0.27, 1.5)], (0.13, 0.09)), FUR, 0.08)
    for j in range(4):  # snarl wrinkles
        s.both(S, lambda m: curve([at(0, 0.36 - j * 0.045, 0.86 + j * 0.15), at(m * 0.24, 0.3 - j * 0.04, 0.8 + j * 0.16), at(m * 0.36, 0.08, 0.74 + j * 0.18)], 0.05, 0.03, 6), FUR, 0.045)
    s.both(S, lambda m: curve([at(m * 0.07, 0.38, 0.92), at(m * 0.36, 0.52, 0.72), at(m * 0.66, 0.72, 0.28)], 0.13, 0.06, 7), DEEP, 0.05)
    s.both(s.cut, lambda m: ball(at(m * 0.37, 0.3, 0.72), (0.19, 0.12, 0.2), (0, m * 0.5, m * 0.42)), 0.04, "#12060f")
    s.both(S, lambda m: curve([at(m * 0.38, 0.45, -0.1), at(m * 0.62, 1.0, -0.22), at(m * 0.78, 1.62, -0.62)], 0.27, 0.015, 9, ((m * 0.35, 0, 1), 2.1)), FUR, 0.07)
    s.both(s.cut, lambda m: curve([at(m * 0.46, 0.66, 0.08), at(m * 0.66, 1.12, -0.06), at(m * 0.76, 1.45, -0.38)], 0.13, 0.01, 7, ((m * 0.35, 0, 1), 1.6)), 0.04, "#8a2440")
    for j in range(4):  # cheek fur
        s.both(S, lambda m: curve([at(m * 0.5, 0.18 - j * 0.17, 0.12), at(m * (0.78 - j * 0.03), 0.1 - j * 0.2, -0.25), at(m * (0.92 - j * 0.06), 0.12 - j * 0.24, -0.78 + j * 0.08)], 0.17, 0.012, 8, power=1.3), MANE if j % 2 else FUR, 0.05)
    for x in (-0.24, 0, 0.24):
        S(curve([at(x, 0.55, 0.05), at(x * 1.5, 0.92, -0.35), at(x * 1.9, 0.98, -0.95)], 0.17, 0.012, 8, power=1.3), TIP if x == 0 else MANE, 0.05)
    # open mouth: a flat, dark roof
    s.cut(block(at(0, -0.62, 1.2), (0.8, 0.46, 0.95), (0.03, 0, 0), 0.03), 0.03, GUM)
    S(ball(at(0, 0.12, 1.84), (0.21, 0.15, 0.15)), "#160812", 0.03)
    s.both(s.cut, lambda m: ball(at(m * 0.1, 0.1, 1.97), (0.055, 0.045, 0.07)), 0.02, "#050206")
    parts.append(s.mesh(f"skull{i}", 9000, f"head{i + 1}", relax=1))

    j0 = jaw_at[i]
    jt = lambda x, y, z: j0 + np.array([x, y, z])
    w = Clay(j0 - [0.7, 0.85, 0.6], j0 + [0.7, 0.4, 1.6], 0.033)
    W = w.add
    W(limb([jt(0, -0.14, -0.15), jt(0, -0.16, 0.5), jt(0, -0.13, 1.2)], (0.38, 0.3, 0.2)), FUR, 0.06)
    w.both(W, lambda m: limb([jt(m * 0.26, -0.08, 0.0), jt(m * 0.15, -0.06, 1.15)], (0.16, 0.13)), FUR, 0.05)
    w.cut(block(jt(0, 0.3, 0.7), (0.7, 0.28, 1.4), None, 0.02), 0.03, GUM)
    W(ball(jt(0, 0.0, 0.55), (0.15, 0.07, 0.55), (-0.08, 0, 0)), "#c2364e", 0.02)
    for x, z in ((0, 1.0), (-0.16, 0.7), (0.16, 0.7), (0, 0.45)):
        W(curve([jt(x, -0.25, z), jt(x * 1.3, -0.62, z - 0.12)], 0.13, 0.012, 6), MANE if x == 0 else FUR, 0.04)
    parts.append(w.mesh(f"jaw{i}", 3000, f"jaw{i + 1}", relax=1))

    t = Clay(h - [0.7, 0.75, 0.0], h + [0.7, 0.3, 2.0], 0.024)
    for x, z, l, r in ((0.23, 1.6, 0.42, 0.075), (0.1, 1.76, 0.17, 0.045), (0.29, 1.34, 0.2, 0.055), (0.32, 1.1, 0.24, 0.06), (0.34, 0.86, 0.2, 0.055)):
        t.both(t.add, lambda m: curve([at(m * x, -0.1, z), at(m * x, -0.1 - l * 0.6, z + 0.03), at(m * x * 0.95, -0.12 - l, z - 0.03)], r, 0.008, 6), IVORY, 0.012)
    parts.append(t.mesh(f"fangs{i}", 1300, f"head{i + 1}", relax=0, cavity=0.3))
    t = Clay(j0 - [0.6, 0.2, 0.1], j0 + [0.6, 0.55, 1.5], 0.024)
    for x, z, l, r in ((0.17, 1.12, 0.36, 0.065), (0.24, 0.86, 0.17, 0.05), (0.27, 0.62, 0.2, 0.055), (0.29, 0.38, 0.17, 0.05)):
        t.both(t.add, lambda m: curve([jt(m * x, -0.04, z), jt(m * x, 0.02 + l * 0.6, z + 0.03), jt(m * x, 0.02 + l, z - 0.02)], r, 0.008, 6), IVORY, 0.012)
    parts.append(t.mesh(f"teeth{i}", 900, f"jaw{i + 1}", relax=0, cavity=0.3))

    # collar: a flared gold band with studs and a hanging seal
    n = neck_at[i]
    c = n + np.array([i * 0.2, 0.62, 0.05])
    lean = (0.42, 0, i * -0.18)
    m3 = euler(*lean)
    g = Clay(c - [1.5, 1.0, 1.5], c + [1.5, 1.0, 1.5], 0.036)
    G = g.add
    G(ring(c, 0.93, 0.07, lean, (1, 0.95), 2.6), GOLD, 0.02)
    for y in (-0.17, 0.17):
        G(ring(c + m3 @ [0, y, 0], 0.97, 0.055, lean, (1, 0.95)), DARK, 0.02)
    for a in np.linspace(0, 2 * np.pi, 10, endpoint=False):
        o = np.array([np.sin(a), 0, np.cos(a) * 0.95])
        G(limb([c + m3 @ (o * 0.95), c + m3 @ (o * 1.36 + [0, 0.05, 0])], (0.13, 0.012)), GOLD, 0.02)
    G(ball(c + m3 @ [0, -0.3, 1.02], (0.24, 0.24, 0.07), lean), GOLD, 0.02)
    G(ball(c + m3 @ [0, -0.3, 1.08], (0.1, 0.1, 0.06), lean), TIP, 0.01)
    parts.append(g.mesh(f"collar{i}", 4200, f"neck{i + 1}", relax=0, cavity=0.6))

g = Clay((-3.0, 0.0, -3.0), (3.0, 1.35, 2.9), 0.036)
for m in (-1, 1):
    G = g.add
    G(ring((m * 2.0, 0.95, 0.92), 0.55, 0.06, (0.35, 0, 0), (1, 1), 2.6), GOLD, 0.02)
    for a in np.linspace(0, 2 * np.pi, 7, endpoint=False):
        G(ball((m * 2.0 + np.sin(a) * 0.62, 0.95 - np.cos(a) * 0.2, 0.92 + np.cos(a) * 0.58), 0.075), DARK, 0.015)
    for z, x, s in ((1.62, 1.95, 1.0), (-2.4, 1.85, 0.82)):
        for t in (-0.45, -0.15, 0.15, 0.45):
            z0 = z + (0.86 - abs(t) * 0.35) * s
            G(curve([(m * x + t * s, 0.3, z0), (m * x + t * s, 0.3, z0 + 0.24 * s), (m * x + t * s, 0.04, z0 + 0.36 * s)], 0.1 * s, 0.01, 7), IVORY, 0.012)
parts.append(g.mesh("claws", 5000, "root", relax=0, cavity=0.4))
rig("Hound", bones, parts, raw("hound"))
