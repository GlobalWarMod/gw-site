---
title: "Plugin API: smart covers"
description: "A smart cover is a level point with loopholes from which a stalker shoots and peeks out using its own animations. The state manager moves NPCs into and out of a cover."
sidebar:
  label: "Smart covers"
  order: 76
importedUpdated: 2026-11-18
---

The group is available since version **0.1**.

A smart cover is a level point with loopholes from which a stalker shoots and peeks out using its own animations. The state manager (`state_mgr_smartcover.script`) moves NPCs into and out of a cover: on entry, "take cover only in smart covers", the destination cover and loophole; on exit, a reset of the target, the target selector, and the restriction. It takes the cover and loophole names from the `smartcover.cover_name` / `smartcover.loophole_name` fields of the `db.storage` record, which the `xr_smartcover` scheme writes (the plugin sees them through "[Object storage](../storage/#mirrored-fields)"). Whether an NPC is in a cover right now is `npc_in_smart_cover` of the group "[NPC state](../npc/#npc_in_smart_cover)".

Each function calls the same engine method as the Lua call. But before the call, the host checks the thread, the object class, and the target: a wrong call returns a default value or an error code and does not write the script error `CAI_Stalker : cannot access class member ...!` to the log.

All functions that change an NPC (`npc_set_*`, `npc_clear_smart_cover_target_selector`) take `const GwpPlugin* self` as the first argument, the plugin handle (`self()` in `gwp::Plugin`): the log line about a rejected call names the plugin. The order of error codes is shared by the whole API, see "[Changing the game and error codes](../conventions/#changing-the-game-and-error-codes)".

There is no `gwp::Plugin` wrapper for this group: the plugin calls the raw functions through `api()` (see "[Example](#example)").

## General rules

- All functions work only with an **online stalker** (class `AI_STL_S`), like the Lua methods.
- Query functions (`npc_use_smart_covers_only`, `npc_dest_smart_cover_name`): if the object is not an online stalker, not online, or `GWP_INVALID_OBJECT_ID`, they return `0` / `NULL`, and nothing is written to the log.
- Setters answer with an exact code:

