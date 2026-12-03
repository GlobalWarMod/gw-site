---
title: "Plugin API: NPC movement and body"
description: "How a stalker moves and holds its body: movement type (stand, walk, run), body state (standing, crouching), mental state (calm, in danger, panicking), path type. This is controlled by…"
sidebar:
  label: "NPC movement and body"
  order: 72
importedUpdated: 2026-11-18
---

The group is available since version **0.1**.

How a stalker moves and holds its body: movement type (stand, walk, run), body state (standing, crouching), mental state (calm, in danger, panicking), path type. This is controlled by the state manager (`state_mgr_movement.script`, `state_mgr_bodystate.script`, `state_mgr_mental.script`): actions set the state, and evaluators compare the needed state with the one the NPC is already moving to (`target_movement_type`, `target_body_state`, `target_mental_state`). The functions of this group are for a plugin that does the same in C++ — for example, in the actions of "[your own planner](../goap/#a-plugins-own-planners)".

Each function calls **the same engine method** as the Lua call it replaces, so the engine does the same as for Lua. Before the call, the host checks what the Lua method would only write to the log: thread, object class, a value from a list. An invalid call returns a default value or an exact error code (see "[General rules](#general-rules)") — with no script error in the log.

There is no `gwp::Plugin` wrapper for this group: the plugin calls the raw functions through `api()` (see "[Example](#example)").

## General rules

- Almost all functions work only with an **online stalker** (class `AI_STL_S`). `npc_is_body_turning`, `npc_movement_enabled`, `npc_enable_movement`, `npc_accessible`, `npc_accessible_position`, `npc_accessible_nearest`, `npc_location_on_path`, `npc_path_completed`, `npc_play_sound`, `npc_set_start_point`, `npc_patrol_point_index`, and `npc_patrol_path_name` work with any online NPC: a stalker or a mutant (`object_game_vertex` — with any online object).
- Setter functions (all that change the game) take `const GwpPlugin* self` as the first argument — the plugin handle from `gwp_plugin_init` (in `gwp::Plugin` — `self()`): the log of a rejected call uses it to name the plugin. The rule is common to the whole API, see "[Changing the game and error codes](../conventions/#changing-the-game-and-error-codes)".
- Read functions do not take `self`. An object of the wrong kind, not online, or `GWP_INVALID_OBJECT_ID` gives the default value (for `npc_movement_type` and `npc_target_*` — the same as the Lua method would return, see "[Current and target state](#current-and-target-state)"); from another thread it is also the default value and `! [npc_body] <function> called outside the main thread, ignored` in the log.
- Main thread only.

Setter function codes, in the order of the checks:

