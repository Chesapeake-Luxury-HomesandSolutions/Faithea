// Any part of the page can open the chat, optionally with a question ready to send.
export type AskDetail = { prompt?: string; send?: boolean };

const EVENT = 'faithea:ask';

export function openChat(prompt?: string, send = true): void {
  window.dispatchEvent(new CustomEvent<AskDetail>(EVENT, { detail: { prompt, send } }));
}

export function onOpenChat(handler: (detail: AskDetail) => void): () => void {
  const listener = (e: Event) => handler((e as CustomEvent<AskDetail>).detail || {});
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}

export function scrollToId(id: string): void {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
