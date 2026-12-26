type Kid = Node | string | null | undefined | false | Kid[];
type Props = { class?: string; on?: Record<string, (e: any) => void>; [k: string]: any };
/** Smallest useful element builder. Text always goes in as text, never as markup. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k === 'on') for (const [n, f] of Object.entries(v as object)) e.addEventListener(n, f as any); else if (k in e && k !== 'list' && !k.startsWith('aria')) (e as any)[k] = v; else e.setAttribute(k, v === true ? '' : String(v)); }
  const put = (k: Kid): void => { if (Array.isArray(k)) k.forEach(put); else if (k) e.append(k); }; put(kids); return e;
}
const P: Record<string, string> = {
  moon: 'M20 14.2A8.2 8.2 0 019.800 4a8.200 8.200 0 1010.200 10.200z', sun: 'M12 8.2a3.8 3.8 0 100 7.6 3.8 3.8 0 000-7.6M12 2.8v1.8M12 19.4v1.8M2.8 12h1.8M19.4 12h1.8M5.5 5.5l1.3 1.3M17.2 17.2l1.3 1.3M5.5 18.5l1.3-1.3M17.2 6.8l1.3-1.3', back: 'M15 5l-7 7 7 7', close: 'M6 6l12 12M18 6L6 18', up: 'M5 15l7-7 7 7', down: 'M5 9l7 7 7-7', left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', turn: 'M3 9.500c1.800 4 5.200 6 9 6s7.200-2 9-6M3 15V9.500h5.500M21 15V9.500h-5.500', grow: 'M4 10V4h6M20 14v6h-6M4 4l7 7M20 20l-7-7',
  grid: 'M4 4h6.500v6.500H4zM13.500 4H20v6.500h-6.500zM4 13.500h6.500V20H4zM13.500 13.500H20V20h-6.500z', play: 'M8 5.500v13l10.500-6.500z',
  ticket: 'M3 7h18v3.2a1.8 1.8 0 000 3.6V17H3v-3.2a1.8 1.8 0 000-3.6zM14.5 7v2M14.5 11v2M14.5 15v2', sound: 'M4 9.5v5h3.5L12 18V6L7.500 9.500zM15.500 9a4.200 4.200 0 010 6M18 6.500a7.800 7.800 0 010 11', mute: 'M4 9.500v5h3.500L12 18V6L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5',
  star: 'M12 3.6l2.6 5.3 5.8.8-4.200 4.100 1 5.800-5.200-2.700-5.200 2.700 1-5.800-4.200-4.100 5.800-.8z', share: 'M12 15V4M8 7.500L12 3.500l4 4M6 11H5v9h14v-9h-1', calendar: 'M4 6h16v14H4zM4 10.500h16M8 3.500V7M16 3.500V7', bell: 'M6 16.500V11a6 6 0 0112 0v5.500l1.500 2h-15zM10 21h4', pin: 'M12 21s-6.500-6.200-6.500-11a6.500 6.500 0 0113 0c0 4.800-6.500 11-6.500 11zM12 12.300a2.300 2.300 0 100-4.600 2.300 2.300 0 000 4.600',
};
export function icon(n: keyof typeof P) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'i'); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS(s.namespaceURI, 'path') as SVGPathElement; p.setAttribute('d', P[n]); s.append(p); return s; }

/** Cinemato's own mark: one red seat in the light of the screen. `value` is how much of the screen is lit. */
export function mark(value = 1) {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 100 100'); s.setAttribute('class', 'mark'); const add = (d: string, c: string) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('class', c); s.append(p); return p; };
  add('M20 14H80L98 88H2Z', 'beam').style.opacity = String(0.25 + 0.75 * value); add('M20 14H80', 'dark'); const l = add('M50 14H80M50 14H20', 'light'); l.style.strokeDasharray = '30 60'; l.style.strokeDashoffset = String(30 * (1 - value)); add('M40 49H60Q67 49 67 56V70Q67 86 50 86Q33 86 33 70V56Q33 49 40 49Z', 'seat'); return s;
}
