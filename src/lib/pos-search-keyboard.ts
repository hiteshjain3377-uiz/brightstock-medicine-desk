/** Redirect ordinary typing only; explicit editing and modal workflows own their keys. */
export function shouldRedirectPosTyping(event: Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "altKey" | "isComposing">, editing: boolean, modalOpen: boolean): boolean {
  return !editing && !modalOpen && !event.ctrlKey && !event.metaKey && !event.altKey && !event.isComposing && event.key.length === 1 && event.key !== " ";
}