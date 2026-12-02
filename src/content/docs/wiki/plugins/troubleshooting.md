---
title: "Плагины: диагностика и ошибки"
description: "Префикс строки: — информация, ~ — предупреждение, ! — ошибка."
sidebar:
  label: "Диагностика и ошибки"
  order: 40
importedUpdated: 2026-11-20
---

## Где смотреть

- **Лог игры:** `GlobalWar/appdata/logs/openxray_<имя пользователя>.log`. В файле хранятся несколько последних запусков (по умолчанию 5, ключ `-log_history N`), каждый начинается строкой `========== Game started: <время> ==========`: читайте лог от последней такой строки. Ищите по `[addons]`, `[addon:`, `[plugin:` и, если плагин упал, `[crash]`.
- **Команда `addon_list`** в игровой консоли: список аддонов, состояние плагинов (в том числе `crashed`) и причина отказа или падения; под списком — легенда `- [addons] legend:` с расшифровкой показанных состояний (тексты — "[Состояния аддона и плагина](../loading/#состояния-аддона-и-плагина)").
- **Команда `script_call_list`**: сколько раз и как долго плагины вызывают Lua (`script_call`) и Lua вызывает плагины (`plugins.call`), по функциям; `script_call_list reset` обнуляет счётчики.
- **Ключ запуска `-addon_debug`:** отладочные сообщения хоста (какие корни просматриваются, какие папки с несколькими аддонами внутри не загружаются) и сообщения плагинов уровня `GWP_LOG_DEBUG`.
- **Ключ запуска `-addon_rehash`:** SHA-256 библиотек плагинов считается заново, кэш хешей прошлого запуска (`appdata\cache\plugins\<id>\<name>_<размер>_<время>.sha256`) не читается. Нужен, если подозреваете, что кэш врёт (например, файл библиотеки подменили с тем же размером и временем); см. "[Проверка библиотеки](../loading/#проверка-библиотеки-plugin_sha256-и-plugin_consent)".
- **Error List Visual Studio** — для ошибок сборки.

## Теги в логе

| Тег | Кто пишет | Пример |
|---|---|---|
| `[addons]` | хост аддонов движка, общие сообщения | `* [addons] 2 addon(s) found, 2 active, 1 plugin(s) loaded` |
| `[addon:<id>]` | хост, сообщения о конкретном аддоне; ошибки Lua в колбэках аддона, которые база вызывает защищённо (`! [addon:<id>] <что упало> failed:` со стеком, см. "[Защищённые вызовы колбэков](../../addons/lua/#защищённые-вызовы-колбэков)") | `* [addon:my_first_plugin] plugin 'my_first_plugin' loaded (built with Plugin API 0.1.0, engine 0.1.0): ...` |
| `[plugin:<id>]` | сам плагин через `log` | `* [plugin:my_first_plugin] hello from my first plugin` |
| `[events]` | шина событий движка | `~ [events] Lua: emit of undeclared event 'my_event' (...)` |
| `[data]` | шина данных движка | `! [data] data_bus.set: the key must be a string "<owner>/<name>", got speed` |
| `[timers]` | таймеры движка | `! [timers] timer_bus.start: the key must be a string "<owner>/<name>", got visitor` |
| `[ini]` | чтение конфигов плагинами | `~ [ini] ini_read_string: the section handle is stale (its file was closed or the configs were reloaded), resolve it again` |
| `[console]` | переменные и команды консоли у плагинов | `! [plugin:my_addon] cvar_register_int('speed'): the name of a console variable must start with 'my_addon_'` |
| `[callbacks]` | решения движка: фильтры врагов, экстраполяция пути | `! [callbacks] enemy_filter_register called outside the main thread, ignored` |
| `[goap]` | нативные эвалюаторы и планировщики плагинов | `- [goap] 1 native evaluator(s):` |
| `[npc]`, `[script]` | состояние НПС и вызов Lua из плагина | `! [script] script_call called outside the main thread, ignored` |
| `[plugins]` | вызов функций плагинов из Lua (`plugins.call`); исключения C++, вылетевшие из функций плагинов | `! [plugins] plugins.call: no exported function 'my_addon.distance' (logged once)` |
| `[crash]` | обработчик падений движка; для плагина — аппаратное исключение внутри его библиотеки (игра при этом продолжается) | `! [crash] reason: plugin library my_addon_123_456.dll crashed in enemy filter; caught, the game goes on without the plugin` |
| `[npc_body]`, `[npc_sight]`, `[npc_anim]`, `[inventory]`, `[smart_cover]` | управление сталкером из плагина | `! [npc_sight] npc_set_sight_object called outside the main thread, ignored` |

Префикс строки: `*` — информация, `~` — предупреждение, `!` — ошибка.

Перед загрузкой каждой библиотеки движок пишет `Loading module: <путь к копии в кэше>`. Если ОС не смогла загрузить файл, следом идёт `! Failed to load module:` с системной причиной.

## Сообщения хоста и что с ними делать

### Ошибки манифеста

Аддон помечается `failed`, в логе `! [addon:<имя папки>] <причина>: <путь к addon.ltx>`. Если аддон записан в списке лаунчера `appdata/addons.ltx`, в теге вместо имени папки — id из списка.

| Причина | Что сделать |
|---|---|
| `cannot read manifest` | проверьте права на файл и что это обычный файл, а не папка |
| `manifest syntax error: <что> (line N)` | исправьте указанную строку: закройте `[`, уберите текст после `]`, `#include` и наследование `[a]:b` не поддерживаются (любая строка с `#` в начале — ошибка), значения должны быть внутри секции |
| `manifest has no [addon] id` | добавьте секцию `[addon]` с полем `id`; пустое значение `id =` считается отсутствующим |
| `invalid [addon] id '...' (allowed: a-z 0-9 _ , up to 64 chars)` | оставьте в `id` только строчные латинские буквы, цифры и `_` |
| `invalid [addon] depends: '...': ...` | исправьте `depends` по синтаксису из "[Манифест аддона](../manifest/#зависимости-depends)" |
| `missing dependency '<id>'`, `dependency '<id>' is disabled`, `dependency '<id>' failed (...)`, `dependency '<id>' is version ...`, `dependency cycle among: ...` | установите или включите нужный аддон подходящей версии; строка в логе — `! [addon:<id>] failed: <причина>` |
| `[plugin] section has no name` | добавьте `name` в секцию `[plugin]` |
| `invalid [plugin] name '...'` | имя библиотеки — только `a-z`, `0-9`, `_`; переименуйте цель в `CMakeLists.txt` и файл |
| `invalid [plugin] api_min '...' (expected MAJOR.MINOR.PATCH)` / `invalid [addon] api_min '...' (expected MAJOR.MINOR.PATCH)` | запишите версию как `0.1.0`: от одного до трёх чисел через точку, без других символов (`1.2x`, `1..2`, `+0.1.0`, `0x2`, `1 2` — ошибки), `MAJOR` и `MINOR` до 1023, `PATCH` до 4095. Пустое `api_min =` ошибкой не считается: требования нет. См. "[Секция plugin](../manifest/#секция-plugin)" |
| `needs Addons API <api_min>, engine has <версия>` | `[addon] api_min` новее движка при том же мажоре: обновите игру или понизьте `api_min`, если аддон не использует новые функции; строка в логе — `! [addon:<id>] failed: <причина>` |
| `built for Addons API <мажор>.x, engine has <версия>` | аддон сделан под другой мажор Addons API (до 1.0 мажор — пара `0.x`): нужна версия аддона под этот движок; зависящие от него аддоны получают `dependency '<id>' failed (...)` |

Неизвестный `type` — не ошибка, а предупреждение `~ [addon:<id>] unknown [addon] type '...' (known: ...), treated as content`: аддон работает как `content`. Исправьте значение, если это опечатка.

Другие предупреждения манифеста. Аддон с ними работает:

