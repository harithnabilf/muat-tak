// Browser side of Ask Gemini. Finds a server that has it (the local proxy first, then the public reader)
// and sends it the conversation. The Gemini key stays on that server.
import type { ChatInput, ChatOutput } from '../../server/chat';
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

export class ChatError extends Error {
  /** Whether asking again could help (busy, network) or not (quota, not set up). */
  retry: boolean;
  constructor(msg: string, retry: boolean) { super(msg); this.retry = retry; }
}

export async function askGemini(input: ChatInput): Promise<ChatOutput> {
  const base = await chatBase();
  if (!base) throw new ChatError("Ask Gemini isn't available here right now. Browse the catalogue instead.", true);
  let r: Response;
  try {
    r = await fetch(`${base}/api/chat`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(input), signal: AbortSignal.timeout(45000) });
  } catch (e) {
    throw new ChatError((e as Error).name === 'TimeoutError' ? 'Gemini took too long to answer.' : "Couldn't reach Gemini. Check your connection.", true);
  }
  const j = (await r.json().catch(() => ({}))) as Partial<ChatOutput> & { error?: string };
  if (r.ok) return j as ChatOutput;
  if (r.status === 404) throw new ChatError("Ask Gemini isn't available here yet. Browse the catalogue instead.", false);
  if (r.status === 429) throw new ChatError(j.error ?? 'Gemini is out of free answers for now. Browse the catalogue instead.', false);
  if (r.status === 422) throw new ChatError(j.error ?? "Gemini didn't answer that one. Try describing the furniture you need.", false);
  throw new ChatError('Gemini is busy just now.', true);
}
