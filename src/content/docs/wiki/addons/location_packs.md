---
title: "Аддоны: паки локаций"
description: "Пак локаций — аддон type = location, который заменяет мир игры: спавн all.spawn, уровни, данные симуляции, карты, строки уровней. Это провайдер слота world (см. \"Слоты\"):…"
sidebar:
  label: "Паки локаций"
  order: 15
importedUpdated: 2026-11-23
---

## Что такое пак локаций

Пак локаций — аддон `type = location`, который заменяет мир игры: спавн `all.spawn`, уровни, данные симуляции, карты, строки уровней. Это провайдер слота `world` (см. "[Слоты](../slots/)"): одновременно активен ровно один пак. Встроенный пак — мир самой игры в gamedata (`gw_base`, паспорт `gamedata\configs\misc\level_pack\level_pack.ltx`).

Отличия от остальных аддонов:

- папка `gamedata\` пака накладывается, только пока пак активен, и лежит над всеми остальными слоями;
- плагин и `[lua] entry` пака работают, только пока пак активен;
- пак переключается только в главном меню без игры; сейв помнит свой пак.

## Раскладка и манифест

```
my_world\
  addon.ltx
  bin\<ОС>\<архитектура>\...       плагин пака (необязательно)
  gamedata\                        накладывается, пока пак активен
    spawns\all.spawn               обязательно: без него аддон - не пак
    levels\<уровень>\...
    configs\...                    конфиги мира, см. "Что пак должен положить"
    configs\text\<язык>\...        строки: название пака, имена уровней,
                                   смартов
```

```ini
[addon]
id      = my_world
version = 1.2.0
type    = location              ; аддон - пак локаций