| Return value | When |
|---|---|
| `GWP_OK` | the change was passed to the engine |
| `GWP_ERROR_NOT_MAIN_THREAD` | the call is not from the main thread; log: `! [plugin:<addon id>] [npc_body] <function> called outside the main thread, ignored` |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL` (log: `! [npc_body] <function> called without the plugin handle (self), ignored`); a value not from its constant list; the object is online but of another class (not a stalker, and for "any NPC" functions — not a stalker or a mutant); other invalid arguments described at the function |
| `GWP_ERROR_NOT_FOUND` | there is no online object with this id (including `GWP_INVALID_OBJECT_ID`) |
| `GWP_ERROR_INVALID_STATE` | the call is impossible now: the level is not loaded; the functions have their own cases (for example, the level has no AI graph for `npc_set_dest_level_vertex`) |

A rejected call does not write a script error, as Lua does. With the `-addon_debug` launch key the reason for the refusal goes to the log with the plugin name: `~ [plugin:<addon id>] <function>: <reason>`.

## Constants

The numbers are the same as in the engine and in Lua tables: you can pass them without translation, and accept values from Lua (for example, from a `db.storage` field) as is.

The constant values are frozen: later API versions only add constants and never renumber existing ones. A function that takes a value from a list rejects anything greater than the last named constant of the list with `GWP_ERROR_INVALID_ARGUMENT`; the exception is open lists (here — the sounds `GWP_STALKER_SOUND_*` above `GWP_STALKER_SOUND_SCRIPT`, see "[Body state, sound, and sniper](#body-state-sound-and-sniper)"). The full rule is in "[Constant values](../conventions/#constant-values)".

| Constant | Value | Lua |
|---|---|---|
| `GWP_MOVEMENT_WALK` | 0 | `move.walk` |
| `GWP_MOVEMENT_RUN` | 1 | `move.run` |
| `GWP_MOVEMENT_STAND` | 2 | `move.stand` |
| `GWP_BODY_CROUCH` | 0 | `move.crouch` |
| `GWP_BODY_STAND` | 1 | `move.standing` |
| `GWP_MENTAL_DANGER` | 0 | `anim.danger` |
| `GWP_MENTAL_FREE` | 1 | `anim.free` |
| `GWP_MENTAL_PANIC` | 2 | `anim.panic` |
| `GWP_PATH_GAME` | 0 | `game_object.game_path` |
| `GWP_PATH_LEVEL` | 1 | `game_object.level_path` |
| `GWP_PATH_PATROL` | 2 | `game_object.patrol_path` |
| `GWP_PATH_NONE` | 3 | `game_object.no_path` |
| `GWP_DETAIL_PATH_SMOOTH` | 0 | `move.line`, `move.curve` |
| `GWP_DETAIL_PATH_SMOOTH_DODGE` | 1 | `move.dodge` |
| `GWP_DETAIL_PATH_SMOOTH_CRITERIA` | 2 | `move.criteria`, `move.curve_criteria` |
| `GWP_ALIFE_MOVEMENT_MASK` | 0 | `game_object.alifeMovementTypeMask` |
| `GWP_ALIFE_MOVEMENT_RANDOM` | 1 | `game_object.alifeMovementTypeRandom` |

`GWP_DETAIL_PATH_*` is taken by `npc_set_detail_path_type`, `GWP_ALIFE_MOVEMENT_*` by `npc_set_movement_selection_type` (see "[NPC path](#npc-path)"). No vertex in the global graph — `GWP_INVALID_GAME_VERTEX` (`0xFFFFFFFF`). The patrol path constants (`GWP_PATROL_START_*`, `GWP_PATROL_ROUTE_*`) are on the "[Patrol paths](../patrol/)" page, the sound types `GWP_STALKER_SOUND_*` are in "[Body state, sound, and sniper](#body-state-sound-and-sniper)".

## Setting the state

```c
GwpResult npc_set_movement_type(const GwpPlugin* self, GwpObjectId npc, uint32_t movement_type); /* GWP_MOVEMENT_* */
GwpResult npc_set_body_state(const GwpPlugin* self, GwpObjectId npc, uint32_t body_state);       /* GWP_BODY_* */
GwpResult npc_set_mental_state(const GwpPlugin* self, GwpObjectId npc, uint32_t mental_state);   /* GWP_MENTAL_* */
GwpResult npc_set_path_type(const GwpPlugin* self, GwpObjectId npc, uint32_t path_type);         /* GWP_PATH_* */
```

Lua: `npc:set_movement_type(move.walk)`, `npc:set_body_state(move.crouch)`, `npc:set_mental_state(anim.free)`, `npc:set_path_type(game_object.level_path)`. As in Lua, this is a **target**: the NPC moves into the state over several frames (animation, turning), and `npc_target_*` show what has already been set.

| Return value | When |
|---|---|
| `GWP_OK` | the state was passed to the engine |
| `GWP_ERROR_NOT_MAIN_THREAD` | the call is not from the main thread |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL`; the object is online but not a stalker; a value not from its constant list (for the body state, another value inside the Lua method is an engine `THROW` error, so it is rejected before the call) |
| `GWP_ERROR_NOT_FOUND` | there is no online object with this id |
| `GWP_ERROR_INVALID_STATE` | the call is impossible now (the level is not loaded) |

## Current and target state

```c
uint32_t npc_movement_type(GwpObjectId npc);        /* GWP_MOVEMENT_*: what the NPC moves with now */
uint32_t npc_target_movement_type(GwpObjectId npc); /* GWP_MOVEMENT_*: what it is moving to */
uint32_t npc_target_body_state(GwpObjectId npc);    /* GWP_BODY_* */
uint32_t npc_target_mental_state(GwpObjectId npc);  /* GWP_MENTAL_* */
```

Lua: `npc:movement_type()`, `npc:target_movement_type()`, `npc:target_body_state()`, `npc:target_mental_state()`. The state manager's evaluators compare the needed state specifically with `target_*`: `state_mgr_movement` — `target_movement_type()` and no turning, `state_mgr_bodystate` — `target_body_state()`, `state_mgr_mental` — `target_mental_state()`.

For an object that is not an online stalker, the functions return the same as the Lua method — `GWP_MOVEMENT_STAND`, `GWP_MOVEMENT_STAND`, `GWP_BODY_STAND`, `GWP_MENTAL_DANGER` — but without the script error (`CAI_Stalker : cannot access class member ...!`) that Lua writes.

## Turning and permission to move

```c
int       npc_is_body_turning(GwpObjectId npc);
int       npc_movement_enabled(GwpObjectId npc);
GwpResult npc_enable_movement(const GwpPlugin* self, GwpObjectId npc, int enable);
```

Any online NPC — a stalker or a mutant.

- `npc_is_body_turning` — `npc:is_body_turning()`: `1` while the body (for a stalker, also the head) has not turned to the target direction. The state manager does not consider the movement set while the NPC is turning.
- `npc_movement_enabled` — `npc:movement_enabled()`: `1` if the NPC can walk at all.
- `npc_enable_movement` — `npc:movement_enabled(enable)`: allow (`enable != 0`) or forbid movement.

Not an NPC: `0` / `GWP_ERROR_INVALID_ARGUMENT` (the other codes are in "[General rules](#general-rules)").

