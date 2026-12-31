"""Volume sculpting for Blender. Shapes are blended as distance fields, meshed with OpenVDB, painted, rigged, exported.

Coordinates match the game: x right, y up, z forward. Blender's z-up space only appears in `to_blender`.
"""
import os

import bmesh
import bpy
import numpy as np
import openvdb as vdb

F = np.float32
RAW = os.path.join(os.path.dirname(os.path.abspath(__file__)), "raw")


def rgb(h):
    c = np.array([int(h[i : i + 2], 16) / 255 for i in (1, 3, 5)], F)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4).astype(F)


def to_blender(v):
    v = np.asarray(v, F).reshape(-1, 3)
    return np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1)


def euler(rx=0.0, ry=0.0, rz=0.0):
    cx, sx, cy, sy, cz, sz = np.cos(rx), np.sin(rx), np.cos(ry), np.sin(ry), np.cos(rz), np.sin(rz)
    x = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    y = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    z = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return (y @ x @ z).astype(F)


# ---- shapes: each returns (distance function, low corner, high corner)
def ball(c, r, rot=None):
    c, r = np.array(c, F), np.array(r if np.ndim(r) else [r] * 3, F)
    m = euler(*rot) if rot else np.eye(3, dtype=F)
    reach = float(r.max())

    def d(p):
        q = (p - c) @ m
        a = np.linalg.norm(q / r, axis=-1)
        b = np.linalg.norm(q / (r * r), axis=-1)
        return a * (a - 1) / np.maximum(b, 1e-6)

    return d, c - reach, c + reach


def limb(pts, radii, flat=None):
    """Tapered tube through points. `flat` = (direction, factor) thins it along a direction."""
    pts = np.array(pts, F)
    radii = np.array(radii, F)
    n = None if flat is None else np.array(flat[0], F) / np.linalg.norm(flat[0])

    def d(p):
        out = np.full(p.shape[:-1], 1e3, F)
        for a, b, r0, r1 in zip(pts[:-1], pts[1:], radii[:-1], radii[1:]):
            q, ba = p - a, b - a
            t = np.clip((q @ ba) / (ba @ ba), 0, 1)
            w = q - t[..., None] * ba
            if n is not None:
                w = w + (w @ n)[..., None] * n * (flat[1] - 1)
            out = np.minimum(out, np.linalg.norm(w, axis=-1) - (r0 + (r1 - r0) * t))
        return out

    r = radii.max()
    return d, pts.min(0) - r, pts.max(0) + r


def curve(pts, r0, r1, n=9, flat=None, power=1.0):
    """Smooth tapered curve (Catmull-Rom) through a few points."""
    p = np.array(pts, F)
    e = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    for u in np.linspace(0, len(p) - 1 - 1e-4, n):
        i, t = int(u), u - int(u)
        a, b, c, d = e[i : i + 4]
        out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t**3))
    k = np.linspace(0, 1, n) ** power
    return limb(out, r0 + (r1 - r0) * k, flat)


def block(c, half, rot=None, soft=0.02):
    c, h = np.array(c, F), np.array(half, F) - soft
    m = euler(*rot) if rot else np.eye(3, dtype=F)
    reach = float(np.linalg.norm(half))

    def d(p):
        q = np.abs((p - c) @ m) - h
        return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - soft

    return d, c - reach, c + reach


def ring(c, major, minor, rot=None, squash=(1, 1), tall=1.0):
    """Torus lying flat. `squash` scales x and z, `tall` stretches the band upward."""
    c = np.array(c, F)
    m = euler(*rot) if rot else np.eye(3, dtype=F)
    reach = (major + minor * max(1, tall)) * max(squash)

    def d(p):
        q = (p - c) @ m
        r = np.hypot(q[..., 0] / squash[0], q[..., 2] / squash[1]) - major
        return np.hypot(r, q[..., 1] / tall) - minor

    return d, c - reach, c + reach


