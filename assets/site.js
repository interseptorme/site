{
// Адрес страницы с видео -> адрес плеера
const embedUrl = u => {
  let m;
  if (m = u.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/))([\w-]{11})/)) return 'https://www.youtube-nocookie.com/embed/' + m[1] + '?autoplay=1';
  if (m = u.match(/(?:vk\.com|vk\.ru|vkvideo\.ru)\/.*?(?:video|clip)(-?\d+)_(\d+)/)) return `https://vk.com/video_ext.php?oid=${m[1]}&id=${m[2]}&autoplay=1`;
  if (m = u.match(/rutube\.ru\/(?:video|shorts)\/([0-9a-f]{32})/)) return 'https://rutube.ru/play/embed/' + m[1];
  if (m = u.match(/vimeo\.com\/(\d+)/)) return 'https://player.vimeo.com/video/' + m[1] + '?autoplay=1';
};
self.embedUrl = embedUrl;
for (const p of document.querySelectorAll('.player')) {
  const src = embedUrl(p.dataset.video);
  if (!src || !self.EMBED) continue;              // неизвестный сайт: ссылка откроется в новой вкладке
  p.querySelector('.play').addEventListener('click', e => {
    e.preventDefault();
    const f = document.createElement('iframe');
    f.src = src; f.title = p.dataset.title; f.allow = 'autoplay; fullscreen; encrypted-media'; f.allowFullscreen = true;
    p.replaceChildren(f);
  });
}
const strips = [...document.querySelectorAll('.strip')], box = document.getElementById('filter'), all = document.getElementById('all');
const FIRST = 12;                                  // сколько проектов видно сразу
const kinds = [...new Set(strips.map(s => s.dataset.kind))];
let kind = 'Все', open = strips.length <= FIRST + 2;
const draw = () => {
  strips.forEach((s, i) => s.hidden = kind === 'Все' ? !open && i >= FIRST : s.dataset.kind !== kind);
  if (all) { all.hidden = open || kind !== 'Все'; all.textContent = `Показать все проекты: ${strips.length}`; }
};
if (all) all.onclick = () => { open = true; draw(); strips[FIRST].querySelector('a')?.focus(); };
if (box && kinds.length > 1) {
  box.hidden = false;
  for (const k of ['Все', ...kinds]) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = k; b.setAttribute('aria-pressed', k === kind);
    b.onclick = () => { kind = k; for (const x of box.children) x.setAttribute('aria-pressed', x === b); draw(); };
    box.append(b);
  }
}
if (strips.length) draw();
const reel = document.getElementById('reel');
if (reel) {
  const go = d => reel.scrollBy({ left: d * reel.clientWidth * .7, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  document.getElementById('prev').onclick = () => go(-1);
  document.getElementById('next').onclick = () => go(1);
}
}
