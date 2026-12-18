import { CIRCUITS, type Track } from '@mempolis/full-gas-engine';

function outline(track: Track): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  const route = document.createElementNS(ns, 'polyline');
  const start = document.createElementNS(ns, 'circle');
  const left = Math.min(...track.xs), top = Math.min(...track.ys);
  const w = Math.max(...track.xs) - left, h = Math.max(...track.ys) - top;
  const unit = Math.max(w, h) / 100;
  const pad = 6 * unit;
  svg.setAttribute('viewBox', [left - pad, top - pad, w + pad * 2, h + pad * 2].join(' '));
  svg.setAttribute('aria-hidden', 'true');
  route.setAttribute('points', Array.from(track.xs, (x, i) => x + ',' + track.ys[i]).join(' '));
  route.setAttribute('fill', 'none');
  route.setAttribute('stroke', 'currentColor');
  route.setAttribute('stroke-width', String(unit * 2.4));
  start.setAttribute('cx', String(track.startX));
  start.setAttribute('cy', String(track.startY));
  start.setAttribute('r', String(unit * 3.6));
  start.setAttribute('fill', 'white');
  svg.append(route, start);
  return svg;
}

/** Select another circuit using a link that can also be shared or bookmarked. */
export function circuitSelector(track: Track, index: number): HTMLElement {
  const choose = (step: number): HTMLAnchorElement => {
    const other = CIRCUITS[(index + step + CIRCUITS.length) % CIRCUITS.length].def;
    const link = document.createElement('a');
    link.href = '?track=' + encodeURIComponent(other.id);
    link.title = (step > 0 ? 'Next' : 'Previous') + ' circuit · ' + other.name;
    link.setAttribute('aria-label', link.title);
    link.textContent = step > 0 ? '›' : '‹';
    return link;
  };
  const nav = document.createElement('nav');
  nav.className = 'circuits';
  nav.setAttribute('aria-label', 'Choose a circuit');
  const figure = document.createElement('figure');
  const caption = document.createElement('figcaption');
  caption.textContent = 'Circuit ' + String(index + 1).padStart(2, '0') + ' / ' + String(CIRCUITS.length).padStart(2, '0');
  figure.append(outline(track), caption);
  nav.append(choose(-1), figure, choose(1));
  return nav;
}