def custom(fn, lo, hi):
    return fn, np.array(lo, F), np.array(hi, F)


def noise(p, seed=0):
    """Smooth value noise in 0..1."""
    i = np.floor(p)
    f = (p - i).astype(F)
    f = f * f * (3 - 2 * f)
    out = 0
    for x in (0, 1):
        for y in (0, 1):
            for z in (0, 1):
                n = np.sin((i[..., 0] + x) * 127.1 + (i[..., 1] + y) * 311.7 + (i[..., 2] + z) * 74.7 + seed * 19.19) * 43758.5453
                w = np.abs(1 - x - f[..., 0]) * np.abs(1 - y - f[..., 1]) * np.abs(1 - z - f[..., 2])
                out = out + w * (n - np.floor(n))
    return out.astype(F)


def _polygon(u, v, pts):
    """Signed distance from (u, v) to a closed outline."""
    pts = np.array(pts, F)
    d = np.full(u.shape, 1e9, F)
    s = np.ones(u.shape, F)
    for a, b in zip(pts, np.roll(pts, 1, 0)):
        e = b - a
        wu, wv = u - a[0], v - a[1]
        t = np.clip((wu * e[0] + wv * e[1]) / max(1e-9, float(e @ e)), 0, 1)
        d = np.minimum(d, (wu - e[0] * t) ** 2 + (wv - e[1] * t) ** 2)
        c1, c2, c3 = v >= a[1], v < b[1], e[0] * wv > e[1] * wu
        s = np.where((c1 & c2 & c3) | (~c1 & ~c2 & ~c3), -s, s)
    return s * np.sqrt(d)


def lathe(profile, c=(0, 0, 0), rot=None, soft=0.0, squash=(1, 1)):
    """Spin a closed (radius, height) outline around the upright axis."""
    c = np.array(c, F)
    m = euler(*rot) if rot else np.eye(3, dtype=F)
    q = np.array(profile, F)
    reach = float(np.hypot(q[:, 0].max() * max(squash), np.abs(q[:, 1]).max()))

    def d(p):
        w = (p - c) @ m
        return _polygon(np.hypot(w[..., 0] / squash[0], w[..., 2] / squash[1]), w[..., 1], q) * min(1, *squash) - soft

    return d, c - reach, c + reach


def prism(outline, depth, c=(0, 0, 0), rot=None, soft=0.0):
    """Push a closed (x, y) outline through `depth` on each side."""
    c = np.array(c, F)
    m = euler(*rot) if rot else np.eye(3, dtype=F)
    q = np.array(outline, F)
    reach = float(np.sqrt((q**2).sum(1).max() + depth**2))

    def d(p):
        w = (p - c) @ m
        return np.maximum(_polygon(w[..., 0], w[..., 1], q), np.abs(w[..., 2]) - depth + soft) - soft

    return d, c - reach, c + reach


def chunk(c, r, seed, n=16, low=0.72):
    """Chiselled boulder: a solid cut by random planes."""
    c, r = np.array(c, F), np.array(r if np.ndim(r) else [r] * 3, F)
    g = np.random.default_rng(seed)
    v = g.normal(size=(n, 3)).astype(F)
    v /= np.linalg.norm(v, axis=1, keepdims=True)
    off = (low + g.random(n) * (1 - low)).astype(F)

    def d(p):
        q = (p - c) / r
        out = np.linalg.norm(q, axis=-1) - 1
        for a, o in zip(v, off):
            out = np.maximum(out, q @ a - o)
        return out * float(r.min())

    return d, c - r, c + r


def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


SLOTS = ("A", "B", "C", "D")


