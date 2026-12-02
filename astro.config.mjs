// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import { SITE_URL, SITE_BASE, SITE_REPO, COMMUNITY } from './site.config.mjs';

export default defineConfig({
	site: SITE_URL,
	base: SITE_BASE,
	trailingSlash: 'always',
	integrations: [
		starlight({
			title: 'Global War',
			description: 'S.T.A.L.K.E.R.: Global War — война фракций в Зоне отчуждения. Новости, аддоны, вики.',
			logo: { src: './src/assets/logo.svg', alt: 'Global War' },
			favicon: '/favicon.svg',
			defaultLocale: 'root',
			locales: {
				root: { label: 'Русский', lang: 'ru' },
				en: { label: 'English', lang: 'en' },
			},
			social: [
				{ icon: 'discord', label: 'Discord', href: COMMUNITY.discord },
				{ icon: 'telegram', label: 'Telegram', href: COMMUNITY.telegram },
				{ icon: 'github', label: 'GitHub', href: COMMUNITY.github },
			],
			editLink: { baseUrl: `https://github.com/${SITE_REPO}/edit/main/` },
			lastUpdated: true,
			// wiki articles: the date of the last edit, old GitLab history included (src/lib/wikiDates.ts)
			routeMiddleware: './src/routeData.ts',
			disable404Route: true,
			customCss: ['@fontsource/inter/400.css', '@fontsource/inter/500.css', '@fontsource/inter/600.css',
				'@fontsource/inter/700.css', '@fontsource/oswald/400.css', '@fontsource/oswald/500.css',
				'@fontsource/oswald/600.css', './src/styles/theme.css'],
			components: {
				Header: './src/components/overrides/Header.astro',
				PageTitle: './src/components/overrides/PageTitle.astro',
				Footer: './src/components/overrides/Footer.astro',
				ThemeProvider: './src/components/overrides/ThemeProvider.astro',
				ThemeSelect: './src/components/overrides/ThemeSelect.astro',
			},
			expressiveCode: {
				themes: ['github-dark-dimmed'],
				styleOverrides: {
					borderRadius: '0',
					borderColor: 'var(--c-line)',
					codeBackground: '#0c0e0f',
					frames: { editorTabBarBackground: '#141718', terminalTitlebarBackground: '#141718' },
				},
			},
			sidebar: [
				{ label: 'Вики', translations: { en: 'Wiki' }, link: '/wiki/' },
				{ label: 'Аддоны', translations: { en: 'Addons' }, collapsed: true, items: [{ autogenerate: { directory: 'wiki/addons' } }] },
				{ label: 'Плагины', translations: { en: 'Plugins' }, collapsed: true, items: [{ autogenerate: { directory: 'wiki/plugins' } }] },
				{ label: 'Фичи движка', translations: { en: 'Engine features' }, collapsed: true, items: [{ autogenerate: { directory: 'wiki/features' } }] },
				{ label: 'Разработка', translations: { en: 'Development' }, collapsed: true, items: [{ autogenerate: { directory: 'wiki/develop' } }] },
			],
		}),
	],
});
