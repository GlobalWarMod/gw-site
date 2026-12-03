---
title: "Plugin API: calling Lua"
description: "script_call calls a Lua function by name and returns its result. It is a bridge for the parts of the logic that still live only in scripts: story ids, the emission, the wounded state, and so on."
sidebar:
  label: "Calling Lua"
  order: 59
importedUpdated: 2026-11-18
---

The group is available since version **0.1**.

`script_call` calls a Lua function by name and returns its result. It is a bridge for the parts of the logic that still live only in scripts: story ids, the emission, the wounded state, and everything that relies on Lua tables and `save_var`. A plugin that moves an NPC scheme to C++ does the cheap and frequent part of the work on its own side and asks Lua only about the rare things.

The reverse direction is `script_export`: the plugin hands over its function, and Lua calls it through `plugins.call("<addon id>.<name>", ...)` (see "[Plugin functions for Lua](#plugin-functions-for-lua)").

`gwp::Plugin` has no wrapper for this group: the plugin calls `api()->script_call(...)` and `api()->script_export(...)`. It's convenient to build the argument values with `gwp::Value` (see "[Example](#example-gw_npc)").

## script_call

```c
GwpResult script_call(const GwpPlugin* self, const char* function, uint32_t argc, const GwpValue* argv,
                      GwpValue* result);
```

Calls `function` with `argc` arguments from `argv` and puts the first returned value into `result` (`GWP_T_NIL` if the function returned nothing). `result` can be `NULL` if you don't need the result; if it is set, it always becomes `GWP_T_NIL` at the start of the call.

