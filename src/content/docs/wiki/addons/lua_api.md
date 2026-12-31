---
title: "Аддоны: справочник addons.*"
description: "addons — модуль gamedata\\scripts\\addons.script, публичный фасад для аддонов. Зовите addons., а не внутренние модули (gwhooks, gwoptions, gwregistry, gwslots): их устройство…"
sidebar:
  label: "Справочник addons.*"
  order: 12
importedUpdated: 2026-11-27
---

## Общие правила

`addons` — модуль `gamedata\scripts\addons.script`, публичный фасад для аддонов. Зовите `addons.*`, а не внутренние модули (`gw_hooks`, `gw_options`, `gw_registry`, `gw_slots`): их устройство может меняться, сигнатуры фасада сохраняются.

- **Ошибки не бросаются.** Неверный вызов пишет предупреждение в лог (`utils.warn`) и возвращает `false` или `nil`. Исключение — `register_keybind` с несуществующим действием правильного вида (`"kCUSTOM99"`): в сборке, где luabind проверяет ошибки, обращение к такому действию — ошибка Lua, она обрывает `on_load` (аддон `failed`); в сборке без проверок — обычный отказ с предупреждением.
- **Владелец** регистрации определяется одним правилом для хуков, опций, вкладок, кнопок и реестров: `opts.owner` (у `options.register_tab`, `register_pda_tab`, `register_menu_button`, `register_menu_track`, `register_faction_editor_tab`, `register_appearance_panel`, `register_game_mode`, `register_challenge` — ещё `def.owner`) → аддон, чей `on_load`, `on_register_classes` или `on_slot_active` (у провайдера слота) идёт сейчас → `unknown`. `addons.loading_addon()` возвращает id только во время `on_load`; в `on_register_classes` и `on_slot_active` он `nil`, но владелец всё равно этот аддон. Вне этих вызовов (в `on_game_start`, колбэках, по таймеру) без `opts.owner` владелец `unknown` — передавайте `opts.owner = "<id аддона>"`. Исключения: режимы, испытания, маршруты, раскладки уровня, `addons.timer` и `profile_zone` вне `on_load` определяют аддон по модулю, из которого их вызвали (не вышло — `unknown`). У регистраций базы владелец — `core`.
- **Имена** условий, эффектов, схем и биндов начинайте с `<id аддона>_`: иначе — предупреждение (у владельца `unknown` проверки нет). У классов предупреждения нет, но правило то же.
- **Время жизни** — до конца Lua-состояния. В новом состоянии всё пусто, `on_load` регистрирует заново. Консольная перезагрузка аддона `addon_reload <id>` снимает регистрации этого аддона — с его владельцем или с функцией из его модуля (см. "[Перезагрузка аддона](../lua/#перезагрузка-аддона-addon_reload)"); классы остаются.
- **Функции аддона вызываются защищённо.** Ошибка Lua в колбэке хука, условии, эффекте, бинде, `on_click` и `visible` кнопки меню, `create` вкладки ПДА и окна настроек, колбэке опции (`on_change`, `on_accept` и др.), функции вкладки редактора фракций (`build`, `refresh`, `save`, `discard`, `on_faction_*`, `on_reset_all`, колбэки `ctx.on`) с владельцем не `core` пишется в лог `! [addon:<id>] <что упало> failed:` со стеком. Игра получает безопасное значение (условие и `visible` — `false`, `create` — `nil`, хук — вызов идёт без него, остальное — ничего) и идёт дальше. Аддон не помечается, следующий вызов снова идёт в его функцию. Не защищены схемы, классы, поля опций, чей результат используется (`get_value`, `default`, `precondition`, `on_init_texture`), и хуки с `opts.unsafe = true`. Таблица значений и строки лога — "[Защищённые вызовы колбэков](../lua/#защищённые-вызовы-колбэков)".

## Все функции

| Функция | Возвращает | Раздел |
|---|---|---|
| `addons.lua_entries()` | массив Lua-частей | [Lua-части](#lua-части-аддонов) |
| `addons.loading_addon()` | id или `nil` | там же |
| `addons.is_loaded(id)` | `bool` | там же |
| `addons.is_failed(id)` | `bool` | там же |
| `addons.list()` | массив аддонов, `complete` | [Межаддонный API и список аддонов](#межаддонный-api-и-список-аддонов) |
| `addons.get(id)` | аддон или `nil` | там же |
| `addons.api_version()` | `"MAJOR.MINOR.PATCH"` или `nil` | там же |
| `addons.export(name, tbl, opts)` | `bool` | там же |
| `addons.import(name, opts)` | прокси или `nil` | там же |
| `addons.exports()` | массив экспортов | там же |
| `addons.state([id], opts)` | объект сохранения или `nil` | [Сохранение аддона в сейве](#сохранение-аддона-в-сейве) |
| `addons.relations.get / set / change / reset / list` | см. раздел | [Отношения группировок](#отношения-группировок) |
| `addons.companions.*`, `addons.squads.*`, `addons.trade.*` | см. раздел | [Напарники, отряды, торговля](#напарники-отряды-торговля) |
| `addons.surge.start / stop / is_started(kind)` | `bool` | [Отмена выброса](#отмена-выброса-и-пси-шторма-surge_on_before_start) |
| `addons.hook(target, fn, opts)` | handle или `nil` | [Хуки](#хуки) |
| `addons.hook_before(target, fn, opts)` | handle или `nil` | там же |
| `addons.hook_after(target, fn, opts)` | handle или `nil` | там же |
| `addons.unhook(handle)` | `bool` | там же |
| `addons.unhook_owner([owner])` | число снятых хуков | там же |
| `addons.list_hooks([target])` | массив или таблица | там же |
| `addons.NIL` | маркер «вернуть `nil`» для `hook_after` | там же |
| `addons.timer.on / start / stop / remaining / list` | см. раздел | [Таймеры аддона](#таймеры-аддона-addonstimer) |
| `addons.profile_zone(name, fn, ...)` | результаты `fn` | [Замер времени](#замер-времени-addonsprofile_zone) |
| `addons.profile_report / profile_dump / profile_reset / profile_enable` | см. раздел | там же |
| `addons.options.register_tab(def, opts)` | `bool` | [Опции](#опции-окна-настроек) |
| `addons.options.register(tab_id, desc, opts)` | `bool` | там же |
| `addons.options.patch("вкладка:опция", fields, opts)` | `bool` | там же |
| `addons.options.get("вкладка:опция")` | значение или `nil` | там же |
| `addons.options.get_tabs()` | массив вкладок | там же |
| `addons.options.set("вкладка:опция", value)` | `bool`, причина | там же |
| `addons.options.get_tab(tab_id)` | копия вкладки или `nil` | там же |
| `addons.options.get_desc("вкладка:опция")` | копия описания или `nil` | там же |
| `addons.register_pda_tab(def, opts)` | `bool` | [Вкладки ПДА](#вкладки-пда) |
| `addons.pda_open_tab(id)` | `bool` | там же |
| `addons.pda_active_tab()` | id или `nil` | там же |
| `addons.register_menu_button(def, opts)` | `bool` | [Кнопки меню](#кнопки-главного-меню) |
| `addons.register_game_mode(def, opts)` | `bool`, причина | [Режимы новой игры](#режимы-новой-игры) |
| `addons.unregister_game_mode(id, opts)` | `bool` | там же |
| `addons.game_modes()` | список `{id, owner, order, title, art}` | там же |
| `addons.game_mode()` | id режима идущей игры или `nil` | там же |
| `addons.game_mode_params()` | таблица параметров старта | там же |
| `addons.game_mode_rule(name, ...)` | значение правила идущего режима (по умолчанию — значение обычной игры) | [Правила режима](#правила-режима-rules) |
| `addons.route_load(file, section)` | id маршрута или `nil` | [Маршруты](#маршруты-addonsroute_) |
| `addons.route_points(id)` | точки `{vertex, position}` или `nil` | там же |
| `addons.route_follow(squad_id, id, target)` | `bool` | там же |
| `addons.route_stop(squad_id)` | — | там же |
| `addons.route_state(squad_id)` | `{route, target, step, done}` или `nil` | там же |
| `addons.route_define(id, points \| ltx_text[, section])` | `id` или `nil` | [Маршруты](#маршруты-addonsroute_) |
| `addons.route_undefine(id)` | — | там же |
| `addons.layout_load(file[, opts])`, `addons.layout_load_text(text, name[, opts])` | `id` или `nil, причина` | [Раскладка уровня](#раскладка-уровня-addonslayout_) |
| `addons.layout_unload(id)`, `addons.layouts()`, `addons.layout_levels(id)` | `bool` / список / список | там же |
| `addons.layout_point(id, name[, level])`, `addons.layout_points(id[, level[, tag]])`, `addons.layout_area(...)`, `addons.layout_areas(...)` | точка/зона или список | там же |
| `addons.layout_route(id, name[, level])`, `addons.layout_routes(id[, level])` | `id маршрута, props` или `nil, причина` / список имён | там же |
| `addons.layout_patrol(id, name)`, `addons.layout_patrols(id[, level])` | имя пути или `nil` / список имён | там же |
| `addons.layout_smarts(id[, level])`, `addons.layout_smart(id, name[, level])`, `addons.layout_smart_object(id, name[, level])` | записи смартов / запись / объект или `nil` | там же |
| `addons.layout_decor(id[, level])`, `addons.layout_decor_object(id, key)`, `addons.layout_decor_enable(id, on)` | записи / объект или `nil` / `bool` | там же |
| `addons.layout_bound(...)`, `addons.layout_bounds(...)`, `addons.layout_inside(...)`, `addons.layout_bounds_at(...)`, `addons.layout_bound_objects(...)` | контур / список / `bool` / список | «[Контуры](#контуры-bound)» в разделе «Раскладка уровня». События `layout_bound_on_enter` / `layout_bound_on_leave` — там же |
| `addons.layout_in_area(...)`, `addons.layout_area_objects(...)`, `addons.layout_point_use(...)`, `addons.layout_point_prop(...)`, `addons.layout_point_prop_object(...)` | `bool` / список / объект | «[Зоны](#зоны-вход-и-выход)» и «[Используемые точки](#используемые-точки-use-и-объект-на-точке-prop)» в разделе «Раскладка уровня». События `layout_area_on_enter` / `layout_area_on_leave`, `layout_point_on_focus`, `layout_point_on_use` — там же |
| `addons.register_challenge(def, opts)` | `bool`, причина | [Испытания](#испытания) |
| `addons.unregister_challenge(id, opts)` | `bool` | там же |
| `addons.challenges()` | список испытаний | там же |
| `addons.challenge(id)` | описание или `nil` | там же |
| `addons.challenge_is_completed(id)` | `bool` | там же |
| `addons.challenge_active()` | id и результат или `nil` | там же |
| `addons.challenge_complete()` | `bool` | там же |
| `addons.challenge_fail()` | `bool` | там же |
| `addons.register_menu_track(def, opts)` | `bool` | [Музыка меню](#музыка-главного-меню) |
| `addons.register_faction_editor_tab(def, opts)` | `bool` | [Редактор фракций](#вкладки-редактора-фракций) |
| `addons.register_appearance_panel(def, opts)` | `bool` | [Окно подробностей «Оформление»](#панели-окна-оформление) |
| `addons.register_hud_widget(def, opts)` | `bool` | [HUD-виджеты](#hud-виджеты) |
| `addons.unregister_hud_widget(id)` | `bool` | там же |
| `addons.hud_widget(id)` | окно или `nil` | там же |
| `addons.hud_widgets()` | массив виджетов | там же |
| `addons.hud_window(xml_file)` | окно, `CScriptXmlInit` | там же |
| `addons.register_notification(def, opts)` | `bool` | [Уведомления на экране](#уведомления-на-экране) |
| `addons.unregister_notification(id)` | `bool` | там же |
| `addons.notify(type_id, opts)` | уведомление `n` или `false` | там же |
| `addons.notify_dismiss(n)` | `bool` | там же |
| `addons.notify_clear()` | — | там же |
| `addons.notifications()` | массив типов | там же |
| `addons.register_item_menu(def, opts)` | `bool` | [Пункты меню предмета](#пункты-меню-предмета-addonsregister_item_menu) |
| `addons.unregister_item_menu(id)` | `bool` | там же |
| `addons.item_menus()` | массив пунктов | там же |
| `addons.item_menu_add(id, text)` | `bool` | там же |
| `addons.register_companion_menu(def, opts)` | `bool` | [Меню команд напарникам](#меню-команд-напарникам) |
| `addons.register_companion_menu_column(def, opts)` | `bool` | там же |
| `addons.unregister_companion_menu(id)` | `bool` | там же |
| `addons.companion_menus()` | массив записей | там же |
| `addons.companion_menu_add(id, text, column)` | `bool` | там же |
| `addons.encyclopedia_unlock(section, opts)` | `bool`, причина | [Энциклопедия ПДА](#энциклопедия-пда) |
| `addons.encyclopedia_is_unlocked(section)` | `bool` | там же |
| `addons.encyclopedia_show([section])` | `bool` | там же |
| `addons.map_spot_hint_provider(id, spot_type, fn_name)` | `bool` | [Подсказка метки после загрузки](#подсказка-метки-после-загрузки) |
| `addons.register_condition(name, fn, opts)` | `bool` | [Условия и др.](#условия-эффекты-схемы-бинды-классы) |
| `addons.register_effect(name, fn, opts)` | `bool` | там же |
| `addons.register_scheme(name, module, stype, opts)` | `bool` | там же |
| `addons.register_keybind(name, key, fn, opts)` | `bool` | там же |
| `addons.register_class(def, opts)` | `bool` | там же |
| `addons.list_registrations([kind])` | массив или таблица | там же |
| `addons.register_task(task_id, def, opts)` | `bool` | [Задания](#задания-квесты) |
| `addons.register_task_slots(task_id, n, def, opts)` | `bool` | там же |
| `addons.register_task_functor(name, fn, opts)` | `bool` | там же |
| `addons.register_task_status_functor(name, fn, opts)` | `bool` | там же |
| `addons.tasks.give / get / status / info / is_available / list / ...` | см. раздел | там же |
| `addons.register_dialog(def, opts)` | `bool` | [Диалоги аддонов](#диалоги-аддонов) |
| `addons.unregister_dialog(id)` | `bool` | там же |
| `addons.addon_dialogs()` | массив `{id, owner, slot, built}` | там же |
| `addons.register_map_menu(def, opts)` | `bool` | [Меню карты ПДА](#меню-карты-пда) |
| `addons.unregister_map_menu(id)` | `bool` | [Меню карты ПДА](#меню-карты-пда) |
| `addons.map_menus()` | массив `{id, owner, order}` | [Меню карты ПДА](#меню-карты-пда) |
| `addons.register_map_click(def, opts)` | `bool` | [Клики по карте](#клики-по-карте-addonsregister_map_click-и-событие-map_on_click) |
| `addons.unregister_map_click(id)` | `bool` | там же |
| `addons.map_clicks()` | массив `{id, owner, button, order}` | там же |
| `addons.register_inventory_arranger(def, opts)` | `bool` | [Порядок и фильтр списков инвентаря](#порядок-и-фильтр-списков-окна-инвентаря-addonsregister_inventory_arranger) |
| `addons.unregister_inventory_arranger(id)` | `bool` | там же |
| `addons.inventory_arrangers()` | массив `{id, owner, order}` | там же |
| `addons.inventory_reload()` | `bool` | там же |
| `addons.register_spawner_category(def, opts)` / `_group` / `_rule` / `_tab` / `_action` | `bool` | [Отладочный спавнер](#отладочный-спавнер) |
| `addons.unregister_spawner_category(id, opts)` / `_group` / `_rule` / `_tab` / `_action` | `true` или `false, причина` | там же |
| `addons.spawner_open(tab)`, `spawner_spawn(section, count, target)`, `spawner_catalog()`, `spawner_teleport(pos, lvid, gvid)` | см. раздел | там же |
| `dialog_manager.register_surrender_dialog_extension(fn)` | `bool` | [Расширение диалога сдачи](#расширение-диалога-сдачи-раненого) |
| `addons.has_engine_event(name)` | `bool` | [События для квестов](#события-для-квестов-атака-на-смарт-смерть-лидера-выброс-сделка) |
| `addons.trade_partner()` | `game_object` или `nil` | там же |
| `addons.slots()` | таблица слотов | [Слоты](#слоты) |
| `addons.slot_active(slot)` | id провайдера или `nil` | там же |
| `addons.slot_select(slot, provider, action)` | `bool` | там же |
| `addons.slot_pending()` | `bool` | там же |
| `addons.slot_conflicts()` | массив конфликтов файлов | там же |
| `addons.merges()` | массив файлов слияния | [Слияние файлов](#слияние-файлов) |
| `addons.merge_summary()` | таблица-сводка | там же |
| `addons.user_data([id])` | объект хранилища или `nil, err` | [Файлы аддона (папка appdata игры)](#файлы-аддона-папка-appdata-игры) |
| `addons.achievements.add(counter_id, n)` / `raise(counter_id, value)` | `bool` | [Достижения](#достижения-addonsachievements) |
| `addons.achievements.unlock(id)` / `get(id)` / `register_file(path)` / `emit(source, n, fields)` / `emit_max(source, value, fields)` / `open(menu)` | `bool` / таблица состояния или `nil` / число счётчиков | там же |
| `addons.register_achievement(def, opts)` / `register_achievement_counter` / `register_achievement_category` / `register_achievement_source` | `bool[, причина]` | там же |
| `addons.unregister_achievement(kind, id, opts)` | `bool[, причина]` | там же |
| `addons.register_key_group(def, opts)` | `bool` | [Группы клавиш](#группы-клавиш-в-управлении) |
| `addons.key(name[, slot])` | код клавиши или `nil` | там же |
| `addons.key_is(name, dik)` | `bool` | там же |
| `addons.key_text(name)` | строка | там же |
| `addons.key_name(dik)` | строка | там же |
| `addons.key_groups()` | массив групп | там же |
| `addons.register_command(name, fn, help, opts)` | `bool`, причина | [Консольные команды аддона](#консольные-команды-аддона) |
| `addons.unregister_command(name, opts)` | `bool`, причина | там же |
| `addons.list_commands()` | массив команд | там же |
| `addons.register_imgui_tool(def, opts)` | `bool`, причина | [ImGui-инструменты](#imgui-инструменты) |
| `addons.unregister_imgui_tool(id, opts)` | `bool`, причина | там же |
| `addons.imgui_tool_set_open(id, open, opts)` | `bool` | там же |
| `addons.imgui_tool_is_open(id)` | `bool` | там же |
| `addons.imgui_tools()` | массив инструментов | там же |
| `addons.imgui_editor_state([state])` | `"hidden"` / `"full"` / `"light"` | там же |
| `addons.imgui_available()` | `bool` | там же |
| `addons.mode_panel()` | модуль `gw_mode_panel` | [Панель режима](#панель-режима-addonsmode_panel) |
| `addons.ui.<поле>` | кит: `screen / screens / release`, конструкторы и таблицы | [UI-кит мода для аддонов](#ui-кит-мода-для-аддонов-addonsui) |
| `ui.<Имя>(...)` — только внутри `draw(ui, tool)` | значение, `changed` / `bool` | [Функции ui](#функции-ui) |

### Таблицы движка для Lua

Кроме фасада `addons`, движок кладёт в каждое Lua-состояние глобальные таблицы. Их можно звать из любого скрипта аддона; у плагина те же шины (страницы Plugin API).

| Функция | Возвращает | Что делает |
|---|---|---|
| `event_bus.subscribe(name, handler[, throttle_ms \| opts])` | id подписки \| `nil` | подписка на событие шины; `handler` — функция или объект с методом `name`. `opts = {throttle_ms, object, once, priority}`: `object` — только рассылки про этот объект онлайн (объект, серверный объект или id; не онлайн — подписки нет, строка в логе), `once = true` — снять после первого вызова, `priority` — среди Lua-подписчиков больший раньше (по умолчанию `0`). Та же функция на то же событие (с тем же `object`) — та же подписка, опции заменяются |
| `event_bus.unsubscribe(id)`, `event_bus.unsubscribe(name, handler)` | `bool` | снять подписку |
| `event_bus.emit(name, ...)` | — | синхронно разослать событие подписчикам Lua и плагинов. Событие, которое сейчас шлёт движок, из Lua не рассылается (иначе пришло бы дважды) |
| `event_bus.declare(name[, schema])` | — | объявить своё событие и (необязательно) схему аргументов |
| `event_bus.schema(name)` | строка схемы \| `nil` | схема аргументов события |
| `event_bus.has_subscribers(name)` | `bool` | есть ли сейчас подписчики Lua или плагинов (фильтры `object` и `throttle_ms` не учитываются) |
| `event_bus.list()` | массив `{name, declared, schema, lua_subscribers, native_subscribers, batch_subscribers, builtin, engine, emits}` | все события шины (данные консольной `event_list`) |
| `data_bus.get(key[, default])` | значение \| `default` | значение ключа шины данных; id объектов приходят объектами (`nil`, если объект офлайн), массив — новой таблицей-копией |
| `data_bus.set(key, value[, persistent])` | `bool` | записать; `value = nil` — стереть ключ. Хранятся числа, строки, `bool`, объекты, таблицы-массивы `1..n` таких значений; другая таблица или функция — `false`. `persistent = true` — ключ пишется в сейв (и остаётся persistent, даже если потом писать без флага) |
| `data_bus.erase(key)`, `data_bus.has(key)` | `bool` | стереть (`true` — ключ был); есть ли ключ |
| `data_bus.keys([prefix])` | массив ключей | ключи с префиксом (без него — все), по алфавиту |
| `data_bus.info(key)` | `{persistent, writer}` \| `nil` | кто последним писал ключ ([ниже](#кто-писал-ключ-data_bus-data_businfo)) |
| `timer_bus.start(key, event, delay[, period[, flags[, ...]]])` | `bool` | таймер: через `delay` секунд шлёт событие `event` с аргументами `name, key, ...` (`name` — ключ без `"<владелец>/"`); `period` — повтор (`nil` — разовый); `flags` — `timer_bus.REAL_TIME` (время уровня), `timer_bus.PERSISTENT` (в сейв); после `flags` — до 16 своих значений. Без игры (`on_load`, `on_game_start`, главное меню) — `false` |
| `timer_bus.stop(key)` | `bool` | удалить таймер (`true` — он был) |
| `timer_bus.remaining(key)` | секунды \| `nil` | сколько осталось; `nil` — таймера нет |
| `timer_bus.list([prefix])` | массив `{key, owner, name, event, remaining, period, persistent, real_time, lua, waiting, arg_count}` | таймеры с префиксом ключа, по ключу |
| `plugins.call(name, ...)` | результат \| `nil, err` | вызвать функцию плагина `"<id аддона>.<имя>"`; `err` — `"not_found"`, `"invalid_argument"`, `"crashed"` или код ошибки функции |
| `plugins.has(name)` | `bool` | экспортирует ли плагин такую функцию сейчас |
| `plugins.version(addon_id)` | `"MAJOR.MINOR.PATCH"` \| `nil` | версия Plugin API, с которой собран плагин аддона |
| `addon_perf.*` | см. раздел | время обработчиков событий по аддонам ([ниже](#время-аддонов-на-шине-addon_perf)) |
| `addon_lua.list()`, `addon_lua.addons()`, `addon_lua.api_version()`, `addon_lua.entries()`, `addon_lua.module_owner(module)`, `addon_lua.file_owner(alias, name)`, `addon_lua.section_owner(section)` | см. описание | сырые данные о Lua-частях и аддонах; берите фасад `addons.lua_entries()`, `addons.list()`, `addons.api_version()`. `entries()` — `{[модуль в нижнем регистре] = id аддона}` для всех аддонов с `[lua] entry` (и неактивных). `module_owner(module)` — id аддона, чей слой отдаёт `scripts\<module>.script` и не заменяет им скрипт базы или другого аддона, `""` — такого нет. `file_owner(alias, name)` — кто отдаёт файл `<alias>\<name>` из индекса ФС (например `addon_lua.file_owner("$game_meshes$", "dynamics\\box\\box_wood_01.ogf")`; в Lua-строке обратная косая удваивается): id аддона, id слоя для слоя без аддона, `"base"` для базы, `""` — файла нет. `section_owner(section)` — id аддона, чей DLTX-патч `system.ltx` (`mod_system_*.ltx` и его `#include`) объявил секцию `[section]` (если патчей несколько — последний); `"base"` — секция из дерева `system.ltx` без патча, `""` — секции нет в `system_ini()` или владелец неизвестен (после перемонтирования слоёв движок забывает, какой патч что объявил). `file_owner` и `section_owner` есть только в новой сборке движка: проверяйте `addon_lua.file_owner ~= nil` |
| `addon_slots.*`, `level_pack.*` | см. раздел | слоты и паки локаций; берите `addons.slots()`, `addons.slot_select()` и др. ([Слоты](#слоты)), паки — "[Паки локаций](../location_packs/)" |
| `alife_save.skipped_objects()` | `{[id] = секция}` | объекты, которые движок пропустил при загрузке последнего сейва (секции выключенного аддона); то же приходит событием `on_save_objects_skipped` |

Подробнее: "[Lua API: таблица event_bus](../../plugins/api/events/#lua-api-таблица-event_bus)", "[Lua API: таблица data_bus](../../plugins/api/data/#lua-api-таблица-data_bus)", "[Lua API: таблица timer_bus](../../plugins/api/timers/#lua-api-таблица-timer_bus)", "[plugins.call, plugins.has и plugins.version](../../plugins/api/script/#pluginscall-pluginshas-и-pluginsversion)". Таймеры с ключом аддона проще ставить фасадом [`addons.timer`](#таймеры-аддона-addonstimer).

```lua
-- Своё событие и общий ключ данных для других аддонов и плагинов
function on_game_start()
  -- "Ns": число и строка. Без объявления подписка и рассылка пишут в лог предупреждение
  event_bus.declare("my_addon_on_scan", "Ns")
  -- id нужен, чтобы снять подписку позже
  local id = event_bus.subscribe("my_addon_on_scan", function(power, zone)
    -- в логе (с -logs): [addon:my_addon] scan 42 in zone_a
    utils.debug("[addon:my_addon] scan %s in %s", power, zone)
  end)
  -- подписчики Lua и плагинов получат 42 и "zone_a"
  event_bus.emit("my_addon_on_scan", 42, "zone_a")
  event_bus.unsubscribe(id)         -- true: подписка была

  -- ключ с префиксом аддона; true - пишется в сейв
  data_bus.set("my_addon/scan_power", 42, true)
  -- 42; другой аддон или плагин читает так же
  local power = data_bus.get("my_addon/scan_power", 0)
end
```

## Lua-части аддонов

```lua
-- Lua-части ([lua] entry) активных аддонов, в порядке аддонов:
-- { {id, version, path, type, entry,
--    state = "loaded" | "failed" | "pending", reason}, ... }
-- pending - on_load ещё не вызывался. reason - только у failed: "no module",
-- "no on_load", "dependency <id> failed", текст ошибки,
-- "on_game_start of <модуль>: <ошибка>" или причина неудачной перезагрузки addon_reload
local list = addons.lua_entries()

-- id аддона, чей on_load идёт сейчас, иначе nil (в on_register_classes и on_slot_active - nil)
addons.loading_addon()
-- true: on_load аддона my_lib прошёл в этом Lua-состоянии (и тогда, когда потом упал
-- on_game_start его модуля: state у него "failed")
addons.is_loaded("my_lib")
-- true: Lua-часть my_lib не загрузилась (on_load упал, зависимость failed) или упал
-- on_game_start её модуля; причина - поле reason в addons.lua_entries()
addons.is_failed("my_lib")
```

Зависимость от другого аддона в Lua проверяйте через `addons.is_loaded(id)` — аддон-зависимость из `depends` идёт в порядке раньше, его `on_load` к вашему уже прошёл.

## Хуки

Хук меняет поведение функции базы или другого аддона, не копируя её скрипт. Несколько хуков одной функции работают вместе.

```lua
-- target - путь от глобальной таблицы через точку:
--   "модуль.функция"            - функция модуля ("xr_conditions.is_day")
--   "модуль.Таблица.функция"    - функция во вложенной таблице, глубина любая
--   "модуль.Класс.метод"        - метод Lua-класса ("ui_main_menu.main_menu.InitControls")
--   "функция" или "_G.функция"  - глобальная функция
-- Модуль из первого звена загружается, если ещё не загружен.

-- around: fn(next, ...) - next(...) вызывает следующее звено (в конце - исходную
-- функцию). Можно поменять аргументы и результат или не вызывать next (отменить вызов).
local h = addons.hook("gw_registry.get_menu_tracks", function(next, ...)
  local list = next(...)            -- исходный результат
  return list                       -- что вернёт fn, то получит вызывающий
end)

-- before: fn(...) до вызова; у метода первым аргументом идёт self. Результат fn
-- отбрасывается, отменить вызов нельзя; изменить можно только содержимое переданных таблиц.
addons.hook_before("ui_main_menu.main_menu.InitControls", function(menu)
  utils.debug("[addon:my_addon] the main menu is built")
end)

-- after: fn(result, ...) после вызова; ... - аргументы вызова. Не nil заменяет первый
-- результат (остальные результаты остаются).
addons.hook_after("xr_conditions.is_day", function(result, actor, npc)
  return result                     -- nil тоже оставил бы результат как есть
end, { order = 10 })

addons.unhook(h)                    -- снять хук по handle, который вернул hook*
```

`opts`:

| Поле | По умолчанию | Смысл |
|---|---|---|
| `owner` | аддон текущего `on_load` | владелец для `list_hooks` и предупреждений |
| `order` | `0` | порядок в цепочке: меньше — снаружи (вызывается первым). При равном — раньше зарегистрированный снаружи. Поэтому `before` с меньшим `order` выполняется раньше, а `after` с меньшим `order` — позже |
| `replace` | `false` | только у `hook`: хук встаёт на место исходной функции и получает её как `next`. Из нескольких `replace` действует один — с большим `order`, при равном — поздний; остальные не вызываются, в лог пишется конфликт со списком владельцев |
| `unsafe` | `false` | `true` — хук вызывается напрямую, без защищённого вызова: его ошибка Lua становится ошибкой самой функции. Для хуков на функции, которые игра вызывает очень часто |

**Ошибка в хуке.** Хук аддона (владелец не `core`, без `unsafe`) вызывается защищённо. Ошибка Lua в нём пишется в лог `! [addon:<id>] <вид> hook on '<цель>' (...) failed:` со стеком, функция работает дальше. `before` — вызов идёт как без хука. `after` — результат проходит без изменений. `around` и `replace`: при ошибке до вызова `next` следующее звено (у `replace` — исходная функция) вызывается с исходными аргументами, при ошибке после — возвращается то, что вернул `next`. Ошибка изнутри `next` (в базе или в незащищённом хуке ниже) не глотается и идёт дальше. Подробно — "[Защищённые вызовы колбэков](../lua/#защищённые-вызовы-колбэков)".

Защита стоит десятки наносекунд на вызов (`before` и `after` ~30 нс, `around` ~150 нс). Для горячей функции её можно отключить:

```lua
-- unsafe = true: хук вызывается напрямую, без защиты. Ошибка Lua в нём
-- становится ошибкой самой xr_conditions.is_day (условие {=is_day}, его база
-- проверяет очень часто), поэтому код такого хука держите коротким.

-- состояние аддона; например, его включает опция или эффект аддона
local my_addon_night_mode = false

function on_load(ctx)
  addons.hook_after("xr_conditions.is_day", function(result, actor, npc)
    -- result - то, что вернула исходная функция; nil - оставить как есть
    if my_addon_night_mode then
      -- в "ночном режиме" аддона день для логики не наступает
      return false
    end
    return nil                      -- иначе ничего не меняем
  end, { unsafe = true })
end
```

`addons.list_hooks(target)` — массив `{owner, kind = "around" | "before" | "after", order, seq, replace, active, protected, target, handle}` снаружи внутрь; `protected = true` — хук вызывается защищённо (`false` у хуков базы, с `unsafe` и на движке без защищённого вызова); `handle` — тот же объект, что вернул `hook*`, его можно передать в `unhook`; без аргумента — таблица `target → массив`; неизвестная цель — `{}`.

**Вернуть `nil` из `hook_after`.** Обычный `nil` из after-хука значит «результат как был». Чтобы первый результат стал именно `nil`, верните маркер `addons.NIL` (остальные результаты не меняются):

```lua
-- Пример: функция базы возвращает объект или nil; аддон прячет объект,
-- который он сам пометил как скрытый.
addons.hook_after("my_lib.find_stash", function(stash, id)
  if stash and my_addon_hidden[id] then
    return addons.NIL               -- вызывающий получит nil, а не stash
  end
  return nil                        -- обычный nil: результат как был
end)
```

**Снять все свои хуки.** `addons.unhook_owner(owner)` снимает все хуки владельца `owner` и возвращает их число — например, когда аддон выключает свою функцию опцией и не хочет хранить каждый handle:

```lua
-- Опция выключена: снять все хуки аддона. Без аргумента владелец определяется
-- по общему правилу (работает только в on_load); из колбэка передавайте свой id.
local removed = addons.unhook_owner("my_addon")
utils.debug("[addon:my_addon] %d hook(s) removed", removed)
```

Владелец `core` (хуки базы) и `unknown` (хуки разных аддонов без `owner` вне `on_load`) так не снимаются: `0` и предупреждение. Хуки снимаются по полю `owner`; по модулю аддона (как при `addon_reload`) — нет.

**Точка расширения: порча артефактов.** `artefact_degradation.degrade_factor(arte)` — множитель скорости порчи артефакта на поясе (`arte` — `game_object`). База возвращает `1`, поведение не меняется; на результат умножается и штатная порча по таймеру, и порча от хитов (`actor_on_before_hit`) (`0` — не портится, `2` — вдвое быстрее). Меняют хуком `hook_after`:

```lua
-- Аддон замедляет порчу артефактов вдвое, пока включена его опция.
-- result - то, что вернула база (1) или предыдущий хук; arte - артефакт на поясе
addons.hook_after("artefact_degradation.degrade_factor", function(result, arte)
  if not addons.options.get("my_addon:slow_degrade") then
    return nil                  -- опция выключена: результат как был
  end
  return result * 0.5           -- множитель цепляется к результату других хуков
end)
```

Ограничения:

- отказ (`nil` и предупреждение): `target` не строка, `fn` не функция, путь не найден, в конце пути не функция, предпоследнее звено — userdata (например `db.actor`), метод класса реализован в C++ (не переопределён в Lua);
- ссылки, сохранённые до хука, не перехватываются: `local f = module.func` и функции, уже переданные в `RegisterScriptCallback`;
- методы базового Lua-класса копируются в производный при его объявлении — хук ставьте на класс, у которого метод вызывается.

## Опции окна настроек

```lua
function on_load(ctx)
  -- Своя вкладка. caption - id строки (по умолчанию "ui_mm_<id>").
  -- Значения вкладки аддона лежат в axr_options.ltx, секция [<владелец>] (здесь [my_addon]).
  -- Вкладка аддона всегда попадает в раздел «Аддоны» второй панели окна
  addons.options.register_tab{
    id = "my_addon", caption = "st_my_addon_opt_tab", order = 900, category = "addons"
  }

  -- Строки вкладки. Подпись - строка "ui_mm_<id>", подсказка - "ui_mm_<id>_hint";
  -- label_id / hint_id заменяют в этих именах только <id>
  -- (label_id = "my_label" -> "ui_mm_my_label")
  addons.options.register("my_addon", {
    id = "my_addon_enabled", typ = "check", default = true
  })
  addons.options.register("my_addon", {
    id = "my_addon_radius", typ = "track", default = 50, min = 10, max = 200
  })

  -- Строка в базовой вкладке; opts.after / opts.before - id строки-соседа
  -- (нет такой - в конец, с предупреждением)
  addons.options.register("gameplay", {
    id = "my_addon_hardcore", typ = "check", default = false
  })

  -- Правка чужой опции: обычные поля заменяются, колбэки (on_change, on_accept, ...)
  -- встают в цепочку после базовых. Патч строки legacy-вкладки базы (здесь interface)
  -- применяется, когда окно настроек строит вкладку.
  addons.options.patch("interface:pda_smart_icons_size", { max = 80 })
end

function on_game_start()
  -- Чтение: "вкладка:опция". Значение по умолчанию берётся
  -- из регистрации (с учётом patch)
  local enabled = addons.options.get("my_addon:my_addon_enabled")
end
```

`register_tab(def, opts)`:

| Поле `def` | По умолчанию | Смысл |
|---|---|---|
| `id` | — (обязательно, без `:`) | id вкладки; повтор — отказ |
| `caption` | `ui_mm_<id>` | id строки подписи кнопки |
| `title` | = `caption` | заголовок окна |
| `order` | `10000` | порядок кнопок; у базовых вкладок 100…1200 |
| `owner` | по общему правилу (см. "[Общие правила](#общие-правила)") | владелец вкладки — синоним `opts.owner`; если заданы оба, действует `opts.owner`. От владельца зависит секция `config` по умолчанию |
| `config` | `axr_options.ltx`, секция `[<владелец>]` (владелец `unknown` — `[<id вкладки>]`) | `{ file = <имя ltx \| ini_file_ex \| функция>, section = <секция> }` |
| `create` | — | функция, возвращающая окно вкладки (без неё — общая вкладка из строк реестра). Окно должно иметь `InitControls(x, y, xml, handler, def)` и выставить `handler["<id>_scroll_v"]` |
| `xml_section` | `tab_generic` | секция `ui_mm_opt.xml` с шаблонами строк вкладки; у вкладки аддона — `tab_generic` и с `create` (`tab_<id>` — только у вкладок базы). Свою секцию аддон добавляет XMLOverride-патчем `ui_mm_opt.xml` и `ui_mm_opt_16.xml` и называет её здесь |
| `category` | у вкладки аддона всегда `addons` | раздел окна: `video`, `sound`, `game`, `controls`, `interface`, `alife`, `optimizations`, `addons`. Вкладка аддона (владелец не `core`) попадает в «Аддоны», что бы ни было указано, — там только и живут настройки аддонов |
| `button` | не используется | оставлено для совместимости: кнопки панелей окно делает само по `caption`, указанная кнопка игнорируется |
| `split` | — | режет вкладку на подразделы второй панели: массив `{id, from = <id строки-заголовка>, caption}`. Строки вкладки строятся как обычно, затем делятся по якорям `from`; каждая часть — отдельный пункт второй панели со своим окном общей вкладки (и своим id в `get_tabs` его нет — часть не регистрируется). Сама вкладка не показывается. Так сделаны подразделы «Интерфейса»: ПДА, Инвентарь, HUD, Шрифты, Хитмарки |

`register(tab_id, desc, opts)` — одна строка (`desc` — таблица) или несколько колонок одной строки (массив таблиц). Повтор `"вкладка:id"` — отказ. Вкладку можно зарегистрировать после строк; строки незарегистрированной вкладки не показываются.


Окно настроек — две панели и экран вкладки (макет: `plans/options_window/analysis.md`). В первой панели разделы (`category`): `video`, `sound`, `game`, `controls`, `interface`, `alife`, `optimizations`, `addons`; во второй — вкладки выбранного раздела, по `order`. Вкладка аддона всегда в разделе «Аддоны», своих кнопок аддон не делает: панель прокручивается сама. Слотов кнопок `gw_tab_slot_*` и пагинатора больше нет, `gw_options.SLOT_BUTTONS` и `SLOT_TAB_PREFIX` удалены.

Legacy-вкладки базы (`video`, `controls`, `interface`, `mutants`, `weather`, `optimizations`) создают свои строки при постройке окна настроек, поэтому реестр узнаёт их id только после первого открытия окна в этом Lua-состоянии. Строка аддона с id строки такой вкладки отклоняется: после постройки окна — сразу (`... is refused: the base tab [<вкладка>] has a row with this id`), до неё — при постройке (`gw_options.build: the row of [<владелец>] with option [<вкладка:id>] is left out ...`). Если в хранилище вкладки уже есть ключ с этим именем, `register` ещё до постройки предупреждает. Давайте своим строкам id с префиксом `<id аддона>_`.

В разделе «Оформление» у каждого [слота](../slots/) своя страница. Ключи реестра для этих страниц — `appearance`, `appearance_sound` и `appearance_weather`.

Поля строки (`desc`), основные: `id`, `typ`, `default`, `min`, `max`, `list` (массив значений или `{from, to, step}`), `label_id` (подпись — строка `ui_mm_<label_id>`), `label_text` (готовый текст), `hint_id` (подсказка — строка `ui_mm_<hint_id>_hint`), `precondition()`, `cvar` (значение хранится в консольной переменной, а не в ltx), `get_value()`. У `list` с массивом строк пункт показывается по id строки `ui_mm_list_<id>_item_<значение>` (`<id>` — `list_pref`, если задан); без этих строк перевода пункты будут видны как id; `list_names = true` — показывать значения как есть. Колбэки зависят от типа и вызываются как `fn(handler, ctrl, t)`: `input` и `track` — `on_change`, `check` — `on_check`, `list` — `on_list_item_select`, `button` — `on_click`, `listbox` — `on_click`, `on_db_click`, `on_select`. Колбэк чужого типа (например `on_change` у `check`) молча не вызывается; у всех типов, кроме `button`, колбэки работают только у строки с `default`. Типы `typ`: `check`, `list`, `track`, `input`, `listbox`, `radio`, `button`, `label`, `line`, `image`, `empty`. `radio` и `button` без `tag` (имя шаблона в XML-секции вкладки) — отказ, `false`: общего шаблона у них нет. Для `button` в `tab_generic` есть `tag = "btn_default"`; шаблона `radio` там нет (значения `radio` — id кнопок из XML), свой шаблон добавляется XMLOverride-патчем. Полный набор полей — обработчик окна `gamedata\scripts\ui_mm_opt_main.script` и описания базовых вкладок `ui_mm_opt_*.script`.

Раскладка строки по умолчанию: подпись выровнена вправо и кончается на x = 233, контрол начинается с x = 242 (`list` — с 252); у `track` значение (`value_display = true`) стоит справа от ползунка. Свои координаты задаёт поле `geometry` — таблицы `self`, `label`, `value` (для 16:9 — `ws_self`, `ws_label`, `ws_value`) с полями `x`, `y`, `width`, `height`, `offset_x`, `offset_y`, как у строк базовых вкладок. Строка аддона в базовой вкладке берёт шаблоны по умолчанию (`check_axr`, `track_axr_1`, `list_axr`, ...) из `tab_generic`: в секции базовой вкладки есть только шаблоны её собственных строк. Шаблоны, названные в `tag` / `label_tag` / `value_tag`, ищутся в секции вкладки.
Координаты `x` и `width` из `geometry` и ширины шаблонов масштабируются под ширину экрана вкладки (множитель `ROW_SCALE` в `ui_mm_opt_main.script`, сейчас `0.9`), поэтому числа старой раскладки остаются годными.

Хранение: `check` — ключ `enable_<id>`, остальные — `<id>`, `listbox` — строка через `", "`. Значения по умолчанию пишутся при открытии окна, введённые — по «Применить». Строка без `default` считается движковым контролом и в ltx не пишется. Две вкладки одного аддона по умолчанию пишут в одну секцию — не повторяйте в них `id` опций.

Флаг `no_store = true`: строка не читает и не пишет значение в `axr_options.ltx` — ни значения по умолчанию при открытии окна, ни ввод по «Применить». Значение хранит сама строка: контрол выставляет `on_set_values(handler, opt_mgr, t)`, сохраняет `on_accept(handler, opt_mgr, t)`, а `get_value()` отдаёт его в `get("вкладка:опция")`. `default` всё равно нужен (по нему окно создаёт контрол и подключает колбэки), но в файл не попадает. Так сделаны строки выбора провайдеров слотов в «Оформлении»: выбор лежит в движке, а не в ltx.

`get("вкладка:опция")`: порядок источников — `get_value()`, `cvar`, ltx. Неизвестная опция — предупреждение и `nil`; строку legacy-вкладки базы (`"interface:pda_smart_icons_size"`) `get` знает только после того, как окно настроек было построено в этом Lua-состоянии, до этого — тоже предупреждение и `nil`. `get_tabs()` — копии зарегистрированных вкладок по порядку. `get_tab(tab_id)` — копия одной вкладки (или `nil`), `get_desc("вкладка:опция")` — копия описания строки с наложенными патчами (или `nil`).

### Записать значение и событие addon_option_changed

```lua
-- Поменять опцию из кода (горячая клавиша, команда): значение пишется туда же и так же,
-- как его пишет окно по «Применить», файл сохраняется. check - bool; track - число;
-- listbox - массив строк; list / input - по типу default.
-- Колбэки строки (on_change, on_accept) НЕ вызываются - они для контролов окна.
local ok, why = addons.options.set("my_addon:hud_scale", 1.25)
if not ok then
  -- "unknown" - нет опции, "custom" - у строки свой get_value (своё
  -- хранилище), "no_cvar" - консольной переменной сейчас нет (плагин не
  -- загружен), "bad_value" - значение другого типа
  utils.debug("[addon:my_addon] options.set failed: %s", why)
end

-- Узнать, что опция поменялась (из set или из окна настроек). key - "вкладка:id",
-- new / old - значения в том виде, как их отдаёт addons.options.get. Одно событие
-- на опцию, только если значение действительно изменилось.
local function on_option_changed(key, new, old)
  if key == "my_addon:hud_scale" then
    my_addon_hud.set_scale(new) -- применить сразу, без перезапуска
  end
end
RegisterScriptCallback("addon_option_changed", on_option_changed)
```

- Окно настроек шлёт событие по «Применить» — после записи всех вкладок и сохранения файлов, до `opt_menu_on_accepted`. Значения до и после окно сравнивает, только если у события есть подписчики (иначе ничего не стоит).
- Строка с `get_value` (своё хранилище) в событие из окна попадает, если после «Применить» `get` отдаёт другое значение; `set` для неё — отказ `"custom"`.
- Плагин подписывается на то же событие шины (`addon_option_changed`, схема `s*?*?`): "[Список событий](../../plugins/api/events_list/)".

**Число вкладок не ограничено.** Кнопку вкладки из Lua создать нельзя, поэтому в `ui_mm_opt.xml` / `ui_mm_opt_16.xml` заготовлено 19 кнопок-слотов `gw_tab_slot_1..19` (`gw_options.SLOT_BUTTONS`). Вкладки аддонов (без своей `button`) идут после всех базовых (после «Оптимизаций»), между собой — по `order`; поставить вкладку аддона между базовыми `order` не может. В колонке помещается 19 кнопок. Если вкладок (базовых и аддонов вместе) больше, листается вся колонка: страница показывает 19 вкладок подряд, остальные скрыты, внизу колонки — строка `< Страница N/M >`. При листании слоты отдаются вкладкам аддонов новой страницы; если активная вкладка ушла со страницы, активной становится первая вкладка новой. Лучше одна вкладка на аддон: игроку не придётся листать.

## Вкладки ПДА

```lua
-- окно вкладки: create вызывается при каждом открытии вкладки,
-- поэтому окно держим сами
local tab_wnd = nil

function on_load(ctx)
  addons.register_pda_tab{
    -- id вкладки (не id кнопки-слота)
    id      = "my_addon_tab",
    -- подпись кнопки (id строки); по умолчанию id
    caption = "st_my_addon_pda_tab",
    -- место среди вкладок; у базовых 100…800
    order   = 650,
    -- окно вкладки (CUIScriptWnd); nil - показать окно движка
    create  = function(pda_wnd, id)
      tab_wnd = tab_wnd or my_addon_pda.my_tab_wnd()
      return tab_wnd
    end
  }
end
```

- Отказ: нет `id`, `id` совпадает с id кнопки-слота, повтор, `create` не функция, `button` не строка или id кнопки-слота, `caption` не строка.
- Место в ряду: вкладка аддона встаёт перед первой кнопкой с бо́льшим `order` (в конец, если такой нет) — одинаково в 4:3 и 16:9.
- **Ширина кнопок.** Ряд кнопок ПДА занимает место исходного ряда из XML. Если с вкладками аддонов кнопки не помещаются, **все** кнопки (базовые и аддонов) сужаются одинаково: ширина, шаг и нахлёст наклонных текстур — в одной пропорции; фон и подсветка выбранной кнопки сжимаются вместе с ней, подпись — по центру. Подпись шире кнопки обрезается `..`; полное название открытой вкладки — в заголовке ПДА. Кнопки не уже 60% исходной ширины (`PDA_MIN_SCALE` в `gw_registry.script`). Без вкладок аддонов ряд такой же, как в XML.
- **Число вкладок аддонов не ограничено.** Кнопок-слотов шесть (`gw_pda_tab_slot_1..6` в `pda.xml` / `pda_16.xml`), но окно показывает столько, сколько помещается без сужения ниже предела: в 4:3 — 5, в 16:9 — 4. Если вкладок аддонов больше, в конце ряда появляются стрелки; они занимают место, поэтому страница на одну вкладку меньше (4:3 — по 4, 16:9 — по 3); последняя страница всегда полная. Клавиши переключения вкладок (`kUI_TAB_PREV` / `kUI_TAB_NEXT`, по умолчанию Q / E) ходят только по видимым кнопкам; вкладки других страниц открываются стрелками.
- Регистрируйте в `on_load` или `on_game_start`: оба идут до создания окна ПДА. Вкладка, зарегистрированная после первого открытия ПДА, принимается (`true`) с предупреждением `... is registered after the PDA was opened`: кнопки-слоты этого окна уже удалены, кнопка вкладки появится со следующим окном ПДА (загрузка сейва, смена уровня) — после остальных вкладок аддонов, независимо от `order`. До тех пор вкладку открывает `addons.pda_open_tab(id)`.
- `addons.pda_open_tab(id)` — открыть ПДА на вкладке, при листании — сразу на её странице; `false` без игры, в сценарных режимах «Мясорубка» и «Выживание» (там ПДА заменён своей оболочкой, вкладки скрыты) или для неизвестного id. `addons.pda_active_tab()` — id открытой вкладки, без игры `nil`.

Образец — `GlobalWar\addons\tests\test_entry`; листание вкладок настроек и ПДА, колонку кнопок меню и бинды в «Управлении» — `test_ui_paging`.

## Кнопки главного меню

```lua
addons.register_menu_button{
  -- обязательно, уникально
  id       = "my_addon_btn",
  caption  = "st_my_addon_btn",     -- id строки; по умолчанию id
  order    = 200,                   -- сверху вниз, по умолчанию 10000
  -- в каком главном меню кнопка (таблица ниже); по умолчанию "both" - в обоих
  menu     = "game",
  -- обязательно; menu.tile_menu == true в стартовом меню, иначе меню из игры
  on_click = function(menu)
    utils.warn("[addon:my_addon] clicked")
  end,
  -- необязательно: показывать ли кнопку; проверяется при каждом показе меню
  visible  = function(menu)
    return true
  end,
  -- необязательно: в меню из игры - пункт основного списка меню, а не колонки
  game_list = true,
  -- необязательно: перед каким пунктом базы (ui_mm_main.xml) встать; по умолчанию в конец
  game_list_before = "btn_options"
}
```

| `menu` | Где кнопка |
|---|---|
| `"start"` | стартовое меню — до загрузки сейва или новой игры (плитки) |
| `"game"` | меню из игры — по Esc («Возврат к игре», «Сохранить», «Выйти из Зоны»…) |
| `"both"` или нет поля | в обоих меню |
| список `{"start", "game"}` | в перечисленных; `{"start", "game"}` — то же, что `"both"` |

- Меню строится заново при каждом открытии, поэтому после старта игры, загрузки сейва или выхода в главное меню набор кнопок соответствует текущему меню. Кнопка другого меню не оставляет пустого места в колонке и не учитывается в листании стрелками и клавиатурой.
- `menu` выбирает меню один раз, при постройке окна; `visible` проверяется при каждом показе. Чтобы спрятать кнопку по условию внутри одного меню (нет нужной настройки, ещё не открыто и т. п.), используйте `visible`.
- Кнопки создаются при постройке окна меню. Кнопка, зарегистрированная позже, появится только в следующем окне меню.
- Кнопки идут колонкой одна под другой; лимита нет. Колонка ограничена низом экрана: если кнопки не помещаются, видно окно из части кнопок, а под ним — стрелки ▲▼.
- `game_list = true` — в меню из игры кнопка становится пунктом основного списка меню («Возврат к игре», «Сохранить», «Опции»…), а не кнопкой колонки; `game_list_before` — имя пункта базы из `ui_mm_main.xml`, перед которым она встаёт (например, `"btn_options"`; нет поля или пункта — в конец списка). `visible` у такой кнопки проверяется один раз, при постройке окна меню. Нужен движок с `CUIMMShniaga:AddButton`; на старом движке кнопка остаётся в колонке. В стартовом меню поле ничего не меняет.
- Клавиатура. В меню из игры: ← переводит фокус в колонку, ↑↓ двигают его по кругу, Enter нажимает кнопку, → возвращает фокус к кнопкам меню базы. В стартовом меню колонка продолжает цикл плиток: вперёд с последней плитки — к первой кнопке аддона, после последней кнопки — снова к плиткам. Наведение мыши тоже даёт кнопке фокус.
- Отказ: нет `id` или `on_click`, `visible` не функция, `game_list_before` не строка, повтор, неверный `menu` (не `"start"`, `"game"`, `"both"` и не их непустой список) — в логе `gw_registry.register_menu_button: [<id>] field [menu] must be "start", "game", "both" or a list of them, not [<значение>]`.

Образец всех вариантов `menu` — `GlobalWar\addons\tests\test_ui_paging`, отказ — `test_reg_rules`.

## Режимы новой игры

Экран «Режимы» новой игры показывает карточки режимов. Аддон добавляет свою карточку через `addons.register_game_mode`: по клику база зовёт `open(ctx)` — своё окно аддона (`CUIScriptWnd`), оттуда игрок запускает новую игру через `ctx.start(params)`. Источники: `gamedata\scripts\gw_game_mode_registry.script` (реестр), `gw_new_game.script` (экран, `ctx`), `gw_game_modes.script` (старт, сейв).

```lua
addons.register_game_mode{
  -- обязательно, [%w_]: это session.id режима, он пишется в сейв
  id        = "my_mode",
  title     = "st_my_mode",                  -- обязательно: id строки
  art       = "ui\\my_addon\\my_mode",       -- без суффикса: база добавит _mono и _color
  order     = 1000,                          -- у базы 100 / 200 / 300; по умолчанию 10000
  available = function() return true end,    -- необязательно
  open      = function(ctx) end,             -- обязательно: клик по карточке
  setup     = function(model, params) return true end,
  on_begin  = function(session, params) end,
  on_load   = function(session) end,
  save_info = function(session) return "st_my_mode_info" end,
  rules     = { wishes = false },
}
```

| Поле | Тип | Смысл |
|---|---|---|
| `id` | строка `[%w_]+` | обязательно, уникально. Зарезервированы `custom_war`, `global_war`, `default`; `last_stand`, `meatgrinder`, `survival` заняты базой |
| `title` | id строки | обязательно |
| `art` | путь без суффикса | текстуры `<art>_mono` и `<art>_color` |
| `order` | число | порядок карточек |
| `available` | `function() -> bool[, "st_причина"]` | `false` — карточка серая, клик показывает причину; проверяется и перед стартом |
| `open` | `function(ctx)` | обязательно |
| `setup` | `function(model, params) -> bool[, "st_причина"]` | `model` — модель старта (`ui_mm_faction_select.faction_ui`); зовётся после значений по умолчанию; `false` отменяет старт |
| `on_begin` | `function(session, params)` | первый апдейт актора новой игры |
| `on_load` | `function(session)` | сейв режима загружен |
| `save_info` | `function(session) -> "st_id" \| текст \| nil` | строка в окне загрузки; в сейв пишется уже переведённой |
| `rules` | таблица | правила режима: как он ведёт игру (смарты, переходы, спавн, HUD, политика `gw_eoc`). См. «Правила режима» ниже |

`session` — состояние режима идущей игры (`gw_game_modes.current()`): `id`, `params`, `addon`, `title_text`, `data`. Данные режима кладите в `session.data` — это таблица, которая пишется в сейв вместе с `session` (см. «Правила режима»); прочие данные аддона храните в `addons.state`. Другие поля `session` принадлежат базе — не меняйте их.

**Функции**

| Функция | Что делает |
|---|---|
| `addons.register_game_mode(def, opts)` | `true` или `false, причина` (`id`, `reserved`, `title`, `art`, `order`, `rules`, имя поля-функции, `duplicate`) |
| `addons.unregister_game_mode(id, opts)` | `bool`; режим базы не снимается; с `opts.owner` — только свой |
| `addons.game_modes()` | список `{id, owner, order, title, art}` по `order` |
| `addons.game_mode()` | `session.id` идущей игры или `nil` |
| `addons.game_mode_params()` | таблица параметров старта идущей игры (`{}` — нет) |
| `addons.game_mode_rule(name, ...)` | значение правила идущего режима или значение обычной игры (см. «Правила режима») |

**Правила**

- Владелец — по общему правилу (раздел «Общие правила»): регистрируйте в `on_load`; вне `on_load` аддон определяется по модулю вызова, надёжнее передать `opts.owner`.
- Функции аддона вызываются защищённо: ошибка Lua пишется в лог, берётся безопасное значение (`available` и `setup` — `false`, `open`, `on_begin`, `on_load` — ничего, `save_info` — `nil`).
- Консольный `addon_reload <id>` снимает режимы этого аддона вместе с остальными регистрациями.
- Лента карточек: до трёх карточек — по центру; больше — лента листается стрелками, колесом мыши, клавишами ←/→ и ползунком. Карточку рисует база (узлы `mode_card` / `mode_card_next` из `configs\ui\gw_new_game.xml`), своей разметки не нужно.
- Жизни, условия победы и запреты вне правил режима — задача аддона (`on_begin`, события).

### ctx

`open(ctx)` режима и `start(ctx)` испытания получают `ctx` одного вида (`gw_new_game.make_ctx`):

| Поле | Смысл |
|---|---|
| `ctx.id` | id режима или испытания |
| `ctx.parent` | окно экрана («Режимы» или «Испытания») |
| `ctx.show(wnd)` | показать окно аддона вместо экрана |
| `ctx.back()` | закрыть окно аддона и вернуться к экрану |
| `ctx.model([mode_id])` | модель старта: настроить её до `ctx.start`. Без `mode_id` — модель своего режима, у испытания — `"global_war"`. На один `mode_id` модель одна на время жизни `ctx` |
| `ctx.start(params[, opts])` | запустить новую игру: `true` или `false, "<id строки причины>"` |

Смысл `params` и `opts` у `ctx.start` разный:

- **Режим.** `params` — параметры старта режима: идут в `setup`, `on_begin`, `addons.game_mode_params()` и в сейв. `opts.name` — имя актёра (если имя не задано ни тут, ни в модели — отказ `gw_ng_name_required`), `opts.model` — модель из `ctx.model()`.
- **Испытание.** `params` — параметры самого испытания: идут в `on_begin` испытания и в сейв. `opts.mode` — режим, в котором идёт игра испытания (по умолчанию `"global_war"`): `"global_war"`, `"last_stand"` (`opts.mode_params.enemy` — группировка врага), `"meatgrinder"` (`opts.mode_params.upgrade`, `opts.mode_params.difficulty`) или id режима аддона. `"survival"` и `"custom_war"` указывать нельзя (им нужны свои окна): отказ `gw_ng_unavailable`. `opts.mode_params` — параметры старта выбранного режима, `opts.name` — имя актёра, `opts.model` — модель.

### Параметры старта

Плоская таблица: ключи `[%w_]+`, значения — строка, число или bool; другие значения и ключи пропускаются с предупреждением в лог. Параметры хранятся в сейве. Режимы базы свои параметры не хранят.

### Сейв и запрет загрузки без аддона

Ключи шины данных `gw/game/…` (пишет `gw_game_state.script`): `game_mode_addon` (id аддона; у режима базы ключа нет), `game_mode_title` (id строки названия), `game_mode_title_text` (название на языке игры при сохранении), `game_mode_info` (строка из `save_info`), `challenge_id`, `challenge_addon`, `challenge_title_text` (то же для испытания).

- Окно загрузки показывает название режима и испытания аддона; сейв аддона, которого нет, помечается «аддон не установлен».
- **Сейв не загружается**, если аддон из `game_mode_addon` или `challenge_addon` не установлен или не работает в этом запуске: вместо загрузки движок зовёт `ui_load_dialog.on_save_addon_missing(save_name, addon_id, title)` — окно с кнопками «Удалить» и «Отмена». То же, если аддон установлен, но режима или испытания с id из сейва в нём больше нет (убрали или переименовали): в окне загрузки такой сейв помечен красной пометкой, загрузка из диалога не идёт — то же окно «Удалить» / «Отмена»; при загрузке другим путём (например, из главного меню, мимо диалога) игрок видит сообщение, и игра возвращается в главное меню (`ui_load_dialog.show_entry_missing`, проверка `gw_game_modes` на первом апдейте актора). Проверка — `FindSaveMissingAddon` в `level_pack.cpp` (`CanLoadSaveLevelPack`); **нужна новая сборка движка**. На старом движке сейв грузится, а на первом апдейте игра выходит в главное меню (в лог — `gw_game_modes: the game mode or the challenge of this save needs an addon that is not loaded`).
- Сейвы без этих ключей (режимы и испытания базы, старые сейвы) грузятся как раньше.

### События

Lua шлёт их через `SendScriptCallback`, подписка — `RegisterScriptCallback`. Аргументы у всех: `(id, addon_id)`, где `addon_id` — id аддона или `"core"` для базы.

| Событие | Когда |
|---|---|
| `gw_game_mode_on_begin` | новая игра режима началась (после `on_begin` режима); приходит и для режимов базы |
| `gw_game_mode_on_load` | загружен сейв режима из реестра (после `on_load`) |
| `gw_challenge_on_begin` | новая игра испытания началась (после `on_begin` испытания) |
| `gw_challenge_on_complete` | `addons.challenge_complete()` принят, прогресс записан |
| `gw_challenge_on_fail` | `addons.challenge_fail()` |

Подробные поля — "[Список событий](../../plugins/api/events_list/)" (раздел «Режимы новой игры и испытания»). Пример режима и двух испытаний — в конце раздела «Испытания».

### Правила режима (`rules`)

Поле `rules` в `addons.register_game_mode` — таблица, которой режим говорит базе, как вести игру: какие смарты видны на карте, можно ли переходить между уровнями, кто и что спавнится, что показывать в HUD и т. д. База спрашивает правила идущего режима (`gw_game_modes.rule(имя, ...)`), а не «это Выживание?»: Мясорубка и Выживание заданы такой же таблицей (`BASE_RULES` в конце `gw_game_modes.script`). Источники: `gamedata\scripts\gw_game_modes.script` (`RULE_DEFAULTS` — полный список правил, `rule`, `handler`), `gw_game_mode_registry.script`. Тестовый аддон — `addons\tests\test_game_modes` (режим `test_gm_rules`, сценарий 8 в `addons\tests\README.md`).

**Как задаются правила**

- Правило — это **значение** (`bool`, строка, таблица) или **функция**; функция получает аргументы из таблицы ниже и возвращает значение правила.
- Нет правила или функция вернула `nil` — действует значение по умолчанию, то есть обычная игра. Поэтому записывайте только то, что режим меняет.
- Функции правил вызываются защищённо: ошибка Lua пишется в лог, а правило отвечает значением по умолчанию (игра не падает).
- `rules` должен быть таблицей, иначе `register_game_mode` вернёт `false, "rules"`. Таблица при регистрации копируется: добавлять правила в исходную таблицу после регистрации бесполезно.
- Правила действуют, только пока идёт игра этого режима. Прочитать правило идущего режима из кода аддона: `addons.game_mode_rule(имя, ...)` — вернёт значение правила (функция правила будет вызвана с этими аргументами) или значение по умолчанию.

**Правила-значения и правила-вопросы**

| Правило | Тип | По умолчанию | Смысл |
|---|---|---|---|
| `smart_control` | `bool` | `false` | `true` — обычная война плагина `gw_eoc` выключена, смартами управляет режим через `smart_update`. Нужен `gw_eoc` с экспортом `scenario_smart_control` (без него сейв такого режима не загрузится — ошибка в лог) |
| `smart_capture` | `bool` | `true` | захват смартов актором и HUD захвата |
| `smart_visible` | `function(smart_name) -> bool` | `true` | показывать ли метку смарта на карте |
| `level_change` | `function(from, to) -> bool` | `true` | можно ли перейти между уровнями. `from` — имя текущего уровня, `to` — имя уровня назначения **или `nil`**, если назначение неизвестно (для переходов-триггеров оно читается только когда правило — функция). `false` — переход закрыт, метка перехода скрыта |
| `fast_travel` | `function(kind, target) -> bool` | `true` | можно ли быстро переместиться. `kind`: `"fast_travel"` (быстрое перемещение между уровнями; `target` — имя уровня), `"teleport"` (зоны телепорта; `target` — имя телепорта, может быть `nil`) или `"script"` (перемещение скриптом; `target` — `nil`). `false` на `"teleport"` ещё убирает метки телепортов с карты. Пункт «быстрое перемещение» меню карты проверяется с той же целью (имя уровня), что и сам переход: если переход запрещён, пункта в меню нет |
| `actor_community_change` | `bool` | `true` | патчи, одежда и скрипты могут менять группировку актора |
| `patches` | `bool` | `true` | работают нашивки группировок |
| `pda_hotkeys` | `bool` | `true` | горячие клавиши вкладок ПДА «отношения / контакты / рейтинг» |
| `companions` | `bool` | `true` | актор может брать напарников |
| `buy_squads` | `bool` | `true` | отряды покупаются в диалогах |
| `leader_events` | `bool` | `true` | события гибели лидера группировки |
| `wishes` | `bool` | `true` | желания Монолита |
| `loot` | `function(npc) -> "keep" \| "clear"` | `"keep"` | `"clear"` — труп и его вещи убираются примерно через 2,5 с; оружие, выпавшее из рук при смерти, тоже |
| `loot_money` | `bool` | `true` | деньги с трупов |
| `trade` | `function(npc) -> bool` | `true` | логика торговца НПС |
| `npc_armament` | `function(npc) -> bool` | `true` | вооружение НПС (`gm_armament`) |
| `npc_job_vertex` | `function(se_npc) -> bool` | `true` | НПС появляется в вершине своей работы в смарте |
| `combat_enemy` | `function(npc, enemy) -> bool` | `true` | `false` — НПС игнорирует этого врага |
| `monster_update` | `function(npc) -> bool` | `false` | `true` — режим сам двигал мутанта в этом апдейте, биндер мутанта прекращает свой апдейт. Сначала спрашивается сервис маршрутов (`addons.route_*`), потом это правило |
| `bodycam` | `bool` | `false` | `true` — HUD боди-камеры, как в Мясорубке |
| `weather_events` | `table \| bool` | `true` | разрешены ли погодные события: `{blowout = bool, psi_storm = bool}` (ключ `false` — это событие запрещено) или один `bool` на оба. Дополнительно действует и обычная опция игры: разрешить событие в обход выключенной опции правило не может |
| `sim` | `table` | `false` (не трогать) | флаги спавна симуляции `{attacks, mutants, explorers, respawn}`, каждый `bool` или `nil`: `false` — выключить этот вид спавна, `true` — включить, `nil` — как в обычной игре. `mutants` решает и флаг спавна, и стартовое заселение мира мутантами (`sim_brain`): `true` включает оба, даже если игрок выключил опцию «спавн мутантов», `false` выключает, `nil` — как опция игрока |
| `policy` | `table \| function() -> table` | `false` | политика войны для `gw_eoc` — см. «Политика войны» ниже |
| `layout` | `string \| table \| function() -> string \| table` | `false` | файл (или список файлов) раскладки уровней режима — точки, зоны, маршруты, патрули, декор. База грузит их сама, когда актор выходит на уровень в игре этого режима, и показывает декор; формат и функции — «[Раскладка уровня](#раскладка-уровня-addonslayout_)» |

**Обработчики**

У них нет значений по умолчанию: нет функции — ничего не происходит. Для режимов аддонов вызываются так:

| Правило | Сигнатура | Когда зовётся |
|---|---|---|
| `populate` | `function(session)` | при старте **новой** игры режима, перед обычным заселением мира (`sim_brain`): если правило есть, **обычное начальное заселение пропускается**, мир заселяет режим |
| `smart_update` | `function(smart)` | пока `smart_control = true`: для смарта (серверный объект) из обоих планировщиков смартов — онлайн и офлайн-плагина `gw_eoc`. Здесь режим сам решает владельца и состояние смарта |
| `update` | `function(session, dt)` | примерно раз в секунду во время игры (на паузе и после смерти актора не зовётся); `dt` — секунды, прошедшие с прошлого вызова |
| `relations` | `function(session)` | один раз за старт или загрузку, когда актор появился: здесь режим расставляет отношения группировок |
| `hud_status` | `function(session) -> string` | раз в секунду; если вернула строку — она показывается в строке статуса режима на HUD. Текст берите из строк локализации |
| `npc_spawn` | `function(npc)` | каждый раз, когда НПС появляется онлайн (событие `npc_on_net_spawn`) |
| `npc_update` | `function(npc)` | для каждого онлайн-НПС, но не чаще раза в секунду (событие `npc_on_update`) |
| `actor_faction` | `function(session) -> faction` | раз в секунду: если вернула непустую строку, актору принудительно ставится группировка `actor_<faction>` (против патчей, одежды и скриптов) |
| `starting_kit` | `function(session) -> {weapon, magazines, knife, binoculars, vodka, replace_all_weapons}` | при создании новой игры: набор, который заменяет часть стандартного стартового снаряжения. `weapon` и `knife` — секции оружия и ножа, `magazines` — число магазинов к оружию, `binoculars` — добавить бинокль, `vodka` — штук водки, `replace_all_weapons` — убрать всё стандартное оружие и патроны |
| `pda` | таблица `{activate, open, reset}` | оболочка ПДА режима вместо обычного ПДА. Готовая — ПДА Мясорубки `gw_game_modes.meat_pda()` (вкладки «Карта», «Сообщения», «Снабжение»; ею пользуются Мясорубка и Выживание). Вкладка «Снабжение» работает, если режим держит `session.supply = gw_meat_supply.restore(сохранённое или nil, стартовые жетоны)` — заводите в `on_begin` и повторяйте в `on_load`. Жетоны начисляет сам режим: `gw_meat_supply.credit(session.supply, n)`; `session.supply_left` — секунды до следующего жетона для таймера терминала (необязательно). Открыть вкладку из скрипта: `gw_meat_pda.open("eptGwMeatSupply")`. Свой формат оболочки пока не описан. Оболочка без функций `activate` и `open` игнорируется: в лог один раз за режим идёт `gw_game_modes: the rule pda of mode [<id>] needs the functions activate and open, the shell is ignored`, ПДА остаётся обычным |

Про `npc_spawn`, `npc_update`, `relations`, `update`, `hud_status`, `actor_faction`: они работают у режимов из реестра (режимы аддонов); у Мясорубки и Выживания своя логика внутри `gw_game_modes.script`.

**Данные режима: `session.data`**

Во всех обработчиках `session` — состояние идущей игры (`gw_game_modes.current()`). Поле `session.data` — таблица, **хранилище режима аддона**: база создаёт её при старте игры (`on_begin` и всё после) и пишет в сейв вместе с остальным `session`, при загрузке она возвращается. Храните в ней простые данные режима (счётчики, id отрядов, флаги), как в тестовом режиме: `session.data.wave_left`, `session.data.wave_squad`.

**Пример: режим с правилами**

По мотивам `RULES` тестового аддона `test_game_modes`.

```lua
local LEVEL = "l01_escape"            -- уровень, где идёт наш режим

local RULES = {
  -- Метки смартов на карте только на нашем уровне (name - имя смарта). Функцию правила
  -- база зовёт защищённо: ошибка уйдёт в лог, смарт покажется как обычно
  smart_visible = function(name)
    local smart = SIMBOARD and SIMBOARD.smarts_by_names[name]
    if not smart then return true end                 -- неизвестный смарт - не прячем
    local gg = game_graph()
    local lvl = alife():level_name(gg:vertex(smart.m_game_vertex_id):level_id())
    return lvl == LEVEL
  end,

  -- Переход на другие уровни запрещён. to может быть nil (назначение неизвестно)
  level_change = function(from, to)
    return to == nil or to == LEVEL
  end,

  -- Телепорты закрыты, быстрое перемещение работает
  fast_travel = function(kind, target)
    return kind ~= "teleport"
  end,

  -- Значения (не функции): без мутантов и разведчиков в симуляции, без желаний Монолита
  sim = {mutants = false, explorers = false},
  wishes = false,
  -- Выброс запрещён, пси-шторм как в обычной игре (ключ не указан)
  weather_events = {blowout = false},

  -- Один раз за старт или загрузку, когда актор уже есть
  relations = function(session)
    utils.debug("[my_addon] relations: mode %s, faction %s", tostring(session.id), tostring(session.faction))
  end,

  -- Раз в секунду. Считаем время в session.data - оно попадёт в сейв
  update = function(session, dt)
    session.data.left = (session.data.left or 60) - dt
  end,

  -- Строка статуса на HUD: текст из строки локализации st_my_mode_hud (в ней %d)
  hud_status = function(session)
    return string.format(game.translate_string("st_my_mode_hud"), math.max(0, math.floor(session.data.left or 0)))
  end,
}

function on_load(ctx)                  -- регистрации - в on_load: экран «Режимы» строится раньше старта партии
  local ok, reason = addons.register_game_mode{
    id = "my_mode", title = "st_my_mode",
    open = function(ctx) ctx.start({}) end,
    rules = RULES,                      -- правила режима
  }
  -- В логе: "register my_mode = true" (при ошибке в rules - false, rules)
  utils.debug("[my_addon] register my_mode = %s, %s", tostring(ok), tostring(reason))
end
```

### Политика войны (`rules.policy`)

Правило `policy` — таблица (или функция без аргументов, возвращающая таблицу), которой режим настраивает **войну плагина `gw_eoc`**: кто нападает, на кого, кто и где спавнится. Все поля необязательны; что не указано — как в обычной игре.

```lua
policy = {
  -- Нападения: attack = false выключает их совсем; таблица тонко настраивает
  attack = {
    enabled = true,                                 -- bool: разрешены ли нападения
    factions = {"bandit", "stalker"},               -- нападают только эти группировки (пусто/нет - все)
    target_smarts_deny = {"l01_escape_smart_1"},    -- на эти смарты отряды не посылаются (имя или id)
    target_levels_deny = {"l02_garbage"},           -- и на смарты этих уровней (имя или id)
  },
  -- Тактика группировки (имя тактики из find_targets.ltx) вместо обычной
  tactics = {bandit = "<тактика из find_targets.ltx>"},
  -- Виды спавна (bool): оборона, нападения, мутанты, респавн, лидеры, служебные отряды
  spawn = {defense = true, attack = true, mutant = false, respawn = true, leaders = true, service = true},
  spawn_factions_allow = {"stalker"},   -- спавнят только эти владельцы смартов (пусто/нет - все)
  spawn_factions_deny  = {"monolith"},  -- эти владельцы не спавнят
  spawn_smarts_deny    = {},            -- в этих смартах спавна нет (имя или id)
  spawn_levels_deny    = {},            -- на этих уровнях спавна нет (имя или id)
  -- Множитель периода спавна (число > 0): 2 - вдвое реже, 0.5 - вдвое чаще
  period_mult = {defense = 1, attack = 1, mutant = 1, respawn = 2},
  -- Война (цели и спавн) только на этих уровнях; на остальных уровнях со смартами - запрет
  levels_active = {"l01_escape"},
}
```

| Поле | Смысл |
|---|---|
| `attack` | `bool` или таблица `{enabled, factions, target_smarts_deny, target_levels_deny}` |
| `tactics` | таблица `группировка -> имя тактики` из `find_targets.ltx` |
| `spawn` | `{defense, attack, mutant, respawn, leaders, service}`, каждый `bool` |
| `spawn_factions_allow`, `spawn_factions_deny` | списки названий группировок |
| `spawn_smarts_deny` | список смартов |
| `spawn_levels_deny` | список уровней |
| `period_mult` | `{defense, attack, mutant, respawn}`, число больше нуля (иначе поле игнорируется) |
| `levels_active` | список уровней, где война идёт; уровни со смартами, которых нет в списке, попадают в запреты целей и спавна, а базы на них перестают искать цели (запись `levels_inactive`) |

Смарт в списках задаётся **именем или числовым id**, уровень — **именем или числовым id** (имя уровня, где есть смарты симуляции). Неизвестное имя смарта или уровня не роняет игру: в лог пишется предупреждение `gw_game_modes: policy of [<режим>]: unknown smart [...]` / `unknown level [...]`, этот элемент пропускается.

**Что делает `gw_eoc`.** Политика — набор настроек плагина (`ModePolicy` в `smart_registry.h`): группировки без права нападать целей не получают, смарты и уровни из запретов не становятся целями и не спавнят, периоды спавна умножаются, тактика берётся из политики. Плагин применяет политику сразу и сбрасывает кэши поиска целей.

**Запрет целей** (`target_smarts_deny`, `target_levels_deny`): запрещённый смарт остаётся «якорем» дистанции фронта (на очки других целей он не влияет), но целью не становится; уже записанные у базы цели, которые политика запрещает, снимаются на следующем шаге плагина (и у базы с пассивной тактикой); запрещённые смарты не участвуют в случайном выборе цели атаки отряда; мутантов на них не отправляют.

**`levels_active` и транзит.** Для уровней вне списка Lua отправляет ещё запись `levels_inactive`: базы на них не ищут цели, а их уже записанные цели снимаются. Дальний поиск целей баз с активных уровней идёт через такие уровни транзитом — сами их смарты целями не становятся.

**Когда отправляется.** Lua отправляет политику плагину (экспорт `gw_eoc.mode_policy`): при загрузке сейва — на `on_game_load` и ещё раз на первом апдейте актора (`actor_on_first_update`); при старте новой игры и смене уровня — на первом апдейте актора. Плагин сбрасывает политику на `alife_on_start`, поэтому Lua отправляет её заново после каждого такого сброса. Когда игра режима заканчивается результатом (`session.result`; сейчас так заканчиваются режимы базы), отправляется пустая политика — снова обычная война. После `plugin_reload` плагин сам спрашивает политику у Lua (`gw_game_modes.policy_entries`).

**Что нужно.** Плагин `gw_eoc` **с экспортом `mode_policy`** (нужна его новая сборка). Если плагина нет или он старый, а у режима есть `policy`, в лог пишется предупреждение `gw_game_modes: the policy of game mode [<id>] needs gw_eoc.mode_policy (gw_eoc is off or old)`, политика не применяется, игра идёт как обычно.

**Сейв.** Политика **в сейв плагина не пишется**: Lua отправляет её заново при каждой загрузке. Если плагин отклонил набор целиком (запись не в виде `{имя, значение}` или значение не того типа), в лог пишется `... refused the policy of [<id>]` и `mode_policy: ... - the policy is not changed`, политика остаётся прежней.

**Неверные части пропускаются.** Неизвестная запись политики (например, от более новой Lua) и неверный id смарта или уровня (не целое число, отрицательное, вне диапазона) набор не отклоняют: плагин пропускает только эту часть и пишет предупреждение `mode_policy: ...` (например, `mode_policy: unknown entry 3 (имя), skipped`, `mode_policy: target_smarts_deny: item 2 (...) is not an integer in [0, ...], skipped`); остальная политика применяется.

## Испытания

Экран «Испытания» показывает список испытаний с описанием, целью и портретом; кнопка «Старт» зовёт `start(ctx)` испытания. Испытание — новая игра в одном из режимов с пометкой испытания. Прогресс (какие пройдены) база хранит сама; правила и условие победы ведёт аддон. Источники: `gamedata\scripts\gw_challenges.script`, `configs\plugins\gw_challenges.ltx` (базовые испытания).

```lua
addons.register_challenge{
  -- обязательно, [%a_][%w_]*: по нему хранятся прогресс и сейв
  id          = "my_addon_evolution",
  name        = "st_my_addon_evolution",           -- без него «Испытание №N» (N - место в списке)
  description = "st_my_addon_evolution_descr",
  goal        = "st_my_addon_evolution_goal",
  portrait    = "ui\\my_addon\\portrait",
  order       = 10,                                -- без поля 10000
  unlock      = nil,                               -- условие открытия (см. ниже)
  start       = function(ctx) return ctx.start({level = 1}) end,  -- обязательно: кнопка «Старт»
  on_begin    = function(run, params) end,
  on_load     = function(run) end,
  won         = function(run) return true end,
}
```

| Поле | Тип | Смысл |
|---|---|---|
| `id` | строка `[%a_][%w_]*` | обязательно, уникально |
| `name`, `description`, `goal` | id строки | необязательно; без `name` название — «Испытание №N» |
| `portrait` | путь к текстуре | необязательно |
| `order` | число | порядок внутри цепочки аддона |
| `unlock` | см. ниже | условие открытия |
| `start` | `function(ctx)` | обязательно; вернуть `false` — запуск не удался |
| `on_begin` | `function(run, params)` | первый апдейт актора новой игры испытания |
| `on_load` | `function(run)` | сейв испытания загружен |
| `won` | `function(run) -> bool` | проверка в `addons.challenge_complete()` до записи прогресса; победа засчитывается, только если вернула `true` |

`run` — идущее испытание: `id`, `params` (параметры из `ctx.start`), `number`, `result` (`"won"`, `"lost"` или `nil`). В сейв база пишет `id`, `params` и `result`; свои данные аддона храните через `addons.state`.

**Правила открытия `unlock`**

| Значение | Когда открыто |
|---|---|
| `nil` | своя цепочка аддона: первое по порядку испытание аддона открыто, каждое следующее — после прохождения предыдущего |
| `"open"` | всегда |
| `{after = "id"}` или `{after = {"id1", "id2"}}` | когда пройдены все перечисленные. Незарегистрированный id — испытание закрыто, в лог одно предупреждение |
| `function() -> bool` | когда функция вернула `true` (ошибка в ней — «закрыто») |

**Порядок на экране:** сначала базовые `challenge_01` … `challenge_05`, затем испытания аддонов — по порядку аддонов, внутри аддона по `order` (при равном — по порядку регистрации). Номер N в «Испытание №N» — место в этом списке.

**Базовые испытания** задают секции `challenge_01` … `challenge_05` файла `configs\plugins\gw_challenges.ltx` (идут подряд, пока нет пропуска). **Эти id — часть API: не переименовываются и не перенумеровываются**; на них ссылаются `unlock = {after = "challenge_01"}` аддонов и файл прогресса. Новые базовые добавляются только в конец. Первое открыто, каждое следующее — после предыдущего.

**Прогресс** хранится по id в `$app_data_root$\gw_challenges_progress.ltx` (журнал строк `completed=<id>`), отдельно от сейвов. Старые строки `completed=N` (номер базового испытания) читаются как `challenge_NN`.

**Функции**

| Функция | Что делает |
|---|---|
| `addons.register_challenge(def, opts)` | `true` или `false, причина` (`id`, `name` / `description` / `goal` / `portrait` — не строка, `order`, `unlock`, имя поля-функции, `duplicate`) |
| `addons.unregister_challenge(id, opts)` | `bool`; базовое не снимается; с `opts.owner` — только своё |
| `addons.challenges()` | список `{id, owner, number, title, base, unlocked, completed}` в порядке экрана |
| `addons.challenge(id)` | то же для одного испытания или `nil` |
| `addons.challenge_is_completed(id)` | `bool` |
| `addons.challenge_active()` | `id, результат` идущего испытания: `nil` или id; результат `"won"`, `"lost"` или `nil` |
| `addons.challenge_complete()` | победа: сперва `won(run)`, затем запись прогресса и событие `gw_challenge_on_complete`; `true` или `false` (нет испытания, результат уже есть, `won` отказал, файл не записан) |
| `addons.challenge_fail()` | провал: событие `gw_challenge_on_fail`, прогресс не меняется; `true` или `false` |

**Правила**

- Идущее испытание хранится в сейве, поэтому `addons.challenge_active()` работает и после загрузки сейва.
- `complete` и `fail` срабатывают один раз за игру: после результата повторные вызовы возвращают `false`.
- **Жизни, запрет сохранений и другие ограничения база НЕ делает** — это задача аддона (`on_begin`, подписки на события, свои флаги). Ключи `lives` и `allow_saves` в секциях `gw_challenges.ltx` базой не применяются.
- Функции аддона вызываются защищённо, как у режимов (ошибка — в лог, безопасное значение). `addon_reload <id>` снимает испытания аддона.
- Сейв испытания аддона, которого нет, не грузится (см. «Сейв и запрет загрузки без аддона»).
- События — в таблице раздела «Режимы новой игры».

### Пример: режим со своим окном и два испытания

```lua
-- my_addon\gamedata\scripts\my_addon_modes.script
-- Lua-часть аддона: база зовёт on_load при старте Lua-состояния, поэтому владельцем
-- регистраций становится my_addon. Весь текст UI - id строк (st_my_*): добавьте их
-- в configs\text\<язык>\ аддона.

-- Окно режима: показывается вместо экрана «Режимы» через ctx.show. Разметка
-- (фон, подпись, кнопки btn_start и btn_back) - my_addon\mode_wnd.xml, подписи кнопок - id строк.
class "my_mode_wnd" (CUIScriptWnd)

function my_mode_wnd:__init(ctx) super()
  self.ctx = ctx                      -- ctx нужен для back() и start()
  self:SetWndRect(Frect():set(0, 0, 1024, 768))
  self.xml = CScriptXmlInit()
  self.xml:ParseFile("my_addon\\mode_wnd.xml")
  self.xml:InitStatic("background", self)
  self.xml:InitStatic("caption", self):TextControl():SetText(game.translate_string("st_my_mode_caption"))
  local btn_start = self.xml:Init3tButton("btn_start", self)
  self:Register(btn_start, "btn_start")
  self:AddCallback("btn_start", ui_events.BUTTON_CLICKED, self.OnStart, self)
  local btn_back = self.xml:Init3tButton("btn_back", self)
  self:Register(btn_back, "btn_back")
  self:AddCallback("btn_back", ui_events.BUTTON_CLICKED, self.OnBack, self)
end

function my_mode_wnd:OnStart()
  -- Запуск новой игры режима. Таблица - параметры старта: попадёт в setup(model, params),
  -- on_begin(session, params), addons.game_mode_params() и в сейв (строка, число, bool).
  local ok, reason = self.ctx.start({difficulty = "hard"})
  if not ok then
    -- reason - id строки причины («gw_ng_name_required»...); здесь пишем в лог,
    -- в своём окне покажите game.translate_string(reason)
    utils.debug("[my_addon] start refused: %s", tostring(reason))
  end
end

function my_mode_wnd:OnBack()
  self.ctx.back()                     -- закрыть окно и вернуться к экрану «Режимы»
end

function my_mode_wnd:OnKeyboard(key, action)
  if action == ui_events.WINDOW_KEY_PRESSED and key == DIK_keys.DIK_ESCAPE then
    self:OnBack()
    return true
  end
  return CUIScriptWnd.OnKeyboard(self, key, action)
end

-- Счётчик убийств испытания 1: живёт в Lua-состоянии. Обнуляется в on_begin;
-- если нужно пережить сохранение - храните через addons.state.
local kills, target_kills = 0, 0

-- ---------------------------------------------------------------------
-- Регистрация. Вызывается из on_load, чтобы владельцем стал этот аддон.
-- ---------------------------------------------------------------------
function on_load()
  addons.register_game_mode{
    id    = "my_mode",
    title = "st_my_mode",                -- подпись карточки
    art   = "ui\\my_addon\\my_mode",     -- my_mode_mono и my_mode_color
    order = 1000,                        -- после трёх режимов базы
    -- по клику на карточку показываем своё окно вместо экрана «Режимы»
    open  = function(ctx)
      ctx.show(my_mode_wnd(ctx))
    end,
    -- перед стартом можно подправить модель старта (карта, снаряжение,
    -- группировка); params - то, что передано в ctx.start. false и id строки -
    -- отказ: старт не начнётся
    setup = function(model, params)
      return true
    end,
    -- новая игра режима началась
    on_begin = function(session, params)
      utils.debug("[my_addon] mode begins, difficulty=%s", tostring(params.difficulty))
    end,
    -- ещё одна строка режима в окне загрузки (id строки)
    save_info = function(session) return "st_my_mode_info" end,
  }

  -- Испытание 1. unlock не указан: это первое испытание аддона по порядку,
  -- оно открыто; следующее испытание аддона без unlock откроется после него.
  addons.register_challenge{
    id          = "my_addon_first",
    name        = "st_my_addon_first",
    description = "st_my_addon_first_descr",
    goal        = "st_my_addon_first_goal",
    order       = 10,
    -- «Старт»: игра в базовом режиме global_war (opts.mode можно не
    -- указывать); таблица уйдёт в on_begin испытания
    start = function(ctx)
      return ctx.start({target_kills = 20}, {mode = "global_war"})
    end,
    -- Новая игра испытания началась. Жизни и запрет сохранений база не
    -- применяет - если они нужны, их ведёт аддон
    on_begin = function(run, params)
      kills, target_kills = 0, params.target_kills or 1
    end,
    -- Условие победы: challenge_complete() спросит его до записи прогресса
    won = function(run)
      return kills >= target_kills
    end,
  }

  -- Испытание 2. Открывается после прохождения БАЗОВОГО challenge_01
  -- ({after = {"id1", "id2"}} - после всех перечисленных).
  addons.register_challenge{
    id          = "my_addon_second",
    name        = "st_my_addon_second",
    description = "st_my_addon_second_descr",
    goal        = "st_my_addon_second_goal",
    order       = 20,
    unlock      = {after = "challenge_01"},
    -- игра идёт в режиме нашего аддона: сработают его setup и on_begin;
    -- mode_params - параметры старта режима (как params у ctx.start режима)
    start = function(ctx)
      return ctx.start({survive_minutes = 10}, {mode = "my_mode", mode_params = {difficulty = "hard"}})
    end,
  }
end

-- Подписки ставим в on_game_start модуля.
function on_game_start()
  -- Убийство НПС актёром в испытании 1 увеличивает счётчик; достигли цели -
  -- засчитываем победу. challenge_active() вернёт id идущего испытания
  -- (nil - обычная игра).
  RegisterScriptCallback("npc_on_death_callback", function(npc, who)
    if who and who:id() == AC_ID and addons.challenge_active() == "my_addon_first" then
      kills = kills + 1
      -- complete() сам спросит won(run) и запишет прогресс; false - условие
      -- ещё не выполнено (или результат уже есть), ничего не происходит
      addons.challenge_complete()
    end
  end)
end
```

Регистрации режима и испытаний живут до конца Lua-состояния и снимаются вместе с аддоном при `addon_reload <id>`; отдельно снимать их в `on_unload` не нужно.

## Маршруты (`addons.route_*`)

Сервис маршрутов ведёт отряд мутантов (волну режима, нападение) по заданным точкам уровня, а потом оставляет его держать смарт. Источники: `gamedata\scripts\gw_routes.script` (сервис), `addons.script` (фасад). Нужен загруженный уровень: без него (например, в главном меню) `route_load` и `route_define` вернут `nil`.

### Файл маршрута

Маршрут — секция ltx-файла (путь от `$game_config$`, например `"plugins\\gw_survival_routes.ltx"`). Одна строка — одна точка, по порядку движения. Имя ключа любое (обычно `p001`, `p002`), важен порядок строк:

```ini
[my_route]
; три числа: x, y, z - координаты точки на уровне
p001 = -571.20, 18.86, 418.60
; четыре числа: вершина, x, y, z. Вершина здесь - только запасной вариант
p002 = 76923, -560.00, 18.90, 430.00
```

Вершину ИИ для точки игра ищет сама, по координатам на `level.ai` (`level.vertex_id`), поэтому маршрут переживает пересборку графа. Число из файла (первое из четырёх) берётся, только если по координатам вершины нет. Предупреждения идут в лог (`utils.warn`, префикс `[routes]`):

| Ситуация | Что в логе и что с точкой |
|---|---|
| точка вне сетки ИИ | `route <секция> <ключ> (x, y, z) is off the AI graph of the level - the vertex N of the ltx is used`; без вершины в файле — `... the point is dropped` (точка выбрасывается) |
| ближайшая вершина дальше 2,5 м | `... the nearest AI vertex N is X m away - move the point`; точка остаётся, но сдвиньте её после правки уровня |
| строка не `x, y, z` | `route <секция> <ключ>: "<значение>" is not "x, y, z"`; строка пропускается |
| файла нет | `no route file <путь>`, `route_load` возвращает `nil` |
| в секции нет точек | `route <секция> of <файл> has no points`, `nil` |

### Функции

| Функция | Что делает и что возвращает |
|---|---|
| `addons.route_load(file, section)` | загружает и проверяет маршрут (результат кэшируется). Возвращает id маршрута — строку `"<file>\|<section>"` — или `nil` (уровень не загружен, файла или точек нет) |
| `addons.route_points(id)` | точки маршрута: массив `{vertex = <вершина ИИ>, position = <vector>}` или `nil` |
| `addons.route_follow(squad_id, id, target)` | отряд `squad_id` (id серверного объекта отряда) идёт по точкам маршрута `id`, затем держит смарт `target` (имя смарта, может быть `nil`; найденный смарт становится целью отряда сразу). Возвращает `true`; `false` и предупреждение `[routes] follow: no squad ... or no route ...`, если отряда или маршрута нет. Владелец отряда — вызывающий аддон |
| `addons.route_stop(squad_id)` | снять отряд с маршрута; ничего не возвращает |
| `addons.route_state(squad_id)` | `{route = <id маршрута>, target = <смарт>, step = <номер точки, к которой идёт самый отстающий член отряда>, done = <bool, все прошли маршрут>}` или `nil`, если отряд маршрута не ведёт |
| `addons.route_define(id, points)` или `addons.route_define(id, ltx_text, section)` | задаёт маршрут без файла (описание — ниже). Возвращает `id` или `nil` |
| `addons.route_undefine(id)` | забывает маршрут, определённый `route_define`; ничего не возвращает |

**Маршрут без файла** (черновики редактора, маршруты, построенные в коде). Точки — массив `{{x, y, z}, ...}`, `{{x = .., y = .., z = ..}, ...}` или `{vector, ...}`; либо секция `section` текста ltx в формате `pNNN = x, y, z`, как в файле. Проверка точек та же, что у файла (вершина ИИ по координатам, те же предупреждения `[routes]`). Маршрут хранится под вашим `id`, с ним работают `route_follow`, `route_state`, `route_points`; повторный `route_define` с тем же `id` заменяет маршрут. Возвращает `id` или `nil` (нет уровня, нет точек, `id` не строка или пустой, у текста не указана секция; причина — в логе). Маршрут живёт до конца Lua-состояния и в сейв не пишется: отряд из сейва, идущий по такому маршруту, после загрузки отпускается. `route_undefine` отпускает отряды этого маршрута при следующем обновлении сервиса.

Текст `ltx_text` перед разбором проверяется (`utils.ltx_text_precheck`) на ошибки структуры, от которых парсер ltx падает: заголовок секции без `]`, секция дважды, родитель не объявлен выше, `#include`. Тогда `route_define` возвращает `nil`, а в лог идёт `[routes] define <id>: the ltx text is refused - line N: ...`.

**Владелец.** Владелец маршрутов и отрядов — вызывающий аддон: `route_define` и `route_follow` узнают его по модулю и вне `on_load` (например, в `on_game_start`). `addon_reload` и выключение аддона забывают его маршруты и отпускают его отряды.

**Флаги «держать онлайн».** Пока отряд идёт по маршруту, база держит его и живых членов онлайн (`set_switch_online(true)`, `set_switch_offline(false)` серверного объекта). Когда отряд прошёл маршрут, при `route_stop`, при потере отряда или маршрута и при выгрузке владельца оба флага возвращаются в `true` — значение серверного объекта по умолчанию: дальше отряд может уходить в офлайн и возвращаться по расстоянию до актора.

```lua
-- Маршрут из трёх точек, заданных в коде. Уровень уже загружен
local route = addons.route_define("my_mode_wave1", {
  {-571.2, 18.86, 418.6},   -- x, y, z
  {-560.0, 18.90, 430.0},
  {-548.0, 18.95, 441.0},
})
-- "my_mode_wave1" или nil. Точек может быть меньше трёх: у точки без вершины ИИ выбрасывается
utils.debug("[my_addon] route %s: %d points", tostring(route), #(addons.route_points(route) or {}))
-- когда маршрут не нужен:
addons.route_undefine("my_mode_wave1")
```

Как отряд идёт:

- Пока идёт марш, отряд и его члены онлайн. Раз в секунду каждому члену назначается следующая точка (как «дом»). Мутанты бегут к точке; если враг ближе 60 м, мутант дерётся своим ИИ, а не идёт.
- Точка пройдена в радиусе 8 м. Если член отряда 45 секунд стоит на месте и врага рядом нет, он переходит к следующей точке.
- Дойдя до конца маршрута, отряд держит смарт `target` (если он задан и найден по имени).
- Если отряд погиб или исчез, сервис снимает его сам (`route_state` вернёт `nil`). Отряд на другом уровне ждёт: точки относятся к загруженному уровню.

### Сохранение

Состояние маршрутов (какие отряды ведутся, по какому маршруту, на какой точке) лежит в сейве (ключ `gw_routes` в `save_state`): после загрузки отряд продолжает путь. Погибшие, пропавшие и пропущенные при сохранении отряды из состояния убираются. `squad_id` храните сами, чтобы после загрузки знать, кого опрашивать, — например, в `session.data` режима (см. «Правила режима»).

### Пример: волна по маршруту

По мотивам `send_wave` тестового аддона `test_game_modes` (режим `test_gm_rules`). Вызывается, например, из правила `update` режима.

```lua
local ROUTE_FILE   = "plugins\\gw_survival_routes.ltx" -- ltx с маршрутами (путь от $game_config$)
local ROUTE_TARGET = "pre_military_main"              -- смарт, который отряд займёт в конце

local function send_wave(session)
  -- Маршрут "red" из файла: id "plugins\gw_survival_routes.ltx|red" или nil
  -- (нет уровня, файла или точек - причина в логе с префиксом [routes])
  local route = addons.route_load(ROUTE_FILE, "red")
  local smart = SIMBOARD.smarts_by_names[ROUTE_TARGET]
  -- отряд мутантов (секция отряда) в этом смарте
  local squad = route and smart and SIMBOARD:create_squad(smart, "gw_mode_dog_squad")
  if not squad then
    utils.debug("[my_addon] wave: no route (%s) or no squad", tostring(route))
    return
  end
  -- id отряда - в session.data: оно уходит в сейв, по нему после загрузки спросим route_state
  session.data.wave_squad = squad.id
  -- В логе: "[routes] squad <id> follows <маршрут> to pre_military_main"
  local ok = addons.route_follow(squad.id, route, ROUTE_TARGET)
  utils.debug("[my_addon] wave: squad %d, %d points, route_follow = %s",
    squad.id, #(addons.route_points(route) or {}), tostring(ok))
end

-- Для строки HUD (правило hud_status): где отряд сейчас
local function wave_text(session)
  local state = session.data.wave_squad and addons.route_state(session.data.wave_squad)
  local gs = game.translate_string   -- тексты - строки локализации st_my_wave_*
  if not state then return gs("st_my_wave_none") end   -- отряд не ведётся (погиб или не создан)
  if state.done then return gs("st_my_wave_done") end  -- все прошли маршрут
  -- в st_my_wave_march есть %d: номер точки, к которой идут
  return string.format(gs("st_my_wave_march"), state.step)
end
```

Строки `st_my_wave_none`, `st_my_wave_done`, `st_my_wave_march` аддон заводит в своих файлах локализации.

Базовый режим «Выживание» берёт точки и марш мутантов из того же сервиса (`gw_survival_routes`); его маршруты лежат в `gamedata\configs\plugins\gw_survival_routes.ltx`.

## Раскладка уровня (`addons.layout_*`)

Раскладка — один ltx-файл с именованными **точками**, **зонами**, **маршрутами**, **патрульными путями**, **смартами** и **декором** одного или нескольких уровней. Её делает аддон-редактор `gwd_level_editor` (или вы руками), режим подключает правилом `rules.layout`, а код режима спрашивает: «где точка `spawn_1`?», «какие зоны с тегом `safe`?», «каким маршрутом пустить волну?», «какой смарт `camp` создала раскладка?». Код — `gamedata\scripts\gw_level_layout.script` и `gw_layout_smarts.script`, фасад — `addons.layout_*` (`addons.script`), настройки — `gamedata\configs\misc\gw_level_layout.ltx`. Пошагово — "[Как сделать: раскладка уровня](../howto/level_layout/)".

Ошибки не бросаются: неверный вызов пишет предупреждение `[layout] ...` в лог и возвращает `nil` или `false`.

### Формат файла раскладки

Файл лежит по пути от `$game_config$` (например, `gamedata\configs\plugins\my_mode\layout.ltx`), UTF-8 без BOM. Комментарии — от `;` до конца строки.

| Секция | Что в ней |
|---|---|
| `[layout]` | `format = 2` (старый `format = 1` тоже читается; файл новее версии игры не грузится: причина `"format"`), `id` — обязательный, из латиницы, цифр и `_` (нет — `"no_id"`), `levels` — список уровней через запятую, `title` — название, `requires` — id аддонов раскладки: те, чьи секции и модели использует декор (редактор `gwd_level_editor` пишет их сам), и вписанные вручную. Аддон из `requires` не работает (`addon_lua.addons()`: `state` не `"active"`; на движке без списка — не загружена его Lua-часть) — в лог идёт предупреждение `<id>: needs the addons X, Y - their decor sections may sleep`, записи декора могут «спать», и один раз за Lua-состояние игроку приходит уведомление `addons.notify("default", ...)` (строки `st_gw_layout_missing_title` / `st_gw_layout_missing_text`). `requires_auto` — какие из `requires` редактор нашёл по декору; база его не читает |
| `[level@<уровень>]` | `points`, `areas`, `decor` — имена секций с записями (по умолчанию `point@<уровень>`, `area@<уровень>`, `decor@<уровень>`); `routes`, `patrols`, `bounds`, `smarts` — списки имён через запятую |
| `[point@<уровень>]` | `<имя> = x, y, z[, h] [\| тег, тег, опции]` — точка; `h` — направление (по умолчанию `0`), теги — для выборки `layout_points(id, level, tag)`. Опции: `use = <строка локализации> \| 1`, `use_radius = <м>`, `prop = <секция \| модель>`; прочие `ключ = значение` — в `opts` точки (см. «[Используемые точки](#используемые-точки-use-и-объект-на-точке-prop)») |
| `[area@<уровень>]` | `<имя> = x, y, z, радиус [\| тег, тег]` — зона-круг; следится событиями `layout_area_on_enter` / `layout_area_on_leave` (см. «[Зоны: вход и выход](#зоны-вход-и-выход)») |
| `[route@<уровень>@<имя>]` | `pNNN = x, y, z` — ровно формат маршрутов `addons.route_load` (см. «Маршруты») |
| `[route@<уровень>@<имя>.props]` | любые ключи (например `target = <смарт>`); `addons.layout_route` вернёт их вторым значением, значения — строки |
| `[patrol@<уровень>@<имя>]` | патрульный путь движка, формат — в «[Патрульные пути из ltx](#патрульные-пути-из-ltx-levelpatrol_paths_load-patrol_path_remove-patrol_path_is_runtime)». Движок читает его при загрузке спавна, если файл записан в `[gw_patrol_files]` (ниже) |
| `[smart@<уровень>@<имя>]` | постоянный смарт раскладки: `position = x, y, z`, `level_vertex_id`, `game_vertex_id`, `type`, `title`, `owner`, `radius`, `max_population`, `jobs`, `services`. Подробнее — «[Смарты раскладки](#смарты-раскладки-smart)» |
| `[job@<уровень>@<смарт>@<имя>]` | запись работы смарта: `kind`, `path`, `look`, `cover`, `point`, `logic`, `section`, `role`, `priority`. Поддерживаются 20 штатных типов работ и внешняя логика `custom` |
| `[job@<уровень>@<смарт>@<имя>.params]` | произвольные строковые параметры работы (`ключ = значение`) |
| `[service@<уровень>@<смарт>@<роль>]` | запись сервиса смарта: `section`, `faction`, `trade`, `job`. Службы учитывают текущего владельца и состав гарнизона |
| `[decor@<уровень>]` | `dNNNN = <секция>, x, y, z, h, p, b [\| visual = <модель>, lift = <метры>]` — запись декора (ниже) |
| `[bound@<уровень>@<имя>]` | контур: `pNNN = x, y, z` (3 и больше вершин), `bottom`, `top`, `tags`; подробнее — «[Контуры](#контуры-bound)» |

Запись, которую не удалось разобрать (нет трёх чисел, нет радиуса), пропускается с предупреждением `[layout] <id>: the point <имя> of [<секция>] is not "x, y, z[, h]"` (для зон и декора текст свой).

```ini
; plugins\my_mode\layout.ltx - раскладка режима my_mode
[layout]
format = 2                       ; версия формата файла; format = 1 тоже читается
id     = my_mode                 ; id раскладки: по нему зовутся все addons.layout_*
title  = My mode                 ; название (необязательно)
levels = l01_escape              ; какие уровни описаны в файле
requires =                       ; id аддонов раскладки через запятую: аддоны декора и вписанные вручную (необязательно)
; requires_auto = ...            ; ставит редактор: какие из requires найдены по декору; базой не читается
; Совет: аддоны декора впишите ещё и в [addon] depends файла addon.ltx режима (см. howto «Как указать аддоны декора?»)

[level@l01_escape]
routes  = wave_red               ; имена маршрутов этого уровня
patrols = my_mode_guard          ; имена патрульных путей этого уровня
smarts  = camp                   ; имена смартов этого уровня
; points, areas, decor не заданы: берутся секции point@l01_escape, area@l01_escape, decor@l01_escape

[point@l01_escape]
spawn_1 = -216.4, -19.9, -164.1, 1.57 | start, safe   ; x, y, z, направление | теги

[area@l01_escape]
camp = -200.0, -19.9, -160.0, 25 | safe               ; x, y, z, радиус | теги

[route@l01_escape@wave_red]
p001 = -571.20, 18.86, 418.60    ; точки маршрута по порядку, x, y, z
p002 = -560.00, 18.90, 430.00

[route@l01_escape@wave_red.props]
target = esc_smart_terrain_1_6   ; свои свойства маршрута: layout_route вернёт их как таблицу

[patrol@l01_escape@my_mode_guard]
points = p0, p1                  ; точки патруля по порядку
p0:name = wp00                   ; имя точки для логики НПС
p0:position = -216.4, -19.9, -164.1
p1:name = wp01
p1:position = -210.0, -19.9, -160.0

[smart@l01_escape@camp]
position = -202.0, -19.9, -159.0 ; x, y, z
level_vertex_id = 123456          ; вершина AI-сетки
game_vertex_id = 789              ; вершина игрового графа
type = camp                       ; resource/base/camp/point/lair/territory
title = st_my_mode_camp           ; id локализации или авторское имя
owner = stalker                   ; пусто - без владельца
radius = 30
max_population = 10
jobs = guard_1
services = trader

[job@l01_escape@camp@guard_1]
kind = guard
path = my_mode_guard
role = guard
priority = 25

[service@l01_escape@camp@trader]
section = my_mode_trader_squad
faction = stalker                 ; пусто - owner смарта
job = guard_1

[decor@l01_escape]
; секция, x, y, z, курс, наклон, крен (радианы) | модель, подъём над полом в метрах
d0001 = gw_layout_decor, -214.0, -19.9, -162.0, 0, 0, 0 | visual = dynamics\box\box_wood_01, lift = 0
```

### Подключение: правило `rules.layout`

Режим отдаёт файл правилом `layout` (значение — строка с путём, список строк или функция без аргументов, возвращающая то же; по умолчанию `false`). База сама загружает раскладку, когда актор выходит на любой уровень игры этого режима (владелец — `core`; тот же файл второй раз не перечитывается), и показывает её декор. Любой другой аддон может загрузить раскладку сам — `addons.layout_load`: владельцем станет вызывающий аддон (и вне `on_load`, из `on_game_start` или `actor_on_first_update`), и его раскладки снимаются при `addon_reload` и выключении аддона.

```lua
function on_load(ctx)
  -- Режим с раскладкой: база загрузит файл сама, когда игра этого режима дойдёт до уровня.
  addons.register_game_mode{
    id = "my_mode", title = "st_my_mode",
    open = function(ctx2) ctx2.start({}) end,
    rules = {layout = "plugins\\my_mode\\layout.ltx"},   -- путь от $game_config$
  }
end

-- Дальше, например, в правиле update или в таймере (уровень уже загружен):
local function show()
  -- Точка по имени; уровень не указан - берётся загруженный.
  local p = addons.layout_point("my_mode", "spawn_1")
  if p then
    -- В логе: "[my_addon] spawn_1: -216.4 -19.9 -164.1, vertex 123456"
    utils.debug("[my_addon] spawn_1: %.1f %.1f %.1f, vertex %s", p.x, p.y, p.z, tostring(p.vertex))
  end
  -- Зоны с тегом "safe" (id, уровень (nil - загруженный), тег)
  for _, a in ipairs(addons.layout_areas("my_mode", nil, "safe")) do
    utils.debug("[my_addon] safe area %s r=%.0f", a.name, a.radius)
  end
  -- Маршрут раскладки -> id для route_follow и его props
  local route, props = addons.layout_route("my_mode", "wave_red")
  if route then
    utils.debug("[my_addon] route %s -> target %s", route, tostring(props.target))
  end
end
```

### Установка раскладки для смартов: `![gw_level_layouts]`

Смарты раскладки должны быть известны симуляции до заселения стартовых позиций. Для этого файл раскладки записывают в секцию `[gw_level_layouts]` DLTX-патчем в своём `configs\mod_system_<id>.ltx`. Каждый ключ — список файлов от `$game_config$` через запятую:

```ini
; gamedata\configs\mod_system_my_mode.ltx (патч DLTX)
![gw_level_layouts]
; ключ - любой, по соглашению id режима; значение - файл раскладки (список через запятую)
my_mode = plugins\my_mode\layout.ltx
```

- База читает эти файлы перед `fill_start_position`, создаёт смарты только для уровней с валидными `level_vertex_id` и `game_vertex_id` и даёт им постоянные имена `gwls_<layout>_<level>_<smart>`.
- Тот же файл можно оставить в `rules.layout`: дубликат пропускается, а режим продолжит получать точки, зоны, маршруты и декор обычным путём.
- Редактор фракций читает `[gw_level_layouts]` и активное правило `layout`, показывает такие смарты на карте как внешние точки (`CUIFactionEditorMapWnd:ClearExternalSmarts()` / `AddExternalSmart(name, level, position, type, owner, title)`) и не смешивает их с кэшем `all.spawn`.
- Изменения типа и владельца, сделанные владельцем проекта в редакторе фракций, имеют приоритет над файлом раскладки: тип и `max_population` берутся из `misc\simulation_objects_props_custom.ltx`, владелец — из `misc\simulations\default_custom.ltx` по постоянному имени смарта.
- Сохранение хранит id созданных смартов и паспорта раскладок. После загрузки база не заселяет их повторно и не «воскрешает» смарт, который уже был отпущен.

### Патрульные пути раскладки: `![gw_patrol_files]`

Патрульные пути движок читает **при загрузке спавна**, до выхода НПС в онлайн и для всех уровней сразу. Поэтому файл раскладки с `[patrol@...]` записывают в секцию `[gw_patrol_files]` DLTX-патчем в своём `configs\mod_system_<id>.ltx`, не трогая файл базы. Каждый ключ — список файлов от `$game_config$` через запятую:

```ini
; gamedata\configs\mod_system_my_mode.ltx (патч DLTX)
![gw_patrol_files]
; ключ - любой, по соглашению id режима; значение - файл раскладки (список через запятую)
my_mode = plugins\my_mode\layout.ltx
```

- Файл читается всегда, пока аддон включён, а не только в игре режима: `rules.layout` отвечает за точки, зоны, маршруты и декор, а патрули — только эта секция.
- В логе: `* [GW] patrol paths: N path(s) of [plugins\my_mode\layout.ltx]`; нет файла — `! [GW] patrol paths: no file [...]`.
- Имя пути, уже занятое путём спавна или другим файлом, отклоняется: `! [GW] patrol path [<имя>] of <файл>: the name is taken by ...`. Пути всех раскладок лежат в одном хранилище — давайте им уникальные имена (редактор требует префикс `<id раскладки>_`).
- `addons.layout_patrol(id, name)` вернёт имя, только если движок путь знает (`level.patrol_path_exists`). Нет — файл не записан в `[gw_patrol_files]` или путь отклонён.
- Проверка черновика без перезапуска игры: `addons.layout_load_text(text, name, {patrols = true})` сразу отдаёт пути движку (`level.patrol_paths_load`, рантайм-пути), но только если раскладка принята (отказ `"exists"` чужие пути не заменяет). Черновик с `opts.id` не заменяет пути, уже отданные движку другой раскладкой (предупреждение в логе). `addons.layout_unload` снимает отданные пути (`level.patrol_path_remove`), пути спавна не трогает.
- Имена путей — строчные: движок переводит имя секции в нижний регистр (`Guard_A` зарегистрируется как `guard_a`; редактор допускает только `a-z 0-9 _`).
- Точка без `level_vertex_id` получает вершину AI-сетки своей вершины игрового графа: оффлайн-ALife на незагруженном уровне берёт её как есть, на загруженном точка пересчитывается по позиции. Повторная связь (`p1(1), p1(1)`) пропускается.

### Декор

Запись `[decor@<уровень>]` — предмет на уровне (стол, ящик, настил). Декор — **временные экземпляры** класса `GWLYDCR`, в сейв они не идут (`can_save() == false`): файл — единственный источник правды, правка файла видна и в старых сейвах. Экземпляр создаётся, пока актор ближе `stream_radius` к записи, и убирается дальше `stream_radius + stream_hysteresis`; смена уровня убирает всё. Экземпляр, попавший из сейва в игру, база снимет (предупреждение `streamer: N decor instance(s) came from the save and were released`).

- `<секция>` — секция из `system.ltx`. Для ящика с моделью — `gw_layout_decor` (часть уровня: по нему ходят, его не сдвинуть), для низкого декора, сквозь который проходят НПС, — `gw_layout_decor_walkable`. Секция другого класса (не `GWLYDCR`: типы `gwd_base_building`, `physic_object`) как есть **не** создаётся — её стример или `can_save` забрали бы экземпляр; база берёт её `visual` (или `visual = ...` записи) и ставит модель на `gw_layout_decor`. Нет модели — запись спит (`no_visual`). Секции аддона — его id в `requires`. Нет секции — запись спит (`unknown_section`).
- `x, y, z` — положение; `h, p, b` — курс, наклон и крен в радианах (по умолчанию `0`).
- `visual = <модель>` — своя модель вместо модели секции; `lift = <метры>` — поднять над точкой. Прочие `ключ = значение` попадают в `opts` записи; элемент без `=` — предупреждение.
- Запись «спит» (не создаётся), если под ней нет пола ближе `floor_check` метров (`no_floor`), нет секции (`unknown_section`), у секции чужого класса нет модели (`no_visual`), или `create` не удался (`create_failed`). Причины пишутся одним предупреждением на уровень: `streamer: N decor record(s) of <уровень> sleep: no_floor 2`.
- Свободных ALife id меньше `min_free_ids` — декор не создаётся, предупреждение `streamer: too few free ALife ids`.

Настройки стримера — секция `[gw_layout_settings]` файла `gamedata\configs\misc\gw_level_layout.ltx`:

| Ключ | По умолчанию | Смысл |
|---|---|---|
| `stream_radius` | `120` | м: экземпляр создаётся ближе этого |
| `stream_hysteresis` | `30` | м: убирается дальше `stream_radius + stream_hysteresis` |
| `spawn_per_tick` | `8` | сколько создать за тик (тик — 250 мс) |
| `spawn_first_tick` | `64` | сколько создать на первом тике уровня |
| `release_per_tick` | `16` | сколько убрать за тик |
| `min_free_ids` | `1500` | меньше свободных ALife id — декор не создаётся |
| `floor_check` | `4` | м: нет пола в этих пределах — запись спит (`0` — не проверять) |
| `bound_interval` | `300` | мс: как часто проверяются контуры и зоны (кто вошёл и вышел); только пока на события контуров или зон кто-то подписан |
| `use_interval` | `100` | мс: как часто ищется используемая точка под прицелом; только пока на `layout_point_on_use` кто-то подписан |

### Функции

`id` — id раскладки из `[layout]`; `level_name` по умолчанию — загруженный уровень.

| Функция | Что делает и что возвращает |
|---|---|
| `addons.layout_load(file[, opts])` | загружает раскладку из файла (путь от `$game_config$`). Возвращает `id` или `nil, причина`: `"no_file"`, `"no_id"`, `"format"`, `"exists"` (раскладка с таким `id` уже загружена из другого файла; тот же файл повторно просто вернёт `id`). `opts`: `decor = false` — без декора; `smarts = false` — не создавать смарты раскладки; `on_decor = function(obj, {layout, key, sec, level})` — зовётся, когда экземпляр декора вышел в онлайн; `replace = true` — заменить загруженную с тем же `id` (она сохраняет своё место в порядке загрузки: от него зависят приоритет фокуса точек и порядок `layout_bounds_at`); `owner` — владелец, приоритетнее всего остального. Без `owner` владелец — вызывающий аддон, и вне `on_load` тоже; `addon_reload` и выключение аддона снимают его раскладки. Таблицу `opts` база не меняет (работает с копией) |
| `addons.layout_load_text(text, name[, opts])` | то же из ltx-текста (черновик редактора); `name` — только для лога. Причины: ещё `"no_text"`. `opts.patrols = true` — сразу отдать пути движку (`level.patrol_paths_load`) после того, как раскладка принята; `opts.smarts = false` — не создавать смарты; `opts.id` — загрузить под этим id вместо `[layout] id` (так редактор показывает черновик рядом с раскладкой режима). Черновик с `opts.id` смарты не создаёт, даже если `smarts` не задан. Повторная загрузка под тем же `id`: тот же `name` и тот же текст — ничего не делает (вернёт `id`, пути движку не перезаписываются); другой текст или другой `name` без `replace = true` — `nil, "exists"`; с `replace = true` раскладка заменяется на месте. Текст проверяется до разбора (`utils.ltx_text_precheck`): ошибка структуры — заголовок секции без `]`, секция дважды, родитель не объявлен выше, `#include` — даёт `nil, "format"` и предупреждение `text:<name> is refused - line N: ...` с номером строки |
| `addons.layout_unload(id)` | выгрузить; `true` или `false`, если такой нет. Снимает маршруты, определённые из текстовой раскладки, экземпляры декора и рантайм-пути, которые эта раскладка реально отдала движку через `opts.patrols` (только если путь всё ещё рантайм и его не добавила другая загруженная раскладка) |
| `addons.layouts()` | список `{id, source, file, owner, levels, decor, title}` загруженных раскладок в порядке загрузки |
| `addons.layout_levels(id)` | список уровней раскладки |
| `addons.layout_point(id, name[, level_name])` | точка или `nil`: `{name, level, x, y, z, h, tags, tag_list, position, vertex, game_vertex}`. `tags` — множество `{тег = true}`, `tag_list` — массив, `position` — `vector`. `vertex` (вершина AI-сетки) — только для загруженного уровня; `game_vertex` — вершина игрового графа (для чужого уровня — ближайшая, нужна ALife) |
| `addons.layout_points(id[, level_name[, tag]])` | массив таких точек, при `tag` — только с этим тегом |
| `addons.layout_area(id, name[, level_name])`, `addons.layout_areas(id[, level_name[, tag]])` | то же для зон, плюс поле `radius` |
| `addons.layout_route(id, name[, level_name])` | `id маршрута, props` для `addons.route_follow`; или `nil, причина`: `"unknown"` (нет такого), `"other_level"` (маршрут не загруженного уровня: точки проверяются на AI-сетке загруженного), `"no_points"`. `props` — таблица из `.props` |
| `addons.layout_routes(id[, level_name])` | имена маршрутов |
| `addons.layout_patrol(id, name)` | имя патрульного пути (как его знает движок), если он есть в раскладке **и** его знает движок; иначе `nil`. `name` — как в `patrols =` или имя движка |
| `addons.layout_patrols(id[, level_name])` | имена патрулей из раскладки так, как их знает движок (без проверки движком): имя секции в нижнем регистре или ключ `name` |
| `addons.layout_smarts(id[, level_name])` | копии записей смартов раскладки. Поля: `key` (имя из файла), `name` (постоянное имя ALife `gwls_<layout>_<level>_<key>`), `layout`, `level`, `x`, `y`, `z`, `lvid`, `gvid`, `type`, `title`, `owner`, `radius`, `max_population`, `jobs`, `services`, а после создания — `id`. Таблицу можно читать, но её правка не меняет смарт |
| `addons.layout_smart(id, name[, level_name])` | запись одного смарта по имени из файла (`[smart@...@<name>]`) или `nil` |
| `addons.layout_smart_object(id, name[, level_name])` | серверный объект смарта, если он уже создан и принадлежит этой записи; иначе `nil` |
| `addons.layout_decor(id[, level_name])` | копии записей декора `{key, sec, x, y, z, h, p, b, visual, lift, opts, id, sleep}`; `id` — id экземпляра, пока он создан, `sleep` — причина сна |
| `addons.layout_decor_object(id, key)` | игровой объект записи `key` загруженного уровня, пока экземпляр в онлайне; иначе `nil` |
| `addons.layout_decor_enable(id, on)` | включить или выключить показ декора раскладки; `false`, если раскладки нет |
| `addons.layout_bound(id, name[, level_name])`, `addons.layout_bounds(id[, level_name[, tag]])` | контур `{name, level, bottom, top, tags, tag_list, points = {{x, y, z}, ...}, center, radius}` или `nil` / список контуров (при `tag` — только с этим тегом). `tags` — множество `{тег = true}`, `tag_list` — массив, `center` — `vector` (центр, высота — средняя по точкам), `radius` — радиус круга вокруг контура, если смотреть сверху. Это копия: правка таблицы контур не меняет («[Контуры](#контуры-bound)») |
| `addons.layout_inside(id, name, what[, level_name])` | `true`, если точка / объект / id объекта внутри контура (по плану и по высоте); `what` — `vector`, `{x, y, z}`, игровой объект или id онлайн-объекта. Нет контура или объекта — `false` |
| `addons.layout_bounds_at(what[, level_name])` | `{{layout = <id раскладки>, name = <имя контура>}, ...}` — все контуры всех загруженных раскладок, в которых лежит точка |
| `addons.layout_bound_objects(id, name)` | `{id, ...}` — живые существа (актор, сталкеры, мутанты) внутри контура сейчас; только загруженный уровень, остальные в офлайне. Актор — id `0` |
| `addons.layout_in_area(id, name, what[, level_name])`, `addons.layout_area_objects(id, name)` | `bool` / `{id, ...}` — внутри ли зоны, кто внутри сейчас (подробнее — «[Зоны: вход и выход](#зоны-вход-и-выход)») |
| `addons.layout_point_use(id, name, opts \| false \| nil[, level_name])` | `bool`: включить, выключить или вернуть «используемость» точки во время игры («[Используемые точки](#используемые-точки-use-и-объект-на-точке-prop)») |
| `addons.layout_point_prop(id, name, what \| false \| nil[, {level, h, lift}])`, `addons.layout_point_prop_object(id, name)` | `bool` / объект или `nil`: поставить или заменить (`what`), убрать (`false`) объект на точке во время игры или вернуть как в файле (`nil`) |

Раскладка живёт до конца Lua-состояния (загрузка сохранения, новая игра): режим с `rules.layout` получает её заново на каждом уровне, раскладку, загруженную вручную, загрузите снова в `on_game_start`/`actor_on_first_update` и снимите в `on_unload` (`addons.layout_unload`). `addon_reload <id>` и выключение аддона снимают его раскладки сами (по владельцу и по окружению `on_decor`).

### Смарты раскладки (`smart`)

Смарт раскладки — обычный ALife smart terrain класса `SMRTTRRN`, созданный базой из файла раскладки. Он нужен, когда режиму или аддону нужен постоянный лагерь, база, точка ресурса или логово без правки `all.spawn`. База создаёт его через `alife():create_smart("gw_layout_smart", vector, lvid, gvid, name)`, где `name` уже постоянный: `gwls_<layout>_<level>_<имя>`. Этот экспорт движка только добавляет создание смарта с заданным именем; существующие перегрузки `alife():create` и Plugin API ABI не менялись.

Имя смарта в файле (`[smart@l01_escape@camp]`) должно быть уникальным внутри уровня и состоять из строчной латиницы, цифр и `_`. Позиция, `level_vertex_id` и `game_vertex_id` обязательны: если вершины невалидны, не относятся к уровню смарта или на загруженном уровне не совпадают с позицией, запись пропускается с предупреждением `[layout smarts] ... invalid AI/game vertex or another location pack; skipped`.

Если два сочетания имён дают одно и то же постоянное имя, загрузка второй раскладки возвращает `nil, "smart_collision"`. Пока хотя бы один аддон из `requires` недоступен, смарты этой раскладки пропускаются и в «Базах», и в симуляции.

Поля `[smart@...]`:

| Ключ | Смысл |
|---|---|
| `position` | `x, y, z`, точка смарта |
| `level_vertex_id`, `game_vertex_id` | вершины AI-сетки и игрового графа. `game_vertex_id` задаёт уровень и расстояния симуляции |
| `type` | `resource`, `base`, `camp`, `point`, `lair` или `territory`; по умолчанию `territory` |
| `title` | id локализации или авторское имя. Для карты и названия смарта база переводит строку через `game.translate_string`; пусто — имя из файла |
| `owner` | группировка-владелец; пусто — без владельца. Значение `"none"` и `"monster"` не ставит владельца |
| `radius` | радиус прибытия отряда, м; неверное или неположительное значение заменяется на `30` |
| `max_population` | лимит населения смарта, целое число от `0` до `65534`. Для некорректного значения игра использует `10` |
| `jobs` | список имён секций `[job@<уровень>@<смарт>@<имя>]` |
| `services` | список ролей секций `[service@<уровень>@<смарт>@<роль>]` |

Работа ссылается на путь через `path` и при необходимости на путь взгляда через `look`. Оставьте `priority` пустым для автоматического приоритета. Значение `0` явно задаёт нулевой приоритет. Секция `[job@<уровень>@<смарт>@<имя>.params]` задаёт дополнительные параметры схемы. Нормальные условия работы сохраняются, например сон доступен ночью. Укажите один из следующих `kind`.

| Работа | Что требуется |
| --- | --- |
| `generic_point`, `mob_home` | Центр смарта |
| `campfire_point` | В `point` можно указать имя точки раскладки для места НПС. Угол `h` задаёт направление взгляда. Если точка не задана или занята, НПС выбирает место у привязанного к смарту костра или ищет укрытие. Работа не создаёт костёр. |
| `walker`, `patrol`, `surge`, `collector`, `sleep` | Патрульный путь. Для `sleep` допустимы одна или две точки |
| `guard`, `follower` | Для каждой работы `follower` укажите тот же путь, что и у одной работы `guard`. Два поста `guard` на этом пути делают выбор неоднозначным. |
| `camper`, `sniper` | Путь. Путь взгляда должен отличаться от основного |
| `animpoint`, `animpoint_surge` | Имя существующего smart cover в `cover` |
| `beh`, `beh_surge`, `beh_trader` | Имя точки раскладки в `point`. Работа `beh_trader` отвечает за продажу вещей НПС |
| `heli_move`, `heli_hide`, `heli_move_point` | Патрульный путь |
| `custom` | Файл `logic` и секция `section` с `active`. По умолчанию имена путей абсолютные. Поддержаны `prefix_name`, `prior`, `suitable`, `monster_job`, `heli_job`. Идентификатор работы определяется по схеме, его можно задать зарегистрированным `job_type_id` в параметрах |

Службы создают отряды. В `services` перечислите роли `mechanic`, `trader`, `barmen`, `medik`, `explorer` или `unik`, каждую не больше одного раза. Секция `[service@<уровень>@<смарт>@<роль>]` может задать явную секцию отряда `section` класса `ON_OFF_S`. Отряд должен содержать `npc` или `npc_random`. Если поле `section` пустое, игра ищет `<фракция>_sim_squad_<роль>`. Для спавна игра сначала проверяет `faction` службы, затем фракцию явно указанного отряда и наконец владельца смарта. Если фракция неизвестна, служба ждёт заселения. Поле `job` закрепляет работу за ролью. Закрепляйте работу только за одной службой. Если у работы заполнено поле `role`, оно должно совпадать с ролью службы.

Лидера фракции назначайте во вкладке «Базы». Секции `*_sim_squad_leader` недоступны для служб, включая `unik`. Смарт раскладки можно заселить отрядами, но его нельзя выбрать как место старта игрока. Движок размещает игрока по точкам `all.spawn` до создания смартов раскладки.

Поле `trade` задаёт путь от `configs` к файлу с секцией `[trader]`. Пустое поле или недоступный профиль оставляет штатную торговлю. Раскладка учитывает живые и упакованные отряды и при выгрузке удаляет только созданные ею службы.

Карта «Базы» получает дополнительные точки через `CUIFactionEditorMapWnd:AddExternalSmart(name, level, position, type, owner, title)` и возвращает идентификатор точки или `MAX_U32_TYPE_SIZE` при отказе. Метод `ClearExternalSmarts()` очищает их в текущем окне. В меню доступны установленные файлы и статическое правило режима `layout`. Функции режима в меню не вызываются.

```lua
local smart = addons.layout_smart("my_mode", "camp")
if smart then
  utils.debug("[my_addon] %s type=%s owner=%s", smart.name, smart.type, smart.owner)
end

local se = addons.layout_smart_object("my_mode", "camp")
if se then
  utils.debug("[my_addon] smart object id=%s", tostring(se.id))
end
```

Props симуляции для смарта раскладки даёт runtime provider `core.layout_smarts`: он берёт числовые ключи из `misc\simulation_objects_props.ltx` секции `default_<type>`, выставляет флаги типов (`base`, `camp`, `lair` и т. д.) и `max_population`, а затем применяет `misc\simulation_objects_props_custom.ltx` по постоянному имени смарта. Числовой снимок итоговых props публикуется в `data_bus` под ключом `simulation/props/<имя смарта>` как массив `{"key1", value1, "key2", value2, ...}`. Это же читает нативный код вроде `gw_eoc`; Plugin API ABI для этого не менялся.

Черновики и предпросмотр: `addons.layout_load_text(text, name, {id = "<draft>"})` не создаёт постоянные смарты. Для проверки файла без смартов передайте `opts.smarts = false` в `addons.layout_load` или `addons.layout_load_text`. Смарты удаляются только для своей раскладки, безопасным тиковым снятием через `smart_terrain.release_runtime_smart`, а не из колбэка регистрации.

### Контуры (`bound`)

**Контур** — замкнутая область на уровне: многоугольник по точкам с нижней и верхней границей (призма), ещё один вид объекта раскладки, как точка или зона. Аддон может спросить «кто сейчас внутри?» и подписаться на события шины «вошёл» и «вышел». База только **сообщает**: что делать с вошедшим или вышедшим (баф, урон, не пустить), решает аддон или плагин. НПС контур **не ограничивает**.

Формат — секция `[bound@<уровень>@<имя>]`, имя контура перечисляют в `bounds = имя1, имя2` секции `[level@<уровень>]`:

```ini
[level@l01_escape]
; контуры этого уровня; имена - строчная латиница, цифры и _
bounds = camp, arena

[bound@l01_escape@camp]
bottom = -30.0              ; нижняя граница, абсолютная высота y, м (необязательно)
top    = 10.0               ; верхняя граница, м (необязательно)
tags   = safe, start        ; теги, как у точек и зон: для выборки layout_bounds(id, level, tag)
auto_height = true          ; только для редактора: границы считаются по точкам; база не читает
p001 = -200.0, -20.1, -140.0   ; вершины многоугольника по порядку, x, y, z
p002 = -180.0, -20.3, -140.0
p003 = -181.0, -19.8, -160.0   ; последняя вершина сама соединяется с первой
```

- Точек минимум 3 (меньше — контур не загружается, предупреждение `the bound <имя> has N point(s), 3 or more are needed`) и не больше 128 (лишние отбрасываются, предупреждение `only the first 128 are taken`).
- **Внутри** — точка лежит в многоугольнике, если смотреть сверху (по `x` и `z`, правило чётности лучей), и при этом `bottom <= y <= top`. Вогнутый многоугольник тоже работает.
- Нет `bottom` или `top` — границы берутся по точкам: нижняя — самая низкая точка минус 5 м, верхняя — самая высокая плюс 10 м.
- `top` ниже `bottom` — база меняет их местами и пишет предупреждение `has top ... under bottom ... - swapped`.

Запросы к контурам — в таблице «Функции» выше: `addons.layout_bound`, `addons.layout_bounds`, `addons.layout_inside`, `addons.layout_bounds_at`, `addons.layout_bound_objects`.

#### События `layout_bound_on_enter` и `layout_bound_on_leave`

Схема обоих: `layout_bound_on_enter(layout_id, bound_name, object_id, level, reason)` и `layout_bound_on_leave(layout_id, bound_name, object_id, level, reason)`.

| Аргумент | Тип | Что |
|---|---|---|
| `layout_id` | `string` | id раскладки (`[layout] id` или `opts.id` при `layout_load_text`) |
| `bound_name` | `string` | имя контура |
| `object_id` | `number` | id объекта: актор — `0` (как `db.actor:id()`), сталкер или мутант |
| `level` | `string` | уровень контура (загруженный) |
| `reason` | `string` | причина, таблица ниже |

| Событие | `reason` | Когда |
|---|---|---|
| вход | `"move"` | пришёл внутрь |
| вход | `"online"` | появился в онлайне уже внутри (спавн, переход в онлайн) |
| вход | `"start"` | был внутри, когда началось слежение: вход на уровень, загрузка сохранения, загрузка раскладки или появление контура, первый подписчик |
| выход | `"move"` | вышел наружу |
| выход | `"offline"` | ушёл в офлайн или удалён, находясь внутри |
| выход | `"death"` | умер внутри (труп больше не считается) |
| выход | `"unload"` | контур пропал (раскладку выгрузили или заменили без него) или уровень выгружается |

Пример: аддон считает, кто сейчас в контуре `camp`, и снимает подписки при выгрузке:

```lua
local LAYOUT, BOUND = "my_mode", "camp"   -- id раскладки и имя контура из ltx

-- Вошёл в контур (игрок, сталкер или мутант)
local function on_enter(layout_id, bound_name, object_id, level_name, reason)
  if layout_id ~= LAYOUT or bound_name ~= BOUND then return end   -- чужие контуры не нужны
  -- object_id == 0 - игрок. reason == "start" приходит и после загрузки сейва:
  -- не выдавайте награду «за вход» на "start" без проверки, что она ещё не выдана.
  -- В логе: "[my_addon] enter camp: 0 (move)"
  utils.debug("[my_addon] enter %s: %s (%s)", bound_name, tostring(object_id), reason)
end

-- Вышел из контура. reason == "death" - умер внутри, "offline" - ушёл в офлайн
local function on_leave(layout_id, bound_name, object_id, level_name, reason)
  if layout_id ~= LAYOUT or bound_name ~= BOUND then return end
  utils.debug("[my_addon] leave %s: %s (%s)", bound_name, tostring(object_id), reason)
end

function on_game_start()
  -- Слежение включается, как только на одно из двух событий появился подписчик
  RegisterScriptCallback("layout_bound_on_enter", on_enter)
  RegisterScriptCallback("layout_bound_on_leave", on_leave)
end

function on_unload()
  -- Без подписчиков база перестаёт проверять контуры
  UnregisterScriptCallback("layout_bound_on_enter", on_enter)
  UnregisterScriptCallback("layout_bound_on_leave", on_leave)
end
```

В логе: `enter camp: 0 (start)` — игрок загрузил сохранение, стоя внутри; `leave camp: 1234 (death)` — НПС с id `1234` умер внутри.

Замечания:

- Следят только за **живыми существами** (актор, сталкеры, мутанты) в онлайне на **загруженном уровне**; контуры других уровней молчат.
- Проверка идёт раз в `bound_interval` мс (`[gw_layout_settings]`, по умолчанию `300`) и **только пока на одно из двух событий кто-то подписан**. Нет подписчиков — нет работы, состояние сбрасывается, а первый новый подписчик получает вход с `"start"` для всех, кто уже внутри. Подписчик, который подписался, когда другие уже подписаны, `"start"` для тех, кто уже внутри, **не получает**: текущее состояние берите через `addons.layout_bound_objects(id, name)`. Быстрый проход сквозь край между проверками может пройти незамеченным.
- После загрузки сохранения и при входе на уровень все, кто уже внутри, приходят заново с `reason = "start"`. В сейв ничего не пишется: «кто внутри» живёт в памяти.
- Раскладку заменили тем же id (редактор перезагружает черновик): события идут только по разнице. Контур исчез из новой раскладки — выход с `"unload"` на следующей проверке. Контур сдвинули, и существо оказалось снаружи — выход с `"move"`.
- `addons.layout_unload(id)` шлёт `layout_bound_on_leave` с `"unload"` для всех, кто был внутри, сразу, внутри того же вызова.
- Редактор `gwd_level_editor` загружает черновик под id `<id>__draft`, пока на вкладке «Проверка» включён переключатель «Декор черновика в мире»: события для него приходят с `layout_id = "<id>__draft"` (см. «Как сделать: раскладка уровня»). Если загружена и раскладка режима с тем же id, её контуры тоже отслеживаются: каждый вход и выход приходит дважды — с `layout_id = "<id>"` и с `layout_id = "<id>__draft"`.

### Зоны: вход и выход

Зона `[area@<уровень>]` (`<имя> = x, y, z, радиус [| теги]`) следится так же, как контур. **Внутри** — по плану (горизонтально) ближе `radius` к центру и по высоте от `y - 5` до `y + max(radius, 10)` м. Запросы: `addons.layout_in_area(id, name, what[, level_name])` → `bool` (`what` — как у `layout_inside`) и `addons.layout_area_objects(id, name)` → `{id, ...}` — живые существа внутри сейчас (актор — `0`).

События шины: `layout_area_on_enter(layout, area, object_id, level, reason)` и `layout_area_on_leave(layout, area, object_id, level, reason)`. Аргументы и `reason` — как у контуров (`move`, `online`, `start` на входе; `move`, `offline`, `death`, `unload` на выходе). Интервал проверки — тот же `bound_interval`; проверка идёт, пока подписан хоть кто-то на события контуров **или** зон, правила про `"start"` и выгрузку те же.

```lua
-- Игрок вошёл в зону safe_zone раскладки my_mode
local function on_area_enter(layout, area, object_id, level_name, reason)
  if layout ~= "my_mode" or area ~= "safe_zone" or object_id ~= 0 then return end
  utils.debug("[my_addon] player entered %s (%s)", area, reason)   -- в логе: "player entered safe_zone (move)"
end

function on_game_start()
  RegisterScriptCallback("layout_area_on_enter", on_area_enter)
end

function on_unload()
  UnregisterScriptCallback("layout_area_on_enter", on_area_enter)   -- без подписчиков слежение выключается
end
```

### Используемые точки (`use`) и объект на точке (`prop`)

Точка может стать «используемой»: игрок наводит прицел на неё и жмёт «Использовать». База **только сообщает** событиями; что делает использование — решает аддон. Опции точки пишутся в хвосте записи после `|`, вместе с тегами:

```ini
[point@l01_escape]
; имя = x, y, z, h | теги, опции
; use       - строка локализации подсказки (или 1 - стандартная "Использовать"); без use точка не используемая
; use_radius- радиус использования, м (по умолчанию 2)
; prop      - секция или модель, которую база ставит на точку (запись декора prop:<имя>)
; любые другие ключ=значение попадают в opts точки (addons.layout_point(...).opts)
lever_1 = -200.0, -20.1, -140.0, 0 | gate, use = st_my_lever_tip, use_radius = 1.5, prop = dynamics\box\box_wood_01, door = gate_a
```

- **Подсказка.** Пока луч камеры проходит не дальше 0.7 м от точки (приподнятой на 0.5 м), а актор в `use_radius`, в центре экрана показывается `[<клавиша>] <текст>` (кастомный статик `gw_layout_use_hint`). Подсказку убирают окно, панель режима, стена между камерой и точкой и другой объект движка ближе на луче (НПС, предмет, декор); объект самой точки (`prop`) не мешает. Строка `st_gw_layout_use` — «Использовать» / «Use».
- **События.** `layout_point_on_focus(layout, point, focused, level)` — прицел пришёл на точку (`true`) или ушёл (`false`); `layout_point_on_use(layout, point, object_id, level)` — нажата клавиша использования (`object_id` — актор, `0`). Поиск точки идёт раз в `use_interval` мс (`[gw_layout_settings]`, по умолчанию `100`) и **только пока кто-то подписан на `layout_point_on_use`**: нет подписчика — нет подсказки.
- **`addons.layout_point_use(id, name, opts | false | nil[, level])`** → `bool`. Поверх файла во время игры: `opts = {tip = "строка", radius = м, enabled = bool}` (включает и точку без `use`), `false` — выключить, `nil` — вернуть как в файле. `false`, если нет раскладки или точки.
- **`addons.layout_point_prop(id, name, what | false | nil[, {level, h, lift}])`** → `bool`: поставить или заменить (`what` — секция или модель), убрать (`false`) объект на точке или вернуть объект из файла (`nil`). Что аддон поставил через `layout_point_use` / `layout_point_prop`, при его `addon_reload` или выключении возвращается к файлу. `addons.layout_point_prop_object(id, name)` → игровой объект, пока экземпляр в онлайне, иначе `nil`.
- Правки `layout_point_use` и `layout_point_prop` **нигде не сохраняются** и живут до выгрузки раскладки или конца Lua-состояния (загрузка сохранения): после загрузки ставьте заново.
- Объекты точек (`prop`) учитываются в `requires` раскладки, как обычный декор. В редакторе `gwd_level_editor` — поля «Использование» (`use`), «Радиус использования» (`use_radius`, только в окне ImGui), «Объект» (`prop`); используемая точка рисуется кольцом своего радиуса; проверки «Нет перевода у подсказки» и «Нет секции или модели объекта».

Пример: рычаг меняет подсказку и объект при каждом использовании.

```lua
local LAYOUT, POINT = "my_mode", "lever_1"
local pulled = false

local function on_use(layout, point, object_id, level_name)
  if layout ~= LAYOUT or point ~= POINT then return end
  pulled = not pulled
  -- Другая подсказка и другой объект; в файл ничего не пишется
  addons.layout_point_use(layout, point, {tip = pulled and "st_my_lever_off" or "st_my_lever_on"})
  addons.layout_point_prop(layout, point, pulled and "dynamics\\box\\box_metall_01" or nil) -- nil: вернуть объект из файла
  utils.debug("[my_addon] lever %s", pulled and "pulled" or "released")
end

function on_game_start()
  RegisterScriptCallback("layout_point_on_use", on_use)
end

function on_unload()
  UnregisterScriptCallback("layout_point_on_use", on_use)
end
```

## Музыка главного меню

```lua
addons.register_menu_track{
  -- путь в $game_sounds$ без .ogg (gamedata\sounds\music\my_addon\theme.ogg)
  file     = "music\\my_addon\\theme",
  -- id строки или текст названия под кнопкой музыки
  title    = "st_my_addon_theme",
  -- размер файла в байтах: проверка, что файл тот самый
  size     = 3829,
  -- Adler-32 всего файла
  adler    = 2834429967,
  -- длина в мс; без неё берётся длина звука
  duration = 95000
}
```

- Треки аддонов идут после треков базы; плейлист перечитывается при каждом старте музыки меню.
- Без `size` или `adler` — предупреждение `not fully checked`, трек играет.
- Файл должен лежать россыпью: трек из архива `.db` отклоняется (`file missing or unreadable`).
- Отказ: нет `file`, повтор, совпадает с треком базы, поля не числа.
- `addon_reload` снимает трек и тогда, когда его зарегистрировали без `opts.owner` вне `on_load` (владелец `unknown`): трек узнаётся по модулю аддона, из которого вызвали `register_menu_track`. Исключение — хвостовой вызов `return addons.register_menu_track{...}`: модуль вызывающего не виден, такой трек без владельца остаётся до конца Lua-состояния. Повторная регистрация после перезагрузки проходит.

## Вкладки редактора фракций

Аддон добавляет в редактор фракций (главное меню → «Редактор фракций») свою вкладку: кнопка встаёт в ряд вкладок после базовых, содержимое — в общую область прокрутки. Пошаговый пример — "[Рецепт 5. Своя вкладка в редакторе фракций](../recipes/#рецепт-5-своя-вкладка-в-редакторе-фракций)".

```lua
function on_load(ctx)
  addons.register_faction_editor_tab{
    id             = "my_addon",           -- обязательно: буквы, цифры, "_", до 48 символов; не id базовой вкладки
    caption        = "st_my_addon_fe_tab", -- id строки текста кнопки; по умолчанию id
    order          = 100,                  -- место среди вкладок аддонов, слева направо; по умолчанию 10000
    scroll_height  = 600,                  -- высота области прокрутки: 16 .. 10000 (по умолчанию 600)
    shows_factions = true,                 -- false - список фракций слева скрыт, пока вкладка открыта (как у «Общие»)
    build   = function(ctx) end,           -- обязательно: один раз при сборке окна создать контролы
    refresh = function(ctx, faction) end,  -- вкладку показали или сменилась выбранная фракция
    save    = function(ctx) end,           -- «Сохранить», если вкладка звала ctx.mark_edited()
    discard = function(ctx) end,           -- редактор закрыли без сохранения

    -- необязательно: действия редактора над фракциями, чтобы данные вкладки шли за фракциями
    on_faction_created = function(ctx, faction) end,        -- «Создать»: свободный слот стал новой фракцией
    on_faction_copied  = function(ctx, from, to) end,       -- «Копировать»: слот to - копия from
    on_faction_deleted = function(ctx, faction, freed) end, -- «Удалить»: freed - слот стёрт и свободен
    on_faction_reset   = function(ctx, faction) end,        -- «Сбросить» выбранную фракцию
    on_reset_all       = function(ctx) end                  -- «Сбросить всё»
  }
end
```

| Поле `def` | По умолчанию | Смысл |
|---|---|---|
| `id` | — (обязательно) | id вкладки: буквы, цифры, `_`, не длиннее 48 символов (id входит в имена окон `ctx.on`). Не `general`, `armament`, `visuals`, `bases`, `relations`, `events`, `common`. Повтор — отказ |
| `caption` | `id` | id строки текста кнопки (кнопка шириной 68 px, как у базовых: подпись короткая) |
| `order` | `10000` | порядок кнопок аддонов слева направо; базовые вкладки всегда раньше |
| `build(ctx)` | — (обязательно) | один раз, когда окно редактора строится (первое открытие, после сохранения, смены разрешения или языка) |
| `refresh(ctx, faction)` | — | при каждом показе вкладки и при смене выбранной фракции, пока вкладка открыта (выбор в списке, «Создать», «Копировать», «Удалить», «Случайно», сброс). Может прийти несколько раз подряд — делайте его идемпотентным |
| `save(ctx)` | — | по кнопке «Сохранить», только если вкладка с прошлого сохранения звала `ctx.mark_edited()`. Правка только на вкладке аддона конфиг редактора не переписывает |
| `discard(ctx)` | — | редактор закрыли «Отменой» или Esc без сохранения (после подтверждения, если были правки) — сбросьте несохранённое |
| `on_faction_created(ctx, faction)` | — | «Создать фракцию»: свободный слот `faction_N` стал новой фракцией. Только в редакторе — на диск попадёт по «Сохранить», «Отмена» отбрасывает. Задайте вкладке значения новой фракции (а не то, что мог оставить прежний слот) и зовите `ctx.mark_edited()` |
| `on_faction_copied(ctx, from, to)` | — | «Копировать фракцию»: слот `to` стал копией `from`. Тоже только в редакторе, до «Сохранить» |
| `on_faction_deleted(ctx, faction, freed)` | — | «Удалить фракцию». `freed = true` — слот пользователя стёрт и освобождён, редактор **уже записал** это на диск (выход без сохранения удаление не отменяет): удалите данные вкладки для слота сразу, иначе их получит следующая фракция в этом слоте. `freed = false` — базовая фракция только выключена, галочка в списке вернёт её как была: данные оставьте |
| `on_faction_reset(ctx, faction)` | — | «Сбросить» выбранную фракцию: её настройки вернулись к умолчанию, редактор уже записал это на диск — сбросьте и сохраните данные вкладки для неё |
| `on_reset_all(ctx)` | — | «Сбросить всё»: все фракции вернулись к умолчанию, редактор уже записал это на диск — сбросьте и сохраните все данные вкладки |
| `scroll_height` | `600` | высота области прокрутки и контейнера вкладки, px: число от 16 до 10000 |
| `shows_factions` | `true` | `false` — скрыть список фракций, пока вкладка открыта |

`opts.owner` (или `def.owner`) — владелец, по общему правилу.

`ctx` — одна таблица на вкладку и окно редактора, её получают все функции:

| Поле | Что это |
|---|---|
| `ctx.id`, `ctx.owner` | id вкладки, владелец регистрации |
| `ctx.parent` | контейнер вкладки в области прокрутки (`CUIStatic`, `ctx.width` × `ctx.height`, от 0, 0). Сюда кладите контролы: он показывается и прячется вместе с вкладкой |
| `ctx.xml` | свой `CScriptXmlInit`, ещё не разобранный: `ctx.xml:ParseFile("my_addon_fe.xml")` — шаблоны аддона |
| `ctx.editor_xml` | `CScriptXmlInit` редактора (`ui_mm_faction_editor.xml`): только `Init*` его шаблонов (`"main_dialog:btn_tab"`, `"main_dialog:faction_name_input"` ...). `ParseFile` на нём ломает редактор |
| `ctx.add(name, ctrl)` | запомнить контрол в группе вкладки (возвращает `ctrl`); контрол вне `ctx.parent` (например на `ctx.dialog`) после этого тоже прячется вместе с вкладкой. Как у вкладок базы, каждый контрол группы получает `Show(true)` при каждом показе вкладки: нарочно скрытый контрол прячьте снова в `refresh` (он приходит сразу после) |
| `ctx.get(name)` | контрол, отданный `ctx.add` |
| `ctx.on(name, ctrl, event, fn)` | зарегистрировать `ctrl` в окне под именем `gw_fe_<id>_<name>` и повесить колбэк `fn(ctx)` на `ui_events.<event>`; `fn` вызывается защищённо. Второе событие того же контрола — `ctrl = nil`. Возвращает имя окна. `nil` и предупреждение в логе — нет события или функции либо имя окна уже занято: другой вкладкой (имена склеиваются: вкладка `a` + имя `b_c` и вкладка `a_b` + имя `c` дают одно и то же `gw_fe_a_b_c`, первая его сохраняет) или стрелками листания редактора (`gw_fe_tab_pager_prev`, `gw_fe_tab_pager_next`) |
| `ctx.faction()` | секция выбранной фракции (`"stalker"`, `"faction_3"` ...) |
| `ctx.faction_name([faction])` | имя фракции, как его сейчас показывает редактор (с несохранёнными правками) |
| `ctx.is_user_faction([faction])` | `true` — пользовательская фракция `faction_1` … `faction_10` |
| `ctx.is_faction_created([faction])` | фракция сейчас есть в редакторе (слот создан, базовая не удалена) |
| `ctx.is_active()` | вкладка сейчас открыта |
| `ctx.mark_edited()` | данные вкладки изменились: «Сохранить» позовёт `save`, «Отмена» спросит подтверждение |
| `ctx.is_edited()` | `mark_edited` был после последнего удачного `save` / `discard` |
| `ctx.data` | таблица для состояния аддона в этом окне |
| `ctx.wnd`, `ctx.dialog` | окно редактора (`Register` / `AddCallback`, если не хватает `ctx.on`) и его панель |

- **Кнопки.** Кнопки аддонов встают в свободную часть ряда вкладок (сейчас — между «События» и «Общие»), туда влезают две. Если вкладок больше, справа от кнопок появляются стрелки с номером страницы `n/m` над ними; они листают по кругу, открытая вкладка остаётся открытой. Раскладка одна для 4:3 и 16:9.
- **Защищённые вызовы.** `build`, `refresh`, `save`, `discard`, `on_faction_*`, `on_reset_all` и колбэки `ctx.on` с владельцем не `core` идут через защищённый вызов движка: ошибка — `! [addon:<id>] faction editor tab '<id>' <функция> (...) failed:` со стеком, редактор работает дальше. Упал `build` — вкладки нет в этом окне (её контролы спрятаны, кнопки нет, предупреждение `[faction_editor] tab '<id>' of [<владелец>]: build failed`). Упал `save` — вкладка остаётся изменённой: «Отмена» спросит подтверждение, следующее «Сохранить» позовёт `save` снова.
- **Когда видна.** Окно редактора строится при первом открытии и хранится между открытиями. Вкладки из `on_load` видны сразу. Регистрация позже (`on_game_start`, колбэк) и снятие консолью `addon_reload <id>` меняют версию реестра — окно перестроится при следующем открытии.
- **Данные.** Где хранить данные вкладки, решает аддон: `axr_main.config` (`axr_options.ltx`, своя секция), свой ltx или сейв. Редактор сам за аддон ничего не пишет.
- **Действия над фракциями.** «Создать», «Копировать», «Удалить», «Сбросить» и «Сбросить всё» зовут `on_faction_*` / `on_reset_all` у каждой собранной вкладки аддона (открыта она или нет) до того, как редактор покажет результат; открытой вкладке потом приходит `refresh`. Без этих колбэков данные вкладки за фракциями не идут: удалённый слот оставит их новой фракции в том же слоте, сбросы вкладку не сбросят. «Случайно» колбэка не имеет — после него приходит `refresh`.
- **Не покрыто.** Кнопки «Сохранить» и «Отмена» общие для всех вкладок. Окно настроек и ПДА здесь ни при чём: у них свои реестры.
- Отказ (`false` и предупреждение): нет `id`, недопустимые символы, `id` длиннее 48 символов, id базовой вкладки, повтор, нет `build`, `refresh` / `save` / `discard` / `on_faction_*` / `on_reset_all` не функции, `caption` не строка, `scroll_height` не число от 16 до 10000 (в том числе NaN и бесконечность), `shows_factions` не `boolean`.

Образец — `GlobalWar\addons\tests\test_fe_tab` (галочка и строка на фракцию в `axr_options.ltx`, все колбэки действий над фракциями с записью в лог, вкладка с намеренной ошибкой и пустые вкладки для проверки листания — режимы в `configs\test_fe_tab\settings.ltx`).

## Панели окна «Оформление»

Выбор вариантов оформления (слоты `ui.*`, `audio.*`, `world.*` и слоты аддонов) — в настройках, раздел «Оформление» (см. "[Слоты](../slots/#выбор-провайдера)"). У каждой строки слота есть кнопка «Подробнее» — **окно подробностей** варианта: название, описание и превью по полям `[slot.<слот>]`. Панель позволяет аддону показать на месте превью и описания свои контролы: подробности о провайдере, его настройки, превью побогаче. Название, строка «аддон и версия» и пометки слота остаются. Провайдер без панели выглядит стандартно.

Панель можно дать двумя способами:

- **`[slot.<слот>] panel = <модуль>`** в `addon.ltx` — основной способ для провайдера. Модуль лежит в общем `gamedata\scripts\` аддона, поэтому его видно и тогда, когда провайдер не выбран. При первом открытии окна в Lua-состоянии окно для всех провайдеров слотов с выбором (выбранных и нет) загружает модули панелей и зовёт `<модуль>.appearance_panel(slot, provider)`. Функция возвращает `def` без `slot` и `provider`; окно регистрирует его само, владелец — провайдер.
  - **Код модуля выполняется при этой загрузке** — при первом открытии окна, и в главном меню, и в игре (окно открывается и из меню во время игры), в том числе у невыбранного провайдера. Держите на верхнем уровне только объявления функций и констант: без побочных эффектов, подписок и тяжёлой работы. Всё нужное панели делайте в `build` / `show`.
  - **Модуль должен быть своим.** Окно загружает модуль, только если файл `scripts\<модуль>.script` отдаёт слой самого аддона-провайдера (общий `gamedata\` или его набор) и не заменяет скрипт базы или другого аддона (движок: `addon_lua.module_owner`). Имя модуля базы или чужого аддона отклоняется строкой `! [addon:<id>] <слот>|<провайдер>: [slot.*] panel = <модуль> is not a module of the addon (...), it is not used`. То же правило у `[slot.<слот>] entry` (`on_slot_active` не вызывается). Валидатор каталога проверяет, что модуль панели лежит в общем `gamedata/scripts/` пакета (`slot_panel_missing`), а модуль `entry` — там или в наборе слота (`slot_entry_missing`).
  - **Имя модуля — в нижнем регистре** и с префиксом `<id>_` (`my_theme_panel`): файл находится без учёта регистра, но Lua-модуль называется так, как написано в `addon.ltx`, — `My_Panel` и `my_panel` дали бы два экземпляра одного файла. Нет модуля или функции `appearance_panel` либо она вернула не таблицу — предупреждение, провайдер показывается по полям. Ошибка в модуле — строка `! [addon:<id>] appearance panel module '<модуль>' (no panel) failed:`, провайдер тоже показывается по полям. Ключ читает движок (поле `provider.panel`); движок старше этого поля ключ не знает — панели из `panel` нет.
- **`addons.register_appearance_panel(def, opts)`** из `on_load`. `[lua] entry` аддона, который даёт провайдеров слотов, работает **только пока активен хотя бы один его провайдер**. Поэтому так регистрируют панель база (владелец `core`), аддон, объявивший свой слот и дающий одну панель всем его провайдерам (`provider = "*"`), и настройки уже выбранного провайдера.

**Кто может регистрировать панель.** Провайдер — для себя (`provider` = владелец; модуль `panel` регистрирует с владельцем-провайдером). Для провайдера другого аддона и для `"*"` (любой провайдер слота) — только база (`core`) и аддон, который объявил слот (`[slots_declare]`, `addons.slots()[slot].owner`); для чужого провайдера в любом слоте (`slot = nil`) — только база. Остальным — отказ с предупреждением `[<владелец>] may not register it`. Своя панель провайдера важнее: она заменяет регистрацию базы или владельца слота для той же пары (в логе с `-dbg` — `the own panel of the provider replaces the one of [...]`), а когда свою снимает `addon_reload`, заменённая возвращается.

```lua
-- my_theme_panel.script - в общем gamedata\scripts\ аддона my_theme
-- (НЕ в slots\<слот>\: набор провайдера смонтирован, только пока он
-- выбран, а панель нужна и до выбора).
-- addon.ltx:
--   [slot.my_ui_lib.theme]
--   name  = st_my_theme_name
--   panel = my_theme_panel

-- Настройка провайдера, которую показывает панель. Где её хранить,
-- решает аддон: здесь - своя секция axr_options.ltx
local function load_value()
  return axr_main.config:r_value("my_theme", "dark_frames", 1) == true
end

function appearance_panel(slot, provider)
  return {
    -- Один раз на окно, перед первым показом: создать контролы
    -- в ctx.parent (406x116 на месте превью и описания)
    build = function(ctx)
      -- свои шаблоны аддона (и my_theme_panel_16.xml для 16:9)
      ctx.xml:ParseFile("my_theme_panel.xml")
      ctx.xml:InitStatic("caption", ctx.parent)
      ctx.data.check = ctx.xml:InitCheck("dark_frames", ctx.parent)
      -- Колбэк регистрируется в окне под именем, уникальным для панели,
      -- и зовётся защищённо
      ctx.on("dark_frames", ctx.data.check, ui_events.BUTTON_CLICKED,
        function(c)
          -- кнопка «Применить» становится доступна
          c.mark_edited()
        end)
    end,
    -- При каждом показе этого провайдера (клик по нему, открытие окна):
    -- обновить контролы. Неприменённую правку не трогаем: игрок мог уйти
    -- на другой слот и вернуться
    show = function(ctx, slot, provider)
      if not ctx.is_edited() then
        ctx.data.check:SetCheck(load_value())
      end
    end,
    -- «Применить», если была ctx.mark_edited(). Зовётся ДО заявок на смену
    -- провайдеров: смена перезапускает Lua
    apply = function(ctx)
      axr_main.config:w_value("my_theme", "dark_frames",
        ctx.data.check:GetCheck())
      axr_main.config:save()
    end,
    -- Окно закрыли «Назад» с неприменённой правкой:
    -- вернуть контролы к сохранённому
    discard = function(ctx)
      ctx.data.check:SetCheck(load_value())
    end
  }
end
```

```lua
-- Аддон-библиотека my_ui_lib объявил слот my_ui_lib.theme и сам
-- провайдером не является: его on_load работает всегда.
-- Одна панель для всех провайдеров его слота - например, общий
-- предпросмотр темы.
function on_load(ctx)
  addons.register_appearance_panel{
    slot     = "my_ui_lib.theme",   -- id слота; nil - любой слот провайдера
    -- любой провайдер слота (только база и аддон, объявивший слот);
    -- по умолчанию - аддон-владелец (свой провайдер)
    provider = "*",
    build    = function(ctx) end,   -- обязательно
    show     = function(ctx, slot, provider)
      -- slot и provider - таблицы addons.slots():
      -- provider.id, provider.preview ...
    end,
    -- панель ушла: другой провайдер без неё или окно закрыто
    hide     = function(ctx) end
  }
end
```

| Поле `def` | По умолчанию | Смысл |
|---|---|---|
| `slot` | `nil` — любой слот | id слота. `"*"` не принимается: «любой слот» — это `nil` |
| `provider` | владелец | id провайдера (id его аддона, `core` — база) или `"*"` — любой провайдер слота (только вместе со `slot`). Чужой провайдер и `"*"` — только для базы и аддона, объявившего слот (см. выше) |
| `build(ctx)` | — (обязательно) | один раз на окно, перед первым показом панели |
| `show(ctx, slot, provider)` | — | при каждом показе провайдера с этой панелью: клик по провайдеру, открытие окна, после «Применить» |
| `hide(ctx)` | — | панель уходит: показан провайдер без неё (или с другой панелью), окно закрыто |
| `apply(ctx)` | — | «Применить», если панель звала `ctx.mark_edited()` после прошлого `apply` / `discard` |
| `discard(ctx)` | — | окно закрыто «Назад» / Esc с неприменёнными правками |

Какая панель у провайдера: сначала пара (`slot`, `provider`), потом (любой слот, `provider`), потом (`slot`, `"*"`). Вторая регистрация той же пары отклоняется, побеждает первая (аддон выше в порядке) — кроме своей панели провайдера: она заменяет регистрацию базы или владельца слота. Если `on_load` активного провайдера уже зарегистрировал панель для своей пары, модуль из `panel` окно не спрашивает; регистрация базы или владельца слота для этой пары модулю не мешает.

`ctx` — одна таблица на панель и окно:

| Поле | Что это |
|---|---|
| `ctx.owner`, `ctx.key` | владелец регистрации, ключ панели `"<слот или *>\|<провайдер или *>"` |
| `ctx.parent` | контейнер панели (`CUIStatic`, `ctx.width` × `ctx.height` = 406 × 116, на месте превью и описания). Сюда кладите контролы: он показывается и прячется вместе с панелью |
| `ctx.xml` | свой `CScriptXmlInit`, ещё не разобранный: `ctx.xml:ParseFile("my_panel.xml")`. Координаты — внутри контейнера; нужен и `my_panel_16.xml` (16:9), как у всех UI XML |
| `ctx.dialog_xml` | `CScriptXmlInit` окна (`ui_mm_appearance.xml`): только `Init*` его шаблонов, без `ParseFile` |
| `ctx.on(name, ctrl, event, fn)` | зарегистрировать `ctrl` в окне под уникальным для панели именем и повесить `fn(ctx)` на `ui_events.<event>` (защищённо). Второе событие того же контрола — `ctrl = nil`. Возвращает имя окна |
| `ctx.slot()`, `ctx.provider()` | слот и провайдер, которые панель показывает сейчас |
| `ctx.is_shown()` | панель сейчас видна |
| `ctx.can_change()` | главное меню без игры: провайдеров можно менять. Настройки панели «Применить» применяет и во время игры |
| `ctx.mark_edited()`, `ctx.is_edited()` | отметить правку («Применить» станет доступна и позовёт `apply`); была ли правка после прошлого `apply` / `discard` |
| `ctx.set_status(text, kind)` | строка состояния окна; `kind` — `info`, `ok`, `warn`, `error` |
| `ctx.preview_texture(provider)` | текстура превью провайдера (`[slot.*] preview`; нет файла — шум) |
| `ctx.data` | таблица для состояния аддона в этом окне |
| `ctx.wnd` | окно (`Register` / `AddCallback`, если не хватает `ctx.on`) |

- **Защищённые вызовы.** Функции панели, колбэки `ctx.on` и `appearance_panel` модуля с владельцем не `core` идут через защищённый вызов движка. Ошибка пишется как `! [addon:<id>] appearance panel '<ключ>' <функция> (...) failed:` со стеком, окно работает дальше. Упал `build` или `show` — панель скрыта в этом окне, провайдер показывается по полям, в логе `[appearance] panel '<ключ>' of [<владелец>]: build failed` (или `show failed`). Упал `apply` — правка остаётся (кнопка «Применить» доступна), строка состояния пишет «Не удалось применить настройки аддона для: …».
- **«Применить».** Кнопка доступна, когда выбран другой провайдер (в главном меню без игры) или у какой-нибудь панели есть правка. Сначала идут `apply` панелей, потом заявки на смену провайдеров. Если сменились только настройки панелей, строка состояния пишет «Настройки аддонов применены».
- **Когда видна.** Окно строится один раз на окно меню и хранится. Регистрация или снятие (`addon_reload <id>`) меняют версию реестра: окно соберёт панели заново при следующем открытии, предварительно отбросив неприменённые правки старых панелей так же, как «Назад»: видимой панели — `hide`, каждой панели с правкой — `discard(ctx)` (защищённо, даже если её аддон уже снят).
- **Данные.** Где хранить настройки, решает аддон (`axr_main.config`, свой ltx и т. п.). При смене провайдеров меню и Lua перезапускаются, состояние модуля пропадает.
- **Лаунчер.** Экран «Оформление» в лаунчере панелей не показывает: это Lua игры.
- Отказ (`false` и предупреждение): `def` не таблица, `slot` не строка или `"*"`, пустой `provider`, `provider = "*"` без `slot`, нет `build`, остальные поля-функции не функции, панель для чужого провайдера или `"*"` от аддона, который не объявлял слот (и для чужого провайдера с `slot = nil` от кого угодно, кроме базы), повтор пары (кроме своей панели провайдера поверх регистрации базы или владельца слота).

Образец — `GlobalWar\addons\tests\test_appearance_panel` (свой слот, панель с подписью и флажком через `panel` и через `on_load`, режимы ошибок в `configs\test_appearance_panel.ltx`).

## Условия, эффекты, схемы, бинды, классы

Запись аддона кладётся в ту же таблицу, которую читает база (`xr_conditions`, `xr_effects`, таблица схем, `axr_keybind`, фабрика объектов), поэтому код базы, который её читает, не меняется.

Правила для всех пяти:

- имя базы регистрацией не заменить — отказ с подсказкой: для замены нужен хук (`addons.hook("xr_conditions.<имя>", fn)`);
- одно имя у двух аддонов — побеждает **первая** регистрация (аддон выше в порядке), второй — отказ с именами обоих владельцев;
- у условий, эффектов, схем и биндов имя лучше начинать с `<id аддона>_`, иначе предупреждение (позже база может занять такое имя);
- записи, которые ждут загрузки модуля базы, получают состояние `pending` (вызов вернул `true`); при загрузке модуля они становятся `active` или `refused`.

```lua
function on_load(ctx)
  -- Условие логики: {=my_addon_is_rainy} / {!my_addon_is_rainy} в кондлистах.
  -- fn(actor, npc, params) -> bool; params - параметры из скобок {=name(a:b)}
  addons.register_condition("my_addon_is_rainy", function(actor, npc, params)
    return level.rain_factor() > 0.1
  end)

  -- Эффект логики: %=my_addon_hello(a:b)%; fn(actor, npc, params)
  addons.register_effect("my_addon_hello", function(actor, npc, params)
    utils.debug("[addon:my_addon] effect %s", params and params[1])
  end)

  -- Схема логики: секции my_addon_guard и my_addon_guard@... в логике объекта.
  -- module - скрипт схемы с set_scheme / setup_generic_scheme,
  -- как у базовых схем;
  -- stype - "stalker" | "mobile" | "item" | "heli" | "restrictor" |
  -- "trader", число modules.stype_* или массив таких
  addons.register_scheme("my_addon_guard", "my_addon_scheme_guard", "stalker")

  -- Бинд: key - действие движка ("kCUSTOM12".."kCUSTOM15" свободны
  -- для аддонов) или клавиша DirectInput ("DIK_F7").
  -- fn(state): 1 - нажата, 0 - отпущена, 2 - удерживается
  addons.register_keybind("my_addon_toggle", "DIK_F7", function(state)
    if state == 1 then
      utils.debug("[addon:my_addon] F7")
    end
  end)

  -- Бинд на действие движка: игрок назначает клавишу
  -- в «Настройки» → «Управление», группа «Аддоны».
  -- opts.label - id строки подписи этой строки меню
  -- (без label подписью будет имя бинда "my_addon_scan").
  addons.register_keybind("my_addon_scan", "kCUSTOM12", function(state)
    if state == 1 then
      utils.debug("[addon:my_addon] scan")
    end
  end, { label = "st_my_addon_kb_scan" })
end
```

| Функция | Подробности |
|---|---|
| `register_condition(name, fn, opts)`, `register_effect(name, fn, opts)` | `name` — Lua-идентификатор. Отказ `base name` — не только у функции базы с этим именем, но и у любого глобала (`printf`, `has_alife_info`) и имени любого скрипта: модуль видит их через глобалы, и запись аддона подменила бы то, что вызывает код базы. Пока модуль `xr_conditions` / `xr_effects` не загружен, запись `pending`; такой отказ тогда виден при загрузке модуля |
| `register_scheme(name, module, stype, opts)` | ждёт загрузки `modules.script` (старт партии). Отказ при применении: имя базы, нет модуля, у модуля нет `set_scheme` и `setup_generic_scheme` |
| `register_keybind(name, key, fn, opts)` | `name` — Lua-идентификатор. Отказ, если имя уже есть в `axr_keybind`, `key` — не действие движка и не `DIK_*`, или `opts.label` не строка. Совпадение клавиши с чужой — только предупреждение, срабатывают обе. Действия `kCUSTOM12..15` — в группе «Аддоны» меню «Управление»: подпись строки — `opts.label` (id строки), без него — имя бинда; несколько биндов на одном действии — подписи через запятую; свободное действие — «Свободно (customN)». Подпись бинда, зарегистрированного после постройки окна настроек, появится со следующим окном. `kCUSTOM11` занят базой (быстрый нож, `quickdraw.script`): бинд на него срабатывает вместе с ножом, при регистрации — предупреждение. Значение `DIK_*` по умолчанию пишется в `axr_options.ltx [global_keybinds] <name>`, игрок может его поменять (у бинда на действие движка эту строку не читают: клавиша берётся из настроек движка). Бинды работают в игре, не в главном меню. Больше четырёх клавиш, клавиши по умолчанию и своя группа в меню — [группы клавиш](#группы-клавиш-в-управлении) |
| `register_class(def, opts)` | только внутри `on_register_classes(ctx)` (см. "[Lua-часть аддона](../lua/#функции-модуля-точки-входа)"), иначе отказ `too late`. `def = { client, server, clsid, script_clsid }`: `client` — C++-класс движка (`"CPhysicObject"`) или Lua-класс `"<модуль>.<класс>"`, `server` — `"<модуль>.<класс>"`, нужен хотя бы один (только `client` в редакторе уровней не регистрируется — отказ `editor`); `clsid` — 1–8 символов `[A-Za-z0-9_]` (значение `class` в секции объекта), `script_clsid` — имя `clsid.<имя>` в скриптах. Совпадение `clsid` с C++-классом движка из Lua не видно. Классы попадают в фабрику объектов, когда `on_register_classes` вернулся. Ошибка Lua в `on_register_classes` игру не закрывает: движок ловит её на каждом аддоне, классы этого аддона не берутся (в журнале — `refused`, `reason = "failed"`), аддон `failed` — его `on_load` и `on_slot_active` не вызываются |

`addons.list_registrations(kind)` — журнал вызовов, в том числе отклонённых: `kind` = `"condition"`, `"effect"`, `"scheme"`, `"keybind"`, `"class"`, `"task_functor"`, `"task_status_functor"`, `"task"` ([задания](#задания-квесты)) → массив `{kind, name, owner, state = "active" | "pending" | "refused" | "removed", reason, seq, ...}` (`removed` — запись сняла консольная перезагрузка аддона, `reason = "addon_reload"`) (у схемы — ещё `module`, `stypes`; у бинда — `key`, `key_kind`; у класса — `client`, `server`, `script_clsid`). Без `kind` — таблица `kind → массив`.

### Проверка ID в планировщике НПС

- `action_planner:has_action(id)` возвращает `true`, если в этом планировщике зарегистрировано действие с указанным числовым ID, иначе `false`.
- `action_planner:has_evaluator(id)` возвращает `true`, если в этом планировщике зарегистрирован эвалюатор для свойства с указанным числовым ID, иначе `false`. Метод не вызывает эвалюатор.

В модуле схемы, объявленной через `addons.register_scheme`, проверьте оба слота планировщика до добавления действия или эвалюатора. Для этого можно вызвать такую функцию из `add_to_binder`, передав подготовленные действие и эвалюатор. На старой сборке без этих методов функция пропускает установку.

```lua
local function install_scheme(npc, action_id, evaluator_id, action, evaluator)
  local planner = npc:motivation_action_manager()
  if not planner or type(planner.has_action) ~= "function"
      or type(planner.has_evaluator) ~= "function" then
    return false
  end

  if planner:has_action(action_id) or planner:has_evaluator(evaluator_id) then
    return false
  end

  planner:add_evaluator(evaluator_id, evaluator)
  planner:add_action(action_id, action)
  return true
end
```

`planner:action(id)` и `planner:evaluator(id)` требуют существующего ID.

Удаляйте своё действие через `planner:remove_action(id)` между обновлениями планировщика, например при выгрузке аддона. Не вызывайте удаление из самого действия или эвалюатора. Если действие выполняется, движок сначала вызывает его `finalize`. Передавайте ему доступное хранилище до возврата из `remove_action`. Удалив все условия и действия, которые используют ваше свойство, снимите его эвалюатор через `planner:remove_evaluator(id)`.

## Слоты

У [варианта слота](../slots/#несколько-вариантов-от-одного-аддона) есть отдельный `provider.id`, например `gwd_cursors__frost`. Выберите его через `addons.slot_select("ui.cursor", "gwd_cursors__frost")`. Поле `provider.owner` содержит ID аддона (`gwd_cursors`) или `core` у встроенного провайдера. Для совместимости с прежними движками у провайдеров аддонов используйте `provider.owner or provider.id`.

Подробно о слотах — "[Слоты](../slots/)".

Слоты интерфейса принимают наборы файлов через `addon.ltx`. Общая подложка `ui.background` переключается в режиме `live`. Экран загрузки `ui.loading_screen` и тема кита `ui.theme` переключаются в режиме `menu`. [Общая подложка меню](../slots/#общая-подложка-меню), [Экран загрузки из слоёв](../slots/#экран-загрузки-из-слоёв), [Тема интерфейса gw_ui](../slots/#тема-интерфейса-gw_ui).

```lua
-- Все слоты: { [слот] = { id, name, owner, save_bound, restart, live,
--                         active, chosen, deferred,
--                         providers = { {id, owner, name, description, preview,
--                                        entry, panel, version, builtin,
--                                        active, live_ok}, ... } } }
-- name / description - id строк; owner - "core" или id аддона,
-- объявившего слот;
-- active - провайдер сейчас; chosen - провайдер следующего запуска
-- (у слота restart может отличаться от active);
-- live - слот живой (apply = live у слота базы, флаг live в
--   [slots_declare]): меняется без перезапуска Lua;
-- deferred - id провайдера, выбранного во время игры и ждущего
--   выхода в главное меню; "" - нет такого;
-- live_ok (у провайдера) - провайдер участвует в живой смене: его набор
--   только из файлов под configs\ui\, textures\ui\, textures\map\,
--   нет [slot.*] entry, у аддона нет плагина;
-- panel - модуль панели провайдера в окне подробностей
-- ([slot.<слот>] panel, см. "Панели окна «Оформление»");
-- у движка старше скриптов новых полей (live, deferred, live_ok) нет - nil
local all = addons.slots()

-- id активного провайдера ("core" - база) или nil (нет такого слота)
addons.slot_active("ui.main_menu")

-- Заявка на смену: выбор пишется в appdata\addons.ltx [slots].
-- Дальше зависит от слота и от того, идёт ли игра:
--  * слот live, у активного и нового провайдера live_ok - на следующем
--    кадре, и в меню, и в игре, без перезапуска Lua; потом
--    gw_slots.on_slots_live_applied -> событие ui_on_slot_live_applied;
--  * иначе в главном меню - на следующем кадре меню, Lua
--    перезапускается; action уходит в колбэки после смены;
--  * иначе во время игры - после выхода в главное меню (поле deferred);
--  * слот restart - только запись выбора (и в меню, и в игре).
-- false - нет слота или провайдера, провайдер не работает,
-- слот save_bound во время игры.
addons.slot_select("ui.main_menu", "my_menu", "my_addon")

-- Живая смена (слот ui.hud, оба провайдера live_ok): интерфейс
-- перестроится сам; свои окна поверх HUD аддон пересоздаёт по событию
--   RegisterScriptCallback("ui_on_slot_live_applied",
--     function(slot, provider, ok) ... end)
-- slot, provider - строки, ok - bool (провайдер стал активным)
addons.slot_select("ui.hud", "my_hud", "my_addon")

addons.slot_pending()                     -- true: смена ждёт кадра меню
-- Файлы, которые отдают несколько аддонов (как консоль addon_conflicts
-- и file_conflicts отчёта):
-- { {file, winner, winner_layer, winner_addon, resolved_by, note,
--    addons = {...}, layers = {...}}, ... }
--   winner, winner_layer - id слоя, который сейчас отдаёт файл
--                          ("addon:<id>", "slot:<слот>:<id>",
--                          "addons_merged" ...);
--                          "base" - файл отдаёт база,
--                          "none" - файла сейчас нет;
--   winner_addon         - аддон этого слоя; "base" / "none" - как есть,
--                          "merged" - слитый файл, "" - слой без аддона;
--   resolved_by          - почему он победил: "player" | "slot" | "pack" |
--                          "pair" | "load_after" | "order",
--                          "merge" - файл слит (см. "Слияние файлов" ниже);
--   note                 - правило игрока для файла, которое не выполнено,
--                          и почему; у "merge" - сколько конфликтов
--                          атомов решил порядок; "" - ничего;
--   addons, layers       - снизу вверх, параллельно: addons[i] - владелец
--                          слоя layers[i]
for _, conflict in ipairs(addons.slot_conflicts()) do
  -- Есть ли наш аддон среди тех, кто дал файл
  local ours = false
  for _, id in ipairs(conflict.addons) do
    ours = ours or id == "my_addon"
  end
  if ours and conflict.winner_addon == "merged" then
    -- Файл слит из замен нескольких аддонов (в том числе нашей):
    -- подробности - addons.merges()
    utils.debug("[addon:my_addon] %s is merged", conflict.file)
  elseif ours and conflict.winner_addon ~= "my_addon" then
    -- Наш файл закрыл другой слой: пишем, кто и почему
    -- (а не молча теряем замену)
    utils.debug("[addon:my_addon] %s is served by %s (%s)", conflict.file,
      conflict.winner_layer, conflict.resolved_by)
  end
end
```

## Слияние файлов

Файлы `.ltx`, `.xml` и `.script` базы, которые целиком заменили два аддона или больше, движок сливает по атомам (файл одного аддона с дельтой — переносит на текущую базу) — подробно в "[Слияние замен одного файла](../files/#слияние-замен-одного-файла)". Результат последней сборки стека слоёв доступен из Lua только для чтения:

```lua
-- Файлы, которые заменили несколько аддонов, и их слияние при последней
-- сборке стека:
-- { {file, kind, status, note, cached, served, atoms_merged, adjacent,
--    unresolved, error,
--    addons = {...}, changed = {...}, rules_applied = {...},
--    conflicts = { {atom, winner, resolved_by, base_line, stale,
--                   addons = {...}, lost = {...}}, ... },
--    patches   = { {id, status, note, resolved, targets = {...},
--                   stale_targets = {...}}, ... },
--    ancestors = { [id аддона] = "base" | "delta:<тег>" |
--                  "current_base_guessed" | "stale_delta", ... },
--    rebase_conflicts = { {atom, addon, reason, note, winner,
--                          resolved_by}, ... } }, ... }
-- kind - "ltx" | "xml" | "lua"; status - "merged" | "merged_lines" |
-- "single" | "unchanged" | "fallback" | "skipped";
-- served - файл отдаёт слой addons_merged; resolved_by - "player"
-- (правило atom:), "patch" (патч совместимости; stale = true - патч
-- устарел, patch_stale), иначе порядок стека ("order", "pair",
-- "load_after", "slot");
-- targets патча - его [addon] patches;
-- ancestors - предок каждой стороны: "delta:<тег>" - сторона перенесена
-- на текущую базу по дельте аддона, "stale_delta" - дельта не применена,
-- "current_base_guessed" - дельты нет, аддон на прошлой версии игры;
-- rebase_conflicts - конфликты переноса по дельте, reason -
-- "both_changed" | "base_deleted" | "both_added" | "rebase_failed";
-- note - пояснение ("" - нет); winner - чей атом в файле (id аддона,
-- "core" - база);
-- resolved_by - "rebase" (правило переноса, нерешённый) | "player"
-- (правило atom:)
for _, merge in ipairs(addons.merges()) do
  for _, conflict in ipairs(merge.conflicts) do
    -- Нерешённый конфликт (то же правило, что у движка): решён порядком
    -- или устаревшим патчем
    local open = conflict.stale or (conflict.resolved_by ~= "player"
      and conflict.resolved_by ~= "patch")
    if open then
      utils.debug("[addon:my_addon] %s|%s: %s -> %s", merge.file, conflict.atom,
        table.concat(conflict.addons, ", "), conflict.winner)
    end
  end
  for _, rebase in ipairs(merge.rebase_conflicts or {}) do
    -- Конфликт переноса нерешённый, пока его не решило правило atom:
    -- (на старом движке resolved_by нет - nil)
    if rebase.resolved_by ~= "player" then
      utils.debug(
        "[addon:my_addon] %s|%s: rebase conflict of %s (%s), served: %s",
        merge.file, rebase.atom, rebase.addon, rebase.reason,
        tostring(rebase.winner))
    end
  end
end

-- Сводка: { files, merged, fallback, unresolved, patch_stale, rebased,
--   stale_delta, guessed, guessed_addons, algo, game, strict, blocked }
-- files - записей слияния; merged - файлов отдаёт слой addons_merged;
-- fallback - откатов;
-- unresolved - нерешённые конфликты атомов, конфликты переноса
-- без правила atom: и откаты;
-- patch_stale - устаревших патчей совместимости;
-- rebased / stale_delta / guessed - сколько сторон с предком
-- "delta:<тег>" / "stale_delta" / "current_base_guessed";
-- guessed_addons - аддонов на прошлой версии игры без годной дельты;
-- algo - версия разбора на атомы у движка ("gw-merge/2");
-- game - тег игры из configs\gw_release.ltx ("" - неизвестен);
-- strict - запуск с -addon_strict; blocked = strict и unresolved > 0:
-- уровень не стартует
local summary = addons.merge_summary()
if summary.blocked then
  utils.debug("[addon:my_addon] -addon_strict: %s unresolved conflict(s)",
    tostring(summary.unresolved))
end
-- Поля переноса по дельтам новые: на движке без них они nil, поэтому "or 0"
if (summary.guessed or 0) > 0 or (summary.guessed_addons or 0) > 0 then
  utils.debug(
    "[addon:my_addon] %s side(s), %s addon(s) made for an older game, the game is %s",
    tostring(summary.guessed), tostring(summary.guessed_addons),
    tostring(summary.game))
end
```

- Движок старше скриптов (нет экспорта) — `addons.merges()` возвращает пустую таблицу, `addons.merge_summary()` — нули и `false`.
- Экспорт движка — `addon_slots.merges()` и `addon_slots.merge_summary()`; фасад — `addons.merges()` / `addons.merge_summary()` (то же, что `gw_slots.merges` / `gw_slots.merge_summary`).

Колбэки движка — не для аддонов: их задаёт база, движок вызывает их сам:

| Колбэк | Когда вызывается | Что делает база |
|---|---|---|
| `gw_slots.on_merge_report(summary)` | после каждой сборки стека слоёв (старт, смена набора в главном меню), в новом Lua-состоянии; `summary` — как `merge_summary()` | при `unresolved > 0` — строка-предупреждение в окне сообщений главного меню (около 15 секунд; строки `st_addon_merge_unresolved`, с `-addon_strict` — `st_addon_merge_unresolved_strict`) |
| `gw_slots.on_slots_live_applied(slot, provider, action, ok)` | после живой смены слота (`apply = live`, и в меню, и в игре), один раз на заявку, в том же Lua-состоянии; `action` — строка из `slot_select`, `ok` — провайдер стал активным | шлёт скриптам событие `ui_on_slot_live_applied(slot, provider, ok)` (аддонам нужно оно, см. "[Слоты](#слоты)"); если смену заявили настройки, после перестройки меню открывает их на вкладке строки слота |
| `ui_main_menu.on_addon_strict_blocked()` | вместо старта уровня или загрузки сейва: запуск с `-addon_strict` и есть нерешённые конфликты | окно со списком: до 8 строк `<файл>\|<атом>: <аддоны> -> <победитель>` (откат — строка `st_addon_strict_blocked_fallback`; конфликты переноса — кроме решённых правилом `atom:`), остальные числом, и подсказка |

## Файлы аддона (папка appdata игры)

`addons.user_data` даёт аддону свою папку вне `gamedata` и вне сейвов — в папке appdata самой игры (`$app_data_root$` из `fsgame.ltx`, там же логи и сейвы), поэтому у каждой копии игры своя. Папка общая для всех сейвов этой копии и для всех одновременно запущенных экземпляров. Подходит для статистики за все прохождения и настроек «на пользователя». Плагин того же аддона видит ту же папку через `user_data_*` — "[Plugin API: файлы в профиле пользователя](../../plugins/api/user_data/)".

| Где | Папка аддона `my_addon` |
|---|---|
| по умолчанию (все ОС) | `<папка игры>\appdata\addons\my_addon\` |
| ключ запуска `-user_data <папка>` | `<папка>/addons/my_addon/` — для тестов и портативной установки; заменяет корень |

Файлы из старого корня (`%APPDATA%\com.ruut.stalker\game\` и аналоги) автоматически не переносятся: скопируйте папку `addons\<id аддона>\` вручную.

**Исключений нет.** Данные всех аддонов лежат в папке appdata игры. Достижения стали частью базы: их прогресс база хранит в собственном хранилище (`_gw_internal.core_user_data_open`, папка `<папка данных пользователя ОС>/com.ruut.stalker/game/core/<имя>/`; `-user_data <папка>` заменяет корень). Функция внутренняя, рассчитана на скрипты базы: вызов из модуля аддона даёт `nil, "access_denied"` и строку в логе — аддону её звать не нужно. Скрипты базы, вызвавшие `addons.user_data`, получают обычную папку `<appdata>/addons/core/`. Подробно — "[Достижения](../achievements/#где-хранится-прогресс)".

```lua
-- В on_load(ctx) модуля [lua] entry: хранилище своего аддона.
-- Владельца движок определяет сам - по модулю, из которого идёт вызов.
-- ctx.id передаём явно: если движок сочтёт владельцем не наш аддон
-- (хвостовой вызов, вызов через чужой модуль), будет отказ,
-- а не тихая запись в папку другого аддона или базы
local store, err = addons.user_data(ctx.id)
if not store then
  -- "not_supported" - движок без user_data;
  -- "access_denied" - владелец не ctx.id или id аддона "core" (причина в логе)
  utils.warn("[addon:%s] no user data: %s", ctx.id, tostring(err))
  return
end

-- Полный путь папки (UTF-8, с разделителем в конце) - только для лога
utils.debug("[addon:%s] user data in %s", store:id(), store:dir())

-- Прочитать файл: текст или nil и причина
local text, why = store:read("settings.ltx")
if not text and why ~= "not_found" then
  -- "io", "too_big", "invalid_argument": подробности уже в логе движка
  utils.warn("[addon:%s] settings.ltx: %s", ctx.id, why)
end

-- Записать: файл заменяется атомарно, другие копии игры видят
-- старый или новый файл, но не часть
store:write("settings.ltx", "volume = 0.5\n")

-- Прочитать - изменить - записать под межпроцессной блокировкой:
-- вторая копия игры, которая в это же время делает то же самое,
-- своё изменение не потеряет. fn получает старый текст (nil - файла нет),
-- возвращает новый (nil - не писать)
local ok, uerr = store:update("kills.txt", function(old)
  return tostring((tonumber(old) or 0) + 1)
end, 200)   -- ждать блокировку не больше 200 мс (по умолчанию 500, максимум 10000)
if not ok and uerr == "timeout" then
  -- блокировку держит другая копия игры: повторить при следующем сбросе
end

-- Имена файлов папки по алфавиту; удаление
for _, name in ipairs(store:list()) do
  utils.debug("[addon:%s] has %s", ctx.id, name)
end
store:remove("old_cache.txt")   -- true | false, "not_found" | ...
```

| Метод | Возвращает | Ошибки |
|---|---|---|
| `store:id()` | id аддона-владельца (`core` у скриптов базы) | — |
| `store:dir()` | абсолютный путь папки, UTF-8, с разделителем в конце; папка создаётся | `nil, "io"` |
| `store:read(name)` | текст файла (может быть двоичным) | `nil, "not_found"` (файла нет — не ошибка), `"too_big"`, `"io"`, `"invalid_argument"` |
| `store:write(name, text)` | `true` | `false, "invalid_argument"` (имя, `text` не строка), `"too_big"`, `"io"` |
| `store:update(name, fn[, timeout_ms])` | `true` (и когда `fn` вернула `nil`) | `false, "timeout"` (блокировку держит другой), `"callback"` (ошибка Lua в `fn` — в логе со стеком, файл не тронут), `"invalid_argument"` (`fn` вернула не строку и не `nil`, плохое имя или таймаут), `"too_big"`, `"io"` |
| `store:remove(name)` | `true` | `false, "not_found"`, `"invalid_argument"`, `"io"` |
| `store:list()` | массив имён по алфавиту (временные, `.lock` и чужие имена вроде `Notes.TXT` не показываются) | пустой массив, причина в логе |
| `store:open_dir()` | `true`; открывает папку аддона (создаёт, если её нет) в проводнике / файловом менеджере ОС (Windows — `ShellExecuteW`, macOS — `open`, Linux — `xdg-open`). Путь из Lua не принимает: открыть можно только свою папку. Есть только в новой сборке движка — проверяйте `store.open_dir ~= nil` | `false, "io"` |

**Владелец.** Папку получает аддон, из модуля которого идёт вызов: первая Lua-функция на стеке выше фасада `addons.script`, чей модуль `scripts\<модуль>.script` отдаёт слой аддона и не заменяет скрипт базы. Скрипты базы и скрипты аддона, заменяющие файл базы, получают папку `core`. Аргумент `id` необязателен; если он не совпадает с владельцем — `nil, "access_denied"` и строка `! [addon:<владелец>] addons.user_data('<id>'): an addon reaches only its own folder ...`. Не вызывайте функцию хвостовым вызовом (`return addons.user_data(...)`): у LuaJIT такой вызов не оставляет кадра вызывающего, и владельцем станет тот, кто вызвал вашу функцию. Объект хранилища можно держать в переменной модуля и использовать в любых колбэках.

- **Передавайте `ctx.id` явно.** Без аргумента функция отдаёт папку того, кого движок счёл владельцем. Если он ошибся (хвостовой вызов, вызов через функцию из чужого модуля или из скрипта, заменяющего файл базы), аддон начнёт писать в папку другого аддона или в `core`. С `ctx.id` та же ошибка даёт `nil, "access_denied"` и строку в логе.
- **Аддон с id `core` папки не получает.** `core` — папка скриптов базы, и загрузчик такой id не запрещает. Любой вызов из модулей такого аддона, с `id` и без, отвечает `nil, "access_denied"`, а в лог один раз за запуск пишется `! [addon:core] user_data: the id 'core' is the folder of the scripts of the base - an addon with this id gets no user data (rename the addon)`. Плагин такого аддона тоже получает отказ — "[Plugin API: файлы в профиле пользователя](../../plugins/api/user_data/)". Решение одно — другой id.
- **Разделение папок защищает от ошибок, а не от намеренного обхода.** Движок смотрит только имена файлов на стеке вызовов: код из `loadstring` с подходящим именем, `coroutine.wrap(addons.user_data)()` (у корутины нет кадра вызывающего модуля — владельцем станет `core`) и хвостовой вызов получат чужую папку. Не храните там секреты.

**Имена файлов.** Символы `a-z`, `0-9`, `_`, `.`, `-`, длина 1–64; нельзя точку в начале или в конце, `..`, окончания `.tmp` и `.lock`, имена устройств Windows (`con`, `nul`, `com1`…). Подпапок нет. Размер файла — до 4 МиБ.

**Когда писать.** Каждая запись сбрасывает файл на диск — это миллисекунды. Не пишите на каждое событие: копите изменения в памяти и сбрасывайте редко — раз в минуту, в `save_state`, на `main_menu_on_init`, сразу после важного события. Пока `update` ждёт блокировку, игра стоит: держите `timeout_ms` коротким.

**Когда что работает.** Функцию можно звать в любой момент Lua-состояния: в `on_load`, в главном меню без игры, в игре. Файлы не зависят от сейва: загрузка старого сейва их не откатывает. Если нужен откат, храните данные прохождения в `save_state`, а в файл пишите только итог (так устроены достижения базы: счётчик прохождения лежит в сейве, итог — в хранилище базы).

Образец — `GlobalWar\addons\tests\test_user_data`.

### Событие изменения денег: actor_on_money_change

Событие шины приходит, когда деньги актора изменились любым путём: торговля, награда за задание, `give_money` / `transfer_money`, отладочная команда. Аргументы: `money` — деньги после изменения, `delta` — изменение со знаком (больше нуля — получил, меньше — потратил). Плагины получают то же событие (группа `actor`, оба аргумента `INT`).

```lua
local earned = 0                       -- заработано за сессию (только положительные изменения)

local function on_money_change(money, delta)
  if delta > 0 then
    earned = earned + delta
  end
  utils.debug("[addon:my_addon] money %d (%+d), earned %d", money, delta, earned)
end

function on_game_start()
  -- событие объявлено базой (axr_main.script, intercepts)
  RegisterScriptCallback("actor_on_money_change", on_money_change)
end
```

- Не приходит при появлении актора (новая игра, загрузка сейва, переход на другой уровень): движок ставит деньги сохранённого актора, это не изменение. Первое событие возможно только после первого апдейта актора, поэтому деньги, выданные в `actor_on_first_update` (стартовый набор), событий не дают.
- Не приходит, если сумма не изменилась (например, «бесконечные деньги» и попытка их уменьшить).
- Причины в аргументах нет. При сделке сначала приходит `actor_on_money_change`, потом `actor_on_trade(item, sell, money)` (движок `CTrade::TransferItem` сначала меняет деньги, потом сообщает о сделке) — пара на каждый предмет. Предмет, отданный торговцу бесплатно (цена 0), даёт только `actor_on_trade`. Итог всей сделки одним событием — `actor_on_trade_deal` (следующий раздел).
- Меняя деньги внутри обработчика, вы получите вложенное событие с новым изменением.
- Подробности и схема — "[Список событий](../../plugins/api/events_list/)".

### События для квестов: атака на смарт, смерть лидера, выброс, сделка

Восемь событий шины для заданий аддонов: на них подписываются `RegisterScriptCallback`, полем `events` задания (`addons.register_task`) или из плагина. Все объявлены базой (`axr_main.script`, `intercepts`); прежние события и их аргументы не менялись.

| Событие | Аргументы | Когда приходит | Кто шлёт |
|---|---|---|---|
| `smart_terrain_on_attack` | `target_id, faction, squad_id, from_id, owner` | отряд создан на смарте `from_id` и отправлен на смарт `target_id`: атака фракции по таймеру, атака из ПДА, волна и рейд «Последнего рубежа». Онлайн и офлайн, один раз на отряд. `owner` — владелец цели в момент выхода (`"none"` — ничей) | `sim_squad.create_squad` |
| `faction_leader_on_death` | `faction, victim_id, killer_id, killer_faction, consequence, offline` | погиб лидер фракции (онлайн, офлайн-бой, мета-бой, актор-лидер), один раз на лидера. `victim_id` / `killer_id`: `0` — актор, `nil` — неизвестен; `consequence` — тип последствия (`treachery`, `vassalitet`, `disbandment`…), `nil` — последствия не было | `gm_faction_leaders.mark_leader_dead` |
| `surge_on_start` | `kind` | выброс (`"surge"`) или пси-шторм (`"psi_storm"`) начался на уровне актора | `surge_manager`, `psi_storm_manager` |
| `surge_on_end` | `kind, skipped` | выброс или пси-шторм закончился; `skipped = true` — прошёл без показа (актор спал, был под землёй, на уровне без выбросов), начала перед ним не было | там же |
| `actor_on_trade_deal` | `partner, money_got, money_paid, sold_ids, bought_ids, sold_prices, bought_prices` | нажата кнопка сделки окна торговли и хотя бы один предмет перешёл; одно событие на сделку, после всех `actor_on_trade`. `sold_prices[i]` — цена предмета `sold_ids[i]` (деньги его `actor_on_trade`), `bought_prices` — так же для купленных | движок |
| `actor_on_job_request` | `npc` | игрок спросил у НПС работу: фраза «Есть работа?» штатных диалогов `dm_ordered_task_dialog` / `dm_sim_ordered_task_dialog` или общего `gw_task_job_dialog` (у НПС без штатных) — после того как список работ НПС собран (и когда работ нет). Цель «поговорить с НПС о работе» проверяйте правилом `addons.tasks.npc_matches(npc, {role = "trader", faction = "actor"})` | `axr_task_manager.generate_available_tasks` / `generate_addon_available_tasks` |
| `smart_terrain_on_service_squad` | `smart_id, squad_id, role, section, faction, reason` | на смарте появился служебный отряд: `role` — `trader`, `mechanic`, `barmen`, `medik`, `unik`, `explorer`; `reason` — `"spawn"` (новый: проверка слотов, наём торговца или механика) или `"unpack"` (распакован из мета-гарнизона, id новый). Онлайн и офлайн | `sim_smart.create_service_squads`, `sim_garrison_pack` |
| `gw_task_state` | `task_id, state, stage, owner, prev, reason` | состояние задания реестра (`addons.register_task`) изменилось: `"active"` (выдано — `prev = nil`, новый этап, возврат из «готово»), `"ready"`, `"completed"` / `"failed"` / `"cancelled"`; `stage` — id этапа (`nil` — готово к сдаче), `reason` — причина провала или тихого снятия | `gw_tasks` |

```lua
-- scripts\my_quests_events.script - модуль аддона
local MY_BASE = "agr_smart_terrain_1_6"  -- пример: смарт, который «оборонит» игрок

-- Атака на смарт. Приходит и офлайн: работаем с id и alife_object, не с level.object_by_id
local function on_attack(target_id, faction, squad_id, from_id, owner)
  local target = alife_object(target_id)
  if not (target and target:name() == MY_BASE) then
    return                                       -- атакуют не наш смарт
  end
  if owner ~= utils.actor_base_faction() then
    return                                       -- смарт уже не наш: оборонять нечего
  end
  utils.debug("[addon:my_quests] %s attacks %s, squad %s", faction, target:name(), tostring(squad_id))
  -- здесь: выдать задание «Оборона базы», запомнить squad_id
end

-- Смерть лидера. victim_id / killer_id: 0 - актор, nil - неизвестен.
-- Флаг «лидер мёртв» уже стоит: utils.is_faction_leader_dead(faction) даёт true
local function on_leader_death(faction, victim_id, killer_id, killer_faction, consequence, offline)
  utils.debug("[addon:my_quests] leader of %s died (killer %s of %s, consequence %s, offline %s)", faction,
    tostring(killer_id), tostring(killer_faction), tostring(consequence), tostring(offline))
  if faction == utils.actor_base_faction() and consequence == "treachery" then
    -- здесь: квест «Смута» - подавить отряды, ушедшие к предателям
  end
end

-- Конец выброса. kind - "surge" или "psi_storm"; skipped = true - прошёл без показа
-- (surge_on_start перед ним не было). Артефакты уровня уже обновлены - время для «охоты за артефактами»
local function on_surge_end(kind, skipped)
  if kind == "surge" then
    utils.debug("[addon:my_quests] the surge is over (skipped: %s)", tostring(skipped))
  end
end

-- Сделка. partner - торговец (game_object); sold_ids / bought_ids - массивы id (могут быть пустыми);
-- sold_prices[i] - сколько актор получил за sold_ids[i]. Предметы онлайн: секцию берём
-- через level.object_by_id прямо в обработчике
local function on_trade_deal(partner, money_got, money_paid, sold_ids, bought_ids, sold_prices, bought_prices)
  local sold_artefacts, artefacts_money = 0, 0
  for i, id in ipairs(sold_ids) do
    local item = level.object_by_id(id)
    if item and IsArtefact(item) then
      sold_artefacts = sold_artefacts + 1
      artefacts_money = artefacts_money + sold_prices[i]   -- цена именно этого артефакта
    end
  end
  utils.debug("[addon:my_quests] deal with %s: got %d, paid %d, artefacts sold %d for %d", partner:name(), money_got,
    money_paid, sold_artefacts, artefacts_money)
end

-- Служебный отряд на смарте. role - "trader", "mechanic", "barmen", "medik", "unik" или "explorer";
-- reason - "spawn" (новый) или "unpack" (распакован из мета-гарнизона: id другой,
-- прежнюю метку снимите по squad_on_remove)
local trader_squads = {}                         -- [id смарта] = id отряда торговца
local function on_service_squad(smart_id, squad_id, role, section, faction, reason)
  if role ~= "trader" then
    return
  end
  trader_squads[smart_id] = squad_id             -- здесь: поставить метку задания на отряд (или его бойцов)
  utils.debug("[addon:my_quests] trader squad %s (%s, %s) at smart %s: %s", squad_id, section, faction, smart_id, reason)
end

function on_game_start()
  RegisterScriptCallback("smart_terrain_on_attack", on_attack)
  RegisterScriptCallback("faction_leader_on_death", on_leader_death)
  RegisterScriptCallback("surge_on_end", on_surge_end)
  RegisterScriptCallback("actor_on_trade_deal", on_trade_deal)
  RegisterScriptCallback("smart_terrain_on_service_squad", on_service_squad)
end
```

- **Атака на смарт** — момент выхода атакующего отряда, а не прихода: дальше отряд ведут по id (`alife_object(squad_id)`, `squad_on_assign_smart`, `squad_on_npc_death`), а итог — по смене владельца (`gw_eoc_smart_owner_changed`). Отряд, сменивший цель уже после появления (выбор симуляции, флажки ПДА), события не даёт — его видно по `squad_on_assign_smart`. Целью может быть и ничей смарт (расширение фракции): сравнивайте `owner` со своей фракцией. Шлётся, только если есть подписчики.
- **Смерть лидера** — одна на фракцию за игру: флаг `ui_pda_factions_tab.leaders[фракция].dead` не сбрасывается, повторные пути той же смерти (отряд лидера опустел после смерти самого лидера; два пути смерти актора-лидера) событий не дают. Последствие уже применено: отношения, переход отрядов, новость. Офлайн-событие `npc_on_death_offline` приходит раньше этого.
- **Выброс** — менеджер один на игру и живёт вместе с актором: «офлайн-выброс» на другом уровне — это `surge_on_end(kind, true)`. Начало после загрузки сейва, где выброс уже шёл, не повторяется; выключенные в настройках выбросы событий не дают. Выброс прерывает пси-шторм: `surge_on_start("surge")`, затем `surge_on_end("psi_storm", false)`.
- **Сделка** — `money_got` / `money_paid` складываются из цен `actor_on_trade` этой сделки (что движок правда перевёл), это не баланс. `sold_prices` / `bought_prices` — той же длины и в том же порядке, что `sold_ids` / `bought_ids`; сумма `sold_prices` равна `money_got`. Цены дописаны в конец: обработчик на пять аргументов работает как раньше. Подарок торговцу (`DonateCurrentItem`, цена 0) — не сделка. Событие шлёт движок: на сборке игры старее этой правки его нет совсем (подписка не ошибка — обработчик просто не вызывается).
- **Служебный отряд** — `"spawn"` приходит и для торговца, нанятого через `sim_smart.spawnTraderOnSmart` (диалог базы, квест), и для отрядов, которые плагин досоздаёт по таймеру слотов. Упаковка гарнизона (уход актора с уровня) удаляет отряд без этого события — слушайте `squad_on_remove`; при распаковке придёт `"unpack"` с новым id. Шлётся, только если есть подписчики.
- **Есть ли событие в этом движке** — `addons.has_engine_event(name)` (`axr_main.engine_event_supported`): для события движка (`kEngineEvents`, например `actor_on_trade_deal`) `true`, только если текущий движок его шлёт (старая сборка, группа выключена консольной `gw_event_engine_sources` — `false`); событие скриптов базы и встроенное — `true`; не объявленное базой (событие аддона, опечатка) — `false`. `true` значит «отправитель есть», а не «придёт сейчас»; для `gw_eoc_*` ответ `true` и при выключенном плагине. Запасной путь включайте явно: `if not addons.has_engine_event("actor_on_trade_deal") then ... end` (на сборке старее этой правки самой функции нет — проверяйте `addons.has_engine_event ~= nil`).
- **Партнёр торговли** — `addons.trade_partner()` (`actor_menu.get_trade_partner()`): `game_object` того, с кем открыто окно торговли (торговец, сталкер, мутант-торговец), или `nil` (окно закрыто, другой режим меню, объекта уже нет). Действует с обработчиков `TrdWndOpened` до обработчиков `TrdWndClosed` включительно; оба события получают его аргументом (`TrdWndOpened(partner)`, `TrdWndClosed(partner)`; аргумент дописан, обработчик без аргументов работает как раньше).
- Полные описания и схемы — "[Список событий](../../plugins/api/events_list/)".

### Цена, отмена сделки, подбора, выброса и новости; апгрейд

Шесть событий шины, которые шлёт движок (2026-11-14), и седьмое — `actor_on_before_item_to_ruck` (2026-11-23). Все, кроме `item_on_upgrade`, — **с результатом**: последним аргументом Lua-обработчик получает таблицу `flags`, поле `flags.ret_value` — результат. У отменяемых событий начальное значение `true`, `flags.ret_value = false` отменяет действие. Плагин видит то же поле как `event->result`. Схемы объявлены базой (`axr_main.script`, `intercepts`).

| Событие | Аргументы | Результат `flags.ret_value` | Когда |
|---|---|---|---|
| `trade_on_item_price` | `item, partner, actor_buys, price` | число — новая цена (обрезается до 1..1000000) | движок считает цену предмета в торговле с актором: ячейки окна, суммы списков, сама передача |
| `actor_on_before_trade_deal` | `partner, money_got, money_paid, sold_ids, bought_ids` | `false` — сделки нет | нажата кнопка сделки, денег хватает, предметы ещё не переданы |
| `actor_on_before_item_take` | `item` | `false` — предмет остаётся лежать | актор поднимает предмет с земли клавишей «Использовать» |
| `actor_on_before_item_drop` | `item` | `false` — предмет остаётся в инвентаре | игрок выбрасывает предмет: меню, перетаскивание за окно, клавиша «Выбросить» |
| `actor_on_before_item_to_ruck` | `item, source` | `false` — предмет остаётся, где был | игрок в окне инвентаря кладёт предмет в рюкзак актора: перетаскивание, двойной клик, «В рюкзак», «Взять всё» (по каждому предмету). `source`: `"body"` (труп, партнёр обыска), `"box"` (ящик), `"npc"` (экипировка напарника), `"slot"`, `"belt"`. Стопка — до первого отказа. Не спрашивают: вытеснение из слота другим предметом, торговля, подбор, скрипты. Несколько событий подряд («Взять всё») приходят до того, как предметы дойдут до актора: уже разрешённые подписчик учитывает сам |
| `news_on_before_show` | `caption, text, icon, show_ms, type` | `false` — новость не показывается и не пишется в журнал ПДА | любая новость: `give_game_news`, `news_manager`, `news_send` плагина, отложенная — в свой срок |
| `item_on_upgrade` | `item, upgrade` | — (без результата) | на предмет установлен апгрейд: окно техника, `install_upgrade` / `add_upgrade`, плагин |

```lua
-- scripts\my_addon_trade.script - «цены войны» и запреты

-- Наценка торговца. partner - торговец, actor_buys = true: актор платит.
-- Обработчик зовётся часто (каждая ячейка окна при каждом пересчёте): только дешёвые вычисления
-- и одна цена при показе и при оплате - никаких math.random.
local function on_item_price(item, partner, actor_buys, price, flags)
  if actor_buys and partner and partner:character_community() == "dolg" then
    -- flags.ret_value уже содержит цену (движка или предыдущего подписчика): умножаем её, а не price,
    -- чтобы наценки нескольких аддонов складывались
    flags.ret_value = math.floor(flags.ret_value * 1.25)
  end
end

-- Запрет продавать квестовый предмет: сделка не проходит, предметы остаются в списках.
local function on_before_trade_deal(partner, money_got, money_paid, sold_ids, bought_ids, flags)
  for _, id in ipairs(sold_ids) do
    local obj = level.object_by_id(id)
    if obj and obj:section() == "my_addon_relic" then
      flags.ret_value = false
      -- причину игроку показываем сами: id строки в text\rus и text\eng
      SetHudMsg(game.translate_string("st_my_addon_cant_sell_relic"), 3)
      return
    end
  end
end

-- Не дать выбросить ту же реликвию; подбор с земли не трогаем.
local function on_before_item_drop(item, flags)
  if item:section() == "my_addon_relic" then
    flags.ret_value = false
  end
end

-- Фильтр новостей: «мусорные» новости с иконкой ui_iconsTotal_grouping не показываем.
-- caption/text - как их передали: id строки или готовый текст.
local function on_before_news(caption, text, icon, show_ms, type, flags)
  if type == 0 and icon == "ui_iconsTotal_grouping" then
    flags.ret_value = false
  end
end

-- Учёт апгрейдов: событие приходит после установки, свойства предмета уже пересчитаны.
local function on_upgrade(item, upgrade)
  utils.debug("[addon:my_addon] upgrade %s on %s (id %d)", upgrade, item:section(), item:id())
end

function on_game_start()
  RegisterScriptCallback("trade_on_item_price", on_item_price)
  RegisterScriptCallback("actor_on_before_trade_deal", on_before_trade_deal)
  RegisterScriptCallback("actor_on_before_item_drop", on_before_item_drop)
  RegisterScriptCallback("news_on_before_show", on_before_news)
  RegisterScriptCallback("item_on_upgrade", on_upgrade)
end
```

- **Цена** — приходит только для торговли с актором и только при подписчиках. Не число в `ret_value` (например, `nil`) — цена не меняется. Товар, которого торговец не берёт (цена 0), и бесплатная передача события не дают. Скидки `trade_manager.get_buy_discount/get_sell_discount` уже учтены в `price`; хуки на них работают по-прежнему, но событие — штатная точка расширения цены.
- **Отмена сделки** — отменяется сделка целиком: `actor_on_trade` / `actor_on_trade_deal` не приходят, деньги не меняются. Если денег не хватает, движок отказывает раньше и событие не приходит.
- **Подбор и выброс** — спрашивают только действия игрока. Скриптовые `transfer_item`, `drop_item`, выброс оружия бюрером или контролёром, ящик и торговля не спрашивают. «Выбросить все» для стопки спрашивает один раз — по первому предмету. После отмены подбора движок не спрашивает снова, пока клавишу не нажмут заново (при зажатой клавише с мульти-подбором — каждый кадр).
- **Новости** — отложенная новость спрашивает в момент показа. Обработчик может отправить свою новость вместо отменённой: вложенный вызов тоже придёт в событие.
- **Апгрейд** — апгрейды из конфига (`installed_upgrades`) и из сейва при появлении предмета события не дают. Снять апгрейд API не умеет: движок применяет апгрейды приращениями, обратного пересчёта нет.
- На сборке движка старее этой правки событий нет: подписка не ошибка, обработчик просто не вызывается.

## Достижения (`addons.achievements`)

Достижения — часть базы (`gw_achievements_*.script`). Аддон добавляет свои достижения файлом `configs\gw_achievements\<id аддона>.ltx` либо реестрами Lua, может завести свой источник событий и двигать счётчики из кода. Полное описание, форматы и примеры — "[Достижения](../achievements/)".

```lua
function on_load(ctx)
  -- Счётчик из кода и достижение на 5 событий
  addons.register_achievement_counter({id = "my_addon_clicks", source = "custom"})
  addons.register_achievement({id = "my_addon_clicks_5", counter = "my_addon_clicks", goal = 5,
    name = "st_my_addon_clicks_5_name", desc = "st_my_addon_clicks_5_desc"})
end

-- Где-то в коде: +1 к счётчику (false вне идущей игры)
addons.achievements.add("my_addon_clicks", 1)
```

| Функция | Что делает |
|---|---|
| `addons.register_achievement(def, opts)` | достижение `{id, counter \| trigger = true, goal, category, order, icon, name, desc, hidden}` |
| `addons.register_achievement_counter(def, opts)` | счётчик `{id, source, agg, keep_on_load, фильтры источника}` |
| `addons.register_achievement_category(def, opts)` | категория окна `{id, name, order}` |
| `addons.register_achievement_source(def, opts)` | свой источник `{id, agg = "sum" \| "max", keys = {"ключ", ...}}` |
| `addons.unregister_achievement(kind, id, opts)` | снять запись своего владельца; `kind` — `"achievement"`, `"counter"`, `"category"`, `"source"` |
| `addons.achievements.add(counter_id, n)` / `raise(counter_id, value)` | `+n` (по умолчанию 1, больше 0) / `max` к счётчику прохождения; `true` или `false` (нет идущей игры, неизвестный счётчик) |
| `addons.achievements.unlock(id)` | выдать достижение с `trigger = true`; `true` — получено (сейчас или раньше), `false` — достижения нет, оно со счётчиком или прохождение с читами |
| `addons.achievements.get(id)` | `{value, goal, unlocked, unlocked_at}` или `nil` |
| `addons.achievements.register_file(path, opts)` | свой файл определений (путь от `configs\`); снимается при выгрузке аддона |
| `addons.achievements.emit(source, n, fields)` / `emit_max(source, value, fields)` | значения для своего источника, фильтры — по полям `fields` |
| `addons.achievements.open(menu)` | окно достижений поверх главного меню |

Владелец регистраций — по общему правилу (см. «Общие правила»). Регистрации аддона снимаются при его выгрузке (`addon_reload`, отключение); полученные достижения остаются в прогрессе. Получение достижения — событие шины `gw_achievements_on_unlock` (аргумент — id достижения).

## Консольные команды аддона

Своя команда консоли, которую игрок или другой скрипт вызывает как любую команду движка: `my_addon_spawn wpn_ak74 3`. Удобно для отладки, песочницы спавна, раннера регрессий (`get_console():execute(...)`).

```lua
-- my_addon_main.script - модуль точки входа ([lua] entry в addon.ltx)

-- fn получает ВСЮ строку после имени ("" - команду набрали без аргументов).
-- Разбор аргументов - дело аддона: здесь секция и число через пробел.
local function cmd_spawn(args)
  local section, count = args:match("^(%S+)%s*(%d*)$")
  if not section then
    utils.debug("my_addon_spawn: usage my_addon_spawn <section> [count]")
    return
  end
  count = tonumber(count) or 1
  if not db.actor then
    return -- команду можно набрать и в главном меню: игры может не быть
  end
  for _ = 1, count do
    alife_create(section, db.actor:position(), db.actor:level_vertex_id(), db.actor:game_vertex_id())
  end
end

function on_load(ctx)
  -- Регистрировать в on_load: новое Lua-состояние начинается без команд аддонов,
  -- а addon_reload <id> снимает команды аддона и регистрирует заново этим же on_load.
  -- Третий аргумент - подсказка консоли: id строки (переводится при показе) или текст.
  local ok, why = addons.register_command("my_addon_spawn", cmd_spawn, "st_my_addon_cmd_spawn_help")
  if not ok then
    utils.debug("my_addon: no console command (%s)", tostring(why)) -- "exists": имя занято движком или плагином
  end
end
```

| Функция | Что делает |
|---|---|
| `addons.register_command(name, fn, help, opts)` | регистрирует команду. `name` — `a-z 0-9 _`, 2–63 символа, первый — буква или `_`; лучше `<id аддона>_...` (иначе предупреждение). `fn(args)` — `args` строка после имени, как набрана (регистр сохраняется; `""` — без аргументов). `help` — id строки или текст подсказки консоли, необязателен. `opts.owner` — владелец; по умолчанию аддон текущего `on_load` или аддон модуля, из которого вызвали. → `true` или `false, причина` |
| `addons.unregister_command(name, opts)` | снимает команду своего аддона → `true` или `false, "not found" / "owner" / "not supported"` |
| `addons.list_commands()` | `{ {name, owner, help}, ... }` в порядке регистрации (диагностика) |

Причины отказа `register_command`: `"bad name"`, `"bad function"`, `"bad help"` (не строка или длиннее 240 байт), `"exists"` (такая команда уже есть у движка или плагина — их аддон не заменяет), `"owner"` (команда другого аддона), `"limit"` (больше 1024 команд у всех аддонов), `"no console"`, `"not supported"` (движок без команд аддонов). Каждый отказ — строка в логе `! [addon:<id>] addons.register_command('<имя>'): ...`.

Как это работает:

- **Повторная регистрация** тем же аддоном заменяет `fn` и `help` — команда остаётся в консоли.
- **Время жизни** — Lua-состояние. Новое состояние снимает все команды аддонов; `addon_reload <id>` снимает команды аддона (`* [addon:<id>] addon_reload: N console command(s) removed`), его `on_load` регистрирует их снова.
- **Ошибка Lua в `fn`** ловится движком: `! [addon:<id>] console command '<имя>' failed:` и стек; консоль и игра работают дальше.
- **Поток.** `fn` всегда идёт в потоке игровой логики; команда, набранная в консоли вне него, выполняется в начале следующего кадра.
- Значение команда не хранит: в `user.ltx` не пишется, запрос значения (имя без аргументов) тоже вызывает `fn("")`. Настройку храните в опциях аддона (`addons.options`).
- Команда может снять сама себя (`addons.unregister_command` внутри `fn`).

### Событие консоли: on_console_execute

`on_console_execute(name, args)` шлёт движок после каждой выполненной консольной команды: набранной игроком, из `user.ltx`, `get_console():execute(...)`, `console_execute` плагина, команды аддона. Запрос значения (`r2_gamma` без аргументов) и неизвестная команда не приходят.

```lua
-- Запоминаем, что игрок сохранился консолью
local function on_console_execute(name, args)
  -- args - строка аргументов; у команд, которые сами переводят их в нижний регистр, - уже в нижнем
  if name == "save" then
    utils.debug("my_addon: console save '%s'", args)
  end
end

function on_game_start()
  RegisterScriptCallback("on_console_execute", on_console_execute)
end
```

Событие приходит **после** команды: отменить её нельзя. Обработчик может сам выполнять команды — придёт вложенное событие (глубина шины ограничена).

Кто выполнил команду, событие не передаёт. Набрал ли её игрок, скажет `get_console():is_user_command()`: внутри обработчика он вернёт `true` только для команды, которую игрок набрал и выполнил клавишей Enter (флаг отдельный для каждого потока). Для команд из `user.ltx`, скриптов, плагинов и команд, которые набранная команда запустила сама, он вернёт `false`. Метод есть только у нового движка — сначала проверьте, что он существует:

```lua
local function on_console_execute(name, args)
  local console = get_console()
  if console.is_user_command and console:is_user_command() then
    utils.debug("my_addon: the player typed %s", name)
  end
end
```

### Смена языка: on_localization_change

`on_localization_change(language)` шлёт движок, когда игрок сменил язык (меню настроек или консоль `g_language`) и язык действительно поменялся. К этому моменту строки нового языка загружены, имена предметов перечитаны, окна получили `ui_reset`.

```lua
-- Окно аддона с текстом, собранным из строк: после смены языка собираем заново
local function on_localization_change(language) -- "rus", "eng", ...
  if my_window then
    my_window:rebuild_texts() -- своя функция окна: game.translate_string(...) ещё раз
  end
end

function on_game_start()
  RegisterScriptCallback("on_localization_change", on_localization_change)
end
```

Откат на другой язык (строка, которой нет в текущем языке) и язык из аддона — "[Таблицы строк](../patches/#таблицы-строк)".

## Группы клавиш в «Управлении»

Своя группа строк в «Настройки» → «Управление»: заголовок и действия, у каждого — подпись и до двух клавиш (основная и дополнительная, клавиатура или мышь). Игрок переназначает их как игровые действия, «По умолчанию» возвращает клавиши аддона. Число действий не ограничено (у `register_keybind` — четыре строки `kCUSTOM12..15`). Пошагово — "[Свои клавиши в «Управлении»](../howto/key_groups/)".

```lua
function on_load(ctx)
  -- Группа идёт в «Управлении» после групп базы, в порядке регистрации.
  -- Регистрировать в on_load: каждое новое Lua-состояние строит группы заново.
  addons.register_key_group({
    id = "my_addon_mode",          -- имя группы: A-Z a-z 0-9 _ -, до 64 символов
    title = "st_my_addon_kg_mode", -- id строки заголовка
    -- mode = true: клавиши работают только в режиме аддона (он сам их забирает, см. ниже),
    -- поэтому могут совпадать с клавишами игры (ЛКМ - огонь, Q - выглянуть) и других групп
    mode = true,
    actions = {
      -- имя действия - "<группа>.<id>": "my_addon_mode.place"
      { id = "place", label = "st_my_addon_key_place", key = "MOUSE_1" },
      -- основная и дополнительная клавиши по умолчанию
      { id = "fine", label = "st_my_addon_key_fine", key = "DIK_LSHIFT", key2 = "DIK_RSHIFT" },
      -- без key клавишу назначит игрок
      { id = "extra", label = "st_my_addon_key_extra" },
    },
  })

  -- Клавиша для обычной игры: mode = false (по умолчанию). fn(state) база зовёт сама:
  -- 1 - нажата, 0 - отпущена, 2 - удерживается (только в игре)
  addons.register_key_group({
    id = "my_addon",
    title = "st_my_addon_kg",
    actions = {
      { id = "toggle", label = "st_my_addon_key_toggle", key = "DIK_F7", fn = function(state)
        if state == 1 then
          my_addon_mode.toggle()
        end
      end },
    },
  })
end

-- Режим забирает свои клавиши сам. flags.ret = true - клавиша не дойдёт ни до игры, ни до движка
local function on_level_key(dik, bind, flags)
  if not active then
    return
  end
  if addons.key_is("my_addon_mode.place", dik) then
    place()
    flags.ret = true
  end
end

function on_game_start()
  RegisterScriptCallback("level_input_on_key_press", on_level_key)
end

-- Подсказка с текущими клавишами ("ЛКМ - поставить")
local function hint()
  return strformat(game.translate_string("st_my_addon_hint"), addons.key_text("my_addon_mode.place"))
end
```

| Функция | Подробности |
|---|---|
| `register_key_group(def, opts)` | `def = { id, title, mode, actions = { { id, label, key, key2, fn }, ... } }`. `key` / `key2` — имя `DIK_keys` (`"DIK_Q"`, `"MOUSE_1"`), код или `nil` (нет клавиши). `fn(state)` необязательна. Отказ (`false` и предупреждение): плохой `id` группы или действия, повтор `id` действия, пустой `actions`, `fn` не функция, группа уже есть у другого владельца. Плохая клавиша — предупреждение, действие без клавиши. Имя `DIK_*`, которого нет в `DIK_keys`, в сборке с проверками luabind — ошибка Lua в `on_load` (как у `register_keybind`). Повторный вызов тем же владельцем (`addon_reload`) заменяет группу; клавиши, которые игрок поменял, остаются |
| `key(name[, slot])` | код клавиши действия (`slot` 1 — основная, по умолчанию; 2 — дополнительная), как его дают `on_key_press` / `level_input_on_key_press`; `nil` — клавиши нет или действия нет |
| `key_is(name, dik)` | `dik` — основная или дополнительная клавиша действия |
| `key_text(name)` | клавиши действия для подсказки, через запятую: `"Q"`, `"ЛКМ, Q"`; без клавиши — строка `st_key_notbinded` базы |
| `key_name(dik)` | имя клавиши для игрока: кнопки мыши — строки `st_gw_key_mouse1..5` («ЛКМ», «ПКМ»...), остальные — имя движка (раскладка игрока) |
| `key_groups()` | для диагностики: `{ {id, owner, title, mode, actions = { {name, label, key, key2}, ... }}, ... }` с текущими клавишами |

- **Где хранятся.** Клавиши, которые игрок поменял, движок пишет в `user.ltx` командой `bind_addon <группа>.<id> <клавиша> <клавиша>` (`-` — без клавиши, `*` — по умолчанию аддона). Они общие для всех сейвов. Клавиши выключенного аддона остаются в `user.ltx` и вернутся вместе с ним. Не изменённые игроком клавиши не пишутся: новая версия аддона с другими клавишами по умолчанию их сменит.
- **Совпадения в меню.** Клавиша группы с `mode = false` ведёт себя как игровое действие: при назначении она снимается с других строк (игровых и групп аддонов), и наоборот. Клавиши группы с `mode = true` снимаются только внутри своей группы — они могут совпадать с игровыми и с клавишами других групп. Очищенная строка аддона после «Применить» остаётся без клавиши; очищенная строка игрового действия, как и раньше, сохраняет клавишу у движка (меню пишет только назначенные).
- **Вызов fn.** Только у действий с `fn`: база проверяет клавишу на каждом нажатии, отпускании и удержании (`on_key_press` / `on_key_release` / `on_key_hold`). Ошибка Lua в `fn` — строка `! [addon:<id>] key <имя> failed:` в логе, игра идёт дальше.
- **Время жизни.** Группы строятся заново в каждом Lua-состоянии: группа выключенного аддона пропадает из меню со следующей загрузки. `addon_reload` группу не снимает — повторная регистрация её заменяет.
- **Без движка.** На движке без групп клавиш (`addon_key_group_register == nil`) меню их не показывает, а `key`, `key_is`, `key_text` работают по клавишам аддона по умолчанию.
- **Геймпад** не поддерживается: группы аддонов только в списке клавиатуры и мыши.

## ImGui-инструменты

Своё окно аддона в игровом редакторе движка (ImGui, F10): отладочная панель, просмотр состояния, настройка параметров на лету. Аддон регистрирует инструмент — база добавляет пункт в меню «Аддоны» и каждый кадр, пока окно открыто, зовёт `draw(ui, tool)`. Окном (заголовок, крестик, позиция, размер) управляет движок, аддон рисует только содержимое функциями таблицы `ui`. Код — `gw_imgui_tools.script` и `addon_imgui_tools.cpp` / `addon_imgui_lua.cpp`. Тест-аддон — `GlobalWar\addons\tests\test_imgui_tools` (сценарий — в `addons\tests\README.md`).

Нативный плагин регистрирует такое же окно в том же меню через Plugin API: `imgui_tool_register` и таблица виджетов `GwpImGuiApi` (C++ — `gwp::ImGuiTool`, `gwp::Ui`) — "[ImGui-инструменты (Plugin API)](../../plugins/api/imgui/)". Меню, `imgui.ini`, лимит инструментов на аддон и `addon_imgui_tools` общие.

```lua
-- gamedata\scripts\my_debug_main.script ([lua] entry аддона my_debug)
-- Инструмент «Мой отладчик»: здоровье и позиция актора, кнопка «аптечку в рюкзак».

-- Состояние хранится в модуле (или в tool.state), а не в локальных переменных draw: они живут один кадр.
local show_pos = true -- флажок «показывать позицию»
local given = 0       -- сколько аптечек выдано, пока окно открыто

local function tr(id)
  return game.translate_string(id)
end

-- ui - функции ImGui, tool - постоянная таблица инструмента. Окно (Begin/End) уже открыто движком
local function draw(ui, tool)
  -- Окно можно открыть и в главном меню: актора там нет
  if not tool.in_game then
    ui.Text(tr("st_my_debug_no_game"))
    return
  end
  -- ui.Text выводит строку как есть, это не printf: числа форматируем в Lua
  ui.Text(strformat(tr("st_my_debug_health"), db.actor.health)) -- st_my_debug_health = "Здоровье: %.2f"

  -- Checkbox возвращает новое значение и признак «изменилось».
  -- "##pos" - скрытая часть метки: ID виджета не меняется со сменой языка
  show_pos = ui.Checkbox(tr("st_my_debug_show_pos") .. "##pos", show_pos)
  if show_pos then
    local p = db.actor:position()
    ui.Text(strformat("x = %.1f  y = %.1f  z = %.1f", p.x, p.y, p.z))
  end

  ui.Separator() -- горизонтальная линия

  -- Режим light (прозрачный оверлей) ввода не принимает: кнопки там не нужны
  if tool.light then
    return
  end
  if ui.Button(tr("st_my_debug_medkit") .. "##medkit") then
    -- Изменения мира - через tool.defer: функция выполнится в начале следующего кадра, вне окна ImGui
    tool.defer(function()
      if db.actor then -- за кадр игра могла выйти в главное меню
        alife():create("medkit", db.actor:position(), db.actor:level_vertex_id(), db.actor:game_vertex_id(),
          db.actor:id())
        given = given + 1
      end
    end)
  end
  ui.SameLine() -- следующий виджет - на той же строке, справа от кнопки
  ui.Text(strformat(tr("st_my_debug_given"), given)) -- st_my_debug_given = "выдано: %d"
  if ui.Button(tr("st_my_debug_close") .. "##close", 120, 0) then -- ширина 120, высота - по тексту
    tool.close() -- окно закроется сразу, придёт on_close
  end
end

function on_load(ctx)
  -- Старая сборка игры без ImGui-инструментов: функции нет - аддон работает без окна
  if not addons.register_imgui_tool then
    return
  end
  -- Регистрировать в on_load: каждое новое Lua-состояние (загрузка, новая игра) начинается без инструментов.
  -- Владельца (opts.owner) указывать не нужно - это аддон этого on_load
  local ok, why = addons.register_imgui_tool{
    id = "my_debug_tool",              -- a-z 0-9 _ . -, начинается с "<id аддона>_" (иначе отказ); повтор - отказ
    title = "st_my_debug_tool",        -- id строки (или текст): заголовок окна и пункт меню
    menu = "st_my_debug_menu",         -- подменю в «Аддоны»; nil - подменю с именем = id аддона
    tooltip = "st_my_debug_tool_hint", -- подсказка пункта меню
    draw = draw,                       -- обязательно; ошибка Lua в draw закроет только это окно
    on_close = function(tool)          -- окно закрыли (крестик, меню, tool.close): сбросить счётчик
      given = 0
    end,
    flags = {auto_resize = true},      -- окно само подстраивается под содержимое
    pos = {60, 60},                    -- позиция при первом открытии; дальше - как оставил игрок (imgui.ini)
    dev_only = true,                   -- отладочный инструмент: только с -uidbg / -dbg / -addon_debug
  }
  if not ok then
    utils.debug("my_debug: no ImGui tool (%s)", tostring(why)) -- "not supported" - движок без инструментов
  end
end
```

### Где видно

- **Редактор** открывается F10 (действие `kEDITOR`). Состояния: `hidden` (скрыт), `full`, `light`. Из `hidden` F10 ведёт в `full`. Из `full` — в `light`, если открыто хоть одно окно (аддона или инструмента движка), иначе в `hidden`. Из `light` — в `hidden`. Окна аддонов с `light = "hide"` не считаются. Двойной клик мимо окон в `full` делает то же, что F10.
  - `full` — строка меню (`File`, «Аддоны», `About`; `Tools` — только с `-uidbg`), окна получают мышь и клавиатуру, игра их не получает;
  - `light` — меню нет, окна прозрачные, без заголовка и рамки, ввода не принимают, игра управляется как обычно. В `light` ведёт и пункт `File` → `Hide`;
  - Esc в `full`: первое нажатие снимает фокус с окна, второе скрывает редактор.
- **Меню «Аддоны»** видно всем игрокам в `full`, без `-uidbg`, во всех редакциях, — если есть хотя бы один видимый инструмент. Название — строка `st_imgui_menu_addons` (без неё — «Addons»).
- **`dev_only = true`** — инструмент виден только с ключом `-uidbg`, `-dbg` или `-addon_debug`. Без ключа пункта нет, окно не рисуется, `imgui_tool_set_open` возвращает `false`, `imgui_tools()` показывает `state = "hidden"`.
- **Консоль `addon_imgui_tools 0/1`** (по умолчанию `1`, хранится в `user.ltx`): `0` прячет меню «Аддоны» и не рисует окна аддонов. Регистрация при `0` работает, `addons.imgui_available()` возвращает `false`.
- **Окна аддонов не включают режим редактора движка** (`Device.editor_mode()`): игра идёт без паузы, а `level.set_weather`, `level.set_weather_fx`, `level.set_time_factor` и другие функции, которые движок блокирует при открытых инструментах движка, работают. Нужна пауза — ставьте её сами (через `tool.defer`).
- **Шрифт ImGui** покрывает только латиницу и кириллицу: другие символы в окне не отрисуются.

### Регистрация: addons.register_imgui_tool

`addons.register_imgui_tool(def, opts)` → `true` или `false, причина`. Регистрировать лучше в `on_load`: Lua-состояние есть уже в главном меню, инструменты доступны и там. Регистрация и снятие из `draw`, `on_open`, `on_close` тоже работают: новый инструмент появится со следующего кадра.

| Поле `def` | Тип, по умолчанию | Что это |
|---|---|---|
| `id` | строка, обязательно | `a-z 0-9 _ . -`, 2–63 байта; уникален среди всех аддонов; начинается с `<id аддона>_` (иначе отказ `"prefix"`) |
| `title` | строка, `nil` — `id` | id строки или текст, до 127 байт: заголовок окна и пункт меню |
| `menu` | строка, `nil` — id аддона | подменю в «Аддоны»: до 3 уровней через `/` (`"Моя группа/Отладка"`), до 127 байт. Каждый уровень — отдельно id строки или текст. Название аддона из манифеста не используется |
| `tooltip` | строка, нет | подсказка пункта меню, id строки или текст, до 511 байт |
| `order` | число, `0` | порядок в подменю: меньший выше, при равном — по заголовку. Пункты подменю стоят выше его вложенных подменю |
| `draw(ui, tool)` | функция, обязательно | содержимое окна: каждый кадр, пока окно открыто и редактор не скрыт |
| `on_open(tool)` | функция, нет | окно открылось, до первого `draw`: пункт меню, `imgui_tool_set_open`, восстановление после перезапуска. Ошибка Lua — окно не открывается, пункт помечен «(ошибка)» |
| `on_close(tool)` | функция, нет | окно закрылось: крестик, пункт меню, `imgui_tool_set_open(id, false)`, `tool.close()`, `unregister_imgui_tool`, ошибка в `draw` |
| `flags` | таблица `{имя = true}`, нет | флаги окна: `auto_resize` (размер по содержимому), `no_resize`, `no_collapse`, `no_scrollbar`, `horizontal_scrollbar`, `menu_bar` (у окна есть своя полоса меню; по умолчанию её нет). Неизвестное имя — отказ |
| `size` | `{w, h}`, нет | размер при первом открытии, числа `>= 0` (`0` — по содержимому). Дальше — как оставил игрок |
| `min_size` | `{w, h}`, нет | наименьший размер окна, числа `>= 0` |
| `pos` | `{x, y}`, нет | позиция при первом открытии (пиксели экрана); с отрицательным числом позицию выбирает ImGui |
| `light` | `"show"` / `"hide"`, `"show"` | рисовать ли окно в режиме `light` |
| `dev_only` | `bool`, `false` | только с `-uidbg` / `-dbg` / `-addon_debug` |
| `save_open` | `bool`, `true` | `false` — не помнить «окно открыто» между запусками и Lua-состояниями |

`opts.owner` — владелец, как у остальных регистраций: по умолчанию аддон текущего `on_load`, вне его — аддон модуля, из которого вызвали.

| Причина отказа | Когда |
|---|---|
| `"bad def"` | `def` не таблица; поле не того типа или длиннее лимита; неизвестный флаг; отрицательный `size` / `min_size`; больше 3 уровней `menu` |
| `"bad id"` | `id` не строка, не `a-z 0-9 _ . -` или не 2–63 байта |
| `"bad draw"` | `draw` не функция |
| `"prefix"` | `id` не начинается с `<id аддона>_` или принадлежит аддону с более длинным id: аддон `gw` не может взять `gw_npc_tool`, если установлен аддон `gw_npc` (как у консольных переменных плагинов). У владельца `unknown` (регистрация вне `on_load` без `opts.owner`, аддон модуля не определён) префикс не нужен, но имя установленного аддона занять нельзя. Строка движка: `... the id must start with "<id>_"` / `... the id belongs to addon '<id>'` |
| `"exists"` | такой `id` уже есть — у другого аддона **или у этого же**: повторная регистрация не заменяет инструмент (сначала `unregister_imgui_tool`) |
| `"owner"` | владелец не годится как id аддона: пустой, длиннее 63 байт, символы `/ [ ] #` или управляющие |
| `"limit"` | 32 инструмента у аддона или 256 у всех |
| `"not supported"` | движок без ImGui-инструментов аддонов |

Каждый отказ — строка в логе: проверки базы — предупреждение `addons.register_imgui_tool(<id>) of [<владелец>]: ...`, проверки движка — `! [addon:<владелец>] addons.register_imgui_tool('<id>'): ...`.

### Остальные функции

| Функция | Что делает |
|---|---|
| `addons.unregister_imgui_tool(id, opts)` | снимает инструмент своего аддона → `true` или `false, "not found" / "owner" / "not supported"`. Открытое окно получает `on_close`, флаг «открыт» стирается. Владелец — как у регистрации (`opts.owner`) |
| `addons.imgui_tool_set_open(id, open, opts)` | открыть (`open = true`) или закрыть окно → `bool`. `opts.show = true` при открытии заодно переводит редактор в `full` (окно сразу видно). `false` — нет такого инструмента или это `dev_only` без ключей. Закрытие — сразу с `on_close`; открытие — `on_open` и окно со следующего кадра редактора. Открытие снимает пометку «(ошибка)» |
| `addons.imgui_tool_is_open(id)` | `true` — окно открыто или запрошено к открытию (сразу после `imgui_tool_set_open(id, true)`) |
| `addons.imgui_tools()` | для диагностики: `{ {id, owner, title, menu, kind, open, state, reason}, ... }` в порядке регистрации. `title` и `menu` — переведённые, `kind` — `"lua"` или `"plugin"`, `state` — `"ok"`, `"failed"` (упал, `reason` — первая строка ошибки) или `"hidden"` (`dev_only` без ключей) |
| `addons.imgui_editor_state([state])` | без аргумента — состояние редактора `"hidden"` / `"full"` / `"light"`. С аргументом — перейти в него со следующего кадра (возвращает текущее); неизвестное имя — `false, "bad state"` |
| `addons.imgui_available()` | `true` — движок умеет ImGui-инструменты и консоль `addon_imgui_tools` не `0` |

### Таблица tool

`tool` — одна постоянная таблица на регистрацию: приходит в `draw`, `on_open`, `on_close`, каждый кадр та же (без выделения памяти). Методы зовутся через точку (`tool.close()`, `tool.defer(fn)`); через двоеточие (`tool:defer(fn)`) тоже работает.

| Поле / метод | Что это |
|---|---|
| `tool.id`, `tool.owner` | id инструмента и аддон-владелец |
| `tool.light` | `true` — редактор в режиме `light`: окно прозрачное, ввода нет |
| `tool.first` | `true` — первый `draw` после открытия окна |
| `tool.dt` | секунды реального времени с прошлого кадра |
| `tool.in_game` | уровень загружен и актор есть; в главном меню `false` |
| `tool.state` | пустая таблица для своих полей аддона; живёт, пока жива регистрация |
| `tool.close()` | закрыть окно (сразу, с `on_close`) |
| `tool.defer(fn)` | `fn()` выполнится в начале следующего кадра, вне окна ImGui (и в главном меню тоже). Для действий с миром, сейва, смены уровня, консольных команд (например `vid_restart`). Ожидающих функций — до 1024 у всех инструментов (больше — ошибка Lua). `fn` зовётся защищённо: ошибка — строка `! [addon:<владелец>] ImGui tool '<id>' defer failed:` со стеком. `addon_reload` и новое Lua-состояние ожидающие функции снимают |
| `tool.set_title(text)` | новый заголовок: id строки или текст, до 127 байт (длиннее — ошибка Lua). Окно остаётся на месте |

### Правила draw

- **`draw` — только UI и чтение игры.** Он идёт в главном потоке внутри кадра ImGui, параллельно может идти подготовка рендера. Менять мир (спавн, удаление, телепорт, сейв, смена уровня) — через `tool.defer`. `Begin` / `End` окна не зовите: окно уже открыто.
- **Каждый кадр.** Состояние держите в модуле или в `tool.state`; тяжёлое (обход объектов, чтение конфигов) — по кнопке или раз в несколько кадров.
- **`ui` — только внутри `draw`**, не сохраняйте её для других мест: см. «[Правила ui](#правила-ui)».
- **Ошибка Lua в `draw`** ловится движком: строка `! [addon:<владелец>] ImGui tool '<id>' draw (the window is closed) failed:` со стеком (стек — первые 3 ошибки одного владельца и действия, дальше только счётчик), окно закрывается и получает `on_close`, пункт меню помечен «(ошибка)» (строка `st_imgui_tool_failed`) с текстом ошибки в подсказке. Остальные окна рисуются, аддон не помечается `failed`. Открыть окно снова — пометка снимается. Ошибка в `on_open` — `... on_open (the window is not opened) failed:`, окно не открывается, пометка та же; ошибка в `on_close` — `... on_close failed:`, окно всё равно закрыто.
- **Время.** `addon_perf 1` показывает время `draw` в отчёте строкой `imgui:<id>`. Закрытое окно и скрытый редактор `draw` не зовут.

### Хоткей

Своего поля для клавиши нет: используйте группу клавиш аддона ("[Группы клавиш в «Управлении»](#группы-клавиш-в-управлении)") — так клавиша видна игроку в «Управлении» и переназначается.

```lua
function on_load(ctx)
  -- ... addons.register_imgui_tool{id = "my_debug_tool", ...} - как выше
  addons.register_key_group({
    id = "my_debug",
    title = "st_my_debug_keys",                 -- заголовок группы в «Управлении»
    actions = {
      { id = "tool", label = "st_my_debug_key_tool", key = "DIK_F7", fn = function(state)
        if state == 1 then -- 1 - клавиша нажата (fn группы база зовёт только в игре, не в главном меню)
          -- переключить окно; show = true - заодно показать редактор (full), иначе окно откроется скрытым
          addons.imgui_tool_set_open("my_debug_tool", not addons.imgui_tool_is_open("my_debug_tool"), {show = true})
        end
      end },
    },
  })
end
```

Пока редактор в `full`, клавиатуру получает он, а не игра: клавиша группы не сработает. Закрыть окно в `full` — крестиком, пунктом меню или F10 (в `light` и `hidden` клавиша работает). Смена состояния редактора (`show = true`, `imgui_editor_state(state)`) применяется со следующего кадра.

### Сохранение

- **«Окно открыто»** движок пишет в `imgui.ini` (`GlobalWar\appdata\imgui.ini`) строками `[GWAddonTool][<владелец>/<id>]` + `Open=1`. Окно, открытое при выходе, после запуска снова открыто (`on_open` придёт, когда редактор покажут). Строки хранятся и для инструментов, которых сейчас нет (аддон выключен), — вернутся вместе с аддоном. `save_open = false` — флаг не пишется и не применяется.
- **Позицию и размер** хранит сам ImGui по имени окна `"<заголовок>###gw.<владелец>.<id>"`: часть после `###` не зависит от заголовка, поэтому смена языка и `tool.set_title` окно не сдвигают.
- Свои данные аддон хранит не в ImGui, а в `addons.state` / `addons.user_data` / опциях.

### Локализация

`title`, `menu` (каждый уровень) и `tooltip` — id строки или готовый текст. Движок переводит их при регистрации и заново при смене языка (`on_localization_change`). Тексты, которые `draw` берёт через `game.translate_string` каждый кадр, тоже меняются сами. Подписка на `on_localization_change` нужна, только если аддон собрал строки заранее и держит их в модуле.

### Владелец, addon_reload, новое Lua-состояние

- **`addon_reload <id>`** и упавший `on_load` снимают инструменты аддона **тихо**: без `on_close`, флаг «открыт» остаётся. В логе на каждый — `* [addon:<id>] ImGui tool '<tool>' removed with the registrations of the addon`. Если остались инструменты владельца, зарегистрированные в обход фасада, движок снимает и их: `* [addon:<id>] addon_reload: N ImGui tool(s) removed` (строка есть, только когда что-то осталось). Новый `on_load` регистрирует инструменты снова — открытые окна снова открыты.
- **Новое Lua-состояние** (загрузка сейва, новая игра, смена контента) снимает все Lua-инструменты, флаги «открыт» остаются. `on_load` регистрирует их заново, окна открываются.

### Старый движок

На старой сборке игры функции `addons.register_imgui_tool` может не быть вовсе: проверяйте `if addons.register_imgui_tool then`, как в примере выше. На движке без ImGui-инструментов `register_imgui_tool`, `unregister_imgui_tool`, `imgui_tool_set_open`, `imgui_editor_state` возвращают `false, "not supported"`, `imgui_tool_is_open` и `imgui_available` — `false`, `imgui_tools()` — пустую таблицу.

### Функции ui

Таблица `ui` — функции ImGui для `draw`: первый аргумент `draw(ui, tool)`. Глобала `imgui` нет. Имена и порядок аргументов — как в C++ ImGui (`ui.SliderFloat` — `ImGui::SliderFloat`), поэтому документация и примеры ImGui читаются один в один; отличия — в правилах ниже. Пример со всеми группами — тест-аддон `GlobalWar\addons\tests\test_imgui_tools` (окно «Тест: виджеты»), разбор по шагам — "[Как сделать: свой отладочный инструмент на ImGui](../howto/imgui_tools/)".

#### Правила ui

- **Только внутри `draw`.** Вне его (`level_on_frame`, `actor_on_frame`, таймер, событие, `tool.defer`, сохранённая таблица `ui`) любая функция — ошибка Lua `ui.<Имя>: only inside draw of an ImGui tool`, а не падение игры.
- **`value, changed`.** Виджет со значением возвращает новое значение и признак «изменилось в этом кадре»: `v = ui.SliderInt("Радиус", v, 5, 200)`. Векторы — по компонентам: `x, y, z, changed = ui.SliderFloat3("Позиция", x, y, z, -100, 100)`. Кнопки, `Selectable`, `MenuItem`, `TreeNode`, `CollapsingHeader`, `Begin*` возвращают `bool`, как в C++.
- **Пары `Begin*` / `End*` и `Push*` / `Pop*`.** Движок ведёт свой стек пар окна:
  - `End*` всегда: `BeginChild`/`EndChild` (даже если `BeginChild` вернул `false`), `BeginGroup`/`EndGroup`, `PushID`/`PopID`, `PushStyleColor`/`PopStyleColor`, `PushStyleVar`/`PopStyleVar`, `PushItemWidth`/`PopItemWidth`, `PushTextWrapPos`/`PopTextWrapPos`, `BeginDisabled`/`EndDisabled`, `Indent`/`Unindent`;
  - `End*` **только если `Begin*` вернул `true`**: `BeginTable`, `BeginCombo`, `BeginListBox`, `BeginMenuBar`, `BeginMenu`, `BeginPopup`, `BeginPopupModal`, `BeginPopupContextItem` (все — `EndPopup`), `BeginTooltip` / `BeginItemTooltip` (`EndTooltip`), `BeginTabBar`, `BeginTabItem`, `TreeNode` / `TreeNodeEx` (`TreePop`; у `TreeNodeEx` с `ui.TreeNodeFlags.NoTreePushOnOpen` — без `TreePop`);
  - `End*` без своей пары или не в том порядке — ошибка Lua с понятным текстом: `ui.EndTable: EndTable without BeginTable (nothing is open)`, `ui.EndChild: the last open pair is BeginGroup - close it with EndGroup first`;
  - что `draw` оставил открытым, движок закрывает сам в обратном порядке и пишет одно предупреждение на регистрацию: `~ [addon:<владелец>] ImGui tool '<tool>': BeginChild without EndChild (1 pair(s) left open), closed by the engine (this warning is shown once)`. Окно остаётся открытым;
  - ошибка Lua посреди пары (между `BeginTable` и `EndTable`) — пары закрывает движок, окно закрывается, как при любой ошибке `draw`;
  - открытых пар — не больше 64 (`... too many open Begin*/Push* pairs (64)`).
- **Таблицы и вкладки.** `TableNextRow`, `TableNextColumn`, `TableSetColumnIndex`, `TableSetupColumn`, `TableSetupScrollFreeze`, `TableHeadersRow` — только между `BeginTable` и `EndTable`, и таблица должна быть ближайшей из открытых пар-окон (`BeginChild`, `BeginCombo`, `BeginListBox`, `BeginMenu`, `BeginMenuBar`, попапы, подсказки): иначе ошибка `only between BeginTable and EndTable: the innermost open pair is BeginChild ...`. `TableSetupColumn` и `TableSetupScrollFreeze` — до первой строки (`TableNextRow` / `TableNextColumn` / `TableHeadersRow`), столбцов — не больше, чем в `BeginTable`. `BeginTabItem` — прямо внутри `BeginTabBar` (не внутри другой вкладки, не в ячейке таблицы).
- **Тексты — не printf.** `Text`, `TextColored`, `TextDisabled`, `TextWrapped`, `LabelText`, `BulletText`, `SetTooltip`, `SetItemTooltip` выводят строку как есть: `ui.Text("%s%n")` покажет `%s%n`. Числа форматируйте в Lua: `ui.Text(strformat("%.1f м", dist))`.
- **`format` слайдеров, drag и ввода чисел** — ровно одна конверсия своего типа `%[-+ #0][ширина][.точность]<тип>` (флагов не больше 5, ширина и точность — не больше 2 цифр: `%08.3f` можно, `%.100f` нельзя) и любой текст вокруг, `%%` — знак процента, до 64 байт. Тип: у `*Float*` и `SliderAngle` — `f F e E g G`, у `*Int*` — `d i u x X`. Модификаторы длины (`%lf`), `*`, `%s`, `%n`, две конверсии — плохой формат: берётся формат по умолчанию (`"%.3f"`, `"%d"`, у `SliderAngle` — `"%.0f deg"`), в лог — одно предупреждение на регистрацию `~ [addon:<владелец>] ImGui tool '<tool>': the format "..." is not one float conversion ...` (у `*Int*` — `integer conversion`).
- **Метки — это ID.** ImGui различает виджеты окна по метке: две кнопки «OK» в одном окне — один ID. Часть метки после `##` не видна, но входит в ID: `"OK##save"`, `"OK##load"`, `"##radius"` (без видимого текста). Переведённую метку тоже дополняйте `##`: ID не меняется со сменой языка. Одинаковые метки в цикле разводите `PushID(i)` / `PopID()`. Метка длиннее 1024 байт обрезается.
- **Флаги** — константы `ui.<Группа>.<Имя>` с именами ImGui (`ImGuiTableFlags_Borders` → `ui.TableFlags.Borders`); значения — ImGui этого движка, поэтому пишите имена, а не числа. Комбинируйте `bit.bor(ui.TableFlags.Borders, ui.TableFlags.RowBg)`. Число с битами, которых нет в группе (докинг, сохранение настроек окна, внутренние флаги ImGui), теряет их: одно предупреждение `ui.<Имя>: the flags 0x... are not supported here and are ignored`. Взаимоисключающие флаги (два `Sizing*` у таблицы, `WidthStretch` и `WidthFixed` у столбца, два `Display*` у `ColorEdit`, `NoArrowButton` с `NoPreview` у комбо и т.п.) движок исправляет сам — остаётся один, предупреждение `only one flag of the group ...` или `... does not go with ...`.
- **Индексы.** `current` у `Combo` и `ListBox` — с 1, как у массива Lua: выбранный элемент — `items[current]`, `0` — ничего не выбрано. Столбец `TableSetColumnIndex` — с 0, как в ImGui. `offset` у графиков — с 0.
- **Цвета** — число `0xAARRGGBB` (как у `level.draw_*`; результат `bit.bor` с отрицательным знаком тоже годится) или таблица `{r, g, b[, a]}` чисел `0..1` (`a` по умолчанию `1`).
- **Неверный аргумент** (метка не строка и не число, размер не число, индекс `ui.Col` вне таблицы, `InvisibleButton` с размером `0`) — ошибка Lua, окно закрывается.

| Лимит | Значение |
|---|---|
| текст `Text*`, `LabelText`, `BulletText`, подсказки, `CalcTextSize`, `SetClipboardText` | 64 КиБ (длиннее — обрезается по границе символа UTF-8, предупреждение) |
| метка виджета | 1024 байта |
| буфер `InputText`, `InputTextWithHint` | 16 КиБ (`capacity` больше — обрезается) |
| буфер `InputTextMultiline` | 64 КиБ |
| массив `Combo`, `ListBox` | 1024 элемента (остальные не показываются, предупреждение) |
| массив `PlotLines`, `PlotHistogram` | 4096 значений |
| открытых пар `Begin*` / `Push*` | 64 |
| столбцов `BeginTable` | 1..511 |

Каждое предупреждение (`~ [addon:<владелец>] ImGui tool '<tool>': ...`) пишется один раз на регистрацию: формат, обрезка, флаги, исправленный аргумент, незакрытая пара — каждое своё.

#### Раскладка

| Функция | Возвращает | Что делает |
|---|---|---|
| `SameLine([offset, spacing])` | — | следующий виджет на той же строке; `offset` — от левого края окна, `spacing` — промежуток (по умолчанию из стиля) |
| `NewLine()`, `Spacing()`, `Separator()` | — | пустая строка, небольшой отступ, горизонтальная линия |
| `SeparatorText(label)` | — | линия с текстом |
| `Dummy(w, h)` | — | пустой элемент размера `w × h` |
| `Indent([w])` / `Unindent()` | — | сдвиг вправо; `Unindent` возвращает ширину своего `Indent` (аргумент ему не нужен) |
| `BeginGroup()` / `EndGroup()` | — | группа — один элемент для `SameLine`, `IsItemHovered` |
| `BeginChild(str_id[, w, h, child_flags, window_flags])` / `EndChild()` | `visible` | вложенная область с прокруткой; `w`, `h`: `0` — до края, меньше `0` — до края минус модуль числа. `child_flags` — `ui.ChildFlags` (`true` — `Borders`), `window_flags` — `ui.WindowFlags`. `EndChild` — всегда |
| `SetNextItemWidth(w)` | — | ширина следующего виджета (меньше `0` — до правого края минус модуль числа) |
| `PushItemWidth(w)` / `PopItemWidth()` | — | ширина виджетов до `PopItemWidth` |
| `AlignTextToFramePadding()` | — | текст этой строки — на высоте рамок кнопок и полей |
| `GetContentRegionAvail()` | `w, h` | свободное место до края текущего окна (окна инструмента, `BeginChild`, попапа) |
| `GetWindowSize()` | `w, h` | размер текущего окна |
| `GetCursorPos()` / `SetCursorPos(x, y)` | `x, y` / — | позиция следующего виджета в окне. Окно растёт по виджетам, а не по курсору: после `SetCursorPos` за край поставьте виджет (`Dummy`) |
| `CalcTextSize(text[, hide_after_hash, wrap_width])` | `w, h` | размер текста; `hide_after_hash = true` — без части после `##` |
| `GetTextLineHeight()`, `GetFrameHeight()` | `h` | высота строки текста и виджета с рамкой |

#### Текст

| Функция | Что делает |
|---|---|
| `Text(text)` | строка как есть |
| `TextColored(color, text)` | цветной текст: `0xAARRGGBB` или `{r, g, b[, a]}` |
| `TextDisabled(text)` | серый текст |
| `TextWrapped(text)` | с переносом по правому краю окна |
| `LabelText(label, text)` | значение с подписью справа, как у полей ввода |
| `BulletText(text)`, `Bullet()` | текст с маркером; маркер, следующий виджет — на той же строке |
| `PushTextWrapPos([x])` / `PopTextWrapPos()` | перенос текста по `x` (`0` — по краю окна, меньше `0` — без переноса) |

#### Кнопки

| Функция | Возвращает | Что делает |
|---|---|---|
| `Button(label[, w, h])` | `pressed` | кнопка; `w`, `h`: `0` — по тексту |
| `SmallButton(label)` | `pressed` | кнопка без отступов рамки (для строки текста) |
| `InvisibleButton(str_id, w, h[, flags])` | `pressed` | невидимая область-кнопка (размер не `0`; меньше `0` — до края); `flags` — `ui.ButtonFlags` (`MouseButtonRight` — реагировать на правую кнопку) |
| `ArrowButton(str_id, dir)` | `pressed` | кнопка со стрелкой: `ui.Dir.Left` / `Right` / `Up` / `Down` |
| `Checkbox(label, value)` | `value, changed` | флажок |
| `CheckboxFlags(label, flags, flag)` | `flags, changed` | флажок бита(ов) `flag` в числе `flags` |
| `RadioButton(label, active)` | `pressed` | переключатель: `active` — выбран ли он |
| `RadioButton(label, value, button_value)` | `value, changed` | переключатель числа: нажатый ставит `value = button_value` |
| `ProgressBar(fraction[, w, h, overlay])` | — | полоса `0..1`; `w = nil` — на всю ширину; `overlay` — текст вместо процентов |

#### Числа

| Функция | Возвращает |
|---|---|
| `SliderFloat(label, v, min, max[, format, flags])`, `SliderFloat2/3/4(label, v1, ..., vN, min, max[, format, flags])` | `v1, ..., vN, changed` |
| `SliderInt(label, v, min, max[, format, flags])`, `SliderInt2/3/4(...)` | `v1, ..., vN, changed` |
| `SliderAngle(label, radians[, min_degrees, max_degrees, format, flags])` | `radians, changed` — значение в радианах, на экране градусы (по умолчанию `-360..360`) |
| `DragFloat(label, v[, speed, min, max, format, flags])`, `DragFloat2/3/4(label, v1, ..., vN[, speed, min, max, format, flags])` | `v1, ..., vN, changed` — тянуть мышью; `speed` по умолчанию `1`; `min >= max` (по умолчанию `0, 0`) — без границ |
| `DragInt(label, v[, speed, min, max, format, flags])`, `DragInt2/3/4(...)` | `v1, ..., vN, changed` |
| `InputFloat(label, v[, step, step_fast, format, flags])` | `v, changed` — поле ввода; `step > 0` — кнопки `-` / `+` |
| `InputFloat2/3/4(label, v1, ..., vN[, format, flags])` | `v1, ..., vN, changed` |
| `InputInt(label, v[, step, step_fast, flags])` | `v, changed` (по умолчанию шаги `1` и `100`) |

`flags` слайдеров и drag — `ui.SliderFlags` (`AlwaysClamp`, `Logarithmic`, `NoInput`...; `WrapAround` — только у `Drag*`), ввода чисел — `ui.InputTextFlags` (подходящие: `ReadOnly`, `AutoSelectAll`, `CharsHexadecimal`...). Ctrl+клик по слайдеру — ввод числа с клавиатуры.

#### Ввод текста

| Функция | Возвращает | Что делает |
|---|---|---|
| `InputText(label, text[, capacity, flags])` | `text, changed` | строка ввода. `capacity` — сколько байт может быть в тексте (UTF-8: кириллица — 2 байта на букву), `nil` — длина текста + 256; до 16 КиБ |
| `InputTextWithHint(label, hint, text[, capacity, flags])` | `text, changed` | то же с подсказкой, пока поле пустое |
| `InputTextMultiline(label, text[, capacity, w, h, flags])` | `text, changed` | многострочное поле; `capacity = nil` — длина текста + 4 КиБ; до 64 КиБ |

Пока текст не изменился, возвращается та же строка, что пришла (новая строка Lua не создаётся). Текст длиннее `capacity` показывается обрезанным (предупреждение). Пока поле редактируется, действует `capacity` момента активации: с `capacity = nil` за одно редактирование можно дописать до 256 байт (у многострочного — до 4 КиБ), после потери фокуса — снова. `flags` — `ui.InputTextFlags`: `EnterReturnsTrue` (`changed` — только по Enter, но введённый текст возвращается и без Enter), `ReadOnly`, `Password`, `CharsDecimal`, `AutoSelectAll`, `WordWrap` (только многострочное)...

#### Выбор

| Функция | Возвращает | Что делает |
|---|---|---|
| `Combo(label, current, items[, popup_max_height_in_items])` | `current, changed` | выпадающий список из массива строк (числа показываются как текст); `current` — с 1 |
| `BeginCombo(label, preview[, flags])` / `EndCombo()` | `open` | свой выпадающий список: внутри — `Selectable`; `preview` — текст в закрытом поле; `flags` — `ui.ComboFlags` |
| `Selectable(label[, selected, flags, w, h])` | `pressed` | выбираемая строка (в комбо, списке, таблице); `flags` — `ui.SelectableFlags` (`SpanAllColumns` — на всю строку таблицы) |
| `ListBox(label, current, items[, height_in_items])` | `current, changed` | список из массива; `current` — с 1 |
| `BeginListBox(label[, w, h])` / `EndListBox()` | `open` | свой список: внутри — `Selectable` |

#### Цвет

| Функция | Возвращает |
|---|---|
| `ColorEdit3(label, r, g, b[, flags])`, `ColorEdit4(label, r, g, b, a[, flags])` | `r, g, b[, a], changed` (`0..1`) |
| `ColorEdit3/4(label, 0xAARRGGBB[, flags])` | `0xAARRGGBB, changed` (`ColorEdit3` сохраняет байт альфы) |
| `ColorEdit3/4(label, {r, g, b[, a]}[, flags])` | `changed` — таблица меняется на месте |
| `ColorButton(desc_id, color[, flags, w, h])` | `pressed` — цветной квадрат, цвет в подсказке |

`flags` — `ui.ColorEditFlags` (`NoAlpha`, `NoInputs`, `AlphaBar`, `DisplayHex`, `PickerHueWheel`...).

#### Деревья

| Функция | Возвращает | Что делает |
|---|---|---|
| `TreeNode(label)` | `open` | узел дерева; `TreePop()` — только если вернул `true` |
| `TreeNodeEx(label[, flags])` | `open` | узел с `ui.TreeNodeFlags` (`DefaultOpen`, `Leaf`, `Framed`, `SpanAvailWidth`...). С `NoTreePushOnOpen` — без `TreePop` |
| `TreePop()` | — | конец открытого узла |
| `CollapsingHeader(label[, flags])` | `open` | заголовок-раздел; `TreePop` не нужен |
| `CollapsingHeader(label, visible[, flags])` | `open, visible` | с кнопкой закрытия: `visible = false` — заголовок не показывается |
| `SetNextItemOpen(open[, cond])` | — | раскрыть / свернуть следующий узел; `cond` — `ui.Cond` (`Once` — один раз, `Always` — каждый кадр) |

#### Вкладки

| Функция | Возвращает | Что делает |
|---|---|---|
| `BeginTabBar(str_id[, flags])` / `EndTabBar()` | `open` | полоса вкладок; `flags` — `ui.TabBarFlags` (`Reorderable`, `FittingPolicyScroll`...) |
| `BeginTabItem(label[, open, flags])` / `EndTabItem()` | `selected, open` | вкладка; `EndTabItem` — только если `selected == true`. `open` (`bool`) — у вкладки есть крестик, `false` — вкладка не показывается; `nil` — без крестика. `flags` — `ui.TabItemFlags` |

#### Таблицы

| Функция | Возвращает | Что делает |
|---|---|---|
| `BeginTable(str_id, columns[, flags, outer_w, outer_h, inner_width])` / `EndTable()` | `open` | таблица на `columns` столбцов (1..511); `flags` — `ui.TableFlags` (`Borders`, `RowBg`, `Resizable`, `ScrollY` — с высотой `outer_h`, `Sortable` показывает стрелки, но порядок сортировки в v1 не читается) |
| `TableSetupColumn(label[, flags, init_width_or_weight, user_id])` | — | заголовок и настройки столбца (`ui.TableColumnFlags`: `WidthFixed`, `WidthStretch`, `NoResize`, `DefaultHide`...); ширина без `Sizing*` у таблицы делает столбец фиксированным |
| `TableSetupScrollFreeze(columns, rows)` | — | столбцы слева и строки сверху не прокручиваются |
| `TableHeadersRow()` | — | строка заголовков из `TableSetupColumn` |
| `TableNextRow([row_flags, min_height])` | — | новая строка; `row_flags` — `ui.TableRowFlags` |
| `TableNextColumn()` | `visible` | следующая ячейка (после последнего столбца — новая строка) |
| `TableSetColumnIndex(column)` | `visible` | ячейка столбца `column` (с 0; вне `0..columns-1` — ошибка Lua) |

#### Графики

| Функция | Что делает |
|---|---|
| `PlotLines(label, values[, offset, overlay, scale_min, scale_max, w, h])` | линия по массиву чисел (до 4096); `offset` — первое значение (кольцевой буфер, с 0); `scale_min`, `scale_max` — `nil` — по значениям |
| `PlotHistogram(label, values[, ...])` | гистограмма, аргументы те же |

#### Подсказки и попапы

| Функция | Возвращает | Что делает |
|---|---|---|
| `SetTooltip(text)` | — | подсказка у мыши в этом кадре |
| `SetItemTooltip(text)` | — | подсказка последнего виджета, когда на него навели |
| `BeginTooltip()`, `BeginItemTooltip()` / `EndTooltip()` | `open` | своя подсказка с виджетами; `BeginItemTooltip` — только когда навели на последний виджет |
| `OpenPopup(str_id[, flags])` | — | открыть попап (один раз, например по кнопке, — не каждый кадр) |
| `BeginPopup(str_id[, window_flags])` | `open` | содержимое попапа; `EndPopup()` — только после `true` |
| `BeginPopupModal(name[, open, window_flags])` | `visible, open` | модальное окно (блокирует остальные); `open` (`bool`) — с крестиком. `EndPopup()` — только если `visible` |
| `BeginPopupContextItem([str_id, flags])` | `open` | меню по щелчку (правой кнопкой) по последнему виджету; без `str_id` у виджета должен быть ID (не после `Text`) |
| `EndPopup()` | — | конец попапа |
| `CloseCurrentPopup()` | — | закрыть попап изнутри (`EndPopup` всё равно зовётся) |
| `IsPopupOpen(str_id[, flags])` | `bool` | попап открыт; `flags` — `ui.PopupFlags` (`AnyPopupId` — любой, `str_id` не нужен) |

#### Буфер обмена

| Функция | Что делает |
|---|---|
| `SetClipboardText(text)` | кладёт текст в буфер обмена ОС (как Ctrl+C): строки конфига, id, координаты для вставки в редактор или чат. До 64 КиБ — длиннее обрезается по границе символа UTF-8 с одним предупреждением |

**Только запись.** Читать буфер обмена аддон не может: `GetClipboardText` нет и не будет — в буфере может лежать то, что игрок скопировал в другой программе (пароль, личный текст). Вставка в поле ввода ImGui (Ctrl+V) работает сама. На движке без функции (`ui.SetClipboardText == nil`) покажите текст в поле `InputTextMultiline` с `ui.InputTextFlags.ReadOnly`: игрок выделит его и нажмёт Ctrl+C.

```lua
-- Кнопка «Скопировать»: на старом движке функции нет - строки остаются в поле только для чтения
if ui.Button(tr("st_my_copy") .. "##copy") then
  copied_text = make_lines() -- собрать текст по нажатию, а не каждый кадр
  if ui.SetClipboardText then
    ui.SetClipboardText(copied_text)
  end
end
if copied_text then
  ui.InputTextMultiline("##lines", copied_text, nil, -1, 120, ui.InputTextFlags.ReadOnly)
end
```

#### Меню окна

У окна должна быть полоса меню: `flags = {menu_bar = true}` при регистрации, иначе `BeginMenuBar` вернёт `false`.

| Функция | Возвращает | Что делает |
|---|---|---|
| `BeginMenuBar()` / `EndMenuBar()` | `open` | полоса меню окна |
| `BeginMenu(label[, enabled])` / `EndMenu()` | `open` | меню (и подменю внутри меню) |
| `MenuItem(label[, shortcut, selected, enabled])` | `pressed` | пункт; `shortcut` — только текст (клавишу не назначает), `selected` — галочка. Переключать: `if ui.MenuItem("X", nil, on) then on = not on end` |

#### Состояние виджета и окна

| Функция | Возвращает |
|---|---|
| `IsItemHovered([flags])` | мышь над последним виджетом; `flags` — `ui.HoveredFlags` (для виджета: `ForTooltip`, `AllowWhenDisabled`, `DelayShort`...) |
| `IsItemActive()` | виджет нажат / редактируется |
| `IsItemClicked([mouse_button])` | по виджету щёлкнули в этом кадре; `ui.MouseButton.Left` (по умолчанию) / `Right` / `Middle` |
| `IsItemEdited()` | значение изменилось в этом кадре |
| `IsItemDeactivatedAfterEdit()` | редактирование закончилось с изменением — момент применить значение |
| `IsWindowFocused([flags])`, `IsWindowHovered([flags])` | текущее окно в фокусе / под мышью; `ui.FocusedFlags`, `ui.HoveredFlags` (для окна: `ChildWindows`, `RootAndChildWindows`...) |
| `SetKeyboardFocusHere([offset])` | — : фокус клавиатуры следующему виджету (текст поля выделяется целиком) |
| `SetItemDefaultFocus()` | — : последний виджет выбран по умолчанию при открытии попапа / комбо |

#### ID и стиль

| Функция | Что делает |
|---|---|
| `PushID(id)` / `PopID()` | `id` — строка или число: ID виджетов внутри уникальны для каждого `id` (одинаковые метки в цикле) |
| `PushStyleColor(idx, color)` / `PopStyleColor([count])` | цвет стиля: `idx` — `ui.Col` (`Text`, `Button`, `FrameBg`...), `color` — `0xAARRGGBB` или `{r, g, b[, a]}` |
| `PushStyleVar(idx, x[, y])` / `PopStyleVar([count])` | размер стиля: `idx` — `ui.StyleVar`; у парных (`FramePadding`, `ItemSpacing`...) — `x, y` (`y = nil` — как `x`) |
| `BeginDisabled([disabled])` / `EndDisabled()` | виджеты внутри серые и не принимают ввод (`disabled = true` по умолчанию); `EndDisabled` — всегда |

`PopStyleColor(count)` и `PopStyleVar(count)` снимают `count` записей по одной: каждая должна быть своей парой.

#### Константы

| Таблица | Для чего |
|---|---|
| `ui.WindowFlags` | `window_flags` у `BeginChild`, `BeginPopup`, `BeginPopupModal`: `NoTitleBar`, `NoResize`, `NoMove`, `NoScrollbar`, `NoScrollWithMouse`, `NoCollapse`, `AlwaysAutoResize` (не у `BeginChild`), `NoBackground`, `NoMouseInputs`, `MenuBar`, `HorizontalScrollbar`, `AlwaysVerticalScrollbar`, `AlwaysHorizontalScrollbar`, `NoNavInputs`, `UnsavedDocument`, `NoDecoration` |
| `ui.ChildFlags` | `BeginChild`: `Borders`, `AlwaysUseWindowPadding`, `ResizeX`, `ResizeY`, `AutoResizeX`, `AutoResizeY`, `AlwaysAutoResize`, `FrameStyle`, `NavFlattened` |
| `ui.TableFlags`, `ui.TableColumnFlags`, `ui.TableRowFlags` | таблицы (все публичные флаги ImGui, кроме состояний столбца `Is*`) |
| `ui.TreeNodeFlags` | `TreeNodeEx`, `CollapsingHeader` |
| `ui.InputTextFlags` | ввод текста и чисел (без `Callback*`) |
| `ui.SliderFlags` | слайдеры и drag |
| `ui.ColorEditFlags` | `ColorEdit3/4`, `ColorButton` |
| `ui.SelectableFlags`, `ui.ComboFlags` | `Selectable`, `BeginCombo` |
| `ui.TabBarFlags`, `ui.TabItemFlags` | вкладки |
| `ui.Cond` | `SetNextItemOpen`: `Always`, `Once`, `FirstUseEver`, `Appearing` |
| `ui.HoveredFlags`, `ui.FocusedFlags` | `IsItemHovered`, `IsWindowHovered`, `IsWindowFocused` |
| `ui.PopupFlags` | `OpenPopup`, `BeginPopupContextItem`, `IsPopupOpen` |
| `ui.ButtonFlags` | `InvisibleButton` |
| `ui.Dir`, `ui.MouseButton` | `ArrowButton`; `IsItemClicked` |
| `ui.Col`, `ui.StyleVar` | `PushStyleColor`, `PushStyleVar` |

**Не привязаны** (и не будут в v1): `Begin` / `End` окна (их делает движок), демо и метрики ImGui, чтение буфера обмена (`GetClipboardText`; запись — `SetClipboardText`), открытие URL, настройки `imgui.ini`, докинг, шрифты, глобальный стиль (`GetStyle`), логирование ImGui, `SetNextWindow*` (окно уже открыто). Время кадра — `tool.dt`. Позже (v2, по запросам авторов): свои примитивы (`DrawList`), картинки (`Image`), сортировка таблиц, опрос клавиш.

## UI-кит мода для аддонов (`addons.ui`)

Кит базы (`gamedata\scripts\gw_ui\`) доступен через `addons.ui`. Фасад `gw_ui_api.script` загружается при первом обращении. Аддон создаёт окно, выбирает его разметку и подключает нужные контролы кита.

| Поле | Что это |
|---|---|
| `addons.ui.theme` | активная тема кита |
| `addons.ui.themes.core` | штатная тема кита |
| `addons.ui.themes.derive(parent, overrides)` | создаёт тему или возвращает `nil, reason` |
| `addons.ui.themes.window(opts[, parent])` | выбирает тему окна без создания экрана. По умолчанию родитель — активная тема |
| `addons.ui.draw` | примитивы на `CUIStatic`: `fill`, `surface`, `frame`, `line`, `image`, `text`, `crop`, `animation`, `sheen`, `panel`, `progress` |
| `addons.ui.layout` | масштаб экрана (`fit`, `rect`) и шаги строк и колонок |
| `addons.ui.controls` | контролы, фокус и клавиатура: `update(owner)`, `on_keyboard(owner, dik, action[, native_keyboard])`, `suspend(owner)`, `release(owner)`, `set_active_group`, `focused`, `set_focus` |
| `addons.ui.anim` | время анимации: `ease`, `now`, `tween`, `moving`, `snap`, `pulse`, `sheen` |
| `addons.ui.atlas` | кэш текстурных узлов: `register`, `source_size`, `use`, `rect`, `reset`, `size`, `frame`, `crop`, `sheen` |
| `addons.ui.kit` | точка входа кита (`kit.init`, `kit.controls`, `kit.theme` …) |
| `addons.ui.init`, `.toggle`, `.track`, `.switch`, `.combo`, `.list`, `.edit`, `.button`, `.selection_card`, `.radio`, `.scroll_view` | конструкторы кита; первый аргумент — `ctx` экрана (`screen.ctx`) |
| `addons.ui.templates` | доступ к профильным шаблонам `gw_ui.xml`: `new(profile[, xml])` |
| `addons.ui.native.window(id[, parent])` | [Адаптер темы для нативных элементов](#оформление-нативных-элементов) |
| `addons.ui.xml_view(screen, source_xml_or_filename)` | смешанный view по XML аддона: кит рисует кнопки/поля/панели поверх узлов исходного XML |
| `addons.ui.screen(owner, opts)` | экран кита для окна аддона: то же, что `kit.init(opts)`, но `owner` подставлен, а экран запомнен за окном |
| `addons.ui.screens(owner)` | экраны окна (копия списка; у окна без экранов — пустая таблица) |
| `addons.ui.release(owner)` | снять контролы окна (`kit.controls.release`) и забыть его экраны → число снятых с учёта экранов |

`opts` у `screen`: `parent` (корневое окно экрана — обязателен: без него `screen` пишет строку в лог и отдаёт `nil`, рисовать было бы некуда), `popup` (окно, в котором раскрываются списки комбо — диалог экрана, не строка), `width` / `height` (размер макета экрана) или `sx` / `sy` (масштаб), `group` (id группы строк для клавиатурного фокуса), `on_change(ctrl, reason)` (значение контрола изменено игроком; у списка `reason = "double_click"` — второй клик по той же строке в пределах 250 мс, как двойной клик движка), `absolute(ctrl)` (место контрола в окне `popup` — нужно только комбо). Таблица вызывающего не меняется.

Если в конструктор контрола передан `on_change(ctrl, reason)`, кит вызывает его вместо обработчика экрана. Например, у флажка и трека ниже разные обработчики.

### Темы UI-кита

Игрок выбирает активную тему через [слот ui.theme](../slots/#тема-интерфейса-gw_ui). Готовые темы считайте доступными только для чтения. `addons.ui.themes.derive(parent, overrides)` принимает уже полученную тему как `parent` или `nil` для активной. Карты объединяются по ключам, массивы заменяются целиком. При неверных данных, неизвестном пресете или цикле функция возвращает `nil, reason`.

`opts.theme` у экрана и контролов принимает имя пресета из `styles` (или `"core"`), таблицу переопределений с необязательным `extends` либо готовую тему, возвращённую `derive`. Готовая таблица темы применяется целиком. Ошибка при применении правила или `opts.theme` записывается с меткой `[ui.theme]`, текущая тема этого объекта сохраняется.

- `addons.ui.screen(owner, opts)` сначала ищет `windows[opts.theme_id]` в активной теме и затем применяет `opts.theme`. Результат доступен как `screen.theme` и передаётся контролам через `screen.ctx.theme`.
- Конструктор контрола берёт тему из `ctx.theme` и применяет по порядку `controls[тип]`, `elements[opts.theme_id]` и `opts.theme`. Например, `controls.button` действует на обычные кнопки кита. `opts.theme_id` выбирает конкретный экземпляр.
- `opts.style` у кнопки может быть именем из `button` или таблицей. У таблицы с `extends` базой служит одноимённый пресет из `button`. При неизвестном имени или цикле используется `row`.
- Явные параметры конструктора имеют приоритет над поддерживаемыми `defaults`. Например, `defaults.size` задаёт шаблон подписи кнопки, а `size` в вызове конструктора его переопределяет. `template.text16 = "text18"` подставляет другой XML-узел, когда отрисовка запрашивает шаблон `text16`.
- `colors.toggle_selected` задаёт фон включённого `toggle` в стиле `row`. Прежняя запись Lua `{toggle_selected={38,36,31}}` остаётся рабочей. Используйте один способ в пределах одного правила. У дочернего правила свой выбор.
- `list`, `combo` и `edit` берут цвет фона из `control.fill`. По умолчанию это имя `field`. Например, `controls={list={control={fill="selected"}}}` меняет фон только у списков. Штатные рамка и непрозрачность списка сохраняются.
- У `track` со стилем `influence` поля `influence.edge`, `top_alpha` и `bottom_alpha` задают RGB кромок и непрозрачность верхней и нижней линий от 0 до 255.
- `addons.ui.templates.text_template(xml, theme, name)` возвращает имя шаблона для передачи в `xml:InitStatic`. Передавайте XML окна, готовую тему и исходный ключ, например `"text22"`. В `draw:text` и `draw:font` выбор уже встроен. При проверке кит учитывает префикс `templates.new(profile)`. Если проверка отклоняет замену, кит оставляет исходное имя и один раз предупреждает о замене в логе с меткой `[ui.theme]`.

В `controls` доступны `toggle`, `track`, `switch`, `radio`, `combo`, `list`, `edit`, `button`, `selection_card`, `scroll_view`, `panel`, `label` и `image`. Для собственной отрисовки `screen.draw:scope("panel", {theme_id="details"})` возвращает объект с применёнными правилами. Он использует общий кэш узлов экрана, поэтому задавайте разные ID узлов. Цвета внутри такой области берите из `drawer.theme`.

```lua
local ui = addons.ui
local local_theme, reason = ui.themes.derive(nil, {
  colors = {ink = {225, 239, 255}},
  defaults = {size = "text18"},
})
if not local_theme then
  utils.warn("[my_addon] %s", reason)
  return
end

local screen = ui.screen(self, {parent = self, theme = local_theme})
self.apply = ui.button(screen.ctx, {
  theme_id = "my_addon_apply",
  text = GetString("ui_mm_apply"),
  style = {extends = "action", edge = "ink"},
  size = "text22",
})
```

В примере локальная тема окна наследует активную тему и переопределяет цвет и шаблон подписи. У кнопки задан свой шаблон `text22`. Для шаблонов кита экран принимает `file` или `xml`. Нативные XML-контролы сохраняют своё оформление, пока код окна явно не подключит оформление кита.

### Состояния и части контролов

В `parts` задаётся обычное оформление частей контрола. В `states` меняются отдельные свойства тех же частей. Обе таблицы работают в Lua и в `gw_theme.ltx`. Для окна сначала применяются `windows[id]` и локальная тема окна. Для контрола поверх них действуют `controls[тип]`, `elements[id]` и `opts.theme`. В каждом правиле можно наследовать именованный стиль через `extends`.

Кит берёт за основу отрисовку пресета. Для каждого свойства он применяет `parts`, затем активные состояния в порядке `selected → focus → hover → pressed`. Последнее указанное значение побеждает. У заблокированного элемента остаются `parts`, `selected` при наличии и `disabled`. Например, нажатие может менять только текст, сохраняя рамку наведения. Фокус клавиатуры и наведение мыши имеют разные правила. Без них остаётся штатная анимация.

| Свойство части | Значение |
|---|---|
| `color` | Имя из `colors` или тройка RGB. В Lua подойдёт `{85,150,180}`, в LTX — `85,150,180`. |
| `alpha` | Непрозрачность от 0 до 255. Ноль полностью скрывает рисунок, доступность контрола сохраняется. |
| `size` | Ключ XML-шаблона для текста. Явный `opts.size` важнее размера `caption`. |
| `texture` | Имя из `texture` для картинок и текстурных заливок. Собственная иконка предмета в сетке сохраняет игровой источник. |

Значение `false` у свойства отменяет унаследованное переопределение и возвращает значение отрисовщика. У кнопки `button:SetTextColor(argb)` фиксирует итоговый цвет при любом состоянии и повторной отрисовке. `button:ResetTextColor()` и `button:SetTextColor(nil)` сразу возвращают цвет текущего состояния. Явные цвет, размер и прозрачность в `xml_view:label` также имеют приоритет.

```lua
local ui = addons.ui
local button = ui.button(screen.ctx, {
  theme_id = "apply",
  style = {extends = "row", caption = "ink"},
  text = GetString("ui_mm_apply"),
  theme = {
    parts = {caption = {color = "gold"}},
    states = {
      focus = {frame = {color = "bronze", alpha = 255}},
      hover = {caption = {color = "white"}},
      pressed = {caption = {color = {85,150,180}}},
      disabled = {caption = {color = "muted", alpha = 160}},
    },
  },
})
```

| Тип | Части и состояния |
|---|---|
| `button`, `selection_card` | `bg`, `frame`, `caption`, у подходящих пресетов `glow`, `inner`, `secondary`. У карточки также `icon`, `icon_bg`, `icon_frame`, `subtitle`, `mark`. `selected` соответствует `SetSelected`, `pressed` действует на время импульса. |
| `toggle` | `box`, `box_on`, `box_frame`, `mark`, `glow`. Для строки также `bg`, `frame`, `caption`, `state`. `selected` означает включённое состояние. |
| `track`, `switch` | В зависимости от профиля `bar`, `bar_fill`, `bar_frame`, `thumb`, `thumb_frame`, `tick`, `glow`, `switch_glow`, `caption`. Перетаскивание даёт `pressed`, включённый переключатель — `selected`. |
| `radio`, `radio_item` | `ring`, `inner`, `dot`, `caption`. Выбор, наведение и блокировка относятся к конкретному варианту. Можно передать `items[i].theme_id`. |
| `combo`, `popup`, `combo_row` | Поле использует `bg`, `frame`, `glow`, `caption`, `arrow`. При открытом списке поле получает `selected`. У подложки `popup` есть `bg` и `frame`, у строки — `row_bg` и `caption`. Выбор учитывает позицию предварительного просмотра. Доступен `combo:AddItem(text, value, theme_id)`. |
| `list`, `list_row` | `bg` и `frame` у списка, `row_bg`, `caption`, `detail`, `icon` у строки. Передайте `list:AddTextItem(text, theme_id)` или `list:SetItems(values, theme_ids)`. Массив ключей следует порядку данных. |
| `edit` | `bg`, `frame`, `glow` у поля с подложкой. Кит учитывает фокус клавиатуры и вызовы `CaptureFocus`. В новой сборке вложенное нативное поле принимает `caption`, `caret` и `selection`, а в режиме `bare` также `bg` и `frame`. |
| `scroll_view` | `rail` и `thumb` у индикатора `Screen:scroll` и полосы выпадающего списка. Для `Screen:scroll` используется `template.screen_scroll`. У нативной прокрутки доступны шаблон и ширина. В новой сборке `addons.ui.scroll_view` поддерживает части `native_scroll`, включая `decrement` и `increment`. |
| `panel`, `label`, `image` | `bg`, `frame`, `title` у рисуемой панели. В XML-адаптере панель использует `bg` и `frame`, надпись — `caption`, картинка — `icon`. Вложенные узлы наследуют тему панели и прокрутки через прозрачные контейнеры. |

При ручной отрисовке `screen.draw:scope("label", {theme_id="balance"}):part("caption"):text("row_3", ...)` выбирает оформление по ключу `balance`, а нативный узел — по `row_3`. Для своего интерактивного элемента вызывайте `drawer:state(selected, focus, hover, pressed, disabled):part(name)`. Параметры состояния логические. Вызовите `scope` один раз при создании элемента, затем используйте возвращённый объект. Правила и комбинации состояний кэшируются.

У `Screen:choice(..., thumbnail, opts)` есть `opts.theme_id`, `opts.theme`, части `label`, `arrow`, `icon` и обычная подпись кнопки. `Screen:modal(..., cancel, opts)` допускает `theme_id`, `theme`, `title_id` и `close_id`. У `gallery` и `item_grid` задавайте `theme_id` контейнера, `scroll` с настройками прокрутки и `item_theme_id` для кнопок. Ключ `theme_id` конкретной записи галереи или результата упаковки сетки важнее общего ключа. У карточек есть `icon`, у сетки также `line`, `badge`, `amount`, `patch` и `condition`. При замене записей оформление вычисляется заново из темы контейнера.

Для шкалы состояния предмета `parts.condition` оформляет заполнение, `parts.track` — фон. У карточки достижения заполнению соответствует `parts.progress`, у общей шкалы — `parts.fill`. Нулевое значение скрывает заполнение.

- `screen:paragraph(id, x, y, w, h[, font[, color]])` возвращает прокручиваемый абзац. `paragraph:set(text)` обновляет текст и его высоту. Один `id` адресует текст (`controls.label`, часть `caption`) и прокрутку (`controls.scroll_view`).
- `screen:notice(id, width[, font[, color]])` возвращает уведомление с высотой по тексту и без обработки ввода. `notice:set(text, x, y[, alpha])` показывает его в пределах экрана и пересчитывает позицию при смене текста. `notice:set(nil)` скрывает. Правила `controls.notice` и `elements.<id>` принимают части `bg`, `frame` и `caption`. У обоих методов `font` и `color` задают исходное оформление надписи, которое можно заменить через `parts.caption`.

`addons.ui.templates.load([file])` загружает XML кита. Подстановки `template` и `size`, в том числе при смене состояния, проверяются по уже загруженному документу. Проверка учитывает выбранную разметку, включённые файлы и правки XMLOverride. На старых сборках кит ищет штатные узлы в обоих файлах `gw_ui.xml` и `gw_ui_16.xml` через VFS. Для своего XML на этих сборках проверяйте подстановки самостоятельно.

### Оформление нативных элементов

`addons.ui.native.window(id[, parent])` возвращает адаптер `Skin` для существующих нативных элементов окна. `id` выбирает правило `windows.<id>`, а `parent` задаёт родительскую тему. По умолчанию используется активная тема.

`addons.ui.native.pda_tab(id)` создаёт такой же адаптер с родительской темой `pda`. Его можно использовать при создании скриптовой вкладки до присоединения к окну ПДА.

| Вызов | Действие |
|---|---|
| `skin:bind(node, id[, kind[, part[, role[, opts]]]])` | Накладывает тему после штатной инициализации поддерживаемого элемента. `id` адресует `elements.<id>`. Через `opts.theme_id` можно переопределить ключ, через `opts.theme` добавить локальные правила. `role` задаёт запасное имя цвета палитры для указанной части. |
| `skin:select(node, selected)` | Передаёт логическое состояние `selected` привязанному элементу. |
| `skin:unbind(node)` | Снимает локальный стиль. Вызывайте перед переиспользованием элемента с другими данными. |

Тип по умолчанию — `native_label` с частью `caption`. Если `part` опущен, `native_button` оформляет `caption` и `bg`, `native_static` — `bg`, а `native_frame` и `native_frame_line` — `frame`. Для декоративной картинки можно явно выбрать `icon`. Непрозрачность темы умножается на текущую непрозрачность элемента. При отсутствии значения применяется исходное оформление XML.

Привязку поддерживают `CUIStatic` (включая `CUI3tButton`), `CUIFrameWindow`, `CUIFrameLineWnd` и [составные элементы](../slots/#оформление-составных-нативных-элементов). Вызов `skin:bind(node, id, kind)` применяет все поддерживаемые части составного элемента. Например, `skin:bind(edit, "search", "native_edit")` берёт правила для поля поиска из `elements.search`. Привязывайте выпадающий список, вкладки и числовое поле через их родительский элемент.

Фокус, наведение, нажатие кнопки и блокировку учитывает движок. Состояние `disabled` подавляет `focus`, `hover` и `pressed`, сохраняя `selected`.

Эти три метода требуют новой сборки и возвращают `false`, если соответствующий экспорт отсутствует или `node` не передан. `bind` возвращает результат установки стиля. `select` и `unbind` возвращают `true`, если вызвали экспорт.

| Экспорт движка | Действие |
|---|---|
| `SetUIThemeStyle(node, rows)` | Устанавливает локальный стиль и возвращает `bool`. `rows` — внутренний формат, который подготавливает `skin:bind`. |
| `ClearUIThemeStyle(node)` | Снимает локальный стиль. |
| `SetUIThemeSelected(node, selected)` | Меняет состояние `selected` в привязке темы. |
| `TraceUITheme(node)` | Пишет в лог `[ui.theme]` с провайдером, поколением, ключом, частью, маской состояния и источником оформления. |
| `box:SetThemeId(id)` | Выбирает контекст `windows.message_box.windows.<id>` у `CUIMessageBox` и `CUIMessageBoxEx`. Пустая строка возвращает контекст по имени XML-пресета. |
| `box:TraceTheme()` | Выводит оформление системного диалога и его привязанных элементов в лог `[ui.theme]`. |
| `edit:HasInputFocus()` | Возвращает `true`, если поле захватило ввод. Доступно у `CUICustomEdit` и его наследников, а также у `CUIMultiLineEdit`. |
| `edit:GetCaretColor()`, `edit:SetCaretColor(argb)`, `edit:GetSelectionColor()`, `edit:SetSelectionColor(argb)` | Работают у тех же полей. Методы `Get*` возвращают цвета каретки и фона выделения с учётом темы. Методы `Set*` задают базовые цвета. |
| `edit:GetTextColor()`, `edit:SetTextColor(argb)` | Читают и задают базовый цвет текста. Теперь доступны и у `CUICustomEdit` с наследниками. |
| `view:SetScrollBarVisible(visible)` | Включает или выключает отрисовку полосы `CUIScrollView`. Прокрутка колёсиком продолжает работать. |
| `view:SetScrollBarWidth(width)` | Задаёт явную ширину обычной полосы `CUIScrollView` с приоритетом над темой. Минимум — 1. |
| `bar:SetThemeColorsAllowed(allowed)` | Разрешает теме менять цвет и непрозрачность заполнения `CUIProgressBar`. По умолчанию разрешение выключено. Для XML-шкал его задаёт атрибут `theme_colors="1"`. |

Правила для вложенных нативных элементов кита применяются в порядке `controls.native_edit` или `controls.native_scroll`, затем `controls.edit` или `controls.scroll_view`, затем `elements.<theme_id>` и `opts.theme`. Явный `opts.bar_width` имеет приоритет при расчёте ширины полосы.

Для подписи, RGB которой передаёт игровое состояние, передайте `"$game"` как `role`. Например, `skin:bind(label, "status", "native_label", "caption", "$game")` сохраняет RGB и разрешает менять шрифт и непрозрачность. Нативную шкалу HUD можно подключить через `skin:bind(bar, "capture", "native_progress")`. Значение шкалы задаёт код окна, а переопределение цвета заполнения требует разрешения.

Вызовите `skin:unbind(node)`, чтобы снять локальное оформление контрола. После этого снова может применяться общее правило его нативного типа. Для возврата базовой темы всего слота выполните `slot_select ui.theme core` в главном меню. [Каталог нативных ключей](../slots/#каталог-нативных-ключей) · [Совместимость тем](../slots/#совместимость-тем)

Ключи LTX описаны в справочнике слотов. [Оформление системных диалогов](../slots/#оформление-системных-диалогов), [оформление разговоров, редактора фракций, ПДА и карты](../slots/#оформление-разговоров-редактора-фракций-пда-и-карты), [оформление инвентаря, торговли и обыска](../slots/#оформление-инвентаря-торговли-и-обыска), [оформление HUD, миникарты и сообщений](../slots/#оформление-hud-миникарты-и-сообщений)

### Проверки ресурсов UI

Эти экспорты доступны в новой сборке движка. Перед вызовом проверяйте наличие нужного метода или функции, например `xml.HasTextTemplate ~= nil` или `IsUITextureValid ~= nil`.

| Вызов | Результат |
|---|---|
| `xml:HasNode(path[, index])` | `true`, если в загруженном `CScriptXmlInit` есть указанный элемент. Поиск идёт от текущего локального корня или корня документа. |
| `xml:HasTextTemplate(path[, index])` | Дополнительно проверяет, что у узла есть прямой дочерний `text`, а его атрибут `font` указывает на доступный шрифт. |
| `IsUITextureValid(name, kind)` | Проверяет ресурс без создания контрола или шейдера и возвращает `bool`. Вызов сам по себе работает без предупреждений в логе. |
| `wnd:TrySetThemeTexture(name)` | Проверяет и заменяет текстуру у `CUIFrameWindow`, `CUIFrameLineWnd` или `CUI3tButton`. Вызывайте после штатной инициализации контрола. Метод сам выбирает вид ресурса по типу, ориентации и режиму фона. При отклонённом ресурсе возвращает `false` и сохраняет старую текстуру. Кнопка при успешной замене сохраняет текущее состояние фона. |

У XML-запросов путь разделяется двоеточиями, без пустых сегментов и нулевых байтов. Длина пути от 1 до 199 байт. Целый индекс от 0 до 4294967295 относится к первому сегменту, по умолчанию 0. До `ParseFile`, при неверном аргументе или отсутствии узла результат — `false`. Проверки сохраняют локальный корень. Перед вызовом `Init*` учитывайте его собственные требования к дочерним узлам и длине путей с суффиксами.

Для текстур указывайте имя длиной до 199 байт. Тип `"image"` принимает ID записи атласа или путь к DDS относительно `textures` без расширения. Составные ресурсы требуют записи атласа для каждой части.

| `kind` | Что проверяется |
|---|---|
| `"frame"` | Девять частей `_lt/_t/_rt/_l/_back/_r/_lb/_b/_rb` из одного атласа и совместимые размеры. |
| `"frame_line"`, `"frame_line_vertical"` | Части `_b/_back/_e` одинаковой высоты для горизонтальной рамки или ширины для вертикальной. |
| `"button"` | Четыре состояния `_e/_d/_t/_h` с одинаковыми размерами. |
| `"button_line"`, `"button_line_vertical"` | Линейная рамка для каждого из четырёх состояний. Размеры соответствующих частей совпадают. |

Проверка сверяет заголовок DDS, размер данных для всех заявленных mip-уровней и границы прямоугольников атласа. Поддерживаются одиночные 2D-текстуры до 16384 × 16384, включая распространённые варианты BC1–BC7, RGBA8 и BGRA8, а также старые восьмибитные форматы альфа-канала и яркости. Кубические текстуры, массивы и неизвестные форматы отклоняются. Полное декодирование выполняется при загрузке текстуры. Проверяйте ресурсы при подготовке темы или создании окна, вне отрисовки каждого кадра. `TrySetThemeTexture` вызывается явно для конкретного контрола.

### XML-view по XML аддона

`addons.ui.xml_view(screen, source_xml_or_filename) -> view` создаёт обвязку над XML аддона: `source_xml_or_filename` — уже разобранный `CScriptXmlInit` или имя файла из `configs\ui\`. Этот view не масштабирует source XML дополнительно: координаты и размеры в нём уже обычные единицы UI 1024×768.

Методы `panel`, `label`, `image`, `scroll`, `button` и `edit` принимают `theme_id` и `theme`. Идентификатор элемента по умолчанию равен `path`. У `screen.draw:panel(id, ...)` по умолчанию используется `id`.

Исходный XML задаёт геометрию и текст. Подпись использует шрифт XML, пока размер не задан в теме или в `opts.size`. Выравнивание берётся из XML, режим переноса можно поменять через `opts.complex`. Для поля ввода XML задаёт свойства текста и ограничения ввода, для кнопки шрифт и выравнивание задаёт кит (`opts.size`, `opts.caption_layout`). Узлы `container` / `panel` / `label` / `image` / `scroll` остаются нативными, а `button` и `edit` возвращают контролы кита.

- `view:container(path, parent)` — нативный контейнер по узлу XML; очищает текст и текстуру узла.
- `view:panel(path, parent[, opts])` — контейнер с отрисованными китом фоном и рамкой. Задайте `color`, `alpha`, `frame_color` или `frame_alpha` в `opts`.
- `view:label(path, parent[, opts])` — нативная подпись из XML. `opts.color_role` задаёт имя цвета в итоговой палитре элемента, например `"gold"` или `"muted"`. По умолчанию и для неизвестной роли используется `ink`. `parts.caption` может изменить этот цвет. Явные `opts.color` и `opts.alpha` имеют приоритет при создании подписи. Также доступны `opts.size` и `opts.complex`.
- `view:label_color(node[, role[, selected[, disabled]]])` вычисляет ARGB с учётом сохранённой темы узла, части `caption` и указанных состояний. Передайте роль снова при обновлении строки. Метод возвращает цвет для `SetTextColor` или `nil`, если представление не хранит тему этого узла.
- `view:image(path, parent[, opts])` — нативный статик-картинка без ввода. Оттенок и прозрачность задают `opts.color` и `opts.alpha`.
- `view:scroll(path, parent[, opts])` — нативный `CUIScrollView`. Клиппинг, `AddWindow` и владение содержимым остаются у вызывающего кода. За ширину полосы прокрутки отвечает `opts.bar_width`.
- `view:button(path, parent[, opts])` — кнопка кита на нативном root-узле XML. Позиция, размер и root берутся из XML, остальные поля `opts` передаются в конструктор `addons.ui.button`.
- `view:edit(path, parent[, opts])` — поле кита на source-узле XML. Source-шаблон должен быть без текстуры: фон рисует кит. Поле сохраняет нативные текстовые свойства и `max_symb_count` из source XML; остальные поля `opts` передаются в `addons.ui.edit`.

При прямом вызове конструкторов `addons.ui.button` и `addons.ui.edit` можно передать `opts.root` — уже прикреплённый к родителю нативный узел. `opts.editor_xml` у поля задаёт XML для его шаблона `opts.template`; корень и оформление при этом остаются в ките. Владение переданными нативными окнами сохраняется у вызывающего кода.

При повторном использовании строки передайте текущие состояния и роль в `label_color`.

```lua
local label = view:label("row:caption", parent, {theme_id = "item_name", color_role = "muted"})
-- В обработчике обновления строки selected и disabled берутся из текущей записи.
label:TextControl():SetTextColor(view:label_color(label, "muted", selected, disabled))
```

Для этого примера задайте цвет выбранной строки в `[elements.item_name.states.selected.caption]`. Чтобы ограничить правило конкретным окном, добавьте префикс `windows.<theme_id окна>.`. [Ключи окон и элементов](../slots/#ключи-окон-и-элементов)

### Минимальный пример

```lua
-- окно аддона: CUIDialogWndEx или CUIScriptWnd со своей XML-разметкой (CUIDialogWndEx - как у окон режимов)
function wnd:Setup()
  self.screen = addons.ui.screen(self, {parent = self.base, popup = self.dialog,
    width = 2560, height = 1440, group = "my_addon"})
  if not self.screen then
    return                                   -- окно не передано: строка в лог, экрана нет
  end
  local ctx = self.screen.ctx
  self.screen.draw:fill(48, 121, 735, 943, self.screen.theme.card, 255, self.base)
  self.box = addons.ui.toggle(ctx, {x = 48, y = 150, value = true,
    on_change = function(me) self.enabled = me:GetCheck() end})
  self.bar = addons.ui.track(ctx, {x = 48, y = 190, w = 259, h = 16, min = 0, max = 10, value = 4,
    style = "ticked", on_change = function(me) self.count = me:GetIValue() end})
  self.sw = addons.ui.switch(ctx, {x = 48, y = 230, value = false})
  self.ok = addons.ui.button(ctx, {x = 48, y = 280, w = 120, h = 28, text = GetString("ui_mm_apply"), style = "action",
    on_click = function(me) self:Close() end})
end

function wnd:Update()
  addons.ui.controls.update(self)            -- наведение, импульс нажатия, ход переключателя
end

function wnd:OnKeyboard(dik, keyboard_action)
  return addons.ui.controls.on_keyboard(self, dik, keyboard_action, function(key, action)
    return CUIScriptWnd.OnKeyboard(self, key, action)
  end)
end

function wnd:on_unload()                     -- и при закрытии окна
  addons.ui.release(self)
end
```

Стили ползунка `addons.ui.track`: без `style` — полоса окна настроек, `style = "ticked"` — с делениями под каждым шагом, `style = "segments"` — сегментный индикатор (ряд ячеек, заполненных до значения, и широкий бегунок), `style = "toggle"` (или `addons.ui.switch`) — переключатель из двух значений. У `style = "segments"` есть `accent` — цвет заполнения и бегунка (тройка RGB, например `theme.channel_r`; по умолчанию `theme.control.bar_fill`) и `segments` — число ячеек (по умолчанию `theme.metrics.segment_count`, 25).

Если в `addons.ui.track` не задан `style`, тема может выбрать внешний вид через `controls.track.defaults.style`. Вариант `toggle` меняет управление, поэтому его задаёт только автор окна через `style = "toggle"` или `addons.ui.switch`. Обычный ползунок сохраняет числовой шаг и перетаскивание.

Стили флажка `addons.ui.toggle`: без `style` — обычный флажок (квадрат), `style = "row"` — флажок как кнопка строки (как переключатели окна «Последний рубеж»): всю переданную ширину занимает кнопка с полем и рамкой, бокс флажка с галочкой слева, `text` — подпись рядом с боксом, справа текст состояния (`on_text` / `off_text`; по умолчанию строки `ui_mm_option_on` / `ui_mm_option_off`). `GetCheck` / `SetCheck` / `activate` у обоих стилей одинаковые; высота кнопки строки — `theme.metrics.toggle_row_height`, ширина по умолчанию — `theme.metrics.toggle_row_width` (260).

**Компоненты игровых режимов.** Все перечисленные компоненты работают с собственным XML кита, без передачи XML режима:

- `toggle(ctx, {style="row", profile="last_stand", text=GetString("id"), ...})` — исходные размеры бокса, шрифты и мгновенная смена состояния «Последнего рубежа». Без профиля остаётся компактное анимированное оформление опций.
- `switch(ctx, {text=GetString("id"), w=320, h=44, font="survival_text10", ...})` — кликабельная строка с подписью слева и переключателем справа. `layout_switch_row(x,y,w,h,sx,sy,text,font)` обновляет раскладку и подпись; для адаптации доступны `survival_text10`, `survival_text11`, `survival_text14`.
- `button(ctx, {style="survival", ...})`, стили `survival_choice` и `survival_start` — бронзовые кнопки «Выживания», с прозрачностью оригинала, внутренней рамкой выбора и пунктирным контуром недоступной кнопки. `survival_choice` добавляет пульс масштаба при нажатии. Стиль `survival_award` сохраняет золотую палитру окна наград, текстуры `button` / `button_selected` и непрозрачный фон; окно наград базы использует этот же компонент.
- `button(ctx, {style=addons.ui.theme.last_stand_button.action, size="last_stand_action24", ...})` — плоские кнопки «Последнего рубежа» с мгновенной подсветкой. Профили: `default`, `field`, `enemy`, `image`, `emptyimage`, `action`, `primary`, `empty`, `role`, `pick`. Для них `caption_layout={x,y,w,h,align,complex}` задаёт область подписи; `frame_visible=false` скрывает рамку, `decoration_visible=false` скрывает всё оформление, сохраняя область клика. После изменения этих полей вызвать `repaint()`; таблицы темы не изменять.
- `button(ctx, {style="meat_back" ...})` и `style="meat_start"` — кнопки нижней панели «Мясорубки». `text` — основная подпись, `subtitle` — подсказка клавиши или стрелка; строки передаются уже локализованными. Размеры и шрифты соответствуют оригиналу, `layout()` масштабирует обе подписи. `busy=true` приглушает фон запуска; блокировка ввода задаётся отдельно через `Enable(false)`.
- `track(ctx, {style="influence", min=1, max=100, ...})` — процентный слайдер «Последнего рубежа»: 25 ячеек, цветные бегунок и заполнение, исходная область 451×28. Диапазон меняется через `SetOptIBounds`, значение — через `SetIValue`; `layout` масштабирует оформление и ввод вместе.
- `edit(ctx, {template="last_stand_edit", bare=true, padding=0, name="my_edit", on_commit=fn, on_cancel=fn, ...})` — поле с исходным нативным шаблоном без дополнительного фона. `template`, `bare`, `padding` и `name` необязательны; стандартное поле сохраняет прежний вид. Обработчики получают контрол кита. Передавайте commit/cancel конструктору: движок вызывает только первый обработчик одной пары имя/событие.
- `templates.new(profile, xml)` — доступ к шаблонам `last_stand`, `survival`, `meat`, `inventory` из собственного `gw_ui.xml`. Без `xml` файл загружается автоматически; `source` возвращает исходный XML-объект. Обёртка добавляет префикс профиля, кроме общих `image`, `line`, `button`. Для обычных контролов используйте контекст с `source`, для исходных шаблонов экрана — эту обёртку.
- `scroll_view(ctx, opts)` — нативная прокручиваемая область; `opts.template` по умолчанию `scroll`, необязательные `x/y/w/h` задаются в координатах макета с масштабом `ctx.sx/sy`. Контекст содержит XML с выбранным шаблоном и `parent`. Добавление содержимого через `AddWindow` и его владение остаются у вызывающего кода.
- `draw:border(id, x, y, w, h, color, alpha, parent, dashed)` — обычная либо пунктирная рамка; `draw:font(id, node, template)` меняет профиль шрифта существующей подписи. `draw.new({on_node=fn, ...})` уведомляет `fn(id, node)` при использовании декоративного узла — это позволяет экрану скрывать неиспользованные узлы после кадра. Декоративные узлы остаются выключенными для ввода после повторного показа.
- `selection_card(ctx, {text=GetString("id"), subtitle=GetString("sub_id"), icon="ui\\...", selected=false, on_click=fn})` — карточка «Мясорубки» 504×110: три фона, иконка, две подписи, ромб выбора и изменение прозрачности на 120 мс. `appearance=addons.ui.theme.difficulty_card.standard` (также `.hard`, `.butcher`) включает профиль сложности 519×110. Своя таблица `appearance` дополняет `theme.selection_card`, не меняя общую тему.
- `radio(ctx, {items={{id="a",text=GetString("id")}, ...}, selected="a", on_change=fn})` — группа выбора одного значения. Высота без `h` рассчитывается по пунктам; `SetActiveTab(id)` / `GetActiveId()` работают со строковыми id. Это Lua-компонент, а не конструктор движкового `CUITabControl`.

У контролов есть `layout(x,y,w,h[,sx,sy])` для повторной раскладки. Для переключателя с подписью используйте `layout_switch_row`, чтобы обновить также подпись. Кнопки и карточки поддерживают `SetSelected(bool)` / `IsSelected()`; `SetText` меняет основную подпись.

Адаптеры сохраняют нативные методы геометрии и положения окна (`GetWndPos`, `SetWndPos`, `GetWndSize`, `SetWndSize`, `GetWidth`, `GetHeight`, `IsCursorOverWindow`, `GetAbsoluteRect`). У `edit` есть `CaptureFocus(bool)`. У `button` есть `SetTextColor(argb)`; цвет сохраняется и после `repaint()`.

Каждый контрол сохраняет поверхностную копию `ctx`: замена `ctx.parent`, масштаба или обработчика после создания не меняет ранее созданные контролы. Для изменения размеров используйте `ctrl:layout(...)`; это работает и для `list`. Раскрытый список `combo` при следующем обновлении принимает новый масштаб поля.

Смена активной группы закрывает комбо, завершает перетаскивание и снимает захват ввода с полей прежней группы. `edit:Show(false)` и `edit:Enable(false)` также снимают захват текста. `Show(true)` сохраняет состояние `Enable(false)`. Начальное нажатие на трек учитывает видимую область `ctx.scroll`; уже начатое перетаскивание может продолжаться за её пределами.

`combo:RemoveAll()` закрывает список, пустое комбо не раскрывается. Навигация `radio` пропускает пункты с `disabled=true`.

У конструкторов кнопок есть `on_hover(ctrl, hovered)` для реакции экрана на наведение без подмены методов контрола.

**Ввод и жизненный цикл.** `controls.on_keyboard(owner,dik,action[,native_keyboard])` сначала обрабатывает захват назначения клавиш и Escape открытого комбо, затем вызывает необязательный `native_keyboard(dik,action)`, и только после него — навигацию кита. В окне с полями ввода передавайте обработчик базового движкового окна, как в примере выше, и не вызывайте его второй раз. Enter на сфокусированном `edit` захватывает ввод; подтверждение вызывает `on_commit(ctrl)`, а без него — `on_change(ctrl,"commit")`. Скрытые и отключённые контролы, их непосредственные контейнеры и скрытый владелец исключаются из ввода. Для вложенных вкладок переключайте `set_active_group`: Lua не предоставляет обход родителей.

Для кэшированного окна есть `controls.suspend(owner)`: он закрывает раскрытое комбо, завершает перетаскивание, снимает keyboard capture, focus, hover и `CaptureFocus` у полей, но сохраняет регистрации, группы и сами контролы для следующего показа. `release(owner)` — окончательное снятие состояния окна: после него можно построить новый экран на том же владельце без повторного использования старых имён обработчиков. Нативные callback остаются у владельца до его уничтожения; удаление старых контейнеров остаётся у вызывающего кода.

Комбо без `ctx.absolute` размещается по абсолютным прямоугольникам поля и `popup`; `Show(false)` / `Enable(false)` закрывают раскрытый список. Длинный текст выбранного пункта сокращается многоточием. `edit:SetWndSize` меняет и размер внутреннего редактора.

### Ограничения

- **Кит не создаёт окон, но может опираться на ваш XML.** Окно (`CUIDialogWndEx` / `CUIScriptWnd`) создаёт, показывает и закрывает аддон, как и раньше. `addons.ui.screen` даёт экран кита и масштаб, а XML аддона можно либо читать нативно, либо использовать как source для `addons.ui.xml_view(...)`.
- **`suspend` и `release` различаются.** Если окно скрывается, но остаётся жить (кэшированная вкладка, сервисное окно режима), зовите `controls.suspend(owner)`. `addons.ui.release(owner)` обязателен при окончательном закрытии окна и в `on_unload`: без него в ките остаются состояние фокуса и раскрытые popup.
- **Вкладки движка и `radio` различаются.** `addons.ui.radio` рисует группу выбора средствами кита; движковый `CUITabControl` остаётся отдельным контролом.
- **Список листается колесом и клавиатурой.** `list` использует ловитель колеса; выделение меняют также стрелками. Собственной видимой полосы прокрутки у `list` нет.
- **Перетаскивание ползунка требует `IsKeyDown`.** Окно вызывает `controls.update` каждый кадр; значение считается по координате мыши и ограничивается диапазоном и шагом. Без экспорта `IsKeyDown` доступно управление клавиатурой.
- **Текст — только id локализации.** Пункты `list` и комбо кит переводит сам (`GetString` по id), а подпись кнопки (`kit.button{text}`) и текст `draw:text` / `draw:copy` ставит как есть: передавайте уже переведённую строку — `GetString("id")`. Готовый литерал в UI — нарушение правил проекта.
- **Комбо раскрывается в `opts.popup`** (диалог экрана), а не в строку: список внутри области прокрутки обрезается её краем.
- **Полоса прокрутки у длинного списка комбо.** Если пунктов в списке больше, чем строк в окне (`theme.metrics.combo_rows` = 10), справа появляется полоса прокрутки: бегунок тянут мышью, клик по дорожке переносит бегунок к нужному месту списка. Колесо мыши над открытым списком тоже листает строки.

## Zone Tactics · GOAP / SmartCover

`level.combat_orders(group, lead, wing, now, memory, ttl, move, bridge)` назначает или продлевает приказы выбранной паре. Передайте записи бойцов из `choose_combat_pair` с полями `slot, pos, target` и визуальным контактом ведущего `sight` с полями `id, name, pos, seen`. Время в миллисекундах, memory ≤ ttl ≤ 10000. True включает сохранение маршрута без продления. При false распустите пару и освободите частично назначенные приказы.

Необязательный ключ шины данных `gw_zone_tactics/movers/<squad_id>` задаёт долю наступающих бойцов в процентах от 0 до 100. Ноль запрещает новые перебежки с сохранением действующих маршрутов. Не сохраняйте ключ в сейве и удаляйте при снятии приказа, удалении отряда и выгрузке.

Для трёх и более бойцов `level.choose_combat_pair` учитывает необязательные поля `travelling` и `resting`. Чтобы подключить бойца, передайте в `level.combat_orders` отдельную таблицу группы с тем же ID отряда и `group.additional = true`. Ведущий должен иметь действующий приказ удержания по той же цели, а дополнительный боец должен сам видеть свою цель. Приказ ведущего сохраняется.

`bridge(op, a, b, data)` синхронно возвращает логическое значение. Для `preserve, edge, lane, checked` проверьте состояние бойцов или геометрию. Для `reuse, stationary, probe, search` используйте контекст позиции с полем `sector`. Поиск заполняет необязательные `vid, point, kind`. При `prepare` подключите планировщики и запишите слоты в `data.group.lead/wing`. При `replace` отмените приказ слота a (b содержит контакт). При `claim` захватите или продлите резерв роли b слота a. При `issued` зарегистрируйте новую роль. Не сохраняйте таблицы контекста.

`level.combat_neighbors(from, dir, scan, accept)` принимает таблицу сканирования из `combat_pose` и горизонтальный единичный вектор. Вызывает `accept(vid)` для уникальных вершин до первого true. Может заполнить `extra` и `side`. Возвращает признак принятой вершины.

`level.combat_tree_step(npc, position, forward, aim, target, range, out, available)` проверяет оба смещения анимаций. В `available(vid)` проверьте доступность и занятость. При true читайте `step, left, yaw, muzzle`. Поле `checks` содержит число проверок линии огня. Метод не захватывает резерв.

`q = level.combat_squads()` создаёт очередь сессии. `q:report(group, npc, now, interval, retry)` возвращает длину после вставки либо 0. Один досрочный повтор разрешён только другому свидетелю. Вызывайте `q:begin_frame(limit)` один раз за кадр, затем `q:take(now)` до −1. Максимум четыре группы, мягкий бюджет 500 мкс. `q:remove(group)` снимает заявку. `q:expire(now, ttl, out)` пишет ID устаревших групп в обычную таблицу с индекса 1 и возвращает количество. Время в глобальных миллисекундах.

`level.combat_lane(npc, origin, aim, target, range)` проверяет видимость через статику и динамические помехи. При target 65535 любое попадание в объект закрывает проход. Дальность в метрах до 150.

`level.combat_pose(npc, position, forward, aim, target, range, out, scan)` принимает горизонтальный единичный вектор и новую таблицу результата. Возвращает 0 при отказе, 1–2 для низких укрытий, 3–4 для углов, 5 при необходимости проверки анимаций у дерева. В результате есть probes, lanes, reason либо yaw и muzzle. При сканировании возможны front, edge и side.

`level.combat_fire_state(role, moving, visible, clear, now, memory, interval)` обновляет таймеры blind и blocked в таблице роли. Коды −2 и −1 означают длительную помеху и потерю видимости, 0 ожидание, 1 огонь, 2 движение, 3 временную помеху.

`level.choose_combat_pair(list, radius, close, oldLead, oldWing, focus)` — выбирает пару из плотного массива из 2–20 записей с `slot.id`, `target`, `pos`, `limit`, `score` и необязательным `sight.pos`. Для отсутствующих ID передавайте 65535. Сначала проверьте `valid`. Индексы `lead` и `wing` начинаются с 1 и отсутствуют, если пары нет.

`planner:install_combat_pair(id, prototype, slot, dispatch)` — копирует условия и эффекты действия, возвращает токен привязки или 0 при конфликте. В `slot.role` поддерживайте `target` и `expires` в миллисекундах глобального времени. `dispatch(npc, slot, phase)` возвращает логическое значение. Фазы включают `evaluate`, `initialize`, `execute`, `cease`, `finalize`, `invalid`, `expired`, `retarget`.

`planner:owns_combat_pair(id, token)`, `planner:remove_combat_pair(id, token)` — проверяют и снимают соответствующее действие и эвалюатор. Токен привязан к планировщику.

`planner:advance_combat_pair(id, token, order, vid, smart, timeout)` — требует активного действия, совпадения `role.reservation` и `role.vid`, тайм-аута 1–10000 мс. Возвращает −1 при отказе или остановке, 0 по прибытии, 1 при движении, 2 при отправке маршрута.

`alife():create_reserved_smart_cover(section, vid, profile, yaw, owner, token)` — принимает токен **укрытия** из `level.reserve_combat_cover`. Возвращает серверный объект или nil. Сбой создания после закрепления освобождает обе вершины. Обычным снятием закреплённый резерв удалить нельзя.

`alife():combat_cover_active(token, id)`, `alife():enter_combat_cover(token, npc, obj, aim, selector)` — проверяют идентичность серверного объекта и запрашивают вход владельца по онлайн-объекту, вектору цели и функции выбора. Оба возвращают логическое значение. Подтверждение заявки ещё не означает вход.

`alife():retire_combat_cover(token, npc, force)` — сначала запросите выход, затем повторяйте вызов до true. Для живого НПС внутри предусмотрено до 8 секунд на выход. `force` пропускает ожидание. Вершины освобождаются при снятии объекта с регистрации на сервере. Токены действуют в пределах сессии.

## Резервирование боевых позиций

Резервы действуют на текущем уровне. Передавайте ID вершин графа уровня и числовой ID NPC от 0 до 65534. Токен — число, действительное только для конкретного захвата. Ноль означает отказ. Не записывайте токены в сейв.

| Метод | Результат |
|---|---|
| `level.combat_order_free(vid, owner)` | Истина, если вершина допустима и нет чужого действующего приказа. Занятость укрытием проверяется отдельно. |
| `level.combat_cover_reserved(vid, except)` | Истина, если место или шаг заняты укрытием. Передайте 0 для проверки всех укрытий или токен своего укрытия, чтобы исключить его. |
| `level.reserve_combat_position(vid, owner, ttl)` | Новый токен приказа или 0. Срок от 1 до 10000 мс по `time_global()`. Повторный захват занятой позиции запрещён даже владельцу. |
| `level.renew_combat_position(vid, token, ttl)` | Продлевает ещё действующий приказ от текущего момента. Возвращает логический результат. |
| `level.reserve_combat_cover(seat, step, owner, order)` | Захватывает сразу обе вершины или ни одной. Возвращает токен укрытия или 0. Если шага нет, повторите seat. Для совмещения с собственным приказом передайте его токен, иначе 0. |
| `level.release_combat_position(vid, token)` | Снимает указанный резерв. Для укрытия передайте seat, шаг освободится вместе с ним. Возвращает false при несовпадении токена или вершины. |

Проверка свободной позиции не даёт права на захват. Всегда проверяйте возвращённый токен. Резерв укрытия сохраняется после завершения приказа. Освобождайте его при отказе создания, подтверждённом удалении объекта и выгрузке аддона. Резервы не проверяют проходимость, наличие других игровых объектов или пригодность позы. На старых сборках проверяйте наличие методов.

## Боевые позиции

`level.combat_positions(npc, pos, anchor, target, aim, limits, guided)` возвращает упорядоченные кандидаты для сталкера на текущем уровне. Передайте мировые векторы позиции бойца, напарника, противника и точки прицеливания. Используйте данные последнего разрешённого наблюдения. Вызов не перемещает NPC и не резервирует вершины.

В `limits` задайте расстояния в метрах. Пример для винтовки

```lua
local limits = {radius=7, step=5, spacing2=9, floor_delta=1.6, close=10, range=90, weapon=65}
local rows = level.combat_positions(npc, pos, anchor, target, aim, limits, true)
```

Радиус `radius` от 2 до 12, шаг фланга `step` от 2 до радиуса, квадрат интервала `spacing2` от 1 до квадрата шага в м², перепад `floor_delta` от 0,3 до 2. Ближняя граница `close` от 5 до 25, общая дальность `range` от ближней границы до 150, предел оружия `weapon` между ними включительно.

При `guided=true` сканируются преграды и проецируются до восьми вершин. Поле `rays` содержит число лучей, `nearest` — расстояние до ближайшего попадания, если оно есть. При `false` сначала проверяется обычное укрытие, затем оба фланга. При неверных параметрах поиска или недоступном графе `rows.valid` отсутствует. Пустой список при `valid=true` означает, что новых вершин нет.

Обходите список через `ipairs`. Каждая запись содержит вершину `vid`, позицию `p`, источник `kind` (`obstacle`, `cover`, `flank`). Поле `reject` указывает причину геометрического отказа для SmartCover (`reject_radius`, `reject_floor`, `reject_spacing`, `reject_range`). Без отказа поле отсутствует. В режиме `false` отдельный флаг `ordinary` показывает пригодность для обычного манёвра. Дополнительно проверьте доступность, занятость, безопасность прохода, позу и линию огня. На старых сборках проверяйте наличие функции.

## Поиск препятствий для укрытий

`level.scan_cover_obstacles(origin, aim, radius)` проверяет 11 направлений в секторе ±112,5° к цели. Передайте два вектора в мировых координатах и радиус в метрах от 0 (исключая) до 12. Длина луча на метр больше радиуса. Сначала проверяется высота 1,5 м, при промахе — 0,82 м. Учитывается статическая геометрия по правилам `level.ray_pick_cover`.

В таблице результата `rays` — число лучей, а элементы 1 и 2 (если есть) содержат `p` (вектор на высоте исходной точки) и `d` (расстояние в метрах). Первое попадание выбирается от 0,35 м, второе — не ближе метра от первого. Это могут быть части одной стены. Проверьте доступность позиции и линию огня отдельно. При неверном радиусе, отсутствии уровня или нулевом горизонтальном направлении возвращается таблица с `rays = 0`. Для совместимости со старыми сборками проверяйте наличие функции.

## Временные смарт-укрытия

`alife():create_temporary_smart_cover(section, level_vertex_id, profile, yaw)` создаёт смарт-укрытие на свободной вершине текущей локации и открывает все его бойницы. В `yaw` передайте конечный угол в **радианах**. Метод вернёт серверный объект или `nil`, если проверка не прошла, на вершине уже есть смарт-укрытие или серверу не хватает свободных ID.

- `section` — имя LTX-секции (1–200 байт) с полями `class = SMRT_C_S`, `temporary = true`, `is_combat_cover = false`, `enter_min_enemy_distance` и `exit_min_enemy_distance`.
- `profile` — ключ в `smart_covers.descriptions` (1–128 символов из `[A-Za-z0-9_]`). Используйте только проверенные профили из доверенного источника. Движок проверяет наличие таблицы `transitions` и от 1 до 255 записей в `loopholes` со строковыми ID (`id`, 1–128 байт). Полной проверки графа анимаций нет.

**Когда можно назначить укрытие.** Для создания нужны загруженная локация и актор в ALife. Сразу после регистрации движок переводит укрытие в онлайн, но клиентский объект появляется асинхронно. Сохраните `cover.id` и `cover:name()` при создании. В следующих обновлениях дождитесь, пока `level.object_by_id(cover.id)` вернёт объект. Перед назначением сверяйте его `name()` с сохранённым именем, поскольку ID может использоваться повторно.

**Сохранение.** При `temporary = true` объект не попадает в сейв. После загрузки создайте его заново, если он ещё нужен. По умолчанию флаг равен `false`, для `gw_tactical_smart_cover` — `true`. Метод создания требует указать флаг даже для этой секции.

**Анимация.** В LTX-секции с именем **профиля** можно задать `attack_offset = X, Z, yaw` — локальное смещение в метрах и поворот в **градусах** на последнем кадре входа в атаку. Смещение применяется к анимациям с `_attack_` в имени, кроме `_attack_in_`. Без этого ключа встроенные смещения действуют только для `gw_tactical_tree_left` и `gw_tactical_tree_right`.

**Удаление.** Снимите назначения и резервы, которые установил аддон. Для своего серверного объекта один раз вызовите `alife():release(cover, true)` и больше не используйте ссылку. Онлайн-объект удаляется асинхронно. Перед повторным использованием вершины дождитесь снятия объекта с регистрации. Внутри `server_object_on_register` и `server_object_on_unregister` движок отклоняет создание и удаление с ошибкой в логе. Отложите оба вызова до следующего обновления.

При успешном поиске `best_cover`, `safe_cover`, `find_best_cover` и `get_dest_smart_cover` возвращают снимок `cover_point`. Метод `position()` тоже возвращает копию. Чтобы узнать текущее состояние, повторите запрос.

## Движок: превью модели, луч, колесо, радиус онлайна

Функции и ключи движка, сделанные для аддона «Обустройство баз», но общие: ими может пользоваться любой аддон. Это не `addons.*`, а экспорты движка (`level.*`, `rq_result`, события шины, ключи секций). Старые функции и поля не менялись. На движке без этих правок функций нет (`level.preview_model_show == nil`), поля луча — `nil`, события не приходят, ключи секций не читаются: проверяйте наличие перед вызовом.

| Что | Вид | Подробно |
|---|---|---|
| `level_input_on_mouse_wheel(y, x)` | событие шины с результатом | [ниже](#колесо-мыши-level_input_on_mouse_wheel) |
| `actor_on_frame(dt_ms)` | событие шины, каждый кадр | [ниже](#каждый-кадр-actor_on_frame) |
| `rq_result.normal`, `.material`, `.material_id` | поля результата луча | [ниже](#поверхность-луча-rq_result) |
| `level.preview_model_show(visual, pos, hpb[, id])` | `bool` | [ниже](#превью-модели-без-объекта-levelpreview_model_) |
| `level.preview_model_set_transform(pos, hpb[, id])` | `bool` | там же |
| `level.preview_model_hide([id])`, `level.preview_model_hide_all()` | `bool` / ничего | там же |
| `level.preview_model_set_color(r, g, b, a[, id])` | `bool` | там же |
| `level.preview_model_shown([id])` | `bool` | там же |
| `level.model_bounds(visual, box)`, `level.get_bounding_volume()` | `bool` / `Fbox` | [ниже](#габариты-levelmodel_bounds-и-levelget_bounding_volume) |
| `level.ui_preview_supported()`, `ui_preview_thumb(visual, yaw, pitch, size)` | `bool` / строка | [ниже](#картинка-модели-в-окне-levelui_preview_) |
| `level.ui_preview_live_set(slot, visual, yaw, pitch, size)`, `ui_preview_live_ready(slot)`, `ui_preview_live_texture(slot)`, `ui_preview_live_clear(slot)` | ничего / `bool` / строка / ничего | там же |
| `level.ui_preview_framing(pan_x, pan_y, pan_z, distance_offset, frame_aspect)`, `level.ui_preview_fit(fit)` | ничего | там же |
| `game.world2ui(pos[, hud[, allow_offscreen]])` | `vector2` (UI 1024×768) | [ниже](#точка-мира-на-экране-gameworld2ui) |
| `level.draw_line`, `draw_circle`, `draw_polyline`, `draw_box`, `draw_sphere`, `draw_arrow` | `bool` | [ниже](#фигуры-в-мире-leveldraw_) |
| `level.draw_remove(id)`, `draw_remove_prefix(prefix)`, `draw_clear()`, `draw_count()` | `bool` / число / ничего / число | там же |
| `level.ui_anchor(wnd, pos[, dx, dy])`, `ui_anchor_remove(wnd)`, `ui_anchor_clear()` | `bool` / `bool` / ничего | [ниже](#окно-над-точкой-мира-levelui_anchor) |
| `alife_switch_distance` | ключ секции объекта | [ниже](#свой-радиус-онлайна-alife_switch_distance) |
| `tip_text` у физобъекта и лампы | ключ секции | [ниже](#подсказка-физобъекта-из-секции-tip_text) |
| `static_collision` у физобъекта | ключ секции | [ниже](#неподвижный-физобъект-как-уровень-static_collision) |
| `static_collision`, `npc_collision`, `is_ai_obstacle` у инвентарного ящика | ключи секции | [ниже](#коллизия-инвентарного-ящика-static_collision) |
| `npc_collision` у физобъекта | ключ секции | [ниже](#нпс-проходят-сквозь-физобъект-npc_collision) |
| `CUIDialogWnd:AllowMovement(bool)`, `IsMovementAllowed()` | ничего / `bool` | [ниже](#курсор-поверх-игры-без-паузы-allowmovement) |
| `CUIDialogWnd:SetWorkInPause(bool)` | ничего | [Ввод окна во время паузы](#ввод-окна-во-время-паузы-setworkinpause) |
| `level.weather_lock(name, forced[, owner])`, `weather_unlock([owner])`, `weather_locked()`, `weather_lock_owner()` | `bool` / `bool` / строка или `nil` / строка или `nil` | [ниже](#погода-замок-levelweather_lock-и-событие-weather_on_changed) |
| `weather_on_changed(weather, previous, fx, cycle)` | событие шины | там же |
| `surge_on_before_start(kind, manual)` | событие шины с результатом | [ниже](#отмена-выброса-и-пси-шторма-surge_on_before_start) |
| `level.objects_in_radius(pos, radius[, clsid[, with_inventory]])` | таблица объектов | [ниже](#объекты-в-радиусе-levelobjects_in_radius) |
| `level.patrol_paths_load(text[, replace])`, `level.patrol_path_remove(name)`, `level.patrol_path_is_runtime(name)` | число и массив имён / `bool` / `bool` | [ниже](#патрульные-пути-из-ltx-levelpatrol_paths_load-patrol_path_remove-patrol_path_is_runtime) |
| `obj:get_luminocity()`, `npc:not_yet_visible_objects()`, `npc:visibility_threshold()` | число / итератор / число | [ниже](#освещённость-и-заметность-актора) |

### Колесо мыши: level_input_on_mouse_wheel

Событие шины приходит на каждый щелчок колеса на уровне, если есть актор, игра не на паузе и колесо не забрало открытое окно (инвентарь, ПДА, диалог). Аргументы: `y` — вертикальная прокрутка (больше нуля — вверх, меньше — вниз), `x` — горизонтальная (обычно `0`). Третий аргумент Lua-подписчика — таблица флагов: `flags.ret = true` поглощает колесо, актор его не получает (оружие не переключается, FOV худа не меняется). Колбэк актора `callback.mouse_wheel` приходит раньше и поглотить колесо не может. Плагин получает то же событие (группа `input`), результат — `event->result`. Схема — «[Список событий](../../plugins/api/events_list/)».

```lua
-- Поворот призрака колесом в режиме расстановки: пока режим включён, колесо крутит объект,
-- а не переключает оружие
local building = false                 -- режим расстановки (включает бинд аддона)
local yaw = 0                          -- текущий курс призрака, рад

local function on_mouse_wheel(y, x, flags)
  if not building then
    return                             -- вне режима колесо работает как обычно
  end
  yaw = yaw + (y > 0 and 1 or -1) * math.pi / 12   -- 15 градусов на щелчок
  flags.ret = true                     -- поглотить: актор колесо не увидит
end

function on_game_start()
  -- событие объявлено базой (axr_main.script, intercepts), объявлять самому не нужно
  RegisterScriptCallback("level_input_on_mouse_wheel", on_mouse_wheel)
end
```

### Каждый кадр: actor_on_frame

Событие шины приходит **каждый кадр** вне паузы, пока актор жив (в паузе и в главном меню — нет; при открытом окне инвентаря или ПДА игра не на паузе, и событие идёт). Аргумент — дельта кадра в мс (целое). Первое событие идёт после `actor_on_first_update`; в кадре, где пришёл `actor_on_update`, — после него. Без подписчиков стоит одна проверка в шине.

Зачем оно, если есть `actor_on_update`: тот (и `_fast` / `_slow`) приходит **не каждый кадр**. Биндер актора, как и биндеры НПС, ограничен консольной `npc_perf_binder_near_interval_ms` (по умолчанию 180 мс плюс до 120 мс разброса — около 5 раз в секунду), и призрак или метка, которые двигают оттуда, идут за прицелом рывками.

Камера — этого кадра: событие уходит после `FrameMove` и `OnCameraUpdated` (`device().cam_pos`, `cam_dir`, матрицы уже пересчитаны), поэтому всё, что обработчик поставил (`level.preview_model_set_transform`, `level.draw_*`), рисуется в этом же кадре с той же камерой. Встроенное `level_on_frame` тоже идёт каждый кадр, но на потоке игровой логики (в кадре с перекрытием — параллельно 3D-рендеру): для того, что должно идти за камерой, берите `actor_on_frame`.

**Обработчик вызывается 60–150 раз в секунду.** Держите в нём только то, что должно следовать за камерой: пару лучей, перенос призрака, перестановку фигур. Проверки, поиск по спискам объектов, сборку строк и много лучей троттлите: своим таймером или третьим аргументом `RegisterScriptCallback(name, fn, throttle_ms)`. На старом движке события нет, подписка ничего не получит: проверяйте его через `event_bus.list()` и переходите на `actor_on_update`:

```lua
-- Призрак под прицелом: позиция каждый кадр, проверка места раз в 100 мс.
-- Без actor_on_frame (старый движок) всё идёт на actor_on_update, рывками.
local event = nil                      -- на что подписаны
local check_next = 0                   -- time_global следующей проверки места
local point = {x = 0, y = 0, z = 0, ok = false}

-- Шлёт ли событие движок (поле engine в event_bus.list()); на старом движке - false
local function engine_sends(name)
  for _, e in ipairs(event_bus.list and event_bus.list() or {}) do
    if e.name == name then
      return e.engine == true
    end
  end
  return false
end

local function on_tick()
  local dev = device()                 -- дёшево, каждый кадр: один луч из камеры этого кадра
  local res = rq_result()
  if level.ray_pick(dev.cam_pos, dev.cam_dir, 6, rq_target.rqtStatic, res, db.actor) then
    local p, d = dev.cam_pos, dev.cam_dir
    point.x, point.y, point.z = p.x + d.x * res.range, p.y + d.y * res.range, p.z + d.z * res.range
  end
  local now = time_global()
  if event ~= "actor_on_frame" or now >= check_next then   -- дорого (AI-сетка): не каждый кадр
    point.ok = level.vertex_id(vector():set(point.x, point.y, point.z)) < MAX_U32_TYPE_SIZE
    check_next = now + 100
  end
  level.preview_model_set_transform(vector():set(point.x, point.y, point.z), vector():set(0, 0, 0))
end

function start()
  event = engine_sends("actor_on_frame") and "actor_on_frame" or "actor_on_update"
  RegisterScriptCallback(event, on_tick)
end

function stop()
  if event then
    UnregisterScriptCallback(event, on_tick)
    event = nil
  end
end
```

- Событие объявлено базой (`axr_main.script`, `intercepts`, схема `I`), объявлять самому не нужно. Отправка из Lua отбрасывается: источник — только движок.
- Плагину доступно как любое событие шины: `event_subscribe` по имени, аргумент — `GWP_T_INT`. Схема — «[Список событий](../../plugins/api/events_list/)».
- Рабочий пример — `gwd_base_building_mode.script` и `gwd_base_building_smarts_mode.script`, функция `on_frame`: каждый кадр идут точка под прицелом, призрак и кольцо нового смарта, проверки места, HUD и панель — раз в `check_ms`. Выбор события — `gwd_base_building_probe.frame_event()`.

### Поверхность луча: rq_result

`level.ray_pick(...)` и `ray_pick:query()` заполняют в `rq_result` три новых поля:

| Поле | Тип | Что значит |
|---|---|---|
| `normal` | `vector` | нормаль поверхности в точке попадания, единичная. Статика — нормаль треугольника, повёрнутая к началу луча (луч снизу в пол даёт нормаль вниз). Объект со скелетом — нормаль формы задетой кости (у бокса — грань, у цилиндра — торец или бок, у сферы — от центра); если форма нормали не дала — от центра кости к точке попадания. Иначе `-dir` (навстречу лучу) |
| `material` | `string` | имя игрового материала (`gamemtl.xr`), например `materials\earth`, `materials\water`; `""` — неизвестен |
| `material_id` | `number` | индекс того же материала, `-1` — неизвестен. Номер стабилен в пределах сессии, но не между сборками `gamemtl.xr`: сравнивайте и храните имя |

Материал статики — материал треугольника, объекта со скелетом — материал кости. Старые поля (`object`, `range`, `element`) не менялись, кроме одного: если один `rq_result` используется для нескольких лучей и новый луч попал в статику, `object` теперь `nil`, а не остаётся от прошлого попадания. Новый `rq_result()`, ещё не заполненный лучом, даёт `normal = (0, 0, 0)`, `material_id = -1`.

```lua
-- Точка установки и проверка поверхности одним лучом от камеры
local res = rq_result()
local from, dir = device().cam_pos, device().cam_dir
if level.ray_pick(from, dir, 6, rq_target.rqtBoth, res, db.actor) then
  local point = vector():set(from):mad(dir, res.range)   -- точка попадания
  local up = res.normal.y                                 -- 1 - горизонтальный пол, 0 - стена
  local slope = math.deg(math.acos(math.min(1, math.max(-1, up))))  -- угол наклона, градусы
  -- нельзя ставить на воду и под слишком крутым углом
  local ok = res.material ~= "materials\\water" and slope <= 20
  utils.debug("[addon:my_addon] hit %s, slope %.1f, ok %s", res.material, slope, tostring(ok))
end
```

Плагину то же даёт `level_ray_pick_ex` (имя материала — `level_material_name`): "[Уровень и мир](../../plugins/api/level/)".

### Превью модели без объекта: level.preview_model_*

«Призрак» — модель, нарисованная в мире без игрового объекта: без физики и коллизии (лучи, пули и актор проходят сквозь), без ALife ID, не пишется в сейв. Нужен для превью при расстановке объектов: игрок видит форму и размер до установки.

| Функция | Что делает |
|---|---|
| `level.preview_model_show(visual, pos, hpb[, id])` | показывает модель `visual` (как ключ `visual` секции: `"dynamics\\box\\box_wood_01"`, `.ogf` можно не писать) в слоте `id` в точке `pos`. Слот уже показан — меняется модель. `false` (и строка `! [preview_model] ...` в логе): нет уровня, плохой `id`, пустое или слишком длинное имя, `pos` / `hpb` не числа, нет файла модели |
| `level.preview_model_set_transform(pos, hpb[, id])` | двигает показанный призрак слота. `false`: нет уровня, плохой `id`, слот не показан, `pos` / `hpb` не числа |
| `level.preview_model_hide([id])` | убирает призрак слота. `false`: слот не был показан |
| `level.preview_model_hide_all()` | убирает все призраки |
| `level.preview_model_set_color(r, g, b, a[, id])` | цвет призрака слота: `r`, `g`, `b` — оттенок, `a` — непрозрачность, всё `0..1` (обрезается). Сила оттенка — наибольшее из `r`, `g`, `b`: `1` — модель целиком в цвете (детали видны только яркостью текстуры), `0.3` — текстура со своими цветами видна, цвет лишь подкрашивает, `0` — одна текстура. Слабый оттенок того же цвета — цвет, умноженный на силу: `(0.35, 1, 0.45)` → `(0.105, 0.3, 0.135)`. Цвет хранится в слоте до следующего вызова или выгрузки уровня (`hide` и `show` другой модели его не сбрасывают); задать можно до `show`. Тот же цвет повторно ничего не делает — звать можно каждый кадр. По умолчанию — светло-голубой `(0.7, 0.85, 1)`, `a = 0.5`. `false`: плохой `id` или не число (в логе `! [preview_model] preview_model_set_color: invalid color`) |
| `level.preview_model_shown([id])` | `true`, если слот показан (по последнему `show` / `hide`) |

- `hpb` — `vector` углов в радианах: x — курс, y — тангаж, z — крен (`XFORM.setHPB(hpb.x, hpb.y, hpb.z)`). **У `se_obj.angle` порядок другой** — x — тангаж, y — курс: объект из `alife():create` с `se_obj.angle = vector():set(p, h, b)` стоит так же, как призрак с `hpb = vector():set(h, p, b)`. Курс по камере — `vector():set(device().cam_dir:getH(), 0, 0)`.
- `id` — слот `0..7`, без аргумента — `0`. Можно держать несколько призраков (например, объект и его пару).
- Вызов отвечает сразу, а изменение видно с конца кадра: движок применяет его на главном потоке после кадра (Lua может работать параллельно рендеру). Двигать призрак каждый кадр можно.
- Модель рисуется полупрозрачным «призраком»: текстура со светом «от камеры» (повёрнутые к взгляду грани светлее — объём виден при любом освещении), смешанная с цветом слота; края чуть светятся. Рисуется после сцены (как стекло), без записи глубины и тени; `r__instancing` её не касается. Шейдер — `gw_preview_ghost` базы (`gamedata\shaders\r3` и `shaders\gl`, DX11 и OpenGL); без него модель непрозрачная, со своими шейдерами (в логе `! [preview_model] no shader script ...`).
- «Можно / нельзя» — зелёный и красный цвет. Насыщенные `(0.35, 1, 0.45, 0.5)` и `(1, 0.3, 0.3, 0.5)` перекрашивают модель целиком. Чтобы текстура оставалась видна (у симметричной модели различимы перед и зад), берите слабый оттенок и большую непрозрачность, как «Обустройство баз»: `(0.157, 0.3, 0.171, 0.75)` и `(0.3, 0.127, 0.113, 0.75)`. Без `preview_model_set_color` (`level.preview_model_set_color == nil`) — партикл-маркер или подсказка на HUD.
- Выгрузка уровня (смена уровня, загрузка сейва, выход в меню) убирает все призраки и сбрасывает цвета слотов; после загрузки покажите призрак заново.

```lua
-- Призрак ящика у точки прицела, пока включён режим расстановки
local VISUAL = "dynamics\\box\\box_wood_01"

local function update_preview()
  if not level.preview_model_show then
    return                                   -- движок без превью: показываем маркер-партикл
  end
  local res = rq_result()
  local from, dir = device().cam_pos, device().cam_dir
  if not level.ray_pick(from, dir, 6, rq_target.rqtStatic, res, db.actor) then
    level.preview_model_hide()               -- некуда ставить - прячем
    return
  end
  local pos = vector():set(from):mad(dir, res.range)
  local hpb = vector():set(dir:getH(), 0, 0)     -- курс по камере; объекту потом se_obj.angle = (0, курс, 0)
  if level.preview_model_shown() then
    level.preview_model_set_transform(pos, hpb)
  elseif not level.preview_model_show(VISUAL, pos, hpb) then
    utils.debug("[addon:my_addon] no model %s", VISUAL)   -- файла нет: движок уже написал в лог
  end
end
```

### Габариты: level.model_bounds и level.get_bounding_volume

| Функция | Что делает |
|---|---|
| `level.model_bounds(visual, box)` | бокс модели `visual` (как ключ `visual` секции, `.ogf` можно не писать) в пространстве объекта — из заголовка OGF, поза привязки. Пишет в `box` (`Fbox()`), возвращает `true`; `false` — нет файла модели, нет бокса или слишком длинное имя, `box` не меняется. Файл читается один раз, дальше — кэш (до выгрузки уровня). Нужен для проверки пересечений при расстановке до создания объекта |
| `level.get_bounding_volume()` | `Fbox` всей статической геометрии текущего уровня (мировые координаты). Например, «актор упал за карту»: `db.actor:position().y < level.get_bounding_volume().min.y - 5` |

```lua
-- Пересекутся ли два будущих объекта: сравниваем их боксы (здесь - без поворота, для краткости)
local function box_of(visual, pos)
  local b = Fbox()
  if not level.model_bounds or not level.model_bounds(visual, b) then
    return nil                       -- старый движок или нет модели: берите свой радиус
  end
  -- из пространства объекта в мир: сдвиг на позицию (повёрнутый объект - см. Fmatrix:setHPB)
  return {min = vector():set(b.min):add(pos), max = vector():set(b.max):add(pos)}
end
```

- Бокс — по модели в позе привязки, а не по физической оболочке: у модели с длинными торчащими частями он больше видимого «тела». Для таких моделей задавайте бокс вручную своим ключом (так делает `gwd_base_building`: `bb_box`).
- Тот же движок даёт точную нормаль попадания луча по объекту (`rq_result.normal` — грань формы кости, а не направление от её центра): верх стола или ящика у края больше не выглядит склоном. Признак этого движка — `level.model_bounds ~= nil`.

### Картинка модели в окне: level.ui_preview_*

Модель (как ключ `visual` секции, `.ogf` можно не писать) рисуется в текстуру, которую показывает обычный `CUIStatic` (`InitTexture`). Рендер тот же, что у миниатюр вкладки «Визуалы» редактора фракций (`PreviewSceneRenderer`: DX11 и OpenGL, на R1 его нет): модель без освещения, камера наведена по габаритам, фон прозрачный. Работает и в меню, и на уровне. На старом движке `level.ui_preview_thumb == nil`.

| Функция | Что делает |
|---|---|
| `level.ui_preview_supported()` | `true`, если рендер умеет картинки (R2 / R4 / GL). `false` — показывайте иконку инвентаря |
| `level.ui_preview_thumb(visual, yaw, pitch, size)` | миниатюра модели. `yaw` — поворот камеры вокруг модели, `pitch` — камера выше модели (больше нуля — сверху), градусы; `size` — сторона текстуры в текселях (`32..512`, обрезается). Возвращает `""`, пока миниатюра ждёт рендера (вызов ставит её в очередь), потом — имя текстуры для `InitTexture`. Готовая миниатюра живёт до конца сессии (на DX11 ещё и на диске, `appdata\cached_dyn_textures`: следующий запуск берёт её оттуда). За кадр рендерится не больше `npc_preview_scene_budget_per_frame` моделей (консоль, по умолчанию 1, `1..500`) |
| `level.ui_preview_framing(pan_x, pan_y, pan_z, distance_offset, frame_aspect)` | кадрирование следующих вызовов `ui_preview_thumb` / `ui_preview_live_set`: сдвиг камеры по её осям (положительно по y — вид выше, модель в кадре ниже), дистанция до модели (положительно — дальше, видно больше модели) и пропорции кадра (ширина / высота, `0` и меньше — квадрат). Текстура — `size × round(size / frame_aspect)` (высота `32..512`). Неквадратный кадр без `ui_preview_fit` растянут по x в `frame_aspect²` раз — для неквадратных картинок включайте `ui_preview_fit`. Входит в ключ кэша. Настройка глобальная: после своих вызовов верните `0, 0, 0, 0, 0` (кадрирование движка: камера в центре бокса модели на дистанции по её радиусу) |
| `level.ui_preview_fit(fit)` | режим «вписать» для следующих вызовов: `fit` от `0` до `1` (обрезается) — какая часть модели от макушки вниз входит в кадр вместе с шириной (`1` — целиком, `0.6` — по пояс с головой). Макушка — над костью `bip01_head`, низ — самая низкая кость, поэтому модели одного скелета стоят в кадре одинаково; без `bip01_head` — по боксу модели. Пропорции кадра (`frame_aspect`) учитываются честно, модель не растягивается; пан и дистанция `ui_preview_framing` — поправки поверх, в метрах. `0` — кадрирование движка. Входит в ключ кэша; настройка глобальная — после своих вызовов верните `0`. `level.ui_preview_fit == nil` — движок старый, неквадратный кадр там искажается: берите квадратный. Пропорции кадра для картинки в окне считайте **на экране**: окно 1024×768 растягивается по осям отдельно, на 16:9 единица по x шире в 4/3 раза: `frame_aspect = (ширина / высота статика) × (device().width / device().height) / (1024 / 768)`. Пример — плитки аддона «Расширенные напарники» (`gwd_companion_extended_tiles.script`) |
| `level.ui_preview_live_set(slot, visual, yaw, pitch, size)` | «живая» картинка в слоте `0..3`: модель остаётся созданной, текстура слота перерисовывается, только когда меняются `visual`, `yaw`, `pitch` или `size` (в кадре движка, не сразу). Те же аргументы повторно ничего не делают — звать можно каждый кадр. Для вращения меняйте `yaw` |
| `level.ui_preview_live_ready(slot)` | `true`, когда текстура слота уже содержит модель. Становится `false` при смене модели и после сброса устройства (смена разрешения) — до следующего рендера |
| `level.ui_preview_live_texture(slot)` | имя текстуры слота (`$user$gw_live_preview_<slot>`), одно и то же для любой модели |
| `level.ui_preview_live_clear(slot)` | освобождает модель и текстуру слота. Звать при закрытии окна |

- **Один размер на всё.** Рендер держит один набор буферов размера `size`: разные размеры в соседних вызовах пересоздают их при каждой смене. Миниатюры и живая картинка одного окна должны быть одного размера; «Обустройство баз» использует `128`.
- **`InitTexture` — только после готовности.** Для миниатюры — когда `ui_preview_thumb` вернула имя; для живого слота — когда `ui_preview_live_ready` стала `true`. После каждого перехода `ready` из `false` в `true` вызывайте `InitTexture` снова: после сброса устройства текстура слота создаётся заново. Прямоугольник текстуры задавайте явно — `Frect():set(0, 0, size, size)` (неквадратный кадр — `0, 0, size, высота`) и `SetStretchTexture(true)`: `GetTextureRect` сразу после `InitTexture` возвращает прямоугольник прошлой текстуры статика.
- **Цена.** Миниатюра рендерится один раз на модель и настройки (модель создаётся и сразу удаляется, в памяти остаётся текстура `size × size`). Поэтому `yaw` миниатюры менять не нужно: каждый новый угол — новая текстура до конца сессии и новый файл на диске. Живой слот рендерит модель при каждом изменении; аддон крутит её не чаще 15 раз в секунду и только пока показан курсор.
- **Нет файла модели.** Движок проверяет файл до очереди рендера (как `level.preview_model_show`): `ui_preview_thumb` для такой модели всегда возвращает `""`, `ui_preview_live_set` очищает слот (`ui_preview_live_ready` — `false`). В лог — одна строка на имя: `! [preview_model] ui_preview_thumb: no model file '<visual>'`.

```lua
-- Миниатюра в строке списка и крутящаяся картинка выбранной модели. icon, picture - CUIStatic окна
local SIZE = 128                     -- одна сторона для миниатюр и живой картинки (см. выше)
local thumbs = {}                    -- [visual] = имя текстуры, когда готова

-- Квадратная картинка в статике: прямоугольник всей текстуры, растянуть на статик
local function show_texture(st, name)
  st:InitTexture(name)
  st:SetTextureRect(Frect():set(0, 0, SIZE, SIZE))
  st:SetStretchTexture(true)
  st:Show(true)
end

-- Строка списка: миниатюра, если готова, иначе иконка инвентаря (зовите, пока не вернёт true,
-- например раз в 100 мс из Update окна)
local function row_picture(icon, visual)
  if not (level.ui_preview_supported and level.ui_preview_supported()) then
    return true                      -- старый движок или R1: остаётся иконка
  end
  local name = thumbs[visual]
  if not name then
    name = level.ui_preview_thumb(visual, 35, 20, SIZE)   -- "" - ещё в очереди рендера
    if name == "" then
      return false
    end
    thumbs[visual] = name
  end
  show_texture(icon, name)
  return true
end

-- Живая картинка в слоте 0: крутится 30 градусов в секунду, пока окно открыто
local yaw, was_ready = 0, false
local function picture_update(picture, visual, dt_ms)
  yaw = (yaw + 30 * dt_ms / 1000) % 360
  level.ui_preview_live_set(0, visual, yaw, 20, SIZE)  -- рендер в кадре движка, только при изменении
  local ready = level.ui_preview_live_ready(0)
  if ready and not was_ready then                       -- готова впервые или после сброса устройства
    show_texture(picture, level.ui_preview_live_texture(0))
  end
  was_ready = ready
end

-- Окно закрывается: модель и текстура слота больше не нужны
local function picture_close()
  level.ui_preview_live_clear(0)
  was_ready = false
end
```

### Точка мира на экране: game.world2ui

`game.world2ui(pos[, hud[, allow_offscreen]])` — где на экране точка мира `pos` (`vector`), в координатах UI `1024×768`: в них же задают `x`, `y` окон в XML и `SetWndPos`. UI растянут на весь экран при любом соотношении сторон, поэтому координаты одни и для 4:3, и для 16:9. Возвращает `vector2`; `x = y = -9999` — точка позади камеры или (без `allow_offscreen`) за краем экрана.

- `hud = true` — проекция худа (FOV модели оружия: `hud_fov × fov`), а не камеры: для точек на модели в руках. По умолчанию `false`.
- `allow_offscreen = true` — точка перед камерой, но за краем экрана, тоже получает координаты (меньше `0` или больше `1024` / `768`): например, чтобы прижать стрелку к краю. Позади камеры — всё равно `-9999`.
- Считается на процессоре по матрицам последнего кадра (`Device.mFullTransform`), одинаково для DX11 и OpenGL. Перекрытие стенами не учитывается (нужно — луч `level.ray_pick` от камеры).
- Вызов и `-9999` — как у `game.world2ui` Anomaly и IX-Ray: их скрипты работают без правок.
- На старом движке `game.world2ui == nil`: проверяйте наличие. Пример с запасным путём — в разделе «[Окно над точкой мира](#окно-над-точкой-мира-levelui_anchor)».

> **Подпись, которая должна стоять на точке, — через `level.ui_anchor`, а не `world2ui` из `actor_on_update`.** `actor_on_update` приходит не каждый кадр (см. [Каждый кадр](#каждый-кадр-actor_on_frame)): подпись обновляется ~5 раз в секунду и дёргается при повороте камеры. `world2ui` годится для разового расчёта (куда показать стрелку, видна ли точка).

Рабочий пример — подписи режима «Смарт» аддона `gwd_base_building` (`gwd_base_building_smarts_mode.script`, `draw_labels`; пул окон — `gwd_base_building_ui`): на движке с `level.ui_anchor` подписи привязаны к точкам (`label_world`), без него — ставятся через `world2ui` (`label`). Тексты пересобираются раз в 250 мс, текст окна меняется только при изменении, подписи дальше заданного расстояния и сверх лимита не показываются.

### Окно над точкой мира: level.ui_anchor

`level.ui_anchor(wnd, pos[, dx, dy])` привязывает окно UI к точке мира: каждый кадр, перед отрисовкой интерфейса, движок ставит левый верхний угол окна в точку `pos` на экране плюс `(dx, dy)` в координатах UI `1024×768`. Камера та же, что у 3D-мира и фигур `level.draw_*` этого кадра, поэтому подпись не отстаёт от поворота камеры, как бы редко ни приходил Lua-апдейт. Точка позади камеры или за краем экрана — окно скрыто (`Show(false)`), в поле зрения — показано: видимостью привязанного окна управляет движок.

| Функция | Что делает |
|---|---|
| `level.ui_anchor(wnd, pos[, dx, dy])` | привязать окно (или сдвинуть точку привязки); `dx, dy` — смещение угла окна от точки, для «низ по центру над точкой» — `-ширина/2, -высота`. `false`: нет уровня или окна, у окна нет родителя (в логе `! [world_draw] ui_anchor: the window has no parent ...`), значение не число, больше 256 привязок (о лимите — одна строка в логе до выгрузки уровня) |
| `level.ui_anchor_remove(wnd)` | отвязать (`false` — окно не было привязано); окно остаётся там, где стояло, с последней видимостью — поставьте её сами |
| `level.ui_anchor_clear()` | отвязать все окна |

- Окно — **прямой потомок диалога, нарисованного поверх HUD** (`get_hud():AddDialogToRender(dlg)`, окно создано с родителем `dlg`). Каждый кадр движок проверяет, что диалог ещё рисуется и окно его потомок; иначе привязка тихо снимается, окно не трогается. Всё равно отвязывайте окна перед `RemoveDialogToRender`. Выгрузка уровня снимает все привязки.
- Задавайте привязку один раз и повторно — только когда точка изменилась; каждый кадр звать не нужно.
- Во втором вьюпорте (3D-прицел) окна не двигаются: камера там — прицела.
- На старом движке `level.ui_anchor == nil` — ставьте окно сами через `game.world2ui`.

```lua
-- Подпись над точкой мира: привязка (новый движок) или world2ui (старый).
-- label - CUIStatic, созданный с родителем hud (окно из get_hud():AddDialogToRender), w, h - его размер
local pos = vector()

local function place_label(label, w, h, x, y, z)
  if level.ui_anchor then
    -- движок сам поставит низ подписи по центру над точкой каждый кадр и спрячет её позади камеры
    level.ui_anchor(label, pos:set(x, y, z), -w / 2, -h)
    return
  end
  if not game.world2ui then
    label:Show(false)                              -- совсем старый движок: подписей нет
    return
  end
  local p = game.world2ui(pos:set(x, y, z))        -- запасной путь: позиция на момент вызова
  label:Show(p.x > -9000)
  label:SetWndPos(p.x - w / 2, p.y - h)
end

local function remove_label(label)
  if level.ui_anchor_remove then
    level.ui_anchor_remove(label)                  -- отвязать, иначе движок покажет его снова
  end
  label:Show(false)
end
```

### Фигуры в мире: level.draw_*

Простые фигуры из линий в мире — для режимов редактирования аддонов (кольцо радиуса, точки, направления, маршруты) вместо мигающих партиклов. Рисует отладочный рендер движка (`IDebugRender`, шейдер `editor\wire`, как точки костей в Player Hud Tuner), но в любой сборке, включая Release, на DX11 и OpenGL.

**Фигуры удерживаются**: фигура задаётся один раз по своему `id` (строка) и видна, пока её не зададут снова (тот же `id` — замена), не уберут или не выгрузится уровень. Слать её каждый кадр не нужно — задавайте снова, только когда она изменилась. Начинайте `id` с имени своего аддона (`"my_addon.ring"`): фигуры всех аддонов лежат вместе, а `draw_remove_prefix("my_addon.")` уберёт только ваши.

| Функция | Что рисует |
|---|---|
| `level.draw_line(id, a, b, color)` | отрезок `a`–`b` |
| `level.draw_circle(id, center, radius, color[, segments])` | окружность в горизонтальной плоскости на высоте `center`; `segments` — 3..128, без него — по радиусу (16..64) |
| `level.draw_polyline(id, points, [closed, ]color)` | ломаная через `points` — массив `{vector, ...}` (2..512 точек, по порядку `1..n`); `closed = true` — последняя точка соединена с первой. Кольцо по земле: точки, опущенные лучом вниз |
| `level.draw_box(id, center, half, hpb, color)` | бокс: центр, половины размеров по его осям (`vector`), поворот `hpb` — радианы `(heading, pitch, bank)`, как у `level.preview_model_show` |
| `level.draw_sphere(id, center, radius, color)` | сфера тремя окружностями (горизонтальная и две вертикальные) |
| `level.draw_arrow(id, from, to, color[, head])` | стрелка: отрезок и наконечник из 4 линий у `to`; `head` — длина наконечника, без него — четверть стрелки, не больше 0.5 м |
| `level.draw_remove(id)` | убрать фигуру; `false` — такой не было |
| `level.draw_remove_prefix(prefix)` | убрать все фигуры, чей `id` начинается с `prefix`; сколько убрано |
| `level.draw_clear()` | убрать все фигуры (всех аддонов) |
| `level.draw_count()` | сколько фигур сейчас |

- `color` — `0xAARRGGBB`, удобно через `GetARGB(255, r, g, b)`. Альфа не учитывается: линии непрозрачные.
- Линии в 1 пиксель, с проверкой глубины: стены и земля перед фигурой её закрывают. Кольцо на высоте центра на склоне уйдёт под землю — кладите точки на землю (`draw_polyline`) и приподнимайте на 0.1 м.
- Ответ `false` (и строка `! [world_draw] ...` в логе): нет уровня, пустой `id` или длиннее 128 символов, значение не число, радиус или размер не в `(0, 10000]`, не те точки у `draw_polyline`, лимит 1024 фигур (о лимите — одна строка до выгрузки уровня).
- Рисуются после 3D-мира и до интерфейса (UI поверх линий). Фигура превращается в линии сразу при вызове, рендер пересобирает пакеты только после изменения.
- На старом движке `level.draw_line == nil`: держите запасной путь (партиклы).

```lua
-- Кольцо радиуса и столб центра для своего режима; запасной путь - партиклы.
-- PREFIX - начало id всех фигур аддона: при выходе из режима убираем только свои
local PREFIX = "my_addon."

local function show_area(x, y, z, r, ok)
  if not level.draw_line then
    return false                                  -- старый движок: рисуйте партиклами
  end
  local color = ok and GetARGB(255, 90, 255, 120) or GetARGB(255, 255, 70, 70)
  local pts = {}
  for i = 1, 32 do                                -- 32 точки окружности
    local a = (i - 1) * 2 * math.pi / 32
    local px, pz = x + math.cos(a) * r, z + math.sin(a) * r
    pts[i] = vector():set(px, y + 0.1, pz)        -- здесь можно опустить точку на землю лучом
  end
  level.draw_polyline(PREFIX .. "ring", pts, true, color)     -- замкнутое кольцо
  level.draw_line(PREFIX .. "pole", vector():set(x, y, z), vector():set(x, y + 2, z), color)
  return true
end

local function leave_mode()
  if level.draw_remove_prefix then
    level.draw_remove_prefix(PREFIX)              -- фигуры других аддонов остаются
  end
end
```

Рабочий пример — режим «Смарт» аддона `gwd_base_building` (`gwd_base_building_smarts_mode.script`, `draw_shapes`, `sphere_shapes`): кольца, кубы и шары точек работ, стрелки направлений, линии патрулей, каркас сферы зоны смарта (кольца-широты `draw_circle` и дуги-меридианы `draw_polyline` под одним префиксом `id`, убираются через `draw_remove_prefix`). Кольцо выбранного смарта кладётся на землю лучами один раз, не каждый кадр.

### Свой радиус онлайна: alife_switch_distance

Необязательный ключ секции любого ALife-объекта: свой радиус перехода в онлайн и оффлайн (м) вместо общего `[alife] switch_distance` (`configs\alife.ltx`, в GW — 2500 м, то есть почти весь уровень онлайн). Гистерезис тот же (`switch_factor`, консоль `al_switch_factor`): онлайн ближе `d * (1 - switch_factor)`, оффлайн дальше `d * (1 + switch_factor)`, между ними объект остаётся как был.

```ini
; Декор аддона: онлайн ближе 75 м, оффлайн дальше 225 м (при switch_factor = 0.5)
[my_decor_chair]:physic_object
visual                = dynamics\my_addon\chair_01   ; модель
alife_switch_distance = 150                          ; свой радиус, м; 0, отрицательное или нет ключа - общий
```

- Объект со своим радиусом **уходит в оффлайн, даже если он физобъект или лампа** (у них движок иначе запрещает оффлайн: `flSwitchOffline` снят в конструкторе). Решение принимается на лету, поэтому работает и для объектов из старых сейвов.
- Значение читается из секции при создании объекта и при каждой загрузке сейва; в сейв не пишется (формат сейва не менялся). Поменяли ключ — после загрузки действует новое значение.
- Отряды, группы и пропуск времени остаются на общем радиусе; ключ у НПС в отряде ничего не даёт. Объект, прикреплённый к родителю (предмет в инвентаре), сам не переключается.
- Ключ не действует у объектов, которые никогда не уходят в оффлайн (рестрикторы, лестницы, ломаемые объекты класса `O_BRKBL`, смарт-каверы).
- Радиус важнее флага: `se_obj:can_switch_offline(false)`, `alife():set_switch_offline(id, false)` и `alife_set_switch_offline` плагина у объекта с ключом ничего не меняют. Удержит в онлайне только свой серверный Lua-класс, чей метод `can_switch_offline()` возвращает `false`. Запретить онлайн можно по-старому: `can_switch_online(false)`.
- Расстояние до актора меряется от позиции серверного объекта. У физобъекта и лампы она не меняется при перемещении: в одиночной игре клиент её серверу не передаёт, это точка создания.
- **Каждый уход в оффлайн откатывает объект.** Оффлайн уничтожает клиентский объект, а физобъект и лампа отдают своё состояние серверному только при сохранении игры. Следующий онлайн создаёт объект заново, и всё, что изменилось после последнего сохранения (если его не было — после создания), пропадает:
  - положение и поворот — как в последнем сохранении, без него — точка создания (`alife():create`, `all.spawn`): сдвинутый, упавший или отброшенный взрывом объект возвращается;
  - лампа снова целая (здоровье серверному объекту не передаётся); включена или выключена — как в последнем сохранении;
  - данные биндера (`pstor`, всё, что пишет его `save`) — как в последнем сохранении.

  Если метод `keep_saved_data_anyway()` серверного класса возвращает `false` (по умолчанию — в том числе у своего Lua-класса аддона, который его не переопределяет), при каждом уходе в оффлайн клиентские данные стираются целиком, даже после сохранения: `pstor` биндера пуст, лампа включена. Положение из сохранения остаётся. У классов базы `se_item.se_physic` и `se_item.se_lamp` метод возвращает `true`.

  Ключ подходит для декора, который не меняется. Состояние, которое должно пережить оффлайн, храните сами (например, в `save_state` аддона) и восстанавливайте в `net_spawn` биндера.
- В Lua радиус виден только на чтение: `se_obj.switch_distance` (0 — общий радиус).

### Подсказка физобъекта из секции: tip_text

Физобъект (`CPhysicObject`) и висячая лампа (`CHangingLamp`) читают ключ `tip_text` секции при выходе в онлайн: это id строки локализации для подсказки «использовать» под прицелом, как у болта и предметов. Ключ читается до `net_spawn` биндера и событий спавна, поэтому они могут заменить подсказку уже при спавне; скрипт — и позже.

```ini
[my_lamp]:physic_object
visual   = dynamics\light\my_lamp_01
tip_text = st_my_addon_lamp_switch    ; «F — включить»: строка в text\<язык>\ аддона
```

### Неподвижный физобъект как уровень: static_collision

Физобъект (`CPhysicObject`: класс `O_PHYS_S` базы или свой класс аддона с клиентом `CPhysicObject`) с ключом `static_collision = true` стоит как часть уровня: по нему можно ходить и прыгать, его не сдвигают выстрелы, взрывы, НПС и брошенные предметы. Для расставляемого игроком декора (мебель, ящики), который не должен двигаться. Ключ читается при загрузке секции; нет ключа или `false` — объект ведёт себя как раньше.

Почему не `fixed_bones`: закреплённая кость — всё ещё тело физики, и контроллер персонажа считает касание такого тела касанием движущегося объекта (жёстче пружина контакта, «ступенька» на кромке). Актёра на таком объекте сталкивает, и он скользит.

При выходе объекта в онлайн движок:
- строит статическую коллизию (`CPHStaticGeomShell`, как у разрушаемых объектов) из форм **всех** видимых костей модели (боксы, сферы, цилиндры в позе привязки), а не из одного бокса модели; скрытые кости (например, отломанные части из сейва) формы не дают. Материал — материал первой кости с формой;
- закрепляет **все** элементы физоболочки (и свободные: колёса, шарниры) и выключает ей столкновения: оболочка остаётся (её используют код объекта и кости), но ни с чем не сталкивается и спит;
- не передаёт оболочке импульс попадания: урон и колбэки попадания работают как раньше, толчка нет.

Лучи (`level.ray_pick`, пули, подсказка «использовать») идут по форме столкновения объекта, как и раньше. Нет ни одной кости с формой — строка `! [static_collision] ... no bone with a physics shape` в логе, объект остаётся обычным физобъектом.

Ограничение: объект не двигается и из скрипта (`set_const_force`, импульсы; `force_set_position` двигает только оболочку, не коллизию) — для переноса пересоздайте объект на новом месте.

```ini
[my_bench]:physic_object
visual           = dynamics\my_pack\bench_01
fixed_bones      = link   ; на движке без static_collision корень хотя бы закреплён
static_collision = true   ; по скамейке можно ходить, её не сдвинуть
```

### Коллизия инвентарного ящика: static_collision

У инвентарного ящика (класс `S_INVBOX`, клиент `CInventoryBox`) физоболочки нет: актор, НПС, брошенные предметы и гранаты проходят сквозь него. У тайников уровней это незаметно — они стоят внутри геометрии уровня. А ящик, который ставит аддон (рюкзак, сейф на базе игрока), оказывается «призраком»: модель видна, обыскать можно (луч идёт по формам костей), а пройти можно насквозь.

Ключ секции `static_collision = true` даёт ящику ту же статическую коллизию, что и физобъекту (раздел выше): при выходе в онлайн она строится из форм всех видимых костей модели в точке ящика. Такой ящик `CGameObject::net_Spawn` не опускает на плоскость AI-сетки (`can_validate_position_on_spawn() == false`): он стоит там, где создан, — на полке, столе, другом ящике. По нему ходят и прыгают, на нём лежат предметы. Обыск (F), подсказка и `level.ray_pick` работают как раньше: лучи идут по форме столкновения (`CCF_Skeleton`). Без ключа или на старом движке ящик без коллизии, поэтому ключ можно писать и в аддоне для старого движка.

Ещё два ключа, как у физобъекта:
- `npc_collision = false` — контроллеры НПС и мутантов проходят сквозь ящик, актор сталкивается с ним (см. [НПС проходят сквозь физобъект](#нпс-проходят-сквозь-физобъект-npc_collision));
- `is_ai_obstacle` — ящик считается препятствием для путей НПС и их обхода (`moving_objects`). По умолчанию `true`, если `static_collision = true` и `npc_collision` не `false`; иначе `false`, как у ящиков раньше.

Ограничения:
- у модели нужна хотя бы одна кость с формой без флага `sfNoPhysics`. Иначе в логе `! [static_collision] [<секция>] visual [<модель>]: no bone with a physics shape - the inventory box has no collision`, и ящик остаётся без коллизии;
- коллизия строится один раз при выходе в онлайн. Перенос — только `alife():teleport_object` (уводит ящик в оффлайн, при новом выходе в онлайн коллизия строится заново). `force_set_position` сдвигает модель, а коллизия остаётся на старом месте;
- статические коллизии друг с другом не сталкиваются, поэтому ящик, поставленный в коллизию другого объекта или уровня, ни с чем не «конфликтует». Если ящик поставлен туда, где стоит актор, контроллер выталкивает актора, как из любой геометрии.

```ini
; Тайник аддона: ящик, который игрок ставит на базе
[my_stash]:inventory_box
visual           = dynamics\box\box_wood_01   ; у кости модели есть форма-бокс без sfNoPhysics
static_collision = true    ; сквозь ящик не пройти, на него можно встать (старый движок ключ не читает)
;npc_collision   = false   ; если НПС должны проходить сквозь ящик (по умолчанию упираются и обходят)
```

### НПС проходят сквозь физобъект: npc_collision

Ключ секции физобъекта (`CPhysicObject`) `npc_collision = false`: контроллеры НПС и мутантов проходят сквозь объект, а актор сталкивается с ним как раньше — стоит, ходит, прыгает. Для низкого декора под ногами, на котором стоят работы смарта: спальный мешок, матрас, настил, мостки. Без ключа или с `true` — как раньше. Ключ читается при загрузке секции. Старый движок ключ не читает, и объект остаётся препятствием.

Почему не `static_collision` и не `[collide] ignore_static`: статическая коллизия — часть уровня, и НПС упирается в матрас высотой около 10 см, не доходя до точки работы; `ignore_static` убирает только контакты с геометрией уровня, на персонажей он не влияет.

Как работает: объект получает колбэк контакта, который сбрасывает касание, если второе тело — контроллер персонажа (`CPHObject::tpCharacter`), не актор (так же двери пропускают НПС). Колбэк ставится на статическую оболочку при `static_collision = true`, иначе на физоболочку. Трупы (рэгдолл), брошенные предметы, гранаты и пули сталкиваются с объектом как раньше.

`is_ai_obstacle` по умолчанию следует за ключом: при `npc_collision = false` объект не считается препятствием для путей НПС и их обхода (`moving_objects`), если `is_ai_obstacle` не задан явно. Строка `is_ai_obstacle = false` работает и на старом движке — пишите её рядом с `npc_collision = false`.

Ограничения:
- НПС идёт по высоте AI-сетки (по земле) и визуально утопает в объекте на его толщину — на объектах ниже 15–25 см это почти не видно;
- работа на высокой мебели (кровать, стол) этим ключом не чинится: НПС лёг бы внутри модели;
- AI-сетка статична, декор её не меняет: НПС и раньше строил путь сквозь объект, а останавливала его физика.

```ini
[my_sleeping_mat]:physic_object
visual           = dynamics\equipments\mattress02
fixed_bones      = bone01_(1)
static_collision = true    ; актор ходит по матрасу, как по полу
npc_collision    = false   ; НПС проходят к точке сна на матрасе
is_ai_obstacle   = false   ; не препятствие для путей НПС (работает и без пересборки)
```

### Тайник вне AI-сетки: флаг use_ai_locations

Это не новая функция, а разбор старого экспорта `cse_alife_object:use_ai_locations(bool)` (флаг `flUsedAI_Locations`, бит 128 `object_flags`). Нужен аддону, который ставит инвентарный ящик (`S_INVBOX`) на стол, полку или второй этаж, где нет AI-сетки: с флагом клиент при выходе в онлайн ставит ящик на плоскость AI-сетки (`CGameObject::net_Spawn`), и ящик со стола оказывается на полу под столом.

Менять флаг можно **только у объекта в онлайне**. Офлайн-объект лежит в графовом реестре ALife, который добавляет и убирает его по этому флагу (`CALifeGraphRegistry::add` / `remove`): снятый флаг у зарегистрированного объекта оставит в реестре указатель на удалённый объект. `alife():create(...)` без родителя регистрирует объект сразу (аргумент `false` в конце не помогает), поэтому снять флаг до регистрации из Lua нельзя. Телепорт (`alife():teleport_object`) требует флаг (`CALifeGraphRegistry::change`).

Порядок, который так делает `gwd_base_building` (ключ типа `bb_no_ai`, `gwd_base_building_streamer.script`):

```lua
-- se - серверный объект ящика, sim = alife(). Вызывать на тике, пока ящик не сменил флаг
if se.online then
  se:use_ai_locations(false)          -- онлайн-объект не в графовом реестре: флаг можно менять
  sim:set_switch_online(se.id, false) -- клиентский объект уже посажен на AI-сетку: уводим ящик в оффлайн
  sim:set_switch_offline(se.id, true) -- один раз, чтобы он вернулся без флага
end
-- на следующих тиках: когда se.online == false, вернуть флаги переключения
-- (set_switch_online(id, true) и set_switch_offline(id, true) - как у нового объекта);
-- ящик выйдет в онлайн уже без флага и встанет точно там, где его поставили
-- перед телепортом: se:use_ai_locations(true) (снова только в онлайне), после - повторить цикл
```

Флаг хранится в сейве вместе с объектом. Запомните у себя, что флаг уже снят: ящик, сохранённый посреди цикла, после загрузки остаётся с `set_switch_online(false)` — верните флаги переключения один раз.

Модели тайников `meshes\dynamics\equipment_cache\*_case.ogf` (в том числе visual по умолчанию у `[inventory_box]`) — **невидимые** хитбоксы (текстура `glow\glow_ghost` с нулевой альфой): база ставит их поверх тайников, встроенных в геометрию уровня. Для видимого ящика берите обычную модель: `dynamics\devices\dev_rukzak\dev_rukzak`, `dynamics\box\box_paper`, `dynamics\box\box_metall_01` и т. п. Тайник открывается клавишей F, только если луч прицела попадает в форму кости модели (раздел IKDATA `.ogf`): нужна хотя бы одна кость с формой (box / sphere / cylinder) без флага `sfNoPickable`. У `equipments\item_box_01_visual` (видимый двойник `equipment_box_01_case`) флаг стоит: тайник виден, но не открывается и не выбирается прицелом. Поэтому «Обустройство баз» кладёт свою копию модели со снятым флагом (`gwd_base_building\stash_box`).

### Курсор поверх игры без паузы: AllowMovement

Как показать курсор в идущей игре и отдать мышь своему окну, пока зажата клавиша (как Alt в Genshin Impact), — на штатных вызовах:

- `get_hud():AddDialogToRender(wnd)` — окно (`CUIScriptWnd`) только **рисуется** поверх HUD: ввод не берёт, камера и стрельба работают как обычно.
- `wnd:ShowDialog(false)` — окно получает ввод: показывается курсор, мышь двигает его, а не камеру, клики, колесо и клавиши идут сначала окну. Чтобы поставить игру на паузу, нужен отдельный вызов `device():pause(true)`. `level.main_input_receiver()` вернёт это окно (своё проверяйте через `mir:WindowName()`). Без `AllowMovement` (ниже) актёр стоит.
- `wnd:HideDialog()` — курсор прячется, камера снова управляет. Окно при этом снимается с отрисовки: верните его через `get_hud():AddDialogToRender(wnd)` и `wnd:Enable(true)`.
- Для переключения между режимами: `ShowDialog` не трогает уже показанное окно (`IsShown()`), поэтому перед ним вызовите `get_hud():RemoveDialogToRender(wnd)` и `wnd:Show(false)`.
- Отпускание клавиши: `on_key_release` приходит **до** окон и виден при открытом окне. Но при Alt + Tab движок сбрасывает клавиши без отпускания (`CLevel::IR_OnDeactivate`), а при открытой консоли отпускание уходит ей. Надёжнее `on_key_hold`: он приходит каждый кадр, пока клавиша зажата; нет 2–3 кадра подряд — клавиша отпущена.
- `ShowDialog` ставит курсор в центр. Чтобы вернуть его на прежнее место: `GetCursorPosition()` перед `HideDialog` и `SetCursorPosition(vector2():set(x, y))` сразу после `ShowDialog`.
- Поле ввода с фокусом забирает все клавиши: перед `HideDialog` снимите фокус (`edit:CaptureFocus(false)`), иначе при следующем показе клавиши уйдут полю.
- Не прячьте окно, пока зажата ЛКМ (игрок тянет ползунок списка): отпускание придёт без окна, и ползунок останется «захваченным». Следите за `MOUSE_1` в `on_key_press` / `on_key_release` / `on_key_hold` и прячьте окно в следующем кадре после отпускания. В новой сборке `CUIDialogWnd::Show(false)` (и `HideDialog`) сам сбрасывает захват мыши во всём дереве окна — это страхует потерянное отпускание; на старой ползунок отцепляется следующим щелчком ЛКМ.
- Список с фильтром без пересоздания строк: делайте строки без родителя и ставьте в `CUIScrollView` через `AddWindow(row, false)` — `Clear()` их снимает, не удаляя. Но `xml:InitButton(path, nil)` включает кнопке авто-удаление даже без родителя: сразу вызывайте `row:SetAutoDelete(false)`, иначе первый `Clear()` удалит строку, которую держит Lua. В конце отдайте строки скроллу (`SetAutoDelete(true)`, `AddWindow(row, true)`).

`wnd:AllowMovement(true)` — метод `CUIDialogWnd` (и `CUIScriptWnd`): пока окно получает ввод, клавиши, которые оно не взяло (`OnKeyboard` вернул `false`), идут дальше актёру — игрок ходит с открытым курсором, как в ПДА. `IsMovementAllowed()` — текущее значение. По умолчанию `false`: окна останавливают актёра, как раньше. Вызывайте до `ShowDialog`. На старом движке `wnd.AllowMovement == nil` — проверяйте наличие (без него окно работает, но актёр стоит).

Не отдавайте актёру переключатели (присесть / бег переключением): клавишу, которую окно не взяло, движок передаёт актёру дважды (из окна и из уровня, как у ПДА), и переключение отменится. Отдавайте только «удерживаемые» действия: `kFWD`, `kBACK`, `kL_STRAFE`, `kR_STRAFE`, `kACCEL`, `kCROUCH`, `kJUMP` (`dik_to_bind(dik)`).

```lua
-- Окно справа, видно всегда; пока зажат Alt - курсор на нём, мышь не крутит камеру.
-- wnd - экземпляр класса от CUIScriptWnd на весь экран (SetWndRect(Frect():set(0, 0, 1024, 768)), иначе клик мимо
-- прямоугольника окна до кнопок не дойдёт), с SetWindowName("my_panel")
local cursor_on, saved = false, nil

local function cursor_show()
  if cursor_on or level.main_input_receiver() then   -- открыто другое окно - курсор не нужен
    return
  end
  if wnd.AllowMovement then
    wnd:AllowMovement(true)                           -- новый движок: игрок ходит с курсором
  end
  get_hud():RemoveDialogToRender(wnd)                 -- только рисовалось - теперь будет получателем ввода
  wnd:Show(false)                                     -- ShowDialog не трогает уже показанное окно
  wnd:Enable(true)
  wnd:ShowDialog(false)                               -- false: индикаторы HUD не прятать
  if saved then
    SetCursorPosition(vector2():set(saved.x, saved.y))
  end
  cursor_on = true
end

local function cursor_hide()
  if not cursor_on then
    return
  end
  local p = GetCursorPosition()
  saved = {x = p.x, y = p.y}
  my_edit:CaptureFocus(false)                         -- поле не держит фокус до следующего показа
  wnd:HideDialog()                                    -- снимает и с отрисовки
  get_hud():AddDialogToRender(wnd)                    -- снова только рисуем
  wnd:Enable(true)                                    -- RemoveDialogToRender выключил окно
  cursor_on = false
end

-- клавиши: нажали / отпустили; on_key_hold - каждый кадр, пока зажата
local hold_seen, misses = false, 0
RegisterScriptCallback("on_key_press", function(dik) if dik == DIK_keys.DIK_LMENU then cursor_show() end end)
RegisterScriptCallback("on_key_release", function(dik) if dik == DIK_keys.DIK_LMENU then cursor_hide() end end)
RegisterScriptCallback("on_key_hold", function(dik) if dik == DIK_keys.DIK_LMENU then hold_seen = true end end)
RegisterScriptCallback("actor_on_update", function()
  if cursor_on then                                   -- отпускание потерялось (Alt + Tab, консоль)
    misses = hold_seen and 0 or misses + 1
    hold_seen = false
    if misses >= 3 then
      cursor_hide()
    end
  end
end)
```

Готовая обвязка этого примера (удержание клавиши, потерянное отпускание, ввод текста, списки с поиском) — сервис `addons.mode_panel()`, раздел «[Панель режима](#панель-режима-addonsmode_panel)». Рабочие примеры — панели режимов аддона `gwd_base_building` и редактор раскладки `gwd_level_editor`. Если ваш режим заканчивается при любом открытом окне (`level.main_input_receiver()`), пропускайте своё: `mir:WindowName() == "my_panel"` (у панелей сервиса — `P.owns(mir)`).

### Ввод окна во время паузы (SetWorkInPause)

`wnd:SetWorkInPause(true)` разрешает диалогу `CUIDialogWnd` или `CUIScriptWnd` принимать ввод во время паузы. По умолчанию флаг выключен. На старых сборках `wnd.SetWorkInPause == nil`. Проверяйте наличие метода до вызова `device():pause(true)`.

[Отладочный спавнер](#отладочный-спавнер) включает флаг до установки паузы. Если `device():is_paused()` вернул `false`, спавнер отдельно вызывает `device():pause(true)` и запоминает, что поставил игру на паузу сам. При закрытии окна или выключении флажка он вызывает `device():pause(false)` только для своей паузы. Для задержек интерфейса используйте `time_global_async()`, поскольку эти часы идут и во время паузы.

### Погода: замок level.weather_lock и событие weather_on_changed

Погоду мода выбирает `level_weathers.script` — на каждой смене игрового часа и при загрузке; всё, что аддон поставил через `level.set_weather`, держится только до этого момента. Замок говорит скрипту погоды: «вместо своего выбора ставь этот цикл». Замок один на всех: Lua-аддоны и плагины (`weather_lock` Plugin API) делят его, второй владелец получает отказ.

| Функция | Что делает |
|---|---|
| `level.weather_lock(name, forced[, owner])` | ставит цикл `name` (файл `environment\weathers`) сразу, как `level.set_weather(name, forced)`, и запирает его. `owner` — имя владельца (по умолчанию `"lua"`; задавайте id своего аддона). `false` и строка `! [weather] level.weather_lock('<name>'): ...` в логе: замок другого владельца, нет такого цикла, нет уровня или имени. Тот же владелец может перезапереть на другой цикл |
| `level.weather_unlock([owner])` | снимает свой замок; `false` — замка нет или он чужой. Погода остаётся, пока `level_weathers` не выберет следующую (смена часа) |
| `level.weather_locked()` | запертый цикл или `nil` |
| `level.weather_lock_owner()` | владелец замка (`"plugin:<id>"` у плагина) или `nil` |

Замок переживает смену уровня (новый уровень сразу встаёт на запертый цикл), но не сохраняется: новая игра и загрузка сейва его снимают — запирайте снова в `actor_on_first_update`. Пока играет эффект (выброс, пси-шторм), цикл подхватится после него. Замок плагина движок снимает при остановке плагина; замок Lua-аддона сам не снимается — снимайте его в `on_unload`.

Событие `weather_on_changed(weather, previous, fx, cycle)` шлёт движок, когда меняется погода или эффект: `weather` — то, что вернёт `level.get_weather()` (имя эффекта, пока он играет), `previous` — прежняя (`nil` — первая погода уровня), `fx` — играет ли эффект, `cycle` — цикл под эффектом. Повторная установка того же цикла события не даёт; изменение приходит в следующем кадре.

```lua
-- Пример: аддон «Сезоны» держит зимний цикл, пока игрок включил опцию, и пишет смену погоды в лог.
-- scripts\my_seasons.script

local OWNER = "my_seasons"     -- владелец замка: id аддона, чтобы чужой аддон не снял наш замок
local WINTER = "af3_dark_snow" -- цикл из environment\weathers (свой файл аддона или базы)

local function apply()
  if not level.weather_lock then
    return -- движок старее правки: функции нет, работаем без замка
  end
  if addons.options.get("my_seasons", "winter") then
    -- forced = true: переключить сразу, а не плавным переходом
    if not level.weather_lock(WINTER, true, OWNER) then
      utils.debug("[addon:my_seasons] weather locked by %s", tostring(level.weather_lock_owner()))
    end
  else
    level.weather_unlock(OWNER) -- своё снимаем; чужой замок функция не тронет
  end
end

-- weather_on_changed: смена цикла, начало и конец выброса. Событие редкое - обработчик может быть любым.
local function on_weather_changed(weather, previous, fx, cycle)
  utils.debug("[addon:my_seasons] weather %s -> %s (fx %s, cycle %s)",
    tostring(previous), weather, tostring(fx), tostring(cycle))
end

function on_game_start()
  -- замок не сохраняется в сейв: ставим его при каждой загрузке и новой игре
  RegisterScriptCallback("actor_on_first_update", apply)
  RegisterScriptCallback("weather_on_changed", on_weather_changed)
end
```

### Отмена выброса и пси-шторма: surge_on_before_start

`surge_on_before_start(kind, manual, flags)` шлёт `surge_manager.script` прямо перед началом выброса (`kind = "surge"`) или пси-шторма (`"psi_storm"`) с показом — после всех проверок «без показа» (выключен в настройках, уровень без выбросов, актор проспал). `manual` — `true`, если его запустил скрипт (`surge_manager.start_surge`), а не часы. `flags.ret_value = false` отменяет: событие проходит как пропущенное — приходит `surge_on_end(kind, true)`, артефакты обновляются, следующее назначается как обычно, подсказки «выброс прошёл, пока вы спали» нет. Плагин отменяет тем же полем результата (`event->result`, `BOOL false`).

```lua
-- Пример: пока идёт эскорт аддона, выбросы по часам не начинаются (их пропуск засчитывается как обычно).
local function on_before_surge(kind, manual, flags)
  -- manual: выброс, запущенный скриптом (сюжет, отладка), не трогаем
  if kind == "surge" and not manual and has_alife_info("my_addon_escort_active") then
    flags.ret_value = false
  end
end

function on_game_start()
  RegisterScriptCallback("surge_on_before_start", on_before_surge)
end
```

Запустить или закончить выброс из аддона — `addons.surge` (обёртки над `surge_manager` / `psi_storm_manager`; `kind` — `"surge"` по умолчанию или `"psi_storm"`):

| Функция | Что делает |
|---|---|
| `addons.surge.start(kind)` | запустить сейчас, как скриптовый старт (`manual = true` в `surge_on_before_start`). Проверки менеджера те же: выключено в настройках или уровень без выбросов — пройдёт как пропущенное. `true` — событие началось; `false` — уже идёт выброс или пси-шторм, или старт не состоялся |
| `addons.surge.stop(kind)` | закончить идущее сейчас, как конец волн: у выброса гибнут все, кто не в укрытии (как `surge_manager.stop_surge`). `false` — ничего не шло |
| `addons.surge.is_started(kind)` | идёт ли сейчас |

```lua
-- Пример: квест аддона в финале вызывает выброс (если игрок не выключил выбросы в настройках).
if not addons.surge.is_started() and addons.surge.start("surge") then
  news_manager.send_tip(db.actor, "st_my_addon_surge_begins", nil, "recent_surge") -- id строки в text\rus и text\eng
end
```

### Объекты в радиусе: level.objects_in_radius

`level.objects_in_radius(pos, radius[, clsid[, with_inventory]])` — таблица `{1..n}` онлайн-объектов, чья точка (`obj:position()`) не дальше `radius` от `pos`, ближние первыми. `clsid` — значение таблицы `clsid` (как `obj:clsid()`), `-1` — любой класс; `with_inventory = true` — ещё и предметы в инвентарях (их точка — точка владельца), по умолчанию их нет. Это быстрее цикла по 65535 id (`level.object_by_id`), но всё равно проход по всем онлайн-объектам — не зовите каждый кадр.

```lua
-- Пример: «ночные мутанты» - сколько живых слепых собак рядом с актором, прежде чем выпускать новую стаю.
local function dogs_near_actor(radius)
  local count = 0
  -- clsid.dog_s - класс слепой собаки; -1 вместо него - все классы
  for _, obj in ipairs(level.objects_in_radius(db.actor:position(), radius, clsid.dog_s)) do
    if obj:alive() then
      count = count + 1
    end
  end
  return count
end
```

Чтобы передать `with_inventory` без фильтра по классу, укажите `-1`: `level.objects_in_radius(pos, 10, -1, true)` (`nil` на месте числа движок не примет).

### Патрульные пути из ltx: level.patrol_paths_load, patrol_path_remove, patrol_path_is_runtime

Патрульные пути (те, что НПС берут в логике `path_walk`, а Lua читает через `patrol(имя)`) обычно зашиты в спавн уровня. Эти функции добавляют и убирают пути из ltx-текста без пересборки спавна (`xrGame/level_script.cpp`, парсер — `xrAICore/AISpaceBase.cpp`). На старом движке функций нет (`level.patrol_paths_load == nil`) — проверяйте наличие перед вызовом.

| Функция | Что делает и что возвращает |
|---|---|
| `level.patrol_paths_load(text[, replace])` | читает из ltx-текста `text` все секции `[patrol@<уровень>@<имя>]` и добавляет их как **рантайм-пути**. Возвращает `count, names`: число добавленных или заменённых путей и массив их имён так, как их знает движок (`0, {}` для пустого текста или не строки). `replace` (по умолчанию `true`): рантайм-путь с тем же именем заменяется; `false` — не заменяется. Путь спавна и путь из `[gw_patrol_files]` не трогаются никогда — такое имя пропускается, в логе `! [GW] patrol path [<имя>] of level.patrol_paths_load: the name is taken by a path of the spawn - skipped` (или `... by a path of [gw_patrol_files] ...`) |
| `level.patrol_path_remove(name)` | убирает рантайм-путь. `true` — убран; `false` — такого пути нет, это путь спавна или путь из `[gw_patrol_files]` (их убрать нельзя, в логе причина). Убранный путь память не освобождает (движок держит его до следующей загрузки игры; больше 256 таких — одно предупреждение `~ [GW] patrol paths: N removed / replaced ...`), поэтому не создавайте и не удаляйте пути каждый кадр |
| `level.patrol_path_is_runtime(name)` | `true`, если путь добавлен из ltx-текста (его можно заменить и убрать), `false` — путь спавна, путь из `[gw_patrol_files]` или пути нет |

**Проверка текста.** До разбора движок проверяет текст: незакрытая `[`, секция, объявленная дважды, или родитель в `[sec]:parent`, не объявленный выше — результат `0, {}` и `! [GW] level.patrol_paths_load: line N: ...`, ничего не грузится. Строки `#include` не поддерживаются: пропускаются с записью в лог. Если игрового графа ещё нет — `! [GW] patrol paths of ...: no game graph yet - not loaded`.

**Имя пути.** Парсер ltx приводит имена секций к нижнему регистру: путь из `[patrol@l01_escape@My_Guard]` движок знает как `my_guard`. Чтобы сохранить регистр, задайте ключ `name = My_Guard` в секции. Надёжнее всего брать имена из второго результата `patrol_paths_load`.

**Убранный или укороченный путь, на который ещё ссылается логика,** игру не роняет: `patrol(name)` для отсутствующего пути возвращает значения по умолчанию (`count` — 0, `level_vertex_id` — `u32(-1)`, `game_vertex_id` — 65535, `name` — `""`, `terminal` — `true`) и пишет `! [GW] patrol("<имя>"): ...`; задание смарта берёт первую точку пути или вершину уровня, патруль монстра и вертолёта завершается. Это защита от ошибки, а не способ работы: не убирайте и не сокращайте путь, пока на него ссылается логика (`path_walk`, работы смартов).

Рантайм-пути живут, пока движок не пересоберёт хранилище путей (загрузка сохранения, новая игра): после загрузки добавьте их заново. Если пути нужны сразу при загрузке спавна, до выхода НПС в онлайн, — положите файл в `[gw_patrol_files]` (см. «[Раскладка уровня](#раскладка-уровня-addonslayout_)»). НПС, которые уже взяли путь, замену не перечитывают.

Формат секции (как в `way_*.ltx`, но проще):

| Ключ | Что значит |
|---|---|
| `[patrol@<уровень>@<имя>]` | имя секции: уровень и имя пути (последняя `@` отделяет имя). Уровень должен быть в игровом графе, иначе путь пропускается |
| `points` | список id точек через запятую, в порядке пути: `p0, p1, p2` |
| `<id>:position` | обязательно: `x, y, z` точки. Нет — вся секция пропускается |
| `<id>:name` | имя точки (в логике — `wp00`, `wp01`...); по умолчанию id точки |
| `<id>:flags` | флаги точки, число; по умолчанию `0` |
| `<id>:level_vertex_id` | вершина AI-сетки — подсказка: на текущем уровне движок находит её по положению; для точки на другом уровне учитывается только вместе с явным корректным `game_vertex_id`, иначе берётся вершина ближайшей игровой вершины |
| `<id>:game_vertex_id` | вершина игрового графа; не задана или чужая — берётся ближайшая на уровне |
| `<id>:links` | куда можно пойти из точки: `p1(1), p2(0.5)` (id и вероятность, по умолчанию `1`). Ни у одной точки нет `links` — путь идёт цепочкой в порядке `points` |

```lua
-- Пример: добавить патруль в идущей игре и проверить его.
local TEXT = [[
[patrol@l01_escape@my_mode_guard]
; три точки; links нет ни у одной - путь идёт цепочкой p0 -> p1 -> p2
points = p0, p1, p2
p0:name = wp00
p0:position = -216.4, -19.9, -164.1
p1:name = wp01
p1:position = -210.0, -19.9, -160.0
p2:name = wp02
p2:position = -205.5, -19.9, -158.2
]]

if level.patrol_paths_load then                        -- на старом движке функции нет
  local n, names = level.patrol_paths_load(TEXT)       -- добавлено путей: 1, names = {"my_mode_guard"}
  -- Движок знает путь; это рантайм-путь, его можно заменить и убрать.
  -- В логе: "[my_addon] patrol: added 1, exists true, runtime true"
  utils.debug("[my_addon] patrol: added %d, exists %s, runtime %s", n,
    tostring(level.patrol_path_exists("my_mode_guard")),
    tostring(level.patrol_path_is_runtime("my_mode_guard")))
  -- Убрать (например, в on_unload аддона): true, потому что путь рантайм
  level.patrol_path_remove("my_mode_guard")
end
```

### Фонарь в левой руке: класс D_FLALIT и слот детектора

Класс устройства `CFlashlight` (`xrGame/Flashlight.*`) — устройство слота детектора, которое светит из левой руки (химсветы аддона `gwd_glowsticks`, ручной фонарь). Наследник детектора: показ, скрытие, прицеливание, анимации и звуки (`snd_draw`, `snd_holster`) — как у детектора, поиска артефактов и UI нет. Свет горит, пока устройство показано и его состояние выше `power_critical`; точка света — `fire_bone` / `fire_point` HUD-секции. Расход заряда движок не ведёт — аддон уменьшает состояние сам (`set_condition`).

Класс регистрирует аддон в `on_register_classes`:

```lua
addons.register_class({client = "CFlashlight", server = "se_item.se_detector", clsid = "D_FLALIT", script_clsid = "my_light_s"})
```

Ключи секции предмета: `light_section` (по умолчанию `torch_definition`), `power_critical` (0). Ключи секции света: `type` (1 — точечный, 2 — прожектор), `color` / `color_r2` (R,G,B,A), `range` / `range_r2`, `shadow`, `hud_mode`, `spot_angle`, `spot_texture`, `color_animator`, `volumetric` (+ `volumetric_quality` / `_intensity` / `_distance`), `omni_color` / `omni_color_r2`, `omni_range` / `omni_range_r2`, `omni_type` (слабый свет вокруг руки, необязателен), `glow_texture`, `glow_radius`. HUD-секции нужны и «быстрые» анимации, которые движок зовёт сам: `anm_show_fast`, `anm_show_quick`, `anm_show_fast_quick`, `anm_hide_fast`, `anm_hide_quick`, `anm_hide_fast_quick`, `anm_zoom_hide_fast` — без нужной анимации показ не завершится.

Функции `game_object` для слота детектора (только добавления):

| Функция | Что делает |
|---|---|
| `owner:move_to_slot(item, slot)` → `bool` | кладёт предмет своего инвентаря в слот (нумерация как у `item_in_slot`, детектор — 9); `false`, если слот не подходит |
| `owner:show_detector(fast)` → `bool` | только актор: показывает устройство слота детектора (`fast` — анимации `_fast`); `false`, если слот пуст или устройство не спрятано |
| `owner:hide_detector(fast)` → `bool` | только актор: прячет его; `false`, если устройство не в покое |
| `hanging_lamp:is_on()` → `bool` | горит ли висячая лампа (`obj:get_hanging_lamp()`) |

### Свет из Lua: script_light и script_glow

Классы движка `script_light` (динамический источник света) и `script_glow` (светящийся ореол) (`xrGame/torch_script.cpp`). Для химсветов и своих фонарей, когда серверная `hanging_lamp` с пакетом спавна не подходит. Объект рендера живёт, пока жив Lua-объект: создали `script_light()` — свет горит, потеряли ссылку — сборщик мусора его уберёт; чтобы убрать сразу, `enabled = false`.

`script_light()` — по умолчанию включённая точечная лампа, дальность 10, белая, без тени. Светить она начинает после первого `set_position(...)`: без него свет в сцене не появится (а `enabled = false` до первого `set_position` его так и не зажжёт). Свойства и методы:

| Что | Описание |
|---|---|
| `light.enabled` | свет включён (чтение и запись) |
| `light.type` | тип: `1` — точечный, `2` — прожектор; другое значение — ошибка в логе и `1` |
| `light.range` | дальность |
| `light.color` | цвет `fcolor` (запись цвета отключает `lanim`) |
| `light.texture` | текстура прожектора; менять можно в любой момент — новая применяется в конце кадра (чтение сразу отдаёт новое имя) |
| `light.shadow` | тень от света |
| `light.hud_mode` | свет рисуется в HUD (для света в руке) |
| `light.volumetric` | объёмный свет (включение включает и тень) |
| `light.lanim` | имя аниматора цвета из `lanims` (пустое — выключить); цвет обновляет `update()` |
| `light.lanim_brightness` | множитель яркости аниматора цвета |
| `light:set_position(vector)` или `(x, y, z)` | положение |
| `light:set_direction(dir)` или `(dir, right)` | направление |
| `light:set_cone(angle)` | угол конуса прожектора **в радианах**, ограничен 1°…120° (≈ 0.0175…2.094); NaN — игнорируется с записью в лог |
| `light:update()` | применить аниматор цвета: звать из скрипта, когда цвет должен меняться (например, из `actor_on_update`) |

`script_glow()` — ореол: `enabled`, `texture`, `range` (радиус), `color` и методы `set_position(vector)` / `(x, y, z)`, `set_direction(dir)`. Как и свет, появляется после первого `set_position(...)`.

```lua
-- my_addon.script. Задача: красный огонёк над актором, пока аддон включён.
local lamp = nil

function on_game_start()
  RegisterScriptCallback("actor_on_update", function()
    -- создаём свет при первом кадре; ссылку держим в lamp, иначе свет исчезнет вместе с объектом
    if not lamp then
      lamp = script_light()
      lamp.range = 3
      local red = fcolor()
      red:set(1, 0, 0, 1)
      lamp.color = red
    end
    -- ставим свет на метр выше актора каждый кадр
    local pos = db.actor:position()
    lamp:set_position(pos.x, pos.y + 1, pos.z)
  end)
end
```

### Множители актора: get_actor_factor и set_actor_factor

`actor:get_actor_factor(name)` → `number` и `actor:set_actor_factor(name, value)` — методы `game_object` **актора** (рядом с `set_actor_run_coef`; `script_game_object_inventory_owner.cpp`): множители навыков для аддонов вроде `gwd_skills`. По умолчанию `1`; записанное значение ограничивается `0.1..3` (не число — `1`). Неизвестное имя или не актор — ошибка в лог (`get_actor_factor: not the actor or an unknown factor [<имя>]`), `get` вернёт `1`, `set` ничего не сделает. **Не сохраняются в сейве**: при каждой загрузке актора (`CActor::Load`) возвращаются в `1`, аддон применяет их заново.

| Имя | Где действует |
|---|---|
| `"dispersion"` | разброс оружия в руках актора (`CWeapon::GetFireDispersion`): меньше `1` — кучнее |
| `"recoil"` | отдача камеры при выстрелах актора |
| `"reload_speed"` | скорость HUD-анимаций перезарядки (`anm_reload*`, у дробовиков `anm_open*`, `anm_add_cartridge*`, `anm_close*`): больше `1` — быстрее. Длина анимации и конец перезарядки считаются с той же скоростью; звук перезарядки и камерный эффектор анимации не ускоряются |
| `"draw_speed"` | скорость HUD-анимаций доставания и убирания (`anm_show*`, `anm_hide*`) оружия и детекторов |
| `"visibility"` | как быстро НПС и мутанты замечают актора (меньше `1` — хуже замечают); ближняя дистанция «видно всегда» не меняется |
| `"noise"` | громкость шагов и звуков предметов актора для слуха сталкеров и мутантов (выстрелы не затрагиваются) |

```lua
-- my_addon.script. Задача: перк «Меткий стрелок» - разброс на 20% меньше.
function apply_perk()
  -- множители не сохраняются: звать при старте игры и после каждой загрузки
  db.actor:set_actor_factor("dispersion", 0.8)
  -- прочитать текущее значение: 0.8 (диапазон 0.1..3)
  printf("[my_addon] dispersion factor: %s", tostring(db.actor:get_actor_factor("dispersion")))
end

function on_game_start()
  -- actor_on_first_update приходит и после загрузки сохранения
  RegisterScriptCallback("actor_on_first_update", apply_perk)
end
```

### Освещённость и заметность актора

Для «стелс-индикатора» в Lua уже всё есть, новых функций не понадобилось:

- `obj:get_luminocity()` / `obj:get_luminocity_hemi()` — освещённость объекта `0..1`, которую рендер посчитал на последнем кадре (для актора — `db.actor:get_luminocity()`);
- `npc:not_yet_visible_objects()` — итератор записей «ещё не увидел»: `rec:object()` и `rec.value` — сколько НПС «накопил» до порога; `npc:visibility_threshold()` — порог, на нём НПС видит объект; `npc:see(obj)` — видит ли сейчас.

Плагин получает то же функциями `object_luminosity` и `npc_visibility_of` (раздел "[Состояние НПС](../../plugins/api/npc/)").

```lua
-- Пример: заметность актора для одного НПС, 0..1 (1 - видит).
local function noticed_by(npc)
  if npc:see(db.actor) then
    return 1
  end
  local actor_id = db.actor:id()
  local threshold = npc:visibility_threshold()
  for rec in npc:not_yet_visible_objects() do
    local obj = rec:object()
    if obj and obj:id() == actor_id then
      -- value растёт к порогу, пока НПС смотрит в сторону актора; на пороге - увидел
      return threshold > 0 and math.min(rec.value / threshold, 1) or 0
    end
  end
  return 0
end
```

### Окна: GUI_on_show и GUI_on_hide

Движок шлёт `GUI_on_show(name, class)`, когда окно встало на экран, и `GUI_on_hide(name, class)`, когда его сняли (`CDialogHolder::StartMenu` / `StopMenu`): инвентарь, ПДА, диалог, торговля, окна главного меню и Lua-окна, показанные `ShowDialog`.

- `name` — имя окна (`SetWindowName`), у окна без имени — его класс. `class` — класс окна в движке: `CUIActorMenu`, `CUIPdaWnd`, `CUITalkWnd`, у всех Lua-окон — `CUIDialogWndEx`.
- Lua-окна различайте по имени: `self:SetWindowName("my_addon_wnd")`.
- Событие приходит только при подписчиках. Lua тоже может слать эти события (`SendScriptCallback`), движок такие отправки не отбрасывает.

```lua
-- my_hud_addon.script. Задача: прятать свой HUD-виджет, пока открыт
-- инвентарь или ПДА, и показывать снова, когда окно закрыли.

local hidden_by = {} -- открытые окна, из-за которых виджет скрыт

local function update_widget()
  -- next(hidden_by) == nil - ни одного такого окна не открыто
  my_widget_set_visible(next(hidden_by) == nil)
end

local function on_show(name, class)
  -- класс надёжнее имени: у окон движка имени часто нет
  if class == "CUIActorMenu" or class == "CUIPdaWnd" then
    hidden_by[class] = true
    update_widget()
  end
end

local function on_hide(name, class)
  if hidden_by[class] then
    hidden_by[class] = nil
    update_widget()
  end
end

function on_game_start()
  RegisterScriptCallback("GUI_on_show", on_show)
  RegisterScriptCallback("GUI_on_hide", on_hide)
end
```

### Снятие метки на карте: map_spot_on_removed

Движок шлёт `map_spot_on_removed(id, spot_type)`, когда метку на карте сняли: `level.map_remove_object_spot`, плагинный `map_spot_remove`, объект метки исчез, у метки кончился срок, метку заменили другой.

- Снятые метки движок собирает и шлёт в кадре игровой логики (`CLevel::OnFrame`) — на следующем кадре после снятия, а не в момент снятия. Поэтому обработчик может сам ставить и снимать метки.
- Приходит и для автоматических меток отношений НПС (`friend_location`, `deadbody_location` и т.п.) — фильтруйте по типу.
- Только при подписчиках и после спавна актора.

```lua
-- my_notes.script. Задача: аддон хранит текст своих меток в m_data;
-- когда метку сняли (игрок удалил, объект исчез), текст больше не нужен.

local notes = {} -- [id объекта] = текст заметки (сохраняется в save_state)

local function on_spot_removed(id, spot_type)
  -- свои метки аддон ставит типом "my_note_spot"; чужие пропускаем
  if spot_type == "my_note_spot" then
    notes[id] = nil
  end
end

function on_game_start()
  RegisterScriptCallback("map_spot_on_removed", on_spot_removed)
end
```

### Список меток карты: level.map_spots

`level.map_spots([тип])` (`level_script.cpp`) — все метки на карте массивом таблиц `{id, type, user, serializable}`: `id` — id объекта метки, `type` — тип метки (`spot_type` из `map_spots.xml`), `user` — метку поставил игрок инструментом карты, `serializable` — метка сохраняется в сейве. Без аргумента (или с `""`) — все метки, со строкой — только этого типа. `nil` не передавайте: перегрузка движка его не принимает, вызывайте без аргумента. Одна запись на метку (у объекта их может быть несколько). Автоматические метки отношений НПС (`friend_location`, `deadbody_location` и т.п.) входят в список — фильтруйте по типу. Подсказка метки в записи не отдаётся (её может строить Lua-провайдер). Перебор безопасен, в том числе когда обработчик сам ставит и снимает метки: список копируется под замком движка, таблица строится уже после него.

Событие шины `map_spot_on_added(id, spot_type)` — парное к `map_spot_on_removed`: движок собирает добавленные и снятые метки в одну очередь и шлёт события в следующем кадре игровой логики, в порядке постановки и снятия (сняли и поставили снова — сначала `map_spot_on_removed`, потом `map_spot_on_added`). К этому моменту подсказка и флаги метки уже выставлены, обработчик может сам ставить и снимать метки. Только при подписчиках и после спавна актора; автоматические метки отношений событие не дают. Схема — «[Список событий](../../plugins/api/events_list/)».

```lua
-- my_addon.script. Задача: сколько на карте меток тайников своего типа, поставленных игроком.
local function count_user_stashes()
  local n = 0
  -- только метки типа "treasure"; без аргумента вернулись бы все метки карты
  for _, spot in ipairs(level.map_spots("treasure")) do
    -- user = true: метку поставил игрок инструментом карты
    if spot.user then
      n = n + 1
    end
  end
  return n
end

function on_game_start()
  -- новая метка: обновляем счётчик (id и тип метки приходят в обработчик)
  RegisterScriptCallback("map_spot_on_added", function(id, spot_type)
    if spot_type == "treasure" then
      printf("[my_addon] user stashes: %d", count_user_stashes())
    end
  end)
end
```

### Время аддонов на шине: addon_perf

Сколько времени за кадр съедают обработчики событий каждого аддона — без Tracy и без своих зон. Движок меряет каждый вызов подписчика шины (Lua и плагин) и суммирует по владельцу: у плагина — его аддон, у Lua-обработчика — аддон файла, где объявлена функция (`base` — файл игры, `lua:?` — функция без файла).

Замер выключен по умолчанию (выключенный стоит одну проверку флага на событие). Включается консолью или из Lua:

| Консоль | Что делает |
|---|---|
| `addon_perf 1` / `addon_perf 0` | включить замер (счётчики с нуля) / выключить; в `user.ltx` не пишется |
| `addon_perf_report [N]` | отчёт в лог: аддоны по времени (всего, Lua, плагин, зоны, вызовы), затем `N` самых дорогих строк (по умолчанию 20) |
| `addon_perf_report reset` | обнулить счётчики |

| Lua | Что делает | Возвращает |
|---|---|---|
| `addon_perf.enable(on)` | включить или выключить замер | — |
| `addon_perf.enabled()` | идёт ли замер | `bool` |
| `addon_perf.reset()` | обнулить счётчики | — |
| `addon_perf.now_ms()` | монотонные часы, мс с дробью | число |
| `addon_perf.add(owner, zone, ms)` | записать свой замер зоны `zone` владельца `owner` (считается только при включённом замере) | — |
| `addon_perf.report()` | строки по убыванию времени | массив `{owner, kind = "lua" / "native" / "zone", name, calls, ms, max_ms}` |

Время хуков `addons.hook` движок не видит (это Lua): их можно записать через `addon_perf.add`.

```lua
-- Отладка: кто тормозит в бою. В консоли: addon_perf 1, повоевать минуту,
-- addon_perf_report 10. То же из своего окна статистики:
local function show_top()
  for i, row in ipairs(addon_perf.report()) do
    if i > 10 then
      break
    end
    -- row.owner - аддон ("base" - скрипты игры), row.kind - чей вызов,
    -- row.name - событие или зона, row.ms - сумма, row.max_ms - худший вызов
    utils.debug(string.format("%s %s %s: %.2f ms / %d calls, max %.3f",
      row.owner, row.kind, row.name, row.ms, row.calls, row.max_ms))
  end
end

-- Своя зона в том же отчёте (например, тяжёлый пересчёт без события)
local function rebuild()
  local t = addon_perf.now_ms()
  -- ... пересчёт
  addon_perf.add("my_addon", "rebuild", addon_perf.now_ms() - t)
end
```

### Кто писал ключ data_bus: data_bus.info

`data_bus.info(key)` — `nil`, если ключа нет, иначе `{persistent = bool, writer = ...}`. `writer` — последний, кто записал значение: `"lua"`, `"plugin:<id аддона>"`, `"engine"` или `"save"` (значение прочитано из загруженного сейва: сейв не хранит, кто писал).

```lua
-- Перед addon_reload аддон хочет стереть свои временные Lua-ключи,
-- но не трогать постоянные и не трогать ключи своего плагина.
local function clear_temp_keys()
  for _, key in ipairs(data_bus.keys("my_addon/")) do
    local info = data_bus.info(key)
    if info and not info.persistent and info.writer == "lua" then
      data_bus.erase(key)
    end
  end
end
```

### Все аддоны и версия API: addon_lua.addons и addon_lua.api_version

Движок отдаёт полный список аддонов — контентных, с Lua-частью и с плагином, рабочих и нет — и версию API. Пользуйтесь фасадом `addons.list()` / `addons.get(id)` / `addons.api_version()` (раздел «Список аддонов и версия API»): он сводит эти данные с состоянием Lua-частей.

- `addon_lua.addons()` — массив `{id, version, type, state, reason, dir, lua_entry, plugin, plugin_state, game_version, depends, load_after}` в порядке аддонов, как в `addon_list`. `state`: `discovered`, `active`, `failed`, `skipped`, `disabled`; `depends` и `load_after` — массивы id.
- `addon_lua.api_version()` — версия Addons API движка, `"0.1.0"`.

## Движок: командный режим (`level.command_*`)

Нативные функции управляют одной общей сессией: камерой наблюдателя, вводом и визуальным выделением NPC. Это не реестр приказов и не отдельная сессия для каждого аддона. Проверяйте наличие нужных функций в своей сборке; версия Addons API сама по себе не гарантирует их наличие.

Ниже `vector` — движковый вектор, `game_object` — Lua-объект игры, `id` — целое число, передаваемое в C++ как `u16` (0…65535). Передавайте действительные id; 65535 используется как отсутствие объекта. `void` означает отсутствие результата. Аргументы `lua_State*` движок подставляет сам — из Lua их не передают.

### Подготовка, камера и завершение

| Вызов → результат | Контракт |
|---|---|
| `level.command_prepare() → boolean` | Устанавливает флаг подготовки. Возвращает `false`, если подготовлена «Эволюция» (`evolution_prepared()`). Уже при подготовке движок закрепляет и скрывает технического актёра. |
| `level.command_begin(faction: string) → boolean` | Начинает режим после подготовки, при наличии актёра и уровня, завершённом precache и закрытом экране загрузки. При уже работающей сессии возвращает `true`. Параметр `faction` сейчас не используется: вызов не назначает группировку. |
| `level.command_end() → void` | Снимает захват ввода, очищает выделение, привязки окон и состояние сессии; восстанавливает актёра, HUD и курсор, если соответствующий актёр и уровень ещё существуют. |
| `level.command_active() → boolean` | Сессия запущена и относится к текущим актёру и уровню. |
| `level.command_expanded() → boolean` | Режим активен и панель раскрыта. |
| `level.command_set_expanded(value: boolean) → void` | Меняет флаг раскрытия и сразу показывает/скрывает курсор. Вызывайте в активной сессии. |
| `level.command_camera_position() → vector` | Позиция камеры из состояния командного режима. |
| `level.command_camera_direction() → vector` | Направление камеры из углов командного режима. |
| `level.command_set_camera(position: vector, direction: vector) → void` | Устанавливает позицию и углы камеры. Неконечные компоненты и слишком короткое направление отвергаются; допустимое направление нормализуется. |
| `level.command_input_blocked() → boolean` | В активной сессии ввод блокируют модальное окно, отсутствие/потеря захвата ввода, пауза или экран загрузки. Вне активной сессии возвращает `false`. |

Владелец режима вызывает `prepare`, затем проверяет результат `begin` после загрузки. При отмене подготовки, закрытии режима и выгрузке владелец вызывает `command_end()`. Отключение связанного уровня также завершает сессию. Не запускайте командный режим и «Эволюцию» одновременно: они используют одного технического актёра. Значения камеры вне активной сессии не являются положением обычной игровой камеры.

### Ввод и координаты

| Вызов → результат | Контракт |
|---|---|
| `level.command_cursor() → table` | `{x: number, y: number, shift: boolean}`. Координаты курсора нормализованы относительно экрана; `shift` — состояние действия добавления к выделению, а не обязательно физической клавиши Shift. |
| `level.command_poll() → table` | Массив событий с индексами от 1. Вызов забирает и очищает очередь. При блокировке/неактивной сессии обычные события отбрасываются; событие `cancel` всё ещё может быть возвращено. |
| `level.command_project(point: vector) → table` | `{visible: boolean, x: number, y: number}`. Проекция текущей камерой в экранные координаты 0…1; вне видимого объёма или при некорректной точке — `visible=false, x=-1, y=-1`. Это проверка проекции, не перекрытия стеной. |
| `level.command_pick(x: number, y: number) → table` | Луч текущей камеры до 2000 игровых единиц и поиск живой сущности рядом с лучом с проверкой препятствий. Без активной сессии или при неконечных координатах — `{valid=false}`. Иначе есть `valid: boolean` и `position: vector`; `object: game_object` присутствует только для выбранной живой сущности. При промахе `position` — конец луча, а при выборе сущности рядом с лучом эта точка не обязана быть её позицией. |
| `level.command_minimap_pick(x: number, y: number) → table` | При успехе `{valid=true, position=vector}`; дополнительно `id: number` для найденной видимой метки и `object: game_object`, если объект доступен онлайн. Иначе `{valid=false}`. Нужны активный раскрытый режим, доступная мини-карта, незаблокированный ввод и найденная статическая поверхность. Выбираются только уже показанные метки радара. |

Для обоих `pick` передавайте экранные координаты 0…1, а не пиксели и не локальные координаты мини-карты. Начало — левый верхний угол. Для UI 1024×768 умножайте результат проекции на 1024 и 768 соответственно.

Обычное событие `command_poll()`: `{kind: string, key: number, x: number, y: number, shift: boolean}`. Возможные `kind`: `left`, `right`, `left_release`, `right_release`, `middle` (переключение панели), `pda`, `hotkey`, `wheel`. `key` равен 1…10 для цифровой горячей клавиши (10 — клавиша 0), +1/−1 для колеса, иначе 0. При свёрнутой панели координаты обычного события равны 0.5, 0.5. Очередь вмещает до 128 обычных событий; последующие не добавляются до её освобождения. При потере ввода возвращается отдельное `{kind="cancel", x=..., y=...}` без `key` и `shift`: отмените незавершённый жест выделения. Опрос должен выполнять один владелец, иначе другой потребитель уже не увидит события.

### Выделение NPC и привязка UI

| Вызов → результат | Контракт |
|---|---|
| `level.command_select_visuals(ids: table) → void` | Заменяет визуальное выделение: значения таблицы — id живых онлайн-сущностей, кроме актёра. Пропускает нечисловые, дробные, неконечные id и значения вне 1…65534. Пустая таблица снимает выделение. Вне активного режима ничего не делает. Приказы NPC не выдаёт. |
| `level.command_pulse(position: vector) → void` | Показывает импульс на поверхности в точке назначения. Только в активном режиме и для конечного вектора; хранится не более 8 импульсов, новый вытесняет самый старый. |
| `level.command_wake(id: number) → boolean` | Ставит живого онлайн-сталкера в очередь перепланирования на следующий игровой кадр. Требует активного режима. `true` означает постановку в очередь, не достижение цели; перед исполнением проверяется идентичность NPC. |
| `level.command_npc_marker(id: number) → table` | Для активного режима и живого онлайн-сталкера: `visible: boolean`, `health: number` (0…1), `action: number` (id действия AI; 4294967295, если планировщик не инициализирован), `path_failed: boolean`, `path_ready: boolean`, `sampled: boolean`. При наличии образца рендера также `x, y, distance: number` и `position: vector` — точка над головой. Без подходящего NPC/режима возвращает только `{visible=false}`. |
| `level.command_npc_selection(id: number) → table` | Экранный центр отрисованной модели живого онлайн-сталкера: `{visible=true, x=number, y=number}`, иначе `{visible=false}`. Использует образец текущего или предыдущего кадра; дополнительного луча на перекрытие нет. |
| `level.command_npc_portrait(id: number, profile_icon: string) → table` | В активном режиме при id ≠ 65535 возвращает `{icon=string}`, иначе пустую таблицу. Проверяет иконку профиля; для отсутствующей/служебной иконки ищет портрет по модели онлайн- или серверного объекта. Конечная заглушка — `ui_inGame2_No_Data`. Передавайте пустую строку, если иконка профиля неизвестна. |
| `level.command_anchor_npc(window: CUIWindow, id: number, dx: number, dy: number) → boolean` | Привязывает окно с родителем к голове живого онлайн-сталкера в активном режиме. Смещения конечные, в единицах UI 1024×768. Сохраняет текущую видимость окна; при рендере меняет его позицию и видимость. |
| `level.command_anchor_remove(window: CUIWindow) → boolean` | Удаляет привязку; `true`, если она существовала. Исходную позицию/видимость окна не восстанавливает. |

Координаты `npc_marker` и `npc_selection` нормализованы. У маркера читайте `x/y` только при `sampled` и `visible`: проекция головы не гарантирует отсутствия стены. Привязанное окно использует образец текущего кадра и отдельную проверку препятствий; скрывается без подходящего образца, при модальном UI и перекрытии командными панелями. Родитель должен участвовать в рендере игрового UI. До удаления окна или родителя снимайте привязку через `command_anchor_remove`; `command_end` очищает все привязки. Выделение и привязки общие для всей сессии.

## Движок: управление телом в «Эволюции» (`level.evolution_*`)

Нативный контроллер использует одну общую сессию и технического актёра. Объект тела передаётся как `game_object` (`CScriptGameObject*` в C++); `nil` означает отсутствие объекта. `vector` — движковый вектор, `void` — отсутствие результата. Эти вызовы управляют уже существующим телом, сами его не создают.

### Подготовка и смена тела

| Вызов → результат | Контракт |
|---|---|
| `level.evolution_supported() → boolean` | В текущей реализации всегда `true`. Сначала проверяйте наличие самой функции; результат не означает готовность мира или тела. |
| `level.evolution_prepare() → boolean` | Устанавливает подготовку; возвращает `false`, если идентичность тела уже закреплена за сессией. Не проверяет активность командного режима. |
| `level.evolution_prepared() → boolean` | Флаг подготовки; остаётся установленным и во время управления телом. |
| `level.evolution_ready() → boolean` | Только окончание precache и отсутствие экрана загрузки. Не проверяет наличие живого актёра, уровня или подходящего тела. |
| `level.evolution_can_place(object: game_object) → boolean` | Требует одиночной игры, текущего уровня, живого локального `CCustomMonster` с моделью, конечной позицией и физическим персонажем. Проверяет статическую поверхность лучом вниз длиной 2.25 от точки на 0.45 выше тела. Для полтергейста вызывает подготовку физического тела: это не чистый запрос без побочных эффектов. |
| `level.evolution_begin(object: game_object) → boolean` | Требует подготовки, отсутствия закреплённого тела, живого актёра, `ready()` и `can_place(object)`. Скрывает/отключает технического актёра и его коллизию, скрывает HUD и выбирает тело. |
| `level.evolution_transfer(object: game_object) → boolean` | Переключает с существующего живого тела на другое, прошедшее `can_place`. То же самое тело отвергается. Очищает способности предыдущего тела и сбрасывает состояние способности перед выбором нового. |
| `level.evolution_body() → game_object или nil` | Текущее тело, если его идентичность и уровень совпадают, а объект не уничтожается. Проверка жизни сюда не входит. |
| `level.evolution_end() → void` | Освобождает захваченного сталкера, очищает способности и сессию; восстанавливает технического актёра и HUD, если они ещё доступны в связанном уровне. Сбрасывает состояние перехода между уровнями. |
| `level.evolution_level_changing() → boolean` | Контроллер находится в стадии ухода с уровня или прибытия. Это запрос состояния, не команда перехода. |

Последовательность владельца: `prepare()`, ожидание мира и подходящего тела, успешный `begin(object)`, затем `transfer(object)` или `end()`. При отмене подготовки и выгрузке освобождайте свою сессию через `evolution_end()`. Не запускайте её вместе с командным режимом. При обычном отключении уровня подготовленная сессия завершается; встроенный переход между уровнями сохраняет флаг подготовки и стадию ухода для продолжения. Не храните ссылки на игровые тела между уровнями — снова запрашивайте `evolution_body()`.

### Действия, способности и обратная связь

| Вызов → результат | Контракт |
|---|---|
| `level.evolution_busy(value: boolean) → void` | Устанавливает блокировку действий, очищает ввод и кормление. При `true` также сбрасывает текущую атаку и активные состояния способностей. Это setter, не запрос занятости. |
| `level.evolution_feed(seconds: number) → void` | При существующем теле задаёт длительность состояния кормления, ограниченную 0…30 секундами, и отменяет атаку/рывок. Сам по себе не выбирает труп и не начисляет награды. Передавайте конечное число. |
| `level.evolution_ability_cooldown() → number` | Целое число миллисекунд до готовности способности; 0 — готова, −1 — нет доступного тела или у профиля нет способности. |
| `level.evolution_awaken(value: boolean) → void` | `true` при существующем теле запускает эффект пробуждения; `false` сбрасывает его таймер. |
| `level.evolution_owns_attack(object: game_object) → boolean` | Проверяет источник атаки: текущее тело или принадлежащий ему фантом пси-собаки; также технический актёр при живом теле и доступном захваченном сталкере. Это не проверка нанесённого урона. |
| `level.evolution_host_remaining() → number` | Целые миллисекунды оставшегося захвата сталкера; 0, если захват отсутствует или срок истёк. |
| `level.evolution_selected_host() → game_object или nil` | Сталкер, подтверждённый текущим выбором цели: тело живо, нет блокировки/диалога/уже захваченного сталкера, выбор удерживается не менее 300 мс и цель всё ещё совпадает. Не выполняет захват. |
| `level.evolution_action() → string или nil` | Забирает последнее отложенное действие и очищает его. Значения: `"catalog"`, `"map"`, `"feed"`, `"species_skill"`; без действия — `nil`. Хранится одно значение, не очередь. |
| `level.evolution_take_hitmark() → table или nil` | Забирает и очищает отметку попадания: `{kind="normal"}` или `{kind="kill"}`, с необязательным `point: vector`. Без отметки — `nil`. |
| `level.evolution_take_attack_sound() → boolean` | Забирает флаг звукового отклика атаки и сбрасывает его в `false`. Сам звук этот вызов не проигрывает. |

Для `action`, `take_hitmark` и `take_attack_sound` нужен один потребитель: повторное чтение не возвращает уже забранный результат. Они не являются подписками на события шины. Сохранять ссылку на результат `body`/`selected_host` как постоянные данные аддона нельзя.

## Движок: досье сохранения (`saved_game_dossier_info`)

`saved_game_dossier_info(name: string) → table` — глобальная функция, без префикса `level`. Читает метаданные сохранения без создания серверных сущностей и без загрузки игрового мира. Подходит для меню выбора сейва. Наличие функции проверяйте до вызова.

### Имя файла и результат

Передавайте непустое имя без расширения из `$game_saves$`, не путь: не более 255 байт, без `/`, `\` и `:`. Сначала ищется `name.scop`, затем, только если такого файла нет, `name.sav`. Повреждённый `.scop` не переключает чтение на `.sav`.

| Поле | Тип и условие |
|---|---|
| `valid` | `boolean`, есть всегда. При отказе результат содержит только `{valid=false}`. |
| `level` | `string`, при `valid=true`; внутреннее имя уровня. Может быть пустым, если уровень определить не удалось. |
| `health` | `number`, при `valid=true`; прочитанное здоровье актёра, ограниченное 0…1. |
| `year, month, day, hour, minute` | Целые `number`, при `valid=true`; игровое время сохранения, не дата файла. Месяц 1…12, день 1…31, час 0…23, минута 0…59. |
| `level_pack` | Необязательная `string`; id пака локаций из метаданных, только если непустой. |
| `actor_faction, actor_faction_name, sector, enemy_faction_name` | Необязательные `string` из соответствующих ключей `gw/game/<поле>` в сохранённом `data_bus`. Возвращаются как записаны, без перевода; могут быть пустыми или отсутствовать. |

### Ограничения чтения

Функция возвращает `valid=false` при недопустимом имени, отсутствии/ошибке открытия файла, неподходящем заголовке, ошибке распаковки или проверяемой структуры метаданных. Размер распакованного потока должен быть от 1 байта до 256 МиБ. Внутренний пакет актёра должен иметь поддерживаемую для этого чтения версию (не ниже 83), id 0 и секцию класса `S_ACTOR`/`O_ACTOR` в текущих конфигах.

Имя уровня берётся из метаданных. Если его нет, функция пытается определить уровень по графу текущей симуляции или данным spawn/графа; этот запасной путь доступен только при отсутствии id пака в сейве либо совпадении с активным паком. Поэтому `valid=true` допускает пустой `level` и отсутствие дополнительных полей, в том числе у старого сейва без `data_bus`.

`valid` подтверждает лишь выполненные проверки чтения досье. Функция не проверяет совместимость всего набора аддонов/слотов и не гарантирует успешную загрузку всех сущностей. Она синхронно читает и распаковывает файл: обновляйте досье при выборе сохранения, а не каждый кадр.

```lua
local info = saved_game_dossier_info and saved_game_dossier_info("quicksave")
if info and info.valid then
  local health_percent = math.floor(info.health * 100)
  local level_name = info.level -- может быть пустым
  local faction = info.actor_faction -- может быть nil
end
```

## Смарты, созданные в рантайме

Точки расширения базы для аддона, который ставит свой смарт-террейн в идущей игре (`alife():create` секции класса `SMRTTRRN`) — без пака локаций и правок движка. Сделаны для аддона «Обустройство баз», но общие. Это не `addons.*`, а функции модулей базы (`smart_terrain`, `gulag_general`, `simulation_objects`, `surge_manager`, `utils`, `pda_pda_flagger`) и одна функция движка (`level.game_vertex_id`). Пока аддон ничего не зарегистрировал, штатные смарты работают как раньше.

> **Статус.** Проверено чтением кода и смоук-тестом Lua вне игры; в игре не проверено. `level.game_vertex_id` появится только после пересборки движка, правило `sim_props` в плагине `gw_eoc` — после пересборки плагина.

Пошагово, с примером аддона целиком — "[Смарт-террейн из аддона](../howto/runtime_smart/)". Рабочий пример в коде — аддон `gwd_base_building` (`gwd_base_building_smarts.script`, `gwd_base_building_smarts_jobs.script`): база игрока со своими работами, точками появления, укрытием от выброса и названием, доступ — лидеру группировки, за деньги; те же работы, точки и укрытие — на изначальных смартах игры своей группировки. Его публичный API (`gwd_base_building.smart_create`, `smart_access`, `smart_prices` и др.) описан в README аддона и в how-to ("[Как обойтись аддоном «Обустройство баз»?](../howto/runtime_smart/#как-обойтись-аддоном-обустройство-баз)").

**Провайдеры и `addon_reload`.** Консольная перезагрузка аддона снимает его провайдеры работ, точек появления, пунктов меню метки и названий смартов (если функция провайдера из модуля аддона) и его области укрытия (зарегистрированные из модуля аддона). Новые модули регистрируют их заново в `on_load` / `on_game_start` / `on_game_load`. Типы работ остаются. Подробно — "[Перезагрузка аддона](../lua/#перезагрузка-аддона-addon_reload)".

### Создание смарта и его параметры

Смарт из `all.spawn` или сейва читает свои параметры (`ini`, `arrive_dist`, `max_population` …) в `STATE_Read`. У смарта из `alife():create` `STATE_Read` не бывает, поэтому их читает `se_smart_terrain:on_before_register` — если `self.ini == nil` и смарт не `disabled`. У штатных смартов `ini` к этому моменту уже есть, для них ничего не меняется.

Всё происходит **внутри** `alife():create`: сначала `on_before_register` (параметры, props по `sim_props`, регистрация в `SIMBOARD`), затем `on_register` (работы: `load_jobs` и провайдеры работ). Когда `create` вернул объект, смарт готов. Если аддону нужны свои данные в этих вызовах, он кладёт запись смарта в переменную до `create` и находит её там по секции (приём `pending` — в "[how-to](../howto/runtime_smart/#как-создать-смарт-в-игре)").

Секция смарта — наследник `smart_terrain` из `system.ltx` (класс `SMRTTRRN`) с ключом `custom_data`: файл, в котором `[smart_terrain] cfg = <файл cfg>`. Без `cfg` или с неверным путём смарт `disabled` (в логе `ERROR!: smart_terrain: no configuration file defined in spawn ini for <имя>` или `ERROR: There is no configuration file [...]`). Один cfg на все смарты секции; значения конкретного смарта ставит событие:

**`smart_terrain_on_read_params(smart)`** — конец `read_params`, параметры из cfg прочитаны. Подписчик меняет поля объекта: `arrive_dist` (отряд ближе этого расстояния до центра «пришёл» на смарт, м), `max_population` (сколько отрядов смарт принимает) и др.

- Приходит для **всех** смартов: штатных — из `STATE_Read` (загрузка сейва, до `on_register`), созданных в рантайме — из `on_before_register`. Свои отбирайте по секции и id.
- Внутри нельзя `alife():create` и удаление объектов: смарт может быть ещё не зарегистрирован.
- Событие объявлено базой (`axr_main.script`, `events_meta.json`), объявлять самому не нужно. Схема — "[Список событий](../../plugins/api/events_list/)".
- Предупреждение `! SMART_TERRAIN [...] has no terrain_mask section in smart_terrain_masks.ltx` для смарта с `sim_props` больше не пишется: имя у него техническое, маски по нему нет. Без маски НПС смарта не ограничены по местности.

```lua
-- Радиус и население своего смарта - из записи аддона, а не из общего cfg
local function on_read_params(smart)
  if smart:section_name() ~= "my_bases_smart_camp" then
    return                                  -- чужой смарт: событие приходит для каждого смарта игры
  end
  local rec = my_bases.passport_of(smart)   -- запись аддона по smart.id (при создании - pending, см. how-to)
  if not rec then
    return                                  -- запись потеряна: смарт живёт на значениях общего cfg
  end
  smart.arrive_dist = rec.radius            -- отряд в этом радиусе от центра уже "пришёл", м
  smart.max_population = 4                  -- сколько отрядов смарт принимает одновременно
end

function on_game_start()
  -- подписка до загрузки объектов сейва: STATE_Read смарта придёт уже с ней
  RegisterScriptCallback("smart_terrain_on_read_params", on_read_params)
end
```

### Тип смарта: sim_props

Тип смарта в симуляции (база, лагерь, логово …) и его флаги (`props`: кто может прийти, укрытие от выброса и т. д.) база берёт по **имени** смарта — секцией `misc\simulation_objects_props.ltx`. Имя смарта из `alife():create` — секция и id (`my_bases_smart_camp12345`), заранее оно неизвестно. Ключ `sim_props` в секции объекта называет секцию props напрямую:

```ini
; gamedata\configs\mod_system_my_bases.ltx - патч дерева system.ltx
[my_bases_smart_camp]:smart_terrain             ; класс SMRTTRRN: все проверки IsSmart работают как у смартов игры
custom_data = my_bases\smart_custom.ltx         ; файл с [smart_terrain] cfg = my_bases\smart_cfg.ltx
; секции misc\simulation_objects_props.ltx через запятую, берётся ПЕРВАЯ существующая:
; своя (из DLTX-патча аддона) и запасная - шаблон типа из базы, если патч не применился
sim_props   = my_bases_props_camp, default_camp
```

- Нет ключа — props по имени объекта, как раньше (нет секции с таким именем — `[default]`).
- Ни одной секции из списка нет — предупреждение `simulation_objects: sim_props = ... names no section of misc\simulation_objects_props.ltx: the props of the name are used` (одно на секцию объекта) и props по имени.
- Файл редактора фракций (`simulation_objects_props_custom.ltx`) ищется по найденной секции props, а не по имени смарта.
- `simulation_objects.sim_props_of(obj)` — найденная секция props или `nil` (ключа нет или ни одной секции нет). Результат кэшируется на секцию объекта.
- Ключ читается у любого объекта, для которого строятся props, кроме отрядов и актора.
- Плагин `gw_eoc` (спавн отрядов, владельцы, лимиты по типу) повторяет то же правило (`smart_registry.cpp`, `sim_props_section`). **До пересборки плагина** он берёт props такого смарта по имени, то есть `[default]`: тип в Lua и в плагине разойдётся.

### Работы: register_job_type и register_job_provider

Работы гулага ищутся по имени смарта (пути `<смарт>_guard_1_walk`, смарт-каверы `<смарт>_animpoint_1` и т. п.), у рантайм-смарта их нет. Свои работы дописывает **провайдер работ**: при `load_jobs` он добавляет в логику смарта секции ltx строкой — так же, как это делают генераторы работ базы.

| Функция `gulag_general.*` | Что делает |
|---|---|
| `FIRST_ADDON_JOB_TYPE_ID` | `100`: типы работ `0..99` — у игры, аддон регистрирует свои от `100` |
| `register_job_type(type_id, info)` | регистрирует тип работы (поля `info` — ниже). `true` или `false, причина`: `"bad_args"` (id не число или меньше `100`, `info` не таблица), `"no_prior"`, `"taken"` (id уже у другого `owner`), `"bad_precondition"` (неизвестное имя или не функция). Тот же `owner` может зарегистрировать id заново (перезагрузка аддона) |
| `get_precondition(name)` | предусловие типа работ игры по имени или `nil`: `surge`, `safe_job_sleeper`, `safe_job`, `safe_job_patrol`, `safe_job_guard`, `collector`, `animpoint`, `sniper`, `camper` |
| `register_job_provider(id, fn)` | провайдер `fn(smart, gname, add)` под строковым `id`; тот же `id` заменяет функцию. `false` — `id` не строка или `fn` не функция |
| `unregister_job_provider(id)` | снимает провайдер; `true`, если он был |

| Поле `info` | Что значит |
|---|---|
| `job_type` | как строится задача ALife работы: `"point_job"` (по умолчанию) — центр смарта; `"path_job"` — по пути из ключа `path_*` активной секции (нужен патрульный путь, у рантайм-смарта его нет); `"smartcover_job"` — по `cover_name` (зарегистрированный смарт-кавер) |
| `prior` | приоритет, число, обязательно. У игры: 3 — укрытия `cover@`, 10 — сон, 15 — анимпоинты, 25 — охрана и патруль, 30 — снайпер, 45 — кемпер, 60 — работы выброса |
| `precondition` | `function(se_obj, smart, job, npc_info) -> bool` или имя предусловия игры (`get_precondition`); `nil` — работа доступна всегда |
| `prefix_name` | как у типов игры (префикс имени пути у `path_job`), обычно `nil` |
| `owner` | кто регистрирует — id аддона; без поля — `"?"` |

**Провайдер** `fn(smart, gname, add)`:

- `load_job` зовёт **каждый** провайдер для **каждого** смарта, после генераторов работ игры и до работ `[exclusive]` из cfg, в порядке регистрации. Провайдер сам отбирает свои смарты (по `smart.id`, секции) и сразу выходит для остальных.
- `smart` — серверный объект смарта, `gname` — `smart:name()`, префикс имён секций.
- `add(job, text, kind)`:
  - `text` — секции ltx, дописываются в общий текст логики смарта;
  - `job = {section = "logic@<имя>", job_type_id = <зарегистрированный тип>, ...}` — работа попадает в таблицу работ; `job = nil` — только текст (например, общая секция, от которой наследуются работы);
  - `kind` — `"stalker"` (по умолчанию), `"monster"`, `"heli"`;
  - `false` и предупреждение `gulag_general: a job provider for <смарт> gave a bad job`, если у `job` нет `section` или тип не зарегистрирован.
- Свои поля `job` остаются в работе. `cover_pos` (`vector`) — точка работы для проверки укрытия во время выброса (`surge_manager.job_in_surge_cover`); без него у точечной работы проверяется центр смарта.
- **Имена секций должны быть детерминированы**: одна и та же работа на каждой загрузке — то же имя (`logic@<смарт>_<аддон>_<номер работы из записи>`). НПС из сейва находит свою работу по сохранённому имени секции (`init_npc_after_load`). Номера по порядку (`_1`, `_2`) после удаления работы укажут на чужую.
- Логика смарта — отдельный ini (`create_ini_file`): наследование `[секция]:родитель` работает только от секций того же текста. `[beh@general]` из `beh_gulag_jobs.ltx` там нет — допишите копию своей секцией через `add(nil, текст)`. `[meet@generic_lager]` и `[meet@generic_animpoint]` в начале текста логики есть всегда.
- Провайдер не создаёт и не удаляет объекты: `load_job` идёт внутри `on_register`.
- Почему не `[exclusive]` в cfg: эксклюзивные работы не считаются в `job_count` смарта и во время выброса берутся в обход проверки укрытия.

```lua
-- Тип "охрана" аддона: приоритет и предусловие охраны игры (25, safe_job_guard)
TYPE_GUARD = gulag_general.FIRST_ADDON_JOB_TYPE_ID + 0   -- 100; номера выберите один раз и не меняйте

local function provider(smart, gname, add)
  local rec = my_bases.passport_of(smart)   -- nil - не наш смарт: провайдер зовут для каждого смарта игры
  if not rec then
    return
  end
  add(nil, my_bases_jobs.HEADER)            -- общая [beh@my_bases_general]: сама по себе не работа
  for _, job in ipairs(rec.jobs) do
    local name = gname .. "_my_bases_" .. job.juid        -- juid хранится в записи: имя не меняется между загрузками
    local text = my_bases_jobs.guard_text(name, job)       -- [logic@<name>] и [beh@<name>], см. how-to
    add({section = "logic@" .. name, job_type_id = TYPE_GUARD}, text)
  end
end

function on_game_start()
  gulag_general.register_job_type(TYPE_GUARD, {prior = 25, precondition = "safe_job_guard", owner = "my_bases"})
  -- до загрузки объектов сейва: on_register смарта (и его load_jobs) уже увидит провайдер
  gulag_general.register_job_provider("my_bases", provider)
end
```

### Пересборка работ и удаление смарта

**`smart:reload_jobs()`** (`smart` — `se_smart_terrain`) — строит работы живого смарта заново, когда аддон их поменял: сбрасывает `job_count`, `npc_by_job_section` и работы НПС, вызывает `load_jobs` (провайдеры зовутся снова), затем каждому НПС смарта сразу выбирает работу (`select_npc_job(info, true)`): онлайн-НПС получают логику из нового текста. `false` — смарт `disabled` или не на уровне актора (там работ нет, они построятся при следующей загрузке). Для смартов игры её никто не вызывает.

**`smart_terrain.release_runtime_smart(se)`** — общий порядок удаления смарта, созданного аддоном:

1. отряды смарта уходят с него (`SIMBOARD:assign_squad_to_smart(squad, nil)`) и сами находят новую цель;
2. НПС на работах и идущие на смарт теряют работу (`unregister_npc`: онлайн-НПС возвращают свою логику);
3. владелец сбрасывается (`sim_smart.reset_owner`, событие `gw_eoc_smart_owner_changed`);
4. объект удаляется (`alife_release`); `gw_eoc` сам снимает владельца, мету и таймеры по `server_object_on_unregister`.

`true` — удаление запрошено; `false` и предупреждение — `se` не смарт. Нельзя звать внутри регистрации объекта (`on_register` чего угодно, провайдер работ, `smart_terrain_on_read_params`). Свои области укрытия, записи и метки аддон снимает сам. Плагин удалить смарт не может (`alife_release` плагина смарты отклоняет), только Lua.

### Точки появления отрядов

Новый отряд смарта появляется в его центре. Все отряды смарта создаёт `simulation_board:create_squad` (через `sim_squad.create_squad`, `alun_utils.create_squad`, плагин `gw_eoc` → `gw_plugin_sim.squad_create`): объект отряда ставится в позицию смарта, НПС — `sim_squad_scripted:create_npc`, которая берёт `spawn_vid` или `spawn_point` из секции отряда или cfg смарта, по умолчанию (`spawn_point = self`) — центр смарта. У смарта, поставленного игроком у стены или в здании, центр может оказаться неудачным: НПС застревают. **Провайдер точек появления** отдаёт для своих смартов другую точку.

| Функция `smart_terrain.*` | Что делает |
|---|---|
| `register_spawn_point_provider(id, fn)` | провайдер под строковым `id`; тот же `id` заменяет функцию. `false` и предупреждение — `id` не строка или `fn` не функция |
| `unregister_spawn_point_provider(id)` | снимает провайдер; `true`, если он был |
| `get_spawn_point(smart, squad_section)` | точка нового отряда от провайдеров: `pos, lvid, gvid`; `nil` — точки нет (центр смарта). Провайдеров нет — ни одного вызова, сразу `nil` |

**Провайдер** `fn(smart, squad_section)` → `position` (`vector`), `lvid`, `gvid`; `nil` — не мой смарт:

- `smart` — серверный объект смарта (`se_smart_terrain`); провайдер отвечает только за свои смарты (по `smart.id`) и для остальных сразу возвращает `nil`. `squad_section` — секция нового отряда (строка).
- Провайдеры спрашиваются в порядке регистрации, выигрывает первый, давший точку. Точка без валидной вершины AI-сетки (`lvid` не число или `>= MAX_U32_TYPE_SIZE`) или без числа `gvid` пропускается — спрашивается следующий.
- Провайдер не создаёт и не удаляет объекты: он работает внутри создания отряда.
- Данные игры важнее: `spawn_vid` и `spawn_point`, отличный от `self`, в секции отряда или cfg смарта работают как раньше; отряд с `origin` (волны режима «Выживание», `gw_game_modes`) — тоже как раньше, провайдер не спрашивается.

Кто спрашивает:

- `simulation_board:create_squad(smart, section)` без `origin` спрашивает точку **один раз**, создаёт объект отряда в ней и передаёт её в `create_npc(smart, pos, lvid, gvid)` — отряд и его НПС в одной точке.
- `sim_squad_scripted:create_npc(smart)` в ветке `spawn_point = self` берёт переданную точку, а без неё спрашивает провайдеры сама (другие вызовы `create_npc(smart)`: `xr_effects` `setup_companion_task`, `ui_debug_main`).
- Плагин `gw_eoc` сам не спавнит и позиций не выбирает (решает, когда и что, — исполняет Lua), поэтому его отряды тоже идут через провайдер; пересборка плагина не нужна.

```lua
-- Отряды своих смартов появляются в одной из точек, которые игрок поставил в записи смарта.
-- rec.spawns = { {x, y, z, lvid}, ... } - точки на AI-сетке; lvid храним в записи: на другом уровне
-- level.vertex_id не работает, а отряд может создаваться, пока игрок далеко
local function spawn_point_provider(smart, squad_section)
  local rec = my_bases.passport_of(smart)    -- nil - чужой смарт: провайдер зовут для КАЖДОГО смарта
  if not rec or not rec.spawns or #rec.spawns == 0 then
    return nil                               -- не наш или без точек: центр смарта, как раньше
  end
  local pt = rec.spawns[math.random(#rec.spawns)]   -- случайная точка: отряды не стоят друг в друге
  -- позиция, вершина AI-сетки и вершина графа; вершина графа смарта годится - точки внутри его радиуса
  return vector():set(pt[1], pt[2], pt[3]), pt[4], smart.m_game_vertex_id
end

function on_game_start()
  -- на базе старее этой функции нет: отряды появляются в центре, остальное работает
  if smart_terrain.register_spawn_point_provider then
    smart_terrain.register_spawn_point_provider("my_bases", spawn_point_provider)
  end
end
```

- Ставьте точку ровно на вершину AI-сетки: позиция — `level.vertex_position(lvid)`, а не точка луча (иначе НПС может появиться на крыше над вершиной или в стене).
- Держите точку внутри радиуса смарта (`arrive_dist`), как `gwd_base_building`: отряд появляется уже на своём смарте.
- Рабочий пример — вид работы «Точка появления» аддона `gwd_base_building` (`gwd_base_building_smarts.script`, `spawn_point_provider`): случайная из точек смарта игрока, в логе `smarts: squad <секция> of <смарт> appears at the spawn point x, y, z (1 of N)`.

### Укрытие от выброса: области

Штатные укрытия — рестрикторы из `[list]` файла `configs\misc\surge_manager.ltx`, они проверяются только в онлайне. **Область** — «виртуальное» укрытие аддона: шар или бокс на уровне, проверка по геометрии, без объекта; работает и для офлайн-объектов. `surge_manager` держит области только в памяти: владелец регистрирует их заново на каждой загрузке (`on_game_load`).

| Функция `surge_manager.*` | Что делает |
|---|---|
| `register_cover_area(def)` | регистрирует или заменяет (по `id`) область. `true` или `false, причина`: `"bad_args"` (нет `id`, `level` или `pos`), `"no_shape"` (нет ни `radius`, ни `box`) |
| `unregister_cover_area(id)` | снимает область; `true`, если она была |
| `get_cover_area(id)` | копия: `{id, level, pos, radius}` или `{id, level, pos, box = {x, y, z, yaw}}`; `nil` — нет такой |
| `cover_area_at(pos[, level_name])` | id действующей области, в которой точка, или `nil`; без `level_name` — уровень актора |

| Поле `def` | Что значит |
|---|---|
| `id` | уникальная строка, начинайте с id аддона |
| `level` | имя уровня (`level.name()`) |
| `pos` | центр, `vector` или `{x, y, z}` |
| `radius` | шар такого радиуса, м; или |
| `box` | `{x, y, z[, yaw]}`: половины размеров бокса вокруг `pos`, м, и поворот вокруг вертикали, рад (по умолчанию `0`) |
| `condlist` | (необязательно) строка condlist, как у укрытий `surge_manager.ltx`: область укрывает, пока он не даёт `false` (проверяется по актору) |

Что учитывает области:

- `surge_manager.get_surge_manager():pos_in_cover(pos[, level_of])` — сначала штатные рестрикторы, затем области. `level_of` — имя уровня или номер вершины графа (офлайн-объект: `se_obj.m_game_vertex_id`); без него — уровень актора. Убийство неукрытых в выброс передаёт вершину графа объекта, поэтому офлайн-НПС на других уровнях проверяются по своему уровню.
- Работы выброса: `job_in_surge_cover` проверяет `job.cover_pos`, если провайдер его задал (иначе — точку задачи ALife работы, у точечной работы это центр смарта).
- Актор внутри области считается в укрытии (`actor_in_cover`). Метка задания «укрыться» по-прежнему ведёт к ближайшему рестриктору: у области нет объекта, на который её поставить.

Ограничения:

- Офлайн-НПС ALife держит не на точке работы, а в вершине графа смарта: чтобы офлайн-гарнизон пережил выброс, область должна накрывать и её.
- Отряды смарта, у которого `props.surge <= 0`, гибнут в выброс в любом случае (`check_squad_smart_props`), область их не спасает. А смарт с `surge > 0` — укрытие для **всех** отрядов во время выброса. Поэтому в секции props оставляйте `surge = 0`, а `se.props.surge = 1` ставьте на объект смарта, у которого есть область (после создания и на каждой загрузке: props строятся при регистрации объекта) — так делает `gwd_base_building`.

```lua
-- Укрытие базы игрока: шар вокруг точки под крышей. Регистрировать заново на каждой загрузке
local function register_cover(rec)
  if not rec.cover then
    return                                    -- у этой базы укрытия нет
  end
  local ok, reason = surge_manager.register_cover_area({
    id = "my_bases_cover_" .. rec.uid,        -- своё имя: другой аддон его не заменит
    level = rec.level,                        -- уровень, на котором стоит смарт
    pos = {x = rec.cover.x, y = rec.cover.y, z = rec.cover.z},
    radius = rec.cover.r                      -- шар; бокс: box = {x = 4, y = 2, z = 6, yaw = 0.5}
  })
  if not ok then
    utils.warn("[addon:my_bases] cover %s not registered: %s", rec.uid, reason)
  end
end
```

### Название смарта: utils.smart_title

Название смарта для игрока — перевод его имени (`gs(smart:name())`); у рантайм-смарта имя техническое, перевода нет. Поэтому база берёт название через `utils.smart_title(smart)` везде, где его видит игрок: подсказки меток смартов и отрядов в ПДА, вкладка фракций, приказы и новости о них, название под полосой захвата на HUD, новости (захват, рейды, смена владельца, покупка отрядов, тайники, звуковые), диалоги проводника и заказы на смарт. Ключи таблиц, сравнения имён, story id и отладочный вывод по-прежнему берут `smart:name()`.

| Функция `utils.*` | Что делает |
|---|---|
| `smart_title(smart[, def])` | первое непустое название от провайдеров; если смарт не знает ни один провайдер — `def`, а без `def` — `GetString(smart:name())`; `smart == nil` — `""` |
| `smart_title_by_id(id)` | то же по ALife id (`squad.smart_id`, сохранённый id): смарт из `SIMBOARD.smarts`, иначе `alife_object(id)`; не смарт или нет объекта — `""` |
| `smart_title_by_name(name)` | то же по имени смарта, сохранённому строкой: смарт из `SIMBOARD.smarts_by_names`; не зарегистрирован — `GetString(name)`, как раньше |
| `sim_object_title(obj)` | название цели симуляции: смарт — `smart_title`, отряд и прочее — `GetString(obj:name())` |
| `register_smart_title_provider(id, fn)` | провайдер `fn(smart) -> строка` или `nil` (не мой смарт); тот же `id` заменяет функцию. Вариант `register_smart_title_provider(fn)` — id сама функция. `false` — `fn` не функция |
| `unregister_smart_title_provider(id)` | снимает провайдер; `true`, если он был |
| `utf8_truncate_bytes(s, max_bytes)` | обрезает строку до `max_bytes` байт, не разрывая символ UTF-8 (буква кириллицы — 2 байта); для текста игрока под байтовый лимит |
| `utf8_lower(s)` | нижний регистр строки UTF-8: латиница `A–Z` и кириллица `U+0400–U+042F` (`А–Я`, `Ё`, `Є`, `І`, `Ї`, `Ў` …); остальное без изменений. Для поиска без учёта регистра: `string.lower` LuaJIT кириллицу в UTF-8 не меняет. `nil` — `""` |

Штатные смарты провайдеров не имеют, поэтому для них всё как раньше: `smart_title(smart)` = `GetString(smart:name())`, а `smart_names.get_smart_terrain_name` без строки в `misc\smart_names.ltx` возвращает имя (передаёт его как `def`).

```lua
-- Название из записи: текст игрока или строка перевода с номером ("Лагерь игрока №3")
utils.register_smart_title_provider("my_bases", function(smart)
  local rec = my_bases.passport_of(smart)
  if not rec then
    return nil                                -- не наш смарт: название даст следующий провайдер или перевод имени
  end
  return rec.title or strformat(game.translate_string("st_my_bases_camp_title"), rec.uid)
end)
```

Провайдер зовут на каждое название — держите его быстрым (поиск по таблице, без перебора объектов).

Если название поменялось (игрок переименовал смарт), обновите подсказку его метки на карте: `sim_smart.show_smart(se_smart)`. Остальные места берут название заново при каждом показе.

### Пункты в меню метки на карте ПДА

Меню, которое открывается по метке смарта или отряда на карте ПДА, строит `pda_pda_flagger.script`. Аддон добавляет туда свои пункты провайдером:

| Функция `pda_pda_flagger.*` | Что делает |
|---|---|
| `register_menu_provider(id, fn)` | `fn(se_obj, add)` зовут при открытии меню смарта или отряда; `add(str_id, func)` добавляет пункт: `str_id` — id строки перевода, `func()` — действие. Тот же `id` заменяет функцию; `false` — `fn` не функция |
| `unregister_menu_provider(id)` | снимает провайдер; `true`, если он был |

```lua
-- Пункт "Переименовать" для смартов аддона (так делает gwd_base_building_rename.script)
function on_game_start()
  -- на базе старее этой функции нет: пункта не будет, остальное работает
  if pda_pda_flagger.register_menu_provider then
    pda_pda_flagger.register_menu_provider("my_bases", function(se_obj, add)
      if my_bases.passport_of(se_obj) then     -- только свои смарты
        local id = se_obj.id                   -- id, а не объект: объект может исчезнуть до клика
        add("st_my_bases_rename", function()
          my_bases.open_rename_window(id)
        end)
      end
    end)
  end
end
```

Меню показывается, только если у объекта есть хотя бы один пункт.

### Вершина графа: level.game_vertex_id

`level.game_vertex_id(lvid)` — вершина игрового графа для вершины AI-сетки текущего уровня (по cross table: ближайшая вершина графа, как её получает объект, поставленный в эту точку). `65535` (`MAX_U16_TYPE_SIZE`) — у уровня нет графа или `lvid` неверный (в сборке без `MASTER_GOLD` — строка `! level.game_vertex_id: ...` в логе). Нужна для `alife():create(секция, pos, lvid, gvid)`: от `gvid` зависят прибытие отрядов на смарт, его уровень и расстояния симуляции.

Функция есть только в движке с этой правкой (**нужна пересборка движка**), до неё `level.game_vertex_id == nil`. Проверяйте наличие и держите запасной вариант:

```lua
-- Вершина графа для точки: по cross table (новый движок) или вершина актора (грубо, но на том же уровне)
local function game_vertex_of(lvid)
  if level.game_vertex_id then
    local gvid = level.game_vertex_id(lvid)
    if gvid < MAX_U16_TYPE_SIZE then
      return gvid
    end
  end
  return db.actor:game_vertex_id()
end
```

## Задания (квесты)

Задание аддона — Lua-таблица `def`, зарегистрированная в `on_load`. База ведёт его как обычное задание `task_manager`: строка в ПДА, новости, штатные диалоги работ НПС, сейв. Секция в `misc\task_manager.ltx` не нужна, но может быть основой. Пошагово с примерами — "[Как сделать: задания (квесты)](../howto/quests/)". Реализация — `gamedata\scripts\gw_tasks.script`.

| Функция | Возвращает | Что делает |
|---|---|---|
| `addons.register_task(task_id, def, opts)` | `bool` | регистрирует задание. `task_id` — Lua-идентификатор с префиксом `<id аддона>_` (иначе предупреждение); дубликат — отказ, побеждает первая регистрация. `opts.owner` — как у остальных реестров |
| `addons.register_task_slots(task_id, n, def, opts)` | `bool` | несколько одновременных выдач одного задания: регистрирует задания `<task_id>_1 .. <task_id>_<n>` (`n` — 1..32) с одним `def`; `task_id` — имя группы, не задание. Каждый слот — обычное задание (свой сейв, `status`, `info`, `task.data`, `cooldown`, `gw_task_state` с id слота); штатный диалог работ предлагает один слот группы — первый доступный. Отказ (ничего не регистрируется): плохое имя, `n` вне 1..32, ошибка в `def`, `def.auto_give`, имя группы или слота занято. Выдача и поиск — `addons.tasks.give_slot` / `slots` / `free_slot` / `slot_of` |
| `addons.register_task_functor(name, fn, opts)` | `bool` | функтор `title_functor` / `descr_functor` / `target_functor` секции: `fn(task_id, field, value, tsk)` → текст (`"title"`, `"descr"`) или id объекта (`"target"`). Кладётся в `task_functor[name]` |
| `addons.register_task_status_functor(name, fn, opts)` | `bool` | `status_functor` секции: `fn(tsk, task_id)` → `"complete"` \| `"fail"` \| `"reversed"` \| `nil`, может ставить `tsk.stage`. Кладётся в `task_status_functor[name]` |
| `addons.tasks.*` | — | управление заданиями и хелперы наград (ниже) |

Функторы подчиняются правилам условий и эффектов: имя базы, глобала или скрипта — отказ; до загрузки модуля — `pending`. Безопасное значение функтора при ошибке — `value` (третий аргумент) для заголовка и описания и `nil` для цели; статус-функтора — `nil`.

### Поля def

Все поля необязательные.

| Поле | Смысл |
|---|---|
| `section` | ltx-секция `task_manager.ltx` — основа (по умолчанию — секция `task_id`, если есть; `false` — не читать). Поля `def` её перекрывают |
| `title`, `descr` | id строки, текст или `fn(task)` |
| `icon`, `prior`, `storyline` | как ключи секции |
| `show_objectives` | строки целей под описанием (`true`) |
| `news` | новости «обновлено» на новый этап, цель, готовность (`true`) |
| `ready_title`, `ready_descr` | вид в состоянии «готово к сдаче» (описание по умолчанию — `st_gw_task_ready_descr`) |
| `givers` | правило НПС: кто предлагает (нет — только авто-выдача и код). Спецификация `{role, faction, relation, story_id, id, name, resting, check, when}`; `role` — роль `utils.npc_faction_role`, `"any"`, `"regular"` (рядовой: без роли), `"commander"` (командир своего отряда) или список; `resting = true \| false` — отряд НПС отдыхает на точке (действие «отдых», не в бою). Предложение видно в штатном диалоге работ НПС или в общем `gw_task_job_dialog` (у НПС без штатного: медики, механики, сюжетные). Правила `"any"` (любой НПС) и `"giver"` (НПС, выдавший задание) внутри `givers` офлайн-доска (`gw_tasks.append_available_offline`) учитывает так же, как онлайн-диалог |
| `turn_in` | `"giver"` (тот же НПС, что выдал, по id) \| `"givers"` (по умолчанию при `givers`) \| `"any"` \| правило \| `false` (по умолчанию без `givers`: завершается само, когда готово) |
| `cancel` | те же и `"turn_in"` (по умолчанию) \| `false` |
| `return_target` | метка в состоянии «готово»: цель \| `"nearest"` (по умолчанию: выдавший, если жив и принимает сдачу, иначе ближайший, кто принимает) \| `"nearest_any"` (ближайший, кто принимает, выдавший не в приоритете) \| `false`. «Кто принимает» ищется на всех локациях: НПС онлайн по правилу `turn_in`, офлайн — отряды симуляции по спецификациям с `role` / `faction` / `relation` (`when` учитывается) и объекты `story_id` / `id`; правило-функция находит только НПС онлайн. Пересчёт — раз в 5 с и при `refresh` |
| `available` | `fn(task) -> bool`. Зовётся: в списке работ — после проверки `givers` этого НПС; при выдаче без `force`; при авто-выдаче — один раз на попытку |
| `requires` | `{tasks = {...}, no_tasks = {...}, info = {...}, no_info = {...}, factions = {...}, condlist = "..."}`; `no_tasks` — ни одно из этих заданий не сдано и не идёт сейчас (ветки цепочки) |
| `repeatable`, `max_completions`, `cooldown`, `retry` | повторы: разовое по умолчанию; предел сдач; игровые секунды после конца (или по итогу: `cooldown = {completed = N, failed = M, cancelled = K}`, итога нет в таблице — без перерыва); `false` — без новых попыток после провала |
| `next`, `next_on` | цепочка: `next = "<id>" \| {"<id>", ...} \| fn(task, result) -> id \| список` — задания, выдаваемые после конца этого (`next_on`: `"completed"` по умолчанию, `"failed"`, `"cancelled"`, `"end"` или список). Выдача — на ближайшем опросе реестра (раз в секунду), не внутри конца; как `addons.tasks.give` без `force` (условия следующего проверяются; `"not_ready"` — попытка повторяется); выдавший — кто принял сдачу, иначе выдавший этого; очередь в сейве |
| `auto_give` | `{on_start = true, event = "<событие>" \| {...}, when = fn(task, ...), giver = fn(task), period = мс}`; `period` — попытки по `on_start` и `when` без `event` не чаще (первая — сразу; по умолчанию раз в секунду) |
| `offer_text`, `complete_text`, `abandon_reason`, `abandon_reply`, `refuse_text` | реплики штатных диалогов: id строки, текст или `fn(task, npc)` (иначе ключи секции `job_descr`, `task_complete_descr`, `abandoned_reason`, `abandoned_reply`) |
| `stages` | `{{id, title, descr, target, spots, objectives, done = fn(task), on_enter = fn(task), on_leave = fn(task)}, ...}` |
| `objectives` | короткая форма: единственный этап с этими целями. Цель: `{id, text, count (число \| fn(task, obj)), show_count, target, spot = "red_location" \| false, hint (id \| текст \| fn(task, id, obj)), optional, hidden (bool \| fn(task, obj)), done = fn(task, obj), on_done = fn(task, obj), latch, reach, fetch, kill, smarts, owner}` — виды целей ниже. `show_count`: `true` — «n/N» при любом `count`, `false` — без чисел, не задано — при `count > 1`. `count = 0` прогрессом не выполняется (только `done`, `complete_objective`, `ready`), в лог — предупреждение раз за выдачу. `hint`-функция — своя подсказка каждой метке (`id` — объект метки). `optional` / `hidden` — `true` или `fn(task, obj) -> bool`, спрашивается на каждой проверке (ошибка — `false`): так задаются цели-слоты, когда число получателей известно только после выдачи. Цели в текущей выдаче после выдачи — `task:add_objective` / `remove_objective` (только данные; функции — из `objective_templates`) |
| `objective_templates` | `{[имя] = цель без id}` — функции и поля целей, которые `task:add_objective` добавляет после выдачи: цель ссылается на шаблон полем `template = "имя"`, её поля ложатся поверх. Нужны потому, что в сейв пишутся только данные добавленной цели, а `def` регистрируется заново в каждом `on_load` |
| `complete` | короткая форма: единственный этап без целей, закончен, когда `fn(task)` истинна |
| `target`, `spots` | главная метка задания и дополнительные метки (`{{target, type, hint = id \| текст \| fn(task, id)}, ...}` \| `fn(task)`) |
| `target_period` | мс реального времени: результат функции-цели (`target` задания, этапа и цели, `kill` / `smarts` / `reach.target`, `fail_if.dead`, `return_target`) держится столько, функция заново не зовётся. Кэш сбрасывают новый этап, выполненная цель, прогресс и `task:refresh()`. Без поля функция зовётся на каждой проверке задания (0.5–1 с) и пересчёте меток |
| `time_limit`, `time_limit_until` | срок в игровых секундах (\| `fn(task)`: зовётся один раз при выдаче, после `on_give`; результат — в сейве); `"turn_in"` — и после готовности |
| `time_limit_action` | `"fail"` (по умолчанию) — срок вышел: провал `"time"`; `"remove"` — тихо снять: итог `"cancelled"` (`on_cancel(task, nil)`, история — отмена), без новости «Задание провалено» и без `on_fail`, счётчики статистики игрока не растут. Другое значение — отказ в регистрации |
| `fail_if` | `{giver_dead = true \| "remove", faction_changed = true, dead = <цель>, alarm = true \| правило НПС, attack = true \| правило НПС}`; то же поле у этапа (`stages[i].fail_if`) действует только на этом этапе. `alarm` — НПС (по правилу) начал считать игрока врагом (событие `npc_on_fighting_actor`), `attack` — игрок попал по НПС (`npc_on_hit_callback`); причины провала `"alarm"`, `"attack"`. `giver_dead` — выдавший погиб или пропал (объекта нет, id занял другой объект): `true` / `"fail"` — провал `"giver_dead"`, `"remove"` — тихо снять, как `time_limit_action = "remove"` (итог `"cancelled"`, `on_cancel(task, nil)`, причина — `task:info().fail_reason`); другое значение — отказ регистрации |
| `fail_when` | `"always"` (по умолчанию) \| `"active"` — `fail_if` и `fail` только до готовности к сдаче (`faction_changed` не проваливает выполненное) |
| `fail` | `fn(task) -> bool \| "причина"[, "remove"]`: второе значение `"remove"` — не провал, а тихое снятие с этой причиной (итог `"cancelled"`, причина — `task:info().fail_reason`), как `time_limit_action = "remove"` |
| `timers` | `{["<ключ>"] = fn(task, key)}` — функции таймеров `task:start_timer(key, сек)`: зовётся один раз, когда таймер истёк (игровое время, проверка задания) |
| `cancel_when_ready` | `true` — отмена предлагается и у готового к сдаче задания (там, где «готово» может стать невыполнимым) |
| `turn_in_refuse_text`, `turn_in_refuse` | реплика «почему не принимаю» (id \| текст \| `fn(task, npc)`): задание готово, НПС подходит под `turn_in_refuse` (правило; по умолчанию `givers`), но не под `turn_in`, и сдать ему больше нечего — «Я выполнил задание» даёт эту реплику, задание не завершается |
| `events` | `{["<событие шины>"] = fn(task, ...)}` — пока задание активно |
| `on_offer(task, npc)`, `on_accept(task, npc) -> bool[, id строки]`, `on_decline(task, npc)`, `on_give(task)`, `on_stage(task, id, prev)`, `on_objective(task, id)`, `on_complete(task)`, `on_turn_in(task, npc)`, `on_reward(task, given, npc)`, `on_fail(task, reason)`, `on_cancel(task, npc)`, `on_end(task, result)`, `on_update(task)` + `update_period` (мс) + `update_when`, `on_load(task)` | колбэки. `on_complete` — всё выполнено, **готово к сдаче** (не путать с ключом секции `on_complete`: тот — при сдаче). `on_accept` — `false` отказывает. `on_reward` — после награды-таблицы, `given` — что выдано (ниже). `on_update` по умолчанию (`update_when = "always"`) зовётся и в состоянии «готово к сдаче»; `update_when = "active"` — только до готовности. `reason` провала: `"time"`, `"giver_dead"`, `"faction_changed"`, `"dead"`, строка из `fail`, `"forced"` |
| `reward` | `{money, items = {секция = N, "секция"}, one_of = {...}, ammo = N, goodwill = {faction, delta} \| {...}, relation = {faction, with = "actor" \| "<community>", delta} \| {...}, ammo_for = "actor_weapon", ammo_for_packs = N, reputation, rank, info, fn = fn(task, npc)}` \| `fn(task, npc)`; любое значение может быть `fn(task, npc)`. `relation` — отношение двух группировок (`game_relations.change_relation`), `ammo_for` — `ammo_for_packs` (1) пачек к оружию игрока в момент сдачи. Выданное (`on_reward`, `info(id).last_reward`, строка лога `task <id> reward: ...`): `{money, items = {[секция] = N} (с оружием и патронами), weapon, ammo, ammo_packs, goodwill = {{faction, delta}, ...}, relation = {{faction, with, delta}, ...}, ammo_for, ammo_for_packs, reputation, rank, info}`; у награды-функции — `{items = {}}` |
| `remote_ok` | `true` — **соглашение между аддонами, база поле не читает**: задание можно закрыть удалённо, без НПС (читают `gwd_task_autocomplete` и `gwd_pda_taskboard`). Ставьте, только если у задания нет сдачи предмета (`fetch` с `take = "turn_in"`) и нет особой логики в `on_turn_in`: удалённое закрытие её не выполнит. Награда `reward` без НПС выдаётся: `CGeneralTask:give_reward` не зависит от НПС, с которым игрок говорил последним (деньги и предметы идут прямо игроку; эффекты, привязанные к НПС, живут в ключе секции `on_complete` и сюда не входят) |

Правило НПС: спецификация `{role, faction, relation, story_id, id, name, check = fn(npc, task), when = fn(task)}` (все заданные поля совпадают; `when` — условие без НПС: спецификация действует, пока оно истинно, и проверяется и на отрядах симуляции при поиске метки «вернитесь»; `check` нужен НПС онлайн — на отрядах он не проверяется, и спецификация с `role` / `faction` / `relation` и `check` отряды находит), массив спецификаций (любая) или `fn(npc, task) -> bool`. `role`: `"trader"`, `"leader"`, `"medic"`, `"mechanic"`, `"barmen"`, `"unik"`, `"explorer"`, `"any"` или список; `faction`: `"actor"` (группировка игрока в момент проверки), `"<community>"` или список; `relation`: `"friend"`, `"neutral"`, `"enemy"`, `"not_enemy"`.

Цель (`target`): id объекта, story id, имя смарта, `"giver"`, `{id = n}`, `{story = "..."}`, `{smart = "..."}`, массив таких или `fn(task)`, возвращающая одно из этого.

**Виды целей** (база проверяет сама; у цели может быть несколько — выполнена, когда выполнены все, и `done`, если задана):

| Поле цели | Выполнена, когда | Прогресс, метки |
|---|---|---|
| `reach = {target = <цель> \| point = {x, y, z, level = "<имя уровня>"}, radius = 10, stay = 0, stay_real = false, who = <цель>, all = false, away = false}` | `who` (по умолчанию игрок; отряд — по командиру онлайн, иначе по отряду) в `radius` м от ближайшего объекта цели на его уровне `stay` **игровых** секунд без перерыва (начало — в сейве); `stay_real = true` — `stay` в секундах реального времени (не в сейве: после загрузки отсчёт заново); `all` — все из `who`; `away` — наоборот, вне радиуса | метка на `target` (не у `away`); `task:stay_left(id)` — сколько стоять |
| `fetch = {section = "секция" \| {...} \| fn(task), count = 1, take = "turn_in" \| "done" \| false, to = <цель>, accept = fn(item, task, obj) \| фильтр}` | у игрока ≥ `count` предметов секций, которые проходят `accept` | «n/N» — предметы в инвентаре. **Живая**: продал — цель снова не выполнена, задание возвращается на её этап (и из «готово»). `take = "turn_in"` (по умолчанию) — при сдаче `count` штук уходят НПС сдачи (онлайн) или удаляются; `"done"` — сразу при выполнении (НПС `to`, если он онлайн), такая цель не живая. Предметы с `gw_task_item = true` НПС не получает никогда — они удаляются: иначе квестовый предмет остался бы у НПС, и игрок снял бы его с трупа навсегда. **`accept`** — какие предметы засчитываются, проверяются для готовности и забираются (`take`): функция (`item` — `game_object` в инвентаре; ошибка — `false`) или таблица-фильтр, поля вместе (И): `sections`, `exclude` (секция или список), `category` / `categories` (значения `utils.item_category`), `kind` / `kinds` (`utils.item_kind`), `min_condition` (`0..1`), `for_weapon` (секция оружия или `fn(task, obj)` → секция: его патроны, прицелы, съёмные глушитель и подствольник — `utils.weapon_parts`). С `section` — оба условия (`accept.sections` сужает `section`); без `section` — кандидаты все предметы инвентаря (пустой фильтр тогда — отказ); `section`-функция дала `nil` — ничего. Неизвестное поле или значение фильтра — отказ в регистрации. Неподходящие предметы той же секции при сдаче остаются у игрока. Не считаются и не забираются ни с каким `accept`: предметы в слотах снаряжения 1–3, 5, 7–14 (14 — предмет в руках) и на поясе (гранаты, слот 4, и болт, слот 6, считаются); квестовые (`quest_item` / `gw_task_item`), если их секция не названа в `section` явно (посылка, ящик снабжения с явной секцией — как прежде). Подробно — [howto](../howto/quests/#какие-предметы-засчитываются-accept) |
| `kill = <цель>` | все объекты цели мертвы или пропали (список берётся при первой проверке, где цель что-то нашла; id, отданный новому объекту, засчитан) | «n/N»; метки на живых |
| `smarts = <цель>`, `owner = "actor" \| "friend" \| "not_enemy" \| "neutral" \| "enemy" \| "none" \| "<community>" \| fn(owner, smart_id, task)`, `owner_changed = true` | владелец смартов (`sim_smart.get_smart_owner_state`) такой, как нужно: засчитанный смарт остаётся засчитанным (`latch = false` — владелец сейчас); `owner_changed = true` — смарт засчитывается, только если владелец отличается от первого известного после выдачи (`rec.smarts_from`, сейв): смена группировки игрока нашивкой не выполняет `owner = "actor"` / `"not_enemy"`; неизвестный владелец не засчитывается, пропавший смарт засчитывается — и пропавший ещё до первой проверки (список берётся один раз, на первой проверке, где нашёлся хотя бы один смарт цели; пропавшие остаются в нём, `count = #targets` достижим). Проверка — каждую проверку задания (0.5–1 с), событие не нужно | «n/N» (обновляется в ту же проверку); метки на незасчитанных |
| `latch = false` | — | живая цель: проверяется и после выполнения (до текущего этапа и в «готово»), не выполнена — задание возвращается на её этап. Цель с `done` без видов: прогресс при выполнении не поднимается до `count`, выполненность решает `done` (или прогресс `add_progress` ≥ `count`) |

### Объект задания

Аргумент `task` колбэков и `addons.tasks.get(id)`.

| Поле, метод | Что |
|---|---|
| `task.id`, `task.owner`, `task.def` | имя, аддон, таблица `def` |
| `task.data` | данные выдачи (сохраняются). Вне выдачи — черновик следующей (`available`, `on_offer`, `on_accept`); в колбэках конца — данные закончившейся. Можно присвоить таблицу (`task.data = {...}`); `owner`, `def`, `prev_data` — только чтение |
| `task.prev_data` | данные прошлой (закончившейся) выдачи: вне выдачи и в `on_give` новой; во время выдачи после `on_give` — `nil`; задание ещё не выдавалось — `nil` |
| `task:status()` | `"active"`, `"ready"`, `"inactive"`, `"cooldown"`, `"closed"` |
| `task:stage()`, `task:stage_index()` | id и номер этапа (`nil` — не активно или готово) |
| `task:set_stage(id_или_номер[, {reset = true}])`, `task:next_stage()`, `task:ready()` | переход (колбэки этапа зовутся); `reset` — цели нового этапа и следующих снова не выполнены; `ready` — все этапы пройдены |
| `task:reset_objective(obj[, keep_progress])` | снять выполнение с цели (и прогресс, если не `keep_progress`); её этап раньше текущего — задание возвращается на него |
| `task:add_objective(obj[, stage])`, `task:remove_objective(obj)`, `task:has_objective(obj)`, `task:objective_ids([stage])` | цели текущей выдачи после выдачи: добавить цель (`obj` — таблица цели с `id`, только данные: строки, числа, булевы, таблицы; функции — `template = "имя"` из `def.objective_templates`; `stage` — id или номер, `nil` — текущий; обязательная цель на пройденном этапе возвращает задание на него) → `bool`; снять цель (добавленную или из `def`; этап без оставшихся целей пройден) → `bool`; есть ли цель; id целей этапа \| `nil`. Сохраняются с выдачей, следующая выдача — снова цели `def`. Подробно — "[Как добавить или снять цель после выдачи?](../howto/quests/#как-добавить-или-снять-цель-после-выдачи)" |
| `task:progress(obj)` | `n, count`; вне выдачи `n = 0` (прогресс прошлой — в `info(id).progress`), `objective_done` — `false` |
| `task:add_progress(obj, n)`, `task:set_progress(obj, n)`, `task:complete_objective(obj)`, `task:objective_done(obj)` | прогресс целей |
| `task:complete()`, `task:fail(reason)`, `task:cancel()` | завершить (награда), провалить, отменить |
| `task:giver_id()`, `task:giver()` | выдавший: id и `game_object` (онлайн) или `nil` |
| `task:given_at()`, `task:elapsed()`, `task:time_left()`, `task:set_time_limit(сек)` | `CTime` выдачи, секунды с выдачи, до срока; новый срок от текущего момента (`nil` — без срока) |
| `task:mark_time(key)`, `task:since(key)` | отметка времени в `task.data` и секунды с неё |
| `task:text(id, ...)`, `task:news(text, icon)` | перевод с подстановкой; новость ПДА с заголовком задания (до создания задания ПДА — в `on_give`, `on_accept` — заголовок из `title`) |
| `task:return_target()` | id, на котором метка «вернитесь» (`return_target`; кэш 5 с) \| `nil` — задание не активно или сдать некому. Считается и до готовности |
| `task:refresh()`, `task:info()`, `task:general()` | пересчитать текст и метку сейчас; копия состояния; `CGeneralTask` базы |
| `task:give_quest_item(секция, n, {remove = "end" \| "fail" \| false})` | квестовый предмет: выдать `n` штук (→ выдано), по концу выдачи снять (`"end"` — любой конец, по умолчанию; `"fail"` — провал и отмена; `false` — оставить). Секция без `quest_item = true` — предупреждение (выбросить и продать можно); со `story_id` и `n > 1` — предупреждение |
| `task:quest_items()`, `task:item_count(секции[, filter])`, `task:take_items(секции, n, npc[, filter])` | `{[секция] = выдано и не забрано}`; сколько предметов секции (или списка) у игрока; забрать `n` — НПС (`game_object` или id онлайн), иначе удалить (→ забрано). `filter` — только подходящие: `fn(item) -> bool` или таблица-фильтр `fetch.accept`; с ним `секции = nil` — любые секции. Как `fetch`: без надетого (слоты снаряжения, пояс) и квестовых предметов неназванных секций |
| `task:spawn_squad(секция, смарт, {cleanup, companion, keep, target, restore})` | отряд на смарте (имя, id или цель-смарт), принадлежит выдаче: стоит на смарте (удержание, как у `send_squad`; `target` — идёт на этот смарт и стоит там), `companion` — идёт за игроком до конца (`keep` — и после). По концу: `cleanup = "end"` (по умолчанию; с `companion` + `keep` — `false`) — удаляется, `"fail"` — при провале и отмене, `false` — уходит в симуляцию. Отряд онлайн удаляется, когда уйдёт в офлайн. `nil` — нет секции, смарта, свободных id |
| `task:spawn_object(секция, место, {cleanup, parent})` | объект (предмет на земле, НПС, физобъект): место — `"actor"` (по умолчанию), цель (позиция её объекта) или `{pos = {x, y, z}, lvid, gvid}`; `parent` — в инвентарь объекта. `cleanup` — как у отряда |
| `task:track(id, {cleanup})`, `task:release(id)`, `task:objects()` | взять существующий объект в выдачу (`cleanup = false` по умолчанию); удалить объект выдачи сейчас; id объектов выдачи |
| `task:follow(id, {keep, cleanup})`, `task:unfollow(id)`, `task:send_squad(id, смарт \| "actor"[, {restore = true}])` | отряд (или отряд НПС) идёт за игроком до конца выдачи; перестаёт; идёт на смарт и стоит там до конца (`"actor"` — преследует игрока: засада, погоня; `nil` — в симуляцию сейчас, без цели). Удержание — метка `__gw_keep_target` (`utils.send_squad_to_smart` / `send_squad_to_actor`): плагин `gw_eoc` считает отряд охотником (флаги `0x4000 \| 0x8000`) и не стирает его `scripted_target`. Закрепление в сейв отряда не пишется — база ставит его снова после загрузки (первый апдейт актора) по записи задания; отряд с чужим `scripted_target` (напарник, охотник) не трогается. `restore = true` — при отпуске (`send_squad(id, nil)`, конец выдачи) целью симуляции отряда становится смарт, где он стоял до закрепления; `send_squad(id, nil, {restore = true})` — отпустить так сейчас. Закреплённый отряд не упаковывается в гарнизон (`sim_garrison_pack`) и не участвует в офлайн-бою (мета-бой `sim_offline_control`, парные стычки) — как любой отряд со `scripted_target` |
| `task:start_timer(key, сек)`, `task:stop_timer(key)`, `task:timer_left(key)` | таймер выдачи в игровых секундах (функция — `def.timers[key]`), сохраняется; остаток \| `nil` |
| `task:distance_to(цель[, who])`, `task:stay_left(obj)` | расстояние (м) от `who` (игрок) до ближайшего объекта цели на его уровне \| `nil`; сколько ещё стоять для `reach.stay` (игровые или, со `stay_real`, реальные секунды) \| `nil` |

### addons.tasks.*

| Функция | Возвращает |
|---|---|
| `give(id, opts)` — `opts = {giver_id, force = true}` | `true` \| `false, причина`: как у `is_available` (без `force`), `"active"`, `"no_actor"` (актора нет: `on_load`, главное меню), `"ended"` (`on_give` / `on_enter` сами закончили выдачу — задания в ПДА нет), `"engine"`. Черновик `task.data`, к которому не обращались дольше секунды, отбрасывается. Выдача задания реестра базой (`xr_effects.give_task`, `task_manager:give_task`) идёт сюда же с `force = true` |
| `get(id)` | объект задания \| `nil` |
| `status(id)` | как `task:status()`; `"unknown"` — нет ни регистрации, ни записи |
| `is_registered(id)`, `is_ready(id)` | `bool`: задание зарегистрировано (`register_task`); задание готово к сдаче (`status(id) == "ready"`) |
| `info(id)` | копия состояния: `active`, `stage`, `stage_id`, `progress`, `done`, `data`, `given_at`, `giver_id`, `actor_faction`, `time_limit`, `times_given`, `times_completed`, `times_failed`, `times_cancelled`, `last_result`, `last_end`, `last_reward` (выданное при последней сдаче), `status` \| `nil` |
| `is_available(id)` | `true` \| `false, "unknown" \| "active" \| "closed" \| "cooldown" \| "not_ready" \| "requires" \| "available"`; `"not_ready"` — симуляция не инициализирована (`sim_brain.initialized`): `auto_give.on_start` / `when` ждут её |
| `list(filter)` — `{owner = "<аддон>", status = "active" \| {...}}` | массив id |
| `ready(id)`, `complete(id)`, `fail(id, reason)`, `cancel(id)`, `set_stage(id, stage, opts)`, `add_progress(id, obj, n)`, `set_progress(id, obj, n)`, `complete_objective(id, obj)`, `reset_objective(id, obj, keep_progress)`, `refresh(id)`, `return_target(id)` | как методы объекта |
| `add_objective(id, obj, stage)`, `remove_objective(id, obj)`, `has_objective(id, obj)`, `objective_ids(id, stage)` | как методы объекта задания |
| `give_slot(группа, opts)` | слоты (`register_task_slots`): выдать первый свободный слот (статус `"inactive"`: не выдан, не в `cooldown`, не закрыт); `opts` — как у `give` → id слота \| `false, причина`: `"unknown"` (нет группы), `"full"` (свободного нет), иначе причина `give` для этого слота |
| `slots(группа[, status])`, `free_slot(группа)`, `slot_of(id)` | id слотов группы по порядку (`status` — как в `list`, `nil` — все; нет группы — `{}`); первый свободный слот \| `nil`; имя группы и номер слота \| `nil` (не слот) — для обработчиков `gw_task_state` |
| `stage(id)`, `progress(id, obj)`, `give_from(id, giver_id, force)`, `list_by(owner, status)` | плоские вызовы (аргументы без таблиц, главное — первое значение; их зовёт и плагин через `script_call`, "[Задания аддонов из плагина](../../plugins/api/script/#задания-аддонов-из-плагина)"): id текущего этапа активного задания \| `nil`; `n, count, done` цели текущей выдачи (`0, 0, false` — нет); выдать → `"ok"` \| причина отказа (как второе значение `give`); id заданий аддона `owner` в статусе `status` (`nil` — любые) |
| `give_money(n)`, `give_item(секция, n)`, `give_random_item(список, n)`, `give_weapon(список_или_секция, пачки)`, `weapon_ammo(секция)`, `change_goodwill(группировка, n)`, `news(заголовок, текст, иконка)` | награды и новость (секции нет — предупреждение и `false` / `nil`). `give_weapon` → секция оружия и секция выданных патронов (`nil` — без патронов) |
| `npc_role(npc)`, `npc_matches(npc, правило[, task])`, `nearest(ids)`, `format_time(сек[, {dot = false}])` | роль НПС (`nil` — рядовой, правило `role = "regular"`), проверка правила (с ролями `"regular"` / `"commander"` и полем `resting`), ближайший к игроку существующий объект, «1 д. 5 ч. 0 мин.»; `{dot = false}` — без точки в конце («1 д. 5 ч. 0 мин») для строк со своей точкой после `%s` («Осталось времени: %s.») |
| `nearest_n(ids, n)` | `n` ближайших к игроку существующих объектов (ближайший первым) |
| `give_quest_item(id, секция, n, opts)`, `is_quest_item(предмет_или_секция)` | как `task:give_quest_item` у активного задания (→ выдано, `0`); `quest_item = true` у секции |
| `item_count(секции[, filter])`, `take_items(секции, n, npc[, filter])` | предметы игрока секции или списка: сколько; забрать (НПС онлайн — ему, иначе удалить) → забрано. `filter` и исключения (надетое, квестовые неназванных секций) — как у `task:item_count` |
| `item_matches(предмет, фильтр)` | предмет (`game_object` или секция; у секции `min_condition` не проверяется) подходит под таблицу-фильтр `fetch.accept` → `bool`; плохой фильтр — `false` и строка в логе |
| `actor_weapon()` | секция оружия игрока (активный слот 2/3, иначе 3, иначе 2) и первый `ammo_class` \| `nil` |
| `actor_in_combat(правило)` | id НПС онлайн, у которого лучший враг — игрок (по правилу; `nil` — любой) \| `nil` |
| `distance(a, b)`, `change_relation(группировка, with, delta)` | расстояние (м) между объектами на одном уровне \| `nil`; отношение двух группировок (`"actor"` — группировка игрока) |
| `is_actor_side(v)` | `v` (id, `game_object` или серверный объект) — игрок или боец (или сам отряд) отряда-напарника (`axr_companions.companion_squads`: купленный, данный заданием, нанятый) |
| `nearest_by_level(ids[, кольца = 3])` | ближайший из списка по переходам: ближайшая локация, где есть объекты списка (`utils.nearest_level`, кольцо 0 — локация игрока), на ней — ближайший к игроку → `id, кольцо`; в кольцах нет — ближайший по глобальной карте → `id, nil`; нет объектов — `nil` |
| `reward_text(reward[, task[, {dot = false}]])` | награда текстом для реплик (одна подстановка `%s`): деньги (`st_gw_task_reward_money`), предметы по `inv_name` (массив — по порядку, потом секции, число — `st_gw_task_reward_count`), `one_of` (одна секция — имя, несколько — `st_gw_task_reward_one_of`), через «, » и «и». `reward = nil` — награда задания `task`; функции награды зовутся `(task, nil)`, как при сдаче (функция `items`, выбирающая предметы один раз в `task.data`, назовёт те же). `ammo`, `goodwill`, `relation`, `rank` в текст не входят; награда-функция — `""`; `{dot = false}` — без точки в конце |
| `item_name(секция)`, `names_text(секции)`, `join_text(тексты)` | имя предмета (`inv_name`; нет секции — сама секция); имена списка одной строкой («А», «Б» и «В»); тексты через «, » и «и» (`st_gw_task_list_and`) |

Событие шины `gw_task_state(task_id, state, stage, owner, prev, reason)` — состояние задания реестра изменилось: `state` — `"active"` (выдано, новый этап, возврат из «готово»), `"ready"`, `"completed"` \| `"failed"` \| `"cancelled"`; `stage` — id этапа (`nil` — готово к сдаче); `prev` — прежнее `"active"` \| `"ready"` (`nil` — выдача); `reason` — причина провала или тихого снятия. Приходит после колбэков задания; выдача, закончившаяся внутри `on_give`, и загрузка сейва событий не дают. Подробно — "[Как узнать, что задание сменило состояние](../howto/quests/#как-узнать-что-задание-сменило-состояние-событие-gw_task_state)".

Хелперы `utils` для квестов: `npc_faction_role`, `squad_role`, `is_faction_npc_role`, `level_neighbours`, `nearest_level`, `level_bases`, `weapon_ammo`, `nearest_faction_squad(группировка, роль, level_id)` (ближайший отряд роли на одной локации), `faction_squads(группировка, роль, level_id)` (отряды роли с бойцами на всех локациях или на одной), `is_faction_leader_dead(группировка)` (лидер погиб: флаг вкладки группировок ПДА), `create_companion_squad(секция, имя_смарта)`, `make_companion_squad(squad)` / `dismiss_companion_squad(squad)` (существующий отряд идёт за игроком / перестаёт), `send_squad_to_smart(squad, смарт \| nil)` (держит отряд на смарте: метка `__gw_keep_target`, не в сейве; `nil` — снять), `send_squad_to_actor(squad)` (отряд преследует игрока, та же метка; снять — `send_squad_to_smart(squad, nil)`), `object_position(id)` → `позиция, level_id`, `object_distance(a, b)`, `actor_item_count(секции[, filter[, opts]])`, `take_actor_items(секции, n, npc[, filter[, opts]])` → `забрано, {[секция] = n}` (`filter` — `fn(item) -> bool` или таблица `item_filter`; с ним `секции = nil` — любые; `opts = {skip_equipped = true, skip_quest = true}` — без предметов в слотах снаряжения и на поясе и без квестовых предметов неназванных секций, как у заданий; без `opts` — весь инвентарь), `level_smarts(level_id, pred)` → `ids, полный`, `level_resources(level_id)`, `level_lairs(level_id)`, `nearest_level_smart(level_id, pred)` → `id, м`, `actor_near_smart(id, м = 100)`, `faction_stat(группировка, ключ)` → `значение, известно` (`sim_factions.faction_information`: `resource_count`, `base_count`, `total_power`…), `spawn_attack_squad(from_id, группировка, target_id, {section, news, lastline})` → `id отряда` \| `nil, "no_smart" \| "no_target" \| "no_section" \| "not_created"` (атака как у игры; при `"no_section"` третье значение — секция, которой нет в `system.ltx`, или `nil` — у группировки нет секции атаки), `squad_removed_by_packing()` (в `squad_on_remove`: отряд упакован в гарнизон, не погиб), `smart_garrison(smart_id[, группировка])` → `{squads = {id, ...}, packed = {{section, faction, npc_count, power, role}, ...}, npc_count}` (гарнизон смарта: отряды, стоящие на нём, и упакованные `sim_garrison_pack`), `smart_service_squad(smart_id, роль[, группировка])` → `id` \| `nil, true` (есть только упакованный — вернётся с гарнизоном, с новым id) \| `nil, false`, `leaders_enabled()` (лидеры не выключены при создании игры), `mutants_enabled()` (спавн мутантов включён в настройках игры: `mm_options` `enable_spawn_mutants`), `faction_has_npc_leader([группировка = "actor"])` (у группировки есть живой НПС-лидер: лидеры включены, есть запись лидера без флага погибшего, лидер — не игрок; отряд лидера не проверяется — он может быть упакован с гарнизоном), `actor_is_faction_leader([группировка = "actor"])` (лидер группировки — игрок: инфопоршень `actor_leader_<группировка>` — купил лидерство или убил лидера и занял его место — или имя игрока = имя лидера в редакторе фракций, игра начата лидером), `enemy_leader_squads([группировка = "actor"])` → `ids, {[id] = группировка}` (отряды живых лидеров враждебных группировок; лидеры выключены — пусто), `item_category(предмет_или_секция)` → `"weapon"`, `"grenade"`, `"explosive"`, `"outfit"`, `"helmet"`, `"artefact"`, `"ammo"` (по классу) \| `"medical"`, `"food"`, `"quest"`, `"addon"`, `"ammo"` (гранаты подствольников), `"consumable"`, `"misc"` (по `debugger_category` секции; подствольник — `"addon"`) \| `nil`, `item_kind(предмет_или_секция)` → категория, уточнённая для оружия (`"knife"`, `"pistol"`, `"smg"`, `"shotgun"`, `"rifle"`, `"sniper_rifle"`, `"heavy"`, иначе `"weapon"`) и обвесов (`"scope"`, `"silencer"`, `"grenade_launcher"`), `weapon_parts(секция_оружия)` → `{[секция] = "ammo" \| "scope" \| "silencer" \| "grenade_launcher"}` \| `nil` (совместимое, как в инвентаре движка), `item_filter(фильтр)` → `fn(item) -> bool` \| `nil, причина`, `item_matches(предмет, фильтр)` (поля фильтра — как у `fetch.accept`), `hire_smart_trader(smart_id, {role = "mechanic", pay = false})` → `true` \| `false, "no_smart" \| "lair" \| "has_npc" \| "no_money"`, `smart_trader_cost(роль)`; группировка — `"actor"` или community. `level_bases(level_id)` → `ids, полный` (`false` — `sim_brain` не инициализирован). Владелец смарта: `sim_smart.get_smart_owner(id)` → фракция \| `nil`; `sim_smart.get_smart_owner_state(id)` → `owner, true` или `nil, false` — состояние владельцев недоступно (нет `gw_eoc`, экспорт упал).

Квестовые предметы: секция с `quest_item = true` — движок не даёт выбросить, продать, подарить, положить в ящик или труп; база для своих — `[gw_task_item]` (`configs\misc\items\gw_task_items.ltx`: `quest_item`, `can_trade = false`, `gw_task_item = true`). Предмет с `gw_task_item = true` и выданный `task:give_quest_item` в активном задании нельзя использовать (`on_before_item_use` отменяется, новость `st_gw_task_item_no_use`). Предметы с `gw_task_item = true` выдавать только `task:give_quest_item`: страховка базы после загрузки (первый апдейт актора) и раз в 10 с снимает с игрока такие предметы сверх тех, что числятся за заданиями (идущие выдачи и оставленные `remove = false`): взятые с трупа, оставшиеся от конца без актора, выданные мимо `give_quest_item`. Объекты выдачи, таймеры, квестовые предметы, очередь `next` хранятся в записи задания (сейв); квестовые предметы и объекты задания-сироты (аддон удалён) снимаются опросом после загрузки. Тип метки `yellow_location` — жёлтая метка, как `red_location` / `green_location` (`map_spots.xml`, `_16`). Подписки модулей аддона (`RegisterScriptCallback`) `addon_reload` снимает сам (по окружению обработчика); поле `events` задания — подписка на время регистрации задания.

Безопасные значения при ошибке функции `def`: правила НПС (и `when` спецификаций), `available`, `when`, `done`, `complete`, `fail`, функция `owner` целей `smarts` — `false`; `next`, `fetch.section`, `timers` — ничего; `fetch.accept` — `false` (предмет не засчитан); `for_weapon`-функция фильтра — ничего (не засчитывается ни один предмет); `on_accept` — `false`; тексты — текст по умолчанию; цели и метки — нет, подсказка `hint` — без подсказки; колбэки, `events`, `reward`, `on_reward` — ничего. `addon_reload` снимает регистрацию, состояние задания остаётся. Задание в сейве без регистрации и без секции (аддон удалён) не создаётся, его строка в ПДА проваливается. Сохранение — `m_data.gw_tasks` вместе с заданиями `task_manager`.

## HUD-виджеты, энциклопедия, метки ПДА, меню предмета

### HUD-виджеты

Постоянный элемент HUD аддона (часы, компас, полоска потребности, индикатор): база держит окно в отрисовке HUD, пока актор на уровне. Создаёт его на старте уровня, убирает при выходе в меню, смене уровня и загрузке сейва, создаёт снова на следующем уровне. Реализация — `gw_hud_widgets.script`.

```lua
-- gamedata\scripts\my_hud_main.script ([lua] entry аддона my_hud)
-- В configs\ui\my_hud.xml - узел my_hud_clock с дочерним text (CUITextWnd).

-- create: окно виджета. Зовётся на старте каждого уровня (окно прошлого уровня уже удалено движком),
-- поэтому окно каждый раз создаётся заново, кэшировать его в модуле не нужно.
local function create(id)
  -- addons.hud_window: пустое окно на весь экран (координаты HUD 1024x768) и разобранный XML,
  -- без своего класса CUIScriptWnd
  local wnd, xml = addons.hud_window("my_hud.xml")
  xml:InitStatic("my_hud_clock", wnd)
  wnd.text = xml:InitTextWnd("my_hud_clock:text", wnd)
  return wnd
end

-- update: обновить окно. delta_ms - время с прошлого кадра; зовётся не чаще period
local function update(wnd, delta_ms, id)
  local h, m = level.get_time_hours(), level.get_time_minutes()
  -- формат - строка перевода (st_my_hud_clock = "%02d:%02d"), не literal в скрипте
  wnd.text:SetText(strformat(game.translate_string("st_my_hud_clock"), h, m))
end

-- visible: показывать ли сейчас. Скрытому окну update не зовётся
local function visible(id)
  return addons.options.get("my_hud:show_clock") ~= false
end

function on_load(ctx)
  addons.register_hud_widget{
    id = "my_hud_clock",  -- id начинать с "<id аддона>_"
    create = create,
    update = update,
    visible = visible,
    period = 1000,        -- мс между вызовами update / visible; 0 - каждый кадр
    order = 100           -- меньший order создаётся раньше и рисуется ниже
  }
end
```

| Поле `def` | Что это |
|---|---|
| `id` | уникальный id; повтор — отказ (первая регистрация побеждает), как и `id` не строка или `create` / `update` / `visible` не функция. Без префикса `<id аддона>_` — предупреждение |
| `create(id)` | обязательно: вернуть окно `CUIScriptWnd`. `nil` — на этом уровне виджета нет (`state = "no_window"`) |
| `update(wnd, delta_ms, id)` | необязательно: обновить окно |
| `visible(id)` | необязательно: `true` — показать, иначе скрыть; скрытому окну `update` не зовётся |
| `period` | мс между вызовами `update` и `visible`; `0` или нет — каждый кадр; не число или `< 0` — отказ |
| `order` | порядок создания на старте уровня: меньший рисуется ниже; по умолчанию `10000`; виджет, зарегистрированный во время уровня, ложится поверх остальных |

- **Когда регистрировать** — в `on_load`. Регистрация во время уровня тоже работает: окно появляется сразу.
- **Кадр.** `update` и `visible` зовутся с события `actor_on_frame` (каждый кадр вне паузы), на старом движке без него — с `actor_on_update` (около 5 раз в секунду). Подписка есть, только пока есть виджет с `update` или `visible`. В паузе и в главном меню вызовов нет. Делайте `period` побольше: текст раз в секунду, полоску — раз в 100–250 мс.
- **Ошибки.** `create`, `update`, `visible` зовутся защищённо. Ошибка Lua пишет в лог `! [addon:<id>] HUD widget '<id>' ... failed:` со стеком и предупреждение `... the widget is off until the next level`: виджет снимается с HUD до следующего уровня (`state = "failed"`), игра идёт.
- **Перезагрузка.** `addon_reload <id>` снимает виджеты аддона (по владельцу или по функции из его модуля), новый `on_load` регистрирует их снова — окна сразу на HUD.
- `addons.unregister_hud_widget(id)` — снять виджет, окно уходит с HUD; `true` — виджет был. `addons.hud_widget(id)` — окно на HUD сейчас или `nil` (нет уровня, `create` вернул `nil`, виджет упал): можно обновлять окно из своих событий, а не из `update`. `addons.hud_widgets()` — список `{id, owner, order, period, state, reason, shown}` для диагностики.
- Окна виджетов не скрываются сами в инвентаре, ПДА и диалогах — как HUD-окна базы. Нужно скрывать — проверяйте это в `visible`.

Это только Lua-часть. Нативный аналог для плагинов (`hud_text_set` / `hud_text_clear`) — отдельная задача Plugin API.

### Уведомления на экране

Всплывающее уведомление аддона: карточка (заголовок, строка текста, иконка) и, по желанию, крупная надпись-баннер. Реализация — `gw_notify.script`, разметка — `configs\ui\gw_notify.xml` и пара для 16:9 `gw_notify_16.xml`.

Что видит игрок:

- **Карточка** выезжает справа снизу из-за края экрана справа налево (замедляясь к концу), стоит `duration` мс, уезжает обратно вправо и гаснет. Одновременно на экране до 3 карточек стопкой: новая — снизу, старые плавно поднимаются; остальные ждут в очереди.
- **Баннер** (`opts.banner`) — полоса сверху на всю ширину экрана: плавно появляется, стоит и гаснет. Баннеры идут по одному, остальные ждут.
- Уведомления работают **и в игре, и в главном меню** и рисуются **поверх всего интерфейса** — HUD, главного меню и всех их окон (верхний слой движка `main_menu.overlay_add`, см. ниже). Клавиатуру они не забирают; левый клик по карточке (когда виден курсор) идёт уведомлению, а не окну под ним — см. «Клик».

```lua
-- gamedata\scripts\my_mod_main.script ([lua] entry аддона my_mod)

function on_load(ctx)
  -- тип уведомления: заголовок, иконка и цвет по умолчанию для всех показов этого типа
  addons.register_notification{
    id = "my_mod_done",                -- id начинать с "<id аддона>_"
    title = "st_my_mod_done_title",    -- id строки или готовый текст
    icon = "ui_inGame2_my_mod_icon",   -- текстура иконки по умолчанию
    accent = "success",                -- "default" | "success" | "warning"
    duration = 6000                    -- мс; нет - 5000
  }
end

-- показ: карточка справа снизу и баннер сверху
function on_task_finished(name)
  local n = addons.notify("my_mod_done", {
    text = name,                       -- строка карточки
    banner = "st_my_mod_done_banner",  -- нет поля - без баннера
    data = name,                       -- для on_click: n.data
    on_click = function(n)             -- левый клик по карточке
      my_mod_ui.open_task(n.data)
      n.dismiss()                      -- убрать карточку
    end
  })
end
```

| Поле `def` (`addons.register_notification(def, opts)`) | Что это |
|---|---|
| `id` | обязательно: уникальный id типа; повтор — отказ (первая регистрация побеждает). Без префикса `<id аддона>_` — предупреждение |
| `title` | заголовок карточки: id строки из `text\<язык>\` или готовый текст |
| `icon` | текстура иконки по умолчанию |
| `accent` | цвет заголовка карточки и текста баннера: `"default"` (по умолчанию), `"success"` (зелёный, на карточке ещё зелёные полосы), `"warning"` (оранжевый). Неизвестное значение — предупреждение и `"default"` |
| `duration` | сколько мс карточка стоит на экране; по умолчанию `5000`. Не число или `<= 0` — отказ |
| `sound` | звук при появлении карточки: путь звука (по умолчанию `device\pda\pda_tip`) или `false` — без звука |
| `on_click` | `function(n)` — левый клик по карточке этого типа, `n` — уведомление (см. ниже). Нет поля — клик убирает карточку. Не функция — отказ |

| Поле `opts` (`addons.notify(type_id, opts)`) | Что это |
|---|---|
| `text` | строка карточки: id строки или готовый текст |
| `title`, `icon`, `duration` | замена значений типа на этот показ |
| `banner` | текст баннера сверху (id строки или готовый текст); нет поля или пустая строка — без баннера. Цвет — `accent` типа |
| `sound` | `false` — этот показ без звука; иначе звучит звук типа |
| `on_click` | `function(n)` — клик по этой карточке вместо `on_click` типа |
| `data` | что угодно для `on_click`: попадёт в `n.data` |

- **Тип `"default"`** зарегистрирован базой и доступен любому без регистрации: `addons.notify("default", {text = ...})` (или `addons.notify(nil, ...)`). Снять его нельзя.
- **Возврат.** `addons.register_notification` — `true` / `false` (нет `id`, повтор, неверный `duration`, `on_click` не функция; причина в логе `[gw_notify] addons.register_notification: ...`). `addons.notify` — само уведомление `n`, если оно встало в очередь; `false` — неизвестный тип (`addons.notify: unknown type [...]`), `on_click` не функция или негде рисовать (старый движок вне уровня).
- **Уведомление `n`** — таблица `{type, title, text, icon, data, dismiss()}`: `type` — id типа, `title` / `text` / `icon` — что показано, `data` — `opts.data` как есть. `n.dismiss()` (или `addons.notify_dismiss(n)`) убирает его: карточка на экране уезжает вправо, из очереди уведомление просто снимается; `true` — было что убирать, `false` — уже уезжает или ушло. Баннер этого показа `dismiss` не трогает.
- **Клик.** Левый клик по карточке (когда виден курсор: главное меню, ПДА, инвентарь и другие окна) зовёт `on_click(n)` уведомления — из `opts`, иначе из типа. Нет `on_click` — карточка просто уезжает (так у типа `"default"`). Обработчик сам решает, убирать ли карточку: без `n.dismiss()` она остаётся до конца `duration`. `on_click` зовётся защищённо: ошибка — строка `[addon:<id>] notification '<тип>' on_click failed:` в логе, игра идёт дальше. Клик по карточке не проходит в окно под ней; по уезжающей карточке клик ничего не делает.
- **Наведение.** Пока курсор над карточкой, её время не идёт: карточка не уедет, пока игрок её читает.
- **Владелец** — по общему правилу (`opts.owner` → аддон, чей `on_load` идёт сейчас). Регистрируете тип не в `on_load` (например, при первом показе) — передайте `{owner = "<id аддона>"}`. `addon_reload <id>` и упавший `on_load` снимают типы аддона; его уведомления в очереди убираются, карточки на экране доживают своё.
- `addons.unregister_notification(id)` — снять тип; `true` — тип был (`"default"` — всегда `false`). `addons.notify_clear()` — убрать с экрана все уведомления и очереди сразу. `addons.notifications()` — список типов `{id, owner, accent, duration, sound, on_click}` для диагностики.
- **Старый движок** без `main_menu.overlay_add`: окно уведомлений идёт на HUD (`get_hud():AddDialogToRender`) — только в игре и под окнами меню; в главном меню `addons.notify` возвращает `false`. Аддон, которому нужна совместимость со старой базой, проверяет `type(addons.notify) == "function"` (пример — `gw_achievements_ui.script` базы, функции `notify_ready` / `notify_unlock`: без `addons.notify` — новость ПДА).

**Верхний слой окон движка: `main_menu.overlay_add`.** Модуль `main_menu` (`ui_export_script.cpp`, класс `CUIScriptOverlay` в `xrGame/MainMenu.h`) даёт скриптам слой окон над всем интерфейсом: он рисуется каждый кадр после уровня с HUD, главного меню и всех их диалогов (ниже только обучающих подсказок и курсора) — одинаково в игре и в меню.

- `main_menu.overlay_add(wnd)` → `true` / `false` — положить окно (`CUIWindow` / `CUIScriptWnd`) в слой поверх уже лежащих там; движок зовёт его `Update` и рисует каждый кадр (кроме кадров экрана загрузки и скриншота сейва). `false` — главного меню ещё нет (старт игры, `on_load` аддонов): окно не в слое, позовите позже. Окно, которое уже в слое, поднимается наверх.
- `main_menu.overlay_remove(wnd)` — убрать окно из слоя. `main_menu.overlay_contains(wnd)` — `true`, если окно в слое.
- Окно принадлежит Lua: **скрипт держит ссылку на окно**, пока оно в слое (иначе сборщик мусора удалит окно). Слой **сбрасывается при перезапуске Lua-состояния** — после него окна нужно добавить снова. Пустой слой ничего не стоит.
- **Мышь.** Нажатие и отпускание кнопок мыши слой получает раньше главного меню и открытых окон (`CUIScriptOverlay::OnMouseAction`, вызов из `UIDialogHolder.cpp`), но нажатие — только когда виден курсор (меню, ПДА, инвентарь; в чистом геймплее клики слою не идут). Окна проверяются сверху вниз: если нажатие попало в видимое и включённое (`Enable(true)`) окно слоя, слой забирает его и отпускание этой кнопки, под окном клик не срабатывает. Мимо окон слоя клик идёт дальше как обычно. Колёсико, движение мыши и клавиатура слою не идут. Чтобы окно не ловило клики, выключите его: `wnd:Enable(false)`.
- Для уведомлений зовите `addons.notify`, а не слой напрямую: слой нужен для своих окон «поверх всего».

### Энциклопедия ПДА

Статьи — `configs\plugins\encyclopedia.ltx` (как добавить — "[Как добавить статью в энциклопедию ПДА?](../howto/pda/#как-добавить-статью-в-энциклопедию-пда)"). Реализация — `dxr_encyclopedia.script`.

```lua
-- Игрок нашёл записку: открыть статью без перехода на неё (новость в ПДА база пришлёт сама)
local function on_note_found()
  local ok, why = addons.encyclopedia_unlock("encyclopedia_characters_my_npc", {select = false})
  if not ok and why == "unknown" then
    -- статьи нет в encyclopedia.ltx: опечатка или патч mod_*.ltx не подключился
    utils.debug("[my_addon] no article encyclopedia_characters_my_npc")
  end
end

-- Кнопка «Подробнее»: открыть ПДА на этой статье
local function show_article()
  addons.encyclopedia_show("encyclopedia_characters_my_npc")
end
```

- `addons.encyclopedia_unlock(section, opts)` → `true` — статья открыта сейчас; `false, причина`: `"unlocked"` — уже открыта, `"unknown"` — нет такой статьи (или `section` не непустая строка — тогда ещё предупреждение), `"all_unlocked"` — закрытых не осталось (проверяется первой: даже для уже открытой), `"no_game"` — нет игры. `opts.silent = true` — без новости в ПДА, `opts.select = false` — вкладка энциклопедии не переходит к статье.
- `addons.encyclopedia_is_unlocked(section)` → `bool` (с инфопоршнем `guide_cheated` открыты все).
- `addons.encyclopedia_show([section])` → `bool`: ПДА на вкладке энциклопедии, статья выбрана (закрытая — с текстом «закрыто»); `false` — как у `pda_open_tab` (нет игры, сценарный режим).
- Список открытых хранится в `xr_statistic.actor_statistic.guide_articles` (сейв); старые сейвы держат его массивом, новые — множеством `{[статья] = true}`, читаются оба.

### Подсказка метки после загрузки

`level.map_set_spot_hint_provider(id, тип, "модуль.функция")` строит подсказку метки функцией при показе, но провайдер в сейв не пишет: после загрузки метка показывает последний построенный текст, пока владелец не поставит провайдер снова (см. "[Метки на карте PDA](../../plugins/api/feedback/#метки-на-карте-pda)"). `addons.map_spot_hint_provider` делает то же и запоминает провайдер в сейве (`m_data.gw_map_spot_providers`, `gw_map_spots.script`): на первом апдейте актора после загрузки база ставит его снова, если метка у объекта ещё есть.

```lua
-- my_stash_marks.script: подсказка тайника с числом предметов, которое меняется
function stash_hint(object_id)
  -- зовётся при наведении на метку, не чаще раза в 400 мс; вернуть id строки или готовый текст
  return strformat(game.translate_string("st_my_stash_hint"), count_items(object_id))
end

local function mark_stash(id)
  -- метку сохраняет движок: у типа treasure есть атрибут store (см. howto\pda.md)
  level.map_add_object_spot_ser(id, "treasure", "st_my_stash")
  -- провайдер переживёт сохранение и загрузку
  addons.map_spot_hint_provider(id, "treasure", "my_stash_marks.stash_hint")
end
```

- → `true` — провайдер поставлен; `false` — нет уровня, движок без экспорта `level.map_set_spot_hint_provider`, неверные аргументы (`id` — число, id объекта; `spot_type` — непустая строка; `fn_name` — строка или `nil`) или у объекта нет метки этого типа. `fn_name = ""` или `nil` — снять провайдер.
- Провайдеры меток, которых больше нет (метку сняли, объект удалён, кончился `ttl`), выбрасываются при сохранении и после загрузки.
- Сама метка сохраняется по правилам движка: тип с атрибутом `store` или метка, поставленная `level.map_add_object_spot_ser`.

### Меню предмета в инвентаре

События `inventory_item_menu_add_property` и `inventory_item_menu_property_clicked` — свои строки в контекстном меню предмета (правый клик в инвентаре, у трупа, в торговле, у механика), по образцу меню метки на карте (`map_spot_menu_*`). Меню собирает `CUIActorMenu::ActivatePropertiesBox` в C++: он зовёт `actor_menu_inventory.property_box_add_properties` (если Lua добавил хоть одну строку, меню показывается и там, где у движка своих строк нет); клик по строке без тега движка (строки из Lua) — `property_box_clicked`. Нужна пересборка xrGame с этой правкой.

```lua
-- Строка «Разобрать» у оружия в инвентаре
local function on_add(menu, item, mode)
  if mode == "inventory" and IsWeapon(item) then
    menu:AddItem(game.translate_string("st_my_disassemble"))
  end
end

local function on_click(menu, item, mode, prop)
  -- prop - текст строки: сравнивать с той же переведённой строкой
  if prop == game.translate_string("st_my_disassemble") then
    my_disassemble(item)
  end
end

function on_game_start()
  RegisterScriptCallback("inventory_item_menu_add_property", on_add)
  RegisterScriptCallback("inventory_item_menu_property_clicked", on_click)
end
```

- `mode` — режим окна: `"inventory"`, `"dead_body"` (обыск, у живого напарника тоже), `"trade"`, `"upgrade"`.
- Для одной секции без правки движка есть ключи секции предмета `use1_functor` … `use4_functor` (текст строки) и `use1_action_functor` … `use4_action_functor` (действие, `true` — использовать предмет) — по четыре на секцию.

#### Пункты меню предмета: addons.register_item_menu

Реестр поверх этих событий (реализация — `gamedata\scripts\gw_item_menu.script`): аддон описывает пункт один раз, база сама добавляет строку, когда условие выполнено, и по клику зовёт действие с предметом, его владельцем и партнёром окна. Сравнивать тексты строк и разбирать режимы окна аддону не нужно. Работает в любом списке окна: свой инвентарь, обе стороны торговли, обыск трупа и ящика, обмен с напарником (режим `"dead_body"`), механик. Нужен движок с этой правкой (пересборка xrGame), без неё меню строки аддонов не зовёт.

| Функция | Что делает | Возвращает |
|---|---|---|
| `addons.register_item_menu(def, opts)` | регистрирует пункт `def` (поля ниже); `opts.owner` — в `on_load` не нужен | `bool` |
| `addons.unregister_item_menu(id)` | снимает пункт | `true`, если пункт был |
| `addons.item_menus()` | список `{id, owner, order, side, modes}` по `order` (диагностика) | массив |
| `addons.item_menu_add(id, text)` | строка в меню, которое строится сейчас: только из обработчика `item_menu_on_build` (плагины, код без функций); вне построения — `false` | `bool` |

Поля `def`:

- `id` — уникальный, с префиксом аддона (`<id аддона>_...`, иначе предупреждение); повтор — отказ, первая регистрация побеждает;
- `text` — id перевода (или готовый текст) либо `function(ctx)` → id / текст для этого предмета; `nil`, `false`, `""` — строки нет;
- `condition` — необязательная `function(ctx)` → `bool`: показывать ли строку (зовётся до `text`);
- `action` — `function(ctx)`, что сделать по клику (обязательно);
- `modes` — необязательно, в каких режимах окна: массив `{"inventory", "trade", "dead_body", "upgrade"}` или множество `{trade = true}`; по умолчанию во всех;
- `side` — необязательно: `"actor"` — только предметы актора, `"partner"` — только предметы партнёра (НПС, торговец, труп, ящик); `nil` — любые;
- `order` — порядок строк аддонов (меньший — выше; по умолчанию 10000). Строки аддонов идут после строк движка.

`ctx` — новая таблица на каждый показ меню и на клик:

| Поле | Что это |
|---|---|
| `item`, `id`, `section` | предмет (`game_object`), его id и секция |
| `mode` | режим окна: `"inventory"`, `"trade"`, `"dead_body"` (обыск трупа и ящика, обмен с напарником), `"upgrade"` |
| `owner`, `owner_id` | в чьём инвентаре предмет (`item:parent()`): актор, НПС, ящик; `nil`, если владельца нет |
| `side` | `"actor"` — предмет актора, `"partner"` — чужой; `nil` без владельца |
| `partner`, `partner_id` | партнёр окна: торговец, механик, НПС или труп, ящик; в своём инвентаре — `nil` |
| `menu` | меню (`CUIPropertiesBox`) — только в `text` и `condition`; в `action` меню уже закрыто, `nil` |

```lua
-- Пункт «Осмотреть» у чужих предметов в окне обмена с напарником.
-- Регистрируем в on_load: реестр живёт, пока живёт Lua-состояние (новая игра или загрузка создают его заново).
function on_load(ctx)
  addons.register_item_menu({
    id = "my_addon_inspect",      -- с префиксом аддона: в логе видно, чей пункт
    modes = {"dead_body"},        -- обмен с напарником и обыск — один режим окна
    side = "partner",             -- только вещи партнёра окна
    -- партнёр окна — напарник игрока, а не труп и не ящик
    condition = function(ctx)
      return ctx.partner ~= nil and addons.companions.is_companion(ctx.partner)
    end,
    text = "st_my_addon_inspect", -- id перевода: база сама переведёт текст и найдёт строку по клику
    -- action получает тот же ctx, что и condition (без menu)
    action = function(ctx)
      local name = addons.tasks.item_name(ctx.section)   -- имя предмета из inv_name его секции
      news_manager.send_tip(db.actor, game.translate_string("st_my_addon_inspected") .. " " .. name, nil, nil, 5000)
    end
  })
end
```

- Текст строки, который зависит от состояния предмета (например «Пометить» / «Снять пометку»), отдаёт функция `text`: она зовётся при каждом показе меню.
- Строка находится по тексту: движок отдаёт Lua только текст выбранной строки. Если у двух строк реестра в одном меню одинаковый текст, вторая пропускается (строка в логе).
- Функции аддона зовутся защищённо: ошибка Lua — строка `! [addon:<id>] ...` в логе, строки нет (или действие не выполнено), меню и окно работают. `addon_reload` снимает пункты аддона, новый `on_load` регистрирует их снова.
- После клика по строке реестра приходит событие `item_menu_on_click(id, item, mode, owner, partner)` — после `action` и после `inventory_item_menu_property_clicked`. Действие может удалить предмет: объект ещё жив до конца кадра, но держать его дальше нельзя.

**Плагины и строки без функций.** Пока меню строится, база шлёт событие `item_menu_on_build(item, mode, owner, partner)` — после строк реестра и перед `inventory_item_menu_add_property`. Обработчик добавляет строку `addons.item_menu_add(id, text)`; клик по ней — то же событие `item_menu_on_click` с этим `id`. Так строки добавляет и нативный плагин: подписка на `item_menu_on_build` и `script_call("addons.item_menu_add", ...)` (пример — "[Строка в меню предмета из плагина](../../plugins/api/script/#строка-в-меню-предмета-из-плагина)"). Вне построения меню `item_menu_add` возвращает `false` и пишет предупреждение.

### Порядок и фильтр списков окна инвентаря: addons.register_inventory_arranger

Аддон может поменять порядок предметов в списках рюкзака окна инвентаря и скрыть часть предметов (сортировка, фильтры, «показать только еду»). **Нужен новый движок** (пересборка xrGame, `CUIActorMenu::ArrangeBagItems`, `UIActorMenuInventory.cpp`); на старом аранжировщики не зовутся, `addons.inventory_reload()` возвращает `false`. Plugin API не менялся.

Перед заполнением списка движок зовёт `actor_menu_inventory.CUIActorMenu_ArrangeItems(ids, list_name, mode)`, а та передаёт список аранжировщикам аддонов (`gw_inventory_arrange.script`). Списки: рюкзак актора (`"actor_bag"`: режимы инвентаря, торговли, обыска и апгрейда) и рюкзак партнёра (`"partner_bag"`: торговец, труп, ящик, напарник; торговля и обыск).

| Функция | Возвращает | Что делает |
|---|---|---|
| `addons.register_inventory_arranger(def, opts)` | `bool` | регистрирует аранжировщик. `opts.owner` — как у остальных реестров. `false` и предупреждение: нет `id`, `arrange` не функция, id занят |
| `addons.unregister_inventory_arranger(id)` | `bool` | снимает аранжировщик |
| `addons.inventory_arrangers()` | массив `{id, owner, order}` | диагностика, по порядку |
| `addons.inventory_reload()` | `bool` | просит движок заново заполнить списки рюкзака открытого окна через несколько кадров (`CUIActorMenu:reload_lists()`); `false` — старый движок или окно закрыто. В режиме апгрейда движок перезаполнение пропускает (при этом вернёт `true`). Если обыскиваемый труп или ящик к этому моменту исчез, окно закрывается |

`def = {id = "<addon>_<name>", order = 10000, arrange = function(ids, ctx) return ids end}`:

- `order` — необязательно, меньше — раньше (по умолчанию 10000). Аранжировщики идут по порядку, каждый получает результат предыдущего;
- `ids` — массив id объектов предметов в порядке движка (сначала по размеру ячейки, затем по секции). **Не меняйте его на месте** — верните новый массив;
- результат — массив id в нужном порядке: id, которого в нём нет, **не показывается** (предмет остаётся в инвентаре, но вес, торговля и «взять всё» движка видят только показанные предметы списка); лишние и повторные id движок пропускает; `nil` — без изменений.

`ctx`:

| Поле | Что это |
|---|---|
| `list` | `"actor_bag"` или `"partner_bag"` |
| `mode` | режим окна: `"inventory"`, `"trade"`, `"upgrade"`, `"dead_body"` |
| `partner` | `game_object` партнёра окна или `nil` |
| `box` | `game_object` ящика (`CInventoryBox`) или `nil` |

Аранжировщики зовутся при каждом заполнении списка (открытие окна, смена режима, смена инвентаря партнёра в торговле) — держите функцию быстрой, не читайте ini в цикле (кэшируйте по секции). Функция зовётся защищённо: ошибка Lua пишется в лог со строкой аддона, результат игнорируется, список остаётся как был. `addon_reload` снимает аранжировщики аддона. Когда фильтр поменялся (например, игрок нажал кнопку) или предметы перенесли из Lua (`transfer_item`, `release`), вызовите `addons.inventory_reload()`: движок перезаполнит списки, сбросит выбранный предмет и закроет меню предмета; предметы текущей сделки в торговле остаются как были.

```lua
-- my_addon.script. Задача: в рюкзаке актора показывать только аптечки, если включён фильтр.
local only_use = false -- включён ли фильтр (меняется кнопкой аддона)

function on_load(ctx)
  addons.register_inventory_arranger({
    id = "my_addon_only_use",   -- с префиксом аддона: в логе видно, чей аранжировщик
    order = 20000,              -- позже базовых (по умолчанию 10000)
    arrange = function(ids, arrange_ctx)
      -- фильтр выключен или это не рюкзак актора: без изменений
      if not only_use or arrange_ctx.list ~= "actor_bag" then
        return nil
      end
      local result = {}
      for _, id in ipairs(ids) do
        local item = level.object_by_id(id)   -- id -> game_object
        -- оставляем только аптечки (секции medkit*), остальные скрываем
        if item and string.find(item:section(), "^medkit") then
          result[#result + 1] = id
        end
      end
      return result
    end
  })
end

-- по кнопке: переключить фильтр и перерисовать списки открытого окна
function toggle_filter()
  only_use = not only_use
  addons.inventory_reload()
end
```

### Меню команд напарникам

Быстрое меню напарников открывается средней кнопкой мыши (`ui_addon_companion_quick_menu.script`, окно `ui_addon_companions_context_menu.xml`). В нём шесть кнопок базы вокруг центра экрана: жди / за мной, скрытно, дистанция, два режима боя, обыск трупов. Выбирать отряд не нужно: команда идёт всем отрядам-напарникам сразу. Меню открывается, только если у игрока есть хоть один отряд-напарник.

Реестр `gw_companion_menu.script` добавляет вокруг кнопок базы кнопки аддонов:

- **отдельные кнопки** (`addons.register_companion_menu`) — сеткой по две: сначала под кнопками базы, потом над ними; до 20 кнопок;
- **столбики** (`addons.register_companion_menu_column`) — вертикальные списки с заголовком: первый справа от кнопок базы, второй слева (больше двух не помещается). Кнопки столбика строит функция `items` на **каждом** открытии меню — для содержимого, которое зависит от игры (базы локации, бойцы, точки). Кнопка с полем `column` встаёт в столбик выше динамических.
Работает без пересборки движка (правка только в Lua и XML базы).

| Функция | Что делает | Возвращает |
|---|---|---|
| `addons.register_companion_menu(def, opts)` | регистрирует отдельную кнопку (поля ниже); `opts.owner` — в `on_load` не нужен | `bool` |
| `addons.register_companion_menu_column(def, opts)` | регистрирует столбик | `bool` |
| `addons.unregister_companion_menu(id)` | снимает кнопку или столбик | `true`, если запись была |
| `addons.companion_menus()` | диагностика: список `{id, kind, owner, order, column}` по `order` (`kind` — `"button"` или `"column"`) | массив |
| `addons.companion_menu_add(id, text, column)` | кнопка в меню, которое строится сейчас. Только из обработчика `companion_menu_on_build` (плагины, код без функций); `column` — id столбика этого меню, `nil` — отдельная кнопка | `bool` |

Поля `def` кнопки:

- `id` — уникальный (один набор id на кнопки и столбики), с префиксом аддона (`<id аддона>_...`, иначе предупреждение). При повторе id регистрация отклоняется: побеждает первая;
- `text` — id перевода (или готовый текст) либо `function(ctx)` → id / текст на это открытие меню. `nil`, `false` или `""` — кнопки нет;
- `condition` — необязательная `function(ctx)` → `bool`: показывать ли кнопку. Зовётся до `text`;
- `action` — `function(ctx)`: что сделать по клику (обязательно). К этому моменту меню уже закрыто;
- `column` — необязательно: id столбика, в который встаёт кнопка. Если столбика в этом меню нет, кнопки тоже нет;
- `order` — порядок (меньший — раньше; по умолчанию 10000).

Поля `def` столбика:

- `id`, `condition`, `order` — как у кнопки. `order` задаёт порядок столбиков: первый встаёт справа, второй слева;
- `title` — необязательный заголовок: id перевода, текст или `function(ctx)`;
- `items` — `function(ctx)` → массив `{text = "st_id" | "готовый текст", id = "строка", data = <любое значение>}`: динамические кнопки этого открытия меню (обязательно). Если список пуст и кнопок с `column` нет, столбик не показывается;
- `action` — `function(ctx, item)`: клик по динамической кнопке, `item` — элемент из `items` вместе с его `data` (обязательно).

`ctx` — одна таблица на открытие меню. Её получают все функции этого открытия и действие по клику:

| Поле | Что это |
|---|---|
| `squads` | массив id отрядов-напарников, которым идут команды меню (всем сразу), по возрастанию |
| `squad`, `squad_id` | отряд, по командиру которого меню базы показывает состояния своих кнопок |
| `members` | массив id бойцов-напарников (без заложников) |
| `actor_pos` | позиция игрока (`vector`, копия) |
| `level_id`, `level_name` | id и имя уровня игрока |
| `look_pos`, `look_vertex` | точка под прицелом (как у «иди в точку» базы: камера + расстояние до цели) и её вершина AI-сетки; `nil`, если прицел ни во что не упирается |
| `look_object` | `game_object` под прицелом (`level.get_target_obj()`) или `nil` |
| `menu` | окно меню — только в `text`, `condition`, `title`, `items`; в `action` меню уже закрыто, `nil` |
| `column`, `item` | только при клике по динамической кнопке столбика: id столбика и элемент |

```lua
-- my_addon_main.script - [lua] entry аддона my_addon.
-- В меню напарников (средняя кнопка мыши): кнопка «Стоять здесь» (весь отряд ждёт в точке под прицелом)
-- и столбик «Ко мне: <имя>» — по кнопке на каждого бойца. Бойцы меняются, поэтому это столбик:
-- его кнопки строятся заново при каждом открытии меню.
-- Регистрируем в on_load: реестр живёт, пока живёт Lua-состояние (новая игра или загрузка создают его заново).

function on_load(ctx)
  -- База без этого API (старая сборка GW): меню без наших кнопок,
  -- остальной аддон работает.
  if not addons.register_companion_menu then
    return
  end

  addons.register_companion_menu({
    -- id с префиксом аддона: так в логе видно, чья кнопка
    id = "my_addon_hold_here",
    -- id перевода: база сама переведёт текст кнопки
    text = "st_my_addon_hold_here",
    -- кнопку показываем, только если прицел во что-то упирается
    -- (иначе точки нет и команда бессмысленна)
    condition = function(ctx)
      return ctx.look_vertex ~= nil
    end,
    action = function(ctx)
      -- ctx.squads - все отряды-напарники: меню командует всеми сразу
      for _, squad_id in ipairs(ctx.squads) do
        local squad = alife_object(squad_id)
        for k in squad:squad_members() do
          local npc = level.object_by_id(k.id)
          if npc and npc:alive() then
            -- как приказ базы «жди», но точка - под прицелом
            npc:give_info_portion("npcx_beh_wait")
            axr_fight_from_cover.set_fight_from_point(npc, ctx.look_vertex)
          end
        end
      end
    end
  })

  addons.register_companion_menu_column({
    id = "my_addon_call",
    title = "st_my_addon_call_title",
    -- items зовётся при каждом открытии меню: список всегда свежий.
    -- Пустой список - столбика нет
    items = function(ctx)
      local items = {}
      for _, id in ipairs(ctx.members) do
        local npc = level.object_by_id(id)
        if npc and npc:alive() then
          items[#items + 1] = {
            -- готовый текст с подстановкой: формат - из строки перевода
            text = string.format(game.translate_string("st_my_addon_call"), npc:character_name()),
            -- data вернётся в action как item.data
            data = id
          }
        end
      end
      return items
    end,
    -- item - элемент из items этого открытия меню
    action = function(ctx, item)
      local npc = level.object_by_id(item.data)
      if npc and npc:alive() then
        axr_companions.set_companion_to_follow_state(npc)
      end
    end
  })
end
```

- Функции аддона зовутся защищённо: ошибка Lua даёт строку `! [addon:<id>] ...` в логе. Кнопки (столбика) нет или действие не выполнено, меню работает дальше. `addon_reload` снимает кнопки аддона, новый `on_load` регистрирует их снова.
- Место ограничено окном 1024×768: до 20 отдельных кнопок, два столбика, по 15 кнопок в столбике. Лишние не показываются (строка в логе с `-logs`). Длинный текст в кнопке не переносится — держите его коротким.
- Команды базы проходят через `axr_companions.set_companion_to_wait_state` / `set_companion_to_follow_state` и `axr_fight_from_cover.set_fight_from_point` по каждому бойцу. Хук на них (`addons.hook_before`) узнаёт о приказе игрока из любого места: меню, клавиш, ПДА, диалога.
- После клика по кнопке аддона приходит событие `companion_menu_on_click(id, column)` — после `action`. `id` — id кнопки; у динамической кнопки столбика это `id` элемента `items` или `"<id столбика>:<номер>"`. `column` — id столбика или `nil`.

**Плагины и кнопки без функций.** Пока меню строится, база шлёт событие `companion_menu_on_build(squad_id, look_pos)` — после кнопок реестра. Обработчик добавляет кнопку `addons.companion_menu_add(id, text, column)`; клик по ней даёт то же `companion_menu_on_click` с этим `id`. Нативный плагин подписывается на `companion_menu_on_build` и зовёт `script_call("addons.companion_menu_add", ...)`. Вне построения меню `companion_menu_add` возвращает `false` и пишет предупреждение.

Пример готового столбика — аддон `gwd_companion_extended`, модуль `gwd_companion_extended_orders.script`: столбик «Захват баз» с кнопкой «Атаковать «<база>»» на каждую вражескую базу локации. После зачистки базы отряды возвращаются к игроку, а базу держит проводник группировки игрока (`addons.squads.spawn_service(smart_id, "explorer", "actor")`, см. "[Напарники, отряды, торговля](#напарники-отряды-торговля)").

## Таймеры и замер времени

### Таймеры аддона: addons.timer

`addons.timer.*` — те же таймеры движка, что `timer_bus` (сейв, игровое время, `timer_list`), но без ручной работы: ключ, событие, его объявление и подписку делает база, а `addon_reload` снимает обработчики и непостоянные таймеры аддона сам. Реализация — `gamedata\scripts\gw_timers.script`.

| Функция | Что делает | Возвращает |
|---|---|---|
| `addons.timer.on(name, fn, opts)` | обработчик таймера `name`: `fn(name, ...)`, `...` — аргументы из `opts.args` у `start`. Тот же `name` снова — замена. Вызывается защищённо | `bool` |
| `addons.timer.start(name, seconds, opts)` | ставит или заменяет таймер через `seconds` секунд | `bool` |
| `addons.timer.stop(name, opts)` | удаляет таймер, обработчик не вызывается | `true`, если таймер был |
| `addons.timer.remaining(name, opts)` | сколько секунд осталось | число или `nil` |
| `addons.timer.list(opts)` | таймеры аддона (как `timer_bus.list("<id>/")`, вместе с поставленными напрямую через `timer_bus`) | массив |

`opts` у `start` (всё необязательно): `period` — повтор через столько секунд (`nil` — разовый), `persistent = true` — таймер сохраняется в сейв (игровое время), `real_time = true` — время уровня вместо игрового, `args = {...}` — до 16 значений для обработчика (типы — как у `timer_bus.start`), `fn` — обработчик (то же, что `on`), `owner` — владелец.

- **Ключ** таймера — `"<id аддона>/<name>"`: `addons.timer.remaining("tick")` аддона `my_addon` и `timer_bus.remaining("my_addon/tick")` — один таймер.
- **Владелец** определяется по порядку: `opts.owner` → аддон, чей `on_load` идёт → аддон модуля, из которого вызвали (модуль в `scripts\` или точка входа) → аддон, у которого единственный обработчик таймера с этим `name`. Не определился — `false` и `WARNING! addons.timer.<функция>(<name>): the owner is not known` в логе. Так бывает при вызове из `require`-модуля в подпапке и при хвостовом вызове `return addons.timer.start(...)` без обработчика `on` (кадра вызывающего на стеке нет) — передайте `opts.owner`.
- **Обработчик ставьте в `on_load`.** Постоянный таймер возвращается из сейва в новом Lua-состоянии раньше, чем идёт игра, и к его срабатыванию обработчик уже должен быть. Срабатывание без обработчика пишет строку отладки и ничего не делает.
- **Сам таймер — только в игре**, как у `timer_bus`: в `on_load` и `on_game_start` `start` вернёт `false`; игровой таймер не ставится и пока грузится сейв (`load_state`). Ставьте его в `actor_on_first_update`.
- **`addon_reload`** снимает обработчики аддона и его непостоянные Lua-таймеры (как при загрузке сейва: новый код ставит их заново). Постоянные остаются: новый `on_load` ставит обработчик, таймер срабатывает в него.

```lua
-- my_addon_main.script - [lua] entry аддона my_addon.
-- Задача: раз в игровой час добавлять жетон, а через сутки после первой
-- встречи с торговцем выдать письмо. Оба таймера переживают сейв.

local function on_hour(name)
  -- name = "hour"; аргументов у этого таймера нет
  my_addon_tokens = (my_addon_tokens or 0) + 1
end

local function on_letter(name, trader_id)
  -- trader_id - то, что передали в args при start
  utils.debug("[addon:my_addon] the letter from %s", tostring(trader_id))
end

local function actor_on_first_update()
  -- таймер вернулся из сейва - не перезапускаем: remaining ~= nil
  if addons.timer.remaining("hour") == nil then
    -- период 3600 игровых секунд, persistent - в сейв.
    -- Вызов из модуля аддона: владелец my_addon определится сам.
    addons.timer.start("hour", 3600, {period = 3600, persistent = true})
  end
end

function on_load(ctx)
  -- обработчики - здесь: таймер из сейва может сработать в первом же кадре
  addons.timer.on("hour", on_hour)
  addons.timer.on("letter", on_letter)
  RegisterScriptCallback("actor_on_first_update", actor_on_first_update)
end

-- вызывается из диалога торговца
function start_letter(trader_id)
  -- аргументы таймера: числа, строки, массивы (id, а не game_object)
  local ok = addons.timer.start("letter", 86400, {persistent = true, args = {trader_id}})
  return ok
end
```

### Замер времени: addons.profile_zone

Сколько стоит свой код (обработчик кадра, обход объектов, пересчёт) — без Tracy и без сборки движка. Для Lua у движка нет зон Tracy и этапов `-npc_cpp_profile` (у плагинов — `profile_zone_*` и `profile_stage`, см. "[Plugin API: консоль и профилирование](../../plugins/api/console/)"), поэтому время меряет класс `profile_timer` движка (микросекунды), без него — `os.clock()`. Реализация — `gamedata\scripts\gw_profile.script`.

| Функция | Что делает | Возвращает |
|---|---|---|
| `addons.profile_zone(name, fn, ...)` | вызывает `fn(...)` и записывает время в зону `name` | то, что вернула `fn` |
| `addons.profile_report([owner])` | счётчики зон (только аддона `owner` или все) по убыванию общего времени | массив `{owner, name, calls, total_ms, max_ms, avg_ms}` |
| `addons.profile_dump([owner])` | то же строками в лог (`utils.debug`: видно с `-logs`) | число зон |
| `addons.profile_reset([owner])` | обнуляет счётчики | — |
| `addons.profile_enable([on])` | включает или выключает замер; без аргумента — узнать | прежнее (или текущее) значение |

- **Когда меряет.** Замер включён, если игра запущена с `-logs`, `-dbg`, `-dbgdev` или `-addon_profile`, либо после `addons.profile_enable(true)`. Выключен — `profile_zone` просто вызывает `fn` (одна проверка флага), поэтому зоны можно оставлять в релизе аддона.
- **Имя зоны** — `"<id аддона>/<зона>"`: часть до `/` — владелец в отчёте. Без `/` владелец определяется по модулю, из которого вызвали, при первом вызове зоны (не определился — `unknown`).
- **Вложенный вызов той же зоны** (рекурсия) входит во внешний: время не считается дважды.
- **Ошибка Lua в `fn`** идёт дальше, как без зоны (её пишет в лог тот, кто поймает); время вызова записывается. Накладные расходы — порядка микросекунды на вызов, поэтому не оборачивайте функции, которые вызываются тысячи раз за кадр, — оборачивайте их вызывающего. Если у движка нет тихого защищённого вызова, зона не меряется (`fn` просто вызывается) и один раз пишется `addons.profile_zone: the engine has no protected_call_quiet, the zones are not measured`.

```lua
-- my_addon_main.script. Задача: понять, во что обходится пересчёт
-- укрытий раз в секунду и сколько из этого - поиск ближайших НПС.

local function nearest_npcs(pos)
  -- ... обход объектов уровня
end

local function rebuild_covers()
  -- вложенная зона другого имени меряется отдельно
  local list = addons.profile_zone("my_addon/nearest", nearest_npcs, db.actor:position())
  -- ... пересчёт по list
end

local function on_timer()
  addons.profile_zone("my_addon/rebuild", rebuild_covers)
end

-- консольный вывод для себя: по клавише аддона
local function dump_profile()
  -- в лог (с -logs): "[addon:my_addon] zone my_addon/rebuild: 120 call(s), total 35.200 ms, avg 0.2933 ms, max 1.100 ms"
  addons.profile_dump("my_addon")
  -- то же таблицей - для своего окна
  for _, row in ipairs(addons.profile_report("my_addon")) do
    -- row.name, row.calls, row.total_ms, row.avg_ms, row.max_ms
  end
  addons.profile_reset("my_addon")   -- следующий замер - с нуля
end
```

Время подписчиков шины и хуков по аддонам (без своих зон) Lua не меряет: это работа движка.

## Сохранение аддона в сейве

`addons.state(id, opts)` — данные аддона в сейве с версией формата и миграцией (реализация — `gamedata\scripts\gw_addon_state.script`). Заменяет свои обработчики `save_state` / `load_state`: база хранит один блок на аддон — `m_data.gw_addon_state[<id>] = { v = <версия формата>, addon_version = <версия аддона из addon.ltx>, data = <таблица аддона> }`.

Что это даёт по сравнению со своим ключом в `m_data`:

- ключ не пересекается с чужим (блок по id аддона);
- у формата есть версия: старый сейв не читается как новый, переход делает `migrate`;
- ошибка в `migrate` не теряет данные: блок остаётся в сейве как был, аддон можно починить;
- блок выключенного или не загрузившегося аддона сейв пишет обратно как есть — включили аддон снова, данные на месте;
- `addon_reload <id>` данные не трогает: они живут в базе, а не в модуле аддона.

```lua
-- my_addon_main.script - [lua] entry аддона my_addon
local st -- объект сохранения: один на всё Lua-состояние

function on_load(ctx)
  st = addons.state(ctx.id, {
    -- версия ФОРМАТА данных (целое >= 1), не версия аддона. Поднимайте,
    -- когда меняете устройство таблицы
    version = 2,
    -- значение для новой игры и для сейва без блока аддона
    default = function()
      return {kills = 0, visited = {}, last_bonus = nil}
    end,
    -- блок сейва другой версии: from - его версия, data - КОПИЯ его
    -- таблицы. Вернуть таблицу нового формата
    migrate = function(from, data, info)
      if from == 1 then
        -- в версии 1 посещённые уровни были строкой "a,b,c"
        local visited = {}
        for level in string.gmatch(data.visited or "", "[^,]+") do
          visited[level] = true
        end
        data.visited = visited
      end
      return data
    end,
    -- после загрузки сейва с блоком аддона (внутри load_state: уровня и
    -- актора ещё нет). info = {from_version, addon_version}
    on_load = function(data, info)
      utils.debug("[addon:my_addon] save data v%s loaded", info.from_version)
    end
  })
end

local function on_kill()
  -- data() брать каждый раз: до load_state это значение по умолчанию,
  -- после - таблица из сейва (другая таблица)
  local data = st:data()
  data.kills = data.kills + 1
  -- время - только через utils.CTime_to_table: CTime сейв не пишет
  data.last_bonus = utils.CTime_to_table(game.get_game_time())
end
```

| Поле `opts` | По умолчанию | Смысл |
|---|---|---|
| `version` | `1` | версия формата, целое `>= 1`; не целое — `1` и предупреждение |
| `default` | `{}` | таблица (копируется) или функция → таблица |
| `migrate(from, data, info)` | — | блок сейва другой версии → таблица нового формата. Без `migrate` блок берётся как есть (если он новее — предупреждение). Ошибка Lua или не таблица — `data()` отдаёт значение по умолчанию, а сейв пишет старый блок без изменений |
| `on_load(data, info)` | — | после загрузки сейва, если в нём был блок аддона |

`id` — id аддона; `nil` в `on_load` — аддон, чей `on_load` идёт (вне его — предупреждение и `nil`). Повторный вызов с тем же id возвращает тот же объект (после `addon_reload` — с теми же данными), переданные `opts` обновляются.

| Метод | Что делает |
|---|---|
| `st:data()` | таблица данных |
| `st:replace(t)` | заменить таблицу целиком → `bool` |
| `st:reset()` | снова значение по умолчанию → таблица |
| `st:version()` | версия формата из `opts` |
| `st:from_version()` | версия блока в загруженном сейве; `nil` — блока не было или сейв не загружался (новая игра) |
| `st:is_loaded()` | данные пришли из сейва |
| `st:id()` | id аддона |

Хранить можно то, что пишет `marshal`: таблицы, строки, числа, `bool`. Объекты — по id, `CTime` — через `utils.CTime_to_table` / `utils.CTime_from_table`. Значение, которое сейв не пишет, отбрасывается с ошибкой в логе (как у любого `save_state`). Подробнее о сейвах — "[Сейвы](../saves/)".

## Межаддонный API и список аддонов

Реализация — `gamedata\scripts\gw_addon_info.script`.

### Экспорт и импорт

Аддон-библиотека публикует таблицу функций, другой аддон получает её по имени. `addons.import` возвращает `nil`, если экспорта нет, — так делается **необязательная зависимость**: аддон работает и без библиотеки, а при её наличии расширяется.

```lua
-- my_tokens_main.script - аддон-библиотека my_tokens
local balance = {}

function on_load(ctx)
  -- name = nil - имя экспорта = id аддона ("my_tokens"). Владелец - аддон,
  -- чей on_load идёт; вне on_load нужен opts.owner
  addons.export(nil, {
    get = function(who) return balance[who] or 0 end,
    add = function(who, n) balance[who] = (balance[who] or 0) + n end
  }, {version = "1.0"}) -- version - строка версии API экспорта, для импортёров
end
```

```lua
-- my_shop_main.script - аддон my_shop; в addon.ltx: load_after = my_tokens
-- (при наличии my_tokens его on_load идёт раньше - экспорт уже есть)
local tokens -- прокси экспорта или nil

function on_load(ctx)
  tokens = addons.import("my_tokens")
  if not tokens then
    utils.debug("[addon:my_shop] my_tokens is not installed: tokens are off")
  end
end

local function on_trade_deal(...)
  if tokens then
    tokens.add("actor", 1)
  end
end
```

- `addons.export(name, tbl, opts)` → `true | false`. `opts = {owner, version}`. Одно имя — один владелец: повторный экспорт тем же владельцем заменяет таблицу (`addon_reload`), другим — отказ с предупреждением, где названы оба. Без владельца (вне `on_load` без `opts.owner`) — отказ.
- `addons.import(name, opts)` → прокси или `nil`. Прокси читает поля **текущей** таблицы экспорта при каждом обращении: после `addon_reload` библиотеки функции уже новые, ссылку на прокси можно хранить. Писать в прокси нельзя (предупреждение), перебрать через `pairs` нельзя (Lua 5.1). `opts.raw = true` — сама таблица (снимок: после `addon_reload` владельца останется старой).
- `addons.exports()` → `{ {name, owner, version}, ... }` по имени.
- Порядок: `on_load` аддонов идёт в порядке зависимостей (`depends`, `load_after`), поэтому импорт в `on_load` видит экспорт только тех, кто загружен раньше. Для необязательной зависимости пишите `load_after = <id>` в `addon.ltx` (при наличии она грузится раньше), для обязательной — `depends`. Без них импортируйте позже: в `on_game_start` или в колбэке.
- Экспорт снимается при `addon_reload` владельца (новый `on_load` публикует снова) и при ошибке его `on_load`: прокси у импортёров пустеют (поля — `nil`), пока экспорт не появится снова.
- Ключа `optional` в `addon.ltx` пока нет (это поведение загрузчика, решение за разработчиком). `[addon] conflicts` движок не выполняет: оба аддона пары загружаются, пару показывают лог, `addon_list` и `addons_report.json`, решает лаунчер (см. "[Несовместимые аддоны: conflicts](../../plugins/manifest/#несовместимые-аддоны-conflicts)").

### Список аддонов и версия API

```lua
-- Все аддоны и что с ними в этой игре. complete = false - движок не отдаёт
-- полный список (нет addon_lua.addons): тогда в списке только аддоны
-- с Lua-частью ([lua] entry), без контентных
local list, complete = addons.list()
for _, a in ipairs(list) do
  -- a.state - "active" | "failed" | "skipped" | "disabled" | "discovered"
  -- (без полного списка: "active" или "inactive"); a.lua - состояние
  -- Lua-части: "loaded" | "failed" | "pending" | "inactive" | nil (её нет)
  utils.debug("[addon:my_inspector] %s %s %s lua=%s plugin=%s",
    a.id, tostring(a.version), tostring(a.state), tostring(a.lua),
    tostring(a.plugin_api))
end

local lib = addons.get("my_tokens") -- элемент списка или nil
local api = addons.api_version()    -- "0.1.0" или nil (движок старше)
```

| Поле элемента | Смысл |
|---|---|
| `id`, `version`, `type` | из `addon.ltx` (`version`, `type` без полного списка — только у активных Lua-частей) |
| `state`, `reason` | состояние аддона, как у консольной `addon_list`, и причина (полный список) |
| `lua`, `lua_reason` | Lua-часть: `loaded`, `failed` (с причиной), `pending`, `inactive`; `nil` — Lua-части нет |
| `entry`, `path` | модуль `[lua] entry`; папка аддона |
| `plugin`, `plugin_state` | файл плагина и его состояние (полный список) |
| `plugin_api` | версия Plugin API, с которой собран плагин (`plugins.version`), или `nil` |
| `depends`, `load_after` | id зависимостей (полный список; иначе пустые массивы) |
| `exports` | имена экспортов аддона (`addons.export`) |

Полный список и `api_version` дают функции движка `addon_lua.addons()` и `addon_lua.api_version()`; на сборке без них список содержит только аддоны с Lua-частью, а `api_version` — `nil`.

## Отношения группировок

Движок **не сохраняет** таблицу отношений группировок: она строится из конфигов при применении контента и живёт до следующего применения, загрузка сейва её не трогает. Аддон, который сам зовёт `relation_registry.set_community_relation`, теряет изменение после загрузки и переносит его в другой сейв той же сессии. `addons.relations` (`gamedata\scripts\gw_relations.script`) пишет изменения аддонов в сейв (`m_data.gw_relations`) и ставит их снова после загрузки.

```lua
-- Перемирие Долга и Свободы на время события аддона: оба направления и
-- группировки игрока (actor_dolg, actor_freedom) - как делает база
local ok, why = addons.relations.set("dolg", "freedom", 0, {owner = "my_truce"})
-- ok = false: why = "unknown_community" (нет такой группировки в
-- game_relations.ltx) или "bad_value"

-- Только одно направление и без группировок игрока
addons.relations.set("bandit", "stalker", -3000,
  {both = false, actor = false, owner = "my_truce"})

-- Сдвинуть на delta от текущего
addons.relations.change("dolg", "freedom", -500, {owner = "my_truce"})

-- Конец перемирия: значение из конфигов, запись аддона снята
addons.relations.reset("dolg", "freedom")

-- Текущее отношение (одно направление) или nil
local v = addons.relations.get("dolg", "freedom")
-- Записи аддона: { {from, to, value, owner}, ... }
local mine = addons.relations.list("my_truce")
```

- `opts = {both = true, actor = true, owner}` (у `set`, `change`, `reset`): по умолчанию меняются оба направления и пары с группировками игрока `actor_<from>` / `actor_<to>` (если они есть в `game_relations.ltx`), как в `game_relations.change_relation_with_save`. `owner` — аддон-автор записи (по умолчанию аддон, чей `on_load` идёт, иначе `unknown`). Значение — число (округляется до целого): враг `<= -1000`, друг `>= 1000`.
- Неизвестную группировку движок не прощает (ассерт), поэтому `addons.relations` проверяет имя по `game_relations.ltx` и отказывает с `"unknown_community"` (`set` и `change` ещё пишут предупреждение в лог).
- Записи ставятся снова на первом апдейте актора после загрузки (`actor_on_first_update`) — после того, как база восстановила свои пары (`on_game_load`). До этого момента действуют значения базы.
- Последнее изменение побеждает: если пару с записью аддона потом меняет кто-то другой (база, другой аддон напрямую, плагин), запись снимается по событию движка `relation_on_changed` — дальше пару сохраняет тот, кто её поменял. На движке без `relation_on_changed` запись живёт до `reset` или нового `set`.
- `reset_relations_to_default` (новая игра, консоль) снимает все записи.
- Вне партии (главное меню) `set` просто меняет таблицу, в сейв ничего не пишется.
- Плагин хранит свои изменения сам (`save_write`) и ставит их на `actor_on_spawn`: "[Plugin API: персонаж](../../plugins/api/character/)".

## Напарники, отряды, торговля

Стабильные обёртки над внутренними модулями базы (`axr_companions`, `utils`, `actor_menu`): внутренние функции могут переименоваться, эти — нет. Отряд в аргументах — серверный объект отряда или его id; объект — `game_object`, серверный объект или id.

```lua
-- Нанять отряд-напарник секции на смарте и отпустить позже
local squad = addons.companions.create_squad("stalker_sim_squad_advanced",
  "esc_smart_terrain_2_12")
if squad then
  -- ... отряд идёт за игроком
  addons.companions.dismiss_squad(squad.id) -- назад в симуляцию
end

-- Кто идёт за игроком
for _, id in ipairs(addons.companions.list()) do
  utils.debug("[addon:my_addon] companion %s", id)
end

-- Отряд лидера своей группировки держит смарт
local guard = addons.squads.list("actor", "leader")[1]
if guard then
  addons.squads.send_to_smart(guard, "esc_smart_terrain_2_12")
end
```

| Функция | Возвращает |
|---|---|
| `addons.companions.squads()` | id отрядов-напарников (с отрядами заданий), по возрастанию |
| `addons.companions.list()`, `count()` | id бойцов-напарников (без заложников); их число |
| `addons.companions.is_companion(obj)` | `bool`: боец отряда-напарника |
| `addons.companions.create_squad(section, smart_name)` | новый отряд идёт за игроком → серверный объект \| `nil` (`utils.create_companion_squad`) |
| `addons.companions.add_squad(squad)`, `dismiss_squad(squad)` | `bool`: существующий отряд идёт за игроком / отпущен в симуляцию |
| `addons.squads.get(squad)` | серверный объект отряда \| `nil` |
| `addons.squads.of_object(obj)` | id отряда бойца \| `nil` |
| `addons.squads.role(squad)` | `"leader"`, `"trader"`, `"medic"`, `"mechanic"`, `"barmen"`, `"unik"`, `"explorer"` ... \| `nil` |
| `addons.squads.list(faction, role, level_id)` | id отрядов группировки (`"actor"` — группировка игрока) с бойцами; `role`, `level_id` — фильтры |
| `addons.squads.nearest(faction, role, level_id)` | ближайший к игроку отряд на уровне (по умолчанию — уровень игрока) \| `nil` |
| `addons.squads.service(smart_id, role, faction)` | отряд роли на смарте → id \| `nil, packed` (`true` — только упакованный с гарнизоном) |
| `addons.squads.spawn_service(smart_id, slot, faction)` | новый служебный отряд слота (`"explorer"` — проводник, `"trader"`, `"mechanic"`, `"barmen"`, `"medik"`, `"unik"`) группировки (`"actor"` — игрока) на смарте: секция `<группировка>_sim_squad_<слот>`, событие `smart_terrain_on_service_squad`. Отряд стоит на смарте, `check_owner` засчитывает его в захвате, упаковка гарнизона и сейв его держат. Если живой или упакованный отряд этой роли и группировки уже есть — `nil, "exists"`. Возвращает id \| `nil, причина` (`"no smart"`, `"bad slot"`, `"no section"`, `"exists"`, `"not created"` — нет свободных id). Реализация — `utils.spawn_smart_service_squad` |
| `addons.squads.send_to_smart(squad, smart)` | `bool`: идёт на смарт (объект или имя) и держится там; `smart = nil` — назад в симуляцию |
| `addons.squads.send_to_actor(squad)` | `bool`: преследует игрока |
| `addons.squads.spawn_attack(from_id, faction, target_id, opts)` | атака смарта, как атаки игры → id \| `nil, причина` (`utils.spawn_attack_squad`) |
| `addons.trade.partner()` | партнёр открытого окна торговли \| `nil` (как `addons.trade_partner`) |
| `addons.trade.role(npc)` | `"trader"`, `"medic"`, `"barmen"`, `"mechanic"` \| `nil` |
| `addons.trade.hire(smart_id, opts)`, `hire_cost(role)` | нанять торговца (`opts.role = "mechanic"` — механика) → `true \| false, причина`; цена найма |

### Резисты напарников к урону

Бойцы отряда-напарника (то же правило, что у `addons.companions.is_companion`: купленный, нанятый, данный заданием отряд, сопровождаемый заложник) получают меньше урона от выбранных типов хита. По умолчанию в базе пули (`fire_wound`) и взрывы (`explosion`) — резист `0.9` (урон ×0.1). Отряд проверяется в момент хита: уволенный или отпущенный в симуляцию напарник сразу снова получает полный урон, после загрузки сейва резисты действуют без отдельного сохранения. Пересборка движка не нужна.

Значения — в секции `[hit_resist]` файла `configs\ai_tweaks\axr_companions.ltx`, читаются при старте игры. Ключ — имя типа хита Lua `hit.*`, значение — доля, на которую урон уменьшается:

```ini
[hit_resist]
; <тип хита> = <резист>: 0.3 - урон x0.7. Ключа нет или 0 - урон как у обычного НПС
fire_wound = 0.9   ; пули, осколки гранат (значение базы)
explosion  = 0.9   ; взрывная волна (значение базы)
strike     = 0.2   ; пример: удары (приклад, мутанты) x0.8
```

- Типы: `fire_wound`, `explosion`, `strike`, `wound`, `burn`, `shock`, `chemical_burn`, `radiation`, `telepatic`, `light_burn`, `physic_strike`. Неизвестное имя или не число — предупреждение `WARNING! axr_companions: [hit_resist] <ключ> = <значение> - an unknown hit type or not a number, skipped` в логе, ключ пропускается.
- `1` (и всё, что больше, — ограничивается `1`) — хиты этого типа по напарникам **отменяются целиком**: ни урона, ни импульса, ни колбэков хита (сила `0` отменяет хит, см. "[npc_on_before_hit](../../plugins/api/character/#npc_on_before_hit-и-monster_on_before_hit)"). Отрицательное значение — уязвимость: `-0.5` — урон ×1.5.
- Нет ни одного резиста в секции — база не подписывается на `npc_on_before_hit`.
- Аддон меняет значения DLTX-патчем этого файла (`mod_axr_companions_*.ltx` рядом с ним, `![hit_resist]`).

**Как считается.** Подписчик `npc_on_before_hit` в `axr_companions.script` умножает текущую силу хита (`flags.ret_value`) на `1 - резист`. Сила приходит сырой — до иммунитета ранга, брони костей и иммунитетов секции НПС, которые её дальше умножают, поэтому итоговый урон тоже умножается на `1 - резист`. Исключения движка не меняются: добивание раненого (`wounded`) — сила `1000`; при броне костей по схеме ЗП (`hit_fraction`, не `hit_fraction_npc`) слабый хит может упереться в нижний предел брони.

**Порядок с вашими обработчиками.** Подписка базы — с приоритетом `-100` (`event_bus.subscribe(..., {priority = -100})`): после Lua-обработчиков с приоритетом по умолчанию `0`. Обработчик аддона с приоритетом `0` видит силу **до** резиста; резист умножает то, что он оставил (множитель аддона и резист перемножаются); отмена хита (`flags.ret_value = false`, как у неуязвимого торговца декором) остаётся отменой. Нужна итоговая сила с резистом — подписывайтесь с приоритетом ниже `-100`. Нативные плагины вызываются после всех Lua-подписчиков и видят силу уже с резистом. Таблица множителей — `axr_companions.hit_power_factor` (`[число hit.*] = множитель`), проверка напарника — `addons.companions.is_companion(obj)`.

### Смена модели НПС: npc:set_visual

`npc:set_visual(visual)` меняет модель живого онлайн-сталкера (торговцы тоже сталкеры) прямо в игре: в бою, с оружием в руках, в укрытии, раненого. Движок пересобирает всё, что держал от старой модели: анимации и колбэки костей, кости оружия, ног, звуков и партиклов, коэффициенты урона по костям, иммунитеты и броню костей, IK, анимации смерти и хитов. Модель сразу записывается в серверный объект: она переживает сохранение и загрузку, уход в офлайн и обратно. Нужна пересборка xrGame с этой правкой.

```lua
-- Переодеть напарника: модель НПС берётся из секции надетого костюма (ключ npc_visual).
-- outfit_section - секция костюма; nil - костюм сняли.
-- default_visual - модель НПС до переодевания: аддон запоминает её сам
-- (npc:get_visual_name() перед первой сменой) и хранит в своём сейве - движок её не помнит.
local function apply_outfit_visual(npc, outfit_section, default_visual)
  -- модель меняется только у живого сталкера и актора: труп держит кости в рэгдолле
  if not (npc and npc:alive()) then
    return false
  end

  -- utils.get_outfit_npc_visual читает npc_visual секции (с наследованием) и отдаёт путь без ".ogf"
  -- в нижнем регистре, как его хранит серверный объект. nil - у костюма нет модели НПС
  -- (радиационные костюмы и т.п.): оставляем «родную»
  local visual = outfit_section and utils.get_outfit_npc_visual(outfit_section) or default_visual
  if not visual then
    return false
  end

  -- та же модель - пересобирать незачем
  if npc:get_visual_name() == visual then
    return true
  end

  -- true: модель сменится сразу или в конце кадра (при вызове из обработчика шины, таймера,
  -- actor_on_frame get_visual_name до конца кадра ещё отдаёт старое имя).
  -- false: отказ, причина в логе строкой "! [visual] ...": не сталкер и не актор, мёртвый НПС,
  -- нет файла модели, у модели нет костей или анимаций сталкера (движок вернул прежнюю модель)
  local ok = npc:set_visual(visual)
  if not ok then
    utils.debug("[addon:my_addon] %s: model %s refused", npc:name(), visual)
  end
  return ok
end
```

- **Имя модели** — путь внутри `meshes`: `"actors\\stalker_dolg\\stalker_dolg_2"`. `.ogf` в конце, прямые слеши и регистр не важны: движок приводит имя к виду серверного объекта (без `.ogf`, нижний регистр, `\`). Нет файла `meshes\<имя>.ogf` — `false`.
- **Кто меняется.** Живой онлайн-сталкер — полностью. Актор — тем же путём, что при смене костюма; костюм со своей моделью актора (`actor_visual`) вернёт **свою** модель при надевании, снятии и загрузке. Монстры, трупы, физобъекты — `false`. Офлайн-объекта в Lua нет: его модель меняют в серверном объекте (`stpk_utils`, как `xr_effects.update_visual`) или функцией плагина `object_set_visual` (она меняет и живого онлайн-сталкера).
- **Подобранный костюм у обычных НПС (база).** `xr_gather_items.script` сам зовёт `set_visual`, когда НПС симуляции поднял костюм с земли или взял с трупа: модель `utils.get_outfit_npc_visual(секция)`, не чаще раза в 5 с. Пропускаются квестовые и именные НПС (story_id; профиль не вида `sim_default_<группировка>_<цифра>`; отряды торговцев, лидеров, уников), напарники игрока, НПС с `npc:equipment_editable()` и с моделью от `xr_motivator` (`set_visual` секции, `m_data.visual`): модель напарника по слоту костюма меняет аддон, база ему не мешает. В лог с `-dbg`: `xr_gather_items: <имя> (<id>) picked up|looted outfit <секция>, model <модель>: true`.
- **Модель должна подходить сталкеру**: кости из секции НПС (`bone_head`, `bone_shoulder`, `bone_spin`, `weapon_bone0..2`) и анимации сталкера. Иначе движок пишет `! [visual] stalker [...]: the model [...] has not the bones or the animations of a stalker, [...] is put back`, возвращает прежнюю модель и `set_visual` отвечает `false` (вызов в конце кадра ответил `true` — смотрите лог). Модели из `npc_visual` костюмов игры подходят.
- **Что начинается заново.** Текущая анимация стартует с начала на новой модели. Анимация с перемещением корня (вход в укрытие, падение раненого) тоже, поэтому НПС может сместиться к её начальной точке. Партиклы на костях (кровь, горение) гаснут. Скриптовые анимации из очереди (`add_animation`, state manager) сохраняются, если у новой модели те же наборы анимаций; иначе очередь сбрасывается (`! [visual] ... queued script animations dropped`), state manager поставит их снова.
- **Броня меняется вместе с моделью**: иммунитеты и броня костей заданы моделью (`immunities_sect` и `bone_protection` в её user data), поэтому НПС в экзоскелете держит пули лучше. Иммунитеты редактора фракций (по группировке и рангу) накладываются заново. Резисты напарников (`[hit_resist]`) от модели не зависят.
- **`set_visual_name`** (старый метод) у живого сталкера тоже пересобирает кости и анимации, но меняет только онлайн-объект: в сейв модель не попадёт. Для сохраняемой смены берите `set_visual`.
- **Перезапись при спавне.** `m_data.visual` НПС в `alife_storage_manager` или `set_visual` его секции (`xr_motivator.script`, `net_spawn`) перекрывают модель при каждом выходе в онлайн.

**Карта «костюм → модель НПС».** Модель НПС для костюма лежит в самой секции костюма — ключ `npc_visual` в `configs\misc\outfit\*.ltx` (с учётом наследования он есть почти у всех костюмов с `actor_visual`; костюмы `faction_N` наследуют его от костюмов одиночек). `utils.get_outfit_npc_visual(section)` читает `npc_visual`, а если его нет — `actor_visual`: модель актора от третьего лица — та же модель сталкера с анимациями НПС (у 270 из 281 костюма с обоими ключами они совпадают). Свой костюм аддона получает модель НПС ключом `npc_visual` в своей секции (DLTX-патч чужой секции — `![секция]`).

```ini
; Свой костюм аддона: модель для НПС отдельно от модели актора
[my_addon_outfit]:stalker_outfit
actor_visual = actors\stalker_neutral\stalker_neutral_2
npc_visual   = actors\stalker_neutral\stalker_neutral_2_mask  ; .ogf можно не писать
```

### Снаряжение напарника в окне обмена

Окно обмена с живым НПС (режим 4 «dead_body», `npc:use(db.actor)`) умеет показывать в слотах и на поясе **вещи НПС**, а не игрока: игрок переодевает напарника, меняет ему оружие, вешает на пояс артефакты. По умолчанию окно не меняется — режим включает аддон или база. Нужна пересборка xrGame с этой правкой.

Два независимых переключателя:

| Функция | Что делает |
|---|---|
| `ActorMenu.set_partner_equipment(id)` | режим окна «снаряжение напарника» для ближайшего открытия обмена с этим живым сталкером (вызывать прямо перед `npc:use(db.actor)`; запрос живёт 3 с и снимается при закрытии окна). `id < 0` — снять запрос |
| `ActorMenu.is_partner_equipment()` | `bool`: окно открыто в этом режиме сейчас |
| `npc:set_equipment_editable(bool)` | НПС принимает в слоты костюм и ПДА (обычно движок их НПС не даёт), у него работает пояс (ширина — `artefact_count` его костюма, как у игрока), сохранённая раскладка (костюм в слоте, пояс, оружие по слотам) восстанавливается после загрузки. Подобранную броню и вещи пояса НПС **сам не надевает** — только игрок. `false` — вещи с пояса уходят в рюкзак. Только в рантайме: ставьте заново в `npc_on_net_spawn`. Не для актора (ошибка в логе) |
| `npc:equipment_editable()` | `bool`: флаг стоит |

Режим окна работает и без флага НПС, но тогда слот костюма, ПДА и пояс вещей не примут; оружие, нож, бинокль, гранаты, болт, детектор, шлем — принимают.

```lua
-- Фраза диалога «Давай переложим вещи»: обмен, где слоты окна - снаряжение напарника
function open_equipment_exchange(a, b)
  -- a / b - участники диалога, один из них актор
  local npc = (a:id() == db.actor:id()) and b or a

  -- Флаг не сохраняется: аддон держит список своих напарников в сейве и ставит флаг заново
  -- при каждом выходе НПС в онлайн (обработчик ниже)
  npc:set_equipment_editable(true)

  -- Закрываем окно диалога, иначе use() откроет обмен поверх разговора
  local hud = get_hud()
  if hud then
    hud:HideActorMenu()
  end

  -- Запрос режима на ближайшее открытие окна с этим НПС, сразу открываем обмен
  ActorMenu.set_partner_equipment(npc:id())
  npc:use(db.actor)
end

-- npc_on_net_spawn приходит раньше, чем вещи НПС раскладываются по слотам:
-- костюм вернётся в слот, а артефакты на пояс
RegisterScriptCallback("npc_on_net_spawn", function(npc, se_obj)
  if addons.companions.is_companion(npc) then
    npc:set_equipment_editable(true)
  end
end)
```

**Что видит игрок.** Слоты и пояс в центре окна — НПС; рюкзак игрока справа, рюкзак НПС слева (только рюкзак: снаряжение НПС в слотах там не дублируется; фильтр `CInventory_ItemAvailableToTrade` базы и аддонов работает как раньше). Быстрые слоты игрока скрыты, на их месте подпись «Снаряжение напарника» (строка `st_partner_equipment_caption`, узел `partner_equipment_caption` в `actor_menu.xml` / `actor_menu_16.xml`). Вещи в слотах игрока в окне не видны — сначала снять их в инвентаре.

- Вещь игрока или из рюкзака НПС — в слот / на пояс НПС перетаскиванием (у вещей рюкзака НПС есть и пункт меню «Надеть»). Занятый слот освобождается: **прежняя вещь уходит в рюкзак НПС**. Костюм без шлема снимает шлем, смена костюма снимает пояс — тоже в рюкзак НПС.
- Из слота / с пояса НПС — двойной клик или перетаскивание налево (в рюкзак НПС), направо (игроку).
- НПС берёт вещь игрока, только если унесёт её: иначе отказ с сообщением `st_partner_equipment_overweight`. Квестовые вещи игрока НПС не отдаются.
- Защита костюма в слоте работает сама (движок, как у шлема). Свойства артефактов и бронепластин на поясе НПС движок **не применяет** — это решает аддон. Так делает `gwd_companion_extended`: подписка на `npc_on_before_hit` с приоритетом `-50` (после обработчиков с приоритетом `0`, до резистов напарников базы `-100`) вычитает из силы хита защиту предметов пояса этого типа (`hit_absorbation_sect`, как `CActor::HitArtefactsOnBelt` у игрока) и изнашивает пластины.
- Выбор оружия: НПС с флагом `set_equipment_editable` воюет лучшим оружием из слотов 2 и 3 и не меняет его на «лучшее» из рюкзака. Оружие слотов 2 / 3 он использует всегда, даже без патронов в инвентаре: НПС игры стреляют без патронов (`CWeapon::unlimited_ammo`: перезарядка живого сталкера наполняет магазин без коробок). Оружие из рюкзака берётся, только если в слотах 2 / 3 оружия нет или его патроны не могут быть бесконечными (`can_be_unlimited = false`), и только в свободный слот; из слотов 2 / 3 ИИ ничего в рюкзак не убирает. НПС без флага выбирает из всего инвентаря, как раньше.

**События** (декларации — `axr_main.script`, полный список — "[События шины](../../plugins/api/events_list/)"):

| Событие | Аргументы | Когда |
|---|---|---|
| `actor_menu_partner_equipment_before_move` | `npc, item, to_npc, place, slot, flags` | перед каждым переносом с участием НПС; `place` — `"slot"`, `"belt"`, `"ruck"` (куда), `slot` — номер слота движка (как `npc:item_in_slot`) или `0`; `to_npc = false` — вещь уходит игроку. `flags.ret_value = false` — вещь остаётся на месте |
| `actor_menu_partner_equipment_changed` | `npc, place, slot, item, old_id` | окно увидело, что слот или пояс НПС изменился (переложил игрок или сам НПС взял другое оружие); по событию на слот и на каждую вещь пояса. `item` — вещь там теперь (`nil` — пусто), `old_id` — id прежней (`nil` — была пусто) |

```lua
-- Аддон не даёт отдавать напарнику квестовые предметы своих заданий и забирать у него
-- непередаваемое (поле секции can_trade = false)
RegisterScriptCallback("actor_menu_partner_equipment_before_move", function(npc, item, to_npc, place, slot, flags)
  local sec = item:section()
  -- Отдать НПС предмет задания нельзя: задание ждёт его у игрока
  if to_npc and system_ini():r_bool_ex(sec, "gw_task_item", false) then
    flags.ret_value = false
    return
  end
  -- Забрать у НПС вещь, которую игра считает непередаваемой, тоже нельзя
  if not to_npc and system_ini():r_bool_ex(sec, "can_trade", true) == false then
    flags.ret_value = false
  end
end)

-- Сменили костюм напарника - сменить модель (слот 7 - костюм; npc:set_visual - раздел выше)
RegisterScriptCallback("actor_menu_partner_equipment_changed", function(npc, place, slot, item, old_id)
  if place ~= "slot" or slot ~= 7 then
    return
  end
  -- item - надетый костюм или nil (костюм сняли): модель по секции костюма или «родная»
  -- (my_addon_default_visual - функция аддона, она хранит исходную модель НПС в сейве аддона)
  local visual = item and utils.get_outfit_npc_visual(item:section()) or my_addon_default_visual(npc)
  if visual and npc:get_visual_name() ~= visual then
    npc:set_visual(visual)
  end
end)
```

- `actor_menu_partner_equipment_changed` приходит только пока окно открыто. Костюм, надетый не через окно (скриптом), события не даёт — проверяйте `npc:item_in_slot(7)` сами (например, в `npc_on_net_spawn`).
- Плагин отменяет перенос результатом события (`GwpEvent::result`, `false`), как другие события с результатом.

## Диалоги аддонов

Аддон может добавить свою ветку диалога **любому НПС** без своего XML и `<dialog override="add">`. База держит пул из 16 пустых диалогов-слотов (`gw_addon_dialog_1` … `gw_addon_dialog_16`, `configs\gameplay\dialogs.xml`, все перечислены в инфопоршне `global_dialogs`). Зарегистрированный диалог занимает свободный слот; слот вызывает функции аддона. Реализация — `gamedata\scripts\gw_dialogs.script`, фасад — `addons.script`.

| Функция | Возвращает | Что делает |
|---|---|---|
| `addons.register_dialog(def, opts)` | `bool` | регистрирует диалог. `opts.owner` — как у остальных реестров. `false` и предупреждение в логе: нет `id`, `precondition` или `build` не функции, id занят (побеждает первая регистрация), нет подходящего слота |
| `addons.unregister_dialog(id)` | `bool` | снимает диалог (`true` — он был) |
| `addons.addon_dialogs()` | массив `{id, owner, slot, built}` | диагностика: все живые регистрации по слотам; `built = true` — дерево слота построено именно для этого диалога |

Поля `def`:

| Поле | Смысл |
|---|---|
| `id` | уникальный id с префиксом владельца `<id аддона>_` (иначе предупреждение) |
| `precondition` | `function(npc, actor) -> bool`, обязательное: показывать ли диалог этому НПС. Ошибка в функции — «диалога нет» |
| `build` | `function(dialog, base_id)`, обязательное: добавляет фразы через `dialog_manager.add_dialog` / `add_script_dialog`. `base_id` всегда `0`: id фраз у каждого слота свои, пересекаться не с чем |

```lua
-- my_addon_main.script. Задача: у друзей игрока появляется пункт диалога «Как дела?».
function on_load()
  local ok = addons.register_dialog({
    -- id начинается с id аддона, иначе предупреждение в логе
    id = "my_addon_howdy",
    -- показывать только друзьям игрока; npc - собеседник, actor - игрок
    precondition = function(npc, actor)
      return npc:relation(actor) == game_object.friend
    end,
    -- движок вызывает build один раз за запуск игры, когда диалог открыли впервые
    build = function(dialog, base_id)
      -- корневая фраза: родитель "" (пусто), свой номер base_id (0); текст - id строки локализации
      dialog_manager.add_dialog("", base_id, "my_addon_howdy_q")
      -- ответ: родитель 0, номер 1; условие и действие - ИМЕНА ГЛОБАЛЬНЫХ функций "модуль.функция"
      dialog_manager.add_dialog(base_id, base_id + 1, "my_addon_howdy_a", "my_addon_main.can_chat",
        "my_addon_main.on_chat")
    end
  }, { owner = "my_addon" })
  -- false - отказ; причина в логе: addons.register_dialog: ... is refused: ...
  utils.debug("[addon:my_addon] dialog registered: %s", tostring(ok))
end

-- Условие и действие фразы - обычные функции скрипта; движок находит их по строке "my_addon_main.can_chat"
function can_chat(first, second) return true end
function on_chat(first, second) end
```

Ограничения (из-за движка и пула слотов):

- **Пул — 16 слотов на все аддоны вместе.** Нет подходящего слота (все заняты или уже построены под другие диалоги до перезапуска игры) — `false` и предупреждение.
- **`build` выполняется один раз за запуск игры (exe).** При первом разговоре движок строит **все 16** слотов (диалог загружается до `precondition`). Дерево живёт до выхода из exe, а Lua-состояние после каждой загрузки игры новое. Поэтому дерево после первого `build` не меняется ни при загрузке сейва, ни при `addon_reload`. Ветки закрывайте своими `precondition` (опции, флаги), а не пропуском `build`.
- **Слот помнит, для какого диалога построен.** Запись — в несохраняемом ключе шины данных `gw/dialogs/slot_<N>` (до выхода из exe): id диалога или `"!"`, если слот построен пустым или его `build` упал. Слот выдаётся только тому же `id` — в том числе после загрузки игры, `unregister_dialog` и `addon_reload`. Слот, построенный пустым, недоступен до перезапуска игры.
- **Диалог показывается, только если дерево слота построено именно для него.** Пустое, чужое или недостроенное дерево не предлагается (иначе вылет движка). Упавший `build` помечает слот как пустой.
- **Регистрируйте диалоги в `on_load` без условий.** Диалог, зарегистрированный после первого разговора за сессию, находит все неиспользованные слоты уже построенными пустыми и не получит слот до перезапуска игры. После смены набора аддонов перезапускайте игру.
- **Условия и действия фраз** (`cond` / `act` у `add_dialog`) — имена глобальных функций строкой `"модуль.функция"` или массив таких строк; функции-значения не принимаются. Нет такой функции — строка `dialog_manager:Error: No such function exists '...'` в логе, условие или действие не добавляется.
- `addon_reload` и выгрузка аддона снимают его диалоги (по владельцу или по функциям его модуля); слот остаётся закреплённым за прежним `id`.

Перед `build` слот вызывает `dialog_manager.set_saved_dialog(dialog)`, поэтому `add_dialog` / `add_script_dialog` внутри `build` пишут в нужный диалог. Тем же вызовом пользуйтесь, если строите диалог из своего `init_func`.

### Расширение диалога сдачи раненого

Диалог сдавшегося в плен раненого НПС аддон может дополнить своими репликами: `dialog_manager.register_surrender_dialog_extension(fn)` → `bool` (`false`, если `fn` не функция; повторная регистрация той же функции — `true`, второй копии нет). Снять — `dialog_manager.unregister_surrender_dialog_extension(fn)`.

- `fn(dialog, base_id)` вызывается в конце `dialog_manager.dm_init_surrender_dialog`; `add_dialog` / `add_script_dialog` уже указывают на этот диалог.
- `base_id = 1000 * i`, где `i` — позиция расширения в списке: каждому отведены id фраз `base_id … base_id + 999`, два аддона не столкнутся. Корневая фраза (`0`) уже создана базой — вешайте свои ветки на неё: `add_dialog(0, base_id + 1, ...)`, дальше — внутри своего диапазона.
- Как и у слотов, `init_func` диалога сдачи движок вызывает один раз за запуск игры: расширение, зарегистрированное или снятое после первой постройки, подействует только после перезапуска. Закрывайте ветки своими условиями.

Сдачей управляют ещё два места:

- **`st.gw_no_surrender = true`** — вето аддона на сдачу: `xrs_kill_wounded` (`npc_on_update`) пропускает такого НПС и не бросает бросок на сдачу (так делает `gwd_prisoners`: шанс «монолитовца», ложная сдача). `st` — таблица состояния НПС, `db.storage[npc:id()]`. НПС, которого игрок уже допросил (сохраняемая переменная `victim_surrender`), не сдаётся повторно и без флага.
- **`never_surrender_communities`** в `configs\ai_tweaks\xrs_kill_wounded.ltx`, секция `[settings]` — список группировок, которые не сдаются (в базе `zombied, monolith`). Ключа нет совсем — берутся те же `zombied, monolith`; пустое значение — запретов нет.

```lua
-- Раненый НПС сдаётся только в 30% случаев: в остальных ставим вето
-- npc - раненый НПС; st - его таблица состояния
function veto_surrender(npc)
  local st = db.storage[npc:id()]
  if st and math.random() > 0.3 then
    -- xrs_kill_wounded на ближайшем обновлении увидит флаг и пропустит НПС
    st.gw_no_surrender = true
  end
end
```

## Меню карты ПДА

Правый клик по отряду или смарту на карте ПДА открывает **компактное окно с иконками**: слева сверху герб группировки и заголовок (название смарта или группировки отряда), ниже сетка иконок (до 10 в ряд). При наведении на иконку рядом появляется подсказка с текстом пункта; клик выполняет действие и закрывает окно. Окно закрывается кликом вне него, Esc и уходом курсора дальше ~30 px от рамки; актёр при открытом окне продолжает бежать. Реализация — `gamedata\scripts\gw_map_menu.script` (реестр) и `ui_gw_map_menu.script` (окно, `configs\ui\ui_gw_map_menu.xml` / `_16.xml`), фасад — `addons.script`.

Правый клик по **пустому месту** карты уровня (под курсором нет метки) открывает то же окно, но только с пунктами провайдеров с `empty = true`. Заголовок — название уровня, герба нет. Нужна пересборка движка: точку под курсором передаёт `CUIMapWnd::ActivateEmptyMapMenu` (`UIMapWnd.cpp`) через Lua-функцию `pda.map_empty_menu(level_name, x, z)`.

| Функция | Возвращает | Что делает |
|---|---|---|
| `addons.register_map_menu(def, opts)` | `bool` | регистрирует провайдера пунктов. `opts.owner` — как у остальных реестров. `false` и предупреждение: нет `id`, `build` не функция, id занят |
| `addons.unregister_map_menu(id)` | `bool` | снимает провайдера |
| `addons.map_menus()` | массив `{id, owner, order}` | диагностика, по порядку |

`def = {id = "<addon>_<name>", order = 10000, build = function(ctx, add) end, spot = true, empty = false}` (`order` необязателен, меньше — раньше; флаггер приказов базы — 100). `spot = false` — провайдер не зовётся для клика по метке; `empty = true` — зовётся и для клика по пустому месту. По умолчанию провайдер работает только для меток.

`ctx` клика по метке: `id` (id объекта метки), `level_name`, `hint`, `se_obj` (серверный объект или `nil`), `faction` (группировка метки: у отряда его сообщество, у смарта владелец; `nil`, если нет или `"none"`), `title` (заголовок окна), `user` (`true` — метку поставил игрок инструментом карты) и `spot_type` (тип метки; `user` и `spot_type` приходят только от нового движка). Клики мыши по карте — "[Клики по карте](#клики-по-карте-addonsregister_map_click-и-событие-map_on_click)".

`ctx` клика по пустому месту: `empty = true`, `id = nil`, `se_obj = nil`, `faction = nil`, `level_name` (уровень под курсором), `pos` (`vector`: `x` и `z` точки под курсором, `y = 0` — высоту карта не знает), `title` (название уровня). Высоту и вершины графа для точки аддон находит сам: пример — `gwd_waypoints_core.resolve_point` (ближайшая игровая вершина уровня; на текущем уровне — вершина AI-сетки под точкой). Старый колбэк `map_spot_menu_add_property` для пустого места не вызывается.

`add(text, fn, opts)`: `text` — id строки или готовый текст, это **подсказка** при наведении (пункт с пустым `text` или без функции `fn` пропускается); `fn()` — действие (ошибка аддона логируется, окно не ломается). `opts` необязателен:

| Поле | Что значит |
|---|---|
| `icon` | имя иконки базы или полный путь текстуры аддона (как для `InitTexture`, в Lua-строке `"ui\\my_addon\\icon"`). Без иконки или с неизвестным именем — `generic` |
| `group` | строка. Иконки одной группы идут отдельными рядами. Группы базы идут первыми в порядке `select`, `order`, `priority`, `debug`; остальные (и пункты без группы) — по порядку провайдеров |
| `keep_open` | `true` — окно не закрывается после клика |
| `group_title` | id строки — заголовок группы аддона: мелкий текст с линией над её иконками. Берётся у первого пункта группы, где он задан. У групп базы заголовки свои («Выбор отрядов и точек», «Атака и защита», «Приоритеты атакующих отрядов», «Отладка», «Перемещение», «Прочее» — пункты без группы); группа без заголовка и подменю идут без него |

Иконки базы (`gamedata\textures\ui\gw_map_menu\<имя>.dds`, 64x64): `select`, `select_add`, `select_squad`, `select_all_squads`, `select_smart`, `select_all_smarts`, `select_all_bases`, `select_all_territories`, `select_all_resources`, `select_all_lairs`, `select_all_camps`, `select_all_key_points`, `unselect`, `unselect_all`, `attack`, `attack_one`, `attack_all`, `defence`, `defence_one`, `defence_all`, `capture`, `capture_one`, `capture_all`, `follow`, `priority_up`, `priority_down`, `priority_reset`, `priority_reset_all`, `spawn_squad`, `remove_squads`, `remove_squad`, `fast_travel`, `generic`, `back`, `waypoint_edit`, `waypoint_route`, `waypoint_route_cancel`, `waypoint_delete`, `waypoint_note`, `waypoint_place`.

Подменю: из `fn` пункта вызовите `gw_map_menu.current():show_submenu({{text = "...", fn = function() end, icon = "..."}, ...})`. Иконки окна заменяются набором подменю, первой идёт `back` (возврат к основному набору); клик в подменю закрывает окно (если не `keep_open`). Так сделан спавн отряда флаггера: иконка-герб на каждую группировку.

Старый колбэк `map_spot_menu_add_property` (прокси `AddItem`) по-прежнему работает: его пункты попадают в то же окно с иконкой `generic`. Для своей иконки переходите на `addons.register_map_menu`.

```lua
function on_load(ctx)
  addons.register_map_menu({
    id = "my_addon_map_menu",
    build = function(menu_ctx, add)
      if not menu_ctx.se_obj then
        return
      end
      add("st_my_addon_mark", function()
        my_addon.mark(menu_ctx.id)
      end, {icon = "ui\\my_addon\\mark", group = "my_addon"})
    end
  })
end
```

### Клики по карте: addons.register_map_click и событие map_on_click

Движок (`CUIMapWnd::MapClickToScript`, `UIMapWnd.cpp`) отдаёт Lua клики по карте ПДА: по метке и по пустому месту уровня, левой, правой и средней кнопкой — вызовом `pda.map_click(button, spot_id, spot_type, level_name, x, z, mods)` → `gw_map_menu.click`. **Нужен новый движок** (пересборка xrGame): на старом клики до Lua не доходят, обработчики не зовутся. Событие шины `map_on_click` описано в "[Список событий](../../plugins/api/events_list/)".

| Функция | Возвращает | Что делает |
|---|---|---|
| `addons.register_map_click(def, opts)` | `bool` | регистрирует обработчик клика. `opts.owner` — как у остальных реестров. `false` и предупреждение: нет `id`, `button` не `left` / `right` / `middle`, нет ни `on_spot`, ни `on_empty`, id занят |
| `addons.unregister_map_click(id)` | `bool` | снимает обработчик |
| `addons.map_clicks()` | массив `{id, owner, button, order}` | диагностика, по порядку |

`def = {id = "<addon>_<name>", button = "left", on_spot = function(ctx) ... end, on_empty = function(ctx) ... end, order = 10000}`:

- `button` — обязательно: `"left"`, `"right"` или `"middle"`;
- `on_spot` — клик по метке, `on_empty` — клик по пустому месту уровня; нужна хотя бы одна из функций;
- `order` — порядок (меньше — раньше, по умолчанию 10000).

Обработчики этой кнопки зовутся по порядку; первый, вернувший `true`, **забирает клик**: остальные обработчики и движок его не получают (правый клик по метке — меню не открывается, левый клик по метке задания — задание не становится активным). Функция зовётся защищённо: ошибка Lua пишется в лог со строкой аддона и клик считается не забранным. `addon_reload` снимает обработчики аддона.

`ctx`:

| Поле | Что это |
|---|---|
| `button` | `"left"`, `"right"` или `"middle"` |
| `id`, `spot_type` | id объекта метки и тип метки; для клика по пустому месту — `nil` |
| `se_obj` | серверный объект метки или `nil` |
| `level_name` | уровень под курсором; `nil` — курсор над глобальной картой |
| `pos` | `vector`: `x` и `z` точки уровня под курсором, `y = 0` (высоту карта не знает); `nil` без уровня |
| `shift`, `ctrl`, `alt` | `bool`, зажаты ли модификаторы |

Клик приходит на **отпускании** кнопки рядом с местом нажатия (перетаскивание карты кликом не считается). Метка — та, на которой кнопку нажали; если её успели снять, клика нет. При перекрытии меток клик получает верхняя. Быстрый второй щелчок ЛКМ (двойной клик) — тоже клик. Штатные действия тоже идут на отпускании: ПКМ открывает меню метки или пустого места (после сдвига курсора меню открывается, но Lua не вызывается), ЛКМ по метке с заданием делает задание активным. Событие шины `map_on_click(button, id, spot_type, level_name, x, z, modifiers)` приходит **до** обработчиков и забрать клик не может; для пустого места `id = -1`, `spot_type = ""`, над глобальной картой `level_name = ""`, `x = z = 0`. Подписаться можно через `RegisterScriptCallback("map_on_click", fn)` или из нативного плагина.

```lua
-- my_addon.script. Задача: средний клик по пустому месту карты уровня ставит свою метку-заметку.
function on_load(ctx)
  addons.register_map_click({
    -- id с префиксом аддона: так в логе видно, чей обработчик
    id = "my_addon_note_click",
    -- только средняя кнопка мыши
    button = "middle",
    -- клик по пустому месту; клик по метке этот обработчик не зовёт (on_spot не задан)
    on_empty = function(click)
      -- без уровня под курсором (глобальная карта) ставить некуда: клик не берём
      if not click.level_name then
        return false
      end
      -- my_addon.place_note - своя функция аддона: ставит заметку в точку click.pos уровня click.level_name
      my_addon.place_note(click.level_name, click.pos)
      -- true: клик наш, движок и другие обработчики его не получат
      return true
    end
  })
end
```

Метки, которые игрок поставил инструментом карты, идут в то же меню: `CUIMapWnd::ActivatePropertiesBox` передаёт в `pda.property_box_add_properties` ещё `user` и `spot_type`. Провайдер базы `core_user_spot` (order 50) добавляет пункт «Удалить» (иконка `waypoint_delete`, строка `st_gw_map_menu_delete_user_spot`).

## Отладочный спавнер

Окно спавна и телепорта для отладки. Работает **только с ключом запуска `-dbg`**. Реализация — `gamedata\scripts\gw_spawner.script` (реестр, каталог, спавн, телепорт) и `ui_gw_spawner.script` (окно, `configs\ui\ui_gw_spawner.xml`), настройки — `configs\plugins\gw_spawner\spawner.ltx`, фасад — `addons.script`. Движковый спавнер ImGui (F10 → Tools → Spawner) — отдельный инструмент.

**Где открывается:** в игре, поверх главного меню — с загруженным уровнем и без него. Клавиша — действие «Открыть спавнер» в группе «Спавнер» (Настройки → Управление, `gw_keys`, действие `gw_debug.spawner`, по умолчанию `F7`); игрок переназначает её сам. Клавиши разделов — там же, вторая группа «Спавнер: разделы» (mode-группа: те же буквы в игре остаются за игрой — `S` это «назад»); окно читает их само, пока открыто (`gw_keys.is`), поэтому работают они только с открытым окном. В настройках окна клавиши только показываются. Из консоли — `gw_spawner [id вкладки]`. Прежнее окно `ui_debug_main` (клавиша `S` в главном меню) убрано: его инструменты стали вкладками спавнера; в `ui_debug_main.script` остались только окна `debug_ui_attach` и `anim_ui`, их открывает вкладка «Инструменты».

**Что умеет окно:**

- «Спавн»: все объекты каталога с прокруткой (длинные списки заполняются за несколько кадров), поиск по названию и секции, группы и категории, избранное и недавние, иконка и данные секции, поле «Количество» (до `max_count` из `spawner.ltx`, по умолчанию 1000) и цель: инвентарь, под ноги, по взгляду, в отмеченную точку, в выбранный смарт;
- «Телепорт»: любой уровень игрового графа и любой смарт уровня, свои точки (закладки);
- «Мир»: кнопки команд отладки (`debug_cmd_list`) и кнопки аддонов;
- «Консоль»: команды `debug_cmd_list` (`help` — список), подстановка `$выражение$`, журнал с прокруткой (хранится, пока жив Lua-state); сюда же пишут ответы кнопок «Мира» и `ctx:command`;
- «Объект» (с уровнем): ближайший объект по части имени или `clsid.<класс>`, логика НПС (задать, вернуть, перечитать ini), слежение отладочного HUD за объектом. Клавиши прежнего окна (`xrs_debug_tools.ltx`): `F1` — ближайший сталкер во вкладку «Объект», `F2` — отметить точку спавна там, где стоит актор;
- «Иконки» (и без уровня): `inv_grid_*` предмета и смещения обвесов (глушитель, подствольник, прицелы, слои `Nicon_layer`) с предпросмотром; «Сохранить в ltx» пишет изменённые значения в распакованную gamedata;
- «Инструменты» (с уровнем): анимации камеры `.anm` / `.ppe`, окна HUD-анимаций и креплений на НПС, выполнение строки Lua;
- флажок «Пауза игры» ставит игру на паузу, когда окно открыто в игре. Курсор, клавиши, поиск и очередь спавна продолжают работать. Флажок недоступен над главным меню и на старых сборках без `SetWorkInPause`. На этих сборках сохранённая настройка автопаузы тоже не применяется.

**Каталог** строится из `system_ini()` целиком: секции аддонов (DLTX, свои ltx) попадают в список сами, регистрировать их не нужно. Секцию раскладывают по категориям правила: правила аддонов с `order` меньше `gw_spawner.BASE_RULE_ORDER` (50000) спрашиваются раньше правила базы. Неизвестная базе секция с классом объекта игры попадает в «Прочее» (`item_other` или `world_other`). Каталог пересобирается после изменения реестра, смены языка и по кнопке «Обновить каталог».

### Функции

Регистрировать в `on_load`. `addon_reload` снимает все записи аддона (`gw_registry.remove_owner` → `gw_spawner.remove_owner`). Владелец — как у остальных реестров (`opts.owner`). Тот же `id` того же владельца заменяется, чужой — отказ с предупреждением. Функции аддона зовутся защищённо: ошибка пишется в лог со строкой аддона, окно не ломается.

| Функция | Возвращает | Что делает |
|---|---|---|
| `addons.register_spawner_group(def, opts)` | `bool` | группа категорий (заголовок в дереве). `def = {id, title, order}` |
| `addons.register_spawner_category(def, opts)` | `bool` | категория каталога. `def = {id, group, group_title, group_order, title, order, kind, spawn, model, by_faction}`. Если группы `group` нет и задан `group_title` — группа создаётся. `model = function(section) -> visual \| nil` — модель, которую карточка показывает вместо иконки (например, декор набора). `by_faction = true` — категория в списке делится на фракции объектов (у НПС — `<community>` профиля, у отрядов — ключ `faction`) |
| `addons.register_spawner_rule(def, opts)` | `bool` | правило: в какую категорию положить секцию. `def = {id, order, match, spawn}` |
| `addons.register_spawner_tab(def, opts)` | `bool` | своя вкладка окна. `def = {id, title, order, need_level, build, on_show, on_hide, update}` |
| `addons.register_spawner_action(def, opts)` | `bool` | кнопка вкладки «Мир». `def = {id, title, group, order, need_level, input, fn}`. `input` (необязательно) — текст по умолчанию для поля ввода слева от кнопки; введённый текст приходит в `fn(ctx, text)` |
| `addons.unregister_spawner_category(id, opts)` / `_group` / `_rule` / `_tab` / `_action` | `true` или `false, "not found"` / `false, "owner"` | снимает свою запись |
| `addons.spawner_open(tab)` | `bool` | открывает окно в игре (без загруженного уровня — `false`); `tab` — id вкладки (необязателен) |
| `addons.spawner_spawn(section, count, target)` | `true` или `false, id строки причины` | спавн `count` объектов секции. `target` — `"inventory"`, `"feet"`, `"look"`, `"point"`, `"smart"` или `{mode = "smart", smart_id = id}` |
| `addons.spawner_catalog()` | `{list, by_section, by_category, count}` | каталог, **только чтение**. Запись: `{section, name, key, category, class, variant, rule}` |
| `addons.spawner_teleport(pos, lvid, gvid)` | `bool` | телепорт актора, в том числе на другой уровень |

Поля `def`:

- `title` — id строки (переводится окном) или готовый текст; у кнопки «Мира» ещё и `function() -> текст` (подпись меняется на лету, например «Вкл.» / «Выкл.»);
- `order` — меньше — раньше, по умолчанию 10000;
- `kind` категории — как спавнить её объекты: `"item"` (по умолчанию; в инвентарь или в мир), `"ammo"` (пачки по `box_size`), `"creature"`, `"squad"` (отряд с бойцами), `"anomaly"`, `"phantom"` (только на уровне актора), `"vehicle"`, `"world"`;
- `match(section, class, ini)` правила возвращает id категории, `false` (секции нет в каталоге) или `nil` (спросить следующее правило);
- `spawn(section, place, index)` категории или правила — свой спавн объекта номер `index` запроса. Вернуть `true, id` — объект создан; `false` — сделать спавн базы. `place = {pos, lvid, gvid, parent, smart, same_level}`: `parent` — id владельца (спавн в инвентарь), `smart` — серверный объект смарта-цели, `same_level` — точка на уровне актора;
- `need_level` вкладки и кнопки — без загруженного уровня вкладка и кнопка неактивны (у кнопки по умолчанию `true`);
- `group` кнопки — id строки заголовка блока кнопок (по умолчанию «Прочее»).

Большое количество спавнится очередью: больше `instant_count` (20) объектов — по несколько за кадр, в том числе на паузе.

### Своя вкладка

`build(ctx)` зовётся при первом показе вкладки и создаёт контролы в `ctx.area`. Набор `ctx`:

| Поле или метод | Что это |
|---|---|
| `ctx.wnd`, `ctx.xml`, `ctx.area` | окно, его XML и контейнер вкладки |
| `ctx.width`, `ctx.height` | размер области вкладки |
| `ctx.level_present` | загружен ли уровень |
| `ctx.data` | таблица вкладки для её состояния |
| `ctx.id`, `ctx.owner` | id вкладки и владелец |
| `ctx:panel(x, y, w, h)` | тёмная полупрозрачная панель с тонкой светлой рамкой (стиль отладочного меню Anomaly). В игре у окна нет своего фона: панели лежат поверх HUD, и то, что за ними, видно (фон главного меню рисуется только над главным меню без уровня) |
| `ctx:label(text, x, y, w, h, style)` | текст; `style` — `"label"`, `"caption"`, `"hint"`, `"status"`, `"title"`, `"panel_title"` (заголовок ряда над панелью, по центру) |
| `ctx:button(text, x, y, w, h, fn(ctx))` | кнопка в стиле меню: подпись по центру, при наведении подсветка — вуаль и светлая полоса по нижнему краю (у выбранной вкладки горит постоянно). Методы: `Enable(on)`, `Show(on)`, `TextControl()` (подпись), `SetSelected(on)` (постоянная подсветка), `GetWndPos()`, `GetWidth()`, `GetHeight()` |
| `ctx:edit(x, y, w, h, text, on_commit(ctx, text))` | поле ввода (Enter — `on_commit`) |
| `ctx:check(text, x, y, w, h, checked, fn(ctx, on))` | флажок с подписью |
| `ctx:combo(x, y, w, h, items, index)` | выпадающий список (`items` — id строк); `:index()`, `:set_index(i)` |
| `ctx:list(x, y, w, h, on_select(ctx, data), on_double(ctx, data))` | список с прокруткой: `:set(items, fmt)`, где `fmt(item)` возвращает `text, color, icon`; `:add(text, data, color, icon)`, `:clear()`, `:selected()`. `icon` (необязательный) — иконка перед текстом: путь к квадратной текстуре 512×512 или `{текстура, w, h}` для другого размера |
| `ctx:grid(x, y, w, h, on_select(ctx, section), on_double(ctx, section))` | сетка иконок (`CUIItemIconGridWnd`): `:set(sections)` заполняет по секциям, размер ячейки — в шаблоне `item_grid`, а объект занимает столько ячеек, сколько его картинка в инвентаре (`inv_grid_width` / `inv_grid_height`), иконки идут в порядке списка. Иконку берут из `inv_icon` секции при первом показе, живых текстур — сотни, поэтому длина списка на цену не влияет (9 000 объектов — как 90); текстуры, которые движок читает в фоне (медленный диск), сетка докачивает сама по несколько за кадр. Объект без иконки — ячейка-заглушка. Клик — `on_select`, двойной клик — `on_double` |
| `ctx:icon(x, y, w, h)` | статик под иконку (`utils.set_section_icon`) |
| `ctx:status(text_or_id, ...)` | строка статуса окна |
| `ctx:command(name, args)` | команда отладки из `debug_cmd_list`; ответ — во вкладку «Консоль» и строку статуса |
| `ctx:close()` | закрыть окно |

`on_show(ctx)` / `on_hide(ctx)` — при переключении вкладок, `update(ctx)` — каждый кадр, пока вкладка видна.

### События

Объявлены в `axr_main` (перехват в шину событий): их получают и Lua (`RegisterScriptCallback`), и нативные плагины. Описание для плагинов — "[Список событий](../../plugins/api/events_list/)", раздел «Отладочный спавнер».

| Событие | Аргументы |
|---|---|
| `gw_spawner_on_open` | `ctx = {tab, level_present, from_menu}` |
| `gw_spawner_on_close` | `ctx = {tab, level_present, from_menu}` |
| `gw_spawner_on_spawn` | `section, count, target, ids` — после выполнения запроса; `ids` — id созданных серверных объектов (у фантома их нет) |

```lua
-- my_addon.script. Своя категория для секций аддона и кнопка во вкладке «Мир».
function on_load(ctx)
  -- категория в своей группе; группа создаётся, если её ещё нет
  addons.register_spawner_category({
    id = "my_addon_tools",
    group = "my_addon",
    group_title = "st_my_addon_spawner_group",
    title = "st_my_addon_spawner_tools",
    kind = "item"
  })
  -- секции my_addon_* идут в эту категорию раньше правила базы
  addons.register_spawner_rule({
    id = "my_addon_tools_rule",
    order = 100,
    match = function(section, class, ini)
      if string.find(section, "^my_addon_") then
        return "my_addon_tools"
      end
      return nil
    end
  })
  -- кнопка во вкладке «Мир»: только с загруженным уровнем (need_level по умолчанию true)
  addons.register_spawner_action({
    id = "my_addon_reset",
    title = "st_my_addon_spawner_reset",
    group = "st_my_addon_spawner_block",
    fn = function(wnd_ctx)
      my_addon.reset()
      wnd_ctx:status("st_my_addon_spawner_reset_done")
    end
  })
end
```

## Панель режима (`addons.mode_panel()`)

Панель режима аддона на HUD: окно движка (`CUIScriptWnd`) по XML аддона. По умолчанию сервис строит её нативными контролами, как раньше. С `spec.ui = true` тот же XML становится source для `addons.ui.xml_view`: рамка, кнопки и поля могут быть на ките, но `wnd.xml` и старый XML-only путь остаются совместимыми. Пока игрок держит клавишу режима (обычно **Alt**), поверх игры появляется курсор: игра **не на паузе**, камера стоит, ЛКМ нажимает кнопки панели, а не стреляет. Отпустил — курсор ушёл, панель осталась на экране. Из коробки: виртуальные списки с поиском и категориями, картинка модели, поля ввода. Теми же вызовами пользуются «Обустройство баз» (`gwd_base_building`) и редактор раскладки `gwd_level_editor`. Реализация — `gamedata\scripts\gw_mode_panel.script` (полное описание `spec` — в её шапке), фасад — `addons.mode_panel()` в `addons.script`, строки — `configs\text\{rus,eng}\st_gw_mode_panel.xml`.

`addons.mode_panel()` возвращает модуль `gw_mode_panel`: `local P = addons.mode_panel()`. Пара к разделу «[Курсор поверх игры без паузы: AllowMovement](#курсор-поверх-игры-без-паузы-allowmovement)»: там курсор на «голых» вызовах движка, здесь — готовая обвязка (удержание клавиши, потеря отпускания, ввод текста, списки).

### Как это работает

- **Одно окно на `id` панели.** `spec.build` вызывается один раз за Lua-состояние, окно хранится; повторный вход показывает то же окно, строки списков заново не создаются.
- **XML задаёт раскладку.** `wnd.xml` содержит разобранный `spec.xml`. С `spec.ui = true` сервис создаёт экран кита с темой в `wnd.ui` и обёртку над XML в `wnd.view`. Обёртка использует координаты исходного XML в единицах UI 1024×768.
- **Курсор без паузы.** Обычно окно только рисуется HUD (`AddDialogToRender`, ввода не принимает). Пока курсор показан, оно — приёмник ввода игры (`ShowDialog(false)`): мышь двигает курсор, а не камеру, клики и колесо идут окну. Отпустили клавишу — `HideDialog`, снова только отрисовка.
- **Клавиши режима и Alt остаются у сервиса.** Сервис сам держит показ/скрытие курсора, потерянное отпускание, мышь и текстовый режим. Окно передаёт в `spec.on_key(dik)` только обычные клавиши режима, когда не идёт набор текста; кнопки мыши остаются панели.
- **Ходьба с курсором** — только на сборке движка с правкой `AllowMovement`; иначе актёр стоит, пока курсор показан.
- **Потерянное отпускание** (Alt + Tab, консоль): `update()` прячет курсор, если 3 кадра подряд (и не меньше 150 мс) нет `on_key_hold`. Пока ЛКМ зажата (тянут ползунок списка), курсор уходит после её отпускания.
- **Ввод текста.** Клик по полю панели начинает ввод: окно остаётся приёмником ввода и без клавиши курсора, каждая клавиша — текст (`P.is_typing()` — `true`, режим своих клавиш не берёт). Enter или клик мимо — `EDIT_TEXT_COMMIT`, Esc — прежний текст возвращается. Этот Enter/Esc разбирает сам сервис, а не `spec.on_key`.

### Функции

| Функция | Возвращает | Что делает |
|---|---|---|
| `P.open(id, spec)` | `bool` | показывает панель `id`; окно строится при первом вызове. `false`: нет HUD, либо в `spec` нет `xml` / `build` (тогда ещё предупреждение `[mode_panel] open <id>: the spec needs xml and build`). Другая открытая панель закрывается. Повторный `open` той же панели только подменяет `spec` |
| `P.close(id)` | — | прячет панель (без `id` — любую открытую). Чужую открытую панель не трогает |
| `P.is_open([id])` | `bool` | панель открыта (с `id` — именно эта) |
| `P.window(id)` | окно или `nil` | построенное окно панели |
| `P.destroy([id])` | — | уничтожает окно (без `id` — все), строки списков уходят вместе с ним |
| `P.remove_owner(owner, envs, keep)` | число | уничтожает окна аддона (находит их по владельцу окна — см. `owner` ниже); зовёт `addon_reload` сам (`gw_registry.remove_owner` → `gw_mode_panel.remove_owner`) |
| `P.update()` | — | **каждый кадр режима**: прячет курсор после отпускания ЛКМ, ловит потерянное отпускание клавиши |
| `P.cursor_shown()` | `bool` | курсор сейчас на экране |
| `P.is_typing()` | `bool` | идёт ввод в поле панели |
| `P.cursor_off()` | — | спрятать курсор сейчас (режим открывает своё окно) |
| `P.owns(mir)` | `bool` | `mir` (`level.main_input_receiver()`) — окно открытой панели с курсором. Режим, который заканчивается при любом чужом окне, это окно пропускает |
| `P.hint_text(key_name)` | строка | подсказка под панелью: «Удерживайте %s — курсор» и т. п. (строки `st_gw_mode_panel_hint_*`; подменяются `spec.hints`) |
| `P.set_status(wnd, text, ok, color)` | — | строка состояния: `ok` — зелёная, иначе красная; `color` — имя цвета из `P.COLORS` вместо этого |
| `P.set_text(wnd, st, text)`, `P.set_color(wnd, st, name)` | — | меняют текст и цвет статика, только если изменились |
| `P.set_icon(st, sec, x, y, w, h)` | `bool` | иконка инвентаря секции в статике (форма сохраняется); нет иконки — статик скрыт, `false` |
| `P.set_picture(st, texture, x, y, w, h)` | — | квадратная картинка (например, миниатюра модели) в статике |
| `P.new_list(wnd, opts)` | список | виртуальный список с прокруткой (опции — ниже). При `spec.ui = true` список использует `wnd.view` для scroll, строк, подписей, картинок и action-кнопок; клиппинг и `AddWindow` остаются нативными |
| `P.new_preview(wnd, path, slot)` | картинка | крупная картинка модели: узел XML с детьми `model` и `caption`, живой слот движка `level.ui_preview_live_*`; `p:set(model, caption)`, `p:clear()`. При `spec.ui = true` рамка/картинка/подпись создаются через `wnd.view`; без движковой правки `level.ui_preview_*` превью скрыто, списки показывают иконки инвентаря |
| `P.bind_search(wnd, edit, on_query)` | — | привязывает поле поиска: `on_query(query)` вызывается через 150 мс после последнего изменения текста и сразу по Enter |
| `P.query_of(text)` | строка | текст поиска → запрос: без пробелов по краям, в нижнем регистре |
| `P.matches(item, cat, q)` | `bool` | элемент подходит под категорию `cat` (`""` / `nil` — любая) и запрос `q` (часть `name` или `sec`) |
| `P.filter(items, cat, q)` | массив | подходящие элементы в прежнем порядке |
| `P.categories_of(items)` | массив | `{{id = "", n = всего}, {id = cat, n = сколько}, ...}` в порядке первого появления |

Методы окна (`wnd` — аргумент `spec.build`):

| Метод или поле | Что это |
|---|---|
| `wnd.xml` | `CScriptXmlInit` с уже разобранным файлом `spec.xml`; сохраняется и в старом режиме, и при `spec.ui = true` |
| `wnd.ui` | экран кита при `spec.ui = true`. `spec.theme_id` выбирает правило окна и по умолчанию равен ID панели. `spec.theme` передаётся как `opts.theme` |
| `wnd.view` | `addons.ui.xml_view(wnd.ui, wnd.xml)` при `spec.ui = true`, иначе `nil` |
| `wnd.form` | корневой статик панели (узел `spec.node`): нативный в старом режиме, либо panel из `wnd.view` при `spec.ui = true` |
| `wnd:on(ctrl, ev, fn[, name])` | регистрирует контрол и вешает `fn` на событие `ui_events.*` |
| `wnd:add_edit(path, parent)` | поле ввода по узлу XML; снимает с него фокус вместе с курсором; `parent` по умолчанию `wnd.form`. При `spec.ui = true` возвращает kit `edit` из `wnd.view:edit(...)`, иначе нативный `CUIEditBox` |

Методы списка:

| Метод | Что делает |
|---|---|
| `LIST:set_items(items)` | элементы `{key, name, sec, cat, note, dim, icon, model, data}`; строки обновляются сразу |
| `LIST:set_filter(cat, q)` | категория и запрос; список возвращается к началу |
| `LIST:set_selected(key)` | помечает строку, при необходимости прокручивает к ней |
| `LIST:visible()` | ключи элементов, прошедших фильтр, по порядку |

### Опции `spec` в `P.open`

| Поле | Что это |
|---|---|
| `xml` | файл разметки аддона от `configs\\ui\\`, обязательно |
| `node` | узел панели в XML (по умолчанию — `id`). У узла дети `title`, `status` и `hint` обязательны |
| `ui` | `true` — opt-in рендеринг через `addons.ui`: сервис создаёт `wnd.ui` и `wnd.view`, а `wnd:add_edit`, `new_list`, `new_preview` и узлы из `wnd.view` используют kit. Без `ui` остаётся старый XML-only путь |
| `theme_id`, `theme` | необязательные параметры темы при `spec.ui = true`. См. [Темы UI-кита](#темы-ui-кита) |
| `build` | `function(wnd)`, обязательно: создаёт контролы панели. Зовётся один раз за Lua-состояние |
| `is_cursor_key` | `function(dik) -> bool`: это клавиша курсора режима |
| `on_key` | `function(dik)`: клавиша режима, нажатая при показанном курсоре |
| `on_cursor` | `function(shown)`: курсор показан / спрятан |
| `toggle` | `function() -> bool`: `true` — клавиша курсора работает как переключатель (опция аддона), иначе — пока удерживается |
| `hints` | `{hold, on_hold, toggle, on_toggle, typing}` — id строк подсказок вместо `st_gw_mode_panel_hint_*` |
| `owner` | id аддона-владельца; `addon_reload` владельца уничтожает окна. Без `owner` — вызывающий аддон (определяется по стеку вызова, в том числе вне `on_load`: из кадрового колбэка, `actor_on_first_update`); запоминается при первом `open`, когда окно строится |
| `on_replaced` | `function(new_id)`: на экран вышла панель другого режима (`open` с другим id закрыл эту). Режим этой панели должен сам завершиться, иначе его клавиши и кадровый колбэк останутся без панели. Так «Обустройство баз» и редактор раскладки выключают друг друга |

Опции `P.new_list(wnd, opts)`:

| Поле | Что это |
|---|---|
| `scroll` | узел XML прокручиваемого списка, обязательно |
| `row` | узел-шаблон строки (кнопка с детьми `mark` — выделение, `name`, `note`; с `icons` — ещё `icon`; с `on_action` — ещё `del`). Рядом нужен шаблон `<row>_info` — строка «ничего не найдено» и распорки |
| `parent` | окно, в которое помещён список (по умолчанию `wnd.form`) |
| `icons` | `true` — в строке есть `icon` (иконка инвентаря элемента) |
| `thumbs` | `true` — вместо иконки миниатюра `item.model`, если движок умеет картинки моделей |
| `on_select` | `function(item)`: клик по строке |
| `on_action` | `function(item)`: кнопка `del` строки |
| `on_hover` | `function(item \| nil)`: курсор над строкой / ушёл |
| `empty` | id строки (или функция, возвращающая id) для пустого списка; по умолчанию `st_gw_mode_panel_empty` |
| `interval` | `vert_interval` списка в XML (по умолчанию 0) |

Список «виртуальный»: держит все элементы, прошедшие фильтр, но создаёт только пул строк (видимые плюс две). Распорки сверху и снизу сохраняют высоту и ползунок целого списка.

### Пример: панель режима с поиском

```xml
<!-- configs\ui\ui_my_mode_panel.xml (путь - spec.xml). Все x/y/width/height - в единицах 1024x768 -->
<w>
  <!-- узел панели: spec.node. Дети title, status и hint - обязательные -->
  <my_mode_panel x="704" y="40" width="300" height="500" stretch="1">
    <title  x="8" y="6"   width="284" height="20"/>
    <status x="8" y="440" width="284" height="34"/>
    <hint   x="8" y="476" width="284" height="18"/>
    <search x="8" y="30"  width="284" height="22"/>   <!-- textureless source-узел поля: add_edit("my_mode_panel:search") -->
    <list   x="8" y="58"  width="284" height="344"/>  <!-- прокручиваемый список: opts.scroll -->
    <apply  x="8" y="408" width="284" height="24"/>   <!-- кнопка для wnd.view:button -->
  </my_mode_panel>
  <!-- шаблон строки списка: кнопка и дети mark / name / note (упрощённо: полные шаблоны с текстурами - ui_gwd_level_editor_panel.xml) -->
  <my_mode_row x="0" y="0" width="276" height="22">
    <mark x="0" y="0" width="276" height="22" stretch="1"/>
    <name x="6" y="0" width="190" height="22"/>
    <note x="196" y="0" width="76" height="22"/>
  </my_mode_row>
  <!-- строка «ничего не найдено» и распорки: тот же шаблон + _info -->
  <my_mode_row_info x="0" y="0" width="276" height="22"/>
</w>
```

```lua
-- my_mode.script. Режим с панелью справа: Alt - курсор, поиск по списку, Num 5 - вход и выход.
local P = nil          -- модуль gw_mode_panel; берём в on_load
local active = false   -- режим включён
local list = nil       -- список панели; его создаёт build

-- Один раз при первом открытии. Лог: "[mode_panel] panel my_mode_panel: built for my_mode ..."
local function build(wnd)
  -- add_edit запоминает поле и снимает с него фокус, когда курсор уходит
  local search = wnd:add_edit("my_mode_panel:search")
  if wnd.view then
    local apply = wnd.view:button("my_mode_panel:apply", wnd.form, {
      text = GetString("ui_mm_apply"),
      style = "action",
    })
    wnd:on(apply, ui_events.BUTTON_CLICKED, function()
      P.set_status(wnd, GetString("ui_mm_apply"), true)
    end)
  end
  list = P.new_list(wnd, {
    scroll = "my_mode_panel:list",    -- узел прокручиваемого списка в XML
    row = "my_mode_row",              -- шаблон строки
    on_select = function(it)          -- клик по строке
      list:set_selected(it.key)       -- помечает строку и прокручивает к ней
      P.set_status(wnd, it.name, true) -- ok = true: зелёная строка состояния
    end,
  })
  -- key уникален, name - текст строки, cat - категория, sec - секция (тоже ищется)
  list:set_items({
    {key = "a", name = "Первый", cat = "x", note = "1"},
    {key = "b", name = "Второй", cat = "y", note = "2"},
  })
  -- on_query(запрос в нижнем регистре): через 150 мс после правки или сразу по Enter
  P.bind_search(wnd, search, function(q)
    list:set_filter("", q)            -- "" - все категории
  end)
end

-- Клавиша курсора. Действие "my_mode.cursor" заведено register_key_group в on_load;
-- игрок может его переназначить, поэтому сравниваем через addons.key_is, а не с DIK_LMENU
local function is_cursor_key(dik)
  return addons.key_is("my_mode.cursor", dik)
end

local function stop()
  if not active then return end
  active = false
  P.close("my_mode_panel")            -- прячет курсор и панель; окно остаётся построенным до destroy
  utils.debug("my_mode: panel closed")
end

local function start()
  -- false - нет HUD или в spec нет xml/build (в логе: "[mode_panel] open ...: the spec needs xml and build")
  active = P.open("my_mode_panel", {
    xml = "ui_my_mode_panel.xml",
    node = "my_mode_panel",
    ui = true,                        -- необязательно: старый spec без ui остаётся рабочим
    build = build,
    is_cursor_key = is_cursor_key,
    on_key = function(dik)            -- клавиша режима при курсоре (кнопки мыши сюда не приходят)
      if dik == DIK_keys.DIK_ESCAPE then stop() end
    end,
    owner = "my_mode",                -- addon_reload этого аддона уничтожит окно сам
  })
  utils.debug("my_mode: panel open = %s", tostring(active))
end

-- Каждый кадр режима. update() обязателен: он прячет курсор, если отпускание клавиши потерялось
local function on_update()
  if not active then return end
  P.update()
  -- режим кончается при любом чужом окне (инвентарь, диалог), но окно панели с курсором чужим не считаем
  local mir = level.main_input_receiver()
  if mir and not P.owns(mir) then
    stop()
  end
end

function on_load(ctx)
  P = addons.mode_panel()
  -- id группы - префикс имени для addons.key_is
  addons.register_key_group({
    id = "my_mode", title = "st_my_mode_keys",
    actions = {
      {id = "cursor", label = "st_my_mode_key_cursor", key = "DIK_LMENU"},
      {id = "toggle", label = "st_my_mode_key_toggle", key = "DIK_NUMPAD5",
       fn = function() if active then stop() else start() end end},
    },
  })
  RegisterScriptCallback("actor_on_update", on_update)
end

function on_unload(ctx)
  UnregisterScriptCallback("actor_on_update", on_update)
  stop()
  -- окно уничтожаем явно: строки списка уходят вместе с ним (addon_reload сделал бы это и сам по owner)
  if P then P.destroy("my_mode_panel") end
end
```

Что важно:

- **`update()` — в каждом кадре режима.** Без него курсор может «залипнуть» после потерянного отпускания клавиши.
- **`owns(mir)` — в проверке «режим продолжается».** Пока курсор показан, `level.main_input_receiver()` не `nil` (это окно панели); без `owns` режим примет его за чужое окно и закроется при первом показе курсора.
- **`destroy(id)` — в `on_unload`.** Окна и строки списков живут до конца Lua-состояния; `addon_reload` снимает их по `owner` сам.
- **`spec.ui = true` не обязателен.** Старый spec без `ui` остаётся совместимым; `ui = true` нужен, когда хотите строить рамки, кнопки и поля через `addons.ui` поверх того же XML.
- **Весь текст — по id строк.** Подсказки курсора берутся из общих `st_gw_mode_panel_hint_*`; для своих названий, подписей и подсказок заведите id и переводы в `text\rus` и `text\eng`.
- **Цвета** — таблица `P.COLORS` (`row`, `dim`, `sel`, `ok`, `bad`, `force`). Эти имена принимают `P.set_color` и `color` в `P.set_status`. С `spec.ui = true` им соответствуют цвета темы `ink`, `muted`, `gold`, `green`, `red`, `light`. У подписи из `wnd.view` применяются её правила `caption`, а `sel` и `dim` включают состояния `selected` и `disabled`. Элемент списка с `dim = true` рисуется приглушённым («недоступно»). [Подписи XML-view](#xml-view-по-xml-аддона)
- **Ввод текста сервис разбирает сам:** пока идёт ввод, `spec.on_key` не зовётся (Esc отменяет ввод, остальное — текст поля). `P.is_typing()` нужен, только если режим сам читает клавиши в обход `on_key`.
- **Лог** — `utils.debug` с префиксом `[mode_panel]`: `panel my_mode_panel: built for my_mode`, `panel: typing into a field`.

Рабочие примеры — «Обустройство баз» (`gwd_base_building`) и редактор раскладки `gwd_level_editor` (`gwd_level_editor_panel.script`: вкладки, поля ввода, каталог с картинками моделей).

## Направленные маршруты по игровому графу

`game_graph():routes_from(source, targets, paths)` выполняет один синхронный поиск Дейкстры по текущему графу. Передайте ID вершины **игрового** графа, плотный массив из максимум 65535 ID вершин и логическое значение. Стоимость складывается из весов направленных рёбер. Поиск пропускает недоступные вершины. Индивидуальные маски местности отрядов, локальные препятствия и дипломатия в расчёт не входят.

Результат содержит стоимость по ID достижимой цели, включая ноль для самой исходной вершины, если она в списке. Неверные и недостижимые цели отсутствуют. Неверный или недоступный старт даёт пустую таблицу. При `paths=true` идите по `result.parents[v]` от цели к старту. Общие участки хранятся один раз. Для получения только стоимости передайте `false`. Объединяйте цели с общим стартом и сбрасывайте кэш при загрузке и изменениях доступности.

```lua
local result = game_graph():routes_from(origin, {destination}, true)
if result[destination] then
  local v = destination
  while v ~= origin do
    v = result.parents[v]
  end
end
```
