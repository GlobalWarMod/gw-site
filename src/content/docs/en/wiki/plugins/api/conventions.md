---
title: "Plugin API: interface rules and threads"
description: "The boundary between the engine and the plugin is pure C. So a plugin can be built with another compiler or another version of the standard library, and it does not break when the engine is updated."
sidebar:
  label: "Interface rules and threads"
  order: 115
importedUpdated: 2026-11-18
---

## Interface rules

The boundary between the engine and the plugin is pure C. So a plugin can be built with another compiler or another version of the standard library, and it does not break when the engine is updated.

- **Only C types cross the boundary**: numbers, pointers to C structs, `const char*` strings. No C++ classes, `std::string`, `std::vector`, or exceptions.
- **Memory is not passed between the sides.** Whoever allocated it frees it. Strings the engine passes to the plugin are valid until the call returns: copy them if you need to keep them. Exceptions to this rule are given in the description of the specific function.
- **How long engine data lives**, summary by group:

  | What | How long it lives |
  |---|---|
  | `addon_id`, `addon_version`, `addon_dir` | while the plugin is loaded |
  | `GwpEvent`, `argv`, argument strings and `name` in a handler | until the handler exits |
  | `object_section`, `object_name` | while the object is online |
  | `section` in the binder's `on_spawn` | while the object is online |
  | the `updates` array in the binder's `on_update` | until the handler exits |
  | the pointer from `save_read` | until this plugin's next `save_write`, a save load, or a new game |
  | `ini_read_string`, `ini_line_at` | until the configs are reloaded (`ini_generation()` changes); file strings from `ini_open` also until its `ini_close` |
  | the string from `storage_get` | until the next write of this field or the end of the object's record |
  | the string, bytes, and array from `data_get` | until the key is changed or erased |
  | `character_community` | while the character is online |
  | the string, bytes, and array of the `script_call` result | until the next `script_call` of the same plugin |
  | the string and array elements from `alife_field_get` | until the next `alife_field_get` (of any plugin) |

  In the other direction: strings the plugin passes to the engine (`log`, event names, `GWP_T_STRING` in `event_emit`) must live until the call returns. The engine copies the bytes of `save_write`, the values of `data_set`, and the arguments of `timer_start`. Two exceptions live longer than the call: a string, bytes, or array that a handler puts into `GwpEvent::result` live until the end of the dispatch (the sender reads the result after the handler returns), and the same applies to the `*result` of a `GwpExportFn` function. The engine copies it right after the function returns, so the function's local buffer does not work.
- **Event argument strings** (`GwpString`) are given by a pointer and a length and are not always null-terminated: use `len`.
- **Strings are UTF-8.**
- **An array has up to 4096 elements** (`GWP_T_ARRAY`, nesting up to 8 levels, up to 65,536 values and 16 MiB of strings in the whole value). This is one rule for events, the data bus, timers, `script_call`, and `plugins.call`. A longer plugin array is rejected as a whole (`GWP_ERROR_INVALID_ARGUMENT`). A longer Lua table reaches the plugin as `GWP_T_LUA_REF` without contents. Pass a list that can grow in pieces: "[More than 4096 elements](../events/#more-than-4096-elements-split-into-chunks)".
- **Game objects are passed by id** (`GwpObjectId`, 16 bits), not by pointers to engine classes. 16 bits is not a limit of the first version: object ids are 16-bit across the whole engine (online objects, ALife server objects, network packets, saves), and there are no plans to widen the type. The same object has the same id online and offline. The value `0xFFFF` (`GWP_INVALID_OBJECT_ID`) means "no object"; valid ids are from `0` to `65534`.
- **Handles and generations.** Long-lived engine entities (configs: `GwpIni`, `GwpIniSection`; `db.storage` records: `GwpStorageHandle`) are addressed by an integer handle. Zero means "no such entity". A handle is resolved once and then used without a name lookup. When the engine recreates a data source, the **generation** changes (`ini_generation()` when configs are reloaded): when it sees a different one, the plugin gets its handles again. For `GwpStorageHandle`, each record has its own generation, built into the handle (`(generation << 16) | object id`): when the record ends, the handle is stale, `storage_valid` gives `0`, and a new record with the same id gets a different handle. Config handles have a reuse number built in, so an old handle will not land in someone else's file or section. A stale handle is safe: the function returns the default value (`ini_*` with the `-addon_debug` key write about it to the log, `storage_get` stays silent because it is meant for a hot loop).
- **A single error policy.** An engine function never aborts the game because of a plugin's arguments and never returns garbage. If there is no object, section, line, or variable, it returns a documented value (`0`, `NULL`, the passed `def`) or a `GWP_ERROR*` code. A log message is written **only** with the `-addon_debug` key, so a call in a hot loop does not flood the log. Usage errors are always written to the log: a call not from the main thread, a name outside the addon prefix, a file not found in `ini_open`. Checking the result is mandatory: "the function did not crash" does not mean "the data is there".
- **Exceptions must not leave the plugin.** Catch them inside every function the engine calls. The engine calls all such functions (including `gwp_plugin_init` and `on_unload`) under protection: a C++ exception, and on Windows also a hardware exception inside the plugin library (on x64 also a call through a null or dangling function pointer and a CRT failure on a bad plugin argument) is caught. The game does not close, but the plugin stops **entirely**: its subscriptions, binders, callbacks, evaluators, and exports are removed, the library is unloaded in the next frame and loaded again at the next game load (no more than two automatic restarts per launch) or right away by `plugin_reload <addon id>`. The log has a `! [crash]` block with a stack (hardware exception) or `! [plugins] C++ exception out of a plugin function (<what>): <text>` and a stack (C++ exception), then `! [addon:<id>] plugin '<name>' crashed in <what> and is stopped, ...` (see "[Plugin crash and restart](../../loading/#plugin-crash-and-restart)"). A crash in `gwp_plugin_init` is a failed load. Hardware exceptions on Linux and macOS and crashes of engine code under a plugin function are not caught and close the game.
- **Handlers that the engine calls are declared with `GWP_CALL`.**
- You can use any C++20 inside the plugin.

