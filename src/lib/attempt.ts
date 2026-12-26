/** One name for one wish to book. Asking again after a lost answer carries the same name, so the desk can tell a repeat from a second booking. */
export class Attempt {
  private wish = ''; private id = '';
  for(wish: string): string { if (wish !== this.wish) { this.wish = wish; this.id = crypto.randomUUID(); } return this.id; }
  /** Answered, one way or the other. */ done() { this.wish = this.id = ''; }
}