| Сообщение | Что значит | Что сделать |
|---|---|---|
| `~ [addon:<id>] [addon] version '<версия>' is not MAJOR.MINOR.PATCH (numbers): version conditions of other addons on it never hold` | версия записана не тремя числами (`1.0`, `1.0.0-beta`, `v1`). Аддоны, у которых в `depends` стоит условие версии на этот аддон, получат `failed` с причиной `dependency '<id>' has version '...' (not MAJOR.MINOR.PATCH), needed: ...` | запишите версию тремя числами: `1.0.0` |
| `~ [addon:<id>] [plugin] api_min '<строка>' is not MAJOR.MINOR.PATCH, read as <версия>` (так же `[addon] api_min`) | сокращённая запись `api_min` (`1`, `1.2`); недостающие числа — `0` | запишите три числа: `0.1.0` (каталог принимает только такую запись) |
| `~ [addon:<id>] manifest has no [addon] type, treated as content (set type = <one of: ...>; the catalog requires it)` | в `[addon]` нет `type` или он пустой; аддон работает как `content` | добавьте `type` из списка в сообщении: без него каталог аддон не примет |
| `~ [addon:<id>] [addon] conflicts: '<другой id>' <версия> is active too (rule '<правило>'). Both are loaded: the engine switches neither off, the launcher decides - switch one of them off there (addon_list, addons_report.json: conflicts)` | оба аддона несовместимой пары включены (ручная установка, `-addon_dir`). Движок загружает оба и никого не выключает: решает лаунчер, он такую пару при установке отклоняет с `ADDONS_ERR_CONFLICT`. Пару видно в `addon_list` (строка `conflicts with:`) и в `addons_report.json` (поле `conflicts`) | выключить один из пары в лаунчере; см. "[Несовместимые аддоны: conflicts](../manifest/#несовместимые-аддоны-conflicts)" |
| `~ [addon:<id>] invalid [addon] conflicts, ignored: <ошибка>` / `~ [addon:<id>] [addon] conflicts names the addon itself, that entry is ignored` | ошибка синтаксиса `conflicts` (он как у `depends`) или аддон назвал сам себя; поле (запись) не учитывается, аддон работает | исправить строку: `conflicts = other_addon, old_lib <2.0.0` |
| `~ [addon:<id>] [addon] game_version is empty, ignored (set the release tag of the game, v1.4.0, or remove the line)` | `game_version =` без значения: поле не задано | впишите тег релиза игры или удалите строку |
| `~ [addon:<id>] [plugin] required = '<значение>' is not a boolean (true or false), taken as false` | опечатка в `required` (`ture`); плагин считается необязательным | `true`/`false` (принимаются и `on`/`off`, `yes`/`no`, `1`/`0`) |
| `~ [addon:<id>] [plugin] '<ключ>' is not a key the engine reads (name, api_min, required), ignored` | незнакомый ключ в `[plugin]`, обычно опечатка (`requried`, `apimin`): его значение не действует | исправьте имя ключа |
| `~ [addon:<id>] folder '<имя>' at the root of the addon is not mounted: the content of an addon lies in gamedata\ (move it to <папка>gamedata\<имя>\)` | в корне аддона лежит папка контента (`ai`, `anims`, `configs`, `levels`, `meshes`, `scripts`, `shaders`, `sounds`, `spawns`, `textures`), а движок монтирует только `<аддон>\gamedata\`. Папку, на которую указывает `files` секции `[slot.*]`, движок не трогает | перенесите папку в `gamedata\` аддона |

### Аддон пропущен

`~ [addon:<id>] duplicate id, first found at <папка> (skipped <папка>)` — два аддона с одинаковым `id`. Работает первый найденный. Переименуйте `id` или удалите копию. Частая причина — рабочая копия аддона, подключённая ключом `-addon_dir`, и тот же аддон в `GlobalWar\addons\`: корни из `-addon_dir` просматриваются первыми, поэтому работает копия из них.

### Аддон выключен

`disabled` в `addon_list` — аддон выключен в списке лаунчера `appdata/addons.ltx` (`disabled in appdata/addons.ltx`) или папка есть в `GlobalWar\addons\`, а в списке её нет (`not listed in appdata/addons.ltx (enable it in the launcher; while developing, ...)`). Включите аддон в лаунчере. Свой аддон в разработке держите в отдельной папке и подключайте ключом `-addon_dir <папка с аддонами>`: такие аддоны включены всегда, список на них не действует. См. "[Список аддонов от лаунчера](../loading/#список-аддонов-от-лаунчера)".

### Список аддонов лаунчера

Сообщения о файле `appdata/addons.ltx`, который пишет лаунчер. Как движок его читает — "[Список аддонов от лаунчера](../loading/#список-аддонов-от-лаунчера)".

| Сообщение | Что случилось | Что сделать |
|---|---|---|
| `! [addons] appdata/addons.ltx: <ошибка>; the addon folders are scanned as without the file, plugins are not loaded`, где `<ошибка>` — `cannot get the status of the file: <почему>`, `not a file`, `cannot read the file`, `syntax error: <что> (line N)` (в том числе строка с `#` в начале) или `the file has no section (empty, or only comments): it is damaged, start the launcher to write it again` | файл есть, но не читается, в нём синтаксическая ошибка или нет ни одной секции (0 байт, только комментарии — запись оборвал сбой). Аддоны ищутся по папкам, как без файла (их контент и Lua работают), но **плагины не загружаются ни у одного аддона**, включая `-addon_dir`: причина `appdata/addons.ltx cannot be read: plugins are not loaded`, аддон с `required = true` — `failed`. `addon_list` пишет эту причину строкой `! [addons] ...` под заголовком | исправьте строку из сообщения или удалите файл и дайте лаунчеру записать его заново (файл без секций лаунчер перезапишет при следующем изменении на вкладке «Аддоны») |
| `! [addons] appdata/addons.ltx: cannot read the file, [<секция>] <ключ> is not saved` / `! [addons] appdata/addons.ltx: the file has no section (damaged), [<секция>] <ключ> is not saved: start the launcher to write it again` | игра хотела записать выбор в `[slots]` или `[conflicts]`, а файл есть, но не читается или в нём нет ни одной секции; файл не пересоздаётся, выбор не сохранён | как в строке выше |
| `~ [addons] appdata/addons.ltx: format '<номер>', this engine reads format 1: what it does not know is ignored` | лаунчер записал файл другого формата; незнакомые ключи и секции пропускаются | обновите движок или лаунчер |
| `~ [addons] appdata/addons.ltx: unknown section [<имя>], ignored` | секция не `[addons]` и не `[addon.<id>]` | исправьте имя секции |
| `~ [addons] appdata/addons.ltx: [<секция>]: invalid addon id (allowed: a-z 0-9 _ , up to 64 chars), ignored` | в `[addon.<id>]` недопустимый id | исправьте id: тот же, что в `[addon] id` манифеста |
| `~ [addons] appdata/addons.ltx: [<секция>] is listed twice, the first one counts` | секция аддона повторяется; действует первая | удалите повтор |
| `~ [addons] appdata/addons.ltx: [<секция>]: unknown trust '<значение>' (first_party, index, local), taken as local` | неизвестный уровень доверия | `first_party`, `index` или `local` |
| `~ [addons] appdata/addons.ltx: [<секция>]: plugin_sha256 is not 64 hex digits: the plugin of the addon is not loaded` (так же `plugin_consent` у `trust = local`) | хеш записан не 64 шестнадцатеричными цифрами. Испорченный хеш не совпадёт ни с одной библиотекой: плагин получает отказ (см. причины в "[Плагин не загрузился](#плагин-не-загрузился)"), без проверки он не загружается | запишите SHA-256 библиотеки целиком или дайте лаунчеру записать файл заново |
| `~ [addons] appdata/addons.ltx: [<секция>]: plugin_consent is not 64 hex digits, ignored (the trust of the addon does not use it)` | испорченный `plugin_consent` у `first_party` или `index`: им он не нужен, значение отброшено | удалите строку |
| `~ [addon:<id>] plugin '<name>' is loaded unchecked: the addon is not in appdata/addons.ltx (-addon_dir or no launcher list), so neither plugin_sha256 nor plugin_consent applies` | аддон не из списка лаунчера (списка нет или папка подключена через `-addon_dir`): хеш плагина не сверяется | ничего, если это ваша папка разработки; иначе установите аддон через лаунчер |
| `~ [addon:<id>] plugin '<name>' is loaded unchecked: appdata/addons.ltx gives no plugin_sha256` | официальный аддон (`trust = first_party`) в списке без `plugin_sha256`: лаунчер не знает хеш этой библиотеки (манифест релиза без `first_party_plugins`, установленный патч, которого нет в индексе, офлайн без кэша индекса). Хеш лаунчер берёт только из манифеста игры, не с диска | ничего; хеш появится, когда лаунчер получит манифест или индекс с ним |
| `! [addon:<id>] listed in appdata/addons.ltx, but the folder has no addon.ltx: <папка>` (или `... no addon.ltx (it lies one level deeper, in <подпапка>: move the contents of that folder up): <папка>`) | в папке из `path` нет манифеста; аддон `failed`. Со второй формой — манифест в единственной подпапке: архив распакован в папку с тем же именем | исправьте `path` или переустановите аддон; во втором случае поднимите содержимое подпапки на уровень выше |
| `! [addon:<id>] listed in appdata/addons.ltx, but its folder cannot be resolved: <почему>` | `path` не превратить в папку: начинается с `$` без второго `$`, алиаса нет в `fsgame.ltx`, `path` пуст, а папка аддонов игры не найдена, или `path is not UTF-8 (...)` — файл сохранён не в UTF-8; аддон `failed` | исправьте `path`; файл сохраните в UTF-8 или удалите аддон в лаунчере и добавьте заново |
| `! [addon:<id>] appdata/addons.ltx lists this folder as '<id секции>', its addon.ltx has id '<id манифеста>': <папка>` | в папке лежит другой аддон, чем записано в списке; аддон `failed` | список устарел: пусть лаунчер перепишет его |

Выключенные и не внесённые в список аддоны описаны выше, в "[Аддон выключен](#аддон-выключен)".

### Плагин не загрузился

Если `[plugin] required = false`, аддон остаётся рабочим:

```
~ [addon:<id>] works without plugin '<name>': <причина>
```

Если `required = true`, аддон выключается:

```
! [addon:<id>] failed, required plugin '<name>' unavailable: <причина>
```