| Return | When |
|---|---|
| `GWP_OK` | the function ran |
| `GWP_ERROR_NOT_FOUND` | there is no such function (`no such function` in the log) |
| `GWP_ERROR_CRASHED` | the function threw a Lua error (the error text is in the log) |
| `GWP_ERROR_INVALID_STATE` | Lua is not started yet (no message) or the nesting is deeper than 16 (`calls nested too deep`) |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL`, `function == NULL`, an empty name, or a name longer than 255 characters (no log message); `argc > 64` (`too many arguments`); an argument value fails the `GwpValue` check (`argc > 0` with `argv == NULL`, `reserved != 0`, a type above `GWP_T_ARRAY`, a string longer than 1 MiB, an array beyond 4096 elements / 8 levels, more than 65,536 values or 16 MiB of strings in one argument: `an invalid argument value`). The last two cases are written to the log, see "[Errors](#errors)" |
| `GWP_ERROR` | the Lua stack can't grow for the arguments (`the Lua stack cannot grow`); practically never happens |
| `GWP_ERROR_NOT_MAIN_THREAD` | called from a thread other than the main thread (`! [script] script_call called outside the main thread, ignored`) |

## Function name

- `"module.function"` is a function of the script `module.script`: `"xr_conditions.surge_started"`. If the script is not loaded yet, the engine loads it by the same path as its own calls by name (logic conditions, `xr_effects`).
- `"function"` without a dot is a global function, for example from `_g.script`: `"IsWounded"`, `"get_object_story_id"`.
- A found function is remembered by name. If a script replaces the function in its table after the first call, the plugin keeps calling the old one. A miss is not remembered: a function declared later (for example, in `on_game_start`) will be found by the next call, but every call of a nonexistent function searches for the name again, so don't call such a function often. The remembered data is reset with every new Lua state: the engine restarts Lua on a new game, a save load, and a level change (without the `-keep_lua` key). The per-function error counter is reset at the same time.

## Arguments and result

The value conversion is the same as for events (see "[How Lua values become GwpValue and back](../events/#how-lua-values-become-gwpvalue-and-back)"):

| `GwpValue` argument | In Lua |
|---|---|
| `GWP_T_NIL` | `nil` |
| `GWP_T_BOOL` | boolean |
| `GWP_T_INT`, `GWP_T_NUMBER` | number |
| `GWP_T_STRING`, `GWP_T_BYTES` | string |
| `GWP_T_VEC3` | `vector` |
| `GWP_T_OBJECT` | `game_object` if the object is online, otherwise `nil` |
| `GWP_T_SERVER_OBJECT` | a server object from the ALife registry if it exists, otherwise `nil` |
| `GWP_T_ARRAY` | a new table `{1..n}` (the elements go the same way) |
| `GWP_T_LUA_REF` | `nil` |

| Result in Lua | `GwpValue` |
|---|---|
| `nil` | `GWP_T_NIL` |
| boolean | `GWP_T_BOOL` |
| number | `GWP_T_NUMBER` (always `double`) |
| string | `GWP_T_STRING`, a copy (see below) |
| `game_object` | `GWP_T_OBJECT`, id |
| `vector` | `GWP_T_VEC3` |
| server object | `GWP_T_SERVER_OBJECT`, id |
| a table with keys exactly `1..n` (up to 4096) whose elements are values from this table (nested up to 8 levels, at most 65,536 values and 16 MiB of strings in total) | `GWP_T_ARRAY`, a copy (see below) |
| another table, a function, other userdata | `GWP_T_LUA_REF` without content |

So a plugin can call `xr_effects.*` / `xr_conditions.*`, which expect a parameter table `p`: an array of strings arrives in Lua as an ordinary table.

```cpp
// xr_effects.<name>(actor, npc, p): p is a parameter table from the logic, for example {"zat_b14_smart", "10"}.
// We build an array of two strings: in Lua it will be a new table {"zat_b14_smart", "10"}.
const GwpValue params[] = { gwp::Value::string("zat_b14_smart"), gwp::Value::string("10") };
const GwpValue args[] = {
    gwp::Value::object(m_api->actor_id()), // actor - game_object
    gwp::Value::object(npc),               // npc - game_object
    gwp::Value::array(params),             // p - a table {1..2}; params live until script_call returns - that is enough
};
const GwpResult r = m_api->script_call(m_self, "xr_effects.some_effect", 3, args, nullptr);
if (r == GWP_ERROR_NOT_FOUND)
{
    // The function is not in this build of the mod: run a native replacement or skip the effect.
}
else if (r == GWP_ERROR_CRASHED)
{
    // The function exists but failed with a Lua error: the text is already in the log, there is no point in repeating the call.
}
```

The function gets the object the way scripts expect it: `gwp::Value::object(npc)` arrives in Lua as the NPC's `game_object`, and `gwp::Value::number(npc)` as an id number. Look at what the function accepts: `IsWounded(npc)` expects an object, `get_object_story_id(id)` expects a number.

"Truthiness" of the result in the Lua sense (everything except `nil` and `false`) is checked like this: `result.type != GWP_T_NIL && !(result.type == GWP_T_BOOL && !result.u.b)`.

## How long the result lives

The result's string, bytes, and array (together with nested strings and elements) are a copy in the engine's memory, one per plugin. It is valid **until the next `script_call` of the same plugin**, including a nested one (a Lua function called this plugin's `plugins.call`, and that called `script_call`). Calls of other plugins don't touch it. If you need it longer, copy it at once. You can pass the result to `event_emit` (the engine copies the arguments before dispatch) and to the next `script_call` as an argument: it is converted to Lua before the copy is replaced.

## Errors

A Lua error doesn't crash the plugin: `script_call` returns an error code (the code table is in "[script_call](#script_call)"), and the log gets

```
! [plugin:<id>] script_call '<name>': <reason>
```

| Reason | What happened |
|---|---|
| `no such function` | there is no script or function with this name (`GWP_ERROR_NOT_FOUND`) |
| `<Lua error text>` | the function threw an error: the text is like that of `error()`, usually `file:line: message`, without a call stack (`GWP_ERROR_CRASHED`) |
| `error without a message` | the function threw an error that is not a string (`GWP_ERROR_CRASHED`) |
| `calls nested too deep` | the `script_call` nesting is greater than 16, see below (`GWP_ERROR_INVALID_STATE`) |
| `too many arguments (at most 64)` | `argc` is greater than 64 (`GWP_ERROR_INVALID_ARGUMENT`) |
| `an invalid argument value` | an argument failed the `GwpValue` check (`GWP_ERROR_INVALID_ARGUMENT`) |
| `the Lua stack cannot grow` | the Lua stack can't hold the arguments (`GWP_ERROR`) |

For one function, the log gets the **first 5** errors per Lua state (the counter is reset on a new game, a save load, and a level change; see "[Function name](#function-name)"). The fifth one carries the suffix ` (further errors of this function are not logged)`, and after that the engine is silent. The count is by function name, shared by all plugins. The return code always arrives.

## Nested calls

A Lua function called from a plugin can itself send an event or call something that arrives in the plugin again, and the plugin calls `script_call` again. This is allowed. The engine counts the depth of nested `script_call`s: the seventeenth level gets `GWP_ERROR_INVALID_STATE` and the message `calls nested too deep`. Usually this is infinite recursion "plugin → Lua → plugin".

## Cost and when to use it

The call itself costs about a microsecond (the name lookup is cached) plus the time of the Lua function. That is cheap for a rare question, but not for every frame of every NPC: hundreds of NPCs × tens of calls per second quickly eat the gain from moving to C++.

The rule: the frequent and cheap part of the decision goes on the plugin side, and `script_call` is for the rare part and for what relies on script state. It is best placed behind cheap checks that almost always cut off the question.

How many calls the plugin actually makes is shown by the console command `script_call_list` (see "[Console: script_call_list](#console-script_call_list)").

## Example: gw_npc

The native evaluator `eva_npc_vs_heli` (`GlobalWar/addons/gw_npc/src/npc_vs_heli.cpp`, see "[NPC planner](../goap/#example-gw_npc-and-eva_npc_vs_heli)") checks natively everything it can: online helicopters, `db.storage` fields, info portions, the enemy, and danger. Conditions that live only in Lua (a story NPC, the emission, a wound) it asks about **at the very end**, when a hostile helicopter has already been found nearby, which is almost never.

The calls are gathered in the `LuaFacts` class (`GlobalWar/addons/gw_npc/src/lua_facts.cpp`). It remembers the emission answer for one frame and the story NPC answer for the whole lifetime of the NPC's `db.storage` entry. A wound is computed natively from the `wounded.*` fields; `IsWounded` is called through `script_call` only if these fields are absent.

```cpp
// Lua's "is it true" answer: everything except nil and false.
// 1 - yes, 0 - no, -1 - the call failed (NOT_FOUND - no function, CRASHED - a Lua error; the engine has already written it to the log).
// The caller decides what to do with -1: for the emission and the story NPC it is "yes" (the careful answer), for IsWounded it is "no".
int LuaFacts::call_truthy(const char* function, const GwpValue* argv, uint32_t argc) const
{
    GwpValue result{};
    if (m_api->script_call(m_self, function, argc, argv, &result) != GWP_OK)
        return -1;
    return result.type != GWP_T_NIL && !(result.type == GWP_T_BOOL && !result.u.b) ? 1 : 0;
}

