import * as T from "three";
import {
  createIcons,
  Search,
  PanelLeftClose,
  Route,
  Box,
  Map as MapIcon,
  Plus,
  Minus,
  Scan,
  Info,
  X,
  Layers,
  ArrowLeft,
  ArrowDownUp,
  CableCar,
  Utensils,
  SlidersHorizontal,
  Mountain,
  MapPin,
  SquareParking,
  Pill,
  Toilet,
  ChevronUp,
  ChevronDown,
  Footprints,
} from "lucide";
import { network, distance } from "./routing";
const $ = (s) => document.querySelector(s);
const icons = () =>
  createIcons({
    icons: {
      Search,
      PanelLeftClose,
      Route,
      Box,
      Map: MapIcon,
      Plus,
      Minus,
      Scan,
      Info,
      X,
      Layers,
      ArrowLeft,
      ArrowDownUp,
      CableCar,
      Utensils,
      SlidersHorizontal,
      Mountain,
      MapPin,
      SquareParking,
      Pill,
      Toilet,
      ChevronUp,
      ChevronDown,
      Footprints,
    },
  });
const icon = (n) => '<i data-lucide="' + n + '"></i>';
icons();
// Resolve data against Vite's base so the build also works from a subfolder.
const asset = (name) => import.meta.env.BASE_URL + name;
const load = (name) =>
  fetch(asset(name)).then((r) => {
    if (!r.ok) throw new Error(name + " returned HTTP " + r.status);
    return r;
  });
const [[features, transfers], heights, texture] = await Promise.all([
  load("map.json").then((r) => r.json()),
  load("heights.bin")
    .then((r) => r.arrayBuffer())
    .then((b) => {
      if (b.byteLength !== 1601 * 1601 * 2)
        throw new Error("heights.bin has an unexpected size");
      return new Uint16Array(b);
    }),
  new T.TextureLoader().loadAsync(asset("alps.webp")),
]).catch((error) => {
  $("#loading").textContent = "Map data could not load. Reload to try again.";
  throw error;
});
const route = network(features, transfers);
const ground = (x, z) => {
  const u = x / 12.5 + 800,
    v = z / 12.5 + 800,
    i = Math.floor(u),
    j = Math.floor(v),
    t = u - i,
    s = v - j,
    l = j * 1601 + i;
  return (
    ((heights[l] * (1 - t) + heights[l + 1] * t) * (1 - s) +
      (heights[l + 1601] * (1 - t) + heights[l + 1602] * t) * s) /
    10
  );
};
const terrain = $("#terrain");
const context = terrain.getContext("webgl2", {
  antialias: false,
  alpha: false,
});
const renderer = context
  ? new T.WebGLRenderer({ canvas: terrain, context })
  : null;
const flat = renderer ? null : terrain.getContext("2d");
const scene = new T.Scene(),
  camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 60000);
texture.colorSpace = T.SRGBColorSpace;
if (renderer)
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
const mat = new T.MeshBasicMaterial({ map: texture });
// Dense mesh across the piste network, coarser tiles in the surrounding valleys.
for (let i = 0; i < 4; i++)
  for (let j = 0; j < 4; j++) {
    const n = i > 0 && i < 3 && j > 0 && j < 3 ? 400 : 100;
    const geo = new T.PlaneGeometry(5000, 5000, n, n).rotateX(-Math.PI / 2);
    const { position, uv } = geo.attributes;
    for (let k = 0; k < position.count; k++) {
      const x = position.getX(k) + i * 5000 - 7500,
        z = position.getZ(k) + j * 5000 - 7500;
      position.setXYZ(
        k,
        x,
        heights[
          Math.round(z / 12.5 + 800) * 1601 + Math.round(x / 12.5 + 800)
        ] / 10,
        z,
      );
      uv.setXY(k, 0.5 + x / 20000, 0.5 - z / 20000);
    }
    scene.add(new T.Mesh(geo, mat));
  }
const canvas = $("#overlay"),
  c = canvas.getContext("2d");
let w,
  h,
  dpr,
  mobile,
  zoom,
  yaw,
  angle,
  x0,
  z0,
  y0,
  three = true,
  px,
  py,
  scale,
  relief;
