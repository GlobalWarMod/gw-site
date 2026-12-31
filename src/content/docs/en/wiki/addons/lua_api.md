---
title: "Addons: addons.* reference"
description: "addons is the gamedata\\scripts\\addons.script module, the public facade for addons. Call addons., not the internal modules (gwhooks, gwoptions, gwregistry, gwslots): their structure…"
sidebar:
  label: "addons.* reference"
  order: 12
importedUpdated: 2026-11-27
---

## General rules

`addons` is the `gamedata\scripts\addons.script` module, the public facade for addons. Call `addons.*`, not the internal modules (`gw_hooks`, `gw_options`, `gw_registry`, `gw_slots`): their structure may change, while the facade signatures stay stable.

- **Errors are not thrown.** A wrong call writes a warning to the log (`utils.warn`) and returns `false` or `nil`. The exception is `register_keybind` with a non-existent action of the correct form (`"kCUSTOM99"`): in a build where luabind checks errors, accessing such an action is a Lua error that aborts `on_load` (the addon becomes `failed`). In a build without checks, it is a normal refusal with a warning.
- **The owner** of a registration is determined by one rule for hooks, options, tabs, buttons, and registries: `opts.owner` (for `options.register_tab`, `register_pda_tab`, `register_menu_button`, `register_menu_track`, `register_faction_editor_tab`, `register_appearance_panel`, `register_game_mode`, `register_challenge` also `def.owner`) → the addon whose `on_load`, `on_register_classes`, or `on_slot_active` (for a slot provider) is running now → `unknown`. `addons.loading_addon()` returns an id only during `on_load`. In `on_register_classes` and `on_slot_active` it is `nil`, but the owner is still that addon. Outside these calls (in `on_game_start`, callbacks, on a timer), without `opts.owner` the owner is `unknown`, so pass `opts.owner = "<addon id>"`. Exceptions: game modes, challenges, routes, level layouts, `addons.timer`, and `profile_zone` outside `on_load` identify the addon by the module they were called from (if that fails, `unknown`). For registrations of the base game, the owner is `core`.
- **Names** of conditions, effects, schemes, and binds must start with `<addon id>_`. Otherwise you get a warning (there is no check for the `unknown` owner). Classes get no warning, but the rule is the same.
- **Lifetime** lasts until the end of the Lua state. In a new state everything is empty, and `on_load` registers again. The console command `addon_reload <id>` reloads an addon and removes the registrations of that addon, whether they have it as the owner or a function from its module (see "[Addon reload](../lua/#reloading-an-addon-addon_reload)"). Classes stay.
- **Addon functions are called in a protected way.** A Lua error in a hook callback, condition, effect, bind, `on_click` and `visible` of a menu button, `create` of a PDA tab and of a settings window, an option callback (`on_change`, `on_accept`, etc.), or a Faction Editor tab function (`build`, `refresh`, `save`, `discard`, `on_faction_*`, `on_reset_all`, `ctx.on` callbacks) with an owner other than `core` is written to the log as `! [addon:<id>] <what failed> failed:` with a stack trace. The game gets a safe value (a condition and `visible` get `false`, `create` gets `nil`, a hook is called without it, anything else gets nothing) and goes on. The addon is not marked, and the next call goes into its function again. Not protected: schemes, classes, option fields whose result is used (`get_value`, `default`, `precondition`, `on_init_texture`), and hooks with `opts.unsafe = true`. The table of values and the log lines are in "[Protected callback calls](../lua/#protected-callback-calls)".

## All functions

| Function | Returns | Section |
|---|---|---|
| `addons.lua_entries()` | array of Lua parts | [Lua parts](#addon-lua-parts) |
| `addons.loading_addon()` | id or `nil` | same |
| `addons.is_loaded(id)` | `bool` | same |
| `addons.is_failed(id)` | `bool` | same |
| `addons.list()` | array of addons, `complete` | [Cross-addon API and the addon list](#cross-addon-api-and-the-addon-list) |
| `addons.get(id)` | addon or `nil` | same |
| `addons.api_version()` | `"MAJOR.MINOR.PATCH"` or `nil` | same |
| `addons.export(name, tbl, opts)` | `bool` | same |
| `addons.import(name, opts)` | proxy or `nil` | same |
| `addons.exports()` | array of exports | same |
| `addons.state([id], opts)` | save object or `nil` | [Addon data in the save](#addon-data-in-the-save) |
| `addons.relations.get / set / change / reset / list` | see the section | [Faction relations](#faction-relations) |
| `addons.companions.*`, `addons.squads.*`, `addons.trade.*` | see the section | [Companions, squads, trade](#companions-squads-trade) |
| `addons.surge.start / stop / is_started(kind)` | `bool` | [Cancelling a surge](#cancel-a-surge-and-a-psi-storm-surge_on_before_start) |
| `addons.hook(target, fn, opts)` | handle or `nil` | [Hooks](#hooks) |
| `addons.hook_before(target, fn, opts)` | handle or `nil` | same |
| `addons.hook_after(target, fn, opts)` | handle or `nil` | same |
| `addons.unhook(handle)` | `bool` | same |
| `addons.unhook_owner([owner])` | number of removed hooks | same |
| `addons.list_hooks([target])` | array or table | same |
| `addons.NIL` | marker "return `nil`" for `hook_after` | same |
| `addons.timer.on / start / stop / remaining / list` | see the section | [Addon timers](#addon-timers-addonstimer) |
| `addons.profile_zone(name, fn, ...)` | results of `fn` | [Time measurement](#time-measurement-addonsprofile_zone) |
| `addons.profile_report / profile_dump / profile_reset / profile_enable` | see the section | same |
| `addons.options.register_tab(def, opts)` | `bool` | [Options](#settings-window-options) |
| `addons.options.register(tab_id, desc, opts)` | `bool` | same |
| `addons.options.patch("tab:option", fields, opts)` | `bool` | same |
| `addons.options.get("tab:option")` | value or `nil` | same |
| `addons.options.get_tabs()` | array of tabs | same |
| `addons.options.set("tab:option", value)` | `bool`, reason | same |
| `addons.options.get_tab(tab_id)` | copy of the tab or `nil` | same |
| `addons.options.get_desc("tab:option")` | copy of the description or `nil` | same |
| `addons.register_pda_tab(def, opts)` | `bool` | [PDA tabs](#pda-tabs) |
| `addons.pda_open_tab(id)` | `bool` | same |
| `addons.pda_active_tab()` | id or `nil` | same |
| `addons.register_menu_button(def, opts)` | `bool` | [Menu buttons](#main-menu-buttons) |
| `addons.register_game_mode(def, opts)` | `bool`, reason | [New game modes](#new-game-modes) |
| `addons.unregister_game_mode(id, opts)` | `bool` | same |
| `addons.game_modes()` | list of `{id, owner, order, title, art}` | same |
| `addons.game_mode()` | id of the mode of the running game or `nil` | same |
| `addons.game_mode_params()` | table of start parameters | same |
| `addons.game_mode_rule(name, ...)` | value of the rule of the running mode (by default, the value of the regular game) | [Mode rules](#mode-rules-rules) |
| `addons.route_load(file, section)` | route id or `nil` | [Routes](#routes-addonsroute_) |
| `addons.route_points(id)` | points `{vertex, position}` or `nil` | same |
| `addons.route_follow(squad_id, id, target)` | `bool` | same |
| `addons.route_stop(squad_id)` | — | same |
| `addons.route_state(squad_id)` | `{route, target, step, done}` or `nil` | same |
| `addons.route_define(id, points \| ltx_text[, section])` | `id` or `nil` | [Routes](#routes-addonsroute_) |
| `addons.route_undefine(id)` | — | same |
| `addons.layout_load(file[, opts])`, `addons.layout_load_text(text, name[, opts])` | `id` or `nil, reason` | [Level layout](#level-layout-addonslayout_) |
| `addons.layout_unload(id)`, `addons.layouts()`, `addons.layout_levels(id)` | `bool` / list / list | same |
| `addons.layout_point(id, name[, level])`, `addons.layout_points(id[, level[, tag]])`, `addons.layout_area(...)`, `addons.layout_areas(...)` | point/area or list | same |
| `addons.layout_route(id, name[, level])`, `addons.layout_routes(id[, level])` | `route id, props` or `nil, reason` / list of names | same |
| `addons.layout_patrol(id, name)`, `addons.layout_patrols(id[, level])` | path name or `nil` / list of names | same |
| `addons.layout_smarts(id[, level])`, `addons.layout_smart(id, name[, level])`, `addons.layout_smart_object(id, name[, level])` | smart records / record / object or `nil` | same |
| `addons.layout_decor(id[, level])`, `addons.layout_decor_object(id, key)`, `addons.layout_decor_enable(id, on)` | entries / object or `nil` / `bool` | same |
| `addons.layout_bound(...)`, `addons.layout_bounds(...)`, `addons.layout_inside(...)`, `addons.layout_bounds_at(...)`, `addons.layout_bound_objects(...)` | outline / list / `bool` / list | "[Bounds](#contours-bound)" in the "Level layout" section. The events `layout_bound_on_enter` / `layout_bound_on_leave` are there too |
| `addons.layout_in_area(...)`, `addons.layout_area_objects(...)`, `addons.layout_point_use(...)`, `addons.layout_point_prop(...)`, `addons.layout_point_prop_object(...)` | `bool` / list / object | "[Areas](#areas-enter-and-leave)" and "[Usable points](#usable-points-use-and-an-object-on-a-point-prop)" in the "Level layout" section. The events `layout_area_on_enter` / `layout_area_on_leave`, `layout_point_on_focus`, `layout_point_on_use` are there too |
| `addons.register_challenge(def, opts)` | `bool`, reason | [Challenges](#challenges) |
| `addons.unregister_challenge(id, opts)` | `bool` | same |
| `addons.challenges()` | list of challenges | same |
| `addons.challenge(id)` | description or `nil` | same |
| `addons.challenge_is_completed(id)` | `bool` | same |
| `addons.challenge_active()` | id and result or `nil` | same |
| `addons.challenge_complete()` | `bool` | same |
| `addons.challenge_fail()` | `bool` | same |
| `addons.register_menu_track(def, opts)` | `bool` | [Main menu music](#main-menu-music) |
| `addons.register_faction_editor_tab(def, opts)` | `bool` | [Faction Editor](#faction-editor-tabs) |
| `addons.register_appearance_panel(def, opts)` | `bool` | [Appearance window details](#appearance-window-panels) |
| `addons.register_hud_widget(def, opts)` | `bool` | [HUD widgets](#hud-widgets) |
| `addons.unregister_hud_widget(id)` | `bool` | same |
| `addons.hud_widget(id)` | window or `nil` | same |
| `addons.hud_widgets()` | array of widgets | same |
| `addons.hud_window(xml_file)` | window, `CScriptXmlInit` | same |
| `addons.register_notification(def, opts)` | `bool` | [On-screen notifications](#on-screen-notifications) |
| `addons.unregister_notification(id)` | `bool` | same |
| `addons.notify(type_id, opts)` | notification `n` or `false` | same |
| `addons.notify_dismiss(n)` | `bool` | same |
| `addons.notify_clear()` | — | same |
| `addons.notifications()` | array of types | same |
| `addons.register_item_menu(def, opts)` | `bool` | [Item menu entries](#item-menu-entries-addonsregister_item_menu) |
| `addons.unregister_item_menu(id)` | `bool` | same |
| `addons.item_menus()` | array of entries | same |
| `addons.item_menu_add(id, text)` | `bool` | same |
| `addons.register_companion_menu(def, opts)` | `bool` | [Companion command menu](#companion-command-menu) |
| `addons.register_companion_menu_column(def, opts)` | `bool` | same |
| `addons.unregister_companion_menu(id)` | `bool` | same |
| `addons.companion_menus()` | array of entries | same |
| `addons.companion_menu_add(id, text, column)` | `bool` | same |
| `addons.encyclopedia_unlock(section, opts)` | `bool`, reason | [PDA encyclopedia](#pda-encyclopedia) |
| `addons.encyclopedia_is_unlocked(section)` | `bool` | same |
| `addons.encyclopedia_show([section])` | `bool` | same |
| `addons.map_spot_hint_provider(id, spot_type, fn_name)` | `bool` | [Spot hint after loading](#marker-hint-after-a-load) |
| `addons.register_condition(name, fn, opts)` | `bool` | [Conditions and more](#conditions-effects-schemes-keybinds-classes) |
| `addons.register_effect(name, fn, opts)` | `bool` | same |
| `addons.register_scheme(name, module, stype, opts)` | `bool` | same |
| `addons.register_keybind(name, key, fn, opts)` | `bool` | same |
| `addons.register_class(def, opts)` | `bool` | same |
| `addons.list_registrations([kind])` | array or table | same |
| `addons.register_task(task_id, def, opts)` | `bool` | [Quests](#quests) |
| `addons.register_task_slots(task_id, n, def, opts)` | `bool` | same |
| `addons.register_task_functor(name, fn, opts)` | `bool` | same |
| `addons.register_task_status_functor(name, fn, opts)` | `bool` | same |
| `addons.tasks.give / get / status / info / is_available / list / ...` | see the section | same |
| `addons.register_dialog(def, opts)` | `bool` | [Addon dialogs](#addon-dialogs) |
| `addons.unregister_dialog(id)` | `bool` | same |
| `addons.addon_dialogs()` | array of `{id, owner, slot, built}` | same |
| `addons.register_map_menu(def, opts)` | `bool` | [PDA map menu](#pda-map-menu) |
| `addons.unregister_map_menu(id)` | `bool` | [PDA map menu](#pda-map-menu) |
| `addons.map_menus()` | array of `{id, owner, order}` | [PDA map menu](#pda-map-menu) |
| `addons.register_map_click(def, opts)` | `bool` | [Map clicks](#map-clicks-addonsregister_map_click-and-the-map_on_click-event) |
| `addons.unregister_map_click(id)` | `bool` | same |
| `addons.map_clicks()` | array of `{id, owner, button, order}` | same |
| `addons.register_inventory_arranger(def, opts)` | `bool` | [Order and filter of inventory lists](#order-and-filter-of-the-inventory-window-lists-addonsregister_inventory_arranger) |
| `addons.unregister_inventory_arranger(id)` | `bool` | same |
| `addons.inventory_arrangers()` | array of `{id, owner, order}` | same |
| `addons.inventory_reload()` | `bool` | same |
| `addons.register_spawner_category(def, opts)` / `_group` / `_rule` / `_tab` / `_action` | `bool` | [Debug spawner](#debug-spawner) |
| `addons.unregister_spawner_category(id, opts)` / `_group` / `_rule` / `_tab` / `_action` | `true` or `false, reason` | same |
| `addons.spawner_open(tab)`, `spawner_spawn(section, count, target)`, `spawner_catalog()`, `spawner_teleport(pos, lvid, gvid)` | see the section | same |
| `dialog_manager.register_surrender_dialog_extension(fn)` | `bool` | [Surrender dialog extension](#extending-the-wounded-surrender-dialog) |
| `addons.has_engine_event(name)` | `bool` | [Events for quests](#events-for-quests-smart-terrain-attack-leader-death-surge-deal) |
| `addons.trade_partner()` | `game_object` or `nil` | same |
| `addons.slots()` | table of slots | [Slots](#slots) |
| `addons.slot_active(slot)` | provider id or `nil` | same |
| `addons.slot_select(slot, provider, action)` | `bool` | same |
| `addons.slot_pending()` | `bool` | same |
| `addons.slot_conflicts()` | array of file conflicts | same |
| `addons.merges()` | array of merge files | [File merging](#file-merging) |
| `addons.merge_summary()` | summary table | same |
| `addons.user_data([id])` | storage object or `nil, err` | [Addon files (the game appdata folder)](#addon-files-the-games-appdata-folder) |
| `addons.achievements.add(counter_id, n)` / `raise(counter_id, value)` | `bool` | [Achievements](#achievements-addonsachievements) |
| `addons.achievements.unlock(id)` / `get(id)` / `register_file(path)` / `emit(source, n, fields)` / `emit_max(source, value, fields)` / `open(menu)` | `bool` / state table or `nil` / number of counters | same |
| `addons.register_achievement(def, opts)` / `register_achievement_counter` / `register_achievement_category` / `register_achievement_source` | `bool[, reason]` | same |
| `addons.unregister_achievement(kind, id, opts)` | `bool[, reason]` | same |
| `addons.register_key_group(def, opts)` | `bool` | [Key groups](#key-groups-in-controls) |
| `addons.key(name[, slot])` | key code or `nil` | same |
| `addons.key_is(name, dik)` | `bool` | same |
| `addons.key_text(name)` | string | same |
| `addons.key_name(dik)` | string | same |
| `addons.key_groups()` | array of groups | same |
| `addons.register_command(name, fn, help, opts)` | `bool`, reason | [Addon console commands](#addon-console-commands) |
| `addons.unregister_command(name, opts)` | `bool`, reason | same |
| `addons.list_commands()` | array of commands | same |
| `addons.register_imgui_tool(def, opts)` | `bool`, reason | [ImGui tools](#imgui-tools) |
| `addons.unregister_imgui_tool(id, opts)` | `bool`, reason | same |
| `addons.imgui_tool_set_open(id, open, opts)` | `bool` | same |
| `addons.imgui_tool_is_open(id)` | `bool` | same |
| `addons.imgui_tools()` | array of tools | same |
| `addons.imgui_editor_state([state])` | `"hidden"` / `"full"` / `"light"` | same |
| `addons.imgui_available()` | `bool` | same |
| `addons.mode_panel()` | the `gw_mode_panel` module | [Mode panel](#mode-panel-addonsmode_panel) |
| `addons.ui.<field>` | the kit: `screen / screens / release`, constructors and tables | [The mod's UI kit for addons](#the-mods-ui-kit-for-addons-addonsui) |
| `ui.<Name>(...)` — only inside `draw(ui, tool)` | value, `changed` / `bool` | [ui functions](#ui-functions) |

### Engine tables for Lua

Besides the `addons` facade, the engine puts global tables into every Lua state. You can call them from any addon script. A plugin has the same buses (Plugin API pages).

| Function | Returns | What it does |
|---|---|---|
| `event_bus.subscribe(name, handler[, throttle_ms \| opts])` | subscription id \| `nil` | subscribes to an event bus event. `handler` is a function or an object with a method named `name`. `opts = {throttle_ms, object, once, priority}`: `object` limits delivery to broadcasts about this online object (an object, a server object, or an id; if it is not online, there is no subscription and the log gets a line), `once = true` removes the subscription after the first call, `priority` means a higher value goes first among Lua subscribers (default `0`). The same function on the same event (with the same `object`) is the same subscription, and the options are replaced |
| `event_bus.unsubscribe(id)`, `event_bus.unsubscribe(name, handler)` | `bool` | removes a subscription |
| `event_bus.emit(name, ...)` | — | synchronously broadcasts an event to Lua and plugin subscribers. An event that the engine is sending right now is not broadcast from Lua (it would arrive twice) |
| `event_bus.declare(name[, schema])` | — | declares your own event and, optionally, an argument schema |
| `event_bus.schema(name)` | schema string \| `nil` | the argument schema of an event |
| `event_bus.has_subscribers(name)` | `bool` | whether Lua or plugin subscribers exist now (the `object` and `throttle_ms` filters are not counted) |
| `event_bus.list()` | array of `{name, declared, schema, lua_subscribers, native_subscribers, batch_subscribers, builtin, engine, emits}` | all event bus events (the data of the console command `event_list`) |
| `data_bus.get(key[, default])` | value \| `default` | the value of a data bus key. Object ids arrive as objects (`nil` if the object is offline), an array arrives as a new copy table |
| `data_bus.set(key, value[, persistent])` | `bool` | writes a value. `value = nil` erases the key. It stores numbers, strings, `bool`, objects, and array tables `1..n` of such values. Any other table or a function gives `false`. `persistent = true` writes the key to the save (and it stays persistent even if you later write without the flag) |
| `data_bus.erase(key)`, `data_bus.has(key)` | `bool` | erases (`true` means the key existed); checks whether the key exists |
| `data_bus.keys([prefix])` | array of keys | keys with the prefix (all keys without it), in alphabetical order |
| `data_bus.info(key)` | `{persistent, writer}` \| `nil` | who wrote the key last ([below](#who-wrote-a-data_bus-key-data_businfo)) |
| `timer_bus.start(key, event, delay[, period[, flags[, ...]]])` | `bool` | a timer: after `delay` seconds it sends the event `event` with the arguments `name, key, ...` (`name` is the key without `"<owner>/"`). `period` is the repeat interval (`nil` means one-shot). `flags` are `timer_bus.REAL_TIME` (level time) and `timer_bus.PERSISTENT` (saved). After `flags` you can pass up to 16 values of your own. Without a game (`on_load`, `on_game_start`, the main menu) it returns `false` |
| `timer_bus.stop(key)` | `bool` | deletes a timer (`true` means it existed) |
| `timer_bus.remaining(key)` | seconds \| `nil` | how much is left; `nil` means there is no timer |
| `timer_bus.list([prefix])` | array of `{key, owner, name, event, remaining, period, persistent, real_time, lua, waiting, arg_count}` | timers with the key prefix, sorted by key |
| `plugins.call(name, ...)` | result \| `nil, err` | calls the plugin function `"<addon id>.<name>"`. `err` is `"not_found"`, `"invalid_argument"`, `"crashed"`, or the error code of the function |
| `plugins.has(name)` | `bool` | whether a plugin exports such a function right now |
| `plugins.version(addon_id)` | `"MAJOR.MINOR.PATCH"` \| `nil` | the Plugin API version the addon's plugin was built with |
| `addon_perf.*` | see the section | handler time of events per addon ([below](#addon-time-on-the-bus-addon_perf)) |
| `addon_lua.list()`, `addon_lua.addons()`, `addon_lua.api_version()`, `addon_lua.entries()`, `addon_lua.module_owner(module)`, `addon_lua.file_owner(alias, name)`, `addon_lua.section_owner(section)` | see the description | raw data about Lua parts and addons. Use the facade `addons.lua_entries()`, `addons.list()`, `addons.api_version()` instead. `entries()` is `{[lowercase module] = addon id}` for all addons with `[lua] entry` (including inactive ones). `module_owner(module)` is the id of the addon whose layer provides `scripts\<module>.script` and does not use it to replace a script of the base game or another addon; `""` means there is none. `file_owner(alias, name)` tells who provides the file `<alias>\<name>` from the FS index (for example `addon_lua.file_owner("$game_meshes$", "dynamics\\box\\box_wood_01.ogf")`; in a Lua string the backslash is doubled): the addon id, the layer id for a layer without an addon, `"base"` for the base game, `""` if there is no file. `section_owner(section)` is the id of the addon whose DLTX patch of `system.ltx` (`mod_system_*.ltx` and its `#include`) declared the section `[section]` (if there are several patches, the last one); `"base"` means a section from the `system.ltx` tree without a patch, and `""` means the section is not in `system_ini()` or the owner is unknown (after the layers are remounted, the engine forgets which patch declared what). `file_owner` and `section_owner` exist only in the new engine build: check `addon_lua.file_owner ~= nil` |
| `addon_slots.*`, `level_pack.*` | see the section | slots and location packs. Use `addons.slots()`, `addons.slot_select()`, and others ([Slots](#slots)); for packs, see "[Location packs](../location_packs/)" |
| `alife_save.skipped_objects()` | `{[id] = section}` | objects the engine skipped when loading the last save (sections of a disabled addon). The same arrives as the event `on_save_objects_skipped` |

More details: "[Lua API: the event_bus table](../../plugins/api/events/#lua-api-the-event_bus-table)", "[Lua API: the data_bus table](../../plugins/api/data/#lua-api-the-data_bus-table)", "[Lua API: the timer_bus table](../../plugins/api/timers/#lua-api-the-timer_bus-table)", "[plugins.call, plugins.has, and plugins.version](../../plugins/api/script/#pluginscall-pluginshas-and-pluginsversion)". It is easier to set timers with an addon key through the facade [`addons.timer`](#addon-timers-addonstimer).

```lua
-- Your own event and a shared data key for other addons and plugins
function on_game_start()
  -- "Ns": a number and a string. Without a declaration, subscribing and emitting write a warning to the log
  event_bus.declare("my_addon_on_scan", "Ns")
  -- you need the id to remove the subscription later
  local id = event_bus.subscribe("my_addon_on_scan", function(power, zone)
    -- in the log (with -logs): [addon:my_addon] scan 42 in zone_a
    utils.debug("[addon:my_addon] scan %s in %s", power, zone)
  end)
  -- Lua and plugin subscribers get 42 and "zone_a"
  event_bus.emit("my_addon_on_scan", 42, "zone_a")
  event_bus.unsubscribe(id)         -- true: the subscription existed

  -- a key with the addon prefix; true - written to the save
  data_bus.set("my_addon/scan_power", 42, true)
  -- 42; another addon or plugin reads it the same way
  local power = data_bus.get("my_addon/scan_power", 0)
end
```

## Addon Lua parts

```lua
-- Lua parts ([lua] entry) of active addons, in addon order:
-- { {id, version, path, type, entry,
--    state = "loaded" | "failed" | "pending", reason}, ... }
-- pending - on_load has not been called yet. reason - only for failed: "no module",
-- "no on_load", "dependency <id> failed", the error text,
-- "on_game_start of <module>: <error>", or the reason why an addon_reload failed
local list = addons.lua_entries()

-- id of the addon whose on_load is running now, otherwise nil (in on_register_classes and on_slot_active - nil)
addons.loading_addon()
-- true: on_load of the my_lib addon succeeded in this Lua state (even when
-- on_game_start of its module failed later: its state is "failed")
addons.is_loaded("my_lib")
-- true: the Lua part of my_lib did not load (on_load failed, a dependency failed) or
-- on_game_start of its module failed; the reason is the reason field in addons.lua_entries()
addons.is_failed("my_lib")
```

To check a dependency on another addon in Lua, use `addons.is_loaded(id)`. A dependency addon from `depends` goes earlier in the order, so its `on_load` has already run before yours.

## Hooks

A hook changes the behavior of a function of the base game or of another addon without copying its script. Several hooks on one function work together.

```lua
-- target - a path from the global table, separated by dots:
--   "module.function"           - a module function ("xr_conditions.is_day")
--   "module.Table.function"     - a function in a nested table, any depth
--   "module.Class.method"       - a method of a Lua class ("ui_main_menu.main_menu.InitControls")
--   "function" or "_G.function" - a global function
-- The module from the first part is loaded if it is not loaded yet.

-- around: fn(next, ...) - next(...) calls the next link (at the end, the original
-- function). You can change the arguments and the result, or not call next (cancel the call).
local h = addons.hook("gw_registry.get_menu_tracks", function(next, ...)
  local list = next(...)            -- the original result
  return list                       -- what fn returns is what the caller gets
end)

-- before: fn(...) before the call; for a method, self is the first argument. The result of fn
-- is discarded and you cannot cancel the call; you can only change the contents of passed tables.
addons.hook_before("ui_main_menu.main_menu.InitControls", function(menu)
  utils.debug("[addon:my_addon] the main menu is built")
end)

-- after: fn(result, ...) after the call; ... are the call arguments. A non-nil value replaces the first
-- result (the other results stay).
addons.hook_after("xr_conditions.is_day", function(result, actor, npc)
  return result                     -- nil would also leave the result as is
end, { order = 10 })

addons.unhook(h)                    -- remove a hook by the handle that hook* returned
```

`opts`:

| Field | Default | Meaning |
|---|---|---|
| `owner` | the addon of the current `on_load` | the owner for `list_hooks` and warnings |
| `order` | `0` | the order in the chain: lower means outer (called first). With equal values, the one registered earlier is outer. So a `before` with a lower `order` runs earlier, and an `after` with a lower `order` runs later |
| `replace` | `false` | only for `hook`: the hook takes the place of the original function and gets it as `next`. Of several `replace` hooks, one is in effect: the one with the higher `order`, or the later one if equal. The others are not called, and the log gets a conflict with the list of owners |
| `unsafe` | `false` | `true` means the hook is called directly, without a protected call: its Lua error becomes an error of the function itself. For hooks on functions the game calls very often |

**An error in a hook.** An addon hook (owner other than `core`, without `unsafe`) is called in a protected way. A Lua error in it is written to the log as `! [addon:<id>] <kind> hook on '<target>' (...) failed:` with a stack trace, and the function keeps working. `before`: the call goes on as without the hook. `after`: the result passes through unchanged. `around` and `replace`: if the error happens before the `next` call, the next link (for `replace`, the original function) is called with the original arguments. If it happens after, what `next` returned is returned. An error from inside `next` (in the base game or in an unprotected hook below) is not swallowed and goes on. For details, see "[Protected callback calls](../lua/#protected-callback-calls)".

The protection costs tens of nanoseconds per call (`before` and `after` ~30 ns, `around` ~150 ns). For a hot function you can turn it off:

```lua
-- unsafe = true: the hook is called directly, without protection. A Lua error in it
-- becomes an error of xr_conditions.is_day itself (the condition {=is_day}, which the base game
-- checks very often), so keep the code of such a hook short.

-- addon state; for example, an addon option or effect turns it on
local my_addon_night_mode = false

function on_load(ctx)
  addons.hook_after("xr_conditions.is_day", function(result, actor, npc)
    -- result - what the original function returned; nil - leave as is
    if my_addon_night_mode then
      -- in the addon's "night mode", day never comes for the logic
      return false
    end
    return nil                      -- otherwise we change nothing
  end, { unsafe = true })
end
```

`addons.list_hooks(target)` is an array of `{owner, kind = "around" | "before" | "after", order, seq, replace, active, protected, target, handle}` from the outside in. `protected = true` means the hook is called in a protected way (`false` for base game hooks, with `unsafe`, and on an engine without a protected call). `handle` is the same object that `hook*` returned, and you can pass it to `unhook`. Without an argument, it is a `target → array` table. An unknown target gives `{}`.

**Returning `nil` from `hook_after`.** A plain `nil` from an after hook means "the result stays as it was". To make the first result exactly `nil`, return the marker `addons.NIL` (the other results do not change):

```lua
-- Example: a base game function returns an object or nil; the addon hides the object
-- that it marked as hidden itself.
addons.hook_after("my_lib.find_stash", function(stash, id)
  if stash and my_addon_hidden[id] then
    return addons.NIL               -- the caller gets nil, not stash
  end
  return nil                        -- plain nil: the result stays as it was
end)
```

**Removing all your hooks.** `addons.unhook_owner(owner)` removes all hooks of the owner `owner` and returns their number. Use it, for example, when an addon turns off its feature with an option and does not want to keep every handle:

```lua
-- The option is off: remove all hooks of the addon. Without an argument, the owner is determined
-- by the general rule (works only in on_load); from a callback, pass your id.
local removed = addons.unhook_owner("my_addon")
utils.debug("[addon:my_addon] %d hook(s) removed", removed)
```

The owner `core` (base game hooks) and `unknown` (hooks of different addons without `owner` outside `on_load`) cannot be removed this way: you get `0` and a warning. Hooks are removed by the `owner` field, not by the addon module (as with `addon_reload`).

**Extension point: artefact degradation.** `artefact_degradation.degrade_factor(arte)` is the multiplier of the degradation speed of an artefact on the belt (`arte` is a `game_object`). The base game returns `1`, so the behavior does not change. Both the regular timer degradation and the degradation from hits (`actor_on_before_hit`) are multiplied by the result (`0` means no degradation, `2` means twice as fast). You change it with a `hook_after` hook:

```lua
-- The addon slows artefact degradation by half while its option is on.
-- result - what the base game (1) or the previous hook returned; arte - the artefact on the belt
addons.hook_after("artefact_degradation.degrade_factor", function(result, arte)
  if not addons.options.get("my_addon:slow_degrade") then
    return nil                  -- the option is off: the result stays as it was
  end
  return result * 0.5           -- the multiplier is applied to the result of other hooks
end)
```

Limitations:

- A refusal (`nil` and a warning) happens when: `target` is not a string, `fn` is not a function, the path is not found, the end of the path is not a function, the second-to-last link is userdata (for example `db.actor`), or the class method is implemented in C++ (not overridden in Lua).
- References saved before the hook are not intercepted: `local f = module.func` and functions already passed to `RegisterScriptCallback`.
- Methods of a base Lua class are copied into the derived class when it is declared, so put the hook on the class whose method is called.

## Settings window options

```lua
function on_load(ctx)
  -- Your own tab. caption is a string id (by default "ui_mm_<id>").
  -- The values of an addon tab are in axr_options.ltx, section [<owner>] (here [my_addon]).
  -- A tab of an addon always lands in the "Addons" category of the second panel
  addons.options.register_tab{
    id = "my_addon", caption = "st_my_addon_opt_tab", order = 900, category = "addons"
  }

  -- Tab rows. The label is the string "ui_mm_<id>", the hint is "ui_mm_<id>_hint";
  -- label_id / hint_id replace only <id> in these names
  -- (label_id = "my_label" -> "ui_mm_my_label")
  addons.options.register("my_addon", {
    id = "my_addon_enabled", typ = "check", default = true
  })
  addons.options.register("my_addon", {
    id = "my_addon_radius", typ = "track", default = 50, min = 10, max = 200
  })

  -- A row in a base tab; opts.after / opts.before is the id of the neighbor row
  -- (if there is none - to the end, with a warning)
  addons.options.register("gameplay", {
    id = "my_addon_hardcore", typ = "check", default = false
  })

  -- Editing someone else's option: regular fields are replaced, callbacks (on_change, on_accept, ...)
  -- are chained after the base ones. A patch of a row of a legacy base tab (here interface)
  -- is applied when the settings window builds the tab.
  addons.options.patch("interface:pda_smart_icons_size", { max = 80 })
end

function on_game_start()
  -- Reading: "tab:option". The default value is taken
  -- from the registration (patch included)
  local enabled = addons.options.get("my_addon:my_addon_enabled")
end
```

`register_tab(def, opts)`:

| `def` field | Default | Meaning |
|---|---|---|
| `id` | — (required, no `:`) | the tab id; a duplicate is refused |
| `caption` | `ui_mm_<id>` | the string id of the button label |
| `title` | = `caption` | the window title |
| `order` | `10000` | the order of buttons; base tabs have 100…1200 |
| `owner` | by the general rule (see "[General rules](#general-rules)") | the tab owner; a synonym of `opts.owner`. If both are set, `opts.owner` wins. The default `config` section depends on the owner |
| `config` | `axr_options.ltx`, section `[<owner>]` (owner `unknown`: `[<tab id>]`) | `{ file = <ltx name \| ini_file_ex \| function>, section = <section> }` |
| `create` | — | a function that returns the tab window (without it, a generic tab built from registry rows). The window must have `InitControls(x, y, xml, handler, def)` and set `handler["<id>_scroll_v"]` |
| `xml_section` | `tab_generic` | the section of `ui_mm_opt.xml` with the row templates of the tab. An addon tab uses `tab_generic` even with `create` (`tab_<id>` is only for base tabs). The addon adds its own section with an XMLOverride patch of `ui_mm_opt.xml` and `ui_mm_opt_16.xml` and names it here |
| `category` | for an addon tab it is always `addons` | the panel of the window: `video`, `sound`, `game`, `controls`, `interface`, `alife`, `optimizations`, `addons`. A tab of an addon (owner is not `core`) lands in "Addons" whatever it asks for - that is the only place where the settings of addons live |
| `button` | not used | kept for compatibility: the window makes the rows of the panels from `caption` itself, the button named here is ignored |
| `split` | — | cuts the tab into subsections of the second panel: an array `{id, from = <id of the anchor row>, caption}`. The rows of the tab are built as usual and then cut by the `from` anchors; every part is a row of the second panel with its own window of the generic tab (it is not in `get_tabs`: a part is not registered). The base tab itself is not shown. The subsections of "Interface" are made this way: PDA, Inventory, HUD, Fonts, Hitmarkers |


The settings window has two panels and the tab area (layout: `plans/options_window/analysis.md`). The first panel holds the categories (`category`): `video`, `sound`, `game`, `controls`, `interface`, `alife`, `optimizations`, `addons`; the second one holds the tabs of the chosen category, in `order`. A tab of an addon is always in the "Addons" category and makes no buttons of its own: the panel scrolls by itself. The `gw_tab_slot_*` slot buttons and the pager are gone, `gw_options.SLOT_BUTTONS` and `SLOT_TAB_PREFIX` are removed.

`register(tab_id, desc, opts)` adds one row (`desc` is a table) or several columns of one row (an array of tables). A duplicate `"tab:id"` is refused. You can register a tab after its rows. Rows of an unregistered tab are not shown.

The [slot pages](../slots/) are under Appearance. Their registry keys are `appearance`, `appearance_sound` and `appearance_weather`.

Legacy base tabs (`video`, `controls`, `interface`, `mutants`, `weather`, `optimizations`) create their rows when the settings window is built. So the registry learns their ids only after the window is opened for the first time in this Lua state. An addon row with the row id of such a tab is rejected: right away after the window is built (`... is refused: the base tab [<tab>] has a row with this id`), and before that, at build time (`gw_options.build: the row of [<owner>] with option [<tab:id>] is left out ...`). If the tab storage already has a key with this name, `register` warns even before the build. Give your rows ids with the prefix `<addon id>_`.

The main row fields (`desc`): `id`, `typ`, `default`, `min`, `max`, `list` (an array of values or `{from, to, step}`), `label_id` (the label is the string `ui_mm_<label_id>`), `label_text` (a ready text), `hint_id` (the hint is the string `ui_mm_<hint_id>_hint`), `precondition()`, `cvar` (the value is kept in a console variable, not in ltx), `get_value()`. For a `list` with an array of strings, an item is shown by the string id `ui_mm_list_<id>_item_<value>` (`<id>` is `list_pref` if set). Without these translation strings, items are shown as ids. `list_names = true` shows the values as they are. Callbacks depend on the type and are called as `fn(handler, ctrl, t)`: `input` and `track` use `on_change`, `check` uses `on_check`, `list` uses `on_list_item_select`, `button` uses `on_click`, and `listbox` uses `on_click`, `on_db_click`, `on_select`. A callback of another type (for example `on_change` on a `check`) is silently not called. For all types except `button`, callbacks work only on a row with `default`. The `typ` types: `check`, `list`, `track`, `input`, `listbox`, `radio`, `button`, `label`, `line`, `image`, `empty`. `radio` and `button` without `tag` (the template name in the XML section of the tab) are refused with `false`: they have no common template. For `button` in `tab_generic` there is `tag = "btn_default"`. There is no `radio` template there (the `radio` values are button ids from the XML), so add your own template with an XMLOverride patch. The full set of fields is in the window handler `gamedata\scripts\ui_mm_opt_main.script` and the base tab descriptions `ui_mm_opt_*.script`.

The default row layout: the label is right-aligned and ends at x = 233, and the control starts at x = 242 (`list` at 252). For `track`, the value (`value_display = true`) is to the right of the slider. You set your own coordinates with the `geometry` field: the tables `self`, `label`, `value` (for 16:9, `ws_self`, `ws_label`, `ws_value`) with the fields `x`, `y`, `width`, `height`, `offset_x`, `offset_y`, as in the rows of base tabs. An addon row in a base tab takes the default templates (`check_axr`, `track_axr_1`, `list_axr`, ...) from `tab_generic`: the section of a base tab has only the templates of its own rows. Templates named in `tag` / `label_tag` / `value_tag` are looked up in the tab section.

The `x` and `width` of `geometry` and the widths of the templates are scaled to the width of the tab area (the `ROW_SCALE` factor of `ui_mm_opt_main.script`, `0.9` now), so the numbers of the old layout stay valid.

Storage: `check` uses the key `enable_<id>`, the others use `<id>`, and `listbox` is a string joined with `", "`. Default values are written when the window opens, and entered values are written on "Apply". A row without `default` counts as an engine control and is not written to ltx. Two tabs of one addon write to the same section by default, so do not repeat option `id`s in them.

The flag `no_store = true`: the row neither reads nor writes a value to `axr_options.ltx`, neither the default values when the window opens nor the input on "Apply". The row keeps the value itself: `on_set_values(handler, opt_mgr, t)` sets the control, `on_accept(handler, opt_mgr, t)` saves it, and `get_value()` returns it to `get("tab:option")`. `default` is still required (the window creates the control and connects the callbacks by it), but it does not go into the file. The rows for choosing slot providers in "Appearance" work this way: the choice is stored in the engine, not in ltx.

`get("tab:option")`: the order of sources is `get_value()`, `cvar`, ltx. An unknown option gives a warning and `nil`. `get` knows a row of a legacy base tab (`"interface:pda_smart_icons_size"`) only after the settings window has been built in this Lua state; before that, it also gives a warning and `nil`. `get_tabs()` returns copies of registered tabs in order. `get_tab(tab_id)` returns a copy of one tab (or `nil`), and `get_desc("tab:option")` returns a copy of a row description with the patches applied (or `nil`).

### Writing a value and the addon_option_changed event

```lua
-- Change an option from code (a hotkey, a command): the value is written to the same place and in the same way
-- as the window writes it on "Apply", and the file is saved. check - bool; track - a number;
-- listbox - an array of strings; list / input - by the type of default.
-- Row callbacks (on_change, on_accept) are NOT called - they are for window controls.
local ok, why = addons.options.set("my_addon:hud_scale", 1.25)
if not ok then
  -- "unknown" - there is no such option, "custom" - the row has its own get_value (its own
  -- storage), "no_cvar" - the console variable does not exist now (the plugin is not
  -- loaded), "bad_value" - a value of another type
  utils.debug("[addon:my_addon] options.set failed: %s", why)
end

-- Learn that an option changed (from set or from the settings window). key - "tab:id",
-- new / old - values in the form addons.options.get returns them. One event
-- per option, only if the value really changed.
local function on_option_changed(key, new, old)
  if key == "my_addon:hud_scale" then
    my_addon_hud.set_scale(new) -- apply at once, without a restart
  end
end
RegisterScriptCallback("addon_option_changed", on_option_changed)
```

- The settings window sends the event on "Apply", after all tabs are written and the files are saved, before `opt_menu_on_accepted`. The window compares the values before and after only if the event has subscribers (otherwise it costs nothing).
- A row with `get_value` (its own storage) gets into the event from the window if, after "Apply", `get` returns a different value. `set` for it is refused with `"custom"`.
- A plugin subscribes to the same event bus event (`addon_option_changed`, schema `s*?*?`): "[Event list](../../plugins/api/events_list/)".

**The number of tabs is not limited.** You cannot create a tab button from Lua, so `ui_mm_opt.xml` / `ui_mm_opt_16.xml` have 19 prepared slot buttons `gw_tab_slot_1..19` (`gw_options.SLOT_BUTTONS`). Addon tabs (without their own `button`) go after all the base tabs (after "Optimizations") and are ordered among themselves by `order`. An addon tab cannot be put between base tabs by `order`. The column fits 19 buttons. If there are more tabs (base and addon together), the whole column is paged: a page shows 19 tabs in a row, the rest are hidden, and at the bottom of the column there is a line `< Страница N/M >`. When you page, the slots are given to the addon tabs of the new page. If the active tab has left the page, the first tab of the new page becomes active. One tab per addon is better: the player will not have to page.

## PDA tabs

```lua
-- the tab window: create is called on every opening of the tab,
-- so we keep the window ourselves
local tab_wnd = nil

function on_load(ctx)
  addons.register_pda_tab{
    -- the tab id (not the id of a slot button)
    id      = "my_addon_tab",
    -- the button label (a string id); the id by default
    caption = "st_my_addon_pda_tab",
    -- the place among tabs; base tabs have 100…800
    order   = 650,
    -- the tab window (CUIScriptWnd); nil - show the engine window
    create  = function(pda_wnd, id)
      tab_wnd = tab_wnd or my_addon_pda.my_tab_wnd()
      return tab_wnd
    end
  }
end
```

- Refusal: no `id`, `id` equals a slot button id, a duplicate, `create` is not a function, `button` is not a string or is a slot button id, `caption` is not a string.
- Place in the row: an addon tab goes before the first button with a greater `order` (to the end if there is none), the same in 4:3 and 16:9.
- **Button width.** The PDA button row takes the place of the original row from the XML. If the buttons do not fit with the addon tabs, **all** buttons (base and addon) are narrowed equally: the width, the step, and the overlap of the slanted textures in one proportion. The background and the highlight of the selected button shrink with it, and the label is centered. A label wider than the button is cut with `..`. The full name of the open tab is in the PDA header. Buttons are never narrower than 60% of the original width (`PDA_MIN_SCALE` in `gw_registry.script`). Without addon tabs, the row is the same as in the XML.
- **The number of addon tabs is not limited.** There are six slot buttons (`gw_pda_tab_slot_1..6` in `pda.xml` / `pda_16.xml`), but the window shows as many as fit without narrowing below the limit: 5 in 4:3 and 4 in 16:9. If there are more addon tabs, arrows appear at the end of the row. They take space, so a page has one tab fewer (4 per page in 4:3, 3 in 16:9). The last page is always full. The tab switch keys (`kUI_TAB_PREV` / `kUI_TAB_NEXT`, Q / E by default) go only through the visible buttons. Tabs of other pages are opened with the arrows.
- Register in `on_load` or `on_game_start`: both run before the PDA window is created. A tab registered after the first opening of the PDA is accepted (`true`) with the warning `... is registered after the PDA was opened`. The slot buttons of this window are already removed, so the tab button appears with the next PDA window (loading a save, changing a level), after the other addon tabs, regardless of `order`. Until then, `addons.pda_open_tab(id)` opens the tab.
- `addons.pda_open_tab(id)` opens the PDA on a tab, and when paging, right on its page. It returns `false` without a game, in the scenario modes "Meat Grinder" and "Survival" (the PDA is replaced there by its own shell and the tabs are hidden), or for an unknown id. `addons.pda_active_tab()` is the id of the open tab, and `nil` without a game.

A sample: `GlobalWar\addons\tests\test_entry`. Paging of the settings and PDA tabs, the column of main menu buttons, and the binds in "Controls" are in `test_ui_paging`.

## Main menu buttons

```lua
addons.register_menu_button{
  -- required, unique
  id       = "my_addon_btn",
  caption  = "st_my_addon_btn",     -- a string id; the id by default
  order    = 200,                   -- top to bottom, 10000 by default
  -- which main menu has the button (the table below); "both" by default - in both
  menu     = "game",
  -- required; menu.tile_menu == true in the start menu, otherwise the in-game menu
  on_click = function(menu)
    utils.warn("[addon:my_addon] clicked")
  end,
  -- optional: whether to show the button; checked on every menu show
  visible  = function(menu)
    return true
  end,
  -- optional: in the in-game menu, an entry of the main menu list instead of the column
  game_list = true,
  -- optional: which base entry (ui_mm_main.xml) to go before; to the end by default
  game_list_before = "btn_options"
}
```

| `menu` | Where the button is |
|---|---|
| `"start"` | the start menu, before a save is loaded or a new game starts (tiles) |
| `"game"` | the in-game menu, opened with Esc ("Return to game", "Save", "Exit the Zone"…) |
| `"both"` or no field | in both menus |
| a list `{"start", "game"}` | in the listed ones; `{"start", "game"}` is the same as `"both"` |

- The menu is rebuilt every time it opens. So after a game starts, a save loads, or the player exits to the main menu, the set of buttons matches the current menu. A button of the other menu leaves no empty space in the column and is not counted in paging with arrows and the keyboard.
- `menu` chooses the menu once, when the window is built. `visible` is checked on every show. To hide a button by a condition inside one menu (a needed setting is missing, not opened yet, and so on), use `visible`.
- Buttons are created when the menu window is built. A button registered later appears only in the next menu window.
- Buttons go in a column one under another, with no limit. The column is limited by the bottom of the screen: if the buttons do not fit, you see a window with part of the buttons and ▲▼ arrows under it.
- `game_list = true`: in the in-game menu, the button becomes an entry of the main menu list ("Return to game", "Save", "Options"…) instead of a column button. `game_list_before` is the name of a base entry from `ui_mm_main.xml` that it goes before (for example, `"btn_options"`; with no field or entry, to the end of the list). `visible` of such a button is checked once, when the menu window is built. It needs an engine with `CUIMMShniaga:AddButton`; on an old engine the button stays in the column. In the start menu the field changes nothing.
- Keyboard. In the in-game menu: ← moves focus to the column, ↑↓ move it in a loop, Enter presses the button, and → returns focus to the base menu buttons. In the start menu, the column continues the tile cycle: going forward from the last tile leads to the first addon button, and after the last button, back to the tiles. Hovering with the mouse also gives the button focus.
- Refusal: no `id` or `on_click`, `visible` is not a function, `game_list_before` is not a string, a duplicate, or a wrong `menu` (not `"start"`, `"game"`, `"both"`, or a non-empty list of them). The log gets `gw_registry.register_menu_button: [<id>] field [menu] must be "start", "game", "both" or a list of them, not [<value>]`.

A sample of all `menu` variants: `GlobalWar\addons\tests\test_ui_paging`. A refusal: `test_reg_rules`.

## New game modes

The "Modes" screen of a new game shows mode cards. An addon adds its own card with `addons.register_game_mode`: on a click, the base game calls `open(ctx)`, the addon's own window (`CUIScriptWnd`), and from there the player starts a new game with `ctx.start(params)`. Sources: `gamedata\scripts\gw_game_mode_registry.script` (the registry), `gw_new_game.script` (the screen, `ctx`), `gw_game_modes.script` (start, save).

```lua
addons.register_game_mode{
  -- required, [%w_]: this is the session.id of the mode, it is written to the save
  id        = "my_mode",
  title     = "st_my_mode",                  -- required: a string id
  art       = "ui\\my_addon\\my_mode",       -- without a suffix: the base game adds _mono and _color
  order     = 1000,                          -- the base game has 100 / 200 / 300; 10000 by default
  available = function() return true end,    -- optional
  open      = function(ctx) end,             -- required: a click on the card
  setup     = function(model, params) return true end,
  on_begin  = function(session, params) end,
  on_load   = function(session) end,
  save_info = function(session) return "st_my_mode_info" end,
  rules     = { wishes = false },
}
```

| Field | Type | Meaning |
|---|---|---|
| `id` | string `[%w_]+` | required, unique. `custom_war`, `global_war`, `default` are reserved; `last_stand`, `meatgrinder`, `survival` are taken by the base game |
| `title` | string id | required |
| `art` | a path without a suffix | the textures `<art>_mono` and `<art>_color` |
| `order` | number | the order of cards |
| `available` | `function() -> bool[, "st_reason"]` | `false` makes the card gray, and a click shows the reason. It is also checked before the start |
| `open` | `function(ctx)` | required |
| `setup` | `function(model, params) -> bool[, "st_reason"]` | `model` is the start model (`ui_mm_faction_select.faction_ui`); it is called after the default values; `false` cancels the start |
| `on_begin` | `function(session, params)` | the first update of the actor of a new game |
| `on_load` | `function(session)` | the mode save is loaded |
| `save_info` | `function(session) -> "st_id" \| text \| nil` | a line in the load window; it is written to the save already translated |
| `rules` | table | the mode rules: how it runs the game (smart terrains, transitions, spawn, HUD, the `gw_eoc` policy). See "Mode rules" below |

`session` is the state of the mode of the running game (`gw_game_modes.current()`): `id`, `params`, `addon`, `title_text`, `data`. Put the mode data into `session.data`. It is a table that is written to the save together with `session` (see "Mode rules"). Keep other addon data in `addons.state`. Other `session` fields belong to the base game, so do not change them.

**Functions**

| Function | What it does |
|---|---|
| `addons.register_game_mode(def, opts)` | `true` or `false, reason` (`id`, `reserved`, `title`, `art`, `order`, `rules`, a function field name, `duplicate`) |
| `addons.unregister_game_mode(id, opts)` | `bool`; a base game mode is not removed; with `opts.owner`, only your own |
| `addons.game_modes()` | a list of `{id, owner, order, title, art}` by `order` |
| `addons.game_mode()` | `session.id` of the running game or `nil` |
| `addons.game_mode_params()` | the table of start parameters of the running game (`{}` if none) |
| `addons.game_mode_rule(name, ...)` | the value of the rule of the running mode or the value of the regular game (see "Mode rules") |

**Rules**

- The owner follows the general rule (the "General rules" section): register in `on_load`. Outside `on_load`, the addon is identified by the calling module, so it is more reliable to pass `opts.owner`.
- Addon functions are called in a protected way: a Lua error is written to the log and a safe value is used (`available` and `setup` give `false`, `open`, `on_begin`, `on_load` give nothing, `save_info` gives `nil`).
- The console command `addon_reload <id>` removes the modes of this addon together with its other registrations.
- The card strip: up to three cards are centered. With more, the strip is paged with arrows, the mouse wheel, the ←/→ keys, and a slider. The base game draws the card (the nodes `mode_card` / `mode_card_next` from `configs\ui\gw_new_game.xml`), so you need no markup of your own.
- Lives, victory conditions, and bans outside the mode rules are the addon's job (`on_begin`, events).

### ctx

`open(ctx)` of a mode and `start(ctx)` of a challenge get a `ctx` of one kind (`gw_new_game.make_ctx`):

| Field | Meaning |
|---|---|
| `ctx.id` | the mode or challenge id |
| `ctx.parent` | the screen window ("Modes" or "Challenges") |
| `ctx.show(wnd)` | show the addon window instead of the screen |
| `ctx.back()` | close the addon window and return to the screen |
| `ctx.model([mode_id])` | the start model: set it up before `ctx.start`. Without `mode_id`, it is the model of your own mode, and for a challenge it is `"global_war"`. For one `mode_id` there is one model for the lifetime of `ctx` |
| `ctx.start(params[, opts])` | start a new game: `true` or `false, "<reason string id>"` |

`params` and `opts` of `ctx.start` mean different things:

- **Mode.** `params` are the mode start parameters: they go to `setup`, `on_begin`, `addons.game_mode_params()`, and the save. `opts.name` is the actor name (if the name is set neither here nor in the model, it is refused with `gw_ng_name_required`), and `opts.model` is a model from `ctx.model()`.
- **Challenge.** `params` are the parameters of the challenge itself: they go to `on_begin` of the challenge and the save. `opts.mode` is the mode the challenge game runs in (`"global_war"` by default): `"global_war"`, `"last_stand"` (`opts.mode_params.enemy` is the enemy faction), `"meatgrinder"` (`opts.mode_params.upgrade`, `opts.mode_params.difficulty`), or an addon mode id. You cannot specify `"survival"` and `"custom_war"` (they need their own windows): it is refused with `gw_ng_unavailable`. `opts.mode_params` are the start parameters of the chosen mode, `opts.name` is the actor name, and `opts.model` is the model.

### Start parameters

A flat table: keys `[%w_]+`, values are a string, a number, or a bool. Other values and keys are skipped with a warning in the log. Parameters are stored in the save. Base game modes do not store their own parameters.

### The save and blocking a load without the addon

The data bus keys `gw/game/…` (written by `gw_game_state.script`): `game_mode_addon` (the addon id; a base game mode has no key), `game_mode_title` (the string id of the title), `game_mode_title_text` (the title in the game language at the time of saving), `game_mode_info` (the string from `save_info`), `challenge_id`, `challenge_addon`, `challenge_title_text` (the same for a challenge).

- The load window shows the mode and challenge title of the addon. A save of an addon that is missing is marked "addon not installed".
- **The save does not load** if the addon from `game_mode_addon` or `challenge_addon` is not installed or does not work in this run. Instead of loading, the engine calls `ui_load_dialog.on_save_addon_missing(save_name, addon_id, title)`, a window with the buttons "Delete" and "Cancel". The same happens if the addon is installed but no longer has the mode or challenge with the id from the save (it was removed or renamed). In the load window such a save is marked with a red mark, loading from the dialog does not go, and you get the same "Delete" / "Cancel" window. When loading another way (for example, from the main menu, bypassing the dialog), the player sees a message and the game returns to the main menu (`ui_load_dialog.show_entry_missing`, the `gw_game_modes` check on the first actor update). The check is `FindSaveMissingAddon` in `level_pack.cpp` (`CanLoadSaveLevelPack`); **a new engine build is needed**. On an old engine, the save loads and on the first update the game exits to the main menu (the log gets `gw_game_modes: the game mode or the challenge of this save needs an addon that is not loaded`).
- Saves without these keys (base game modes and challenges, old saves) load as before.

### Events

Lua sends them with `SendScriptCallback`, and you subscribe with `RegisterScriptCallback`. All have the arguments `(id, addon_id)`, where `addon_id` is the addon id or `"core"` for the base game.

| Event | When |
|---|---|
| `gw_game_mode_on_begin` | a new game of the mode has started (after the mode's `on_begin`); it also arrives for base game modes |
| `gw_game_mode_on_load` | a save of a mode from the registry is loaded (after `on_load`) |
| `gw_challenge_on_begin` | a new game of a challenge has started (after the challenge's `on_begin`) |
| `gw_challenge_on_complete` | `addons.challenge_complete()` is accepted, the progress is written |
| `gw_challenge_on_fail` | `addons.challenge_fail()` |

For the detailed fields, see "[Event list](../../plugins/api/events_list/)" (the "New game modes and challenges" section). An example of a mode and two challenges is at the end of the "Challenges" section.

### Mode rules (`rules`)

The `rules` field in `addons.register_game_mode` is a table with which a mode tells the base game how to run the game: which smart terrains are visible on the map, whether you can move between levels, who and what spawns, what to show in the HUD, and so on. The base game asks for the rules of the running mode (`gw_game_modes.rule(name, ...)`) instead of asking "is this Survival?". Meat Grinder and Survival are defined by the same kind of table (`BASE_RULES` at the end of `gw_game_modes.script`). Sources: `gamedata\scripts\gw_game_modes.script` (`RULE_DEFAULTS` is the full list of rules, `rule`, `handler`) and `gw_game_mode_registry.script`. The test addon is `addons\tests\test_game_modes` (the mode `test_gm_rules`, scenario 8 in `addons\tests\README.md`).

**How rules are set**

- A rule is a **value** (`bool`, a string, a table) or a **function**. A function gets the arguments from the table below and returns the rule value.
- If there is no rule, or a function returned `nil`, the default value applies, that is, the regular game. So write down only what the mode changes.
- Rule functions are called in a protected way: a Lua error is written to the log, and the rule answers with the default value (the game does not crash).
- `rules` must be a table, otherwise `register_game_mode` returns `false, "rules"`. The table is copied at registration, so adding rules to the original table after registration is useless.
- Rules apply only while a game of this mode is running. To read a rule of the running mode from addon code, use `addons.game_mode_rule(name, ...)`. It returns the rule value (a rule function is called with these arguments) or the default value.

**Value rules and question rules**

| Rule | Type | Default | Meaning |
|---|---|---|---|
| `smart_control` | `bool` | `false` | `true` means the regular war of the `gw_eoc` plugin is off and the mode controls smart terrains through `smart_update`. It needs `gw_eoc` with the export `scenario_smart_control` (without it, a save of such a mode does not load, and the log gets an error) |
| `smart_capture` | `bool` | `true` | smart terrain capture by the actor and the capture HUD |
| `smart_visible` | `function(smart_name) -> bool` | `true` | whether to show the smart terrain marker on the map |
| `level_change` | `function(from, to) -> bool` | `true` | whether you can move between levels. `from` is the name of the current level, `to` is the name of the destination level **or `nil`** if the destination is unknown (for trigger transitions, it is read only when the rule is a function). `false` closes the transition and hides the transition marker |
| `fast_travel` | `function(kind, target) -> bool` | `true` | whether you can fast travel. `kind` is `"fast_travel"` (fast travel between levels; `target` is the level name), `"teleport"` (teleport zones; `target` is the teleport name, may be `nil`), or `"script"` (a move by a script; `target` is `nil`). `false` on `"teleport"` also removes teleport markers from the map. The "fast travel" item of the map menu is checked with the same target (the level name) as the transition itself: if the transition is banned, the item is not in the menu |
| `actor_community_change` | `bool` | `true` | patches, clothing, and scripts can change the actor's faction |
| `patches` | `bool` | `true` | faction patches work |
| `pda_hotkeys` | `bool` | `true` | the hotkeys of the PDA tabs "relations / contacts / rating" |
| `companions` | `bool` | `true` | the actor can take companions |
| `buy_squads` | `bool` | `true` | squads can be bought in dialogs |
| `leader_events` | `bool` | `true` | faction leader death events |
| `wishes` | `bool` | `true` | Monolith wishes |
| `loot` | `function(npc) -> "keep" \| "clear"` | `"keep"` | `"clear"` removes the corpse and its items after about 2.5 s. A weapon dropped from the hands at death is removed too |
| `loot_money` | `bool` | `true` | money from corpses |
| `trade` | `function(npc) -> bool` | `true` | the NPC trader logic |
| `npc_armament` | `function(npc) -> bool` | `true` | NPC armament (`gm_armament`) |
| `npc_job_vertex` | `function(se_npc) -> bool` | `true` | the NPC appears at the vertex of its job in the smart terrain |
| `combat_enemy` | `function(npc, enemy) -> bool` | `true` | `false` means the NPC ignores this enemy |
| `monster_update` | `function(npc) -> bool` | `false` | `true` means the mode moved the mutant itself in this update, and the mutant binder stops its update. The route service (`addons.route_*`) is asked first, then this rule |
| `bodycam` | `bool` | `false` | `true` shows the body cam HUD, as in Meat Grinder |
| `weather_events` | `table \| bool` | `true` | whether weather events are allowed: `{blowout = bool, psi_storm = bool}` (a `false` key bans that event) or one `bool` for both. The regular game option also applies: a rule cannot allow an event that a disabled option bans |
| `sim` | `table` | `false` (do not touch) | the simulation spawn flags `{attacks, mutants, explorers, respawn}`, each a `bool` or `nil`: `false` turns this kind of spawn off, `true` turns it on, `nil` means as in the regular game. `mutants` decides both the spawn flag and the initial settling of the world with mutants (`sim_brain`): `true` turns on both, even if the player turned off the "mutant spawn" option, `false` turns them off, and `nil` follows the player's option |
| `policy` | `table \| function() -> table` | `false` | the war policy for `gw_eoc`; see "War policy" below |
| `layout` | `string \| table \| function() -> string \| table` | `false` | a file (or a list of files) of the level layout of the mode: points, areas, routes, patrols, decor. The base game loads them itself when the actor enters a level in a game of this mode, and shows the decor. For the format and functions, see "[Level layout](#level-layout-addonslayout_)" |

**Handlers**

They have no default values: with no function, nothing happens. For addon modes they are called like this:

| Rule | Signature | When it is called |
|---|---|---|
| `populate` | `function(session)` | when a **new** game of the mode starts, before the regular settling of the world (`sim_brain`). If the rule exists, **the regular initial settling is skipped** and the mode settles the world |
| `smart_update` | `function(smart)` | while `smart_control = true`: for a smart terrain (a server object) from both smart terrain schedulers, the online one and the offline one of the `gw_eoc` plugin. Here the mode decides the owner and state of the smart terrain |
| `update` | `function(session, dt)` | about once a second during the game (not called on pause and after the actor's death). `dt` is the seconds since the previous call |
| `relations` | `function(session)` | once per start or load, when the actor has appeared. Here the mode sets up the faction relations |
| `hud_status` | `function(session) -> string` | once a second. If it returned a string, it is shown in the mode status line on the HUD. Take the text from localization strings |
| `npc_spawn` | `function(npc)` | every time an NPC appears online (the event `npc_on_net_spawn`) |
| `npc_update` | `function(npc)` | for each online NPC, but not more often than once a second (the event `npc_on_update`) |
| `actor_faction` | `function(session) -> faction` | once a second: if it returned a non-empty string, the actor is forced to the faction `actor_<faction>` (against patches, clothing, and scripts) |
| `starting_kit` | `function(session) -> {weapon, magazines, knife, binoculars, vodka, replace_all_weapons}` | when a new game is created: a kit that replaces part of the standard starting equipment. `weapon` and `knife` are the weapon and knife sections, `magazines` is the number of magazines for the weapon, `binoculars` adds binoculars, `vodka` is the number of vodka bottles, and `replace_all_weapons` removes all standard weapons and ammo |
| `pda` | a table `{activate, open, reset}` | the mode's PDA shell instead of the regular PDA. A ready one is the Meat Grinder PDA `gw_game_modes.meat_pda()` (the tabs "Map", "Messages", "Supply"; Meat Grinder and Survival use it). The "Supply" tab works if the mode keeps `session.supply = gw_meat_supply.restore(saved or nil, starting tokens)`: create it in `on_begin` and repeat it in `on_load`. The mode itself awards tokens: `gw_meat_supply.credit(session.supply, n)`; `session.supply_left` is the seconds to the next token for the terminal timer (optional). To open the tab from a script: `gw_meat_pda.open("eptGwMeatSupply")`. A custom shell format is not described yet. A shell without the functions `activate` and `open` is ignored: the log gets `gw_game_modes: the rule pda of mode [<id>] needs the functions activate and open, the shell is ignored` once per mode, and the PDA stays regular |

About `npc_spawn`, `npc_update`, `relations`, `update`, `hud_status`, `actor_faction`: they work for modes from the registry (addon modes). Meat Grinder and Survival have their own logic inside `gw_game_modes.script`.

**Mode data: `session.data`**

In all handlers, `session` is the state of the running game (`gw_game_modes.current()`). The field `session.data` is a table, the **storage of an addon mode**. The base game creates it when the game starts (`on_begin` and everything after) and writes it to the save together with the rest of `session`, and on load it comes back. Keep simple mode data in it (counters, squad ids, flags), as in the test mode: `session.data.wave_left`, `session.data.wave_squad`.

**Example: a mode with rules**

Based on `RULES` of the test addon `test_game_modes`.

```lua
local LEVEL = "l01_escape"            -- the level where our mode runs

local RULES = {
  -- Smart terrain markers on the map only on our level (name is the smart terrain name). The base game
  -- calls the rule function in a protected way: an error goes to the log, and the smart terrain is shown as usual
  smart_visible = function(name)
    local smart = SIMBOARD and SIMBOARD.smarts_by_names[name]
    if not smart then return true end                 -- an unknown smart terrain - we do not hide it
    local gg = game_graph()
    local lvl = alife():level_name(gg:vertex(smart.m_game_vertex_id):level_id())
    return lvl == LEVEL
  end,

  -- Moving to other levels is banned. to can be nil (the destination is unknown)
  level_change = function(from, to)
    return to == nil or to == LEVEL
  end,

  -- Teleports are closed, fast travel works
  fast_travel = function(kind, target)
    return kind ~= "teleport"
  end,

  -- Values (not functions): no mutants and explorers in the simulation, no Monolith wishes
  sim = {mutants = false, explorers = false},
  wishes = false,
  -- Blowout is banned, psi storm as in the regular game (the key is not set)
  weather_events = {blowout = false},

  -- Once per start or load, when the actor already exists
  relations = function(session)
    utils.debug("[my_addon] relations: mode %s, faction %s", tostring(session.id), tostring(session.faction))
  end,

  -- Once a second. We count time in session.data - it goes into the save
  update = function(session, dt)
    session.data.left = (session.data.left or 60) - dt
  end,

  -- The status line on the HUD: the text from the localization string st_my_mode_hud (it has %d)
  hud_status = function(session)
    return string.format(game.translate_string("st_my_mode_hud"), math.max(0, math.floor(session.data.left or 0)))
  end,
}

function on_load(ctx)                  -- registrations go in on_load: the "Modes" screen is built before the session starts
  local ok, reason = addons.register_game_mode{
    id = "my_mode", title = "st_my_mode",
    open = function(ctx) ctx.start({}) end,
    rules = RULES,                      -- the mode rules
  }
  -- In the log: "register my_mode = true" (on an error in rules - false, rules)
  utils.debug("[my_addon] register my_mode = %s, %s", tostring(ok), tostring(reason))
end
```

### War policy (`rules.policy`)

The `policy` rule is a table (or a function without arguments that returns a table) with which a mode configures **the war of the `gw_eoc` plugin**: who attacks, whom, and who spawns and where. All fields are optional. What is not set works as in the regular game.

```lua
policy = {
  -- Attacks: attack = false turns them off completely; a table fine-tunes them
  attack = {
    enabled = true,                                 -- bool: whether attacks are allowed
    factions = {"bandit", "stalker"},               -- only these factions attack (empty/none - all)
    target_smarts_deny = {"l01_escape_smart_1"},    -- squads are not sent to these smart terrains (name or id)
    target_levels_deny = {"l02_garbage"},           -- and to smart terrains of these levels (name or id)
  },
  -- A faction tactic (the tactic name from find_targets.ltx) instead of the regular one
  tactics = {bandit = "<tactic from find_targets.ltx>"},
  -- Spawn kinds (bool): defense, attacks, mutants, respawn, leaders, service squads
  spawn = {defense = true, attack = true, mutant = false, respawn = true, leaders = true, service = true},
  spawn_factions_allow = {"stalker"},   -- only these smart terrain owners spawn (empty/none - all)
  spawn_factions_deny  = {"monolith"},  -- these owners do not spawn
  spawn_smarts_deny    = {},            -- no spawn in these smart terrains (name or id)
  spawn_levels_deny    = {},            -- no spawn on these levels (name or id)
  -- The spawn period multiplier (a number > 0): 2 - half as often, 0.5 - twice as often
  period_mult = {defense = 1, attack = 1, mutant = 1, respawn = 2},
  -- War (targets and spawn) only on these levels; on the other levels with smart terrains - a ban
  levels_active = {"l01_escape"},
}
```

| Field | Meaning |
|---|---|
| `attack` | a `bool` or a table `{enabled, factions, target_smarts_deny, target_levels_deny}` |
| `tactics` | a table `faction -> tactic name` from `find_targets.ltx` |
| `spawn` | `{defense, attack, mutant, respawn, leaders, service}`, each a `bool` |
| `spawn_factions_allow`, `spawn_factions_deny` | lists of faction names |
| `spawn_smarts_deny` | a list of smart terrains |
| `spawn_levels_deny` | a list of levels |
| `period_mult` | `{defense, attack, mutant, respawn}`, a number greater than zero (otherwise the field is ignored) |
| `levels_active` | a list of levels where the war goes on. Levels with smart terrains that are not in the list fall into the target and spawn bans, and bases on them stop looking for targets (the `levels_inactive` entry) |

A smart terrain in the lists is set by **name or numeric id**, and a level by **name or numeric id** (the name of a level that has simulation smart terrains). An unknown smart terrain or level name does not crash the game: the log gets the warning `gw_game_modes: policy of [<mode>]: unknown smart [...]` / `unknown level [...]`, and this item is skipped.

**What `gw_eoc` does.** The policy is a set of plugin settings (`ModePolicy` in `smart_registry.h`): factions without the right to attack get no targets, smart terrains and levels from the bans do not become targets and do not spawn, spawn periods are multiplied, and the tactic is taken from the policy. The plugin applies the policy at once and resets the target search caches.

**Target bans** (`target_smarts_deny`, `target_levels_deny`): a banned smart terrain stays an "anchor" of the front distance (it does not affect the scores of other targets), but it does not become a target. Targets already recorded for a base that the policy bans are removed at the next plugin step (also for a base with a passive tactic). Banned smart terrains do not take part in the random choice of a squad's attack target, and mutants are not sent to them.

**`levels_active` and transit.** For levels outside the list, Lua also sends the `levels_inactive` entry: bases on them do not look for targets, and their already recorded targets are removed. The far target search of bases from active levels goes through such levels in transit. Their own smart terrains do not become targets.

**When it is sent.** Lua sends the policy to the plugin (the export `gw_eoc.mode_policy`). On a save load, it does so on `on_game_load` and once more on the first actor update (`actor_on_first_update`). On a new game start and a level change, it does so on the first actor update. The plugin resets the policy on `alife_on_start`, so Lua sends it again after every such reset. When a mode game ends with a result (`session.result`; currently base game modes end this way), an empty policy is sent: the war is regular again. After `plugin_reload`, the plugin itself asks Lua for the policy (`gw_game_modes.policy_entries`).

**What you need.** The `gw_eoc` plugin **with the export `mode_policy`** (you need its new build). If the plugin is missing or old, and the mode has `policy`, the log gets the warning `gw_game_modes: the policy of game mode [<id>] needs gw_eoc.mode_policy (gw_eoc is off or old)`, the policy is not applied, and the game runs as usual.

**The save.** The policy is **not written to the plugin save**: Lua sends it again on every load. If the plugin rejected the whole set (an entry not in the form `{name, value}` or a value of the wrong type), the log gets `... refused the policy of [<id>]` and `mode_policy: ... - the policy is not changed`, and the policy stays as it was.

**Wrong parts are skipped.** An unknown policy entry (for example, from a newer Lua) and a wrong smart terrain or level id (not an integer, negative, out of range) do not reject the set: the plugin skips only this part and writes the warning `mode_policy: ...` (for example, `mode_policy: unknown entry 3 (name), skipped`, `mode_policy: target_smarts_deny: item 2 (...) is not an integer in [0, ...], skipped`). The rest of the policy is applied.

## Challenges

The "Challenges" screen shows a list of challenges with a description, a goal, and a portrait. The "Start" button calls `start(ctx)` of the challenge. A challenge is a new game in one of the modes, marked as a challenge. The base game stores the progress (which ones are completed) itself, while the addon handles the rules and the victory condition. Sources: `gamedata\scripts\gw_challenges.script`, `configs\plugins\gw_challenges.ltx` (base challenges).

```lua
addons.register_challenge{
  -- required, [%a_][%w_]*: the progress and the save are stored by it
  id          = "my_addon_evolution",
  name        = "st_my_addon_evolution",           -- without it, "Challenge #N" (N is the place in the list)
  description = "st_my_addon_evolution_descr",
  goal        = "st_my_addon_evolution_goal",
  portrait    = "ui\\my_addon\\portrait",
  order       = 10,                                -- 10000 without the field
  unlock      = nil,                               -- the unlock condition (see below)
  start       = function(ctx) return ctx.start({level = 1}) end,  -- required: the "Start" button
  on_begin    = function(run, params) end,
  on_load     = function(run) end,
  won         = function(run) return true end,
}
```

| Field | Type | Meaning |
|---|---|---|
| `id` | string `[%a_][%w_]*` | required, unique |
| `name`, `description`, `goal` | string id | optional; without `name`, the title is "Challenge #N" |
| `portrait` | a texture path | optional |
| `order` | number | the order within the addon's chain |
| `unlock` | see below | the unlock condition |
| `start` | `function(ctx)` | required; return `false` if the start failed |
| `on_begin` | `function(run, params)` | the first update of the actor of a new challenge game |
| `on_load` | `function(run)` | the challenge save is loaded |
| `won` | `function(run) -> bool` | the check in `addons.challenge_complete()` before the progress is written. A victory counts only if it returned `true` |

`run` is the running challenge: `id`, `params` (the parameters from `ctx.start`), `number`, `result` (`"won"`, `"lost"`, or `nil`). The base game writes `id`, `params`, and `result` to the save. Keep your own addon data through `addons.state`.

**The `unlock` rules**

| Value | When it is open |
|---|---|
| `nil` | the addon's own chain: the first challenge of the addon by order is open, and each next one opens after the previous one is completed |
| `"open"` | always |
| `{after = "id"}` or `{after = {"id1", "id2"}}` | when all the listed ones are completed. An unregistered id means the challenge is closed, with one warning in the log |
| `function() -> bool` | when the function returned `true` (an error in it means "closed") |

**Order on the screen:** first the base `challenge_01` … `challenge_05`, then the addon challenges, in addon order, and within an addon by `order` (if equal, by registration order). The number N in "Challenge #N" is the place in this list.

**Base challenges** are set by the sections `challenge_01` … `challenge_05` of the file `configs\plugins\gw_challenges.ltx` (they go in a row until there is a gap). **These ids are part of the API: they are not renamed or renumbered.** Addon `unlock = {after = "challenge_01"}` and the progress file refer to them. New base challenges are added only to the end. The first is open, and each next one opens after the previous one.

**Progress** is stored by id in `$app_data_root$\gw_challenges_progress.ltx` (a journal of lines `completed=<id>`), separately from saves. Old lines `completed=N` (the number of a base challenge) are read as `challenge_NN`.

**Functions**

| Function | What it does |
|---|---|
| `addons.register_challenge(def, opts)` | `true` or `false, reason` (`id`, `name` / `description` / `goal` / `portrait` is not a string, `order`, `unlock`, a function field name, `duplicate`) |
| `addons.unregister_challenge(id, opts)` | `bool`; a base challenge is not removed; with `opts.owner`, only your own |
| `addons.challenges()` | a list of `{id, owner, number, title, base, unlocked, completed}` in screen order |
| `addons.challenge(id)` | the same for one challenge or `nil` |
| `addons.challenge_is_completed(id)` | `bool` |
| `addons.challenge_active()` | `id, result` of the running challenge: `nil` or an id; the result is `"won"`, `"lost"`, or `nil` |
| `addons.challenge_complete()` | a victory: first `won(run)`, then the progress is written and the event `gw_challenge_on_complete` is sent; `true` or `false` (no challenge, the result already exists, `won` refused, the file was not written) |
| `addons.challenge_fail()` | a defeat: the event `gw_challenge_on_fail`, the progress does not change; `true` or `false` |

**Rules**

- The running challenge is stored in the save, so `addons.challenge_active()` works after a save is loaded too.
- `complete` and `fail` work once per game: after a result, repeated calls return `false`.
- **The base game does NOT implement lives, a save ban, or other restrictions.** That is the addon's job (`on_begin`, event subscriptions, your own flags). The keys `lives` and `allow_saves` in the sections of `gw_challenges.ltx` are not applied by the base game.
- Addon functions are called in a protected way, as with modes (an error goes to the log, and a safe value is used). `addon_reload <id>` removes the addon's challenges.
- A save of a challenge of an addon that is missing does not load (see "The save and blocking a load without the addon").
- The events are in the table of the "New game modes" section.

### Example: a mode with its own window and two challenges

```lua
-- my_addon\gamedata\scripts\my_addon_modes.script
-- The addon's Lua part: the base game calls on_load when the Lua state starts, so my_addon
-- becomes the owner of the registrations. All UI text is string ids (st_my_*): add them
-- to the addon's configs\text\<language>\.

-- The mode window: shown instead of the "Modes" screen through ctx.show. The markup
-- (the background, the caption, the buttons btn_start and btn_back) is my_addon\mode_wnd.xml, the button labels are string ids.
class "my_mode_wnd" (CUIScriptWnd)

function my_mode_wnd:__init(ctx) super()
  self.ctx = ctx                      -- ctx is needed for back() and start()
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
  -- Start a new game of the mode. The table is the start parameters: they go to setup(model, params),
  -- on_begin(session, params), addons.game_mode_params(), and the save (a string, a number, a bool).
  local ok, reason = self.ctx.start({difficulty = "hard"})
  if not ok then
    -- reason is the id of a reason string ("gw_ng_name_required"...); here we write to the log,
    -- in your own window, show game.translate_string(reason)
    utils.debug("[my_addon] start refused: %s", tostring(reason))
  end
end

function my_mode_wnd:OnBack()
  self.ctx.back()                     -- close the window and return to the "Modes" screen
end

function my_mode_wnd:OnKeyboard(key, action)
  if action == ui_events.WINDOW_KEY_PRESSED and key == DIK_keys.DIK_ESCAPE then
    self:OnBack()
    return true
  end
  return CUIScriptWnd.OnKeyboard(self, key, action)
end

-- The kill counter of challenge 1: it lives in the Lua state. It is reset in on_begin;
-- if it must survive a save - keep it through addons.state.
local kills, target_kills = 0, 0

-- ---------------------------------------------------------------------
-- Registration. Called from on_load so that this addon becomes the owner.
-- ---------------------------------------------------------------------
function on_load()
  addons.register_game_mode{
    id    = "my_mode",
    title = "st_my_mode",                -- the card label
    art   = "ui\\my_addon\\my_mode",     -- my_mode_mono and my_mode_color
    order = 1000,                        -- after the three base game modes
    -- on a card click we show our own window instead of the "Modes" screen
    open  = function(ctx)
      ctx.show(my_mode_wnd(ctx))
    end,
    -- before the start you can adjust the start model (the map, equipment,
    -- faction); params is what was passed to ctx.start. false and a string id -
    -- a refusal: the start does not begin
    setup = function(model, params)
      return true
    end,
    -- a new game of the mode has started
    on_begin = function(session, params)
      utils.debug("[my_addon] mode begins, difficulty=%s", tostring(params.difficulty))
    end,
    -- one more line of the mode in the load window (a string id)
    save_info = function(session) return "st_my_mode_info" end,
  }

  -- Challenge 1. unlock is not set: this is the first challenge of the addon by order,
  -- it is open; the next challenge of the addon without unlock opens after it.
  addons.register_challenge{
    id          = "my_addon_first",
    name        = "st_my_addon_first",
    description = "st_my_addon_first_descr",
    goal        = "st_my_addon_first_goal",
    order       = 10,
    -- "Start": a game in the base mode global_war (opts.mode can be
    -- omitted); the table goes to the challenge's on_begin
    start = function(ctx)
      return ctx.start({target_kills = 20}, {mode = "global_war"})
    end,
    -- A new game of the challenge has started. The base game does not apply lives and a save
    -- ban - if you need them, the addon handles them
    on_begin = function(run, params)
      kills, target_kills = 0, params.target_kills or 1
    end,
    -- The victory condition: challenge_complete() asks it before the progress is written
    won = function(run)
      return kills >= target_kills
    end,
  }

  -- Challenge 2. Opens after the BASE challenge_01 is completed
  -- ({after = {"id1", "id2"}} - after all the listed ones).
  addons.register_challenge{
    id          = "my_addon_second",
    name        = "st_my_addon_second",
    description = "st_my_addon_second_descr",
    goal        = "st_my_addon_second_goal",
    order       = 20,
    unlock      = {after = "challenge_01"},
    -- the game runs in our addon's mode: its setup and on_begin will fire;
    -- mode_params are the mode start parameters (like params of a mode's ctx.start)
    start = function(ctx)
      return ctx.start({survive_minutes = 10}, {mode = "my_mode", mode_params = {difficulty = "hard"}})
    end,
  }
end

-- We set subscriptions in the module's on_game_start.
function on_game_start()
  -- When the actor kills an NPC in challenge 1, the counter grows; once the goal is reached -
  -- we count the victory. challenge_active() returns the id of the running challenge
  -- (nil - a regular game).
  RegisterScriptCallback("npc_on_death_callback", function(npc, who)
    if who and who:id() == AC_ID and addons.challenge_active() == "my_addon_first" then
      kills = kills + 1
      -- complete() asks won(run) itself and writes the progress; false - the condition
      -- is not met yet (or the result already exists), nothing happens
      addons.challenge_complete()
    end
  end)
end
```

The registrations of the mode and challenges live until the end of the Lua state and are removed together with the addon on `addon_reload <id>`. You do not need to remove them separately in `on_unload`.

## Routes (`addons.route_*`)

The route service leads a mutant squad (a mode wave, an attack) along the given points of a level, and then leaves it to hold a smart terrain. Sources: `gamedata\scripts\gw_routes.script` (the service) and `addons.script` (the facade). A loaded level is required: without it (for example, in the main menu), `route_load` and `route_define` return `nil`.

### The route file

A route is a section of an ltx file (a path from `$game_config$`, for example `"plugins\\gw_survival_routes.ltx"`). One line is one point, in the order of movement. The key name can be anything (usually `p001`, `p002`); the order of lines matters:

```ini
[my_route]
; three numbers: x, y, z - the coordinates of the point on the level
p001 = -571.20, 18.86, 418.60
; four numbers: vertex, x, y, z. The vertex here is only a fallback
p002 = 76923, -560.00, 18.90, 430.00
```

The game looks up the AI vertex for a point itself, by the coordinates on `level.ai` (`level.vertex_id`), so the route survives a graph rebuild. The number from the file (the first of the four) is used only if there is no vertex at the coordinates. Warnings go to the log (`utils.warn`, the prefix `[routes]`):

| Situation | What is in the log and what happens to the point |
|---|---|
| the point is outside the AI graph | `route <section> <key> (x, y, z) is off the AI graph of the level - the vertex N of the ltx is used`; without a vertex in the file: `... the point is dropped` (the point is thrown out) |
| the nearest vertex is farther than 2.5 m | `... the nearest AI vertex N is X m away - move the point`; the point stays, but move it after you edit the level |
| the line is not `x, y, z` | `route <section> <key>: "<value>" is not "x, y, z"`; the line is skipped |
| there is no file | `no route file <path>`, `route_load` returns `nil` |
| there are no points in the section | `route <section> of <file> has no points`, `nil` |

### Functions

| Function | What it does and what it returns |
|---|---|
| `addons.route_load(file, section)` | loads and checks a route (the result is cached). It returns the route id, the string `"<file>\|<section>"`, or `nil` (the level is not loaded, or there is no file or points) |
| `addons.route_points(id)` | the route points: an array `{vertex = <AI vertex>, position = <vector>}` or `nil` |
| `addons.route_follow(squad_id, id, target)` | the squad `squad_id` (the id of the squad server object) walks along the points of the route `id`, then holds the smart terrain `target` (the smart terrain name, may be `nil`; the found smart terrain becomes the squad target at once). It returns `true`; `false` and the warning `[routes] follow: no squad ... or no route ...` if there is no squad or route. The squad owner is the calling addon |
| `addons.route_stop(squad_id)` | takes the squad off the route; returns nothing |
| `addons.route_state(squad_id)` | `{route = <route id>, target = <smart terrain>, step = <number of the point the most lagging squad member is heading to>, done = <bool, all have completed the route>}` or `nil` if the squad is not leading a route |
| `addons.route_define(id, points)` or `addons.route_define(id, ltx_text, section)` | defines a route without a file (the description is below). It returns `id` or `nil` |
| `addons.route_undefine(id)` | forgets a route defined by `route_define`; returns nothing |

**A route without a file** (editor drafts, routes built in code). The points are an array `{{x, y, z}, ...}`, `{{x = .., y = .., z = ..}, ...}`, or `{vector, ...}`; or the section `section` of an ltx text in the format `pNNN = x, y, z`, as in a file. The points are checked the same way as for a file (the AI vertex by coordinates, the same `[routes]` warnings). The route is stored under your `id`, and `route_follow`, `route_state`, `route_points` work with it. A repeated `route_define` with the same `id` replaces the route. It returns `id` or `nil` (no level, no points, `id` is not a string or is empty, the text has no section specified; the reason is in the log). The route lives until the end of the Lua state and is not written to the save: a squad from a save that walks along such a route is released after loading. `route_undefine` releases the squads of this route at the next service update.

The text `ltx_text` is checked before parsing (`utils.ltx_text_precheck`) for structure errors that make the ltx parser crash: a section header without `]`, a duplicate section, a parent not declared above, `#include`. Then `route_define` returns `nil`, and the log gets `[routes] define <id>: the ltx text is refused - line N: ...`.

**The owner.** The owner of routes and squads is the calling addon: `route_define` and `route_follow` identify it by the module even outside `on_load` (for example, in `on_game_start`). `addon_reload` and disabling the addon make the service forget its routes and release its squads.

**The "keep online" flags.** While a squad walks along a route, the base game keeps it and its live members online (`set_switch_online(true)`, `set_switch_offline(false)` of the server object). When the squad has completed the route, on `route_stop`, when the squad or route is lost, and when the owner is unloaded, both flags go back to `true`, the default value of the server object. After that, the squad can go offline and come back depending on the distance to the actor.

```lua
-- A route of three points set in code. The level is already loaded
local route = addons.route_define("my_mode_wave1", {
  {-571.2, 18.86, 418.6},   -- x, y, z
  {-560.0, 18.90, 430.0},
  {-548.0, 18.95, 441.0},
})
-- "my_mode_wave1" or nil. There may be fewer than three points: a point without an AI vertex is thrown out
utils.debug("[my_addon] route %s: %d points", tostring(route), #(addons.route_points(route) or {}))
-- when the route is no longer needed:
addons.route_undefine("my_mode_wave1")
```

How a squad walks:

- During the march, the squad and its members are online. Once a second, each member is assigned the next point (as a "home"). Mutants run to the point. If an enemy is closer than 60 m, the mutant fights with its own AI instead of walking.
- A point counts as passed within a radius of 8 m. If a squad member stands still for 45 seconds and there is no enemy nearby, it moves on to the next point.
- At the end of the route, the squad holds the smart terrain `target` (if it is set and found by name).
- If the squad died or disappeared, the service removes it itself (`route_state` returns `nil`). A squad on another level waits: the points belong to the loaded level.

### Saving

The state of routes (which squads are led, along which route, at which point) is in the save (the key `gw_routes` in `save_state`): after loading, the squad continues its way. Squads that died, disappeared, or were skipped on saving are removed from the state. Keep `squad_id` yourself to know whom to query after loading, for example in the mode's `session.data` (see "Mode rules").

### Example: a wave along a route

Based on `send_wave` of the test addon `test_game_modes` (the mode `test_gm_rules`). It is called, for example, from the mode's `update` rule.

```lua
local ROUTE_FILE   = "plugins\\gw_survival_routes.ltx" -- the ltx with routes (a path from $game_config$)
local ROUTE_TARGET = "pre_military_main"              -- the smart terrain the squad takes at the end

local function send_wave(session)
  -- The route "red" from the file: the id "plugins\gw_survival_routes.ltx|red" or nil
  -- (no level, file, or points - the reason is in the log with the prefix [routes])
  local route = addons.route_load(ROUTE_FILE, "red")
  local smart = SIMBOARD.smarts_by_names[ROUTE_TARGET]
  -- a mutant squad (the squad section) in this smart terrain
  local squad = route and smart and SIMBOARD:create_squad(smart, "gw_mode_dog_squad")
  if not squad then
    utils.debug("[my_addon] wave: no route (%s) or no squad", tostring(route))
    return
  end
  -- the squad id goes to session.data: it goes into the save, and after loading we use it to ask route_state
  session.data.wave_squad = squad.id
  -- In the log: "[routes] squad <id> follows <route> to pre_military_main"
  local ok = addons.route_follow(squad.id, route, ROUTE_TARGET)
  utils.debug("[my_addon] wave: squad %d, %d points, route_follow = %s",
    squad.id, #(addons.route_points(route) or {}), tostring(ok))
end

-- For the HUD line (the hud_status rule): where the squad is now
local function wave_text(session)
  local state = session.data.wave_squad and addons.route_state(session.data.wave_squad)
  local gs = game.translate_string   -- the texts are localization strings st_my_wave_*
  if not state then return gs("st_my_wave_none") end   -- the squad is not led (died or not created)
  if state.done then return gs("st_my_wave_done") end  -- everyone completed the route
  -- st_my_wave_march has %d: the number of the point they are heading to
  return string.format(gs("st_my_wave_march"), state.step)
end
```

The addon adds the strings `st_my_wave_none`, `st_my_wave_done`, `st_my_wave_march` in its own localization files.

The base mode "Survival" takes the points and the mutant march from the same service (`gw_survival_routes`). Its routes are in `gamedata\configs\plugins\gw_survival_routes.ltx`.

## Level layout (`addons.layout_*`)

A layout is one ltx file with named **points**, **areas**, **routes**, **patrol paths**, **smart terrains**, and **decor** for one or more levels. The `gwd_level_editor` addon makes it (or you write it by hand). A mode attaches it with the `rules.layout` rule, and the mode code asks: "where is point `spawn_1`?", "which areas have the tag `safe`?", "which route should the wave take?", "which smart terrain did `camp` create?". The code is in `gamedata\scripts\gw_level_layout.script` and `gw_layout_smarts.script`, the facade is `addons.layout_*` (`addons.script`), and the settings are in `gamedata\configs\misc\gw_level_layout.ltx`. For a step-by-step guide, see "[How to: level layout](../howto/level_layout/)".

Errors are not thrown. A wrong call writes a `[layout] ...` warning to the log and returns `nil` or `false`.

### Layout file format

The file lies at a path relative to `$game_config$` (for example, `gamedata\configs\plugins\my_mode\layout.ltx`), UTF-8 without BOM. Comments run from `;` to the end of the line.

| Section | What it holds |
|---|---|
| `[layout]` | `format = 2` (old `format = 1` is still read; a file newer than the game version is not loaded: reason `"format"`). `id` is required, made of Latin letters, digits, and `_` (if missing: `"no_id"`). `levels` is a comma-separated list of levels. `title` is the name. `requires` lists the ids of the layout's addons: those whose sections and models the decor uses (the `gwd_level_editor` editor writes them itself) and those you add by hand. If an addon from `requires` does not work (`addon_lua.addons()`: `state` is not `"active"`; on an engine without the list, its Lua part is not loaded), the log gets the warning `<id>: needs the addons X, Y - their decor sections may sleep`, the decor records may "sleep", and the player gets one `addons.notify("default", ...)` notification per Lua state (strings `st_gw_layout_missing_title` / `st_gw_layout_missing_text`). `requires_auto` lists which of the `requires` the editor found from the decor; the base game does not read it |
| `[level@<level>]` | `points`, `areas`, `decor` are names of sections with records (by default `point@<level>`, `area@<level>`, `decor@<level>`). `routes`, `patrols`, `bounds`, and `smarts` are comma-separated lists of names |
| `[point@<level>]` | `<name> = x, y, z[, h] [\| tag, tag, options]` is a point. `h` is the direction (`0` by default), and tags are for the `layout_points(id, level, tag)` query. Options: `use = <localization string> \| 1`, `use_radius = <m>`, `prop = <section \| model>`. Other `key = value` pairs go to the point's `opts` (see "[Usable points](#usable-points-use-and-an-object-on-a-point-prop)") |
| `[area@<level>]` | `<name> = x, y, z, radius [\| tag, tag]` is a circular area. It is tracked by the events `layout_area_on_enter` / `layout_area_on_leave` (see "[Areas: enter and leave](#areas-enter-and-leave)") |
| `[route@<level>@<name>]` | `pNNN = x, y, z` is exactly the `addons.route_load` route format (see "Routes") |
| `[route@<level>@<name>.props]` | any keys (for example `target = <smart terrain>`). `addons.layout_route` returns them as the second value; the values are strings |
| `[patrol@<level>@<name>]` | an engine patrol path. For the format, see "[Patrol paths from ltx](#patrol-paths-from-ltx-levelpatrol_paths_load-patrol_path_remove-patrol_path_is_runtime)". The engine reads it when it loads the spawn, if the file is listed in `[gw_patrol_files]` (below) |
| `[smart@<level>@<name>]` | a persistent layout smart terrain: `position = x, y, z`, `level_vertex_id`, `game_vertex_id`, `type`, `title`, `owner`, `radius`, `max_population`, `jobs`, `services`. Details: "[Layout smart terrains](#layout-smart-terrains-smart)" |
| `[job@<level>@<smart>@<name>]` | a smart job record: `kind`, `path`, `look`, `cover`, `point`, `logic`, `section`, `role`, `priority`. Supports 20 built-in jobs and `custom` logic |
| `[job@<level>@<smart>@<name>.params]` | arbitrary string job parameters (`key = value`) |
| `[service@<level>@<smart>@<role>]` | a smart service record: `section`, `faction`, `trade`, `job`. Services track the current owner and garrison |
| `[decor@<level>]` | `dNNNN = <section>, x, y, z, h, p, b [\| visual = <model>, lift = <meters>]` is a decor record (below) |
| `[bound@<level>@<name>]` | a contour: `pNNN = x, y, z` (3 or more vertices), `bottom`, `top`, `tags`. For details, see "[Contours](#contours-bound)" |

A record that cannot be parsed (no three numbers, no radius) is skipped with the warning `[layout] <id>: the point <name> of [<section>] is not "x, y, z[, h]"` (areas and decor have their own text).

```ini
; plugins\my_mode\layout.ltx - the layout of the my_mode mode
[layout]
format = 2                       ; file format version; format = 1 is still read
id     = my_mode                 ; layout id: all addons.layout_* calls use it
title  = My mode                 ; name (optional)
levels = l01_escape              ; which levels the file describes
requires =                       ; ids of the layout's addons, comma-separated: decor addons and ones added by hand (optional)
; requires_auto = ...            ; set by the editor: which of requires were found from the decor; not read by the base game
; Tip: also list the decor addons in [addon] depends of the mode's addon.ltx (see the howto "How do I specify decor addons?")

[level@l01_escape]
routes  = wave_red               ; route names of this level
patrols = my_mode_guard          ; patrol path names of this level
smarts  = camp                   ; smart terrain names of this level
; points, areas, decor are not set: the sections point@l01_escape, area@l01_escape, decor@l01_escape are used

[point@l01_escape]
spawn_1 = -216.4, -19.9, -164.1, 1.57 | start, safe   ; x, y, z, direction | tags

[area@l01_escape]
camp = -200.0, -19.9, -160.0, 25 | safe               ; x, y, z, radius | tags

[route@l01_escape@wave_red]
p001 = -571.20, 18.86, 418.60    ; route points in order, x, y, z
p002 = -560.00, 18.90, 430.00

[route@l01_escape@wave_red.props]
target = esc_smart_terrain_1_6   ; custom route properties: layout_route returns them as a table

[patrol@l01_escape@my_mode_guard]
points = p0, p1                  ; patrol points in order
p0:name = wp00                   ; point name for NPC logic
p0:position = -216.4, -19.9, -164.1
p1:name = wp01
p1:position = -210.0, -19.9, -160.0

[smart@l01_escape@camp]
position = -202.0, -19.9, -159.0 ; x, y, z
level_vertex_id = 123456          ; AI-grid vertex
game_vertex_id = 789              ; game graph vertex
type = camp                       ; resource/base/camp/point/lair/territory
title = st_my_mode_camp           ; localization id or author name
owner = stalker                   ; empty - no owner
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
faction = stalker                 ; empty - smart owner
job = guard_1

[decor@l01_escape]
; section, x, y, z, heading, pitch, roll (radians) | model, lift above the floor in meters
d0001 = gw_layout_decor, -214.0, -19.9, -162.0, 0, 0, 0 | visual = dynamics\box\box_wood_01, lift = 0
```

### Connecting: the `rules.layout` rule

A mode hands over the file with the `layout` rule (the value is a path string, a list of strings, or a function with no arguments that returns the same; `false` by default). The base game loads the layout itself when the actor enters any level of a game of this mode (the owner is `core`; the same file is not read twice) and shows its decor. Any other addon can load a layout itself with `addons.layout_load`. The calling addon becomes the owner (also outside `on_load`, from `on_game_start` or `actor_on_first_update`), and its layouts are removed on `addon_reload` and when the addon is turned off.

```lua
function on_load(ctx)
  -- A mode with a layout: the base game loads the file itself when a game of this mode reaches the level.
  addons.register_game_mode{
    id = "my_mode", title = "st_my_mode",
    open = function(ctx2) ctx2.start({}) end,
    rules = {layout = "plugins\\my_mode\\layout.ltx"},   -- path relative to $game_config$
  }
end

-- Further on, for example in the update rule or in a timer (the level is already loaded):
local function show()
  -- A point by name; no level given - the loaded one is used.
  local p = addons.layout_point("my_mode", "spawn_1")
  if p then
    -- In the log: "[my_addon] spawn_1: -216.4 -19.9 -164.1, vertex 123456"
    utils.debug("[my_addon] spawn_1: %.1f %.1f %.1f, vertex %s", p.x, p.y, p.z, tostring(p.vertex))
  end
  -- Areas with the tag "safe" (id, level (nil - the loaded one), tag)
  for _, a in ipairs(addons.layout_areas("my_mode", nil, "safe")) do
    utils.debug("[my_addon] safe area %s r=%.0f", a.name, a.radius)
  end
  -- A layout route -> id for route_follow and its props
  local route, props = addons.layout_route("my_mode", "wave_red")
  if route then
    utils.debug("[my_addon] route %s -> target %s", route, tostring(props.target))
  end
end
```

### Installing a layout for smart terrains: `![gw_level_layouts]`

Layout smart terrains must be known to the simulation before start positions are populated. For that, list the layout file in the `[gw_level_layouts]` section with a DLTX patch in your own `configs\mod_system_<id>.ltx`. Each key is a comma-separated list of files relative to `$game_config$`:

```ini
; gamedata\configs\mod_system_my_mode.ltx (DLTX patch)
![gw_level_layouts]
; the key is any; by convention the mode id; the value is the layout file (comma-separated list)
my_mode = plugins\my_mode\layout.ltx
```

- The base game reads these files before `fill_start_position`, creates smart terrains only for levels with valid `level_vertex_id` and `game_vertex_id`, and gives them stable names `gwls_<layout>_<level>_<smart>`.
- The same file may stay in `rules.layout`: the duplicate is skipped, and the mode still gets points, areas, routes, and decor in the regular way.
- The Faction Editor reads `[gw_level_layouts]` and the active `layout` rule, shows these smart terrains on the map as external points (`CUIFactionEditorMapWnd:ClearExternalSmarts()` / `AddExternalSmart(name, level, position, type, owner, title)`), and does not mix them into the shared `all.spawn` cache.
- Type and owner changes made by the project owner in the Faction Editor take priority over the layout file: type and `max_population` come from `misc\simulation_objects_props_custom.ltx`, owner comes from `misc\simulations\default_custom.ltx`, by the stable smart terrain name.
- The save stores the ids of created smart terrains and the layout passports. After a load, the base game does not populate them again and does not resurrect a smart terrain that was already released.

### Layout patrol paths: `![gw_patrol_files]`

The engine reads patrol paths **when it loads the spawn**, before NPCs go online, and for all levels at once. So you list a layout file with `[patrol@...]` in the `[gw_patrol_files]` section using a DLTX patch in your own `configs\mod_system_<id>.ltx`, without touching the base game file. Each key is a comma-separated list of files relative to `$game_config$`:

```ini
; gamedata\configs\mod_system_my_mode.ltx (DLTX patch)
![gw_patrol_files]
; the key is any; by convention the mode id; the value is the layout file (comma-separated list)
my_mode = plugins\my_mode\layout.ltx
```

- The file is always read while the addon is on, not only in a game of the mode. `rules.layout` handles points, areas, routes, and decor, and only this section handles patrols.
- In the log: `* [GW] patrol paths: N path(s) of [plugins\my_mode\layout.ltx]`. If there is no file: `! [GW] patrol paths: no file [...]`.
- A path name already taken by a spawn path or another file is rejected: `! [GW] patrol path [<name>] of <file>: the name is taken by ...`. The paths of all layouts live in one storage, so give them unique names (the editor requires the prefix `<layout id>_`).
- `addons.layout_patrol(id, name)` returns the name only if the engine knows the path (`level.patrol_path_exists`). If it does not, the file is not listed in `[gw_patrol_files]` or the path was rejected.
- To check a draft without restarting the game, use `addons.layout_load_text(text, name, {patrols = true})`. It hands the paths to the engine at once (`level.patrol_paths_load`, runtime paths), but only if the layout is accepted (the `"exists"` refusal does not replace other layouts' paths). A draft with `opts.id` does not replace paths already handed to the engine by another layout (a warning in the log). `addons.layout_unload` removes the handed paths (`level.patrol_path_remove`) and does not touch spawn paths.
- Path names are lowercase: the engine converts the section name to lowercase (`Guard_A` is registered as `guard_a`; the editor allows only `a-z 0-9 _`).
- A point without `level_vertex_id` gets the AI-grid vertex of its game graph vertex. Offline ALife on an unloaded level takes it as is; on a loaded level the point is recalculated from its position. A repeated link (`p1(1), p1(1)`) is skipped.

### Decor

A `[decor@<level>]` record is an item on the level (a table, a crate, a deck). Decor is made of **temporary instances** of the `GWLYDCR` class. They do not go into the save (`can_save() == false`): the file is the only source of truth, so a file edit is visible in old saves too. An instance is created while the actor is closer than `stream_radius` to the record, and removed farther than `stream_radius + stream_hysteresis`. A level change removes everything. If an instance gets into the game from a save, the base game releases it (warning `streamer: N decor instance(s) came from the save and were released`).

- `<section>` is a section from `system.ltx`. For a crate with a model, use `gw_layout_decor` (part of the level: you walk on it, and it cannot be moved). For low decor that NPCs walk through, use `gw_layout_decor_walkable`. A section of another class (not `GWLYDCR`: types `gwd_base_building`, `physic_object`) is **not** created as is, because its streamer or `can_save` would take the instance away. The base game takes its `visual` (or the record's `visual = ...`) and puts the model on `gw_layout_decor`. With no model, the record sleeps (`no_visual`). An addon's sections need its id in `requires`. With no section, the record sleeps (`unknown_section`).
- `x, y, z` is the position. `h, p, b` are heading, pitch, and roll in radians (`0` by default).
- `visual = <model>` is your own model instead of the section's model. `lift = <meters>` raises it above the point. Other `key = value` pairs go to the record's `opts`. An item without `=` gives a warning.
- A record "sleeps" (is not created) if there is no floor under it closer than `floor_check` meters (`no_floor`), there is no section (`unknown_section`), a section of another class has no model (`no_visual`), or `create` failed (`create_failed`). The reasons are written as one warning per level: `streamer: N decor record(s) of <level> sleep: no_floor 2`.
- If there are fewer than `min_free_ids` free ALife ids, decor is not created, with the warning `streamer: too few free ALife ids`.

The streamer settings are in the `[gw_layout_settings]` section of `gamedata\configs\misc\gw_level_layout.ltx`:

| Key | Default | Meaning |
|---|---|---|
| `stream_radius` | `120` | m: an instance is created closer than this |
| `stream_hysteresis` | `30` | m: removed farther than `stream_radius + stream_hysteresis` |
| `spawn_per_tick` | `8` | how many to create per tick (a tick is 250 ms) |
| `spawn_first_tick` | `64` | how many to create on the first tick of the level |
| `release_per_tick` | `16` | how many to remove per tick |
| `min_free_ids` | `1500` | with fewer free ALife ids, decor is not created |
| `floor_check` | `4` | m: no floor within this range - the record sleeps (`0` - do not check) |
| `bound_interval` | `300` | ms: how often contours and areas are checked (who entered and left); only while someone is subscribed to contour or area events |
| `use_interval` | `100` | ms: how often the usable point under the crosshair is searched; only while someone is subscribed to `layout_point_on_use` |

### Functions

`id` is the layout id from `[layout]`. `level_name` is the loaded level by default.

| Function | What it does and returns |
|---|---|
| `addons.layout_load(file[, opts])` | loads a layout from a file (path relative to `$game_config$`). Returns `id` or `nil, reason`: `"no_file"`, `"no_id"`, `"format"`, `"exists"` (a layout with this `id` is already loaded from another file; the same file again just returns `id`). `opts`: `decor = false` means no decor. `smarts = false` skips layout smart creation. `on_decor = function(obj, {layout, key, sec, level})` is called when a decor instance goes online. `replace = true` replaces the loaded layout with the same `id` (it keeps its place in the load order, which determines the focus priority of points and the order of `layout_bounds_at`). `owner` is the owner and takes priority over everything else. Without `owner`, the owner is the calling addon, also outside `on_load`. `addon_reload` and turning the addon off remove its layouts. The base game does not change the `opts` table (it works with a copy) |
| `addons.layout_load_text(text, name[, opts])` | the same from ltx text (an editor draft). `name` is only for the log. Reasons: also `"no_text"`. `opts.patrols = true` hands the paths to the engine at once (`level.patrol_paths_load`) after the layout is accepted. `opts.smarts = false` skips smart terrains. `opts.id` loads under this id instead of `[layout] id` (this is how the editor shows a draft next to the mode's layout). A draft with `opts.id` never creates smart terrains, even when `smarts` is not set. Loading again under the same `id`: the same `name` and the same text do nothing (returns `id`, paths are not rewritten in the engine). Another text or another `name` without `replace = true` gives `nil, "exists"`. With `replace = true` the layout is replaced in place. The text is checked before parsing (`utils.ltx_text_precheck`). A structure error (a section header without `]`, a section twice, a parent not declared above, `#include`) gives `nil, "format"` and the warning `text:<name> is refused - line N: ...` with the line number |
| `addons.layout_unload(id)` | unloads; returns `true`, or `false` if there is no such layout. Removes routes defined from the text layout, decor instances, and the runtime paths this layout actually handed to the engine through `opts.patrols` (only if the path is still runtime and was not added by another loaded layout) |
| `addons.layouts()` | a list `{id, source, file, owner, levels, decor, title}` of loaded layouts in load order |
| `addons.layout_levels(id)` | a list of the layout's levels |
| `addons.layout_point(id, name[, level_name])` | a point or `nil`: `{name, level, x, y, z, h, tags, tag_list, position, vertex, game_vertex}`. `tags` is a set `{tag = true}`, `tag_list` is an array, `position` is a `vector`. `vertex` (AI-grid vertex) is only for the loaded level. `game_vertex` is the game graph vertex (for another level, the nearest one; needs ALife) |
| `addons.layout_points(id[, level_name[, tag]])` | an array of such points; with `tag`, only those with this tag |
| `addons.layout_area(id, name[, level_name])`, `addons.layout_areas(id[, level_name[, tag]])` | the same for areas, plus the field `radius` |
| `addons.layout_route(id, name[, level_name])` | `route id, props` for `addons.route_follow`; or `nil, reason`: `"unknown"` (no such route), `"other_level"` (a route of a level that is not loaded: points are checked on the AI grid of the loaded level), `"no_points"`. `props` is a table from `.props` |
| `addons.layout_routes(id[, level_name])` | route names |
| `addons.layout_patrol(id, name)` | the patrol path name (as the engine knows it), if it is in the layout **and** the engine knows it; otherwise `nil`. `name` is as in `patrols =` or the engine name |
| `addons.layout_patrols(id[, level_name])` | patrol names from the layout as the engine knows them (without an engine check): the section name in lowercase or the `name` key |
| `addons.layout_smarts(id[, level_name])` | copies of layout smart terrain records. Fields: `key` (name from the file), `name` (stable ALife name `gwls_<layout>_<level>_<key>`), `layout`, `level`, `x`, `y`, `z`, `lvid`, `gvid`, `type`, `title`, `owner`, `radius`, `max_population`, `jobs`, `services`, and, after creation, `id`. You may read the table, but editing it does not change the smart terrain |
| `addons.layout_smart(id, name[, level_name])` | one smart terrain record by its name from the file (`[smart@...@<name>]`), or `nil` |
| `addons.layout_smart_object(id, name[, level_name])` | the server object of the smart terrain, if it has already been created and belongs to this record; otherwise `nil` |
| `addons.layout_decor(id[, level_name])` | copies of decor records `{key, sec, x, y, z, h, p, b, visual, lift, opts, id, sleep}`. `id` is the instance id while it is created; `sleep` is the reason for sleeping |
| `addons.layout_decor_object(id, key)` | the game object of record `key` of the loaded level while the instance is online; otherwise `nil` |
| `addons.layout_decor_enable(id, on)` | turns the layout's decor display on or off; `false` if there is no such layout |
| `addons.layout_bound(id, name[, level_name])`, `addons.layout_bounds(id[, level_name[, tag]])` | a contour `{name, level, bottom, top, tags, tag_list, points = {{x, y, z}, ...}, center, radius}` or `nil` / a list of contours (with `tag`, only those with this tag). `tags` is a set `{tag = true}`, `tag_list` is an array, `center` is a `vector` (the center, with height averaged over the points), `radius` is the radius of a circle around the contour seen from above. This is a copy: editing the table does not change the contour ("[Contours](#contours-bound)") |
| `addons.layout_inside(id, name, what[, level_name])` | `true` if a point / object / object id is inside the contour (by plan and by height). `what` is a `vector`, `{x, y, z}`, a game object, or an online object id. If there is no contour or object: `false` |
| `addons.layout_bounds_at(what[, level_name])` | `{{layout = <layout id>, name = <contour name>}, ...}` - all contours of all loaded layouts that contain the point |
| `addons.layout_bound_objects(id, name)` | `{id, ...}` - the living creatures (actor, stalkers, mutants) inside the contour now. Only the loaded level; the rest are offline. The actor is id `0` |
| `addons.layout_in_area(id, name, what[, level_name])`, `addons.layout_area_objects(id, name)` | `bool` / `{id, ...}` - whether it is inside the area, and who is inside now (for details, see "[Areas: enter and leave](#areas-enter-and-leave)") |
| `addons.layout_point_use(id, name, opts \| false \| nil[, level_name])` | `bool`: turns the point's "usability" on, off, or returns it during the game ("[Usable points](#usable-points-use-and-an-object-on-a-point-prop)") |
| `addons.layout_point_prop(id, name, what \| false \| nil[, {level, h, lift}])`, `addons.layout_point_prop_object(id, name)` | `bool` / object or `nil`: puts or replaces (`what`) the object on the point during the game, removes it (`false`), or returns it to the file's state (`nil`) |

A layout lives until the end of the Lua state (loading a save, a new game). A mode with `rules.layout` gets it again on each level. If you loaded a layout by hand, load it again in `on_game_start` / `actor_on_first_update` and remove it in `on_unload` (`addons.layout_unload`). `addon_reload <id>` and turning the addon off remove its layouts themselves (by owner and by the `on_decor` environment).

### Layout smart terrains (`smart`)

A layout smart terrain is a regular ALife smart terrain of class `SMRTTRRN`, created by the base game from a layout file. Use it when a mode or addon needs a persistent camp, base, resource point, or lair without editing `all.spawn`. The base game creates it through `alife():create_smart("gw_layout_smart", vector, lvid, gvid, name)`, where `name` is already stable: `gwls_<layout>_<level>_<name>`. This engine export only adds smart creation with a chosen name; the existing `alife():create` overloads and the Plugin API ABI did not change.

The smart name in the file (`[smart@l01_escape@camp]`) must be unique within the level and made of lowercase Latin letters, digits, and `_`. The position, `level_vertex_id`, and `game_vertex_id` are required. If the vertices are invalid, belong to another level, or, on the loaded level, do not match the position, the record is skipped with a `[layout smarts] ... invalid AI/game vertex or another location pack; skipped` warning.

If two combinations yield the same stable name, the second layout load returns `nil, "smart_collision"`. While any addon listed in `requires` is unavailable, the Bases map and the simulation both skip the smart terrains of that layout.

Fields of `[smart@...]`:

| Key | Meaning |
|---|---|
| `position` | `x, y, z`, the smart terrain point |
| `level_vertex_id`, `game_vertex_id` | AI-grid and game graph vertices. `game_vertex_id` defines the level and simulation distances |
| `type` | `resource`, `base`, `camp`, `point`, `lair`, or `territory`; default is `territory` |
| `title` | localization id or author name. For the map and smart terrain title, the base game translates it through `game.translate_string`; empty means the file name |
| `owner` | owner faction; empty means no owner. Values `"none"` and `"monster"` do not set an owner |
| `radius` | squad arrival radius, m; invalid or nonpositive values become `30` |
| `max_population` | smart terrain population limit, a whole number from `0` to `65534`. Invalid values default to `10` |
| `jobs` | names of `[job@<level>@<smart>@<name>]` sections |
| `services` | roles of `[service@<level>@<smart>@<role>]` sections |

A job references a patrol in `path` and an optional look path in `look`. Leave `priority` blank for automatic priority. Enter `0` to set the priority explicitly to zero. Put extra scheme parameters in `[job@<level>@<smart>@<name>.params]`. Normal job conditions still apply, including the night check for sleep. Choose one of these `kind` values.

| Job | Requirements |
| --- | --- |
| `generic_point`, `mob_home` | Smart terrain center |
| `campfire_point` | Optional `point` names a layout point for the seat. The heading `h` sets the facing direction. With no point or an occupied seat, the NPC chooses a place by a campfire linked to the smart or looks for cover. This job does not spawn a fire. |
| `walker`, `patrol`, `surge`, `collector`, `sleep` | Patrol path. For `sleep` use one or two points |
| `guard`, `follower` | Each `follower` needs exactly one `guard` on the same path. Two `guard` jobs on that path make the assignment ambiguous. |
| `camper`, `sniper` | A path. The look path must differ from the main path |
| `animpoint`, `animpoint_surge` | An existing smart cover name in `cover` |
| `beh`, `beh_surge`, `beh_trader` | A layout point name in `point`. The `beh_trader` job lets NPCs sell items |
| `heli_move`, `heli_hide`, `heli_move_point` | Patrol path |
| `custom` | A `logic` file and a `section` with an `active` scheme. Paths are absolute by default. Supports `prefix_name`, `prior`, `suitable`, `monster_job` and `heli_job`. The scheme determines the job type ID. To override it, specify a registered `job_type_id` in the parameters |

Services create squads. In `services` list each role at most once. Choose from `mechanic`, `trader`, `barmen`, `medik`, `explorer` and `unik`. A `[service@<level>@<smart>@<role>]` section can specify a squad `section` of class `ON_OFF_S`. The squad must define `npc` or `npc_random`. If `section` is empty, the game looks up `<faction>_sim_squad_<role>`. To spawn the squad, it checks the service `faction` first, then the faction of the specified squad, then the current owner. If none is available, the service waits for settlement. The `job` field reserves a job for this role. Assign a job to only one service. If the job specifies a `role`, it must match the service role.

Assign faction leaders on the Bases tab. Services, including `unik`, cannot use `*_sim_squad_leader` sections. You can station squads at a layout smart terrain. Player start locations are limited to `all.spawn` points because the engine places the player before it creates layout smart terrains.

Set `trade` to a file relative to `configs` with a `[trader]` section. An empty field or an unavailable profile keeps normal trading. The layout accounts for live and packed squads and only removes services it created when unloaded.

The Bases map accepts extra points via `CUIFactionEditorMapWnd:AddExternalSmart(name, level, position, type, owner, title)`. It returns a point ID or `MAX_U32_TYPE_SIZE` on failure. The `ClearExternalSmarts()` method clears them in this window. The menu reads installed files and static `layout` rules. It does not call mode functions.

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

Simulation props for a layout smart terrain come from the runtime provider `core.layout_smarts`: it takes numeric keys from the `default_<type>` section of `misc\simulation_objects_props.ltx`, sets the type flags (`base`, `camp`, `lair`, and so on) and `max_population`, then applies `misc\simulation_objects_props_custom.ltx` by the stable smart terrain name. The numeric snapshot of the final props is published to `data_bus` under `simulation/props/<smart name>` as an array `{"key1", value1, "key2", value2, ...}`. Native code such as `gw_eoc` reads the same data; the Plugin API ABI did not change for this.

Drafts and previews: `addons.layout_load_text(text, name, {id = "<draft>"})` does not create persistent smart terrains. To check a file without smart terrains, pass `opts.smarts = false` to `addons.layout_load` or `addons.layout_load_text`. Smart terrains are removed only for their own layout, on a safe tick through `smart_terrain.release_runtime_smart`, not from a registration callback.

### Contours (`bound`)

A **contour** is a closed area on a level: a polygon of points with a bottom and a top limit (a prism). It is one more kind of layout object, like a point or an area. An addon can ask "who is inside now?" and subscribe to the event bus events "entered" and "left". The base game only **reports**. What to do with someone who entered or left (a buff, damage, keeping them out) is up to the addon or plugin. A contour does **not** restrict NPCs.

The format is a `[bound@<level>@<name>]` section. List the contour's name in `bounds = name1, name2` of the `[level@<level>]` section:

```ini
[level@l01_escape]
; contours of this level; names are lowercase Latin letters, digits, and _
bounds = camp, arena

[bound@l01_escape@camp]
bottom = -30.0              ; bottom limit, absolute height y, m (optional)
top    = 10.0               ; top limit, m (optional)
tags   = safe, start        ; tags, as for points and areas: for the layout_bounds(id, level, tag) query
auto_height = true          ; editor only: limits are computed from the points; not read by the base game
p001 = -200.0, -20.1, -140.0   ; polygon vertices in order, x, y, z
p002 = -180.0, -20.3, -140.0
p003 = -181.0, -19.8, -160.0   ; the last vertex connects to the first by itself
```

- At least 3 points (fewer: the contour is not loaded, with the warning `the bound <name> has N point(s), 3 or more are needed`) and at most 128 (extra ones are dropped, with the warning `only the first 128 are taken`).
- **Inside** means the point lies in the polygon seen from above (by `x` and `z`, the even-odd ray rule) and `bottom <= y <= top`. A concave polygon works too.
- With no `bottom` or `top`, the limits come from the points: the bottom is the lowest point minus 5 m, and the top is the highest point plus 10 m.
- If `top` is below `bottom`, the base game swaps them and writes the warning `has top ... under bottom ... - swapped`.

Contour queries are in the "Functions" table above: `addons.layout_bound`, `addons.layout_bounds`, `addons.layout_inside`, `addons.layout_bounds_at`, `addons.layout_bound_objects`.

#### Events `layout_bound_on_enter` and `layout_bound_on_leave`

The schema of both: `layout_bound_on_enter(layout_id, bound_name, object_id, level, reason)` and `layout_bound_on_leave(layout_id, bound_name, object_id, level, reason)`.

| Argument | Type | What |
|---|---|---|
| `layout_id` | `string` | layout id (`[layout] id`, or `opts.id` for `layout_load_text`) |
| `bound_name` | `string` | contour name |
| `object_id` | `number` | object id: the actor is `0` (like `db.actor:id()`), a stalker, or a mutant |
| `level` | `string` | the contour's level (the loaded one) |
| `reason` | `string` | the reason, see the table below |

| Event | `reason` | When |
|---|---|---|
| enter | `"move"` | came inside |
| enter | `"online"` | appeared online already inside (spawn, going online) |
| enter | `"start"` | was inside when tracking began: entering the level, loading a save, loading a layout or a contour appearing, the first subscriber |
| leave | `"move"` | went outside |
| leave | `"offline"` | went offline or was removed while inside |
| leave | `"death"` | died inside (a corpse no longer counts) |
| leave | `"unload"` | the contour disappeared (the layout was unloaded or replaced without it) or the level is unloading |

Example: an addon tracks who is in the `camp` contour now and removes its subscriptions on unload:

```lua
local LAYOUT, BOUND = "my_mode", "camp"   -- layout id and contour name from the ltx

-- Entered the contour (the player, a stalker, or a mutant)
local function on_enter(layout_id, bound_name, object_id, level_name, reason)
  if layout_id ~= LAYOUT or bound_name ~= BOUND then return end   -- other contours are not needed
  -- object_id == 0 - the player. reason == "start" also arrives after a save is loaded:
  -- do not give a reward "for entering" on "start" without checking that it was not given yet.
  -- In the log: "[my_addon] enter camp: 0 (move)"
  utils.debug("[my_addon] enter %s: %s (%s)", bound_name, tostring(object_id), reason)
end

-- Left the contour. reason == "death" - died inside, "offline" - went offline
local function on_leave(layout_id, bound_name, object_id, level_name, reason)
  if layout_id ~= LAYOUT or bound_name ~= BOUND then return end
  utils.debug("[my_addon] leave %s: %s (%s)", bound_name, tostring(object_id), reason)
end

function on_game_start()
  -- Tracking turns on as soon as one of the two events gets a subscriber
  RegisterScriptCallback("layout_bound_on_enter", on_enter)
  RegisterScriptCallback("layout_bound_on_leave", on_leave)
end

function on_unload()
  -- With no subscribers, the base game stops checking contours
  UnregisterScriptCallback("layout_bound_on_enter", on_enter)
  UnregisterScriptCallback("layout_bound_on_leave", on_leave)
end
```

In the log: `enter camp: 0 (start)` - the player loaded a save while standing inside; `leave camp: 1234 (death)` - the NPC with id `1234` died inside.

Notes:

- Only **living creatures** (actor, stalkers, mutants) online on the **loaded level** are tracked. Contours of other levels stay silent.
- The check runs once per `bound_interval` ms (`[gw_layout_settings]`, `300` by default) and **only while someone is subscribed to one of the two events**. With no subscribers there is no work and the state is reset, and the first new subscriber gets an enter with `"start"` for everyone already inside. A subscriber that subscribes when others are already subscribed does **not** get `"start"` for those already inside. Get the current state with `addons.layout_bound_objects(id, name)`. A fast pass through an edge between checks can go unnoticed.
- After a save is loaded and on entering a level, everyone already inside arrives again with `reason = "start"`. Nothing is written to the save: "who is inside" lives in memory.
- If a layout was replaced with the same id (the editor reloads the draft), events come only for the difference. If a contour disappeared from the new layout, a leave with `"unload"` arrives at the next check. If a contour was moved and a creature ended up outside, a leave with `"move"` arrives.
- `addons.layout_unload(id)` sends `layout_bound_on_leave` with `"unload"` for everyone who was inside, at once, inside the same call.
- The `gwd_level_editor` editor loads the draft under the id `<id>__draft` while the "Draft decor in the world" switch is on in the "Check" tab. Events for it arrive with `layout_id = "<id>__draft"` (see "How to: level layout"). If the mode's layout with the same id is also loaded, its contours are tracked too: each enter and leave arrives twice, with `layout_id = "<id>"` and with `layout_id = "<id>__draft"`.

### Areas: enter and leave

An `[area@<level>]` area (`<name> = x, y, z, radius [| tags]`) is tracked the same way as a contour. **Inside** means closer than `radius` to the center by plan (horizontally) and from `y - 5` to `y + max(radius, 10)` m by height. Queries: `addons.layout_in_area(id, name, what[, level_name])` → `bool` (`what` is as in `layout_inside`) and `addons.layout_area_objects(id, name)` → `{id, ...}` - the living creatures inside now (the actor is `0`).

Event bus events: `layout_area_on_enter(layout, area, object_id, level, reason)` and `layout_area_on_leave(layout, area, object_id, level, reason)`. The arguments and `reason` are as for contours (`move`, `online`, `start` on enter; `move`, `offline`, `death`, `unload` on leave). The check interval is the same `bound_interval`. The check runs while anyone is subscribed to contour **or** area events, and the rules about `"start"` and unloading are the same.

```lua
-- The player entered the safe_zone area of the my_mode layout
local function on_area_enter(layout, area, object_id, level_name, reason)
  if layout ~= "my_mode" or area ~= "safe_zone" or object_id ~= 0 then return end
  utils.debug("[my_addon] player entered %s (%s)", area, reason)   -- in the log: "player entered safe_zone (move)"
end

function on_game_start()
  RegisterScriptCallback("layout_area_on_enter", on_area_enter)
end

function on_unload()
  UnregisterScriptCallback("layout_area_on_enter", on_area_enter)   -- with no subscribers, tracking turns off
end
```

### Usable points (`use`) and an object on a point (`prop`)

A point can become "usable": the player aims at it and presses "Use". The base game **only reports** with events. What the use does is up to the addon. Point options are written in the record's tail after `|`, together with the tags:

```ini
[point@l01_escape]
; name = x, y, z, h | tags, options
; use       - localization string of the tip (or 1 - the standard "Use"); without use the point is not usable
; use_radius- use radius, m (2 by default)
; prop      - the section or model the base game puts on the point (decor record prop:<name>)
; any other key=value pairs go to the point's opts (addons.layout_point(...).opts)
lever_1 = -200.0, -20.1, -140.0, 0 | gate, use = st_my_lever_tip, use_radius = 1.5, prop = dynamics\box\box_wood_01, door = gate_a
```

- **Tip.** While the camera ray passes no farther than 0.7 m from the point (raised by 0.5 m) and the actor is within `use_radius`, `[<key>] <text>` is shown in the center of the screen (the custom static `gw_layout_use_hint`). The tip is hidden by a window, the mode's panel, a wall between the camera and the point, and another engine object closer on the ray (an NPC, an item, decor). The point's own object (`prop`) does not interfere. The string `st_gw_layout_use` is "Использовать" / "Use".
- **Events.** `layout_point_on_focus(layout, point, focused, level)` - the aim came to the point (`true`) or left (`false`). `layout_point_on_use(layout, point, object_id, level)` - the use key was pressed (`object_id` is the actor, `0`). The point search runs once per `use_interval` ms (`[gw_layout_settings]`, `100` by default) and **only while someone is subscribed to `layout_point_on_use`**: no subscriber, no tip.
- **`addons.layout_point_use(id, name, opts | false | nil[, level])`** → `bool`. On top of the file during the game: `opts = {tip = "string", radius = m, enabled = bool}` (also turns on a point without `use`), `false` turns it off, `nil` returns it to the file's state. `false` if there is no layout or point.
- **`addons.layout_point_prop(id, name, what | false | nil[, {level, h, lift}])`** → `bool`: puts or replaces (`what` is a section or model) the object on the point, removes it (`false`), or returns the object from the file (`nil`). What an addon set through `layout_point_use` / `layout_point_prop` returns to the file's state on its `addon_reload` or when it is turned off. `addons.layout_point_prop_object(id, name)` → the game object while the instance is online, otherwise `nil`.
- Edits made by `layout_point_use` and `layout_point_prop` are **not saved anywhere** and live until the layout is unloaded or the Lua state ends (loading a save). Set them again after loading.
- Point objects (`prop`) count in the layout's `requires`, like ordinary decor. In the `gwd_level_editor` editor, the fields are "Use" (`use`), "Use radius" (`use_radius`, only in the ImGui window), and "Object" (`prop`). A usable point is drawn as a ring of its radius. The checks are "No translation of the tip" and "No section or model of the object".

Example: a lever changes its tip and object on every use.

```lua
local LAYOUT, POINT = "my_mode", "lever_1"
local pulled = false

local function on_use(layout, point, object_id, level_name)
  if layout ~= LAYOUT or point ~= POINT then return end
  pulled = not pulled
  -- A different tip and a different object; nothing is written to the file
  addons.layout_point_use(layout, point, {tip = pulled and "st_my_lever_off" or "st_my_lever_on"})
  addons.layout_point_prop(layout, point, pulled and "dynamics\\box\\box_metall_01" or nil) -- nil: return the object from the file
  utils.debug("[my_addon] lever %s", pulled and "pulled" or "released")
end

function on_game_start()
  RegisterScriptCallback("layout_point_on_use", on_use)
end

function on_unload()
  UnregisterScriptCallback("layout_point_on_use", on_use)
end
```

## Main menu music

```lua
addons.register_menu_track{
  -- path in $game_sounds$ without .ogg (gamedata\sounds\music\my_addon\theme.ogg)
  file     = "music\\my_addon\\theme",
  -- string id or text of the title under the music button
  title    = "st_my_addon_theme",
  -- file size in bytes: a check that this is the right file
  size     = 3829,
  -- Adler-32 of the whole file
  adler    = 2834429967,
  -- length in ms; without it, the sound length is used
  duration = 95000
}
```

- Addon tracks come after the base game tracks. The playlist is re-read each time the menu music starts.
- Without `size` or `adler`, you get the warning `not fully checked`, and the track plays.
- The file must lie loose: a track from a `.db` archive is rejected (`file missing or unreadable`).
- Refusal: no `file`, a repeat, a match with a base game track, fields that are not numbers.
- `addon_reload` also removes a track that was registered without `opts.owner` outside `on_load` (owner `unknown`): the track is identified by the module of the addon that called `register_menu_track`. The exception is a tail call `return addons.register_menu_track{...}`: the caller's module is not visible, so such a track with no owner stays until the end of the Lua state. Registering again after a reload works.

## Faction Editor tabs

An addon adds its own tab to the Faction Editor (main menu → "Faction Editor"). The button goes into the row of tabs after the base ones, and the content goes into the shared scroll area. For a step-by-step example, see "[Recipe 5. Your own tab in the Faction Editor](../recipes/#recipe-5-your-own-tab-in-the-faction-editor)".

```lua
function on_load(ctx)
  addons.register_faction_editor_tab{
    id             = "my_addon",           -- required: letters, digits, "_", up to 48 characters; not a base tab id
    caption        = "st_my_addon_fe_tab", -- string id of the button text; the id by default
    order          = 100,                  -- place among addon tabs, left to right; 10000 by default
    scroll_height  = 600,                  -- height of the scroll area: 16 .. 10000 (600 by default)
    shows_factions = true,                 -- false - the faction list on the left is hidden while the tab is open (as for "General")
    build   = function(ctx) end,           -- required: create the controls once when the window is built
    refresh = function(ctx, faction) end,  -- the tab was shown or the selected faction changed
    save    = function(ctx) end,           -- "Save", if the tab called ctx.mark_edited()
    discard = function(ctx) end,           -- the editor was closed without saving

    -- optional: editor actions on factions, so the tab's data follows the factions
    on_faction_created = function(ctx, faction) end,        -- "Create": a free slot became a new faction
    on_faction_copied  = function(ctx, from, to) end,       -- "Copy": slot to is a copy of from
    on_faction_deleted = function(ctx, faction, freed) end, -- "Delete": freed - the slot was erased and is free
    on_faction_reset   = function(ctx, faction) end,        -- "Reset" the selected faction
    on_reset_all       = function(ctx) end                  -- "Reset all"
  }
end
```

| `def` field | Default | Meaning |
|---|---|---|
| `id` | — (required) | tab id: letters, digits, `_`, at most 48 characters (the id is part of the `ctx.on` window names). Not `general`, `armament`, `visuals`, `bases`, `relations`, `events`, `common`. A repeat is a refusal |
| `caption` | `id` | string id of the button text (the button is 68 px wide, like the base ones: keep the caption short) |
| `order` | `10000` | order of addon buttons left to right; base tabs always come first |
| `build(ctx)` | — (required) | once, when the editor window is built (first opening, after saving, after a resolution or language change) |
| `refresh(ctx, faction)` | — | on every show of the tab and on every change of the selected faction while the tab is open (selection in the list, "Create", "Copy", "Delete", "Random", reset). It can come several times in a row, so make it idempotent |
| `save(ctx)` | — | on the "Save" button, only if the tab has called `ctx.mark_edited()` since the last save. An edit only on the addon's tab does not make the editor rewrite its config |
| `discard(ctx)` | — | the editor was closed with "Cancel" or Esc without saving (after confirmation, if there were edits) - reset the unsaved data |
| `on_faction_created(ctx, faction)` | — | "Create faction": a free slot `faction_N` became a new faction. Only in the editor - it reaches the disk on "Save", and "Cancel" discards it. Set the tab's values for the new faction (and not what the previous slot may have left) and call `ctx.mark_edited()` |
| `on_faction_copied(ctx, from, to)` | — | "Copy faction": slot `to` became a copy of `from`. Also only in the editor, until "Save" |
| `on_faction_deleted(ctx, faction, freed)` | — | "Delete faction". `freed = true` - the user's slot was erased and freed, and the editor **has already written** this to disk (leaving without saving does not undo the deletion): delete the tab's data for the slot at once, or the next faction in this slot will get it. `freed = false` - a base faction was only turned off, and the checkbox in the list brings it back as it was: keep the data |
| `on_faction_reset(ctx, faction)` | — | "Reset" the selected faction: its settings went back to default, the editor has already written this to disk - reset and save the tab's data for it |
| `on_reset_all(ctx)` | — | "Reset all": all factions went back to default, the editor has already written this to disk - reset and save all the tab's data |
| `scroll_height` | `600` | height of the scroll area and the tab container, px: a number from 16 to 10000 |
| `shows_factions` | `true` | `false` hides the faction list while the tab is open |

`opts.owner` (or `def.owner`) is the owner, by the general rule.

`ctx` is one table per tab and editor window. All functions get it:

| Field | What it is |
|---|---|
| `ctx.id`, `ctx.owner` | tab id, registration owner |
| `ctx.parent` | the tab container in the scroll area (`CUIStatic`, `ctx.width` × `ctx.height`, from 0, 0). Put your controls here: it is shown and hidden together with the tab |
| `ctx.xml` | your own `CScriptXmlInit`, not parsed yet: `ctx.xml:ParseFile("my_addon_fe.xml")` - the addon's templates |
| `ctx.editor_xml` | the editor's `CScriptXmlInit` (`ui_mm_faction_editor.xml`): use only the `Init*` calls of its templates (`"main_dialog:btn_tab"`, `"main_dialog:faction_name_input"` ...). `ParseFile` on it breaks the editor |
| `ctx.add(name, ctrl)` | remember a control in the tab's group (returns `ctrl`). A control outside `ctx.parent` (for example on `ctx.dialog`) is also hidden together with the tab after this. As for base tabs, each control of the group gets `Show(true)` on every show of the tab: hide a deliberately hidden control again in `refresh` (it comes right after) |
| `ctx.get(name)` | the control given to `ctx.add` |
| `ctx.on(name, ctrl, event, fn)` | register `ctrl` in the window under the name `gw_fe_<id>_<name>` and hang the callback `fn(ctx)` on `ui_events.<event>`; `fn` is called in protected mode. For a second event of the same control, use `ctrl = nil`. Returns the window name. `nil` and a log warning mean there is no event or function, or the window name is already taken: by another tab (names are glued together: tab `a` + name `b_c` and tab `a_b` + name `c` give the same `gw_fe_a_b_c`, and the first one keeps it) or by the editor's paging arrows (`gw_fe_tab_pager_prev`, `gw_fe_tab_pager_next`) |
| `ctx.faction()` | the section of the selected faction (`"stalker"`, `"faction_3"` ...) |
| `ctx.faction_name([faction])` | the faction name as the editor shows it now (with unsaved edits) |
| `ctx.is_user_faction([faction])` | `true` - a user faction `faction_1` … `faction_10` |
| `ctx.is_faction_created([faction])` | the faction exists in the editor now (the slot is created, the base one is not deleted) |
| `ctx.is_active()` | the tab is open now |
| `ctx.mark_edited()` | the tab's data changed: "Save" will call `save`, "Cancel" will ask for confirmation |
| `ctx.is_edited()` | `mark_edited` was called after the last successful `save` / `discard` |
| `ctx.data` | a table for the addon's state in this window |
| `ctx.wnd`, `ctx.dialog` | the editor window (`Register` / `AddCallback`, if `ctx.on` is not enough) and its panel |

- **Buttons.** Addon buttons go into the free part of the tab row (now between "Events" and "General"), and two fit there. If there are more tabs, arrows with the page number `n/m` above them appear to the right of the buttons. They page in a circle, and the open tab stays open. The layout is the same for 4:3 and 16:9.
- **Protected calls.** `build`, `refresh`, `save`, `discard`, `on_faction_*`, `on_reset_all`, and `ctx.on` callbacks with an owner other than `core` run through the engine's protected call. An error gives `! [addon:<id>] faction editor tab '<id>' <function> (...) failed:` with a stack, and the editor keeps working. If `build` fails, the tab is missing in this window (its controls are hidden, there is no button, and the warning is `[faction_editor] tab '<id>' of [<owner>]: build failed`). If `save` fails, the tab stays changed: "Cancel" will ask for confirmation, and the next "Save" will call `save` again.
- **When it is visible.** The editor window is built on the first opening and kept between openings. Tabs from `on_load` are visible at once. Registering later (`on_game_start`, a callback) and removing with the console command `addon_reload <id>` change the registry version, and the window is rebuilt on the next opening.
- **Data.** The addon decides where to store the tab's data: `axr_main.config` (`axr_options.ltx`, its own section), its own ltx, or the save. The editor writes nothing for the addon.
- **Actions on factions.** "Create", "Copy", "Delete", "Reset", and "Reset all" call `on_faction_*` / `on_reset_all` on every built addon tab (open or not) before the editor shows the result. The open tab then gets `refresh`. Without these callbacks, the tab's data does not follow the factions: a deleted slot leaves its data to the new faction in the same slot, and resets do not reset the tab. "Random" has no callback - `refresh` comes after it.
- **Not covered.** The "Save" and "Cancel" buttons are shared by all tabs. The settings window and the PDA are not involved here: they have their own registries.
- Refusal (`false` and a warning): no `id`, forbidden characters, an `id` longer than 48 characters, a base tab id, a repeat, no `build`, `refresh` / `save` / `discard` / `on_faction_*` / `on_reset_all` that are not functions, a `caption` that is not a string, a `scroll_height` that is not a number from 16 to 10000 (including NaN and infinity), a `shows_factions` that is not `boolean`.

A sample is `GlobalWar\addons\tests\test_fe_tab` (a checkbox and a string per faction in `axr_options.ltx`, all callbacks of actions on factions that write to the log, a tab with a deliberate error, and empty tabs for testing paging - the modes are in `configs\test_fe_tab\settings.ltx`).

## Appearance window panels

The choice of appearance variants (slots `ui.*`, `audio.*`, `world.*`, and addon slots) is in the settings, in the "Appearance" section (see "[Slots](../slots/#choosing-a-provider)"). Each slot row has a "Details" button - the variant's **details window**: a title, a description, and a preview from the `[slot.<slot>]` fields. A panel lets an addon show its own controls in place of the preview and description: details about the provider, its settings, a richer preview. The title, the "addon and version" line, and the slot marks stay. A provider without a panel looks standard.

You can give a panel in two ways:

- **`[slot.<slot>] panel = <module>`** in `addon.ltx` is the main way for a provider. The module lies in the addon's shared `gamedata\scripts\`, so it is visible even when the provider is not selected. On the first opening of the window in a Lua state, the window loads the panel modules for all providers of slots with a choice (selected or not) and calls `<module>.appearance_panel(slot, provider)`. The function returns a `def` without `slot` and `provider`. The window registers it itself, and the provider is the owner.
  - **The module code runs during this load** - on the first opening of the window, both in the main menu and in the game (the window also opens from the menu during a game), including for a provider that is not selected. Keep only function and constant declarations at the top level: no side effects, subscriptions, or heavy work. Do everything the panel needs in `build` / `show`. the addon's own.** The window loads a module only if the file `scripts\<module>.script` is a layer of the provider addon itself (the shared `gamedata\` or its set) and does not replace a script of the base game or another addon (engine: `addon_lua.module_owner`). The name of a module of the base game or another addon is rejected with the line `! [addon:<id>] <slot>|<provider>: [slot.*] panel = <module> is not a module of the addon (...), it is not used`. The same rule applies to `[slot.<slot>] entry` (`on_slot_active` is not called). The catalog validator checks that the panel module lies in the package's shared `gamedata/scripts/` (`slot_panel_missing`), and that the `entry` module lies there or in the slot's set (`slot_entry_missing`).
  - **The module name is lowercase** and has the prefix `<id>_` (`my_theme_panel`). The file is found case-insensitively, but the Lua module is named as written in `addon.ltx`, so `My_Panel` and `my_panel` would give two instances of one file. If there is no module or no `appearance_panel` function, or it returned a non-table, you get a warning and the provider is shown by its fields. An error in the module gives the line `! [addon:<id>] appearance panel module '<module>' (no panel) failed:`, and the provider is also shown by its fields. The engine reads the key (the `provider.panel` field). An engine older than this field does not know the key, so there is no panel from `panel`.
- **`addons.register_appearance_panel(def, opts)`** from `on_load`. The `[lua] entry` of an addon that provides slot providers works **only while at least one of its providers is active**. So this is how a panel is registered by the base game (owner `core`), by an addon that declared its own slot and gives one panel to all its providers (`provider = "*"`), and by the settings of an already selected provider.

**Who can register a panel.** A provider can register for itself (`provider` = the owner; the `panel` module registers with the provider as owner). For another addon's provider and for `"*"` (any provider of the slot), only the base game (`core`) and the addon that declared the slot (`[slots_declare]`, `addons.slots()[slot].owner`) can. For another's provider in any slot (`slot = nil`), only the base game can. Everyone else gets a refusal with the warning `[<owner>] may not register it`. The provider's own panel takes priority: it replaces the registration of the base game or the slot owner for the same pair (in the log with `-dbg`: `the own panel of the provider replaces the one of [...]`), and when `addon_reload` removes its own, the replaced one returns.

```lua
-- my_theme_panel.script - in the shared gamedata\scripts\ of the my_theme addon
-- (NOT in slots\<slot>\: a provider's set is mounted only while it is
-- selected, and the panel is needed before selection).
-- addon.ltx:
--   [slot.my_ui_lib.theme]
--   name  = st_my_theme_name
--   panel = my_theme_panel

-- A provider setting shown by the panel. The addon decides where to store it:
-- here it is its own section of axr_options.ltx
local function load_value()
  return axr_main.config:r_value("my_theme", "dark_frames", 1) == true
end

function appearance_panel(slot, provider)
  return {
    -- Once per window, before the first show: create the controls
    -- in ctx.parent (406x116 in place of the preview and description)
    build = function(ctx)
      -- the addon's own templates (and my_theme_panel_16.xml for 16:9)
      ctx.xml:ParseFile("my_theme_panel.xml")
      ctx.xml:InitStatic("caption", ctx.parent)
      ctx.data.check = ctx.xml:InitCheck("dark_frames", ctx.parent)
      -- The callback is registered in the window under a name unique to the panel
      -- and is called in protected mode
      ctx.on("dark_frames", ctx.data.check, ui_events.BUTTON_CLICKED,
        function(c)
          -- the "Apply" button becomes available
          c.mark_edited()
        end)
    end,
    -- On every show of this provider (a click on it, opening the window):
    -- update the controls. Do not touch an unapplied edit: the player may have
    -- gone to another slot and come back
    show = function(ctx, slot, provider)
      if not ctx.is_edited() then
        ctx.data.check:SetCheck(load_value())
      end
    end,
    -- "Apply", if ctx.mark_edited() was called. Called BEFORE the provider
    -- change requests: a change restarts Lua
    apply = function(ctx)
      axr_main.config:w_value("my_theme", "dark_frames",
        ctx.data.check:GetCheck())
      axr_main.config:save()
    end,
    -- The window was closed with "Back" with an unapplied edit:
    -- return the controls to the saved state
    discard = function(ctx)
      ctx.data.check:SetCheck(load_value())
    end
  }
end
```

```lua
-- The my_ui_lib library addon declared the slot my_ui_lib.theme and is not
-- a provider itself: its on_load always runs.
-- One panel for all providers of its slot - for example, a shared
-- theme preview.
function on_load(ctx)
  addons.register_appearance_panel{
    slot     = "my_ui_lib.theme",   -- slot id; nil - any slot of the provider
    -- any provider of the slot (only the base game and the addon that declared the slot);
    -- by default - the owner addon (its own provider)
    provider = "*",
    build    = function(ctx) end,   -- required
    show     = function(ctx, slot, provider)
      -- slot and provider are tables of addons.slots():
      -- provider.id, provider.preview ...
    end,
    -- the panel went away: another provider without it, or the window was closed
    hide     = function(ctx) end
  }
end
```

| `def` field | Default | Meaning |
|---|---|---|
| `slot` | `nil` - any slot | slot id. `"*"` is not accepted: "any slot" is `nil` |
| `provider` | owner | provider id (the id of its addon, `core` is the base game) or `"*"` - any provider of the slot (only together with `slot`). Another's provider and `"*"` are only for the base game and the addon that declared the slot (see above) |
| `build(ctx)` | — (required) | once per window, before the first show of the panel |
| `show(ctx, slot, provider)` | — | on every show of a provider with this panel: a click on the provider, opening the window, after "Apply" |
| `hide(ctx)` | — | the panel goes away: a provider without it (or with another panel) is shown, the window is closed |
| `apply(ctx)` | — | "Apply", if the panel called `ctx.mark_edited()` after the last `apply` / `discard` |
| `discard(ctx)` | — | the window was closed with "Back" / Esc with unapplied edits |

Which panel a provider gets: first the pair (`slot`, `provider`), then (any slot, `provider`), then (`slot`, `"*"`). A second registration of the same pair is rejected, and the first wins (the addon higher in the order). The exception is the provider's own panel: it replaces the registration of the base game or the slot owner. If the `on_load` of an active provider has already registered a panel for its pair, the window does not ask the `panel` module. A registration by the base game or the slot owner for this pair does not interfere with the module.

`ctx` is one table per panel and window:

| Field | What it is |
|---|---|
| `ctx.owner`, `ctx.key` | registration owner, panel key `"<slot or *>\|<provider or *>"` |
| `ctx.parent` | the panel container (`CUIStatic`, `ctx.width` × `ctx.height` = 406 × 116, in place of the preview and description). Put your controls here: it is shown and hidden together with the panel |
| `ctx.xml` | your own `CScriptXmlInit`, not parsed yet: `ctx.xml:ParseFile("my_panel.xml")`. Coordinates are inside the container. `my_panel_16.xml` (16:9) is needed too, as for all UI XML |
| `ctx.dialog_xml` | the window's `CScriptXmlInit` (`ui_mm_appearance.xml`): use only the `Init*` calls of its templates, no `ParseFile` |
| `ctx.on(name, ctrl, event, fn)` | register `ctrl` in the window under a name unique to the panel and hang `fn(ctx)` on `ui_events.<event>` (protected). For a second event of the same control, use `ctrl = nil`. Returns the window name |
| `ctx.slot()`, `ctx.provider()` | the slot and provider the panel shows now |
| `ctx.is_shown()` | the panel is visible now |
| `ctx.can_change()` | the main menu without a game: providers can be changed. "Apply" applies panel settings during a game too |
| `ctx.mark_edited()`, `ctx.is_edited()` | mark an edit ("Apply" becomes available and calls `apply`); whether there was an edit after the last `apply` / `discard` |
| `ctx.set_status(text, kind)` | the window's status line; `kind` is `info`, `ok`, `warn`, `error` |
| `ctx.preview_texture(provider)` | the provider's preview texture (`[slot.*] preview`; no file - noise) |
| `ctx.data` | a table for the addon's state in this window |
| `ctx.wnd` | the window (`Register` / `AddCallback`, if `ctx.on` is not enough) |

- **Protected calls.** Panel functions, `ctx.on` callbacks, and a module's `appearance_panel` with an owner other than `core` run through the engine's protected call. An error is written as `! [addon:<id>] appearance panel '<key>' <function> (...) failed:` with a stack, and the window keeps working. If `build` or `show` fails, the panel is hidden in this window, the provider is shown by its fields, and the log has `[appearance] panel '<key>' of [<owner>]: build failed` (or `show failed`). If `apply` fails, the edit stays (the "Apply" button is available), and the status line says "Could not apply the addon settings for: …".
- **"Apply".** The button is available when another provider is selected (in the main menu without a game) or any panel has an edit. The panels' `apply` calls run first, then the provider change requests. If only panel settings changed, the status line says "The addon settings are applied".
- **When it is visible.** The window is built once per menu window and kept. Registering or removing (`addon_reload <id>`) changes the registry version: the window rebuilds the panels on the next opening, first discarding the unapplied edits of the old panels the same way as "Back": `hide` for the visible panel, and `discard(ctx)` for each panel with an edit (protected, even if its addon is already removed).
- **Data.** The addon decides where to store settings (`axr_main.config`, its own ltx, and so on). When providers change, the menu and Lua restart, and the module state is lost.
- **Launcher.** The "Appearance" screen in the launcher does not show panels: this is the game's Lua.
- Refusal (`false` and a warning): `def` is not a table, `slot` is not a string or is `"*"`, an empty `provider`, `provider = "*"` without `slot`, no `build`, other function fields that are not functions, a panel for another's provider or `"*"` from an addon that did not declare the slot (and for another's provider with `slot = nil` from anyone except the base game), a repeat of a pair (except the provider's own panel over a registration by the base game or the slot owner).

A sample is `GlobalWar\addons\tests\test_appearance_panel` (its own slot, a panel with a caption and a checkbox through `panel` and through `on_load`, error modes in `configs\test_appearance_panel.ltx`).

## Conditions, effects, schemes, keybinds, classes

An addon's record goes into the same table the base game reads (`xr_conditions`, `xr_effects`, the scheme table, `axr_keybind`, the object factory), so the base game code that reads it does not change.

Rules for all five:

- A registration cannot replace a base game name. It is refused with a hint: to replace one, you need a hook (`addons.hook("xr_conditions.<name>", fn)`).
- With one name in two addons, the **first** registration wins (the addon higher in the order), and the second is refused with the names of both owners.
- For conditions, effects, schemes, and keybinds, it is better to start the name with `<addon id>_`, otherwise you get a warning (the base game may take such a name later).
- Records that wait for a base game module to load get the state `pending` (the call returned `true`). When the module loads, they become `active` or `refused`.

```lua
function on_load(ctx)
  -- A logic condition: {=my_addon_is_rainy} / {!my_addon_is_rainy} in condlists.
  -- fn(actor, npc, params) -> bool; params - parameters from the brackets {=name(a:b)}
  addons.register_condition("my_addon_is_rainy", function(actor, npc, params)
    return level.rain_factor() > 0.1
  end)

  -- A logic effect: %=my_addon_hello(a:b)%; fn(actor, npc, params)
  addons.register_effect("my_addon_hello", function(actor, npc, params)
    utils.debug("[addon:my_addon] effect %s", params and params[1])
  end)

  -- A logic scheme: the sections my_addon_guard and my_addon_guard@... in an object's logic.
  -- module - the scheme script with set_scheme / setup_generic_scheme,
  -- like the base schemes;
  -- stype - "stalker" | "mobile" | "item" | "heli" | "restrictor" |
  -- "trader", a number modules.stype_*, or an array of these
  addons.register_scheme("my_addon_guard", "my_addon_scheme_guard", "stalker")

  -- A keybind: key - an engine action ("kCUSTOM12".."kCUSTOM15" are free
  -- for addons) or a DirectInput key ("DIK_F7").
  -- fn(state): 1 - pressed, 0 - released, 2 - held
  addons.register_keybind("my_addon_toggle", "DIK_F7", function(state)
    if state == 1 then
      utils.debug("[addon:my_addon] F7")
    end
  end)

  -- A keybind on an engine action: the player assigns the key
  -- in "Settings" → "Controls", group "Addons".
  -- opts.label - string id of the caption of this menu row
  -- (without label, the caption is the keybind name "my_addon_scan").
  addons.register_keybind("my_addon_scan", "kCUSTOM12", function(state)
    if state == 1 then
      utils.debug("[addon:my_addon] scan")
    end
  end, { label = "st_my_addon_kb_scan" })
end
```

| Function | Details |
|---|---|
| `register_condition(name, fn, opts)`, `register_effect(name, fn, opts)` | `name` is a Lua identifier. The `base name` refusal applies not only to a base game function with this name, but also to any global (`printf`, `has_alife_info`) and to the name of any script: the module sees them through globals, and an addon record would replace what the base game code calls. While the `xr_conditions` / `xr_effects` module is not loaded, the record is `pending`, and such a refusal is visible when the module loads |
| `register_scheme(name, module, stype, opts)` | waits for `modules.script` to load (the start of a session). Refusal on apply: a base game name, no module, or the module has neither `set_scheme` nor `setup_generic_scheme` |
| `register_keybind(name, key, fn, opts)` | `name` is a Lua identifier. Refusal if the name already exists in `axr_keybind`, `key` is neither an engine action nor `DIK_*`, or `opts.label` is not a string. A key that matches another's is only a warning, and both fire. The actions `kCUSTOM12..15` are in the "Addons" group of the "Controls" menu: the row caption is `opts.label` (a string id), and without it, the keybind name. Several keybinds on one action get captions separated by commas. A free action is "Free (customN)". The caption of a keybind registered after the settings window was built appears with the next window. `kCUSTOM11` is taken by the base game (the quick knife, `quickdraw.script`): a keybind on it fires together with the knife, and registration gives a warning. The default `DIK_*` value is written to `axr_options.ltx [global_keybinds] <name>`, and the player can change it (for a keybind on an engine action this line is not read: the key comes from the engine settings). Keybinds work in the game, not in the main menu. For more than four keys, default keys, and your own group in the menu, see [key groups](#key-groups-in-controls) |
| `register_class(def, opts)` | only inside `on_register_classes(ctx)` (see "[Addon Lua part](../lua/#functions-of-the-entry-point-module)"), otherwise the refusal is `too late`. `def = { client, server, clsid, script_clsid }`: `client` is an engine C++ class (`"CPhysicObject"`) or a Lua class `"<module>.<class>"`, `server` is `"<module>.<class>"`, and at least one is needed (`client` alone is not registered in the level editor - refusal `editor`). `clsid` is 1–8 characters `[A-Za-z0-9_]` (the `class` value in an object's section), `script_clsid` is the name `clsid.<name>` in scripts. A match of `clsid` with an engine C++ class is not visible from Lua. Classes go into the object factory when `on_register_classes` returns. A Lua error in `on_register_classes` does not close the game: the engine catches it for each addon, and the classes of this addon are not taken (in the journal: `refused`, `reason = "failed"`). The addon is `failed`, and its `on_load` and `on_slot_active` are not called |

`addons.list_registrations(kind)` is the journal of calls, including rejected ones: `kind` = `"condition"`, `"effect"`, `"scheme"`, `"keybind"`, `"class"`, `"task_functor"`, `"task_status_functor"`, `"task"` ([quests](#quests)) → an array `{kind, name, owner, state = "active" | "pending" | "refused" | "removed", reason, seq, ...}` (`removed` - the record was removed by the console reload of the addon, `reason = "addon_reload"`) (a scheme also has `module`, `stypes`; a keybind has `key`, `key_kind`; a class has `client`, `server`, `script_clsid`). Without `kind`, it returns a table `kind → array`.

### Checking IDs in an NPC planner

- `action_planner:has_action(id)` returns `true` if an action with that numeric ID is registered in this planner, or `false` otherwise.
- `action_planner:has_evaluator(id)` returns `true` if an evaluator is registered in this planner for the property with that numeric ID, or `false` otherwise. It leaves the evaluator uncalled.

In the module for a scheme declared through `addons.register_scheme`, check both planner slots before adding either the action or the evaluator. Call a function like this from `add_to_binder`, passing a prepared action and evaluator. On older builds without these methods, the function skips installation.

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

`planner:action(id)` and `planner:evaluator(id)` require an existing ID.

Remove your action with `planner:remove_action(id)` between planner updates, for example when unloading your addon. Never remove an action from within an action or evaluator callback. The engine calls `finalize` first if the action is running. Keep its storage available until `remove_action` returns. After removing all conditions and actions that use your property, remove its evaluator with `planner:remove_evaluator(id)`.

## Slots

A [slot variant](../slots/#multiple-choices-from-one-addon) has a distinct `provider.id`, for example `gwd_cursors__frost`. Select it with `addons.slot_select("ui.cursor", "gwd_cursors__frost")`. The `provider.owner` field holds the addon ID (`gwd_cursors`) or `core` for a built-in provider. For older engines use `provider.owner or provider.id` for addon providers.

For details about slots, see "[Slots](../slots/)".

Interface slots take file sets declared in `addon.ltx`. The shared background `ui.background` uses live switching. The `ui.loading_screen` loading screen and `ui.theme` kit theme use menu switching. [Shared menu background](../slots/#shared-menu-background), [Layered loading screen](../slots/#layered-loading-screen), [gw_ui interface theme](../slots/#gw_ui-interface-theme).

```lua
-- All slots: { [slot] = { id, name, owner, save_bound, restart, live,
--                         active, chosen, deferred,
--                         providers = { {id, owner, name, description, preview,
--                                        entry, panel, version, builtin,
--                                        active, live_ok}, ... } } }
-- name / description - string ids; owner - "core" or the id of the addon
-- that declared the slot;
-- active - the provider now; chosen - the provider of the next launch
-- (for a restart slot it can differ from active);
-- live - the slot is live (apply = live for a base game slot, the live flag in
--   [slots_declare]): changes without a Lua restart;
-- deferred - id of the provider chosen during a game and waiting for
--   the exit to the main menu; "" - none;
-- live_ok (on a provider) - the provider takes part in a live change: its set is
--   only files under configs\ui\, textures\ui\, textures\map\,
--   no [slot.*] entry, the addon has no plugin;
-- panel - the provider's panel module in the details window
-- ([slot.<slot>] panel, see "Appearance window panels");
-- an engine older than the scripts does not have the new fields (live, deferred, live_ok) - nil
local all = addons.slots()

-- id of the active provider ("core" - the base game) or nil (no such slot)
addons.slot_active("ui.main_menu")

-- A change request: the choice is written to appdata\addons.ltx [slots].
-- What happens next depends on the slot and on whether a game is running:
--  * the slot is live, the active and the new provider have live_ok - on the next
--    frame, both in the menu and in the game, without a Lua restart; then
--    gw_slots.on_slots_live_applied -> the event ui_on_slot_live_applied;
--  * otherwise in the main menu - on the next menu frame, Lua
--    restarts; action goes to the callbacks after the change; during a game - after the exit to the main menu (the deferred field);
--  * a restart slot - only the choice is recorded (both in the menu and in a game).
-- false - no slot or provider, the provider does not work,
-- a save_bound slot during a game.
addons.slot_select("ui.main_menu", "my_menu", "my_addon")

-- A live change (slot ui.hud, both providers live_ok): the interface
-- rebuilds itself; the addon recreates its own windows over the HUD on the event
--   RegisterScriptCallback("ui_on_slot_live_applied",
--     function(slot, provider, ok) ... end)
-- slot, provider - strings, ok - bool (the provider became active)
addons.slot_select("ui.hud", "my_hud", "my_addon")

addons.slot_pending()                     -- true: a change is waiting for a menu frame
-- Files given by several addons (like the console addon_conflicts
-- and the file_conflicts of the report):
-- { {file, winner, winner_layer, winner_addon, resolved_by, note,
--    addons = {...}, layers = {...}}, ... }
--   winner, winner_layer - id of the layer that serves the file now
--                          ("addon:<id>", "slot:<slot>:<id>",
--                          "addons_merged" ...);
--                          "base" - the base game serves the file,
--                          "none" - there is no file now;
--   winner_addon         - the addon of this layer; "base" / "none" - as is,
--                          "merged" - a merged file, "" - a layer without an addon;
--   resolved_by          - why it won: "player" | "slot" | "pack" |
--                          "pair" | "load_after" | "order",
--                          "merge" - the file is merged (see "File merging" below);
--   note                 - the player's rule for the file that is not met,
--                          and why; for "merge" - how many atom conflicts
--                          the order resolved; "" - nothing;
--   addons, layers       - bottom to top, in parallel: addons[i] is the owner
--                          of layer layers[i]
for _, conflict in ipairs(addons.slot_conflicts()) do
  -- Whether our addon is among those that gave the file
  local ours = false
  for _, id in ipairs(conflict.addons) do
    ours = ours or id == "my_addon"
  end
  if ours and conflict.winner_addon == "merged" then
    -- The file is merged from the replacements of several addons (including ours):
    -- for details, see addons.merges()
    utils.debug("[addon:my_addon] %s is merged", conflict.file)
  elseif ours and conflict.winner_addon ~= "my_addon" then
    -- Our file was covered by another layer: log who and why
    -- (and do not lose the replacement silently)
    utils.debug("[addon:my_addon] %s is served by %s (%s)", conflict.file,
      conflict.winner_layer, conflict.resolved_by)
  end
end
```

## File merging

When two or more addons replace a base game `.ltx`, `.xml`, or `.script` file entirely, the engine merges them by atoms (the file of one addon with a delta is carried over onto the current base game). For details, see "[Merging replacements of one file](../files/#merging-replacements-of-one-file)". The result of the last build of the layer stack is available from Lua read-only:

```lua
-- Files replaced by several addons, and their merge in the last
-- build of the stack:
-- { {file, kind, status, note, cached, served, atoms_merged, adjacent,
--    unresolved, error,
--    addons = {...}, changed = {...}, rules_applied = {...},
--    conflicts = { {atom, winner, resolved_by, base_line, stale,
--                   addons = {...}, lost = {...}}, ... },
--    patches   = { {id, status, note, resolved, targets = {...},
--                   stale_targets = {...}}, ... },
--    ancestors = { [addon id] = "base" | "delta:<tag>" |
--                  "current_base_guessed" | "stale_delta", ... },
--    rebase_conflicts = { {atom, addon, reason, note, winner,
--                          resolved_by}, ... } }, ... }
-- kind - "ltx" | "xml" | "lua"; status - "merged" | "merged_lines" |
-- "single" | "unchanged" | "fallback" | "skipped";
-- served - the addons_merged layer serves the file; resolved_by - "player"
-- (an atom: rule), "patch" (a compatibility patch; stale = true - the patch
-- is outdated, patch_stale), otherwise the stack order ("order", "pair",
-- "load_after", "slot");
-- targets of a patch - its [addon] patches;
-- ancestors - the ancestor of each side: "delta:<tag>" - the side was carried over
-- onto the current base game by the addon's delta, "stale_delta" - the delta was not applied,
-- "current_base_guessed" - there is no delta, the addon is on a previous game version;
-- rebase_conflicts - carry-over conflicts by delta, reason -
-- "both_changed" | "base_deleted" | "both_added" | "rebase_failed";
-- note - an explanation ("" - none); winner - whose atom is in the file (addon id,
-- "core" - the base game);
-- resolved_by - "rebase" (a carry-over rule, unresolved) | "player"
-- (an atom: rule)
for _, merge in ipairs(addons.merges()) do
  for _, conflict in ipairs(merge.conflicts) do
    -- An unresolved conflict (the same rule as in the engine): resolved by order
    -- or by an outdated patch
    local open = conflict.stale or (conflict.resolved_by ~= "player"
      and conflict.resolved_by ~= "patch")
    if open then
      utils.debug("[addon:my_addon] %s|%s: %s -> %s", merge.file, conflict.atom,
        table.concat(conflict.addons, ", "), conflict.winner)
    end
  end
  for _, rebase in ipairs(merge.rebase_conflicts or {}) do
    -- A carry-over conflict is unresolved until an atom: rule resolves it
    -- (on an old engine there is no resolved_by - nil)
    if rebase.resolved_by ~= "player" then
      utils.debug(
        "[addon:my_addon] %s|%s: rebase conflict of %s (%s), served: %s",
        merge.file, rebase.atom, rebase.addon, rebase.reason,
        tostring(rebase.winner))
    end
  end
end

-- Summary: { files, merged, fallback, unresolved, patch_stale, rebased,, guessed, guessed_addons, algo, game, strict, blocked }
-- files - merge records; merged - files served by the addons_merged layer;
-- fallback - rollbacks;
-- unresolved - unresolved atom conflicts, carry-over conflicts
-- without an atom: rule, and rollbacks;
-- patch_stale - outdated compatibility patches;
-- rebased / stale_delta / guessed - how many sides have the ancestor
-- "delta:<tag>" / "stale_delta" / "current_base_guessed";
-- guessed_addons - addons made for a previous game version without a usable delta;
-- algo - the engine's atom parsing version ("gw-merge/2");
-- game - the game tag from configs\gw_release.ltx ("" - unknown);
-- strict - launched with -addon_strict; blocked = strict and unresolved > 0:
-- the level does not start
local summary = addons.merge_summary()
if summary.blocked then
  utils.debug("[addon:my_addon] -addon_strict: %s unresolved conflict(s)",
    tostring(summary.unresolved))
end
-- The delta carry-over fields are new: on an engine without them they are nil, hence "or 0"
if (summary.guessed or 0) > 0 or (summary.guessed_addons or 0) > 0 then
  utils.debug(
    "[addon:my_addon] %s side(s), %s addon(s) made for an older game, the game is %s",
    tostring(summary.guessed), tostring(summary.guessed_addons),
    tostring(summary.game))
end
```

- An engine older than the scripts (no export): `addons.merges()` returns an empty table, and `addons.merge_summary()` returns zeros and `false`.
- The engine exports are `addon_slots.merges()` and `addon_slots.merge_summary()`. The facade is `addons.merges()` / `addons.merge_summary()` (the same as `gw_slots.merges` / `gw_slots.merge_summary`).

Engine callbacks are not for addons: the base game sets them, and the engine calls them itself:

| Callback | When it is called | What the base game does |
|---|---|---|
| `gw_slots.on_merge_report(summary)` | after every build of the layer stack (start, a set change in the main menu), in the new Lua state; `summary` is like `merge_summary()` | with `unresolved > 0`, a warning line in the main menu message window (about 15 seconds; strings `st_addon_merge_unresolved`, and with `-addon_strict` `st_addon_merge_unresolved_strict`) |
| `gw_slots.on_slots_live_applied(slot, provider, action, ok)` | after a live slot change (`apply = live`, both in the menu and in a game), once per request, in the same Lua state; `action` is the string from `slot_select`, `ok` - the provider became active | sends the script event `ui_on_slot_live_applied(slot, provider, ok)` (addons need it, see "[Slots](#slots)"); if the settings requested the change, after the menu is rebuilt it opens them on the slot row's tab |
| `ui_main_menu.on_addon_strict_blocked()` | instead of starting a level or loading a save: launched with `-addon_strict` and there are unresolved conflicts | a window with a list: up to 8 lines `<file>\|<atom>: <addons> -> <winner>` (a rollback is the line `st_addon_strict_blocked_fallback`; carry-over conflicts, except those resolved by an `atom:` rule), the rest as a number, and a hint |

## Addon files (the game's appdata folder)

`addons.user_data` gives an addon its own folder outside `gamedata` and outside saves - in the game's own appdata folder (`$app_data_root$` from `fsgame.ltx`, where logs and saves are too), so each copy of the game has its own. The folder is shared by all saves of this copy and by all simultaneously running instances. It suits statistics across all playthroughs and "per user" settings. A plugin of the same addon sees the same folder through `user_data_*` - "[Plugin API: files in the user profile](../../plugins/api/user_data/)".

| Where | Folder of the `my_addon` addon |
|---|---|
| by default (all OSes) | `<game folder>\appdata\addons\my_addon\` |
| launch key `-user_data <folder>` | `<folder>/addons/my_addon/` - for tests and a portable install; replaces the root |

Files from the old root (`%APPDATA%\com.ruut.stalker\game\` and the like) are not moved automatically: copy the folder `addons\<addon id>\` by hand.

**There are no exceptions.** All addons' data lies in the game's appdata folder. Achievements became part of the base game: the base game keeps their progress in its own storage (`_gw_internal.core_user_data_open`, folder `<OS user data folder>/com.ruut.stalker/game/core/<name>/`; `-user_data <folder>` replaces the root). The function is internal, meant for base game scripts: a call from an addon module gives `nil, "access_denied"` and a log line, so an addon does not need to call it. Base game scripts that call `addons.user_data` get the ordinary folder `<appdata>/addons/core/`. For details, see "[Achievements](../achievements/#where-progress-is-stored)".

```lua
-- In on_load(ctx) of the [lua] entry module: your own addon's storage.
-- The engine determines the owner itself - by the module the call comes from.
-- We pass ctx.id explicitly: if the engine considers an addon other than ours the owner
-- (a tail call, a call through another's module), it refuses,
-- instead of quietly writing to another addon's or the base game's folder
local store, err = addons.user_data(ctx.id)
if not store then
  -- "not_supported" - an engine without user_data;
  -- "access_denied" - the owner is not ctx.id or the addon id is "core" (the reason is in the log)
  utils.warn("[addon:%s] no user data: %s", ctx.id, tostring(err))
  return
end

-- The full folder path (UTF-8, with a trailing separator) - for the log only
utils.debug("[addon:%s] user data in %s", store:id(), store:dir())

-- Read a file: the text, or nil and a reason
local text, why = store:read("settings.ltx")
if not text and why ~= "not_found" then
  -- "io", "too_big", "invalid_argument": details are already in the engine log
  utils.warn("[addon:%s] settings.ltx: %s", ctx.id, why)
end

-- Write: the file is replaced atomically, other copies of the game see
-- the old or the new file, but not a part
store:write("settings.ltx", "volume = 0.5\n")

-- Read - change - write under an inter-process lock:
-- a second copy of the game doing the same at the same time
-- does not lose its change. fn gets the old text (nil - no file)
-- and returns the new one (nil - do not write)
local ok, uerr = store:update("kills.txt", function(old)
  return tostring((tonumber(old) or 0) + 1)
end, 200)   -- wait for the lock no longer than 200 ms (500 by default, 10000 at most)
if not ok and uerr == "timeout" then
  -- the lock is held by another copy of the game: retry on the next flush
end

-- File names in the folder in alphabetical order; removal
for _, name in ipairs(store:list()) do
  utils.debug("[addon:%s] has %s", ctx.id, name)
end
store:remove("old_cache.txt")   -- true | false, "not_found" | ...
```

| Method | Returns | Errors |
|---|---|---|
| `store:id()` | the owner addon's id (`core` for base game scripts) | — |
| `store:dir()` | the absolute folder path, UTF-8, with a trailing separator; the folder is created | `nil, "io"` |
| `store:read(name)` | the file text (can be binary) | `nil, "not_found"` (no file is not an error), `"too_big"`, `"io"`, `"invalid_argument"` |
| `store:write(name, text)` | `true` | `false, "invalid_argument"` (the name, `text` is not a string), `"too_big"`, `"io"` |
| `store:update(name, fn[, timeout_ms])` | `true` (also when `fn` returned `nil`) | `false, "timeout"` (the lock is held by another), `"callback"` (a Lua error in `fn` - in the log with a stack, the file is untouched), `"invalid_argument"` (`fn` returned neither a string nor `nil`, a bad name or timeout), `"too_big"`, `"io"` |
| `store:remove(name)` | `true` | `false, "not_found"`, `"invalid_argument"`, `"io"` |
| `store:list()` | an array of names in alphabetical order (temporary files, `.lock`, and foreign names like `Notes.TXT` are not shown) | an empty array, the reason is in the log |
| `store:open_dir()` | `true`; opens the addon's folder (creates it if missing) in the OS explorer / file manager (Windows - `ShellExecuteW`, macOS - `open`, Linux - `xdg-open`). It does not accept a path from Lua: you can open only your own folder. Only in a new engine build - check `store.open_dir ~= nil` | `false, "io"` |

**Owner.** The folder goes to the addon whose module the call comes from: the first Lua function on the stack above the `addons.script` facade whose module `scripts\<module>.script` serves an addon layer and does not replace a base game script. Base game scripts and addon scripts that replace a base game file get the `core` folder. The `id` argument is optional. If it does not match the owner, you get `nil, "access_denied"` and the line `! [addon:<owner>] addons.user_data('<id>'): an addon reaches only its own folder ...`. Do not call the function as a tail call (`return addons.user_data(...)`): in LuaJIT such a call leaves no caller frame, and the owner becomes whoever called your function. You can keep the storage object in a module variable and use it in any callbacks.

- **Pass `ctx.id` explicitly.** Without an argument, the function gives the folder of whoever the engine considers the owner. If it is wrong (a tail call, a call through a function from another's module or from a script that replaces a base game file), the addon starts writing to another addon's folder or to `core`. With `ctx.id`, the same mistake gives `nil, "access_denied"` and a log line.
- **An addon with the id `core` gets no folder.** `core` is the folder of base game scripts, and the loader does not forbid such an id. Any call from the modules of such an addon, with `id` or without, answers `nil, "access_denied"`, and the log gets one line per launch: `! [addon:core] user_data: the id 'core' is the folder of the scripts of the base - an addon with this id gets no user data (rename the addon)`. A plugin of such an addon is also refused - "[Plugin API: files in the user profile](../../plugins/api/user_data/)". There is one fix: use another id.
- **Separating folders protects from mistakes, not from deliberate bypass.** The engine looks only at file names on the call stack: code from `loadstring` with a fitting name, `coroutine.wrap(addons.user_data)()` (a coroutine has no calling module frame, so the owner becomes `core`), and a tail call will get another's folder. Do not store secrets there.

**File names.** Characters `a-z`, `0-9`, `_`, `.`, `-`, length 1–64. No dot at the start or end, no `..`, no endings `.tmp` and `.lock`, no Windows device names (`con`, `nul`, `com1`…). There are no subfolders. A file is up to 4 MiB.

**When to write.** Every write flushes the file to disk - that takes milliseconds. Do not write on every event: accumulate changes in memory and flush rarely - once a minute, in `save_state`, on `main_menu_on_init`, right after an important event. While `update` waits for a lock, the game stands still, so keep `timeout_ms` short.

**When what works.** You can call the function at any moment of the Lua state: in `on_load`, in the main menu without a game, in a game. Files do not depend on the save: loading an old save does not roll them back. If you need a rollback, keep playthrough data in `save_state` and write only the result to the file (this is how the base game achievements work: the playthrough counter is in the save, and the result is in the base game's storage).

A sample is `GlobalWar\addons\tests\test_user_data`.

### Money change event: actor_on_money_change

The event bus event comes when the actor's money changed by any means: trade, a quest reward, `give_money` / `transfer_money`, a debug command. Arguments: `money` is the money after the change, `delta` is the signed change (above zero - received, below - spent). Plugins get the same event (group `actor`, both arguments `INT`).

```lua
local earned = 0                       -- earned per session (positive changes only)

local function on_money_change(money, delta)
  if delta > 0 then
    earned = earned + delta
  end
  utils.debug("[addon:my_addon] money %d (%+d), earned %d", money, delta, earned)
end

function on_game_start()
  -- the event is declared by the base game (axr_main.script, intercepts)
  RegisterScriptCallback("actor_on_money_change", on_money_change)
end
```

- It does not come when the actor appears (a new game, loading a save, moving to another level): the engine sets the saved actor's money, and this is not a change. The first event is possible only after the actor's first update, so money given in `actor_on_first_update` (a starting kit) gives no events.
- It does not come if the amount did not change (for example, "infinite money" and an attempt to reduce it).
- The arguments have no reason. In a deal, `actor_on_money_change` comes first, then `actor_on_trade(item, sell, money)` (the engine's `CTrade::TransferItem` changes the money first, then reports the deal) - a pair per item. An item given to a trader for free (price 0) gives only `actor_on_trade`. The result of the whole deal as one event is `actor_on_trade_deal` (next section).
- If you change money inside the handler, you get a nested event with the new change.
- For details and the schema, see "[Event list](../../plugins/api/events_list/)".

### Events for quests: smart terrain attack, leader death, surge, deal

Eight event bus events for addon quests. You subscribe to them with `RegisterScriptCallback`, the `events` field of a quest (`addons.register_task`), or from a plugin. All are declared by the base game (`axr_main.script`, `intercepts`). The previous events and their arguments did not change.

| Event | Arguments | When it comes | Who sends it |
|---|---|---|---|
| `smart_terrain_on_attack` | `target_id, faction, squad_id, from_id, owner` | a squad was created at smart terrain `from_id` and sent to smart terrain `target_id`: a faction attack on a timer, an attack from the PDA, a wave and a raid of "Last Frontier". Online and offline, once per squad. `owner` is the owner of the target at the moment of departure (`"none"` - nobody's) | `sim_squad.create_squad` |
| `faction_leader_on_death` | `faction, victim_id, killer_id, killer_faction, consequence, offline` | a faction leader died (online, an offline fight, a meta fight, an actor leader), once per leader. `victim_id` / `killer_id`: `0` - the actor, `nil` - unknown. `consequence` is the type of consequence (`treachery`, `vassalitet`, `disbandment`…), `nil` - there was no consequence | `gm_faction_leaders.mark_leader_dead` |
| `surge_on_start` | `kind` | a surge (`"surge"`) or a psi-storm (`"psi_storm"`) began on the actor's level | `surge_manager`, `psi_storm_manager` |
| `surge_on_end` | `kind, skipped` | a surge or psi-storm ended. `skipped = true` - it passed without a show (the actor was sleeping, was underground, on a level without surges), and there was no start before it | the same |
| `actor_on_trade_deal` | `partner, money_got, money_paid, sold_ids, bought_ids, sold_prices, bought_prices` | the deal button of the trade window was pressed and at least one item changed hands. One event per deal, after all `actor_on_trade`. `sold_prices[i]` is the price of item `sold_ids[i]` (the money of its `actor_on_trade`), and `bought_prices` is the same for bought ones | engine |
| `actor_on_job_request` | `npc` | the player asked an NPC for work: the phrase "Got any work?" of the standard dialogs `dm_ordered_task_dialog` / `dm_sim_ordered_task_dialog` or of the shared `gw_task_job_dialog` (for an NPC without standard ones) - after the NPC's job list is built (and also when there are no jobs). Check the goal "talk to an NPC about work" with the rule `addons.tasks.npc_matches(npc, {role = "trader", faction = "actor"})` | `axr_task_manager.generate_available_tasks` / `generate_addon_available_tasks` |
| `smart_terrain_on_service_squad` | `smart_id, squad_id, role, section, faction, reason` | a service squad appeared at a smart terrain: `role` is `trader`, `mechanic`, `barmen`, `medik`, `unik`, `explorer`; `reason` is `"spawn"` (new: a slot check, hiring a trader or mechanic) or `"unpack"` (unpacked from a meta garrison, the id is new). Online and offline | `sim_smart.create_service_squads`, `sim_garrison_pack` |
| `gw_task_state` | `task_id, state, stage, owner, prev, reason` | the state of a registry quest (`addons.register_task`) changed: `"active"` (issued - `prev = nil`, a new stage, a return from "ready"), `"ready"`, `"completed"` / `"failed"` / `"cancelled"`. `stage` is the stage id (`nil` - ready to turn in), `reason` is the reason for a failure or a quiet removal | `gw_tasks` |

```lua
-- scripts\my_quests_events.script - an addon module
local MY_BASE = "agr_smart_terrain_1_6"  -- example: the smart terrain the player will "defend"

-- A smart terrain attack. It comes offline too: work with the id and alife_object, not level.object_by_id
local function on_attack(target_id, faction, squad_id, from_id, owner)
  local target = alife_object(target_id)
  if not (target and target:name() == MY_BASE) then
    return                                       -- it is not our smart terrain that is attacked
  end
  if owner ~= utils.actor_base_faction() then
    return                                       -- the smart terrain is no longer ours: nothing to defend
  end
  utils.debug("[addon:my_quests] %s attacks %s, squad %s", faction, target:name(), tostring(squad_id))
  -- here: give the quest "Base Defense", remember squad_id
end

-- A leader death. victim_id / killer_id: 0 - the actor, nil - unknown.
-- The "leader is dead" flag is already set: utils.is_faction_leader_dead(faction) gives true
local function on_leader_death(faction, victim_id, killer_id, killer_faction, consequence, offline)
  utils.debug("[addon:my_quests] leader of %s died (killer %s of %s, consequence %s, offline %s)", faction,
    tostring(killer_id), tostring(killer_faction), tostring(consequence), tostring(offline))
  if faction == utils.actor_base_faction() and consequence == "treachery" then
    -- here: the quest "Unrest" - suppress the squads that went over to the traitors
  end
end

-- The end of a surge. kind - "surge" or "psi_storm"; skipped = true - it passed without a show
-- (there was no surge_on_start before it). The level's artefacts are already updated - time for an "artefact hunt"
local function on_surge_end(kind, skipped)
  if kind == "surge" then
    utils.debug("[addon:my_quests] the surge is over (skipped: %s)", tostring(skipped))
  end
end

-- A deal. partner - the trader (game_object); sold_ids / bought_ids - arrays of ids (may be empty);
-- sold_prices[i] - how much the actor got for sold_ids[i]. Items are online: take the section
-- through level.object_by_id right in the handler
local function on_trade_deal(partner, money_got, money_paid, sold_ids, bought_ids, sold_prices, bought_prices)
  local sold_artefacts, artefacts_money = 0, 0
  for i, id in ipairs(sold_ids) do
    local item = level.object_by_id(id)
    if item and IsArtefact(item) then
      sold_artefacts = sold_artefacts + 1
      artefacts_money = artefacts_money + sold_prices[i]   -- the price of exactly this artefact
    end
  end %s: got %d, paid %d, artefacts sold %d for %d", partner:name(), money_got,
    money_paid, sold_artefacts, artefacts_money)
end

-- A service squad at a smart terrain. role - "trader", "mechanic", "barmen", "medik", "unik", or "explorer";
-- reason - "spawn" (new) or "unpack" (unpacked from a meta garrison: the id is different,
-- remove the old mark on squad_on_remove)
local trader_squads = {}                         -- [smart terrain id] = trader squad id
local function on_service_squad(smart_id, squad_id, role, section, faction, reason)
  if role ~= "trader" then
    return
  end
  trader_squads[smart_id] = squad_id             -- here: put a quest mark on the squad (or its fighters)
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

- **A smart terrain attack** is the moment the attacking squad departs, not arrives. After that, follow the squad by id (`alife_object(squad_id)`, `squad_on_assign_smart`, `squad_on_npc_death`) and the outcome by the owner change (`gw_eoc_smart_owner_changed`). A squad that changed its target after appearing (the simulation choosing a target, PDA flags) does not give the event - it is visible through `squad_on_assign_smart`. The target can also be nobody's smart terrain (faction expansion): compare `owner` with your faction. It is sent only if there are subscribers.
- **A leader death** happens once per faction per game: the flag `ui_pda_factions_tab.leaders[faction].dead` is not reset, and repeated paths of the same death (the leader's squad became empty after the leader himself died; two death paths of an actor leader) give no events. The consequence is already applied: relations, squad transfer, news. The offline event `npc_on_death_offline` comes before this one.
- **A surge**: there is one manager per game and it lives with the actor. An "offline surge" on another level is `surge_on_end(kind, true)`. A start after loading a save where a surge was already going is not repeated. Surges turned off in the settings give no events. A surge interrupts a psi-storm: `surge_on_start("surge")`, then `surge_on_end("psi_storm", false)`.
- **A deal**: `money_got` / `money_paid` are summed from the `actor_on_trade` prices of this deal (what the engine really transferred), not a balance. `sold_prices` / `bought_prices` have the same length and order as `sold_ids` / `bought_ids`, and the sum of `sold_prices` equals `money_got`. The prices are appended at the end, so a handler for five arguments works as before. A gift to a trader (`DonateCurrentItem`, price 0) is not a deal. The event is sent by the engine: a game build older than this change does not have it at all (subscribing is not an error - the handler is just not called).
- **A service squad**: `"spawn"` also comes for a trader hired through `sim_smart.spawnTraderOnSmart` (a base game dialog, a quest) and for squads that a plugin creates on the slot timer. Packing a garrison (the actor leaving the level) removes the squad without this event - listen to `squad_on_remove`. On unpacking, `"unpack"` comes with a new id. It is sent only if there are subscribers.
- **Whether this engine has the event**: `addons.has_engine_event(name)` (`axr_main.engine_event_supported`). For an engine event (`kEngineEvents`, for example `actor_on_trade_deal`), it is `true` only if the current engine sends it (an old build, or the group turned off by the console command `gw_event_engine_sources` - `false`). For a base game script event and a built-in one, it is `true`. For one not declared by the base game (an addon event, a typo), it is `false`. `true` means "a sender exists", not "it will come now". For `gw_eoc_*` the answer is `true` even when the plugin is off. Turn on a fallback path explicitly: `if not addons.has_engine_event("actor_on_trade_deal") then ... end` (on a build older than this change, the function itself does not exist - check `addons.has_engine_event ~= nil`).
- **Trade partner**: `addons.trade_partner()` (`actor_menu.get_trade_partner()`) is the `game_object` the trade window is open with (a trader, a stalker, a mutant trader), or `nil` (the window is closed, another menu mode, the object is gone). It is valid from the `TrdWndOpened` handlers through the `TrdWndClosed` handlers inclusive. Both events get it as an argument (`TrdWndOpened(partner)`, `TrdWndClosed(partner)`; the argument is appended, and a handler without arguments works as before).
- For full descriptions and schemas, see "[Event list](../../plugins/api/events_list/)".

### Price, cancelling a deal, pickup, drop, and news; upgrade

Six event bus events sent by the engine (2026-11-14), and a seventh, `actor_on_before_item_to_ruck` (2026-11-23). All except `item_on_upgrade` are **with a result**: a Lua handler gets a `flags` table as the last argument, and the field `flags.ret_value` is the result. For cancellable events the initial value is `true`, and `flags.ret_value = false` cancels the action. A plugin sees the same field as `event->result`. The schemas are declared by the base game (`axr_main.script`, `intercepts`).

| Event | Arguments | Result `flags.ret_value` | When |
|---|---|---|---|
| `trade_on_item_price` | `item, partner, actor_buys, price` | a number - the new price (clamped to 1..1000000) | the engine computes an item's price in a trade with the actor: window cells, list totals, the transfer itself |
| `actor_on_before_trade_deal` | `partner, money_got, money_paid, sold_ids, bought_ids` | `false` - no deal | the deal button was pressed, there is enough money, items are not transferred yet |
| `actor_on_before_item_take` | `item` | `false` - the item stays on the ground | the actor picks up an item from the ground with the "Use" key |
| `actor_on_before_item_drop` | `item` | `false` - the item stays in the inventory | the player drops an item: a menu, dragging outside the window, the "Drop" key |
| `actor_on_before_item_to_ruck` | `item, source` | `false` - the item stays where it was | in the inventory window, the player puts an item into the actor's backpack: dragging, a double click, "To backpack", "Take all" (for each item). `source`: `"body"` (a corpse, a search partner), `"box"` (a crate), `"npc"` (a companion's equipment), `"slot"`, `"belt"`. A stack - until the first refusal. Not asked: displacement from a slot by another item, trade, pickup, scripts. Several events in a row ("Take all") come before the items reach the actor: a subscriber accounts for the already allowed ones itself |
| `news_on_before_show` | `caption, text, icon, show_ms, type` | `false` - the news is not shown and not written to the PDA journal | any news: `give_game_news`, `news_manager`, a plugin's `news_send`, a deferred one - at its time |
| `item_on_upgrade` | `item, upgrade` | — (no result) | an upgrade was installed on an item: the technician window, `install_upgrade` / `add_upgrade`, a plugin |

```lua
-- scripts\my_addon_trade.script - "war prices" and bans

-- A trader markup. partner - the trader, actor_buys = true: the actor pays.
-- The handler is called often (each window cell on every recalculation): only cheap computations
-- and one price on show and on payment - no math.random.
local function on_item_price(item, partner, actor_buys, price, flags)
  if actor_buys and partner and partner:character_community() == "dolg" then
    -- flags.ret_value already holds the price (the engine's or the previous subscriber's): multiply it, not price,
    -- so the markups of several addons add up
    flags.ret_value = math.floor(flags.ret_value * 1.25)
  end
end

-- A ban on selling a quest item: the deal does not go through, the items stay in the lists.
local function on_before_trade_deal(partner, money_got, money_paid, sold_ids, bought_ids, flags)
  for _, id in ipairs(sold_ids) do
    local obj = level.object_by_id(id)
    if obj and obj:section() == "my_addon_relic" then
      flags.ret_value = false
      -- show the reason to the player yourself: the string id in text\rus and text\eng
      SetHudMsg(game.translate_string("st_my_addon_cant_sell_relic"), 3)
      return
    end
  end
end

-- Do not let the same relic be dropped; picking up from the ground is not touched.
local function on_before_item_drop(item, flags)
  if item:section() == "my_addon_relic" then
    flags.ret_value = false
  end
end

-- A news filter: "junk" news with the icon ui_iconsTotal_grouping is not shown.
-- caption/text - as passed: a string id or ready text.
local function on_before_news(caption, text, icon, show_ms, type, flags)
  if type == 0 and icon == "ui_iconsTotal_grouping" then
    flags.ret_value = false
  end
end

-- Upgrade accounting: the event comes after installation, the item's properties are already recalculated.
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

- **Price** comes only for trade with the actor and only when there are subscribers. A non-number in `ret_value` (for example, `nil`) leaves the price unchanged. An item the trader does not take (price 0) and a free transfer give no events. The discounts `trade_manager.get_buy_discount/get_sell_discount` are already included in `price`. Hooks on them still work, but the event is the standard extension point for price.
- **Cancelling a deal** cancels the whole deal: `actor_on_trade` / `actor_on_trade_deal` do not come, and money does not change. If there is not enough money, the engine refuses earlier and the event does not come.
- **Pickup and drop** are asked only for the player's actions. Scripted `transfer_item`, `drop_item`, a weapon dropped by a burer or a controller, a crate, and trade do not ask. "Drop all" for a stack asks once - on the first item. After a pickup is cancelled, the engine does not ask again until the key is pressed again (with a held key and multi-pickup - every frame).
- **News**: a deferred news asks at the moment of showing. A handler can send its own news instead of the cancelled one: the nested call also comes into the event.
- **Upgrade**: upgrades from the config (`installed_upgrades`) and from a save when the item appears give no events. The API cannot remove an upgrade: the engine applies upgrades as increments, and there is no reverse recalculation.
- On an engine build older than this change, the events do not exist: subscribing is not an error, and the handler is just not called.

## Achievements (`addons.achievements`)

Achievements are part of the base game (`gw_achievements_*.script`). An addon adds its own achievements with the file `configs\gw_achievements\<addon id>.ltx` or with Lua registries. It can also create its own event source and move counters from code. For the full description, formats, and examples, see "[Achievements](../achievements/)".

```lua
function on_load(ctx)
  -- A counter from code and an achievement for 5 events
  addons.register_achievement_counter({id = "my_addon_clicks", source = "custom"})
  addons.register_achievement({id = "my_addon_clicks_5", counter = "my_addon_clicks", goal = 5,
    name = "st_my_addon_clicks_5_name", desc = "st_my_addon_clicks_5_desc"})
end

-- Somewhere in code: +1 to the counter (false outside a running game)
addons.achievements.add("my_addon_clicks", 1)
```

| Function | What it does |
|---|---|
| `addons.register_achievement(def, opts)` | an achievement `{id, counter \| trigger = true, goal, category, order, icon, name, desc, hidden}` |
| `addons.register_achievement_counter(def, opts)` | a counter `{id, source, agg, keep_on_load, source filters}` |
| `addons.register_achievement_category(def, opts)` | a window category `{id, name, order}` |
| `addons.register_achievement_source(def, opts)` | your own source `{id, agg = "sum" \| "max", keys = {"key", ...}}` |
| `addons.unregister_achievement(kind, id, opts)` | removes a record of its owner; `kind` is `"achievement"`, `"counter"`, `"category"`, `"source"` |
| `addons.achievements.add(counter_id, n)` / `raise(counter_id, value)` | `+n` (1 by default, above 0) / `max` to the playthrough counter; `true` or `false` (no running game, unknown counter) |
| `addons.achievements.unlock(id)` | gives an achievement with `trigger = true`; `true` - received (now or earlier), `false` - there is no such achievement, it has a counter, or the playthrough has cheats |
| `addons.achievements.get(id)` | `{value, goal, unlocked, unlocked_at}` or `nil` |
| `addons.achievements.register_file(path, opts)` | your own definitions file (path relative to `configs\`); removed when the addon unloads |
| `addons.achievements.emit(source, n, fields)` / `emit_max(source, value, fields)` | values for your own source; filters work on the `fields` |
| `addons.achievements.open(menu)` | the achievements window over the main menu |

The registration owner follows the general rule (see "General rules"). An addon's registrations are removed when it unloads (`addon_reload`, turning it off). Received achievements stay in the progress. Receiving an achievement is the event bus event `gw_achievements_on_unlock` (the argument is the achievement id).

## Addon console commands

Your own console command, which the player or another script calls like any engine command: `my_addon_spawn wpn_ak74 3`. It is handy for debugging, a spawn sandbox, and a regression runner (`get_console():execute(...)`).

```lua
-- my_addon_main.script - the entry point module ([lua] entry in addon.ltx)

-- fn gets the WHOLE string after the name ("" - the command was typed without arguments).
-- Parsing arguments is the addon's job: here a section and a number separated by a space.
local function cmd_spawn(args)
  local section, count = args:match("^(%S+)%s*(%d*)$")
  if not section then
    utils.debug("my_addon_spawn: usage my_addon_spawn <section> [count]")
    return
  end
  count = tonumber(count) or 1
  if not db.actor then
    return -- the command can be typed in the main menu too: there may be no game
  end
  for _ = 1, count do
    alife_create(section, db.actor:position(), db.actor:level_vertex_id(), db.actor:game_vertex_id())
  end
end

function on_load(ctx)
  -- Register in on_load: a new Lua state starts without addon commands,
  -- and addon_reload <id> removes the addon's commands and registers them again with the same on_load.
  -- The third argument is the console hint: a string id (translated on show) or text.
  local ok, why = addons.register_command("my_addon_spawn", cmd_spawn, "st_my_addon_cmd_spawn_help")
  if not ok then
    utils.debug("my_addon: no console command (%s)", tostring(why)) -- "exists": the name is taken by the engine or a plugin
  end
end
```

| Function | What it does |
|---|---|
| `addons.register_command(name, fn, help, opts)` | registers a command. `name` is `a-z 0-9 _`, 2–63 characters, the first is a letter or `_`; better `<addon id>_...` (otherwise a warning). `fn(args)` - `args` is the string after the name, as typed (case is kept; `""` - no arguments). `help` is a string id or console hint text, optional. `opts.owner` is the owner; by default the addon of the current `on_load` or the addon of the module the call came from. → `true` or `false, reason` |
| `addons.unregister_command(name, opts)` | removes a command of its addon → `true` or `false, "not found" / "owner" / "not supported"` |
| `addons.list_commands()` | `{ {name, owner, help}, ... }` in registration order (diagnostics) |

Refusal reasons of `register_command`: `"bad name"`, `"bad function"`, `"bad help"` (not a string or longer than 240 bytes), `"exists"` (such a command already exists in the engine or a plugin - an addon does not replace them), `"owner"` (another addon's command), `"limit"` (more than 1024 commands across all addons), `"no console"`, `"not supported"` (an engine without addon commands). Each refusal is a log line `! [addon:<id>] addons.register_command('<name>'): ...`.

How it works:

- **Registering again** by the same addon replaces `fn` and `help` - the command stays in the console.
- **Lifetime** is the Lua state. A new state removes all addon commands. `addon_reload <id>` removes the addon's commands (`* [addon:<id>] addon_reload: N console command(s) removed`), and its `on_load` registers them again.
- **A Lua error in `fn`** is caught by the engine: `! [addon:<id>] console command '<name>' failed:` and a stack. The console and the game keep working.
- **Thread.** `fn` always runs in the game logic thread. A command typed in the console outside it runs at the start of the next frame.
- The command stores no value: it is not written to `user.ltx`, and a value query (the name without arguments) also calls `fn("")`. Keep a setting in the addon's options (`addons.options`).
- A command can remove itself (`addons.unregister_command` inside `fn`).

### Console event: on_console_execute

`on_console_execute(name, args)` is sent by the engine after every executed console command: typed by the player, from `user.ltx`, `get_console():execute(...)`, a plugin's `console_execute`, an addon command. A value query (`r2_gamma` without arguments) and an unknown command do not come.

```lua
-- Remember that the player saved with the console
local function on_console_execute(name, args)
  -- args - the argument string; for commands that lowercase it themselves, it is already lowercase
  if name == "save" then
    utils.debug("my_addon: console save '%s'", args)
  end
end

function on_game_start()
  RegisterScriptCallback("on_console_execute", on_console_execute)
end
```

The event comes **after** the command: you cannot cancel it. A handler can run commands itself - a nested event comes (the bus depth is limited).

The event does not tell who ran the command. Whether the player typed it is told by `get_console():is_user_command()`: inside a handler it returns `true` only for a command the player typed and ran with the Enter key (the flag is separate for each thread). For commands from `user.ltx`, scripts, plugins, and commands that a typed command started itself, it returns `false`. The method exists only in a new engine, so first check that it exists:

```lua
local function on_console_execute(name, args)
  local console = get_console()
  if console.is_user_command and console:is_user_command() then
    utils.debug("my_addon: the player typed %s", name)
end
```

### Language change: on_localization_change

`on_localization_change(language)` is sent by the engine when the player changed the language (the settings menu or the console `g_language`) and the language really changed. By this moment the strings of the new language are loaded, item names are re-read, and windows got `ui_reset`.

```lua
-- An addon window with text built from strings: rebuild it after a language change
local function on_localization_change(language) -- "rus", "eng", ...
  if my_window then
    my_window:rebuild_texts() -- the window's own function: game.translate_string(...) again
  end
end

function on_game_start()
  RegisterScriptCallback("on_localization_change", on_localization_change)
end
```

For a fallback to another language (a string that is not in the current language) and a language from an addon, see "[String tables](../patches/#string-tables)".

## Key groups in "Controls"

Your own group of rows in "Settings" → "Controls": a header and actions, each with a caption and up to two keys (a primary and a secondary one, keyboard or mouse). The player reassigns them like game actions, and "Default" returns the addon's keys. The number of actions is not limited (`register_keybind` has four rows, `kCUSTOM12..15`). For a step-by-step guide, see "[Your own keys in "Controls"](../howto/key_groups/)".

```lua
function on_load(ctx)
  -- The group goes in "Controls" after the base game groups, in registration order.
  -- Register in on_load: each new Lua state builds the groups again.
  addons.register_key_group({
    id = "my_addon_mode",          -- group name: A-Z a-z 0-9 _ -, up to 64 characters
    title = "st_my_addon_kg_mode", -- string id of the header
    -- mode = true: the keys work only in the addon's mode (it takes them itself, see below),
    -- so they may match game keys (LMB - fire, Q - peek) and keys of other groups
    mode = true,
    actions = {
      -- action name - "<group>.<id>": "my_addon_mode.place"
      { id = "place", label = "st_my_addon_key_place", key = "MOUSE_1" },
      -- default primary and secondary keys
      { id = "fine", label = "st_my_addon_key_fine", key = "DIK_LSHIFT", key2 = "DIK_RSHIFT" },
      -- without key, the player assigns the key
      { id = "extra", label = "st_my_addon_key_extra" },
    },
  })

  -- A key for a regular game: mode = false (the default). The base game calls fn(state) itself:
  -- 1 - pressed, 0 - released, 2 - held (in a game only)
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

-- The mode takes its keys itself. flags.ret = true - the key reaches neither the game nor the engine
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

-- A hint with the current keys ("LMB - place")
local function hint()
  return strformat(game.translate_string("st_my_addon_hint"), addons.key_text("my_addon_mode.place"))
end
```

| Function | Details |
|---|---|
| `register_key_group(def, opts)` | `def = { id, title, mode, actions = { { id, label, key, key2, fn }, ... } }`. `key` / `key2` is a name from `DIK_keys` (`"DIK_Q"`, `"MOUSE_1"`), a code, or `nil` (no key). `fn(state)` is optional. Refusal (`false` and a warning): a bad group or action `id`, a repeated action `id`, an empty `actions`, an `fn` that is not a function, a group that already exists with another owner. A bad key is a warning, and the action has no key. A `DIK_*` name that is not in `DIK_keys` is, in a build with luabind checks, a Lua error in `on_load` (as with `register_keybind`). A repeated call by the same owner (`addon_reload`) replaces the group. Keys the player changed stay |
| `key(name[, slot])` | the action's key code (`slot` 1 is primary, the default; 2 is secondary), as given by `on_key_press` / `level_input_on_key_press`; `nil` - no key or no action |
| `key_is(name, dik)` | `dik` is the action's primary or secondary key |
| `key_text(name)` | the action's keys for a hint, comma-separated: `"Q"`, `"LMB, Q"`; with no key, the base game string `st_key_notbinded` |
| `key_name(dik)` | the key name for the player: mouse buttons are the strings `st_gw_key_mouse1..5` ("LMB", "RMB"...), the rest are the engine name (the player's layout) |
| `key_groups()` | for diagnostics: `{ {id, owner, title, mode, actions = { {name, label, key, key2}, ... }}, ... }` with the current keys |

- **Where they are stored.** The keys the player changed are written by the engine to `user.ltx` with the command `bind_addon <group>.<id> <key> <key>` (`-` - no key, `*` - the addon's default). They are shared by all saves. The keys of a disabled addon stay in `user.ltx` and return with it. Keys not changed by the player are not written: a new addon version with other default keys will change them.
- **Matches in the menu.** A group key with `mode = false` behaves like a game action: on assignment it is removed from other rows (game ones and addon groups), and vice versa. Keys of a group with `mode = true` are removed only inside their own group - they can match game keys and keys of other groups. A cleared addon row stays without a key after "Apply". A cleared game action row, as before, keeps the key in the engine (the menu writes only assigned ones).
- **Calling fn.** Only for actions with `fn`: the base game checks the key on every press, release, and hold (`on_key_press` / `on_key_release` / `on_key_hold`). A Lua error in `fn` gives the line `! [addon:<id>] key <name> failed:` in the log, and the game goes on.
- **Lifetime.** Groups are built again in every Lua state: the group of a disabled addon disappears from the menu from the next load. `addon_reload` does not remove a group - registering again replaces it.
- **Without the engine.** On an engine without key groups (`addon_key_group_register == nil`), the menu does not show them, and `key`, `key_is`, `key_text` work by the addon's default keys.
- **Gamepad** is not supported: addon groups are only in the keyboard and mouse list.

## ImGui tools

Your addon can have its own window in the engine's in-game editor (ImGui, F10): a debug panel, a state viewer, or live parameter tuning. The addon registers a tool. The base game adds an item to the "Addons" menu and calls `draw(ui, tool)` every frame while the window is open. The engine manages the window itself (title, close button, position, size). The addon only draws the contents with the functions of the `ui` table. The code is in `gw_imgui_tools.script`, `addon_imgui_tools.cpp` and `addon_imgui_lua.cpp`. The test addon is `GlobalWar\addons\tests\test_imgui_tools` (the scenario is in `addons\tests\README.md`).

A native plugin registers the same kind of window in the same menu through the Plugin API: `imgui_tool_register` and the widget table `GwpImGuiApi` (C++ — `gwp::ImGuiTool`, `gwp::Ui`). See "[ImGui tools (Plugin API)](../../plugins/api/imgui/)". The menu, `imgui.ini`, the per-addon tool limit, and `addon_imgui_tools` are shared.

```lua
-- gamedata\scripts\my_debug_main.script ([lua] entry of the my_debug addon)
-- The "My debugger" tool: actor health and position, a "medkit to backpack" button.

-- Keep state in the module (or in tool.state), not in local variables of draw: they live for one frame only.
local show_pos = true -- the "show position" checkbox
local given = 0       -- how many medkits were given while the window is open

local function tr(id)
  return game.translate_string(id)
end

-- ui - the ImGui functions, tool - the permanent tool table. The window (Begin/End) is already opened by the engine
local function draw(ui, tool)
  -- The window can also be opened in the main menu: there is no actor there
  if not tool.in_game then
    ui.Text(tr("st_my_debug_no_game"))
    return
  end
  -- ui.Text prints the string as is, it is not printf: format numbers in Lua
  ui.Text(strformat(tr("st_my_debug_health"), db.actor.health)) -- st_my_debug_health = "Health: %.2f"

  -- Checkbox returns the new value and the "changed" flag.
  -- "##pos" is the hidden part of the label: the widget ID does not change with the language
  show_pos = ui.Checkbox(tr("st_my_debug_show_pos") .. "##pos", show_pos)
  if show_pos then
    local p = db.actor:position()
    ui.Text(strformat("x = %.1f  y = %.1f  z = %.1f", p.x, p.y, p.z))
  end

  ui.Separator() -- horizontal line

  -- The light mode (transparent overlay) takes no input: buttons are not needed there
  if tool.light then
    return
  end
  if ui.Button(tr("st_my_debug_medkit") .. "##medkit") then
    -- Change the world through tool.defer: the function runs at the start of the next frame, outside the ImGui window
    tool.defer(function()
      if db.actor then -- the game could have exited to the main menu during the frame
        alife():create("medkit", db.actor:position(), db.actor:level_vertex_id(), db.actor:game_vertex_id(),
          db.actor:id())
        given = given + 1
      end
    end)
  end
  ui.SameLine() -- the next widget goes on the same line, to the right of the button
  ui.Text(strformat(tr("st_my_debug_given"), given)) -- st_my_debug_given = "given: %d"
  if ui.Button(tr("st_my_debug_close") .. "##close", 120, 0) then -- width 120, height - fit to the text
    tool.close() -- the window closes immediately, on_close is called
  end
end

function on_load(ctx)
  -- An old game build without ImGui tools: the function does not exist - the addon works without a window
  if not addons.register_imgui_tool then
    return
  end
  -- Register in on_load: every new Lua state (load, new game) starts without tools.
  -- You do not need to set the owner (opts.owner) - it is the addon of this on_load
  local ok, why = addons.register_imgui_tool{
    id = "my_debug_tool",              -- a-z 0-9 _ . -, starts with "<addon id>_" (otherwise refused); a duplicate is refused
    title = "st_my_debug_tool",        -- string id (or text): window title and menu item
    menu = "st_my_debug_menu",         -- submenu in "Addons"; nil - a submenu named after the addon id
    tooltip = "st_my_debug_tool_hint", -- menu item tooltip
    draw = draw,                       -- required; a Lua error in draw closes only this window
    on_close = function(tool)          -- the window was closed (close button, menu, tool.close): reset the counter
      given = 0
    end,
    flags = {auto_resize = true},      -- the window fits its contents
    pos = {60, 60},                    -- position on first open; after that - where the player left it (imgui.ini)
    dev_only = true,                   -- a debug tool: only with -uidbg / -dbg / -addon_debug
  }
  if not ok then
    utils.debug("my_debug: no ImGui tool (%s)", tostring(why)) -- "not supported" - an engine without tools
  end
end
```

### Where it appears

- **The editor** opens with F10 (the `kEDITOR` action). States: `hidden`, `full`, `light`. From `hidden`, F10 goes to `full`. From `full`, it goes to `light` if at least one window (of an addon or an engine tool) is open, otherwise to `hidden`. From `light`, it goes to `hidden`. Addon windows with `light = "hide"` do not count. A double click outside the windows in `full` does the same as F10.
  - `full` — the menu bar (`File`, "Addons", `About`; `Tools` only with `-uidbg`). The windows get the mouse and keyboard, and the game does not;
  - `light` — no menu. The windows are transparent, without a title and border, and take no input. The game is controlled as usual. The `File` → `Hide` item also leads to `light`;
  - Esc in `full`: the first press takes the focus off the window, the second hides the editor.
- **The "Addons" menu** is visible to all players in `full`, without `-uidbg`, in all editions — if there is at least one visible tool. Its name is the string `st_imgui_menu_addons` (without it — "Addons").
- **`dev_only = true`** — the tool is visible only with the `-uidbg`, `-dbg` or `-addon_debug` key. Without a key there is no menu item, the window is not drawn, `imgui_tool_set_open` returns `false`, and `imgui_tools()` shows `state = "hidden"`.
- **The console command `addon_imgui_tools 0/1`** (`1` by default, stored in `user.ltx`): `0` hides the "Addons" menu and does not draw addon windows. Registration works with `0`, and `addons.imgui_available()` returns `false`.
- **Addon windows do not turn on the engine editor mode** (`Device.editor_mode()`): the game runs without a pause, and `level.set_weather`, `level.set_weather_fx`, `level.set_time_factor` and other functions that the engine blocks while engine tools are open keep working. If you need a pause, set it yourself (through `tool.defer`).
- **The ImGui font** covers only Latin and Cyrillic: other characters are not drawn in the window.

### Registration: addons.register_imgui_tool

`addons.register_imgui_tool(def, opts)` → `true` or `false, reason`. It is best to register in `on_load`: the Lua state already exists in the main menu, so tools are available there too. Registering and unregistering from `draw`, `on_open` and `on_close` also works: the new tool appears from the next frame.

| `def` field | Type, default | What it is |
|---|---|---|
| `id` | string, required | `a-z 0-9 _ . -`, 2–63 bytes; unique among all addons; starts with `<addon id>_` (otherwise the refusal is `"prefix"`) |
| `title` | string, `nil` — `id` | string id or text, up to 127 bytes: the window title and menu item |
| `menu` | string, `nil` — the addon id | submenu in "Addons": up to 3 levels separated by `/` (`"Моя группа/Отладка"`), up to 127 bytes. Each level is a separate string id or text. The addon name from the manifest is not used |
| `tooltip` | string, none | menu item tooltip, a string id or text, up to 511 bytes |
| `order` | number, `0` | order in the submenu: lower goes higher, equal values are sorted by title. Items of a submenu go above its nested submenus |
| `draw(ui, tool)` | function, required | the window contents: every frame while the window is open and the editor is not hidden |
| `on_open(tool)` | function, none | the window has opened, before the first `draw`: a menu item, `imgui_tool_set_open`, restore after a restart. A Lua error — the window does not open, and the menu item is marked "(error)" |
| `on_close(tool)` | function, none | the window has closed: close button, menu item, `imgui_tool_set_open(id, false)`, `tool.close()`, `unregister_imgui_tool`, an error in `draw` |
| `flags` | table `{name = true}`, none | window flags: `auto_resize` (size fits the contents), `no_resize`, `no_collapse`, `no_scrollbar`, `horizontal_scrollbar`, `menu_bar` (the window has its own menu bar; there is none by default). An unknown name is refused |
| `size` | `{w, h}`, none | size on first open, numbers `>= 0` (`0` — fit to contents). After that — as the player left it |
| `min_size` | `{w, h}`, none | the smallest window size, numbers `>= 0` |
| `pos` | `{x, y}`, none | position on first open (screen pixels); with a negative number, ImGui chooses the position |
| `light` | `"show"` / `"hide"`, `"show"` | whether to draw the window in `light` mode |
| `dev_only` | `bool`, `false` | only with `-uidbg` / `-dbg` / `-addon_debug` |
| `save_open` | `bool`, `true` | `false` — do not remember "window is open" between launches and Lua states |

`opts.owner` is the owner, as in the other registrations: by default the addon of the current `on_load`; outside it, the addon of the module that made the call.

| Refusal reason | When |
|---|---|
| `"bad def"` | `def` is not a table; a field has the wrong type or is longer than the limit; an unknown flag; a negative `size` / `min_size`; more than 3 `menu` levels |
| `"bad id"` | `id` is not a string, is not `a-z 0-9 _ . -`, or is not 2–63 bytes |
| `"bad draw"` | `draw` is not a function |
| `"prefix"` | `id` does not start with `<addon id>_`, or it belongs to an addon with a longer id: the addon `gw` cannot take `gw_npc_tool` if the addon `gw_npc` is installed (as with plugin console variables). An owner of `unknown` (registration outside `on_load` without `opts.owner`, and the module addon cannot be determined) needs no prefix, but cannot take the name of an installed addon. Engine string: `... the id must start with "<id>_"` / `... the id belongs to addon '<id>'` |
| `"exists"` | this `id` already exists — in another addon **or in the same one**: registering again does not replace the tool (call `unregister_imgui_tool` first) |
| `"owner"` | the owner is not valid as an addon id: empty, longer than 63 bytes, contains the characters `/ [ ] #`, or contains control characters |
| `"limit"` | 32 tools per addon or 256 in total |
| `"not supported"` | the engine has no addon ImGui tools |

Every refusal is a log line. Checks of the base game give a warning `addons.register_imgui_tool(<id>) of [<owner>]: ...`. Checks of the engine give `! [addon:<owner>] addons.register_imgui_tool('<id>'): ...`.

### Other functions

| Function | What it does |
|---|---|
| `addons.unregister_imgui_tool(id, opts)` | removes a tool of your own addon → `true` or `false, "not found" / "owner" / "not supported"`. An open window gets `on_close`, and the "open" flag is erased. The owner is the same as in registration (`opts.owner`) |
| `addons.imgui_tool_set_open(id, open, opts)` | opens (`open = true`) or closes the window → `bool`. When opening, `opts.show = true` also switches the editor to `full` (the window is visible at once). `false` — there is no such tool, or it is `dev_only` without the keys. Closing calls `on_close` at once. Opening calls `on_open`, and the window appears from the next editor frame. Opening removes the "(error)" mark |
| `addons.imgui_tool_is_open(id)` | `true` — the window is open or requested to open (right after `imgui_tool_set_open(id, true)`) |
| `addons.imgui_tools()` | for diagnostics: `{ {id, owner, title, menu, kind, open, state, reason}, ... }` in registration order. `title` and `menu` are translated, `kind` is `"lua"` or `"plugin"`, `state` is `"ok"`, `"failed"` (it crashed, `reason` is the first line of the error) or `"hidden"` (`dev_only` without the keys) |
| `addons.imgui_editor_state([state])` | without an argument — the editor state `"hidden"` / `"full"` / `"light"`. With an argument — switch to it from the next frame (returns the current state); an unknown name gives `false, "bad state"` |
| `addons.imgui_available()` | `true` — the engine supports ImGui tools and the console command `addon_imgui_tools` is not `0` |

### The tool table

`tool` is one permanent table per registration. It is passed to `draw`, `on_open` and `on_close`, and it is the same table every frame (no memory allocation). Call the methods with a dot (`tool.close()`, `tool.defer(fn)`); a colon (`tool:defer(fn)`) works too.

| Field / method | What it is |
|---|---|
| `tool.id`, `tool.owner` | the tool id and the owner addon |
| `tool.light` | `true` — the editor is in `light` mode: the window is transparent and there is no input |
| `tool.first` | `true` — the first `draw` after the window opened |
| `tool.dt` | real-time seconds since the previous frame |
| `tool.in_game` | a level is loaded and the actor exists; `false` in the main menu |
| `tool.state` | an empty table for the addon's own fields; it lives as long as the registration |
| `tool.close()` | close the window (at once, with `on_close`) |
| `tool.defer(fn)` | `fn()` runs at the start of the next frame, outside the ImGui window (in the main menu too). Use it for actions on the world, saves, level changes, and console commands (for example `vid_restart`). Up to 1024 pending functions across all tools (more — a Lua error). `fn` is called in protected mode: an error gives the line `! [addon:<owner>] ImGui tool '<id>' defer failed:` with a stack. `addon_reload` and a new Lua state drop the pending functions |
| `tool.set_title(text)` | a new title: a string id or text, up to 127 bytes (longer — a Lua error). The window stays in place |

### draw rules

- **`draw` is for UI and reading the game only.** It runs on the main thread inside the ImGui frame, and render preparation may run in parallel. Change the world (spawn, delete, teleport, save, level change) through `tool.defer`. Do not call `Begin` / `End` of the window: the window is already open.
- **Every frame.** Keep state in the module or in `tool.state`. Do heavy work (walking objects, reading configs) on a button press or once every few frames.
- **`ui` works only inside `draw`.** Do not store it for use elsewhere: see "[ui rules](#ui-rules)".
- **A Lua error in `draw`** is caught by the engine: the line `! [addon:<owner>] ImGui tool '<id>' draw (the window is closed) failed:` with a stack (the stack is shown for the first 3 errors of one owner and action, then only a counter). The window closes and gets `on_close`. The menu item is marked "(error)" (the string `st_imgui_tool_failed`) with the error text in the tooltip. The other windows are still drawn, and the addon is not marked `failed`. Open the window again to remove the mark. An error in `on_open` gives `... on_open (the window is not opened) failed:`, the window does not open, and the mark is the same. An error in `on_close` gives `... on_close failed:`, and the window is closed anyway.
- **Time.** `addon_perf 1` shows the `draw` time in the report as the line `imgui:<id>`. A closed window and a hidden editor do not call `draw`.

### Hotkey

There is no field for a key. Use the addon's key group (see "[Key groups in Controls](#key-groups-in-controls)"): this way the player sees the key in "Controls" and can rebind it.

```lua
function on_load(ctx)
  -- ... addons.register_imgui_tool{id = "my_debug_tool", ...} - as above
  addons.register_key_group({
    id = "my_debug",
    title = "st_my_debug_keys",                 -- group title in "Controls"
    actions = {
      { id = "tool", label = "st_my_debug_key_tool", key = "DIK_F7", fn = function(state)
        if state == 1 then -- 1 - the key is pressed (the base game calls the group fn only in game, not in the main menu)
          -- toggle the window; show = true - also show the editor (full), otherwise the window opens hidden
          addons.imgui_tool_set_open("my_debug_tool", not addons.imgui_tool_is_open("my_debug_tool"), {show = true})
        end
      end },
    },
  })
end
```

While the editor is in `full`, it gets the keyboard, not the game: the group key will not fire. In `full`, close the window with the close button, the menu item or F10 (in `light` and `hidden` the key works). A change of the editor state (`show = true`, `imgui_editor_state(state)`) applies from the next frame.

### Saving

- **"Window is open"** is written by the engine to `imgui.ini` (`GlobalWar\appdata\imgui.ini`) as the lines `[GWAddonTool][<owner>/<id>]` + `Open=1`. A window that was open at exit is open again after launch (`on_open` is called when the editor is shown). The lines are also kept for tools that do not exist right now (the addon is disabled) — they return with the addon. With `save_open = false` the flag is neither written nor applied.
- **Position and size** are stored by ImGui itself under the window name `"<title>###gw.<owner>.<id>"`. The part after `###` does not depend on the title, so a language change and `tool.set_title` do not move the window.
- The addon stores its own data not in ImGui but in `addons.state` / `addons.user_data` / options.

### Localization

`title`, `menu` (each level) and `tooltip` are a string id or ready text. The engine translates them at registration and again when the language changes (`on_localization_change`). Texts that `draw` takes through `game.translate_string` every frame also change on their own. Subscribe to `on_localization_change` only if the addon builds strings in advance and keeps them in the module.

### Owner, addon_reload, new Lua state

- **`addon_reload <addon id>`** and a failed `on_load` remove the addon's tools **silently**: without `on_close`, and the "open" flag stays. The log has one line for each: `* [addon:<id>] ImGui tool '<tool>' removed with the registrations of the addon`. If the owner still has tools that were registered bypassing the facade, the engine removes them too: `* [addon:<id>] addon_reload: N ImGui tool(s) removed` (the line appears only when something was left). The new `on_load` registers the tools again — the windows that were open are open again.
- **A new Lua state** (save load, new game, content change) removes all Lua tools, and the "open" flags stay. `on_load` registers them again, and the windows open.

### Old engine

On an old game build the function `addons.register_imgui_tool` may not exist at all: check `if addons.register_imgui_tool then`, as in the example above. On an engine without ImGui tools, `register_imgui_tool`, `unregister_imgui_tool`, `imgui_tool_set_open` and `imgui_editor_state` return `false, "not supported"`, `imgui_tool_is_open` and `imgui_available` return `false`, and `imgui_tools()` returns an empty table.

### ui functions

The `ui` table holds the ImGui functions for `draw`: it is the first argument of `draw(ui, tool)`. There is no global `imgui`. Names and argument order are the same as in C++ ImGui (`ui.SliderFloat` is `ImGui::SliderFloat`), so ImGui documentation and examples read one to one. The differences are in the rules below. A test addon with all the groups is `GlobalWar\addons\tests\test_imgui_tools` (the "Test: widgets" window). A step-by-step walkthrough is in "[How to: build your own ImGui debug tool](../howto/imgui_tools/)".

#### ui rules

- **Only inside `draw`.** Outside it (`level_on_frame`, `actor_on_frame`, a timer, an event, `tool.defer`, a saved `ui` table) any function gives the Lua error `ui.<Name>: only inside draw of an ImGui tool`, not a game crash.
- **`value, changed`.** A widget with a value returns the new value and a "changed in this frame" flag: `v = ui.SliderInt("Радиус", v, 5, 200)`. Vectors go component by component: `x, y, z, changed = ui.SliderFloat3("Позиция", x, y, z, -100, 100)`. Buttons, `Selectable`, `MenuItem`, `TreeNode`, `CollapsingHeader` and `Begin*` return `bool`, as in C++.
- **`Begin*` / `End*` and `Push*` / `Pop*` pairs.** The engine keeps its own stack of the window's pairs:
  - `End*` always: `BeginChild`/`EndChild` (even if `BeginChild` returned `false`), `BeginGroup`/`EndGroup`, `PushID`/`PopID`, `PushStyleColor`/`PopStyleColor`, `PushStyleVar`/`PopStyleVar`, `PushItemWidth`/`PopItemWidth`, `PushTextWrapPos`/`PopTextWrapPos`, `BeginDisabled`/`EndDisabled`, `Indent`/`Unindent`;
  - `End*` **only if `Begin*` returned `true`**: `BeginTable`, `BeginCombo`, `BeginListBox`, `BeginMenuBar`, `BeginMenu`, `BeginPopup`, `BeginPopupModal`, `BeginPopupContextItem` (all use `EndPopup`), `BeginTooltip` / `BeginItemTooltip` (`EndTooltip`), `BeginTabBar`, `BeginTabItem`, `TreeNode` / `TreeNodeEx` (`TreePop`; for `TreeNodeEx` with `ui.TreeNodeFlags.NoTreePushOnOpen` — no `TreePop`);
  - an `End*` without its pair, or in the wrong order, gives a Lua error with a clear message: `ui.EndTable: EndTable without BeginTable (nothing is open)`, `ui.EndChild: the last open pair is BeginGroup - close it with EndGroup first`;
  - whatever `draw` left open, the engine closes itself in reverse order and writes one warning per registration: `~ [addon:<owner>] ImGui tool '<tool>': BeginChild without EndChild (1 pair(s) left open), closed by the engine (this warning is shown once)`. The window stays open;
  - a Lua error in the middle of a pair (between `BeginTable` and `EndTable`) — the engine closes the pairs and closes the window, as with any `draw` error;
  - no more than 64 open pairs (`... too many open Begin*/Push* pairs (64)`).
- **Tables and tabs.** `TableNextRow`, `TableNextColumn`, `TableSetColumnIndex`, `TableSetupColumn`, `TableSetupScrollFreeze` and `TableHeadersRow` work only between `BeginTable` and `EndTable`, and the table must be the innermost of the open window pairs (`BeginChild`, `BeginCombo`, `BeginListBox`, `BeginMenu`, `BeginMenuBar`, popups, tooltips). Otherwise you get the error `only between BeginTable and EndTable: the innermost open pair is BeginChild ...`. `TableSetupColumn` and `TableSetupScrollFreeze` go before the first row (`TableNextRow` / `TableNextColumn` / `TableHeadersRow`), with no more columns than in `BeginTable`. `BeginTabItem` goes directly inside `BeginTabBar` (not inside another tab, not in a table cell).
- **Texts are not printf.** `Text`, `TextColored`, `TextDisabled`, `TextWrapped`, `LabelText`, `BulletText`, `SetTooltip` and `SetItemTooltip` print the string as is: `ui.Text("%s%n")` shows `%s%n`. Format numbers in Lua: `ui.Text(strformat("%.1f м", dist))`.
- **The `format` of sliders, drag and number input** is exactly one conversion of its own type `%[-+ #0][width][.precision]<type>` (no more than 5 flags, width and precision up to 2 digits: `%08.3f` is fine, `%.100f` is not) and any text around it, `%%` is the percent sign, up to 64 bytes. The type: for `*Float*` and `SliderAngle` — `f F e E g G`, for `*Int*` — `d i u x X`. Length modifiers (`%lf`), `*`, `%s`, `%n`, or two conversions make a bad format: the default format is used (`"%.3f"`, `"%d"`, and `"%.0f deg"` for `SliderAngle`), and the log gets one warning per registration `~ [addon:<owner>] ImGui tool '<tool>': the format "..." is not one float conversion ...` (for `*Int*` — `integer conversion`).
- **Labels are IDs.** ImGui tells the widgets of a window apart by the label: two "OK" buttons in one window have the same ID. The part of the label after `##` is not shown but is part of the ID: `"OK##save"`, `"OK##load"`, `"##radius"` (no visible text). Add `##` to a translated label too: the ID does not change with the language. Tell identical labels in a loop apart with `PushID(i)` / `PopID()`. A label longer than 1024 bytes is truncated.
- **Flags** are constants `ui.<Group>.<Name>` with ImGui names (`ImGuiTableFlags_Borders` → `ui.TableFlags.Borders`). The values are those of this engine's ImGui, so write the names, not numbers. Combine them with `bit.bor(ui.TableFlags.Borders, ui.TableFlags.RowBg)`. A number with bits that are not in the group (docking, saving window settings, internal ImGui flags) loses them: one warning `ui.<Name>: the flags 0x... are not supported here and are ignored`. Mutually exclusive flags (two `Sizing*` for a table, `WidthStretch` and `WidthFixed` for a column, two `Display*` for `ColorEdit`, `NoArrowButton` with `NoPreview` for a combo, and so on) are fixed by the engine: one is kept, with the warning `only one flag of the group ...` or `... does not go with ...`.
- **Indexes.** `current` in `Combo` and `ListBox` starts at 1, like a Lua array: the selected item is `items[current]`, and `0` means nothing is selected. The column in `TableSetColumnIndex` starts at 0, as in ImGui. `offset` in plots starts at 0.
- **Colors** are a number `0xAARRGGBB` (as in `level.draw_*`; a `bit.bor` result with a negative sign is fine too) or a table `{r, g, b[, a]}` of numbers `0..1` (`a` is `1` by default).
- **A wrong argument** (a label that is not a string or a number, a size that is not a number, a `ui.Col` index out of the table, `InvisibleButton` with size `0`) is a Lua error, and the window closes.

| Limit | Value |
|---|---|
| text of `Text*`, `LabelText`, `BulletText`, tooltips, `CalcTextSize`, `SetClipboardText` | 64 KiB (longer is truncated at a UTF-8 character boundary, with a warning) |
| widget label | 1024 bytes |
| buffer of `InputText`, `InputTextWithHint` | 16 KiB (a larger `capacity` is truncated) |
| buffer of `InputTextMultiline` | 64 KiB |
| array of `Combo`, `ListBox` | 1024 items (the rest are not shown, with a warning) |
| array of `PlotLines`, `PlotHistogram` | 4096 values |
| open `Begin*` / `Push*` pairs | 64 |
| columns of `BeginTable` | 1..511 |

Each warning (`~ [addon:<owner>] ImGui tool '<tool>': ...`) is written once per registration: format, truncation, flags, a corrected argument, and an unclosed pair each have their own.

#### Layout

| Function | Returns | What it does |
|---|---|---|
| `SameLine([offset, spacing])` | — | the next widget on the same line; `offset` is from the left edge of the window, `spacing` is the gap (from the style by default) |
| `NewLine()`, `Spacing()`, `Separator()` | — | an empty line, a small gap, a horizontal line |
| `SeparatorText(label)` | — | a line with text |
| `Dummy(w, h)` | — | an empty item of size `w × h` |
| `Indent([w])` / `Unindent()` | — | shift to the right; `Unindent` undoes the width of its `Indent` (it needs no argument) |
| `BeginGroup()` / `EndGroup()` | — | a group is one item for `SameLine`, `IsItemHovered` |
| `BeginChild(str_id[, w, h, child_flags, window_flags])` / `EndChild()` | `visible` | a nested scrolling area; `w`, `h`: `0` — to the edge, less than `0` — to the edge minus the absolute value. `child_flags` is `ui.ChildFlags` (`true` — `Borders`), `window_flags` is `ui.WindowFlags`. `EndChild` — always |
| `SetNextItemWidth(w)` | — | the width of the next widget (less than `0` — to the right edge minus the absolute value) |
| `PushItemWidth(w)` / `PopItemWidth()` | — | the width of widgets until `PopItemWidth` |
| `AlignTextToFramePadding()` | — | the text of this line is at the height of the button and field frames |
| `GetContentRegionAvail()` | `w, h` | free space to the edge of the current window (the tool window, `BeginChild`, a popup) |
| `GetWindowSize()` | `w, h` | the size of the current window |
| `GetCursorPos()` / `SetCursorPos(x, y)` | `x, y` / — | the position of the next widget in the window. The window grows with widgets, not with the cursor: after a `SetCursorPos` past the edge, place a widget (`Dummy`) |
| `CalcTextSize(text[, hide_after_hash, wrap_width])` | `w, h` | the size of the text; `hide_after_hash = true` — without the part after `##` |
| `GetTextLineHeight()`, `GetFrameHeight()` | `h` | the height of a text line and of a widget with a frame |

#### Text

| Function | What it does |
|---|---|
| `Text(text)` | the string as is |
| `TextColored(color, text)` | colored text: `0xAARRGGBB` or `{r, g, b[, a]}` |
| `TextDisabled(text)` | gray text |
| `TextWrapped(text)` | wrapped at the right edge of the window |
| `LabelText(label, text)` | a value with a label on the right, like input fields |
| `BulletText(text)`, `Bullet()` | text with a bullet; a bullet alone, and the next widget goes on the same line |
| `PushTextWrapPos([x])` / `PopTextWrapPos()` | wrap text at `x` (`0` — at the window edge, less than `0` — no wrapping) |

#### Buttons

| Function | Returns | What it does |
|---|---|---|
| `Button(label[, w, h])` | `pressed` | a button; `w`, `h`: `0` — fit to the text |
| `SmallButton(label)` | `pressed` | a button without frame padding (for a line of text) |
| `InvisibleButton(str_id, w, h[, flags])` | `pressed` | an invisible button area (size not `0`; less than `0` — to the edge); `flags` is `ui.ButtonFlags` (`MouseButtonRight` — react to the right button) |
| `ArrowButton(str_id, dir)` | `pressed` | a button with an arrow: `ui.Dir.Left` / `Right` / `Up` / `Down` |
| `Checkbox(label, value)` | `value, changed` | a checkbox |
| `CheckboxFlags(label, flags, flag)` | `flags, changed` | a checkbox for the bit(s) `flag` in the number `flags` |
| `RadioButton(label, active)` | `pressed` | a radio button: `active` tells whether it is selected |
| `RadioButton(label, value, button_value)` | `value, changed` | a radio button for a number: the pressed one sets `value = button_value` |
| `ProgressBar(fraction[, w, h, overlay])` | — | a bar `0..1`; `w = nil` — full width; `overlay` is text instead of the percentage |

#### Numbers

| Function | Returns |
|---|---|
| `SliderFloat(label, v, min, max[, format, flags])`, `SliderFloat2/3/4(label, v1, ..., vN, min, max[, format, flags])` | `v1, ..., vN, changed` |
| `SliderInt(label, v, min, max[, format, flags])`, `SliderInt2/3/4(...)` | `v1, ..., vN, changed` |
| `SliderAngle(label, radians[, min_degrees, max_degrees, format, flags])` | `radians, changed` — the value is in radians, degrees are shown on screen (`-360..360` by default) |
| `DragFloat(label, v[, speed, min, max, format, flags])`, `DragFloat2/3/4(label, v1, ..., vN[, speed, min, max, format, flags])` | `v1, ..., vN, changed` — drag with the mouse; `speed` is `1` by default; `min >= max` (`0, 0` by default) — no limits |
| `DragInt(label, v[, speed, min, max, format, flags])`, `DragInt2/3/4(...)` | `v1, ..., vN, changed` |
| `InputFloat(label, v[, step, step_fast, format, flags])` | `v, changed` — an input field; `step > 0` — `-` / `+` buttons |
| `InputFloat2/3/4(label, v1, ..., vN[, format, flags])` | `v1, ..., vN, changed` |
| `InputInt(label, v[, step, step_fast, flags])` | `v, changed` (steps `1` and `100` by default) |

The `flags` of sliders and drag are `ui.SliderFlags` (`AlwaysClamp`, `Logarithmic`, `NoInput`...; `WrapAround` only for `Drag*`). The `flags` of number input are `ui.InputTextFlags` (the suitable ones: `ReadOnly`, `AutoSelectAll`, `CharsHexadecimal`...). Ctrl+click on a slider lets you type the number on the keyboard.

#### Text input

| Function | Returns | What it does |
|---|---|---|
| `InputText(label, text[, capacity, flags])` | `text, changed` | an input line. `capacity` is how many bytes the text can hold (UTF-8: Cyrillic is 2 bytes per letter), `nil` — text length + 256; up to 16 KiB |
| `InputTextWithHint(label, hint, text[, capacity, flags])` | `text, changed` | the same, with a hint while the field is empty |
| `InputTextMultiline(label, text[, capacity, w, h, flags])` | `text, changed` | a multiline field; `capacity = nil` — text length + 4 KiB; up to 64 KiB |

While the text is unchanged, the same string that came in is returned (no new Lua string is created). Text longer than `capacity` is shown truncated (with a warning). While the field is being edited, the `capacity` from the moment of activation applies: with `capacity = nil` you can add up to 256 bytes during one edit (up to 4 KiB for a multiline field), and again after the focus is lost. `flags` is `ui.InputTextFlags`: `EnterReturnsTrue` (`changed` only on Enter, but the entered text is returned even without Enter), `ReadOnly`, `Password`, `CharsDecimal`, `AutoSelectAll`, `WordWrap` (multiline only)...

#### Selection

| Function | Returns | What it does |
|---|---|---|
| `Combo(label, current, items[, popup_max_height_in_items])` | `current, changed` | a dropdown list from an array of strings (numbers are shown as text); `current` starts at 1 |
| `BeginCombo(label, preview[, flags])` / `EndCombo()` | `open` | your own dropdown list: put `Selectable` inside; `preview` is the text in the closed field; `flags` is `ui.ComboFlags` |
| `Selectable(label[, selected, flags, w, h])` | `pressed` | a selectable row (in a combo, a list, a table); `flags` is `ui.SelectableFlags` (`SpanAllColumns` — the whole table row) |
| `ListBox(label, current, items[, height_in_items])` | `current, changed` | a list from an array; `current` starts at 1 |
| `BeginListBox(label[, w, h])` / `EndListBox()` | `open` | your own list: put `Selectable` inside |

#### Color

| Function | Returns |
|---|---|
| `ColorEdit3(label, r, g, b[, flags])`, `ColorEdit4(label, r, g, b, a[, flags])` | `r, g, b[, a], changed` (`0..1`) |
| `ColorEdit3/4(label, 0xAARRGGBB[, flags])` | `0xAARRGGBB, changed` (`ColorEdit3` keeps the alpha byte) |
| `ColorEdit3/4(label, {r, g, b[, a]}[, flags])` | `changed` — the table is changed in place |
| `ColorButton(desc_id, color[, flags, w, h])` | `pressed` — a colored square, the color is in the tooltip |

`flags` is `ui.ColorEditFlags` (`NoAlpha`, `NoInputs`, `AlphaBar`, `DisplayHex`, `PickerHueWheel`...).

#### Trees

| Function | Returns | What it does |
|---|---|---|
| `TreeNode(label)` | `open` | a tree node; call `TreePop()` only if it returned `true` |
| `TreeNodeEx(label[, flags])` | `open` | a node with `ui.TreeNodeFlags` (`DefaultOpen`, `Leaf`, `Framed`, `SpanAvailWidth`...). With `NoTreePushOnOpen` — no `TreePop` |
| `TreePop()` | — | the end of an open node |
| `CollapsingHeader(label[, flags])` | `open` | a section header; no `TreePop` needed |
| `CollapsingHeader(label, visible[, flags])` | `open, visible` | with a close button: `visible = false` — the header is not shown |
| `SetNextItemOpen(open[, cond])` | — | expand / collapse the next node; `cond` is `ui.Cond` (`Once` — one time, `Always` — every frame) |

#### Tabs

| Function | Returns | What it does |
|---|---|---|
| `BeginTabBar(str_id[, flags])` / `EndTabBar()` | `open` | a tab bar; `flags` is `ui.TabBarFlags` (`Reorderable`, `FittingPolicyScroll`...) |
| `BeginTabItem(label[, open, flags])` / `EndTabItem()` | `selected, open` | a tab; call `EndTabItem` only if `selected == true`. `open` (`bool`) — the tab has a close button, `false` — the tab is not shown; `nil` — no close button. `flags` is `ui.TabItemFlags` |

#### Tables

| Function | Returns | What it does |
|---|---|---|
| `BeginTable(str_id, columns[, flags, outer_w, outer_h, inner_width])` / `EndTable()` | `open` | a table with `columns` columns (1..511); `flags` is `ui.TableFlags` (`Borders`, `RowBg`, `Resizable`, `ScrollY` — with the height `outer_h`, `Sortable` shows arrows, but the sort order is not readable in v1) |
| `TableSetupColumn(label[, flags, init_width_or_weight, user_id])` | — | the column header and settings (`ui.TableColumnFlags`: `WidthFixed`, `WidthStretch`, `NoResize`, `DefaultHide`...); a width without a table `Sizing*` makes the column fixed |
| `TableSetupScrollFreeze(columns, rows)` | — | the columns on the left and rows on top do not scroll |
| `TableHeadersRow()` | — | a header row from `TableSetupColumn` |
| `TableNextRow([row_flags, min_height])` | — | a new row; `row_flags` is `ui.TableRowFlags` |
| `TableNextColumn()` | `visible` | the next cell (after the last column — a new row) |
| `TableSetColumnIndex(column)` | `visible` | the cell of column `column` (from 0; outside `0..columns-1` — a Lua error) |

#### Plots

| Function | What it does |
|---|---|
| `PlotLines(label, values[, offset, overlay, scale_min, scale_max, w, h])` | a line from an array of numbers (up to 4096); `offset` is the first value (a ring buffer, from 0); `scale_min`, `scale_max` — `nil` — from the values |
| `PlotHistogram(label, values[, ...])` | a histogram, the same arguments |

#### Tooltips and popups

| Function | Returns | What it does |
|---|---|---|
| `SetTooltip(text)` | — | a tooltip at the mouse in this frame |
| `SetItemTooltip(text)` | — | a tooltip of the last widget when it is hovered |
| `BeginTooltip()`, `BeginItemTooltip()` / `EndTooltip()` | `open` | your own tooltip with widgets; `BeginItemTooltip` only when the last widget is hovered |
| `OpenPopup(str_id[, flags])` | — | open a popup (once, for example on a button press — not every frame) |
| `BeginPopup(str_id[, window_flags])` | `open` | the popup contents; `EndPopup()` only after `true` |
| `BeginPopupModal(name[, open, window_flags])` | `visible, open` | a modal window (blocks the others); `open` (`bool`) — with a close button. `EndPopup()` only if `visible` |
| `BeginPopupContextItem([str_id, flags])` | `open` | a menu on a (right) click on the last widget; without `str_id` the widget must have an ID (not after `Text`) |
| `EndPopup()` | — | the end of a popup |
| `CloseCurrentPopup()` | — | close the popup from inside (`EndPopup` is still called) |
| `IsPopupOpen(str_id[, flags])` | `bool` | the popup is open; `flags` is `ui.PopupFlags` (`AnyPopupId` — any, no `str_id` needed) |

#### Clipboard

| Function | What it does |
|---|---|
| `SetClipboardText(text)` | puts text into the OS clipboard (like Ctrl+C): config lines, ids, coordinates to paste into the editor or a chat. Up to 64 KiB — longer text is truncated at a UTF-8 character boundary with one warning |

**Write only.** The addon cannot read the clipboard: there is no `GetClipboardText` and there will not be — the clipboard may hold something the player copied in another program (a password, private text). Pasting into an ImGui input field (Ctrl+V) works by itself. On an engine without the function (`ui.SetClipboardText == nil`), show the text in an `InputTextMultiline` field with `ui.InputTextFlags.ReadOnly`: the player selects it and presses Ctrl+C.

```lua
-- A "Copy" button: on an old engine the function does not exist - the lines stay in a read-only field
if ui.Button(tr("st_my_copy") .. "##copy") then
  copied_text = make_lines() -- build the text on the press, not every frame
  if ui.SetClipboardText then
    ui.SetClipboardText(copied_text)
  end
end
if copied_text then
  ui.InputTextMultiline("##lines", copied_text, nil, -1, 120, ui.InputTextFlags.ReadOnly)
end
```

#### Window menu

The window must have a menu bar: `flags = {menu_bar = true}` at registration, otherwise `BeginMenuBar` returns `false`.

| Function | Returns | What it does |
|---|---|---|
| `BeginMenuBar()` / `EndMenuBar()` | `open` | the window's menu bar |
| `BeginMenu(label[, enabled])` / `EndMenu()` | `open` | a menu (and a submenu inside a menu) |
| `MenuItem(label[, shortcut, selected, enabled])` | `pressed` | an item; `shortcut` is text only (it does not assign a key), `selected` is a check mark. To toggle: `if ui.MenuItem("X", nil, on) then on = not on end` |

#### Widget and window state

| Function | Returns |
|---|---|
| `IsItemHovered([flags])` | the mouse is over the last widget; `flags` is `ui.HoveredFlags` (for a widget: `ForTooltip`, `AllowWhenDisabled`, `DelayShort`...) |
| `IsItemActive()` | the widget is pressed / being edited |
| `IsItemClicked([mouse_button])` | the widget was clicked in this frame; `ui.MouseButton.Left` (default) / `Right` / `Middle` |
| `IsItemEdited()` | the value changed in this frame |
| `IsItemDeactivatedAfterEdit()` | editing ended with a change — the moment to apply the value |
| `IsWindowFocused([flags])`, `IsWindowHovered([flags])` | the current window is focused / under the mouse; `ui.FocusedFlags`, `ui.HoveredFlags` (for a window: `ChildWindows`, `RootAndChildWindows`...) |
| `SetKeyboardFocusHere([offset])` | — : keyboard focus goes to the next widget (the field text is fully selected) |
| `SetItemDefaultFocus()` | — : the last widget is selected by default when a popup / combo opens |

#### ID and style

| Function | What it does |
|---|---|
| `PushID(id)` / `PopID()` | `id` is a string or a number: widget IDs inside are unique for each `id` (identical labels in a loop) |
| `PushStyleColor(idx, color)` / `PopStyleColor([count])` | a style color: `idx` is `ui.Col` (`Text`, `Button`, `FrameBg`...), `color` is `0xAARRGGBB` or `{r, g, b[, a]}` |
| `PushStyleVar(idx, x[, y])` / `PopStyleVar([count])` | a style size: `idx` is `ui.StyleVar`; for paired ones (`FramePadding`, `ItemSpacing`...) — `x, y` (`y = nil` — same as `x`) |
| `BeginDisabled([disabled])` / `EndDisabled()` | the widgets inside are gray and take no input (`disabled = true` by default); `EndDisabled` — always |

`PopStyleColor(count)` and `PopStyleVar(count)` pop `count` entries one by one: each of them must have its own pair.

#### Constants

| Table | What it is for |
|---|---|
| `ui.WindowFlags` | `window_flags` of `BeginChild`, `BeginPopup`, `BeginPopupModal`: `NoTitleBar`, `NoResize`, `NoMove`, `NoScrollbar`, `NoScrollWithMouse`, `NoCollapse`, `AlwaysAutoResize` (not for `BeginChild`), `NoBackground`, `NoMouseInputs`, `MenuBar`, `HorizontalScrollbar`, `AlwaysVerticalScrollbar`, `AlwaysHorizontalScrollbar`, `NoNavInputs`, `UnsavedDocument`, `NoDecoration` |
| `ui.ChildFlags` | `BeginChild`: `Borders`, `AlwaysUseWindowPadding`, `ResizeX`, `ResizeY`, `AutoResizeX`, `AutoResizeY`, `AlwaysAutoResize`, `FrameStyle`, `NavFlattened` |
| `ui.TableFlags`, `ui.TableColumnFlags`, `ui.TableRowFlags` | tables (all public ImGui flags, except the column states `Is*`) |
| `ui.TreeNodeFlags` | `TreeNodeEx`, `CollapsingHeader` |
| `ui.InputTextFlags` | text and number input (without `Callback*`) |
| `ui.SliderFlags` | sliders and drag |
| `ui.ColorEditFlags` | `ColorEdit3/4`, `ColorButton` |
| `ui.SelectableFlags`, `ui.ComboFlags` | `Selectable`, `BeginCombo` |
| `ui.TabBarFlags`, `ui.TabItemFlags` | tabs |
| `ui.Cond` | `SetNextItemOpen`: `Always`, `Once`, `FirstUseEver`, `Appearing` |
| `ui.HoveredFlags`, `ui.FocusedFlags` | `IsItemHovered`, `IsWindowHovered`, `IsWindowFocused` |
| `ui.PopupFlags` | `OpenPopup`, `BeginPopupContextItem`, `IsPopupOpen` |
| `ui.ButtonFlags` | `InvisibleButton` |
| `ui.Dir`, `ui.MouseButton` | `ArrowButton`; `IsItemClicked` |
| `ui.Col`, `ui.StyleVar` | `PushStyleColor`, `PushStyleVar` |

**Not bound** (and will not be in v1): `Begin` / `End` of the window (the engine does them), the ImGui demo and metrics, reading the clipboard (`GetClipboardText`; writing is `SetClipboardText`), opening URLs, `imgui.ini` settings, docking, fonts, the global style (`GetStyle`), ImGui logging, `SetNextWindow*` (the window is already open). The frame time is `tool.dt`. Later (v2, on request from authors): custom primitives (`DrawList`), images (`Image`), table sorting, key polling.
## The mod's UI kit for addons (`addons.ui`)

The base game's kit (`gamedata\scripts\gw_ui\`) is available through `addons.ui`. The facade loads `gw_ui_api.script` on first use. The addon creates the window, chooses its layout and attaches the kit controls it needs.

| Field | What it is |
|---|---|
| `addons.ui.theme` | the active kit theme |
| `addons.ui.themes.core` | the built-in kit theme |
| `addons.ui.themes.derive(parent, overrides)` | creates a theme or returns `nil, reason` |
| `addons.ui.themes.window(opts[, parent])` | resolves a window theme without creating a screen. The default parent is the active theme |
| `addons.ui.draw` | primitives on `CUIStatic`: `fill`, `surface`, `frame`, `line`, `image`, `text`, `crop`, `animation`, `sheen`, `panel`, `progress` |
| `addons.ui.layout` | the scale of the screen (`fit`, `rect`) and the steps of rows and columns |
| `addons.ui.controls` | controls, focus and keyboard: `update(owner)`, `on_keyboard(owner, dik, action[, native_keyboard])`, `suspend(owner)`, `release(owner)`, `set_active_group`, `focused`, `set_focus` |
| `addons.ui.anim` | animation time: `ease`, `now`, `tween`, `moving`, `snap`, `pulse`, `sheen` |
| `addons.ui.atlas` | cache of textured nodes: `register`, `source_size`, `use`, `rect`, `reset`, `size`, `frame`, `crop`, `sheen` |
| `addons.ui.kit` | the entry point of the kit (`kit.init`, `kit.controls`, `kit.theme` …) |
| `addons.ui.init`, `.toggle`, `.track`, `.switch`, `.combo`, `.list`, `.edit`, `.button`, `.selection_card`, `.radio`, `.scroll_view` | the constructors of the kit; the first argument is the `ctx` of the screen (`screen.ctx`) |
| `addons.ui.templates` | access to profiled `gw_ui.xml` templates: `new(profile[, xml])` |
| `addons.ui.native.window(id[, parent])` | [Theme adapter for native controls](#styling-native-controls) |
| `addons.ui.xml_view(screen, source_xml_or_filename)` | a mixed view over the addon's XML: the kit draws buttons/edits/panels on top of source XML nodes |
| `addons.ui.screen(owner, opts)` | the kit screen of the addon window: the same `kit.init(opts)`, but the `owner` is filled in and the screen is remembered for the window |
| `addons.ui.screens(owner)` | the screens of the window (a copy of the list; an empty table for a window without screens) |
| `addons.ui.release(owner)` | releases the controls of the window (`kit.controls.release`) and forgets its screens → the number of screens let go |

`opts` of `screen`: `parent` (the root window of the screen — required: without it `screen` writes a line to the log and gives `nil`, there would be nothing to draw in), `popup` (the window the lists of the combos open in — the dialog of the screen, not a row), `width` / `height` (the design size of the screen) or `sx` / `sy` (the scale), `group` (the id of the group of rows for the keyboard focus), `on_change(ctrl, reason)` (a control value was changed by the player; for a list `reason = "double_click"` — the second click on the same row within 250 ms, as the double click of the engine), `absolute(ctrl)` (the place of a control in the `popup` window — only a combo needs it). The table of the caller is not changed.

If a control constructor receives `on_change(ctrl, reason)`, the kit calls it instead of the screen callback. For example, the check box and track below have separate handlers.

### UI kit themes

Players select the active theme through the [ui.theme slot](../slots/#gw_ui-interface-theme). Treat resolved themes as read-only. `addons.ui.themes.derive(parent, overrides)` accepts a resolved theme as `parent` or `nil` to use the active theme. Maps merge by key and arrays are replaced in full. Invalid data, an unknown preset or a cycle returns `nil, reason`.

`opts.theme` on screens and controls accepts a preset name from `styles` (or `"core"`), an override table with optional `extends`, or a resolved theme from `derive`. A resolved theme is applied as a whole. If a rule or `opts.theme` fails, the kit logs the error under `[ui.theme]` and keeps the current theme for that object.

- `addons.ui.screen(owner, opts)` first looks up `windows[opts.theme_id]` in the active theme, then applies `opts.theme`. The result is available as `screen.theme` and passed to controls through `screen.ctx.theme`.
- A control constructor starts with `ctx.theme` and applies `controls[kind]`, `elements[opts.theme_id]`, and `opts.theme` in order. For example, `controls.button` applies to regular kit buttons. `opts.theme_id` targets an individual control.
- A button's `opts.style` can be a name from `button` or a table. A style table with `extends` inherits the named preset from `button`. An unknown name or a cycle falls back to `row`.
- Explicit constructor options take precedence over supported `defaults`. For example, `defaults.size` sets the button label template and `size` in the constructor overrides it. `template.text16 = "text18"` selects another XML node when the renderer requests the `text16` template.
- `colors.toggle_selected` sets the background of a checked `toggle` with `style="row"`. The existing Lua form `{toggle_selected={38,36,31}}` still works. Use one spelling per rule. Child rules can use either spelling.
- `list`, `combo` and `edit` read the background color from `control.fill`, which defaults to the palette name `field`. For example, `controls={list={control={fill="selected"}}}` changes only list backgrounds. The default list border and opacity stay the same.
- For a `track` with `style="influence"`, `influence.edge` sets the edge RGB color. `influence.top_alpha` and `influence.bottom_alpha` set the opacity of the two lines from 0 to 255.
- `addons.ui.templates.text_template(xml, theme, name)` returns the template name to pass to `xml:InitStatic`. Supply the window XML, a resolved theme and the original key, such as `"text22"`. Both `draw:text` and `draw:font` already handle this selection. The kit includes the `templates.new(profile)` prefix when checking the replacement. If the check rejects the replacement, the kit keeps the original name and logs one `[ui.theme]` warning for that replacement.

`controls` accepts `toggle`, `track`, `switch`, `radio`, `combo`, `list`, `edit`, `button`, `selection_card`, `scroll_view`, `panel`, `label` and `image`. For custom drawing, `screen.draw:scope("panel", {theme_id="details"})` returns a drawer with the corresponding rules. It shares the screen’s node cache, so use distinct node IDs. Read colors from `drawer.theme` inside the scope.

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

The window theme inherits the active theme and overrides the color and label template. The button explicitly uses `text22`. Pass `file` or `xml` to the screen to choose the kit templates. Native XML controls keep their own appearance unless the window code explicitly applies kit styling.

### Control states and parts

`parts` sets the default appearance of a control’s parts. `states` overrides individual properties of the same parts. Both tables work in Lua and `gw_theme.ltx`. The window applies `windows[id]` followed by its local theme. Controls then apply `controls[kind]`, `elements[id]` and `opts.theme` in that order. Each rule can inherit a named style through `extends`.

The kit starts with the preset’s rendering. For each property it applies `parts`, followed by active states in the order `selected → focus → hover → pressed`. The last specified value wins. Disabled controls apply `parts`, `selected` if relevant, then `disabled`. For instance, pressing a button can change just its text while keeping the hover border. Keyboard focus and mouse hover have separate rules. Without overrides, the stock animations remain in effect.

| Part property | Value |
|---|---|
| `color` | A name from `colors` or an RGB triplet. Use `{85,150,180}` in Lua or `85,150,180` in LTX. |
| `alpha` | Opacity from 0 to 255. Zero hides the visual while leaving the control interactive. |
| `size` | XML template key for text. An explicit `opts.size` takes precedence over the `caption` size. |
| `texture` | A name from `texture` for images and textured fills. Inventory grid icons retain their in-game source. |

Set a property to `false` to clear an inherited override and restore the painter’s value. `button:SetTextColor(argb)` pins the final caption color across states and repaints. `button:ResetTextColor()` and `button:SetTextColor(nil)` immediately restore the current state's color. Explicit color, size and opacity in `xml_view:label` also take precedence.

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

| Kind | Parts and states |
|---|---|
| `button`, `selection_card` | `bg`, `frame`, `caption` and, where supported by the preset, `glow`, `inner`, `secondary`. Cards also use `icon`, `icon_bg`, `icon_frame`, `subtitle`, `mark`. `selected` follows `SetSelected` and `pressed` lasts for the press pulse. |
| `toggle` | `box`, `box_on`, `box_frame`, `mark`, `glow`. Rows also use `bg`, `frame`, `caption`, `state`. `selected` means checked. |
| `track`, `switch` | Depending on the profile, `bar`, `bar_fill`, `bar_frame`, `thumb`, `thumb_frame`, `tick`, `glow`, `switch_glow`, `caption`. Dragging sets `pressed`. A switch in the on position uses `selected`. |
| `radio`, `radio_item` | `ring`, `inner`, `dot`, `caption`. Selection, hover and disabled states apply to individual options. Use `items[i].theme_id` for a specific option. |
| `combo`, `popup`, `combo_row` | The field uses `bg`, `frame`, `glow`, `caption`, `arrow`. An open combo uses `selected`. Its `popup` uses `bg` and `frame`. Rows use `row_bg` and `caption`. Selection follows the preview position. Use `combo:AddItem(text, value, theme_id)`. |
| `list`, `list_row` | `bg` and `frame` for the list, `row_bg`, `caption`, `detail`, `icon` for rows. Use `list:AddTextItem(text, theme_id)` or `list:SetItems(values, theme_ids)`. The ID array follows the order of the data. |
| `edit` | `bg`, `frame`, `glow` for a field with a background. The kit tracks keyboard focus and `CaptureFocus` calls. On the new build, the nested native field supports `caption`, `caret` and `selection`, plus `bg` and `frame` in `bare` mode. |
| `scroll_view` | `rail` and `thumb` for `Screen:scroll` indicators and combo scrollbars. `Screen:scroll` uses `template.screen_scroll`. Native scroll views support template and width. On the new build, `addons.ui.scroll_view` supports `native_scroll` parts, including `decrement` and `increment`. |
| `panel`, `label`, `image` | A drawn panel uses `bg`, `frame`, `title`. In the XML adapter, panels use `bg` and `frame`, labels use `caption` and images use `icon`. Nested nodes inherit panel and scroll view themes through transparent containers. |

For custom drawing, `screen.draw:scope("label", {theme_id="balance"}):part("caption"):text("row_3", ...)` uses `balance` for styling and `row_3` for the native node. For interactive elements call `drawer:state(selected, focus, hover, pressed, disabled):part(name)` with boolean state flags. Call `scope` once when creating the element and reuse the returned object. Rules and state combinations are cached.

`Screen:choice(..., thumbnail, opts)` supports `opts.theme_id`, `opts.theme`, the parts `label`, `arrow`, `icon` and the regular button caption. `Screen:modal(..., cancel, opts)` accepts `theme_id`, `theme`, `title_id` and `close_id`. For `gallery` and `item_grid`, set the container’s `theme_id`, scroll options in `scroll` and a shared button ID in `item_theme_id`. A `theme_id` on a gallery entry or a packed grid record overrides the shared ID. Tiles have an `icon`. Grids also have `line`, `badge`, `amount`, `patch` and `condition`. When records change, the container theme supplies the starting point for the new style.

For an item condition gauge, `parts.condition` styles the fill and `parts.track` styles the background. Achievement cards use `parts.progress` for the fill and the overall progress bar uses `parts.fill`. A zero value hides the fill.

- `screen:paragraph(id, x, y, w, h[, font[, color]])` returns a scrollable paragraph. `paragraph:set(text)` updates the text and its height. The same `id` addresses the text (`controls.label`, part `caption`) and the scroll view (`controls.scroll_view`).
- `screen:notice(id, width[, font[, color]])` returns an auto-height notice with input disabled. `notice:set(text, x, y[, alpha])` shows it within the screen bounds and recalculates its position when the text changes. `notice:set(nil)` hides it. The `controls.notice` and `elements.<id>` rules accept `bg`, `frame`, and `caption` parts. For both methods, `font` and `color` supply the base caption style, which `parts.caption` can override.

`addons.ui.templates.load([file])` loads the kit XML. The kit checks `template` and `size` substitutions against the loaded document, including on state changes. The check sees the selected layout, included files and XMLOverride patches. On older builds, the kit looks for stock nodes in both `gw_ui.xml` and `gw_ui_16.xml` through the VFS. Check substitutions for your own XML on those builds.

### Styling native controls

`addons.ui.native.window(id[, parent])` returns a `Skin` adapter for a window's existing native controls. `id` selects the `windows.<id>` rule and `parent` supplies the parent theme. The active theme is the default.

`addons.ui.native.pda_tab(id)` creates the same adapter with `pda` as its parent theme. A scripted tab can use it before attaching to the PDA window.

| Call | Effect |
|---|---|
| `skin:bind(node, id[, kind[, part[, role[, opts]]]])` | Applies a theme after normal initialization of a supported control. `id` targets `elements.<id>`. Set `opts.theme_id` to override the key and `opts.theme` to add local rules. `role` supplies a fallback palette color name for the specified part. |
| `skin:select(node, selected)` | Passes the logical `selected` state to a bound control. |
| `skin:unbind(node)` | Removes the local style. Call it before reusing a control with different data. |

The default kind is `native_label` with the `caption` part. When `part` is omitted, `native_button` styles `caption` and `bg`, `native_static` styles `bg`, and `native_frame` and `native_frame_line` style `frame`. For a decorative image, specify `icon`. Theme opacity multiplies the control's current opacity. A missing value leaves the original XML styling in effect.

Binding is available on `CUIStatic` (including `CUI3tButton`), `CUIFrameWindow`, `CUIFrameLineWnd` and [compound controls](../slots/#styling-compound-native-controls). For a compound control, `skin:bind(node, id, kind)` applies all supported parts. For example, `skin:bind(edit, "search", "native_edit")` takes the search field's rules from `elements.search`. Bind combo boxes, tabs and spin boxes through their outer control.

The engine tracks focus, hover, button presses and disabled controls. The `disabled` state suppresses `focus`, `hover` and `pressed` while preserving `selected`.

These three methods require the new build and return `false` if the corresponding export is unavailable or `node` is omitted. `bind` returns the result of applying the style. `select` and `unbind` return `true` when they call the export.

| Engine export | Effect |
|---|---|
| `SetUIThemeStyle(node, rows)` | Applies a local style and returns a `bool`. `rows` uses the internal format prepared by `skin:bind`. |
| `ClearUIThemeStyle(node)` | Removes the local style. |
| `SetUIThemeSelected(node, selected)` | Sets the `selected` state on the theme binding. |
| `TraceUITheme(node)` | Logs the provider, generation, key, part, state mask and style source under `[ui.theme]`. |
| `box:SetThemeId(id)` | Selects the `windows.message_box.windows.<id>` context for `CUIMessageBox` and `CUIMessageBoxEx`. An empty string restores the context named after the XML preset. |
| `box:TraceTheme()` | Logs the system dialog's style and its bound controls under `[ui.theme]`. |
| `edit:HasInputFocus()` | Returns `true` when the field has captured input. Available on `CUICustomEdit`, its subclasses and `CUIMultiLineEdit`. |
| `edit:GetCaretColor()`, `edit:SetCaretColor(argb)`, `edit:GetSelectionColor()`, `edit:SetSelectionColor(argb)` | Available on the same controls. The `Get*` methods return the themed caret and selection background colors. The `Set*` methods set the base colors. |
| `edit:GetTextColor()`, `edit:SetTextColor(argb)` | Read and set the base text color. Also available on `CUICustomEdit` and its subclasses. |
| `view:SetScrollBarVisible(visible)` | Toggles scrollbar drawing on `CUIScrollView`. Wheel scrolling continues to work. |
| `view:SetScrollBarWidth(width)` | Sets the explicit width of a regular `CUIScrollView` scrollbar. Takes precedence over the theme, with a minimum of 1. |
| `bar:SetThemeColorsAllowed(allowed)` | Allows the theme to change fill color and opacity on `CUIProgressBar`. Permission is off by default. Set `theme_colors="1"` on an XML indicator to enable it. |

For nested native kit controls, `controls.native_edit` or `controls.native_scroll` applies first, followed by `controls.edit` or `controls.scroll_view`, `elements.<theme_id>` and `opts.theme`. An explicit `opts.bar_width` takes precedence when calculating scrollbar width.

Pass `"$game"` as the `role` when a label's RGB conveys game state. For example, `skin:bind(label, "status", "native_label", "caption", "$game")` preserves RGB and allows font and opacity changes. To bind a native HUD bar, call `skin:bind(bar, "capture", "native_progress")`. The window code controls the bar's value and must opt in to fill color overrides.

Call `skin:unbind(node)` to clear the local style from a control. The shared rule for its native type can then apply again. To restore the base theme for the entire slot, run `slot_select ui.theme core` in the main menu. [Native key catalog](../slots/#native-key-catalog) · [Theme compatibility](../slots/#theme-compatibility)

The slot reference lists LTX keys. [Styling system dialogs](../slots/#styling-system-dialogs), [styling conversations, the Faction Editor, the PDA and the map](../slots/#styling-conversations-the-faction-editor-the-pda-and-the-map), [styling inventory, trade, and looting](../slots/#styling-inventory-trade-and-looting), [styling the HUD, minimap, and messages](../slots/#styling-the-hud-minimap-and-messages)

### UI resource checks

These exports are available in the new engine build. Check for the method or function before calling it, for example `xml.HasTextTemplate ~= nil` or `IsUITextureValid ~= nil`.

| Call | Result |
|---|---|
| `xml:HasNode(path[, index])` | Returns `true` if the loaded `CScriptXmlInit` contains the element. The search starts at the current local root or the document root. |
| `xml:HasTextTemplate(path[, index])` | Also checks for a direct `text` child whose `font` attribute names an available font. |
| `IsUITextureValid(name, kind)` | Checks the resource without creating a control or shader and returns a `bool`. The call itself is silent. |
| `wnd:TrySetThemeTexture(name)` | Checks and replaces the texture on a `CUIFrameWindow`, `CUIFrameLineWnd` or `CUI3tButton`. Call it after normal control initialization. The method selects the resource kind based on the type, orientation and background mode. It returns `false` and keeps the old texture when the check rejects a resource. A successful replacement preserves the button's current background state. |

XML queries take a colon-delimited path of 1 to 199 bytes with no empty segments or NUL bytes. The index applies to the first path segment. It takes an integer from 0 to 4294967295 and defaults to 0. The queries return `false` before `ParseFile`, for invalid arguments and for missing nodes. The local root is preserved. Before calling `Init*`, account for its own requirements for child nodes and the length of paths with suffixes.

Use texture names up to 199 bytes long. The `"image"` kind takes an atlas entry ID or a DDS path relative to `textures` without the extension. Composite resources require an atlas entry for each part.

| `kind` | What the check requires |
|---|---|
| `"frame"` | Nine parts `_lt/_t/_rt/_l/_back/_r/_lb/_b/_rb` in one atlas with compatible dimensions. |
| `"frame_line"`, `"frame_line_vertical"` | Parts `_b/_back/_e` of equal height for horizontal frames or equal width for vertical frames. |
| `"button"` | Four equally sized states `_e/_d/_t/_h`. |
| `"button_line"`, `"button_line_vertical"` | A line frame for each of the four states, with matching dimensions for corresponding parts. |

The check verifies the DDS header, the data size for all declared mip levels and the atlas rectangle bounds. It accepts single 2D textures up to 16384 × 16384, including common BC1–BC7, RGBA8 and BGRA8 variants and legacy 8-bit alpha and luminance formats. It rejects cubes, arrays and unknown formats. Full decoding happens when the texture loads. Check resources when preparing a theme or creating a window, outside per-frame drawing. Call `TrySetThemeTexture` explicitly on the control you want to update.

### XML view over an addon's XML

`addons.ui.xml_view(screen, source_xml_or_filename) -> view` creates a wrapper over an addon's XML: `source_xml_or_filename` is either an already parsed `CScriptXmlInit` or a filename from `configs\ui\`. This view does not rescale the source XML again: its coordinates and sizes stay the usual 1024×768 UI units.

`panel`, `label`, `image`, `scroll`, `button` and `edit` accept `theme_id` and `theme`. The element ID defaults to `path`. In `screen.draw:panel(id, ...)` the default element ID is `id`.

The source XML supplies geometry and text. A label uses its XML font until the theme or `opts.size` supplies a size. XML sets the alignment, and `opts.complex` can change the wrapping mode. XML provides the edit's text properties and input limits. Buttons use kit fonts and alignment (`opts.size`, `opts.caption_layout`). `container` / `panel` / `label` / `image` / `scroll` stay native nodes, while `button` and `edit` return kit controls.

- `view:container(path, parent)` — a native container from an XML node; clears the node's text and texture.
- `view:panel(path, parent[, opts])` — a container with kit-drawn fill and frame. Set `color`, `alpha`, `frame_color` or `frame_alpha` in `opts`.
- `view:label(path, parent[, opts])` — a native caption from XML. `opts.color_role` names a color in the resolved element palette, such as `"gold"` or `"muted"`. A missing or unknown role falls back to `ink`. `parts.caption` can replace that color. Explicit `opts.color` and `opts.alpha` take precedence when creating the label. The method also accepts `opts.size` and `opts.complex`.
- `view:label_color(node[, role[, selected[, disabled]]])` computes ARGB from the node's saved theme, the `caption` part, and the supplied states. Pass the role again when updating a row. The method returns a color for `SetTextColor` or `nil` if the view has no saved theme for that node.
- `view:image(path, parent[, opts])` — a native static image with input disabled. Set the tint through `opts.color` and `opts.alpha`.
- `view:scroll(path, parent[, opts])` — a native `CUIScrollView`. The caller handles clipping, `AddWindow`, and ownership of the contents. Use `opts.bar_width` to set the scrollbar width.
- `view:button(path, parent[, opts])` — a kit button on a native XML root node. Position, size, and root come from XML; the remaining `opts` fields are forwarded to `addons.ui.button`.
- `view:edit(path, parent[, opts])` — a kit edit on a source XML node. The source template must be textureless: the kit draws the background. The field keeps the native text properties and `max_symb_count` from the source XML; the remaining `opts` fields are forwarded to `addons.ui.edit`.

When calling `addons.ui.button` or `addons.ui.edit` directly, `opts.root` can supply a native node already attached to its parent. For an edit, `opts.editor_xml` supplies the XML for `opts.template`; its root and decoration still use the kit. The caller retains ownership of supplied native windows.

When reusing a row, pass its current states and role to `label_color`.

```lua
local label = view:label("row:caption", parent, {theme_id = "item_name", color_role = "muted"})
-- In the row update handler, selected and disabled come from the current entry.
label:TextControl():SetTextColor(view:label_color(label, "muted", selected, disabled))
```

For this example, set the selected row's color in `[elements.item_name.states.selected.caption]`. To scope the rule to one window, add the prefix `windows.<window theme_id>.`. [Window and element IDs](../slots/#window-and-element-ids)

### Minimal example

```lua
-- the addon window: CUIDialogWndEx or CUIScriptWnd with its own XML layout (CUIDialogWndEx - as the mode screens)
function wnd:Setup()
  self.screen = addons.ui.screen(self, {parent = self.base, popup = self.dialog,
    width = 2560, height = 1440, group = "my_addon"})
  if not self.screen then
    return                                   -- no window was given: a line in the log, no screen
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
  addons.ui.controls.update(self)            -- hover, press pulse, movement of the switch
end

function wnd:OnKeyboard(dik, keyboard_action)
  return addons.ui.controls.on_keyboard(self, dik, keyboard_action, function(key, action)
    return CUIScriptWnd.OnKeyboard(self, key, action)
  end)
end

function wnd:on_unload()                     -- and when the window closes
  addons.ui.release(self)
end
```

Styles of the slider `addons.ui.track`: without `style` — the bar of the options window, `style = "ticked"` — with a mark under every stop, `style = "segments"` — a segmented gauge (a row of cells filled up to the value and a wide thumb), `style = "toggle"` (or `addons.ui.switch`) — a switch of two values. With `style = "segments"` there are `accent` — the color of the fill and of the thumb (an RGB triplet, e.g. `theme.channel_r`; `theme.control.bar_fill` by default) and `segments` — the number of cells (`theme.metrics.segment_count`, 25 by default).

When `addons.ui.track` omits `style`, the theme can choose the appearance through `controls.track.defaults.style`. Only the window author can request the two-value interaction through `style = "toggle"` or `addons.ui.switch`. A regular slider keeps its numeric step and drag behavior.

Styles of the check box `addons.ui.toggle`: without `style` — a usual check box (a square), `style = "row"` — the check box as a row button (as the toggles of the last stand window): the whole given width is a button with a plate and a frame, the box with its mark on the left, `text` is the caption next to the box and on the right there is the state text (`on_text` / `off_text`, the strings `ui_mm_option_on` / `ui_mm_option_off` by default). `GetCheck` / `SetCheck` / `activate` are the same for both styles; the height of the row button is `theme.metrics.toggle_row_height`, its default width is `theme.metrics.toggle_row_width` (260).

**Game mode components.** These components use the kit's own XML and do not require a mode's XML:

- `toggle(ctx, {style="row", profile="last_stand", text=GetString("id"), ...})` retains Last Stand's box dimensions, fonts and immediate state change. Without the profile, it uses the compact animated options style.
- `switch(ctx, {text=GetString("id"), w=320, h=44, font="survival_text10", ...})` creates a clickable row with a caption on the left and switch on the right. `layout_switch_row(x,y,w,h,sx,sy,text,font)` updates its layout and caption; adaptive templates include `survival_text10`, `survival_text11`, and `survival_text14`.
- `button(ctx, {style="survival", ...})`, plus `survival_choice` and `survival_start`, provides Survival's bronze buttons with the original opacity, selected inner border and dashed disabled outline. `survival_choice` adds the press scale pulse. The `survival_award` style preserves the awards dialog’s gold palette, `button` / `button_selected` textures and opaque fill; the base game’s awards dialog uses this same component.
- `button(ctx, {style=addons.ui.theme.last_stand_button.action, size="last_stand_action24", ...})` creates flat Last Stand buttons with immediate hover feedback. Profiles: `default`, `field`, `enemy`, `image`, `emptyimage`, `action`, `primary`, `empty`, `role`, `pick`. For these profiles, `caption_layout={x,y,w,h,align,complex}` sets the caption area; `frame_visible=false` hides the border and `decoration_visible=false` hides all decoration while retaining the click area. Call `repaint()` after changing these fields; do not mutate shared theme tables.
- `button(ctx, {style="meat_back" ...})` and `style="meat_start"` are Meatgrinder footer buttons. `text` is the main caption and `subtitle` is the key hint or arrow; pass already localized strings. Sizes and fonts match the original; `layout()` scales both captions. `busy=true` dims the launch background; disable input separately with `Enable(false)`.
- `track(ctx, {style="influence", min=1, max=100, ...})` is the Last Stand percentage slider: 25 cells, a colored thumb and fill, with a 451×28 design area. Change the range with `SetOptIBounds` and the value with `SetIValue`; `layout` scales drawing and input together.
- `edit(ctx, {template="last_stand_edit", bare=true, padding=0, name="my_edit", on_commit=fn, on_cancel=fn, ...})` uses an original native editor template without an extra background. `template`, `bare`, `padding`, and `name` are optional; the default editor keeps its existing appearance. Callbacks receive the kit control. Pass commit/cancel handlers to the constructor: the engine invokes only the first handler for a name/event pair.
- `templates.new(profile, xml)` accesses the `last_stand`, `survival`, `meat`, and `inventory` profiles in the independent `gw_ui.xml`. Without `xml`, it loads the file; `source` exposes the underlying XML object. The wrapper prefixes template names except shared `image`, `line`, and `button`. Use a context with `source` for ordinary kit controls and the wrapper for original screen templates.
- `scroll_view(ctx, opts)` creates a native scroll view; `opts.template` defaults to `scroll`, and optional `x/y/w/h` use design coordinates scaled by `ctx.sx/sy`. The context supplies an XML object containing the template and a `parent`. The caller retains responsibility for adding content through `AddWindow` and choosing its ownership.
- `draw:border(id, x, y, w, h, color, alpha, parent, dashed)` draws a solid or dashed border; `draw:font(id, node, template)` changes the font profile of an existing caption. `draw.new({on_node=fn, ...})` calls `fn(id, node)` when a decoration is used so a screen can hide unused nodes after each frame. Decorations remain disabled for input after being shown again.
- `selection_card(ctx, {text=GetString("id"), subtitle=GetString("sub_id"), icon="ui\\...", selected=false, on_click=fn})` creates a 504×110 Meatgrinder card: three backgrounds, an icon, two captions, a selection diamond and a 120 ms opacity change on press. `appearance=addons.ui.theme.difficulty_card.standard` (also `.hard`, `.butcher`) selects the 519×110 difficulty profile. A custom `appearance` table overrides fields of `theme.selection_card` without changing the shared theme.
- `radio(ctx, {items={{id="a",text=GetString("id")}, ...}, selected="a", on_change=fn})` creates a single-choice group. Without `h`, height is calculated from its items; `SetActiveTab(id)` / `GetActiveId()` use string IDs. This is a Lua component, not a constructor for the engine's `CUITabControl`.

Controls provide `layout(x,y,w,h[,sx,sy])` for repeated layout. Use `layout_switch_row` for a labelled switch to update its caption too. Buttons and cards support `SetSelected(bool)` / `IsSelected()`; `SetText` changes the main caption.

Adapters keep the native geometry and window-position methods (`GetWndPos`, `SetWndPos`, `GetWndSize`, `SetWndSize`, `GetWidth`, `GetHeight`, `IsCursorOverWindow`, `GetAbsoluteRect`). `edit` also exposes `CaptureFocus(bool)`. `button` has `SetTextColor(argb)`; the color survives `repaint()`.

Each control keeps a shallow copy of `ctx`: replacing `ctx.parent`, scale, or a callback after construction does not change existing controls. Use `ctrl:layout(...)` to resize a control; this also works for `list`. An open `combo` popup adopts the field's new scale on its next update.

Changing the active group closes its combo, ends dragging and releases text capture in the previous group. `edit:Show(false)` and `edit:Enable(false)` also release text capture. `Show(true)` preserves an explicit `Enable(false)` state. Initial track presses are clipped to the visible `ctx.scroll` area; an existing drag may continue outside it.

`combo:RemoveAll()` closes its popup, and an empty combo cannot open. Radio navigation skips items with `disabled=true`.

Button constructors accept `on_hover(ctrl, hovered)` so screens can react to hover without replacing control methods.

**Input and lifecycle.** `controls.on_keyboard(owner,dik,action[,native_keyboard])` handles key-binding capture and Escape for an open combo first, then invokes the optional `native_keyboard(dik,action)`, followed by kit navigation. In windows with text fields, pass the base engine window handler as in the example above, without calling it twice. Enter on a focused `edit` captures input; committing calls `on_commit(ctrl)` or, when absent, `on_change(ctrl,"commit")`. Hidden and disabled controls, their immediate containers and a hidden owner are excluded from input. Switch `set_active_group` for nested tabs: Lua does not expose parent traversal.

For a cached window there is `controls.suspend(owner)`: it closes an open combo, ends dragging, clears keyboard capture, focus, hover, and `CaptureFocus` on edits, but preserves registrations, groups, and the controls themselves for the next show. `release(owner)` is the final teardown of a window state: after it, a new screen may be built on the same owner without reusing old callback names. Native callbacks remain attached to the owner until it is destroyed; deleting old containers is still the caller's responsibility.

Without `ctx.absolute`, a combo uses the absolute rectangles of its field and `popup`; `Show(false)` / `Enable(false)` closes its open list. Long selected labels use an ellipsis. `edit:SetWndSize` also resizes the inner editor.

### Limits

- **The kit does not create windows, but it may build on your XML.** The addon still creates, shows, and closes its window (`CUIDialogWndEx` / `CUIScriptWnd`). `addons.ui.screen` gives the kit screen and scale, and the addon's XML may be used either natively or as a source for `addons.ui.xml_view(...)`.
- **`suspend` and `release` differ.** If a window is only hidden but kept alive (a cached tab, a mode service window), call `controls.suspend(owner)`. `addons.ui.release(owner)` is required on the final close and in `on_unload`: without it, focus state and open popups remain in the kit.
- **Engine tabs and `radio` differ.** `addons.ui.radio` draws a choice group using the kit; the engine `CUITabControl` remains a separate control.
- **Lists support the mouse wheel and keyboard.** `list` uses a wheel catcher; arrow keys also move selection. A `list` does not draw its own visible scroll bar.
- **Dragging a slider requires `IsKeyDown`.** The window calls `controls.update` every frame; the value follows the mouse position within its bounds and step. Without the `IsKeyDown` export, keyboard input remains available.
- **Text is a localization id only.** The kit translates the items of a `list` and of a combo itself (`GetString` by the id), but sets the caption of a button (`kit.button{text}`) and `draw:text` / `draw:copy` as given: pass the translated string — `GetString("id")`. A ready literal in the UI breaks the rules of the project.
- **A combo opens in `opts.popup`** (the dialog of the screen), not in the row: a list inside a scroll view is cut by its edge.
- **A scroll bar on a long combo list.** When a combo has more items than the rows of its window (`theme.metrics.combo_rows` = 10), a scroll bar appears on the right: the thumb is dragged with the mouse, a click on the track moves the thumb to the place of the list. The mouse wheel over the open list also walks the rows.

## Zone Tactics · GOAP / SmartCover

`level.combat_orders(group, lead, wing, now, memory, ttl, move, bridge)` assigns or renews orders for a selected pair. Use the fighter records from `choose_combat_pair`, including `slot`, `pos`, `target` and a visible lead contact with `id, name, pos, seen`. Times are milliseconds, memory ≤ ttl ≤ 10000. True includes preserving an existing route without renewal. On false dismiss the pair and release any partial assignment.

The optional nonpersistent data bus key `gw_zone_tactics/movers/<squad_id>` sets the share of fighters allowed to advance (0–100 percent). Zero pauses new bounds and preserves active routes. Erase the key on squad removal and unload.

Optional fighter flags `travelling` and `resting` affect `level.choose_combat_pair` for groups of three or more. Pass `group.additional = true` to `level.combat_orders` with a separate group table sharing the squad ID. The lead must have a matching active hold order and the additional fighter must see its own target. The lead keeps its order.

`bridge(op, a, b, data)` must return a boolean synchronously. For `preserve, edge, lane, checked` check fighter eligibility or geometry. For `reuse, stationary, probe, search` use the destination context with `sector`. Search writes optional `vid, point, kind`. For `prepare` bind the planners and set `data.group.lead/wing` to the slots. For `replace` cancel slot a (b is the contact). For `claim` reserve or renew role b of slot a. For `issued` record the new role. Do not retain context tables.

`level.combat_neighbors(from, dir, scan, accept)` takes the scan table from `combat_pose` and a horizontal unit vector. Calls `accept(vid)` on distinct graph vertices until true. May set `extra` and `side`. Returns whether a vertex was accepted.

`level.combat_tree_step(npc, position, forward, aim, target, range, out, available)` checks both animation offsets. `available(vid)` must check reachability and occupancy. On true read `step, left, yaw, muzzle`. `checks` counts lane tests. No reservation is acquired.

`q = level.combat_squads()` creates a session queue. `q:report(group, npc, now, interval, retry)` returns queue length on insertion or 0. Only a different witness can request one early retry. Call `q:begin_frame(limit)` once per frame, then `q:take(now)` until −1. At most four groups, with a soft 500 µs budget. `q:remove(group)` discards pending work. `q:expire(now, ttl, out)` writes expired IDs into a plain table starting at 1 and returns the count. Use global milliseconds.

`level.combat_lane(npc, origin, aim, target, range)` checks static visibility and dynamic blockers. Target 65535 accepts no hit object. Range is in metres, up to 150.

`level.combat_pose(npc, position, forward, aim, target, range, out, scan)` expects a horizontal unit vector and a fresh output table. Returns 0 for rejection, 1–2 for low cover, 3–4 for corners or 5 when tree animation checks are required. Results include probes, lanes, reason or yaw and muzzle. Scanning can add front, edge and side.

`level.combat_fire_state(role, moving, visible, clear, now, memory, interval)` updates blind and blocked timers in the role table. Returns −2 for prolonged obstruction, −1 for lost sight, 0 to wait, 1 to fire, 2 to move or 3 for temporary obstruction.

`level.choose_combat_pair(list, radius, close, oldLead, oldWing, focus)` — selects up to two fighters from a dense list of 2–20 records with `slot.id`, `target`, `pos`, `limit`, `score` and optional `sight.pos`. Use 65535 for missing IDs. Check `valid` first. `lead` and `wing` are one-based indices, absent if no pair qualifies.

`planner:install_combat_pair(id, prototype, slot, dispatch)` — copies action conditions and effects, returns a binding token or 0 on conflict. Keep `slot.role` updated with `target` and `expires` in global milliseconds. `dispatch(npc, slot, phase)` returns a boolean. Phases are `evaluate`, `initialize`, `execute`, `cease`, `finalize`, `invalid`, `expired`, `retarget`.

`planner:owns_combat_pair(id, token)`, `planner:remove_combat_pair(id, token)` — check and remove the matching action and evaluator. Keep the token local to the planner.

`planner:advance_combat_pair(id, token, order, vid, smart, timeout)` — requires the active action, matching `role.reservation` and `role.vid`, and a timeout of 1–10000 ms. Returns −1 on failure or stall, 0 at destination, 1 while moving, 2 when issuing a path.

`alife():create_reserved_smart_cover(section, vid, profile, yaw, owner, token)` — uses the **cover** token returned by `level.reserve_combat_cover`. Returns a server object or nil. A failed factory call after pinning frees both vertices. Ordinary release cannot remove a pinned reservation.

`alife():combat_cover_active(token, id)`, `alife():enter_combat_cover(token, npc, obj, aim, selector)` — check server identity and request entry for the owner using an online cover, target vector and selector callback. Both return booleans. Entry acceptance does not confirm arrival.

`alife():retire_combat_cover(token, npc, force)` — request exit first, then retry until true. A living occupant can delay removal for 8 seconds. `force` skips this wait. Server unregister releases the vertices. Tokens are local to the session.

## Combat position reservations

Reservations belong to the current level. Supply level graph vertex IDs and a numeric NPC ID from 0 to 65534. A numeric token identifies one acquisition. Zero indicates failure. Never persist tokens in saves.

| Method | Result |
|---|---|
| `level.combat_order_free(vid, owner)` | True for a valid vertex with no live order held by another owner. Check cover occupancy separately. |
| `level.combat_cover_reserved(vid, except)` | True for a reserved seat or step. Pass 0 to check all covers or your own cover token to exclude it. |
| `level.reserve_combat_position(vid, owner, ttl)` | New order token or 0. Duration is 1 to 10000 ms on the `time_global()` clock. Even the owner cannot acquire an occupied vertex twice. |
| `level.renew_combat_position(vid, token, ttl)` | Extends a live order from the current time. Returns a boolean. |
| `level.reserve_combat_cover(seat, step, owner, order)` | Claims both vertices or neither. Returns a cover token or 0. Repeat seat if there is no step. Supply your order token to allow overlap with your order, otherwise 0. |
| `level.release_combat_position(vid, token)` | Releases the specified reservation. Supply the seat to release both seat and step. Returns false on a token or vertex mismatch. |

Availability checks do not guarantee acquisition. Always inspect the returned token. Cover reservations survive order expiry. Release them on creation failure, confirmed object removal and addon unload. Reservations do not validate navigation, other game objects or poses. Check method availability on older builds.

## Combat positions

`level.combat_positions(npc, pos, anchor, target, aim, limits, guided)` returns ordered candidates for a stalker on the current level. Supply world vectors for the fighter, teammate, enemy and aim point. Use the last permitted sighting. The call does not move the NPC or reserve vertices.

Set distances in metres in `limits`. A rifle example follows.

```lua
local limits = {radius=7, step=5, spacing2=9, floor_delta=1.6, close=10, range=90, weapon=65}
local rows = level.combat_positions(npc, pos, anchor, target, aim, limits, true)
```

Use a `radius` of 2 to 12, flank `step` of 2 to radius, squared spacing `spacing2` of 1 to step squared in m² and a height limit `floor_delta` of 0.3 to 2. Set minimum range `close` to 5–25, overall `range` from close to 150 and `weapon` between those two bounds inclusive.

With `guided=true` the query scans obstacles and projects up to eight vertices. The result includes ray count `rays` and the nearest hit distance `nearest` when available. With `false` it checks regular cover followed by both flanks. Invalid search parameters or an unavailable graph leave `rows.valid` unset. An empty list with `valid=true` indicates no new vertices.

Iterate with `ipairs`. Each entry includes vertex `vid`, position `p` and source `kind` (`obstacle`, `cover`, `flank`). Optional `reject` gives the SmartCover geometry rejection reason (`reject_radius`, `reject_floor`, `reject_spacing`, `reject_range`). With `false`, the separate `ordinary` flag indicates regular movement suitability. Check accessibility, reservations, approach safety, pose and firing lane separately. Check function availability on older builds.

## Scanning for cover obstacles

`level.scan_cover_obstacles(origin, aim, radius)` checks 11 directions within ±112.5° of the target bearing. Pass two world-space vectors and a radius in metres greater than zero and at most 12. Rays extend one metre past the radius. Each direction is checked at 1.5 m and, on a miss, at 0.82 m. Static geometry follows the rules of `level.ray_pick_cover`.

The result table contains the ray count in `rays`. Entries 1 and 2, when present, contain `p` (a vector at the origin's elevation) and `d` (distance in metres). The nearest hit must be at least 0.35 m away and the second at least one metre from the first. Both can belong to the same wall. Check navigation and line of fire separately. An invalid radius, missing level or zero horizontal direction returns a table with `rays = 0`. Check for the function on older builds.

## Temporary smart covers

`alife():create_temporary_smart_cover(section, level_vertex_id, profile, yaw)` places a smart cover at a free vertex on the current level and enables all its loopholes. Pass a finite angle in **radians** for `yaw`. The call returns the server object or `nil` if validation fails, the vertex already has a smart cover, or the server lacks free IDs.

- `section` names an LTX section (1–200 bytes) with `class = SMRT_C_S`, `temporary = true`, `is_combat_cover = false`, `enter_min_enemy_distance` and `exit_min_enemy_distance`.
- `profile` is a trusted key in `smart_covers.descriptions` (1–128 characters from `[A-Za-z0-9_]`). Use a tested definition. The engine checks for a `transitions` table and 1–255 entries in `loopholes` with string IDs (`id`, 1–128 bytes). It does not validate the full animation graph.

**When to assign the cover.** Creation requires a loaded level and an actor in ALife. The engine brings the cover online immediately after registration, but the client object appears asynchronously. Record `cover.id` and `cover:name()` at creation. On subsequent updates, wait for `level.object_by_id(cover.id)` to return an object. Before assigning the cover, check that the object's `name()` matches the recorded name because IDs can be reused.

**Saves.** `temporary = true` excludes the object from saves. Recreate it after loading if needed. The default is `false` except for `gw_tactical_smart_cover`, where it is `true`. The creation method requires the flag even for that section.

**Animation.** In the LTX section named after the **profile**, set the optional `attack_offset = X, Z, yaw` to the local displacement in metres and rotation in **degrees** at the end of the entry clip. The offset applies to clips containing `_attack_` except `_attack_in_`. Without this key, only `gw_tactical_tree_left` and `gw_tactical_tree_right` use built-in offsets.

**Removal.** Clear the destinations and reservations your addon assigned. Call `alife():release(cover, true)` once for your own server object and discard the reference. Online removal is asynchronous. Wait for unregistration before reusing the vertex. During `server_object_on_register` and `server_object_on_unregister` the engine refuses creation and removal and logs an error. Defer both to a later update.

`best_cover`, `safe_cover`, `find_best_cover` and `get_dest_smart_cover` return a snapshot of the `cover_point` when successful. `position()` also returns a copy. Query again to check the current state.

## Engine: model preview, ray, wheel, online radius

These are engine functions and keys made for the "Base Building" addon, but they are general: any addon can use them. They are not `addons.*`. They are engine exports (`level.*`, `rq_result`, event bus events, section keys). Old functions and fields did not change. On an engine without these changes, the functions do not exist (`level.preview_model_show == nil`), the ray fields are `nil`, the events never arrive, and the section keys are not read. Check that a function exists before you call it.

| What | Kind | Details |
|---|---|---|
| `level_input_on_mouse_wheel(y, x)` | event bus event with a result | [below](#mouse-wheel-level_input_on_mouse_wheel) |
| `actor_on_frame(dt_ms)` | event bus event, every frame | [below](#every-frame-actor_on_frame) |
| `rq_result.normal`, `.material`, `.material_id` | ray result fields | [below](#ray-surface-rq_result) |
| `level.preview_model_show(visual, pos, hpb[, id])` | `bool` | [below](#model-preview-without-an-object-levelpreview_model_) |
| `level.preview_model_set_transform(pos, hpb[, id])` | `bool` | same place |
| `level.preview_model_hide([id])`, `level.preview_model_hide_all()` | `bool` / nothing | same place |
| `level.preview_model_set_color(r, g, b, a[, id])` | `bool` | same place |
| `level.preview_model_shown([id])` | `bool` | same place |
| `level.model_bounds(visual, box)`, `level.get_bounding_volume()` | `bool` / `Fbox` | [below](#bounds-levelmodel_bounds-and-levelget_bounding_volume) |
| `level.ui_preview_supported()`, `ui_preview_thumb(visual, yaw, pitch, size)` | `bool` / string | [below](#model-picture-in-a-window-levelui_preview_) |
| `level.ui_preview_live_set(slot, visual, yaw, pitch, size)`, `ui_preview_live_ready(slot)`, `ui_preview_live_texture(slot)`, `ui_preview_live_clear(slot)` | nothing / `bool` / string / nothing | same place |
| `level.ui_preview_framing(pan_x, pan_y, pan_z, distance_offset, frame_aspect)`, `level.ui_preview_fit(fit)` | nothing | same place |
| `game.world2ui(pos[, hud[, allow_offscreen]])` | `vector2` (UI 1024×768) | [below](#world-point-on-screen-gameworld2ui) |
| `level.draw_line`, `draw_circle`, `draw_polyline`, `draw_box`, `draw_sphere`, `draw_arrow` | `bool` | [below](#shapes-in-the-world-leveldraw_) |
| `level.draw_remove(id)`, `draw_remove_prefix(prefix)`, `draw_clear()`, `draw_count()` | `bool` / number / nothing / number | same place |
| `level.ui_anchor(wnd, pos[, dx, dy])`, `ui_anchor_remove(wnd)`, `ui_anchor_clear()` | `bool` / `bool` / nothing | [below](#window-above-a-world-point-levelui_anchor) |
| `alife_switch_distance` | object section key | [below](#own-online-radius-alife_switch_distance) |
| `tip_text` on a physics object and a lamp | section key | [below](#physics-object-hint-from-a-section-tip_text) |
| `static_collision` on a physics object | section key | [below](#immovable-physics-object-as-level-geometry-static_collision) |
| `static_collision`, `npc_collision`, `is_ai_obstacle` on an inventory box | section keys | [below](#inventory-box-collision-static_collision) |
| `npc_collision` on a physics object | section key | [below](#npcs-pass-through-a-physics-object-npc_collision) |
| `CUIDialogWnd:AllowMovement(bool)`, `IsMovementAllowed()` | nothing / `bool` | [below](#cursor-over-the-game-without-pause-allowmovement) |
| `CUIDialogWnd:SetWorkInPause(bool)` | nothing | [Dialog input while paused](#dialog-input-while-paused-setworkinpause) |
| `level.weather_lock(name, forced[, owner])`, `weather_unlock([owner])`, `weather_locked()`, `weather_lock_owner()` | `bool` / `bool` / string or `nil` / string or `nil` | [below](#weather-the-levelweather_lock-lock-and-the-weather_on_changed-event) |
| `weather_on_changed(weather, previous, fx, cycle)` | event bus event | same place |
| `surge_on_before_start(kind, manual)` | event bus event with a result | [below](#cancel-a-surge-and-a-psi-storm-surge_on_before_start) |
| `level.objects_in_radius(pos, radius[, clsid[, with_inventory]])` | table of objects | [below](#objects-in-a-radius-levelobjects_in_radius) |
| `level.patrol_paths_load(text[, replace])`, `level.patrol_path_remove(name)`, `level.patrol_path_is_runtime(name)` | number and array of names / `bool` / `bool` | [below](#patrol-paths-from-ltx-levelpatrol_paths_load-patrol_path_remove-patrol_path_is_runtime) |
| `obj:get_luminocity()`, `npc:not_yet_visible_objects()`, `npc:visibility_threshold()` | number / iterator / number | [below](#actor-luminosity-and-visibility) |

### Mouse wheel: level_input_on_mouse_wheel

The event bus event arrives on every wheel click on a level. It arrives only if there is an actor, the game is not paused, and an open window (inventory, PDA, dialog) did not take the wheel. Arguments: `y` is the vertical scroll (above zero is up, below zero is down). `x` is the horizontal scroll (usually `0`). The third argument of a Lua subscriber is a table of flags. `flags.ret = true` absorbs the wheel, so the actor does not get it (the weapon does not switch, the HUD FOV does not change). The actor callback `callback.mouse_wheel` arrives earlier and cannot absorb the wheel. A plugin gets the same event (group `input`), and the result is `event->result`. For the schema, see "[Event list](../../plugins/api/events_list/)".

```lua
-- Rotate the ghost with the wheel in placement mode: while the mode is on, the wheel rotates
-- the object instead of switching weapons
local building = false                 -- placement mode (turned on by the addon's bind)
local yaw = 0                          -- current ghost heading, rad

local function on_mouse_wheel(y, x, flags)
  if not building then
    return                             -- outside the mode the wheel works as usual
  end
  yaw = yaw + (y > 0 and 1 or -1) * math.pi / 12   -- 15 degrees per click
  flags.ret = true                     -- absorb: the actor will not see the wheel
end

function on_game_start()
  -- the event is declared by the base game (axr_main.script, intercepts), you do not need to declare it
  RegisterScriptCallback("level_input_on_mouse_wheel", on_mouse_wheel)
end
```

### Every frame: actor_on_frame

The event bus event arrives **every frame** when the game is not paused and the actor is alive. It does not arrive in pause or in the main menu. With the inventory or PDA window open, the game is not paused, so the event keeps coming. The argument is the frame delta in ms (integer). The first event comes after `actor_on_first_update`. In a frame where `actor_on_update` arrived, it comes after that event. With no subscribers, the bus does only one check.

Why use it if you have `actor_on_update`: that event (and `_fast` / `_slow`) does **not arrive every frame**. The actor binder, like NPC binders, is limited by the console command `npc_perf_binder_near_interval_ms` (180 ms by default plus up to 120 ms of jitter, about 5 times per second). A ghost or a marker that you move from there follows the crosshair in jerks.

The camera is the one of this frame. The event is sent after `FrameMove` and `OnCameraUpdated` (`device().cam_pos`, `cam_dir`, and the matrices are already recalculated). So everything the handler sets (`level.preview_model_set_transform`, `level.draw_*`) is drawn in the same frame with the same camera. The built-in `level_on_frame` also comes every frame, but on the game logic thread (in an overlap frame, in parallel with the 3D render). For anything that must follow the camera, use `actor_on_frame`.

**The handler is called 60–150 times per second.** Keep in it only what must follow the camera: a couple of rays, moving the ghost, repositioning shapes. Throttle checks, searches over object lists, string building, and many rays. Use your own timer or the third argument `RegisterScriptCallback(name, fn, throttle_ms)`. On an old engine the event does not exist and a subscription gets nothing. Check for it through `event_bus.list()` and fall back to `actor_on_update`:

```lua
-- Ghost under the crosshair: position every frame, place check every 100 ms.
-- Without actor_on_frame (old engine) everything runs on actor_on_update, in jerks.
local event = nil                      -- what we are subscribed to
local check_next = 0                   -- time_global of the next place check
local point = {x = 0, y = 0, z = 0, ok = false}

-- Whether the engine sends the event (the engine field in event_bus.list()); on an old engine - false
local function engine_sends(name)
  for _, e in ipairs(event_bus.list and event_bus.list() or {}) do
    if e.name == name then
      return e.engine == true
    end
  end
  return false
end

local function on_tick()
  local dev = device()                 -- cheap, every frame: one ray from this frame's camera
  local res = rq_result()
  if level.ray_pick(dev.cam_pos, dev.cam_dir, 6, rq_target.rqtStatic, res, db.actor) then
    local p, d = dev.cam_pos, dev.cam_dir
    point.x, point.y, point.z = p.x + d.x * res.range, p.y + d.y * res.range, p.z + d.z * res.range
  end
  local now = time_global()
  if event ~= "actor_on_frame" or now >= check_next then   -- expensive (AI map): not every frame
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

- The base game declares the event (`axr_main.script`, `intercepts`, schema `I`), so you do not need to declare it. Sending it from Lua is discarded: the only source is the engine.
- A plugin can use it like any event bus event: `event_subscribe` by name, and the argument is `GWP_T_INT`. For the schema, see "[Event list](../../plugins/api/events_list/)".
- A working example is `gwd_base_building_mode.script` and `gwd_base_building_smarts_mode.script`, function `on_frame`. The point under the crosshair, the ghost, and the new smart terrain ring run every frame. The place checks, HUD, and panel run once per `check_ms`. The event is chosen by `gwd_base_building_probe.frame_event()`.

### Ray surface: rq_result

`level.ray_pick(...)` and `ray_pick:query()` fill three new fields in `rq_result`:

| Field | Type | Meaning |
|---|---|---|
| `normal` | `vector` | Surface normal at the hit point, unit length. For static geometry, it is the triangle normal turned toward the ray origin (a ray from below into the floor gives a normal pointing down). For a skeleton object, it is the shape normal of the bone that was hit (for a box, the face; for a cylinder, the cap or the side; for a sphere, from the center). If the shape gave no normal, it is from the bone center to the hit point. Otherwise it is `-dir` (against the ray) |
| `material` | `string` | Name of the game material (`gamemtl.xr`), for example `materials\\earth`, `materials\\water`. `""` means unknown |
| `material_id` | `number` | Index of the same material. `-1` means unknown. The number is stable within a session, but not between builds of `gamemtl.xr`: compare and store the name |

The material of static geometry is the material of the triangle. The material of a skeleton object is the material of the bone. The old fields (`object`, `range`, `element`) did not change, with one exception. If you use one `rq_result` for several rays and a new ray hits static geometry, `object` is now `nil` and no longer keeps the value from the previous hit. A new `rq_result()` that no ray has filled yet gives `normal = (0, 0, 0)` and `material_id = -1`.

```lua
-- Placement point and surface check with one ray from the camera
local res = rq_result()
local from, dir = device().cam_pos, device().cam_dir
if level.ray_pick(from, dir, 6, rq_target.rqtBoth, res, db.actor) then
  local point = vector():set(from):mad(dir, res.range)   -- hit point
  local up = res.normal.y                                 -- 1 - flat floor, 0 - wall
  local slope = math.deg(math.acos(math.min(1, math.max(-1, up))))  -- slope angle, degrees
  -- do not place on water or at too steep an angle
  local ok = res.material ~= "materials\\water" and slope <= 20
  utils.debug("[addon:my_addon] hit %s, slope %.1f, ok %s", res.material, slope, tostring(ok))
end
```

For a plugin, the same data comes from `level_ray_pick_ex` (the material name is `level_material_name`): "[Level and world](../../plugins/api/level/)".

### Model preview without an object: level.preview_model_*

A "ghost" is a model drawn in the world without a game object. It has no physics and no collision (rays, bullets, and the actor pass through it), no ALife ID, and it is not written to the save. You need it for a preview when placing objects: the player sees the shape and size before placing.

| Function | What it does |
|---|---|
| `level.preview_model_show(visual, pos, hpb[, id])` | Shows the model `visual` (like the `visual` key of a section: `"dynamics\\box\\box_wood_01"`, you can omit `.ogf`) in slot `id` at point `pos`. If the slot is already shown, the model changes. `false` (and a line `! [preview_model] ...` in the log) means: no level, bad `id`, empty or too long name, `pos` / `hpb` are not numbers, or the model file does not exist |
| `level.preview_model_set_transform(pos, hpb[, id])` | Moves the shown ghost of the slot. `false`: no level, bad `id`, the slot is not shown, `pos` / `hpb` are not numbers |
| `level.preview_model_hide([id])` | Removes the ghost of the slot. `false`: the slot was not shown |
| `level.preview_model_hide_all()` | Removes all ghosts |
| `level.preview_model_set_color(r, g, b, a[, id])` | Color of the ghost in the slot: `r`, `g`, `b` are the tint, `a` is the opacity, all `0..1` (clamped). The tint strength is the largest of `r`, `g`, `b`. `1` colors the whole model (details show only through the texture brightness). `0.3` keeps the texture's own colors visible and the color only tints. `0` is the texture alone. A weak tint of the same color is the color multiplied by the strength: `(0.35, 1, 0.45)` → `(0.105, 0.3, 0.135)`. The color is stored in the slot until the next call or level unload (`hide` and `show` of another model do not reset it). You can set it before `show`. Setting the same color again does nothing, so you can call it every frame. The default is light blue `(0.7, 0.85, 1)`, `a = 0.5`. `false`: bad `id` or not a number (the log has `! [preview_model] preview_model_set_color: invalid color`) |
| `level.preview_model_shown([id])` | `true` if the slot is shown (by the last `show` / `hide`) |

- `hpb` is a `vector` of angles in radians: x is heading, y is pitch, z is roll (`XFORM.setHPB(hpb.x, hpb.y, hpb.z)`). **`se_obj.angle` has a different order**: x is pitch, y is heading. An object from `alife():create` with `se_obj.angle = vector():set(p, h, b)` stands the same as a ghost with `hpb = vector():set(h, p, b)`. Heading from the camera is `vector():set(device().cam_dir:getH(), 0, 0)`.
- `id` is a slot `0..7`. Without the argument it is `0`. You can keep several ghosts (for example, an object and its pair).
- The call answers at once, but the change is visible from the end of the frame. The engine applies it on the main thread after the frame (Lua can run in parallel with the render). You can move the ghost every frame.
- The model is drawn as a semi-transparent "ghost": the texture lit "from the camera" (faces turned toward the view are lighter, so the volume is visible under any lighting), blended with the slot color. The edges glow slightly. It is drawn after the scene (like glass), without depth or shadow writes. `r__instancing` does not affect it. The shader is `gw_preview_ghost` of the base game (`gamedata\\shaders\\r3` and `shaders\\gl`, DX11 and OpenGL). Without it the model is opaque, with its own shaders (the log has `! [preview_model] no shader script ...`).
- "Allowed / not allowed" is green and red. The saturated `(0.35, 1, 0.45, 0.5)` and `(1, 0.3, 0.3, 0.5)` recolor the whole model. To keep the texture visible (for a symmetric model, the front and back stay distinguishable), take a weak tint and a higher opacity, as "Base Building" does: `(0.157, 0.3, 0.171, 0.75)` and `(0.3, 0.127, 0.113, 0.75)`. Without `preview_model_set_color` (`level.preview_model_set_color == nil`), use a particle marker or a HUD hint.
- Level unload (level change, save load, exit to the menu) removes all ghosts and resets the slot colors. After loading, show the ghost again.

```lua
-- Ghost of a box at the crosshair point while placement mode is on
local VISUAL = "dynamics\\box\\box_wood_01"

local function update_preview()
  if not level.preview_model_show then
    return                                   -- engine without preview: show a particle marker
  end
  local res = rq_result()
  local from, dir = device().cam_pos, device().cam_dir
  if not level.ray_pick(from, dir, 6, rq_target.rqtStatic, res, db.actor) then
    level.preview_model_hide()               -- nowhere to place - hide
    return
  end
  local pos = vector():set(from):mad(dir, res.range)
  local hpb = vector():set(dir:getH(), 0, 0)     -- heading from the camera; later the object gets se_obj.angle = (0, heading, 0)
  if level.preview_model_shown() then
    level.preview_model_set_transform(pos, hpb)
  elseif not level.preview_model_show(VISUAL, pos, hpb) then
    utils.debug("[addon:my_addon] no model %s", VISUAL)   -- no file: the engine already wrote to the log
  end
end
```

### Bounds: level.model_bounds and level.get_bounding_volume

| Function | What it does |
|---|---|
| `level.model_bounds(visual, box)` | Box of the model `visual` (like the `visual` key of a section, you can omit `.ogf`) in object space, from the OGF header, bind pose. Writes it to `box` (`Fbox()`) and returns `true`. `false` means there is no model file, no box, or the name is too long, and `box` does not change. The file is read once, then cached (until level unload). You need it to check intersections when placing, before the object is created |
| `level.get_bounding_volume()` | `Fbox` of all static geometry of the current level (world coordinates). For example, "the actor fell off the map": `db.actor:position().y < level.get_bounding_volume().min.y - 5` |

```lua
-- Will two future objects intersect: compare their boxes (here without rotation, for brevity)
local function box_of(visual, pos)
  local b = Fbox()
  if not level.model_bounds or not level.model_bounds(visual, b) then
    return nil                       -- old engine or no model: use your own radius
  end
  -- from object space to world: shift by the position (for a rotated object see Fmatrix:setHPB)
  return {min = vector():set(b.min):add(pos), max = vector():set(b.max):add(pos)}
end
```

- The box comes from the model in bind pose, not from the physics shell. For a model with long protruding parts, it is larger than the visible "body". For such models, set the box by hand with your own key (`gwd_base_building` does this: `bb_box`).
- The same engine gives an exact hit normal for a ray that hits an object (`rq_result.normal` is the face of the bone shape, not the direction from its center). The top of a table or a box near the edge no longer looks like a slope. The sign of this engine is `level.model_bounds ~= nil`.

### Model picture in a window: level.ui_preview_*

The model (like the `visual` key of a section, you can omit `.ogf`) is drawn into a texture that a normal `CUIStatic` shows (`InitTexture`). The renderer is the same as for the thumbnails of the "Visuals" tab of the Faction Editor (`PreviewSceneRenderer`: DX11 and OpenGL, not on R1). The model has no lighting, the camera is aimed by the bounds, and the background is transparent. It works both in the menu and on a level. On an old engine, `level.ui_preview_thumb == nil`.

| Function | What it does |
|---|---|
| `level.ui_preview_supported()` | `true` if the renderer can make pictures (R2 / R4 / GL). `false`: show the inventory icon |
| `level.ui_preview_thumb(visual, yaw, pitch, size)` | Thumbnail of the model. `yaw` is the camera rotation around the model, `pitch` is how far the camera is above the model (above zero is from above), in degrees. `size` is the side of the texture in texels (`32..512`, clamped). It returns `""` while the thumbnail waits for the render (the call queues it), then the texture name for `InitTexture`. A finished thumbnail lives until the end of the session (on DX11 also on disk, `appdata\\cached_dyn_textures`: the next launch takes it from there). No more than `npc_preview_scene_budget_per_frame` models are rendered per frame (console, default 1, `1..500`) |
| `level.ui_preview_framing(pan_x, pan_y, pan_z, distance_offset, frame_aspect)` | Framing of the next `ui_preview_thumb` / `ui_preview_live_set` calls: a shift of the camera along its axes (positive y is a higher view, the model lower in the frame), the distance to the model (positive is farther, you see more of the model), and the frame proportions (width / height, `0` and below is a square). The texture is `size × round(size / frame_aspect)` (height `32..512`). A non-square frame without `ui_preview_fit` is stretched along x by `frame_aspect²` times, so turn on `ui_preview_fit` for non-square pictures. It is part of the cache key. The setting is global: after your calls, return `0, 0, 0, 0, 0` (the engine framing: camera at the center of the model box at a distance by its radius) |
| `level.ui_preview_fit(fit)` | "Fit" mode for the next calls. `fit` from `0` to `1` (clamped) is how much of the model, from the top down, fits into the frame together with the width (`1` is the whole model, `0.6` is down to the waist with the head). The top is above the `bip01_head` bone, the bottom is the lowest bone, so models of one skeleton stand the same in the frame. Without `bip01_head`, it uses the model box. The frame proportions (`frame_aspect`) are respected exactly and the model is not stretched. The pan and distance of `ui_preview_framing` are corrections on top, in meters. `0` is the engine framing. It is part of the cache key. The setting is global: after your calls, return `0`. `level.ui_preview_fit == nil` means the engine is old and a non-square frame is distorted there, so use a square one. Count the frame proportions for a picture in a window **on screen**. The 1024×768 window is stretched along the axes separately, and on 16:9 one unit in x is 4/3 times wider: `frame_aspect = (static width / static height) × (device().width / device().height) / (1024 / 768)`. For an example, see the tiles of the "Extended Companions" addon (`gwd_companion_extended_tiles.script`) |
| `level.ui_preview_live_set(slot, visual, yaw, pitch, size)` | A "live" picture in slot `0..3`. The model stays created, and the slot texture is redrawn only when `visual`, `yaw`, `pitch`, or `size` change (in an engine frame, not at once). The same arguments again do nothing, so you can call it every frame. To rotate, change `yaw` |
| `level.ui_preview_live_ready(slot)` | `true` when the slot texture already contains the model. It becomes `false` on a model change and after a device reset (resolution change) until the next render |
| `level.ui_preview_live_texture(slot)` | The texture name of the slot (`$user$gw_live_preview_<slot>`), the same for any model |
| `level.ui_preview_live_clear(slot)` | Frees the model and texture of the slot. Call it when the window closes |

- **One size for everything.** The renderer holds one set of buffers of size `size`. Different sizes in neighboring calls recreate them on every change. Thumbnails and the live picture of one window must have the same size. "Base Building" uses `128`.
- **`InitTexture` only after it is ready.** For a thumbnail, when `ui_preview_thumb` returned a name. For a live slot, when `ui_preview_live_ready` became `true`. After every `ready` transition from `false` to `true`, call `InitTexture` again: after a device reset the slot texture is created anew. Set the texture rectangle explicitly: `Frect():set(0, 0, size, size)` (for a non-square frame, `0, 0, size, height`) and `SetStretchTexture(true)`. `GetTextureRect` right after `InitTexture` returns the rectangle of the static's previous texture.
- **Cost.** A thumbnail is rendered once per model and settings (the model is created and deleted at once, and a `size × size` texture stays in memory). So you do not need to change the `yaw` of a thumbnail: every new angle is a new texture until the end of the session and a new file on disk. A live slot renders the model on every change. The addon rotates it no more than 15 times per second and only while the cursor is shown.
- **No model file.** The engine checks the file before the render queue (like `level.preview_model_show`). `ui_preview_thumb` for such a model always returns `""`, and `ui_preview_live_set` clears the slot (`ui_preview_live_ready` is `false`). The log gets one line per name: `! [preview_model] ui_preview_thumb: no model file '<visual>'`.

```lua
-- A thumbnail in a list row and a rotating picture of the selected model. icon, picture - CUIStatic of the window
local SIZE = 128                     -- one side for thumbnails and the live picture (see above)
local thumbs = {}                    -- [visual] = texture name when ready

-- A square picture in a static: the rectangle of the whole texture, stretched over the static
local function show_texture(st, name)
  st:InitTexture(name)
  st:SetTextureRect(Frect():set(0, 0, SIZE, SIZE))
  st:SetStretchTexture(true)
  st:Show(true)
end

-- List row: the thumbnail if ready, otherwise the inventory icon (call until it returns true,
-- for example once per 100 ms from the window's Update)
local function row_picture(icon, visual)
  if not (level.ui_preview_supported and level.ui_preview_supported()) then
    return true                      -- old engine or R1: the icon stays
  end
  local name = thumbs[visual]
  if not name then
    name = level.ui_preview_thumb(visual, 35, 20, SIZE)   -- "" - still in the render queue
    if name == "" then
      return false
    end
    thumbs[visual] = name
  end
  show_texture(icon, name)
  return true
end

-- Live picture in slot 0: rotates 30 degrees per second while the window is open
local yaw, was_ready = 0, false
local function picture_update(picture, visual, dt_ms)
  yaw = (yaw + 30 * dt_ms / 1000) % 360
  level.ui_preview_live_set(0, visual, yaw, 20, SIZE)  -- render in an engine frame, only on change
  local ready = level.ui_preview_live_ready(0)
  if ready and not was_ready then                       -- ready for the first time or after a device reset
    show_texture(picture, level.ui_preview_live_texture(0))
  end
  was_ready = ready
end

-- The window closes: the model and texture of the slot are no longer needed
local function picture_close()
  level.ui_preview_live_clear(0)
  was_ready = false
end
```

### World point on screen: game.world2ui

`game.world2ui(pos[, hud[, allow_offscreen]])` gives the screen position of the world point `pos` (`vector`), in UI coordinates `1024×768`. These are the same coordinates used for `x`, `y` of windows in XML and for `SetWndPos`. The UI is stretched over the whole screen at any aspect ratio, so the coordinates are the same for 4:3 and 16:9. It returns a `vector2`. `x = y = -9999` means the point is behind the camera or (without `allow_offscreen`) beyond the screen edge.

- `hud = true` is the HUD projection (the FOV of the weapon model: `hud_fov × fov`) instead of the camera one. Use it for points on the model in the hands. The default is `false`.
- `allow_offscreen = true` means a point in front of the camera but beyond the screen edge also gets coordinates (below `0` or above `1024` / `768`). For example, to press an arrow to the edge. Behind the camera it is still `-9999`.
- It is calculated on the CPU from the matrices of the last frame (`Device.mFullTransform`), the same for DX11 and OpenGL. Occlusion by walls is not taken into account (if you need it, use a `level.ray_pick` ray from the camera).
- The call and `-9999` are the same as in `game.world2ui` of Anomaly and IX-Ray, so their scripts work without changes.
- On an old engine, `game.world2ui == nil`: check that it exists. An example with a fallback is in the section "[Window above a world point](#window-above-a-world-point-levelui_anchor)".

> **A label that must stay on a point should use `level.ui_anchor`, not `world2ui` from `actor_on_update`.** `actor_on_update` does not arrive every frame (see [Every frame](#every-frame-actor_on_frame)). The label updates about 5 times per second and jerks when the camera turns. `world2ui` is fine for a one-time calculation (where to show an arrow, whether a point is visible).

A working example is the labels of the "Smart" mode of the `gwd_base_building` addon (`gwd_base_building_smarts_mode.script`, `draw_labels`; the window pool is `gwd_base_building_ui`). On an engine with `level.ui_anchor`, labels are attached to points (`label_world`). Without it, they are placed through `world2ui` (`label`). The texts are rebuilt once per 250 ms, the window text changes only when it changes, and labels beyond the set distance and over the limit are not shown.
### Window above a world point: level.ui_anchor

`level.ui_anchor(wnd, pos[, dx, dy])` attaches a UI window to a world point. Every frame, before the interface is drawn, the engine puts the top-left corner of the window at the screen point `pos` plus `(dx, dy)` in UI coordinates `1024×768`. The camera is the same as for the 3D world and the `level.draw_*` shapes of this frame. So the label does not lag behind the camera turn, however rarely the Lua update arrives. If the point is behind the camera or beyond the screen edge, the window is hidden (`Show(false)`). If it is in the field of view, the window is shown: the engine controls the visibility of an attached window.

| Function | What it does |
|---|---|
| `level.ui_anchor(wnd, pos[, dx, dy])` | Attach the window (or move the attachment point). `dx, dy` is the offset of the window corner from the point. For "bottom center above the point", use `-width/2, -height`. `false`: no level or window, the window has no parent (the log has `! [world_draw] ui_anchor: the window has no parent ...`), a value is not a number, or more than 256 attachments (for the limit, one line in the log until level unload) |
| `level.ui_anchor_remove(wnd)` | Detach (`false` means the window was not attached). The window stays where it was, with its last visibility. Set the visibility yourself |
| `level.ui_anchor_clear()` | Detach all windows |

- The window is a **direct child of a dialog drawn over the HUD** (`get_hud():AddDialogToRender(dlg)`, the window is created with the parent `dlg`). Every frame, the engine checks that the dialog is still drawn and the window is its child. Otherwise the attachment is removed quietly and the window is not touched. Still, detach windows before `RemoveDialogToRender`. Level unload removes all attachments.
- Set the attachment once, and again only when the point changed. You do not need to call it every frame.
- In the second viewport (3D scope) windows do not move: the camera there is the scope's.
- On an old engine, `level.ui_anchor == nil`: place the window yourself through `game.world2ui`.

```lua
-- A label above a world point: attachment (new engine) or world2ui (old engine).
-- label is a CUIStatic created with the hud parent (a window from get_hud():AddDialogToRender), w, h is its size
local pos = vector()

local function place_label(label, w, h, x, y, z)
  if level.ui_anchor then
    -- the engine itself puts the bottom of the label at the center above the point every frame and hides it behind the camera
    level.ui_anchor(label, pos:set(x, y, z), -w / 2, -h)
    return
  end
  if not game.world2ui then
    label:Show(false)                              -- a very old engine: no labels
    return
  end
  local p = game.world2ui(pos:set(x, y, z))        -- fallback: the position at the moment of the call
  label:Show(p.x > -9000)
  label:SetWndPos(p.x - w / 2, p.y - h)
end

local function remove_label(label)
  if level.ui_anchor_remove then
    level.ui_anchor_remove(label)                  -- detach, otherwise the engine will show it again
  end
  label:Show(false)
end
```

### Shapes in the world: level.draw_*

Simple line shapes in the world, for the editing modes of addons (radius ring, points, directions, routes), instead of flickering particles. They are drawn by the engine's debug renderer (`IDebugRender`, shader `editor\\wire`, like the bone points in Player Hud Tuner), but in any build, including Release, on DX11 and OpenGL.

**Shapes persist.** You set a shape once by its `id` (string), and it stays visible until you set it again (the same `id` replaces it), remove it, or the level unloads. You do not need to send it every frame: set it again only when it changed. Start the `id` with the name of your addon (`"my_addon.ring"`). Shapes of all addons lie together, and `draw_remove_prefix("my_addon.")` removes only yours.

| Function | What it draws |
|---|---|
| `level.draw_line(id, a, b, color)` | A segment `a`–`b` |
| `level.draw_circle(id, center, radius, color[, segments])` | A circle in the horizontal plane at the height of `center`. `segments` is 3..128. Without it, it depends on the radius (16..64) |
| `level.draw_polyline(id, points, [closed, ]color)` | A polyline through `points`, an array `{vector, ...}` (2..512 points, in order `1..n`). `closed = true` connects the last point to the first. For a ring on the ground, use points dropped down by a ray |
| `level.draw_box(id, center, half, hpb, color)` | A box: center, half sizes along its axes (`vector`), rotation `hpb` in radians `(heading, pitch, bank)`, as in `level.preview_model_show` |
| `level.draw_sphere(id, center, radius, color)` | A sphere of three circles (one horizontal and two vertical) |
| `level.draw_arrow(id, from, to, color[, head])` | An arrow: a segment and an arrowhead of 4 lines at `to`. `head` is the arrowhead length. Without it, a quarter of the arrow, no more than 0.5 m |
| `level.draw_remove(id)` | Remove a shape. `false` means there was no such shape |
| `level.draw_remove_prefix(prefix)` | Remove all shapes whose `id` starts with `prefix`. Returns how many were removed |
| `level.draw_clear()` | Remove all shapes (of all addons) |
| `level.draw_count()` | How many shapes there are now |

- `color` is `0xAARRGGBB`, conveniently through `GetARGB(255, r, g, b)`. Alpha is ignored: the lines are opaque.
- Lines are 1 pixel wide, with a depth test: walls and ground in front of a shape hide it. A ring at the height of the center will go under the ground on a slope. Put the points on the ground (`draw_polyline`) and raise them by 0.1 m.
- The answer `false` (and a line `! [world_draw] ...` in the log) means: no level, empty `id` or longer than 128 characters, a value is not a number, radius or size is not in `(0, 10000]`, wrong points for `draw_polyline`, or the limit of 1024 shapes (for the limit, one line until level unload).
- They are drawn after the 3D world and before the interface (the UI is over the lines). A shape turns into lines at once when you call it, and the renderer rebuilds batches only after a change.
- On an old engine, `level.draw_line == nil`: keep a fallback (particles).

```lua
-- A radius ring and a center pole for your own mode; the fallback is particles.
-- PREFIX is the start of the id of all shapes of the addon: when leaving the mode we remove only ours
local PREFIX = "my_addon."

local function show_area(x, y, z, r, ok)
  if not level.draw_line then
    return false                                  -- old engine: draw with particles
  end
  local color = ok and GetARGB(255, 90, 255, 120) or GetARGB(255, 255, 70, 70)
  local pts = {}
  for i = 1, 32 do                                -- 32 points of the circle
    local a = (i - 1) * 2 * math.pi / 32
    local px, pz = x + math.cos(a) * r, z + math.sin(a) * r
    pts[i] = vector():set(px, y + 0.1, pz)        -- here you can drop the point to the ground with a ray
  end
  level.draw_polyline(PREFIX .. "ring", pts, true, color)     -- closed ring
  level.draw_line(PREFIX .. "pole", vector():set(x, y, z), vector():set(x, y + 2, z), color)
  return true
end

local function leave_mode()
  if level.draw_remove_prefix then
    level.draw_remove_prefix(PREFIX)              -- shapes of other addons stay
  end
end
```

A working example is the "Smart" mode of the `gwd_base_building` addon (`gwd_base_building_smarts_mode.script`, `draw_shapes`, `sphere_shapes`). It draws rings, cubes, and spheres of work points, direction arrows, patrol lines, and a wireframe of the smart terrain zone sphere (latitude rings `draw_circle` and meridian arcs `draw_polyline` under one `id` prefix, removed through `draw_remove_prefix`). The ring of the selected smart terrain is put on the ground with rays once, not every frame.

### Own online radius: alife_switch_distance

An optional section key of any ALife object: its own radius for switching online and offline (m), instead of the common `[alife] switch_distance` (`configs\\alife.ltx`, 2500 m in GW, which means almost the whole level is online). The hysteresis is the same (`switch_factor`, console `al_switch_factor`): online closer than `d * (1 - switch_factor)`, offline farther than `d * (1 + switch_factor)`, and in between the object stays as it was.

```ini
; Addon decor: online closer than 75 m, offline farther than 225 m (at switch_factor = 0.5)
[my_decor_chair]:physic_object
visual                = dynamics\my_addon\chair_01   ; model
alife_switch_distance = 150                          ; own radius, m; 0, negative, or no key - the common one
```

- An object with its own radius **goes offline even if it is a physics object or a lamp** (the engine otherwise forbids offline for them: `flSwitchOffline` is cleared in the constructor). The decision is made on the fly, so it also works for objects from old saves.
- The value is read from the section when the object is created and on every save load. It is not written to the save (the save format did not change). If you change the key, the new value applies after loading.
- Squads, groups, and time skip stay on the common radius. The key on an NPC in a squad does nothing. An object attached to a parent (an item in an inventory) does not switch by itself.
- The key does not work for objects that never go offline (restrictors, ladders, breakable objects of class `O_BRKBL`, smart covers).
- The radius is more important than the flag: `se_obj:can_switch_offline(false)`, `alife():set_switch_offline(id, false)`, and `alife_set_switch_offline` of a plugin change nothing for an object with the key. Only your own server Lua class whose `can_switch_offline()` method returns `false` keeps it online. You can forbid online the old way: `can_switch_online(false)`.
- The distance to the actor is measured from the position of the server object. For a physics object and a lamp it does not change when they move: in single player the client does not send it to the server, so it is the creation point.
- **Every switch to offline rolls the object back.** Offline destroys the client object, and a physics object and a lamp give their state to the server object only when the game is saved. The next online creates the object anew, and everything that changed after the last save (if there was none, after creation) is lost:
  - position and rotation are as in the last save, and without a save, the creation point (`alife():create`, `all.spawn`): a moved, fallen, or explosion-thrown object returns;
  - the lamp is whole again (health is not passed to the server object); on or off is as in the last save;
  - binder data (`pstor`, everything its `save` writes) is as in the last save.

  If the method `keep_saved_data_anyway()` of the server class returns `false` (the default, including for the addon's own Lua class that does not override it), then on every switch to offline the client data is erased completely, even after a save: the binder `pstor` is empty and the lamp is on. The position from the save stays. For the base game classes `se_item.se_physic` and `se_item.se_lamp`, the method returns `true`.

  The key suits decor that does not change. Keep the state that must survive offline yourself (for example, in the addon's `save_state`) and restore it in the binder's `net_spawn`.
- In Lua, the radius is read-only: `se_obj.switch_distance` (0 is the common radius).

### Physics object hint from a section: tip_text

A physics object (`CPhysicObject`) and a hanging lamp (`CHangingLamp`) read the section key `tip_text` when they go online. It is the localization string id for the "use" hint under the crosshair, as for a bolt and items. The key is read before the binder's `net_spawn` and the spawn events, so they can replace the hint already at spawn. A script can do it later too.

```ini
[my_lamp]:physic_object
visual   = dynamics\light\my_lamp_01
tip_text = st_my_addon_lamp_switch    ; "F - turn on": a string in the addon's text\<language>\
```

### Immovable physics object as level geometry: static_collision

A physics object (`CPhysicObject`: the base class `O_PHYS_S` or the addon's own class with a `CPhysicObject` client) with the key `static_collision = true` stands as part of the level. You can walk and jump on it, and shots, explosions, NPCs, and thrown items do not move it. It is for decor placed by the player (furniture, boxes) that must not move. The key is read when the section loads. With no key or `false`, the object behaves as before.

Why not `fixed_bones`: a fixed bone is still a physics body, and the character controller counts a touch of such a body as a touch of a moving object (a harder contact spring, a "step" at the edge). The actor standing on such an object is pushed off and slides.

When the object goes online, the engine:
- builds static collision (`CPHStaticGeomShell`, as for destructible objects) from the shapes of **all** visible bones of the model (boxes, spheres, cylinders in bind pose), not from one model box. Hidden bones (for example, broken parts from the save) give no shapes. The material is the material of the first bone with a shape;
- fixes **all** elements of the physics shell (including free ones: wheels, joints) and turns off its collisions: the shell stays (the object code and the bones use it), but it collides with nothing and sleeps;
- does not pass the hit impulse to the shell: damage and hit callbacks work as before, but there is no push.

Rays (`level.ray_pick`, bullets, the "use" hint) go through the object's collision shape, as before. If there is no bone with a shape, the log gets the line `! [static_collision] ... no bone with a physics shape` and the object stays an ordinary physics object.

Limitation: the object does not move from a script either (`set_const_force`, impulses; `force_set_position` moves only the shell, not the collision). To move it, recreate the object in the new place.
```ini
[my_bench]:physic_object
visual           = dynamics\my_pack\bench_01
fixed_bones      = link   ; on an engine without static_collision the root is at least fixed
static_collision = true   ; you can walk on the bench, and it cannot be moved
```

### Inventory box collision: static_collision

An inventory box (class `S_INVBOX`, client `CInventoryBox`) has no physics shell: the actor, NPCs, thrown items, and grenades pass through it. For level stashes this is not noticeable, because they stand inside level geometry. But a box that an addon places (a backpack, a safe at the player's base) turns into a "ghost": the model is visible and you can search it (the ray goes through the bone shapes), but you can walk right through it.

The section key `static_collision = true` gives the box the same static collision as a physics object (the section above). When it goes online, the collision is built from the shapes of all visible bones of the model at the box position. `CGameObject::net_Spawn` does not drop such a box onto the AI map plane (`can_validate_position_on_spawn() == false`): it stands where it was created, on a shelf, a table, or another box. You can walk and jump on it, and items lie on it. Search (F), the hint, and `level.ray_pick` work as before: rays go through the collision shape (`CCF_Skeleton`). Without the key or on an old engine, the box has no collision, so you can write the key even in an addon for an old engine.

There are two more keys, as for a physics object:
- `npc_collision = false`: NPC and mutant controllers pass through the box, and the actor collides with it (see [NPCs pass through a physics object](#npcs-pass-through-a-physics-object-npc_collision));
- `is_ai_obstacle`: the box counts as an obstacle for NPC paths and their avoidance (`moving_objects`). The default is `true` if `static_collision = true` and `npc_collision` is not `false`. Otherwise it is `false`, as for boxes before.

Limitations:
- The model needs at least one bone with a shape without the `sfNoPhysics` flag. Otherwise the log gets `! [static_collision] [<section>] visual [<model>]: no bone with a physics shape - the inventory box has no collision`, and the box stays without collision;
- The collision is built once, when going online. To move it, use only `alife():teleport_object` (it sends the box offline, and at the next online the collision is built anew). `force_set_position` moves the model, and the collision stays in the old place;
- Static collisions do not collide with each other, so a box placed inside the collision of another object or of the level "conflicts" with nothing. If a box is placed where the actor stands, the controller pushes the actor out, as from any geometry.

```ini
; Addon stash: a box that the player places at a base
[my_stash]:inventory_box
visual           = dynamics\box\box_wood_01   ; the model bone has a box shape without sfNoPhysics
static_collision = true    ; you cannot walk through the box, you can stand on it (an old engine does not read the key)
;npc_collision   = false   ; if NPCs should pass through the box (by default they hit it and walk around)
```

### NPCs pass through a physics object: npc_collision

A section key of a physics object (`CPhysicObject`): `npc_collision = false`. NPC and mutant controllers pass through the object, and the actor collides with it as before: stands, walks, jumps. It is for low decor underfoot where smart terrain jobs stand: a sleeping bag, a mattress, a deck, a footbridge. Without the key or with `true`, it works as before. The key is read when the section loads. An old engine does not read the key, and the object stays an obstacle.

Why not `static_collision` and not `[collide] ignore_static`: static collision is part of the level, and an NPC hits a mattress about 10 cm high before it reaches the job point. `ignore_static` removes only contacts with level geometry and has no effect on characters.

How it works: the object gets a contact callback that resets the touch if the second body is a character controller (`CPHObject::tpCharacter`), not the actor (doors let NPCs through the same way). The callback is set on the static shell when `static_collision = true`, otherwise on the physics shell. Corpses (ragdoll), thrown items, grenades, and bullets collide with the object as before.

By default, `is_ai_obstacle` follows the key: with `npc_collision = false`, the object does not count as an obstacle for NPC paths and their avoidance (`moving_objects`) unless `is_ai_obstacle` is set explicitly. The line `is_ai_obstacle = false` works on an old engine too, so write it next to `npc_collision = false`.

Limitations:
- An NPC walks at the AI map height (along the ground) and visually sinks into the object by its thickness. On objects lower than 15–25 cm this is almost invisible;
- A job on tall furniture (a bed, a table) is not fixed by this key: the NPC would lie inside the model;
- The AI map is static, and decor does not change it. An NPC built a path through the object before too, and physics stopped it.

```ini
[my_sleeping_mat]:physic_object
visual           = dynamics\equipments\mattress02
fixed_bones      = bone01_(1)
static_collision = true    ; the actor walks on the mattress like on a floor
npc_collision    = false   ; NPCs walk to the sleep point on the mattress
is_ai_obstacle   = false   ; not an obstacle for NPC paths (works without a rebuild too)
```

### Stash outside the AI map: the use_ai_locations flag

This is not a new function but an explanation of the old export `cse_alife_object:use_ai_locations(bool)` (flag `flUsedAI_Locations`, bit 128 of `object_flags`). An addon needs it when it places an inventory box (`S_INVBOX`) on a table, a shelf, or a second floor where there is no AI map. With the flag, when the client goes online it puts the box on the AI map plane (`CGameObject::net_Spawn`), and the box from the table ends up on the floor under the table.

You can change the flag **only for an object that is online**. An offline object lies in the ALife graph registry, which adds and removes it by this flag (`CALifeGraphRegistry::add` / `remove`). If you clear the flag of a registered object, the registry keeps a pointer to a deleted object. `alife():create(...)` without a parent registers the object at once (the `false` argument at the end does not help), so from Lua you cannot clear the flag before registration. Teleport (`alife():teleport_object`) requires the flag (`CALifeGraphRegistry::change`).

The order that `gwd_base_building` follows (a key like `bb_no_ai`, `gwd_base_building_streamer.script`):

```lua
-- se is the server object of the box, sim = alife(). Call it on a tick until the box has changed the flag
if se.online then
  se:use_ai_locations(false)          -- an online object is not in the graph registry: you can change the flag
  sim:set_switch_online(se.id, false) -- the client object is already seated on the AI map: send the box offline
  sim:set_switch_offline(se.id, true) -- once, so that it comes back without the flag
end
-- on the next ticks: when se.online == false, restore the switch flags
-- (set_switch_online(id, true) and set_switch_offline(id, true) - as for a new object);
-- the box goes online already without the flag and stands exactly where it was placed
-- before a teleport: se:use_ai_locations(true) (again only online), after it - repeat the cycle
```

The flag is stored in the save together with the object. Remember on your side that the flag is already cleared. A box saved in the middle of the cycle stays with `set_switch_online(false)` after loading, so restore the switch flags once.

The stash models `meshes\\dynamics\\equipment_cache\\*_case.ogf` (including the default visual of `[inventory_box]`) are **invisible** hitboxes (texture `glow\\glow_ghost` with zero alpha). The base game puts them over stashes built into level geometry. For a visible box, take an ordinary model: `dynamics\\devices\\dev_rukzak\\dev_rukzak`, `dynamics\\box\\box_paper`, `dynamics\\box\\box_metall_01`, and so on. A stash opens with the F key only if the crosshair ray hits the shape of a model bone (the IKDATA section of the `.ogf`). You need at least one bone with a shape (box / sphere / cylinder) without the `sfNoPickable` flag. `equipments\\item_box_01_visual` (the visible twin of `equipment_box_01_case`) has the flag: the stash is visible, but it does not open and the crosshair does not select it. So "Base Building" ships its own copy of the model with the flag cleared (`gwd_base_building\\stash_box`).

### Cursor over the game without pause: AllowMovement

This is how to show a cursor in a running game and give the mouse to your window while a key is held (like Alt in Genshin Impact), using the standard calls:

- `get_hud():AddDialogToRender(wnd)`: the window (`CUIScriptWnd`) is only **drawn** over the HUD. It takes no input, and the camera and shooting work as usual.
- `wnd:ShowDialog(false)`: the window gets input. The cursor is shown, the mouse moves it instead of the camera, and clicks, the wheel, and keys go to the window first. To pause the game, call `device():pause(true)` separately. `level.main_input_receiver()` returns this window (check your own with `mir:WindowName()`). Without `AllowMovement` (below), the actor stands still.
- `wnd:HideDialog()`: the cursor hides and the camera controls again. The window is also removed from drawing: return it with `get_hud():AddDialogToRender(wnd)` and `wnd:Enable(true)`.
- To switch between modes: `ShowDialog` does not touch a window that is already shown (`IsShown()`), so before it call `get_hud():RemoveDialogToRender(wnd)` and `wnd:Show(false)`.
- Key release: `on_key_release` arrives **before** the windows and is visible with a window open. But on Alt + Tab the engine resets the keys without a release (`CLevel::IR_OnDeactivate`), and with the console open the release goes to the console. `on_key_hold` is more reliable: it arrives every frame while the key is held. If it is missing for 2–3 frames in a row, the key was released.
- `ShowDialog` puts the cursor in the center. To return it to its previous place: `GetCursorPosition()` before `HideDialog` and `SetCursorPosition(vector2():set(x, y))` right after `ShowDialog`.
- An input field with focus takes all keys: before `HideDialog`, remove the focus (`edit:CaptureFocus(false)`), otherwise at the next show the keys go to the field.
- Do not hide the window while the left mouse button is held (the player drags a list slider): the release will come without the window, and the slider stays "captured". Watch `MOUSE_1` in `on_key_press` / `on_key_release` / `on_key_hold` and hide the window in the next frame after the release. In the new build, `CUIDialogWnd::Show(false)` (and `HideDialog`) itself resets the mouse capture in the whole window tree, which covers a lost release. On the old one, the slider detaches on the next left click.
- A list with a filter without recreating rows: make rows without a parent and put them into a `CUIScrollView` through `AddWindow(row, false)`. `Clear()` removes them without deleting. But `xml:InitButton(path, nil)` turns on auto-delete for the button even without a parent: call `row:SetAutoDelete(false)` right away, otherwise the first `Clear()` deletes a row that Lua still holds. At the end, give the rows to the scroll (`SetAutoDelete(true)`, `AddWindow(row, true)`).

`wnd:AllowMovement(true)` is a method of `CUIDialogWnd` (and `CUIScriptWnd`). While the window gets input, the keys it did not take (`OnKeyboard` returned `false`) go on to the actor, so the player walks with an open cursor, as in the PDA. `IsMovementAllowed()` is the current value. The default is `false`: windows stop the actor, as before. Call it before `ShowDialog`. On an old engine `wnd.AllowMovement == nil`, so check that it exists (without it the window works, but the actor stands still).

Do not give the actor toggles (crouch / run as a toggle). The engine passes a key that the window did not take to the actor twice (from the window and from the level, as for the PDA), and the toggle cancels itself. Give only "held" actions: `kFWD`, `kBACK`, `kL_STRAFE`, `kR_STRAFE`, `kACCEL`, `kCROUCH`, `kJUMP` (`dik_to_bind(dik)`).

```lua
-- A window on the right, always visible; while Alt is held the cursor is on it and the mouse does not turn the camera.
-- wnd is an instance of a class from CUIScriptWnd for the whole screen (SetWndRect(Frect():set(0, 0, 1024, 768)), otherwise a click outside
-- the window rectangle will not reach the buttons), with SetWindowName("my_panel")
local cursor_on, saved = false, nil

local function cursor_show()
  if cursor_on or level.main_input_receiver() then   -- another window is open - no cursor needed
    return
  end
  if wnd.AllowMovement then
    wnd:AllowMovement(true)                           -- new engine: the player walks with the cursor
  end
  get_hud():RemoveDialogToRender(wnd)                 -- it was only drawn - now it will receive input
  wnd:Show(false)                                     -- ShowDialog does not touch an already shown window
  wnd:Enable(true)
  wnd:ShowDialog(false)                               -- false: do not hide the HUD indicators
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
  my_edit:CaptureFocus(false)                         -- the field does not hold focus until the next show
  wnd:HideDialog()                                    -- also removes it from drawing
  get_hud():AddDialogToRender(wnd)                    -- we only draw it again
  wnd:Enable(true)                                    -- RemoveDialogToRender turned the window off
  cursor_on = false
end

-- keys: pressed / released; on_key_hold - every frame while held
local hold_seen, misses = false, 0
RegisterScriptCallback("on_key_press", function(dik) if dik == DIK_keys.DIK_LMENU then cursor_show() end end)
RegisterScriptCallback("on_key_release", function(dik) if dik == DIK_keys.DIK_LMENU then cursor_hide() end end)
RegisterScriptCallback("on_key_hold", function(dik) if dik == DIK_keys.DIK_LMENU then hold_seen = true end end)
RegisterScriptCallback("actor_on_update", function()
  if cursor_on then                                   -- the release was lost (Alt + Tab, console)
    misses = hold_seen and 0 or misses + 1
    hold_seen = false
    if misses >= 3 then
      cursor_hide()
    end
  end
end)
```

A ready-made wrapper for this example (key hold, lost release, text input, lists with search) is the service `addons.mode_panel()`, section "[Mode panel](#mode-panel-addonsmode_panel)". Working examples are the mode panels of the `gwd_base_building` addon and the level layout editor `gwd_level_editor`. If your mode ends when any window is open (`level.main_input_receiver()`), skip your own: `mir:WindowName() == "my_panel"` (for the service panels, `P.owns(mir)`).

### Dialog input while paused (SetWorkInPause)

`wnd:SetWorkInPause(true)` lets a `CUIDialogWnd` or `CUIScriptWnd` receive input while the game is paused. The flag is off by default. On older builds, `wnd.SetWorkInPause == nil`. Check that the method exists before calling `device():pause(true)`.

The [debug spawner](#debug-spawner) enables the flag before pausing. It checks `device():is_paused()`. If the game is running, it calls `device():pause(true)` separately and records that it paused the game. When you close the window or clear the checkbox, it calls `device():pause(false)` only if it paused the game itself. Use `time_global_async()` for UI delays because this clock keeps running during pause.

### Weather: the level.weather_lock lock and the weather_on_changed event

The mod's weather is chosen by `level_weathers.script` on every change of the game hour and on load. Everything an addon set through `level.set_weather` holds only until that moment. The lock tells the weather script: "instead of your own choice, set this cycle". There is one lock for everyone. Lua addons and plugins (`weather_lock` of the Plugin API) share it, and a second owner gets a refusal.

| Function | What it does |
|---|---|
| `level.weather_lock(name, forced[, owner])` | Sets the cycle `name` (a file in `environment\\weathers`) at once, like `level.set_weather(name, forced)`, and locks it. `owner` is the owner name (the default is `"lua"`; set the id of your addon). `false` and a line `! [weather] level.weather_lock('<name>'): ...` in the log mean: the lock belongs to another owner, there is no such cycle, or there is no level or name. The same owner can re-lock to another cycle |
| `level.weather_unlock([owner])` | Removes your own lock. `false` means there is no lock or it belongs to someone else. The weather stays until `level_weathers` chooses the next one (a change of hour) |
| `level.weather_locked()` | The locked cycle or `nil` |
| `level.weather_lock_owner()` | The lock owner (`"plugin:<id>"` for a plugin) or `nil` |

The lock survives a level change (the new level at once sets the locked cycle), but it is not saved: a new game and a save load remove it, so lock again in `actor_on_first_update`. While an effect plays (a surge, a psi storm), the cycle is applied after it. The engine removes a plugin's lock when the plugin stops. The lock of a Lua addon does not remove itself, so remove it in `on_unload`.

The event `weather_on_changed(weather, previous, fx, cycle)` is sent by the engine when the weather or an effect changes. `weather` is what `level.get_weather()` returns (the effect name while it plays), `previous` is the previous one (`nil` is the first weather of the level), `fx` tells whether an effect plays, and `cycle` is the cycle under the effect. Setting the same cycle again gives no event. The change arrives in the next frame.

```lua
-- Example: the "Seasons" addon holds the winter cycle while the player has the option on, and logs weather changes.
-- scripts\my_seasons.script

local OWNER = "my_seasons"     -- lock owner: the addon id, so that another addon does not remove our lock
local WINTER = "af3_dark_snow" -- a cycle from environment\weathers (the addon's own file or the base game's)

local function apply()
  if not level.weather_lock then
    return -- the engine is older than the change: no function, work without the lock
  end
  if addons.options.get("my_seasons", "winter") then
    -- forced = true: switch at once, not with a smooth transition
    if not level.weather_lock(WINTER, true, OWNER) then
      utils.debug("[addon:my_seasons] weather locked by %s", tostring(level.weather_lock_owner()))
    end
  else
    level.weather_unlock(OWNER) -- remove our own; the function does not touch another owner's lock
  end
end

-- weather_on_changed: a cycle change, the start and end of a surge. The event is rare - the handler can be anything.
local function on_weather_changed(weather, previous, fx, cycle)
  utils.debug("[addon:my_seasons] weather %s -> %s (fx %s, cycle %s)",
    tostring(previous), weather, tostring(fx), tostring(cycle))
end

function on_game_start()
  -- the lock is not saved: set it on every load and new game
  RegisterScriptCallback("actor_on_first_update", apply)
  RegisterScriptCallback("weather_on_changed", on_weather_changed)
end
```

### Cancel a surge and a psi storm: surge_on_before_start

`surge_on_before_start(kind, manual, flags)` is sent by `surge_manager.script` right before a surge (`kind = "surge"`) or a psi storm (`"psi_storm"`) starts with a show, after all the "without a show" checks (turned off in settings, a level without surges, the actor slept through it). `manual` is `true` if a script started it (`surge_manager.start_surge`) and not the clock. `flags.ret_value = false` cancels it. The event passes as a skipped one: `surge_on_end(kind, true)` arrives, artefacts are refreshed, the next one is scheduled as usual, and there is no "the surge passed while you slept" hint. A plugin cancels with the same result field (`event->result`, `BOOL false`).

```lua
-- Example: while the addon's escort is running, clock-based surges do not start (skipping them counts as usual).
local function on_before_surge(kind, manual, flags)
  -- manual: a surge started by a script (story, debug) - do not touch
  if kind == "surge" and not manual and has_alife_info("my_addon_escort_active") then
    flags.ret_value = false
  end
end

function on_game_start()
  RegisterScriptCallback("surge_on_before_start", on_before_surge)
end
```

To start or end a surge from an addon, use `addons.surge` (wrappers over `surge_manager` / `psi_storm_manager`; `kind` is `"surge"` by default or `"psi_storm"`):

| Function | What it does |
|---|---|
| `addons.surge.start(kind)` | Start it now, as a script start (`manual = true` in `surge_on_before_start`). The manager checks are the same: if it is turned off in settings or the level has no surges, it passes as a skipped one. `true` means the event started. `false` means a surge or psi storm is already running, or the start did not happen |
| `addons.surge.stop(kind)` | End the one running now, like the end of the waves: in a surge, everyone not in cover dies (like `surge_manager.stop_surge`). `false` means nothing was running |
| `addons.surge.is_started(kind)` | Whether it is running now |

```lua
-- Example: an addon quest calls a surge in the finale (if the player did not turn surges off in settings).
if not addons.surge.is_started() and addons.surge.start("surge") then
  news_manager.send_tip(db.actor, "st_my_addon_surge_begins", nil, "recent_surge") -- string id in text\rus and text\eng
end
```

### Objects in a radius: level.objects_in_radius

`level.objects_in_radius(pos, radius[, clsid[, with_inventory]])` returns a table `{1..n}` of online objects whose point (`obj:position()`) is no farther than `radius` from `pos`, nearest first. `clsid` is a value of the `clsid` table (like `obj:clsid()`), `-1` is any class. `with_inventory = true` adds items in inventories (their point is the owner's point). By default they are not included. This is faster than a loop over 65535 ids (`level.object_by_id`), but it is still a pass over all online objects, so do not call it every frame.

```lua
-- Example: "night mutants" - how many living blind dogs are near the actor before releasing a new pack.
local function dogs_near_actor(radius)
  local count = 0
  -- clsid.dog_s is the blind dog class; -1 instead of it means all classes
  for _, obj in ipairs(level.objects_in_radius(db.actor:position(), radius, clsid.dog_s)) do
    if obj:alive() then
      count = count + 1
    end
  end
  return count
end
```

To pass `with_inventory` without a class filter, give `-1`: `level.objects_in_radius(pos, 10, -1, true)` (the engine does not accept `nil` in place of the number).

### Patrol paths from ltx: level.patrol_paths_load, patrol_path_remove, patrol_path_is_runtime

Patrol paths (those that NPCs take in `path_walk` logic and that Lua reads through `patrol(name)`) are usually baked into the level spawn. These functions add and remove paths from ltx text without rebuilding the spawn (`xrGame/level_script.cpp`, the parser is `xrAICore/AISpaceBase.cpp`). On an old engine the functions do not exist (`level.patrol_paths_load == nil`), so check that they exist before you call them.

| Function | What it does and what it returns |
|---|---|
| `level.patrol_paths_load(text[, replace])` | Reads all sections `[patrol@<level>@<name>]` from the ltx text `text` and adds them as **runtime paths**. Returns `count, names`: the number of added or replaced paths and an array of their names as the engine knows them (`0, {}` for empty text or a non-string). `replace` (default `true`): a runtime path with the same name is replaced. With `false` it is not replaced. A spawn path and a path from `[gw_patrol_files]` are never touched. Such a name is skipped, and the log has `! [GW] patrol path [<name>] of level.patrol_paths_load: the name is taken by a path of the spawn - skipped` (or `... by a path of [gw_patrol_files] ...`) |
| `level.patrol_path_remove(name)` | Removes a runtime path. `true` means it was removed. `false` means there is no such path, or it is a spawn path or a path from `[gw_patrol_files]` (these cannot be removed, and the log gives the reason). A removed path does not free memory (the engine keeps it until the next game load; more than 256 of these give one warning `~ [GW] patrol paths: N removed / replaced ...`), so do not create or delete paths every frame |
| `level.patrol_path_is_runtime(name)` | `true` if the path was added from ltx text (it can be replaced and removed). `false` means a spawn path, a path from `[gw_patrol_files]`, or no path |

**Text check.** Before parsing, the engine checks the text. An unclosed `[`, a section declared twice, or a parent in `[sec]:parent` not declared above gives the result `0, {}` and `! [GW] level.patrol_paths_load: line N: ...`, and nothing is loaded. `#include` lines are not supported: they are skipped with a log entry. If there is no game graph yet, the log gets `! [GW] patrol paths of ...: no game graph yet - not loaded`.

**Path name.** The ltx parser lowercases section names: the engine knows the path from `[patrol@l01_escape@My_Guard]` as `my_guard`. To keep the case, set the key `name = My_Guard` in the section. The most reliable way is to take names from the second result of `patrol_paths_load`.

**A removed or shortened path that logic still refers to** does not crash the game. `patrol(name)` for a missing path returns default values (`count` is 0, `level_vertex_id` is `u32(-1)`, `game_vertex_id` is 65535, `name` is `""`, `terminal` is `true`) and writes `! [GW] patrol("<name>"): ...`. A smart terrain job takes the first point of the path or a level vertex, and a monster or helicopter patrol ends. This is protection from an error, not a way to work: do not remove or shorten a path while logic refers to it (`path_walk`, smart terrain jobs).

Runtime paths live until the engine rebuilds the path storage (a save load, a new game). After loading, add them again. If you need the paths right when the spawn loads, before NPCs go online, put the file in `[gw_patrol_files]` (see "[Level layout](#level-layout-addonslayout_)"). NPCs that already took a path do not reread a replacement.

Section format (as in `way_*.ltx`, but simpler):

| Key | Meaning |
|---|---|
| `[patrol@<level>@<name>]` | Section name: the level and the path name (the last `@` separates the name). The level must be in the game graph, otherwise the path is skipped |
| `points` | A list of point ids separated by commas, in path order: `p0, p1, p2` |
| `<id>:position` | Required: `x, y, z` of the point. If missing, the whole section is skipped |
| `<id>:name` | The point name (in logic, `wp00`, `wp01`...). The default is the point id |
| `<id>:flags` | The point flags, a number. The default is `0` |
| `<id>:level_vertex_id` | AI map vertex, a hint. On the current level the engine finds it by position. For a point on another level it counts only together with an explicit correct `game_vertex_id`, otherwise the vertex of the nearest game vertex is used |
| `<id>:game_vertex_id` | Game graph vertex. If not set or foreign, the nearest one on the level is used |
| `<id>:links` | Where you can go from the point: `p1(1), p2(0.5)` (id and probability, `1` by default). If no point has `links`, the path goes as a chain in the order of `points` |

```lua
-- Example: add a patrol in a running game and check it.
local TEXT = [[
[patrol@l01_escape@my_mode_guard]
; three points; none has links - the path goes as a chain p0 -> p1 -> p2
points = p0, p1, p2
p0:name = wp00
p0:position = -216.4, -19.9, -164.1
p1:name = wp01
p1:position = -210.0, -19.9, -160.0
p2:name = wp02
p2:position = -205.5, -19.9, -158.2
]]

if level.patrol_paths_load then                        -- an old engine has no such function
  local n, names = level.patrol_paths_load(TEXT)       -- paths added: 1, names = {"my_mode_guard"}
  -- The engine knows the path; it is a runtime path, it can be replaced and removed.
  -- In the log: "[my_addon] patrol: added 1, exists true, runtime true"
  utils.debug("[my_addon] patrol: added %d, exists %s, runtime %s", n,
    tostring(level.patrol_path_exists("my_mode_guard")),
    tostring(level.patrol_path_is_runtime("my_mode_guard")))
  -- Remove it (for example, in the addon's on_unload): true, because the path is runtime
  level.patrol_path_remove("my_mode_guard")
end
```

### Flashlight in the left hand: class D_FLALIT and the detector slot

The device class `CFlashlight` (`xrGame/Flashlight.*`) is a detector slot device that shines from the left hand (the chemlights of the `gwd_glowsticks` addon, a hand flashlight). It inherits from the detector: show, hide, aiming, animations, and sounds (`snd_draw`, `snd_holster`) are as for a detector, but there is no artefact search and no UI. The light burns while the device is shown and its condition is above `power_critical`. The light point is `fire_bone` / `fire_point` of the HUD section. The engine does not track charge consumption: the addon decreases the condition itself (`set_condition`).

The addon registers the class in `on_register_classes`:

```lua
addons.register_class({client = "CFlashlight", server = "se_item.se_detector", clsid = "D_FLALIT", script_clsid = "my_light_s"})
```

Keys of the item section: `light_section` (default `torch_definition`), `power_critical` (0). Keys of the light section: `type` (1 is a point light, 2 is a spotlight), `color` / `color_r2` (R,G,B,A), `range` / `range_r2`, `shadow`, `hud_mode`, `spot_angle`, `spot_texture`, `color_animator`, `volumetric` (+ `volumetric_quality` / `_intensity` / `_distance`), `omni_color` / `omni_color_r2`, `omni_range` / `omni_range_r2`, `omni_type` (a weak light around the hand, optional), `glow_texture`, `glow_radius`. The HUD section also needs the "fast" animations that the engine calls itself: `anm_show_fast`, `anm_show_quick`, `anm_show_fast_quick`, `anm_hide_fast`, `anm_hide_quick`, `anm_hide_fast_quick`, `anm_zoom_hide_fast`. Without the needed animation, the show does not finish.

`game_object` functions for the detector slot (additions only):

| Function | What it does |
|---|---|
| `owner:move_to_slot(item, slot)` → `bool` | Puts an item of its inventory into a slot (numbering as in `item_in_slot`, the detector is 9). `false` if the slot does not fit |
| `owner:show_detector(fast)` → `bool` | Actor only: shows the detector slot device (`fast` uses the `_fast` animations). `false` if the slot is empty or the device is not hidden |
| `owner:hide_detector(fast)` → `bool` | Actor only: hides it. `false` if the device is not idle |
| `hanging_lamp:is_on()` → `bool` | Whether a hanging lamp is on (`obj:get_hanging_lamp()`) |

### Light from Lua: script_light and script_glow

The engine classes `script_light` (a dynamic light source) and `script_glow` (a glowing halo) (`xrGame/torch_script.cpp`). They are for chemlights and your own flashlights, when a server `hanging_lamp` with a spawn packet does not fit. The render object lives while the Lua object lives: if you create `script_light()`, the light burns. If you lose the reference, the garbage collector removes it. To remove it at once, set `enabled = false`.

`script_light()` is an enabled point lamp by default, range 10, white, without a shadow. It starts to shine after the first `set_position(...)`. Without it the light does not appear in the scene (and `enabled = false` before the first `set_position` will not light it either). Properties and methods:

| What | Description |
|---|---|
| `light.enabled` | Light is on (read and write) |
| `light.type` | Type: `1` is a point light, `2` is a spotlight. Another value gives an error in the log and `1` |
| `light.range` | Range |
| `light.color` | Color `fcolor` (writing a color turns off `lanim`) |
| `light.texture` | Spotlight texture. You can change it at any time: the new one applies at the end of the frame (a read gives the new name at once) |
| `light.shadow` | Shadow from the light |
| `light.hud_mode` | The light is drawn in the HUD (for light in the hand) |
| `light.volumetric` | Volumetric light (turning it on also turns on the shadow) |
| `light.lanim` | Name of a color animator from `lanims` (empty turns it off). The color is updated by `update()` |
| `light.lanim_brightness` | Brightness multiplier of the color animator |
| `light:set_position(vector)` or `(x, y, z)` | Position |
| `light:set_direction(dir)` or `(dir, right)` | Direction |
| `light:set_cone(angle)` | Spotlight cone angle **in radians**, limited to 1°…120° (≈ 0.0175…2.094). NaN is ignored with a log entry |
| `light:update()` | Apply the color animator: call it from a script when the color must change (for example, from `actor_on_update`) |

`script_glow()` is a halo: `enabled`, `texture`, `range` (radius), `color`, and the methods `set_position(vector)` / `(x, y, z)`, `set_direction(dir)`. Like the light, it appears after the first `set_position(...)`.

```lua
-- my_addon.script. Task: a red light above the actor while the addon is on.
local lamp = nil

function on_game_start()
  RegisterScriptCallback("actor_on_update", function()
    -- create the light on the first frame; keep the reference in lamp, otherwise the light disappears with the object
    if not lamp then
      lamp = script_light()
      lamp.range = 3
      local red = fcolor()
      red:set(1, 0, 0, 1)
      lamp.color = red
    end
    -- put the light one meter above the actor every frame
    local pos = db.actor:position()
    lamp:set_position(pos.x, pos.y + 1, pos.z)
  end)
end
```

### Actor factors: get_actor_factor and set_actor_factor

`actor:get_actor_factor(name)` → `number` and `actor:set_actor_factor(name, value)` are methods of the **actor's** `game_object` (next to `set_actor_run_coef`; `script_game_object_inventory_owner.cpp`). They are skill multipliers for addons like `gwd_skills`. The default is `1`. The written value is clamped to `0.1..3` (a non-number gives `1`). An unknown name or a non-actor gives an error in the log (`get_actor_factor: not the actor or an unknown factor [<name>]`), `get` returns `1`, and `set` does nothing. **They are not saved in the save.** On every actor load (`CActor::Load`) they return to `1`, and the addon applies them again.

| Name | Where it acts |
|---|---|
| `"dispersion"` | Weapon spread in the actor's hands (`CWeapon::GetFireDispersion`): below `1` is tighter |
| `"recoil"` | Camera recoil on the actor's shots |
| `"reload_speed"` | Speed of HUD reload animations (`anm_reload*`, for shotguns `anm_open*`, `anm_add_cartridge*`, `anm_close*`): above `1` is faster. The animation length and the end of the reload are counted at the same speed. The reload sound and the camera effector of the animation are not sped up |
| `"draw_speed"` | Speed of HUD animations for drawing and holstering (`anm_show*`, `anm_hide*`) of weapons and detectors |
| `"visibility"` | How fast NPCs and mutants notice the actor (below `1` they notice worse). The close distance of "always visible" does not change |
| `"noise"` | Loudness of the actor's steps and item sounds for the hearing of stalkers and mutants (shots are not affected) |

```lua
-- my_addon.script. Task: a "Marksman" perk - 20% less spread.
function apply_perk()
  -- the factors are not saved: call at game start and after every load
  db.actor:set_actor_factor("dispersion", 0.8)
  -- read the current value: 0.8 (range 0.1..3)
  printf("[my_addon] dispersion factor: %s", tostring(db.actor:get_actor_factor("dispersion")))
end

function on_game_start()
  -- actor_on_first_update also arrives after a save load
  RegisterScriptCallback("actor_on_first_update", apply_perk)
end
```

### Actor luminosity and visibility

For a "stealth indicator" everything already exists in Lua, and no new functions were needed:

- `obj:get_luminocity()` / `obj:get_luminocity_hemi()` is the luminosity of an object `0..1` that the renderer calculated on the last frame (for the actor, `db.actor:get_luminocity()`);
- `npc:not_yet_visible_objects()` is an iterator of "not yet seen" records: `rec:object()` and `rec.value` is how much the NPC has "accumulated" toward the threshold. `npc:visibility_threshold()` is the threshold at which the NPC sees the object. `npc:see(obj)` tells whether it sees it now.

A plugin gets the same through the functions `object_luminosity` and `npc_visibility_of` (section "[NPC state](../../plugins/api/npc/)").

```lua
-- Example: how noticeable the actor is to one NPC, 0..1 (1 - sees).
local function noticed_by(npc)
  if npc:see(db.actor) then
    return 1
  end
  local actor_id = db.actor:id()
  local threshold = npc:visibility_threshold()
  for rec in npc:not_yet_visible_objects() do
    local obj = rec:object()
    if obj and obj:id() == actor_id then
      -- value grows toward the threshold while the NPC looks toward the actor; at the threshold - saw
      return threshold > 0 and math.min(rec.value / threshold, 1) or 0
    end
  end
  return 0
end
```

### Windows: GUI_on_show and GUI_on_hide

The engine sends `GUI_on_show(name, class)` when a window is put on the screen and `GUI_on_hide(name, class)` when it is taken off (`CDialogHolder::StartMenu` / `StopMenu`). This covers the inventory, PDA, dialog, trade, main menu windows, and Lua windows shown by `ShowDialog`.

- `name` is the window name (`SetWindowName`). For a window without a name, it is its class. `class` is the window class in the engine: `CUIActorMenu`, `CUIPdaWnd`, `CUITalkWnd`, and for all Lua windows `CUIDialogWndEx`.
- Tell Lua windows apart by name: `self:SetWindowName("my_addon_wnd")`.
- The event arrives only when there are subscribers. Lua can also send these events (`SendScriptCallback`), and the engine does not discard such sends.

```lua
-- my_hud_addon.script. Task: hide your own HUD widget while the
-- inventory or PDA is open, and show it again when the window closes.

local hidden_by = {} -- open windows that hid the widget

local function update_widget()
  -- next(hidden_by) == nil - no such window is open
  my_widget_set_visible(next(hidden_by) == nil)
end

local function on_show(name, class)
  -- the class is more reliable than the name: engine windows often have no name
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

### Map spot removal: map_spot_on_removed

The engine sends `map_spot_on_removed(id, spot_type)` when a map spot is removed: `level.map_remove_object_spot`, the plugin `map_spot_remove`, the spot's object disappeared, the spot's time ran out, or the spot was replaced by another.

- The engine collects removed spots and sends them in the game logic frame (`CLevel::OnFrame`), in the frame after the removal, not at the moment of removal. So the handler can itself add and remove spots.
- It also arrives for automatic NPC relation spots (`friend_location`, `deadbody_location`, and so on), so filter by type.
- Only with subscribers and after the actor spawns.

```lua
-- my_notes.script. Task: the addon keeps the text of its spots in m_data;
-- when a spot is removed (the player deleted it, the object disappeared), the text is no longer needed.

local notes = {} -- [object id] = note text (saved in save_state)

local function on_spot_removed(id, spot_type)
  -- the addon sets its own spots with the type "my_note_spot"; skip others
  if spot_type == "my_note_spot" then
    notes[id] = nil
  end
end

function on_game_start()
  RegisterScriptCallback("map_spot_on_removed", on_spot_removed)
end
```

### Map spot list: level.map_spots

`level.map_spots([type])` (`level_script.cpp`) returns all spots on the map as an array of tables `{id, type, user, serializable}`. `id` is the id of the spot's object, `type` is the spot type (`spot_type` from `map_spots.xml`), `user` means the player placed the spot with the map tool, and `serializable` means the spot is saved in the save. Without an argument (or with `""`) it returns all spots, with a string only those of that type. Do not pass `nil`: the engine overload does not accept it, so call without an argument. There is one record per spot (an object can have several). Automatic NPC relation spots (`friend_location`, `deadbody_location`, and so on) are in the list, so filter by type. The spot hint is not given in the record (a Lua provider may build it). Iteration is safe, including when the handler itself adds and removes spots: the list is copied under the engine lock, and the table is built after it.

The event bus event `map_spot_on_added(id, spot_type)` pairs with `map_spot_on_removed`. The engine collects added and removed spots into one queue and sends the events in the next game logic frame, in the order of adding and removal (removed and added again gives `map_spot_on_removed` first, then `map_spot_on_added`). By then the spot's hint and flags are already set, and the handler can itself add and remove spots. Only with subscribers and after the actor spawns. Automatic relation spots do not produce the event. For the schema, see "[Event list](../../plugins/api/events_list/)".

```lua
-- my_addon.script. Task: how many stash spots of its own type the player placed on the map.
local function count_user_stashes()
  local n = 0
  -- only spots of the type "treasure"; without the argument all map spots would be returned
  for _, spot in ipairs(level.map_spots("treasure")) do
    -- user = true: the player placed the spot with the map tool
    if spot.user then
      n = n + 1
    end
  end
  return n
end

function on_game_start()
  -- a new spot: update the counter (the spot id and type come to the handler)
  RegisterScriptCallback("map_spot_on_added", function(id, spot_type)
    if spot_type == "treasure" then
      printf("[my_addon] user stashes: %d", count_user_stashes())
    end
  end)
end
```

### Addon time on the bus: addon_perf

How much time per frame the event handlers of each addon take, without Tracy and without your own zones. The engine measures every call of an event bus subscriber (Lua and plugin) and sums by owner. For a plugin, the owner is its addon. For a Lua handler, it is the addon of the file where the function is declared (`base` is a game file, `lua:?` is a function without a file).

Measurement is off by default (when off, it costs one flag check per event). It is turned on by the console or from Lua:

| Console | What it does |
|---|---|
| `addon_perf 1` / `addon_perf 0` | Turn the measurement on (counters from zero) / off. It is not written to `user.ltx` |
| `addon_perf_report [N]` | A report in the log: addons by time (total, Lua, plugin, zones, calls), then the `N` most expensive rows (20 by default) |
| `addon_perf_report reset` | Reset the counters |

| Lua | What it does | Returns |
|---|---|---|
| `addon_perf.enable(on)` | Turn the measurement on or off | — |
| `addon_perf.enabled()` | Whether the measurement is running | `bool` |
| `addon_perf.reset()` | Reset the counters | — |
| `addon_perf.now_ms()` | Monotonic clock, ms with a fraction | number |
| `addon_perf.add(owner, zone, ms)` | Record your own measurement of the zone `zone` of the owner `owner` (counted only when the measurement is on) | — |
| `addon_perf.report()` | Rows in descending order of time | array `{owner, kind = "lua" / "native" / "zone", name, calls, ms, max_ms}` |

The engine does not see the time of `addons.hook` hooks (they are Lua), but you can record it through `addon_perf.add`.

```lua
-- Debugging: who slows down in combat. In the console: addon_perf 1, fight for a minute,
-- addon_perf_report 10. The same from your own statistics window:
local function show_top()
  for i, row in ipairs(addon_perf.report()) do
    if i > 10 then
      break
    end
    -- row.owner - the addon ("base" - game scripts), row.kind - whose call,
    -- row.name - the event or zone, row.ms - the sum, row.max_ms - the worst call
    utils.debug(string.format("%s %s %s: %.2f ms / %d calls, max %.3f",
      row.owner, row.kind, row.name, row.ms, row.calls, row.max_ms))
  end
end

-- Your own zone in the same report (for example, a heavy recalculation without an event)
local function rebuild()
  local t = addon_perf.now_ms()
  -- ... recalculation
  addon_perf.add("my_addon", "rebuild", addon_perf.now_ms() - t)
end
```

### Who wrote a data_bus key: data_bus.info

`data_bus.info(key)` returns `nil` if there is no key, otherwise `{persistent = bool, writer = ...}`. `writer` is the last one that wrote the value: `"lua"`, `"plugin:<addon id>"`, `"engine"`, or `"save"` (the value was read from a loaded save: the save does not store who wrote it).

```lua
-- Before addon_reload the addon wants to erase its temporary Lua keys,
-- but not touch persistent ones and not touch the keys of its plugin.
local function clear_temp_keys()
  for _, key in ipairs(data_bus.keys("my_addon/")) do
    local info = data_bus.info(key)
    if info and not info.persistent and info.writer == "lua" then
      data_bus.erase(key)
    end
  end
end
```

### All addons and the API version: addon_lua.addons and addon_lua.api_version

The engine gives the full list of addons (content addons, addons with a Lua part and with a plugin, working and not) and the API version. Use the facade `addons.list()` / `addons.get(id)` / `addons.api_version()` (section "Addon list and API version"). It combines this data with the state of the Lua parts.

- `addon_lua.addons()` is an array `{id, version, type, state, reason, dir, lua_entry, plugin, plugin_state, game_version, depends, load_after}` in the order of addons, as in `addon_list`. `state`: `discovered`, `active`, `failed`, `skipped`, `disabled`. `depends` and `load_after` are arrays of ids.
- `addon_lua.api_version()` is the version of the engine's Addons API, `"0.1.0"`.
## Engine: command mode (`level.command_*`)

These native functions manage one shared session: the observer camera, input and visual NPC selection. This is not an order registry or a separate session per addon. Check that the functions you need exist in your build; the Addons API version alone does not guarantee their presence.

Below, `vector` is an engine vector, `game_object` is a Lua game object, and `id` is an integer passed to C++ as `u16` (0…65535). Pass valid object IDs; 65535 denotes a missing object. `void` means no return value. The engine supplies `lua_State*` arguments itself; do not pass them from Lua.

### Preparation, camera and shutdown

| Call → result | Contract |
|---|---|
| `level.command_prepare() → boolean` | Sets the preparation flag. Returns `false` if Evolution is prepared (`evolution_prepared()`). During preparation, the engine already anchors and hides the technical actor. |
| `level.command_begin(faction: string) → boolean` | Starts the mode after preparation, with an actor and level present, precache complete and the loading screen closed. Returns `true` if the session is already running. The `faction` argument is currently unused: the call does not assign a faction. |
| `level.command_end() → void` | Releases input capture, clears selection, window anchors and session state; restores the actor, HUD and cursor if the corresponding actor and level still exist. |
| `level.command_active() → boolean` | The session is running and belongs to the current actor and level. |
| `level.command_expanded() → boolean` | The mode is active and the panel is expanded. |
| `level.command_set_expanded(value: boolean) → void` | Changes the expanded flag and immediately shows/hides the cursor. Call during an active session. |
| `level.command_camera_position() → vector` | Camera position stored in command mode state. |
| `level.command_camera_direction() → vector` | Camera direction derived from command mode angles. |
| `level.command_set_camera(position: vector, direction: vector) → void` | Sets the camera position and angles. Rejects nonfinite components and directions that are too short; normalizes an accepted direction. |
| `level.command_input_blocked() → boolean` | During an active session, input is blocked by a modal window, missing/lost input capture, pause or the loading screen. Returns `false` outside an active session. |

The mode owner calls `prepare`, then checks the result of `begin` after loading. The owner calls `command_end()` when cancelling preparation, closing the mode or unloading. Disconnecting the associated level also ends the session. Do not run command mode and Evolution together: they use the same technical actor. Outside an active session, the camera values do not represent the normal game camera.

### Input and coordinates

| Call → result | Contract |
|---|---|
| `level.command_cursor() → table` | `{x: number, y: number, shift: boolean}`. Cursor coordinates are normalized to the screen; `shift` is the add-to-selection action state, not necessarily the physical Shift key. |
| `level.command_poll() → table` | An array of events indexed from 1. Retrieves and clears the queue. When input is blocked or the session is inactive, ordinary events are discarded; a `cancel` event may still be returned. |
| `level.command_project(point: vector) → table` | `{visible: boolean, x: number, y: number}`. Projects through the current camera into screen coordinates 0…1; outside the view volume or for an invalid point, returns `visible=false, x=-1, y=-1`. Tests projection, not wall occlusion. |
| `level.command_pick(x: number, y: number) → table` | Casts a ray from the current camera up to 2000 game units and searches near the ray for a living entity, checking obstacles. Without an active session or with nonfinite coordinates, returns `{valid=false}`. Otherwise includes `valid: boolean` and `position: vector`; `object: game_object` is present only for a selected living entity. On a miss, `position` is the ray endpoint; when selecting an entity near the ray, this point need not be its position. |
| `level.command_minimap_pick(x: number, y: number) → table` | On success, `{valid=true, position=vector}`; also `id: number` for a visible marker found, and `object: game_object` if the object is online. Otherwise `{valid=false}`. Requires an active expanded mode, an available minimap, unblocked input and a static surface hit. Only radar markers already shown can be selected. |

For both `pick` functions, pass screen coordinates 0…1, not pixels or coordinates local to the minimap. The origin is the top left. For a 1024×768 UI, multiply projected coordinates by 1024 and 768 respectively.

An ordinary `command_poll()` event is `{kind: string, key: number, x: number, y: number, shift: boolean}`. Possible `kind` values: `left`, `right`, `left_release`, `right_release`, `middle` (panel toggle), `pda`, `hotkey`, `wheel`. `key` is 1…10 for a numeric hotkey (10 means the 0 key), +1/−1 for the wheel, otherwise 0. With the panel collapsed, ordinary events use coordinates 0.5, 0.5. The queue holds up to 128 ordinary events; further events are not added until space is freed. Losing input produces a separate `{kind="cancel", x=..., y=...}` without `key` or `shift`: cancel any unfinished selection gesture. Only one owner should poll; another consumer will no longer see the retrieved events.

### NPC selection and UI anchors

| Call → result | Contract |
|---|---|
| `level.command_select_visuals(ids: table) → void` | Replaces visual selection: table values are IDs of living online entities other than the actor. Skips nonnumeric, fractional and nonfinite IDs, and values outside 1…65534. An empty table clears selection. Does nothing outside the active mode. Does not issue NPC orders. |
| `level.command_pulse(position: vector) → void` | Shows a surface pulse at the destination. Requires an active mode and a finite vector; stores at most 8 pulses, replacing the oldest with a new one. |
| `level.command_wake(id: number) → boolean` | Queues a living online stalker for replanning on the next game frame. Requires an active mode. `true` means queued, not that the destination has been reached; NPC identity is checked before execution. |
| `level.command_npc_marker(id: number) → table` | For an active mode and a living online stalker: `visible: boolean`, `health: number` (0…1), `action: number` (AI action ID; 4294967295 if the planner is uninitialized), `path_failed: boolean`, `path_ready: boolean`, `sampled: boolean`. With a render sample, also `x, y, distance: number` and `position: vector`, a point above the head. Without a suitable NPC/mode, returns only `{visible=false}`. |
| `level.command_npc_selection(id: number) → table` | Screen center of a living online stalker's rendered model: `{visible=true, x=number, y=number}`, otherwise `{visible=false}`. Uses a sample from the current or previous frame; does not cast an additional occlusion ray. |
| `level.command_npc_portrait(id: number, profile_icon: string) → table` | In an active mode with id ≠ 65535, returns `{icon=string}`, otherwise an empty table. Checks the profile icon; for a missing/placeholder icon, searches for a portrait using the online or server object's model. The final fallback is `ui_inGame2_No_Data`. Pass an empty string if the profile icon is unknown. |
| `level.command_anchor_npc(window: CUIWindow, id: number, dx: number, dy: number) → boolean` | Anchors a window with a parent to a living online stalker's head in an active mode. Offsets must be finite and use 1024×768 UI units. Captures the window's current visibility; changes its position and visibility during rendering. |
| `level.command_anchor_remove(window: CUIWindow) → boolean` | Removes the anchor; `true` if it existed. Does not restore the window's original position/visibility. |

Coordinates from `npc_marker` and `npc_selection` are normalized. Read marker `x/y` only when `sampled` and `visible` are true: head projection does not guarantee the absence of a wall. An anchored window uses the current frame's sample and a separate obstacle check; it is hidden without a suitable sample, with modal UI or behind command panels. Its parent must participate in game UI rendering. Remove the anchor with `command_anchor_remove` before deleting the window or its parent; `command_end` clears all anchors. Selection and anchors are shared across the session.

## Engine: body control in Evolution (`level.evolution_*`)

The native controller uses one shared session and the technical actor. Pass the body as a `game_object` (`CScriptGameObject*` in C++); `nil` means no object. `vector` is an engine vector, and `void` means no return value. These calls control an existing body; they do not create it.

### Preparation and body transfer

| Call → result | Contract |
|---|---|
| `level.evolution_supported() → boolean` | Always `true` in the current implementation. Check that the function itself exists first; its result does not indicate world or body readiness. |
| `level.evolution_prepare() → boolean` | Sets preparation; returns `false` if a body identity is already assigned to the session. Does not check command mode activity. |
| `level.evolution_prepared() → boolean` | The preparation flag; remains set while controlling a body. |
| `level.evolution_ready() → boolean` | Only checks that precache has ended and the loading screen is inactive. Does not check for a living actor, level or suitable body. |
| `level.evolution_can_place(object: game_object) → boolean` | Requires single-player, a current level, a living local `CCustomMonster` with a model, finite position and physics character. Checks for a static surface with a downward ray of length 2.25 starting 0.45 above the body. Prepares a poltergeist's physics body: this is not a query without side effects. |
| `level.evolution_begin(object: game_object) → boolean` | Requires preparation, no assigned body, a living actor, `ready()` and `can_place(object)`. Hides/disables the technical actor and its collision, hides the HUD and selects the body. |
| `level.evolution_transfer(object: game_object) → boolean` | Switches from an existing living body to another that passes `can_place`. Rejects the same body. Clears the previous body's abilities and resets ability state before selecting the new body. |
| `level.evolution_body() → game_object or nil` | The current body if its identity and level match and it is not being destroyed. Does not check whether it is alive. |
| `level.evolution_end() → void` | Releases the possessed stalker, clears abilities and the session; restores the technical actor and HUD if still available on the associated level. Resets level transition state. |
| `level.evolution_level_changing() → boolean` | The controller is departing from or arriving at a level. This is a state query, not a transition command. |

Owner sequence: `prepare()`, wait for the world and a suitable body, successful `begin(object)`, then `transfer(object)` or `end()`. Release your session with `evolution_end()` when cancelling preparation or unloading. Do not run it alongside command mode. An ordinary level disconnect ends a prepared session; the built-in level transition preserves the preparation flag and departure stage for continuation. Do not keep game body references across levels; query `evolution_body()` again.

### Actions, abilities and feedback

| Call → result | Contract |
|---|---|
| `level.evolution_busy(value: boolean) → void` | Sets action blocking, clears input and feeding. With `true`, also resets the current attack and active ability states. A setter, not a busy-state query. |
| `level.evolution_feed(seconds: number) → void` | With an existing body, sets feeding state duration clamped to 0…30 seconds and cancels attack/dash. Does not itself select a corpse or grant rewards. Pass a finite number. |
| `level.evolution_ability_cooldown() → number` | Integer milliseconds until the ability is ready; 0 means ready, −1 means no available body or no ability in its profile. |
| `level.evolution_awaken(value: boolean) → void` | `true` with an existing body starts the awakening effect; `false` resets its timer. |
| `level.evolution_owns_attack(object: game_object) → boolean` | Checks the attack source: the current body or a psy-dog phantom belonging to it; also the technical actor when the body is alive and a possessed stalker is available. Does not confirm damage dealt. |
| `level.evolution_host_remaining() → number` | Integer milliseconds of stalker possession remaining; 0 if possession is absent or expired. |
| `level.evolution_selected_host() → game_object or nil` | A stalker confirmed by current target selection: the body is alive, there is no blocking/dialog/already possessed stalker, selection has been held for at least 300 ms and the target still matches. Does not perform possession. |
| `level.evolution_action() → string or nil` | Retrieves and clears the latest pending action. Values: `"catalog"`, `"map"`, `"feed"`, `"species_skill"`; `nil` when absent. Stores one value, not a queue. |
| `level.evolution_take_hitmark() → table or nil` | Retrieves and clears a hit marker: `{kind="normal"}` or `{kind="kill"}`, with optional `point: vector`. `nil` when absent. |
| `level.evolution_take_attack_sound() → boolean` | Retrieves the attack sound feedback flag and resets it to `false`. This call does not play the sound itself. |

Use one consumer for `action`, `take_hitmark` and `take_attack_sound`: a repeated read does not return an already consumed result. They are not event bus subscriptions. Do not store a reference returned by `body`/`selected_host` as persistent addon data.

## Engine: save dossier (`saved_game_dossier_info`)

`saved_game_dossier_info(name: string) → table` is a global function without a `level` prefix. Reads save metadata without creating server entities or loading the game world. Suitable for the save selection menu. Check that the function exists before calling it.

### File name and result

Pass a nonempty name without an extension from `$game_saves$`, not a path: at most 255 bytes, without `/`, `\` or `:`. Looks for `name.scop` first, then, only if that file is missing, `name.sav`. A corrupt `.scop` does not trigger fallback to `.sav`.

| Field | Type and condition |
|---|---|
| `valid` | `boolean`, always present. On failure, the result contains only `{valid=false}`. |
| `level` | `string` when `valid=true`; internal level name. May be empty if the level could not be determined. |
| `health` | `number` when `valid=true`; actor health read from the save, clamped to 0…1. |
| `year, month, day, hour, minute` | Integer `number` values when `valid=true`; saved game time, not the file date. Month 1…12, day 1…31, hour 0…23, minute 0…59. |
| `level_pack` | Optional `string`; location pack ID from metadata, only when nonempty. |
| `actor_faction, actor_faction_name, sector, enemy_faction_name` | Optional `string` values from the corresponding `gw/game/<field>` keys in the saved `data_bus`. Returned as stored, without translation; may be empty or absent. |

### Reading limits

Returns `valid=false` for an invalid name, missing/unreadable file, unsuitable header, decompression failure or failure of the metadata structure checks. The decompressed stream must be between 1 byte and 256 MiB. The actor's internal packet must use a version supported by this reader (at least 83), ID 0 and a section of class `S_ACTOR`/`O_ACTOR` in the current configs.

The level name comes from metadata. If missing, the function tries the current simulation's graph or spawn/graph data; this fallback is available only if the save has no pack ID or it matches the active pack. Thus `valid=true` allows an empty `level` and missing additional fields, including for an older save without `data_bus`.

`valid` confirms only the checks performed while reading the dossier. The function does not check compatibility of the entire addon/slot set and does not guarantee that all entities will load successfully. It reads and decompresses the file synchronously: refresh the dossier when selecting a save, not every frame.

```lua
local info = saved_game_dossier_info and saved_game_dossier_info("quicksave")
if info and info.valid then
  local health_percent = math.floor(info.health * 100)
  local level_name = info.level -- may be empty
  local faction = info.actor_faction -- may be nil
end
```

## Smart terrains created at runtime

Extension points in the base game for an addon that places its own smart terrain in a running game (`alife():create` of a section of class `SMRTTRRN`), with no location pack and no engine changes. They were built for the "Base Building" addon, but they are general. These are not `addons.*`. They are functions of base game modules (`smart_terrain`, `gulag_general`, `simulation_objects`, `surge_manager`, `utils`, `pda_pda_flagger`) and one engine function (`level.game_vertex_id`). Until an addon registers something, the standard smart terrains work as before.

> **Status.** Checked by reading the code and by a smoke test of the Lua outside the game. Not checked in the game. `level.game_vertex_id` appears only after the engine is rebuilt. The `sim_props` rule in the `gw_eoc` plugin appears only after the plugin is rebuilt.

Step by step, with a full addon example: "[A smart terrain from an addon](../howto/runtime_smart/)". A working example in code is the `gwd_base_building` addon (`gwd_base_building_smarts.script`, `gwd_base_building_smarts_jobs.script`). It gives the player a base with its own jobs, spawn points, a surge cover and a name. Access goes to the faction leader, for money. The same jobs, points and cover also work on the game's original smart terrains for the player's own faction. Its public API (`gwd_base_building.smart_create`, `smart_access`, `smart_prices` and others) is described in the addon's README and in the how-to ("[How do you get by with the Base Building addon?](../howto/runtime_smart/#how-do-you-get-by-with-the-base-building-addon)").

**Providers and `addon_reload`.** The console reload of an addon removes its providers of jobs, spawn points, marker menu items and smart terrain names (if the provider function is from the addon's module), and its cover areas (the ones registered from the addon's module). The new modules register them again in `on_load` / `on_game_start` / `on_game_load`. Job types stay. Details: "[Reloading an addon](../lua/#reloading-an-addon-addon_reload)".

### Creating a smart terrain and its parameters

A smart terrain from `all.spawn` or from a save reads its parameters (`ini`, `arrive_dist`, `max_population` …) in `STATE_Read`. A smart terrain from `alife():create` never gets `STATE_Read`, so `se_smart_terrain:on_before_register` reads them. It does this if `self.ini == nil` and the smart terrain is not `disabled`. For the standard smart terrains `ini` already exists at this point, so nothing changes for them.

Everything happens **inside** `alife():create`. First `on_before_register` runs (parameters, props from `sim_props`, registration in `SIMBOARD`), then `on_register` (jobs: `load_jobs` and the job providers). When `create` returns the object, the smart terrain is ready. If the addon needs its own data in these calls, it puts the smart terrain's record into a variable before `create` and finds it there by section (the `pending` technique is in the "[how-to](../howto/runtime_smart/#how-do-you-create-a-smart-terrain-in-the-game)").

The smart terrain section is a descendant of `smart_terrain` from `system.ltx` (class `SMRTTRRN`) with a `custom_data` key. That key points to a file that contains `[smart_terrain] cfg = <cfg file>`. Without `cfg`, or with a wrong path, the smart terrain becomes `disabled` (the log shows `ERROR!: smart_terrain: no configuration file defined in spawn ini for <name>` or `ERROR: There is no configuration file [...]`). There is one cfg for all smart terrains of the section. The values for a specific smart terrain are set by an event:

**`smart_terrain_on_read_params(smart)`** is the end of `read_params`, when the parameters from the cfg have been read. A subscriber changes the object's fields: `arrive_dist` (a squad closer than this distance to the center has "arrived" at the smart terrain, in meters), `max_population` (how many squads the smart terrain accepts) and others.

- It arrives for **all** smart terrains. For standard ones it comes from `STATE_Read` (save load, before `on_register`). For runtime-created ones it comes from `on_before_register`. Pick your own by section and id.
- Inside it you must not call `alife():create` or delete objects: the smart terrain may not be registered yet.
- The event is declared by the base game (`axr_main.script`, `events_meta.json`). You do not need to declare it yourself. The schema is in "[Event list](../../plugins/api/events_list/)".
- The warning `! SMART_TERRAIN [...] has no terrain_mask section in smart_terrain_masks.ltx` is no longer written for a smart terrain with `sim_props`: its name is technical and there is no mask for it. Without a mask, the NPCs of the smart terrain are not limited by terrain.

```lua
-- The radius and population of your own smart terrain come from the addon's record, not from the shared cfg
local function on_read_params(smart)
  if smart:section_name() ~= "my_bases_smart_camp" then
    return                                  -- someone else's smart terrain: the event arrives for every smart terrain in the game
  end
  local rec = my_bases.passport_of(smart)   -- the addon's record by smart.id (during creation it is pending, see the how-to)
  if not rec then
    return                                  -- the record is lost: the smart terrain lives on the values of the shared cfg
  end
  smart.arrive_dist = rec.radius            -- a squad within this radius of the center has already "arrived", m
  smart.max_population = 4                  -- how many squads the smart terrain accepts at the same time
end

function on_game_start()
  -- subscribe before the save's objects load: the smart terrain's STATE_Read will already arrive with it
  RegisterScriptCallback("smart_terrain_on_read_params", on_read_params)
end
```

### Smart terrain type: sim_props

The type of a smart terrain in the simulation (base, camp, lair …) and its flags (`props`: who can come, surge cover and so on) are taken by the base game by the smart terrain's **name**, from a section of `misc\simulation_objects_props.ltx`. The name of a smart terrain from `alife():create` is its section plus its id (`my_bases_smart_camp12345`), and it is not known in advance. The `sim_props` key in the object's section names the props section directly:

```ini
; gamedata\configs\mod_system_my_bases.ltx - a patch of the system.ltx tree
[my_bases_smart_camp]:smart_terrain             ; class SMRTTRRN: all IsSmart checks work as for the game's smart terrains
custom_data = my_bases\smart_custom.ltx         ; a file with [smart_terrain] cfg = my_bases\smart_cfg.ltx
; sections of misc\simulation_objects_props.ltx, comma-separated, the FIRST existing one is taken:
; your own (from the addon's DLTX patch) and a fallback - a type template from the base game, if the patch did not apply
sim_props   = my_bases_props_camp, default_camp
```

- No key: props by the object's name, as before (no section with that name: `[default]`).
- None of the sections in the list exists: the warning `simulation_objects: sim_props = ... names no section of misc\simulation_objects_props.ltx: the props of the name are used` (one per object section) and props by name.
- The Faction Editor file (`simulation_objects_props_custom.ltx`) is looked up by the found props section, not by the smart terrain's name.
- `simulation_objects.sim_props_of(obj)` is the found props section, or `nil` (no key, or none of the sections exists). The result is cached per object section.
- The key is read for any object for which props are built, except squads and the actor.
- The `gw_eoc` plugin (squad spawn, owners, limits by type) repeats the same rule (`smart_registry.cpp`, `sim_props_section`). **Until the plugin is rebuilt**, it takes the props of such a smart terrain by name, that is, `[default]`. The type in Lua and in the plugin will then differ.

### Jobs: register_job_type and register_job_provider

The gulag's jobs are looked up by the smart terrain's name (paths `<smart>_guard_1_walk`, smart covers `<smart>_animpoint_1` and so on). A runtime smart terrain has none of them. Your own jobs are added by a **job provider**. During `load_jobs` it adds ltx sections to the smart terrain's logic as a string, the same way the base game's job generators do.

| `gulag_general.*` function | What it does |
|---|---|
| `FIRST_ADDON_JOB_TYPE_ID` | `100`: job types `0..99` belong to the game, an addon registers its own from `100` |
| `register_job_type(type_id, info)` | registers a job type (the `info` fields are below). `true` or `false, reason`: `"bad_args"` (id is not a number or is less than `100`, `info` is not a table), `"no_prior"`, `"taken"` (the id already belongs to another `owner`), `"bad_precondition"` (unknown name or not a function). The same `owner` can register an id again (addon reload) |
| `get_precondition(name)` | the precondition of a game job type by name, or `nil`: `surge`, `safe_job_sleeper`, `safe_job`, `safe_job_patrol`, `safe_job_guard`, `collector`, `animpoint`, `sniper`, `camper` |
| `register_job_provider(id, fn)` | a provider `fn(smart, gname, add)` under a string `id`; the same `id` replaces the function. `false`: `id` is not a string or `fn` is not a function |
| `unregister_job_provider(id)` | removes a provider; `true` if it existed |

| `info` field | What it means |
|---|---|
| `job_type` | how the job's ALife task is built: `"point_job"` (default) - the center of the smart terrain; `"path_job"` - by the path from the `path_*` key of the active section (needs a patrol path, and a runtime smart terrain has none); `"smartcover_job"` - by `cover_name` (a registered smart cover) |
| `prior` | priority, a number, required. For the game: 3 - `cover@` shelters, 10 - sleep, 15 - animpoints, 25 - guard and patrol, 30 - sniper, 45 - camper, 60 - surge jobs |
| `precondition` | `function(se_obj, smart, job, npc_info) -> bool` or the name of a game precondition (`get_precondition`); `nil` - the job is always available |
| `prefix_name` | as for the game's types (the path name prefix for `path_job`), usually `nil` |
| `owner` | who registers it - the addon id; without the field it is `"?"` |

**Provider** `fn(smart, gname, add)`:

- `load_job` calls **every** provider for **every** smart terrain, after the game's job generators and before the `[exclusive]` jobs from the cfg, in registration order. A provider picks its own smart terrains (by `smart.id`, section) and returns at once for the others.
- `smart` is the server object of the smart terrain, `gname` is `smart:name()`, the prefix of section names.
- `add(job, text, kind)`:
  - `text` is ltx sections, appended to the smart terrain's shared logic text;
  - `job = {section = "logic@<name>", job_type_id = <registered type>, ...}` - the job goes into the job table; `job = nil` - text only (for example, a shared section that the jobs inherit from);
  - `kind` is `"stalker"` (default), `"monster"`, `"heli"`;
  - `false` and the warning `gulag_general: a job provider for <smart> gave a bad job` if `job` has no `section` or the type is not registered.
- The extra fields of `job` stay in the job. `cover_pos` (`vector`) is the job's point for the cover check during a surge (`surge_manager.job_in_surge_cover`). Without it, a point job is checked at the center of the smart terrain.
- **Section names must be deterministic**: the same job on every load gets the same name (`logic@<smart>_<addon>_<job number from the record>`). An NPC from a save finds its job by the saved section name (`init_npc_after_load`). Sequential numbers (`_1`, `_2`) will point to someone else's job after a job is removed.
- The smart terrain's logic is a separate ini (`create_ini_file`): inheritance `[section]:parent` works only from sections of the same text. `[beh@general]` from `beh_gulag_jobs.ltx` is not there. Append a copy as your own section with `add(nil, text)`. `[meet@generic_lager]` and `[meet@generic_animpoint]` are always at the start of the logic text.
- A provider does not create or delete objects: `load_job` runs inside `on_register`.
- Why not `[exclusive]` in the cfg: exclusive jobs are not counted in the smart terrain's `job_count`, and during a surge they are taken without the cover check.

```lua
-- The addon's "guard" type: the priority and precondition of the game's guard (25, safe_job_guard)
TYPE_GUARD = gulag_general.FIRST_ADDON_JOB_TYPE_ID + 0   -- 100; pick the numbers once and do not change them

local function provider(smart, gname, add)
  local rec = my_bases.passport_of(smart)   -- nil - not our smart terrain: the provider is called for every smart terrain in the game
  if not rec then
    return
  end
  add(nil, my_bases_jobs.HEADER)            -- the shared [beh@my_bases_general]: not a job by itself
  for _, job in ipairs(rec.jobs) do
    local name = gname .. "_my_bases_" .. job.juid        -- juid is stored in the record: the name does not change between loads
    local text = my_bases_jobs.guard_text(name, job)       -- [logic@<name>] and [beh@<name>], see the how-to
    add({section = "logic@" .. name, job_type_id = TYPE_GUARD}, text)
  end
end

function on_game_start()
  gulag_general.register_job_type(TYPE_GUARD, {prior = 25, precondition = "safe_job_guard", owner = "my_bases"})
  -- before the save's objects load: the smart terrain's on_register (and its load_jobs) will already see the provider
  gulag_general.register_job_provider("my_bases", provider)
end
```

### Rebuilding jobs and deleting a smart terrain

**`smart:reload_jobs()`** (`smart` is `se_smart_terrain`) rebuilds the jobs of a live smart terrain when the addon has changed them. It resets `job_count`, `npc_by_job_section` and the NPCs' jobs, calls `load_jobs` (the providers are called again), then picks a job at once for each NPC of the smart terrain (`select_npc_job(info, true)`). Online NPCs get logic from the new text. `false` means the smart terrain is `disabled` or not on the actor's level (it has no jobs there, they are built on the next load). Nobody calls it for the game's smart terrains.

**`smart_terrain.release_runtime_smart(se)`** is the common procedure to delete a smart terrain created by an addon:

1. the smart terrain's squads leave it (`SIMBOARD:assign_squad_to_smart(squad, nil)`) and find a new target on their own;
2. NPCs on jobs and NPCs heading to the smart terrain lose their job (`unregister_npc`: online NPCs get their own logic back);
3. the owner is reset (`sim_smart.reset_owner`, event `gw_eoc_smart_owner_changed`);
4. the object is deleted (`alife_release`); `gw_eoc` itself removes the owner, the meta and the timers on `server_object_on_unregister`.

`true` means the deletion is requested. `false` and a warning mean `se` is not a smart terrain. Do not call it inside an object's registration (`on_register` of anything, a job provider, `smart_terrain_on_read_params`). The addon removes its own cover areas, records and markers itself. A plugin cannot delete a smart terrain (the plugin's `alife_release` rejects smart terrains), only Lua can.

### Squad spawn points

A new squad of a smart terrain appears at its center. All squads of a smart terrain are created by `simulation_board:create_squad` (through `sim_squad.create_squad`, `alun_utils.create_squad`, the `gw_eoc` plugin → `gw_plugin_sim.squad_create`). The squad object is placed at the smart terrain's position. The NPCs are placed by `sim_squad_scripted:create_npc`, which takes `spawn_vid` or `spawn_point` from the squad section or the smart terrain's cfg. By default (`spawn_point = self`) that is the center of the smart terrain. If the player placed the smart terrain by a wall or in a building, the center may be a bad spot, and NPCs get stuck. A **spawn point provider** returns a different point for its own smart terrains.

| `smart_terrain.*` function | What it does |
|---|---|
| `register_spawn_point_provider(id, fn)` | a provider under a string `id`; the same `id` replaces the function. `false` and a warning: `id` is not a string or `fn` is not a function |
| `unregister_spawn_point_provider(id)` | removes a provider; `true` if it existed |
| `get_spawn_point(smart, squad_section)` | the new squad's point from the providers: `pos, lvid, gvid`; `nil` - no point (the center of the smart terrain). With no providers there are no calls, it returns `nil` at once |

**Provider** `fn(smart, squad_section)` → `position` (`vector`), `lvid`, `gvid`; `nil` - not my smart terrain:

- `smart` is the server object of the smart terrain (`se_smart_terrain`). A provider handles only its own smart terrains (by `smart.id`) and returns `nil` at once for the others. `squad_section` is the new squad's section (a string).
- Providers are asked in registration order, and the first one to give a point wins. A point without a valid AI-map vertex (`lvid` is not a number or is `>= MAX_U32_TYPE_SIZE`), or without a numeric `gvid`, is skipped, and the next provider is asked.
- A provider does not create or delete objects: it works inside squad creation.
- The game's data comes first: `spawn_vid` and a `spawn_point` other than `self`, in the squad section or the smart terrain's cfg, work as before. A squad with `origin` (the waves of the Survival mode, `gw_game_modes`) also works as before, and the provider is not asked.

Who asks:

- `simulation_board:create_squad(smart, section)` without `origin` asks for the point **once**, creates the squad object there, and passes the point to `create_npc(smart, pos, lvid, gvid)`. The squad and its NPCs are in the same point.
- `sim_squad_scripted:create_npc(smart)` in the `spawn_point = self` branch takes the point passed in. Without one, it asks the providers itself (other `create_npc(smart)` calls: `xr_effects` `setup_companion_task`, `ui_debug_main`).
- The `gw_eoc` plugin does not spawn or choose positions itself (it decides when and what, and Lua carries it out), so its squads also go through the provider. The plugin does not need a rebuild.

```lua
-- Squads of your own smart terrains appear at one of the points the player set in the smart terrain's record.
-- rec.spawns = { {x, y, z, lvid}, ... } - points on the AI map; we store lvid in the record: on another level
-- level.vertex_id does not work, and a squad may be created while the player is far away
local function spawn_point_provider(smart, squad_section)
  local rec = my_bases.passport_of(smart)    -- nil - someone else's smart terrain: the provider is called for EVERY smart terrain
  if not rec or not rec.spawns or #rec.spawns == 0 then
    return nil                               -- not ours or no points: the center of the smart terrain, as before
  end
  local pt = rec.spawns[math.random(#rec.spawns)]   -- a random point: squads do not stand inside each other
  -- the position, the AI-map vertex and the graph vertex; the smart terrain's graph vertex works - the points are inside its radius
  return vector():set(pt[1], pt[2], pt[3]), pt[4], smart.m_game_vertex_id
end

function on_game_start()
  -- on a base older than this function squads appear at the center, and the rest works
  if smart_terrain.register_spawn_point_provider then
    smart_terrain.register_spawn_point_provider("my_bases", spawn_point_provider)
  end
end
```

- Put the point exactly on an AI-map vertex: the position is `level.vertex_position(lvid)`, not a ray hit point (otherwise an NPC may appear on a roof above the vertex or inside a wall).
- Keep the point inside the smart terrain's radius (`arrive_dist`), as `gwd_base_building` does: the squad appears already on its own smart terrain.
- A working example is the "Spawn point" job kind of the `gwd_base_building` addon (`gwd_base_building_smarts.script`, `spawn_point_provider`): a random one of the player's smart terrain points, and the log shows `smarts: squad <секция> of <смарт> appears at the spawn point x, y, z (1 of N)`.

### Surge cover: areas

Standard shelters are restrictors from the `[list]` of the `configs\misc\surge_manager.ltx` file, and they are checked only online. An **area** is an addon's "virtual" shelter: a sphere or a box on a level, checked by geometry, with no object. It also works for offline objects. `surge_manager` keeps areas in memory only: the owner registers them again on every load (`on_game_load`).

| `surge_manager.*` function | What it does |
|---|---|
| `register_cover_area(def)` | registers an area, or replaces it (by `id`). `true` or `false, reason`: `"bad_args"` (no `id`, `level` or `pos`), `"no_shape"` (neither `radius` nor `box`) |
| `unregister_cover_area(id)` | removes an area; `true` if it existed |
| `get_cover_area(id)` | a copy: `{id, level, pos, radius}` or `{id, level, pos, box = {x, y, z, yaw}}`; `nil` - no such area |
| `cover_area_at(pos[, level_name])` | the id of an active area that contains the point, or `nil`; without `level_name` it uses the actor's level |

| `def` field | What it means |
|---|---|
| `id` | a unique string, start it with the addon id |
| `level` | the level name (`level.name()`) |
| `pos` | the center, a `vector` or `{x, y, z}` |
| `radius` | a sphere of this radius, m; or |
| `box` | `{x, y, z[, yaw]}`: half the box sizes around `pos`, m, and the rotation around the vertical, rad (`0` by default) |
| `condlist` | (optional) a condlist string, as for the `surge_manager.ltx` shelters: the area gives cover until it returns `false` (checked against the actor) |

What takes areas into account:

- `surge_manager.get_surge_manager():pos_in_cover(pos[, level_of])` checks the standard restrictors first, then the areas. `level_of` is a level name or a graph vertex number (an offline object: `se_obj.m_game_vertex_id`). Without it, the actor's level is used. The surge kill of uncovered objects passes the object's graph vertex, so offline NPCs on other levels are checked against their own level.
- Surge jobs: `job_in_surge_cover` checks `job.cover_pos` if the provider set it (otherwise the point of the job's ALife task, which for a point job is the center of the smart terrain).
- An actor inside an area counts as being in cover (`actor_in_cover`). The "take cover" quest marker still leads to the nearest restrictor: an area has no object to put the marker on.

Limits:

- ALife keeps an offline NPC not at the job point but in the graph vertex of the smart terrain. For an offline garrison to survive a surge, the area must cover that vertex too.
- The squads of a smart terrain with `props.surge <= 0` die in a surge in any case (`check_squad_smart_props`), and an area does not save them. A smart terrain with `surge > 0` is a shelter for **all** squads during a surge. So keep `surge = 0` in the props section, and set `se.props.surge = 1` on the smart terrain object that has an area (after creation and on every load: props are built when the object registers). `gwd_base_building` does this.

```lua
-- A cover for the player's base: a sphere around a point under a roof. Register it again on every load
local function register_cover(rec)
  if not rec.cover then
    return                                    -- this base has no cover
  end
  local ok, reason = surge_manager.register_cover_area({
    id = "my_bases_cover_" .. rec.uid,        -- your own name: another addon will not replace it
    level = rec.level,                        -- the level the smart terrain is on
    pos = {x = rec.cover.x, y = rec.cover.y, z = rec.cover.z},
    radius = rec.cover.r                      -- a sphere; a box: box = {x = 4, y = 2, z = 6, yaw = 0.5}
  })
  if not ok then
    utils.warn("[addon:my_bases] cover %s not registered: %s", rec.uid, reason)
  end
end
```

### Smart terrain name: utils.smart_title

The name of a smart terrain for the player is the translation of its name (`gs(smart:name())`). A runtime smart terrain has a technical name and no translation. So the base game takes the title through `utils.smart_title(smart)` everywhere the player sees it: tooltips of smart terrain and squad markers in the PDA, the factions tab, orders and news about them, the name under the capture bar on the HUD, news (capture, raids, owner change, squad purchases, stashes, sounds), guide dialogs and orders for a smart terrain. Table keys, name comparisons, story ids and debug output still take `smart:name()`.

| `utils.*` function | What it does |
|---|---|
| `smart_title(smart[, def])` | the first non-empty title from the providers. If no provider knows the smart terrain, `def`, and without `def` `GetString(smart:name())`. `smart == nil` gives `""` |
| `smart_title_by_id(id)` | the same by ALife id (`squad.smart_id`, a saved id): a smart terrain from `SIMBOARD.smarts`, otherwise `alife_object(id)`. Not a smart terrain or no object gives `""` |
| `smart_title_by_name(name)` | the same by a smart terrain name saved as a string: a smart terrain from `SIMBOARD.smarts_by_names`. Not registered gives `GetString(name)`, as before |
| `sim_object_title(obj)` | the title of a simulation target: for a smart terrain `smart_title`, for a squad and others `GetString(obj:name())` |
| `register_smart_title_provider(id, fn)` | a provider `fn(smart) -> string` or `nil` (not my smart terrain); the same `id` replaces the function. The form `register_smart_title_provider(fn)` uses the function itself as the id. `false` - `fn` is not a function |
| `unregister_smart_title_provider(id)` | removes a provider; `true` if it existed |
| `utf8_truncate_bytes(s, max_bytes)` | cuts a string to `max_bytes` bytes without splitting a UTF-8 character (a Cyrillic letter is 2 bytes); for player text under a byte limit |
| `utf8_lower(s)` | lowercase of a UTF-8 string: Latin `A–Z` and Cyrillic `U+0400–U+042F` (`А–Я`, `Ё`, `Є`, `І`, `Ї`, `Ў` …); the rest is unchanged. For case-insensitive search: LuaJIT's `string.lower` does not change Cyrillic in UTF-8. `nil` gives `""` |

The standard smart terrains have no providers, so everything is as before for them: `smart_title(smart)` = `GetString(smart:name())`, and `smart_names.get_smart_terrain_name` without a line in `misc\smart_names.ltx` returns the name (it passes it as `def`).

```lua
-- A title from the record: the player's text or a translation string with a number ("Player camp #3")
utils.register_smart_title_provider("my_bases", function(smart)
  local rec = my_bases.passport_of(smart)
  if not rec then
    return nil                                -- not our smart terrain: the next provider or the translation of the name gives the title
  end
  return rec.title or strformat(game.translate_string("st_my_bases_camp_title"), rec.uid)
end)
```

The provider is called for every title, so keep it fast (a table lookup, no iteration over objects).

If the title changed (the player renamed the smart terrain), update the tooltip of its map marker: `sim_smart.show_smart(se_smart)`. The other places take the title again on every display.

### Items in the PDA map marker menu

The menu that opens on a smart terrain or squad marker on the PDA map is built by `pda_pda_flagger.script`. An addon adds its own items there through a provider:

| `pda_pda_flagger.*` function | What it does |
|---|---|
| `register_menu_provider(id, fn)` | `fn(se_obj, add)` is called when the menu of a smart terrain or squad opens. `add(str_id, func)` adds an item: `str_id` is a translation string id, `func()` is the action. The same `id` replaces the function; `false` - `fn` is not a function |
| `unregister_menu_provider(id)` | removes a provider; `true` if it existed |

```lua
-- A "Rename" item for the addon's smart terrains (gwd_base_building_rename.script does this)
function on_game_start()
  -- on a base older than this function there is no item, and the rest works
  if pda_pda_flagger.register_menu_provider then
    pda_pda_flagger.register_menu_provider("my_bases", function(se_obj, add)
      if my_bases.passport_of(se_obj) then     -- only our own smart terrains
        local id = se_obj.id                   -- the id, not the object: the object may disappear before the click
        add("st_my_bases_rename", function()
          my_bases.open_rename_window(id)
        end)
      end
    end)
  end
end
```

The menu is shown only if the object has at least one item.

### Graph vertex: level.game_vertex_id

`level.game_vertex_id(lvid)` is the game graph vertex for an AI-map vertex of the current level (by the cross table: the nearest graph vertex, the one an object placed at that point gets). `65535` (`MAX_U16_TYPE_SIZE`) means the level has no graph or `lvid` is invalid (in a build without `MASTER_GOLD` there is a line `! level.game_vertex_id: ...` in the log). You need it for `alife():create(section, pos, lvid, gvid)`: `gvid` decides how squads arrive at the smart terrain, its level and the simulation distances.

The function exists only in an engine with this change (**the engine needs a rebuild**). Before that, `level.game_vertex_id == nil`. Check that it exists and keep a fallback:

```lua
-- The graph vertex for a point: by the cross table (new engine) or the actor's vertex (rough, but on the same level)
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

## Quests

An addon quest is a Lua table `def` registered in `on_load`. The base game runs it as an ordinary `task_manager` quest: a line in the PDA, news, the standard NPC job dialogs, and a save. A section in `misc\task_manager.ltx` is not required, but it can serve as a basis. Step by step, with examples: "[How to: quests](../howto/quests/)". The implementation is in `gamedata\scripts\gw_tasks.script`.

| Function | Returns | What it does |
|---|---|---|
| `addons.register_task(task_id, def, opts)` | `bool` | registers a quest. `task_id` is a Lua identifier with the `<addon id>_` prefix (otherwise a warning). A duplicate is rejected, and the first registration wins. `opts.owner` is the same as in the other registries |
| `addons.register_task_slots(task_id, n, def, opts)` | `bool` | several simultaneous issues of one quest: registers the quests `<task_id>_1 .. <task_id>_<n>` (`n` is 1..32) with one `def`; `task_id` is the group name, not a quest. Each slot is an ordinary quest (its own save, `status`, `info`, `task.data`, `cooldown`, `gw_task_state` with the slot id). The standard job dialog offers one slot of the group, the first available. Rejection (nothing is registered): a bad name, `n` outside 1..32, an error in `def`, `def.auto_give`, or the group or slot name is taken. Issuing and lookup: `addons.tasks.give_slot` / `slots` / `free_slot` / `slot_of` |
| `addons.register_task_functor(name, fn, opts)` | `bool` | a `title_functor` / `descr_functor` / `target_functor` functor of a section: `fn(task_id, field, value, tsk)` → text (`"title"`, `"descr"`) or an object id (`"target"`). It is put into `task_functor[name]` |
| `addons.register_task_status_functor(name, fn, opts)` | `bool` | a `status_functor` of a section: `fn(tsk, task_id)` → `"complete"` \| `"fail"` \| `"reversed"` \| `nil`; it may set `tsk.stage`. It is put into `task_status_functor[name]` |
| `addons.tasks.*` | — | quest control and reward helpers (below) |

Functors follow the rules of conditions and effects: a name of the base game, of a global or of a script is rejected. Until the module loads, the functor is `pending`. The safe value of a functor on error is `value` (the third argument) for the title and description and `nil` for the target. For a status functor it is `nil`.

### def fields

All fields are optional.

| Field | Meaning |
|---|---|
| `section` | an ltx section of `task_manager.ltx` as a basis (by default the section `task_id`, if it exists; `false` - do not read). The `def` fields override it |
| `title`, `descr` | a string id, text or `fn(task)` |
| `icon`, `prior`, `storyline` | like the section keys |
| `show_objectives` | objective lines under the description (`true`) |
| `news` | "updated" news on a new stage, objective, and readiness (`true`) |
| `ready_title`, `ready_descr` | the look in the "ready to turn in" state (the default description is `st_gw_task_ready_descr`) |
| `givers` | an NPC rule: who offers the quest (none - only auto-issue and code). Specification `{role, faction, relation, story_id, id, name, resting, check, when}`; `role` is a `utils.npc_faction_role` role, `"any"`, `"regular"` (a rank-and-file NPC: no role), `"commander"` (the commander of their squad) or a list; `resting = true \| false` - the NPC's squad is resting at a point (the "rest" action, not in combat). The offer is visible in the standard NPC job dialog or in the shared `gw_task_job_dialog` (for NPCs without a standard one: medics, mechanics, story NPCs). The rules `"any"` (any NPC) and `"giver"` (the NPC who gave the quest) inside `givers` are handled by the offline board (`gw_tasks.append_available_offline`) the same way as by the online dialog |
| `turn_in` | `"giver"` (the same NPC who issued it, by id) \| `"givers"` (the default with `givers`) \| `"any"` \| a rule \| `false` (the default without `givers`: it completes itself when ready) |
| `cancel` | the same and `"turn_in"` (the default) \| `false` |
| `return_target` | the marker in the "ready" state: a target \| `"nearest"` (the default: the issuer, if alive and accepting turn-ins, otherwise the nearest one that accepts) \| `"nearest_any"` (the nearest one that accepts, the issuer has no priority) \| `false`. "Who accepts" is searched on all locations: online NPCs by the `turn_in` rule, offline - simulation squads by the specifications with `role` / `faction` / `relation` (`when` is taken into account) and the objects `story_id` / `id`. A rule function finds only online NPCs. It is recalculated every 5 s and on `refresh` |
| `available` | `fn(task) -> bool`. Called: in the job list - after the `givers` check of this NPC; on issue without `force`; on auto-issue - once per attempt |
| `requires` | `{tasks = {...}, no_tasks = {...}, info = {...}, no_info = {...}, factions = {...}, condlist = "..."}`; `no_tasks` - none of these quests has been turned in or is in progress now (chain branches) |
| `repeatable`, `max_completions`, `cooldown`, `retry` | repeats: one-time by default; the limit of turn-ins; game seconds after the end (or by outcome: `cooldown = {completed = N, failed = M, cancelled = K}`, an outcome missing from the table means no pause); `false` - no new attempts after a failure |
| `next`, `next_on` | a chain: `next = "<id>" \| {"<id>", ...} \| fn(task, result) -> id \| list` - the quests issued after this one ends (`next_on`: `"completed"` by default, `"failed"`, `"cancelled"`, `"end"` or a list). The issue happens on the nearest registry poll (once a second), not inside the end. It works like `addons.tasks.give` without `force` (the conditions of the next one are checked; `"not_ready"` - the attempt is repeated). The issuer is whoever accepted the turn-in, otherwise the issuer of this quest. The queue is in the save |
| `auto_give` | `{on_start = true, event = "<event>" \| {...}, when = fn(task, ...), giver = fn(task), period = ms}`; `period` - attempts by `on_start` and by `when` without `event` no more often than this (the first is immediate; by default once a second) |
| `offer_text`, `complete_text`, `abandon_reason`, `abandon_reply`, `refuse_text` | lines of the standard dialogs: a string id, text or `fn(task, npc)` (otherwise the keys of the section `job_descr`, `task_complete_descr`, `abandoned_reason`, `abandoned_reply`) |
| `stages` | `{{id, title, descr, target, spots, objectives, done = fn(task), on_enter = fn(task), on_leave = fn(task)}, ...}` |
| `objectives` | a short form: a single stage with these objectives. An objective: `{id, text, count (number \| fn(task, obj)), show_count, target, spot = "red_location" \| false, hint (id \| text \| fn(task, id, obj)), optional, hidden (bool \| fn(task, obj)), done = fn(task, obj), on_done = fn(task, obj), latch, reach, fetch, kill, smarts, owner}` - the kinds of objectives are below. `show_count`: `true` - "n/N" for any `count`, `false` - no numbers, not set - when `count > 1`. `count = 0` is not completed by progress (only by `done`, `complete_objective`, `ready`), and the log gets a warning once per issue. The `hint` function is a separate hint for each marker (`id` is the marker's object). `optional` / `hidden` are `true` or `fn(task, obj) -> bool`, asked on every check (an error means `false`): this is how slot objectives are set, when the number of recipients is known only after the issue. Objectives in the current issue after the issue: `task:add_objective` / `remove_objective` (data only; the functions come from `objective_templates`) |
| `objective_templates` | `{[name] = an objective without id}` - the functions and fields of objectives that `task:add_objective` adds after the issue: an objective refers to a template with the field `template = "name"`, and its own fields go on top. They are needed because only the data of an added objective is written to the save, while `def` is registered again in every `on_load` |
| `complete` | a short form: a single stage with no objectives, finished when `fn(task)` is true |
| `target`, `spots` | the main quest marker and extra markers (`{{target, type, hint = id \| text \| fn(task, id)}, ...}` \| `fn(task)`) |
| `target_period` | real-time ms: the result of a target function (`target` of the quest, stage and objective, `kill` / `smarts` / `reach.target`, `fail_if.dead`, `return_target`) is kept this long, and the function is not called again. The cache is reset by a new stage, a completed objective, progress and `task:refresh()`. Without the field, the function is called on every quest check (0.5–1 s) and marker recalculation || `time_limit`, `time_limit_until` | a deadline in game seconds (\| `fn(task)`: called once on issue, after `on_give`; the result is in the save); `"turn_in"` - also after readiness |
| `time_limit_action` | `"fail"` (default) - the deadline passed: failure `"time"`; `"remove"` - quietly remove: the outcome is `"cancelled"` (`on_cancel(task, nil)`, the history says cancelled), with no "Quest failed" news and no `on_fail`, and the player's statistics counters do not grow. Any other value rejects the registration |
| `fail_if` | `{giver_dead = true \| "remove", faction_changed = true, dead = <target>, alarm = true \| NPC rule, attack = true \| NPC rule}`; the same field of a stage (`stages[i].fail_if`) acts only on that stage. `alarm` - an NPC (by the rule) started to treat the player as an enemy (event `npc_on_fighting_actor`), `attack` - the player hit an NPC (`npc_on_hit_callback`); the failure reasons are `"alarm"`, `"attack"`. `giver_dead` - the issuer died or vanished (no object, or the id was taken by another object): `true` / `"fail"` - failure `"giver_dead"`, `"remove"` - quietly remove, like `time_limit_action = "remove"` (the outcome is `"cancelled"`, `on_cancel(task, nil)`, the reason is `task:info().fail_reason`); any other value rejects the registration |
| `fail_when` | `"always"` (default) \| `"active"` - `fail_if` and `fail` only until the quest is ready to turn in (`faction_changed` does not fail a completed quest) |
| `fail` | `fn(task) -> bool \| "reason"[, "remove"]`: the second value `"remove"` is not a failure but a quiet removal with this reason (the outcome is `"cancelled"`, the reason is `task:info().fail_reason`), like `time_limit_action = "remove"` |
| `timers` | `{["<key>"] = fn(task, key)}` - the functions of the timers `task:start_timer(key, sec)`: called once when the timer expires (game time, checked with the quest) |
| `cancel_when_ready` | `true` - cancelling is offered even for a quest that is ready to turn in (where "ready" can become impossible to complete) |
| `turn_in_refuse_text`, `turn_in_refuse` | the "why I won't accept" line (id \| text \| `fn(task, npc)`): the quest is ready, the NPC matches `turn_in_refuse` (a rule; `givers` by default) but not `turn_in`, and there is nothing more to turn in to them - "I completed the quest" gives this line, and the quest does not finish |
| `events` | `{["<event bus event>"] = fn(task, ...)}` - while the quest is active |
| `on_offer(task, npc)`, `on_accept(task, npc) -> bool[, string id]`, `on_decline(task, npc)`, `on_give(task)`, `on_stage(task, id, prev)`, `on_objective(task, id)`, `on_complete(task)`, `on_turn_in(task, npc)`, `on_reward(task, given, npc)`, `on_fail(task, reason)`, `on_cancel(task, npc)`, `on_end(task, result)`, `on_update(task)` + `update_period` (ms) + `update_when`, `on_load(task)` | callbacks. `on_complete` - everything is done, **ready to turn in** (do not confuse it with the section key `on_complete`: that one runs on turn-in). `on_accept` - `false` refuses. `on_reward` - after the reward table, `given` is what was given (below). `on_update` by default (`update_when = "always"`) is also called in the "ready to turn in" state; `update_when = "active"` - only until ready. The failure `reason`: `"time"`, `"giver_dead"`, `"faction_changed"`, `"dead"`, a string from `fail`, `"forced"` |
| `reward` | `{money, items = {section = N, "section"}, one_of = {...}, ammo = N, goodwill = {faction, delta} \| {...}, relation = {faction, with = "actor" \| "<community>", delta} \| {...}, ammo_for = "actor_weapon", ammo_for_packs = N, reputation, rank, info, fn = fn(task, npc)}` \| `fn(task, npc)`; any value may be `fn(task, npc)`. `relation` - the relation of two factions (`game_relations.change_relation`), `ammo_for` - `ammo_for_packs` (1) of packs for the player's weapon at the moment of turn-in. What was given (`on_reward`, `info(id).last_reward`, the log line `task <id> reward: ...`): `{money, items = {[section] = N} (with weapons and ammo), weapon, ammo, ammo_packs, goodwill = {{faction, delta}, ...}, relation = {{faction, with, delta}, ...}, ammo_for, ammo_for_packs, reputation, rank, info}`; for a function reward - `{items = {}}` |
| `remote_ok` | `true` - **an agreement between addons, the base game does not read the field**: the quest can be closed remotely, without an NPC (read by `gwd_task_autocomplete` and `gwd_pda_taskboard`). Set it only if the quest has no item turn-in (`fetch` with `take = "turn_in"`) and no special logic in `on_turn_in`: a remote close will not run it. The `reward` is given without an NPC: `CGeneralTask:give_reward` does not depend on the NPC the player spoke with last (money and items go straight to the player; effects tied to an NPC live in the section key `on_complete` and are not part of this) |

NPC rule: a specification `{role, faction, relation, story_id, id, name, check = fn(npc, task), when = fn(task)}` (all given fields match; `when` is a condition without an NPC: the specification is in effect while it is true, and it is checked on simulation squads too when searching for the "return" marker; `check` needs an online NPC - it is not checked on squads, and a specification with `role` / `faction` / `relation` and `check` finds the squads), an array of specifications (any), or `fn(npc, task) -> bool`. `role`: `"trader"`, `"leader"`, `"medic"`, `"mechanic"`, `"barmen"`, `"unik"`, `"explorer"`, `"any"` or a list; `faction`: `"actor"` (the player's faction at the moment of the check), `"<community>"` or a list; `relation`: `"friend"`, `"neutral"`, `"enemy"`, `"not_enemy"`.

A target (`target`): an object id, a story id, a smart terrain name, `"giver"`, `{id = n}`, `{story = "..."}`, `{smart = "..."}`, an array of these, or a `fn(task)` that returns one of them.

**Objective kinds** (the base game checks them itself; an objective may have several - it is completed when all are completed, and `done` too, if set):

| Objective field | Completed when | Progress, markers |
|---|---|---|
| `reach = {target = <target> \| point = {x, y, z, level = "<level name>"}, radius = 10, stay = 0, stay_real = false, who = <target>, all = false, away = false}` | `who` (the player by default; a squad - by its commander online, otherwise by the squad) is within `radius` m of the nearest object of the target on its level for `stay` **game** seconds without a break (the start is in the save); `stay_real = true` - `stay` in real-time seconds (not in the save: after a load the count starts over); `all` - all of `who`; `away` - the opposite, outside the radius | a marker on `target` (not for `away`); `task:stay_left(id)` - how long is left to stand |
| `fetch = {section = "section" \| {...} \| fn(task), count = 1, take = "turn_in" \| "done" \| false, to = <target>, accept = fn(item, task, obj) \| filter}` | the player has ≥ `count` items of the sections that pass `accept` | "n/N" - the items in the inventory. **Live**: if you sell, the objective is not completed again and the quest returns to its stage (also from "ready"). `take = "turn_in"` (default) - on turn-in `count` pieces go to the turn-in NPC (online) or are deleted; `"done"` - at once on completion (to the NPC `to`, if online), such an objective is not live. Items with `gw_task_item = true` are never given to an NPC - they are deleted: otherwise the quest item would stay with the NPC, and the player could take it off the corpse forever. **`accept`** - which items count, are checked for readiness and are taken (`take`): a function (`item` is a `game_object` in the inventory; an error means `false`) or a filter table, with the fields together (AND): `sections`, `exclude` (a section or a list), `category` / `categories` (values of `utils.item_category`), `kind` / `kinds` (`utils.item_kind`), `min_condition` (`0..1`), `for_weapon` (a weapon section or `fn(task, obj)` → a section: its ammo, scopes, and detachable silencer and grenade launcher - `utils.weapon_parts`). With `section` - both conditions (`accept.sections` narrows `section`); without `section` - all inventory items are candidates (an empty filter is then rejected); a `section` function that returned `nil` - nothing. An unknown filter field or value rejects the registration. Unsuitable items of the same section stay with the player on turn-in. Not counted and not taken with any `accept`: items in the equipment slots 1–3, 5, 7–14 (14 is the item in hands) and on the belt (grenades, slot 4, and the bolt, slot 6, are counted); quest items (`quest_item` / `gw_task_item`) if their section is not named in `section` explicitly (a parcel, a supply crate with an explicit section - as before). Details: [howto](../howto/quests/#which-items-count-accept) |
| `kill = <target>` | all objects of the target are dead or gone (the list is taken on the first check where the target found something; an id given to a new object counts) | "n/N"; markers on the living |
| `smarts = <target>`, `owner = "actor" \| "friend" \| "not_enemy" \| "neutral" \| "enemy" \| "none" \| "<community>" \| fn(owner, smart_id, task)`, `owner_changed = true` | the owner of the smart terrains (`sim_smart.get_smart_owner_state`) is as required: a smart terrain that has counted stays counted (`latch = false` - the owner right now); `owner_changed = true` - a smart terrain counts only if its owner differs from the first one known after the issue (`rec.smarts_from`, save): a change of the player's faction by itself does not complete `owner = "actor"` / `"not_enemy"`; an unknown owner does not count, a vanished smart terrain counts - even one that vanished before the first check (the list is taken once, on the first check where at least one smart terrain of the target was found; vanished ones stay in it, `count = #targets` is reachable). It is checked on every quest check (0.5–1 s), no event is needed | "n/N" (updated in the same check); markers on the ones that have not counted |
| `latch = false` | — | a live objective: it is checked after completion too (until the current stage and in "ready"), and if it is not completed, the quest returns to its stage. An objective with `done` and no kinds: progress is not raised to `count` on completion, completion is decided by `done` (or by progress `add_progress` ≥ `count`) |

### Quest object

The `task` argument of callbacks and `addons.tasks.get(id)`.

| Field, method | What |
|---|---|
| `task.id`, `task.owner`, `task.def` | the name, the addon, the `def` table |
| `task.data` | the issue's data (saved). Outside an issue it is a draft of the next one (`available`, `on_offer`, `on_accept`); in the end callbacks it is the data of the one that ended. You can assign a table (`task.data = {...}`); `owner`, `def`, `prev_data` are read-only |
| `task.prev_data` | the data of the previous (ended) issue: outside an issue and in `on_give` of a new one; during an issue after `on_give` it is `nil`; if the quest was never issued, `nil` |
| `task:status()` | `"active"`, `"ready"`, `"inactive"`, `"cooldown"`, `"closed"` |
| `task:stage()`, `task:stage_index()` | the id and number of the stage (`nil` - not active or ready) |
| `task:set_stage(id_or_number[, {reset = true}])`, `task:next_stage()`, `task:ready()` | a transition (the stage callbacks are called); `reset` - the objectives of the new stage and the following ones are not completed again; `ready` - all stages are passed |
| `task:reset_objective(obj[, keep_progress])` | clear an objective's completion (and its progress, unless `keep_progress`); if its stage is earlier than the current one, the quest returns to it |
| `task:add_objective(obj[, stage])`, `task:remove_objective(obj)`, `task:has_objective(obj)`, `task:objective_ids([stage])` | objectives of the current issue after the issue: add an objective (`obj` is an objective table with `id`, data only: strings, numbers, booleans, tables; functions - `template = "name"` from `def.objective_templates`; `stage` is an id or number, `nil` - the current one; a required objective on a passed stage returns the quest to it) → `bool`; remove an objective (an added one or one from `def`; a stage with no objectives left is passed) → `bool`; whether the objective exists; the ids of a stage's objectives \| `nil`. They are saved with the issue, and the next issue has the `def` objectives again. Details: "[How do you add or remove an objective after the issue?](../howto/quests/#how-do-you-add-or-remove-an-objective-after-the-issue)" |
| `task:progress(obj)` | `n, count`; outside an issue `n = 0` (the progress of the previous one is in `info(id).progress`), `objective_done` is `false` |
| `task:add_progress(obj, n)`, `task:set_progress(obj, n)`, `task:complete_objective(obj)`, `task:objective_done(obj)` | objective progress |
| `task:complete()`, `task:fail(reason)`, `task:cancel()` | finish (with reward), fail, cancel |
| `task:giver_id()`, `task:giver()` | the issuer: the id and the `game_object` (online) or `nil` |
| `task:given_at()`, `task:elapsed()`, `task:time_left()`, `task:set_time_limit(sec)` | the `CTime` of the issue, seconds since the issue, until the deadline; a new deadline counted from the current moment (`nil` - no deadline) |
| `task:mark_time(key)`, `task:since(key)` | a time mark in `task.data` and the seconds since it |
| `task:text(id, ...)`, `task:news(text, icon)` | a translation with substitution; a PDA news item with the quest title (before the PDA quest is created - in `on_give`, `on_accept` - the title from `title`) |
| `task:return_target()` | the id the "return" marker is on (`return_target`; cached for 5 s) \| `nil` - the quest is not active or there is nobody to turn in to. It is calculated before readiness too |
| `task:refresh()`, `task:info()`, `task:general()` | recalculate the text and marker now; a copy of the state; the base game's `CGeneralTask` |
| `task:give_quest_item(section, n, {remove = "end" \| "fail" \| false})` | a quest item: give `n` pieces (→ given), remove at the end of the issue (`"end"` - any end, the default; `"fail"` - failure and cancel; `false` - leave it). A section without `quest_item = true` gives a warning (it can be dropped and sold); with `story_id` and `n > 1` - a warning |
| `task:quest_items()`, `task:item_count(sections[, filter])`, `task:take_items(sections, n, npc[, filter])` | `{[section] = given and not taken}`; how many items of a section (or list) the player has; take `n` - to the NPC (a `game_object` or an online id), otherwise delete (→ taken). `filter` - only the matching ones: `fn(item) -> bool` or a `fetch.accept` filter table; with it `sections = nil` - any sections. As with `fetch`: without worn items (equipment slots, belt) and quest items of unnamed sections |
| `task:spawn_squad(section, smart, {cleanup, companion, keep, target, restore})` | a squad on a smart terrain (name, id or a smart terrain target), it belongs to the issue: it stands on the smart terrain (held, as with `send_squad`; `target` - goes to this smart terrain and stands there), `companion` - follows the player to the end (`keep` - and after). At the end: `cleanup = "end"` (default; with `companion` + `keep` - `false`) - deleted, `"fail"` - on failure and cancel, `false` - goes into the simulation. An online squad is deleted when it goes offline. `nil` - no section, no smart terrain, no free ids |
| `task:spawn_object(section, place, {cleanup, parent})` | an object (an item on the ground, an NPC, a physics object): the place is `"actor"` (default), a target (the position of its object) or `{pos = {x, y, z}, lvid, gvid}`; `parent` - into the object's inventory. `cleanup` - as for a squad |
| `task:track(id, {cleanup})`, `task:release(id)`, `task:objects()` | take an existing object into the issue (`cleanup = false` by default); delete an issue object now; the ids of the issue's objects |
| `task:follow(id, {keep, cleanup})`, `task:unfollow(id)`, `task:send_squad(id, smart \| "actor"[, {restore = true}])` | a squad (or an NPC's squad) follows the player to the end of the issue; stops; goes to a smart terrain and stays there to the end (`"actor"` - chases the player: an ambush, a pursuit; `nil` - into the simulation now, with no target). The hold is the mark `__gw_keep_target` (`utils.send_squad_to_smart` / `send_squad_to_actor`): the `gw_eoc` plugin counts the squad as a hunter (flags `0x4000 \| 0x8000`) and does not clear its `scripted_target`. The pinning is not written to the squad's save - the base game sets it again after a load (the first actor update) from the quest record; a squad with someone else's `scripted_target` (a companion, a hunter) is not touched. `restore = true` - on release (`send_squad(id, nil)`, the end of the issue) the squad's simulation target becomes the smart terrain where it stood before pinning; `send_squad(id, nil, {restore = true})` - release it that way now. A pinned squad is not packed into a garrison (`sim_garrison_pack`) and does not take part in offline combat (the meta-fight `sim_offline_control`, paired skirmishes) - like any squad with `scripted_target` |
| `task:start_timer(key, sec)`, `task:stop_timer(key)`, `task:timer_left(key)` | an issue timer in game seconds (the function is `def.timers[key]`), saved; the time left \| `nil` |
| `task:distance_to(target[, who])`, `task:stay_left(obj)` | the distance (m) from `who` (the player) to the nearest object of the target on its level \| `nil`; how much longer to stand for `reach.stay` (game seconds or, with `stay_real`, real seconds) \| `nil` |

### addons.tasks.*

| Function | Returns |
|---|---|
| `give(id, opts)` — `opts = {giver_id, force = true}` | `true` \| `false, reason`: as for `is_available` (without `force`), `"active"`, `"no_actor"` (no actor: `on_load`, the main menu), `"ended"` (`on_give` / `on_enter` ended the issue themselves - there is no quest in the PDA), `"engine"`. A `task.data` draft that was not touched for more than a second is discarded. The base game's issue of a registry quest (`xr_effects.give_task`, `task_manager:give_task`) goes here too, with `force = true` |
| `get(id)` | the quest object \| `nil` |
| `status(id)` | as `task:status()`; `"unknown"` - no registration and no record |
| `is_registered(id)`, `is_ready(id)` | `bool`: the quest is registered (`register_task`); the quest is ready to turn in (`status(id) == "ready"`) |
| `info(id)` | a copy of the state: `active`, `stage`, `stage_id`, `progress`, `done`, `data`, `given_at`, `giver_id`, `actor_faction`, `time_limit`, `times_given`, `times_completed`, `times_failed`, `times_cancelled`, `last_result`, `last_end`, `last_reward` (what was given on the last turn-in), `status` \| `nil` |
| `is_available(id)` | `true` \| `false, "unknown" \| "active" \| "closed" \| "cooldown" \| "not_ready" \| "requires" \| "available"`; `"not_ready"` - the simulation is not initialized (`sim_brain.initialized`): `auto_give.on_start` / `when` wait for it |
| `list(filter)` — `{owner = "<addon>", status = "active" \| {...}}` | an array of ids |
| `ready(id)`, `complete(id)`, `fail(id, reason)`, `cancel(id)`, `set_stage(id, stage, opts)`, `add_progress(id, obj, n)`, `set_progress(id, obj, n)`, `complete_objective(id, obj)`, `reset_objective(id, obj, keep_progress)`, `refresh(id)`, `return_target(id)` | as the object methods |
| `add_objective(id, obj, stage)`, `remove_objective(id, obj)`, `has_objective(id, obj)`, `objective_ids(id, stage)` | as the quest object methods |
| `give_slot(group, opts)` | slots (`register_task_slots`): give the first free slot (status `"inactive"`: not issued, not in `cooldown`, not closed); `opts` - as for `give` → a slot id \| `false, reason`: `"unknown"` (no such group), `"full"` (no free one), otherwise the `give` reason for that slot |
| `slots(group[, status])`, `free_slot(group)`, `slot_of(id)` | the ids of the group's slots in order (`status` - as in `list`, `nil` - all; no such group - `{}`); the first free slot \| `nil`; the group name and slot number \| `nil` (not a slot) - for `gw_task_state` handlers |
| `stage(id)`, `progress(id, obj)`, `give_from(id, giver_id, force)`, `list_by(owner, status)` | flat calls (arguments without tables, the main one is the first value; the plugin calls them too through `script_call`, "[Addon quests from a plugin](../../plugins/api/script/#addon-quests-from-a-plugin)"): the id of the current stage of an active quest \| `nil`; `n, count, done` of an objective of the current issue (`0, 0, false` - none); give → `"ok"` \| the refusal reason (as the second value of `give`); the ids of the addon `owner`'s quests with status `status` (`nil` - any) |
| `give_money(n)`, `give_item(section, n)`, `give_random_item(list, n)`, `give_weapon(list_or_section, packs)`, `weapon_ammo(section)`, `change_goodwill(faction, n)`, `news(title, text, icon)` | rewards and news (no such section - a warning and `false` / `nil`). `give_weapon` → the weapon section and the section of the ammo given (`nil` - no ammo) |
| `npc_role(npc)`, `npc_matches(npc, rule[, task])`, `nearest(ids)`, `format_time(sec[, {dot = false}])` | the NPC's role (`nil` - rank-and-file, the rule `role = "regular"`), a rule check (with the roles `"regular"` / `"commander"` and the field `resting`), the existing object nearest to the player, "1 д. 5 ч. 0 мин."; `{dot = false}` - without the trailing dot ("1 д. 5 ч. 0 мин") for strings that have their own dot after `%s` ("Осталось времени: %s.") |
| `nearest_n(ids, n)` | the `n` existing objects nearest to the player (the nearest first) |
| `give_quest_item(id, section, n, opts)`, `is_quest_item(item_or_section)` | as `task:give_quest_item` of an active quest (→ given, `0`); `quest_item = true` on a section |
| `item_count(sections[, filter])`, `take_items(sections, n, npc[, filter])` | the player's items of a section or list: how many; take (an online NPC - to them, otherwise delete) → taken. `filter` and the exceptions (worn items, quest items of unnamed sections) - as for `task:item_count` |
| `item_matches(item, filter)` | the item (a `game_object` or a section; for a section `min_condition` is not checked) matches the `fetch.accept` filter table → `bool`; a bad filter gives `false` and a line in the log |
| `actor_weapon()` | the player's weapon section (active slot 2/3, otherwise 3, otherwise 2) and the first `ammo_class` \| `nil` |
| `actor_in_combat(rule)` | the id of an online NPC whose best enemy is the player (by the rule; `nil` - any) \| `nil` |
| `distance(a, b)`, `change_relation(faction, with, delta)` | the distance (m) between objects on the same level \| `nil`; the relation of two factions (`"actor"` - the player's faction) |
| `is_actor_side(v)` | `v` (an id, a `game_object` or a server object) is the player or a member (or the squad itself) of a companion squad (`axr_companions.companion_squads`: bought, given by a quest, hired) |
| `nearest_by_level(ids[, rings = 3])` | the nearest from the list by transitions: the nearest location that has objects from the list (`utils.nearest_level`, ring 0 is the player's location), and on it the one nearest to the player → `id, ring`; none in the rings - the nearest on the global map → `id, nil`; no objects - `nil` |
| `reward_text(reward[, task[, {dot = false}]])` | the reward as text for lines (one `%s` substitution): money (`st_gw_task_reward_money`), items by `inv_name` (an array - in order, then sections, a number - `st_gw_task_reward_count`), `one_of` (one section - the name, several - `st_gw_task_reward_one_of`), joined with ", " and "and". `reward = nil` - the reward of the quest `task`; reward functions are called as `(task, nil)`, as on turn-in (an `items` function that picks items once into `task.data` will name the same ones). `ammo`, `goodwill`, `relation`, `rank` are not part of the text; a function reward gives `""`; `{dot = false}` - without the trailing dot |
| `item_name(section)`, `names_text(sections)`, `join_text(texts)` | an item name (`inv_name`; no such section - the section itself); the names of a list in one string ("A", "B" and "C"); texts joined with ", " and "and" (`st_gw_task_list_and`) |

The event bus event `gw_task_state(task_id, state, stage, owner, prev, reason)` - the state of a registry quest changed: `state` is `"active"` (issued, a new stage, a return from "ready"), `"ready"`, `"completed"` \| `"failed"` \| `"cancelled"`; `stage` is the stage id (`nil` - ready to turn in); `prev` is the previous `"active"` \| `"ready"` (`nil` - an issue); `reason` is the failure or quiet-removal reason. It arrives after the quest callbacks. An issue that ended inside `on_give` and a save load do not produce events. Details: "[How do you find out that a quest changed state](../howto/quests/#how-do-you-know-a-quest-changed-state-the-gw_task_state-event)".

`utils` helpers for quests: `npc_faction_role`, `squad_role`, `is_faction_npc_role`, `level_neighbours`, `nearest_level`, `level_bases`, `weapon_ammo`, `nearest_faction_squad(faction, role, level_id)` (the nearest squad of a role on one location), `faction_squads(faction, role, level_id)` (the squads of a role with members on all locations or on one), `is_faction_leader_dead(faction)` (the leader died: the flag of the PDA factions tab), `create_companion_squad(section, smart_name)`, `make_companion_squad(squad)` / `dismiss_companion_squad(squad)` (an existing squad follows the player / stops), `send_squad_to_smart(squad, smart \| nil)` (holds the squad on a smart terrain: the mark `__gw_keep_target`, not in the save; `nil` - remove), `send_squad_to_actor(squad)` (the squad chases the player, the same mark; to remove - `send_squad_to_smart(squad, nil)`), `object_position(id)` → `position, level_id`, `object_distance(a, b)`, `actor_item_count(sections[, filter[, opts]])`, `take_actor_items(sections, n, npc[, filter[, opts]])` → `taken, {[section] = n}` (`filter` is `fn(item) -> bool` or an `item_filter` table; with it `sections = nil` - any; `opts = {skip_equipped = true, skip_quest = true}` - without items in the equipment slots and on the belt and without quest items of unnamed sections, as for quests; without `opts` - the whole inventory), `level_smarts(level_id, pred)` → `ids, complete`, `level_resources(level_id)`, `level_lairs(level_id)`, `nearest_level_smart(level_id, pred)` → `id, m`, `actor_near_smart(id, m = 100)`, `faction_stat(faction, key)` → `value, known` (`sim_factions.faction_information`: `resource_count`, `base_count`, `total_power`…), `spawn_attack_squad(from_id, faction, target_id, {section, news, lastline})` → the squad `id` \| `nil, "no_smart" \| "no_target" \| "no_section" \| "not_created"` (an attack as in the game; on `"no_section"` the third value is the section that is missing from `system.ltx`, or `nil` - the faction has no attack section), `squad_removed_by_packing()` (in `squad_on_remove`: the squad was packed into a garrison, not killed), `smart_garrison(smart_id[, faction])` → `{squads = {id, ...}, packed = {{section, faction, npc_count, power, role}, ...}, npc_count}` (the garrison of a smart terrain: the squads standing on it and those packed by `sim_garrison_pack`), `smart_service_squad(smart_id, role[, faction])` → `id` \| `nil, true` (only a packed one exists - it returns with the garrison, with a new id) \| `nil, false`, `leaders_enabled()` (leaders were not turned off at game creation), `mutants_enabled()` (mutant spawn is enabled in the game settings: `mm_options` `enable_spawn_mutants`), `faction_has_npc_leader([faction = "actor"])` (the faction has a living NPC leader: leaders are enabled, there is a leader record without the dead flag, and the leader is not the player; the leader's squad is not checked - it may be packed with the garrison), `actor_is_faction_leader([faction = "actor"])` (the faction's leader is the player: the infoportion `actor_leader_<faction>` - bought the leadership or killed the leader and took their place - or the player's name equals the leader's name in the Faction Editor, the game was started as the leader), `enemy_leader_squads([faction = "actor"])` → `ids, {[id] = faction}` (the squads of the living leaders of hostile factions; leaders turned off - empty), `item_category(item_or_section)` → `"weapon"`, `"grenade"`, `"explosive"`, `"outfit"`, `"helmet"`, `"artefact"`, `"ammo"` (by class) \| `"medical"`, `"food"`, `"quest"`, `"addon"`, `"ammo"` (grenade launcher grenades), `"consumable"`, `"misc"` (by the section's `debugger_category`; a grenade launcher is `"addon"`) \| `nil`, `item_kind(item_or_section)` → the category, refined for weapons (`"knife"`, `"pistol"`, `"smg"`, `"shotgun"`, `"rifle"`, `"sniper_rifle"`, `"heavy"`, otherwise `"weapon"`) and attachments (`"scope"`, `"silencer"`, `"grenade_launcher"`), `weapon_parts(weapon_section)` → `{[section] = "ammo" \| "scope" \| "silencer" \| "grenade_launcher"}` \| `nil` (compatible ones, as in the engine's inventory), `item_filter(filter)` → `fn(item) -> bool` \| `nil, reason`, `item_matches(item, filter)` (the filter fields are as for `fetch.accept`), `hire_smart_trader(smart_id, {role = "mechanic", pay = false})` → `true` \| `false, "no_smart" \| "lair" \| "has_npc" \| "no_money"`, `smart_trader_cost(role)`; a faction is `"actor"` or a community. `level_bases(level_id)` → `ids, complete` (`false` - `sim_brain` is not initialized). The owner of a smart terrain: `sim_smart.get_smart_owner(id)` → a faction \| `nil`; `sim_smart.get_smart_owner_state(id)` → `owner, true` or `nil, false` - the owner state is unavailable (no `gw_eoc`, the export failed).

Quest items: a section with `quest_item = true` - the engine does not let you drop, sell, give away, or put it into a crate or a corpse. For its own items the base game uses `[gw_task_item]` (`configs\misc\items\gw_task_items.ltx`: `quest_item`, `can_trade = false`, `gw_task_item = true`). An item with `gw_task_item = true` that was given by `task:give_quest_item` in an active quest cannot be used (`on_before_item_use` is cancelled, the news `st_gw_task_item_no_use`). Give items with `gw_task_item = true` only through `task:give_quest_item`: the base game's safeguard, after a load (the first actor update) and every 10 s, takes from the player such items beyond those accounted to quests (running issues and ones left by `remove = false`): ones taken from a corpse, left over from an end without an actor, or given bypassing `give_quest_item`. Issue objects, timers, quest items and the `next` queue are stored in the quest record (save). The quest items and objects of an orphan quest (the addon was removed) are removed by a poll after the load. The marker type `yellow_location` is a yellow marker, like `red_location` / `green_location` (`map_spots.xml`, `_16`). `addon_reload` removes the subscriptions of the addon's modules (`RegisterScriptCallback`) itself (by the handler's environment); the quest's `events` field is a subscription for the time the quest is registered.

Safe values on an error in a `def` function: NPC rules (and the `when` of specifications), `available`, `when`, `done`, `complete`, `fail`, the `owner` function of `smarts` objectives - `false`; `next`, `fetch.section`, `timers` - nothing; `fetch.accept` - `false` (the item does not count); a filter's `for_weapon` function - nothing (no item counts); `on_accept` - `false`; texts - the default text; objectives and markers - none, a `hint` - no hint; callbacks, `events`, `reward`, `on_reward` - nothing. `addon_reload` removes the registration, and the quest's state stays. A quest in a save with no registration and no section (the addon was removed) is not created, and its PDA line fails. The save is `m_data.gw_tasks`, together with the `task_manager` quests.

## HUD widgets, encyclopedia, PDA markers, item menu

### HUD widgets

A permanent HUD element of an addon (a clock, a compass, a need bar, an indicator): the base game keeps the window in the HUD rendering while the actor is on a level. It creates the window at the start of a level, removes it on exit to the menu, on a level change and on a save load, and creates it again on the next level. The implementation is `gw_hud_widgets.script`.

```lua
-- gamedata\scripts\my_hud_main.script (the [lua] entry of the my_hud addon)
-- In configs\ui\my_hud.xml - the my_hud_clock node with a child text (CUITextWnd).

-- create: the widget window. Called at the start of every level (the previous level's window is already deleted by the engine),
-- so the window is created anew each time, and there is no need to cache it in the module.
local function create(id)
  -- addons.hud_window: an empty full-screen window (HUD coordinates 1024x768) and the parsed XML,
  -- without your own CUIScriptWnd class
  local wnd, xml = addons.hud_window("my_hud.xml")
  xml:InitStatic("my_hud_clock", wnd)
  wnd.text = xml:InitTextWnd("my_hud_clock:text", wnd)
  return wnd
end

-- update: refresh the window. delta_ms is the time since the previous frame; called no more often than period
local function update(wnd, delta_ms, id)
  local h, m = level.get_time_hours(), level.get_time_minutes()
  -- the format is a translation string (st_my_hud_clock = "%02d:%02d"), not a literal in the script
  wnd.text:SetText(strformat(game.translate_string("st_my_hud_clock"), h, m))
end

-- visible: whether to show it now. update is not called for a hidden window
local function visible(id)
  return addons.options.get("my_hud:show_clock") ~= false
end

function on_load(ctx)
  addons.register_hud_widget{
    id = "my_hud_clock",  -- start the id with "<addon id>_"
    create = create,
    update = update,
    visible = visible,
    period = 1000,        -- ms between update / visible calls; 0 - every frame
    order = 100           -- a smaller order is created earlier and drawn lower
  }
end
```

| `def` field | What it is |
|---|---|
| `id` | a unique id; a repeat is rejected (the first registration wins), as is an `id` that is not a string or a `create` / `update` / `visible` that is not a function. Without the `<addon id>_` prefix - a warning |
| `create(id)` | required: return a `CUIScriptWnd` window. `nil` - there is no widget on this level (`state = "no_window"`) |
| `update(wnd, delta_ms, id)` | optional: refresh the window |
| `visible(id)` | optional: `true` - show, otherwise hide; `update` is not called for a hidden window |
| `period` | ms between `update` and `visible` calls; `0` or none - every frame; not a number or `< 0` - rejected |
| `order` | the creation order at the start of a level: a smaller one is drawn lower; `10000` by default; a widget registered during a level goes on top of the others |

- **When to register** - in `on_load`. Registering during a level also works: the window appears at once.
- **Frame.** `update` and `visible` are called from the `actor_on_frame` event (every frame outside pause). On an old engine without it, they are called from `actor_on_update` (about 5 times a second). The subscription exists only while there is a widget with `update` or `visible`. There are no calls in pause and in the main menu. Make `period` larger: text once a second, a bar every 100–250 ms.
- **Errors.** `create`, `update` and `visible` are called in protected mode. A Lua error writes `! [addon:<id>] HUD widget '<id>' ... failed:` with a stack to the log, plus the warning `... the widget is off until the next level`: the widget is removed from the HUD until the next level (`state = "failed"`), and the game goes on.
- **Reload.** `addon_reload <id>` removes the addon's widgets (by owner or by a function from its module), and the new `on_load` registers them again - the windows are on the HUD at once.
- `addons.unregister_hud_widget(id)` - remove a widget, and the window leaves the HUD; `true` - the widget existed. `addons.hud_widget(id)` - the window on the HUD right now, or `nil` (no level, `create` returned `nil`, the widget failed): you can update the window from your own events instead of from `update`. `addons.hud_widgets()` - a list `{id, owner, order, period, state, reason, shown}` for diagnostics.
- Widget windows do not hide themselves in the inventory, the PDA and dialogs - like the base game's HUD windows. If you need to hide them, check that in `visible`.

This is only the Lua part. The native counterpart for plugins (`hud_text_set` / `hud_text_clear`) is a separate Plugin API task.

### On-screen notifications

An addon's pop-up notification: a card (a title, a line of text, an icon) and, optionally, a large banner caption. The implementation is `gw_notify.script`, the markup is `configs\ui\gw_notify.xml` and its 16:9 pair `gw_notify_16.xml`.

What the player sees:

- **The card** slides in from the bottom right, from beyond the right screen edge to the left (slowing toward the end), stays for `duration` ms, slides back out to the right and fades. Up to 3 cards are on screen at once, in a stack: the new one at the bottom, the old ones smoothly rise; the rest wait in a queue.
- **The banner** (`opts.banner`) is a strip across the full width of the screen at the top: it fades in, stays and fades out. Banners go one at a time, the rest wait.
- Notifications work **both in the game and in the main menu** and are drawn **on top of the whole interface** - the HUD, the main menu and all their windows (the engine's top layer `main_menu.overlay_add`, see below). They do not take the keyboard. A left click on a card (when the cursor is visible) goes to the notification, not to the window under it - see "Click".

```lua
-- gamedata\scripts\my_mod_main.script (the [lua] entry of the my_mod addon)

function on_load(ctx)
  -- a notification type: the default title, icon and color for all displays of this type
  addons.register_notification{
    id = "my_mod_done",                -- start the id with "<addon id>_"
    title = "st_my_mod_done_title",    -- a string id or ready text
    icon = "ui_inGame2_my_mod_icon",   -- the default icon texture
    accent = "success",                -- "default" | "success" | "warning"
    duration = 6000                    -- ms; none - 5000
  }
end

-- display: a card at the bottom right and a banner at the top
function on_task_finished(name)
  local n = addons.notify("my_mod_done", {
    text = name,                       -- the card line
    banner = "st_my_mod_done_banner",  -- no field - no banner
    data = name,                       -- for on_click: n.data
    on_click = function(n)             -- a left click on the card
      my_mod_ui.open_task(n.data)
      n.dismiss()                      -- remove the card
    end
  })
end
```

| `def` field (`addons.register_notification(def, opts)`) | What it is |
|---|---|
| `id` | required: a unique type id; a repeat is rejected (the first registration wins). Without the `<addon id>_` prefix - a warning |
| `title` | the card title: a string id from `text\<language>\` or ready text |
| `icon` | the default icon texture |
| `accent` | the color of the card title and the banner text: `"default"` (default), `"success"` (green, and on the card also green stripes), `"warning"` (orange). An unknown value gives a warning and `"default"` |
| `duration` | how many ms the card stays on screen; `5000` by default. Not a number or `<= 0` - rejected |
| `sound` | the sound when the card appears: a sound path (`device\pda\pda_tip` by default) or `false` - no sound |
| `on_click` | `function(n)` - a left click on a card of this type, `n` is the notification (see below). No field - a click removes the card. Not a function - rejected |

| `opts` field (`addons.notify(type_id, opts)`) | What it is |
|---|---|
| `text` | the card line: a string id or ready text |
| `title`, `icon`, `duration` | replace the type's values for this display |
| `banner` | the banner text at the top (a string id or ready text); no field or an empty string - no banner. The color is the type's `accent` |
| `sound` | `false` - this display has no sound; otherwise the type's sound plays |
| `on_click` | `function(n)` - a click on this card instead of the type's `on_click` |
| `data` | anything for `on_click`: it goes into `n.data` |

- **The `"default"` type** is registered by the base game and available to anyone without registration: `addons.notify("default", {text = ...})` (or `addons.notify(nil, ...)`). It cannot be removed.
- **Return.** `addons.register_notification` returns `true` / `false` (no `id`, a repeat, a wrong `duration`, `on_click` is not a function; the reason is in the log as `[gw_notify] addons.register_notification: ...`). `addons.notify` returns the notification `n` itself if it was put in the queue; `false` - an unknown type (`addons.notify: unknown type [...]`), `on_click` is not a function, or there is nowhere to draw (an old engine outside a level).
- **The notification `n`** is a table `{type, title, text, icon, data, dismiss()}`: `type` is the type id, `title` / `text` / `icon` are what is shown, `data` is `opts.data` as is. `n.dismiss()` (or `addons.notify_dismiss(n)`) removes it: a card on screen slides out to the right, and a notification in the queue is simply removed; `true` - there was something to remove, `false` - it is already sliding out or gone. `dismiss` does not touch the banner of this display.
- **Click.** A left click on a card (when the cursor is visible: the main menu, the PDA, the inventory and other windows) calls the notification's `on_click(n)` - from `opts`, otherwise from the type. With no `on_click` the card just slides out (as with the `"default"` type). The handler decides itself whether to remove the card: without `n.dismiss()` it stays until the end of `duration`. `on_click` is called in protected mode: an error gives the line `[addon:<id>] notification '<type>' on_click failed:` in the log, and the game goes on. A click on a card does not pass through to the window under it; a click on a sliding-out card does nothing.
- **Hover.** While the cursor is over a card, its time does not run: the card will not slide out while the player reads it.
- **The owner** follows the general rule (`opts.owner` → the addon whose `on_load` is running now). If you register the type not in `on_load` (for example, on the first display), pass `{owner = "<addon id>"}`. `addon_reload <id>` and a failed `on_load` remove the addon's types; its notifications in the queue are removed, and the cards on screen live out their time.
- `addons.unregister_notification(id)` - remove a type; `true` - the type existed (`"default"` - always `false`). `addons.notify_clear()` - remove all notifications and queues from the screen at once. `addons.notifications()` - a list of types `{id, owner, accent, duration, sound, on_click}` for diagnostics.
- **An old engine** without `main_menu.overlay_add`: the notification window goes to the HUD (`get_hud():AddDialogToRender`) - only in the game and under the menu windows; in the main menu `addons.notify` returns `false`. An addon that needs compatibility with an old base game checks `type(addons.notify) == "function"` (an example is the base game's `gw_achievements_ui.script`, the functions `notify_ready` / `notify_unlock`: without `addons.notify` - a PDA news item).

**The engine's top window layer: `main_menu.overlay_add`.** The `main_menu` module (`ui_export_script.cpp`, the class `CUIScriptOverlay` in `xrGame/MainMenu.h`) gives scripts a window layer above the whole interface: it is drawn every frame after the level with the HUD, the main menu and all their dialogs (below only the tutorial hints and the cursor) - the same in the game and in the menu.

- `main_menu.overlay_add(wnd)` → `true` / `false` - put a window (`CUIWindow` / `CUIScriptWnd`) into the layer, on top of those already there; the engine calls its `Update` and draws it every frame (except the frames of the loading screen and the save screenshot). `false` - there is no main menu yet (game start, the addons' `on_load`): the window is not in the layer, call it later. A window that is already in the layer is raised to the top.
- `main_menu.overlay_remove(wnd)` - remove a window from the layer. `main_menu.overlay_contains(wnd)` - `true` if the window is in the layer.
- The window belongs to Lua: **the script keeps a reference to the window** while it is in the layer (otherwise the garbage collector will delete the window). The layer is **reset when the Lua state restarts** - after it you need to add the windows again. An empty layer costs nothing.
- **Mouse.** The layer receives the press and release of mouse buttons before the main menu and the open windows (`CUIScriptOverlay::OnMouseAction`, called from `UIDialogHolder.cpp`), but a press only when the cursor is visible (the menu, the PDA, the inventory; in pure gameplay clicks do not go to the layer). Windows are checked from top to bottom: if a press hits a visible and enabled (`Enable(true)`) window of the layer, the layer takes it and the release of that button too, and the click does not work under the window. A click that misses the layer's windows goes on as usual. The wheel, mouse movement and the keyboard do not go to the layer. To keep a window from catching clicks, disable it: `wnd:Enable(false)`.
- For notifications, call `addons.notify` rather than the layer directly: the layer is for your own "on top of everything" windows.

### PDA encyclopedia

The articles are in `configs\plugins\encyclopedia.ltx` (how to add one: "[How do you add an article to the PDA encyclopedia?](../howto/pda/#how-do-i-add-an-article-to-the-pda-encyclopedia)"). The implementation is `dxr_encyclopedia.script`.

```lua
-- The player found a note: unlock the article without switching to it (the base game sends the PDA news itself)
local function on_note_found()
  local ok, why = addons.encyclopedia_unlock("encyclopedia_characters_my_npc", {select = false})
  if not ok and why == "unknown" then
    -- the article is not in encyclopedia.ltx: a typo or the mod_*.ltx patch did not connect
    utils.debug("[my_addon] no article encyclopedia_characters_my_npc")
  end
end

-- The "More" button: open the PDA on this article
local function show_article()
  addons.encyclopedia_show("encyclopedia_characters_my_npc")
end
```

- `addons.encyclopedia_unlock(section, opts)` → `true` - the article is unlocked now; `false, reason`: `"unlocked"` - already unlocked, `"unknown"` - no such article (or `section` is not a non-empty string - then also a warning), `"all_unlocked"` - no locked ones left (checked first: even for an already unlocked one), `"no_game"` - no game. `opts.silent = true` - no PDA news, `opts.select = false` - the encyclopedia tab does not jump to the article.
- `addons.encyclopedia_is_unlocked(section)` → `bool` (with the infoportion `guide_cheated` all are unlocked).
- `addons.encyclopedia_show([section])` → `bool`: the PDA on the encyclopedia tab with the article selected (a locked one - with the text "locked"); `false` - as for `pda_open_tab` (no game, scenario mode).
- The list of unlocked ones is stored in `xr_statistic.actor_statistic.guide_articles` (save); old saves keep it as an array, new ones as a set `{[article] = true}`, and both are read.

### Marker hint after a load

`level.map_set_spot_hint_provider(id, type, "module.function")` builds a marker hint with a function on display, but it does not write the provider to the save: after a load the marker shows the last built text until the owner sets the provider again (see "[Markers on the PDA map](../../plugins/api/feedback/#pda-map-marks)"). `addons.map_spot_hint_provider` does the same and remembers the provider in the save (`m_data.gw_map_spot_providers`, `gw_map_spots.script`): on the first actor update after a load the base game sets it again, if the object still has the marker.

```lua
-- my_stash_marks.script: a stash hint with an item count that changes
function stash_hint(object_id)
  -- called on hovering the marker, no more often than once per 400 ms; return a string id or ready text
  return strformat(game.translate_string("st_my_stash_hint"), count_items(object_id))
end

local function mark_stash(id)
  -- the engine saves the marker: the treasure type has the store attribute (see howto\pda.md)
  level.map_add_object_spot_ser(id, "treasure", "st_my_stash")
  -- the provider survives a save and a load
  addons.map_spot_hint_provider(id, "treasure", "my_stash_marks.stash_hint")
end
```

- → `true` - the provider is set; `false` - no level, an engine without the `level.map_set_spot_hint_provider` export, wrong arguments (`id` is a number, an object id; `spot_type` is a non-empty string; `fn_name` is a string or `nil`), or the object has no marker of this type. `fn_name = ""` or `nil` - remove the provider.
- Providers of markers that no longer exist (the marker was removed, the object deleted, `ttl` ran out) are dropped on save and after a load.

- The marker itself is saved by the engine's rules: a type with the `store` attribute, or a marker placed with `level.map_add_object_spot_ser`.

### Item menu in the inventory

The events `inventory_item_menu_add_property` and `inventory_item_menu_property_clicked` add your own lines to an item's context menu (a right click in the inventory, at a corpse, in trade, at a mechanic), modeled on the map marker menu (`map_spot_menu_*`). The menu is built by `CUIActorMenu::ActivatePropertiesBox` in C++. It calls `actor_menu_inventory.property_box_add_properties` (if Lua added at least one line, the menu is shown even where the engine has no lines of its own). A click on a line without an engine tag (lines from Lua) calls `property_box_clicked`. This needs a rebuild of xrGame with this change.

```lua
-- A "Disassemble" line for a weapon in the inventory
local function on_add(menu, item, mode)
  if mode == "inventory" and IsWeapon(item) then
    menu:AddItem(game.translate_string("st_my_disassemble"))
  end
end

local function on_click(menu, item, mode, prop)
  -- prop is the line text: compare it with the same translated string
  if prop == game.translate_string("st_my_disassemble") then
    my_disassemble(item)
  end
end

function on_game_start()
  RegisterScriptCallback("inventory_item_menu_add_property", on_add)
  RegisterScriptCallback("inventory_item_menu_property_clicked", on_click)
end
```

- `mode` is the window mode: `"inventory"`, `"dead_body"` (a search, also for a living companion), `"trade"`, `"upgrade"`.
- For a single section without an engine change there are the item section keys `use1_functor` … `use4_functor` (the line text) and `use1_action_functor` … `use4_action_functor` (the action, `true` - use the item) - four per section.

#### Item menu entries: addons.register_item_menu

A registry on top of these events (the implementation is `gamedata\scripts\gw_item_menu.script`): the addon describes an entry once, the base game itself adds the line when the condition is met, and on a click it calls the action with the item, its owner and the window's partner. The addon does not need to compare line texts or parse the window modes. It works in any list of the window: your own inventory, both sides of trade, a search of a corpse and a crate, an exchange with a companion (the `"dead_body"` mode), a mechanic. It needs an engine with this change (a rebuild of xrGame); without it, the menu does not call the addons' lines.

| Function | What it does | Returns |
|---|---|---|
| `addons.register_item_menu(def, opts)` | registers an entry `def` (fields below); `opts.owner` is not needed in `on_load` | `bool` |
| `addons.unregister_item_menu(id)` | removes an entry | `true` if the entry existed |
| `addons.item_menus()` | a list `{id, owner, order, side, modes}` by `order` (diagnostics) | an array |
| `addons.item_menu_add(id, text)` | a line in the menu that is being built now: only from an `item_menu_on_build` handler (plugins, code without functions); outside building - `false` | `bool` |

`def` fields:

- `id` - unique, with the addon prefix (`<addon id>_...`, otherwise a warning); a repeat is rejected, the first registration wins;
- `text` - a translation id (or ready text) or `function(ctx)` → an id / text for this item; `nil`, `false`, `""` - no line;
- `condition` - an optional `function(ctx)` → `bool`: whether to show the line (called before `text`);
- `action` - `function(ctx)`, what to do on a click (required);
- `modes` - optional, in which window modes: an array `{"inventory", "trade", "dead_body", "upgrade"}` or a set `{trade = true}`; all by default;
- `side` - optional: `"actor"` - only the actor's items, `"partner"` - only the partner's items (an NPC, a trader, a corpse, a crate); `nil` - any;
- `order` - the order of the addons' lines (smaller is higher; 10000 by default). The addons' lines come after the engine's lines.

`ctx` is a new table on every menu display and on a click:

| Field | What it is |
|---|---|
| `item`, `id`, `section` | the item (`game_object`), its id and section |
| `mode` | the window mode: `"inventory"`, `"trade"`, `"dead_body"` (a search of a corpse and a crate, an exchange with a companion), `"upgrade"` |
| `owner`, `owner_id` | whose inventory the item is in (`item:parent()`): the actor, an NPC, a crate; `nil` if there is no owner |
| `side` | `"actor"` - the actor's item, `"partner"` - someone else's; `nil` without an owner |
| `partner`, `partner_id` | the window's partner: a trader, a mechanic, an NPC or a corpse, a crate; in your own inventory - `nil` |
| `menu` | the menu (`CUIPropertiesBox`) - only in `text` and `condition`; in `action` the menu is already closed, `nil` |

```lua
-- An "Inspect" entry for other people's items in the companion exchange window.
-- We register in on_load: the registry lives as long as the Lua state lives (a new game or a load creates it anew).
function on_load(ctx)
  addons.register_item_menu({
    id = "my_addon_inspect",      -- with the addon prefix: the log shows whose entry it is
    modes = {"dead_body"},        -- an exchange with a companion and a search are one window mode
    side = "partner",             -- only the window partner's things
    -- the window's partner is the player's companion, not a corpse and not a crate
    condition = function(ctx)
      return ctx.partner ~= nil and addons.companions.is_companion(ctx.partner)
    end,
    text = "st_my_addon_inspect", -- a translation id: the base game translates the text itself and finds the line on a click
    -- action gets the same ctx as condition (without menu)
    action = function(ctx)
      local name = addons.tasks.item_name(ctx.section)   -- the item name from the inv_name of its section
      news_manager.send_tip(db.actor, game.translate_string("st_my_addon_inspected") .. " " .. name, nil, nil, 5000)
    end
  })
end
```

- A line text that depends on the item's state (for example "Mark" / "Unmark") is returned by the `text` function: it is called on every menu display.
- A line is found by its text: the engine gives Lua only the text of the selected line. If two registry lines in one menu have the same text, the second one is skipped (a line in the log).
- The addon's functions are called in protected mode: a Lua error gives the line `! [addon:<id>] ...` in the log, there is no line (or the action is not performed), and the menu and window work. `addon_reload` removes the addon's entries, and the new `on_load` registers them again.
- After a click on a registry line the event `item_menu_on_click(id, item, mode, owner, partner)` arrives - after `action` and after `inventory_item_menu_property_clicked`. The action may delete the item: the object is still alive until the end of the frame, but you must not hold it any longer.

**Plugins and lines without functions.** While the menu is being built, the base game sends the event `item_menu_on_build(item, mode, owner, partner)` - after the registry lines and before `inventory_item_menu_add_property`. A handler adds a line with `addons.item_menu_add(id, text)`; a click on it is the same event `item_menu_on_click` with this `id`. A native plugin adds lines this way too: a subscription to `item_menu_on_build` and `script_call("addons.item_menu_add", ...)` (an example is "[A line in the item menu from a plugin](../../plugins/api/script/#an-item-menu-line-from-a-plugin)"). Outside menu building, `item_menu_add` returns `false` and writes a warning.

### Order and filter of the inventory window lists: addons.register_inventory_arranger

An addon can change the order of items in the backpack lists of the inventory window and hide some items (sorting, filters, "show only food"). **It needs a new engine** (a rebuild of xrGame, `CUIActorMenu::ArrangeBagItems`, `UIActorMenuInventory.cpp`). On an old one the arrangers are not called, and `addons.inventory_reload()` returns `false`. The Plugin API did not change.

Before filling a list, the engine calls `actor_menu_inventory.CUIActorMenu_ArrangeItems(ids, list_name, mode)`, and that passes the list to the addons' arrangers (`gw_inventory_arrange.script`). The lists are the actor's backpack (`"actor_bag"`: the inventory, trade, search and upgrade modes) and the partner's backpack (`"partner_bag"`: a trader, a corpse, a crate, a companion; trade and search).

| Function | Returns | What it does |
|---|---|---|
| `addons.register_inventory_arranger(def, opts)` | `bool` | registers an arranger. `opts.owner` is the same as in the other registries. `false` and a warning: no `id`, `arrange` is not a function, the id is taken |
| `addons.unregister_inventory_arranger(id)` | `bool` | removes an arranger |
| `addons.inventory_arrangers()` | an array `{id, owner, order}` | diagnostics, in order |
| `addons.inventory_reload()` | `bool` | asks the engine to refill the backpack lists of the open window after a few frames (`CUIActorMenu:reload_lists()`); `false` - an old engine or the window is closed. In the upgrade mode the engine skips the refill (and returns `true`). If the corpse or crate being searched has vanished by then, the window closes |

`def = {id = "<addon>_<name>", order = 10000, arrange = function(ids, ctx) return ids end}`:

- `order` - optional, smaller is earlier (10000 by default). Arrangers go in order, and each gets the result of the previous one;
- `ids` - an array of item object ids in the engine's order (first by cell size, then by section). **Do not change it in place** - return a new array;
- the result is an array of ids in the order you need: an id that is not in it is **not shown** (the item stays in the inventory, but the engine's weight, trade and "take all" see only the items shown in the list); extra and repeated ids are skipped by the engine; `nil` - no change.

`ctx`:

| Field | What it is |
|---|---|
| `list` | `"actor_bag"` or `"partner_bag"` |
| `mode` | the window mode: `"inventory"`, `"trade"`, `"upgrade"`, `"dead_body"` |
| `partner` | the window partner's `game_object` or `nil` |
| `box` | the crate's `game_object` (`CInventoryBox`) or `nil` |

Arrangers are called on every list fill (opening the window, a mode change, a change of the partner's inventory in trade), so keep the function fast and do not read an ini in a loop (cache by section). The function is called in protected mode: a Lua error is written to the log with the addon's line, the result is ignored, and the list stays as it was. `addon_reload` removes the addon's arrangers. When the filter changed (for example, the player pressed a button) or items were moved from Lua (`transfer_item`, `release`), call `addons.inventory_reload()`: the engine refills the lists, resets the selected item and closes the item menu; the items of the current trade deal stay as they were.

```lua
-- my_addon.script. Task: show only medkits in the actor's backpack when the filter is on.
local only_use = false -- whether the filter is on (changed by an addon button)

function on_load(ctx)
  addons.register_inventory_arranger({
    id = "my_addon_only_use",   -- with the addon prefix: the log shows whose arranger it is
    order = 20000,              -- after the base ones (10000 by default)
    arrange = function(ids, arrange_ctx)
      -- the filter is off or this is not the actor's backpack: no change
      if not only_use or arrange_ctx.list ~= "actor_bag" then
        return nil
      end
      local result = {}
      for _, id in ipairs(ids) do
        local item = level.object_by_id(id)   -- id -> game_object
        -- keep only medkits (sections medkit*), hide the rest
        if item and string.find(item:section(), "^medkit") then
          result[#result + 1] = id
        end
      end
      return result
    end
  })
end

-- on a button: toggle the filter and redraw the lists of the open window
function toggle_filter()
  only_use = not only_use
  addons.inventory_reload()
end
```

### Companion command menu

The quick companion menu opens with the middle mouse button (`ui_addon_companion_quick_menu.script`, the window `ui_addon_companions_context_menu.xml`). It has six base game buttons around the center of the screen: wait / follow me, stealth, distance, two combat modes, looting corpses. You do not need to choose a squad: the command goes to all companion squads at once. The menu opens only if the player has at least one companion squad.

The registry `gw_companion_menu.script` adds the addons' buttons around the base game's buttons:

- **separate buttons** (`addons.register_companion_menu`) - in a grid of two: first under the base game's buttons, then above them; up to 20 buttons;
- **columns** (`addons.register_companion_menu_column`) - vertical lists with a title: the first to the right of the base game's buttons, the second to the left (more than two do not fit). The column's buttons are built by the `items` function on **every** menu opening - for content that depends on the game (location bases, fighters, points). A button with a `column` field goes into the column above the dynamic ones.
It works without an engine rebuild (the change is only in the base game's Lua and XML).

| Function | What it does | Returns |
|---|---|---|
| `addons.register_companion_menu(def, opts)` | registers a separate button (fields below); `opts.owner` is not needed in `on_load` | `bool` |
| `addons.register_companion_menu_column(def, opts)` | registers a column | `bool` |
| `addons.unregister_companion_menu(id)` | removes a button or a column | `true` if the entry existed |
| `addons.companion_menus()` | diagnostics: a list `{id, kind, owner, order, column}` by `order` (`kind` is `"button"` or `"column"`) | an array |
| `addons.companion_menu_add(id, text, column)` | a button in the menu that is being built now. Only from a `companion_menu_on_build` handler (plugins, code without functions); `column` is the id of a column of this menu, `nil` - a separate button | `bool` |

Button `def` fields:

- `id` - unique (one set of ids for buttons and columns), with the addon prefix (`<addon id>_...`, otherwise a warning). On a repeated id the registration is rejected: the first one wins;
- `text` - a translation id (or ready text) or `function(ctx)` → an id / text for this menu opening. `nil`, `false` or `""` - no button;
- `condition` - an optional `function(ctx)` → `bool`: whether to show the button. Called before `text`;
- `action` - `function(ctx)`: what to do on a click (required). By this moment the menu is already closed;
- `column` - optional: the id of the column the button goes into. If there is no such column in this menu, there is no button either;
- `order` - the order (smaller is earlier; 10000 by default).

Column `def` fields:

- `id`, `condition`, `order` - as for a button. `order` sets the order of the columns: the first goes to the right, the second to the left;
- `title` - an optional title: a translation id, text or `function(ctx)`;
- `items` - `function(ctx)` → an array `{text = "st_id" | "ready text", id = "string", data = <any value>}`: the dynamic buttons of this menu opening (required). If the list is empty and there are no buttons with `column`, the column is not shown;
- `action` - `function(ctx, item)`: a click on a dynamic button, `item` is the element from `items` together with its `data` (required).

`ctx` is one table per menu opening. All functions of this opening and the click action receive it:

| Field | What it is |
|---|---|
| `squads` | an array of the ids of the companion squads that the menu commands go to (all at once), ascending |
| `squad`, `squad_id` | the squad by whose commander the base game's menu shows the states of its buttons |
| `members` | an array of the ids of the companion fighters (without hostages) |
| `actor_pos` | the player's position (a `vector`, a copy) |
| `level_id`, `level_name` | the id and name of the player's level |
| `look_pos`, `look_vertex` | the point under the crosshair (as for the base game's "go to the point": the camera + the distance to the target) and its AI-map vertex; `nil` if the crosshair does not hit anything |
| `look_object` | the `game_object` under the crosshair (`level.get_target_obj()`) or `nil` |
| `menu` | the menu window - only in `text`, `condition`, `title`, `items`; in `action` the menu is already closed, `nil` |
| `column`, `item` | only on a click on a dynamic button of a column: the column id and the element |

```lua
-- my_addon_main.script - the [lua] entry of the my_addon addon.
-- In the companion menu (the middle mouse button): a "Stand here" button (the whole squad waits at the point under the crosshair)
-- and a "To me: <name>" column - one button per fighter. Fighters change, so this is a column:
-- its buttons are rebuilt on every menu opening.
-- We register in on_load: the registry lives as long as the Lua state lives (a new game or a load creates it anew).

function on_load(ctx)
  -- A base game without this API (an old GW build): the menu without our buttons,
  -- the rest of the addon works.
  if not addons.register_companion_menu then
    return
  end

  addons.register_companion_menu({
    -- an id with the addon prefix: the log shows whose button it is
    id = "my_addon_hold_here",
    -- a translation id: the base game translates the button text itself
    text = "st_my_addon_hold_here",
    -- we show the button only if the crosshair hits something
    -- (otherwise there is no point and the command is meaningless)
    condition = function(ctx)
      return ctx.look_vertex ~= nil
    end,
    action = function(ctx)
      -- ctx.squads - all companion squads: the menu commands all of them at once
      for _, squad_id in ipairs(ctx.squads) do
        local squad = alife_object(squad_id)
        for k in squad:squad_members() do
          local npc = level.object_by_id(k.id)
          if npc and npc:alive() then
            -- like the base game's "wait" order, but the point is under the crosshair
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
    -- items is called on every menu opening: the list is always fresh.
    -- An empty list - no column
    items = function(ctx)
      local items = {}
      for _, id in ipairs(ctx.members) do
        local npc = level.object_by_id(id)
        if npc and npc:alive() then
          items[#items + 1] = {
            -- ready text with a substitution: the format is from a translation string
            text = string.format(game.translate_string("st_my_addon_call"), npc:character_name()),
            -- data comes back to action as item.data
            data = id
          }
        end
      end
      return items
    end,
    -- item is an element of items of this menu opening
    action = function(ctx, item)
      local npc = level.object_by_id(item.data)
      if npc and npc:alive() then
        axr_companions.set_companion_to_follow_state(npc)
      end
    end
  })
end
```

- The addon's functions are called in protected mode: a Lua error gives the line `! [addon:<id>] ...` in the log. The button (of the column) is missing or the action is not performed, and the menu keeps working. `addon_reload` removes the addon's buttons, and the new `on_load` registers them again.
- The space is limited by the 1024×768 window: up to 20 separate buttons, two columns, 15 buttons per column. The extra ones are not shown (a line in the log with `-logs`). A long text in a button is not wrapped - keep it short.
- The base game's commands go through `axr_companions.set_companion_to_wait_state` / `set_companion_to_follow_state` and `axr_fight_from_cover.set_fight_from_point` for each fighter. A hook on them (`addons.hook_before`) learns about the player's order from anywhere: the menu, keys, the PDA, a dialog.
- After a click on an addon button the event `companion_menu_on_click(id, column)` arrives - after `action`. `id` is the button id; for a dynamic column button it is the `id` of the `items` element or `"<column id>:<number>"`. `column` is the column id or `nil`.

**Plugins and buttons without functions.** While the menu is being built, the base game sends the event `companion_menu_on_build(squad_id, look_pos)` - after the registry buttons. A handler adds a button with `addons.companion_menu_add(id, text, column)`; a click on it gives the same `companion_menu_on_click` with this `id`. A native plugin subscribes to `companion_menu_on_build` and calls `script_call("addons.companion_menu_add", ...)`. Outside menu building, `companion_menu_add` returns `false` and writes a warning.

An example of a ready column is the `gwd_companion_extended` addon, the module `gwd_companion_extended_orders.script`: a "Base capture" column with an "Attack "<base>"" button for every enemy base of the location. After a base is cleared, the squads return to the player, and the base is held by the guide of the player's faction (`addons.squads.spawn_service(smart_id, "explorer", "actor")`, see "[Companions, squads, trade](#companions-squads-trade)").

## Timers and time measurement

### Addon timers: addons.timer

`addons.timer.*` are the same engine timers as `timer_bus` (saved, game time, `timer_list`), but with no manual work: the base game creates the key, the event, its declaration and the subscription, and `addon_reload` removes the addon's handlers and non-persistent timers by itself. The implementation is `gamedata\scripts\gw_timers.script`.

| Function | What it does | Returns |
|---|---|---|
| `addons.timer.on(name, fn, opts)` | handler of timer `name`: `fn(name, ...)`, where `...` are the arguments from `opts.args` of `start`. The same `name` again replaces the handler. Called in protected mode | `bool` |
| `addons.timer.start(name, seconds, opts)` | sets or replaces a timer to fire in `seconds` seconds | `bool` |
| `addons.timer.stop(name, opts)` | removes the timer, the handler is not called | `true` if the timer existed |
| `addons.timer.remaining(name, opts)` | how many seconds are left | a number or `nil` |
| `addons.timer.list(opts)` | the addon's timers (like `timer_bus.list("<id>/")`, including those set directly through `timer_bus`) | array |

`opts` of `start` (all optional): `period` — repeat after this many seconds (`nil` — one-shot), `persistent = true` — the timer is stored in the save (game time), `real_time = true` — level time instead of game time, `args = {...}` — up to 16 values for the handler (types are the same as in `timer_bus.start`), `fn` — the handler (same as `on`), `owner` — the owner.

- The timer **key** is `"<addon id>/<name>"`: `addons.timer.remaining("tick")` of addon `my_addon` and `timer_bus.remaining("my_addon/tick")` are the same timer.
- The **owner** is determined in this order: `opts.owner` → the addon whose `on_load` is running → the addon of the module the call came from (a module in `scripts\` or an entry point) → the addon that has the only handler of a timer with this `name`. If none is found, the result is `false` and the log gets `WARNING! addons.timer.<function>(<name>): the owner is not known`. This happens when the call comes from a `require` module in a subfolder, and with a tail call `return addons.timer.start(...)` without an `on` handler (the caller's frame is not on the stack). Pass `opts.owner` in these cases.
- **Set the handler in `on_load`.** A persistent timer comes back from the save in the new Lua state before the game runs, and the handler must already exist when it fires. If it fires without a handler, it writes a debug line and does nothing.
- **The timer itself can be set only in game**, as with `timer_bus`: in `on_load` and `on_game_start`, `start` returns `false`; a game timer is also not set while a save is loading (`load_state`). Set it in `actor_on_first_update`.
- **`addon_reload`** removes the addon's handlers and its non-persistent Lua timers (as on save load: the new code sets them again). Persistent ones stay: the new `on_load` sets the handler, and the timer fires into it.

```lua
-- my_addon_main.script - the [lua] entry of addon my_addon.
-- Task: add a token every game hour, and give a letter one day after
-- the first meeting with a trader. Both timers survive a save.

local function on_hour(name)
  -- name = "hour"; this timer has no arguments
  my_addon_tokens = (my_addon_tokens or 0) + 1
end

local function on_letter(name, trader_id)
  -- trader_id - what was passed in args at start
  utils.debug("[addon:my_addon] the letter from %s", tostring(trader_id))
end

local function actor_on_first_update()
  -- the timer came back from the save - do not restart it: remaining ~= nil
  if addons.timer.remaining("hour") == nil then
    -- period 3600 game seconds, persistent - stored in the save.
    -- Called from an addon module: the owner my_addon is determined by itself.
    addons.timer.start("hour", 3600, {period = 3600, persistent = true})
  end
end

function on_load(ctx)
  -- handlers go here: a timer from the save can fire in the very first frame
  addons.timer.on("hour", on_hour)
  addons.timer.on("letter", on_letter)
  RegisterScriptCallback("actor_on_first_update", actor_on_first_update)
end

-- called from the trader's dialog
function start_letter(trader_id)
  -- timer arguments: numbers, strings, arrays (an id, not a game_object)
  local ok = addons.timer.start("letter", 86400, {persistent = true, args = {trader_id}})
  return ok
end
```

### Time measurement: addons.profile_zone

How much your code costs (a frame handler, an object loop, a recalculation) — without Tracy and without building the engine. For Lua the engine has no Tracy zones and no `-npc_cpp_profile` stages (plugins have `profile_zone_*` and `profile_stage`, see "[Plugin API: console and profiling](../../plugins/api/console/)"), so the time is measured by the engine class `profile_timer` (microseconds), or by `os.clock()` without it. The implementation is `gamedata\scripts\gw_profile.script`.

| Function | What it does | Returns |
|---|---|---|
| `addons.profile_zone(name, fn, ...)` | calls `fn(...)` and records the time in zone `name` | what `fn` returned |
| `addons.profile_report([owner])` | zone counters (only of addon `owner`, or all) sorted by total time, descending | array of `{owner, name, calls, total_ms, max_ms, avg_ms}` |
| `addons.profile_dump([owner])` | the same as lines in the log (`utils.debug`: visible with `-logs`) | the number of zones |
| `addons.profile_reset([owner])` | resets the counters | — |
| `addons.profile_enable([on])` | turns measurement on or off; without an argument — query it | the previous (or current) value |

- **When it measures.** Measurement is on if the game runs with `-logs`, `-dbg`, `-dbgdev` or `-addon_profile`, or after `addons.profile_enable(true)`. When it is off, `profile_zone` just calls `fn` (one flag check), so you can leave zones in the release of your addon.
- The **zone name** is `"<addon id>/<zone>"`: the part before `/` is the owner in the report. Without `/`, the owner is determined by the module the call came from, at the first call of the zone (if it is not determined — `unknown`).
- A **nested call of the same zone** (recursion) goes into the outer one: the time is not counted twice.
- A **Lua error in `fn`** goes further, as without a zone (it is written to the log by whoever catches it); the call time is recorded. The overhead is about a microsecond per call, so do not wrap functions that are called thousands of times per frame — wrap their caller. If the engine has no quiet protected call, the zone is not measured (`fn` is simply called) and the line `addons.profile_zone: the engine has no protected_call_quiet, the zones are not measured` is written once.

```lua
-- my_addon_main.script. Task: find out what the recalculation of
-- covers once a second costs, and how much of it is the search for the nearest NPCs.

local function nearest_npcs(pos)
  -- ... loop over the level objects
end

local function rebuild_covers()
  -- a nested zone with another name is measured separately
  local list = addons.profile_zone("my_addon/nearest", nearest_npcs, db.actor:position())
  -- ... recalculation by list
end

local function on_timer()
  addons.profile_zone("my_addon/rebuild", rebuild_covers)
end

-- console output for yourself: on the addon's key
local function dump_profile()
  -- to the log (with -logs): "[addon:my_addon] zone my_addon/rebuild: 120 call(s), total 35.200 ms, avg 0.2933 ms, max 1.100 ms"
  addons.profile_dump("my_addon")
  -- the same as a table - for your own window
  for _, row in ipairs(addons.profile_report("my_addon")) do
    -- row.name, row.calls, row.total_ms, row.avg_ms, row.max_ms
  end
  addons.profile_reset("my_addon")   -- the next measurement starts from zero
end
```

Lua does not measure the time of event bus subscribers and hooks per addon (without your own zones): that is engine work.

## Addon data in the save

`addons.state(id, opts)` is the addon's data in the save with a format version and migration (the implementation is `gamedata\scripts\gw_addon_state.script`). It replaces your own `save_state` / `load_state` handlers: the base game stores one block per addon — `m_data.gw_addon_state[<id>] = { v = <format version>, addon_version = <addon version from addon.ltx>, data = <addon table> }`.

What this gives you compared to your own key in `m_data`:

- the key does not collide with someone else's (a block per addon id);
- the format has a version: an old save is not read as a new one, and `migrate` does the transition;
- an error in `migrate` does not lose data: the block stays in the save as it was, and you can fix the addon;
- the block of a disabled or not loaded addon is written back to the save as is — enable the addon again and the data is in place;
- `addon_reload <id>` does not touch the data: it lives in the base game, not in the addon module.

```lua
-- my_addon_main.script - the [lua] entry of addon my_addon
local st -- the save object: one per whole Lua state

function on_load(ctx)
  st = addons.state(ctx.id, {
    -- the FORMAT version of the data (integer >= 1), not the addon version. Raise it
    -- when you change the layout of the table
    version = 2,
    -- the value for a new game and for a save without the addon's block
    default = function()
      return {kills = 0, visited = {}, last_bonus = nil}
    end,
    -- a save block of another version: from - its version, data - a COPY of its
    -- table. Return a table of the new format
    migrate = function(from, data, info)
      if from == 1 then
        -- in version 1 the visited levels were a string "a,b,c"
        local visited = {}
        for level in string.gmatch(data.visited or "", "[^,]+") do
          visited[level] = true
        end
        data.visited = visited
      end
      return data
    end,
    -- after a save with the addon's block is loaded (inside load_state: there is no
    -- level or actor yet). info = {from_version, addon_version}
    on_load = function(data, info)
      utils.debug("[addon:my_addon] save data v%s loaded", info.from_version)
    end
  })
end

local function on_kill()
  -- take data() every time: before load_state it is the default value,
  -- after it - the table from the save (a different table)
  local data = st:data()
  data.kills = data.kills + 1
  -- time - only through utils.CTime_to_table: the save does not write CTime
  data.last_bonus = utils.CTime_to_table(game.get_game_time())
end
```

| `opts` field | Default | Meaning |
|---|---|---|
| `version` | `1` | the format version, an integer `>= 1`; if it is not an integer — `1` and a warning |
| `default` | `{}` | a table (copied) or a function → table |
| `migrate(from, data, info)` | — | a save block of another version → a table of the new format. Without `migrate` the block is taken as is (if it is newer — a warning). A Lua error or a non-table — `data()` returns the default value, and the save writes the old block unchanged |
| `on_load(data, info)` | — | after the save is loaded, if it had the addon's block |

`id` is the addon id; `nil` in `on_load` means the addon whose `on_load` is running (outside it — a warning and `nil`). A repeated call with the same id returns the same object (after `addon_reload` — with the same data), and the passed `opts` are updated.

| Method | What it does |
|---|---|
| `st:data()` | the data table |
| `st:replace(t)` | replace the whole table → `bool` |
| `st:reset()` | the default value again → table |
| `st:version()` | the format version from `opts` |
| `st:from_version()` | the version of the block in the loaded save; `nil` — there was no block or no save was loaded (a new game) |
| `st:is_loaded()` | the data came from a save |
| `st:id()` | the addon id |

You can store what `marshal` writes: tables, strings, numbers, `bool`. Objects — by id, `CTime` — through `utils.CTime_to_table` / `utils.CTime_from_table`. A value that the save cannot write is dropped with an error in the log (as with any `save_state`). More about saves — "[Saves](../saves/)".

## Cross-addon API and the addon list

The implementation is `gamedata\scripts\gw_addon_info.script`.

### Export and import

A library addon publishes a table of functions, and another addon gets it by name. `addons.import` returns `nil` if there is no export — this is how you make an **optional dependency**: the addon works without the library, and extends itself when the library is present.

```lua
-- my_tokens_main.script - the library addon my_tokens
local balance = {}

function on_load(ctx)
  -- name = nil - the export name = the addon id ("my_tokens"). The owner is the addon
  -- whose on_load is running; outside on_load you need opts.owner
  addons.export(nil, {
    get = function(who) return balance[who] or 0 end,
    add = function(who, n) balance[who] = (balance[who] or 0) + n end
  }, {version = "1.0"}) -- version - the version string of the export API, for importers
end
```

```lua
-- my_shop_main.script - addon my_shop; in addon.ltx: load_after = my_tokens
-- (if my_tokens is present, its on_load runs earlier - the export already exists)
local tokens -- the export proxy or nil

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

- `addons.export(name, tbl, opts)` → `true | false`. `opts = {owner, version}`. One name — one owner: a repeated export by the same owner replaces the table (`addon_reload`); by another owner it is refused with a warning that names both. Without an owner (outside `on_load` without `opts.owner`) — refused.
- `addons.import(name, opts)` → a proxy or `nil`. The proxy reads the fields of the **current** export table on every access: after the library's `addon_reload` the functions are already new, so you can keep the proxy reference. You cannot write into the proxy (a warning) and you cannot iterate it with `pairs` (Lua 5.1). `opts.raw = true` — the table itself (a snapshot: it stays old after the owner's `addon_reload`).
- `addons.exports()` → `{ {name, owner, version}, ... }` by name.
- Order: the addons' `on_load` run in dependency order (`depends`, `load_after`), so an import in `on_load` sees the exports of only those that were loaded earlier. For an optional dependency write `load_after = <id>` in `addon.ltx` (if it is present, it loads earlier), for a required one — `depends`. Without them, import later: in `on_game_start` or in a callback.
- The export is removed on the owner's `addon_reload` (the new `on_load` publishes it again) and on an error in its `on_load`: importers' proxies become empty (fields are `nil`) until the export appears again.
- There is no `optional` key in `addon.ltx` yet (it is loader behavior, the decision is up to the developer). The engine does not enforce `[addon] conflicts`: both addons of a pair load, the pair is shown by the log, `addon_list` and `addons_report.json`, and the launcher decides (see "[Incompatible addons: conflicts](../../plugins/manifest/#incompatible-addons-conflicts)").

### Addon list and API version

```lua
-- All addons and what is going on with them in this game. complete = false - the engine
-- does not give the full list (there is no addon_lua.addons): then the list has only addons
-- with a Lua part ([lua] entry), without content ones
local list, complete = addons.list()
for _, a in ipairs(list) do
  -- a.state - "active" | "failed" | "skipped" | "disabled" | "discovered"
  -- (without the full list: "active" or "inactive"); a.lua - the state of the
  -- Lua part: "loaded" | "failed" | "pending" | "inactive" | nil (there is none)
  utils.debug("[addon:my_inspector] %s %s %s lua=%s plugin=%s",
    a.id, tostring(a.version), tostring(a.state), tostring(a.lua),
    tostring(a.plugin_api))
end

local lib = addons.get("my_tokens") -- a list item or nil
local api = addons.api_version()    -- "0.1.0" or nil (the engine is older)
```

| Item field | Meaning |
|---|---|
| `id`, `version`, `type` | from `addon.ltx` (`version`, `type` without the full list — only for active Lua parts) |
| `state`, `reason` | the addon state, as in the console `addon_list`, and the reason (full list) |
| `lua`, `lua_reason` | the Lua part: `loaded`, `failed` (with a reason), `pending`, `inactive`; `nil` — there is no Lua part |
| `entry`, `path` | the `[lua] entry` module; the addon folder |
| `plugin`, `plugin_state` | the plugin file and its state (full list) |
| `plugin_api` | the Plugin API version the plugin was built with (`plugins.version`), or `nil` |
| `depends`, `load_after` | ids of dependencies (full list; otherwise empty arrays) |
| `exports` | names of the addon's exports (`addons.export`) |

The full list and `api_version` come from the engine functions `addon_lua.addons()` and `addon_lua.api_version()`; in a build without them the list has only addons with a Lua part, and `api_version` is `nil`.

## Faction relations

The engine **does not save** the faction relation table: it is built from configs when content is applied and lives until the next application; loading a save does not touch it. An addon that calls `relation_registry.set_community_relation` itself loses the change after a load and carries it over to another save of the same session. `addons.relations` (`gamedata\scripts\gw_relations.script`) writes the addons' changes to the save (`m_data.gw_relations`) and sets them again after a load.

```lua
-- A truce between Duty and Freedom for the time of an addon event: both directions and
-- the player's factions (actor_dolg, actor_freedom) - as the base game does
local ok, why = addons.relations.set("dolg", "freedom", 0, {owner = "my_truce"})
-- ok = false: why = "unknown_community" (there is no such faction in
-- game_relations.ltx) or "bad_value"

-- Only one direction and without the player's factions
addons.relations.set("bandit", "stalker", -3000,
  {both = false, actor = false, owner = "my_truce"})

-- Shift by delta from the current value
addons.relations.change("dolg", "freedom", -500, {owner = "my_truce"})

-- The end of the truce: the value from the configs, the addon's record removed
addons.relations.reset("dolg", "freedom")

-- The current relation (one direction) or nil
local v = addons.relations.get("dolg", "freedom")
-- The addon's records: { {from, to, value, owner}, ... }
local mine = addons.relations.list("my_truce")
```

- `opts = {both = true, actor = true, owner}` (for `set`, `change`, `reset`): by default both directions and the pairs with the player's factions `actor_<from>` / `actor_<to>` are changed (if they exist in `game_relations.ltx`), as in `game_relations.change_relation_with_save`. `owner` is the addon that authored the record (by default the addon whose `on_load` is running, otherwise `unknown`). The value is a number (rounded to an integer): enemy `<= -1000`, friend `>= 1000`.
- The engine does not forgive an unknown faction (an assert), so `addons.relations` checks the name against `game_relations.ltx` and refuses with `"unknown_community"` (`set` and `change` also write a warning to the log).
- The records are set again on the actor's first update after a load (`actor_on_first_update`) — after the base game has restored its own pairs (`on_game_load`). Until then the base game's values apply.
- The last change wins: if a pair with an addon record is then changed by someone else (the base game, another addon directly, a plugin), the record is removed on the engine event `relation_on_changed` — from then on the pair is kept by whoever changed it. On an engine without `relation_on_changed` the record lives until `reset` or a new `set`.
- `reset_relations_to_default` (a new game, the console) removes all records.
- Outside a session (the main menu) `set` just changes the table, and nothing is written to the save.
- A plugin stores its changes itself (`save_write`) and sets them on `actor_on_spawn`: "[Plugin API: character](../../plugins/api/character/)".

## Companions, squads, trade

Stable wrappers over the base game's internal modules (`axr_companions`, `utils`, `actor_menu`): internal functions may be renamed, these will not. A squad in arguments is a server squad object or its id; an object is a `game_object`, a server object or an id.

```lua
-- Hire a companion squad of a section at a smart terrain and dismiss it later
local squad = addons.companions.create_squad("stalker_sim_squad_advanced",
  "esc_smart_terrain_2_12")
if squad then
  -- ... the squad follows the player
  addons.companions.dismiss_squad(squad.id) -- back to the simulation
end

-- Who follows the player
for _, id in ipairs(addons.companions.list()) do
  utils.debug("[addon:my_addon] companion %s", id)
end

-- The squad of the leader of your faction holds a smart terrain
local guard = addons.squads.list("actor", "leader")[1]
if guard then
  addons.squads.send_to_smart(guard, "esc_smart_terrain_2_12")
end
```

| Function | Returns |
|---|---|
| `addons.companions.squads()` | ids of companion squads (including quest squads), ascending |
| `addons.companions.list()`, `count()` | ids of companion fighters (without hostages); their number |
| `addons.companions.is_companion(obj)` | `bool`: a fighter of a companion squad |
| `addons.companions.create_squad(section, smart_name)` | a new squad follows the player → a server object \| `nil` (`utils.create_companion_squad`) |
| `addons.companions.add_squad(squad)`, `dismiss_squad(squad)` | `bool`: an existing squad follows the player / is released to the simulation |
| `addons.squads.get(squad)` | the server squad object \| `nil` |
| `addons.squads.of_object(obj)` | the id of the fighter's squad \| `nil` |
| `addons.squads.role(squad)` | `"leader"`, `"trader"`, `"medic"`, `"mechanic"`, `"barmen"`, `"unik"`, `"explorer"` ... \| `nil` |
| `addons.squads.list(faction, role, level_id)` | ids of the faction's squads (`"actor"` — the player's faction) that have fighters; `role`, `level_id` are filters |
| `addons.squads.nearest(faction, role, level_id)` | the squad nearest to the player on a level (the player's level by default) \| `nil` |
| `addons.squads.service(smart_id, role, faction)` | the squad of a role at a smart terrain → id \| `nil, packed` (`true` — only a packed one with a garrison) |
| `addons.squads.spawn_service(smart_id, slot, faction)` | a new service squad of a slot (`"explorer"` — guide, `"trader"`, `"mechanic"`, `"barmen"`, `"medik"`, `"unik"`) of a faction (`"actor"` — the player's) at a smart terrain: section `<faction>_sim_squad_<slot>`, event `smart_terrain_on_service_squad`. The squad stands at the smart terrain, `check_owner` counts it in the capture, and garrison packing and the save keep it. If a live or packed squad of this role and faction already exists — `nil, "exists"`. Returns id \| `nil, reason` (`"no smart"`, `"bad slot"`, `"no section"`, `"exists"`, `"not created"` — no free ids). The implementation is `utils.spawn_smart_service_squad` |
| `addons.squads.send_to_smart(squad, smart)` | `bool`: goes to a smart terrain (object or name) and stays there; `smart = nil` — back to the simulation |
| `addons.squads.send_to_actor(squad)` | `bool`: chases the player |
| `addons.squads.spawn_attack(from_id, faction, target_id, opts)` | an attack on a smart terrain, like the game's attacks → id \| `nil, reason` (`utils.spawn_attack_squad`) |
| `addons.trade.partner()` | the partner of the open trade window \| `nil` (like `addons.trade_partner`) |
| `addons.trade.role(npc)` | `"trader"`, `"medic"`, `"barmen"`, `"mechanic"` \| `nil` |
| `addons.trade.hire(smart_id, opts)`, `hire_cost(role)` | hire a trader (`opts.role = "mechanic"` — a mechanic) → `true \| false, reason`; the hire price |

### Companion damage resistances

Fighters of a companion squad (the same rule as in `addons.companions.is_companion`: a bought, hired or quest-given squad, an escorted hostage) take less damage from selected hit types. By default the base game gives bullets (`fire_wound`) and explosions (`explosion`) a resistance of `0.9` (damage ×0.1). The squad is checked at the moment of the hit: a dismissed companion, or one released to the simulation, takes full damage again at once, and after a save load the resistances work without separate saving. No engine rebuild is needed.

The values are in the `[hit_resist]` section of the file `configs\ai_tweaks\axr_companions.ltx` and are read at game start. The key is the name of the Lua hit type `hit.*`, the value is the share by which the damage is reduced:

```ini
[hit_resist]
; <hit type> = <resist>: 0.3 - damage x0.7. No key or 0 - damage as for a regular NPC
fire_wound = 0.9   ; bullets, grenade fragments (base game value)
explosion  = 0.9   ; blast wave (base game value)
strike     = 0.2   ; example: strikes (butt, mutants) x0.8
```

- Types: `fire_wound`, `explosion`, `strike`, `wound`, `burn`, `shock`, `chemical_burn`, `radiation`, `telepatic`, `light_burn`, `physic_strike`. An unknown name or a non-number gives the warning `WARNING! axr_companions: [hit_resist] <key> = <value> - an unknown hit type or not a number, skipped` in the log, and the key is skipped.
- `1` (and anything greater — it is clamped to `1`) — hits of this type on companions are **cancelled entirely**: no damage, no impulse, no hit callbacks (power `0` cancels the hit, see "[npc_on_before_hit](../../plugins/api/character/#npc_on_before_hit-and-monster_on_before_hit)"). A negative value is a vulnerability: `-0.5` — damage ×1.5.
- If there is not a single resistance in the section, the base game does not subscribe to `npc_on_before_hit`.
- An addon changes the values with a DLTX patch of this file (`mod_axr_companions_*.ltx` next to it, `![hit_resist]`).

**How it is calculated.** The `npc_on_before_hit` subscriber in `axr_companions.script` multiplies the current hit power (`flags.ret_value`) by `1 - resist`. The power arrives raw — before the rank immunity, the bone armor and the immunities of the NPC section, which multiply it further, so the final damage is also multiplied by `1 - resist`. The engine exceptions do not change: finishing off a wounded NPC (`wounded`) — power `1000`; with bone armor of the ZP scheme (`hit_fraction`, not `hit_fraction_npc`) a weak hit can hit the lower limit of the armor.

**Order with your handlers.** The base game's subscription has priority `-100` (`event_bus.subscribe(..., {priority = -100})`): after Lua handlers with the default priority `0`. An addon handler with priority `0` sees the power **before** the resistance; the resistance multiplies what it left (the addon's multiplier and the resistance are multiplied together); a hit cancellation (`flags.ret_value = false`, like an invulnerable decor trader) remains a cancellation. If you need the final power with the resistance, subscribe with a priority below `-100`. Native plugins are called after all Lua subscribers and see the power already with the resistance. The multiplier table is `axr_companions.hit_power_factor` (`[number hit.*] = multiplier`), the companion check is `addons.companions.is_companion(obj)`.

### Changing an NPC model: npc:set_visual

`npc:set_visual(visual)` changes the model of a live online stalker (traders are stalkers too) right in game: in combat, with a weapon in hand, in cover, wounded. The engine rebuilds everything it kept from the old model: bone animations and callbacks, weapon, leg, sound and particle bones, bone damage coefficients, immunities and bone armor, IK, death and hit animations. The model is written to the server object at once: it survives saving and loading, going offline and coming back. It needs a rebuild of xrGame with this change.

```lua
-- Change a companion's clothes: the NPC model is taken from the section of the worn outfit (key npc_visual).
-- outfit_section - the outfit section; nil - the outfit was taken off.
-- default_visual - the NPC model before the change: the addon remembers it itself
-- (npc:get_visual_name() before the first change) and keeps it in its own save - the engine does not remember it.
local function apply_outfit_visual(npc, outfit_section, default_visual)
  -- the model changes only for a live stalker and the actor: a corpse keeps its bones in ragdoll
  if not (npc and npc:alive()) then
    return false
  end

  -- utils.get_outfit_npc_visual reads npc_visual of the section (with inheritance) and returns the path without ".ogf"
  -- in lower case, as the server object stores it. nil - the outfit has no NPC model
  -- (radiation suits and the like): we keep the "native" one
  local visual = outfit_section and utils.get_outfit_npc_visual(outfit_section) or default_visual
  if not visual then
    return false
  end

  -- the same model - no need to rebuild
  if npc:get_visual_name() == visual then
    return true
  end

  -- true: the model will change at once or at the end of the frame (when called from an event bus handler, a timer,
  -- actor_on_frame, get_visual_name still returns the old name until the end of the frame).
  -- false: refused, the reason is in the log as a line "! [visual] ...": not a stalker and not the actor, a dead NPC,
  -- no model file, the model has no stalker bones or animations (the engine returned the previous model)
  local ok = npc:set_visual(visual)
  if not ok then
    utils.debug("[addon:my_addon] %s: model %s refused", npc:name(), visual)
  end
  return ok
end
```

- The **model name** is a path inside `meshes`: `"actors\\stalker_dolg\\stalker_dolg_2"`. A trailing `.ogf`, forward slashes and case do not matter: the engine converts the name to the server object form (no `.ogf`, lower case, `\`). If the file `meshes\<name>.ogf` does not exist — `false`.
- **Who changes.** A live online stalker — completely. The actor — by the same path as when changing an outfit; an outfit with its own actor model (`actor_visual`) returns **its** model on equipping, unequipping and loading. Mutants, corpses, physics objects — `false`. An offline object has no Lua object: its model is changed in the server object (`stpk_utils`, as `xr_effects.update_visual` does) or by the plugin function `object_set_visual` (it also changes a live online stalker).
- **A picked-up outfit on regular NPCs (base game).** `xr_gather_items.script` itself calls `set_visual` when a simulation NPC picked an outfit up from the ground or took it from a corpse: the model `utils.get_outfit_npc_visual(section)`, no more than once per 5 s. These are skipped: quest and named NPCs (story_id; a profile not of the form `sim_default_<faction>_<digit>`; squads of traders, leaders, uniques), the player's companions, NPCs with `npc:equipment_editable()` and NPCs with a model from `xr_motivator` (`set_visual` of the section, `m_data.visual`): the companion's model by outfit slot is changed by the addon, and the base game does not interfere. In the log with `-dbg`: `xr_gather_items: <name> (<id>) picked up|looted outfit <section>, model <model>: true`.
- **The model must suit a stalker**: bones from the NPC section (`bone_head`, `bone_shoulder`, `bone_spin`, `weapon_bone0..2`) and stalker animations. Otherwise the engine writes `! [visual] stalker [...]: the model [...] has not the bones or the animations of a stalker, [...] is put back`, returns the previous model, and `set_visual` answers `false` (a call at the end of the frame answered `true` — look at the log). The models from `npc_visual` of the game's outfits are suitable.
- **What starts over.** The current animation restarts from the beginning on the new model. An animation with root movement (entering cover, a wounded NPC falling) too, so the NPC may shift to its start point. Particles on bones (blood, burning) go out. Script animations from the queue (`add_animation`, state manager) are kept if the new model has the same animation sets; otherwise the queue is dropped (`! [visual] ... queued script animations dropped`), and the state manager sets them again.
- **Armor changes together with the model**: immunities and bone armor are defined by the model (`immunities_sect` and `bone_protection` in its user data), so an NPC in an exoskeleton holds bullets better. The Faction Editor immunities (by faction and rank) are applied again. Companion resistances (`[hit_resist]`) do not depend on the model.
- **`set_visual_name`** (the old method) on a live stalker also rebuilds bones and animations, but changes only the online object: the model does not get into the save. For a saved change use `set_visual`.
- **Overwriting on spawn.** The NPC's `m_data.visual` in `alife_storage_manager`, or `set_visual` of its section (`xr_motivator.script`, `net_spawn`), overrides the model at every exit to online.

**The "outfit → NPC model" map.** The NPC model for an outfit lies in the outfit section itself — the key `npc_visual` in `configs\misc\outfit\*.ltx` (with inheritance almost all outfits with `actor_visual` have it; the `faction_N` outfits inherit it from the loner outfits). `utils.get_outfit_npc_visual(section)` reads `npc_visual`, and if it is absent — `actor_visual`: the third-person actor model is the same stalker model with NPC animations (in 270 of 281 outfits with both keys they match). An addon's own outfit gets an NPC model with the key `npc_visual` in its own section (a DLTX patch of someone else's section — `![section]`).

```ini
; An addon's own outfit: the model for NPCs separate from the actor model
[my_addon_outfit]:stalker_outfit
actor_visual = actors\stalker_neutral\stalker_neutral_2
npc_visual   = actors\stalker_neutral\stalker_neutral_2_mask  ; .ogf can be omitted
```

### Companion equipment in the trade window

The exchange window with a live NPC (mode 4 "dead_body", `npc:use(db.actor)`) can show in the slots and on the belt **the NPC's items**, not the player's: the player changes the companion's clothes, swaps their weapon, hangs artefacts on their belt. By default the window does not change — the mode is turned on by an addon or the base game. It needs a rebuild of xrGame with this change.

Two independent switches:

| Function | What it does |
|---|---|
| `ActorMenu.set_partner_equipment(id)` | the window mode "companion equipment" for the nearest opening of an exchange with this live stalker (call it right before `npc:use(db.actor)`; the request lives 3 s and is removed when the window closes). `id < 0` — remove the request |
| `ActorMenu.is_partner_equipment()` | `bool`: the window is open in this mode now |
| `npc:set_equipment_editable(bool)` | the NPC accepts an outfit and a PDA into slots (the engine normally does not give them to NPCs), their belt works (the width is the `artefact_count` of their outfit, as for the player), and the saved layout (outfit in a slot, belt, weapons by slots) is restored after a load. The NPC **does not put on** the picked-up armor and belt items by itself — only the player does. `false` — items from the belt go to the backpack. Runtime only: set it again in `npc_on_net_spawn`. Not for the actor (an error in the log) |
| `npc:equipment_editable()` | `bool`: the flag is set |

The window mode works without the NPC flag too, but then the outfit slot, the PDA and the belt will not accept items; weapons, knife, binoculars, grenades, bolt, detector, helmet — are accepted.

```lua
-- A dialog phrase "Let's rearrange the gear": an exchange where the window slots are the companion's equipment
function open_equipment_exchange(a, b)
  -- a / b - the dialog participants, one of them is the actor
  local npc = (a:id() == db.actor:id()) and b or a

  -- The flag is not saved: the addon keeps the list of its companions in the save and sets the flag again
  -- on every NPC exit to online (the handler below)
  npc:set_equipment_editable(true)

  -- Close the dialog window, otherwise use() opens the exchange over the conversation
  local hud = get_hud()
  if hud then
    hud:HideActorMenu()
  end

  -- The mode request for the nearest opening of the window with this NPC, open the exchange at once
  ActorMenu.set_partner_equipment(npc:id())
  npc:use(db.actor)
end

-- npc_on_net_spawn arrives before the NPC's items are placed into slots:
-- the outfit will return to its slot, and the artefacts to the belt
RegisterScriptCallback("npc_on_net_spawn", function(npc, se_obj)
  if addons.companions.is_companion(npc) then
    npc:set_equipment_editable(true)
  end
end)
```

**What the player sees.** The slots and the belt in the center of the window are the NPC's; the player's backpack is on the right, the NPC's backpack is on the left (the backpack only: the NPC's equipment in slots is not duplicated there; the base game's and addons' `CInventory_ItemAvailableToTrade` filter works as before). The player's quick slots are hidden, and in their place is the caption "Companion equipment" (string `st_partner_equipment_caption`, node `partner_equipment_caption` in `actor_menu.xml` / `actor_menu_16.xml`). Items in the player's slots are not visible in the window — take them off in the inventory first.

- An item from the player or from the NPC's backpack goes to the NPC's slot / belt by dragging (items of the NPC's backpack also have a "Put on" menu entry). An occupied slot is freed: **the previous item goes to the NPC's backpack**. An outfit without a helmet takes off the helmet, and an outfit change takes off the belt — also into the NPC's backpack.
- From the NPC's slot / belt — a double click or dragging left (to the NPC's backpack), right (to the player).
- The NPC takes a player's item only if they can carry it: otherwise it is refused with the message `st_partner_equipment_overweight`. The player's quest items are not given to the NPC.
- The outfit protection in a slot works by itself (the engine, as with a helmet). The engine **does not apply** the properties of artefacts and armor plates on the NPC's belt — that is up to the addon. `gwd_companion_extended` does this: a subscription to `npc_on_before_hit` with priority `-50` (after handlers with priority `0`, before the base game's companion resistances `-100`) subtracts from the hit power the protection of the belt items of this type (`hit_absorbation_sect`, like `CActor::HitArtefactsOnBelt` for the player) and wears out the plates.
- Weapon choice: an NPC with the `set_equipment_editable` flag fights with the best weapon from slots 2 and 3 and does not change it for a "better" one from the backpack. It always uses the weapon of slots 2 / 3, even without ammo in the inventory: the game's NPCs shoot without ammo (`CWeapon::unlimited_ammo`: a live stalker's reload fills the magazine without boxes). A weapon from the backpack is taken only if slots 2 / 3 have no weapon or its ammo cannot be unlimited (`can_be_unlimited = false`), and only into a free slot; the AI never moves anything from slots 2 / 3 to the backpack. An NPC without the flag chooses from the whole inventory, as before.

**Events** (declarations are in `axr_main.script`, the full list is "[Event bus events](../../plugins/api/events_list/)"):

| Event | Arguments | When |
|---|---|---|
| `actor_menu_partner_equipment_before_move` | `npc, item, to_npc, place, slot, flags` | before every transfer involving the NPC; `place` is `"slot"`, `"belt"`, `"ruck"` (to where), `slot` is the engine slot number (as `npc:item_in_slot`) or `0`; `to_npc = false` — the item goes to the player. `flags.ret_value = false` — the item stays in place |
| `actor_menu_partner_equipment_changed` | `npc, place, slot, item, old_id` | the window saw that the NPC's slot or belt changed (the player rearranged it, or the NPC took another weapon itself); one event per slot and per belt item. `item` is the item there now (`nil` — empty), `old_id` is the id of the previous one (`nil` — it was empty) |

```lua
-- The addon does not let the player give the companion the quest items of its tasks, or take from them
-- what cannot be handed over (the section field can_trade = false)
RegisterScriptCallback("actor_menu_partner_equipment_before_move", function(npc, item, to_npc, place, slot, flags)
  local sec = item:section()
  -- A task item cannot be given to the NPC: the task waits for it with the player
  if to_npc and system_ini():r_bool_ex(sec, "gw_task_item", false) then
    flags.ret_value = false
    return
  end
  -- An item that the game considers non-transferable also cannot be taken from the NPC
  if not to_npc and system_ini():r_bool_ex(sec, "can_trade", true) == false then
    flags.ret_value = false
  end
end)

-- The companion's outfit changed - change the model (slot 7 is the outfit; npc:set_visual is in the section above)
RegisterScriptCallback("actor_menu_partner_equipment_changed", function(npc, place, slot, item, old_id)
  if place ~= "slot" or slot ~= 7 then
    return
  end
  -- item - the outfit put on, or nil (the outfit was taken off): the model by the outfit section or the "native" one
  -- (my_addon_default_visual is an addon function, it keeps the NPC's original model in the addon's save)
  local visual = item and utils.get_outfit_npc_visual(item:section()) or my_addon_default_visual(npc)
  if visual and npc:get_visual_name() ~= visual then
    npc:set_visual(visual)
  end
end)
```

- `actor_menu_partner_equipment_changed` arrives only while the window is open. An outfit put on not through the window (by a script) gives no event — check `npc:item_in_slot(7)` yourself (for example, in `npc_on_net_spawn`).
- A plugin cancels a transfer with the event result (`GwpEvent::result`, `false`), like other events with a result.

## Addon dialogs

An addon can add its own dialog branch to **any NPC** without its own XML and `<dialog override="add">`. The base game keeps a pool of 16 empty slot dialogs (`gw_addon_dialog_1` … `gw_addon_dialog_16`, `configs\gameplay\dialogs.xml`, all listed in the info portion `global_dialogs`). A registered dialog takes a free slot; the slot calls the addon's functions. The implementation is `gamedata\scripts\gw_dialogs.script`, the facade is `addons.script`.

| Function | Returns | What it does |
|---|---|---|
| `addons.register_dialog(def, opts)` | `bool` | registers a dialog. `opts.owner` is as in the other registries. `false` and a warning in the log: no `id`, `precondition` or `build` is not a function, the id is taken (the first registration wins), no suitable slot |
| `addons.unregister_dialog(id)` | `bool` | removes a dialog (`true` — it existed) |
| `addons.addon_dialogs()` | array of `{id, owner, slot, built}` | diagnostics: all live registrations by slot; `built = true` — the slot tree is built for exactly this dialog |

`def` fields:

| Field | Meaning |
|---|---|
| `id` | a unique id with the owner prefix `<addon id>_` (otherwise a warning) |
| `precondition` | `function(npc, actor) -> bool`, required: whether to show the dialog to this NPC. An error in the function means "no dialog" |
| `build` | `function(dialog, base_id)`, required: adds phrases through `dialog_manager.add_dialog` / `add_script_dialog`. `base_id` is always `0`: phrase ids are separate for each slot, so there is nothing to collide with |

```lua
-- my_addon_main.script. Task: friends of the player get a dialog item "How are you?".
function on_load()
  local ok = addons.register_dialog({
    -- the id starts with the addon id, otherwise a warning in the log
    id = "my_addon_howdy",
    -- show only to the player's friends; npc - the interlocutor, actor - the player
    precondition = function(npc, actor)
      return npc:relation(actor) == game_object.friend
    end,
    -- the engine calls build once per game launch, when the dialog is first opened
    build = function(dialog, base_id)
      -- the root phrase: parent "" (empty), its own number base_id (0); the text is a localization string id
      dialog_manager.add_dialog("", base_id, "my_addon_howdy_q")
      -- the answer: parent 0, number 1; the condition and the action are NAMES OF GLOBAL functions "module.function"
      dialog_manager.add_dialog(base_id, base_id + 1, "my_addon_howdy_a", "my_addon_main.can_chat",
        "my_addon_main.on_chat")
    end
  }, { owner = "my_addon" })
  -- false - refused; the reason is in the log: addons.register_dialog: ... is refused: ...
  utils.debug("[addon:my_addon] dialog registered: %s", tostring(ok))
end

-- The phrase condition and action are regular script functions; the engine finds them by the string "my_addon_main.can_chat"
function can_chat(first, second) return true end
function on_chat(first, second) end
```

Limits (because of the engine and the slot pool):

- **The pool is 16 slots for all addons together.** If there is no suitable slot (all are taken, or already built for other dialogs until the game restarts) — `false` and a warning.
- **`build` runs once per game launch (exe).** On the first conversation the engine builds **all 16** slots (the dialog is loaded before `precondition`). The tree lives until the exe exits, while the Lua state is new after every game load. So after the first `build` the tree does not change on a save load or on `addon_reload`. Close your branches with your own `precondition` (options, flags), not by skipping `build`.
- **A slot remembers which dialog it was built for.** The record is in the non-saved data bus key `gw/dialogs/slot_<N>` (until the exe exits): the dialog id or `"!"` if the slot was built empty or its `build` failed. A slot is given out only to the same `id` — including after a game load, `unregister_dialog` and `addon_reload`. A slot built empty is unavailable until the game restarts.
- **A dialog is shown only if the slot tree is built for exactly it.** An empty, foreign or unfinished tree is not offered (otherwise the engine crashes). A failed `build` marks the slot as empty.
- **Register dialogs in `on_load` without conditions.** A dialog registered after the first conversation of the session finds all unused slots already built empty and will not get a slot until the game restarts. After changing the set of addons, restart the game.
- **Phrase conditions and actions** (`cond` / `act` of `add_dialog`) are names of global functions as the string `"module.function"` or an array of such strings; function values are not accepted. If there is no such function — the line `dialog_manager:Error: No such function exists '...'` in the log, and the condition or action is not added.
- `addon_reload` and unloading an addon remove its dialogs (by owner or by the functions of its module); the slot stays bound to its previous `id`.

Before `build`, the slot calls `dialog_manager.set_saved_dialog(dialog)`, so `add_dialog` / `add_script_dialog` inside `build` write into the right dialog. Use the same call if you build a dialog from your own `init_func`.

### Extending the wounded surrender dialog

An addon can extend the dialog of a wounded NPC who surrendered with its own lines: `dialog_manager.register_surrender_dialog_extension(fn)` → `bool` (`false` if `fn` is not a function; registering the same function again — `true`, no second copy). To remove — `dialog_manager.unregister_surrender_dialog_extension(fn)`.

- `fn(dialog, base_id)` is called at the end of `dialog_manager.dm_init_surrender_dialog`; `add_dialog` / `add_script_dialog` already point to this dialog.
- `base_id = 1000 * i`, where `i` is the position of the extension in the list: each one gets phrase ids `base_id … base_id + 999`, so two addons will not collide. The root phrase (`0`) is already created by the base game — hang your branches on it: `add_dialog(0, base_id + 1, ...)`, then inside your own range.
- As with slots, the engine calls the surrender dialog's `init_func` once per game launch: an extension registered or removed after the first build takes effect only after a restart. Close your branches with your own conditions.

Two more places control surrender:

- **`st.gw_no_surrender = true`** is the addon's veto on surrender: `xrs_kill_wounded` (`npc_on_update`) skips such an NPC and does not roll for surrender (this is what `gwd_prisoners` does: the "Monolith member" chance, a false surrender). `st` is the NPC state table, `db.storage[npc:id()]`. An NPC that the player has already interrogated (the saved variable `victim_surrender`) does not surrender again even without the flag.
- **`never_surrender_communities`** in `configs\ai_tweaks\xrs_kill_wounded.ltx`, section `[settings]` — a list of factions that do not surrender (in the base game `zombied, monolith`). If the key is absent altogether, the same `zombied, monolith` are used; an empty value means no bans.

```lua
-- A wounded NPC surrenders in only 30% of cases: in the others we set a veto
-- npc - the wounded NPC; st - its state table
function veto_surrender(npc)
  local st = db.storage[npc:id()]
  if st and math.random() > 0.3 then
    -- xrs_kill_wounded will see the flag on the nearest update and skip the NPC
    st.gw_no_surrender = true
  end
end
```

## PDA map menu

A right click on a squad or a smart terrain on the PDA map opens a **compact window with icons**: at the top left is the faction emblem and a title (the smart terrain name or the squad's faction), below is a grid of icons (up to 10 in a row). When you hover over an icon, a tooltip with the item text appears next to it; a click performs the action and closes the window. The window closes on a click outside it, on Esc, and when the cursor moves farther than ~30 px from the frame; with the window open the actor keeps running. The implementation is `gamedata\scripts\gw_map_menu.script` (the registry) and `ui_gw_map_menu.script` (the window, `configs\ui\ui_gw_map_menu.xml` / `_16.xml`), the facade is `addons.script`.

A right click on an **empty place** of a level map (there is no marker under the cursor) opens the same window, but only with the items of providers with `empty = true`. The title is the level name, there is no emblem. It needs an engine rebuild: the point under the cursor is passed by `CUIMapWnd::ActivateEmptyMapMenu` (`UIMapWnd.cpp`) through the Lua function `pda.map_empty_menu(level_name, x, z)`.

| Function | Returns | What it does |
|---|---|---|
| `addons.register_map_menu(def, opts)` | `bool` | registers an item provider. `opts.owner` is as in the other registries. `false` and a warning: no `id`, `build` is not a function, the id is taken |
| `addons.unregister_map_menu(id)` | `bool` | removes a provider |
| `addons.map_menus()` | array of `{id, owner, order}` | diagnostics, in order |

`def = {id = "<addon>_<name>", order = 10000, build = function(ctx, add) end, spot = true, empty = false}` (`order` is optional, smaller — earlier; the base game's order flagger is 100). `spot = false` — the provider is not called for a click on a marker; `empty = true` — it is also called for a click on an empty place. By default a provider works only for markers.

`ctx` of a click on a marker: `id` (the marker object id), `level_name`, `hint`, `se_obj` (a server object or `nil`), `faction` (the marker's faction: for a squad its community, for a smart terrain the owner; `nil` if there is none or `"none"`), `title` (the window title), `user` (`true` — the marker was placed by the player with the map tool) and `spot_type` (the marker type; `user` and `spot_type` come only from a new engine). Mouse clicks on the map — "[Map clicks](#map-clicks-addonsregister_map_click-and-the-map_on_click-event)".

`ctx` of a click on an empty place: `empty = true`, `id = nil`, `se_obj = nil`, `faction = nil`, `level_name` (the level under the cursor), `pos` (`vector`: `x` and `z` of the point under the cursor, `y = 0` — the map does not know the height), `title` (the level name). The addon finds the height and the graph vertices for the point itself: an example is `gwd_waypoints_core.resolve_point` (the nearest game vertex of the level; on the current level — the AI grid vertex under the point). The old callback `map_spot_menu_add_property` is not called for an empty place.

`add(text, fn, opts)`: `text` is a string id or a ready text, it is the **tooltip** on hover (an item with an empty `text` or without a function `fn` is skipped); `fn()` is the action (an addon error is logged, the window does not break). `opts` is optional:

| Field | Meaning |
|---|---|
| `icon` | the name of a base game icon or the full path of an addon texture (as for `InitTexture`, in a Lua string `"ui\\my_addon\\icon"`). Without an icon or with an unknown name — `generic` |
| `group` | a string. Icons of one group go in separate rows. The base game groups go first in the order `select`, `order`, `priority`, `debug`; the others (and items without a group) go in the order of the providers |
| `keep_open` | `true` — the window does not close after a click |
| `group_title` | a string id — the title of an addon group: small text with a line above its icons. It is taken from the first item of the group where it is set. The base game groups have their own titles ("Select squads and points", "Attack and defense", "Priorities of attacking squads", "Debug", "Movement", "Other" — items without a group); a group without a title and submenus go without one |

Base game icons (`gamedata\textures\ui\gw_map_menu\<name>.dds`, 64x64): `select`, `select_add`, `select_squad`, `select_all_squads`, `select_smart`, `select_all_smarts`, `select_all_bases`, `select_all_territories`, `select_all_resources`, `select_all_lairs`, `select_all_camps`, `select_all_key_points`, `unselect`, `unselect_all`, `attack`, `attack_one`, `attack_all`, `defence`, `defence_one`, `defence_all`, `capture`, `capture_one`, `capture_all`, `follow`, `priority_up`, `priority_down`, `priority_reset`, `priority_reset_all`, `spawn_squad`, `remove_squads`, `remove_squad`, `fast_travel`, `generic`, `back`, `waypoint_edit`, `waypoint_route`, `waypoint_route_cancel`, `waypoint_delete`, `waypoint_note`, `waypoint_place`.

Submenus: from the item's `fn` call `gw_map_menu.current():show_submenu({{text = "...", fn = function() end, icon = "..."}, ...})`. The window icons are replaced by the set of submenu items, `back` goes first (return to the main set); a click in a submenu closes the window (unless `keep_open`). This is how the flagger's squad spawn is made: an emblem icon for each faction.

The old callback `map_spot_menu_add_property` (the `AddItem` proxy) still works: its items go into the same window with the `generic` icon. For your own icon, switch to `addons.register_map_menu`.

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

### Map clicks: addons.register_map_click and the map_on_click event

The engine (`CUIMapWnd::MapClickToScript`, `UIMapWnd.cpp`) gives Lua the clicks on the PDA map: on a marker and on an empty place of a level, with the left, right and middle button — by calling `pda.map_click(button, spot_id, spot_type, level_name, x, z, mods)` → `gw_map_menu.click`. **A new engine is needed** (an xrGame rebuild): on an old one the clicks do not reach Lua and the handlers are not called. The event bus event `map_on_click` is described in "[Event list](../../plugins/api/events_list/)".

| Function | Returns | What it does |
|---|---|---|
| `addons.register_map_click(def, opts)` | `bool` | registers a click handler. `opts.owner` is as in the other registries. `false` and a warning: no `id`, `button` is not `left` / `right` / `middle`, neither `on_spot` nor `on_empty`, the id is taken |
| `addons.unregister_map_click(id)` | `bool` | removes a handler |
| `addons.map_clicks()` | array of `{id, owner, button, order}` | diagnostics, in order |

`def = {id = "<addon>_<name>", button = "left", on_spot = function(ctx) ... end, on_empty = function(ctx) ... end, order = 10000}`:

- `button` is required: `"left"`, `"right"` or `"middle"`;
- `on_spot` is a click on a marker, `on_empty` is a click on an empty place of a level; at least one of the functions is needed;
- `order` is the order (smaller — earlier, 10000 by default).

The handlers of this button are called in order; the first one that returns `true` **takes the click**: the other handlers and the engine do not get it (a right click on a marker — the menu does not open, a left click on a quest marker — the quest does not become active). The function is called in protected mode: a Lua error is written to the log with the addon's line and the click counts as not taken. `addon_reload` removes the addon's handlers.

`ctx`:

| Field | What it is |
|---|---|
| `button` | `"left"`, `"right"` or `"middle"` |
| `id`, `spot_type` | the marker object id and the marker type; for a click on an empty place — `nil` |
| `se_obj` | the marker's server object or `nil` |
| `level_name` | the level under the cursor; `nil` — the cursor is over the global map |
| `pos` | `vector`: `x` and `z` of the level point under the cursor, `y = 0` (the map does not know the height); `nil` without a level |
| `shift`, `ctrl`, `alt` | `bool`, whether the modifiers are held |

A click arrives on **releasing** the button near the place where it was pressed (dragging the map does not count as a click). The marker is the one on which the button was pressed; if it was removed in the meantime, there is no click. When markers overlap, the top one gets the click. A quick second click of the left button (a double click) is also a click. The standard actions also happen on release: the right button opens the marker or empty place menu (after the cursor moved, the menu opens but Lua is not called), the left button on a marker with a quest makes the quest active. The event bus event `map_on_click(button, id, spot_type, level_name, x, z, modifiers)` arrives **before** the handlers and cannot take the click; for an empty place `id = -1`, `spot_type = ""`, over the global map `level_name = ""`, `x = z = 0`. You can subscribe with `RegisterScriptCallback("map_on_click", fn)` or from a native plugin.

```lua
-- my_addon.script. Task: a middle click on an empty place of a level map places its own note marker.
function on_load(ctx)
  addons.register_map_click({
    -- an id with the addon prefix: this way the log shows whose handler it is
    id = "my_addon_note_click",
    -- only the middle mouse button
    button = "middle",
    -- a click on an empty place; a click on a marker does not call this handler (on_spot is not set)
    on_empty = function(click)
      -- without a level under the cursor (the global map) there is nowhere to place it: we do not take the click
      if not click.level_name then
        return false
      end
      -- my_addon.place_note is the addon's own function: places a note at the point click.pos of the level click.level_name
      my_addon.place_note(click.level_name, click.pos)
      -- true: the click is ours, the engine and the other handlers will not get it
      return true
    end
  })
end
```

The markers that the player placed with the map tool go into the same menu: `CUIMapWnd::ActivatePropertiesBox` passes `user` and `spot_type` to `pda.property_box_add_properties` too. The base game provider `core_user_spot` (order 50) adds the item "Delete" (icon `waypoint_delete`, string `st_gw_map_menu_delete_user_spot`).

## Debug spawner

A spawn and teleport window for debugging. It works **only with the `-dbg` launch key**. The implementation is `gamedata\scripts\gw_spawner.script` (the registry, the catalog, spawn, teleport) and `ui_gw_spawner.script` (the window, `configs\ui\ui_gw_spawner.xml`), the settings are `configs\plugins\gw_spawner\spawner.ltx`, the facade is `addons.script`. The engine ImGui spawner (F10 → Tools → Spawner) is a separate tool.

**Where it opens:** in game, over the main menu — with a level loaded and without one. The key is the action "Open spawner" in the group "Spawner" (Settings → Controls, `gw_keys`, action `gw_debug.spawner`, `F7` by default); the player rebinds it themselves. The keys of the sections are there too, in the second group "Spawner: sections" (a mode group: the same letters stay with the game — `S` is "back"); the window reads them itself while it is open (`gw_keys.is`), so they work only with the window open. The settings of the window only show the keys. From the console — `gw_spawner [tab id]`. The former `ui_debug_main` window (the `S` key in the main menu) is removed: its tools became spawner tabs; `ui_debug_main.script` keeps only the `debug_ui_attach` and `anim_ui` windows, which are opened by the "Tools" tab.

**What the window can do:**

- "Spawn": all catalog objects with scrolling (long lists are filled over several frames), search by name and section, groups and categories, favorites and recents, an icon and the section data, the "Count" field (up to `max_count` from `spawner.ltx`, 1000 by default) and the target: inventory, at your feet, by look, at the marked point, in the selected smart terrain;
- "Teleport": any level of the game graph and any smart terrain of a level, your own points (bookmarks);
- "World": buttons of debug commands (`debug_cmd_list`) and addon buttons;
- "Console": the `debug_cmd_list` commands (`help` — the list), `$expression$` substitution, a scrollable journal (kept while the Lua state is alive); the answers of the "World" buttons and `ctx:command` are written here too;
- "Object" (with a level): the nearest object by part of the name or `clsid.<class>`, NPC logic (set, return, reread ini), the debug HUD following an object. The keys of the former window (`xrs_debug_tools.ltx`): `F1` — the nearest stalker into the "Object" tab, `F2` — mark a spawn point where the actor stands;
- "Icons" (also without a level): an item's `inv_grid_*` and attachment offsets (silencer, grenade launcher, scopes, `Nicon_layer` layers) with a preview; "Save to ltx" writes the changed values to the unpacked gamedata;
- "Tools" (with a level): camera animations `.anm` / `.ppe`, HUD animation and NPC attachment windows, running a Lua string;
- The "Pause the game" checkbox pauses the game while the window is open in game. The cursor, keys, search, and spawn queue keep working. The checkbox is disabled over the main menu and on older builds without `SetWorkInPause`. Those builds also skip the saved auto-pause setting.

The **catalog** is built from the whole `system_ini()`: addon sections (DLTX, their own ltx) get into the list by themselves, they do not need to be registered. A section is placed into categories by rules: addon rules with `order` less than `gw_spawner.BASE_RULE_ORDER` (50000) are asked before the base game's rule. A section unknown to the base game with a game object class goes to "Other" (`item_other` or `world_other`). The catalog is rebuilt after a registry change, a language change and by the "Refresh catalog" button.

### Functions

Register in `on_load`. `addon_reload` removes all the addon's records (`gw_registry.remove_owner` → `gw_spawner.remove_owner`). The owner is as in the other registries (`opts.owner`). The same `id` of the same owner is replaced, someone else's is refused with a warning. The addon's functions are called in protected mode: an error is written to the log with the addon's line, the window does not break.

| Function | Returns | What it does |
|---|---|---|
| `addons.register_spawner_group(def, opts)` | `bool` | a group of categories (a header in the tree). `def = {id, title, order}` |
| `addons.register_spawner_category(def, opts)` | `bool` | a catalog category. `def = {id, group, group_title, group_order, title, order, kind, spawn, model, by_faction}`. If the group `group` does not exist and `group_title` is set, the group is created. `model = function(section) -> visual \| nil` is the model that the card shows instead of the icon (for example, the decor of a set). `by_faction = true` — the category in the list is divided by object factions (for NPCs — the profile's `<community>`, for squads — the `faction` key) |
| `addons.register_spawner_rule(def, opts)` | `bool` | a rule: which category to put a section into. `def = {id, order, match, spawn}` |
| `addons.register_spawner_tab(def, opts)` | `bool` | the addon's own window tab. `def = {id, title, order, need_level, build, on_show, on_hide, update}` |
| `addons.register_spawner_action(def, opts)` | `bool` | a button of the "World" tab. `def = {id, title, group, order, need_level, input, fn}`. `input` (optional) is the default text for the input field to the left of the button; the entered text arrives in `fn(ctx, text)` |
| `addons.unregister_spawner_category(id, opts)` / `_group` / `_rule` / `_tab` / `_action` | `true` or `false, "not found"` / `false, "owner"` | removes your own record |
| `addons.spawner_open(tab)` | `bool` | opens the window in game (without a loaded level — `false`); `tab` is the tab id (optional) |
| `addons.spawner_spawn(section, count, target)` | `true` or `false, reason string id` | spawns `count` objects of the section. `target` is `"inventory"`, `"feet"`, `"look"`, `"point"`, `"smart"` or `{mode = "smart", smart_id = id}` |
| `addons.spawner_catalog()` | `{list, by_section, by_category, count}` | the catalog, **read only**. A record: `{section, name, key, category, class, variant, rule}` |
| `addons.spawner_teleport(pos, lvid, gvid)` | `bool` | teleports the actor, including to another level |

`def` fields:

- `title` is a string id (translated by the window) or a ready text; for a "World" button it can also be `function() -> text` (the label changes on the fly, for example "On" / "Off");
- `order` — smaller means earlier, 10000 by default;
- the `kind` of a category is how to spawn its objects: `"item"` (the default; into the inventory or into the world), `"ammo"` (packs of `box_size`), `"creature"`, `"squad"` (a squad with fighters), `"anomaly"`, `"phantom"` (only on the actor's level), `"vehicle"`, `"world"`;
- the rule's `match(section, class, ini)` returns a category id, `false` (the section is not in the catalog) or `nil` (ask the next rule);
- the category's or rule's `spawn(section, place, index)` is your own spawn of object number `index` of the request. Return `true, id` — the object is created; `false` — do the base game spawn. `place = {pos, lvid, gvid, parent, smart, same_level}`: `parent` is the owner id (spawn into an inventory), `smart` is the server object of the target smart terrain, `same_level` is a point on the actor's level;
- `need_level` of a tab and a button — without a loaded level the tab and the button are inactive (for a button it is `true` by default);
- `group` of a button is the string id of the header of a block of buttons ("Other" by default).

A large amount is spawned through a queue: more than `instant_count` (20) objects — a few per frame, including on pause.

### Your own tab

`build(ctx)` is called on the first show of the tab and creates controls in `ctx.area`. The `ctx` set:

| Field or method | What it is |
|---|---|
| `ctx.wnd`, `ctx.xml`, `ctx.area` | the window, its XML and the tab container |
| `ctx.width`, `ctx.height` | the size of the tab area |
| `ctx.level_present` | whether a level is loaded |
| `ctx.data` | the tab table for its state |
| `ctx.id`, `ctx.owner` | the tab id and the owner |
| `ctx:panel(x, y, w, h)` | a dark translucent panel with a thin light line (the style of the Anomaly debug menu). In the game the window has no background of its own: the panels lie over the HUD and what is behind them stays visible (the main menu background is drawn only over the main menu without a level) |
| `ctx:label(text, x, y, w, h, style)` | text; `style` is `"label"`, `"caption"`, `"hint"`, `"status"`, `"title"`, `"panel_title"` (the title of a row over its panel, centered) |
| `ctx:button(text, x, y, w, h, fn(ctx))` | a menu-style button: a centered label, a highlight on hover — a veil and a light bar at the bottom edge (kept on the selected tab). Methods: `Enable(on)`, `Show(on)`, `TextControl()` (the label), `SetSelected(on)` (a permanent highlight), `GetWndPos()`, `GetWidth()`, `GetHeight()` |
| `ctx:edit(x, y, w, h, text, on_commit(ctx, text))` | an input field (Enter — `on_commit`) |
| `ctx:check(text, x, y, w, h, checked, fn(ctx, on))` | a checkbox with a label |
| `ctx:combo(x, y, w, h, items, index)` | a drop-down list (`items` are string ids); `:index()`, `:set_index(i)` |
| `ctx:list(x, y, w, h, on_select(ctx, data), on_double(ctx, data))` | a scrollable list: `:set(items, fmt)`, where `fmt(item)` returns `text, color, icon`; `:add(text, data, color, icon)`, `:clear()`, `:selected()`. `icon` (optional) is an icon before the text: a path to a square 512×512 texture or `{texture, w, h}` for another size |
| `ctx:grid(x, y, w, h, on_select(ctx, section), on_double(ctx, section))` | a grid of icons (`CUIItemIconGridWnd`): `:set(sections)` fills it by sections, the size of a cell is the one of the `item_grid` template and an object takes as many cells as its inventory picture (`inv_grid_width` / `inv_grid_height`), the icons keep the order of the list. The icon of a cell comes from `inv_icon` of the section on its first show and only a few hundred textures are live, so the length of the list costs nothing (9 000 objects as 90); the textures the engine reads in the background (a slow disk) the grid finishes itself, a few a frame. A section without an icon is a placeholder cell. A click — `on_select`, a double click — `on_double` |
| `ctx:icon(x, y, w, h)` | a static for an icon (`utils.set_section_icon`) |
| `ctx:status(text_or_id, ...)` | the window status line |
| `ctx:command(name, args)` | a debug command from `debug_cmd_list`; the answer goes to the "Console" tab and the status line |
| `ctx:close()` | close the window |

`on_show(ctx)` / `on_hide(ctx)` — on tab switches, `update(ctx)` — every frame while the tab is visible.

### Events

Declared in `axr_main` (intercepted into the event bus): both Lua (`RegisterScriptCallback`) and native plugins receive them. The description for plugins is "[Event list](../../plugins/api/events_list/)", the section "Debug spawner".

| Event | Arguments |
|---|---|
| `gw_spawner_on_open` | `ctx = {tab, level_present, from_menu}` |
| `gw_spawner_on_close` | `ctx = {tab, level_present, from_menu}` |
| `gw_spawner_on_spawn` | `section, count, target, ids` — after the request is done; `ids` are the ids of the created server objects (a phantom has none) |

```lua
-- my_addon.script. A category of its own for the addon's sections and a button in the "World" tab.
function on_load(ctx)
  -- a category in its own group; the group is created if it does not exist yet
  addons.register_spawner_category({
    id = "my_addon_tools",
    group = "my_addon",
    group_title = "st_my_addon_spawner_group",
    title = "st_my_addon_spawner_tools",
    kind = "item"
  })
  -- my_addon_* sections go into this category before the base game's rule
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
  -- a button in the "World" tab: only with a loaded level (need_level is true by default)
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

## Mode panel (`addons.mode_panel()`)

An addon's mode panel on the HUD: an engine window (`CUIScriptWnd`) built from the addon's XML. By default the service builds it with native controls, as before. With `spec.ui = true`, that same XML becomes the source for `addons.ui.xml_view`: the frame, buttons, and edits may use the kit, while `wnd.xml` and the old XML-only path stay compatible. While the player holds the mode key (usually **Alt**), a cursor appears over the game: the game is **not paused**, the camera stands still, and the left mouse button presses the panel buttons instead of shooting. Release it — the cursor goes away, and the panel stays on screen. Out of the box: virtual lists with search and categories, a model picture, input fields. The same calls are used by "Base Building" (`gwd_base_building`) and the layout editor `gwd_level_editor`. The implementation is `gamedata\scripts\gw_mode_panel.script` (the full `spec` description is in its header), the facade is `addons.mode_panel()` in `addons.script`, the strings are `configs\text\{rus,eng}\st_gw_mode_panel.xml`.

`addons.mode_panel()` returns the module `gw_mode_panel`: `local P = addons.mode_panel()`. It is a pair to the section "[Cursor over the game without pause: AllowMovement](#cursor-over-the-game-without-pause-allowmovement)": there the cursor is on bare engine calls, here is a ready wrapper (key holding, a lost release, text input, lists).

### How it works

- **One window per panel `id`.** `spec.build` is called once per Lua state, and the window is kept; a repeated entry shows the same window, and list rows are not created again.
- **XML supplies the layout.** `wnd.xml` holds the parsed `spec.xml`. With `spec.ui = true`, the service creates a themed kit screen in `wnd.ui` and wraps the XML in `wnd.view`. The view uses the XML's 1024×768 UI coordinates.
- **A cursor without pause.** Normally the window is only drawn by the HUD (`AddDialogToRender`, it takes no input). While the cursor is shown, it is the game's input receiver (`ShowDialog(false)`): the mouse moves the cursor, not the camera, and clicks and the wheel go to the window. When the key is released — `HideDialog`, drawing only again.
- **Mode keys and Alt stay with the service.** The service itself keeps cursor show/hide, a lost release, the mouse, and text mode. The window forwards only ordinary mode keys into `spec.on_key(dik)` when no text input is in progress; mouse buttons stay with the panel.
- **Walking with the cursor** — only on an engine build with the `AllowMovement` change; otherwise the actor stands while the cursor is shown.
- **A lost release** (Alt + Tab, the console): `update()` hides the cursor if there is no `on_key_hold` for 3 frames in a row (and at least 150 ms). While the left button is held (dragging a list slider), the cursor goes away after it is released.
- **Text input.** A click on a panel field starts input: the window stays the input receiver even without the cursor key, and every key is text (`P.is_typing()` — `true`, the mode does not take its keys). Enter or a click elsewhere — `EDIT_TEXT_COMMIT`, Esc — the previous text returns. This Enter/Esc path is handled by the service itself, not by `spec.on_key`.

### Functions

| Function | Returns | What it does |
|---|---|---|
| `P.open(id, spec)` | `bool` | shows panel `id`; the window is built on the first call. `false`: no HUD, or `spec` has no `xml` / `build` (then also the warning `[mode_panel] open <id>: the spec needs xml and build`). Another open panel is closed. A repeated `open` of the same panel only replaces `spec` |
| `P.close(id)` | — | hides the panel (without `id` — any open one). It does not touch someone else's open panel |
| `P.is_open([id])` | `bool` | the panel is open (with `id` — exactly this one) |
| `P.window(id)` | a window or `nil` | the built panel window |
| `P.destroy([id])` | — | destroys the window (without `id` — all), the list rows go away with it |
| `P.remove_owner(owner, envs, keep)` | number | destroys the addon's windows (it finds them by the window owner — see `owner` below); `addon_reload` calls it itself (`gw_registry.remove_owner` → `gw_mode_panel.remove_owner`) |
| `P.update()` | — | **every frame of the mode**: hides the cursor after the left button is released, catches a lost key release |
| `P.cursor_shown()` | `bool` | the cursor is on screen now |
| `P.is_typing()` | `bool` | input into a panel field is in progress |
| `P.cursor_off()` | — | hide the cursor now (the mode opens its own window) |
| `P.owns(mir)` | `bool` | `mir` (`level.main_input_receiver()`) is the window of an open panel with a cursor. A mode that ends on any foreign window skips this window |
| `P.hint_text(key_name)` | string | the hint under the panel: "Hold %s — cursor" and the like (strings `st_gw_mode_panel_hint_*`; replaced by `spec.hints`) |
| `P.set_status(wnd, text, ok, color)` | — | the status line: `ok` — green, otherwise red; `color` is a color name from `P.COLORS` instead of that |
| `P.set_text(wnd, st, text)`, `P.set_color(wnd, st, name)` | — | change the text and color of a static, only if they changed |
| `P.set_icon(st, sec, x, y, w, h)` | `bool` | the section's inventory icon in a static (the shape is kept); no icon — the static is hidden, `false` |
| `P.set_picture(st, texture, x, y, w, h)` | — | a square picture (for example, a model thumbnail) in a static |
| `P.new_list(wnd, opts)` | a list | a virtual scrollable list (options are below). With `spec.ui = true`, the list uses `wnd.view` for the scroll, rows, captions, images, and action buttons; clipping and `AddWindow` stay native |
| `P.new_preview(wnd, path, slot)` | a picture | a large model picture: an XML node with children `model` and `caption`, a live engine slot `level.ui_preview_live_*`; `p:set(model, caption)`, `p:clear()`. With `spec.ui = true`, the frame/model/caption are created through `wnd.view`; without the engine change `level.ui_preview_*`, the preview stays hidden and lists show inventory icons |
| `P.bind_search(wnd, edit, on_query)` | — | binds a search field: `on_query(query)` is called 150 ms after the last text change and at once on Enter |
| `P.query_of(text)` | string | search text → query: trimmed, lower case |
| `P.matches(item, cat, q)` | `bool` | the item fits category `cat` (`""` / `nil` — any) and query `q` (part of `name` or `sec`) |
| `P.filter(items, cat, q)` | array | the fitting items in the previous order |
| `P.categories_of(items)` | array | `{{id = "", n = total}, {id = cat, n = how many}, ...}` in order of first appearance |

Window methods (`wnd` is the argument of `spec.build`):

| Method or field | What it is |
|---|---|
| `wnd.xml` | `CScriptXmlInit` with the `spec.xml` file already parsed; preserved both in the old mode and with `spec.ui = true` |
| `wnd.ui` | the kit screen when `spec.ui = true`. `spec.theme_id` selects the window rule and defaults to the panel ID. `spec.theme` is passed as `opts.theme` |
| `wnd.view` | `addons.ui.xml_view(wnd.ui, wnd.xml)` when `spec.ui = true`, otherwise `nil` |
| `wnd.form` | the panel root static (the `spec.node` node): native in the old mode, or the panel from `wnd.view` with `spec.ui = true` |
| `wnd:on(ctrl, ev, fn[, name])` | registers a control and hangs `fn` on a `ui_events.*` event |
| `wnd:add_edit(path, parent)` | an input field by an XML node; takes focus from it together with the cursor; `parent` is `wnd.form` by default. With `spec.ui = true`, returns a kit `edit` from `wnd.view:edit(...)`, otherwise a native `CUIEditBox` |

List methods:

| Method | What it does |
|---|---|
| `LIST:set_items(items)` | items `{key, name, sec, cat, note, dim, icon, model, data}`; the rows are updated at once |
| `LIST:set_filter(cat, q)` | category and query; the list returns to the start |
| `LIST:set_selected(key)` | marks a row, scrolls to it if needed |
| `LIST:visible()` | the keys of the items that passed the filter, in order |

### `spec` options in `P.open`

| Field | What it is |
|---|---|
| `xml` | the addon's layout file relative to `configs\\ui\\`, required |
| `node` | the panel node in the XML (`id` by default). The node must have children `title`, `status` and `hint` |
| `ui` | `true` — opt-in rendering through `addons.ui`: the service creates `wnd.ui` and `wnd.view`, and `wnd:add_edit`, `new_list`, `new_preview`, and nodes from `wnd.view` use the kit. Without `ui`, the old XML-only path remains |
| `theme_id`, `theme` | optional theme options for `spec.ui = true`. See [UI kit themes](#ui-kit-themes) |
| `build` | `function(wnd)`, required: creates the panel controls. Called once per Lua state |
| `is_cursor_key` | `function(dik) -> bool`: this is the mode's cursor key |
| `on_key` | `function(dik)`: a mode key pressed while the cursor is shown |
| `on_cursor` | `function(shown)`: the cursor was shown / hidden |
| `toggle` | `function() -> bool`: `true` — the cursor key works as a toggle (an addon option), otherwise — while held |
| `hints` | `{hold, on_hold, toggle, on_toggle, typing}` — hint string ids instead of `st_gw_mode_panel_hint_*` |
| `owner` | the owner addon id; the owner's `addon_reload` destroys the windows. Without `owner` — the calling addon (determined by the call stack, including outside `on_load`: from a frame callback, `actor_on_first_update`); remembered on the first `open`, when the window is built |
| `on_replaced` | `function(new_id)`: a panel of another mode came on screen (`open` with another id closed this one). This panel's mode must end itself, otherwise its keys and frame callback are left without a panel. This is how "Base Building" and the layout editor switch each other off |

`P.new_list(wnd, opts)` options:

| Field | What it is |
|---|---|
| `scroll` | the XML node of the scrollable list, required |
| `row` | the row template node (a button with children `mark` — highlight, `name`, `note`; with `icons` — also `icon`; with `on_action` — also `del`). Next to it you need the template `<row>_info` — the "nothing found" row and spacers |
| `parent` | the window the list is placed into (`wnd.form` by default) |
| `icons` | `true` — the row has an `icon` (the item's inventory icon) |
| `thumbs` | `true` — a thumbnail `item.model` instead of an icon, if the engine can do model pictures |
| `on_select` | `function(item)`: a click on a row |
| `on_action` | `function(item)`: the row's `del` button |
| `on_hover` | `function(item \| nil)`: the cursor is over a row / went away |
| `empty` | the string id (or a function returning the id) for an empty list; `st_gw_mode_panel_empty` by default |
| `interval` | the list's `vert_interval` in the XML (0 by default) |

The list is "virtual": it holds all the items that passed the filter, but creates only a pool of rows (the visible ones plus two). Spacers at the top and bottom keep the height and the slider of the whole list.

### Example: a mode panel with search

```xml
<!-- configs\ui\ui_my_mode_panel.xml (the path is spec.xml). All x/y/width/height are in 1024x768 units -->
<w>
  <!-- the panel node: spec.node. The children title, status and hint are required -->
  <my_mode_panel x="704" y="40" width="300" height="500" stretch="1">
    <title  x="8" y="6"   width="284" height="20"/>
    <status x="8" y="440" width="284" height="34"/>
    <hint   x="8" y="476" width="284" height="18"/>
    <search x="8" y="30"  width="284" height="22"/>   <!-- a textureless source node: add_edit("my_mode_panel:search") -->
    <list   x="8" y="58"  width="284" height="344"/>  <!-- a scrollable list: opts.scroll -->
    <apply  x="8" y="408" width="284" height="24"/>   <!-- a button for wnd.view:button -->
  </my_mode_panel>
  <!-- the list row template: a button and children mark / name / note (simplified: full templates with textures are in ui_gwd_level_editor_panel.xml) -->
  <my_mode_row x="0" y="0" width="276" height="22">
    <mark x="0" y="0" width="276" height="22" stretch="1"/>
    <name x="6" y="0" width="190" height="22"/>
    <note x="196" y="0" width="76" height="22"/>
  </my_mode_row>
  <!-- the "nothing found" row and spacers: the same template + _info -->
  <my_mode_row_info x="0" y="0" width="276" height="22"/>
</w>
```

```lua
-- my_mode.script. A mode with a panel on the right: Alt - cursor, search in the list, Num 5 - enter and exit.
local P = nil          -- the gw_mode_panel module; taken in on_load
local active = false   -- the mode is on
local list = nil       -- the panel list; created by build

-- Once, on the first open. Log: "[mode_panel] panel my_mode_panel: built for my_mode ..."
local function build(wnd)
  -- add_edit remembers the field and takes focus from it when the cursor goes away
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
    scroll = "my_mode_panel:list",    -- the XML node of the scrollable list
    row = "my_mode_row",              -- the row template
    on_select = function(it)          -- a click on a row
      list:set_selected(it.key)       -- marks the row and scrolls to it
      P.set_status(wnd, it.name, true) -- ok = true: a green status line
    end,
  })
  -- key is unique, name is the row text, cat is the category, sec is the section (also searched)
  list:set_items({
    {key = "a", name = "Первый", cat = "x", note = "1"},
    {key = "b", name = "Второй", cat = "y", note = "2"},
  })
  -- on_query(a lower-case query): 150 ms after an edit or at once on Enter
  P.bind_search(wnd, search, function(q)
    list:set_filter("", q)            -- "" - all categories
  end)
end

-- The cursor key. The action "my_mode.cursor" is created by register_key_group in on_load;
-- the player can rebind it, so we compare through addons.key_is, not with DIK_LMENU
local function is_cursor_key(dik)
  return addons.key_is("my_mode.cursor", dik)
end

local function stop()
  if not active then return end
  active = false
  P.close("my_mode_panel")            -- hides the cursor and the panel; the window stays built until destroy
  utils.debug("my_mode: panel closed")
end

local function start()
  -- false - no HUD or spec has no xml/build (in the log: "[mode_panel] open ...: the spec needs xml and build")
  active = P.open("my_mode_panel", {
    xml = "ui_my_mode_panel.xml",
    node = "my_mode_panel",
    ui = true,                        -- optional: the old spec without ui still works
    build = build,
    is_cursor_key = is_cursor_key,
    on_key = function(dik)            -- a mode key with the cursor (mouse buttons do not come here)
      if dik == DIK_keys.DIK_ESCAPE then stop() end
    end,
    owner = "my_mode",                -- this addon's addon_reload will destroy the window by itself
  })
  utils.debug("my_mode: panel open = %s", tostring(active))
end

-- Every frame of the mode. update() is required: it hides the cursor if the key release was lost
local function on_update()
  if not active then return end
  P.update()
  -- the mode ends on any foreign window (inventory, dialog), but we do not count the panel window with the cursor as foreign
  local mir = level.main_input_receiver()
  if mir and not P.owns(mir) then
    stop()
  end
end

function on_load(ctx)
  P = addons.mode_panel()
  -- the group id is the name prefix for addons.key_is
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
  -- destroy the window explicitly: the list rows go away with it (addon_reload would do it by owner too)
  if P then P.destroy("my_mode_panel") end
end
```

What matters:

- **`update()` — in every frame of the mode.** Without it the cursor can get "stuck" after a lost key release.
- **`owns(mir)` — in the "mode continues" check.** While the cursor is shown, `level.main_input_receiver()` is not `nil` (it is the panel window); without `owns` the mode takes it for a foreign window and closes at the first cursor show.
- **`destroy(id)` — in `on_unload`.** Windows and list rows live until the end of the Lua state; `addon_reload` removes them by `owner` itself.
- **`spec.ui = true` is optional.** The old spec without `ui` stays compatible; `ui = true` is needed when you want the frame, buttons, and edits through `addons.ui` on top of that same XML.
- **All text — by string ids.** Cursor hints are taken from the shared `st_gw_mode_panel_hint_*`; for your own titles, labels and hints create ids and translations in `text\rus` and `text\eng`.
- **Colors** come from `P.COLORS` (`row`, `dim`, `sel`, `ok`, `bad`, `force`). `P.set_color` and the `color` argument of `P.set_status` accept those names. With `spec.ui = true`, they map to the theme colors `ink`, `muted`, `gold`, `green`, `red`, and `light`, respectively. A label from `wnd.view` uses its own `caption` rules, with `sel` and `dim` activating `selected` and `disabled`. A list item with `dim = true` is drawn muted ("unavailable"). [XML view labels](#xml-view-over-an-addons-xml)
- **The service handles text input itself:** while input is in progress, `spec.on_key` is not called (Esc cancels the input, everything else is the field text). `P.is_typing()` is needed only if the mode itself reads keys bypassing `on_key`.
- **The log** is `utils.debug` with the prefix `[mode_panel]`: `panel my_mode_panel: built for my_mode`, `panel: typing into a field`.

Working examples are "Base Building" (`gwd_base_building`) and the layout editor `gwd_level_editor` (`gwd_level_editor_panel.script`: tabs, input fields, a catalog with model pictures).

## Directed routes on the game graph

`game_graph():routes_from(source, targets, paths)` runs one synchronous Dijkstra search on the current game graph. Pass a **game** vertex ID, a dense Lua array of up to 65535 game vertex IDs and a boolean. Costs use directed edge weights. The search skips inaccessible vertices and ignores individual squad terrain masks, local obstacles and diplomacy.

The returned table maps reachable destination IDs to costs, including zero for the source if requested. Invalid and unreachable IDs have no entry. An invalid or inaccessible source returns an empty table. With `paths=true`, follow `result.parents[v]` backwards to the source. Shared prefixes are stored once. Request costs alone with `false`. Batch destinations by source and invalidate cached results on reload or accessibility changes.

```lua
local result = game_graph():routes_from(origin, {destination}, true)
if result[destination] then
  local v = destination
  while v ~= origin do
    v = result.parents[v]
  end
end
```
