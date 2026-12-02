---
title: "Аддоны: достижения"
description: "«Достижения» — часть игры (скрипты gwachievements.script), а не отдельный аддон: бывший аддон gwdachievements перенесён в базу. Раздел «Достижения» стартового меню виден…"
sidebar:
  label: "Достижения: свои достижения и источники"
  order: 13
importedUpdated: 2026-11-27
---

## Что это

«Достижения» — часть игры (скрипты `gw_achievements_*.script`), а не отдельный аддон: бывший аддон `gwd_achievements` перенесён в базу. Раздел «Достижения» стартового меню виден всегда, клик по плитке открывает окно базы. Прогресс общий для всех прохождений и всех копий игры и лежит в профиле пользователя ОС, вне сейвов.

Аддон может:

- добавить **свои** достижения (файл ltx или реестры Lua);
- завести **свой источник** событий (`addons.register_achievement_source`) и сам считать по нему;
- двигать счётчики и выдавать достижения из кода (`addons.achievements.*`);
- узнать о получении достижения (событие `gw_achievements_on_unlock`).

Ни одно из этого не нужно включать отдельно: достаточно, чтобы аддон был загружен.

## Как устроено: три вида записей

| Запись | Что это |
|---|---|
| категория (`category`) | группа в окне: подпись и порядок |
| счётчик (`counter`) | ЧТО считаем: источник, фильтры, как сводить прохождения |
| достижение | какой счётчик, сколько нужно, как показать; либо `trigger = true` — достижение без счётчика, его выдаёт код |

Значение счётчика прохождения лежит в сейве и откатывается вместе с ним; в общий прогресс идёт рекорд прохождения. Итог счётчика — сумма (`agg = sum`) или максимум (`agg = max`) по всем прохождениям без читов. Достижение получено, когда итог счётчика стал `>= goal`.

## Вариант 1: файл ltx

Файл аддона: `gamedata\configs\gw_achievements\<id аддона>.ltx`. Базу читает сама игра: она собирает все `configs\gw_achievements\*.ltx` всех слоёв, кроме патчей `mod_*.ltx`. Старая папка `configs\gwd_achievements\` **не поддерживается**. Определения самой игры — `GlobalWar\gamedata\configs\gw_achievements\core.ltx`: там в шапке полный формат и все встроенные источники, а ниже — готовые примеры.

Чужую запись (цель, иконку, порядок) меняет DLTX-патч `configs\gw_achievements\mod_core_<id аддона>.ltx` с секцией `![<id достижения>]`, см. "[Патчи конфигов, XML и строк](../patches/)".

Комментарий — от `;` до конца строки. `//` не писать: движок режет его как комментарий везде.

```ini
; gamedata\configs\gw_achievements\my_fishing.ltx
; Файл аддона my_fishing. Секции трёх видов: category., counter., достижение.

; --- Категория: группа в окне достижений. Не обязательна: без неё группа
; показывается с id вместо подписи и стоит в конце списка. Можно взять
; общую категорию базы misc или addons, тогда своя не нужна.
[category.my_fishing]
; id строки подписи группы (строка в configs\text\<язык>\ твоего аддона)
name  = st_my_fishing_cat
; порядок группы в списке категорий, по возрастанию
order = 9000

; --- Счётчик. id глобален: начинать с id аддона. Заняты id updated и tainted
; (это поля файла прогресса).
[counter.my_fishing_clicks]
; источник значений. custom — только из кода: addons.achievements.add / raise
source = custom
; как сводить прохождения: sum — сумма (по умолчанию), max — лучшее прохождение
agg    = sum

; --- Достижение по счётчику. id секции — id достижения, глобальный: тоже
; с префикса аддона.
[my_fishing_clicks_3]
; id счётчика без префикса "counter."
counter  = my_fishing_clicks
; цель: итог счётчика >= goal — достижение получено
goal     = 3
; группа в окне (секция [category.<id>]); по умолчанию addons
category = my_fishing
; порядок внутри группы, по возрастанию; при равном — по id
order    = 100
; иконка: id текстуры из textures_descr либо путь от textures\ без .dds.
; Не задана — иконка базы по умолчанию
icon     = ui_achivments_kill_1_leaders
; id строки названия
name     = st_my_fishing_clicks_3_name
; id строки описания; {goal} в тексте заменится числом из goal
desc     = st_my_fishing_clicks_3_desc
; true — до получения в окне «???»
hidden   = false

; --- Достижение-триггер: счётчика нет, его выдаёт код
; addons.achievements.unlock("my_fishing_trigger")
[my_fishing_trigger]
; true вместо counter / goal
trigger  = true
category = my_fishing
order    = 110
name     = st_my_fishing_trigger_name
desc     = st_my_fishing_trigger_desc
```

