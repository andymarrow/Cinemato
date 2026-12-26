/** There is no such file; asking again will not help. */
export class Missing extends Error {}
/** A lost connection often comes back within a second or two: tries once more after each pause, then gives up. */
export async function again<T>(job: () => Promise<T>, pauses = [400, 1600], rest = (ms: number) => new Promise<unknown>((r) => setTimeout(r, ms))): Promise<T> {
  for (let i = 0; ; i++) try { return await job(); } catch (e) { if (e instanceof Missing || i >= pauses.length) throw e; await rest(pauses[i]); }
}
/** The person pays by the megabyte, or the connection is slow. */
export function thrifty(nav: unknown = globalThis.navigator) { const c = (nav as { connection?: { saveData?: boolean; effectiveType?: string } } | undefined)?.connection; return !!c && (!!c.saveData || /^(slow-)?2g$|^3g$/.test(c.effectiveType ?? '')); }
