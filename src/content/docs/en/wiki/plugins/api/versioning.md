---
title: "Plugin API: versions and compatibility"
sidebar:
  label: "Versions and compatibility"
  order: 116
importedUpdated: 2026-11-18
---

## Version number

```c
#define GWP_API_VERSION_MAJOR 0u // from 1.0: incompatible changes - a plugin of another MAJOR will not load
#define GWP_API_VERSION_MINOR 1u // from 1.0: additions, old plugins work; before 1.0: incompatible changes
#define GWP_API_VERSION_PATCH 0u // before 1.0: additions (0.1.0 -> 0.1.1); from 1.0: fixes with no interface change

#define GWP_MAKE_VERSION(major, minor, patch)  /* packs three numbers into one uint32_t */
#define GWP_API_VERSION  /* the version of the header the plugin was built with: GWP_MAKE_VERSION(0, 1, 0) */

// Packed versions can be compared as ordinary numbers:
//   if (api->api_version >= GWP_MAKE_VERSION(0, 2, 0)) { ... the engine is not older than 0.2 ... }
```

The version is packed into one 32-bit number: 10 bits major, 10 bits minor, 12 bits patch. Packed versions can be compared with the ordinary `<` and `>`.

The Plugin API has its own version, unrelated to the game version and the addon version.

## Compatibility rules

The rules are written at the start of `gwp_api.h` (the "Compatibility" block) and are followed on every edit of the header. "Major" in them is the first number starting from 1.0 and the `0.MINOR` pair before 1.0 (see "[What "major" means for the engine](#what-major-means-for-the-engine)").

- The **major** must match between the engine and the plugin, otherwise the plugin does not load. A new major is anything that breaks built plugins: removing, reordering, or changing a function or field, changing the meaning of an existing value. From 1.0 this is a MAJOR bump, before 1.0 a MINOR bump (`0.1` → `0.2`). Plugins of the previous major do not load with such an engine: the engine checks both `api_min` and the version of the header the plugin was built with — the `gwp_plugin_api_built` export before the plugin is called and `api_built` in `GwpPluginDesc` after it.
- An **additive step** only adds:
  - functions at the end of the `GwpEngineApi` table (the plugin checks each one with the `GWP_API_HAS` macro, see "[Checking that a function exists](#checking-that-a-function-exists)");
  - fields at the end of structures that start with `uint32_t size`;
  - constants, flags, `GwpValueType` values, error codes;
  - events and event arguments — at the end of the argument list.

  From 1.0 this is a MINOR bump, before 1.0 a PATCH bump (`0.1.0` → `0.1.1`). Each group of new functions is a separate step. Old plugins keep working with a new engine of the same major.
- **PATCH from 1.0** — fixes with no interface change.
- **Compare the result with `GWP_OK`**, not with a list of known codes: a newer engine may return an error code that is not in your header yet. Any code other than `GWP_OK` is a failure.

### What "major" means for the engine

The engine computes the "major" by semver: for versions `1.x.y` and above it is the first number, for `0.x.y` it is the `0.x` pair (before 1.0 a growth of the second number counts as breaking). The same rule applies to `[addon] api_min`, `[plugin] api_min`, and `GwpPluginDesc::api_built`:

| Engine version | Plugin or addon with version | Result |
|---|---|---|
| `0.1.0` | `api_min = 0.1.0` | loads |
| `0.1.0` | `api_min = 0.1.2` | does not load: the same major `0.1.x`, but newer than the engine (`plugin requires Plugin API 0.1.2, engine has 0.1.0`) |
| `0.1.0` | `api_min = 0.2.0` | does not load: a different major (`plugin built for Plugin API 0.2.x, engine has 0.1.0`) |
| `0.2.0` | `api_min = 0.1.0`, `api_built = 0.1.0` | does not load: a different major. All current plugins (`gw_npc`, `gw_eoc`, `gw_release`, `gw_sample_*`: `api_min = 0.1.0`) will not work with an engine `0.2.x` — they must be rebuilt |
| `1.2.0` | `api_min = 1.0.0` | loads: the same major `1.x`, not newer than the engine |
| `api_min` not set or `0.0.0` | — | no requirement |

