// Where the site is published and where its data comes from. Change here only.

// GitHub Pages of the repo `gw-site` (project site). For a custom domain set SITE_URL=https://<domain> and SITE_BASE=/.
export const SITE_URL = process.env.SITE_URL || 'https://chugunovroman.github.io';
export const SITE_BASE = process.env.SITE_BASE ?? '/gw-site';
export const SITE_REPO = process.env.SITE_REPO || 'ChugunovRoman/gw-site';

// Release index of the launcher: index.json (launcher builds, mod versions), media.json, news.json.
export const RELEASES_RAW = 'https://raw.githubusercontent.com/Global-War-Releases/index/master/';
// Addon catalog index.
export const ADDONS_INDEX = 'https://raw.githubusercontent.com/Global-War-Addons/index/master/index.json';
// All launcher releases (the builds themselves come from index.json `launcher.assets`).
export const LAUNCHER_RELEASES = 'https://github.com/ChugunovRoman/launcher-gw/releases';

export const COMMUNITY = {
	discord: 'https://discord.com/servers/s-t-a-l-k-e-r-global-war-454947294027055114',
	telegram: 'https://t.me/wargreat',
	vk: 'https://vk.com/wargreat',
	github: 'https://github.com/Global-War-Addons',
};
