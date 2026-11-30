const DEFAULT_SVG = `<svg viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4285F4"/><stop offset=".5" stop-color="#9B72CB"/><stop offset="1" stop-color="#D96570"/></linearGradient></defs><path fill="url(#g)" d="M14 28C14 26.06 13.63 24.24 12.88 22.53 12.16 20.82 11.16 19.33 9.91 18.08 8.66 16.83 7.18 15.84 5.47 15.12 3.76 14.37 1.94 14 0 14 1.94 14 3.76 13.64 5.47 12.92 7.18 12.17 8.66 11.16 9.91 9.91 11.16 8.66 12.16 7.18 12.88 5.47 13.63 3.76 14 1.94 14 0 14 1.94 14.36 3.76 15.08 5.47 15.83 7.18 16.84 8.66 18.09 9.91 19.34 11.16 20.82 12.17 22.53 12.92 24.24 13.64 26.06 14 28 14 26.06 14 24.24 14.37 22.53 15.12 20.82 15.84 19.34 16.83 18.09 18.08 16.84 19.33 15.83 20.82 15.08 22.53 14.36 24.24 14 26.06 14 28Z"/></svg>`;

const $ = (id) => document.getElementById(id);
const preview = $('preview'), label = $('label'), status = $('status');
const editor = $('editor'), canvas = $('crop'), ctx = canvas.getContext('2d'), zoomEl = $('zoom');

const OUT = 160;         // 保存サイズ(px)
const C = canvas.width;  // 編集キャンバスの内部サイズ(px)
const R = C * 0.42;      // 切り抜き円の半径

function show(icon) {
  if (icon) {
    preview.innerHTML = '';
    const img = document.createElement('img');
    img.src = icon;
    preview.appendChild(img);
    label.textContent = 'Custom image';
  } else {
    preview.innerHTML = DEFAULT_SVG;
    label.textContent = 'Default (Gemini)';
  }
}

function flash(msg) {
  status.textContent = msg;
  setTimeout(() => (status.textContent = ''), 2500);
}

// ===== クロップ編集 =====
let img = null;
let baseScale = 1;   // 円がちょうど埋まる倍率
let zoom = 1;
let cx = 0, cy = 0;  // 円の中心に来る画像上の座標

function clamp() {
  const half = R / (baseScale * zoom); // 円の半径を画像座標に換算
  cx = Math.min(Math.max(cx, half), img.width - half);
  cy = Math.min(Math.max(cy, half), img.height - half);
}

function draw() {
  const s = baseScale * zoom;
  ctx.clearRect(0, 0, C, C);
  ctx.fillStyle = '#eee';
  ctx.fillRect(0, 0, C, C);
  ctx.drawImage(img, C / 2 - cx * s, C / 2 - cy * s, img.width * s, img.height * s);
  // 円の外側を暗くする
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.rect(0, 0, C, C);
  ctx.arc(C / 2, C / 2, R, 0, Math.PI * 2, true);
  ctx.fill('evenodd');
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(C / 2, C / 2, R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function openEditor(image) {
  img = image;
  baseScale = (2 * R) / Math.min(img.width, img.height);
  zoom = 1;
  zoomEl.value = 1;
  cx = img.width / 2;
  cy = img.height / 2;
  editor.classList.add('open');
  draw();
}

function closeEditor() {
  editor.classList.remove('open');
  img = null;
}

function setZoom(z) {
  zoom = Math.min(Math.max(z, 1), 5);
  zoomEl.value = zoom;
  clamp();
  draw();
}

// ドラッグで移動
let drag = null;
canvas.addEventListener('pointerdown', (e) => {
  if (!img) return;
  canvas.setPointerCapture(e.pointerId);
  canvas.classList.add('dragging');
  drag = { x: e.clientX, y: e.clientY };
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const ratio = C / canvas.getBoundingClientRect().width; // 表示サイズ→内部サイズ
  const s = baseScale * zoom;
  cx -= ((e.clientX - drag.x) * ratio) / s;
  cy -= ((e.clientY - drag.y) * ratio) / s;
  drag = { x: e.clientX, y: e.clientY };
  clamp();
  draw();
});
const endDrag = () => { drag = null; canvas.classList.remove('dragging'); };
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

// 拡大縮小
zoomEl.addEventListener('input', () => setZoom(parseFloat(zoomEl.value)));
canvas.addEventListener('wheel', (e) => {
  if (!img) return;
  e.preventDefault();
  setZoom(zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08));
}, { passive: false });

// 保存：円に外接する正方形を切り出す（表示時に丸く切り抜かれる）
$('save').addEventListener('click', async () => {
  const half = R / (baseScale * zoom);
  const out = document.createElement('canvas');
  out.width = out.height = OUT;
  out.getContext('2d').drawImage(img, cx - half, cy - half, half * 2, half * 2, 0, 0, OUT, OUT);
  const dataUrl = out.toDataURL('image/png');
  await chrome.storage.local.set({ customIcon: dataUrl });
  show(dataUrl);
  closeEditor();
  flash('Saved. Open Gemini tabs update immediately.');
});
$('cancel').addEventListener('click', closeEditor);

$('file').addEventListener('change', (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  const image = new Image();
  image.onload = () => { URL.revokeObjectURL(image.src); openEditor(image); };
  image.onerror = () => flash('Could not load the image.');
  image.src = URL.createObjectURL(file);
});

$('reset').addEventListener('click', async () => {
  await chrome.storage.local.remove('customIcon');
  show(null);
  closeEditor();
  flash('Reset to default.');
});

chrome.storage.local.get('customIcon', (res) => show(res.customIcon || null));
