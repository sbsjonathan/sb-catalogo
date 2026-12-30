'use strict';

const models = [...document.querySelectorAll('article')];
const links = [...document.querySelectorAll('nav a')];
const header = document.querySelector('header');
const dialog = document.querySelector('dialog');
const viewerTitle = document.querySelector('#lightbox-title');
const canvas = dialog.querySelector('.canvas');
const frame = dialog.querySelector('.frame');
const picture = frame.querySelector('img');
const modes = dialog.querySelectorAll('.segmented button');
const plus = dialog.querySelector('.in');
const minus = dialog.querySelector('.out');
const percent = dialog.querySelector('output');
let current;
let zoom = 1;
let drag;

const palette = [
  ['green', 'Verde', '#205447'],
  ['marsala', 'Marsala', '#763348'],
  ['offwhite', 'Off-white', '#e5decc']
];
function addColors(model) {
  const number = model.dataset.modelo;
  const color = model.querySelector('.color');
  const original = color.textContent;
  const base = model.style.getPropertyValue('--cor').trim();
  const options = [...palette];
  if (!options.some(([, , value]) => value === base)) options.unshift(['', original, base]);
  const picker = document.createElement('select');
  picker.setAttribute('aria-label', 'Cor da camiseta ' + number);
  for (const [key, name, hex] of options) picker.add(new Option(name, key, hex === base, hex === base));
  const name = document.createElement('span');
  name.textContent = picker.selectedOptions[0].text;
  color.replaceChildren(name, picker);
  const images = [...model.querySelectorAll('.stage img, .thumb img')];
  const labels = images.map(img => img.alt);
  let ticket = 0;
  picker.addEventListener('change', async () => {
    const seq = ++ticket;
    const [key, label, hex] = options[picker.selectedIndex];
    const stem = 'previas/' + number + (key ? '-' + key : '');
    const urls = [stem + '-2d.webp', stem + '-real.webp'];
    color.setAttribute('aria-busy', 'true');
    try {
      await Promise.all(urls.map(src => {
        const img = new Image();
        img.src = src;
        return img.decode();
      }));
      if (seq !== ticket) return;
      model.style.setProperty('--cor', hex);
      name.textContent = label;
      images.forEach((img, i) => {
        img.src = urls[i % 2];
        img.alt = labels[i].replace(original.toLowerCase(), label.toLowerCase());
      });
      if (dialog.open && current === model) showView(model.querySelector('input:checked').value);
    } catch {
      if (seq !== ticket) return;
      picker.selectedIndex = options.findIndex(([, text]) => text === name.textContent);
      alert('Não foi possível carregar a cor. Confira a conexão e tente novamente.');
    } finally {
      if (seq === ticket) color.removeAttribute('aria-busy');
    }
  });
}

function markCurrent() {
  const line = header.offsetHeight + (innerHeight - header.offsetHeight) * 0.36;
  const atEnd = window.scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
  const active = atEnd ? models.at(-1) : models.find(model => model.getBoundingClientRect().bottom > line) || models[0];
  for (const link of links) {
    if (link.hash === '#' + active.id) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}

let pending = false;
function scheduleUpdate() {
  if (pending) return;
  pending = true;
  requestAnimationFrame(() => {
    markCurrent();
    pending = false;
  });
}
window.addEventListener('scroll', scheduleUpdate, {passive:true});
window.addEventListener('resize', scheduleUpdate);
window.addEventListener('pageshow', scheduleUpdate);
markCurrent();

// Fetch the requested shirt and photo before the scroll reaches that row.
for (const link of links) {
  const warm = () => {
    const model = document.getElementById(link.hash.slice(1));
    for (const image of model.querySelectorAll('img[loading="lazy"]')) image.loading = 'eager';
  };
  link.addEventListener('pointerdown', warm, {once:true, passive:true});
  link.addEventListener('click', warm, {once:true});
}

// Keep the same point of the print in view as the magnification changes.
function magnify(value, focus) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const cx = focus?.x ?? w / 2, cy = focus?.y ?? h / 2;
  const old = frame.getBoundingClientRect(), area = canvas.getBoundingClientRect();
  const u = focus?.reset || !old.width ? .5 : (cx + area.left - old.left) / old.width;
  const v = focus?.reset || !old.height ? .5 : (cy + area.top - old.top) / old.height;
  // Portrait screens frame the full shirt, with the photo edges available by panning.
  const photo = picture.classList.contains('real');
  const ratio = photo ? 1536 / 1024 : 1760 / 1500;
  const basis = photo ? Math.min(w * 2.55, h * ratio) : Math.min(w, h * ratio) * .96;
  zoom = Math.max(1, Math.min(4, value));
  const width = basis * zoom, height = width / ratio;
  frame.style.width = width + 'px';
  frame.style.height = height + 'px';
  canvas.classList.toggle('zoom', width > w || height > h);
  canvas.scrollLeft = u * width - cx;
  canvas.scrollTop = v * height - cy;
  percent.value = zoom * 100 + '%';
  minus.disabled = zoom === 1;
  plus.disabled = zoom === 4;
}