class Clay:
    """One blended volume with its own color. Mesh several and join them for crisp material edges."""

    def __init__(self, lo, hi, voxel):
        self.lo, self.h = np.array(lo, F), voxel
        n = np.ceil((np.array(hi) - lo) / voxel).astype(int) + 1
        ax = [self.lo[i] + np.arange(n[i], dtype=F) * voxel for i in range(3)]
        self.p = np.stack(np.meshgrid(*ax, indexing="ij"), -1)
        self.d = np.full(n, 4 * voxel, F)
        self.c = np.zeros((*n, 3), F)

    def _box(self, lo, hi, pad):
        a = np.maximum(np.floor((lo - pad - self.lo) / self.h).astype(int), 0)
        b = np.minimum(np.ceil((hi + pad - self.lo) / self.h).astype(int) + 1, self.d.shape)
        return tuple(slice(x, max(x, y)) for x, y in zip(a, b))

    def add(self, shape, color, k=0.05):
        fn, lo, hi = shape
        s = self._box(lo, hi, k + 5 * self.h)
        if min(x.stop - x.start for x in s) <= 0:
            return self
        n = fn(self.p[s])
        d = self.d[s]
        t = np.clip(0.5 + 0.5 * (d - n) / k, 0, 1)
        self.d[s] = d + (n - d) * t - k * t * (1 - t)
        w = smooth(0.35, 0.65, t)[..., None]
        self.c[s] = self.c[s] * (1 - w) + (np.zeros(3, F) if color in SLOTS else rgb(color) if isinstance(color, str) else color(self.p[s])) * w
        return self

    def cut(self, shape, k=0.03, color=None):
        fn, lo, hi = shape
        s = self._box(lo, hi, k + 5 * self.h)
        if min(x.stop - x.start for x in s) <= 0:
            return self
        n = -fn(self.p[s])
        d = self.d[s]
        t = np.clip(0.5 - 0.5 * (d - n) / k, 0, 1)
        self.d[s] = d + (n - d) * t + k * t * (1 - t)
        if color:
            w = smooth(0.3, 0.7, t)[..., None]
            self.c[s] = self.c[s] * (1 - w) + rgb(color) * w
        return self

    def weather(self, amp, scale, seed=0):
        """Wear the surface down unevenly."""
        self.d += amp * noise(self.p * scale, seed)
        return self

    def both(self, m, make, *a, **kw):
        """Add mirrored copies: `make(side)` returns a shape."""
        for x in (-1, 1):
            m(make(x), *a, **kw)
        return self

    def sample(self, grid, v):
        q = np.clip((v - self.lo) / self.h, 0, np.array(self.d.shape) - 1.001)
        i = q.astype(int)
        f = (q - i).astype(F)
        out = 0
        for dx in (0, 1):
            for dy in (0, 1):
                for dz in (0, 1):
                    w = np.abs(1 - dx - f[:, 0]) * np.abs(1 - dy - f[:, 1]) * np.abs(1 - dz - f[:, 2])
                    g = grid[i[:, 0] + dx, i[:, 1] + dy, i[:, 2] + dz]
                    out = out + (w[:, None] if g.ndim > 1 else w) * g
        return out

    def mesh(self, name, tris, bind, relax=2, ao=(0.06, 0.18, 0.4), cavity=0.55, place=None, solid=None, slot=None, whole=False):
        """`place` = (rotation, offset) moves a part sculpted around its own origin into position.
        `solid` is the volume that casts painted shadow, when it is more than this one. `whole` drops loose crumbs."""
        solid = self.d if solid is None else solid
        g = vdb.FloatGrid(4 * self.h)
        g.copyFromArray(self.d)
        pts, quads = g.convertToQuads(isovalue=0.0)
        pts = self.lo + pts.astype(F) * self.h
        me = bpy.data.meshes.new(name)
        me.from_pydata(to_blender(pts).tolist(), [], quads.tolist())
        o = bpy.data.objects.new(name, me)
        bpy.context.collection.objects.link(o)
        bpy.context.view_layer.objects.active = o
        if relax:
            m = o.modifiers.new("relax", "SMOOTH")
            m.factor, m.iterations = 0.5, relax
        m = o.modifiers.new("reduce", "DECIMATE")
        m.ratio = min(1.0, tris / max(1, len(quads) * 2))
        with bpy.context.temp_override(object=o, active_object=o):
            for q in list(o.modifiers):
                bpy.ops.object.modifier_apply(modifier=q.name)
        me = o.data
        me.validate()
        if whole:
            bm = bmesh.new()
            bm.from_mesh(me)
            left, best = set(bm.verts), []
            while left:
                todo, piece = [left.pop()], []
                while todo:
                    x = todo.pop()
                    piece.append(x)
                    for e in x.link_edges:
                        y = e.other_vert(x)
                        if y in left:
                            left.remove(y)
                            todo.append(y)
                best.append(piece)
            best.sort(key=len)
            bmesh.ops.delete(bm, geom=[x for piece in best[:-1] for x in piece], context="VERTS")
            bm.to_mesh(me)
            bm.free()
        n = len(me.vertices)
        v, nr = np.empty(n * 3, F), np.empty(n * 3, F)
        me.vertices.foreach_get("co", v)
        me.vertices.foreach_get("normal", nr)
        v, nr = v.reshape(-1, 3), nr.reshape(-1, 3)
        game = np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)
        out = np.stack([nr[:, 0], nr[:, 2], -nr[:, 1]], 1)
        # painted light: dark in folds, brighter on ridges, straight from the distance field
        size = float((game.max(0) - game.min(0)).max())
        shade = np.ones(n, F)
        for r in ao:
            r = r * size * 0.12
            shade *= 1 - 0.55 * np.clip(1 - self.sample(solid, game + out * r) / min(r, 4 * self.h), 0, 1)
        light = 1 - cavity + cavity * shade
        if slot is None:
            c = self.sample(self.c, game) * light[:, None]
        else:  # the game picks the colors: which slot, how far up, how much light
            i, lo, hi = slot
            c = np.stack([np.full(n, i / 4 + 0.125, F), np.clip((game[:, 1] - lo) / max(1e-6, hi - lo), 0, 1), light], 1)
        a = me.color_attributes.new("Color", "FLOAT_COLOR", "POINT")
        a.data.foreach_set("color", np.concatenate([np.clip(c, 0, 1), np.ones((n, 1), F)], 1).astype(F).ravel())
        if place:
            game = (game @ place[0].T + np.array(place[1], F)).astype(F)
            me.vertices.foreach_set("co", to_blender(game).ravel())
            me.update()
        o["bind"] = bind if isinstance(bind, str) else ""
        o["soft"] = 0 if isinstance(bind, str) else 1
        return o, game, bind


