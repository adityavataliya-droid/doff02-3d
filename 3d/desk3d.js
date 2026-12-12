// DOFF02 3D gallery for Dhyana's product page. The GLB wears the photo's own surfaces (photo_texture.py);
// this file only adds the viewer controls. Opens at the photo's solved camera (photo_match / vanishing points).
const $ = (s, r = document) => r.querySelector(s);
// their loader waits for window 'load' (every font / image); a slow Google Fonts call kept it up forever
setTimeout(() => document.getElementById('loader')?.classList.add('hidden'), 1500);
const mv = $('#d3mv');
const box = $('#d3');

const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const LIGHT_OAK = '3d/oak_light.jpg';

// Finishes. null = the photo's own colour (as built). rgb = sRGB target. tex 'light' = light oak veneer.
const TOP = [
  { name: 'Ivory', sw: '#e8dcc8', rgb: null },
  { name: 'Pure White', sw: '#f4f3ef', rgb: [244, 243, 239] },
  { name: 'Stone Grey', sw: '#b9b6b0', rgb: [185, 182, 176] },
  { name: 'Charcoal', sw: '#3d3c3a', rgb: [61, 60, 58] },
];
const BASE = [
  { name: 'Walnut', sw: '#7a4a24', tex: 'photo', mul: [1, 1, 1] },
  { name: 'Dark Walnut', sw: '#4e2f19', tex: 'photo', mul: [0.55, 0.52, 0.5] },
  { name: 'Teak', sw: '#a8703c', tex: 'light', mul: [0.8, 0.6, 0.38] },
  { name: 'Natural Oak', sw: '#c9a57c', tex: 'light', mul: [1, 1, 1] },
];

let M = {}, built = {}, texPhoto = null, texLight = null;

mv.addEventListener('load', async () => {
  for (const m of mv.model.materials) {
    const k = m.name.startsWith('oak') ? 'wood' : m.name;
    M[k] = m;
    built[k] = m.pbrMetallicRoughness.baseColorFactor.slice();
  }
  // the photo's top + panel are smooth lacquer: drop the paint-wear roughness map, set the sheen
  for (const [k, r] of [['cream', 0.22], ['panel', 0.38]]) {
    if (!M[k]) continue;
    const mr = M[k].pbrMetallicRoughness;
    mr.metallicRoughnessTexture?.setTexture(null);
    M[k].occlusionTexture?.setTexture(null);          // its baked AO is noisy on a flat lacquer
    mr.setRoughnessFactor(r);
  }
  // the panel faces the photo's window light: it reads a shade whiter there than under the viewer's light
  if (M.panel) { built.panel = built.panel.map((v, j) => j < 3 ? Math.min(1, v * 1.18) : v); M.panel.pbrMetallicRoughness.setBaseColorFactor(built.panel); }
  texPhoto = M.wood?.pbrMetallicRoughness.baseColorTexture.texture;
  if (location.hash === '#dims') dimBtn.click();                  // deep link: open with dimensions shown
  texLight = await mv.createTexture(LIGHT_OAK);
});

function setTop(i) {
  const f = TOP[i];
  for (const k of ['cream', 'panel']) {
    if (!M[k]) continue;
    const c = f.rgb ? [...f.rgb.map(lin), 1] : built[k];
    // the panel stays a shade lighter than the top, as in the photo
    M[k].pbrMetallicRoughness.setBaseColorFactor(f.rgb && k === 'panel' ? c.map((v, j) => j < 3 ? Math.min(1, v * 1.08) : v) : c);
  }
}

function setBase(i) {
  const f = BASE[i], w = M.wood?.pbrMetallicRoughness;
  if (!w) return;
  const t = f.tex === 'light' ? texLight : texPhoto;
  if (t) w.baseColorTexture.setTexture(t);
  w.setBaseColorFactor([...f.mul, 1]);
}

function swatches(row, list, set) {
  const el = $(`[data-fin="${row}"]`), name = $(`[data-fin-name="${row}"]`);
  list.forEach((f, i) => {
    const b = document.createElement('button');
    b.className = 'd3-sw' + (i ? '' : ' is-on');
    b.style.background = f.sw;
    b.title = f.name;
    b.setAttribute('aria-label', f.name);
    b.onclick = () => {
      el.querySelectorAll('.d3-sw').forEach((s) => s.classList.remove('is-on'));
      b.classList.add('is-on');
      name.textContent = f.name;
      set(i);
    };
    el.insertBefore(b, name);
  });
  name.textContent = list[0].name;
}
swatches('top', TOP, setTop);
swatches('base', BASE, setBase);

// 3D | Photo
box.querySelectorAll('[data-view]').forEach((b) => b.onclick = () => {
  box.querySelectorAll('[data-view]').forEach((x) => x.classList.toggle('is-on', x === b));
  box.classList.toggle('is-photo', b.dataset.view === 'photo');
});

// Dimensions: dashed lines between hotspot pairs, redrawn every frame the camera moves
const dimBtn = $('#d3dims');
dimBtn.onclick = () => { box.classList.toggle('show-dims'); dimBtn.classList.toggle('is-on'); drawDims(); };
const LINES = [['w0', 'w1'], ['d0', 'd1'], ['h0', 'h1']];
function drawDims() {
  if (!box.classList.contains('show-dims')) return;
  const svg = $('#d3svg');
  LINES.forEach(([a, b], i) => {
    const p = mv.queryHotspot('hotspot-' + a), q = mv.queryHotspot('hotspot-' + b), l = svg.children[i];
    if (!p || !q) return;
    l.setAttribute('x1', p.canvasPosition.x); l.setAttribute('y1', p.canvasPosition.y);
    l.setAttribute('x2', q.canvasPosition.x); l.setAttribute('y2', q.canvasPosition.y);
  });
}
mv.addEventListener('camera-change', drawDims);
mv.addEventListener('load', drawDims);

// AR: the phone places it at real size; on a laptop, say how
$('#d3ar').onclick = () => {
  if (mv.canActivateAR) mv.activateAR();
  else $('#d3qr').classList.add('is-open');
};
$('#d3qrClose').onclick = () => $('#d3qr').classList.remove('is-open');

// Full screen
$('#d3full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : box.requestFullscreen?.();

// Back to the photo's own view
$('#d3reset').onclick = () => {
  mv.cameraOrbit = '-34.8deg 74.5deg 3.99m';
  mv.cameraTarget = '0m 0.33m 0m';
  mv.fieldOfView = '25deg';
};