## special_danger_move and the patrol path

```c
int       npc_special_danger_move(GwpObjectId npc);
GwpResult npc_set_special_danger_move(const GwpPlugin* self, GwpObjectId npc, int value);
GwpResult npc_inactualize_patrol_path(const GwpPlugin* self, GwpObjectId npc);
```

Online stalker only.

- `npc_special_danger_move` / `npc_set_special_danger_move` — `npc:special_danger_move()` and `npc:special_danger_move(value)`: the "dangerous" variant of walking animations. The state manager turns it on for states with the `special_danger_move` field in `state_lib` and turns it off for the rest (`state_mgr.script`).
- `npc_inactualize_patrol_path` — `npc:inactualize_patrol_path()`: the patrol path is rebuilt on the next update. The state manager calls it when the NPC goes idle, before `set_path_type(game_object.level_path)`.

Not an online stalker: `0` / `GWP_ERROR_INVALID_ARGUMENT` (the other codes are in "[General rules](#general-rules)").

## npc_accessible

```c
int npc_accessible(GwpObjectId npc, uint32_t level_vertex);
```

`1` if the NPC can go to the AI graph vertex `level_vertex`: its restrictors (zones where the NPC may not go or may not leave) allow it — `npc:accessible(vertex_id)` in Lua. Any online NPC: a stalker or a mutant. The vertex of an object comes from `object_level_vertex` of the "[Game objects](../objects/)" group, the vertex under a point from `level_vertex_at_position(xyz)` of the "[Level and world](../level/#ai-graph-vertices)" group.

`0` — the vertex is not accessible, the vertex is invalid (`GWP_INVALID_LEVEL_VERTEX` or outside the graph; Lua also answers `false` then), or the object is not an online NPC (then the Lua method writes the script error `CRestrictedObject : cannot access class member accessible!`).

```cpp
// The first check of utils.send_to_nearest_accessible_vertex: whether the target's vertex is accessible to the NPC (here, a corpse's).
// object_level_vertex is the vertex the engine stores for the object (obj:level_vertex_id() in Lua);
// for a corpse that is not online it is GWP_INVALID_LEVEL_VERTEX, and npc_accessible below honestly answers 0.
const uint32_t vertex = api->object_level_vertex(corpse);
// Read functions do not take self: they change nothing in the game.
if (!api->npc_accessible(npc, vertex))
    return; // behind a restrictor or outside the AI graph: the Lua script then looks for the nearest accessible one (accessible_nearest)
```

## NPC path

Where and how a stalker goes — the movement setters of scheme actions (`reach_task`, an animpoint, cover, patrol soldiers). Each function calls the same `CScriptGameObject` method as Lua. What Lua only writes to the log (the wrong object, a value outside the list, an invalid vertex), or crashes on, is rejected here with `GWP_ERROR_INVALID_ARGUMENT` (the object is not online — `GWP_ERROR_NOT_FOUND`, the other codes are in "[General rules](#general-rules)") and with no script error in the log.

The values of `GWP_DETAIL_PATH_*` and `GWP_ALIFE_MOVEMENT_*` are in "[Constants](#constants)".

```c
GwpResult npc_set_dest_level_vertex(const GwpPlugin* self, GwpObjectId npc, uint32_t level_vertex);
GwpResult npc_set_dest_game_vertex(const GwpPlugin* self, GwpObjectId npc, uint32_t game_vertex);
GwpResult npc_set_desired_position(const GwpPlugin* self, GwpObjectId npc, const float* xyz);
GwpResult npc_set_desired_direction(const GwpPlugin* self, GwpObjectId npc, const float* dir);
GwpResult npc_set_detail_path_type(const GwpPlugin* self, GwpObjectId npc, uint32_t detail_path_type);
GwpResult npc_set_movement_selection_type(const GwpPlugin* self, GwpObjectId npc, uint32_t selection_type);
uint32_t  npc_path_type(GwpObjectId npc);
uint32_t  npc_detail_path_type(GwpObjectId npc);
uint32_t  npc_mental_state(GwpObjectId npc);
int       npc_accessible_position(GwpObjectId npc, const float xyz[3]);
uint32_t  npc_accessible_nearest(GwpObjectId npc, const float xyz[3], float out_xyz[3]);
uint32_t  npc_location_on_path(GwpObjectId npc, float distance, float out_xyz[3]);
int       npc_path_completed(GwpObjectId npc);
uint32_t  object_game_vertex(GwpObjectId id);
uint32_t  npc_dest_level_vertex(GwpObjectId npc);
uint32_t  npc_dest_game_vertex(GwpObjectId npc);
```

