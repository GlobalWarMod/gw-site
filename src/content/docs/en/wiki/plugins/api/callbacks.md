---
title: "Plugin API: engine decisions"
description: "In two yes/no engine decisions, scripts have a voice through an object callback: set_enemy_callback and set_patrol_extrapolate_callback. The group gives plugins their own voice in these decisions without touching the Lua slot."
sidebar:
  label: "Engine decisions"
  order: 57
importedUpdated: 2026-11-18
---

The group is available since version **0.1**.

In two yes/no engine decisions, scripts have a voice through an object callback: `npc:set_enemy_callback(fn, obj)` is "whether to count this enemy as an enemy" (this is how `xr_combat_ignore.script` works), and `npc:set_patrol_extrapolate_callback(fn, obj)` is "whether to keep going in the direction of the patrol path while the next point is being chosen" (`motivator_binder:extrapolate_callback` in `xr_motivator.script`). An object has one slot, and scripts occupy it. The group gives plugins their own voice in these decisions without touching the Lua slot.

There is no `gwp::Plugin` wrapper for this group: the plugin calls the raw functions through `api()` (see "[Example](#example)").

## How it works

- A callback is registered **per plugin**, not per object, and it is asked about every NPC, stalkers and mutants. The plugin chooses by id whom the decision concerns.
- The order: engine checks → the object's Lua callback (if a script set one) → plugin callbacks in registration order. The answer is a logical "and": "yes" only if all said "yes". The first "no" ends the poll: the rest are not asked this time.
- The object's Lua slot is not touched: scripts set and remove their callbacks as before.
- All callbacks are called on the main thread, during the NPC update. From a callback you can register and remove callbacks, including your own: a removed one is deleted after the poll, and a new one is asked from the next question.
- While there are no callbacks, the engine does nothing extra.

## Enemy filter: enemy_filter_register

```c
/* Can npc consider enemy an enemy? 1 - yes, 0 - ignore (the NPC does not fight it). */
typedef int(GWP_CALL* GwpEnemyFilterFn)(void* user, GwpObjectId npc, GwpObjectId enemy);

GwpCallbackId enemy_filter_register(const GwpPlugin* self, GwpEnemyFilterFn fn, void* user);
```

**When it is asked.** The engine picks an NPC's enemy from those the NPC remembers. The filter is asked only about candidates that the engine has already accepted:

1. the candidate is alive and visible to AI;
2. it is not the NPC itself, and the relation is hostile;
3. the candidate stands on a vertex of the level AI graph;
4. for a human NPC, it was not filtered out by the engine's mutant filter (a harmless mutant farther than `max_ignore_distance`, `ignore_monster_threshold` in the NPC section);
5. the NPC's Lua callback (`set_enemy_callback`), if there is one, said "yes".

Then the plugin filters are asked in turn.

**What the answer means.** `1` means the candidate stays an enemy. `0` means the NPC ignores it: it does not pick it as an enemy (`best_enemy`) and does not fight it.

**Risk: `0` hides an enemy.** A filter that answers `0` too widely makes NPCs blind: they stop returning the actor's fire and do not react to attacking mutants. Answer `0` only for pairs that you know for sure must be separated, and `1` in all other cases. Remember the cache below too: a wrong "no" holds for up to 250 ms even after the fix.

It returns the callback id or `GWP_INVALID_CALLBACK_ID` (0): `fn == NULL` or `self == NULL` (`! [plugin:<id>] enemy_filter_register: no plugin handle or no function`), or a call not from the main thread (`! [callbacks] enemy_filter_register called outside the main thread, ignored`). Registration resets the decision cache of all online NPCs: answers remembered without the new filter must not override it. With the `-addon_debug` key it writes `* [plugin:<id>] enemy_filter_register registered as #<N>`.

## Decision cache and npc_enemy_filter_reset

```c
GwpResult npc_enemy_filter_reset(const GwpPlugin* self, GwpObjectId npc);
```

The engine caches the **combined** answer (the Lua callback and all plugin filters) for each "NPC + enemy" pair for 250 ms; one NPC holds up to 32 enemies, and on overflow the oldest entry drops out. A repeated question within 250 ms gets the answer from the cache: neither Lua nor the filters are called.

So a plugin that **changed its mind** (for example, a truce ended) calls `npc_enemy_filter_reset(self, npc)`; `GWP_INVALID_OBJECT_ID` resets the cache of all online NPCs. `self` is the handle of the plugin that changed its mind: a reset changes the game's behavior, and the log of a rejected call names the plugin. Without a reset, the new decision takes effect with a delay of up to 250 ms.

The return is the refusal codes of a changing function (the general rule is "[Changing the game and error codes](../conventions/#changing-the-game-and-error-codes)"):