| Причина | Что случилось | Что сделать |
|---|---|---|
| `plugins of catalog addons are not loaded yet (trust = index)` | аддон установлен из каталога: плагины таких аддонов пока не загружаются (каталог не собирает их из исходников) | ничего: аддон работает без плагина, а с `required = true` — не работает, пока каталог не начнёт собирать плагины |
| `plugin requires Plugin API X, engine has Y` | в `[plugin] api_min` (а если его нет — в `[addon] api_min`, который действует вместо него) указана версия новее, чем в движке, при том же мажоре | обновите движок или понизьте `api_min`, если плагин не использует новые функции |
| `plugin built for Plugin API 0.2.x, engine has 0.1.0` | `[plugin] api_min` (или унаследованный `[addon] api_min`) другого мажора (до 1.0 мажор — пара `0.x`): плагин сделан под другую версию Plugin API | нужна версия аддона под этот движок (или игра под этот аддон) |
| `plugin hash mismatch: appdata/addons.ltx has plugin_sha256 <12 цифр>..., the library has <12 цифр>... (reinstall or update the addon in the launcher; two game folders sharing one appdata folder are not supported)` | библиотека отличается от той, хеш которой записал лаунчер: её заменили или пересобрали. Срабатывает и при `plugin_reload`, и при перезапуске после падения. Другая причина — две папки игры с одной общей папкой `appdata` (список пишет лаунчер одной копии, а грузит другая): так делать нельзя, это не поддерживается | игроку — проверить файлы игры в лаунчере: хеш официальных аддонов лаунчер берёт из манифеста релиза и патчей, поэтому подменённая вручную официальная DLL не загрузится; у каждой копии игры должна быть своя `appdata`; разработчику — подключать рабочую папку через `-addon_dir`, см. "[Проверка библиотеки](../loading/#проверка-библиотеки-plugin_sha256-и-plugin_consent)" |
| `the player did not agree to load the plugin of a local addon (no plugin_consent in appdata/addons.ltx): start the game from the launcher and allow the plugin when it asks; while developing, ...` | локальный аддон (`trust = local`) из списка, а игрок не согласился загрузить его плагин | дать согласие в лаунчере; при разработке — держать аддон в своей папке и запускать игру с `-addon_dir <эта папка>` |
| `the plugin library changed after the player agreed: plugin_consent <12 цифр>..., the library has <12 цифр>... (the launcher asks again)` | библиотека локального аддона изменилась после согласия игрока | дать согласие в лаунчере заново |
| `plugin hash mismatch: plugin_sha256 in appdata/addons.ltx is not 64 hex digits` | значение `plugin_sha256` в списке испорчено | дайте лаунчеру записать файл заново или исправьте значение |
| `plugin_consent in appdata/addons.ltx is not 64 hex digits: taken as a consent to another library (the launcher asks again)` | у локального аддона испорчено значение `plugin_consent` | дать согласие в лаунчере заново |
| `appdata/addons.ltx cannot be read: plugins are not loaded` | список лаунчера есть, но не читается: см. первую строку таблицы "[Список аддонов лаунчера](#список-аддонов-лаунчера)" | исправьте или удалите `appdata/addons.ltx` |
| `cannot read the plugin library to check its SHA-256` | библиотеку не удалось прочитать для подсчёта хеша | проверьте права на файл и не держит ли его другая программа |
| `cannot open the copy of the plugin library in the cache for the check (<путь>): another program has it open for writing or deleting` | копию в `appdata\cache\plugins\<id>\` держит открытой на запись или удаление другая программа (антивирус, синхронизация папки). Копия открывается на время от проверки хеша до загрузки, чтобы её нельзя было подменить | закройте программу, которая держит файл; при закрытой игре можно удалить `appdata\cache\plugins` |
| `the copy of the plugin library in the cache differs from the library (<путь>), its SHA-256 is not checked` | только что сделанная копия в `appdata\cache\plugins\<id>\` не совпала по хешу с библиотекой (библиотеку меняли во время копирования, сбой диска) | закройте игру, удалите `appdata\cache\plugins` и запустите снова |
| `cannot read the copy of the plugin library in the cache to check its SHA-256 (<путь>)` | только что сделанную копию не удалось прочитать для сверки | проверьте, не держит ли файл антивирус; при закрытой игре удалите `appdata\cache\plugins` |
| `no build for windows/x64 (<путь>)` | нет файла библиотеки под текущую платформу | соберите плагин (F5 или `build_plugins.cmd`); проверьте, что `[plugin] name` совпадает с именем файла |
| `cannot stat plugin library` | файл есть, но недоступен | проверьте права на файл |
| `cannot create plugin cache directory` / `cannot copy plugin library to cache` | не удалось записать в `appdata\cache\plugins\` | проверьте свободное место и права на папку `appdata` |
| `cannot load library <путь>` | ОС не загрузила DLL; системная причина — строкой выше, после `Failed to load module` | чаще всего не хватает зависимой DLL (например, Debug-рантайма `vcruntime140d.dll` вне машины разработчика) или библиотека собрана под другую архитектуру. Свои DLL рядом с плагином класть бесполезно: движок загружает копию из `appdata\cache\plugins\<id>\`, а туда копируется только сама `<name>.dll` — соседние DLL из `bin/<ОС>/<архитектура>/` загрузчик ОС не найдёт (ошибка 126), и по `plugin_sha256` они не сверяются | линкуйте зависимости статически (как общий код из `addons/shared/`) или загружайте их сами по полному пути от `addon_dir()` |
| `entry point 'gwp_plugin_init' not exported` | в библиотеке нет точки входа | объявите функцию макросом `GWP_PLUGIN_INIT`; не переименовывайте её |
| `version mismatch: the plugin is built with Plugin API <версия> (<мажор>), the engine has <версия> (<мажор>): rebuild the plugin ...` | экспортированная плагином константа `gwp_plugin_api_built` (версия заголовков сборки) другого мажора, чем движок (до 1.0 мажор — пара `0.x`). Движок проверяет её сразу после загрузки библиотеки и `gwp_plugin_init` не вызывает | пересоберите плагин с `gwp_api.h` этого движка или поставьте версию аддона под него |
| `the Plugin API the plugin is built for is unknown: the library exports no gwp_plugin_api_built and addon.ltx has no api_min ([plugin] or [addon]), so it is not run (...)` | точка входа написана без `GWP_PLUGIN_INIT` / `GWP_DEFINE_PLUGIN` (или со старым заголовком), а в манифесте нет `api_min` ни в `[plugin]`, ни в `[addon]`: версию плагина узнать неоткуда | объявите точку входа макросом и пересоберите плагин или впишите `api_min` (в `[plugin]` или в `[addon]`) — версию Plugin API, с которой он собран |
| `gwp_plugin_init crashed` / `crashed in <что> during gwp_plugin_init` | `gwp_plugin_init` упал (исключение C++ или аппаратное исключение внутри библиотеки) или упала функция плагина, которую движок вызвал изнутри неё (например, `on_spawn` биндера); `on_unload` не вызывается | разберите стек выше в логе, см. "[Падение плагина](#падение-плагина)" |
| `gwp_plugin_init returned N (the plugin refused to load: its lines above in the log may say why)` | плагин сам отказался загружаться, `N` — код `GwpResult` | смотрите сообщения `[plugin:<id>]` выше: плагин обычно пишет причину сам |
| `gwp_plugin_init returned 2 (GWP_ERROR_VERSION_MISMATCH): the plugin refuses Plugin API <версия> of the engine (its line above may say why) - rebuild it ...` | плагин сам отказался от версии движка: `GWP_API_FITS` в его `gwp_plugin_init` (так делает `gwp::Plugin::init`) не прошёл — другой мажор или движок старее `api_min` плагина. Строкой выше `gwp::Plugin` пишет `! [plugin:<id>] Plugin API mismatch, the plugin does not load: built with Plugin API ..., needs ... or newer of the same major (before 1.0: the same 0.MINOR), the engine has .... Rebuild the plugin with the headers of this engine` | пересоберите плагин с заголовками этого движка или поставьте версию аддона под него (или обновите игру, если плагин требует более новую) |
| `plugin header mismatch: abi ..., requires api ..., engine api ...` (иногда с `, non-zero reserved field`, `, no api_built (built with a pre-release header: rebuild the plugin)` или `, built with Plugin API 0.1.0 (0.1.x), engine 0.2.x: rebuild the plugin`) | плагин не заполнил `GwpPluginDesc`, собран под другую мажорную версию (`abi_major` или мажор `api_built`; до 1.0 мажор — пара `0.x`), указал `size` больше `GWP_PLUGIN_DESC_MAX_SIZE`, `api_min` в описании новее версии движка, ненулевое поле `reserved` или нет `api_built` (`size` не покрывает поле или там `0`: плагин собран с заголовком до релиза, с другой раскладкой `GwpEvent` / `GwpExportFn`) | заполните `abi_major`, `size`, `api_min`, `api_built`, обнулите `reserved`; пересоберите плагин с текущим `gwp_api.h`. В этом случае `on_unload` не вызывается |

### Сообщения шины событий

| Сообщение | Что случилось | Что сделать |
|---|---|---|
| `~ [events] <кто>: subscription of undeclared event '<имя>' ...` / `... emit of undeclared event ...` | подписка из Lua или отправка события, которое никто не объявил; пишется один раз на событие | проверьте имя на опечатку; своё событие объявите: `event_declare` в плагине, `event_bus.declare` в Lua или строка в `intercepts` в `axr_main.script` |
| `! [events] exception 0x<код> at <файл.dll>+0x<смещение> in a plugin function (<что>)` | аппаратное исключение (ошибка доступа к памяти и т.п.) внутри библиотеки плагина в любой его функции; только Windows. Перед ним — блок `[crash]` со стеком, после — строка хоста `crashed in ... and is stopped`. Хвост `: a stack overflow, no stack trace` — переполнение стека, блока со стеком нет | по стеку и смещению найдите место в плагине, см. "[Падение плагина](#падение-плагина)" |
| `! [addon:<id>] plugin '<имя>' crashed in a handler of event '<имя>' and is stopped, ...` | из обработчика вылетело исключение C++ или произошло аппаратное исключение внутри библиотеки плагина; плагин остановлен целиком: сняты подписки, биндеры, колбэки, хуки офлайн-апдейта ALife, эвалюаторы, экспорты | отладьте обработчик; ловите исключения внутри. См. "[Падение плагина](#падение-плагина)" и "[Падение обработчика](../api/events/#падение-обработчика)" |
| `! [addon:<id>] plugin '<имя>' crashed in a batch handler of event '<имя>' and is stopped, ...` | то же в обработчике пачки (`event_subscribe_ex` с `GWP_SUBSCRIBE_BATCH`); недоставленные записи отброшены | отладьте обработчик пачки; помните, что id объектов в записях могут относиться к уже офлайн-объектам — проверяйте их через `object_exists`. Подробно — "[Пачки](../api/events/#пачки-gwp_subscribe_batch)" |
| `~ [plugin:<id>] batch of event '<имя>' is full (<N> records), new records are dropped until the next delivery` | подписка в режиме пачек накопила `max_batch` записей до очередной доставки; новые записи до следующей доставки отбрасываются. Пишется один раз до следующей доставки | увеличьте `max_batch` в `GwpSubscribeOptions` (`0` — 4096) или уменьшите `throttle_ms`, чтобы пачки доставлялись чаще |
| `! [plugin:<id>] <функция> called outside the main thread, ignored` | функция группы `events` вызвана из рабочего потока плагина | вызывайте функции движка только с главного потока |
| `! [plugin:<id>] event_subscribe_ex '<имя>': object <N> is not online` | подписка с `GWP_SUBSCRIBE_OBJECT` на объект, которого нет на уровне; вернулся `GWP_INVALID_SUBSCRIPTION_ID` | подписывайтесь, пока объект онлайн, — например, в `on_spawn` биндера. См. "[Подписка на события одного объекта](../api/events/#подписка-на-события-одного-объекта-gwp_subscribe_object)" |
| `! [events] event '<имя>': nested emits deeper than 32, dispatch skipped` | обработчики отправляют события друг из друга больше чем на 32 уровня, обычно бесконечная рекурсия | найдите обработчик, который заново отправляет своё же событие |
| `! [events] event <id> '<имя>' emitted outside the game logic thread, ignored` | событие отправлено не с потока игровой логики (свой поток плагина или движка) | отправляйте события только с главного потока (см. «Потоки» в [Соглашения](../api/conventions/)) |
| `~ [events] '<имя>' sent from <Lua\|engine>: arguments (<аргументы>) do not match the schema '<схема>'` | включена проверка схем (`-addon_debug` или `gw_event_schema_check 1`), и аргументы отправки не совпали со схемой события: другой тип, лишний аргумент или `nil` там, где схема его не допускает. `engine` — отправка из движка или плагина. Пишется один раз на событие; событие всё равно рассылается как есть | сравните фактические аргументы из сообщения со схемой события ("[Список событий](../api/events_list/)"). Если неверна схема — поправьте её (`intercepts` в `axr_main.script` или объявление плагина), если отправитель — поправьте код, который отправляет событие. См. "[Схема аргументов](../api/events/#схема-аргументов)" |
| `~ [events] <кто>: schema '<новая>' of '<имя>' ignored, the event already has '<старая>'` | событие объявили второй раз с другой схемой (`<кто>` — `Lua`, `engine` или `plugin:<id>`); остаётся первая схема. Пишется один раз на событие, после него предупреждения `do not match the schema` по этому событию не пишутся | приведите схемы к одной; для скриптового события схема задаётся в `intercepts` в `axr_main.script`, повторно её объявлять не нужно |
| `! [events] <кто>: invalid schema '<схема>' of '<имя>' (codes b I N s v o O t *, '?' = may be nil)` | строка схемы в `event_bus.declare` содержит неизвестный код; событие объявлено без схемы | исправьте строку: допустимы только перечисленные коды, `?` — сразу после кода. Плагину `event_declare_ex` с такой схемой возвращает `GWP_ERROR_INVALID_ARGUMENT` без сообщения |
| `~ [events] Lua emit of engine-sourced event '<имя>' dropped (the engine sends it; ...)` | событие этапа B, которое сейчас отправляет движок, отправили из Lua (`SendScriptCallback` / `event_bus.emit`); отправка отброшена, чтобы подписчики не получили событие дважды. Пишется только с `-addon_debug`, один раз на событие, следом — стек Lua; без ключа отправка отбрасывается молча | найдите по стеку скрипт-отправитель и уберите отправку: событие и так приходит от движка. Для проверки можно выключить группу командой `gw_event_engine_sources` (см. "[Источник события](../api/events/#источник-события-lua-или-движок)") |
| `! [events] Lua adapter of '<имя>' failed: <ошибка>` | Lua-адаптер аргументов события (`_gw_internal.event_bus_set_lua_adapter` в `axr_main.script`) упал; Lua-подписчики этой отправки получили исходные аргументы движка. Пишется один раз (снова — после повторной регистрации адаптера) | исправьте функцию адаптера по тексту ошибки. См. "[Lua-адаптер аргументов](../api/events/#lua-адаптер-аргументов)" |
| `! [events] gw_event_engine_sources: unknown group '<имя>' (known: actor, input, monster, physic, npc, lifecycle)` | в команде `gw_event_engine_sources` опечатка в имени группы; значение не изменилось | укажите `all`, `none` или группы из списка через запятую |
| `! [events] event_trace: invalid event name '<имя>'` | `event_trace` без имени события или со слишком длинным именем | укажите имя: `event_trace <имя> [on\|off]` |
| `! Script callback [<имя>] failed: <ошибка>` | ошибка в Lua-обработчике события; остальные подписчики вызываются | исправьте Lua-обработчик по тексту ошибки |
| `! [addons] plugin save data: format N is not supported, ignored` | чанк данных плагинов записан в другом формате | данные плагинов из этого сейва не загружены, `save_read` вернёт `GWP_ERROR_NOT_FOUND` |
| `! [addons] plugin save data is truncated, the rest is ignored` / `plugin save data of '<id>' is truncated, the rest is ignored` | чанк данных плагинов в сейве обрезан или повреждён | блоки до места обрыва загружены, для остальных аддонов `save_read` вернёт `GWP_ERROR_NOT_FOUND`. Подробно — "[Данные в сейве](../api/save/)" |

Команда консоли `event_list` показывает события, у которых есть подписчики или которые отправлялись: число Lua- и нативных подписок, источник (`lua` / `engine`), число отправок и схему; события с подписками в режиме пачек помечены `(batch)`. Команда `event_trace <имя>` пишет в лог каждую отправку события с аргументами. Подробно — "[Консольные команды шины](../api/events/#консольные-команды-шины)".

### Сообщения шины данных

| Сообщение | Что случилось | Что сделать |
|---|---|---|
| `! [data] <кто>: value of '<ключ>' is invalid (type <N>, reserved <N>, a NULL pointer, a string over 1 MiB, an array over its limits, more than 65536 values or 16 MiB of strings in total)` | значение не прошло общую проверку `GwpValue`; возможные причины перечислены в самом сообщении. `<кто>` — `plugin:<id>` или `Lua`. Запись отклонена: `data_set` вернул `GWP_ERROR_INVALID_ARGUMENT`, `data_bus.set` — `false` | исправьте значение; длинную строку разбейте на несколько ключей |
| `! [data] <кто>: value of '<ключ>' cannot be stored: <причина>` | значение корректно, но шина его не хранит. Причина: `a Lua table or userdata without a native form (GWP_T_LUA_REF)` (в том числе внутри массива), `a string longer than 1 MiB` (строка или байты), `arrays nested too deep`. Запись отклонена | храните простые значения (bool, число, строка, `vector`, объект, массив из них); таблицу разложите на ключи или сериализуйте в строку |
| `! [data] data_bus.<функция>: the key must be a string "<owner>/<name>", got <ключ или тип>` | в `data_bus.get` / `set` / `erase` / `has` передан не строковый ключ, ключ без `/`, с пустой частью до или после первого `/` или длиннее 256 байт | исправьте ключ: `"<владелец>/<имя>"` |
| `! [plugin:<id>] data_set called outside the main thread, ignored` / `data_erase ...` | функция шины данных вызвана из рабочего потока плагина | вызывайте функции движка только с главного потока |
| `! [data] save data: format N is not supported, ignored` | чанк шины данных в сейве записан в другом формате | persistent-значения из этого сейва не загружены |
| `! [data] save data is truncated or corrupted, the rest is ignored` | чанк шины данных в сейве обрезан или повреждён | значения до места обрыва загружены, остальные — нет |
| `  [data] save data: N value(s) loaded` | только с `-addon_debug`: сколько persistent-значений прочитано из сейва | — |

Команда консоли `data_list [prefix]` печатает значения шины данных. Подробно — "[Шина данных](../api/data/)".

### Сообщения таймеров

| Сообщение | Что случилось | Что сделать |
|---|---|---|
| `! [timers] timer_bus.<функция>: the key must be a string "<owner>/<name>", got <ключ или тип>` | в `timer_bus.start` / `stop` / `remaining` передан не строковый ключ, ключ без `/`, с пустой частью до или после первого `/` или со слишком длинной частью (больше 256 байт) | исправьте ключ: `"<владелец>/<имя>"` |
| `! [timers] timer_bus.start(<ключ>): the event name must be a non-empty string` | не передано имя события | передайте имя события вторым аргументом |
| `! [timers] timer_bus.<функция>: delay must be a number of seconds from 0 to 100 years` / `period ...` | задержка или период — не число, отрицательное число или слишком большое | передайте число секунд `>= 0` или `nil` |
| `! [timers] timer_bus.start(<ключ>): '<событие>' is an event of the engine, use an own event` | указано встроенное событие движка (`level_on_frame` и т.п.) | придумайте своё событие с префиксом скрипта или аддона |
| `! [timers] timer_bus.start(<ключ>): unknown flags <число>` | в `flags` не число или не сумма `timer_bus.REAL_TIME` и `timer_bus.PERSISTENT` (не число показывается как `-1`) | используйте только эти константы |
| `! [plugin:<id>] timer_start called outside the main thread, ignored` / `timer_stop ...` / `timer_remaining ...` | функция таймеров вызвана из рабочего потока плагина | вызывайте функции движка только с главного потока |
| `! [timers] save data: format N is not supported, ignored` | чанк таймеров в сейве записан в другом формате | постоянные таймеры из этого сейва не загружены |
| `! [timers] save data is truncated, the rest is ignored` / `... is corrupted, ...` | чанк таймеров в сейве обрезан или повреждён | таймеры до места ошибки загружены, остальные — нет |
| `  [timers] save data: N timer(s) loaded` | только с `-addon_debug`: сколько постоянных таймеров прочитано из сейва | — |

`timer_start` вернул `GWP_ERROR`, `timer_bus.start` — `false` без сообщения в логе: игры нет (главное меню или игра ещё загружается, например Lua-`on_game_start` или встроенное `alife_on_start`). Ставьте таймеры, когда игра уже идёт: в `actor_on_spawn` или позже (`level_on_start` не приходит при загрузке из игры сейва того же уровня).

### Сообщения конфигов и консоли

| Сообщение | Что случилось | Что сделать |
|---|---|---|
| `! [plugin:<id>] ini_open: file '<путь>' not found` | файла нет по этому пути; относительный путь ищется в `$game_config$` | проверьте путь; для файла своего аддона стройте путь от `addon_dir()` |
| `~ [ini] <функция>: the section handle is stale (its file was closed or the configs were reloaded), resolve it again` | хэндл секции устарел: конфиги перезагрузили (`reload_system_ini`) или её файл закрыли (`ini_close`, выгрузка плагина); вернулось значение по умолчанию | сравнивайте `ini_generation()` и получайте хэндлы заново; после `ini_close` не используйте хэндлы секций этого файла |
| `! [ini] <функция> called outside the main thread, ignored` | чтение конфига из рабочего потока плагина | вызывайте функции движка только с главного потока |
| `! [plugin:<id>] cvar_register_int('<имя>'): the name of a console variable must start with '<id>_'` | своя переменная плагина названа без префикса аддона | переименуйте: `<id аддона>_<имя>` |
| `! [console] <функция> called outside the main thread, ignored` | работа с консолью из рабочего потока | то же |

`cvar_register_*` вернул `GWP_ERROR` без сообщения — консоли ещё нет (слишком рано); `cvar_set_*` вернул `GWP_ERROR` — такой переменной плагин не заводил или у неё другой тип.

Значения переменных плагинов хранит файл `appdata/plugins.ltx` (подробно — "[Где хранятся значения](../api/console/#где-хранятся-значения-pluginsltx)"):

| Сообщение | Что случилось | Что сделать |
|---|---|---|
| `! [console] plugins.ltx: the saved value '<значение>' of '<имя>' is not an integer in [<min>, <max>], the default is used` (у переменной с плавающей точкой — `is not a number`) | в файле значение не того типа или вне границ (например, новая версия плагина сузила диапазон) | ничего: переменная получила значение по умолчанию, файл перепишется; поставьте нужное значение в консоли |
| `! [console] plugins.ltx:<N>: not a 'name value' line, dropped: '<строка>'` | строку правили руками, и она не в формате `имя значение` | исправьте строку при закрытой игре; иначе она пропадёт при следующей записи |
| `~ [console] '<путь>' is read-only: the values of plugin variables are not saved` | файл только для чтения | снимите атрибут, если значения должны сохраняться |
| `! [console] cannot write '<путь>': ...` / `cannot open '<путь>': ...` | нет прав на `appdata` или файл занят другой программой | проверьте права; при ошибке чтения движок файл не перезаписывает |

Переменная не сохранилась между запусками — `plugin_cvar_list` покажет, откуда взято значение: `default` значит, что строки в файле не было или она не подошла.

Команда консоли `timer_list` печатает все таймеры. Таймер с флагом `x` ждёт: плагин его аддона не загружен. Подробно — "[Таймеры](../api/timers/)".

### Сообщения биндеров

| Сообщение | Что случилось | Что сделать |
|---|---|---|
| `! [plugin:<id>] binder_register: vtable is missing` / `binder_register: vtable size <N> is below <N>, set size = sizeof(GwpBinderVTable)` / `binder_register: vtable reserved field is <N>, must be 0` | в `binder_register` передан `NULL` вместо таблицы колбэков, не заполнено поле `size` или не обнулено `reserved`; вернулся `GWP_INVALID_BINDER_ID` | обнулите `GwpBinderVTable` и поставьте `size = sizeof(GwpBinderVTable)` |
| `! [plugin:<id>] binder_register: a class id or a section mask is required` | оба условия пустые | задайте класс (`"AI_STL_S"`) и/или маску секции (`"wpn_*"`) |
| `! [plugin:<id>] binder_register: class id '<класс>' is longer than 8 characters` | класс длиннее 8 символов | класс объекта — до 8 символов, как `class` в его ltx-секции; узнать можно через `object_class_id` |
| `! [plugin:<id>] binder_register: section mask is longer than 64 characters` | маска секции длиннее 64 символов | укоротите маску |
| `! [plugin:<id>] binder_register: all 64 binder slots are taken` | в движке уже 64 биндера на всех плагинах | снимите ненужные биндеры (`binder_unregister`) или объедините условия; список — `binder_list` |
| `! [addon:<id>] plugin '<имя>' crashed in binder on_spawn and is stopped, ...` (также `on_reinit`, `on_destroy`, `on_update`) | из колбэка биндера вылетело исключение C++ или произошло аппаратное исключение внутри библиотеки плагина; плагин остановлен целиком, биндеры сняты без `on_destroy` | отладьте колбэк; ловите исключения внутри колбэков (класс `gwp::Binder` делает это сам). См. "[Падение плагина](#падение-плагина)" |
| `! [plugin:<id>] binder_register refused: the plugin crashed in a binder callback earlier` | плагин упал в колбэке биндера и ещё не выгружен; `binder_register` вернул `GWP_INVALID_BINDER_ID` | найдите в логе выше сообщение `crashed in binder on_...` и исправьте тот колбэк |
| `! [binders] binder_register called outside the main thread, ignored` / `binder_unregister ...` / `binder_object_count ...` | функция биндеров вызвана из рабочего потока плагина | вызывайте функции движка только с главного потока |
| `~ [plugin:<id>] binder_unregister: no binder #<N> of this plugin` | только с `-addon_debug`: `binder_unregister` с чужим или уже снятым id; вернулся `GWP_ERROR_INVALID_ARGUMENT` | снимайте только свои биндеры и один раз |
| `* [plugin:<id>] binder #<N> registered: class '<класс>', mask '<маска>', <K> object(s) online` / `binder #<N> unregistered` | только с `-addon_debug`: биндер зарегистрирован (`K` — сколько онлайн-объектов получили `on_spawn` сразу) или снят | — |