## Function names

A function name says which object it takes. The prefix is chosen by the widest set of objects the function works for:

| Prefix | Which object it takes | Examples |
|---|---|---|
| `object_*` | any online object | `object_section`, `object_class_id`, `object_level_vertex`, `object_hit`, `object_set_tip_text` |
| `creature_*` | a living creature: actor, stalker, mutant | `creature_health`, `creature_psy_health`, `creature_relation` |
| `character_*` | an inventory owner with a character profile: stalker, actor, trader | `character_community`, `character_is_talking`, `character_enable_talk` |
| `inventory_*` | the inventory of such an owner | `inventory_active_item`, `inventory_item_in_slot` |
| `item_*` | an inventory item | `item_state`, `item_animation_slot` |
| `npc_*` | an NPC: stalker or mutant; stalker only where the function description says so | `npc_best_enemy`, `npc_set_movement_type` |
| `alife_*` | an ALife server object, online or offline | `alife_object_class_id`, `alife_squad_members` |

The other prefixes name the group and what it works with: `level_*`, `patrol_*`, `info_*`, `ini_*`, `cvar_*`, `event_*`, etc.

**Graph vertices.** A function that answers a vertex of something ends with `_level_vertex` (a vertex of the level AI graph, "no vertex" is `GWP_INVALID_LEVEL_VERTEX`) or with `_game_vertex` (a vertex of the game graph, "no vertex" is `GWP_INVALID_GAME_VERTEX`): `object_level_vertex`, `object_game_vertex`, `alife_object_game_vertex`, `patrol_point_level_vertex`, `npc_dest_level_vertex`. They have no `_id` suffix, although the Lua methods are called `level_vertex_id()` / `game_vertex_id()`. The vertex under a world point is `level_vertex_at_position(xyz)` (`level.vertex_id(pos)` in Lua).

**Buffers.** A function that fills a plugin buffer, an array of ids (`out`, `max`) or a string (`out`, `cap`), always returns the **full** number of elements or the full string length without the terminating zero, not how many fit. A string is copied with a terminating zero and truncated to `cap - 1` characters. `out` can be `NULL` (together with `max` / `cap` equal to `0`): this is how you learn the needed size without copying anything. A result larger than the buffer size means only part was written.

