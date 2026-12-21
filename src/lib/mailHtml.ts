// Making the HTML of an email safe to show. Email is untrusted: DOMPurify removes scripts, forms, frames, event
// handlers and unsafe links; pictures from other sites are held back until the owner chooses to show them (a picture
// request tells the sender that the mail was opened); the result is shown only inside a sandboxed frame with a
// Content-Security-Policy that blocks everything but pictures, so even a missed trick cannot run or call out.
import DOMPurify from 'dompurify';

const SAFE_LINK = /^(https?:|mailto:|tel:)/i;
// Inline style is kept (it is most of an email's look) but anything that can fetch something is cut out.
const cleanStyle = (css: string) => css.replace(/url\s*\([^)]*\)/gi, '').replace(/@import[^;]*;?/gi, '').replace(/expression\s*\([^)]*\)/gi, '').replace(/behavior\s*:[^;]*/gi, '');

export interface SafeMail {
  html: string;
  /** How many pictures from other sites were held back. */
  blockedImages: number;
}

export function sanitizeMailHtml(dirty: string, allowImages: boolean): SafeMail {
  let blocked = 0;
  const purify = DOMPurify();
  purify.addHook('afterSanitizeAttributes', (node) => {
    if (node.hasAttribute('style')) node.setAttribute('style', cleanStyle(node.getAttribute('style') ?? ''));
    if (node.tagName === 'A') {
      const href = node.getAttribute('href') ?? '';
      if (href && !SAFE_LINK.test(href.trim())) node.removeAttribute('href');
      node.setAttribute('target', '_blank');
      node.setAttribute('rel', 'noopener noreferrer');
    }
    if (node.tagName === 'IMG') {
      const src = (node.getAttribute('src') ?? '').trim();
      if (/^https?:/i.test(src)) {
        if (!allowImages) {
          blocked += 1;
          node.removeAttribute('src');
          node.setAttribute('alt', node.getAttribute('alt') || 'Picture hidden');
        }
      } else if (!/^data:image\/(png|jpe?g|gif|webp);/i.test(src)) {
        // cid: pictures (attached to the mail) and anything else are not shown.
        node.removeAttribute('src');
      }
      node.removeAttribute('srcset');
    }
  });
  const html = purify.sanitize(dirty, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['style', 'form', 'input', 'button', 'select', 'textarea', 'iframe', 'object', 'embed', 'link', 'meta', 'base', 'svg', 'math'],
    FORBID_ATTR: ['srcset', 'ping', 'formaction'],
    ALLOW_DATA_ATTR: false,
  });
  return { html, blockedImages: blocked };
}

/** The page shown inside the sandboxed frame. */
export function mailFrameDocument(safeHtml: string, allowImages: boolean): string {
  const img = allowImages ? 'https: data:' : 'data:';
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${img}; style-src 'unsafe-inline'"><base target="_blank"><style>body{margin:0;font:15px/1.5 system-ui,sans-serif;color:#1c2733;overflow-wrap:anywhere}img{max-width:100%;height:auto}table{max-width:100%}a{color:#0b5cad}blockquote{margin:.5rem 0 .5rem .25rem;padding-left:.75rem;border-left:3px solid #d4d4d4;color:#555}</style></head><body>${safeHtml}</body></html>`;
}
