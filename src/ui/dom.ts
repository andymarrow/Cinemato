type Kid = Node | string | null | undefined | false | Kid[];
type Props = { class?: string; on?: Record<string, (e: any) => void>; [k: string]: any };
/** Smallest useful element builder. Text always goes in as text, never as markup. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k === 'on') for (const [n, f] of Object.entries(v as object)) e.addEventListener(n, f as any); else if (k in e && k !== 'list' && !k.startsWith('aria')) (e as any)[k] = v; else e.setAttribute(k, v === true ? '' : String(v)); }
  const put = (k: Kid): void => { if (Array.isArray(k)) k.forEach(put); else if (k) e.append(k); }; put(kids); return e;
}
const P: Record<string, string> = {
  sun: 'M12 8.2a3.8 3.8 0 100 7.6 3.8 3.8 0 000-7.6M12 2.8v1.8M12 19.4v1.8M2.8 12h1.8M19.4 12h1.8M5.5 5.5l1.3 1.3M17.2 17.2l1.3 1.3M5.5 18.5l1.3-1.3M17.2 6.8l1.3-1.3', back: 'M15 5l-7 7 7 7', close: 'M6 6l12 12M18 6L6 18', up: 'M5 15l7-7 7 7', down: 'M5 9l7 7 7-7', left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', grow: 'M4 10V4h6M20 14v6h-6M4 4l7 7M20 20l-7-7',
  ticket: 'M3 7h18v3.2a1.8 1.8 0 000 3.6V17H3v-3.2a1.8 1.8 0 000-3.6zM14.5 7v2M14.5 11v2M14.5 15v2', sound: 'M4 9.5v5h3.5L12 18V6L7.500 9.500zM15.500 9a4.200 4.200 0 010 6M18 6.500a7.800 7.800 0 010 11', mute: 'M4 9.500v5h3.500L12 18V6L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5',
  star: 'M12 3.6l2.6 5.3 5.8.8-4.200 4.100 1 5.800-5.200-2.700-5.200 2.700 1-5.800-4.200-4.100 5.800-.8z', share: 'M12 15V4M8 7.500L12 3.500l4 4M6 11H5v9h14v-9h-1', calendar: 'M4 6h16v14H4zM4 10.500h16M8 3.500V7M16 3.500V7', bell: 'M6 16.500V11a6 6 0 0112 0v5.500l1.500 2h-15zM10 21h4', pin: 'M12 21s-6.500-6.200-6.500-11a6.500 6.500 0 0113 0c0 4.800-6.500 11-6.500 11zM12 12.300a2.300 2.300 0 100-4.600 2.300 2.300 0 000 4.600',
};
export function icon(n: keyof typeof P) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'i'); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS(s.namespaceURI, 'path') as SVGPathElement; p.setAttribute('d', P[n]); s.append(p); return s; }

export const RING = ['#7a2f86', '#74338f', '#6c3a98', '#6443a2', '#5b4fae', '#525cba', '#486ac5', '#3f78cf', '#3686d6', '#3093da', '#309fdb', '#38a9da', '#45b2d8'];
/** The sign's ring. `value` lights that share of its segments. */
export function ring(value = 1, plain = false) {
  const NS = 'http://www.w3.org/2000/svg'; const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '-50 -50 100 100'); s.setAttribute('class', 'ring'); const a0 = 48, a1 = 318, n = RING.length;
  RING.forEach((c, i) => { const u = ((a0 + ((a1 - a0) * (i + 0.03)) / n) * Math.PI) / 180, v = ((a0 + ((a1 - a0) * (i + 0.97)) / n) * Math.PI) / 180; const q = (r: number, a: number) => `${(Math.cos(a) * r).toFixed(2)} ${(-Math.sin(a) * r).toFixed(2)}`;
    const p = document.createElementNS(NS, 'path'); p.setAttribute('d', `M${q(48, u)}A48 48 0 0 0 ${q(48, v)}L${q(25, v)}A25 25 0 0 1 ${q(25, u)}Z`); p.setAttribute('fill', plain ? 'currentColor' : c); p.style.opacity = i / n < value ? '1' : '.12'; s.append(p); });
  return s;
}