Текст для игрока — только id строк: заведите их в `gamedata\configs\text\rus\` и `...\eng\` аддона. В тексте названия движок подставляет `@faction_<группировка>@` — имя группировки из редактора фракций.

Секция без `counter` и `trigger` — заготовка для наследования (`[a]:b`), в список не попадает: ступени одного достижения удобно делать наследованием (пример — `gwd_ach_kill_npc_100` и следующие в `core.ltx`).

**Ошибки** (нет счётчика, `goal <= 0`, нет строки `name` / `desc`, повтор id, зарезервированный id счётчика) пишутся в лог строкой `WARNING! [gw_achievements] ...`; плохая запись пропускается, остальные работают. Ключ счётчика, которого не понимает его источник (опечатка, фильтр другого источника), — тоже `WARNING`: счётчик работает, а такой фильтр не действует.

Свой файл вне `configs\gw_achievements\` можно подключить вызовом `addons.achievements.register_file("<путь от configs\\>")` в `on_load`.

## Вариант 2: реестры Lua

Те же записи — таблицами из `on_load` (форма, которую показывает тестовый аддон `GlobalWar\addons\tests\test_achievements`):

```lua
function on_load(ctx)
  -- Категория: {id, name (id строки), order}
  addons.register_achievement_category({
    id = "my_fishing_lua", name = "st_my_fishing_cat_lua", order = 9010
  })

  -- Счётчик: {id, source, agg, keep_on_load, фильтры и параметры источника}
  addons.register_achievement_counter({
    id = "my_fishing_all", source = "custom"
  })

  -- Достижение: {id, counter | trigger = true, goal, category, order, icon,
  -- name, desc, hidden}
  addons.register_achievement({
    id = "my_fishing_5", counter = "my_fishing_all", goal = 5,
    category = "my_fishing_lua", order = 100,
    name = "st_my_fishing_5_name", desc = "st_my_fishing_5_desc"
  })
end
```

Функции возвращают `true`, либо `false, причина` (`"bad id"`, `"exists"`, `"bad agg"`). Правила:

- `id` — только `A-Z a-z 0-9 _ . -`; иначе отказ и предупреждение в лог;
- повтор регистрации того же владельца заменяет запись; id, занятый **другим** владельцем, — отказ `"exists"`;
- массив в поле (фильтр) пишется таблицей `{"a", "b"}` — как список через запятую в ltx, булево — `true` / `false`.

Снять запись раньше выгрузки аддона: `addons.unregister_achievement(kind, id, opts)`, где `kind` — `"achievement"`, `"counter"`, `"category"` или `"source"`; возвращает `true` или `false, "not found" | "owner"` (чужую запись снять нельзя).

## Свой источник событий

Если ни один встроенный источник не подходит (например, «поймано рыб»), аддон заводит свой источник и сам сообщает базе о событиях:

```lua
function on_load(ctx)
  -- Источник: id должен быть новым (встроенный занять нельзя).
  -- agg — как сводить прохождения: "sum" (по умолчанию) или "max".
  -- keys — ключи-фильтры, которые понимают счётчики этого источника.
  addons.register_achievement_source({
    id = "my_fishing_fish", agg = "sum", keys = {"fish"}
  })

  -- Счётчик без фильтра: считает любую рыбу
  addons.register_achievement_counter({
    id = "my_fishing_fish_all", source = "my_fishing_fish"
  })
  -- Счётчик с фильтром: только щуки (список — через запятую в ltx,
  -- таблицей в Lua)
  addons.register_achievement_counter({
    id = "my_fishing_pike", source = "my_fishing_fish", fish = "pike"
  })