`abi_major` stores only the first number, so before 1.0 the engine sees the difference between `0.1` and `0.2` by the version of the build headers: first by the `gwp_plugin_api_built` export — before the plugin is called (`version mismatch: the plugin is built with Plugin API 0.1.0 (0.1.x), the engine has 0.2.0 (0.2.x): ...`), then by `api_built` in `GwpPluginDesc` (`plugin header mismatch: ..., built with Plugin API 0.1.0 (0.1.x), engine 0.2.x: rebuild the plugin`). The plugin itself tells them apart with the `GWP_API_FITS` macro.

From this follows the rule for raising the version before 1.0 (decided, written in the "Compatibility" and "Deprecation" blocks of `gwp_api.h` and in `gwp.hpp`):

| Change | From 1.0 | Before 1.0 |
|---|---|---|
| additions only (functions at the end of the table, fields at the end of structures with `size`, constants, events) | MINOR (`1.2` → `1.3`) | PATCH (`0.1.0` → `0.1.1`) |
| breaking (removal, reordering, changing a signature or meaning) | MAJOR (`1.x` → `2.0`) | MINOR (`0.1` → `0.2`) |

Only the developer changes the version, at release time; the Plugin API has not been released yet, and `GWP_API_VERSION` stays `0.1.0`.

The field `abi_major` in structures is named after ABI (Application Binary Interface). Its value is the major version of the Plugin API.

## Structures, arrays, and reserved fields

