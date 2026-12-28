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
let kind = 'Все', open = !all || strips.length <= FIRST + 2;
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
// Ленты по кругу: слева и справа от карточек стоит по копии, и во время паузы лента незаметно возвращается к оригиналу
const loop = box => {
  const own = [...box.children];
  const copy = () => own.map(n => {
    const c = n.cloneNode(true); c.setAttribute('aria-hidden', 'true');
    for (const a of [c, ...c.querySelectorAll('a')]) if (a.matches('a')) a.tabIndex = -1;
    return c;
  });
  let sides = 0, copies = [], idle, held = false, mark;                   // sides – сколько копий с каждой стороны
  const span = () => (own[0].offsetLeft - box.children[0].offsetLeft) / sides;   // длина одного круга
  const jump = x => { const s = box.style.scrollSnapType; box.style.scrollSnapType = 'none'; box.scrollLeft = x; box.style.scrollSnapType = s; };
  const home = () => {                                                    // вернуться в средний круг
    if (!sides) return 0;
    const w = span(), x = box.scrollLeft, d = -Math.round((x - w * sides) / w) * w;
    if (d) jump(x + d);
    return d;
  };
  const note = () => { const l = box.scrollLeft, n = [...box.children].find(k => k.offsetLeft + k.offsetWidth > l); mark = n && [n, l - n.offsetLeft]; };
  const start = () => {
    if (own.length < 3 || !sides && box.scrollWidth <= box.clientWidth + 2) return;
    const last = own[own.length - 1], len = last.offsetLeft + last.offsetWidth - own[0].offsetLeft;
    if (len < box.clientWidth / 2) return;                                // карточек мало: повторы стояли бы рядом
    const need = Math.ceil(box.clientWidth * 2 / len);                       // на широком экране копий нужно больше
    if (need <= sides) return;
    const x = box.scrollLeft - (sides ? span() * sides : 0);
    copies.forEach(c => c.remove()); copies = [];
    for (let k = 0; k < need; k++) { const a = copy(), b = copy(); box.prepend(...a); box.append(...b); copies.push(...a, ...b); }
    sides = need; jump(x + span() * sides); note();
  };
  box.addEventListener('scroll', () => { note(); clearTimeout(idle); idle = setTimeout(() => { if (!held) home(); }, 140); }, { passive: true });
  box.addEventListener('touchstart', () => { held = true; }, { passive: true });
  for (const t of ['touchend', 'touchcancel']) box.addEventListener(t, () => { held = false; clearTimeout(idle); idle = setTimeout(home, 140); }, { passive: true });
  // Фото загрузилось: сразу задаём ту же ширину всем его копиям, чтобы лента не дёргалась
  box.addEventListener('load', e => {
    const i = e.target; if (i.tagName !== 'IMG' || !box.matches('.reel')) return;
    for (const k of box.querySelectorAll('img')) if (k.src === i.src) k.style.aspectRatio = i.naturalWidth / i.naturalHeight;
    if (sides && mark) jump(mark[0].offsetLeft + mark[1]);
    start();
  }, true);
  addEventListener('resize', start);
  start();
  return { home, on: () => sides > 0, hold: v => { held = v; if (!v) { clearTimeout(idle); idle = setTimeout(home, 140); } } };
};
// Лента любимых проектов: на компьютере листается мышкой, взял и потянул
const cards = document.getElementById('cards');
if (cards) {
  const ring = loop(cards);
  let from = null, start = 0, moved = false;
  cards.addEventListener('dragstart', e => e.preventDefault());
  cards.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button === 0) { from = e.clientX; start = cards.scrollLeft; moved = false; ring.hold(true); } });
  addEventListener('pointermove', e => {
    if (from === null) return;
    const d = e.clientX - from;
    if (Math.abs(d) > 5) { moved = true; cards.classList.add('drag'); }
    if (moved) { cards.scrollLeft = start - d; start += ring.home(); }
  });
  const drop = () => { if (from !== null) ring.hold(false); from = null; cards.classList.remove('drag'); };
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
  cards.addEventListener('click', e => { if (moved) { e.preventDefault(); moved = false; } }, true);
}
// Стрелки ленты фото
for (const nav of document.querySelectorAll('.arrows')) {
  const reel = document.getElementById(nav.dataset.for), [prev, next] = nav.children;
  const ring = loop(reel);
  const go = d => { ring.home(); reel.scrollBy({ left: d * reel.clientWidth * .7, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); };
  prev.onclick = () => go(-1); next.onclick = () => go(1);
  const mark = () => {
    nav.hidden = reel.scrollWidth <= reel.clientWidth + 2;
    if (ring.on()) { prev.disabled = next.disabled = false; return; }
    prev.disabled = reel.scrollLeft < 4; next.disabled = reel.scrollLeft + reel.clientWidth > reel.scrollWidth - 4;
  };
  reel.addEventListener('scroll', mark, { passive: true }); addEventListener('resize', mark); addEventListener('load', mark); mark();
}
// Форма заявки: загружается под кнопкой только после нажатия
const order = document.querySelector('.order-open');
if (order) order.addEventListener('click', e => {
  if (e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  const id = order.href.replace(/\/$/, '').split('/').pop();
  const f = Object.assign(document.createElement('iframe'), { src: order.href + '?iframe=1&theme=dark', name: 'ya-form-' + id, title: 'Заявка на съёмку' });
  document.head.append(Object.assign(document.createElement('script'), { src: new URL('/_static/embed.js', order.href).href }));
  order.replaceWith(f); f.scrollIntoView({ block: 'nearest' });
});
// Цели для Метрики: срабатывают, только если посетитель разрешил её
document.addEventListener('click', e => {
  const a = e.target.closest?.('a'); if (!a || !self.ym) return;
  const h = a.getAttribute('href') || '', go = (name, more) => self.ym(self.METRIKA, 'reachGoal', name, more);
  if (h.startsWith('tel:')) go('phone'); else if (h.startsWith('mailto:')) go('mail'); else if (h.startsWith('https://t.me/')) go('telegram');
  else if (a.matches('.order-open')) go('form'); else if (a.matches('.play-here')) go('video', { video: a.dataset.title }); else if (a.matches('.play')) go('video', { video: a.closest('.player')?.dataset.title });
}, true);
// Яндекс Метрика: включается только после согласия
if (self.METRIKA) {
  const KEY = 'metrika', get = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  const set = v => { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch {} };
  const run = () => {
    if (self.ym) return;
    self.ym = function () { (self.ym.a = self.ym.a || []).push(arguments); }; self.ym.l = Date.now();
    document.head.append(Object.assign(document.createElement('script'), { async: true, src: 'https://mc.yandex.ru/metrika/tag.js?id=' + self.METRIKA }));
    self.ym(self.METRIKA, 'init', { clickmap: true, trackLinks: true, accurateTrackBounce: true, webvisor: true });
  };
  const ask = () => {
    if (document.querySelector('.ask')) return;
    const el = (tag, props) => Object.assign(document.createElement(tag), props);
    const bar = el('div', { className: 'ask' }), text = el('p', { textContent: 'Можно включить Яндекс Метрику? Она сохранит cookie, запишет ваш визит (прокрутку и нажатия) и поможет показывать рекламу этого сайта. ' });
    bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'Согласие на cookie');
    text.append(el('a', { href: self.PRIVACY, textContent: 'Подробнее' }));
    const btn = (label, v) => { const b = el('button', { type: 'button', textContent: label }); b.onclick = () => { set(v); bar.remove(); if (v === 'yes') run(); }; return b; };
    bar.append(text, btn('Разрешить', 'yes'), btn('Отказаться', 'no')); document.body.append(bar);
  };
  const was = get();
  if (was === 'yes') run(); else if (was !== 'no') ask();
  const again = document.getElementById('rechoose');
  if (again) again.onclick = () => {
    const on = !!self.ym; set(''); 
    for (const c of document.cookie.split(';')) { const n = c.split('=')[0].trim(); if (n.startsWith('_ym')) for (const d of ['', ';domain=' + location.hostname, ';domain=.' + location.hostname]) document.cookie = n + '=;path=/;max-age=0' + d; }
    if (on) location.reload(); else ask();
  };
}
}