// The emission: a function without arguments.
const int surge = call_truthy("xr_conditions.surge_started", nullptr, 0);
// A story NPC: get_object_story_id expects an id number.
const GwpValue id_arg = gwp::Value::number(npc);
const int story = call_truthy("get_object_story_id", &id_arg, 1);
// Whether the NPC is wounded: _g.IsWounded expects a game_object.
const GwpValue object_arg = gwp::Value::object(npc);
const bool wounded = call_truthy("IsWounded", &object_arg, 1) > 0;
```

In the Lua version, these three checks go first and run on every cache miss; in the native one, only in the rare branch where the answer can become "yes".

## Plugin functions for Lua

```c
/* A plugin function that Lua calls. Arguments and result are as for events.
   GWP_OK - Lua gets *result; another code - Lua gets nil and the code text. */
typedef GwpResult(GWP_CALL* GwpExportFn)(void* user, uint32_t argc, const GwpValue* argv, GwpValue* result);

GwpResult script_export(const GwpPlugin* self, const char* name, GwpExportFn fn, void* user);
```

The reverse direction of `script_call`: the plugin hands over its function, and Lua calls it and gets the result.

```lua
local r, err = plugins.call("<addon id>.<name>", ...) -- the function result, or nil and the error text
if plugins.has("<addon id>.<name>") then ... end      -- whether such a function exists now
local v = plugins.version("<addon id>")              -- "0.1.0": which Plugin API version the plugin was built with
```

This way the Lua facade stays in scripts, while its body moves to the plugin. For example, `state_mgr.set_state(...)` stays a Lua function that all schemes call, and inside it checks `plugins.has` once and then calls `plugins.call` if the plugin is loaded, or the old Lua code if not.

### script_export

- Registers `fn` under the name `"<addon id>.<name>"`: the engine fills in the addon id itself, so names of different plugins don't collide. `user` arrives in `fn` as the first argument.
- `name` is 1 to 64 characters from `a-z`, `0-9`, `_`. Otherwise (and also when `self == NULL` or `fn == NULL`) you get `GWP_ERROR_INVALID_ARGUMENT` and `! [plugin:<id>] script_export '<name>': the name must be 1-64 characters a-z 0-9 _, and a function is needed`.
- A repeated `script_export` with the same name replaces the function and `user`.
- From another thread you get `GWP_ERROR_NOT_MAIN_THREAD` with no log message.
- An export lives until the plugin is unloaded or crashes, including across Lua restarts (a new game, a load, a level change): the `plugins` table is created in every new Lua state before the scripts load, and the engine keeps the export list. There is no separate "remove export" function. You can export right in `on_init`.

### plugins.call, plugins.has, and plugins.version

- `plugins.call(name, ...)` calls the function. If the function returned `GWP_OK`, `plugins.call` returns **one** value, the function's `*result` (`nil` if the function didn't touch it). Any other code gives **two** values: `nil` and the code text (the usual Lua `nil, err` pair). At most 16 arguments; extra ones are not passed.
- The error text is the code name without `GWP_ERROR_` in lowercase:

| Code | `err` |
|---|---|
| `GWP_ERROR_NOT_FOUND` | `"not_found"`; the same if there is no such function |
| `GWP_ERROR_INVALID_ARGUMENT` | `"invalid_argument"`; the same if `name` is not a string |
| `GWP_ERROR_NOT_SUPPORTED` | `"not_supported"` |
| `GWP_ERROR_INVALID_STATE` | `"invalid_state"` |
| `GWP_ERROR_ACCESS_DENIED` | `"access_denied"` |
| `GWP_ERROR_CRASHED` | `"crashed"`; the same if the function crashed (see "[Crashes](#crashes)") |
| `GWP_ERROR_NOT_MAIN_THREAD` | `"not_main_thread"` |
| `GWP_ERROR_VERSION_MISMATCH` | `"version_mismatch"` |
| `GWP_ERROR` and codes this engine doesn't know | `"error"` |

- If there is no such function (or `name` is not a string), you get `nil, "not_found"` (`nil, "invalid_argument"`) and the log gets **once per name** `! [plugins] plugins.call: no exported function '<name>' (logged once)` (`(not a string)` instead of the name). The facade should still check `plugins.has(name)` once (it answers `true` / `false` with no messages) and remember the answer: that way a miss doesn't cost a lookup on every call.
- A code other than `GWP_OK` is **not written** to the log by the engine: the calling script decides what counts as an error.
- `plugins.version(addon_id)` is the Plugin API version the addon's plugin was **built** with (`GwpPluginDesc::api_built`, filled in by `GWP_DEFINE_PLUGIN` / `gwp::Plugin`), as the string `"MAJOR.MINOR.PATCH"`. `nil` means there is no addon, or its plugin is not loaded now (not built, disabled, crashed and not yet reloaded). The engine doesn't load a plugin without `api_built`, so a loaded plugin always has a version. This is not the version of the addon itself from `addon.ltx`. You need it, for example, for a script to choose a path by the plugin's capabilities or to put the version into a bug report.
- A `script_call` made by the plugin from inside `plugins.call` runs in the same Lua thread (coroutine) as `plugins.call` itself.

### Value conversion

Arguments from Lua are converted the same way as event arguments from Lua (see "[How Lua values become GwpValue and back](../events/#how-lua-values-become-gwpvalue-and-back)"), and the result goes back to Lua the same way as `script_call` arguments:

| Argument in Lua | `argv[i]` |
|---|---|
| `nil` | `GWP_T_NIL` |
| boolean | `GWP_T_BOOL` |
| number | `GWP_T_NUMBER` (always `double`) |
| string | `GWP_T_STRING`: it points into Lua data and lives until the function returns |
| `game_object` | `GWP_T_OBJECT`, id |
| `vector` | `GWP_T_VEC3` |
| server object | `GWP_T_SERVER_OBJECT`, id |
| a table with keys exactly `1..n` (up to 4096) of values of this table, nested up to 8 levels, at most 65,536 values and 16 MiB of strings in total | `GWP_T_ARRAY`: a copy; the elements and their strings live until the function returns (a copy, because the function can call Lua through `script_call`, and that can change the source table) |
| another table, a function, other userdata | `GWP_T_LUA_REF` without content |

| `*result` | In Lua |
|---|---|
| `GWP_T_NIL`, `GWP_T_LUA_REF` | `nil` |
| `GWP_T_BOOL` | boolean |
| `GWP_T_INT`, `GWP_T_NUMBER` | number |
| `GWP_T_STRING`, `GWP_T_BYTES` | string (a copy) |
| `GWP_T_VEC3` | `vector` |
| `GWP_T_OBJECT` | `game_object` if the object is online, otherwise `nil` |
| `GWP_T_SERVER_OBJECT` | a server object from the ALife registry if it exists, otherwise `nil` |
| `GWP_T_ARRAY` | a new table `{1..n}` (a copy) |
| a value that fails the `GwpValue` check (`reserved != 0`, an unknown type, `NULL` with a nonzero length, a string longer than 1 MiB, an array out of bounds, more than 65,536 values or 16 MiB of strings) | `nil`, with one log entry per function: `! [plugin:<id>] plugins.call '<name>': GWP_OK with an invalid result value (...), Lua gets nil (logged once per function)` |

`*result` is `GWP_T_NIL` before the call. The engine copies the result's string, bytes, and array (with elements) **right after the function returns**, so they must outlive the return: a string from `argv`, a literal, or a plugin member buffer is fine, but a function's local `std::string` or local `GwpValue` array is not. The result is copied only if the function returned `GWP_OK`.

### Crashes

The call is protected the same way as the other plugin functions: a C++ exception or (on Windows) a hardware exception inside the plugin library is caught.

- Lua gets `nil, "crashed"`.
- A crash stops **the whole plugin**: all its exports are removed (`plugins.has` answers `false`, and a facade that checks it goes to the Lua path), as are its subscriptions, binders, engine callbacks, and evaluators; planners are stopped.
- In the host's common line, `<what>` is `its exported function '<addon id>.<name>'`, and in the lines about the exception itself it is `<addon id>.<name>`.
- The library is unloaded on the next frame and loaded again on the next save load or new game (at most 2 times per game launch); a freshly loaded plugin exports its functions in `on_init` as usual. Until then, Lua scripts that were already working through exports get `nil, "not_found"` from `plugins.call` (with one log entry: `no exported function '<name>' (logged once)`).

The log lines, the restart, and the `plugin_reload` command are in "[Plugin crash and restart](../../loading/#plugin-crash-and-restart)".

### Cost

On every call, the engine looks up the name in the export dictionary (the name is not cached), converts the arguments, and makes a protected call; the result string or array is copied. An array in the arguments or result costs the conversion of each element: for large lists, count this as part of the call cost. This is one "Lua → C++" transition per facade call: it pays off when there is a lot of work inside the function (the whole `set_state`, not a single check). A function that Lua would call once per frame for every NPC for the sake of a single number is better not exported but moved into the plugin together with the calling code.
### Example: a plugin function and its call from Lua

C++ side: the `distance` function computes the distance between two online objects, and the `distances` function computes it from one object to a list (an array on input and output).

```cpp
#include <gwp/gwp.hpp>

