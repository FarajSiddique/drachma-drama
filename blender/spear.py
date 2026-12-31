"""The spear hero. Joint positions and names match the `Hero` class in src/client/scene/hero.ts."""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import importlib

import numpy as np
import sculpt

importlib.reload(sculpt)
from sculpt import *

GOLD, DARK, SHINE = "#f4b63c", "#8c4a16", "#ffdc7a"
RED, WINE, NIGHT, CLOTH = "#e8283c", "#8a1a30", "#150a16", "#4b2c48"
SKIN, LEATHER, IRON = "#dc9468", "#4a2634", "#ffe2a8"
clear()
J = {
    "hips": ((0, 1.02, 0), None),
    "chest": ((0, 1.12, 0), "hips"),
    "head": ((0, 1.74, 0.02), "chest"),
    "armL": ((0.27, 1.57, 0), "chest"),
    "armR": ((-0.27, 1.57, 0), "chest"),
    "foreL": ((0.27, 1.25, 0), "armL"),
    "foreR": ((-0.27, 1.25, 0), "armR"),
    "legL": ((0.12, 0.98, 0), "hips"),
    "legR": ((-0.12, 0.98, 0), "hips"),
    "shinL": ((0.12, 0.52, 0), "legL"),
    "shinR": ((-0.12, 0.52, 0), "legR"),
    "cape": ((0, 1.59, -0.13), "chest"),
    "cape2": ((0, 1.07, -0.18), "cape"),
}
parts = []

# ---- torso: wine cuirass over dark cloth, gold trim and harness
b = Kit((-0.42, 0.9, -0.3), (0.42, 1.86, 0.34), 0.0115)
A = b.add
A(ball((0, 1.45, -0.005), (0.232, 0.2, 0.155)), CLOTH, 0.05)
A(ball((0, 1.2, 0), (0.168, 0.2, 0.122)), CLOTH, 0.09)
A(ball((0, 1.02, 0), (0.185, 0.12, 0.135)), CLOTH, 0.06)
b.both(A, lambda m: limb([(m * 0.05, 1.63, -0.02), (m * 0.25, 1.57, -0.005)], (0.075, 0.075)), CLOTH, 0.05)
A(limb([(0, 1.55, 0), (0, 1.78, 0.025)], (0.085, 0.07)), SKIN, 0.03)
b.both(A, lambda m: ball((m * 0.098, 1.475, 0.098), (0.118, 0.092, 0.068), (0.12, m * 0.25, m * 0.12)), WINE, 0.022)
for j, (y, w) in enumerate(((1.345, 0.062), (1.262, 0.06), (1.18, 0.054))):
    b.both(A, lambda m: ball((m * 0.052, y, 0.112 - j * 0.004), (w, 0.044, 0.036)), WINE, 0.016)
b.both(A, lambda m: ball((m * 0.15, 1.27, 0.045), (0.05, 0.13, 0.075), (0, 0, m * -0.15)), WINE, 0.03)
b.both(A, lambda m: ball((m * 0.1, 1.47, -0.115), (0.11, 0.13, 0.05)), WINE, 0.03)
A(ring((0, 1.61, 0.012), 0.125, 0.02, (0.22, 0, 0), (1.2, 1), 1.5), GOLD, 0.01)
b.both(A, lambda m: curve([(m * 0.13, 1.6, 0.085), (m * 0.06, 1.5, 0.172), (0, 1.41, 0.182)], 0.019, 0.019, 9), GOLD, 0.008)
b.both(A, lambda m: curve([(0, 1.41, 0.18), (m * 0.13, 1.36, 0.14), (m * 0.215, 1.36, 0.02), (m * 0.17, 1.38, -0.12), (0, 1.4, -0.165)], 0.018, 0.018, 12), GOLD, 0.008)
A(ball((0, 1.415, 0.19), (0.058, 0.058, 0.026)), GOLD, 0.008)
A(ball((0, 1.415, 0.215), (0.03, 0.03, 0.018)), RED, 0.004)
parts.extend(b.mesh("torso", 4600, ({"chest": [((0, 1.22, 0), (0, 1.6, 0), 0.1)], "hips": [((0, 1.0, 0), (0, 1.06, 0), 0.1)]}, 16.0), relax=1))

