// Which kind of page Starlight renders: a wiki article from the docs collection or one of the site pages
// (StarlightPage in src/pages). Ids have no locale prefix for the root locale and "en/" for English.
export function bareId(id: string): string {
	return id.replace(/^en(\/|$)/, '');
}

export function isWikiArticle(id: string): boolean {
	return bareId(id).startsWith('wiki/');
}

/** The top menu item of a page: home | news | wiki | addons | download | ''. */
export function section(id: string): string {
	const b = bareId(id);
	if (b === '' || b === 'index') return 'home';
	const first = b.split('/')[0];
	return ['news', 'wiki', 'addons', 'download'].includes(first) ? first : '';
}