#include <cmath>
#include <vector>

class MyPlugin : public gwp::Plugin
{
    // The distance between two online objects; false - one of them is not online.
    bool distance_between(GwpObjectId a_id, GwpObjectId b_id, double& out) const
    {
        float a[3];
        float b[3];
        if (!api()->object_position(a_id, a) || !api()->object_position(b_id, b))
            return false;
        const float dx = a[0] - b[0];
        const float dy = a[1] - b[1];
        const float dz = a[2] - b[2];
        out = std::sqrt(dx * dx + dy * dy + dz * dz);
        return true;
    }

    // plugins.call("my_addon.distance", a, b) -> a number of meters; nil, "invalid_argument" - not two game_objects;
    // nil, "not_found" - one of them is not online.
    static GwpResult GWP_CALL distance(void* user, uint32_t argc, const GwpValue* argv, GwpValue* result)
    {
        const auto* plugin = static_cast<const MyPlugin*>(user);
        // Lua passes a game_object as GWP_T_OBJECT; anything else is the caller's error, not "no answer"
        if (argc < 2 || argv[0].type != GWP_T_OBJECT || argv[1].type != GWP_T_OBJECT)
            return GWP_ERROR_INVALID_ARGUMENT;
        double meters = 0.0;
        if (!plugin->distance_between(argv[0].u.id, argv[1].u.id, meters))
            return GWP_ERROR_NOT_FOUND;
        *result = gwp::Value::number(meters);
        return GWP_OK; // Lua gets *result only with GWP_OK
    }