# ---- belt and a double row of leather strips that follow the thighs
b = Kit((-0.42, 0.52, -0.38), (0.42, 1.16, 0.4), 0.0115)
A = b.add
for row, (n, r0, r1, y0, y1) in enumerate(((11, 0.15, 0.225, 1.03, 0.68), (11, 0.176, 0.245, 1.04, 0.86))):
    for i in range(n):
        a = (i + row * 0.5) / n * 2 * np.pi
        o = np.array([np.sin(a), 0, np.cos(a) * 0.86])
        top, end = o * r0 + [0, y0, 0], o * r1 + [0, y1, 0]
        c = (RED if i % 2 else WINE) if row == 0 else (WINE if i % 2 else RED)
        A(limb([top, end], (0.034, 0.05), (o, 3.2)), c, 0.004)
        A(limb([end + [0, -0.012, 0], end + [0, -0.05, 0]], (0.044, 0.02), (o, 2.3)), GOLD, 0.004)
A(ring((0, 1.05, 0), 0.178, 0.022, None, (1, 0.8), 2.0), GOLD, 0.006)
for y in (1.012, 1.088):
    A(ring((0, y, 0), 0.186, 0.012, None, (1, 0.8)), DARK, 0.004)
A(ball((0, 1.05, 0.158), (0.062, 0.062, 0.026)), GOLD, 0.006)
b.cut(ball((0, 1.05, 0.186), (0.036, 0.036, 0.016)), 0.006, WINE)
parts.extend(
    b.mesh("skirt", 4600, ({"hips": [((-0.12, 1.05, 0), (0.12, 1.05, 0), 0.1)], "legL": [((0.13, 0.86, 0), (0.13, 0.6, 0), 0.08)], "legR": [((-0.13, 0.86, 0), (-0.13, 0.6, 0), 0.08)]}, 9.0), relax=0)
)

