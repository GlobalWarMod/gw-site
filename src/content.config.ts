import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { docsLoader, i18nLoader } from '@astrojs/starlight/loaders';
import { docsSchema, i18nSchema } from '@astrojs/starlight/schema';

export const collections = {
	docs: defineCollection({
		loader: docsLoader(),
		// importedUpdated: the date of the last edit in the old GitLab wiki (written by scripts/import_wiki.py)
		schema: docsSchema({ extend: z.object({ importedUpdated: z.coerce.date().optional() }) }),
	}),
	// overrides of the Starlight UI strings (src/content/i18n/<lang>.json)
	i18n: defineCollection({ loader: i18nLoader(), schema: i18nSchema() }),
};
