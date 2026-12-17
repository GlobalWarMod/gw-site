// UI strings of the site pages (the wiki UI itself is translated by Starlight). Every key in both languages.
export type Lang = 'ru' | 'en';

const ru = {
	'nav.home': 'Главная',
	'nav.news': 'Новости',
	'nav.wiki': 'Вики',
	'nav.addons': 'Аддоны',
	'nav.download': 'Скачать',
	'nav.menu': 'Меню',

	'home.title': 'Global War — война фракций в Зоне',
	'home.kicker.engine': 'OpenXRay 64-bit',
	'home.download': 'Скачать лаунчер',
	'home.openWiki': 'Открыть вики',
	'home.meta.version': 'Последняя версия',
	'home.meta.launcher': 'Лаунчер',
	'home.meta.addons': 'Аддонов в каталоге',
	'home.about': 'О моде',
	'home.f1.t': 'Война за Зону',
	'home.f1.d': 'Фракции сражаются за ресурсы, лагеря, логова и базы. У каждой — свой лидер, цели и стиль боя.',
	'home.f2.t': 'Твои правила',
	'home.f2.d': 'Встроенный редактор фракций, вооружение и тактика бойцов, сценарии после гибели лидера — или «Королевская битва».',
	'home.f3.t': 'От новичка до легенды',
	'home.f3.d': 'Управляй отрядами, развивай фракцию и веди её к полному контролю над Зоной.',
	'home.f4.t': 'OpenXRay 64-bit',
	'home.f4.d': 'Новый движок, переработанные локации, оружейный пак и экипировка для каждой фракции.',
	'home.news': 'Новости',
	'home.allNews': 'Все новости',
	'home.shots': 'Скриншоты',
	'gallery.prev': 'Предыдущий',
	'gallery.next': 'Следующий',
	'gallery.close': 'Закрыть',
	'gallery.open': 'Открыть',
	'gallery.zoomIn': 'Приблизить',
	'gallery.zoomOut': 'Отдалить',
	'gallery.count': 'Скриншот {n} из {total}',
	'gallery.hint': 'Колесо — масштаб · зажатая ЛКМ — перемещение · двойной клик — 1× / 2,5×',
	'cols.hint': 'Потяните, чтобы изменить ширину колонки; двойной клик — сбросить',
	'home.addons': 'Каталог аддонов',
	'home.allAddons': 'Все аддоны',
	'home.wiki.title': 'Вики для авторов и игроков',
	'home.wiki.lead': 'Как сделать аддон, справочник Lua и Plugin API, устройство фич движка.',
	'home.wiki.search': 'Например: event_bus, слоты, пак локаций',
	'home.play.title': 'Играть в Global War',
	'home.play.text': 'Лаунчер сам скачает игру, проверит файлы и поставит аддоны из каталога.',
	'home.play.other': 'Другие платформы и версии',

	'sec.addons': 'Аддоны',
	'sec.plugins': 'Плагины',
	'sec.features': 'Фичи движка',

	'news.title': 'Новости',
	'news.lead': 'Релизы, патчи и дневники разработки. Те же новости, что на главной лаунчера, — публикуются оттуда и появляются здесь сами.',
	'news.all': 'Все',
	'news.common': 'Общие',
	'news.pinned': 'Закреплено',
	'news.read': 'Читать',
	'news.empty.title': 'Новостей пока нет',
	'news.empty.text': 'Новости публикуются из лаунчера и появятся здесь автоматически. Пока можно следить за проектом в сообществе.',
	'news.follow': 'Следить за новостями',
	'news.more': 'Ещё новости',
	'news.back': 'Все новости',
	'news.link': 'Подробнее',
	'news.for': 'Для версий',

	'addons.title': 'Каталог аддонов',
	'addons.lead': 'Аддоны не заменяют файлы игры и ставятся из лаунчера. На сайте — описание, версии и архивы.',
	'addons.publish': 'Как опубликовать свой',
	'addons.search': 'Поиск по названию и описанию',
	'addons.type': 'Тип',
	'addons.tags': 'Теги',
	'addons.shown': 'Показано {n} из {total}',
	'addons.empty.title': 'Ничего не нашлось',
	'addons.empty.text': 'Попробуйте другое слово или сбросьте фильтры.',
	'addons.empty.none': 'В каталоге пока нет аддонов.',
	'addons.reset': 'Сбросить фильтры',
	'addons.make': 'Сделать свой аддон',
	'addons.version': 'Версия',
	'addons.install.title': 'Установка через лаунчер',
	'addons.install.text': 'Найдите аддон в разделе «Аддоны» лаунчера — он сам проверит совместимость и будет обновлять аддон.',
	'addons.zip': 'Скачать .zip',
	'addons.zip.note': 'Архив — для ручной установки и авторов.',
	'addons.zipParts': 'Скачать архивы ({n} шт.)',
	'addons.col.api': 'API',
	'addons.pre': 'бета',
	'addons.noLauncher': 'Лаунчера ещё нет —',
	'addons.downloadIt': 'скачать',
	'addons.api': 'API аддонов',
	'addons.apiFrom': 'от {v}',
	'addons.license': 'Лицензия',
	'addons.source': 'Исходники',
	'addons.versions': 'Версии',
	'addons.col.version': 'Версия',
	'addons.col.date': 'Дата',
	'addons.col.size': 'Размер',
	'addons.depends': 'Зависимости',
	'addons.loadAfter': 'Загружается после',
	'addons.conflicts': 'Конфликтует с',
	'addons.breaksSaves': 'Ломает старые сейвы',
	'addons.games': 'Релиз игры',
	'addons.noGame': 'Релиз игры не указан',
	'addons.noGame.hint': 'Не указан релиз игры, для которого предназначен аддон. Из каталога такой аддон не ставится — нужна версия, где автор укажет релиз.',
	'addons.bug': 'Нашли ошибку?',
	'addons.bug.text': 'Сообщите автору в репозитории аддона и приложите лог игры.',
	'addons.bug.btn': 'Сообщить на GitHub',
	'addons.authors': 'Авторы',

	'dl.title': 'Скачать Global War',
	'dl.lead': 'Игра ставится через лаунчер: он скачает выбранную версию мода, проверит файлы, обновит её и поставит аддоны из каталога.',
	'dl.for': 'Скачать для {os}',
	'dl.exe': 'исполняемый файл',
	'dl.allReleases': 'Все релизы лаунчера',
	'dl.launcher': 'GWD Launcher {v}',
	'dl.arch': '{os} {arch}',
	'arch.windows': 'x64',
	'arch.linux': 'x64',
	'arch.macos': 'Apple Silicon + Intel',
	'dl.or': ' или ',
	'os.windows': 'Windows',
	'os.linux': 'Linux',
	'os.macos': 'macOS',
	'dl.start': 'Как начать',
	'dl.s1.t': 'Скачайте лаунчер',
	'dl.s1.d': 'Файл для {os} — кнопка выше.',
	'dl.s2.t': 'Выберите версию',
	'dl.s2.d': 'Лаунчер покажет все версии мода, скачает выбранную и проверит файлы.',
	'dl.s3.t': 'Играйте',
	'dl.s3.d': 'Аддоны ставятся в лаунчере из каталога, обновления приходят сами.',
	'dl.versions': 'Версии мода в лаунчере',
	'dl.size': '{size} на диске',
	'dl.help': 'Не запускается?',
	'dl.help.logs': 'Логи и разбор вылетов',

	'wiki.title': 'Вики Global War',
	'wiki.lead': 'Как сделать аддон, справочник Lua и Plugin API, устройство фич движка. {n} статей.',
	'wiki.search': 'Поиск по вики: функция, событие, файл…',
	'wiki.start': 'С чего начать',
	'wiki.p1.t': 'Первый аддон',
	'wiki.p1.d': 'Рецепты: от нуля до каталога',
	'wiki.p2.t': 'Lua-механика',
	'wiki.p2.d': 'События, хуки, таймеры, данные в сейве',
	'wiki.p3.t': 'Плагин на C++',
	'wiki.p3.d': 'Быстрый старт, сборка и точка входа плагина',
	'wiki.p4.t': 'Перенос из Anomaly',
	'wiki.p4.d': 'Что переносится как есть и что переделать',
	'wiki.sec.addons': 'Устройство, Lua API, патчи конфигов и рецепты «Как сделать».',
	'wiki.sec.plugins': 'Нативные плагины на C++: события, объекты, НПС, сейв, ImGui.',
	'wiki.sec.features': 'Что умеет движок GW и как это настроить.',
	'wiki.allIn': 'Все статьи раздела',
	'wiki.recent': 'Недавно обновлено',
	'wiki.notTranslated': 'Вики пока только на русском.',

	'nf.title': 'Здесь только аномалии',
	'nf.text': 'Страницы нет: её переместили или переименовали. Попробуйте поиск или вернитесь на главную.',
	'nf.home': 'На главную',

	'foot.note': 'Некоммерческий фанатский мод. S.T.A.L.K.E.R. — торговая марка GSC Game World.',
	'foot.project': 'Проект',
	'foot.authors': 'Авторам',
	'foot.community': 'Сообщество',
	'foot.pluginApi': 'Plugin API',
	'foot.changelog': 'Что нового в API',

	'tag.gameplay': 'Геймплей', 'tag.ui': 'Интерфейс', 'tag.menu': 'Меню', 'tag.npc': 'NPC', 'tag.quests': 'Квесты', 'tag.weather': 'Погода',
	'tag.library': 'Библиотека', 'tag.cheats': 'Отладка', 'tag.survival': 'Выживание', 'tag.hud': 'HUD', 'tag.mutants': 'Мутанты',
	'tag.economy': 'Экономика', 'tag.traders': 'Торговля', 'tag.weapons': 'Оружие', 'tag.armor': 'Броня', 'tag.locations': 'Локации',
	'tag.graphics': 'Графика', 'tag.sounds': 'Звук', 'tag.ai': 'ИИ', 'tag.translation': 'Перевод',
	'type.script': 'Скрипт', 'type.content': 'Контент', 'type.graphics': 'Графика', 'type.audio': 'Звук', 'type.ui': 'Интерфейс',
	'type.localization': 'Перевод', 'type.library': 'Библиотека', 'type.location': 'Локация',
};

