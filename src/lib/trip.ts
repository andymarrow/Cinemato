/** Which step of the journey we are on. A slow answer asks first whether anybody is still waiting for it. */
export class Trip {
  private n = 0;
  /** The person went somewhere else. */ move() { this.n++; }
  /** Remember this moment; the answer tells whether we are still in it. */ here(): () => boolean { const n = this.n; return () => n === this.n; }
}