- **A structure that crosses the engine ↔ plugin boundary starts with `uint32_t size`** (`GwpEvent`, `GwpSubscribeOptions`, `GwpBinderVTable`, `GwpActionVTable`, `GwpDanger`, `GwpSightParams`, `GwpHit`, and others) — or is frozen forever in its current form (`GwpValue`, `GwpBinderUpdate`, `GwpWorldProperty`). Two header structures have `abi_major` before `size`: `GwpEngineApi` (`abi_major`, `size`, `api_version`, `reserved`) and `GwpPluginDesc` (`abi_major`, `size`, `api_min`). The side that reads or writes such a structure uses `min(size, its own sizeof)`: a new engine does not read past the end of an old plugin's structure, and an old plugin does not see the new fields. So always zero a structure with `size` and set `size = sizeof(...)` of your header.
- **An array of structures is passed together with a stride** — the distance in bytes between records. Event batches (`GwpEventBatchHandler`) and binder update batches (`on_update`) arrive this way: walk the array with this stride, not with `sizeof` of your header — the engine's record may be longer or shorter. The `gwp::Plugin` and `gwp::Binder` classes from `gwp.hpp` do this themselves: when `stride != sizeof` they copy the records into an array of their own size (fields the engine does not have stay zero), and a handler with `std::span` notices nothing.
- **`reserved` fields are `0`, unknown flag bits are `0`.** The engine rejects anything else (by the header rule — `GWP_ERROR_INVALID_ARGUMENT`; for flag bits of a newer version some functions describe `GWP_ERROR_NOT_SUPPORTED` — see the function's page; registration functions return their invalid id, for example `GWP_INVALID_BINDER_ID`), so these fields and bits can be given a meaning later without breaking old plugins. A non-zero `GwpPluginDesc::reserved` rejects the plugin's whole header.
- **The layout is checked at compile time.** At the end of `gwp_api.h` the `GWP_STATIC_ASSERT` macro (`static_assert` in C++, `_Static_assert` in C11, and in C89/C99 and in MSVC in C mode without `/std:c11` — an array type of negative size; one check per line) checks the header offsets: `GwpEngineApi` — four `uint32_t` (`abi_major`, `size`, `api_version`, `reserved`), then the functions from offset 16; `GwpPluginDesc` — `api_min` at offset 8, `api_built` after `user` (offset 32 on a 64-bit platform); `GwpValue` — the union `u` at offset 8, after `type` and `reserved`; in `GwpEvent` — `size` and `flags` first (`id` at offset 8); in `GwpSubscribeOptions`, `GwpDanger`, `GwpSightParams`, `GwpImGuiFrame` — `size` first; in `GwpBinderVTable` and `GwpActionVTable` — `size` and `reserved` first; `GwpObjectId` is 2 bytes, `GwpBinderUpdate` is 8 bytes. On a 64-bit platform the sizes of `GwpValue` (24 bytes), `GwpEvent` (40 bytes), and `GwpSubscribeOptions` (40 bytes, `priority` at offset 32) are additionally checked; on a 32-bit one — only the offsets. A plugin built by a compiler with a different layout simply will not build.

The field `GwpEngineApi::reserved` after `api_version` is always `0` and keeps the function pointers aligned to 8 bytes on all platforms.

## Deprecated functions

- **A slot in the `GwpEngineApi` table is never `NULL` and is not removed within a major version.** If a function is present according to `GWP_API_HAS`, you can call it.
- A deprecated function keeps its slot and is marked `GWP_DEPRECATED` in a comment in `gwp_api.h` (this is an empty marker macro: a compiler attribute on a pointer in the table would give a warning on every access to the table).
- When a deprecated function can no longer work, it returns `GWP_ERROR_NOT_SUPPORTED` (or its own documented default value), but does not crash.
- It is removed only with the next major: from 1.0 — with a new MAJOR, before 1.0 — with a new MINOR.

## Where the version is checked

| Where | Who sets it | What the engine checks |
|---|---|---|
| `[plugin] api_min` in `addon.ltx` (if absent — `[addon] api_min`) | the addon author | the same major as the engine (before 1.0 — the `0.x` pair), and not newer than the engine; otherwise the library is not even loaded (`plugin requires Plugin API ...` or `plugin built for Plugin API ...`) |
| the `gwp_plugin_api_built` export (`GWP_PLUGIN_API_BUILT_NAME`) | the `GWP_PLUGIN_INIT` / `GWP_DEFINE_PLUGIN` macro (`GWP_API_VERSION` of the build headers) | right after the library loads, **before** `gwp_plugin_init` is called: the major equals the engine's major, otherwise the refusal is `version mismatch: the plugin is built with Plugin API ...` and the plugin code is not called. No export — the plugin starts only if the manifest has `api_min` (`[plugin]` or `[addon]`), otherwise the refusal is `the Plugin API the plugin is built for is unknown: ...` |
| `GWP_API_FITS(api, api_min)` in `gwp_plugin_init` | the plugin (`gwp::Plugin::init` does it itself) | checked by the plugin itself: the major of the engine table and `api->api_version >= api_min`; refusal — `GWP_ERROR_VERSION_MISMATCH`, and the engine explains code `2` in the reason (`gwp_plugin_init returned 2 (GWP_ERROR_VERSION_MISMATCH): ...`) |
| `GwpPluginDesc::abi_major` | the plugin | equals the first number of the engine version (`GWP_API_VERSION_MAJOR`) |
| `GwpPluginDesc::api_min` | the plugin | not higher than the engine version; `0` — "the one the plugin was built with" (`api_built`) |
| `GwpPluginDesc::api_built` | the plugin (`GWP_API_VERSION`) | required: the descriptor's `size` covers the field and it is not `0`, otherwise `plugin header mismatch: ..., no api_built (built with a pre-release header: rebuild the plugin)`. The major of `api_built` equals the engine's major (before 1.0 — the same `0.x` pair), otherwise `plugin header mismatch: ..., built with Plugin API <api_built> (<major>), engine <engine major>: rebuild the plugin`. It is written to the log: `* [addon:<id>] plugin '<name>' loaded (built with Plugin API <api_built>, engine <engine version>): <path>`; Lua reads it through `plugins.version("<addon id>")` |
| `GwpPluginDesc::reserved` | the plugin (`0`) | equals `0` if the descriptor's `size` covers the field |

On the plugin side, the first thing in `gwp_plugin_init` is to check `GWP_API_FITS(api, api_min)` and return `GWP_ERROR_VERSION_MISMATCH` on failure. `api->abi_major` alone is not enough: before 1.0 it is the same for `0.1` and `0.2` (`0`), while `GWP_API_FITS` compares the `0.MINOR` pair and that the engine is not older than `api_min`. This is what `gwp::Plugin::init` does, and it writes the refusal reason to the log (`gwp::log_version_refusal`). Declare the entry point with the `GWP_PLUGIN_INIT` macro (or `GWP_DEFINE_PLUGIN`): only then does the library export `gwp_plugin_api_built`, and the engine rejects a plugin of another major without calling it. For details see "[Entry point and plugin descriptor](../entry_point/#the-gwp_plugin_init-entry-point)".

**Which `api_min` to set.** By default — `GWP_API_VERSION`, the version of the headers the plugin is built with: this is what `gwp::Plugin::init` and `GWP_DEFINE_PLUGIN` do if you do not pass a second argument. On an older engine the plugin will not load, but all the functions of its header are in the table. A smaller value (`GWP_DEFINE_PLUGIN(MyPlugin, GWP_MAKE_VERSION(0, 1, 0))`) lets the plugin load on an older engine of the same major version (before 1.0 — the same `0.x` pair); then check every function newer than `api_min` with `GWP_API_HAS` before calling it. Keep `[plugin] api_min` in the manifest equal to the plugin's `api_min`: nobody compares them with each other. The engine checks each value separately and at its own moment (`[plugin] api_min` — before the library loads, `gwp_plugin_api_built` — after loading and before the call, `GwpPluginDesc::api_min` and `api_built` — after `gwp_plugin_init`), so a mismatch is visible only from one of the checks refusing earlier than another.

**Which headers to build with.** Build the plugin with the `gwp_api.h` / `gwp.hpp` of the engine of the game version you are releasing the addon for: the headers of that version ship with the game in `GlobalWar/addons/sdk/include/gwp/` (in the engine — `xray-16/src/xrAddonHost/include/gwp/`), and the plugin build CI takes them from the engine's branch or tag (`XRAY_REF`, see "[CI: release build](../../build/#ci-release-build)"). The player sees the engine's Plugin API version in the host's first line in the log (`* [addons] Plugin API 0.1.0, platform ...`) and in `addon_list`. Headers newer than the game of the same version may describe functions that its engine does not have yet (see below): call such functions only after `GWP_API_HAS`.

## Checking that a function exists

If a plugin is built with a header newer than the version of the engine it runs on, the new functions may be missing from the table. Check for them with the macro:

```c
#define GWP_API_HAS(api, field)  /* non-zero if the engine table has the field field */
```

```cpp
// Suppose version 1.1 gets a function some_new_function, and the plugin must work with engine 1.0 too
// (the same major 1.x; before 1.0 the major is the 0.x pair, see "What "major" means for the engine").
// The engine 1.0 has a shorter table, and the field some_new_function is not in it: touching it would read garbage.
// GWP_API_HAS compares the engine table size (api->size) with the field offset and tells whether it exists.
if (GWP_API_HAS(api, some_new_function))
{
    api->some_new_function(self);   // the engine is new - we use the function
}
else
{
    // the engine is old - we do without it or turn off the corresponding plugin feature
}
```

The macro compares the engine table size (`api->size`) with the field offset, so it answers exactly even when the version number does not help. The Plugin API version is raised when the engine is released, and between releases new function groups are appended to the end of the table under the current version (before the first release everything goes under `0.1.0`; after release each group is its own additive step, see "[Compatibility rules](#compatibility-rules)"). Neither the engine nor the build checks the header revision within one version, so an engine build of the same version may not have the functions from the reference yet. Check functions the plugin can do without with `GWP_API_HAS` — `gwp.hpp` does this too (`is_debug_log`, `event_subscribe_ex`, timers, binders, Tracy zones). For functions newer than the plugin's `api_min` the check is mandatory.

### Steps before release: only GWP_API_HAS

Until the Plugin API is released, the version stays `0.1.0` — the developer decided so: additive steps do not raise PATCH. So neither `api->api_version` nor `api_min` tell the steps apart: an engine with all the new functions and an engine without them answer with the same version `0.1.0`.

You can find out whether a step is in the engine **only** with the macro `GWP_API_HAS(api, <step function>)`. A step is appended to the table as a whole — the engine has either all of its functions or none — so it is enough to check one: the last function of the step or the one named by the comment at the start of the step in `gwp_api.h`. Structure fields, constants, and events of the step are checked by the same function: an engine without the step does not have them either.

The plugin group step (2026-11-14: `fs_*`, `cvar_register_string`, `console_command_*`, `log_set_level`, `game_save`, `item_params`, `draw_*`, `input_*`, `task_async`, `level_objects_in_radius`, `character_start_dialog`, `sound_play_attached`, `object_luminosity`, `npc_visibility_of`, the field `GwpSubscribeOptions::priority`, the events `actor_on_before_hit_ex`, `game_on_before_save`, `plugin_on_reloaded`) is checked like this: `GWP_API_HAS(api, task_async)`.

The ImGui tools step (2026-11-18: `imgui_tool_register`, `imgui_tool_unregister`, `imgui_tool_set_open`, `imgui_tool_is_open`, the structures `GwpImGuiToolDesc` / `GwpImGuiFrame`, the widget table `GwpImGuiApi`, the constants `GWP_IMGUI_*`) is checked like this: `GWP_API_HAS(api, imgui_tool_register)`. Functions that are later appended to the end of `GwpImGuiApi` are checked by the size of the table itself: `GWP_IMGUI_HAS(ui, <function>)` — "[ImGui tools](../imgui/#availability-check)".

`api_min` in `addon.ltx` and `GwpPluginDesc::api_min` **cannot express** "group X is needed": `api_min = 0.1.0` will let an engine without the step through too. If a step is mandatory for the plugin, check it yourself in `on_init` / `gwp_plugin_init` and refuse to load with a clear line in the log; if you can do without the step, turn off only the feature that depends on it.

```cpp
#include <gwp/gwp.hpp>

class MyPlugin : public gwp::Plugin
{
    bool m_async = false; // whether background tasks exist (the plugin group step)

    GwpResult on_init() override
    {
        // The version number will not help here: both an old and a new engine answer 0.1.0 before release.
        // The plugin group step is present entirely or not at all - we check one of its functions.
        m_async = GWP_API_HAS(api(), task_async);

        // An example of a mandatory dependency: the plugin's console command is always needed.
        // Without the step it cannot be registered - we refuse to load and explain why.
        if (!GWP_API_HAS(api(), console_command_register))
        {
            log().error("this engine has no console_command_register (the step of task_async): update the game");
            return GWP_ERROR; // the engine log will get "gwp_plugin_init returned ..." with a reference to our line above
        }

        // An optional feature: without task_async the file is read synchronously, the plugin is just slower.
        if (!m_async)
            log().warn("no task_async in this engine: the cache is read on the main thread");
        return GWP_OK;
    }
};

GWP_DEFINE_PLUGIN(MyPlugin)
```

## What is outside the ABI guarantee

The Plugin API version protects only what is described in the headers `gwp_api.h` and `gwp.hpp`: the layout of structures, the order and signatures of functions, the values of constants, and the meaning of calls. Many functions, however, work with data set by the **mod's scripts**, not by the engine. This data changes together with the mod, without raising the Plugin API version, and a plugin must survive its change.

| What | Who sets it | How the plugin learns of a change |
|---|---|---|
| the names and arguments of script events (`actor_on_*`, `npc_on_*`, `save_state`, and others from the "[Event list](../events_list/)" with a Lua source) | `SendScriptCallback` in scripts, the schema is the `intercepts` table in `axr_main.script` | the event stops arriving; `event_schema` returns a different schema |
| the `db.storage` fields mirrored by the storage (`active_section`, `meet.gtfo`, ...) | NPC logic schemes in scripts | `storage_key_index` returns `-1` |
| the squad fields read by `alife_squad_*` (`assigned_target_id`, `current_target_id`, `smart_id`, `current_action`, `always_arrived`, the `get_script_target` method, the `is_squad_monster` table) | the `sim_squad_scripted` class and `_g.script` | the function reads `nil` and returns the "none" value (`GWP_INVALID_OBJECT_ID`, `0`, `INT32_MIN`) |
| the Lua fields of squads and smarts behind the `GWP_FIELD_*` numbers (`alife_field_get` / `alife_field_set`) and the fields of `GwpSquadState` (`alife_squads_state`): the number and type of a field are part of the API, while the fields themselves and their meaning are set by scripts | the `sim_squad_scripted` and `se_smart_terrain` classes and simulation scripts | a field that scripts stopped filling reads as `GWP_T_NIL` (a value of a foreign type is also `GWP_T_NIL` and one line in the log); a field number unknown to the engine — `GWP_ERROR_NOT_SUPPORTED` |
| the names of Lua evaluators and Lua actions (`lua_name` in `evaluator_register` / `action_register`), the property and action numbers of the mod's schemes | NPC logic schemes in scripts | registration does not find such an evaluator or action on the NPC, and the NPC stays on Lua |
| the names and arguments of Lua functions for `script_call`, the Lua exports of other addons | the scripts of the mod and addons | `script_call` returns an error |
| the contents of configs: sections, keys, values (`ini_*`) | the configs of the mod and addons | `ini_*` returns `def` or `0` |
| console variables of the mod and other addons (`cvar_*`) | scripts and addons | `cvar_exists` returns `0` |
| the engine's internal Lua names: the `_gw_internal` table | the engine and the mod's scripts | not for plugins and addons, see below |

The rules the mod follows for this data so as not to break plugins without need:

- **event arguments are only appended at the end.** An existing argument is not removed, not reordered, and does not change type. A plugin that reads the first `N` arguments keeps working when there are more of them: check `argc` not for equality but for "at least", and ignore extra arguments;
- **an event name does not change.** A removed event simply stops arriving: a subscription to it stays valid, with no error;
- **a removed storage key** disappears from the list of mirrored fields: `storage_key_index` returns `-1` for it, and `storage_get` with such an index returns `0` and `GWP_T_NIL`. A key number (index) is not constant between builds: resolve it by name on every plugin load, do not store it in the save;
- squad fields, `lua_name`, and property numbers change only together with an edit of the `gw_npc` plugin, in one mod update.

What follows from this for a plugin:

- check every name received from the mod (an event, a key, a section, a Lua function) when the plugin loads, and behave sensibly if it is absent: turn off the related feature and write about it to the log once;
- a plugin and Lua scripts that are released together and depend on each other (exports, data bus keys, their own events and the meaning of their records) keep a **common protocol number**: the plugin gives its own through an export, the script compares it with its own once at game start and writes a warning to the log on a mismatch. This way you see at once that the player installed an old plugin with new scripts. An example is the `kProtocolVersion` of the `gw_eoc` plugin and `GW_EOC_PROTOCOL_VERSION` in `sim_brain.script` (the "Lua ↔ plugin protocol" section in `GlobalWar/addons/gw_eoc/README.md`). This is neither the Plugin API version nor the save block version;
- do not depend on values that are not in the reference: numeric scheme ids, the order of subscribers, the order of `gwp_plugin_init` between addons not linked through `depends` (see "[Order between addons](../conventions/#order-between-addons)").

### Internal Lua names

The engine registers several service functions and tables for the mod's scripts. They are collected in the global table `_gw_internal` and are part of neither the Plugin API nor the Lua API for addons: names, arguments, and even presence may change in any build without warning. Addon scripts must not call them.

| Name | Purpose |
|---|---|
| `_gw_internal.event_bus_set_lua_adapter(name, fn)` | the Lua argument adapter of an event the engine sends (registered by `axr_main.script`), see "[Lua argument adapter](../events/#lua-argument-adapter)" |
| `_gw_internal.event_bus_is_engine_source(name)` | `true` if the event is currently sent by the engine (its stage B group is active) |
| `_gw_internal.npc_storage` | the engine side of the `db.storage` mirror (`acquire` / `release` / `set` / `keys` / `handle`), called only by `npc_storage_bridge.script`, see "[Object storage](../storage/)" |
| `_gw_internal.logic` | the native parsing of condlists `pick_section_from_condlist` for `xr_logic.script` (`pick_section`, `shadow_result`, `stats`; the native choice is unconditional, the debug comparison with Lua is `npc_perf_condlist_shadow 0/1`) |

The tables `event_bus` (`declare`, `subscribe`, `unsubscribe`, `emit`, `schema`, `has_subscribers`, `list`), `data_bus` (`get`, `set`, `erase`, `has`, `keys`), `timer_bus` (`start`, `stop`, `remaining`, `list`, the constants `REAL_TIME`, `PERSISTENT`), and `plugins` (`call`, `has`, `version`) are an open Lua API that addons can rely on.
