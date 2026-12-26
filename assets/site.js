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
// Плеер прямо в списке: открывается под строкой по нажатию на картинку
let shown;
const shut = () => { if (!shown) return; shown.box.remove(); shown.t.setAttribute('aria-expanded', 'false'); shown = null; };
for (const t of document.querySelectorAll('.play-here')) {
  const src = embedUrl(t.getAttribute('href'));
  if (!src) continue;                             // неизвестный сайт: ссылка откроется в новой вкладке
  t.setAttribute('role', 'button'); t.setAttribute('aria-expanded', 'false');
  t.onclick = e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    const again = shown?.t === t; shut(); if (again) return;
    const el = (tag, props) => Object.assign(document.createElement(tag), props);
    const box = el('div', { className: 'screen' }), inner = el('div', {}), bar = el('p', {});
    inner.append(self.EMBED
      ? el('iframe', { src, title: t.dataset.title, allow: 'autoplay; fullscreen; encrypted-media', allowFullscreen: true })
      : el('a', { className: 'stub', href: t.href, target: '_blank', rel: 'noopener', textContent: 'Здесь откроется плеер. В макете он не грузится, посмотреть ролик в источнике' }));
    const x = el('button', { type: 'button', textContent: 'Закрыть' });
    x.onclick = () => { shut(); t.focus(); };
    bar.append(el('a', { href: t.dataset.page, textContent: 'О проекте' }), x);
    inner.append(bar); box.append(inner);
    t.closest('.strip').after(box); t.setAttribute('aria-expanded', 'true'); shown = { t, box };
    box.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  };
  t.onkeydown = e => { if (e.key === ' ') { e.preventDefault(); t.click(); } };
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && shown) { const t = shown.t; shut(); t.focus(); } });
const strips = [...document.querySelectorAll('.strip')], box = document.getElementById('filter'), all = document.getElementById('all');
const FIRST = 12;                                  // сколько проектов видно сразу
const kinds = [...new Set(strips.map(s => s.dataset.kind))];
let kind = 'Все', open = strips.length <= FIRST + 2;
const draw = () => {
  shut();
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
// Лента любимых проектов: на компьютере листается мышкой, взял и потянул
const cards = document.getElementById('cards');
if (cards) {
  let from = null, start = 0, moved = false;
  cards.addEventListener('dragstart', e => e.preventDefault());
  cards.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button === 0) { from = e.clientX; start = cards.scrollLeft; moved = false; } });
  addEventListener('pointermove', e => {
    if (from === null) return;
    const d = e.clientX - from;
    if (Math.abs(d) > 5) { moved = true; cards.classList.add('drag'); }
    if (moved) cards.scrollLeft = start - d;
  });
  const drop = () => { from = null; cards.classList.remove('drag'); };
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
  cards.addEventListener('click', e => { if (moved) { e.preventDefault(); moved = false; } }, true);
}
// Стрелки ленты фото
for (const nav of document.querySelectorAll('.arrows')) {
  const reel = document.getElementById(nav.dataset.for), [prev, next] = nav.children;
  const go = d => reel.scrollBy({ left: d * reel.clientWidth * .7, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  prev.onclick = () => go(-1); next.onclick = () => go(1);
  const mark = () => {
    nav.hidden = reel.scrollWidth <= reel.clientWidth + 2;
    prev.disabled = reel.scrollLeft < 4; next.disabled = reel.scrollLeft + reel.clientWidth > reel.scrollWidth - 4;
  };
  reel.addEventListener('scroll', mark, { passive: true }); addEventListener('resize', mark); addEventListener('load', mark); mark();
}
}