end

-- Где-то в коде аддона, когда рыба поймана
local function on_caught(kind)
  -- +1 всем счётчикам источника, чей фильтр подходит к полям.
  -- Возвращает число счётчиков, которым прибавили (0 — никому).
  local n = addons.achievements.emit("my_fishing_fish", 1, {fish = kind})
  utils.debug("[addon:my_fishing] caught %s, counters: %d", kind, n)
end
```

- `addons.achievements.emit(source, n, fields)` — `+n` счётчикам источника; `emit_max(source, value, fields)` — счётчик прохождения становится `max(счётчик, value)`.
- `fields` — таблица `{ключ = значение}`. Счётчик подходит, если **каждый** его фильтр содержит значение соответствующего поля (сравнение как строк). Фильтр без поля в `fields` не подходит; поле, по которому у счётчика нет фильтра, не мешает.
- Источник, не зарегистрированный через `addons.register_achievement_source` (или встроенный), `emit` не принимает: предупреждение один раз и результат `0`.
- Счётчики в ltx пишутся так же: `source = my_fishing_fish`, `fish = pike`.

## Функции addons.achievements

| Функция | Что делает |
|---|---|
| `addons.achievements.add(counter_id, n)` | `+n` счётчику прохождения (`n` по умолчанию 1, должен быть `> 0`). `true`, если принято. Только в идущей игре, иначе `false` |
| `addons.achievements.raise(counter_id, value)` | счётчик прохождения = `max(счётчик, value)`. Только в игре |
| `addons.achievements.unlock(achievement_id)` | выдать достижение с `trigger = true`. `true` — получено (сейчас или раньше). Достижение со счётчиком так не выдаётся (предупреждение, `false`). В прохождении с читами — `false` |
| `addons.achievements.get(achievement_id)` | `{value, goal, unlocked, unlocked_at}` (`unlocked_at` — unix-время или `nil`) либо `nil`, если такого достижения нет |
| `addons.achievements.register_file(path, opts)` | подключить свой файл определений (путь от `configs\`); звать в `on_load`; снимается при выгрузке аддона (владелец — `opts.owner` или аддон текущего `on_load`) |
| `addons.achievements.emit(source, n, fields)` | `+n` счётчикам своего источника, см. выше |
| `addons.achievements.emit_max(source, value, fields)` | то же, но `max` |
| `addons.achievements.open(menu)` | окно достижений поверх главного меню (`menu` — окно главного меню, как в `on_click` кнопки меню) |

Неизвестный id счётчика в `add` / `raise` пишет предупреждение один раз на id за Lua-состояние (иначе опечатка засыпала бы лог на каждое событие).

## Событие gw_achievements_on_unlock

Шина событий, схема `"s"`: аргумент — id полученного достижения (своего и чужого). Прогресс уже записан, уведомление игроку идёт следом. Тестовые отметки (`-gw_ach_count_cheats`) событие не шлют. Бывшее событие аддона `gwd_achievements_on_unlock` удалено.

```lua
function on_load(ctx)
  -- Подписка: колбэк получает id достижения
  RegisterScriptCallback("gw_achievements_on_unlock", function(id)
    -- состояние можно спросить: {value, goal, unlocked, unlocked_at}
    local s = addons.achievements.get(id)
    utils.debug("[addon:my_fishing] unlocked %s (%s / %s)", tostring(id),
      tostring(s and s.value), tostring(s and s.goal))
  end)
