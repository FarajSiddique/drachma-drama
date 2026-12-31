"""Rocks and stone spikes. Slots: A stone."""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import numpy as np
from sculpt import *

clear()
S = {"bind": "", "relax": 0}
TAU = 2 * np.pi

for k in (1, 2, 3):
    b = Kit((-1.1, -1.1, -1.1), (1.1, 1.1, 1.1), 0.06)
    b.add(chunk((0, 0, 0), 1.0, k * 11, 18, 0.6), "A")
    b.add(chunk((0.45 * (-1) ** k, -0.35, 0.4), 0.62, k * 11 + 5, 14, 0.6), "A", 0.02)
    b.cut(curve([(-0.9, 0.5, 0.5), (-0.1, 0.2, 0.95), (0.3, -0.6, 0.9)], 0.07, 0.02, 7), 0.04)
    keep(f"rock{k}", b.mesh("r", 380, **S))

for k in (1, 2):  # tall crystals of stone, tip up
    b = Kit((-1.5, -0.1, -1.5), (1.5, 6.3, 1.5), 0.085)
    g = np.random.default_rng(k)
    for x, z, h, r in ((0, 0, 6.0, 1.0), (0.62, 0.35, 3.7, 0.6), (-0.6, 0.3, 2.9, 0.62), (0.05, -0.65, 4.4, 0.6)):
        n = 6
        a0 = g.random() * TAU
        lean = (g.random(2) - 0.5) * 0.5

        def shard(p, x=x, z=z, h=h, r=r, a0=a0, lean=lean):
            t = np.clip(p[..., 1] / h, 0, 1)
            u, w = p[..., 0] - x - lean[0] * t, p[..., 2] - z - lean[1] * t
            side = np.max([u * np.sin(a0 + i / n * TAU) + w * np.cos(a0 + i / n * TAU) for i in range(n)], 0)
            return np.maximum((side - r * (1 - t) ** 0.8 * (0.9 + 0.1 * np.sign(np.sin(p[..., 1] * 2.1 + a0)))) * 0.85, np.maximum(-p[..., 1], p[..., 1] - h))

        b.add(custom(shard, (-1.5, 0, -1.5), (1.5, h, 1.5)), "A", 0.03)
    keep(f"spike{k}", b.mesh("s", 420, **S))


save(raw("land"))