| Return | When |
|---|---|
| `GWP_OK` | the cache was reset |
| `GWP_ERROR_NOT_MAIN_THREAD` | the call is not from the main thread (`! [plugin:<id>] [callbacks] npc_enemy_filter_reset called outside the main thread, ignored`) |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL` (`! [callbacks] npc_enemy_filter_reset called without the plugin handle (self), ignored`); the online object with this id is not an NPC (neither a stalker nor a mutant) |
| `GWP_ERROR_NOT_FOUND` | there is no online object with this id (offline, not in the game): it has no cache, so there is nothing to reset |
| `GWP_ERROR_INVALID_STATE` | there is no level |

Compare the result with `GWP_OK`; a refusal breaks nothing: the remembered answer expires after 250 ms anyway.

The engine resets the cache itself:

| When | Whose cache |
|---|---|
| registering and removing a plugin filter, unloading a plugin with a filter | all online NPCs |
| Lua sets or removes `set_enemy_callback` | this NPC |
| the NPC's enemy changed, the object disappeared from its memory, the NPC reloaded its section | this NPC |

## Patrol path extrapolation: patrol_extrapolate_register

```c
/* Can npc extrapolate the path at point point_index (keep going in the path direction while
   the next point is being chosen)? 1 - yes. */
typedef int(GWP_CALL* GwpPatrolExtrapolateFn)(void* user, GwpObjectId npc, uint32_t point_index);

GwpCallbackId patrol_extrapolate_register(const GwpPlugin* self, GwpPatrolExtrapolateFn fn, void* user);
```

When an NPC walks a patrol path, the engine at the current point asks whether to continue moving in the path direction (a smooth pass without stopping at the point). `point_index` is the index of the current path point. The NPC's Lua callback (`set_patrol_extrapolate_callback`) is asked first; if there is none, Lua's answer is "yes". Plugin callbacks are asked only if Lua said "yes". This decision has no cache.

The return and messages are as for `enemy_filter_register` (`patrol_extrapolate_register called outside the main thread, ignored`, `* [plugin:<id>] patrol_extrapolate_register registered as #<N>`).

## callback_unregister

```c
GwpResult callback_unregister(const GwpPlugin* self, GwpCallbackId callback);
```

Removes a callback of either of the two kinds. Removing an enemy filter resets the decision cache of all online NPCs: this filter's remembered "no" must not outlive it.

| Return | When |
|---|---|
| `GWP_OK` | the callback was removed |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL` or `callback == GWP_INVALID_CALLBACK_ID` (`0`) |
| `GWP_ERROR_NOT_FOUND` | no such callback: an unknown id or one already removed (with `-addon_debug`: `~ [plugin:<id>] callback_unregister: no callback #<N>`) |
| `GWP_ERROR_ACCESS_DENIED` | the callback of another plugin (with `-addon_debug`: `~ [plugin:<id>] callback_unregister: callback #<N> belongs to another plugin`) |
| `GWP_ERROR_NOT_MAIN_THREAD` | the call is not from the main thread |

Compare the result with `GWP_OK`: the next version may return a code that is not in your header.

When a plugin is unloaded, the engine removes its callbacks itself.

## Errors and crashes

A callback call is protected like the other plugin functions: a C++ exception or (on Windows) a hardware exception inside the plugin library is caught, and the game continues.

- A crashed call counts as the answer "yes": the decision is made as if the plugin were not there.
- A crash stops the **whole plugin**: all its callbacks of both kinds are removed, and with them the subscriptions, binders, ALife offline update hooks, evaluators, and exports. The library is unloaded in the next frame and loaded again at the next save load or new game (no more than 2 times per game launch). In the host's common line, `<what>` is `enemy filter` or `patrol extrapolate callback`. The log lines are in "[Plugin crash and restart](../../loading/#plugin-crash-and-restart)".

## Why a callback is not stored in the object

An object's `reinit()` (the engine calls it on every spawn) clears both Lua slots, and scripts set the callbacks again. A plugin callback placed in the object would vanish with them and would fight a script for the single slot. So the registration lives in the engine's registry: `reinit` does not see it, and it acts on all NPCs, including those spawned later.

## Console: callback_list

The `callback_list` command prints all callbacks to the log:

```
- [callbacks] 2 engine callback(s): 1 enemy filter(s), 1 patrol extrapolate
-   #1    my_truce                 enemy_filter       calls=15230 vetoes=412
-   #2    my_patrol                patrol_extrapolate calls=880 vetoes=0
```

Columns: `#` is the callback id, then the addon id, the kind, `calls` is how many times it was asked, `vetoes` is how many times the answer was "no". Answers from the engine cache are not counted in `calls`.

Right after, the same command prints the ALife offline update hooks (`alife_update_hook_register`, the group "[Server objects](../alife/#offline-update-hook-alife_update_hook_)"):

```
- [alife] 2 alife update hook(s), 2 active
-   #1    gw_eoc                   ON_OFF_S native queries=48211 handled=47950 fallbacks=261 shadows=0 fn_ms=812.40
-   #2    gw_eoc                   SMRTTRRN native queries=9120 handled=9120 fallbacks=0 shadows=0 fn_ms=301.75
```