```cpp
// Array of ids: the first call with out == NULL only counts, the second fills a buffer of the needed size.
std::vector<GwpObjectId> ids(api->level_objects(nullptr, 0));
const uint32_t total = api->level_objects(ids.data(), static_cast<uint32_t>(ids.size()));
// The function returned the full number of objects. No more than the buffer size was written, so we cut to the smaller one:
// this way the code stays correct even when there are more objects between the calls.
ids.resize(std::min<uint32_t>(total, static_cast<uint32_t>(ids.size())));

// A string of a known maximum size: GWP_CLASS_ID_SIZE (9 bytes) holds any class id with the zero,
// so one call is enough. 0 - the object is not online.
char cls[GWP_CLASS_ID_SIZE];
if (api->object_class_id(id, cls, sizeof(cls)) == 0)
    return;

// A string without a limit: a length >= the buffer size means the text is truncated. Then we take a buffer for the full length
// (+1 for the terminating zero) and read again.
char point_name[64];
const uint32_t length = api->patrol_point_name(path, point, point_name, sizeof(point_name));
std::string full_name = point_name;
if (length >= sizeof(point_name))
{
    std::vector<char> buffer(length + 1);
    api->patrol_point_name(path, point, buffer.data(), length + 1);
    full_name = buffer.data();
}
```

## Changing the game and error codes

- **A function that changes the game takes `const GwpPlugin* self` as the first argument**: the plugin handle that the engine passed to `gwp_plugin_init`. These are NPC commands (`npc_set_movement_type`, `npc_set_sight_*`, `npc_add_animation`, `npc_set_item`, ...), `object_hit`, `object_set_tip_text`, `character_enable_talk`, `info_give`, `npc_enemy_filter_reset`, etc. By it, the message about a rejected call names the plugin (`[plugin:<addon id>]`), and the log shows whose call failed. Read functions do not take `self`: the answer does not depend on who asks.
- **Refusal codes** of such functions are shared. A function description lists them in this order:

  | Code | When |
  |---|---|
  | `GWP_ERROR_NOT_MAIN_THREAD` | the call is not from the main thread |
  | `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL`, a value outside its list (see "[Constant values](#constant-values)"), `NULL` instead of a required pointer, an online object of another class (for example, a mutant for a stalker function) |
  | `GWP_ERROR_NOT_FOUND` | there is no online object with this id right now |
  | `GWP_ERROR_INVALID_STATE` | the call is impossible right now: the level is not loaded, the NPC is dead |

  The functions' own cases (for example, `GWP_ERROR_NOT_FOUND` for `npc_add_animation` when the model does not have the animation) are described on its page. Compare the result with `GWP_OK`: later versions may add codes that are not in your header.
- **What goes to the log.** A call without `self` and a call not from the main thread are always written (`! [<group>] <function> called without the plugin handle (self), ignored`, `! [plugin:<addon id>] [<group>] <function> called outside the main thread, ignored`). These are errors in the plugin code. Functions that check the call with the engine's common helper write this way (NPC commands, `object_hit`, `npc_enemy_filter_reset`, and others). For the other functions, the line about a foreign thread is shorter: `! [<group>] <function> called outside the main thread, ignored` (read functions, the `ini`, `console`, `binders`, `storage` groups, registration in `callbacks`, ...) or `! [plugin:<addon id>] <function> called outside the main thread, ignored` (`events`, `data`, `timers`). The other refusals are answers about the game state (the NPC went offline, died) and are written only with the `-addon_debug` key: `~ [plugin:<addon id>] <function>: <reason>`.

```cpp
// NPC command: self is the plugin handle from gwp_plugin_init, the first argument of any function that changes the game.
// We tell the refusal codes apart because the reaction to them differs.
const GwpResult r = api->npc_set_movement_type(self, npc, GWP_MOVEMENT_RUN);
if (r == GWP_ERROR_NOT_FOUND || r == GWP_ERROR_INVALID_STATE)
    forget_npc(npc); // the plugin's own function: the NPC went offline or died - a normal situation, we stop controlling it
else if (r != GWP_OK)
    g_log.error("npc_set_movement_type({}) failed: {}", npc, r); // INVALID_ARGUMENT / NOT_MAIN_THREAD - a bug in the plugin code
```

## Constant values

- **`GWP_*` values are frozen.** Constants that repeat an engine enum (movement types, postures, look, hit, slots, item states, stalker sounds, etc.) match it by number (the engine checks them at build time with `static_assert`) and match the Lua tables where there are any (`move.*`, `look.*`, `hit.*`, `stalker_ids.sound_*`): you can pass and compare them without conversion. Later versions only add new constants and do not renumber existing ones.
- **A function rejects a value above the last one named in its list**: `GWP_ERROR_INVALID_ARGUMENT` (for a read function, its "no value" answer). For example, `npc_set_movement_type` accepts only `GWP_MOVEMENT_WALK` .. `GWP_MOVEMENT_STAND`, `object_hit` only `GWP_HIT_BURN` .. `GWP_HIT_PHYSIC_STRIKE`, `inventory_item_in_slot` only `1` .. `GWP_SLOT_COUNT - 1`. A value that the next version adds will be rejected by an old engine in the same way, not interpreted in its own way.
- **Open lists are marked in a comment** in `gwp_api.h`: numbers without a name are valid there too. These are sounds that a script registered through `npc:add_sound` (above `GWP_STALKER_SOUND_SCRIPT`; mutant sounds have no names; `npc_play_sound`) and the item animation slot `animation_slot` from its config (`item_animation_slot`, "no slot" is `GWP_ANIMATION_SLOT_NONE`). Such numbers are set by configs and scripts, not by the engine, and the header gives no guarantees for them.

