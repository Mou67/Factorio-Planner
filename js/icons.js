// Item pictures come live from the official wiki; the game's artwork may not be redistributed in this repo.
const WIKI = 'https://wiki.factorio.com/images/';
const cache = new Map();

export const iconUrl = thing => WIKI + encodeURIComponent(thing.icon ?? (thing.en[0].toUpperCase() + thing.en.slice(1)).replaceAll(' ', '_')) + '.png';
export const initials = name => name.split(/[\s-]+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();

export function icon(thing, label = '') {
  const img = new Image();
  Object.assign(img, { src: iconUrl(thing), alt: label, width: 32, height: 32, loading: 'lazy', referrerPolicy: 'no-referrer', className: 'icon' });
  img.addEventListener('error', () => {
    const tile = document.createElement('span');
    tile.className = 'icon letters';
    tile.textContent = initials(thing.de);
    if (label) { tile.setAttribute('role', 'img'); tile.setAttribute('aria-label', label); } else tile.setAttribute('aria-hidden', 'true');
    img.replaceWith(tile);
  }, { once: true });
  return img;
}

// For the canvas: returns the image once loaded, otherwise null and calls `ready` later.
export function bitmap(thing, ready) {
  const url = iconUrl(thing);
  let img = cache.get(url);
  if (!img) {
    img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.src = url;
    cache.set(url, img);
  }
  if (!img.complete) img.addEventListener('load', ready, { once: true }); // every canvas that is waiting for it
  return img.complete && img.naturalWidth ? img : null;
}