class Kit:
    """Several clays sharing one box, one per color, so every material meets the next at a crisp edge."""

    def __init__(self, lo, hi, voxel):
        self.box, self.clays = (lo, hi, voxel), {}

    def add(self, shape, color, k=0.01):
        if color not in self.clays:
            self.clays[color] = Clay(*self.box)
        self.clays[color].add(shape, color, k)
        return self

    def cut(self, shape, k=0.01, color=None):
        for c in self.clays.values():
            c.cut(shape, k, color)
        return self

    both = Clay.both

    def weather(self, amp, scale, seed=0):
        for c in self.clays.values():
            c.weather(amp, scale, seed)
        return self

    def mesh(self, name, tris, bind, **kw):
        solid = np.minimum.reduce([c.d for c in self.clays.values()])
        area = [float((np.abs(c.d) < c.h).sum()) for c in self.clays.values()]
        out = []
        for i, (key, c) in enumerate(self.clays.items()):
            slot = None
            if key in SLOTS:
                y = c.p[..., 1][c.d < 0]
                slot = (SLOTS.index(key), float(y.min()), float(y.max()))
            out.append(c.mesh(f"{name}{i}", max(60, tris * area[i] / sum(area)), bind, solid=solid, slot=slot, **kw))
        return out


def segment_weights(p, segs, names, sharp):
    """Weight by distance to each bone's own segments, normalized and limited to four."""
    d = np.full((len(p), len(names)), 1e3, F)
    for i, n in enumerate(names):
        for a, b, r in segs.get(n, []):
            a, b = np.array(a, F), np.array(b, F)
            ba = b - a
            t = np.clip(((p - a) @ ba) / max(1e-6, ba @ ba), 0, 1)
            d[:, i] = np.minimum(d[:, i], np.linalg.norm(p - a - t[:, None] * ba, axis=1) - r)
    w = np.exp(-(d - d.min(1, keepdims=True)) * sharp)
    cut = np.sort(w, 1)[:, -min(4, len(names))][:, None]
    w = np.where((w >= cut) & (w > 0.02), w, 0)
    return w / w.sum(1, keepdims=True)