Команда консоли `binder_list` печатает все биндеры: id, аддон, класс и маску, сколько объектов прикреплено, сколько `on_spawn`, записей и пачек `on_update` отправлено. Время доставки пачек — стадия `addon/binder_update` в отчёте `-npc_cpp_profile`. Подробно — "[Биндеры объектов](../api/binders/)".

### Сообщения хранилища объектов

| Сообщение | Что случилось | Что сделать |
|---|---|---|
| `! [storage] storage_handle called outside the main thread, ignored` (также `storage_valid`, `storage_get`, `storage_set`) | функция хранилища вызвана из рабочего потока плагина; вернулся `0` / `GWP_ERROR_NOT_MAIN_THREAD` | вызывайте функции движка только с главного потока |
| `~ [plugin:<id>] storage_set '<поле>': only nil, bool, int, number, string and bytes can be written` | только с `-addon_debug`: в `storage_set` передан вектор, объект, серверный объект, массив или `GWP_T_LUA_REF`; вернулся `GWP_ERROR_INVALID_ARGUMENT` | пишите только скаляры |
| `~ [plugin:<id>] storage_set '<поле>': stale handle 0x<хэндл>` | только с `-addon_debug`: хэндл `0` или его запись уже закончилась (объект ушёл в офлайн или Lua-биндер создал запись заново); вернулся `GWP_ERROR_INVALID_ARGUMENT` | берите хэндл заново через `storage_handle(id)`; не пишите после `on_destroy` |
| `~ [plugin:<id>] storage_set '<поле>': the scripts have no '<sub>' table for this object yet` | только с `-addon_debug`: ключ вида `sub.field`, а подтаблицы схемы (`meet`, `overrides`, ...) у записи ещё нет; вернулся `GWP_ERROR` | подтаблицы схем создают скрипты (`xr_logic.assign_storage_and_bind`); дождитесь их или пишите поле самой записи (`plugin_note`) |
| `~ [storage] entry of object <id> replaced while live: new generation` | только с `-addon_debug`: Lua-биндер присвоил `db.storage[id]` заново без `db.del_obj`; старые хэндлы этой записи устарели | это штатно; плагин, хранящий хэндл, увидит `storage_valid` = `0` и возьмёт новый |
| `! [storage] npc_storage.<функция>: the object id must be a number, got <тип>` / `! [storage] npc_storage.<функция>: object id <n> is out of range` / `! [storage] npc_storage.acquire: the backing table is missing` | ошибка вызова внутреннего Lua-интерфейса `npc_storage` (его зовёт только `npc_storage_bridge.script`) | в нормальной работе не встречается; если появилось — кто-то из скриптов вызвал `npc_storage` напрямую или положил в `db.storage` не таблицу под нечисловым ключом |