    // plugins.call("my_addon.distances", a, {b1, b2, ...}) -> {d1, d2, ...}: a Lua table {1..n} arrives
    // as a GWP_T_ARRAY array, and the result array goes to Lua as a new table.
    static GwpResult GWP_CALL distances(void* user, uint32_t argc, const GwpValue* argv, GwpValue* result)
    {
        auto* plugin = static_cast<MyPlugin*>(user);
        const gwp::ValueView from(argc > 0 ? &argv[0] : nullptr);
        const gwp::ValueView list(argc > 1 ? &argv[1] : nullptr);
        if (from.object() == GWP_INVALID_OBJECT_ID || !list.is_array())
            return GWP_ERROR_INVALID_ARGUMENT;
        // The engine copies the result right after the return: we keep the elements in a class member, not in a local
        // vector (a local one would vanish before the copy).
        plugin->m_distances.clear();
        for (const GwpValue& item : list.array())
        {
            double meters = -1.0; // -1: the object is not online (the element is nil or not a game_object)
            plugin->distance_between(from.object(), gwp::ValueView(&item).object(), meters);
            plugin->m_distances.push_back(gwp::Value::number(meters));
        }
        *result = gwp::Value::array(plugin->m_distances);
        return GWP_OK;
    }

    GwpResult on_init() override
    {
        if (GWP_API_HAS(api(), script_export))
        {
            api()->script_export(self(), "distance", &distance, this);   // Lua: "my_addon.distance"
            api()->script_export(self(), "distances", &distances, this); // Lua: "my_addon.distances"
        }
        return GWP_OK;
    }

    std::vector<GwpValue> m_distances; // the elements of the distances result, live until the next call
};

