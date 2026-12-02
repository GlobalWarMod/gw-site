// Starlight route middleware: the "Last updated" date of wiki articles (see src/lib/wikiDates.ts).
import { defineRouteMiddleware } from '@astrojs/starlight/route-data';
import { wikiUpdated } from './lib/wikiDates';

export const onRequest = defineRouteMiddleware((context) => {
	const route = context.locals.starlightRoute;
	const entry = route.entry;
	if (!entry?.filePath?.includes('content/docs/wiki/')) return;
	const date = wikiUpdated(entry as { filePath?: string; data: { importedUpdated?: Date } });
	if (date) route.lastUpdated = date;
});