Команда консоли `storage_list` печатает число живых записей и зеркалируемых полей, `storage_list <id>` — выставленные зеркалируемые поля одной записи с её поколением и хэндлом (`- [storage] object <id> has no live entry`, если записи нет). Подробно — "[Хранилище объектов](../api/storage/)".

### Сообщения решений движка

| Сообщение | Что случилось | Что сделать |
|---|---|---|
| `! [addon:<id>] plugin '<имя>' crashed in enemy filter and is stopped, ...` (также `patrol extrapolate callback`) | из колбэка вылетело исключение C++ или произошло аппаратное исключение внутри библиотеки плагина; упавший вызов засчитан как «да», плагин остановлен целиком | отладьте колбэк, ловите исключения внутри. См. "[Падение плагина](#падение-плагина)" |
| `! [callbacks] enemy_filter_register called outside the main thread, ignored` (также `patrol_extrapolate_register`, `callback_unregister`, `npc_enemy_filter_reset`) | функция группы вызвана из рабочего потока плагина | вызывайте функции движка только с главного потока |
| `* [plugin:<id>] enemy_filter_register registered as #<N>` (также `patrol_extrapolate_register`) | только с `-addon_debug`: колбэк зарегистрирован | — |
| `! [plugin:<id>] alife_update_hook_register: class <класс> is taken by addon '<id>'` | хук офлайн-апдейта этого класса (`ON_OFF_S` или `SMRTTRRN`) уже держит другой плагин (или этот же): на класс один хук | договоритесь с владельцем хука; второй плагин не может забрать апдейт того же класса. Кто держит — `callback_list` |
| `! [plugin:<id>] alife_update_hook_register: class '<класс>' is not supported ("ON_OFF_S" or "SMRTTRRN")` / `...: unknown mode (mode 0x...)` / `...: a flag bit in mode (mode 0x...)` / `...: no function` | хук офлайн-апдейта просят для другого класса, с неизвестным режимом или битом флагов, без функции | хук бывает только у отрядов и смартов; режим — `GWP_UPDATE_LUA` / `_NATIVE` / `_SHADOW` |
| `! [addon:<id>] plugin '<имя>' crashed in alife update hook and is stopped, ...` | исключение в функции хука офлайн-апдейта; хуки плагина сняты, отряды и смарты снова получают Lua-апдейт | отладьте функцию хука; см. "[Хук офлайн-апдейта](../api/alife/#хук-офлайн-апдейта-alife_update_hook_)" |
| `* [plugin:<id>] alife update hook #<N>: class <класс>, mode <режим>` / `... mode <было> -> <стало>` | хук зарегистрирован / сменил режим (пишется всегда) | — |

