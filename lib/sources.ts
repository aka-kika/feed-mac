// Server only: it reaches the database through ./server.
import { z } from 'zod';
import { SOURCES, CUSTOM_PREFIX } from './types';
import { HttpError } from './server';

// An agent that is not on the list: the owner names it in Settings, and it gets its own keys like a listed one.
// Its id is fixed when it is added (custom-<name>), so a rename never moves its reports or keys.
export const customName = z.string().trim().min(1, 'Give the agent a name.').max(40, 'Use a name of 40 characters or fewer.').refine(s => !/[\x00-\x1f\x7f]/.test(s), 'Use a name without control characters.');
// The browser redraws the picked image as a small PNG, so the server only ever stores one kind of picture, and never SVG.
export const customIcon = z.string().max(60_000, 'Choose a smaller icon.').regex(/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$/, 'The icon must be a PNG picture.').nullable();
export const customCreate = z.object({ name: customName, icon: customIcon.optional() }).strict();
export const customUpdate = z.object({ name: customName.optional(), icon: customIcon.optional() }).strict();

/** The listed agent this name or id already belongs to, if any. */
export function listedMatch(name: string) { const n = name.trim().toLowerCase(); return SOURCES.find(s => s.name.toLowerCase() === n || s.id === n) ?? null; }
export function customId(name: string, taken: (id: string) => boolean) {
  const slug = name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '');
  const base = CUSTOM_PREFIX + (slug || Array.from(crypto.getRandomValues(new Uint8Array(4)), b => b.toString(16).padStart(2, '0')).join(''));
  let id = base; for (let n = 2; taken(id); n++) id = `${base}-${n}`;
  return id;
}
/** Parse a custom agent change, answering with the first problem in plain words instead of the publish contract's generic message. */
export function parseSource<T>(schema: z.ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) throw new HttpError(400, result.error.issues[0]?.message && !/^(Expected|Invalid|Required|Unrecognized)/.test(result.error.issues[0].message) ? result.error.issues[0].message : 'Give the agent a name, and a PNG icon if you want one.');
  return result.data;
}
