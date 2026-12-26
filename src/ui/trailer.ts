import { el } from './dom';

const HOST = 'https://www.youtube-nocookie.com';
/** YouTube's own player, standing exactly where the cinema screen is. It stays whole and uncovered, as YouTube asks. */
export class Trailer {
  static W = 960; static H = 540;
  el: HTMLElement; private frame: HTMLIFrameElement; private ready = false; private wanted = false; private shown = false; private knock = 0; private patience = 0; private state = -1; private quiet = false; /** How far it has played, in seconds. */ at = 0;
  constructor(id: string, lang: string, private on: { start: () => void; end: () => void }, from = 0) {
    const q = new URLSearchParams({ enablejsapi: '1', playsinline: '1', rel: '0', iv_load_policy: '3', hl: lang, origin: location.origin, ...(from > 4 && { start: String(Math.floor(from)) }) }); this.at = from;
    this.frame = el('iframe', { title: 'YouTube', allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen', referrerPolicy: 'strict-origin-when-cross-origin', width: String(Trailer.W), height: String(Trailer.H) }); this.frame.src = `${HOST}/embed/${id}?${q}`;
    this.el = el('div', { class: 'reel' }, this.frame); addEventListener('message', this.hear); document.addEventListener('visibilitychange', this.away); this.knock = window.setInterval(() => this.send({ event: 'listening', id: 1, channel: 'widget' }), 250);
  }
  private send(m: object) { this.frame.contentWindow?.postMessage(JSON.stringify(m), HOST); }
  private tell(func: string, ...args: unknown[]) { this.send({ event: 'command', func, args }); }
  private hear = (e: MessageEvent) => {
    if (e.source !== this.frame.contentWindow || e.origin !== HOST) return; let m: { event?: string; info?: any }; try { m = JSON.parse(e.data); } catch { return; }
    if (!this.ready) { this.ready = true; clearInterval(this.knock); if (this.wanted) this.play(); }
    if (m.event === 'onError') { this.wanted = false; this.show(false); return; }
    if (typeof m.info?.currentTime === 'number') this.at = m.info.currentTime; const s = m.event === 'onStateChange' ? m.info : m.event === 'infoDelivery' ? m.info?.playerState : undefined; if (typeof s === 'number') this.state = s; if (s === 1 && this.wanted) this.show(true); if (s === 0 && this.shown) { this.wanted = false; this.at = 0; this.show(false); }
  };
  private away = () => { if (this.shown) this.tell(document.hidden ? 'pauseVideo' : 'playVideo'); };
  /** Sound off and on while it plays. */ mute(v: boolean) { this.quiet = v; if (this.ready) this.tell(v ? 'mute' : 'unMute'); }
  play(muted = this.quiet) { this.quiet = muted; this.wanted = true; if (!this.ready) return; this.tell(muted ? 'mute' : 'unMute'); this.tell('playVideo'); this.wait(3500); }
  /** While it loads, the trailer's pictures stay on the screen. If it was not allowed to start by itself, the player appears so the person can press play. */
  private wait(ms: number) { clearTimeout(this.patience); this.patience = window.setTimeout(() => { if (!this.wanted || this.shown) return; if (this.state === 3) this.wait(1000); else this.show(true); }, ms); }
  private show(v: boolean) { if (v === this.shown) return; this.shown = v; this.el.classList.toggle('on', v); if (v) this.on.start(); else this.on.end(); }
  place(matrix: string | null) { this.el.style.visibility = matrix ? '' : 'hidden'; if (matrix) this.el.style.transform = matrix; }
  close() { clearInterval(this.knock); clearTimeout(this.patience); removeEventListener('message', this.hear); document.removeEventListener('visibilitychange', this.away); this.wanted = false; if (this.shown) { this.shown = false; this.on.end(); } this.tell('pauseVideo'); setTimeout(() => this.el.remove(), 300); }
}