## Threads

All script code and the engine's game logic run on one thread, the **game logic thread**: the one currently executing the `GameThread` task (object updates, Lua, ALife). Usually this is the process main thread, but the task scheduler can hand `GameThread` to a worker thread while the main one waits for it, so in different frames these can be different threads. Two pieces of game logic code never run at the same time.

**Term.** Across the whole Plugin API, "main thread" means the game logic thread, not the process main thread. This is how to read the `is_main_thread` function, the `GWP_ERROR_NOT_MAIN_THREAD` code, the `@thread main` tag in the headers, the "Thread" column in the reference, and the log message `called outside the main thread`. Before the game loop starts (plugin loading, `gwp_plugin_init`), the thread that loads the plugins counts as such.

Rules for plugins:

- the engine calls `gwp_plugin_init`, `on_unload`, and all of the plugin's handlers on the main thread;
- `GwpEngineApi` functions are called only from the main thread unless the function description says otherwise (you can call these from any thread: `is_main_thread`, `is_debug_log`, `log`, `profile_add`, `profile_ticks`, `profile_zone_begin` / `profile_zone_text` / `profile_zone_end`, `task_worker_count`);
- inside the plugin you can start your own threads for computation, but they must not touch the engine;
- you can check the thread with the `is_main_thread` function, and you can call it from anywhere. Do not store the thread id at load time to compare with it: the game logic thread can change from frame to frame.

A plugin splits its heavy computation across the engine's worker threads through `task_parallel_for` (see "[Worker threads](../threads/)"): game data is read before the call, and results are written after it, on the main thread. The allowed thread is already given for each function: the `@thread main|any` tag in `gwp_api.h` and `gwp.hpp`, the "Thread" column in the group tables and in the "[Full API list](../all/)".

## Order between addons

**The order of `gwp_plugin_init` calls between addons not linked through `depends` is not guaranteed.** One thing is guaranteed: an addon listed in your `[addon] depends` is loaded before yours at game start and unloaded after it at exit (see "[Dependencies: depends](../../manifest/#dependencies-depends)"). The rest of the order is set by the addon list from the launcher `appdata/addons.ltx` (the order of its sections), and without it by the order of search roots and folder names (see "[Load order](../../loading/#load-order)"). The player changes it in the launcher, so you cannot rely on it. `plugin_reload <addon id>` and the restart of a crashed plugin call `gwp_plugin_init` of one plugin while the others have long been running: dependencies are not restarted together with it, and vice versa. The `on_unload` order is guaranteed only for dependencies; the order in which handlers of one event are called across different plugins is not guaranteed.

What follows from this:

- in `gwp_plugin_init` / `on_init`, set up only your own plugin: subscriptions, declarations of your own events and keys, binders, evaluators. Do not read another addon's data bus keys and do not count on its events and Lua functions: the addon may not be loaded yet;
- the exception is an addon from your `depends`: at game start its `gwp_plugin_init` has already run. Except for an "on demand" plugin (a location pack or a slot provider): it is loaded only while its pack or provider is active, that is, later than yours, and is unloaded when the set changes. The engine warns about this with the line `depends on '<id>', whose plugin loads only while its location pack / slot provider is active: ...`. Also, `depends` checks the addon itself, not its plugin: the plugin of a dependency with `required = false` may have failed to load, and later it may crash or reload. Check that what you need is in place (a data bus key, an event), and do not crash if it is not;
- start interacting with another addon later, on an event (for example, `alife_on_start` or the first `level_on_frame`), and be ready each time that it is gone: it is disabled, did not load, crashed, or is reloading. Such an addon has no key in the data bus (`data_get` does not find the value), and its events do not arrive;
- if a plugin needs to learn that another addon has appeared, subscribe to its event or to `data_on_changed` of the needed key, and do not count on the load order.