let facilitiesOpen = false;
let selected = null,
  focusPoint = null,
  steps = null,
  ends = [null, null],
  slot = 0,
  limit = 3,
  page = "layers",
  hits = [],
  visible = Array(12).fill(true);
const colors = [
  "#0db05d",
  "#0879fa",
  "#f12d42",
  "#192235",
  "#172439",
  "#233754",
  "#dc681c",
  "#375478",
  "#2250be",
  "#138671",
  "#156ba3",
  "#183052",
];
const kinds = [
  "Green",
  "Blue",
  "Red",
  "Black",
  "Lift",
  "Summit",
  "Food & drink",
  "Toilets",
  "Parking",
  "Pharmacy",
  "Information",
  "Village",
];
const facIcons = ["utensils", "toilet", "square-parking", "pill", "info"];
const facilities = features.filter((f) => f.k >= 6 && f.k <= 10);
const pistes = features.filter((f) => f.k < 4);
const lifts = features.filter((f) => f.k === 4);
const points = (f) => (f.k === 4 ? [f.p[0], f.p.at(-1)] : f.p);
const middle = (f) => f.p[Math.floor(f.p.length / 2)];
for (const f of features) {
  f.length = f.p.slice(1).reduce((d, p, i) => d + distance(p, f.p[i]), 0);

  if (f.k === 4) {
    const [a, b] = points(f);
    f.center = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  } else f.center = middle(f);
}
function resize() {
  w = innerWidth;
  h = innerHeight;
  mobile = w <= 700;
  dpr = Math.min(devicePixelRatio, 2);
  if (renderer) {
    renderer.setPixelRatio(Math.min(dpr, 1.6));
    renderer.setSize(w, h);
  } else {
    terrain.width = w * dpr;
    terrain.height = h * dpr;
  }
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  draw();
}
function reset() {
  yaw = 2.51;
  angle = 0.81;
  zoom = 1;
  x0 = 260;
  z0 = -200;
  y0 = 1910;
  draw();
}
const project = ([x, z]) => {
  const a = x - x0,
    b = z - z0;
  return [
    px + (a * Math.cos(yaw) - b * Math.sin(yaw)) * scale,
    py +
      ((a * Math.sin(yaw) + b * Math.cos(yaw)) * Math.sin(angle) -
        (ground(x, z) - y0) * relief * Math.cos(angle)) *
        scale,
  ];
};
let pending = false;
function draw() {
  if (!pending) requestAnimationFrame(render);
  pending = true;
}
function render() {
  pending = false;
  const left = mobile || $("aside").classList.contains("closed") ? 0 : 310;
  const drawer =
    mobile && !aside.classList.contains("closed") ? panel.offsetHeight : 0;
  px = (w + left) / 2;
  py = (h - drawer) * (three ? 0.44 : 0.42) + (mobile ? 70 : 0);
  scale =
    Math.max(
      0.055,
      Math.min(
        (w - left - 60) / (mobile ? 3600 : 6770),
        (h - 55) / (three ? 5500 : 5920),
      ),
    ) * zoom;
  relief = three ? 1.32 : 0;
  const X = Math.sin(yaw),
    Z = Math.cos(yaw),
    A = Math.sin(angle),
    B = Math.cos(angle);
  camera.left = -px / scale;
  camera.right = (w - px) / scale;
  camera.top = py / scale;
  camera.bottom = (py - h) / scale;
  camera.up.set(-X * A, B, -Z * A);
  camera.position.set(
    x0 + X * B * 25000,
    y0 * relief + A * 25000,
    z0 + Z * B * 25000,
  );
  camera.lookAt(x0, y0 * relief, z0);
  camera.updateProjectionMatrix();
  if (renderer) {
    scene.scale.y = relief;
    renderer.render(scene, camera);
  } else {
    flat.setTransform(dpr, 0, 0, dpr, 0, 0);
    flat.clearRect(0, 0, w, h);
    flat.translate(px, py);
    flat.rotate(yaw);
    flat.scale(scale, scale);
    flat.drawImage(texture.image, -10000 - x0, -10000 - z0, 20000, 20000);
  }
  // Composite each rendered frame with the ski network before presenting it on mobile.
  c.drawImage(terrain, 0, 0, w, h);
  hits = [];
  $("#north").style.setProperty("--counter", -yaw + "rad");
  $("#north").style.transform = "rotate(" + yaw + "rad)";
  const meters =
    [10, 20, 50, 100, 200, 500, 1000, 2000].find((n) => n * scale > 47) || 2000;
  $("#scale").style.width = meters * scale + "px";
  $("#scale").textContent = lengthText(meters);
  const lines = [...pistes, ...lifts].filter(
    (f) => visible[f.k] || f === selected,
  );
  const lw = Math.min(6, Math.max(3, scale * 9));
  for (const f of lines) {
    f.screen = points(f).map(project);
    hits.push(f);
  }
  c.globalAlpha = steps?.length ? 0.36 : 1;
  for (const f of lines)
    stroke(f.screen, "#ffffffdd", f.k === 4 ? 4.7 : lw + 2.7);
  for (const f of lines) {
    const lift = f.k === 4;
    stroke(f.screen, colors[f.k], lift ? 2.3 : lw);
    let length = 0;
    for (let i = 1; i < f.screen.length; i++) {
      const a = f.screen[i - 1],
        b = f.screen[i],
        d = distance(a, b);
      if (lift) {
        for (let j = 11; j < d - 6; j += 21) mark(a, b, j / d, true);
      } else if (length > 100) {
        mark(a, b, 0.5, false);
        length = 0;
      }
      length += d;
    }
    if (lift) for (const p of f.screen) circle(p, 4, "#1b2b41", "white", 1.6);
  }
  c.globalAlpha = 1;
  if (selected?.k <= 4) highlight(points(selected));
  if (steps) for (const s of steps) highlight(s.p, !s.f);
  labels();
  if (focusPoint && page === "detail")
    circle(project(focusPoint), 6, "#195bf5", "white", 3);
  ends.forEach((v, i) => {
    if (v) pin(project(v.p), "AB"[i]);
  });
}
function stroke(ps, color, width) {
  c.beginPath();
  for (const [x, y] of ps) c.lineTo(x, y);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineCap = "round";
  c.lineJoin = "round";
  c.stroke();
}
function highlight(ps, dashed = false) {
  const path = ps.map(project);
  if (dashed) c.setLineDash([5, 6]);
  stroke(path, "white", 10);
  stroke(path, "#852aff", 6);
  c.setLineDash([]);
}
function circle([x, y], r, fill, line, width) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
  if (line) {
    c.lineWidth = width;
    c.strokeStyle = line;
    c.stroke();
  }
}
function mark(a, b, t, lift) {
  c.save();
  c.translate(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t);
  c.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
  if (lift)
    stroke(
      [
        [0, -3],
        [0, 3],
      ],
      colors[4],
      1.6,
    );
  else
    stroke(
      [
        [-2, -2.5],
        [1, 0],
        [-2, 2.5],
      ],
      "white",
      1.6,
    );
  c.restore();
}
function pin([x, y], letter) {
  circle([x, y], 14, "#7922ee", "white", 3);
  c.fillStyle = "white";
  c.font = "bold 14px Inter";
  c.fillText(letter, x, y);
}
const sprites = facIcons.map((n) => {
  const el = document.createElement("div");
  el.innerHTML = icon(n);
  document.body.append(el);
  icons();
  const img = new Image();
  img.src =
    "data:image/svg+xml," +
    encodeURIComponent(el.innerHTML.replace("currentColor", "white"));
  img.onload = draw;
  el.remove();
  return img;
});
function labels() {
  const boxes = [];
  if (mobile)
    boxes.push(
      { l: w - 64, r: w, t: $("#controls").getBoundingClientRect().top, b: h },
      { l: w - 142, r: w, t: 0, b: 125 },
    );
  c.textAlign = "center";
  c.textBaseline = "middle";
  function reserve(x, y, width, height, f) {
    const l = x - width / 2,
      r = x + width / 2,
      t = y - height / 2,
      b = y + height / 2;
    if (
      r > w - 4 ||
      l < 4 ||
      t < 3 ||
      b > h - 15 ||
      boxes.some(
        (q) => q.l < r + 5 && q.r > l - 5 && q.t < b + 4 && q.b > t - 4,
      )
    )
      return false;
    boxes.push({ l, r, t, b, f });
    return true;
  }
  function text(s, x, y, font, color = "#15293d") {
    c.font = font;
    c.lineWidth = 3.8;
    c.strokeStyle = "#fffffff2";
    c.strokeText(s, x, y);
    c.fillStyle = color;
    c.fillText(s, x, y);
  }
  function place(f) {
    let [x, y] = project(f.center);
    const peak = f.k === 5;
    if (f.k === 11 && f.n.startsWith("Saint-")) y -= 10;
    const label = f.n.toUpperCase();
    const size = peak ? 11 : 14;
    c.font = "800 " + size + "px Inter";
    c.letterSpacing = ".8px";
    const width = c.measureText(label).width + 8;
    if (reserve(x, y - 23, width, 38, f)) {
      text(label, x, y - 33, c.font);
      text((peak ? "▲  " : "") + f.ele + " m", x, y - 18, "700 11px Inter");
    }
    c.letterSpacing = "0px";
  }
  const places = features.filter((f) => f.k === 5 || f.k === 11);
  const priority = [
    "Las Donnas",
    "Cime de la Bercha",
    "Cime du Chavalet",
    "Auron",
    "Mont Riounet",
    "Cime de Bouchiet",
    "Sommet du Colombier",
    "Saint-Étienne-de-Tinée",
  ];
  for (const name of priority) {
    const f = places.find((f) => f.n === name);
    if (f) place(f);
  }
  if (visible[4] && !steps?.length)
    for (const f of lifts.slice().sort((a, b) => b.length - a.length)) {
      if (f.length * scale < 56) continue;
      const a = f.screen[0],
        b = f.screen[1];
      c.font = "650 11px Inter";
      const width = c.measureText(f.n).width + 32;
      for (const t of [0.5, 0.33, 0.68]) {
        const x = a[0] + (b[0] - a[0]) * t,
          y = a[1] + (b[1] - a[1]) * t;
        if (!reserve(x, y, width, 22, f)) continue;
        c.fillStyle = "#192940";
        c.beginPath();
        c.roundRect(x - width / 2, y - 11, width, 22, 6);
        c.fill();
        c.fillStyle = "white";
        c.fillText(f.n, x + 8, y + 0.5);
        const u = x - width / 2 + 12;
        stroke(
          [
            [u - 6, y - 4],
            [u + 5, y - 6],
          ],
          "white",
          1.2,
        );
        stroke(
          [
            [u, y - 5],
            [u, y - 2],
            [u - 4, y - 2],
            [u - 4, y + 4],
            [u + 4, y + 4],
            [u + 4, y - 2],
            [u, y - 2],
            [u, y + 1],
          ],
          "white",
          1.1,
        );
        break;
      }
    }
  if (!steps?.length)
    for (const f of facilities.slice().sort((a, b) => a.k - b.k)) {
      if (!visible[f.k] && f !== selected) continue;
      const [x, y] = project(f.center);
      if (!reserve(x, y, 24, 24, f)) continue;
      circle([x, y], 11, colors[f.k], "white", 2);
      const img = sprites[f.k - 6];
      if (img.naturalWidth) c.drawImage(img, x - 7, y - 7, 14, 14);
    }
  for (const f of places)
    if (!priority.includes(f.n) && (scale > 0.27 || Number(f.ele) > 2300))
      place(f);
  const used = new Set();
  if (steps?.length) return;
  for (const f of pistes.slice().sort((a, b) => b.length - a.length)) {
    if (
      !visible[f.k] ||
      f.length * scale < 125 ||
      used.has(f.n) ||
      f.n === "Link"
    )
      continue;
    for (const t of [0.5, 0.3, 0.7, 0.15, 0.85]) {
      const [x, y] = project(f.p[Math.floor(f.p.length * t)]);
      c.font = "750 11px Inter";
      if (!reserve(x, y - 11, c.measureText(f.n).width + 7, 17, f)) continue;
      text(
        f.n,
        x,
        y - 11,
        c.font,
        ["#027442", "#0050bc", "#c51631", "#17243a"][f.k],
      );
      used.add(f.n);
      break;
    }
  }
  hits.boxes = boxes;
}
const lengthText = (d) =>
  d >= 1000 ? (d / 1000).toFixed(1) + " km" : Math.round(d) + " m";