| Return | When |
|---|---|
| `GWP_OK` | the call was passed to the engine |
| `GWP_ERROR_NOT_MAIN_THREAD` | the call is not from the main thread |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL` (the log has `! [smart_cover] <function> called without the plugin handle (self), ignored`); `npc` is online but is not a stalker; a point with NaN or infinity (details for each function below) |
| `GWP_ERROR_NOT_FOUND` | there is no online object with id `npc`; the target object `target` is not online; there is no cover with this name on the level; the destination cover has no loophole with this name |
| `GWP_ERROR_INVALID_STATE` | the call is impossible right now: the level is not loaded; a loophole is being set and there is no destination cover |

- Main thread only. From another thread, the answer is the default one (`GWP_ERROR_NOT_MAIN_THREAD` for functions with `GwpResult`) and a log line: for query functions `! [smart_cover] <function> called outside the main thread, ignored`, for setters, with the plugin name: `! [plugin:<id>] [smart_cover] <function> called outside the main thread, ignored`.
- The host checks the cover and loophole names before the call (a Lua call with such a name crashes in a release build): an unknown cover, or a loophole that the destination cover does not have, gives `GWP_ERROR_NOT_FOUND`; a loophole without a destination cover gives `GWP_ERROR_INVALID_STATE`.
- With the `-addon_debug` launch key, the reason for the refusal goes to the log with the plugin name: `~ [plugin:<addon id>] <function>: <reason>`. Details are in "[Destination cover and loophole](#destination-cover-and-loophole)".

## Smart covers only

```c
int       npc_use_smart_covers_only(GwpObjectId npc);
GwpResult npc_set_use_smart_covers_only(const GwpPlugin* self, GwpObjectId npc, int value);
```

`npc:use_smart_covers_only()` and `npc:use_smart_covers_only(value)`: whether the NPC takes cover only in smart covers. The state manager turns this on when entering a cover and off when leaving.

## Destination cover and loophole

```c
GwpResult   npc_set_dest_smart_cover(const GwpPlugin* self, GwpObjectId npc, const char* cover_name);
const char* npc_dest_smart_cover_name(GwpObjectId npc);
GwpResult   npc_set_dest_loophole(const GwpPlugin* self, GwpObjectId npc, const char* loophole_name);
```

- `npc_set_dest_smart_cover` is `npc:set_dest_smart_cover(name)`: the cover the NPC goes to. `NULL` or `""` is `npc:set_dest_smart_cover()` without an argument: no destination. If there is no cover with this name on the level, `GWP_ERROR_NOT_FOUND` (a Lua call with such a name crashes in release).
- `npc_dest_smart_cover_name` is `npc:get_dest_smart_cover_name()`: the destination cover; `NULL` or `""` means no destination (`NULL` also for an object that is not an online stalker). The string belongs to the engine and lives until the destination changes: copy it if you need it longer. The state manager compares it with the `cover_name` of its state (`""` if no cover is needed).
- `npc_set_dest_loophole` is `npc:set_dest_loophole(name)`: a loophole in the destination cover; `NULL` or `""` is `set_dest_loophole()` without an argument. Without a destination cover, `GWP_ERROR_INVALID_STATE` (first call `npc_set_dest_smart_cover`); if the cover has no loophole with this name, `GWP_ERROR_NOT_FOUND` (a Lua call crashes in release in both cases).

## Target in a cover

```c
GwpResult npc_set_smart_cover_target(const GwpPlugin* self, GwpObjectId npc, const float* point_xyz);
GwpResult npc_set_smart_cover_target_object(const GwpPlugin* self, GwpObjectId npc, GwpObjectId target);
GwpResult npc_clear_smart_cover_target_selector(const GwpPlugin* self, GwpObjectId npc);
```

- `npc_set_smart_cover_target` is `npc:set_smart_cover_target(point)`: where to shoot from the cover. `point_xyz == NULL` is `set_smart_cover_target()` without an argument: no target. This is how the state manager starts leaving a cover. A point with NaN or infinity gives `GWP_ERROR_INVALID_ARGUMENT`.
- `npc_set_smart_cover_target_object` is `npc:set_smart_cover_target(obj)`: the target is the online object `target`. A `target` that is not online (including `GWP_INVALID_OBJECT_ID`) gives `GWP_ERROR_NOT_FOUND`, as for the NPC itself: the function refuses before the call, because the Lua method with `nil` dereferences a null pointer.
- `npc_clear_smart_cover_target_selector` is `npc:set_smart_cover_target_selector()` without a function: return target selection to the engine default. A plugin cannot set its own Lua selection function.

## Differences from Lua

| | Lua | Plugin API |
|---|---|---|
| resetting the destination, loophole, target | a call without an argument | `NULL` (for names, also `""`) |
| `nil` instead of a target object | a null pointer dereference | `GWP_ERROR_NOT_FOUND` |
| an unknown cover or loophole | a crash in a release build | `GWP_ERROR_NOT_FOUND` (a loophole without a destination cover: `GWP_ERROR_INVALID_STATE`) |
| your own target selection | `set_smart_cover_target_selector(func, obj)` | none; only a reset to the engine's selection |
| not a stalker | the script error `CAI_Stalker : cannot access class member ...!` | `0` / `NULL` / `GWP_ERROR_INVALID_ARGUMENT` (`GWP_ERROR_NOT_FOUND` if the object is not online) |

## Example

The entry and exit of the actions `act_state_mgr_smartcover_enter` / `act_state_mgr_smartcover_exit` from `state_mgr_smartcover.script`. The cover and loophole names come from the storage fields `smartcover.cover_name` / `smartcover.loophole_name`.

```cpp
// The caller passes api and self here itself: a raw plugin remembers them in gwp_plugin_init, and a descendant of
// gwp::Plugin gets them through api() and self() (for example, in on_init or in an event handler).
// Every setter needs self: by it the refusal log line names the plugin.