[location]
; целое > 0. Поднимайте, когда меняются all.spawn или уровни: сейвы
; с другим save_compat этот пак не загрузит. Нет ключа - 1 (с предупреждением)
save_compat = 3
; id строки названия; по умолчанию st_level_pack_<id>
name        = st_level_pack_my_world
; id строки описания (необязательно)
description = st_level_pack_my_world_descr
; текстура превью без .dds (необязательно)
preview     = ui\my_world_preview
```

- Нет `gamedata\spawns\all.spawn` — аддон не пак: его `gamedata\` монтируется как общий контент (слой `addon:<id>`), плагин грузится как у аддона без слотов. В лог `~ [level_pack] addon '<id>' (type = location) has no gamedata\spawns\all.spawn, it is not a location pack: its gamedata\ is mounted as the common content of an addon`.
- Аддон не `active` (выключен, `failed`) — пак не регистрируется: `~ [level_pack] addon '<id>' does not work (addon_list), its location pack is left out`.
- Пак с id, который уже есть (в том числе id встроенного пака `gw_base`), пропускается целиком: ни пака, ни общего контента, ни плагина. В лог `! [level_pack] addon '<id>': a location pack with this id is there already, left out`.
- `[slot.world]` в манифесте не работает: мир дают только паки.
- `[private]` и алиас `@<id>` у пака работают так же, как у общего контента (см. "[Замена файлов и конфликты](../files/#приватные-файлы-private)").
- Ограничение: строки `name` / `description` и текстура `preview` берутся из `gamedata\` пака, а она смонтирована, только пока пак активен. У неактивного пака `level_pack.list()` отдаёт те же id, но перевода и текстуры в игре нет: окно, которое их покажет, увидит id строки без перевода и не найдёт превью.

## Выбор активного пака

Пак на запуск игры, по приоритету:

1. ключ запуска `-level_pack <id>` или `-slot world=<id>` (одно и то же);
2. консольная переменная `g_level_pack` (хранится в `user.ltx`, её пишет каждая смена пака);
3. встроенный пак.

Неизвестный или неработающий пак — встроенный и строка `! [level_pack] the location pack '<id>' is not installed, the built-in '<id>' stays`. Строка `world = ...` в `appdata\addons.ltx [slots]` не действует (предупреждение в логе).

Смена в главном меню без игры: консоль `level_pack_switch <id>` или `slot_select world <id>` (`core` — встроенный пак), Lua `level_pack.switch(id, action)`. Смена выполняется на следующем кадре меню той же процедурой, что смена провайдеров слотов, после неё в новом Lua-состоянии вызывается `ui_main_menu.on_level_pack_applied(id, action, ok)`. Окна выбора пака в интерфейсе игры пока нет: в настройках (раздел «Оформление») слота `world` нет, лаунчер его только показывает.

Если у пака не загрузился обязательный плагин, пак не может стать активным в этом запуске: остаётся встроенный (`! [level_pack] '<id>': its required plugin did not load in this run, the built-in pack '<id>' is active`).

## Файлы, которые пишет игра

Над слоем пака лежит записываемый слой `appdata\level_packs\<id>\gamedata\`. Пока пак активен, туда уходит запись любого файла, который сейчас отдаёт какой-нибудь слой — пак или аддон (например, данные редактора фракций `*_custom.ltx`), а не в gamedata игры и не в папку пака или аддона. Имя, которое отдаёт только база, пишется в базу. У встроенного пака такого слоя нет: он пишет туда, где лежат его файлы. Без пака запись файла, который отдаёт слой аддона, уходит в базу и не видна, пока слой смонтирован: `~ FS: [<файл>] is served by the layer '<слой>': the write goes to the base, hidden while the layer is mounted` (один раз на имя).

Свои файлы игрока в записываемом слое можно удалять и переименовывать (`file_delete`, `file_rename`; так работает «Сбросить всё» редактора фракций): файл стирается с диска, и имя снова отдаёт то, что лежит под ним, — файл пака или базы (`* FS: [<файл>] of the layer '<слой>' is deleted, the file of <слой или the base> is served again`). Файлы самого пака и аддонов не удаляются и не переименовываются: `! FS: [<файл>] is a file of the layer '<слой>', not deleted`, `! FS: [<откуда>] -> [<куда>]: a file of a layer, not renamed`.

Поэтому пак должен сам положить свои записываемые файлы (хотя бы пустыми): иначе имя отдаёт база, и запись уйдёт в общую gamedata.

Движок проверяет три таких файла базы — данные редактора фракций:

| Файл | Кто читает |
|---|---|
| `configs\misc\simulations\default_custom.ltx` | `sim_brain`, редактор фракций (базы), окно выбора группировки |
| `configs\misc\simulation_objects_props_custom.ltx` | `simulation_objects`, редактор фракций (типы точек) |
| `configs\creatures\game_relations_custom.ltx` | `game_relations`, редактор фракций (отношения) |

Если файл есть в базе, а у пака его нет ни в папке пака, ни в его записываемом слое `appdata\level_packs\<id>\`, при каждой сборке контента с этим паком в лог пишется предупреждение (пак всё равно монтируется):

```
~ [level_pack] '<id>' does not ship configs\misc\simulations\default_custom.ltx: the base file is used: <полный путь>
~ [level_pack] '<id>' does not ship configs\...: the file of the layer '<слой>' is used (the base has one too)
```

Вторая строка — файл отдаёт не база, а другой слой (например, аддон). У встроенного пака проверки нет. Проверяется только, лежит ли файл в папках пака: если пак его положил, но отдаёт его другой слой (маска `[private]` пака, правило игрока `file:`), это выбор, а не пропуск, — предупреждения нет.

Если записываемый слой не смонтировался, не монтируется и пак.

## Пак и сейвы

При сохранении движок пишет в сейв ключи шины данных `gw/game/level_pack` (id пака), `gw/game/level_pack_save_compat` и `gw/game/level_name`. Перед загрузкой сейва:

| Ситуация | Что происходит |
|---|---|
| пак сейва активен, `save_compat` совпадает | сейв грузится |
| пак сейва установлен, но не активен | пак переключается, затем сейв грузится: `- [level_pack] saved game <сейв> was made on the location pack '<id>': switching to it`. Во время игры сначала завершается текущая партия |
| пак сейва не установлен | `! Cannot load saved game <сейв>: its location pack '<id>' is not installed`, окно с сообщением, загрузки нет |
| пак сейва установлен, но в этом запуске не загрузился его обязательный плагин | `! Cannot load saved game <сейв>: its location pack '<id>' does not work in this run (its required plugin did not load)`, окно с сообщением, загрузки нет |
| `save_compat` сейва и установленного пака различаются | `! Cannot load saved game <сейв>: it was made on save_compat N of the location pack '<id>', the installed one has M`, загрузки нет |
| `save_compat` в сейве — не целое число ≥ 1 | `! Cannot load saved game <сейв>: its save_compat of the location pack '<id>' is not a whole number >= 1`, загрузки нет |
| пак сейва активен (не встроенный), его `all.spawn` не тот, на котором сделан сейв, но `save_compat` совпадает (пак пересобрали без нового `save_compat`) | сейв грузится с предупреждением (один раз на попытку загрузки): `~ [level_pack] saved game <сейв> was made on another all.spawn of the location pack '<id>' (the GUID of the spawn differs) with the same save_compat N: loading it. The pack was rebuilt without a raised save_compat - start a new game if A-Life or spawns look wrong`, следом строка базы `! [ALife] Save spawn GUID does not match current [all.spawn] ...`. Тот же `save_compat` — слово автора, что сейвы после пересборки спавна совместимы. Сейв другого пака сверяется после переключения на него. У встроенного пака сверки нет |
| то же, но в сейве нет `save_compat` (сделан до его появления) | `! Cannot load saved game <сейв>: it was made on another all.spawn than the one of the location pack '<id>' (the GUID of the spawn differs and the save has no save_compat of the pack to compare)`, загрузки нет |
| в сейве нет ключа пака (сделан до появления паков) | сейв грузится как раньше; если активен не встроенный пак — только когда его `all.spawn` тот же, что у сейва, иначе `! Cannot load saved game <сейв>: it was made on another all.spawn than the one of the location pack '<id>' (the GUID of the spawn differs; the save has no location pack key - it is of other content)`, загрузки нет |

Если пересборка `all.spawn` ломает старые сейвы (другие id объектов, смарты, отряды), поднимите `save_compat`: тогда старые сейвы не загрузятся с понятным сообщением, а не будут грузиться на чужой спавн.

Вместе с паком переключаются провайдеры слотов `save_bound` из сейва (см. "[Слоты и сейвы](../slots/#слоты-и-сейвы)").

## Файлы пака

Пак заменяет файлы целиком: файл, которого нет в паке, игра возьмёт из базы — с именами уровней и смартов базы. Для мира с другим набором уровней пак перекрывает всё, что описывает уровни базы. Движок из всего списка проверяет только три файла редактора фракций (см. "[Файлы, которые пишет игра](#файлы-которые-пишет-игра)"); остальные пропуски видны по поведению игры или по строкам лога ниже. Часть скриптов базы ещё содержит имена уровней базы, их перенос в данные пака не закончен.

Список и последствия выведены из кода (движок, скрипты, плагин `gw_eoc`); на паке с другим набором уровней в игре не проверены. Файлы из таблиц ниже, кроме `level_pack.ltx`, после смены пака читаются уже из нового набора: `system.ltx` и `game.ltx` перечитываются, Lua запускается заново, плагин `gw_eoc` перечитывает свои файлы по новому поколению конфигов (см. "[Смена пака: что перечитывается](#смена-пака-что-перечитывается)").

Геометрия уровней пака собирается под базы материалов GW (`gamemtl.xr`): неизвестный материал в уровне — ошибка загрузки уровня.

### Обязательные файлы

Пути — от `gamedata\` пака; `configs\` в путях конфигов опущен.

| Файл | Что это, кто читает | Без своего файла пака |
|---|---|---|
| `spawns\all.spawn` | спавн; граф мира лежит в нём же (чанк, его пишет xrAI) | нет файла — аддон не пак (`~ [level_pack] addon '<id>' (type = location) has no gamedata\spawns\all.spawn ...`). Нет графа в спавне — движок ищет `game.graph` в `$game_data$` (`! [ALife] Embedded game graph chunk missing in [all.spawn] ...`), в GW его нет: `! [ALife] No game graph in [all.spawn] and no $game_data$\game.graph — rebuild all.spawn / xrAI.` и вылет `Spawn version mismatch - REBUILD SPAWN!` |
| `levels\<уровень>\` | уровни спавна; список уровней движок строит по папкам `levels\` | уровню спавна нечего грузить |
| секции объектов спавна: дерево `system.ltx` (`misc\squad_descr.ltx` с `squad_descr_<уровень>.ltx`, `creatures\spawn_sections.ltx` с `spawn_sections\*`) | каждая секция, которую называет `all.spawn`, создаётся при загрузке спавна | нет секции — вылет (`Can't create entity` или `Can't open section '<секция>'`). Лишние секции базы не мешают |
| `misc\simulation_objects_props.ltx` | свойства смартов (`simulation_objects.script`, регистрация смарта) | смарт пака без своей секции — вылет `FATAL! добавь смарт террейн <смарт> в файл gamedata\configs\misc\simulation_objects_props.ltx` |
| `misc\simulations\default_custom.ltx`, `misc\simulation_objects_props_custom.ltx`, `creatures\game_relations_custom.ltx` | данные редактора фракций | чтение и запись файлов базы, строка `~ [level_pack] '<id>' does not ship ...` (см. "[Файлы, которые пишет игра](#файлы-которые-пишет-игра)") |
| `game_maps_single.ltx` (дерево `game.ltx`) | карты ПДА: `[global_map]`, `[level_maps_single]`, секции уровней с `global_rect`, `weathers`, `music_tracks` | ПДА строит карты уровней базы. Уровень без секции в `game.ltx` — погода `[default]` (`level_weathers.script`), без `music_tracks` — без музыки. Ключ `[level_maps_single]` без своей секции — вылет (`R_ASSERT`) |
| `misc\simulations\*.ltx` | отряды на старте: секции — имена смартов (`sim_brain.fill_start_position`) | смарты, которых нет в спавне, пропускаются молча: стартовых отрядов нет |
| `plugins\new_game_start_locations\*.ltx` | стартовые смарты группировок (окно группировки) | в списке смарты базы; актёр встаёт в точку спавна: `! [ALife] the start smart terrain '<имя>' is not in [all.spawn]: the actor starts at the position of the spawn`. Нет секции группировки — ошибка `ui_mm_fe_no_start_location_list` |
| `misc\level_pack\level_links.ltx` | связи уровней, см. [ниже](#level_linksltx) | связи базы по именам уровней |
| `scripts\gw_location_pack_data.script` | таблицы уровней: `level_names_s`, `uniqueSmarts`, `mutants_tier_by_lvl`, `anomaly_zone_spots`, `active_levels`, `labs`, `level_offsets` и др. (через `sim_tables`, `sim_brain`, `sim_smart`, `pda`) | `active_levels`, `labs`, `level_offsets` хранят id уровней графа: с данными базы они указывают на чужие уровни. Без ошибок, данные неверны |

### Желательные файлы

| Файл | Кто читает | Без своего файла пака |
|---|---|---|
| `misc\smart_terrain_masks.ltx` | `sim_squad_scripted` | у смарта пака нет типа локации |
| `misc\smart_names.ltx` (`[levels]` — список уровней, `[<уровень>]` `<смарт> = <id строки>`) и строки `text\<язык>\st_smart_names_*.xml` | `smart_names` | вместо названия — имя объекта смарта |
| `misc\surge_manager.ltx` | `surge_manager` | укрытия базы не найдены: укрытий от выброса нет |
| `settings\allowed_respawn.ltx` | `sim_brain.allowed_respawn` (ищет имя уровня подстрокой в `level` группировки) | респауна на уровнях пака нет |
| `sr_teleport_sections.ltx` | `se_zones` | неизвестные имена пропускаются |
| `plugins\faction_quick_travel.ltx` | `fast_travel` | смарты пака не находятся |
| `misc\task_manager.ltx` с `tasks\tasks_by_level\` | `task_manager` | задания про объекты базы (последствия не разбирались) |
| `configs\scripts\<уровень>\` | логика смартов: путь пишет `custom_data` смарта в спавне пака | папки базы не нужны, если спавн их не называет |
| `game_story_ids.ltx`, `game_spawn_story_ids.ltx` | story id спавна (`alife_simulator_script`) | лишние id базы не мешают; нужны id, которые есть в спавне пака |
| строки `text\<язык>\`: имена уровней (`st_levels.xml`, `st_level_name_*`), название пака | таблица строк | вместо текста id строки |
| текстуры карт: `textures\ui\ui_global_map*.dds` (`[global_map] texture`), карта уровня — `[level_map]` в `levels\<уровень>\level.ltx` | ПДА | глобальная карта базы; уровень без `[level_map]` — `! default LevelMap used for level[<уровень>]` |

`game_levels.ltx`, `game_graphs.ltx`: в игре их читает только код редактора свойств (сборка не `MASTER_GOLD`), граф для игры — в `all.spawn`. Список уровней (`Level_Scan`) строится по папкам `levels\`, не по `game_levels.ltx`.

### level_links.ltx

`configs\misc\level_pack\level_links.ltx` — связи уровней пака: с каких уровней смарты берут межуровневые цели. Без связей война идёт только внутри уровня.

```ini
[level_links]
; <уровень> = <связанные уровни через запятую>
; имена - как в графе all.spawn (имя уровня в game.graph), не id
my_village = my_swamp, my_factory
my_swamp   = my_village
my_factory = my_village, my_lab
my_lab     = my_factory
```

- Ключ — уровень, значение — его соседи через запятую. Связь не обязана быть взаимной: строка описывает только соседей своего уровня. Связь уровня с самим собой и повторы игнорируются.
- Соседей обычно берут по переходам между уровнями (так устроен файл базы), но это не правило: связь значит только «смарты этого уровня ищут цели и там».

Кто читает:

- плагин `gw_eoc` (`find_targets`) — через слои, то есть файл активного пака. Читает при первом подборе целей в партии и после перечитывания конфигов. Смарты связанных уровней — кандидаты в межуровневые цели (кроме режима арены). Дальний поиск обходит уровни кольцами по тем же связям: свой уровень, связанные, связанные со связанными. В лог:

  ```
  [gw_eoc] find_targets: N level(s) with M link(s) from misc\level_pack\level_links.ltx
  [gw_eoc] find_targets: [level_links] of misc\level_pack\level_links.ltx: levels not in the game graph ignored: <имена>
  [gw_eoc] find_targets: no misc\level_pack\level_links.ltx: the targets of the own level only
  ```

  Последняя строка — файла нет нигде (ни в паке, ни в базе).
- Lua: таблица `gw_location_pack_data.level_links` (`{[id уровня] = {[id связанного] = true}}`) заполняется при первом обращении, когда есть `alife()`. Неизвестные имена — предупреждения `gw_location_pack_data: unknown level '<имя>' in ...` и `gw_location_pack_data: <уровень> links unknown level '<имя>' (...)`. Сейчас скрипты базы таблицу не читают.

Пак без своего файла получает связи базы: уровень с тем же именем, что в базе, — соседей из базы (если они есть в графе пака), новые уровни — ни одного соседа. Вылета нет.

### level_pack.ltx

`configs\misc\level_pack\level_pack.ltx` — паспорт **встроенного** пака:

```ini
[level_pack]
; id встроенного пака (нет ключа - gw_base)
id      = gw_base
; версия: уходит в сейв (gw/game/level_pack_version)
version = 1.0.0
; необязательно: save_compat (целое > 0), name, description, preview -
; те же ключи, что [location] у пака-аддона
```

Движок читает его один раз при запуске, до монтирования паков и аддонов (в дерево `system.ltx` файл не входит). Лаунчер берёт из него id, название, описание и версию встроенного пака. Нет файла — id встроенного пака `gw_base`: `! [level_pack] '<путь>' not found, the built-in location pack is taken as 'gw_base'`.

Паку-аддону этот файл не нужен: его паспорт — `[addon]` (`id`, `version`) и `[location]` в `addon.ltx`. Свой `level_pack.ltx` в паке не читается ни движком, ни лаунчером; Lua берёт активный пак из реестра движка (`level_pack.list()`, `utils.get_level_pack()`), а не из файла. Не кладите его: файл по этому пути при активном паке отдаёт копию пака, и чужой скрипт, который читает его напрямую, получит не паспорт базы.

Что перечитывает смена пака и что она оставляет — в разделе "[Смена пака: что перечитывается](#смена-пака-что-перечитывается)".

## Смена пака: что перечитывается

Смена пака (как и смена провайдера слота) идёт в главном меню без игры, по шагам:

1. Данные смартов `all.spawn` прошлого пака (их грузит в фоне карта редактора фракций и окно выбора группировки) сбрасываются, загрузка останавливается.
2. Выгружаются плагины по требованию тех аддонов, которые выключаются, затем меняются слои файловой системы.
3. Перечитываются конфиги: `system.ltx`, `game.ltx`, `faction_editor_config.ltx` (данные редактора фракций пака; до данных `init_game_globals`, потому что персонажи берут из него звуки и визуалы; патчи `mod_*.ltx` к нему сам редактор фракций не видит — он открывает файл на запись, без патчей), данные `init_game_globals` (персонажи, диалоги, инфопоршни, энциклопедия, группировки, ранги, репутация). Затем грузятся плагины по требованию.
4. Таблица строк.
5. То, что движок держит по имени файла: объекты пула (`ObjectPool`), модели, анимации, описания текстур, звуки. Погода (`CEnvironment`): списки циклов и эффектов погоды строятся заново по новым слоям, уже прочитанные циклы сбрасываются, конфиги эмбиентов, звуковых каналов и эффектов (`environment\ambients.ltx`, `sound_channels.ltx`, `effects.ltx`) читаются заново — новый цикл погоды аддона или провайдера `world.weather` работает. Описания UI-текстур (`ui\textures_descr\*.xml` всех слоёв) и `color_defs` читаются заново — так же, как их читает `ui_restart`: метки и карты пака, иконки аддона работают без `ui_restart`. После них заново строится экран загрузки: разметка `ui_mm_loading_screen.xml` и её текстуры берутся из слоёв нового набора (пак или провайдер слота может положить свои). Если экран загрузки в этот момент показан (загрузка уровня, прекэш), он остаётся прежним: `! [level_pack] the loading screen is shown: it keeps the layout of the previous content`.
6. Список уровней (`Level_Scan`). Смарт старта, выбранный в окне группировки на прошлом контенте, и стартовые вершины графа сбрасываются: они относятся к графу прошлого пака, окно группировки нового меню выберет их заново.
7. Растёт счётчик поколения контента: кэши движка, которые его сравнивают, перечитывают свои файлы. Так, `map_spots.xml` карты редактора фракций читается заново.
8. Пак становится активным; если он не положил свои `*_custom.ltx`, в лог — предупреждение `~ [level_pack] '<id>' does not ship ...` (см. "[Файлы, которые пишет игра](#файлы-которые-пишет-игра)"). Lua запускается заново (см. ниже), главное меню строится заново; данные смартов `all.spawn` нового пака начинают грузиться в фоне. В лог — `* [slots] the content is applied, X sec`, затем приходит событие `addons_content_applied` и вызывается `ui_main_menu.on_level_pack_applied(id, action, ok)`.

Если смарта старта нет в `all.spawn` (список старта другого пака, удалённый смарт), актёр появляется там, куда его ставит спавн, а имя смарта сбрасывается, чтобы следующая загрузка не искала его снова:

```
! [ALife] the start smart terrain '<имя>' is not in [all.spawn]: the actor starts at the position of the spawn
```

**Lua.** После смены пака — новое Lua-состояние: модули грузятся с нуля, `ini_file` на уровне модуля, кэши модулей (`utils.ini_cached`, таблицы смартов и уровней) и окна меню уже видят файлы нового пака. Подписываться на `addons_content_applied`, чтобы перечитать свои конфиги, скриптам не нужно (событие нужно плагинам, которые пережили смену).

Данные смартов `all.spawn` грузятся в фоне, и окно меню может открыться раньше, чем они готовы: тогда `get_spawn_smart_level_name(smart)` отдаёт `""`. Ревизию этих данных даёт глобальная функция движка:

```lua
-- u32: 0 - данные смартов all.spawn ещё не загружены (старт игры, сразу
-- после смены пака); другое число - загружены. Меняется при каждой новой
-- загрузке данных и после смены типа смарта (SetSmartType карты редактора)
get_spawn_smart_map_revision()
```

Окно, которое строит подписи по `all.spawn`, запоминает ревизию и перестраивает подписи, когда она сменилась. Так делает `ui_mm_faction_select.script`:

```lua
function faction_ui:Update()
  CUIScriptWnd.Update(self)
  -- Окно могло открыться до загрузки данных смартов (ревизия 0): подписи
  -- локаций тогда без названия уровня
  local rev = get_spawn_smart_map_revision()
  if rev ~= 0 and rev ~= self.smart_map_rev then
    self.smart_map_rev = rev   -- ревизия, по которой построены подписи
    -- перестроить только подписи; состав списка и выбор не меняются
    self:RefreshMapLabels()
  end
  -- ...