`enemy_filter_register` / `patrol_extrapolate_register` вернули `GWP_INVALID_CALLBACK_ID` с сообщением `! [plugin:<id>] <функция>: no plugin handle or no function` — передан `NULL` вместо функции или `self`. НПС перестали воевать с кем-то — сначала проверьте фильтры врагов: `callback_list` показывает у каждого число вызовов и ответов «нет» (`vetoes`). Подробно — "[Решения движка](../api/callbacks/)".

### Сообщения планировщика НПС

| Сообщение | Что случилось | Что сделать |
|---|---|---|
| `! [plugin:<id>] evaluator_register: property <N> is taken by addon '<id>'` | эту пару «планировщик + свойство» уже зарегистрировал этот или другой плагин; вернулся `GWP_INVALID_EVALUATOR_ID` | одно свойство — одна регистрация на все плагины; договоритесь, чей натив ставится, или снимите старую регистрацию (`evaluator_unregister`) |
| `! [plugin:<id>] evaluator_register: no function` / `evaluator_register: unknown mode` | `fn == NULL` / режим больше `GWP_EVALUATOR_SHADOW` (`no plugin handle` — `self == NULL`) | передайте функцию и режим `GWP_EVALUATOR_LUA`, `_NATIVE` или `_SHADOW` |
| `! [addon:<id>] plugin '<имя>' crashed in its native evaluator of property <N> and is stopped, ...` | из нативного эвалюатора вылетело исключение C++ или произошло аппаратное исключение внутри библиотеки плагина; на этот вызов ответил Lua, плагин остановлен целиком, свойства и экшены вернулись Lua | отладьте функцию, ловите исключения внутри (как трамплин `gw_npc`). См. "[Падение плагина](#падение-плагина)" |
| `! [addon:<id>] plugin '<имя>' crashed in the execute of its action '<имя>' (id <N>) and is stopped, ...` (также `initialize`, `finalize`, `pre_execute`, `post_execute`) | упал шаг нативного экшена (`action_register`); плагин остановлен целиком, прогон, который шёл, передан Lua-экшену | отладьте шаг, ловите исключения внутри |
| `! [goap] evaluator_register called outside the main thread, ignored` (также `evaluator_unregister`, `evaluator_set_mode`, `evaluator_stats`) | функция группы вызвана из рабочего потока плагина | вызывайте функции движка только с главного потока |
| `* [plugin:<id>] native evaluator #<N> registered: property <P>, planner main, lua '<имя>', mode <M>` / `native evaluator #<N>: mode <старый> -> <новый>` | только с `-addon_debug`: регистрация или смена режима | — |

Свои планировщики плагина (`planner_*`):

| Сообщение | Что случилось | Что сделать |
|---|---|---|
| `! [plugin:<id>] planner_add_action '<имя>': property <N> has no evaluator` | в условиях или эффектах экшена свойство, у которого в этом планировщике нет эвалюатора; вернулся `GWP_ERROR_INVALID_ARGUMENT`, экшен не добавлен | сначала добавьте все эвалюаторы (`planner_add_evaluator`), потом экшены |
| `! [addon:<id>] plugin '<имя>' crashed in the evaluator of its planner #<N> and is stopped, ...` (`action` вместо `evaluator` для шагов экшена) | из колбэка планировщика вылетело исключение C++ или произошло аппаратное исключение внутри библиотеки плагина; плагин остановлен целиком, все его планировщики остановлены, `planner_update` возвращает `GWP_ERROR`, `planner_create` до выгрузки плагина — `GWP_INVALID_PLANNER_ID` | отладьте колбэк, ловите исключения внутри; после повторной загрузки плагин создаёт планировщики заново. См. "[Падение плагина](#падение-плагина)" |
| `! [plugin:<id>] planner_create: more than 65535 planners` | планировщиков плагинов больше 65535 — обычно они не удаляются | удаляйте планировщики (`planner_destroy`) или создавайте один на объект |
| `! [goap] planner_create called outside the main thread, ignored` (также остальные `planner_*`) | функция вызвана из рабочего потока плагина | вызывайте функции движка только с главного потока |

`planner_update` / `planner_add_*` / `planner_set_goal` / `planner_destroy` вернули `GWP_ERROR_INVALID_ARGUMENT` без сообщения — планировщик чужой, удалён (объект ушёл в офлайн) или вызов пришёл из колбэка этого же планировщика. Подробно — "[Свои планировщики плагина](../api/goap/#свои-планировщики-плагина)".

Натив не ставится (`installed=0` в `evaluator_list`, растёт `skipped`): запустите игру с `-addon_debug` — каждый пропуск попадёт в лог строкой `~ [goap] native evaluator #<id> '<имя>' (property <N>) skipped for '<НПС>' (<id>): <причина>`. Проверьте имя Lua-эвалюатора (`lua_name` — второй аргумент конструктора в скрипте), id свойства и планировщик (`GWP_PLANNER_MAIN` или id экшена-подпланировщика). Мёртвые НПС пропускаются всегда. У зомбированных в свойстве константа схемы: движок ждёт, пока её заменят, и на них натив не встаёт. НПС, чья логика поднимается поздно (смарт не нашёл работу при спавне), и схемы, которые появляются только в своей секции (`camper`, `patrol`, `walker`, `animpoint`), получают натив при смене `active_section`: движок ставит НПС в очередь ещё раз. Много `mismatches` в режиме `shadow` — натив отвечает иначе, чем Lua; небольшое число на смене состояния бывает из-за разных кэшей. Подробно — "[Планировщик НПС](../api/goap/)".

### Сообщения вызова Lua

| Сообщение | Что случилось | Что сделать |
|---|---|---|
| `! [plugin:<id>] script_call '<имя>': no such function` | скрипта или функции с таким именем нет; вернулся `GWP_ERROR` | проверьте имя: `"module.function"` для функции скрипта, `"function"` для глобальной. Отсутствие запоминается до перезапуска Lua |
| `! [plugin:<id>] script_call '<имя>': <текст ошибки Lua>` / `... error without a message` | функция выбросила ошибку; вернулся `GWP_ERROR` | исправьте Lua-функцию или аргументы (объект передаётся как `GWP_T_OBJECT`, id числом — как `GWP_T_NUMBER`) |
| `! [plugin:<id>] script_call '<имя>': calls nested too deep` | вложенность `script_call` больше 16: обычно рекурсия «плагин → Lua → плагин» | разорвите цикл |
| `... (further errors of this function are not logged)` | пятая ошибка этой функции за запуск игры; дальше ошибки по ней в лог не пишутся (счёт общий для всех плагинов), `GWP_ERROR` возвращается по-прежнему | исправьте первую ошибку в логе |
| `! [plugin:<id>] script_export '<имя>': the name must be 1-64 characters a-z 0-9 _, and a function is needed` | неверное имя экспорта или `fn == NULL`; вернулся `GWP_ERROR_INVALID_ARGUMENT` | имя — от 1 до 64 символов `a-z`, `0-9`, `_`, без id аддона (его движок подставит сам) |
| `! [plugins] plugins.call: no exported function '<имя>' (logged once)` (`(not a string)` вместо имени) | Lua вызвал функцию, которой нет: плагин не загружен, имя без `<id аддона>.` или с ошибкой, плагин остановлен после падения (до его повторной загрузки); вернулся `nil`. Пишется один раз на имя | в Lua-фасаде проверяйте `plugins.has(name)` и выбирайте Lua-путь |
| `! [addon:<id>] plugin '<имя>' crashed in its exported function '<имя>' and is stopped, ...` | из экспортированной функции вылетело исключение C++ или произошло аппаратное исключение внутри библиотеки плагина; Lua получил `nil`, плагин остановлен целиком, экспорты сняты | отладьте функцию, ловите исключения внутри. См. "[Падение плагина](#падение-плагина)" |
| `! [script] script_call called outside the main thread, ignored` / `! [npc] npc_best_enemy called outside the main thread, ignored` (и другие функции группы `npc`) / `! [objects] object_visual called outside the main thread, ignored` (также `object_level_vertex`) / `! [alife] alife_object_squad called outside the main thread, ignored` (также `alife_squad_commander`) | функция вызвана из рабочего потока плагина | вызывайте функции движка только с главного потока |

Подробно — "[Вызов Lua](../api/script/)" (экспорты — "[Функции плагина для Lua](../api/script/#функции-плагина-для-lua)"), "[Состояние НПС](../api/npc/)" и "[Серверные объекты](../api/alife/)".

### Сообщения управления НПС

Группы `npc_body`, `npc_sight`, `npc_anim`, `inventory`, `smart_cover` и функции `object_level_vertex`, `object_hit` группы `objects`.

| Сообщение | Что случилось | Что сделать |
|---|---|---|
| `! [npc_body] npc_set_movement_type called outside the main thread, ignored` (тег — группа функции: `[npc_body]`, `[npc_sight]`, `[npc_anim]`, `[inventory]`, `[smart_cover]`, `[objects]`); у функции, которая меняет игру, впереди id аддона: `! [plugin:<id>] [npc_body] npc_set_movement_type called outside the main thread, ignored` | функция вызвана из рабочего потока плагина; вернулся `GWP_ERROR_NOT_MAIN_THREAD` или ответ по умолчанию | вызывайте функции движка только с главного потока |
| `! [npc_body] npc_set_movement_type called without the plugin handle (self), ignored` (тег — группа функции) | функция, которая меняет игру, вызвана с `self == NULL`; вернулся `GWP_ERROR_INVALID_ARGUMENT` | передавайте первым аргументом хэндл плагина из `gwp_plugin_init` (см. "[Изменение игры и коды ошибок](../api/conventions/#изменение-игры-и-коды-ошибок)") |
| `There is no animation <имя> (object <имя НПС>)!` | уровень Info, пишет движок, как и для Lua: у модели НПС нет анимации для `npc_add_animation` / `npc_add_animation_at`; вернулся `GWP_ERROR_NOT_FOUND` | проверьте имя анимации |
| `Cannot add animation [<имя>]: object [<имя НПС>] is in smart_cover!` | ошибка скрипта от движка, как и для Lua: анимация поставлена НПС, который в смарт-укрытии; анимация всё равно в очереди | не ставьте скриптовые анимации НПС в укрытии (`npc_in_smart_cover`) |
| `CScriptGameObject : cannot access class member CheckObjectVisibility!` | ошибка скрипта от движка: `npc_see` для объекта, который не НПС и не актор; вернулся `0` | спрашивайте `npc_see` только у НПС и актора |