// Entry: only smart covers, running, the destination cover and (if given) loophole.
// The order matters: a loophole is looked up in the destination cover, so first the cover, then the loophole -
// otherwise npc_set_dest_loophole answers GWP_ERROR_INVALID_STATE.
GwpResult enter_cover(const GwpEngineApi* api, const GwpPlugin* self, GwpObjectId npc, const char* cover,
    const char* loophole)
{
    api->npc_set_use_smart_covers_only(self, npc, 1);        // use_smart_covers_only(true)
    api->npc_set_movement_type(self, npc, GWP_MOVEMENT_RUN); // set_movement_type(move.run)
    // set_dest_smart_cover(cover_name)
    const GwpResult result = api->npc_set_dest_smart_cover(self, npc, cover);
    if (result != GWP_OK)
        return result; // the NPC is no longer online or there is no cover with that name (both NOT_FOUND), not a stalker (INVALID_ARGUMENT)
    if (loophole && loophole[0])
        // set_dest_loophole(loophole_name); NOT_FOUND - this cover has no such loophole
        return api->npc_set_dest_loophole(self, npc, loophole);
    return GWP_OK;
}

// Exit: reset the target, the restriction, and the target selector. Then Lua sends the NPC to the nearest accessible
// vertex from object_level_vertex(npc) (utils.send_to_nearest_accessible_vertex).
void exit_cover(const GwpEngineApi* api, const GwpPlugin* self, GwpObjectId npc)
{
    api->npc_set_smart_cover_target(self, npc, nullptr);   // set_smart_cover_target()
    api->npc_set_use_smart_covers_only(self, npc, 0);      // use_smart_covers_only(false)
    api->npc_clear_smart_cover_target_selector(self, npc); // set_smart_cover_target_selector()
}

// An evaluator: whether the NPC is going to the needed cover ("" - no cover needed). It only reads, so no self.
bool dest_is(const GwpEngineApi* api, GwpObjectId npc, const char* wanted)
{
    const char* dest = api->npc_dest_smart_cover_name(npc);
    return dest && std::strcmp(dest, wanted ? wanted : "") == 0;
}
```

## Group functions

| Function | Thread | Not an online stalker |
|---|---|---|
| `npc_use_smart_covers_only(npc)` | main | `0` |
| `npc_set_use_smart_covers_only(self, npc, value)` | main | `GWP_ERROR_INVALID_ARGUMENT`; not online: `GWP_ERROR_NOT_FOUND` |
| `npc_set_dest_smart_cover(self, npc, cover_name)` | main | `GWP_ERROR_INVALID_ARGUMENT`; not online: `GWP_ERROR_NOT_FOUND` |
| `npc_dest_smart_cover_name(npc)` | main | `NULL` |
| `npc_set_dest_loophole(self, npc, loophole_name)` | main | `GWP_ERROR_INVALID_ARGUMENT`; not online: `GWP_ERROR_NOT_FOUND` |
| `npc_set_smart_cover_target(self, npc, point_xyz)` | main | `GWP_ERROR_INVALID_ARGUMENT`; not online: `GWP_ERROR_NOT_FOUND` |
| `npc_set_smart_cover_target_object(self, npc, target)` | main | `GWP_ERROR_INVALID_ARGUMENT`; not online: `GWP_ERROR_NOT_FOUND` |
| `npc_clear_smart_cover_target_selector(self, npc)` | main | `GWP_ERROR_INVALID_ARGUMENT`; not online: `GWP_ERROR_NOT_FOUND` |

The setters' own codes: `npc_set_dest_smart_cover` gives `GWP_ERROR_NOT_FOUND` for an unknown cover; `npc_set_dest_loophole` gives `GWP_ERROR_INVALID_STATE` without a destination cover and `GWP_ERROR_NOT_FOUND` for a loophole it does not have; `npc_set_smart_cover_target` gives `GWP_ERROR_INVALID_ARGUMENT` for a point with NaN or infinity; `npc_set_smart_cover_target_object` gives `GWP_ERROR_NOT_FOUND` if `target` is not online. For the rest, see "[General rules](#general-rules)".

Whether an NPC is in a cover is `npc_in_smart_cover` of the `npc` group.

The functions are at the end of `GwpEngineApi`, version 0.1. To check for the group, use `GWP_API_HAS(api, npc_clear_smart_cover_target_selector)`.
