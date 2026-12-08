// "The tree of public money": a tree rooted in Shillong, standing on an accurate
// map of Meghalaya (d3-geo + TopoJSON), whose limbs reach every district.
// Two states: "dry" (today) and "bloom" (under the 2012 Act). Animated with GSAP.

import { geoMercator, geoPath, geoCentroid } from "d3-geo";
import { feature, merge } from "topojson-client";
import { gsap } from "gsap";
import topo from "./data/meghalaya.topo.json";

const NS = "http://www.w3.org/2000/svg";
const SHILLONG = [91.8933, 25.5788];
const COUNCILS = {
  GHADC: { name: "Garo Hills", full: "Garo Hills Autonomous District Council" },
  KHADC: { name: "Khasi Hills", full: "Khasi Hills Autonomous District Council" },
  JHADC: { name: "Jaintia Hills", full: "Jaintia Hills Autonomous District Council" },
};
const GREEN = { GHADC: "#8db368", KHADC: "#76a457", JHADC: "#9fc177" };
const PARCHED = "#dcc493";
const LEAF_GREENS = ["#3f6d2c", "#557f37", "#6c9a45", "#82ac55", "#4b7a33"];
const LEAF_DRY = ["#c47a26", "#b0601c", "#d49a3c", "#9c5a22"];
const LEAF_PATH = "M0 0 C3 -5.5 10 -6.5 15 0 C10 6.5 3 5.5 0 0 Z";

/* helpers --------------------------------------------------------------- */
function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const el = (name, attrs = {}, parent) => {
  const n = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (parent) parent.append(n);
  return n;
};
const f1 = (n) => Math.round(n * 10) / 10;
const bez = (p0, p1, p2, p3, t) => {
  const u = 1 - t;
  return {
    x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
    y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
  };
};

/** Tapered, slightly gnarled branch outline from a centre-line polyline. */
function taperPath(pts) {
  const L = [], R = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let nx = -(b.y - a.y), ny = b.x - a.x;
    const len = Math.hypot(nx, ny) || 1;
    nx /= len; ny /= len;
    const h = pts[i].w / 2;
    L.push([pts[i].x + nx * h, pts[i].y + ny * h]);
    R.push([pts[i].x - nx * h, pts[i].y - ny * h]);
  }
  const line = (arr) => arr.map(([x, y]) => `${f1(x)} ${f1(y)}`).join(" L");
  return `M${line(L)} L${line(R.reverse())} Z`;
}
/** A dark line along one side of the branch: the engraved shadow. */
function shadePath(pts, side = -1, k = 0.28) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let nx = -(b.y - a.y), ny = b.x - a.x;
    const len = Math.hypot(nx, ny) || 1;
    out.push(`${f1(pts[i].x + (nx / len) * pts[i].w * k * side)} ${f1(pts[i].y + (ny / len) * pts[i].w * k * side)}`);
  }
  return "M" + out.join(" L");
}