end
```

В том же окне запасная точка старта режима `vs_` (`pre_military_main`) предлагается, только если её смарт есть в `simulation_objects_props.ltx` активного пака; нет списка стартовых локаций группировки — локализованная ошибка `ui_mm_fe_no_start_location_list`.

**Что переживает смену** — только то, что лежит вне Lua:

- обычные (не persistent) ключи шины данных `data_bus`: ключ с id уровня или именем смарта прошлого пака остаётся, пока его не сотрут. Публикуя такие ключи, стирайте те, которых в новом наборе нет (примеры — `sim_smart.publish_unique_smarts`, `sim_smart.publish_mutant_rules`: стирает ключи `gw_eoc/mutants/<id уровня>` уровней, которых нет в паке);
- файлы в appdata, например `axr_options.ltx` (`[character_creation]`: смарт старта прошлой новой игры);
- `*_custom.ltx` базы: пак, который их не положил, читает данные редактора фракций базы со смартами базовых уровней. Поэтому пак кладёт их сам, хотя бы пустыми (см. "[Файлы, которые пишет игра](#файлы-которые-пишет-игра)"); пропуск виден в логе строкой `~ [level_pack] '<id>' does not ship ...`.

**Что смена пака не перечитывает** (см. также "[Ограничения](../troubleshooting/#что-не-подхватывается-или-требует-перезапуска)"):

- материалы `gamemtl.xr`, шрифты и текстуры, которые держит меню;
- данные `init_game_globals`, которые держат живые объекты (в главном меню без игры таких нет);
- файлы, которые скрипты читают мимо слоёв файловой системы: `axr_dynamic_spawn.script` (`io.open`) видит файлы базы, а не пака. `game_relations_custom.ltx` через слои читают и `game_relations.script`, и вкладка отношений редактора фракций; пишет его редактор тоже через слои — с паком в его записываемый слой (см. "[Файлы, которые пишет игра](#файлы-которые-пишет-игра)"). Строки-комментарии файла при записи не сохраняются.

## Консоль и Lua

| Команда | Что делает |
|---|---|
| `level_pack_list` | установленные паки: `* [level_pack] (active) '<id>' <версия>, save_compat N, built-in` |
| `level_pack_switch <id>` | сменить пак (в главном меню без игры) |
| `g_level_pack` | пак следующего запуска (`user.ltx`) |

Lua, модуль движка `level_pack`:

```lua
-- { {id, version, save_compat, name, description, preview, builtin,
--    active}, ... }, встроенный первым
level_pack.list()
-- id активного пака
level_pack.active()
-- заявка на смену; false - нет пака или идёт игра.
-- action - строка для ui_main_menu.on_level_pack_applied(id, action, ok):
-- "new_game", "load:<сейв>" или ""
level_pack.switch(id, action)
-- true: смена ждёт кадра меню
level_pack.switch_pending()
-- true: сейв можно грузить сейчас; false - нет (смена пака уже заказана
-- или окно ошибки)
level_pack.check_save(save)
```

Глобальная функция `get_spawn_smart_map_revision()` — ревизия данных смартов `all.spawn` (0 — ещё не загружены), см. "[Смена пака: что перечитывается](#смена-пака-что-перечитывается)".