const en: typeof ru = {
	'nav.home': 'Home',
	'nav.news': 'News',
	'nav.wiki': 'Wiki',
	'nav.addons': 'Addons',
	'nav.download': 'Download',
	'nav.menu': 'Menu',

	'home.title': 'Global War — a faction war in the Zone',
	'home.kicker.engine': 'OpenXRay 64-bit',
	'home.download': 'Download the launcher',
	'home.openWiki': 'Open the wiki',
	'home.meta.version': 'Latest version',
	'home.meta.launcher': 'Launcher',
	'home.meta.addons': 'Addons in the catalog',
	'home.about': 'About the mod',
	'home.f1.t': 'War for the Zone',
	'home.f1.d': 'Factions fight for resources, camps, lairs and bases. Each has its own leader, goals and combat style.',
	'home.f2.t': 'Your rules',
	'home.f2.d': 'A built-in faction editor, weapons and tactics of fighters, scenarios after a leader dies — or a Battle Royale.',
	'home.f3.t': 'From rookie to legend',
	'home.f3.d': 'Lead squads, grow your faction and take it to full control over the Zone.',
	'home.f4.t': 'OpenXRay 64-bit',
	'home.f4.d': 'A new engine, reworked locations, a weapon pack and gear for every faction.',
	'home.news': 'News',
	'home.allNews': 'All news',
	'home.shots': 'Screenshots',
	'gallery.prev': 'Previous',
	'gallery.next': 'Next',
	'gallery.close': 'Close',
	'gallery.open': 'Open',
	'gallery.zoomIn': 'Zoom in',
	'gallery.zoomOut': 'Zoom out',
	'gallery.count': 'Screenshot {n} of {total}',
	'gallery.hint': 'Wheel — zoom · hold the left button — move · double click — 1× / 2.5×',
	'cols.hint': 'Drag to change the column width; double click to reset',
	'home.addons': 'Addon catalog',
	'home.allAddons': 'All addons',
	'home.wiki.title': 'The wiki for authors and players',
	'home.wiki.lead': 'How to make an addon, the Lua and Plugin API reference and engine features.',
	'home.wiki.search': 'For example: event_bus, slots, location pack',
	'home.play.title': 'Play Global War',
	'home.play.text': 'The launcher downloads the game, checks the files and installs addons from the catalog.',
	'home.play.other': 'Other platforms and versions',

	'sec.addons': 'Addons',
	'sec.plugins': 'Plugins',
	'sec.features': 'Engine features',

	'news.title': 'News',
	'news.lead': 'Releases, patches and dev diaries. The same news as on the launcher home — published from there and shown here automatically.',
	'news.all': 'All',
	'news.common': 'General',
	'news.pinned': 'Pinned',
	'news.read': 'Read',
	'news.empty.title': 'No news yet',
	'news.empty.text': 'News is published from the launcher and will show up here automatically. Meanwhile follow the project in the community.',
	'news.follow': 'Follow the news',
	'news.more': 'More news',
	'news.back': 'All news',
	'news.link': 'Read more',
	'news.for': 'For versions',

	'addons.title': 'Addon catalog',
	'addons.lead': 'Addons do not replace game files and are installed from the launcher. Here: descriptions, versions and archives.',
	'addons.publish': 'Publish your own',
	'addons.search': 'Search by name and description',
	'addons.type': 'Type',
	'addons.tags': 'Tags',
	'addons.shown': 'Shown {n} of {total}',
	'addons.empty.title': 'Nothing found',
	'addons.empty.text': 'Try another word or reset the filters.',
	'addons.empty.none': 'The catalog has no addons yet.',
	'addons.reset': 'Reset filters',
	'addons.make': 'Make your own addon',
	'addons.version': 'Version',
	'addons.install.title': 'Install from the launcher',
	'addons.install.text': 'Find the addon in the “Addons” section of the launcher — it checks compatibility and keeps the addon updated.',
	'addons.zip': 'Download .zip',
	'addons.zip.note': 'The archive is for manual installation and authors.',
	'addons.zipParts': 'Download archives ({n})',
	'addons.col.api': 'API',
	'addons.pre': 'beta',
	'addons.noLauncher': 'No launcher yet —',
	'addons.downloadIt': 'download it',
	'addons.api': 'Addons API',
	'addons.apiFrom': '{v}+',
	'addons.license': 'License',
	'addons.source': 'Source',
	'addons.versions': 'Versions',
	'addons.col.version': 'Version',
	'addons.col.date': 'Date',
	'addons.col.size': 'Size',
	'addons.depends': 'Depends on',
	'addons.loadAfter': 'Loads after',
	'addons.conflicts': 'Conflicts with',
	'addons.breaksSaves': 'Breaks old saves',
	'addons.games': 'Game release',
	'addons.noGame': 'Game release not set',
	'addons.noGame.hint': 'The addon does not name the game release it is made for. Such an addon is not installed from the catalog — a version that names the release is needed.',
	'addons.bug': 'Found a bug?',
	'addons.bug.text': 'Tell the author in the addon repository and attach the game log.',
	'addons.bug.btn': 'Report on GitHub',
	'addons.authors': 'Authors',

	'dl.title': 'Download Global War',
	'dl.lead': 'The game is installed by the launcher: it downloads the chosen version of the mod, checks and updates the files and installs addons from the catalog.',
	'dl.for': 'Download for {os}',
	'dl.exe': 'executable',
	'dl.allReleases': 'All launcher releases',
	'dl.launcher': 'GWD Launcher {v}',
	'dl.arch': '{os} {arch}',
	'arch.windows': 'x64',
	'arch.linux': 'x64',
	'arch.macos': 'Apple Silicon + Intel',
	'dl.or': ' or ',
	'os.windows': 'Windows',
	'os.linux': 'Linux',
	'os.macos': 'macOS',
	'dl.start': 'Getting started',
	'dl.s1.t': 'Get the launcher',
	'dl.s1.d': 'A file for {os} — the button above.',
	'dl.s2.t': 'Pick a version',
	'dl.s2.d': 'The launcher lists all versions of the mod, downloads the chosen one and checks the files.',
	'dl.s3.t': 'Play',
	'dl.s3.d': 'Addons are installed in the launcher from the catalog, updates arrive by themselves.',
	'dl.versions': 'Mod versions in the launcher',
	'dl.size': '{size} on disk',
	'dl.help': 'Does not start?',
	'dl.help.logs': 'Logs and crash analysis',

	'wiki.title': 'Global War wiki',
	'wiki.lead': 'How to make an addon, the Lua and Plugin API reference and engine features. {n} articles.',
	'wiki.search': 'Search the wiki: function, event, file…',
	'wiki.start': 'Where to start',
	'wiki.p1.t': 'First addon',
	'wiki.p1.d': 'Recipes: from zero to the catalog',
	'wiki.p2.t': 'Lua mechanics',
	'wiki.p2.d': 'Events, hooks, timers, data in saves',
	'wiki.p3.t': 'C++ plugin',
	'wiki.p3.d': 'Quick start, build and the plugin entry point',
	'wiki.p4.t': 'Port from Anomaly',
	'wiki.p4.d': 'What works as is and what to redo',
	'wiki.sec.addons': 'Structure, Lua API, config patches and how-to recipes.',
	'wiki.sec.plugins': 'Native C++ plugins: events, objects, NPCs, saves, ImGui.',
	'wiki.sec.features': 'What the GW engine can do and how to set it up.',
	'wiki.allIn': 'All articles of the section',
	'wiki.recent': 'Recently updated',
	'wiki.notTranslated': 'Some articles are not translated yet: they are shown in Russian.',

	'nf.title': 'Only anomalies here',
	'nf.text': 'The page does not exist: it was moved or renamed. Try the search or go to the home page.',
	'nf.home': 'Home',

	'foot.note': 'A non-commercial fan mod. S.T.A.L.K.E.R. is a trademark of GSC Game World.',
	'foot.project': 'Project',
	'foot.authors': 'For authors',
	'foot.community': 'Community',
	'foot.pluginApi': 'Plugin API',
	'foot.changelog': 'What is new in the API',

	'tag.gameplay': 'Gameplay', 'tag.ui': 'Interface', 'tag.menu': 'Menu', 'tag.npc': 'NPC', 'tag.quests': 'Quests', 'tag.weather': 'Weather',
	'tag.library': 'Library', 'tag.cheats': 'Debug', 'tag.survival': 'Survival', 'tag.hud': 'HUD', 'tag.mutants': 'Mutants',
	'tag.economy': 'Economy', 'tag.traders': 'Trade', 'tag.weapons': 'Weapons', 'tag.armor': 'Armor', 'tag.locations': 'Locations',
	'tag.graphics': 'Graphics', 'tag.sounds': 'Sound', 'tag.ai': 'AI', 'tag.translation': 'Translation',
	'type.script': 'Script', 'type.content': 'Content', 'type.graphics': 'Graphics', 'type.audio': 'Audio', 'type.ui': 'Interface',
	'type.localization': 'Translation', 'type.library': 'Library', 'type.location': 'Location',
};

