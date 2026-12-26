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
const strips = [...document.querySelectorAll('.strip')], box = document.getElementById('filter');
const kinds = [...new Set(strips.map(s => s.dataset.kind))];
if (kinds.length > 1) {
  box.hidden = false;
  for (const k of ['Все', ...kinds]) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = k; b.setAttribute('aria-pressed', k === 'Все');
    b.onclick = () => {
      for (const x of box.children) x.setAttribute('aria-pressed', x === b);
      for (const s of strips) s.hidden = k !== 'Все' && s.dataset.kind !== k;
    };
    box.append(b);
  }
}
const reel = document.getElementById('reel');
if (reel) {
  const go = d => reel.scrollBy({ left: d * reel.clientWidth * .7, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  document.getElementById('prev').onclick = () => go(-1);
  document.getElementById('next').onclick = () => go(1);
}
}