const dot = (k) => '<span class="dot" style="--c:' + colors[k] + '"></span>';
const sym = (k) =>
  k < 4
    ? dot(k)
    : icon(
        k === 4
          ? "cable-car"
          : k === 5
            ? "mountain"
            : facIcons[k - 6] || "map-pin",
      );
const escapeHTML = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const panel = $("#panel"),
  aside = $("aside");
const search =
  '<label class="search">' +
  icon("search") +
  '<input autocomplete="off" placeholder="Search pistes, lifts, places…" aria-label="Search map"></label><div class="results"></div>';
const title = (s) =>
  '<div class="title"><button class="icon" data-back aria-label="Back">' +
  icon("arrow-left") +
  "</button>" +
  s +
  '<button class="icon" data-hide aria-label="Collapse">' +
  icon("chevron-up") +
  "</button></div>";
function show(open = true) {
  aside.classList.toggle("closed", !open);
  $("#collapse").innerHTML = icon(
    mobile ? (open ? "x" : "sliders-horizontal") : "panel-left-close",
  );
  icons();
  draw();
}
function renderPanel(html) {
  panel.innerHTML = html;
  aside.scrollTop = 0;
  show();
  if ($("[data-back]")) $("[data-back]").onclick = layers;
  if ($("[data-hide]")) $("[data-hide]").onclick = () => show(false);
}
function layers() {
  page = "layers";
  selected = focusPoint = steps = null;
  ends = [null, null];
  slot = 0;
  const row = (k, label, count) =>
    '<button class="row" data-k="' +
    k +
    '" aria-pressed="' +
    visible[k] +
    '">' +
    sym(k) +
    label +
    '<span class="count">' +
    count +
    '</span><span class="switch"></span></button>';
  renderPanel(
    search +
      '<div id="layers"><button class="primary" id="plan">' +
      icon("route") +
      'Plan a route</button><hr><div class="title">' +
      icon("layers") +
      'Map layers</div><div class="sub">PISTE DIFFICULTY</div>' +
      ["Very easy", "Easy", "Difficult", "Very difficult"]
        .map((name, k) =>
          row(
            k,
            name,
            new Set(
              pistes.filter((f) => f.k === k && f.n !== "Link").map((f) => f.n),
            ).size,
          ),
        )
        .join("") +
      "<hr>" +
      row(4, "<b>Ski lifts</b>", lifts.length) +
      '<div class="inline"><button id="facilityList" aria-expanded="' +
      facilitiesOpen +
      '">' +
      icon("map-pin") +
      'Facilities <span class="count">' +
      facilities.length +
      "</span>" +
      icon(facilitiesOpen ? "chevron-up" : "chevron-down") +
      '</button><button class="row all" aria-label="All facilities" data-k="12" aria-pressed="' +
      visible.slice(6, 11).some(Boolean) +
      '"><span class="switch"></span></button></div>' +
      (facilitiesOpen
        ? facIcons
            .map((n, i) =>
              row(
                i + 6,
                kinds[i + 6],
                facilities.filter((f) => f.k === i + 6).length,
              ),
            )
            .join("")
        : "") +
      "</div>",
  );
  $("#facilityList").onclick = () => {
    facilitiesOpen = !facilitiesOpen;
    layers();
    if (facilitiesOpen) panel.scrollTop = panel.scrollHeight;
  };
  $("#plan").onclick = () => planner();
  panel.querySelectorAll(".row").forEach(
    (b) =>
      (b.onclick = () => {
        const k = +b.dataset.k;
        if (k === 12) visible.fill(!visible.slice(6, 11).some(Boolean), 6, 11);
        else visible[k] = !visible[k];
        for (const row of panel.querySelectorAll(".row")) {
          const i = +row.dataset.k;
          row.setAttribute(
            "aria-pressed",
            i === 12 ? visible.slice(6, 11).some(Boolean) : visible[i],
          );
        }
        draw();
      }),
  );
  setupSearch(false);
}
function setupSearch(planning) {
  const input = panel.querySelector("input"),
    results = $(".results");
  function resultList() {
    const norm = (s) =>
      s
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
    const query = norm(input.value.trim());
    if (!planning) $("#layers").hidden = !!query;
    results.replaceChildren();
    if (!query) return;
    const list = features
      .filter(
        (f) =>
          f.n !== "Link" &&
          norm(f.n).includes(query) &&
          (!planning || f.k <= 4),
      )
      .sort((a, b) => a.n.localeCompare(b.n) || b.length - a.length);
    const used = new Set();
    for (const f of list) {
      const key = f.n + f.k;
      if (used.has(key) && f.k <= 4) continue;
      used.add(key);
      for (const idx of planning ? [0, -1] : [0]) {
        const p = f.p.at(idx);
        const label =
          f.n +
          (planning
            ? f.k === 4
              ? idx
                ? " · Top"
                : " · Base"
              : idx
                ? " · End"
                : " · Start"
            : "");
        const b = document.createElement("button");
        b.className = "result";
        b.innerHTML =
          sym(f.k) +
          "<span>" +
          escapeHTML(label) +
          "<small>" +
          category(f) +
          " · " +
          Math.round(ground(...p)) +
          " m</small></span>";
        b.onclick = () =>
          planning ? setEnd({ p, n: label }) : detail(f, f.center, true);
        results.append(b);
      }
    }
    if (!results.children.length)
      results.innerHTML =
        '<p class="hint">No matching ' +
        (planning ? "pistes or lifts" : "places") +
        ".</p>";
  }
  input.oninput = resultList;
  input.onkeydown = (e) => {
    if (e.key === "Enter") results.querySelector("button")?.click();
    if (e.key === "Escape") {
      input.value = "";
      resultList();
    }
  };
}
function category(f) {
  return f.k < 4
    ? kinds[f.k] + " piste"
    : f.k === 4
      ? f.t.replaceAll("_", " ").replace(/^./, (s) => s.toUpperCase())
      : kinds[f.k];
}
function focus(p, level = 2.3) {
  x0 = p[0];
  z0 = p[1];
  y0 = ground(...p);
  zoom = level;
  draw();
}
function detail(f, p, fly = false) {
  page = "detail";
  selected = f;
  focusPoint = p;
  const first = f.p[0],
    last = f.p.at(-1),
    height = (q) => Math.round(ground(...q));
  const line = f.k <= 4;
  renderPanel(
    title("Map details") +
      '<div class="inline">' +
      sym(f.k) +
      category(f) +
      "</div><h2>" +
      escapeHTML(f.n) +
      '</h2><p class="hint">' +
      (line
        ? lengthText(f.length) +
          " · " +
          height(first) +
          " m → " +
          height(last) +
          " m" +
          (f.k < 4 && !fly ? "<br>Selected point · " + height(p) + " m" : "")
        : (f.ele || height(p)) + " m elevation") +
      "</p>" +
      (line
        ? '<div class="actions"><button id="from" class="secondary">Start here</button><button id="to" class="primary">End here</button></div>'
        : '<button id="near" class="primary">' +
          icon("route") +
          "Route to nearest ski point</button>"),
  );
  if (fly) focus(p, Math.max(1.3, Math.min(5, 2200 / (f.length || 1))));
  if (line) {
    const atCenter = fly || (p === f.center && f.k === 4);
    $("#from").onclick = () => {
      slot = 0;
      setEnd({ p: atCenter ? first : p, n: f.n });
    };
    $("#to").onclick = () => {
      slot = 1;
      setEnd({ p: atCenter ? last : p, n: f.n });
    };
  } else
    $("#near").onclick = () => {
      let best = Infinity,
        near;
      for (const g of [...pistes, ...lifts])
        for (const q of points(g)) {
          const d = distance(p, q);
          if (d < best) {
            best = d;
            near = { p: q, n: g.n + " · " + lengthText(d) + " away" };
          }
        }
      slot = 1;
      setEnd(near);
    };
}
function setEnd(v) {
  ends[slot] = v;
  slot = 1 - slot;
  planner();
}
function planner() {
  page = "plan";
  selected = focusPoint = null;
  const ready = ends.every(Boolean);
  steps = ready ? route(ends[0].p, ends[1].p, limit) : null;
  const field = (i) =>
    '<button class="field ' +
    (slot === i ? "on" : "") +
    '" data-slot="' +
    i +
    '"><span class="badge">' +
    "AB"[i] +
    "</span>" +
    escapeHTML(ends[i]?.n || (i ? "Choose destination" : "Choose start")) +
    "</button>";
  const opts = ["Green only", "Up to blue", "Up to red", "All difficulties"]
    .map(
      (s, k) =>
        '<option value="' +
        k +
        '" ' +
        (limit === k ? "selected" : "") +
        ">" +
        s +
        "</option>",
    )
    .join("");
  const liftCount = steps?.filter((s) => s.f?.k === 4).length;
  const result = steps?.length
    ? '<div class="title">' +
      lengthText(steps.reduce((a, s) => a + s.d, 0)) +
      " · " +
      liftCount +
      (liftCount === 1 ? " lift" : " lifts") +
      '</div><div class="steps">' +
      steps
        .map(
          (s) =>
            '<div class="step">' +
            (s.f ? sym(s.f.k) : icon("footprints")) +
            escapeHTML(s.f?.n || "Estimated transfer") +
            "<span>" +
            lengthText(s.d) +
            "</span></div>",
        )
        .join("") +
      '</div><p class="hint">Check openings and transfers locally.</p>'
    : '<p class="hint">' +
      (ready
        ? steps
          ? "Choose two different points."
          : "No connected route at this difficulty. Try another point or limit. Lifts run uphill only."
        : "Tap a piste or lift station on the map, or search for a start and end.") +
      "</p>";
  renderPanel(
    title("Route planner") +
      '<div class="inline"><div style="width:100%">' +
      field(0) +
      field(1) +
      '</div><button id="swap" class="icon" aria-label="Swap endpoints">' +
      icon("arrow-down-up") +
      "</button></div>" +
      (!ready ? search : "") +
      '<div class="sub">MAXIMUM DIFFICULTY</div><select aria-label="Maximum difficulty">' +
      opts +
      "</select><hr>" +
      result +
      '<button id="clear" class="secondary">Clear route</button>',
  );
  if (!ready) {
    $("input").placeholder = "Search pistes or lifts";
    setupSearch(true);
  }
  panel.querySelectorAll("[data-slot]").forEach(
    (b) =>
      (b.onclick = () => {
        slot = +b.dataset.slot;
        ends[slot] = null;
        planner();
      }),
  );
  $("#swap").onclick = () => {
    ends.reverse();
    slot = 1 - slot;
    planner();
  };
  $("#clear").onclick = () => {
    ends = [null, null];
    slot = 0;
    planner();
  };
  $("select").onchange = (e) => {
    limit = +e.target.value;
    planner();
  };
  if (steps?.length) {
    const ps = steps.flatMap((s) => s.p);
    const bounds = ps.map(project);
    const range = (i) =>
      Math.max(...bounds.map((p) => p[i])) -
      Math.min(...bounds.map((p) => p[i]));
    const mid = (i) =>
      (Math.max(...ps.map((p) => p[i])) + Math.min(...ps.map((p) => p[i]))) / 2;
    focus(
      [mid(0), mid(1)],
      Math.min(
        5,
        zoom *
          0.65 *
          Math.min(
            (w - (mobile ? 0 : 320)) / range(0),
            (mobile ? h * 0.48 : h) / range(1),
          ),
      ),
    );
    y0 =
      (Math.max(...ps.map((p) => ground(...p))) +
        Math.min(...ps.map((p) => ground(...p)))) /
      2;
  }
}
let timer;
function toast(s) {
  $("#toast").textContent = s;
  $("#toast").style.display = "block";
  clearTimeout(timer);
  timer = setTimeout(() => ($("#toast").style.display = "none"), 2800);
}
function pick(x, y) {
  let best = mobile ? 24 : 15,
    match = null,
    p;
  const label = hits.boxes?.find(
    (b) => x >= b.l && x <= b.r && y >= b.t && y <= b.b,
  )?.f;
  if (label && page !== "plan") return detail(label, label.center);
  for (const f of hits) {
    for (let i = 0; i < f.screen.length; i++) {
      const a = f.screen[i],
        b = f.screen[i + 1] || a;
      const t = Math.max(
        0,
        Math.min(
          1,
          ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) /
            (distance(a, b) ** 2 || 1),
        ),
      );
      const d = distance(
        [x, y],
        [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t],
      );
      if (d < best) {
        best = d;
        match = f;
        p = points(f)[i + (t > 0.5 ? 1 : 0)];
      }
    }
  }
  if (page === "plan") {
    if (label?.k === 4) {
      match = label;
      p = points(label)[slot];
    } else if (label?.k < 4 && !match) {
      match = label;
      p = label.center;
    }
    if (match)
      setEnd({
        p,
        n:
          match.n +
          (match.k === 4 ? (p === match.p[0] ? " · Base" : " · Top") : ""),
      });
    else toast("Tap closer to a piste or lift");
  } else if (match) detail(match, p);
  else if (page === "detail") {
    layers();
    if (mobile) show(false);
  } else if (mobile) show(false);
}
const pointers = new Map();
let drag = false,
  origin,
  prev;
