// Checks the built site (dist/): every internal link, image and anchor must resolve; no links to the old GitLab
// wiki (great-war/wiki is an archive, its pages live in this site).
//   node scripts/check-links.mjs [--external]   (--external: also list the external hosts, no requests are made)
// Exit code 1 if something is broken.
import fs from 'node:fs';
import path from 'node:path';
import { SITE_BASE } from '../site.config.mjs';

const DIST = path.resolve('dist');
const BASE = (SITE_BASE || '/').replace(/\/?$/, '/');
const files = [];
(function walk(d) {
	for (const e of fs.readdirSync(d, { withFileTypes: true })) {
		const p = path.join(d, e.name);
		if (e.isDirectory()) walk(p);
		else if (e.name.endsWith('.html')) files.push(p);
	}
})(DIST);

const idCache = new Map();
function ids(file) {
	if (!idCache.has(file)) {
		const html = fs.readFileSync(file, 'utf-8');
		idCache.set(file, new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => decodeEntities(m[1]))));
	}
	return idCache.get(file);
}
const decodeEntities = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');

function resolveTarget(fromFile, url) {
	let p = url.split('#')[0].split('?')[0];
	if (!p) return fromFile;
	p = decodeURIComponent(p);
	let abs;
	if (p.startsWith('/')) {
		if (!p.startsWith(BASE)) return { outside: true };
		abs = path.join(DIST, p.slice(BASE.length));
	} else {
		abs = path.resolve(path.dirname(fromFile), p);
	}
	if (fs.existsSync(abs) && fs.statSync(abs).isDirectory()) abs = path.join(abs, 'index.html');
	return abs;
}

const broken = [];
const external = new Set();
let checked = 0;
for (const f of files) {
	const html = fs.readFileSync(f, 'utf-8')
		.replace(/<script[\s\S]*?<\/script>/g, '')
		.replace(/<code[\s\S]*?<\/code>/g, '');
	for (const m of html.matchAll(/\s(href|src)="([^"]+)"/g)) {
		const url = decodeEntities(m[2]);
		if (/^(mailto:|data:|javascript:)/.test(url)) continue;
		if (/^https?:\/\/gitlab\.com\/great-war\/wiki(\/|$)/i.test(url)) {
			broken.push(`${path.relative(DIST, f)}: link to the old GitLab wiki: ${url}`);
			continue;
		}
		if (/^https?:\/\//.test(url) || url.startsWith('//')) {
			external.add(new URL(url, 'https://x').host);
			continue;
		}
		checked++;
		const target = resolveTarget(f, url);
		const where = path.relative(DIST, f);
		if (target.outside) { broken.push(`${where}: outside the base: ${url}`); continue; }
		if (!fs.existsSync(target)) { broken.push(`${where}: missing ${url}`); continue; }
		const hash = url.includes('#') ? decodeURIComponent(url.split('#')[1]) : '';
		if (hash && hash !== '_top' && target.endsWith('.html') && !ids(target).has(hash)) broken.push(`${where}: no #${hash} in ${url}`);
	}
}

for (const b of broken.slice(0, 200)) console.log('BROKEN', b);
if (process.argv.includes('--external')) console.log('external hosts:', [...external].sort().join(', '));
console.log(`files: ${files.length}, internal links: ${checked}, broken: ${broken.length}`);
process.exit(broken.length ? 1 : 0);