for m, side in ((1, "L"), (-1, "R")):
    # ---- arm: muscle, gold bracer, closed fist
    x = m * 0.27
    b = Kit((x - 0.18, 0.78, -0.17), (x + 0.18, 1.74, 0.2), 0.0105)
    A = b.add
    A(ball((x + m * 0.005, 1.55, 0), (0.092, 0.105, 0.096)), SKIN, 0.03)
    A(limb([(x, 1.52, 0), (x, 1.27, 0)], (0.08, 0.06)), SKIN, 0.03)
    A(ball((x, 1.41, 0.032), (0.062, 0.095, 0.058)), SKIN, 0.03)
    A(ball((x, 1.42, -0.034), (0.056, 0.1, 0.05)), SKIN, 0.03)
    A(limb([(x, 1.26, 0), (x + m * 0.004, 1.17, 0.006), (x, 0.98, 0.01)], (0.06, 0.074, 0.05)), SKIN, 0.03)
    A(ring((x, 1.4, 0), 0.072, 0.014, None, (1, 1.1), 1.2), GOLD, 0.006)
    A(limb([(x, 1.165, 0.006), (x, 1.0, 0.01)], (0.083, 0.066)), GOLD, 0.006)
    A(ring((x, 0.995, 0.01), 0.066, 0.014), DARK, 0.005)
    A(curve([(x + m * 0.03, 1.16, 0.09), (x + m * 0.05, 1.08, 0.075), (x + m * 0.02, 1.01, 0.08)], 0.016, 0.01, 6), RED, 0.004)
    A(ball((x, 0.915, 0.02), (0.058, 0.068, 0.062)), SKIN, 0.02)
    for j in range(4):
        A(limb([(x + m * 0.045, 0.95 - j * 0.029, 0.045), (x + m * 0.005, 0.95 - j * 0.029, 0.085), (x - m * 0.045, 0.95 - j * 0.029, 0.06)], (0.019, 0.021, 0.017)), SKIN, 0.007)
    A(limb([(x - m * 0.045, 0.95, 0.03), (x - m * 0.03, 0.965, 0.085)], (0.024, 0.018)), SKIN, 0.01)
    bend = ({f"arm{side}": [((x, 1.6, 0), (x, 1.3, 0), 0.07)], f"fore{side}": [((x, 1.2, 0), (x, 0.88, 0), 0.07)]}, 30.0)
    parts.extend(b.mesh(f"arm{side}", 2700, bend, relax=1))
    # layered shoulder plates
    c = np.array([x + m * 0.035, 1.565, 0.0])
    for j, (dy, dx, r, col) in enumerate(((-0.075, 0.02, 0.15, WINE), (-0.03, 0.01, 0.158, RED), (0.02, 0, 0.16, GOLD))):
        q = c + [m * dx, dy, 0]
        b = Kit(c - [0.26, 0.26, 0.24], c + [0.26, 0.26, 0.24], 0.0105)
        b.add(ball(q, (r, r * 0.78, r), (0, 0, m * -0.3)), col)
        b.cut(block(q + np.array([-m * 0.05, -0.16, 0]), (0.3, 0.14, 0.3), (0, 0, m * -0.3), 0.01), 0.006)
        b.add(ring(q + [m * 0.005, -0.012, 0], r * 0.985, 0.013, (0, 0, m * -0.3)), GOLD if j < 2 else SHINE)
        if j == 2:
            b.add(curve([c + [-m * 0.09, 0.115, 0], c + [m * 0.03, 0.15, 0], c + [m * 0.13, 0.07, 0]], 0.022, 0.014, 7), SHINE)
            b.add(ball(c + [m * 0.09, 0.115, 0.0], 0.028), RED)
        parts.extend(b.mesh(f"pauldron{side}{j}", 900 if j == 2 else 600, f"arm{side}", relax=0))
    # ---- leg: dark cloth, winged gold greave, sandal
    x = m * 0.12
    b = Kit((x - 0.16, -0.05, -0.2), (x + 0.16, 1.08, 0.27), 0.0115)
    A = b.add
    A(limb([(x, 0.96, 0), (x, 0.75, 0.012), (x, 0.52, 0.004)], (0.115, 0.104, 0.076)), CLOTH, 0.03)
    A(limb([(x, 0.5, 0), (x, 0.36, -0.014), (x, 0.09, 0)], (0.074, 0.08, 0.044)), SKIN, 0.03)
    A(limb([(x, 0.465, 0.012), (x, 0.34, 0.014), (x, 0.15, 0.012)], (0.084, 0.082, 0.06)), GOLD, 0.008)
    A(ball((x, 0.525, 0.062), (0.066, 0.075, 0.044)), GOLD, 0.012)
    A(ball((x, 0.53, 0.105), (0.026, 0.032, 0.016)), RED, 0.004)
    A(limb([(x, 0.47, 0.095), (x, 0.3, 0.1), (x, 0.16, 0.072)], (0.014, 0.02, 0.01)), SHINE, 0.02)
    A(ring((x, 0.445, 0.008), 0.086, 0.014, (0.2, 0, 0)), DARK, 0.005)
    A(curve([(x + m * 0.07, 0.42, 0.0), (x + m * 0.11, 0.5, -0.045), (x + m * 0.115, 0.6, -0.1)], 0.03, 0.006, 7, ((1, 0, 0), 1.8)), GOLD, 0.008)
    A(limb([(x, 0.05, -0.045), (x, 0.045, 0.06), (x + m * 0.012, 0.028, 0.16)], (0.052, 0.056, 0.044)), SKIN, 0.03)
    A(limb([(x, 0.0, -0.055), (x, 0.0, 0.06), (x + m * 0.012, 0.0, 0.175)], (0.06, 0.063, 0.056), ((0, 1, 0), 2.6)), LEATHER, 0.005)
    for z, y in ((0.0, 0.055), (0.065, 0.05), (0.12, 0.036)):
        A(ring((x, y - 0.012, z), 0.06, 0.013, (np.pi / 2, 0, 0), (1, 1), 1.6), LEATHER, 0.005)
    bend = ({f"leg{side}": [((x, 0.95, 0), (x, 0.6, 0), 0.08)], f"shin{side}": [((x, 0.45, 0), (x, 0.05, 0), 0.08), ((x, 0.03, 0), (x, 0.03, 0.15), 0.05)]}, 30.0)
    parts.extend(b.mesh(f"leg{side}", 3000, bend, relax=1))