| Function | Lua | Notes |
|---|---|---|
| `npc_set_dest_level_vertex` | `set_dest_level_vertex_id(v)` | also rejects a vertex the NPC's restrictors do not allow: Lua writes "not accessible by its restrictors" and keeps the old target. An invalid vertex and one forbidden by restrictors — `GWP_ERROR_INVALID_ARGUMENT`; the level has no AI graph — `GWP_ERROR_INVALID_STATE` |
| `npc_set_dest_game_vertex` | `set_dest_game_vertex_id(v)` | a vertex of the global graph (go to another location or to another end of it). An invalid vertex — `GWP_ERROR_INVALID_ARGUMENT`; no global graph — `GWP_ERROR_INVALID_STATE` |
| `npc_set_desired_position` | `set_desired_position(pos)` | `NULL` — `set_desired_position()`, a reset; a position with NaN or infinity — `GWP_ERROR_INVALID_ARGUMENT` |
| `npc_set_desired_direction` | `set_desired_direction(dir)` | `NULL` — a reset; a zero vector and NaN/infinity are rejected (on a zero vector Lua writes to the log and sets it anyway — this engine error is not carried over), the rest are normalized once, as in Lua outside SoC mode |
| `npc_set_detail_path_type` | `set_detail_path_type(move.line)` | `GWP_DETAIL_PATH_*` |
| `npc_set_movement_selection_type` | `set_movement_selection_type(game_object.alifeMovementType*)` | the Lua method crashes on a non-stalker, here it is a refusal |
| `npc_path_type` | `path_type()` | `GWP_PATH_*`; `GWP_PATH_NONE` for the wrong object |
| `npc_detail_path_type` | `detail_path_type()` | the movement manager's value; the Lua method always answers `move.line` (an engine defect, not carried over here) |
| `npc_mental_state` | `mental_state()` | the current mental state (the target one is `npc_target_mental_state`); `GWP_MENTAL_DANGER` for the wrong object |
| `npc_accessible_position` | `accessible(pos)` | the restrictors allow the position; any NPC |
| `npc_accessible_nearest` | `accessible_nearest(pos)` | the nearest accessible vertex for a forbidden position, its position goes to `out_xyz`; for an allowed position — `GWP_INVALID_LEVEL_VERTEX` with no log (Lua writes "already accessible"); any NPC |
| `npc_location_on_path` | `location_on_path(dist)` | the point `dist` meters ahead on the current path goes to `out_xyz`, its vertex is the result; without a current path (or at its end) — the position and vertex of the NPC itself, as in Lua; `GWP_INVALID_LEVEL_VERTEX` — only for the wrong object or an NPC without a vertex; any NPC |
| `npc_path_completed` | `path_completed()` | the path has been walked to the end; any NPC |
| `object_game_vertex` | `obj:game_vertex_id()` | the global graph vertex of the object's AI location; any online object; `GWP_INVALID_GAME_VERTEX` without it. A pair to `object_level_vertex` of the "[Game objects](../objects/)" group |
| `npc_target_path_type`, `npc_target_detail_path_type` | — (no getter in Lua) | the target path type and detail path type: what the last setter requested. `npc_path_type` / `npc_detail_path_type` return the current ones — the movement manager takes them from the target only on its next update, right after a setter it still has the old value. To check a native action (mode `2`), compare the target ones |
| `npc_dest_level_vertex`, `npc_dest_game_vertex` | — (no getter in Lua) | where the path leads now: what the last `set_dest_*_vertex_id` or the engine itself left; for checking a native action against the Lua step (mode `2`) |

A vertex's cover in a direction (`level.high_cover_in_direction`) belongs to the `level` group, the page "[Level and world](../level/#vertex-cover)".

The NPC's patrol path — `npc_set_patrol_path(self, npc, name, start_type, route_type, random)`, `npc_set_start_point(self, npc, point)`, `npc_patrol_point_index(npc)`, `npc_patrol_path_name(npc, out, cap)` — is described together with path points and point-arrival events on the page "[Patrol paths](../patrol/#npc-path)".

Together, `npc_accessible`, `npc_accessible_nearest`, and `npc_set_dest_level_vertex` make up `utils.send_to_nearest_accessible_vertex`:

```cpp
// utils.send_to_nearest_accessible_vertex(npc, vertex): go to the vertex, and if the restrictors do not allow it
// (a zone the NPC may not leave) - to the nearest accessible one. Returns the vertex the NPC went to,
// or GWP_INVALID_LEVEL_VERTEX if there is nowhere to go or the engine refused.
// self is the plugin handle from gwp_plugin_init (in gwp::Plugin - self()): every function that changes
// the game takes it, so the refusal log shows which plugin made the mistake.
uint32_t send_to_nearest_accessible_vertex(const GwpEngineApi* api, const GwpPlugin* self, GwpObjectId npc,
                                           uint32_t vertex)
{
    // Read functions (npc_accessible, level_vertex_position, npc_accessible_nearest) do not take self
    if (!api->npc_accessible(npc, vertex))
    {
        // The vertex position is the same point Lua searches from for the nearest accessible one
        float target[3]{};
        float nearest[3]{};
        if (!api->level_vertex_position(vertex, target))
            return GWP_INVALID_LEVEL_VERTEX; // the vertex is not in the graph: Lua finds nothing here either
        vertex = api->npc_accessible_nearest(npc, target, nearest);
        if (vertex == GWP_INVALID_LEVEL_VERTEX)
            return vertex;
    }
    // The path type is level: Lua actions set it before this call, here it is for clarity.
    // We check the code: GWP_ERROR_NOT_FOUND - the NPC went offline, GWP_ERROR_INVALID_ARGUMENT - it is not a stalker;
    // in both cases setting the path target further makes no sense.
    if (api->npc_set_path_type(self, npc, GWP_PATH_LEVEL) != GWP_OK)
        return GWP_INVALID_LEVEL_VERTEX;
    // The path target. A refusal here (GWP_ERROR_INVALID_ARGUMENT) also happens for a vertex the
    // restrictors do not allow, but we have just chosen an accessible one
    if (api->npc_set_dest_level_vertex(self, npc, vertex) != GWP_OK)
        return GWP_INVALID_LEVEL_VERTEX;
    return vertex;
}
```

