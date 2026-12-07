// Open from a notification: scroll to one place on a page and flash it, so staff land on the exact step, part or
// requirement a client wrote on. The panels load their lists after the page opens, so we look a few times.
export function scrollToTarget(id: string, tries = 20): void {
  const el = typeof document === 'undefined' ? null : document.getElementById(id);
  if (!el) {
    if (tries > 0) setTimeout(() => scrollToTarget(id, tries - 1), 150);
    return;
  }
  el.scrollIntoView?.({ block: 'center', behavior: 'auto' });
  el.classList.add('target-flash');
  setTimeout(() => el.classList.remove('target-flash'), 2500);
}