# ---- head: Corinthian helm with a dark slit, tall crimson crest
b = Kit((-0.33, 1.6, -0.62), (0.33, 2.52, 0.4), 0.0105)
A = b.add
A(ball((0, 1.945, -0.012), (0.212, 0.25, 0.246)), GOLD, 0.02)
A(limb([(0, 1.95, 0.0), (0, 1.8, 0.0)], (0.2, 0.182)), GOLD, 0.05)
b.both(A, lambda m: limb([(m * 0.12, 1.86, 0.12), (m * 0.085, 1.68, 0.165)], (0.09, 0.05)), GOLD, 0.03)
A(ring((0, 1.755, -0.03), 0.19, 0.022, (-0.2, 0, 0), (1, 1.1)), DARK, 0.03)
b.cut(block((0, 1.62, -0.05), (0.13, 0.12, 0.19), None, 0.05), 0.02, NIGHT)
b.cut(block((0, 1.735, 0.19), (0.045, 0.135, 0.13), None, 0.012), 0.01, NIGHT)
b.both(b.cut, lambda m: ball((m * 0.085, 1.915, 0.232), (0.07, 0.042, 0.095), (0, m * 0.35, m * 0.32)), 0.008, NIGHT)
b.both(A, lambda m: curve([(m * 0.014, 1.905, 0.255), (m * 0.075, 1.966, 0.236), (m * 0.165, 1.99, 0.155), (m * 0.205, 1.96, 0.05)], 0.021, 0.012, 10), SHINE, 0.01)
b.both(A, lambda m: curve([(m * 0.165, 1.93, 0.15), (m * 0.105, 1.86, 0.208), (m * 0.062, 1.845, 0.232), (m * 0.058, 1.66, 0.22)], 0.013, 0.013, 12), SHINE, 0.006)
A(limb([(0, 2.0, 0.24), (0, 1.9, 0.262), (0, 1.845, 0.262)], (0.02, 0.026, 0.016)), SHINE, 0.012)
b.both(A, lambda m: curve([(m * 0.15, 2.03, 0.09), (m * 0.19, 2.03, -0.04), (m * 0.13, 2.1, -0.09), (m * 0.13, 2.02, -0.12)], 0.016, 0.006, 10), DARK, 0.006)
arc = [(0, 1.945 + np.cos(a) * 0.262, -0.012 + np.sin(a) * 0.262) for a in np.linspace(0.95, -2.0, 10)]
A(limb(arc, [0.03] * 10), DARK, 0.008)
parts.extend(b.mesh("helm", 6000, "head", relax=1))
b = Clay((-0.14, 1.55, -0.95), (0.14, 2.72, 0.5), 0.0125)
A = b.add
hot = lambda c0, c1, r0, r1: (lambda p: rgb(c0) + (rgb(c1) - rgb(c0)) * smooth(r0, r1, np.hypot(p[..., 1] - 1.945, p[..., 2] + 0.012))[..., None])
paint = hot("#8a1026", "#ff4436", 0.27, 0.5)
A(limb([(0, 1.945 + np.cos(a) * 0.33, -0.012 + np.sin(a) * 0.33) for a in np.linspace(0.9, -1.95, 12)], [0.05] + [0.075] * 10 + [0.05], ((1, 0, 0), 1.6)), paint, 0.02)
for i, a in enumerate(np.linspace(0.95, -2.05, 15)):
    u = i / 14
    d, t = np.array([0, np.cos(a), np.sin(a)]), np.array([0, np.sin(a), -np.cos(a)])
    base = np.array([0, 1.945, -0.012]) + d * 0.3
    l = 0.16 + 0.12 * np.sin(np.pi * min(1, u * 1.25)) + (0.16 * max(0, u - 0.7) / 0.3)
    A(curve([base, base + d * l * 0.6 + t * 0.03, base + d * l + t * (0.1 + 0.1 * u)], 0.074, 0.008, 8, ((1, 0, 0), 1.7), 1.3), paint, 0.014)
parts.append(b.mesh("crest", 2600, "head", relax=0))

# ---- cape: one folded sheet hung from two clasps, split hem
b = Clay((-0.56, 0.42, -0.62), (0.56, 1.72, 0.1), 0.0125)