end
```

Подписка снимается вместе с аддоном при `addon_reload`. Плагины получают то же событие по имени, см. "[Список событий](../../plugins/api/events_list/)".

## Встроенные источники

Фильтры — списки через запятую; без фильтра считается всё. Полный перечень, с примерами счётчиков, — шапка `GlobalWar\gamedata\configs\gw_achievements\core.ltx`. Допустимые ключи каждого источника — таблица `SOURCE_KEYS` в `gw_achievements_defs.script`.

| Источник | Что считает | Фильтры и параметры |
|---|---|---|
| `kill_npc` | актор убил человека | `community`, `rank`, `weapon` (`grenade` / `knife` / `shotgun`), `weapon_kind`, `ammo_prefix` |
| `kill_monster` | актор убил мутанта | `species`, `section_prefix`, `weapon`, `weapon_kind`, `ammo_prefix` |
| `kill_leader` | убит командир отряда (отряд лидера группировки не в счёт) | — |
| `kill_faction_leader` | убит лидер группировки | — |
| `kill_streak` | серия убийств людей | `count` (убийств), `window` (секунд) |
| `kill_burst` | несколько людей одним снарядом | `weapon` (`grenade` / `bullet`), `count`, `spread` (мс) |
| `kill_crow` | убита ворона | — |
| `actor_death` | смерть актора | `cause` (`anomaly` / `fall` / `surge` / `psi_storm` / `radiation`), `anomaly` (`electra` / `gravi` / `fire` / `chemical` / `fuzz`), `killer_community` |
| `azazel_death` | смерть в режиме Азазеля | — |
| `actor_hit` | хит актору | `section`, `section_prefix`, `hit_type` |
| `out_of_level` | актор провалился за карту | `margin`, `ray_seconds`, `ray_range` |
| `stat` | статистика базы `xr_statistic.inc_counter(<stat>)`, `+1` за вызов | `stat` (обязателен) |
| `item_use` | использован предмет | `section`, `section_prefix` |
| `item_repair` | ремонт предмета | `by` (`self` — ремкомплект / `mechanic` — техник) |
| `medic_heal` | лечение у медика в диалоге | — |
| `corpse_search` | обыскан труп НПС (каждый один раз) | — |
| `trade_sell` | продан предмет | `section`, `section_prefix`, `partner_profile`, `partner_story` |
| `money_peak` | наибольший баланс за прохождение (`agg = max`) | — |
| `money_earned` | заработано денег (без выручки от продажи торговцам) | — |
| `levels_visited` | число посещённых уровней (`agg = max`) | — |
| `zone_conquest` | вся Зона у группировки актора и её союзников (0 или 1, `agg = max`) | `faction` |
| `mode_won` | победа в режиме (0 или 1, `agg = max`) | `mode` (`meatgrinder` / `survival` / `global_war` / `custom_war`), `difficulty`, `bodycam` |
| `conquest_factions` | за сколько разных группировок захвачена Зона (вне прохождений, `agg = max`) | — |
| `achievements_unlocked` | сколько достижений получено (вне прохождений, `agg = max`) | — |
| `faction_slots` | сколько слотов редактора группировок создано (вне прохождений, `agg = max`) | — |
| `console_command` | команда, набранная игроком в консоли (вне прохождений, читы тоже считаются) | `command`, `args` |
| `console_exec` | выполненная консольная команда из любого источника | `command`, `args` |
| `console_state` | настройки консоли после команды (0 или 1, вне прохождений) | `state` — `"cmd>=n, cmd2<=m"`, операции `>=` `<=` `>` `<` `=` |
| `engine_crash` | прошлый запуск закончился ошибкой движка (`+1` за вылет) | — |
| `dialog_start` | начало разговора актора | — |
| `actor_sleep` | часы сна | — |
| `companion_hire` | НПС стал напарником актора | — |
| `smart_capture` | актор захватил точку | `smart_type` (`base` / `resource` / `territory` / `lair` / `camp` / `point`) |
| `custom` | только из кода: `addons.achievements.add` / `raise` | — |
| `<источник аддона>` | `addons.register_achievement_source`; значения — `emit` / `emit_max` | ключи из `keys` источника |

Дополнительно у счётчика есть ключ `keep_on_load = true`: счётчик не откатывается загрузкой сейва (так считаются смерти актора). Обычный счётчик откатывается вместе с сейвом, и повторённые после загрузки события рекорд не двигают.

Часть источников получает события из шины игры; их список объявлен в `axr_main.script` и описан в "[Список событий](../../plugins/api/events_list/)" (раздел «achievements»): `actor_statistic_changed`, `gw_lastline_conquest_done`, `gw_survival_finished`, `actor_companion_added`, `actor_on_item_repair`, `actor_healed_by_medic`, `crow_on_death`, `debug_cmd_on_execute`.

## Правила id

- **id глобальные** — общие для базы и всех аддонов: достижения (секция или `id`), счётчики, категории и источники. Начинайте их с id аддона (`my_fishing_...`): так вы не занимаете чужой id и не получаете отказ `"exists"`.
- id достижений базы начинаются с `gwd_ach_` — это нормально, префикс остался от бывшего аддона; свои достижения так не называйте.
- id счётчика не может быть `updated` или `tainted` (поля файла прогресса).
- id встроенного источника занять нельзя.
- Дубли id в разных файлах ltx — `WARNING`, запись-дубль пропускается.

## Где хранится прогресс

Файл `progress.ltx` в хранилище базы: `<папка пользовательских данных ОС>/com.ruut.stalker/game/core/achievements/progress.ltx` (Windows — `%APPDATA%`, macOS — `~/Library/Application Support`, Linux — `$XDG_CONFIG_HOME` или `~/.config`). Ключ запуска `-user_data <папка>` заменяет корень. Это вне папки игры и вне сейвов: прогресс общий для всех копий игры и переживает переустановку.

Хранилище базы — `_gw_internal.core_user_data_open("achievements")`, внутренняя функция для скриптов базы: вызов из модуля аддона получает `nil, "access_denied"` (проверка по Lua-стеку, не граница безопасности — аддону её звать не нужно). Свои данные аддон хранит через `addons.user_data` — "[Файлы аддона](../lua_api/#файлы-аддона-папка-appdata-игры)". При первом открытии, если папки `core/achievements/` ещё нет, движок копирует файлы старой `.../game/addons/gwd_achievements/` (исходные остаются).

Если вторая копия игры пишет тот же файл, прогресс сливается (максимум рекордов), запись идёт под межпроцессной блокировкой. Больше 200 прохождений — самые старые сворачиваются в архив.

## Что бывает при выключении аддона

- Выгрузка аддона (`addon_reload`, отключение) снимает **все его записи**: категории, счётчики, достижения, источники, зарегистрированные из Lua, и файлы, подключённые через `addons.achievements.register_file`. Окно перестаёт их показывать.
- Достижения, определённые файлом `configs\gw_achievements\<id>.ltx`, пропадают из списка вместе со слоем аддона.
- Уже **полученные остаются** в `progress.ltx` и вернутся в окно, когда аддон включат снова; счётчики тоже сохраняются в рекордах прохождений.
- Подписка на `gw_achievements_on_unlock`, сделанная в `on_load`, снимается вместе с остальными регистрациями аддона (так делает тестовый аддон).

## Защита от читов

Прохождение, в котором использовались читы, **не засчитывается** в достижения: помечается навсегда (в сейве и в файле), выдача `unlock` отказывает, а прогресс счётчиков не идёт в итог. Метку ставят читерские переменные консоли, открытый на уровне отладочный спавнер и команды отладочной консоли (`-dbg`). Игрок увидит уведомление о пометке.

Ключ запуска `-gw_ach_count_cheats` — тестовый режим: прогресс читерского прохождения считается, но достижения пишутся в секцию `[unlocked_test]` и в настоящий итог не идут (в окне и в уведомлении они помечены как тестовые; событие `gw_achievements_on_unlock` для них не шлётся).

## Опции и консоль

- Вкладка опций базы «Достижения», id `gw_achievements`, секция `[gw_achievements]` в `axr_options.ltx`: `gw_achievements_notify` (уведомление о получении, по умолчанию включено), `gw_achievements_sound` (звук, включён), `gw_achievements_milestones` (вехи 25 / 50 / 75 %, выключено). Старые значения `[gwd_achievements]` переносятся один раз.
- Консольные команды: `gw_ach_test_notify` — тестовое уведомление; `gw_ach_reveal_hidden` (только с `-dbg`) — показывать скрытые достижения в окне.
- Меню: событие `main_menu_on_achievements_click` по-прежнему приходит подписчикам при клике по плитке «Достижения», но окно открывает сама база (`ui_main_menu.OnButton_achievements_clicked`).

## Образец

`GlobalWar\addons\tests\test_achievements` — тестовый аддон: файл ltx, источник и счётчики из Lua, консольные команды, подписка на событие. Сценарий проверки — `GlobalWar\addons\tests\README.md`, раздел `test_achievements`.