Остальные неверные вызовы этих групп (объект не онлайн-сталкер, значение не из списка, нет цели) ничего не пишут в лог и возвращают `GWP_ERROR_INVALID_ARGUMENT` или ответ по умолчанию — см. таблицы "Функции группы" на страницах "[Движение и тело НПС](../api/npc_body/)", "[Взгляд НПС](../api/npc_sight/)", "[Анимации НПС](../api/npc_anim/)", "[Оружие и предметы НПС](../api/inventory/)", "[Смарт-укрытия](../api/smart_cover/)".

### Корни поиска

- Общая папка аддонов задаётся строкой `$game_addons$` в `GlobalWar/fsgame.ltx`. Если строки нет, движок берёт `<игра>\addons\`.
- `search root does not exist: <путь>` (только с `-addon_debug`) — папки нет. Это нормально, если, например, папка `addons` ещё не создана. Неверный путь в `-addon_dir` движок сообщает и без `-addon_debug` (см. ниже).
- Пути корней и папок аддонов могут содержать кириллицу и другие не-ASCII символы: движок работает с путями в UTF-8 (командная строка тоже читается в UTF-8). Путь `-addon_dir` с пробелами берите в кавычки — это работает на всех ОС.
- Относительный `-addon_dir` считается от текущей папки процесса: при запуске по F5 из Visual Studio — от рабочей папки отладчика. Указывайте абсолютный путь.
- `~ [addons] -addon_dir <путь> is the folder of an addon itself (it has addon.ltx), ... point -addon_dir at its parent folder, "<папка>"` — `-addon_dir` указывает на саму папку аддона, а аддоны ищутся на уровень ниже: укажите папку выше. `~ [addons] -addon_dir <путь> does not exist or is not a folder: no addon is loaded from it` — папки нет.
- `~ [addons] folder <папка> has no addon.ltx, but <вложенная папка> has: ... move the contents of <вложенная> up into <папка>` — архив распакован в папку с тем же именем, и `addon.ltx` оказался на уровень глубже: поднимите содержимое на уровень выше. Полный текст: `~ [addons] folder <папка> has no addon.ltx, but <подпапка> has: addon.ltx is read only directly in the folder of an addon, one level below a search root - move the contents of <подпапка> up into <папка>`.
- `[addons] folder <папка> has no addon.ltx: the N addons inside it are not loaded from here (to load them, run the game with -addon_dir "<папка>")` (только с `-addon_debug`) — в папке корня лежит не аддон, а несколько аддонов (например, `examples\` или `tests\` исходников). Это не ошибка; чтобы загрузить их, подключите эту папку ключом `-addon_dir`.

### Аддона нет в списке вообще

- Файл должен называться ровно `addon.ltx` и лежать в папке первого уровня внутри корня: `<корень>/<папка>/addon.ltx`.
- Проверьте корни: `-addon_debug` покажет, какие папки просматриваются.
- Аддоны внутри `.db`-архивов не ищутся.
- Папка, чьё имя начинается с точки (`.staging`, `.trash`, `.git`), пропускается: переименуйте её или укажите явный `path` в `appdata/addons.ltx`.
- Папка `GlobalWar\addons\` пустая — не инициализирован git-сабмодуль `addons`: выполните в `GlobalWar` команду `git submodule update --init addons` и соберите плагины.

## Падение плагина

Исключение C++, вылетевшее из любой функции плагина, или (только на Windows) аппаратное исключение внутри его библиотеки не закрывает игру, а останавливает плагин **целиком**: снимаются подписки, биндеры, колбэки движка, хуки офлайн-апдейта ALife, эвалюаторы и экшены, экспорты, планировщики останавливаются. В начале следующего кадра библиотека выгружается, при следующем старте игры (загрузка сейва, новая игра, переход на другой уровень) загружается снова (не больше 2 раз за запуск игры). Политика целиком — "[Падение и перезапуск плагина](../loading/#падение-и-перезапуск-плагина)".

### Что в логе

По порядку:

1. Само исключение:
   - аппаратное — блок `! [crash] ===================== UNHANDLED EXCEPTION =====================` с причиной `plugin library <файл.dll> crashed in <что>; caught, the game goes on without the plugin`, кодом, адресом, списком модулей, стеком и Lua-стеком, затем строка `! [events] exception 0x<код> at <файл.dll>+0x<смещение> in a plugin function (<что>)`. При переполнении стека блока нет, строка кончается на `: a stack overflow, no stack trace`;
   - C++ — `! [plugins] C++ exception out of a plugin function (<что>): <what()>` (или `C++ exception of an unknown type out of a plugin function (<что>)`) и стек `! [plugins] stack of the exception:`.
2. Строка хоста: `! [addon:<id>] plugin '<имя>' crashed in <что> and is stopped, what it took over goes back to Lua. The library is unloaded at the next frame and loaded again at the next game load (<N> automatic restart(s) left in this run), or now with the console command plugin_reload <id>. NPCs it already ran may misbehave until a save is loaded`.
3. В начале следующего кадра: `~ [addon:<id>] plugin '<имя>' unloaded after its crash` (если упал и `on_unload` — перед этим `! [addon:<id>] plugin '<имя>' crashed in on_unload, unloaded anyway`).
4. При следующем старте игры (загрузка сейва, новая игра, переход на другой уровень): `* [addon:<id>] plugin '<имя>' is loaded again (it crashed in <что>; restart N of 2)` или, если перезапуски кончились, `! [addon:<id>] plugin '<имя>' stays stopped: it crashed after 2 automatic restart(s) in this run (console: plugin_reload <id>)`.

Что подставляется вместо `<что>`:

| Где упало | В строке хоста | В строках исключения |
|---|---|---|
| обработчик события / пачки | `a handler of event '<имя>'` / `a batch handler of event '<имя>'` | имя события |
| колбэк биндера | `binder on_spawn` (`on_reinit`, `on_destroy`, `on_update`) | `binder on_spawn` и т.д. |
| решения движка | `enemy filter` / `patrol extrapolate callback` | то же |
| хук офлайн-апдейта ALife | `alife update hook` | то же |
| нативный эвалюатор | `its native evaluator of property <N>` | `native evaluator` |
| шаг нативного экшена | `the <шаг> of its action '<имя>' (id <N>)` | `native action` |
| колбэк своего планировщика | `the evaluator of its planner #<N>` / `the action of its planner #<N>` | `planner evaluator` / `planner action` |
| экспорт для Lua | `its exported function '<id аддона>.<имя>'` | `<id аддона>.<имя>` |
| `gwp_plugin_init` | строки хоста нет: плагин не загружен, причина `gwp_plugin_init crashed` или `crashed in <что> during gwp_plugin_init` | `gwp_plugin_init` или то, что упало внутри |
| `on_unload` | `crashed in on_unload, unloaded anyway` | `on_unload` |

### Как читать стек