def cloth(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    t = np.clip((1.63 - y) / 1.08, 0, 1)
    w = 0.235 + 0.19 * t**0.8
    s = x / w
    mid = -0.135 - 0.15 * t - 0.03 * np.sin(t * 5) + (0.11 + 0.05 * t) * s**2
    fold = (0.012 + 0.034 * t) * np.cos(s * 9.4 + 0.6 * np.sin(t * 4))
    hem = 0.56 + 0.05 * np.abs(np.sin(s * 7.5)) + 0.07 * s**2
    d = np.abs(z - mid - fold) * 0.72 - 0.015
    return np.maximum(np.maximum(d, np.abs(x) - w), np.maximum(hem - y, y - 1.635))


def dye(p):
    t = np.clip((1.63 - p[..., 1]) / 1.08, 0, 1)
    c = rgb(RED) + (rgb("#7a1430") - rgb(RED)) * smooth(0.25, 1.0, t)[..., None]
    trim = smooth(0.93, 0.95, t)[..., None]
    return c * (1 - trim) + rgb(GOLD) * trim


b.add(custom(cloth, (-0.5, 0.5, -0.55), (0.5, 1.66, 0.05)), dye, 0.004)
b.both(b.add, lambda m: ball((m * 0.2, 1.62, -0.06), (0.045, 0.045, 0.03)), GOLD, 0.01)
hang = ({"cape": [((-0.2, 1.6, -0.14), (0.2, 1.6, -0.14), 0.05), ((0, 1.6, -0.14), (0, 1.2, -0.2), 0.25)], "cape2": [((-0.25, 0.85, -0.28), (0.25, 0.85, -0.28), 0.2), ((0, 1.0, -0.28), (0, 0.6, -0.3), 0.25)]}, 12.0)
parts.append(b.mesh("cape", 3800, hang, relax=1))

# ---- spear, sculpted upright around the grip
b = Kit((-0.14, -1.0, -0.12), (0.14, 1.75, 0.12), 0.0105)
A = b.add
A(limb([(0, -0.82, 0), (0, 1.2, 0)], (0.024, 0.024)), LEATHER, 0.004)
for y in np.linspace(-0.13, 0.13, 7):
    A(ring((0, y, 0), 0.024, 0.0125, (0.25, 0, 0)), WINE, 0.004)
A(limb([(0, -0.78, 0), (0, -0.84, 0), (0, -0.96, 0)], (0.034, 0.034, 0.006)), GOLD, 0.006)
A(limb([(0, 1.08, 0), (0, 1.2, 0)], (0.03, 0.044)), GOLD, 0.006)
for y in (1.08, 1.14, 1.2):
    A(ring((0, y, 0), 0.036, 0.014), DARK, 0.004)
b.both(A, lambda m: curve([(m * 0.03, 1.17, 0), (m * 0.09, 1.19, 0), (m * 0.115, 1.27, 0)], 0.022, 0.006, 7), GOLD, 0.006)
A(limb([(0, 1.2, 0), (0, 1.33, 0), (0, 1.7, 0)], (0.034, 0.094, 0.005), ((0, 0, 1), 3.4)), IRON, 0.008)
A(limb([(0, 1.2, 0), (0, 1.6, 0)], (0.022, 0.008)), RED, 0.008)
parts.extend(b.mesh("spear", 1900, "foreR", relax=0, cavity=0.4, place=(euler(), (-0.27, 0.91, 0.03))))

# ---- shield, sculpted facing forward around the forearm strap
b = Kit((-0.42, -0.42, -0.16), (0.42, 0.42, 0.2), 0.0115)
A = b.add
face = ball((0, 0, -0.3), (0.52, 0.52, 0.4))
A(custom(lambda p: np.maximum(np.maximum(face[0](p), -face[0](p) - 0.035), np.hypot(p[..., 0], p[..., 1]) - 0.325), (-0.34, -0.34, -0.1), (0.34, 0.34, 0.12)), WINE, 0.004)
up = (np.pi / 2, 0, 0)
A(ring((0, 0, 0.012), 0.325, 0.032, up), GOLD, 0.006)
A(ring((0, 0, 0.052), 0.235, 0.012, up), GOLD, 0.005)
dome = lambda r: 0.4 * np.sqrt(max(0.0, 1 - (r / 0.52) ** 2)) - 0.3
for i in range(24):
    a = i / 24 * 2 * np.pi
    A(ball((np.sin(a) * 0.282, np.cos(a) * 0.282, dome(0.282) + 0.006), 0.014), SHINE, 0.003)
for i in range(8):
    a, l = i / 8 * 2 * np.pi, 0.215 if i % 2 == 0 else 0.15
    d = np.array([np.sin(a), np.cos(a), 0])
    A(limb([d * 0.05 + [0, 0, dome(0.05) + 0.012], d * l + [0, 0, dome(l) + 0.004]], (0.04 if i % 2 == 0 else 0.028, 0.005)), GOLD if i % 2 == 0 else RED, 0.004)
A(ball((0, 0, 0.105), (0.074, 0.074, 0.045)), GOLD, 0.006)
A(ball((0, 0, 0.145), (0.034, 0.034, 0.02)), RED, 0.004)
parts.extend(b.mesh("shield", 5000, "foreL", relax=0, cavity=0.5, place=(euler(0, np.pi / 2 - 0.25, 0), (0.36, 1.05, 0.04))))

rig("Spear", J, parts, raw("spear"))
