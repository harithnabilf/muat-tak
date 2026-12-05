// Browser side of Ask Gemini. Finds a server that has it (the local proxy first, then the public reader)
// and sends it the conversation. The Gemini key stays on that server.
import type { ChatErrorCode, ChatInput, ChatOutput } from '../../server/chat';
import { PUBLIC_READER } from '../reader/api';

async function hasChat(base: string, ms: number): Promise<boolean> {
  try {
    const r = await fetch(`${base}/api/health`, { signal: AbortSignal.timeout(ms) });
    if (!r.ok || !(r.headers.get('content-type') ?? '').includes('json')) return false;
    return ((await r.json()) as { chat?: boolean }).chat === true;
  } catch {
    return false;
  }
}

let found: Promise<string | null> | null = null;
/** Where Ask Gemini answers: '.' (the local proxy), the public reader's address, or null for nowhere. */
export function chatBase(): Promise<string | null> {
  found ??= (async () => ((await hasChat('.', 2500)) ? '.' : PUBLIC_READER && (await hasChat(PUBLIC_READER, 8000)) ? PUBLIC_READER : null))()
    .then((b) => { if (!b) found = null; return b; }); // ask again next time if nothing answered
  return found;
}

/** What the sheet offers after an error: ask again, the catalogue instead, start a new conversation, or
 * nothing (the message says how to put the question differently). */
export type ChatAction = 'retry' | 'browse' | 'restart' | 'rephrase';

export class ChatError extends Error {
  action: ChatAction;
  constructor(msg: string, action: ChatAction) { super(msg); this.action = action; }
}

/** The answer has the shape the sheet draws; anything else (a cut-off body, a page from a proxy) is refused. */
function isAnswer(j: unknown): j is ChatOutput {
  const a = j as Partial<ChatOutput> | null;
  return !!a && typeof a.reply === 'string' && typeof a.model === 'string'
    && (a.budgetRM === null || typeof a.budgetRM === 'number')
    && Array.isArray(a.picks) && a.picks.every((p) => !!p && typeof p.id === 'string' && typeof p.why === 'string');
}

/** Ask about the conversation. `fresh` asks Gemini again instead of reusing a saved answer. */
export async function askGemini(input: ChatInput, fresh = false): Promise<ChatOutput> {
  const base = await chatBase();
  if (!base) throw new ChatError("Ask Gemini isn't available right now.", 'browse');
  let r: Response, j: unknown;
  try {
    // The server gives up after 40 s, so this only fires if the connection itself hangs.
    r = await fetch(`${base}/api/chat`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(fresh ? { ...input, fresh } : input), signal: AbortSignal.timeout(50_000) });
    j = await r.json().catch(() => null);
  } catch (e) {
    throw new ChatError((e as Error).name === 'TimeoutError' ? 'Gemini took too long to answer.' : "Couldn't reach Gemini. Check your connection.", 'retry');
  }
  if (r.ok) {
    if (isAnswer(j)) return j;
    throw new ChatError("Gemini's answer didn't come through.", 'retry');
  }
  const { error, code } = (j ?? {}) as { error?: string; code?: ChatErrorCode };
  if (r.status === 404) throw new ChatError("Ask Gemini isn't available here yet.", 'browse');
  if (code === 'off' || code === 'quota' || r.status === 403 || r.status === 503) throw new ChatError(error ?? "Ask Gemini isn't available right now.", 'browse');
  if (r.status === 429) throw new ChatError(error ?? 'Too many questions just now. Wait a minute and try again.', 'retry');
  if (r.status === 422) throw new ChatError(error ?? "Gemini didn't answer that one. Try describing the furniture you need.", 'rephrase');
  if (r.status === 413 || r.status === 400) throw new ChatError(r.status === 413 ? 'This conversation is too long.' : "Something in this conversation couldn't be sent.", 'restart');
  throw new ChatError('Gemini is busy just now.', 'retry');
}
