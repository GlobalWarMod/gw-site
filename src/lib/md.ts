// Markdown of news bodies and addon descriptions. These texts come from other repos (addon authors included),
// so raw HTML is escaped and only http(s) links and https images are kept. With `base` (the https folder the text
// was read from) relative links and images resolve against it, as in the launcher.
import { Marked } from 'marked';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const hasScheme = (u: string) => /^[a-z][a-z0-9+.-]*:/i.test(u) || u.startsWith('//');

/** `u` made absolute against `base` when it is relative; null if that is impossible. */
function resolve(u: string, base: string | null): string | null {
	const s = u.trim();
	if (hasScheme(s) || s.startsWith('#')) return s;
	if (!base) return null;
	try {
		return new URL(s, base).href;
	} catch {
		return null;
	}
}

function makeParser(base: string | null) {
	return new Marked({
		gfm: true,
		breaks: false,
		renderer: {
			html({ text }) {
				return esc(text);
			},
			link({ href, title, tokens }) {
				const inner = this.parser.parseInline(tokens);
				const url = resolve(href, base);
				if (!url || !/^(https?:\/\/|#)/i.test(url)) return inner;
				const ext = /^https?:/i.test(url);
				return `<a href="${esc(url)}"${title ? ` title="${esc(title)}"` : ''}${ext ? ' rel="noopener nofollow" target="_blank"' : ''}>${inner}</a>`;
			},
			image({ href, title, text }) {
				const url = resolve(href, base);
				if (!url || !/^https:\/\//i.test(url)) return esc(text);
				// Addon descriptions have a catalog base. News may still use PNG.
				if (base && /\.png(?:[?#]|$)/i.test(url)) return esc(text);
				return `<img src="${esc(url)}" alt="${esc(text)}"${title ? ` title="${esc(title)}"` : ''} loading="lazy">`;
			},
		},
	});
}

const parsers = new Map<string, Marked>();

export function renderMarkdown(src: string, base: string | null = null): string {
	const key = base ?? '';
	if (!parsers.has(key)) parsers.set(key, makeParser(base && /^https:\/\//i.test(base) ? base : null));
	return parsers.get(key)!.parse(src ?? '', { async: false }) as string;
}

/** Markdown without the first "# Title" line (the page shows its own title). */
export function stripTitle(src: string): string {
	return (src ?? '').replace(/^\uFEFF?\s*#\s+[^\n]*\n+/, '');
}