GWP_DEFINE_PLUGIN(MyPlugin)
```

Lua side: the facade checks the plugin once and chooses the path.

```lua
local native_distance = nil -- nil: not checked yet

function distance(a, b)
  if native_distance == nil then
    native_distance = plugins.has("my_addon.distance") -- true while the plugin is loaded and hasn't crashed
  end
  if native_distance then
    -- The second value is the error text: "not_found" - someone is not online (or the function is gone already),
    -- "crashed" - the plugin crashed. In both cases we take the old path below.
    local meters, err = plugins.call("my_addon.distance", a, b)
    if meters then
      return meters
    end
    if err == "crashed" then
      native_distance = false -- the plugin is stopped until a reload: we don't try anymore
    end
  end
  return a:position():distance_to(b:position())      -- the old path without the plugin
end

-- Arrays: the table {npc1, npc2} goes to the plugin as an array, and the answer comes back as a new table.
function distances_to(actor, npcs)
  local result, err = plugins.call("my_addon.distances", actor, npcs)
  if not result then
    utils.debug("my_script: distances failed: %s", err)
    return {}
  end
  return result -- {d1, d2, ...}; -1 for those who are not online
end
```

The facade remembers the `plugins.has` answer for the whole Lua state. After the plugin crashes, `plugins.call` returns `nil, "crashed"` (the call it crashed on), then `nil, "not_found"`, and writes `no exported function` to the log once. If this matters, check `plugins.has` again after getting `nil`.

## Addon quests from a plugin

The Plugin API has no separate `task_*` group: a plugin manages addon quests (the `addons.register_task` registry, `gamedata\scripts\gw_tasks.script`) through `script_call` to the `addons.tasks.*` facade and the `gw_task_state` bus event. This is a **stable contract**: the names and arguments below don't change (like the other functions of the `addons` facade), and the plugin doesn't call the internal `gw_tasks` module.

**What a plugin can and can't do.**

- A plugin can't describe a quest (`def`): `def` has Lua functions (`done`, `on_give`, NPC rules), and `script_call` passes only values (a table with keys is not passed at all; `GWP_T_ARRAY` arrives as an array `{1..n}`). The quest is registered by the Lua part of the same addon (`[lua] entry`, `on_load`), and its callbacks call the plugin through `plugins.call("<addon id>.<name>", ...)` when needed.
- A plugin can manage giving, stages, and progress: these facade functions take only strings and numbers.
- To learn about a state change, subscribe to `gw_task_state(task_id, state, stage, owner, prev, reason)`: all arguments are `GWP_T_STRING` or `GWP_T_NIL`, and `stage`, `prev`, and `reason` can be `NIL` (the list of values is in the "[Event list](../events_list/)").

**Functions for `script_call`.** The name is `"addons.tasks.<function>"`: the engine resolves a nested dotted name the same way as `"module.function"` (it loads `addons.script`, then takes the `tasks` field). Only the first value arrives, and a result table with keys is a `GWP_T_LUA_REF` without content, so this lists the functions whose first value is a number, a string, a boolean, or an array.

| Function | Arguments | First value |
|---|---|---|
| `addons.tasks.give_from` | `task_id`, `giver_id` (`NUMBER` or `NIL`), `force` (`BOOL`: `true` means without the `is_available` conditions) | `"ok"` or a refusal reason: `"unknown"`, `"active"`, `"closed"`, `"cooldown"`, `"not_ready"`, `"requires"`, `"available"`, `"no_actor"`, `"ended"`, `"engine"` |
| `addons.tasks.status` | `task_id` | `"active"`, `"ready"`, `"inactive"`, `"cooldown"`, `"closed"`, `"unknown"` |
| `addons.tasks.stage` | `task_id` | the id of the current stage of an active quest; `NIL` means ready to hand in or not active |
| `addons.tasks.progress` | `task_id`, `objective` | the progress of the current assignment's objective (`NUMBER`; `0` means there is no assignment or objective). `count` and `done` are the second and third values and don't reach the plugin: completion is `status` / the event, and `count` is known to `def` |
| `addons.tasks.list_by` | `owner` (`STRING` or `NIL` for any addon), `status` (`STRING` or `NIL` for any) | an array of quest ids (`GWP_T_ARRAY` of strings) |
| `addons.tasks.is_available` | `task_id` | `BOOL` (the reason is the second value, which doesn't arrive) |
| `addons.tasks.is_registered`, `addons.tasks.is_ready` | `task_id` | `BOOL` |
| `addons.tasks.objective_ids` | `task_id`, `stage` (a stage id or number; `NIL` means the current one) | an array of the stage's objective ids (`GWP_T_ARRAY` of strings); `NIL` means the quest is not active or there is no such stage |
| `addons.tasks.add_progress`, `addons.tasks.set_progress` | `task_id`, `objective`, `n` | the new progress \| `NIL` (the quest is not active, there is no objective) |
| `addons.tasks.complete_objective`, `addons.tasks.reset_objective` | `task_id`, `objective` (for `reset_objective` the third is `keep_progress`) | `BOOL` |
| `addons.tasks.remove_objective`, `addons.tasks.has_objective` | `task_id`, `objective` | `BOOL` |
| `addons.tasks.set_stage` | `task_id`, `stage` (an id or number) | `BOOL` |
| `addons.tasks.ready`, `addons.tasks.complete`, `addons.tasks.cancel` | `task_id` | `BOOL` |
| `addons.tasks.fail` | `task_id`, `reason` (`STRING` or `NIL`) | `BOOL` |

Not for a plugin: `addons.tasks.give` (the second argument is a table with keys), `info`, `get`, `list(filter)` (a table with keys in the argument or result), `add_objective` (the objective is a table with keys; add the objective from the addon's Lua part).

Errors are as with any `script_call`: the facade functions don't throw Lua errors, and an invalid call (no quest, no objective) writes a `gw_tasks: ...` warning to the log and returns `false` / `NIL`. Call from the main thread (an event handler, a timer, `on_update`-like events).

```cpp
// The plugin of the my_hunt addon: its Lua part registers the quest "my_hunt_contract" with the objective "kill" (count = 10).
// The plugin counts kills itself (the cheap frequent part in C++) and moves the quest progress through the facade.
class HuntPlugin : public gwp::Plugin
{
    bool m_active = false; // the quest is active now - we know it from the event, not by asking Lua on every kill

