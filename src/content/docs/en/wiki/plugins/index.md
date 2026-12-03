---
title: "Plugins"
description: "This section describes GlobalWar plugins: how to write, build, connect to the game and debug them. The section is updated together with the Plugin API."
sidebar:
  order: 0
  label: "Section overview"
importedUpdated: 2026-11-20
---

This section describes GlobalWar **plugins**: how to write, build, connect to the game and debug them.

## Plugins and addons: two different concepts

| | Plugin | Addon |
|---|---|---|
| What it is | A native C/C++ library (`.dll` on Windows, `.so` on Linux, `.dylib` on macOS) that the engine loads and runs as native code | A game package: models, textures, configs, locations, shaders, Lua scripts and, if needed, plugins |
| What describes it | The `[plugin]` section in the manifest of its addon | The `addon.ltx` manifest |
| API | **Plugin API** — the C interface `gwp_api.h` | **Addons API** — the package and manifest format, installation by the launcher, the `addons.*` Lua functions, events, saves |
| Status | Loading and the base API work | Search by `addon.ltx`, `depends`, file layers, DLTX and XMLOverride patches, Lua parts, slots and location packs work — see the section "[Addons](../addons/)" |

A plugin always belongs to an addon. Even if an addon consists only of a plugin, it has its own `addon.ltx`. You can put configs, textures and a Lua wrapper next to the plugin and distribute everything as one package — see the section "[Addons](../addons/)".

## Why plugins are needed

- **Performance.** Plugin code runs without crossing the C++/Lua boundary. For hot systems (NPC logic, planner evaluators, simulation) this is the main source of gain.
- **Debugging.** You debug a plugin with the regular Visual Studio debugger: breakpoints, step-by-step execution, variable inspection.
- **Typing.** The compiler catches errors, not the player at runtime.
- **Code outside the engine.** A plugin lives in the addon folder, not in the xray-16 sources, and is released independently of the engine.

Lua scripts stay: story, dialogs, UI and content are still easier to write in Lua.

## What already works (Plugin API 0.1)