A squad commander goes to a target at the other end of the level or on another location (`reach_task`, `commander_execute`):

```cpp
// The commander goes to the target. api and self are passed by the caller: the plugin remembered them in gwp_plugin_init
// (in gwp::Plugin - api() and self()). self is the first argument of every function that changes the game:
// the refusal log line names the plugin by it.
void commander_go_to(const GwpEngineApi* api, const GwpPlugin* self, GwpObjectId npc, GwpObjectId target)
{
    // Our own global graph vertex against the target's vertex: different - go by the global graph,
    // the same - by the level path to the target's point.
    // The target may be offline (another location), so we take its vertex from the server object (the alife group),
    // and our own from the NPC's online object: object_game_vertex = obj:game_vertex_id() in Lua.
    const uint32_t target_game_vertex = api->alife_object_game_vertex(target);
    if (api->object_game_vertex(npc) != target_game_vertex)
    {
        // The global path: first the path type, then the target - as reach_task does.
        // A refusal of the path type (NOT_FOUND - the NPC went offline, INVALID_ARGUMENT - it is not a stalker) means
        // the target will not take either: we do not go on.
        if (api->npc_set_path_type(self, npc, GWP_PATH_GAME) != GWP_OK)
            return;
        // GWP_ERROR_INVALID_ARGUMENT - the target has no global graph vertex (GWP_INVALID_GAME_VERTEX)
        api->npc_set_dest_game_vertex(self, npc, target_game_vertex);
    }
    else
    {
        // The same global graph vertex: we go by the level path to the target's vertex (or the nearest accessible one)...
        float target_xyz[3]{};
        api->alife_object_position(target, target_xyz);
        if (send_to_nearest_accessible_vertex(api, self, npc, api->alife_object_level_vertex(target)) !=
            GWP_INVALID_LEVEL_VERTEX)
        {
            // ...and we stand at the target's point inside this vertex (set_desired_position(pos) in Lua)
            api->npc_set_desired_position(self, npc, target_xyz);
        }
    }
}
```

### Body state, sound, and sniper

Camper functions:

```c
uint32_t  npc_body_state(GwpObjectId npc);
GwpResult npc_play_sound(const GwpPlugin* self, GwpObjectId npc, uint32_t sound_type, uint32_t max_start_ms,
                         uint32_t min_start_ms, uint32_t max_stop_ms, uint32_t min_stop_ms);
int       npc_sniper_update_rate(GwpObjectId npc);
GwpResult npc_set_sniper_update_rate(const GwpPlugin* self, GwpObjectId npc, int value);
```

- `npc_body_state` — `npc:body_state()`: the current body state (the target one is `npc_target_body_state`); `GWP_BODY_STAND` for a non-stalker, as in Lua.
- `npc_play_sound` — `npc:play_sound(type, max_start, min_start, max_stop, min_stop)`: a sound of the NPC's sound player, times in milliseconds — as Lua passes them; a stalker or a mutant. The sound type for a stalker is `GWP_STALKER_SOUND_*` (table below) or a number the script registered through `npc:add_sound(prefix, count, type, ...)`; a mutant has its own types (the engine's `MonsterSound::EType`), which are not named in the header. A camper on alarm: `npc_play_sound(self, npc, GWP_STALKER_SOUND_ALARM, 1, 0, 1, 0)`.
- `npc_sniper_update_rate` / `npc_set_sniper_update_rate` — `npc:sniper_update_rate()` / `(value)`: the accelerated visibility update of a sniper (a camper-sniper turns it on for the duration of a scan); a stalker.

Codes of `npc_play_sound`:

