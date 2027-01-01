---
title: "Plugin API reference"
description: "A reference for the C interface a plugin uses to talk to the engine, and for the C++ helpers from gwp.hpp. The list of pages: general rules, versions, the entry point, and function groups."
sidebar:
  order: 0
  label: "Section overview"
importedUpdated: 2026-11-18
---

A reference for the C interface a plugin uses to talk to the engine, and for the C++ helpers from `gwp.hpp` that wrap it. A C++ plugin is usually written as a class derived from `gwp::Plugin` (see "[The gwp::Plugin class](plugin/)"); the group pages describe both the class method and the raw engine function under it. Ready examples are the sample addons in `GlobalWar/addons/examples/`: `gw_sample_hello`, `gw_sample_events`, `gw_sample_save`, `gw_sample_timers`, `gw_sample_config`, `gw_sample_binders`, `gw_sample_world`.

The version of the description: **Plugin API 0.1**. The version compatibility rules are in "[Versions and compatibility](versioning/)".

The headers are in `GlobalWar/addons/sdk/include/gwp/` (a copy of the engine's `xray-16/src/xrAddonHost/include/gwp/`, ships with the game). The prefix `gwp_` / `Gwp` / `GWP_` stands for GlobalWar Plugin.

| Header | What is inside | Who it is for |
|---|---|---|
| `#include <gwp/gwp.hpp>` | everything from `gwp_api.h` plus C++ helpers: the plugin base class `gwp::Plugin` and the macro `GWP_DEFINE_PLUGIN`, `gwp::Logger`, `gwp::EventView`, `gwp::Value`, `gwp::BinaryWriter` / `gwp::BinaryReader`, `gwp::Binder`, `gwp::Zone` and the macro `GWP_ZONE`, `gwp::ImGuiTool` and `gwp::Ui` | plugins in C++, recommended |
| `#include <gwp/gwp_api.h>` | the pure C interface with the engine | plugins in C, or if the helpers are not needed |

C++ helpers are compiled into the plugin and do not affect compatibility with the engine.

An example: the same log message through a `gwp.hpp` helper and through the raw `GwpEngineApi` function — this is how the group pages describe each feature.

```cpp
// Inside a class derived from gwp::Plugin: api() is the table of engine
// functions, self() is the plugin handle (the log uses it to set the tag)
const uint32_t build = api()->engine_build_id();

// The gwp::Logger helper: the std::format format is checked at build time
log().info("engine build {}", build);

// The same with a raw function: the plugin builds the string itself (<cstdio>)
char text[64];
std::snprintf(text, sizeof(text), "engine build %u", build);
api()->log(self(), GWP_LOG_INFO, text);
// in the log both times: * [plugin:<addon id>] engine build <number>
```

## Reference pages

The general pages describe rules that are the same for the whole API. Engine functions are split into groups, and each group has its own page. All groups are available since version 0.1.

**General pages**

| Page | What is inside |
|---|---|
| [Full API list](all/) | all functions, fields, types, constants, and C++ helper methods in one list; generated automatically from the headers |
| [Interface rules and threads](conventions/) | what can be passed across the boundary, memory, strings, exceptions, which functions to call from which threads |
| [Versions and compatibility](versioning/) | the version number, load-time checks, `GWP_API_HAS` |
| [Entry point and plugin descriptor](entry_point/) | `gwp_plugin_init`, `GwpPluginDesc`, the lifecycle, the plugin template |
| [Types and constants](types/) | common types, result codes, macros |
| [Core functions](core/) | the `GwpEngineApi` structure, the log, addon information, the engine build, the thread check, the debug flag |

**C++ helpers**

| Page | What is inside |
|---|---|
| [Formatted log (gwp::Logger)](logger/) | `log.info("x = {}", x)` with the format checked at compile time |
| [The gwp::Plugin class](plugin/) | the base class of a C++ plugin: `GWP_DEFINE_PLUGIN`, `on_init` / `on_unload` / `on_game_start` / `on_save` / `on_load` / `on_timer`, subscriptions, timers, binders through `gwp::Binder`, the object lifecycle, differences from the raw C interface |

**Function groups**

| Page | What is inside |
|---|---|
| [Events](events/) | the event bus: subscription (including with throttling, in batches, and to the events of one object), the event result, custom events, argument schemas, the Lua adapter, the `event_bus` table, the `event_list` / `event_trace` commands |
| [Event list](events_list/) | built-in and script events with schemas, source, and arguments (the page is generated); the order of events on load and save |
| [Game objects](objects/) | queries to online objects by id: section, name, class, model, position, whether alive, the actor id, the AI graph vertex, a hit (`GwpHit`) |
| [Data in the save](save/) | the plugin's own data in the save: `on_save` / `on_load`, `gwp::BinaryWriter` / `gwp::BinaryReader`, format versions, the raw `save_write` / `save_read` |
| [Data bus](data/) | a shared "key → value" store for Lua and plugins, persistent values, the `data_on_changed` event, the `data_bus` table, the `data_list` command |
| [Timers](timers/) | `timer_start` / `timer_stop` / `timer_remaining` on game time or level time, one-shot and repeating, saved in the save; `game_time_ms`, the `timer_bus` table, the `timer_list` command |
| [Configs](ini/) | reading ltx by section handles (`ini_*`), iterating lines, config generations; reading `gamedata` files (`fs_stat`, `fs_read`, `fs_list`) |
| [Console and profile](console/) | reading and own console variables (with the addon prefix), own commands, `console_execute`, profile stages for `-npc_cpp_profile`, Tracy zones |
| [Level and world](level/) | the level name and game time, enumerating objects, AI graph vertices, cover, rays, objects in a radius, debug shapes `draw_*`, polling keys `input_*` |
| [Infoportions](info/) | `info_has` / `info_give` / `info_disable`; reading also works for offline characters |
| [Object binders](binders/) | plugin callbacks for the spawn, update, and going offline of objects by class or section mask; update batches, throttling, object state in the save, the `gwp::Binder` class, the `binder_list` command |
| [Object storage](storage/) | a mirror of `db.storage[id]` for plugins: mirrored fields, a record handle with a generation, reading and writing, the `plugin_note` field, the `storage_list` command |
| [NPC planner](goap/) | native evaluators and actions of the main planner (Lua / native / comparison modes), the plugin's own planners (`planner_*`); an example is `gw_npc` and `eva_npc_vs_heli` |
| [Engine decisions](callbacks/) | the plugin's vote in engine decisions: the enemy filter (`enemy_filter_register`) and patrol path extrapolation (`patrol_extrapolate_register`); the `callback_list` command |
| [NPC state](npc/) | what an NPC knows: enemy, danger, memory, faction, item in hands, touches, wounding, smart cover, visibility, relations, health, talk calls, luminosity, and visibility |
| [Calling Lua](script/) | `script_call`: a Lua function by name, argument conversion, errors; the opposite direction — `script_export` and the `plugins` table (`plugins.call`, `plugins.has`, `plugins.version`) |
| [Server objects](alife/) | the server side of ALife, online and offline: an object's squad and commander, squad and smart fields, the offline update hook, registry iteration, spawn, removal, moving between levels, registration events |
| [NPC movement and body](npc_body/) | the movement type, body state, mental state, and path type of a stalker, body turning, paths and vertex reachability, sound and sniper; the constants `GWP_MOVEMENT_*`, `GWP_BODY_*`, `GWP_MENTAL_*`, `GWP_PATH_*` |
| [NPC sight](npc_sight/) | where a stalker looks: the `set_sight` forms, `npc_sight_params`, `GwpSightParams`, the `GWP_SIGHT_*` constants |
| [NPC animations](npc_anim/) | the queue of script animations, the `npc_on_script_animation_end` event, updating animations of invisible NPCs |
| [NPC weapons and items](inventory/) | the best weapon, the item in a slot, a weapon on the back or in hands, `npc_set_item`, aiming time |
| [Smart covers](smart_cover/) | entering and leaving a smart cover, the destination cover and loophole, a target in a cover |
| [Patrol paths](patrol/) | the points of the level's patrol paths, an NPC's path, point-arrival and extrapolation events |
| [Worker threads](threads/) | `task_parallel_for` and `task_worker_count`: a plugin's heavy loop on the engine's worker threads |
| [Plugin services](services/) | `service_register` / `service_get` / `service_unregister`: one plugin's interface for others, interface versions |
| [Files in the user profile](user_data/) | `user_data_*`: an addon's files in the game's appdata folder, outside `gamedata` and saves, atomic writes, locking between game copies |
| [Squads and smarts](squads/) | changing simulation squads: `squad_create`, `squad_remove`, `squad_assign_smart`, `squad_set_target`, `squad_teleport`, `smart_find` |
| [Game graph, weather, and time](world/) | game graph vertices and level names, moving an object, the actor's camera, an explosion, a level transition, weather and the weather lock, moving game time and skipping time in steps |
| [Player messages and PDA marks](feedback/) | PDA news, an HUD message, translating a string by id, marks on the PDA map; text to the player is only a translation id |
| [Sound, particles, and effectors](effects/) | sounds and particles with generation descriptors and a per-plugin limit, post-processing and animation of the actor's camera |
| [Inventory and items](items/) | what is in an inventory or a box, passing and dropping items, actor slots, item condition, ammo, upgrades |
| [Character: money, relations, characteristics](character/) | money, rank, reputation, name and faction, relations of characters and factions, creature characteristics `GWP_COND_*`, hit and relation events |
| [Zones, physics, and object models](object_ext/) | a point or an object inside a zone, a physics impulse, changing an object's model with saving in the save |
| [ImGui tools](imgui/) | the plugin's own window in the editor's "Addons" menu (F10), the widget table `GwpImGuiApi`, the C++ classes `gwp::ImGuiTool` and `gwp::Ui` |

Status: all groups work, except two that are made but not tested in the game: "Files in the user profile" and "ImGui tools". ImGui tools were added as a step without a version bump: the check is `GWP_API_HAS(api, imgui_tool_register)`. Planned: new world properties in the NPC planner (native evaluators, actions, and own planners already work).

## The full list and tags in headers

The "[Full API list](all/)" page is rebuilt by the script `xray-16/src/gw_plugins/gen_plugin_api_index.py` on every plugin build (F5 or `build_plugins.cmd`). The script reads `gwp_api.h` and `gwp.hpp`. It takes the group and the allowed thread from tags in the comment above a declaration:

```c
/* Identity of the addon that owns this plugin (from addon.ltx). Strings live as long as the plugin.
   @group core @thread main */                     // group = a reference page; thread: main or any
const char*(GWP_CALL* addon_id)(const GwpPlugin* self);
const char*(GWP_CALL* addon_version)(const GwpPlugin* self); // the same tag: up to a blank line
```

```cpp
// GWP_LOG_INFO. @group logger @thread main          // in gwp.hpp - the same in the comment above the method
template <typename... Args>
void info(std::format_string<Args...> fmt, Args&&... args) const noexcept
```

- A tag applies to all declarations below it up to a blank line, so one mark can cover several neighboring functions.
- **An engine function or a public method of a C++ helper without tags stops the plugin build** with a `GWPDOC` error in the Error List. This way the list cannot fall behind the header.
- An unknown group and an unrecognized declaration inside the engine table are also errors.
- You can check without writing like this: `python xray-16/src/gw_plugins/gen_plugin_api_index.py --check`. If the page is out of date, the exit code is 1.

## Event list: generation

The "[Event list](events_list/)" page is also rebuilt on every plugin build — by the script `xray-16/src/gw_plugins/gen_events_list.py`. Where it takes its data from:

| What | From where |
|---|---|
| built-in events and their schemas, events with a result, allowed schema codes | `xray-16/src/xrGame/addon_event_bus.cpp` (`kBuiltinNames`, `kBuiltinSchemas`, `kLuaResultBindings`, `IsValidSchema`) |
| script events and their schemas | the `intercepts` table in `GlobalWar/gamedata/scripts/axr_main.script` |
| the stage B group and implemented groups (the "Source" column) | `xray-16/src/xrGame/addon_object_events.cpp` (`kEngineEvents`, `kGroupNames`, `kImplementedGroups`) |
| "when", arguments, notes, page sections | `xray-16/src/gw_plugins/events_meta.json` (the key is the event name) |
| the introduction, notation, "Event sequence", and other manual text | `xray-16/src/gw_plugins/events_list_manual.md` (blocks `<!-- @block name -->`) |

- The page is not edited by hand: you edit `events_meta.json` / `events_list_manual.md` and run the script (or the plugin build).
- **An event without an entry in `events_meta.json` stops the plugin build** with a `GWPDOC` error, like a function without tags. An entry for a nonexistent event and a number of described arguments that does not match the schema are also errors. A type in an argument description that the schema does not allow is a `GWPDOC` warning.
- A new script event: a line `name = "schema"` in `intercepts`, an entry in `events_meta.json`, and a run of the script.
- Check without writing: `python xray-16/src/gw_plugins/gen_events_list.py --check` (exit code 1 if the page is out of date).

1. Create the file `gw-site/src/content/docs/wiki/plugins/api/<name>.md` with frontmatter like the neighboring pages: `title`, `description`, `sidebar.label`, `sidebar.order`, `importedUpdated`. No H1 is written in the text: the heading is taken from `title`. The site builds the menu itself.
2. Add the group to the `GROUPS` dictionary in `xray-16/src/gw_plugins/gen_plugin_api_index.py`: the tag name, the title, and the page path.
3. Mark the group's functions with the tag `@group <name>` in `gwp_api.h` (and methods in `gwp.hpp`).
4. Add a row to the page table above.
5. Run `python xray-16/src/gw_plugins/gen_plugin_api_index.py`: the "Full API list" page is rebuilt, and the script checks that all functions have tags.