function showView(mode) {
  const input = current.querySelector('input[value="' + mode + '"]');
  input.checked = true;
  const img = current.querySelector(mode === 'real' ? '.real' : '.flat');
  picture.className = img.className;
  picture.alt = img.alt;
  picture.src = img.src;
  for (const button of modes) button.setAttribute('aria-pressed', String(button.value === mode));
  magnify(1, {reset:true});
}
window.addEventListener('resize', () => {
  if (dialog.open) magnify(zoom, {reset:true});
});

for (const model of models) {
  addColors(model);
  const stage = model.querySelector('.stage');
  const title = model.querySelector('h2').textContent;
  const describe = () => {
    const mode = model.querySelector('input:checked').value;
    stage.setAttribute('aria-label', 'Ampliar ' + title + (mode === 'real' ? ' na modelo' : ' em 2D'));
  };
  model.addEventListener('change', describe);
  describe();
  stage.addEventListener('click', () => {
    current = model;
    viewerTitle.textContent = model.dataset.modelo + ' · ' + title;
    dialog.style.setProperty('--bay', getComputedStyle(model).getPropertyValue('--bay'));
    dialog.showModal();
    showView(model.querySelector('input:checked').value);
  });
}

for (const button of modes) button.addEventListener('click', () => {
  showView(button.value);
  current.querySelector('input:checked').dispatchEvent(new Event('change', {bubbles:true}));
});
dialog.querySelector('.close').addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => {
  picture.removeAttribute('src');
  current.querySelector('.stage').focus({preventScroll:true});
});
plus.addEventListener('click', () => magnify(zoom + .5));
minus.addEventListener('click', () => magnify(zoom - .5));
dialog.addEventListener('keydown', event => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.key === '+' || event.key === '=') magnify(zoom + .5);
  if (event.key === '-') magnify(zoom - .5);
  if (event.key === '0') magnify(1);
});
canvas.addEventListener('dblclick', event => {
  const rect = canvas.getBoundingClientRect();
  magnify(zoom === 1 ? 2 : 1, {x:event.clientX - rect.left, y:event.clientY - rect.top, reset:zoom !== 1});
});

// Native panning on touch screens. Mouse users can drag or use scroll bars.
canvas.addEventListener('pointerdown', event => {
  if (!canvas.classList.contains('zoom') || event.pointerType !== 'mouse' || event.button !== 0) return;
  drag = {x:canvas.scrollLeft + event.clientX, y:canvas.scrollTop + event.clientY};
  canvas.setPointerCapture(event.pointerId);
  canvas.classList.add('drag');
});
canvas.addEventListener('pointermove', event => {
  if (!drag || !canvas.hasPointerCapture(event.pointerId)) return;
  canvas.scrollLeft = drag.x - event.clientX;
  canvas.scrollTop = drag.y - event.clientY;
});
canvas.addEventListener('lostpointercapture', () => {
  drag = null;
  canvas.classList.remove('drag');
});