- `<файл.dll>` — теневая копия плагина, `<name>_<размер>_<время>_<12 цифр SHA-256>.dll` в `appdata\cache\plugins\<id аддона>\`; смещение — от начала этой библиотеки.
- Строка `address:` в блоке `[crash]` — место падения. Ниже, в `stack trace`, — кадры от него к вызывающему коду: сначала функции плагина, потом движка, который их вызвал. `lua stack` показывает Lua-код, если до плагина дошёл вызов из Lua (например, `plugins.call`).
- Имена функций плагина в стеке видны, если рядом с исходной библиотекой в `bin/<ОС>/<архитектура>/` лежит `<name>.pdb`: движок не копирует PDB в кэш, а добавляет эту папку (и папку копии) в пути поиска символов. PDB дают сборки Debug, RelWithDebInfo и Release (в Release — при включённой по умолчанию опции CMake `GW_PLUGINS_RELEASE_DEBUG_INFO`). Без PDB в стеке только модуль и смещение — их можно разрешить позже по PDB **той же** сборки.
- Для исключения C++ стек снят в точке перехвата, в движке.

### Что делать

- Исправьте упавшую функцию; исключения C++ ловите внутри своих функций (`gwp::Plugin` делает это в своих трамплинах).
- Пересоберите плагин и выполните в консоли `plugin_reload <id аддона>`: новая библиотека загрузится в следующем кадре, перезапускать игру не нужно. Команда возвращает и плагин, у которого кончились автоматические перезапуски. Работающий плагин так перезагружается только у аддона разработчика (`trust = local`, `-addon_dir`, запуск без списка лаунчера) или с `-addon_debug`; у аддонов каталога и GW команда только перезапускает упавший плагин (отказ `only a crashed plugin of this addon may be reloaded ...`).
- Перезагруженный внутри игры плагин не получил `alife_on_start` (`~ [addon:<id>] plugin '<имя>' reloaded inside a game: ...`). `gw_npc` после этого сам заново настраивает онлайн-НПС (`loaded inside a game: <N> online NPC(s) set up again`), они начинают текущую схему заново. Если НПС всё же стоят на месте или строки нет, загрузите сейв.
- Перезапуск — страховка, а не гарантия: падение может испортить память, общую с движком. Если после перезапуска игра ведёт себя странно, перезапустите её.

## Ошибки сборки

| Сообщение | Что сделать |
|---|---|
| `gwp_api.h(N): error GWPDOC: ... has no '@group <name> @thread main\|any' tags` | в заголовке Plugin API появилась функция или метод без тегов; добавьте `@group` и `@thread` в комментарий над объявлением |
| `error GWPDOC: ... unknown @group '...'` | группы нет в `GROUPS` скрипта `xray-16/src/gw_plugins/gen_plugin_api_index.py`; исправьте опечатку или добавьте группу |
| `error GWPDOC: unrecognized declaration in GwpEngineApi` | объявление в таблице движка написано не в принятом стиле `тип(GWP_CALL* имя)(аргументы);` |
| `[gw_plugins] error: Visual Studio 2022 with C++ tools not found` | установите Visual Studio 2022 с компонентом "Разработка классических приложений на C++" |
| `[gw_plugins] error: CMake not found ...` / `Ninja not found ...` | в установщике Visual Studio 2022 добавьте компонент "C++ CMake tools for Windows" |
| `[gw_plugins] error: "<папка>" is an addon folder, not a folder of addons: pass the folder that holds it` | `build_plugins.cmd` получил папку самого аддона; передайте папку, в которой лежат аддоны (с `CMakeLists.txt` и `cmake` из `GlobalWar\addons`) |
| `[gw_plugins] error: "<папка>" holds addons with plugins, but has no CMakeLists.txt: copy the CMakeLists.txt and the cmake folder of GlobalWar\addons into it` | во внешней папке плагинов нет суперсборки: скопируйте в её корень `CMakeLists.txt` и папку `cmake` из `GlobalWar\addons` |
| `gwp/gwp_api.h not found in GWP_SDK_INCLUDE_DIR=...` | вы собираете папку плагинов не скриптом движка; укажите `-DGWP_SDK_INCLUDE_DIR=<xray-16>/src/xrAddonHost/include` |
| `gw_add_plugin(...): [plugin] name = '...' in addon.ltx does not match OUTPUT_NAME '...'` | приведите к одному имени цель в `CMakeLists.txt` и `[plugin] name` |
| `gw_add_plugin(...): ...addon.ltx not found` | `CMakeLists.txt` плагина должен лежать рядом с `addon.ltx` |
| `gw_add_plugin(...): invalid [plugin] api_min '...' in ...addon.ltx (expected MAJOR.MINOR.PATCH): the engine rejects this manifest` (или `[addon] api_min`) | `api_min` не по грамматике движка: от одного до трёх чисел через точку, `MAJOR` и `MINOR` до 1023, `PATCH` до 4095. Сборка берёт `[plugin] api_min`, а без него — `[addon] api_min`, как движок, но проверяет при настройке оба поля: сломанный `[addon] api_min` — ошибка, даже если `[plugin] api_min` годный |
| `gw_add_plugin(...): [plugin] api_min '...' in ...addon.ltx is not MAJOR.MINOR.PATCH, read as <версия> (the engine reads it so and warns)` (или `[addon] api_min`) | предупреждение CMake, сборка идёт: короткая запись (`1`, `0.1`), недостающие части — `0`, так же читает движок. Лучше записать полностью, `MAJOR.MINOR.PATCH` |
| `gw_add_plugin(...): [plugin] api_min = <версия> is of another major than the Plugin API <версия> of gwp/gwp_api.h the plugin is built with, so no engine would load it. ...` (или `[addon] api_min`) | `api_min` другого мажора, чем заголовок, с которым собирается плагин (до 1.0 мажор — пара `0.x`): такой плагин не загрузит ни один движок. У `[addon] api_min` — `... so no engine would load the addon ...`: ошибка и при годном `[plugin] api_min`, движок не загрузит весь аддон. Впишите версию заголовка (обычно ту, что в сообщении) или соберите с нужным заголовком через `-DGWP_SDK_INCLUDE_DIR` |
| `gw_add_plugin(...): [plugin] api_min = <версия> is newer than the Plugin API <версия> of gwp/gwp_api.h the plugin is built with: it requires a newer engine than its header, whose functions it cannot call` (у `[addon] api_min` — `the addon requires a newer engine than its header, whose functions the plugin cannot call`) | предупреждение CMake, сборка идёт: плагин (аддон) требует движок новее заголовка, с которым собран. Понизьте `api_min` до версии заголовка или соберите с более новым заголовком |
| `gw_add_plugin(...): library '...' is not defined; shared libraries live in addons/shared/<name>/ (gw_add_shared_library)` | в `LIBRARIES` указана библиотека, которой нет в `addons/shared/`; проверьте имя |
| `error GWPDOC: event '...' has no entry in events_meta.json` | у события нет описания для страницы "[Список событий](../api/events_list/)"; добавьте его в `xray-16/src/gw_plugins/events_meta.json` |
| `error C7595: 'std::basic_format_string<...>': call to immediate function is not a constant expression` | ошибка в строке формата `gwp::Logger`: не хватает аргументов, спецификатор не подходит к типу или незакрыта `{`; разбор примечаний — в "[Форматированный лог](../api/logger/#ошибки-компиляции-формата)" |
| ошибки компиляции `файл(строка): error Cxxxx` | обычная ошибка C++; двойной клик в Error List ведёт к строке |
| `GW_PLUGINS_COMPILER_CACHE=ON but neither sccache nor ccache was found` | предупреждение CMake: кэш компиляции включён, но не найден; сборка идёт без него. Поставьте `sccache` или `ccache` в `PATH` или выключите опцию |
| `zig.cmake: pass -DGW_ZIG_TARGET=<target>, e.g. x86_64-linux-gnu.2.31 or aarch64-macos.11.0` | toolchain-файл zig подключён без цели; передайте `-DGW_ZIG_TARGET=...` (цели — в "[Сборка под Linux и macOS](../build/#сборка-под-linux-и-macos)") |
| `zig.cmake: unsupported GW_ZIG_TARGET '...' (Linux or macOS targets only)` / `zig.cmake: unsupported architecture '...' in GW_ZIG_TARGET` | zig собирает плагины только под Linux и macOS, архитектуры `x86_64`, `x86`, `aarch64`; Windows собирается MSVC |
| `unknown target '...' (windows-x64, windows-x86, linux-x64, linux-x86, linux-arm64, macos-arm64, macos-x64)` | опечатка в `-Targets` скрипта `ci\build-all.ps1` |
| `cmake not found: put it on PATH or install Visual Studio 2022 with the C++ CMake tools` (или `ninja not found: ...`) | `ci\build-all.ps1` не нашёл инструмент ни в `PATH`, ни в Visual Studio 2022; поставьте компонент "C++ CMake tools for Windows" |
| `zig archive checksum mismatch: <хеш>` | `ci\build-all.ps1` скачал архив zig, контрольная сумма не совпала; удалите папку `.zig\` и запустите снова или передайте свой zig через `-Zig` |
| `split-debug: none of '...' found` | CI: на машине нет `llvm-objcopy` или `objcopy` (Linux), `dsymutil` или `llvm-dsymutil` и `llvm-strip` (macOS) |
| `package: no addon has a bin/ folder - the build artifacts are missing` | CI: задача `package` не получила библиотек от задач сборки |

Если сборка ведёт себя странно после переноса папок, удалите каталог `xray-16/build/plugins/` — он пересоздастся.

## Плагин загрузился, но ведёт себя странно

- **Изменения не применились.** Движок загружает копию из кэша. Убедитесь, что сборка прошла после изменения кода, и перезагрузите плагин командой `plugin_reload <id аддона>` или перезапустите игру. См. "[Перезагрузка командой plugin_reload](../loading/#перезагрузка-командой-plugin_reload)".
- **Отладчик не останавливается на точках.** Запускайте игру из солюшена по F5 в Debug или Mixed. Проверьте, что рядом с DLL в `bin/` есть `.pdb`.
- **Плагин перестал работать посреди игры.** Скорее всего, он упал: в `addon_list` состояние `crashed`, в логе — строка `crashed in <что> and is stopped`. См. "[Падение плагина](#падение-плагина)".
- **Падение игры внутри плагина.** Исключения C++ из функций плагина перехватываются всегда, аппаратные исключения — только на Windows: внутри библиотеки плагина, а на x64 ещё вызов по нулевому или висячему указателю на функцию и сбой в CRT (`memcpy`, `strlen` и т.п. с плохим аргументом), если ближайший кадр стека над ними — плагин. Игра продолжает работать без плагина. Аппаратные исключения на Linux/macOS и падения кода движка под функцией плагина (например, в функции API с плохим аргументом) не перехватываются и закрывают игру. Ловите исключения внутри своих функций.

## Профилирование в Tracy

Движок собирается с клиентом Tracy (`TRACY_ENABLE`), и код Plugin API размечен зонами. Запустите игру, откройте Tracy Profiler (той же версии, что в `xray-16/Externals/tracy`) и нажмите Connect — зоны появятся на потоке «Game» (там идёт обновление объектов и Lua) и «Primary thread». Найти их проще всего через Find zone по имени.

| Зона | Что измеряет | Текст зоны |
|---|---|---|
| `events/emit` | одна отправка события целиком: проверка схемы, лог, доставка плагинам и Lua | имя события, ` (engine)` — если отправил движок |
| `events/plugin_handler` | один вызов обработчика плагина | `<addon_id>: <событие>` |
| `events/plugin_batch` | одна доставка пакета (`event_subscribe_ex` с батчем) | `<addon_id>: <событие> xN` — N записей |
| `events/dispatch_lua` | все Lua-подписчики одной отправки | имя события |
| `events/flush_batches` | доставка накопленных пакетов раз в кадр | — |
| `timers/update` | обход таймеров раз в кадр | — |

Что считать нормой: `events/emit` без подписчиков — единицы микросекунд; время внутри `events/plugin_handler` — целиком ваше. Зоны `events/dispatch_lua` показывают, сколько стоят Lua-подписчики движковых событий — по ним видно, что переносить в плагин дальше. Вложенные зоны движка (`sh_CGameObject_shedule/scriptBinder` и т.п.) показывают, откуда событие пришло.

Свои зоны в плагине: `profile_zone_site` / `profile_zone_begin` / `profile_zone_end` или в C++ класс `gwp::Zone` и макрос `GWP_ZONE` — зоны попадают в Tracy рядом с зонами движка, вместо имени функции стоит id аддона (см. [Консоль и профиль](../api/console/#зоны-в-tracy)). Суммы за интервал в отчёте `-npc_cpp_profile` — через `profile_stage`/`profile_add`.
