// Data of the site, read at build time from the repos the launcher and the addon catalog publish to.
// On a network error a snapshot in src/data/fallback is used, so a local build works offline;
// GW_OFFLINE=1 uses the snapshots only; GW_STRICT=1 (CI) fails the build instead, so a deploy never replaces
// the live site with old snapshots. GW_DATA_REVS (`owner/repo=<sha>` separated by spaces or commas; CI pins the
// heads of the data repos there) and GW_DATA_REPO + GW_DATA_SHA (the `content-updated` signal) read those repos at
// the given commits instead of the branch: raw.githubusercontent caches a branch for ~5 minutes.
import fs from 'node:fs';
import path from 'node:path';
import { RELEASES_RAW, ADDONS_INDEX, LAUNCHER_RELEASES } from '../../site.config.mjs';
import type { Lang } from '../i18n';

type Localized = Record<string, string>;

const FALLBACK_DIR = path.resolve('src/data/fallback');
const STRICT = process.env.GW_STRICT === '1';
const cache = new Map<string, Promise<unknown>>();

/** The pinned commits of the data repos: GW_DATA_REVS plus the repo of the signal (lower-cased repo -> sha). */
function dataRevs(): Map<string, string> {
	const revs = new Map<string, string>();
	const add = (repo: string, sha: string) => {
		if (/^[\w.-]+\/[\w.-]+$/.test(repo) && /^[0-9a-f]{40}$/.test(sha)) revs.set(repo.toLowerCase(), sha);
	};
	for (const pair of (process.env.GW_DATA_REVS ?? '').split(/[\s,]+/).filter(Boolean)) {
		const [repo, sha] = pair.split('=');
		add(repo ?? '', sha ?? '');
	}
	add(process.env.GW_DATA_REPO ?? '', process.env.GW_DATA_SHA ?? ''); // the signal wins: it names the pushed commit
	return revs;
}

/** `url` of a pinned data repo at its commit instead of the branch; other urls unchanged. */
function atSignalCommit(url: string): string {
	const m = /^https:\/\/raw\.githubusercontent\.com\/([\w.-]+\/[\w.-]+)\/[^/]+(\/.*)$/.exec(url);
	const sha = m && dataRevs().get(m[1].toLowerCase());
	return m && sha ? `https://raw.githubusercontent.com/${m[1]}/${sha}${m[2]}` : url;
}

async function loadJson<T>(url: string, fallbackName: string): Promise<T> {
	if (!cache.has(url)) {
		cache.set(url, (async () => {
			const fallback = () => JSON.parse(fs.readFileSync(path.join(FALLBACK_DIR, fallbackName), 'utf-8')) as T;
			if (process.env.GW_OFFLINE === '1') return fallback();
			const src = atSignalCommit(url);
			try {
				const res = await fetch(src, { signal: AbortSignal.timeout(20000) });
				if (!res.ok) throw new Error(`HTTP ${res.status}`);
				return (await res.json()) as T;
			} catch (e) {
				if (STRICT) throw new Error(`[gw-site] ${src}: ${(e as Error).message} (GW_STRICT=1, no fallback)`);
				console.warn(`[gw-site] ${src}: ${(e as Error).message}; using src/data/fallback/${fallbackName}`);
				return fallback();
			}
		})());
	}
	return cache.get(url) as Promise<T>;
}

/** A text file of an addon repo; a missing file (404) is the author's problem and gives null, a network error
 *  under GW_STRICT fails the build. */
async function loadText(url: string): Promise<string | null> {
	if (process.env.GW_OFFLINE === '1') return null;
	const key = 'text:' + url;
	if (!cache.has(key)) {
		cache.set(key, (async () => {
			let res: Response;
			try {
				res = await fetch(url, { signal: AbortSignal.timeout(20000) });
			} catch (e) {
				if (STRICT) throw new Error(`[gw-site] ${url}: ${(e as Error).message} (GW_STRICT=1)`);
				console.warn(`[gw-site] ${url}: ${(e as Error).message}`);
				return null;
			}
			if (res.ok) return await res.text();
			if (STRICT && res.status >= 500) throw new Error(`[gw-site] ${url}: HTTP ${res.status} (GW_STRICT=1)`);
			console.warn(`[gw-site] ${url}: HTTP ${res.status}`);
			return null;
		})());
	}
	return cache.get(key) as Promise<string | null>;
}

/** The text in `lang`, else the one without a language (""), else Russian, else any; blank texts count as missing. */
export function pick(map: Localized | undefined, lang: Lang): string {
	if (!map) return '';
	for (const k of [lang, '', 'ru']) {
		const v = map[k];
		if (v && v.trim()) return v;
	}
	return Object.values(map).find((v) => v && v.trim()) ?? '';
}