- The engine finds addons by the `addon.ltx` file in the search roots and loads their plugins at game start, before the main menu. The engine checks the Plugin API version the plugin was built with (`gwp_plugin_api_built`, exported by the entry point macro) right after loading the library, before calling any plugin code: a plugin with a different major version does not start — "[How a plugin is loaded](loading/#how-a-plugin-is-loaded)".
- Base functions: writing to the log, information about your own addon, the engine build number, a check for the game logic thread, the debug log flag — "[Base functions](api/core/)".
- For C++ there is the `gwp.hpp` header: the base class `gwp::Plugin` (the handlers `on_init`, `on_save`, `on_load`, `on_timer`, lambda subscriptions `subscribe`, and the entry point — one line `GWP_DEFINE_PLUGIN(MyPlugin)`), the formatted log `gwp::Logger` (`log().info("x = {}", x)`, the format string is checked at compile time), `gwp::EventView` for event arguments and `gwp::BinaryWriter` / `gwp::BinaryReader` for data in the save. See "[The gwp::Plugin class](api/plugin/)" and "[Formatted log](api/logger/)".
- A common event bus for Lua and plugins: subscription to built-in engine events (game start, level load, frame, save and load) and to script events (`actor_on_*`, `npc_on_*`, `save_state` and others), declaring and sending your own events. You can receive frequent events with throttling or as a batch once per frame (`event_subscribe_ex`); events of a single object go through `GWP_SUBSCRIBE_OBJECT`. See "[Events](api/events/)" and "[Event list](api/events_list/)".
- Queries to online objects by id (section, name, class, model, position, alive or not, AI graph vertex, hit) — "[Game objects](api/objects/)".
- Plugin data in the save with a format version (`on_save` / `on_load` with ready-made buffers) — "[Data in the save](api/save/)".
- Data bus: a shared "key → value" storage for Lua and plugins. A plugin publishes values under its addon id, others read them at any time; persistent values are saved in the save, changes arrive as the `data_on_changed` event — "[Data bus](api/data/)".
- Timers on game time or level time (an analog of `CreateTimeEvent`), one-shot and repeating; persistent ones are saved in the save. Lua can use them too through `timer_bus` — "[Timers](api/timers/)".
- Reading ltx configs: a section is resolved to a handle once, then reading goes through it. Both `system.ltx` and the addon's own file can be read — "[Configs](api/ini/)".
- Console: reading engine variables, the plugin's own variables (values are stored in `appdata/plugins.ltx`), running commands, a custom stage in the profiler report — "[Console and profile](api/console/)".
- The level around the actor: level name, game time, enumeration of online objects, AI graph vertices, a ray through the level — "[Level and world](api/level/)". Character info portions — "[Info portions](api/info/)".
- Object binders: plugin callbacks for spawn, update and going offline of all objects of a class (`AI_STL_S` — stalkers) or of sections by mask (`wpn_*`), without editing `script_binding`; in `gwp::Plugin` — the class `gwp::Binder` and `bind` — "[Object binders](api/binders/)".
- Object storage: a mirror of `db.storage[id]`. A fixed list of scalar record fields is read without entering Lua, and a plugin's write is visible to scripts immediately — "[Object storage](api/storage/)".
- NPC planner: a plugin puts its own C function on a world property for all stalkers on top of the Lua scheme evaluator; the modes Lua / native / shadow (both run, Lua decides, mismatches are counted) switch on the fly. A plugin also has its own planners with native evaluators and actions. The main consumer is the official `gw_npc` plugin; debug comparison with Lua uses the cvar `gw_npc_debug_shadow` (1 — shadow) — "[NPC planner](api/goap/)".
- Engine decisions: the plugin's vote in the NPC enemy choice and in patrol path extrapolation — "[Engine decisions](api/callbacks/)".
- NPC state (best enemy, danger, memory, faction, item in hand, touches, critical wound, smart cover) — the same values as the Lua methods — "[NPC state](api/npc/)". Calling a Lua function by name and plugin functions that Lua calls through `plugins.call` — "[Calling Lua](api/script/)".
- ALife server objects, online and offline: reading, iteration, squad and smart terrain fields, offline update of squads and smart terrains by a plugin (`alife_update_hook_register`), spawn, removal, teleport, registration events — "[Server objects](api/alife/)"; creating and removing squads, assigning a smart terrain and a target — "[Squads and smart terrains](api/squads/)"; the game graph, levels, weather, emissions, the course and speed of game time — "[Game graph, weather and time](api/world/)".
- Characters and inventory: money, rank, reputation, relations, characteristics (`GWP_COND_*`), the events `npc_on_before_hit` / `monster_on_before_hit` with changing or canceling the hit — "[Character](api/character/)"; items, actor slots, ammo and weapon upgrades — "[Inventory and items](api/items/)"; zones, physics impulse, model change — "[Zones, physics and object models](api/object_ext/)".
- Feedback to the player: PDA news, HUD messages, string translation, map marks — "[Messages to the player and PDA marks](api/feedback/)"; sounds, particles, post-effectors and camera effectors (the engine removes them itself when the plugin is unloaded) — "[Sound, particles and effectors](api/effects/)".
- Your own heavy computation on engine worker threads — "[Worker threads](api/threads/)"; interfaces of one plugin for others — "[Plugin services](api/services/)".
- Debug and settings windows on Dear ImGui in the "Addons" menu — "[ImGui tools](api/imgui/)"; an addon's own files in the game's appdata folder (the root is changed by the `-user_data` key) — "[Files in the user profile](api/user_data/)".
- Dependencies between addons (`depends` in `addon.ltx`, with versions) and the addon list from the launcher (`appdata/addons.ltx`: order, enabling) — "[Addon manifest](manifest/)", "[Search and loading](loading/)".
- Controlling a stalker with the same engine methods as the Lua state manager: movement, posture and mental state — "[NPC movement and body](api/npc_body/)", sight — "[NPC sight](api/npc_sight/)", script animations — "[NPC animations](api/npc_anim/)", weapons and `set_item` — "[NPC weapons and items](api/inventory/)", smart covers — "[Smart covers](api/smart_cover/)".
- Patrol paths without the Lua `patrol` object: points, positions, graph vertices, flags and names, events of an NPC arriving at a point (`npc_on_patrol_point`, `npc_on_patrol_extrapolate`) — "[Patrol paths](api/patrol/)".
- Before unloading a library (exit from the game, `plugin_reload`, unloading after a crash) the engine calls `on_unload`.
- A crash in a plugin function (a C++ exception or, on Windows, a hardware exception inside its library) does not close the game: the whole plugin is stopped, unloaded on the next frame and loaded again at the next game start, no more than 2 times per run — "[Plugin crash and restart](loading/#plugin-crash-and-restart)".
- The build is integrated into the engine solution: F5 in Visual Studio builds the plugins, then the engine, then starts the game. On Linux and macOS plugins are built by zig, and the release archive for all platforms is made by the CI of the `addons` repository — "[Build](build/)".
- Console commands: `addon_list` — addons, the state of their plugins and services; `event_list`, `data_list [prefix]`, `timer_list`, `binder_list`, `storage_list [object id]`, `ini_list`, `evaluator_list`, `callback_list`, `plugin_cvar_list`, `script_call_list [reset]` — the state of the corresponding subsystems; `addon_perf` / `addon_perf_report` — addon timing ("[Addon performance](../addons/howto/performance/)"); `plugin_reload <addon id>` — reload a plugin (rebuilt or crashed) without restarting the game, for other people's addons — only a crashed one; `addon_reload <addon id>` — the Lua part and the plugin together (for development only). The launch key `-addon_rehash` recalculates the SHA-256 of plugin libraries — "[Library check](loading/#library-check-plugin_sha256-and-plugin_consent)". Event bus diagnostics — `event_trace`, `gw_event_schema_check`, `gw_event_engine_log`, `gw_event_engine_sources`, see "[Bus console commands](api/events/#event-bus-console-commands)".

## Samples

Sample addons are in `GlobalWar/addons/examples/`; each one is a small plugin on `gwp::Plugin` for one topic:

| Sample | What it shows |
|---|---|
| `gw_sample_hello` | a minimal plugin: `on_init`, `on_unload`, `log()`, `GWP_DEFINE_PLUGIN`. A good place to start |
| `gw_sample_events` | events: `subscribe` with lambdas, `gwp::EventView`, an event with a result, batch subscription `subscribe_batch` |
| `gw_sample_save` | data in the save: `on_game_start` / `on_save` / `on_load`, format version; publishing a value to the data bus through `gw_shared` |
| `gw_sample_timers` | timers: a persistent one on game time (`timer_start_if_missing`), a one-shot on level time, `on_timer` |
| `gw_sample_config` | reading ltx configs (the addon's `settings.ltx`) and plugin console variables |
| `gw_sample_world` | the level around the actor, game time, info portions |
| `gw_sample_binders` | binders, the `db.storage[id]` storage from C++, engine decisions, subscription to events of a single object |

The samples are built together with the other plugins, but they are not loaded in the game by default: the engine looks for `addon.ltx` only one level deep in the `addons` folder. To run them, add a launch key:

```
xrEngine.exe -addon_dir "<папка игры>\addons\examples"
```

## Where to start

If you are writing your first plugin, start with the page "[Quick start](quick_start/)". The environment for building the engine must already be set up following the section "[Development](../develop/)".