def _join(objs, name):
    mat = bpy.data.materials.new(name)
    for o in objs:
        o.data.materials.clear()
        o.data.materials.append(mat)
        for f in o.data.polygons:
            f.use_smooth = True
    with bpy.context.temp_override(active_object=objs[0], object=objs[0], selected_objects=objs, selected_editable_objects=objs):
        bpy.ops.object.join()
    o = objs[0]
    o.name = o.data.name = name
    return o


def _export(objs, out, skins):
    for x in bpy.context.scene.objects:
        x.select_set(x in objs)
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", use_selection=True, export_yup=True, export_animations=False, export_materials="NONE", export_vertex_color="ACTIVE", export_active_vertex_color_when_no_material=True, export_skins=skins)


def _count(o):
    o.data.calc_loop_triangles()
    return f"{o.name}: {len(o.data.vertices)} vertices, {len(o.data.loop_triangles)} triangles"


KEPT = []


def keep(name, parts):
    """Finish a prop that never bends."""
    KEPT.append(_join([o for o, _, _ in parts], name))
    print("SCULPT", _count(KEPT[-1]))


def save(out):
    _export(KEPT, out, False)


def rig(name, bones, parts, out):
    """bones: name -> (joint position, parent). parts: results of Clay.mesh. Writes a skinned GLB."""
    arm = bpy.data.objects.new(name, bpy.data.armatures.new(name))
    bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    for n, (at, parent) in bones.items():
        # every bone points straight up, so its rest rotation in the game is zero
        b = arm.data.edit_bones.new(n)
        b.head = to_blender(at)[0]
        b.tail = b.head + b.head.__class__((0, 0, 0.15))
        b.roll = 0
        if parent:
            b.parent = arm.data.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    names = list(bones)
    for o, game, bind in parts:
        w = np.zeros((len(game), len(names)), F)
        if isinstance(bind, str):
            w[:, names.index(bind)] = 1
        else:
            segs, sharp = bind
            own = [n for n in names if n in segs]
            w[:, [names.index(n) for n in own]] = segment_weights(game, segs, own, sharp)
        for i, n in enumerate(names):
            hit = np.nonzero(w[:, i])[0]
            if len(hit):
                vg = o.vertex_groups.new(name=n)
                for v in hit:
                    vg.add([int(v)], float(w[v, i]), "REPLACE")
    o = _join([o for o, _, _ in parts], f"{name}Mesh")
    o.parent = arm
    o.modifiers.new("Armature", "ARMATURE").object = arm
    _export([o, arm], out, True)
    print("SCULPT", _count(o))
    return o


def raw(name):
    """Where a script leaves its export. `build.sh` compresses it for the game."""
    os.makedirs(RAW, exist_ok=True)
    return os.path.join(RAW, f"{name}.glb")


def clear():
    for x in list(bpy.data.objects):
        bpy.data.objects.remove(x, do_unlink=True)
    bpy.ops.outliner.orphans_purge(do_recursive=True)