const dict = { ru, en };
export type Key = keyof typeof ru;

export function t(lang: Lang, key: Key, vars: Record<string, string | number> = {}): string {
	const s: string = dict[lang][key] ?? dict.ru[key] ?? key;
	return s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
}

/** A label of a dictionary key that may be missing (tags and types come from data). */
export function tOpt(lang: Lang, key: string, fallback: string): string {
	return (dict[lang] as Record<string, string>)[key] ?? fallback;
}

/** Display name of a launcher platform of the release index ("windows" -> "Windows"); unknown ones as they are. */
export function osName(lang: Lang, platform: string): string {
	return tOpt(lang, `os.${platform}`, platform);
}

export function langOf(locale: string | undefined): Lang {
	return locale === 'en' ? 'en' : 'ru';
}

/** Site URL of a path in a language: path without a leading slash, e.g. "news/" -> "/gw-site/en/news/". */
export function href(lang: Lang, path = ''): string {
	const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
	return base + (lang === 'en' ? 'en/' : '') + path.replace(/^\//, '');
}

/** A file in public/. */
export function asset(path: string): string {
	return import.meta.env.BASE_URL.replace(/\/?$/, '/') + path.replace(/^\//, '');
}

export function plural(lang: Lang, n: number, forms: [string, string, string] | [string, string]): string {
	if (lang === 'en') return n === 1 ? forms[0] : forms[1];
	const [one, few, many] = forms as [string, string, string];
	const m10 = n % 10, m100 = n % 100;
	if (m10 === 1 && m100 !== 11) return one;
	if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
	return many;
}

export function articles(lang: Lang, n: number): string {
	return `${n} ${plural(lang, n, lang === 'en' ? ['article', 'articles'] : ['статья', 'статьи', 'статей'])}`;
}

export function formatDate(lang: Lang, iso: string): string {
	const d = new Date(iso.length === 10 ? iso + 'T00:00:00Z' : iso);
	if (Number.isNaN(d.getTime())) return iso;
	return d.toLocaleDateString(lang === 'en' ? 'en-GB' : 'ru-RU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

export function formatSize(lang: Lang, bytes: number): string {
	const units = lang === 'en' ? ['B', 'KB', 'MB', 'GB'] : ['Б', 'КБ', 'МБ', 'ГБ'];
	let v = bytes, i = 0;
	while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
	const num = v.toLocaleString(lang === 'en' ? 'en-GB' : 'ru-RU', { maximumFractionDigits: v < 10 && i > 0 ? 1 : 0 });
	return `${num} ${units[i]}`;
}