    // The first result value as a string; empty means not a string or an error (the text is already in the engine log)
    std::string call_string(const char* function, std::initializer_list<GwpValue> args)
    {
        GwpValue result{};
        if (api()->script_call(self(), function, static_cast<uint32_t>(args.size()), args.begin(), &result) != GWP_OK)
            return {};
        // the result string lives until this plugin's next script_call - we copy it at once
        return std::string(gwp::ValueView(&result).string());
    }

public:
    GwpResult on_init() override
    {
        // gw_task_state(task_id, state, stage, owner, prev, reason): all arguments are strings or NIL
        subscribe("gw_task_state", [this](const gwp::EventView& e) {
            if (e.string(0) != "my_hunt_contract")
                return;                                   // other quests don't interest us
            const std::string_view state = e.string(1);
            m_active = (state == "active");               // "ready" and the ends - progress is no longer needed
            if (state == "failed")
                log().info("contract failed: {}", e.string(5)); // the reason: "time", "giver_dead", the fail's own reason
        });
        // Giving the quest at the start of the game: "ok" or a refusal reason ("active" - already given, "closed" - a one-time quest is closed)
        subscribe("alife_on_start", [this](const gwp::EventView&) {
            const std::string why = call_string("addons.tasks.give_from",
                {gwp::Value::string("my_hunt_contract"), gwp::Value::nil(), gwp::Value::boolean(false)});
            // after a save load there is no gw_task_state event - we ask for the state once
            m_active = (why == "ok") || call_string("addons.tasks.status", {gwp::Value::string("my_hunt_contract")}) == "active";
        });
        subscribe("monster_on_death_callback", [this](const gwp::EventView& e) {
            if (!m_active || e.object(1) != api()->actor_id())
                return;                                   // not active or the killer is not the player
            // +1 to the objective "kill"; the quest itself counts the objective completion and stages on its own tick
            const GwpValue args[] = {gwp::Value::string("my_hunt_contract"), gwp::Value::string("kill"),
                                     gwp::Value::number(1)};
            api()->script_call(self(), "addons.tasks.add_progress", 3, args, nullptr);
        });
        return GWP_OK;
    }
};
```

The same contract is handy for Lua code that doesn't need option tables: `addons.tasks.stage(id)`, `progress(id, objective)` → `n, count, done`, `give_from(id, giver_id, force)`, `list_by(owner, status)` ("[addons.* reference: quests](../../../addons/lua_api/#addonstasks)").

## An item menu line from a plugin

The Plugin API has no separate function for the item context menu (a right click in the inventory, trade, looting, or companion exchange window). The lines are managed by the base registry (`gamedata\scripts\gw_item_menu.script`, "[Item menu entries](../../../addons/lua_api/#item-menu-entries-addonsregister_item_menu)"), and a plugin works with it through two bus events and one facade function:

- `item_menu_on_build(item, mode, owner, partner)`: the menu is being built. `item` is the item `OBJECT`, `mode` is the window mode `STRING` (`"inventory"`, `"trade"`, `"dead_body"`, `"upgrade"`), `owner` is the `OBJECT` whose inventory holds the item, and `partner` is the window partner `OBJECT` (`owner` and `partner` can be `NIL`);
- `script_call("addons.item_menu_add", id, text)` is **only from the `item_menu_on_build` handler**: add a line; `text` is a translation id or ready text; the result is `BOOL` (`false` means outside a dispatch, or the text is already taken by a registry line in this menu);
- `item_menu_on_click(id, item, mode, owner, partner)`: a click on a registry line; `id` is a `STRING`, the one passed to `item_menu_add`.

The `item_menu_on_build` handler is called synchronously while the base builds the menu, so a nested `script_call` lands in the same menu (nested calls are allowed, see "[Nested calls](#nested-calls)"). A plugin can't register entries with Lua functions (`addons.register_item_menu`), because `script_call` doesn't pass functions; for them you need the addon's Lua part. You need an engine with the P45 fix (an xrGame rebuild): without it, the menu doesn't call addon lines and there are no events.

```cpp
// The plugin of the my_repair addon: a "Repair" line for a companion's weapon in the exchange window with them.
class RepairPlugin : public gwp::Plugin
{
public:
    GwpResult on_init() override
    {
        // The menu is being built: we decide whether our line is needed and add it through the base facade
        subscribe("item_menu_on_build", [this](const gwp::EventView& e) {
            if (e.string(1) != "dead_body")
                return;                       // the exchange with a companion is the window mode "dead_body"
            const GwpObjectId item = e.object(0);
            const GwpObjectId owner = e.object(2);
            // only other people's things (not the actor's) and only weapons
            if (owner == GWP_INVALID_OBJECT_ID || owner == api()->actor_id())
                return;
            if (!is_weapon(item))
                return;
            // the line id comes back in item_menu_on_click; the addon prefix keeps it from being confused with others
            const GwpValue args[] = {gwp::Value::string("my_repair_fix"), gwp::Value::string("st_my_repair_fix")};
            api()->script_call(self(), "addons.item_menu_add", 2, args, nullptr);
        });
        // A click on a registry line: whether it is our line - by id
        subscribe("item_menu_on_click", [this](const gwp::EventView& e) {
            if (e.string(0) != "my_repair_fix")
                return;
            repair(e.object(1));              // the item is argument 1
        });
        return GWP_OK;
    }

private:
    bool is_weapon(GwpObjectId item);         // our own check (object class, section)
    void repair(GwpObjectId item);            // our own logic
};
```

## Console: script_call_list

The `script_call_list` command prints to the log the calls between plugins and Lua by function, in both directions, starting with the most expensive by total time:

```
- [script] script_call, plugin -> Lua: 3 function(s) over 312.4 s
-        calls   calls/s  errors   total_ms   avg_us  function
-        48213     154.3       0     121.40     2.52  state_mgr_native.main_action_id
-         1920       6.1       0       9.80     5.10  xr_danger.update_danger_for
-          312       1.0       0       0.61     1.96  xr_conditions.surge_started
- [script] plugins.call, Lua -> plugin: 2 function(s) over 312.4 s, 0 call(s) of names not exported
-        calls   calls/s   total_ms   avg_us  function
-       210544     674.0     503.20     2.39  gw_npc.state_flag
-        52011     166.5     301.70     5.80  gw_npc.state_update
```

- `calls/s` is the average since the start of the game or since the last reset.
- `total_ms` and `avg_us` are the time inside the call: for `script_call`, the Lua function time; for `plugins.call`, the plugin function time. Nested calls are included in the outer call's time.
- `errors` for `script_call` are Lua errors and calls of a nonexistent function.
- `script_call_list reset` prints and zeroes the counters: handy for measuring one scene.

The `script_call` counters survive a Lua restart (a new game, a save load), and the `plugins.call` counters live as long as the plugin is loaded.

## Group functions

| Function | Thread | Description |
|---|---|---|
| `script_call(self, function, argc, argv, result)` | main | call a Lua function `"module.function"` or a global one; `GWP_ERROR_NOT_FOUND` means no function, `GWP_ERROR_CRASHED` means a Lua error (in the log) |
| `script_export(self, name, fn, user)` | main | hand a plugin function to Lua: `plugins.call("<addon id>.<name>", ...)`; `GWP_ERROR_INVALID_ARGUMENT` means a bad name or no function |

Types: `GwpExportFn` (returns `GwpResult`). Lua: the `plugins` table with the functions `call` (`nil, err` on an error), `has`, and `version`.

The functions are in `GwpEngineApi`, version 0.1: `script_call` is after the functions of the `npc` group (`character_community`), and `script_export` is later, after the planner functions (`planner_evaluate`). Availability check: `GWP_API_HAS(api, script_call)`; for `script_export`, `GWP_API_HAS(api, script_export)`.