/* scene ------------------------------------------------------------------ */
export function createTreeScene(root, { onChange } = {}) {
  const stage = root.querySelector(".tree-stage");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let state = "dry";
  let parts = null;
  let layoutKey = "";
  let idle = null;

  function layout() {
    const narrow = root.clientWidth < 700;
    return narrow ? { W: 640, H: 700, narrow } : { W: 1200, H: 760, narrow };
  }

  function build() {
    const { W, H, narrow } = layout();
    layoutKey = `${W}x${H}`;
    stage.style.aspectRatio = `${W} / ${H}`;
    stage.replaceChildren();
    const rand = rng(1912);
    const S = W / 1200; // size scale

    const districts = feature(topo, topo.objects["meghalaya-districts"]);
    const outline = merge(topo, topo.objects["meghalaya-districts"].geometries);

    // Projection: fit width, then tilt into a ground plane (squash + keystone).
    const pad = narrow ? 18 : 40;
    const proj = geoMercator().fitWidth(W - pad * 2, districts);
    const [[, y0], [, y1]] = geoPath(proj).bounds(districts);
    const flatH = y1 - y0;
    const squash = narrow ? 0.72 : 0.6;
    const groundTop = H - flatH * squash - (narrow ? 70 : 54);
    const cx = W / 2;
    const tilt = (x, y) => {
      const t = (y - y0) / flatH;
      return [cx + (x - cx) * (0.9 + 0.1 * t) , groundTop + (y - y0) * squash];
    };
    const ground = {
      stream: (s) => proj.stream({
        point: (x, y) => s.point(...tilt(x, y)),
        lineStart: () => s.lineStart(), lineEnd: () => s.lineEnd(),
        polygonStart: () => s.polygonStart(), polygonEnd: () => s.polygonEnd(),
        sphere: () => s.sphere?.(),
      }),
    };
    const path = geoPath(ground);
    const pt = (lonlat) => { const [x, y] = proj(lonlat); return tilt(x, y); };

    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, class: "tree-svg", "aria-hidden": "true" }, stage);
    const defs = el("defs", {}, svg);
    defs.innerHTML = `
      <pattern id="bark" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(78)">
        <rect width="7" height="7" fill="#7a5a3c"/><line x1="0" y1="0" x2="0" y2="7" stroke="#3d2a1a" stroke-width="1.6" opacity=".55"/>
      </pattern>
      <pattern id="soil" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-20)">
        <rect width="6" height="6" fill="#5c4630"/><line x1="0" y1="0" x2="0" y2="6" stroke="#2e2114" stroke-width="1.4" opacity=".6"/>
      </pattern>
      <pattern id="paper" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(-8)">
        <line x1="0" y1="0" x2="5" y2="0" stroke="#b9a479" stroke-width=".5" opacity=".35"/>
      </pattern>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#9fd0e6"/><stop offset=".7" stop-color="#d9ecef"/><stop offset="1" stop-color="#eef3e4"/>
      </linearGradient>
      <radialGradient id="haze" cx=".5" cy=".35" r=".7">
        <stop offset="0" stop-color="#fbf3df"/><stop offset="1" stop-color="#efdfbd"/>
      </radialGradient>
      <clipPath id="land"><path d="${path(outline)}"/></clipPath>`;

    // Sky: parchment (dry) and blue (bloom), cross-faded.
    el("rect", { width: W, height: H, fill: "url(#haze)" }, svg);
    el("rect", { width: W, height: H, fill: "url(#paper)" }, svg);
    const sky = el("rect", { width: W, height: H, fill: "url(#sky)", opacity: 0 }, svg);

    // Land slab: an edge for depth, then districts.
    const depth = narrow ? 20 : 18;
    el("path", { d: path(outline), fill: "url(#soil)", transform: `translate(0 ${depth})`, stroke: "#2e2114", "stroke-width": 1.5 }, svg);
    for (let k = depth - 2; k > 0; k -= 4) {
      el("path", { d: path(outline), fill: "url(#soil)", transform: `translate(0 ${k})` }, svg);
    }
    const gLand = el("g", {}, svg);
    const districtEls = districts.features.map((d) => {
      const p = el("path", { d: path(d), fill: PARCHED, stroke: "#6b5134", "stroke-width": 0.8, "stroke-opacity": 0.6, class: "district" }, gLand);
      const t = el("title", {}, p); t.textContent = `${d.properties.name} (${d.properties.council})`;
      const [lx, ly] = pt(geoCentroid(d));
      return { el: p, data: d.properties, x: lx, y: ly };
    });
    // Cracks in the parched land.
    const cracks = el("g", { "clip-path": "url(#land)", stroke: "#7d6040", "stroke-width": 1, fill: "none", opacity: 0.75 }, svg);
    for (let i = 0; i < (narrow ? 70 : 110); i++) {
      let x = pad + rand() * (W - pad * 2), y = groundTop + rand() * flatH * squash;
      let d = `M${f1(x)} ${f1(y)}`;
      for (let j = 0; j < 4; j++) { x += (rand() - 0.5) * 34 * S; y += (rand() - 0.5) * 10 * S; d += ` L${f1(x)} ${f1(y)}`; }
      el("path", { d }, cracks);
    }
    // Council borders on top.
    const councilLabels = [];
    for (const code of Object.keys(COUNCILS)) {
      const geoms = topo.objects["meghalaya-districts"].geometries.filter((g) => g.properties.council === code);
      const m = merge(topo, geoms);
      el("path", { d: path(m), fill: "none", stroke: "#3d2a1a", "stroke-width": 2.2 * S + 0.6, "stroke-linejoin": "round" }, svg);
      const [lx, ly] = pt(geoCentroid(m));
      councilLabels.push({ code, x: lx, y: ly });
    }

    // Tree ------------------------------------------------------------------
    const base = { x: pt(SHILLONG)[0], y: pt(SHILLONG)[1] };
    const top = { x: base.x - 14 * S, y: H * (narrow ? 0.42 : 0.43) };
    const branches = []; // {pts, depth}
    const tips = [];
    const limbEnds = [];

    const trunkW0 = (narrow ? 96 : 70) * S, trunkW1 = (narrow ? 46 : 34) * S;
    const trunk = [];
    // The trunk runs a little past the fork so limbs grow out of it, not off a flat cut.
    const crown = { x: top.x + 4 * S, y: top.y - 34 * S };
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const p = bez(base, { x: base.x + 26 * S, y: base.y - (base.y - crown.y) * 0.3 }, { x: crown.x - 22 * S, y: crown.y + (base.y - crown.y) * 0.45 }, crown, t);
      const flare = Math.pow(1 - t, 5) * 34 * S;
      trunk.push({ ...p, w: trunkW1 + (trunkW0 - trunkW1) * (1 - t) - 20 * S * Math.pow(t, 3) + flare });
    }
    // Roots gripping the ground, flattened into the map's perspective.
    const roots = [];
    const rootDirs = [-1, -0.62, -0.28, 0.3, 0.66, 1];
    rootDirs.forEach((dir, i) => {
      const len = (55 + rand() * 55) * S;
      const sink = (i % 2 ? 10 : 4) * S;
      const pts = [];
      for (let j = 0; j <= 10; j++) {
        const t = j / 10;
        pts.push({
          x: base.x + dir * (trunkW0 * 0.3 + len * t),
          y: base.y - 6 * S + Math.sin(t * Math.PI * 0.9) * sink + t * 6 * S,
          w: Math.max(2, (20 - 18 * Math.pow(t, 0.7)) * S),
        });
      }
      roots.push(pts);
    });

    function grow(x, y, ang, len, w, depth, maxDepth) {
      const pts = [];
      const bend = (rand() - 0.5) * 0.5;
      for (let i = 0; i <= 6; i++) {
        const t = i / 6;
        const a = ang + bend * t;
        pts.push({ x: x + Math.cos(a) * len * t, y: y + Math.sin(a) * len * t, w: Math.max(1.2, w * (1 - 0.6 * t)) });
      }
      branches.push({ pts, depth });
      const end = pts[pts.length - 1];
      if (depth >= maxDepth) { tips.push({ x: end.x, y: end.y }); return; }
      const n = 2 + (rand() < 0.4 ? 1 : 0);
      for (let k = 0; k < n; k++) {
        const at = pts[3 + Math.floor(rand() * 3)];
        let a = ang + (k % 2 ? 1 : -1) * (0.35 + rand() * 0.55);
        if (Math.sin(a) > 0.35) a -= 0.6; // keep growing upward
        grow(at.x, at.y, a, len * (0.62 + rand() * 0.15), w * 0.62, depth + 1, maxDepth);
      }
      tips.push({ x: end.x, y: end.y });
    }

    const canopyTop = H * (narrow ? 0.1 : 0.12);
    districtEls.forEach((d, i) => {
      const dx = d.x - top.x;
      const reach = Math.abs(dx) / W;
      const end = {
        x: d.x + (rand() - 0.5) * 30 * S,
        y: canopyTop + 40 * S + reach * H * (narrow ? 0.28 : 0.3) + rand() * 40 * S,
      };
      const start = { x: top.x + Math.max(-10, Math.min(10, dx * 0.04)) * S, y: top.y + (10 + rand() * 18) * S };
      const c1 = { x: start.x + dx * 0.12, y: start.y - ((narrow ? 130 : 110) + reach * 260) * S - rand() * 30 * S };
      const c2 = { x: end.x - dx * 0.32, y: end.y + 30 * S };
      const pts = [];
      const w0 = (26 + rand() * 6) * S;
      for (let k = 0; k <= 16; k++) {
        const t = k / 16;
        const p = bez(start, c1, c2, end, t);
        pts.push({ ...p, w: Math.max(3 * S, w0 * (1 - 0.82 * t)) });
      }
      branches.push({ pts, depth: 0 });
      limbEnds.push({ x: end.x, y: end.y, district: d });
      // Side branches along the limb.
      [0.32, 0.5, 0.66, 0.8, 0.93].forEach((t, k) => {
        const p = pts[Math.round(t * 16)], q = pts[Math.min(16, Math.round(t * 16) + 1)];
        const tang = Math.atan2(q.y - p.y, q.x - p.x);
        let a = tang + (k % 2 ? -1 : 1) * (0.5 + rand() * 0.5);
        if (Math.sin(a) > 0.2) a = tang - (0.5 + rand() * 0.4);
        grow(p.x, p.y, a, (46 + rand() * 50) * S * (narrow ? 1.25 : 1), p.w * 0.6, 1, 3);
      });
      for (let k = 0; k < 3; k++) {
        grow(end.x, end.y, -Math.PI / 2 + (k - 1) * 0.7 + (rand() - 0.5) * 0.3, (34 + rand() * 26) * S * (narrow ? 1.25 : 1), 3.5 * S, 2, 3);
      }
    });

    const gTree = el("g", { class: "tree" }, svg);
    const drawBranch = (pts, parent) => {
      el("path", { d: taperPath(pts), fill: "url(#bark)", stroke: "#2b1d12", "stroke-width": 1.2 * S + 0.4, "stroke-linejoin": "round" }, parent);
      el("path", { d: shadePath(pts, -1, 0.3), fill: "none", stroke: "#2b1d12", "stroke-width": Math.max(0.8, Math.min(9, pts[0].w * 0.18)), "stroke-linecap": "round", opacity: 0.45 }, parent);
    };
    roots.forEach((r) => drawBranch(r, gTree));
    const byDepth = [...branches].sort((a, b) => b.depth - a.depth);
    byDepth.filter((b) => b.depth > 0).forEach((b) => drawBranch(b.pts, gTree));
    drawBranch(trunk, gTree);
    byDepth.filter((b) => b.depth === 0).forEach((b) => drawBranch(b.pts, gTree));
    // Bark lines on the trunk.
    for (let k = -2; k <= 2; k++) {
      const pts = trunk.slice(0, 12).map((p, i) => ({ x: p.x + (k / 5) * p.w * 0.8 + Math.sin(i * 1.3 + k) * 2 * S, y: p.y, w: 1 }));
      el("path", { d: "M" + pts.map((p) => `${f1(p.x)} ${f1(p.y)}`).join(" L"), fill: "none", stroke: "#2b1d12", "stroke-width": 1.1, opacity: 0.45 }, gTree);
    }
    // A knot.
    const kp = trunk[6];
    el("ellipse", { cx: kp.x + 6 * S, cy: kp.y, rx: 9 * S, ry: 13 * S, fill: "#3b2919", stroke: "#20150c", "stroke-width": 1.5 }, gTree);

    // Leaves -----------------------------------------------------------------
    const gLeaves = el("g", { class: "leaves" }, svg);
    const leaves = [];
    const leafScale = S * (narrow ? 1.25 : 1);
    // Each leaf: an outer <g> holds its place and angle; GSAP only scales the inner path.
    const leafCount = narrow ? 3 : 4;
    tips.forEach((tp) => {
      const n = leafCount + Math.floor(rand() * 3);
      for (let i = 0; i < n; i++) {
        const r = 20 * leafScale * Math.sqrt(rand());
        const a = rand() * Math.PI * 2;
        const x = tp.x + Math.cos(a) * r, y = tp.y + Math.sin(a) * r * 0.8;
        const rot = rand() * 360, s = (1 + rand() * 0.55) * leafScale;
        const g = el("g", { transform: `translate(${f1(x)} ${f1(y)}) rotate(${Math.round(rot)})` }, gLeaves);
        const leaf = el("path", {
          d: LEAF_PATH,
          fill: LEAF_GREENS[Math.floor(rand() * LEAF_GREENS.length)],
          stroke: "#22361a", "stroke-width": 0.7,
        }, g);
        leaves.push({ el: leaf, s, d: Math.hypot(x - top.x, y - top.y) });
      }
    });
    leaves.sort((a, b) => a.d - b.d);

    // Dry leaves left on the branches (shown and hidden as one group).
    const gDry = el("g", { class: "dry-leaves" }, svg);
    const dryLeaves = [gDry];
    tips.forEach((tp, i) => {
      if (i % 9) return;
      el("path", {
        d: LEAF_PATH,
        fill: LEAF_DRY[i % LEAF_DRY.length], stroke: "#5a3410", "stroke-width": 0.8,
        transform: `translate(${f1(tp.x)} ${f1(tp.y + 6)}) rotate(${70 + (i * 37) % 60}) scale(${f1(1.25 * leafScale)} ${f1(0.8 * leafScale)})`,
      }, gDry);
    });

    // Falling leaves (dry idle), and funding drops (bloom).
    const gFall = el("g", {}, svg);
    const fallers = Array.from({ length: narrow ? 4 : 6 }, (_, i) => {
      const g = el("g", { opacity: 0 }, gFall);
      el("path", { d: LEAF_PATH, fill: LEAF_DRY[i % 4], stroke: "#5a3410", "stroke-width": 0.8, transform: `scale(${f1(1.3 * leafScale)})` }, g);
      return { g, from: tips[(i * 53 + 11) % tips.length] };
    });
    const gDrops = el("g", {}, svg);
    const drops = limbEnds.map((le) => {
      const c = el("circle", { r: 6 * S + 1, cx: le.x, cy: le.y, fill: "#e8b131", stroke: "#7a5310", "stroke-width": 1.2, opacity: 0 }, gDrops);
      return { c, le };
    });

    // HTML overlays: council labels, trunk badge, poverty pin.
    const overlay = document.createElement("div");
    overlay.className = "tree-overlay";
    stage.append(overlay);
    const pos = (node, x, y) => { node.style.left = `${(x / W) * 100}%`; node.style.top = `${(y / H) * 100}%`; };
    councilLabels.forEach(({ code, x, y }) => {
      const tag = document.createElement("div");
      tag.className = "tree-tag";
      tag.innerHTML = `<strong>${COUNCILS[code].name}</strong><span>${code}</span>`;
      tag.title = COUNCILS[code].full;
      pos(tag, x + (code === "KHADC" ? -60 * S : 0), y + depth * 0.2 + (code === "KHADC" ? 10 * S : 0));
      overlay.append(tag);
    });
    const badge = document.createElement("div");
    badge.className = "tree-badge";
    pos(badge, base.x, base.y - (base.y - top.y) * 0.42);
    overlay.append(badge);
    const wkh = districtEls.find((d) => d.data.name === "West Khasi Hills");
    const pin = document.createElement("div");
    pin.className = "tree-pin";
    pin.innerHTML = `<strong>52%</strong> of people poor in West Khasi Hills`;
    pos(pin, wkh.x, wkh.y - 6 * S);
    overlay.append(pin);

    parts = { svg, sky, districtEls, cracks, leaves, dryLeaves, fallers, drops, badge, pin, groundTop, flatH, squash };
  }

  /* states ----------------------------------------------------------------- */
  function startIdle() {
    stopIdle();
    if (reduce) return;
    idle = parts.fallers.map((f, i) => {
      const { g, from } = f;
      const tl = gsap.timeline({ repeat: -1, delay: i * 1.7, repeatDelay: 2 + i * 0.6 });
      const groundY = parts.groundTop + parts.flatH * parts.squash * (0.25 + ((i * 37) % 60) / 100);
      tl.set(g, { attr: { transform: `translate(${from.x} ${from.y})` }, opacity: 0 })
        .to(g, { opacity: 1, duration: 0.3 })
        .to(g, {
          duration: 4.2, ease: "none",
          attr: { transform: `translate(${from.x + 40} ${groundY}) rotate(${200 + i * 30})` },
        }, "<")
        .to(g, { opacity: 0, duration: 0.6 }, "-=0.6");
      return tl;
    });
  }
  function stopIdle() {
    idle?.forEach((t) => t.kill());
    idle = null;
    parts?.fallers.forEach((f) => gsap.set(f.g, { opacity: 0 }));
  }

  function apply(next, animate) {
    state = next;
    root.dataset.state = next;
    const p = parts;
    const bloom = next === "bloom";
    p.badge.textContent = bloom ? "Shared by formula" : "Decided in Shillong";
    const d = animate && !reduce ? 1 : 0;
    gsap.killTweensOf([p.sky, p.cracks, ...p.leaves.map((l) => l.el), ...p.dryLeaves, ...p.districtEls.map((x) => x.el), ...p.drops.map((x) => x.c)]);

    gsap.to(p.sky, { opacity: bloom ? 1 : 0, duration: 0.9 * d });
    gsap.to(p.cracks, { opacity: bloom ? 0 : 0.75, duration: 0.8 * d });
    gsap.to(p.pin, { autoAlpha: bloom ? 0 : 1, duration: 0.4 * d });

    if (bloom) {
      stopIdle();
      gsap.to(p.dryLeaves, { opacity: 0, duration: 0.4 * d });
      gsap.fromTo(p.leaves.map((l) => l.el),
        { scale: 0, opacity: 0, svgOrigin: "0 0" },
        { scale: (i) => p.leaves[i].s, svgOrigin: "0 0", opacity: 1, duration: 0.45 * d, ease: "back.out(2)", stagger: { each: (1.3 / p.leaves.length) * d } });
      p.drops.forEach(({ c, le }, i) => {
        const t0 = (0.5 + i * 0.09) * d;
        gsap.fromTo(c, { attr: { cx: le.x, cy: le.y }, opacity: 0 },
          { opacity: 1, duration: 0.15 * d, delay: t0 });
        gsap.to(c, { attr: { cx: le.district.x, cy: le.district.y }, duration: 0.7 * d, ease: "power2.in", delay: t0 + 0.1 * d });
        gsap.to(c, { opacity: 0, attr: { r: 18 }, duration: 0.35 * d, delay: t0 + 0.8 * d });
        gsap.to(le.district.el, { attr: { fill: GREEN[le.district.data.council] }, duration: 0.5 * d, delay: t0 + 0.75 * d });
      });
    } else {
      gsap.to(p.leaves.map((l) => l.el), { scale: 0, opacity: 0, svgOrigin: "0 0", duration: 0.35 * d, stagger: { each: (0.8 / p.leaves.length) * d, from: "end" } });
      gsap.fromTo(p.dryLeaves, { opacity: 0 }, { opacity: 1, duration: 0.5 * d, delay: 0.6 * d });
      p.districtEls.forEach((x, i) => gsap.to(x.el, { attr: { fill: PARCHED }, duration: 0.6 * d, delay: (0.2 + i * 0.03) * d }));
      p.drops.forEach(({ c }) => gsap.set(c, { opacity: 0 }));
      startIdle();
    }
    onChange?.(next);
  }

  build();
  apply("dry", false);

  let rt;
  new ResizeObserver(() => {
    clearTimeout(rt);
    rt = setTimeout(() => {
      const { W, H } = layout();
      if (`${W}x${H}` !== layoutKey) { stopIdle(); build(); apply(state, false); }
    }, 150);
  }).observe(root);

  return {
    set: (next) => next !== state && apply(next, true),
    get state() { return state; },
  };
}