/** Image paths of the release index repo are relative ("media/…", "news/…"): the same rule as the launcher. */
function indexImage(p: string | undefined | null): string | null {
	if (!p || !/^(media|news)\/[\w./-]+\.(webp|png|jpe?g)$/i.test(p) || p.includes('..')) return null;
	return RELEASES_RAW + p;
}

// ------------------------------------------------------------------------------------------------------------------
// release index: launcher builds and mod versions

export interface LauncherAsset { name: string; platform: string; size: number; url: string }
export interface ModRelease { name: string; size: number; files: number }

interface ReleasesIndex {
	launcher?: { version?: string; assets?: LauncherAsset[] };
	releases?: { name: string; total_size?: number; total_files_count?: number }[];
}

/** Launcher builds of the release index. The platforms come from the index (a platform without a build there is not
 *  shown, e.g. macOS until its first release); the links point to the latest GitHub release
 *  (`releases/latest/download/<name>`), so a page built before a new release still downloads the newest build. */
export async function getLauncher() {
	const idx = await loadJson<ReleasesIndex>(RELEASES_RAW + 'index.json', 'releases-index.json');
	const ORDER = ['windows', 'linux', 'macos'];
	const order = (p: string) => (ORDER.includes(p) ? ORDER.indexOf(p) : ORDER.length);
	const assets = (idx.launcher?.assets ?? [])
		.filter((a) => a.name && safeName(a.name) && !a.name.includes('/') && a.platform)
		.map((a) => ({ ...a, url: `${LAUNCHER_RELEASES}/latest/download/${encodeURIComponent(a.name)}` }))
		.sort((a, b) => order(a.platform) - order(b.platform));
	return { version: idx.launcher?.version ?? '', assets };
}

export async function getModReleases(): Promise<ModRelease[]> {
	const idx = await loadJson<ReleasesIndex>(RELEASES_RAW + 'index.json', 'releases-index.json');
	return (idx.releases ?? []).map((r) => ({ name: r.name, size: r.total_size ?? 0, files: r.total_files_count ?? 0 }));
}

// ------------------------------------------------------------------------------------------------------------------
// media.json: description, tagline, art and screenshots of the mod versions

interface MediaFile {
	versions?: Record<string, { cover?: string; banner?: string; screenshots?: string[]; description?: Localized; tagline?: Localized }>;
}

export interface VersionMedia { name: string; cover: string | null; banner: string | null; screenshots: string[]; description: string; tagline: string }

export async function getMedia(lang: Lang): Promise<Map<string, VersionMedia>> {
	const m = await loadJson<MediaFile>(RELEASES_RAW + 'media.json', 'media.json');
	const out = new Map<string, VersionMedia>();
	for (const [name, v] of Object.entries(m.versions ?? {})) {
		out.set(name, {
			name,
			cover: indexImage(v.cover),
			banner: indexImage(v.banner),
			screenshots: (v.screenshots ?? []).map(indexImage).filter((x): x is string => !!x),
			description: pick(v.description, lang),
			tagline: pick(v.tagline, lang),
		});
	}
	return out;
}

// ------------------------------------------------------------------------------------------------------------------
// news.json: the same rules as the launcher (index_media.rs localize_news): pinned first, then the newest;
// an item without an id or a title is dropped; a link must be https.

interface NewsFile {
	items?: { id: string; date?: string; pinned?: boolean; title?: Localized; summary?: Localized; body?: Localized; image?: string; link?: string; versions?: string[] }[];
}

export interface NewsItem { id: string; date: string; pinned: boolean; title: string; summary: string; body: string; image: string | null; link: string | null; versions: string[] }

export async function getNews(lang: Lang): Promise<NewsItem[]> {
	const f = await loadJson<NewsFile>(RELEASES_RAW + 'news.json', 'news.json');
	const items = (f.items ?? [])
		.map((n) => ({
			id: (n.id ?? '').trim(),
			date: n.date ?? '',
			pinned: !!n.pinned,
			title: pick(n.title, lang),
			summary: pick(n.summary, lang),
			body: pick(n.body, lang),
			image: indexImage(n.image),
			link: n.link && /^https:\/\//.test(n.link) ? n.link : null,
			versions: n.versions ?? [],
		}))
		.filter((n) => {
			const ok = !!(n.id && n.title && /^[\w-][\w.-]*$/.test(n.id));
			if (!ok) console.warn(`[gw-site] news.json: item "${n.id}" skipped (no title or the id is not [A-Za-z0-9_.-])`);
			return ok;
		});
	items.sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.date.localeCompare(a.date));
	return items;
}

