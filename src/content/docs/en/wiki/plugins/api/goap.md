---
title: "Plugin API: NPC planner"
description: "Plugin API functions for the stalker planner (GOAP): native evaluators and actions instead of Lua, Lua / native / shadow modes, a plugin's own planners."
sidebar:
  label: "NPC planner"
  order: 56
importedUpdated: 2026-11-18
---

This group is available since version **0.1**.

A stalker decides what to do through a planner (GOAP). The planner has **world properties** — yes/no questions like "a hostile helicopter is nearby" or "a wounded NPC is nearby" — and actions that have preconditions and effects on these properties. The value of a property for a given NPC is computed by an **evaluator**. In Lua this is a subclass of `property_evaluator` with an `evaluate()` method, which a scheme puts into the planner through `manager:add_evaluator(id, ...)`; an example is `evaluator_npc_vs_heli` in `GlobalWar/gamedata/scripts/axr_npc_vs_heli.script`. The planner polls evaluators dozens of times per second for every nearby NPC, so an expensive Lua evaluator shows up in FPS.

The group has three parts:

- **Evaluators of the main planner** (`evaluator_*`): a plugin puts its own C function in place of a Lua evaluator — with one registration for all stalkers, without edits in scripts, and with a "Lua / native" switch on the fly.
- **Actions of the main planner** (`action_register` and its companions): the same "Lua / native / shadow" substitution for scheme actions. The planner stays the engine's own; only the one who runs the action steps changes (see "[Actions of the main planner](#actions-of-the-main-planner-action_register)").
- **A plugin's own planners** (`planner_*`): the same engine planner that Lua creates through `action_planner()`, but with native evaluators and actions. This way a Lua planner such as the state manager is moved to C++ entirely — with the same graph and the same decisions (see "[A plugin's own planners](#a-plugins-own-planners)").

This group has no wrappers in `gwp::Plugin`: a plugin calls the raw functions through `api()` (see "[Example: gw_npc](#example-gw_npc-and-eva_npc_vs_heli)").

## How it works: the proxy

```c
typedef uint32_t GwpEvaluatorId; /* 0 = GWP_INVALID_EVALUATOR_ID */

/* The value of a world property for npc: 1 or 0. */
typedef int(GWP_CALL* GwpEvaluatorFn)(void* user, GwpObjectId npc);
```

- A plugin registers a `GwpEvaluatorFn` function once for a "planner + property id" pair. In the planner of each stalker, the engine puts a **proxy** (`CNativeEvaluatorProxy`) in place of the Lua evaluator of this property.
- The Lua evaluator is **not deleted**: it lives inside the proxy. On every planner question, the proxy calls native, Lua or both, depending on the registration mode. That is why a mode change (`evaluator_set_mode`) is instant and applies to all NPCs at once: planners are not rebuilt.
- `evaluator_unregister`, a plugin unload and a plugin crash return the properties to Lua: the proxy immediately starts calling only the Lua evaluator, and at the nearest safe point of the frame (see "[When it is applied](#when-it-is-applied)") the Lua evaluator is put back in its place and the proxy is deleted.
- Scripts notice nothing: actions with preconditions on this property do not change. In `GWP_EVALUATOR_NATIVE` mode, `evaluate()` of the Lua object is simply not called.
- The proxy belongs to the planner, like any evaluator; the plugin deletes nothing itself and gets only the registration id.

## Modes

| Mode | Who decides | What is called |
|---|---|---|
| `GWP_EVALUATOR_LUA` (0) | Lua, as without a plugin | only the Lua evaluator; the native function is not called |
| `GWP_EVALUATOR_NATIVE` (1) | native | only the native function; the Lua evaluator is not called |
| `GWP_EVALUATOR_SHADOW` (2) | Lua | both; the planner gets the Lua value, and calls where the answers differed are counted in `mismatches` |

`SHADOW` is a check mode: NPC behavior does not change, and the mismatch counter shows whether native answers the same way as Lua. It is more expensive than both other options — both Lua and native are called. In this mode the proxy calls the Lua evaluator **bypassing the engine cache** (`npc_perf_evaluator_cache.ltx`): otherwise the native answer would be compared with an answer that is up to the policy TTL old, and mismatches would pile up on every state change.

## Which NPCs get native

- Stalkers only (class `AI_STL_S`): monsters have no such planner.
- Only on top of a **Lua evaluator** (an object of a script class that inherits `property_evaluator`) with the name `lua_name`. The name is the second constructor argument: `evaluator_npc_vs_heli(npc, "eva_npc_vs_heli", storage)` → `"eva_npc_vs_heli"`. `lua_name == NULL` (or an empty string) — any Lua evaluator.
- If the property holds something else, the NPC is left as is and counted in `skipped`:
  - a constant evaluator: schemes put `property_evaluator_const(false)` in dead, zombied and `actor_visual_stalker` NPCs (see `add_to_binder` in `axr_npc_vs_heli.script`) — for such an NPC the property stays a constant;
  - a Lua evaluator with a different name — another scheme has taken this property;
  - an engine evaluator.
- If the property is not in the planner (the scheme is not connected to this NPC or has not added the evaluator yet) or it still holds an engine evaluator, the engine tries again every 100 ms for 10 seconds after the NPC spawns or the registration happens. The NPC is queued again for the same 10 seconds on every change of `active_section` (the engine sees it through the `db.storage` mirror): a scheme adds its evaluators when its section is activated. This is how native reaches NPCs whose logic starts late (`setup_logic` is called when a smart terrain has found work for them) and the evaluators of schemes that appear only on a switch to their section (`camper`, `patrol`, `walker`, `animpoint`). A dead NPC does not wait in the queue: schemes of the living do not appear on a corpse.

## When it is applied

- On registration — to all online stalkers, afterwards — to every stalker that appears on the level: after a successful `net_spawn` of its Lua binder, where schemes add their evaluators.
- Planners are changed not at the moment of the call, but at the point of the frame where no planner is working: right after the pass of the object planner, on the same thread. Replacing an evaluator during a plan search breaks the planner's containers.
- On pause the planner pass does not run, and changes wait for its end.
- You can register right in `on_init`: there is no level yet, and native will be received by all stalkers that appear.
- When a stalker goes offline, its planner is deleted together with the proxy (`installed` decreases); when it comes back online, it gets native again.

## The main planner and subplanners

The first argument of `evaluator_register` after `self` is `planner`:

| Value | Where the property is | Lua equivalent |
|---|---|---|
| `GWP_PLANNER_MAIN` (`0xFFFFFFFF`) | the main NPC planner | `npc:motivation_action_manager()` |
| the id of an action of the main planner | a subplanner that is itself this action | `cast_planner(manager:action(id))`, for example `stalker_ids.action_combat_planner`, `stalker_ids.action_danger_planner` |

A subplanner is looked up by an exact id comparison. If there is no such action or it is not a planner, the property is considered absent: attempts go on as described above.

**One registration per "planner + property" pair for all plugins.** A second registration of the same property (by your own or someone else's plugin) is refused with a message in the log. The same property in the main planner and in a subplanner are two different pairs, and they can be registered separately.

## Save

Registration writes nothing to the save. `save` / `load` of the proxy pass the stream of the nested Lua evaluator through byte for byte: the planner's save stream is positional and has no tags, and an extra byte would shift everything after it. So saves with and without the plugin are interchangeable, and the mode can be changed at any time.

A native evaluator is a function of the world state and of its own plugin. If a plugin needs state that survives a save, its place is the plugin block (group "[Data in the save](../save/)") or the fields of "[Object storage](../storage/)".

## The mode argument: mode and flags

```c
#define GWP_MODE_MASK 0x0000FFFFu       /* low 16 bits: the mode */
#define GWP_MODE_FLAGS_MASK 0xFFFF0000u /* high 16 bits: flags */
```

The `mode` argument of `evaluator_register`, `evaluator_set_mode`, `action_register` and `action_set_mode` consists of two parts:

| Bits | Mask | What they mean |
|---|---|---|
| low 16 | `GWP_MODE_MASK` | the mode: `GWP_EVALUATOR_*` for evaluators, `GWP_ACTION_*` for actions |
| high 16 | `GWP_MODE_FLAGS_MASK` | flags that refine the mode |

**No flags are defined yet.** The flags are reserved for the future, so that a new version can add a refinement to a mode without adding new functions. For now, any set flag bit is a refusal: `evaluator_register` / `action_register` return an invalid id (`GWP_INVALID_EVALUATOR_ID` / `GWP_INVALID_ACTION_REG_ID`) with the reason `a flag bit in mode` in the log, and `evaluator_set_mode` / `action_set_mode` return `GWP_ERROR_NOT_SUPPORTED`. This way a plugin built for a future version with a flag gets an explicit refusal on an old engine, not silently a different mode. Pass the mode as is: `GWP_EVALUATOR_NATIVE`, not `GWP_EVALUATOR_NATIVE | <something>`. A mode larger than the last named one (`GWP_EVALUATOR_SHADOW`, `GWP_ACTION_VERIFY`) is rejected the same way. The values of modes and masks are frozen; the general rule is in "[Constant values](../conventions/#constant-values)".

```cpp
// A mode from a console variable of your own addon (0/1/2; "my_addon_mode" is an example). The value is entered by the user, so we check the range ourselves:
// a negative int cast to uint32_t is flag bits (-1 = 0xFFFFFFFF), and the engine would reject
// such a mode entirely (an invalid id from register, GWP_ERROR_NOT_SUPPORTED from set_mode).
const int value = api->cvar_get_int("my_addon_mode", 0);
const uint32_t mode = value >= 0 && value <= 2 ? static_cast<uint32_t>(value) : GWP_EVALUATOR_LUA;
```

## evaluator_register

```c
GwpEvaluatorId evaluator_register(const GwpPlugin* self, uint32_t planner, uint32_t property_id,
                                  const char* lua_name, GwpEvaluatorFn fn, void* user, uint32_t mode);
```

| Argument | What it means |
|---|---|
| `planner` | `GWP_PLANNER_MAIN` or the id of a subplanner action (see above) |
| `property_id` | the property id — the same number as in the script (`axr_npc_vs_heli.evaid = 188117`) |
| `lua_name` | the name of the Lua evaluator that native is put on top of; `NULL` — any |
| `fn` | the native function, required |
| `user` | a pointer that is passed to `fn` |
| `mode` | the initial mode, `GWP_EVALUATOR_*`; the flag bits (`GWP_MODE_FLAGS_MASK`) must be zeros (see "[The mode argument](#the-mode-argument-mode-and-flags)") |

Returns the registration id or `GWP_INVALID_EVALUATOR_ID` (0) with a message in the log:

| Message | Reason |
|---|---|
| `! [plugin:<id>] evaluator_register: no function (mode 0x<mode>)` | `fn == NULL` |
| `! [plugin:<id>] evaluator_register: a flag bit in mode (mode 0x<mode>)` | a flag bit (`GWP_MODE_FLAGS_MASK`) is set in `mode` |
| `! [plugin:<id>] evaluator_register: unknown mode (mode 0x<mode>)` | the mode (`mode & GWP_MODE_MASK`) is larger than `GWP_EVALUATOR_SHADOW` |
| `! [goap] evaluator_register called without the plugin handle (self), ignored` | `self == NULL` |
| `! [plugin:<id>] evaluator_register: property <N> is taken by addon '<id>'` | this "planner + property" pair is already registered |
| `! [plugin:<id>] [goap] evaluator_register called outside the main thread, ignored` | called not from the main thread |

With the `-addon_debug` key, a successful registration writes `* [plugin:<id>] native evaluator #<N> registered: property <P>, planner main, lua '<name>', mode <M>` (`subplanner` instead of `main` for a subplanner, `*` instead of the name when `lua_name == NULL`).

The registration id is unique within a game run. A registration lives until `evaluator_unregister`, an unload or a crash of the plugin, and survives a level change and a save load: it is applied again on every stalker spawn.

## evaluator_unregister

```c
GwpResult evaluator_unregister(const GwpPlugin* self, GwpEvaluatorId evaluator);
```

Removes the registration: proxies immediately call only Lua, and at the nearest safe point of the frame the Lua evaluators are put back. After the call the id is invalid: `evaluator_set_mode` will return `GWP_ERROR_NOT_FOUND`, `evaluator_stats` — `0`. The property can be registered again right away.

| Return | When |
|---|---|
| `GWP_OK` | the registration is removed |
| `GWP_ERROR_NOT_FOUND` | an unknown id, someone else's or an already removed registration |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL` |
| `GWP_ERROR_NOT_MAIN_THREAD` | called not from the main thread |

When a plugin is unloaded, the engine removes its registrations itself.

## evaluator_set_mode

```c
GwpResult evaluator_set_mode(const GwpPlugin* self, GwpEvaluatorId evaluator, uint32_t mode);
```

Changes the registration mode — at once for all NPCs, from the next planner question. Counters are not reset. With `-addon_debug`, a change writes `* [plugin:<id>] native evaluator #<N>: mode <old> -> <new>`.

| Return | When |
|---|---|
| `GWP_OK` | the mode is set |
| `GWP_ERROR_NOT_SUPPORTED` | `mode` has a flag bit (`GWP_MODE_FLAGS_MASK`) or the mode is larger than `GWP_EVALUATOR_SHADOW`: a value of a later API version (see "[The mode argument](#the-mode-argument-mode-and-flags)") |
| `GWP_ERROR_NOT_FOUND` | an unknown id, someone else's or an already removed registration |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL` |
| `GWP_ERROR_NOT_MAIN_THREAD` | called not from the main thread |

The order of checks and the general meaning of the codes are in "[Changing the game and error codes](../conventions/#changing-the-game-and-error-codes)". The refusal log lines: without `self` — `! [goap] <function> called without the plugin handle (self), ignored`, from another thread — `! [plugin:<id>] [goap] <function> called outside the main thread, ignored` (for functions without `self` — `evaluator_stats`, `action_stats`, `npc_action_running_mode`, `planner_current_action`, `planner_evaluate` — without the plugin id: `! [goap] <function> called outside the main thread, ignored`); the `GWP_ERROR_NOT_SUPPORTED` refusal is written only with `-addon_debug`: `~ [plugin:<id>] evaluator_set_mode: unknown mode or a flag bit`.

## evaluator_stats

```c
int evaluator_stats(GwpEvaluatorId evaluator, GwpEvaluatorStats* out);

typedef struct GwpEvaluatorStats
{
    uint32_t size;         /* the plugin's sizeof(GwpEvaluatorStats) */
    uint32_t mode;         /* GWP_EVALUATOR_* now */
    uint32_t installed;    /* how many NPCs have the proxy in the planner now */
    uint32_t skipped;      /* how many NPCs were skipped: another evaluator in the property, or the NPC died in the queue */
    uint64_t native_calls; /* calls of the native function */
    uint64_t lua_calls;    /* calls of the Lua evaluator through the proxy */
    uint64_t mismatches;   /* SHADOW: calls where native and Lua answered differently */
} GwpEvaluatorStats;
```

Zero the structure and set `size = sizeof(GwpEvaluatorStats)`. The engine fills no more than `size` bytes and writes into `size` how much it filled. It returns `1`, or `0` — an unknown or removed id, `out == NULL`, `size` less than 8, a call not from the main thread (in the log — `! [goap] evaluator_stats called outside the main thread, ignored`). It does not take `self`: you can view the statistics of someone else's registration too.

- The call counters run from the moment of registration and accumulate in all modes: `lua_calls` grows in `LUA` and `SHADOW`, `native_calls` — in `NATIVE` and `SHADOW`.
- `installed` is the current number, `skipped` is accumulated. An NPC gets into `skipped` once, when the attempts after its spawn are over: native stands on all its other properties, and this one stayed on the old evaluator. An NPC whose planner never got the property (the scheme is not its own: camper, patrol, walker, animpoint) is not counted in `skipped`: `evaluator_list` shows such NPCs in the `absent` column, and with `-addon_debug` they are not written to the log one by one. Attempts after a section change do not go to `skipped` or to the log: a property of a scheme that the NPC does not have is normal. A new registration puts all online stalkers in the queue again, and earlier skips of other registrations may be counted again: this is statistics, not an exact count.
- With the `-addon_debug` key, every skip is written to the log with a reason:

```
~ [goap] native evaluator #7 'danger' (property 8) skipped for 'sim_default_bandit_0123' (4521): the Lua evaluator 'danger_quest' holds the property, not 'danger'
~ [goap] native evaluator #5 'wounded' (property 2084) skipped for 'esc_2_12_stalker_wolf' (812): the Lua evaluator 'wounded_quest' holds the property, not 'wounded'
```

  Reasons: the property holds not a Lua evaluator (a scheme constant, an engine evaluator); the property holds a Lua evaluator with a different name; the property holds the proxy of another native registration. The other lines (also only with `-addon_debug`):
  - An NPC without a single property after 10 seconds: `~ [goap] '<NPC>' (<id>): none of the native evaluators found its property in 10 s (no logic yet?); tried again when its active_section changes` — native will be installed when its `active_section` changes.
  - A corpse from the very start (loaded with the save, went online dead): it is not counted in `skipped` or `absent`, one line `~ [goap] '<NPC>' (<id>) is dead: native evaluators and actions not installed`. Native is not installed on a dead NPC: its planner no longer works.
  - An NPC that died in the queue: it is counted for every registration that did not get installed on it — in `absent` if the property (action) is not in the planner, otherwise in `skipped`; there is one line — `~ [goap] '<NPC>' (<id>) is dead (died in the queue, counted as skipped): native evaluators and actions not installed`.
  - For actions a skip is written the same way: `~ [goap] native action #<N> '<lua_name>' (id <A>) skipped for '<NPC>' (<id>): <reason>`.
- Attempts go once per 100 ms, not every frame, and registrations that are already installed are not repeated in them: a spawn wave puts hundreds of NPCs in the queue. In Tracy the queue is visible as the zone `goap/ApplyPending` (the text is how many are in the queue).

## Rules for a native evaluator

- **A pure function.** It returns `1` or `0` and changes nothing: not the NPC, not `db.storage`, not info portions, and it does not send events with consequences. It is called in the middle of a plan search, as many times as the planner needs.
- **Cheap.** Native is called as often as a Lua evaluator — dozens of times per second for every nearby NPC. The engine's evaluator cache (`npc_perf_evaluator_cache.ltx`, a policy by the name of the Lua evaluator) acts on the Lua evaluator inside the proxy only in `LUA` mode; the engine **does not cache** a native call. If the answer is expensive, keep a cache of your own, like `gw_npc`: the answer lives 500 ms plus `id % 97` ms per NPC — as in the Lua version. `gw_npc` also reads the same file: a line with the Lua name of the evaluator (a number or `ttl`) sets the cache lifetime in `NATIVE` mode. After `ai_evaluator_cache_reload`, the engine sends the event `ai_evaluator_cache_on_reload` (no arguments), and the plugin rereads the file on it.
- **Time** — `level_time_ms()` of the group "[Level and world](../level/#level-time-level_time_ms)", `time_global()` in Lua.
- **NPC data** — the functions of the groups "[NPC state](../npc/)", "[Object storage](../storage/)", "[Game objects](../objects/)", "[Info portions](../info/)". What lives only in Lua goes through `script_call` of the group "[Calling Lua](../script/)", and only in rare branches.
- **Move the side effects of the Lua evaluator beforehand.** Besides the answer, many Lua evaluators do work: `meet_contact` calls `meet_manager:update()` (dialogs, trading, the `gtfo` and `dtimer` fields), `wounded` — `wound_manager:update()` with `save_var`, `danger` sets `danger_flag`, `eva_dont_shoot` — `rx_dont_shoot`. In `NATIVE` mode the Lua `evaluate()` is not called, and this work stops. Before moving such an evaluator, move the effect to where it belongs: a binder, an action or an event handler; a result that Lua actions read goes into an object storage field. `eva_npc_vs_heli` was chosen first because it is almost pure: it writes only the fields of its own cache, and the scheme action updates its caches itself.
- **Catch exceptions inside.** Otherwise the crash policy below applies.

## Errors and crashes

A call of a native function is protected the same way as the other plugin functions: a C++ exception or (on Windows) a hardware exception inside the plugin library is caught, and the game goes on.

- The Lua evaluator answers this call.
- A crash stops the **whole plugin**. All its evaluator and action registrations are removed: proxies immediately call only Lua, at the nearest safe point of the frame the Lua evaluators are put back, and registration ids become invalid. Together with them, the subscriptions, binders, callbacks of "[Engine decisions](../callbacks/)" and exports are removed, and the plugin's planners are stopped.
- In the host's common line, `<what>` is `its native evaluator of property <N>`; in the lines about the exception itself it is `native evaluator`.
- The library is unloaded on the next frame and loaded again on the next save load; a plugin loaded anew registers evaluators as usual.

The log lines, the restart and the `plugin_reload` command are in "[Plugin crash and restart](../../loading/#plugin-crash-and-restart)".

Group functions do not crash the game because of arguments: a wrong argument gives `GWP_INVALID_EVALUATOR_ID`, a `GWP_ERROR*` code or `0` (see the tables above).

## Console: evaluator_list

The `evaluator_list` command prints all registrations to the log:

```
- [goap] 1 native evaluator(s):
-   #1    gw_npc                   property=188117 lua=eva_npc_vs_heli          mode=shadow installed=37   skipped=4    absent=0    native=81234 lua_calls=81234 mismatches=12
```

Columns: `#` — the registration id, the addon id, `property` — the property id, `lua` — the name of the Lua evaluator (`*` — any), `mode` — `lua` / `native` / `shadow`, `installed` and `skipped` — as in `GwpEvaluatorStats`, `absent` — NPCs that do not have the property (the scheme is not theirs), `native` — native calls, `lua_calls` — Lua evaluator calls through the proxy, `mismatches` — mismatches in `shadow`. A removed registration whose proxies are not yet removed from planners is marked ` (removed)` until the nearest safe point of the frame.

Then the same command prints the action registrations (`action_register`):

```
- [goap] 1 native action(s):
-   #<N>  <addon>                  planner=<P> action=<A> lua=<name> mode=<mode> installed=<I> skipped=<S> absent=<B> native=<n> lua_steps=<l> handovers=<h> running=<rn>/<rv>
```

Columns: `planner` — the `planner` of the registration (`4294967295` — `GWP_PLANNER_MAIN`), `action` — the action id, `mode` — `lua` / `native` / `verify`, `native` and `lua_steps` — `native_steps` and `lua_steps` from `GwpActionStats`, `handovers` — handovers of the run to Lua, `running` — `running_native/running_verify`; the rest are as for evaluators.

## Profiling

With the `-npc_cpp_profile` key, the time of every native call goes into the top of script evaluators of the report (`* npc_cpp_profile script_evaluator_top=<N>`) as a separate line `<lua_name>#native`, for example `eva_npc_vs_heli#native` (`property#native` if `lua_name` is not set). The Lua evaluator inside the proxy is measured as before, under its own name. So:

| Mode | Lines in the top |
|---|---|
| `LUA` | `eva_npc_vs_heli` |
| `SHADOW` | `eva_npc_vs_heli` and `eva_npc_vs_heli#native` |
| `NATIVE` | `eva_npc_vs_heli#native` |

For a `#native` line, `cache_hits` is always `0`: the engine cannot see the plugin's cache, and `calls` includes all calls, including answers from the plugin's cache. Only the most expensive lines get into the top: a cheap native evaluator may not show up in it. How to read the report — "[Console and profile](../console/#profiling)".

## Differences from a Lua evaluator

| | Lua evaluator | Native evaluator |
|---|---|---|
| how it appears | a scheme: `manager:add_evaluator(id, evaluator(...))` for each NPC | one `evaluator_register` for all NPCs; put on top of the scheme's Lua evaluator |
| how many per property | one | one registration per "planner + property" pair for all plugins |
| change on the fly | no: `remove_evaluator` deletes the object | `evaluator_set_mode` for all NPCs at once, the Lua evaluator is kept inside the proxy |
| cache | the engine policy by name (`npc_perf_evaluator_cache.ltx`) and its own cache in `storage` | only its own, on the plugin side |
| save | `save` / `load` of the evaluator into the planner stream | writes nothing to the save; the stream is the Lua evaluator's |
| dead and zombied | the scheme's constant evaluator | not touched, `skipped` |
| exception | a Lua error in the log | all the plugin's registrations are removed, the properties returned to Lua |
| profile | the line `<name>` in the evaluator top | the line `<name>#native` |

## Example: gw_npc and eva_npc_vs_heli

The first consumer of the group is the official plugin `GlobalWar/addons/gw_npc/` (`addon.ltx`, `src/gw_npc.cpp`; the list of parts is in the comment at the start of `gw_npc.cpp`). In it, `std::array<NativeEvaluator*, 34> m_parts` holds 34 evaluator parts: 31 named ones from the table below, 2 more registrations of the same evaluators in subplanners (`danger` — in danger subplanner 91, `combat_enemy` — in combat subplanner 89; each pair is one part) and the evaluator `reach_task` (`reached_task_location`, `reach_task.cpp`, planner 88).

Native behavior is always on: the parts have no on/off switches, and Lua works only as a fallback when the plugin is absent or a part could not register. For debugging there is the console cvar `gw_npc_debug_shadow`: `0` (default) — everything is native; `1` — parts with a check mode (evaluators, actions, inputs, `move_mgr`, the monster binder, danger parts) work in shadow/verify: Lua decides, native computes in parallel and compares; `2` — checking only the `script_danger_eval` part. The plugin's other variables are numeric tuners (`gw_npc_*_ms`, `*_budget`, `*_budget_us`, `lane_*`, `budget_adaptive` / `_min_pct`, `meet_far_dist`, `meet_far_fresh_ms`, `usability_fresh_ms`, `state_mgr_idle_skip_ms`). Names like `gw_npc_input_*` and `gw_npc_scan_*` in the report and log are names of parts, not console variables.

The number 34 does not include the plugin's separate parts: the binder inputs (`binder_body`, the fast paths `input_*`, the scanners `scan_*`), the native state manager (`state_mgr/*`) with main planner actions (`state_mgr_to_idle_combat` / `_alife` through `action_register`) and the native task action `reach_task_action` (`reach_task_location` of planner 88, also through `action_register`).

| Part | Files | Lua evaluator, script (property) |
|---|---|---|
| hide from a hostile helicopter | `npc_vs_heli.*` | `eva_npc_vs_heli`, `axr_npc_vs_heli.script` (188117) |
| call a helicopter of your own faction by radio | `radio_in_heli.*` | `eva_radio_in_heli`, `axr_radio_in_heli.script` (188116) |
| scripted combat instead of engine combat | `script_combat.*` | `script_combat`, `xr_combat.script` (1184) |
| smash a wooden box nearby | `npc_vs_box.*` | `eva_npc_vs_box`, `axr_npc_vs_box.script` (188120) |
| the NPC is wounded | `wounded.*` | `wounded`, `xr_wounded.script` (2084) |
| a wounded NPC can still fight | `wounded.*` | `can_fight`, `xr_wounded.script` (2085) |
| danger nearby | `danger.*` | `danger`, `xr_danger.script` (8; the main planner and the danger subplanner) |
| scripted danger | `danger.*` | `script_danger`, `xr_danger.script` (188113) |
| the actor is in contact range for a talk | `danger.*` | `meet_contact`, `xr_meet.script` (1105) |
| do not shoot: an ally in the line of fire | `dont_shoot.*` | `eva_dont_shoot`, `rx_ff.script` (18803) |
| search a corpse | `corpse_exist.*` | `corpse_exist`, `xr_corpse_detection.script` (124) |
| pick up an item | `gather_items.*` | `eva_gather_itm`, `xr_gather_items.script` (90005) |
| help a wounded ally | `wounded_exist.*` | `wounded_exist`, `xr_help_wounded.script` (129) |
| light a campfire | `campfire.*` | `eval_turn_on_campfire`, `axr_turn_on_campfire.script` (188114) |
| finish off a wounded enemy | `kill_wounded.*` | `eva_kill_wounded`, `xrs_kill_wounded.script` (188112) |
| the state manager is ready for combat | `state_mgr/main_evaluators.*` | `state_mgr_idle_combat_shim`, `state_mgr.script` (175) |
| the state manager is ready for alife | `state_mgr/main_evaluators.*` | `state_mgr_idle_alife_shim`, `state_mgr.script` (176) |
| the NPC has an active logic scheme | `state_mgr/main_evaluators.*` | `state_mgr_logic_active`, `state_mgr.script` (178) |
| an enemy is present (with a wait after combat) | `combat_schemes.*` | `evaluator_combat_enemy`, `post_combat_idle.script` (7; the main planner and combat subplanner 89) |
| zombied: scripted combat | `combat_schemes.*` | `combat_zombied`, `xr_combat_zombied.script` (3184) |
| fight from cover | `combat_schemes.*` | `eva_fight_from_cover`, `axr_fight_from_cover.script` (188118) |
| the actor is pestering the NPC | `combat_schemes.*` | `evaluator_abuse`, `xr_abuse.script` (1194) |
| answer a melee hit | `facer.*` | `eva_facer`, `xrs_facer.script` (18815) |
| an enemy sneaking up from behind | `facer.*` | `eva_steal_up_facer`, `xrs_facer.script` (18816) |
| camper: end of the scheme | `work_schemes.*` | `camper_end`, `xr_camper.script` (1155) |
| camper: close combat | `work_schemes.*` | `camper_close_combat`, `xr_camper.script` (1156) |
| patrol: end of the scheme | `work_schemes.*` | `patrol_end`, `xr_patrol.script` (2324) |
| patrol: the NPC is in command | `work_schemes.*` | `patrol_comm`, `xr_patrol.script` (2325) |
| walker: the scheme is active | `work_schemes.*` | `walker_need`, `xr_walker.script` (4445) |
| animation point: the scheme is active | `work_schemes.*` | `animpoint_need`, `xr_animpoint.script` (575) |
| animation point: the NPC has arrived | `work_schemes.*` | `animpoint_reach`, `xr_animpoint.script` (576) |

Native replaces the evaluators `state_mgr_idle_combat` and `state_mgr_idle_alife` only on NPCs with the native state manager: `state_mgr.bind_manager` gives them a Lua name with the suffix `_shim` when the manager is the plugin's shim, and the registration takes only this name. On NPCs with a Lua manager the name is the old one, and in `evaluator_list` they show as `skipped` (and so do all stalkers while the state manager is Lua). In the profile report, the Lua lines of such NPCs also go with the suffix `_shim`, and the cache policy line `state_mgr_idle_combat = ...` in `npc_perf_evaluator_cache.ltx` does not apply to them (for both names without a line, `solve` applies). With `gw_npc_debug_shadow 1`, native does not touch the manager's `combat`/`alife` flags: they are written by the Lua evaluator, and native only answers as it would have answered itself.

Almost all parts are in the main planner; `danger` is also registered in the danger subplanner (`91`, `stalker_ids.action_danger_planner`), `combat_enemy` — also in the combat one (`89`); `reach_task` stands only in the alife subplanner (`88`). Helper parts: `heli_tracker.*` — helicopters online (a binder on the class `C_HLCP_S`, native `db.heli`), `lua_facts.*` — what evaluators still take from Lua, as rarely as possible, `scan_common.*` — shared checks of the scanner parts (`corpse_exist`, `gather_items`, `wounded_exist`, `campfire`, `kill_wounded`). `binder_body.*` — the inputs of evaluators that the NPC binder computes (danger, meeting, wounds, scanners, `rx_ff`, facer): the plugin itself decides when to call `xr_motivator.run_inputs` for each NPC (once per frame before the planner), and the Lua binder skips this block. On top of the schedule are the native scanners (`scan_corpse` / `_gather` / `_help_wounded` / `_kill_wounded`) and the fast paths of inputs (`binder_input.*`, `meet_input.cpp`, `usability_input.cpp`): they compute part of an input's answer natively and leave the rest to Lua; which branches are native is visible in the plugin sources. The common base is `native_evaluator.*`: the mode, the registration, the per-NPC answer cache, Tracy zones. Below is an example based on `npc_vs_heli`.

**A new part is native at once.** A part gets into the plugin only after a check in shadow mode in the game (this is how `npc_vs_heli` went through), and it has no separate on/off switch. You can compare it with Lua at any moment: `gw_npc_debug_shadow 1` in the console. `required = false` in the manifest: without the plugin, Lua does everything, as before.

Registration is in `on_init`. Native is installed only if the engine has everything needed: the binder group, the functions up to and including `alife_squad_commander` (one `GWP_API_HAS` check), the storage keys that the part reads, and for helicopter parts also the helicopter binder. Otherwise the property stays with Lua, and the reason is in the log. A part is described by a config, and the `NativeEvaluator` base does the rest:

```cpp
// npc_vs_heli.cpp: what the part replaces (a name for the log, the property, the name of the Lua evaluator, the planner, the script cache)
constexpr NativeEvaluator::Config kConfig{
    "npc_vs_heli", 188117 /* axr_npc_vs_heli.evaid */, "eva_npc_vs_heli", GWP_PLANNER_MAIN,
    500 /* EVAL_CACHE_TTL_HELI */, 97 /* EVAL_CACHE_JITTER_MOD */ };

// native_evaluator.cpp, NativeEvaluator::start (shortened): the mode and the registration.
// part_mode: NATIVE, and with the debug gw_npc_debug_shadow 1 - SHADOW (Lua decides, native compares)
m_mode = native_mode::part_mode(api);
m_id = api->evaluator_register(self, m_config.planner, m_config.property, m_config.lua_name, &trampoline, this,
    m_mode);
```

The debug cvar is read once per 30 frames; a mode change is one call, and the part's cache is reset so that an answer of one mode does not pass into another:

```cpp
// native_evaluator.cpp, NativeEvaluator::watch_switch (from level_on_frame)
const uint32_t mode = native_mode::part_mode(m_api); // what gw_npc_debug_shadow asks for now
if (mode != m_mode && m_api->evaluator_set_mode(m_self, m_id, mode) == GWP_OK)
{
    m_log->info("{}: {} -> {}", m_config.name, mode_name(m_mode), mode_name(mode));
    m_mode = mode;
    reset();
}
update_ttl(); // the mode or ai_evaluator_ttl_ms could have changed
```

The cache lifetime in effect (`m_ttl_ms`) is `m_config.ttl_ms` (the cache of the Lua script itself, which applies in all modes), and in `NATIVE` mode — the larger of it and the lifetime of the `npc_perf_evaluator_cache.ltx` line (`ai_evaluator_ttl_ms 0` turns off the file lifetimes, as for Lua evaluators). A change of the lifetime resets the cache; the lifetime is visible in the part's minute report (`ttl N ms`).

The function itself is a trampoline with `try` / `catch` (an exception must not get out into the engine) and a cache like in Lua:

```cpp
// native_evaluator.cpp (without Tracy zones)
int GWP_CALL NativeEvaluator::trampoline(void* user, GwpObjectId npc)
{
    try { return static_cast<NativeEvaluator*>(user)->evaluate(npc) ? 1 : 0; }
    catch (...) { return 0; }
}

bool NativeEvaluator::evaluate(GwpObjectId npc)
{
    const uint32_t now = m_api->level_time_ms();
    const GwpStorageHandle entry = m_api->storage_handle(npc);
    if (m_ttl_ms == 0)
        return compute(npc, now, entry); // script_combat: cheap, no cache
    Cached& cached = m_cache[npc];
    // The entry handle is one life of an id: an NPC that got the id of a departed one will not get someone else's answer.
    // An expiry further than one TTL ahead is from the previous level (time_global starts over).
    const uint32_t span = m_ttl_ms + m_config.jitter_mod;
    if (cached.entry == entry && now < cached.expire && cached.expire - now <= span)
        return cached.result;
    cached.result = compute(npc, now, entry);
    cached.entry = entry;
    cached.expire = now + m_ttl_ms + (m_config.jitter_mod ? npc % m_config.jitter_mod : 0u); // 500 ms + id % 97
    return cached.result;
}
```

`compute` checks the same conditions as the Lua evaluator, but in a cheaper order: all conditions are joined by "and" and have no side effects, so the order does not change the answer. The cheap checks are native: whether there are any helicopters at all, whether the NPC is alive (`object_is_alive`), the `db.storage` fields (`active_scheme == "camper"`, `rx_dont_shoot`, `help_wounded.selected_id`, `panicked`, `danger_flag`) through `storage_get`, the info portion `npcx_beh_ignore_combat`, an enemy nearby and recent (`npc_best_enemy`, `npc_memory_time`, `npc_memory_position`), a hostile helicopter closer than √56000 ≈ 237 m horizontally (`character_community` against the helicopter's `faction`), a grenade (`npc_best_danger`). The conditions that live in Lua are taken by `LuaFacts` (`lua_facts.*`) through `script_call` as rarely as possible (the surge and the day — one answer per frame, a story NPC — one per life, `IsWounded` — native by the `wounded.*` storage fields, Lua while they are absent) and **only after a hostile helicopter is found**, that is, almost never:

```cpp
// npc_vs_heli.cpp, the end of NpcVsHeli::compute
if (!m_api->info_has(npc, "npcx_is_companion") && m_facts->story_object(npc, entry)) // get_object_story_id
    return false;
if (m_facts->surge(now)) // xr_conditions.surge_started
    return false;
if (m_facts->wounded(npc, entry)) // IsWounded
    return false;
return true;
```

Besides the answer, the Lua evaluator updates the caches used by its action (the helicopter target, the list of nearby helicopters). The action updates them itself when they are stale, so in `NATIVE` mode the scheme's behavior does not change.

Once a minute, for each part, the plugin writes a report to the log from `evaluator_stats`:

```
* [plugin:gw_npc] npc_vs_heli evaluator (shadow): 37 NPC(s), 4 skipped, native 81234 / lua 81234 calls, mismatches 12
```

`NPC(s)` is `installed`. `evaluator_list` prints the same counters at any moment.

## How to compare modes

1. Native behavior is always on, and there is no Lua version in the console to compare with. Checking against Lua is one debug cvar `gw_npc_debug_shadow`, which acts on all parts at once.
2. `gw_npc_debug_shadow 1` in the console. The log shows `* [plugin:gw_npc] npc_vs_heli: native -> shadow` (the cvar is read once per 30 frames). Play where helicopters fly, and watch the report once a minute or `evaluator_list`. A small number of `mismatches` on a state change is expected: shadow compares fresh answers (`evaluate_uncached`, the engine cache is bypassed), but the Lua script keeps its own 500 ms cache and a 200 ms helicopter target cache, and the native cache lives with its own phase (in `NATIVE` — from `npc_perf_evaluator_cache.ltx`, in `SHADOW` — the script TTL). A steadily noticeable share of mismatches relative to the number of calls is a difference in logic.
3. `gw_npc_debug_shadow 0` (default): NPC behavior is set by native. With the `-npc_cpp_profile` key, the line `eva_npc_vs_heli` disappears from the evaluator top and `eva_npc_vs_heli#native` appears.
4. Switching is instant, and the save does not depend on the mode. `gw_npc_debug_shadow 2` turns on checking of only the `script_danger_eval` part.

## A plugin's own planners

```c
typedef uint32_t GwpPlannerId;            /* 0 = GWP_INVALID_PLANNER_ID */
#define GWP_INVALID_ACTION_ID 0xFFFFFFFFu /* "no action" in planner_current_action */

/* One world state condition: a property and its value (0/1). */
typedef struct GwpWorldProperty
{
    uint32_t id;
    int32_t value;
} GwpWorldProperty;

/* The steps of a native action (planner_add_action, action_register), any may be NULL. Zero the structure,
   set size. The engine first does its own part (the action start time), like a Lua action that calls
   action_base.initialize(self). pre_execute and post_execute serve only the check mode of action_register
   (GWP_ACTION_VERIFY): the engine calls them right before and right after the execute step of the wrapped Lua action, so that
   the plugin makes its decision on the same world state, dry (without side effects), and compares it with what
   Lua did. They are visible when size covers them (old plugins with a short call table do not get them). */
typedef struct GwpActionVTable
{
    uint32_t size;     /* the plugin's sizeof(GwpActionVTable) */
    uint32_t reserved; /* 0; non-0 - refusal in planner_add_action and action_register */
    void(GWP_CALL* initialize)(void* user, GwpObjectId npc);
    void(GWP_CALL* execute)(void* user, GwpObjectId npc);
    void(GWP_CALL* finalize)(void* user, GwpObjectId npc);
    void(GWP_CALL* pre_execute)(void* user, GwpObjectId npc);  /* GWP_ACTION_VERIFY: before the Lua execute step */
    void(GWP_CALL* post_execute)(void* user, GwpObjectId npc); /* GWP_ACTION_VERIFY: after the Lua execute step */
} GwpActionVTable;
```

### Why

Besides the NPC planner (`motivation_action_manager`), scripts also build **their own** planners through `action_planner()`. The main example is the state manager: `goap_graph` in `state_mgr_goap.script` creates a planner for each NPC (`action_planner()`, `planner:setup(npc)`), puts evaluators and actions into it (`state_mgr_weapon_unstrapp`, ...) and sets a goal — the property `end` set to `true`; `state_mgr.script` calls `planner:update()` in the NPC update. Such a planner does not belong to the NPC, so `evaluator_register` cannot be applied to it.

The `planner_*` functions give a plugin **the same engine planner** that `action_planner()` creates in Lua (`CScriptActionPlanner`), but with native evaluators and actions. If a plugin builds the same graph — the same properties, the same actions with the same conditions and effects, the same goal — the plan search is the same, and the NPC makes **the same decisions** as with the Lua planner. This way a Lua planner is moved to C++ entirely, not one evaluator at a time.

### Lifecycle

- `planner_create(self, npc)` creates an empty planner for the online object `npc` (like `action_planner()` and `planner:setup(npc)` in Lua) and returns its id. `GWP_INVALID_PLANNER_ID` — no level, the object is not online or is already being deleted, `self == NULL`, a call not from the main thread, the plugin crashed and is not unloaded yet (see "[Crashes in planner callbacks](#crashes-in-planner-callbacks)"), or there are more than 65535 planners (`! [plugin:<id>] planner_create: more than 65535 planners`). One object can have several planners. An id is not reused immediately: it holds a generation counter of its slot (the slot number is the low 16 bits of the id, the generation is the high ones), so the old id of a deleted planner does not point to a new one that took its slot until 65535 planners are created in the same slot.
- A planner belongs to the object and to the plugin that created it. It is deleted:
  - together with the object — on its `net_Destroy` (going offline, deletion): **after** `on_destroy` of the plugin binders and the event `npc_on_net_destroy`, so it still works in them (if the object is deleted from inside `planner_update` of this planner, callbacks are no longer called, and the planner itself is deleted when `planner_update` returns);
  - together with the plugin — when it is unloaded;
  - by the call `planner_destroy(self, planner)`.
- On deletion, `finalize` of the current action is **not called**: the engine simply deletes the planner's evaluators and actions. If an action needs to put something back, do it before `planner_destroy` or in the binder's `on_destroy`.
- After deletion the id is invalid: functions with `self` return `GWP_ERROR_NOT_FOUND`, `planner_current_action` — `GWP_INVALID_ACTION_ID`, `planner_evaluate` — `-1`.
- Nothing is written to the save. Like the state manager in Lua, the planner is built anew every time the object goes online — a convenient place for this is the binder's `on_spawn` (see "[Object binders](../binders/)").
- Functions with `self` accept only their own planners: someone else's is the same as a non-existent one, `GWP_ERROR_NOT_FOUND`. `planner_current_action` and `planner_evaluate` read a planner of any plugin. `self == NULL` gives `GWP_ERROR_INVALID_ARGUMENT`, a call not from the main thread — `GWP_ERROR_NOT_MAIN_THREAD`.

### Build order

1. **Evaluators first.** `planner_add_evaluator(self, planner, property, name, fn, user)` — the property `property` with the value from `fn` (the same `GwpEvaluatorFn` as in `evaluator_register`: `1` or `0` for the planner's object). `name` is the evaluator name inside the engine, like the second argument of the constructor of a Lua evaluator (`NULL` — empty). One property — one evaluator: a repeat and `fn == NULL` give `GWP_ERROR_INVALID_ARGUMENT`; someone else's or an unknown planner gives `GWP_ERROR_NOT_FOUND`.
2. **Then actions.** `planner_add_action(self, planner, action_id, name, vtable, user, conditions, condition_count, effects, effect_count)` — the action `action_id` with preconditions `conditions` and effects `effects` (`value != 0` — `true`): the same as `action:add_precondition(...)`, `action:add_effect(...)` and `planner:add_action(id, action)` in Lua. **Every property in the conditions and effects must already have an evaluator in this planner**, otherwise the refusal is `GWP_ERROR_INVALID_ARGUMENT` and `! [plugin:<id>] planner_add_action '<name>': property <N> has no evaluator` (the engine itself checks this only in a debug build). Other refusals with `GWP_ERROR_INVALID_ARGUMENT`: a repeated `action_id`, `vtable == NULL` or `vtable->size < 8`, `vtable->reserved != 0` (the field is reserved for future versions and must be zero — zero the whole structure, `GwpActionVTable vtable{};`), `conditions == NULL` with `condition_count > 0` (the same for effects); someone else's or an unknown planner gives `GWP_ERROR_NOT_FOUND`. The engine copies `vtable` (no more than its own `sizeof`) and the condition arrays: after the call the plugin does not need them.
3. **The goal.** `planner_set_goal(self, planner, goal, count)` — the target world state, like `world_state()`, `goal:add_property(...)` and `planner:set_goal_world_state(goal)` in Lua. A new call replaces the goal entirely. As in `planner_add_action`, every property of the goal must have an evaluator, otherwise the refusal is `GWP_ERROR_INVALID_ARGUMENT` and `! [plugin:<id>] planner_set_goal: property <N> has no evaluator`.

You can add to and change a planner after the first updates too — except from inside its own callbacks (see "[Callbacks and refusals from them](#callbacks-and-refusals-from-them)").

### Update

`planner_update(self, planner)` is the Lua `planner:update()`: the planner computes properties, searches for a plan if needed and calls the action steps (`initialize` / `execute` / `finalize`). Call it **where Lua called `planner:update()`**, and the same number of times: for example, in the NPC update from the binder's `on_update`. After the first `update()`, the state manager in Lua calls it again while the current action keeps changing and has not become terminal; the same on the plugin side:

```cpp
// Like the loop at the end of state_manager:update() (state_mgr.script): update while the action changes.
m_api->planner_update(m_self, planner);
uint32_t last = GWP_INVALID_ACTION_ID;
uint32_t id = m_api->planner_current_action(planner);
while (id != GWP_INVALID_ACTION_ID && id != last && !is_terminal_action(id)) // is_terminal_action - your own check
{
    m_api->planner_update(m_self, planner);
    last = id;
    id = m_api->planner_current_action(planner);
}
```

| `planner_update` returns | When |
|---|---|
| `GWP_OK` | the update went through |
| `GWP_ERROR_CRASHED` | the plugin's planners were stopped after its crash |
| `GWP_ERROR_NOT_FOUND` | an unknown, someone else's or a deleted planner |
| `GWP_ERROR_INVALID_STATE` | called from a callback of this same planner |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL` |
| `GWP_ERROR_NOT_MAIN_THREAD` | called not from the main thread |

- `planner_current_action(planner)` — `planner:current_action_id()`: the id of the current action; `GWP_INVALID_ACTION_ID` if the planner has not been updated yet (`planner:initialized()` in Lua is false) or the id is unknown.
- `planner_evaluate(planner, property)` — `planner:evaluator(id):evaluate()`: **calls** the property's evaluator now (that is, the plugin's function) and returns `1` / `0`; `-1` — no such property or planner. After a plugin crash — `0`.

### Callbacks and refusals from them

- An evaluator is a pure and cheap function, as in "[Rules for a native evaluator](#rules-for-a-native-evaluator)": it is called on every plan search. `npc` in the callback is the planner's object, `user` is the pointer from `planner_add_evaluator` / `planner_add_action`.
- An action step first runs the engine part (the action start time), then the plugin function — like a Lua action that first calls `action_base.initialize(self)`; `execute` and `finalize` work the same way.
- From inside planner callbacks (while its `planner_update` is running), the following are rejected with `GWP_ERROR_INVALID_STATE` for **this same** planner: `planner_update`, `planner_destroy`, `planner_add_evaluator`, `planner_add_action`, `planner_set_goal`. You can work with other planners and the rest of the API; `planner_current_action` and `planner_evaluate` work for your own planner too.

### Crashes in planner callbacks

Callbacks are protected the same way as the other plugin functions: a C++ exception or (on Windows) a hardware exception inside the plugin library is caught, and the game goes on.

- A crashed evaluator answers `0`, a crashed action step is skipped.
- A crash stops the **whole plugin**, not only the planners: subscriptions, binders, engine callbacks, native evaluators and actions, and exports are removed. A crash of any other plugin function stops its planners in exactly the same way.
- All planners of the plugin are stopped: their callbacks are no longer called, `planner_update` returns `GWP_ERROR_CRASHED`, and `planner_create` returns `GWP_INVALID_PLANNER_ID` until the crashed plugin is unloaded. Stopped planners remain until the object, `planner_destroy` or the plugin unload on the next frame deletes them.
- In the host's common line, `<what>` is `the evaluator of its planner #<N>` (`action` instead of `evaluator` for action steps); in the lines about the exception itself it is `planner evaluator` or `planner action`.
- After a reload (the next save load or `plugin_reload`), the plugin creates its planners anew.

The log lines and the restart are in "[Plugin crash and restart](../../loading/#plugin-crash-and-restart)".

### Example: a planner for every stalker

A plugin builds a planner of two properties and one action when a stalker goes online, and updates it in the binder update. The goal is "a weapon in hands"; the action takes the weapon with functions of the group "[NPC weapons and items](../inventory/)".

```cpp
#include <gwp/gwp.hpp>

#include <unordered_map>

namespace
{
constexpr uint32_t kPropAlive = 1;   // property: the NPC is alive
constexpr uint32_t kPropArmed = 2;   // property: a weapon in hands
constexpr uint32_t kActionArm = 100; // action: take a weapon

// Planner callbacks get only user and the object id, so the engine table and the plugin handle
// are kept in global variables: on_init fills them, and they live as long as the plugin is loaded.
const GwpEngineApi* g_api = nullptr;
const GwpPlugin* g_self = nullptr; // needed by functions that change the game (npc_set_item): the refusal log line names the plugin

// Evaluators are pure functions: they only read state and change nothing, so they do not need self.
int GWP_CALL eval_alive(void*, GwpObjectId npc) { return g_api->object_is_alive(npc) ? 1 : 0; }
int GWP_CALL eval_armed(void*, GwpObjectId npc) { return g_api->npc_weapon_unstrapped(npc); }

// The action's execute: the best weapon into hands, like set_item(object.idle, npc:best_weapon()) in Lua.
// The action changes the NPC, so the first argument is g_self. The return code is not needed here: if the NPC did not accept
// the weapon, the property kPropArmed stays 0, and on the next update the planner will choose this action again.
void GWP_CALL arm_execute(void*, GwpObjectId npc)
{
    g_api->npc_set_item(g_self, npc, GWP_OBJECT_IDLE, g_api->npc_best_weapon(npc), GWP_QUEUE_DEFAULT,
        GWP_QUEUE_DEFAULT);
}
} // namespace

class Stalkers : public gwp::Binder
{
public:
    const GwpEngineApi* api = nullptr;
    const GwpPlugin* self = nullptr;

    void on_spawn(GwpObjectId id, std::string_view) override
    {
        const GwpPlannerId planner = api->planner_create(self, id);
        if (planner == GWP_INVALID_PLANNER_ID)
            return;
        // 1. evaluators: every property of the conditions and effects must already be in the planner
        api->planner_add_evaluator(self, planner, kPropAlive, "my_alive", &eval_alive, nullptr);
        api->planner_add_evaluator(self, planner, kPropArmed, "my_armed", &eval_armed, nullptr);
        // 2. the action: alive and no weapon in hands -> a weapon in hands.
        // {} zeroes the whole table: reserved must be 0, unused steps are NULL.
        GwpActionVTable vtable{};
        vtable.size = sizeof(vtable);
        vtable.execute = &arm_execute;
        const GwpWorldProperty conditions[] = { { kPropAlive, 1 }, { kPropArmed, 0 } };
        const GwpWorldProperty effects[] = { { kPropArmed, 1 } };
        api->planner_add_action(self, planner, kActionArm, "my_arm", &vtable, nullptr, conditions, 2, effects, 1);
        // 3. the goal
        const GwpWorldProperty goal[] = { { kPropArmed, 1 } };
        api->planner_set_goal(self, planner, goal, 1);
        m_planners[id] = planner;
    }

    void on_update(std::span<const GwpBinderUpdate> updates) override
    {
        for (const GwpBinderUpdate& u : updates)
        {
            const auto it = m_planners.find(u.id);
            if (it != m_planners.end())
                api->planner_update(self, it->second); // where Lua called planner:update()
        }
    }

    // The engine itself deletes the planner on the object's net_Destroy right after this call: we only forget the id.
    void on_destroy(GwpObjectId id) override { m_planners.erase(id); }

private:
    std::unordered_map<GwpObjectId, GwpPlannerId> m_planners;
};

class MyPlugin : public gwp::Plugin
{
    Stalkers m_stalkers; // a class member: it lives longer than the binding

    GwpResult on_init() override
    {
        if (!GWP_API_HAS(api(), npc_set_item))
            return GWP_OK;                     // old engine: no planners and no weapon functions
        g_api = api();
        g_self = self();                       // for the action callbacks (npc_set_item requires self)
        m_stalkers.api = api();
        m_stalkers.self = self();
        bind("AI_STL_S", nullptr, m_stalkers); // all stalkers
        return GWP_OK;
    }
};

GWP_DEFINE_PLUGIN(MyPlugin)
```

The callbacks here do not catch exceptions because they do not throw them. Wrap a callback that can throw in `try` / `catch`, like the `gw_npc` trampoline: otherwise all the plugin's planners will stop.

## Actions of the main planner: action_register

A mirror of `evaluator_register` for actions: a Lua action that a scheme put into the planner through `manager:add_action(id, action)` is wrapped by the proxy `CNativeActionProxy`. The proxy owns the Lua action and decides who runs its steps. The `GwpActionVTable` step table is shared by `planner_add_action` and `action_register`; it is described in the section "[A plugin's own planners](#a-plugins-own-planners)".

```c
typedef uint32_t GwpActionRegId; /* 0 = GWP_INVALID_ACTION_REG_ID */

GwpActionRegId action_register(const GwpPlugin* self, uint32_t planner, uint32_t action_id,
    const char* lua_name, const GwpActionVTable* vtable, void* user, uint32_t mode);
```

**Modes** (`GWP_ACTION_*`):

- `LUA` (0) — the action works as before;
- `NATIVE` (1) — the steps `initialize` / `execute` / `finalize` are run by the plugin; the engine part of a step (`action_base.initialize` and so on) is done by the proxy itself before the plugin is called;
- `VERIFY` (2) — Lua runs it as in `LUA`, and the plugin gets `pre_execute` / `post_execute` around the Lua step, to compare its decision with the real result (an action has no boolean answer like an evaluator, so the state fields that the action writes are compared).

The mode of one run is fixed at `initialize`: a mode change applies from the next run; a proxy put into an already started run leads it in `LUA` until the next `initialize`. Only the steps of the current mode are needed: for `VERIFY`, `pre_execute` and/or `post_execute` are enough (the others may be `NULL`), for `NATIVE` — at least one of `initialize` / `execute` / `finalize`. If `vtable` has no step of the current mode, the run goes in `LUA`.

**Matching by name.** `lua_name` is the name the Lua action was created with (for example, `"state_mgr_to_idle_combat_shim"`); an NPC whose slot holds an action with a different name or someone else's proxy is not touched. `NULL` accepts any Lua action. This is how a scheme gives native NPCs actions with the suffix `_shim`, while Lua NPCs stay on their own class.

**Preconditions, effects, save.** The preconditions and effects of a Lua action are copied into the proxy in both directions: `add_precondition` on the Lua object after registration reaches the proxy and comes back on removal. `save` / `load` of the planner are delegated to the Lua action byte for byte — the save format does not change.

**Installation and rollback.** The registration is applied to online stalkers and to every future one at the point of the frame where no planner is working (as for evaluators; repeated attempts — 10 s). `action_unregister` returns the action to Lua: a run that is native at that moment is passed on through `HandOver` — the Lua action gets `initialize` on its next `execute`. A plugin unload does the same. A crash in a plugin step stops the whole plugin: all its actions return to Lua (a run in progress is passed on the same way); in the host's common line, `<what>` is `the <step> of its action '<lua_name>' (id <N>)`, where `<step>` is `initialize`, `execute`, `finalize`, `pre_execute` or `post_execute`. See "[Plugin crash and restart](../../loading/#plugin-crash-and-restart)".

**`action_register` errors.** `GWP_INVALID_ACTION_REG_ID` — a bad argument or the "planner + action_id" pair is already taken (by any plugin). The reason is in the log: `! [plugin:<id>] action_register: <reason> (mode 0x<mode>)`, where the reason is:

- `no vtable`;
- `vtable size below the header` (`size < 8`);
- `non-zero vtable reserved field` (`vtable->reserved != 0`: the field is reserved and must be zero);
- `a flag bit in mode` (a `GWP_MODE_FLAGS_MASK` bit, see "[The mode argument](#the-mode-argument-mode-and-flags)");
- `unknown mode` (a mode larger than `GWP_ACTION_VERIFY`);
- `no action id` (`action_id == GWP_INVALID_ACTION_ID`).

A taken pair gives `! [plugin:<id>] action_register: action id <N> is taken by addon '<id>'`. Without `self` — `! [goap] action_register called without the plugin handle (self), ignored`, from another thread — `! [plugin:<id>] [goap] action_register called outside the main thread, ignored`.

With `-addon_debug`, a successful registration writes `* [plugin:<id>] native action #<N> registered: id <A>, planner main, lua '<name>', mode <M>` (`subplanner` instead of `main`, `*` instead of the name — as for evaluators), and a mode change writes `* [plugin:<id>] native action #<N>: mode <old> -> <new> (from the next run of each action)`.

`action_unregister` and `action_set_mode` return `GWP_ERROR_NOT_FOUND` for an unknown, someone else's or removed registration and `GWP_ERROR_INVALID_ARGUMENT` for `self == NULL`; `action_set_mode` returns `GWP_ERROR_NOT_SUPPORTED` for a flag bit or a mode larger than `GWP_ACTION_VERIFY`; `action_stats` returns `0`, as for evaluators.

**Companions:** `action_unregister(self, action)`, `action_set_mode(self, action, mode)`, `action_stats(action, out)` (the `GwpActionStats` counters: `mode`, `installed`, `skipped`, `running_native`, `running_verify`, `native_steps`, `lua_steps`, `handovers`; `size` — as in `evaluator_stats`) and `npc_action_running_mode(npc, planner, action_id)` — the mode of the current run (`-1` — no such online stalker, planner or action); the scheme's Lua shim asks it before forwarding an action event to the plugin.

## Group functions

| Function | Thread | Description |
|---|---|---|
| `evaluator_register(self, planner, property_id, lua_name, fn, user, mode)` | main | put native on a property for all stalkers; `GWP_INVALID_EVALUATOR_ID` — refusal, the reason is in the log |
| `evaluator_unregister(self, evaluator)` | main | remove the registration, the properties return to Lua; `GWP_ERROR_NOT_FOUND` — not yours or unknown |
| `evaluator_set_mode(self, evaluator, mode)` | main | change the mode for all NPCs at once; a flag bit in `mode` — `GWP_ERROR_NOT_SUPPORTED` |
| `evaluator_stats(evaluator, out)` | main | registration counters; `0` — an unknown or removed id |
| `action_register(self, planner, action_id, lua_name, vtable, user, mode)` | main | wrap a Lua action of the main planner in a proxy; `GWP_INVALID_ACTION_REG_ID` — refusal, the reason is in the log |
| `action_unregister(self, action)` | main | remove the registration, the action returns to Lua (a native run — through HandOver) |
| `action_set_mode(self, action, mode)` | main | change the mode (applies from the next run); a flag bit in `mode` — `GWP_ERROR_NOT_SUPPORTED` |
| `action_stats(action, out)` | main | registration counters; `0` — an unknown or removed id |
| `npc_action_running_mode(npc, planner, action_id)` | main | the mode of the current run of the action: `GWP_ACTION_LUA/_NATIVE/_VERIFY`, `-1` — no such |
| `planner_create(self, npc)` | main | your own planner for an online object; `GWP_INVALID_PLANNER_ID` — refusal |
| `planner_destroy(self, planner)` | main | delete your own planner (without `finalize` of the current action) |
| `planner_add_evaluator(self, planner, property, name, fn, user)` | main | a native evaluator of a property; a repeated property — refusal |
| `planner_add_action(self, planner, action_id, name, vtable, user, conditions, condition_count, effects, effect_count)` | main | a native action; every property of the conditions and effects must have an evaluator, `vtable->reserved` — `0` |
| `planner_set_goal(self, planner, goal, count)` | main | the goal — a world state |
| `planner_update(self, planner)` | main | `planner:update()`: the plan search and action steps; from its own callbacks — refusal |
| `planner_current_action(planner)` | main | the current action; `GWP_INVALID_ACTION_ID` — not updated yet |
| `planner_evaluate(planner, property)` | main | call the property's evaluator now: `1` / `0`, `-1` — no such property |

Types: `GwpEvaluatorId` (`0` = `GWP_INVALID_EVALUATOR_ID`), `GwpEvaluatorFn`, `GwpEvaluatorStats`, `GwpPlannerId` (`0` = `GWP_INVALID_PLANNER_ID`), `GwpWorldProperty`, `GwpActionRegId` (`0` = `GWP_INVALID_ACTION_REG_ID`), `GwpActionVTable`, `GwpActionStats`. Constants: `GWP_EVALUATOR_LUA`, `GWP_EVALUATOR_NATIVE`, `GWP_EVALUATOR_SHADOW`, `GWP_ACTION_LUA`, `GWP_ACTION_NATIVE`, `GWP_ACTION_VERIFY`, `GWP_MODE_MASK`, `GWP_MODE_FLAGS_MASK`, `GWP_PLANNER_MAIN`, `GWP_INVALID_ACTION_ID`.

The functions are at the end of `GwpEngineApi`, version 0.1. Check that the group is present with `GWP_API_HAS(api, evaluator_stats)`; the plugin's own planners — `GWP_API_HAS(api, planner_evaluate)`; the actions of the main planner — `GWP_API_HAS(api, action_stats)`; `npc_action_running_mode` was declared later and is checked separately — `GWP_API_HAS(api, npc_action_running_mode)`.