| Return value | When |
|---|---|
| `GWP_OK` | the sound was passed to the sound player |
| `GWP_ERROR_NOT_MAIN_THREAD` | the call is not from the main thread |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL`; the object is online but is neither a stalker nor a mutant; `max_start_ms < min_start_ms` or `max_stop_ms < min_stop_ms` |
| `GWP_ERROR_NOT_FOUND` | there is no online object with this id; the NPC has no sounds of this type (Lua then quietly plays nothing) |
| `GWP_ERROR_INVALID_STATE` | the call is impossible now (the level is not loaded) |

Stalker sound types (the engine's `StalkerSpace::EStalkerSounds`). The list is **open** above `GWP_STALKER_SOUND_SCRIPT`: the numbers that scripts registered (`add_sound`) are their own, the function passes them as is, and the header's guarantees do not apply to them. The other values are frozen (see "[Constant values](../conventions/#constant-values)").

| Constant | Value | Lua |
|---|---|---|
| `GWP_STALKER_SOUND_DIE` | 0 | `stalker_ids.sound_die` |
| `GWP_STALKER_SOUND_DIE_IN_ANOMALY` | 1 | `stalker_ids.sound_die_in_anomaly` |
| `GWP_STALKER_SOUND_INJURING` | 2 | `stalker_ids.sound_injuring` |
| `GWP_STALKER_SOUND_HUMMING` | 3 | `stalker_ids.sound_humming` |
| `GWP_STALKER_SOUND_ALARM` | 4 | `stalker_ids.sound_alarm` |
| `GWP_STALKER_SOUND_ATTACK_NO_ALLIES` | 5 | `stalker_ids.sound_attack_no_allies` |
| `GWP_STALKER_SOUND_ATTACK_ALLIES_SINGLE_ENEMY` | 6 | `stalker_ids.sound_attack_allies_single_enemy` |
| `GWP_STALKER_SOUND_ATTACK_ALLIES_SEVERAL_ENEMIES` | 7 | `stalker_ids.sound_attack_allies_several_enemies` |
| `GWP_STALKER_SOUND_BACKUP` | 8 | `stalker_ids.sound_backup` |
| `GWP_STALKER_SOUND_DETOUR` | 9 | `stalker_ids.sound_detour` |
| `GWP_STALKER_SOUND_SEARCH1_WITH_ALLIES` | 10 | `stalker_ids.sound_search1_with_allies` |
| `GWP_STALKER_SOUND_SEARCH1_NO_ALLIES` | 11 | `stalker_ids.sound_search1_no_allies` |
| `GWP_STALKER_SOUND_ENEMY_LOST_NO_ALLIES` | 12 | `stalker_ids.sound_enemy_lost_no_allies` |
| `GWP_STALKER_SOUND_ENEMY_LOST_WITH_ALLIES` | 13 | `stalker_ids.sound_enemy_lost_with_allies` |
| `GWP_STALKER_SOUND_INJURING_BY_FRIEND` | 14 | `stalker_ids.sound_injuring_by_friend` |
| `GWP_STALKER_SOUND_PANIC_HUMAN` | 15 | `stalker_ids.sound_panic_human` |
| `GWP_STALKER_SOUND_PANIC_MONSTER` | 16 | `stalker_ids.sound_panic_monster` |
| `GWP_STALKER_SOUND_TOLLS` | 17 | `stalker_ids.sound_tolls` |
| `GWP_STALKER_SOUND_WOUNDED` | 18 | `stalker_ids.sound_wounded` |
| `GWP_STALKER_SOUND_GRENADE_ALARM` | 19 | `stalker_ids.sound_grenade_alarm` |
| `GWP_STALKER_SOUND_FRIENDLY_GRENADE_ALARM` | 20 | `stalker_ids.sound_friendly_grenade_alarm` |
| `GWP_STALKER_SOUND_NEED_BACKUP` | 21 | `stalker_ids.sound_need_backup` |
| `GWP_STALKER_SOUND_RUNNING_IN_DANGER` | 22 | `stalker_ids.sound_running_in_danger` |
| `GWP_STALKER_SOUND_KILL_WOUNDED` | 23 | `stalker_ids.sound_kill_wounded` |
| `GWP_STALKER_SOUND_ENEMY_CRITICALLY_WOUNDED` | 24 | `stalker_ids.sound_enemy_critically_wounded` |
| `GWP_STALKER_SOUND_ENEMY_KILLED_OR_WOUNDED` | 25 | — (`stalker_ids.sound_enemy_killed_or_wounded` in Lua is a different number: the engine export returns a sound mask under this name, not a type) |
| `GWP_STALKER_SOUND_THROW_GRENADE` | 26 | — (no name in Lua) |
| `GWP_STALKER_SOUND_SCRIPT` | 27 | `stalker_ids.sound_script`: the first number of script sounds, above it is an open list |

```cpp
// The camper noticed an enemy: shout "alarm" (xr_camper: npc:play_sound(stalker_ids.sound_alarm, 1, 0, 1, 0)).
// The plugin remembered api and self in gwp_plugin_init (in gwp::Plugin - api() and self()); self is the first argument
// of npc_play_sound, as for all functions that change the game: the refusal log names the plugin by it.
void camper_alarm(const GwpEngineApi* api, const GwpPlugin* self, GwpObjectId npc)
{
    // Times in milliseconds: max_start = 1, min_start = 0 - start at once, max_stop = 1, min_stop = 0 - release
    // the player for the next sound at once. A max smaller than min is rejected with GWP_ERROR_INVALID_ARGUMENT.
    const GwpResult r = api->npc_play_sound(self, npc, GWP_STALKER_SOUND_ALARM, 1, 0, 1, 0);
    if (r == GWP_ERROR_NOT_FOUND)
    {
        // Either the NPC is no longer online, or its sound scheme has no alarm sounds (Lua in this case
        // quietly plays nothing). This is not a plugin error: we just stay without sound.
    }
}
```

## Differences from Lua

| | Lua | Plugin API |
|---|---|---|
| an object of the wrong kind | the script error `CAI_Stalker : cannot access class member ...!`, the method does nothing or returns a default value | the same default value or `GWP_ERROR_INVALID_ARGUMENT` (the object is not online — `GWP_ERROR_NOT_FOUND`), no script error |
| who changes the NPC | any script, the log does not show who | setter functions take `self`: the refusal in the log names the plugin |
| `play_sound` with a type the NPC has no sounds for | quietly plays nothing | `GWP_ERROR_NOT_FOUND` |
| a body state not from the list | `THROW` inside the engine | `GWP_ERROR_INVALID_ARGUMENT` |
| values | the tables `move.*`, `anim.*`, `game_object.*_path` | `GWP_MOVEMENT_*`, `GWP_BODY_*`, `GWP_MENTAL_*`, `GWP_PATH_*` — the same numbers |
| `movement_enabled` | one method: reads without an argument, writes with one | `npc_movement_enabled` and `npc_enable_movement` |
| `accessible` | one method for a vertex and for a position | `npc_accessible` — a vertex, `npc_accessible_position` — a position |
| `set_desired_position`, `set_desired_direction` | two overloads: without an argument — a reset | `NULL` — a reset |
| `detail_path_type` | always `move.line` | the real value |

## Example

What the state manager's actions and evaluators do for the state "walk calmly standing": set the body state, mental state, and movement, and judge readiness by `target_*` and turning.

```cpp
// Plugin state: api and self are remembered in gwp_plugin_init (in gwp::Plugin these are api() and self()).
// self is the plugin handle: every function that changes the game takes it as the first argument, so the log
// of a rejected call names the plugin.
struct State
{
    const GwpEngineApi* api;
    const GwpPlugin* self;
};