// ------------------------------------------------------------------------------------------------------------------
// addon catalog

interface CatalogVersion {
	v: string; tag: string; date?: string; api?: string; size?: number; depends?: string; load_after?: string; conflicts?: string;
	breaks_saves?: boolean; pre?: boolean; assets?: { kind: string; name: string; size?: number; sha256?: string }[];
	/** The game releases the version is made for (`[addon] game` of its manifest); "" or absent — not named. */
	games?: string;
}
interface CatalogAddon {
	id: string; repo: string; rev: string; status?: string; type?: string; tags?: string[]; authors?: string[];
	name?: Localized; summary?: Localized; description?: Localized; icon?: string; screenshots?: string[];
	latest?: CatalogVersion[]; license?: string; links?: { source?: string; homepage?: string; donate?: string };
}
interface CatalogIndex { addons?: CatalogAddon[]; templates?: { asset?: string; catalog?: string } }

/** zip: the archive of a version; a version split into several parts (`.part1.zip`, …) links its release page
 *  instead, `parts` is the number of archives. */
export interface AddonVersion extends CatalogVersion { zip: string | null; parts: number }

export interface Addon {
	id: string; name: string; summary: string; description: string; descriptionBase: string | null; type: string;
	tags: string[]; authors: string[]; icon: string | null; screenshots: string[]; versions: AddonVersion[]; license: string;
	source: string | null; homepage: string | null; repo: string;
}

const TEMPLATE_ASSET = 'https://github.com/{repo}/releases/download/{tag}/{name}';
const TEMPLATE_CATALOG = 'https://raw.githubusercontent.com/{repo}/{rev}/catalog/{path}';
const fill = (tpl: string, v: Record<string, string>) => tpl.replace(/\{(\w+)\}/g, (_, k) => encodeURIComponent(v[k] ?? '').replace(/%2F/g, '/'));
const safeName = (p: string) => /^[\w./-]+$/.test(p) && !p.includes('..');
const httpsOrNull = (u?: string) => (u && /^https:\/\//.test(u) ? u : null);

export async function getAddons(lang: Lang): Promise<Addon[]> {
	const idx = await loadJson<CatalogIndex>(ADDONS_INDEX, 'addons-index.json');
	const tAsset = idx.templates?.asset ?? TEMPLATE_ASSET;
	const tCatalog = idx.templates?.catalog ?? TEMPLATE_CATALOG;
	const list = (idx.addons ?? []).filter((a) => a.status === 'listed' && /^[a-z0-9_]+$/.test(a.id) && /^[\w.-]+\/[\w.-]+$/.test(a.repo));
	const out: Addon[] = [];
	for (const a of list) {
		const catalogUrl = (p: string) => (safeName(p) ? fill(tCatalog, { repo: a.repo, rev: a.rev, path: p }) : null);
		const descFile = pick(a.description, lang);
		const descUrl = descFile ? catalogUrl(descFile) : null;
		const description = descUrl ? (await loadText(descUrl)) ?? '' : '';
		out.push({
			id: a.id,
			name: pick(a.name, lang) || a.id,
			summary: pick(a.summary, lang),
			description,
			// relative images and links of the description resolve against its folder, as in the launcher
			descriptionBase: descUrl ? descUrl.slice(0, descUrl.lastIndexOf('/') + 1) : null,
			type: a.type ?? '',
			tags: a.tags ?? [],
			authors: a.authors ?? [],
			icon: a.icon ? catalogUrl(a.icon) : null,
			screenshots: (a.screenshots ?? []).map(catalogUrl).filter((x): x is string => !!x),
			versions: (a.latest ?? []).map((v): AddonVersion => {
				const all = (v.assets ?? []).filter((x) => safeName(x.name));
				const content = all.filter((x) => x.kind === 'content');
				const files = content.length ? content : all.slice(0, 1);
				if (files.length > 1) {
					return { ...v, zip: `https://github.com/${a.repo}/releases/tag/${encodeURIComponent(v.tag)}`, parts: files.length };
				}
				return { ...v, zip: files[0] ? fill(tAsset, { repo: a.repo, tag: v.tag, name: files[0].name }) : null, parts: files.length };
			}),
			license: a.license ?? '',
			source: httpsOrNull(a.links?.source),
			homepage: httpsOrNull(a.links?.homepage),
			repo: a.repo,
		});
	}
	out.sort((x, y) => (y.versions[0]?.date ?? '').localeCompare(x.versions[0]?.date ?? '') || x.name.localeCompare(y.name));
	return out;
}