Columns: the hook id, the addon id, the class, the mode (`lua`, `native`, `shadow`), `queries` is the number of `GWP_UPDATE_PHASE_QUERY` questions, `handled` is the updates that the plugin took, `fallbacks` is those given to Lua (including squads without fighters, about which the function is not asked), `shadows` is the number of `GWP_UPDATE_PHASE_SHADOW` calls, `fn_ms` is the time in the hook function. `active` is the hooks in the `NATIVE` and `SHADOW` modes (the function is not called in the `LUA` mode).

## Differences from Lua

| | Lua (`set_enemy_callback`, `set_patrol_extrapolate_callback`) | Plugin API |
|---|---|---|
| how many | one slot per object | any number, from different plugins |
| for whom | for one object | for all NPCs; filter by id on the plugin side |
| order | first | after Lua, only if Lua said "yes" |
| survives `reinit` | no, the script sets it again | yes, lives until removed or unloaded |
| enemy cache | a shared combined 250 ms cache | the same cache; reset with `npc_enemy_filter_reset` |
| error | a Lua error in the log | the answer "yes", all of the plugin's callbacks removed |

## Example

A truce: while the variable `my_truce_enabled` is on, NPCs of the `stalker` faction do not count the actor as an enemy. The filter answers `0` only for this pair, and `1` for everything else. When the variable changes, the decision cache is reset for all NPCs, otherwise the remembered answers would hold for up to 250 ms more.

```cpp
#include <gwp/gwp.hpp>

#include <cstring>

class TrucePlugin : public gwp::Plugin
{
    GwpCallbackId m_filter = GWP_INVALID_CALLBACK_ID;
    bool m_truce = false;

    // Asked for every NPC and every enemy that the engine has already accepted: must be cheap.
    static int GWP_CALL enemy_filter(void* user, GwpObjectId npc, GwpObjectId enemy)
    {
        auto* self = static_cast<TrucePlugin*>(user);
        if (!self->m_truce || enemy != self->api()->actor_id())
            return 1; // not our pair - do not interfere
        // The character's faction (npc group): the string lives while the NPC is online. A mutant has no character
        // profile - character_community returns NULL, and the mutant keeps counting the actor as an enemy.
        // The callback only reads the game, so it does not need self: read functions do not take self.
        const char* community = self->api()->character_community(npc);
        return community && std::strcmp(community, "stalker") == 0 ? 0 : 1;
    }

    GwpResult on_init() override
    {
        // An old engine may not know the needed functions: check by an API table field, not by version.
        // character_community was declared later than the enemy filter, so its presence also means the callbacks are present.
        if (!GWP_API_HAS(api(), character_community))
        {
            log().info("the engine has no callbacks / npc groups");
            return GWP_OK;
        }
        api()->cvar_register_int(self(), "my_truce_enabled", 0, 0, 1);
        m_filter = api()->enemy_filter_register(self(), &enemy_filter, this);

        subscribe("level_on_frame", [this](const gwp::EventView&) {
            const bool truce = api()->cvar_get_int("my_truce_enabled", 0) != 0;
            if (truce == m_truce)
                return;
            m_truce = truce;
            // The decision changed: without a reset, NPCs would answer the old way for up to 250 ms more.
            // self() is this plugin's handle: a reset changes the game, and the refusal log will name the plugin.
            // GWP_INVALID_OBJECT_ID - reset the cache of all online NPCs, not of one.
            // A refusal (for example, GWP_ERROR_INVALID_STATE: the level is already gone) is not scary - the remembered
            // answers expire after 250 ms anyway, so we only write the code to the log.
            const GwpResult reset = api()->npc_enemy_filter_reset(self(), GWP_INVALID_OBJECT_ID);
            if (reset != GWP_OK)
                log().warn("npc_enemy_filter_reset failed: {}", static_cast<int>(reset));
            log().info("truce {}", truce ? "on" : "off");
        });
        return GWP_OK;
    }
};

GWP_DEFINE_PLUGIN(TrucePlugin)
```

You do not need to remove the filter in `on_unload`: the engine removes it itself and resets the cache.

## Group functions

| Function | Thread | Description |
|---|---|---|
| `enemy_filter_register(self, fn, user)` | main | the plugin's voice in enemy selection; `GWP_INVALID_CALLBACK_ID` means refusal |
| `patrol_extrapolate_register(self, fn, user)` | main | the plugin's voice in patrol path extrapolation; `GWP_INVALID_CALLBACK_ID` means refusal |
| `callback_unregister(self, callback)` | main | remove your own callback; `GWP_ERROR_NOT_FOUND` means unknown, `GWP_ERROR_ACCESS_DENIED` means someone else's |
| `npc_enemy_filter_reset(self, npc)` | main | reset the enemy decision cache of an NPC; `GWP_INVALID_OBJECT_ID` means all online NPCs; `GwpResult` |

Types: `GwpCallbackId` (`0` = `GWP_INVALID_CALLBACK_ID`), `GwpEnemyFilterFn`, `GwpPatrolExtrapolateFn`.

The functions are in `GwpEngineApi` after the `storage` group (`storage_set`), version 0.1. To check for the group, use `GWP_API_HAS(api, npc_enemy_filter_reset)`.