// "Walk calmly standing". Returns true when the engine is already moving into this state and the NPC is not turning.
bool walk_calm(const State* s, GwpObjectId npc)
{
    const GwpEngineApi* api = s->api;

    // Actions: state_mgr_bodystate (set_body_state(move.standing)), state_mgr_mental (set_mental_state(anim.free)),
    // state_mgr_movement (set_movement_type(move.walk)). These are targets: the NPC moves into them over several frames.
    // The first refusal tells everything: GWP_ERROR_NOT_FOUND - the NPC went offline, GWP_ERROR_INVALID_ARGUMENT -
    // it is not a stalker. The other calls will refuse too then, so we exit at once.
    if (api->npc_set_body_state(s->self, npc, GWP_BODY_STAND) != GWP_OK)
        return false;
    api->npc_set_mental_state(s->self, npc, GWP_MENTAL_FREE);
    api->npc_set_movement_type(s->self, npc, GWP_MOVEMENT_WALK);

    // The state_mgr_movement evaluator: the movement is already set (we compare with the target, not the current
    // movement_type - the engine changes the current one only after a frame or two) and the body is not turning.
    // Read functions do not take self.
    return api->npc_target_movement_type(npc) == GWP_MOVEMENT_WALK && !api->npc_is_body_turning(npc);
}