function gesture() {
  const [a, b] = pointers.values();
  return b
    ? [
        (a[0] + b[0]) / 2,
        (a[1] + b[1]) / 2,
        distance(a, b),
        Math.atan2(b[1] - a[1], b[0] - a[0]),
      ]
    : a;
}
function move(dx, dy) {
  const u = dx / scale,
    v = dy / scale / Math.sin(angle);
  x0 = Math.max(
    -4800,
    Math.min(4800, x0 - u * Math.cos(yaw) - v * Math.sin(yaw)),
  );
  z0 = Math.max(
    -4800,
    Math.min(4800, z0 + u * Math.sin(yaw) - v * Math.cos(yaw)),
  );
}
function magnify(f, x = px, y = py) {
  const old = zoom;
  zoom = Math.max(mobile ? 0.65 : 0.78, Math.min(24, zoom * f));
  move((px - x) * (zoom / old - 1), (py - y) * (zoom / old - 1));
  draw();
}
canvas.oncontextmenu = (e) => e.preventDefault();
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, [e.clientX, e.clientY]);
  drag = pointers.size > 1 || e.button === 2;
  prev = origin = gesture();
};
canvas.onpointermove = (e) => {
  if (!pointers.has(e.pointerId)) return;
  pointers.set(e.pointerId, [e.clientX, e.clientY]);
  const a = gesture(),
    dx = a[0] - prev[0],
    dy = a[1] - prev[1];
  if (distance(a, origin) > 5) drag = true;
  if (a[2] && prev[2]) {
    magnify(a[2] / prev[2], a[0], a[1]);
    yaw += a[3] - prev[3];
    if (three) angle += dy * 0.004;
  } else if (e.buttons === 2 || e.shiftKey) {
    yaw += dx * 0.006;
    if (three) angle += dy * 0.005;
  } else if (drag) move(dx, dy);
  if (three) angle = Math.min(1.48, Math.max(0.55, angle));
  prev = a;
  draw();
};
canvas.onpointerup = (e) => {
  pointers.delete(e.pointerId);
  if (!drag) pick(e.clientX, e.clientY);
  if (pointers.size) prev = gesture();
};
canvas.onpointercancel = () => pointers.clear();
canvas.onwheel = (e) => {
  e.preventDefault();
  magnify(
    Math.exp(-Math.max(-180, Math.min(180, e.deltaY)) * 0.002),
    e.clientX,
    e.clientY,
  );
};
$("#plus").onclick = () => magnify(1.45);
$("#minus").onclick = () => magnify(1 / 1.45);
$("#north").onclick = () => {
  yaw = 0;
  draw();
};
function mode(value) {
  three = !!renderer && value;
  angle = three ? 0.81 : Math.PI / 2;
  $("#mode3").classList.toggle("active", three);
  $("#mode2").classList.toggle("active", !three);
  draw();
}
$("#mode3").onclick = () => mode(true);
$("#mode2").onclick = () => mode(false);
$("#reset").onclick = () => {
  reset();
  mode(three);
};
$("#info").onclick = () => $("dialog").showModal();
$("#close").onclick = () => $("dialog").close();
$("#collapse").onclick = () => show(aside.classList.contains("closed"));
$("#mobileSearch").onclick = () => {
  layers();
  $("input").focus();
};
$("#mobileRoute").onclick = () => planner();
new ResizeObserver(draw).observe(panel);
window.onresize = resize;
resize();
reset();
if (!renderer) {
  mode(false);
  $("#mode3").disabled = true;
  toast("WebGL unavailable · Showing the 2D map");
}
layers();
show(!mobile);
$("#loading").remove();
document.fonts.ready.then(draw);