// Going idle (state_mgr.script): rebuild the patrol path on the next update,
// then go by the level path - in exactly the order Lua does it.
void go_idle(const State* s, GwpObjectId npc)
{
    s->api->npc_inactualize_patrol_path(s->self, npc);
    s->api->npc_set_path_type(s->self, npc, GWP_PATH_LEVEL);
}
```

## Group functions

| Function | Thread | An object of another class: not a stalker (not an NPC) |
|---|---|---|
| `npc_set_movement_type(self, npc, movement_type)` | main | `GWP_ERROR_INVALID_ARGUMENT` |
| `npc_set_body_state(self, npc, body_state)` | main | `GWP_ERROR_INVALID_ARGUMENT` |
| `npc_set_mental_state(self, npc, mental_state)` | main | `GWP_ERROR_INVALID_ARGUMENT` |
| `npc_set_path_type(self, npc, path_type)` | main | `GWP_ERROR_INVALID_ARGUMENT` |
| `npc_movement_type(npc)` | main | `GWP_MOVEMENT_STAND` |
| `npc_target_movement_type(npc)` | main | `GWP_MOVEMENT_STAND` |
| `npc_target_body_state(npc)` | main | `GWP_BODY_STAND` |
| `npc_target_mental_state(npc)` | main | `GWP_MENTAL_DANGER` |
| `npc_is_body_turning(npc)` | main | `0` (any NPC) |
| `npc_movement_enabled(npc)` | main | `0` (any NPC) |
| `npc_enable_movement(self, npc, enable)` | main | `GWP_ERROR_INVALID_ARGUMENT` (any NPC) |
| `npc_special_danger_move(npc)` | main | `0` |
| `npc_set_special_danger_move(self, npc, value)` | main | `GWP_ERROR_INVALID_ARGUMENT` |
| `npc_inactualize_patrol_path(self, npc)` | main | `GWP_ERROR_INVALID_ARGUMENT` |
| `npc_accessible(npc, level_vertex)` | main | `0` (any NPC) |
| `npc_set_dest_level_vertex(self, npc, level_vertex)` | main | `GWP_ERROR_INVALID_ARGUMENT` |
| `npc_set_dest_game_vertex(self, npc, game_vertex)` | main | `GWP_ERROR_INVALID_ARGUMENT` |
| `npc_set_desired_position(self, npc, xyz)` | main | `GWP_ERROR_INVALID_ARGUMENT` |
| `npc_set_desired_direction(self, npc, dir)` | main | `GWP_ERROR_INVALID_ARGUMENT` |
| `npc_set_detail_path_type(self, npc, detail_path_type)` | main | `GWP_ERROR_INVALID_ARGUMENT` |
| `npc_set_movement_selection_type(self, npc, selection_type)` | main | `GWP_ERROR_INVALID_ARGUMENT` |
| `npc_path_type(npc)` | main | `GWP_PATH_NONE` |
| `npc_detail_path_type(npc)` | main | `GWP_DETAIL_PATH_SMOOTH` |
| `npc_mental_state(npc)` | main | `GWP_MENTAL_DANGER` |
| `npc_accessible_position(npc, xyz)` | main | `0` (any NPC) |
| `npc_accessible_nearest(npc, xyz, out_xyz)` | main | `GWP_INVALID_LEVEL_VERTEX` (any NPC) |
| `npc_location_on_path(npc, distance, out_xyz)` | main | `GWP_INVALID_LEVEL_VERTEX` (any NPC) |
| `npc_path_completed(npc)` | main | `0` (any NPC) |
| `object_game_vertex(id)` | main | `GWP_INVALID_GAME_VERTEX` (any object) |
| `npc_target_path_type(npc)` | main | `GWP_PATH_NONE` |
| `npc_target_detail_path_type(npc)` | main | `GWP_DETAIL_PATH_SMOOTH` |
| `npc_dest_level_vertex(npc)` | main | `GWP_INVALID_LEVEL_VERTEX` |
| `npc_dest_game_vertex(npc)` | main | `GWP_INVALID_GAME_VERTEX` |
| `npc_set_patrol_path(self, npc, name, start_type, route_type, random)` | main | `GWP_ERROR_INVALID_ARGUMENT` |
| `npc_body_state(npc)` | main | `GWP_BODY_STAND` |
| `npc_play_sound(self, npc, sound_type, max_start_ms, min_start_ms, max_stop_ms, min_stop_ms)` | main | `GWP_ERROR_INVALID_ARGUMENT` (any NPC) |
| `npc_sniper_update_rate(npc)` | main | `0` |
| `npc_set_sniper_update_rate(self, npc, value)` | main | `GWP_ERROR_INVALID_ARGUMENT` |
| `npc_set_start_point(self, npc, point)` | main | `GWP_ERROR_INVALID_ARGUMENT` (any NPC) |
| `npc_patrol_point_index(npc)` | main | `GWP_INVALID_PATROL_POINT` (any NPC) |
| `npc_patrol_path_name(npc, out, cap)` | main | `0` (any NPC) |

Setter functions (with `self`) return `GWP_ERROR_NOT_FOUND` for an object that is not online, read functions return the same default value; for the other refusal codes see "[General rules](#general-rules)".

Constants: `GWP_MOVEMENT_*`, `GWP_BODY_*`, `GWP_MENTAL_*`, `GWP_PATH_*`, `GWP_DETAIL_PATH_*`, `GWP_ALIFE_MOVEMENT_*`, `GWP_STALKER_SOUND_*`, `GWP_INVALID_GAME_VERTEX`.

The functions are at the end of `GwpEngineApi`, version 0.1. Check for their presence like this: the group as a whole — `GWP_API_HAS(api, npc_inactualize_patrol_path)`; `npc_accessible` — `GWP_API_HAS(api, npc_accessible)`; the NPC path — `GWP_API_HAS(api, object_game_vertex)`; where the path leads — `GWP_API_HAS(api, npc_dest_game_vertex)`; the NPC's patrol path — `GWP_API_HAS(api, npc_patrol_path_name)`; body state, sound, and sniper — `GWP_API_HAS(api, npc_set_sniper_update_rate)`; target path types — `GWP_API_HAS(api, npc_target_detail_path_type)`.
