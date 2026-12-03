---
title: "Plugin API: NPC sight"
description: "Where a stalker looks: along the path direction, at a point, in a given direction, at an object, by animation. In Lua this is npc:set_sight(...) in several forms and npc:sight_params()."
sidebar:
  label: "NPC sight"
  order: 73
importedUpdated: 2026-11-18
---

The group is available since version **0.1**.

Where a stalker looks: along the path direction, at a point, in a given direction, at an object, by animation. In Lua this is `npc:set_sight(...)` in several forms and `npc:sight_params()`; the state manager sets sight in `state_mgr_direction.script` and `state_mgr_movement.script`. The group's functions repeat **the `set_sight` forms that the state manager uses**, one function per form.

Each function calls the same engine method as Lua (`CScriptGameObject::set_sight` of the needed form). But before the call, the host checks the thread, the plugin handle, the object class, the sight type, and the target. A wrong call returns an exact error code (see "[General rules](#general-rules)") and does not write the script error `CSightManager : cannot access class member set_sight!` to the log.

There is no `gwp::Plugin` wrapper for this group: the plugin calls the raw functions through `api()` (see "[Example](#example)").

## General rules

- All functions work only with an **online stalker** (class `AI_STL_S`), like the Lua methods `set_sight` and `sight_params`.
- Setter functions take `const GwpPlugin* self` as the first argument: the plugin handle from `gwp_plugin_init` (`self()` in `gwp::Plugin`). By it the log of a rejected call names the plugin. The rule is common to the whole API, see "[Changing the game and error codes](../conventions/#changing-the-game-and-error-codes)". `npc_sight_params` changes nothing and does not take `self`.
- Main thread only.
- As in Lua, the functions set the sight **target**: the head and body turn toward it over several frames (`npc_is_body_turning` of the group "[NPC movement and body](../npc_body/#turning-and-permission-to-move)").
- `torso_look` in all forms means turn not only the head but also the torso.

Codes of the setter functions, in the order of the checks:

| Return | When |
|---|---|
| `GWP_OK` | the sight was passed to the engine |
| `GWP_ERROR_NOT_MAIN_THREAD` | the call is not from the main thread; the log has `! [plugin:<addon id>] [npc_sight] <function> called outside the main thread, ignored` |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL` (the log has `! [npc_sight] <function> called without the plugin handle (self), ignored`); the object is online but is not a stalker; the sight type is greater than `GWP_SIGHT_ANIMATION_DIRECTION` (values are frozen, everything above the last constant is rejected, see "[Constant values](../conventions/#constant-values)"); `GWP_SIGHT_OBJECT` / `GWP_SIGHT_FIRE_OBJECT` in forms without an object, `GWP_SIGHT_LOOK_OVER` in any form, `GWP_SIGHT_FIRE_POSITION` everywhere except `npc_set_sight_position` (see "[npc_set_sight_type](#npc_set_sight_type)"); no needed point or direction; a vector with `NaN` or infinity |
| `GWP_ERROR_NOT_FOUND` | there is no online object with the NPC id (including `GWP_INVALID_OBJECT_ID`); for `npc_set_sight_object`, the target `target` is not online either |
| `GWP_ERROR_INVALID_STATE` | the call is impossible right now (the level is not loaded) |

A rejected call does not write a script error, unlike Lua. With the `-addon_debug` launch key, the reason for the refusal goes to the log with the plugin name: `~ [plugin:<addon id>] <function>: <reason>`.

## Sight types

The numbers are the same as in the engine and in Lua (`CSightParams.eSightType*`, and some also in the `look` table): you can pass them without conversion.

| Constant | Value | Lua |
|---|---|---|
| `GWP_SIGHT_CURRENT_DIRECTION` | 0 | `CSightParams.eSightTypeCurrentDirection`, `look.cur_dir` |
| `GWP_SIGHT_PATH_DIRECTION` | 1 | `CSightParams.eSightTypePathDirection`, `look.path_dir` |
| `GWP_SIGHT_DIRECTION` | 2 | `CSightParams.eSightTypeDirection`, `look.direction` |
| `GWP_SIGHT_POSITION` | 3 | `CSightParams.eSightTypePosition`, `look.point` |
| `GWP_SIGHT_OBJECT` | 4 | `CSightParams.eSightTypeObject` |
| `GWP_SIGHT_COVER` | 5 | `CSightParams.eSightTypeCover`, `look.danger` |
| `GWP_SIGHT_SEARCH` | 6 | `CSightParams.eSightTypeSearch`, `look.search` |
| `GWP_SIGHT_LOOK_OVER` | 7 | `CSightParams.eSightTypeLookOver` |
| `GWP_SIGHT_COVER_LOOK_OVER` | 8 | `CSightParams.eSightTypeCoverLookOver` |
| `GWP_SIGHT_FIRE_OBJECT` | 9 | `CSightParams.eSightTypeFireObject` |
| `GWP_SIGHT_FIRE_POSITION` | 10 | `CSightParams.eSightTypeFirePosition`, `look.fire_point` |
| `GWP_SIGHT_ANIMATION_DIRECTION` | 11 | `CSightParams.eSightTypeAnimationDirection` |
| `GWP_SIGHT_DUMMY` | `0xFFFFFFFF` | `CSightParams.eSightTypeDummy` |

## npc_set_sight_type

```c
GwpResult npc_set_sight_type(const GwpPlugin* self, GwpObjectId npc, uint32_t sight_type, int torso_look, int path);
```

`npc:set_sight(type, torso_look, path)`: a type without a point. This is how the state manager gives the animation turn: `set_sight(CSightParams.eSightTypeAnimationDirection, false, false)` is `npc_set_sight_type(self, npc, GWP_SIGHT_ANIMATION_DIRECTION, 0, 0)`.

`GWP_SIGHT_OBJECT` and `GWP_SIGHT_FIRE_OBJECT` are rejected with `GWP_ERROR_INVALID_ARGUMENT` here, in `npc_set_sight_position`, and in `npc_set_sight_direction`: an object cannot be passed by these forms, and at the next update the sight manager would reach for an empty object (a crash). To look at an object, use `npc_set_sight_object`.

These are also rejected:

- `GWP_SIGHT_LOOK_OVER`, in all three forms: the engine's sight action (`CSightAction`) has no branch for it, and at the next update `NODEFAULT` would fire (in release, undefined behavior).
- `GWP_SIGHT_FIRE_POSITION`, here and in `npc_set_sight_direction`: the engine turns it into `GWP_SIGHT_POSITION` only in the form with a point (`npc_set_sight_position`), and the other forms have no branch for it either.

## npc_set_sight_position

```c
GwpResult npc_set_sight_position(const GwpPlugin* self, GwpObjectId npc, uint32_t sight_type, const float* point_xyz);
```

`npc:set_sight(type, point, 0)`: a type with an optional point; `point_xyz == NULL` is `nil` in Lua. This is how the state manager sets sight from `look_position_type`: `set_sight(look_position_type(npc, st), nil, 0)`, for example `npc_set_sight_position(self, npc, GWP_SIGHT_PATH_DIRECTION, NULL)`.

`GWP_SIGHT_FIRE_POSITION` is turned by the engine, as for Lua, into `GWP_SIGHT_POSITION` with a torso turn. A point with `NaN` or infinity is rejected with `GWP_ERROR_INVALID_ARGUMENT` for any type: it would get into the head angles.

With `GWP_SIGHT_DIRECTION` the point is a direction: a zero or non-numeric one is rejected with `GWP_ERROR_INVALID_ARGUMENT`, as in `npc_set_sight_direction`.

## npc_set_sight_direction

```c
GwpResult npc_set_sight_direction(const GwpPlugin* self, GwpObjectId npc, uint32_t sight_type, const float dir[3],
                                  int torso_look);
```

`npc:set_sight(type, dir, torso_look)`: a type with a vector, usually `GWP_SIGHT_DIRECTION` with a unit direction: `set_sight(look.direction, dir, true)` in `state_mgr_direction.script`.

- For `GWP_SIGHT_DIRECTION`, a direction whose length is not 1 is normalized by the engine, as for Lua (in a debug build the check `non-normalized direction passed` fires). The Lua call changes the passed `vector` itself; here a copy is normalized, and the plugin's array is unchanged.
- A zero or non-numeric (`NaN`, infinity) vector for `GWP_SIGHT_DIRECTION` is rejected with `GWP_ERROR_INVALID_ARGUMENT`: in the sight manager it would give `NaN`. A non-numeric vector is also rejected for any other type.
- `dir == NULL` gives `GWP_ERROR_INVALID_ARGUMENT`.

## npc_set_sight_object

```c
GwpResult npc_set_sight_object(const GwpPlugin* self, GwpObjectId npc, GwpObjectId target, int torso_look,
                               int fire_object, int no_pitch);
```

`npc:set_sight(target, torso_look, fire_object, no_pitch)`: look at the online object `target`. `fire_object` means aim at it, `no_pitch` means keep the head level, without tilt. The three-argument Lua form `set_sight(obj, torso, fire)` is the same function with `no_pitch = 0`. State manager: `set_sight(obj, true, false, false)` and `set_sight(obj, true, true)`.

A `target` that is not online (including `GWP_INVALID_OBJECT_ID`) gives `GWP_ERROR_NOT_FOUND`, as does an NPC `npc` that is not online; the function refuses before the call, because the Lua method with `nil` instead of an object dereferences a null pointer.

## npc_sight_params and GwpSightParams

```c
int npc_sight_params(GwpObjectId npc, GwpSightParams* out);

typedef struct GwpSightParams
{
    uint32_t size;       /* the plugin's sizeof(GwpSightParams): in later versions fields may be added at the end */
    uint32_t sight_type; /* GWP_SIGHT_* */
    GwpObjectId object;  /* whom it looks at, GWP_INVALID_OBJECT_ID - no one */
    uint16_t reserved;
    float vector[3];     /* the direction or point of the sight type */
} GwpSightParams;
```

`npc:sight_params()`: the fields `m_sight_type`, `m_object`, `m_vector` of the Lua object `CSightParams`. Before the call, fill `out->size = sizeof(GwpSightParams)`: the engine writes `min(size, its own sizeof)` bytes and writes this number into `size` (a plugin newer than the engine sees which fields are not filled). It returns `1` and fills `out`. `0` means the object is not an online stalker, `out == NULL`, or `size` is smaller than needed for `sight_type` (then nothing is written to `out`); for a non-stalker, `out` has what Lua would return: `GWP_SIGHT_DUMMY`, `GWP_INVALID_OBJECT_ID`, a vector of `FLT_MAX`.

## Differences from Lua

| | Lua | Plugin API |
|---|---|---|
| forms | one `set_sight` with eight overloads | four functions by the state manager's forms |
| not a stalker | the script error `CSightManager : cannot access class member set_sight!` | `GWP_ERROR_INVALID_ARGUMENT`; the object is not online: `GWP_ERROR_NOT_FOUND` |
| who changes the sight | any script, the log does not show who | the setter functions take `self`: a refusal in the log names the plugin |
| `nil` instead of an object | a null pointer dereference | `GWP_ERROR_NOT_FOUND` |
| a non-normalized direction | the passed `vector` is normalized | a copy is normalized |
| a zero direction | `NaN` in the sight manager | `GWP_ERROR_INVALID_ARGUMENT` |
| `look_over`, `fire_point` not in the form with a point | `NODEFAULT` at the next sight update | `GWP_ERROR_INVALID_ARGUMENT` |
| a vector with `NaN` / infinity | `NaN` in the head angles | `GWP_ERROR_INVALID_ARGUMENT` |
| `sight_params` on a non-stalker | a script error and a default `CSightParams` | `0` and the same defaults in `out` |

## Example

The branches of `state_mgr_direction.script`: look at an object if one is given, otherwise in a given direction, otherwise along the path.

```cpp
// The plugin remembers api and self in gwp_plugin_init (in gwp::Plugin these are api() and self()).
// self is the plugin handle: functions that change the game take it as the first argument so the refusal log names the plugin.
void update_look(const GwpEngineApi* api, const GwpPlugin* self, GwpObjectId npc, GwpObjectId look_object,
                 const float* look_dir /* NULL - no direction given */)
{
    // look_object: set_sight(obj, true, false, false) - at the object, with a torso turn, without aiming.
    // If the target has already gone offline, the function returns GWP_ERROR_NOT_FOUND (as for an NPC that is not online), and we
    // calmly move on to the next branch, like a Lua script whose object is gone.
    if (look_object != GWP_INVALID_OBJECT_ID &&
        api->npc_set_sight_object(self, npc, look_object, 1, 0, 0) == GWP_OK)
        return;
    // look_dir: set_sight(look.direction, dir, true). The direction is a unit vector; a zero vector
    // is not accepted by the engine (GWP_ERROR_INVALID_ARGUMENT), so it is set only when it exists.
    if (look_dir)
    {
        api->npc_set_sight_direction(self, npc, GWP_SIGHT_DIRECTION, look_dir, 1);
        return;
    }
    // Otherwise - the type from look_position_type without a point: set_sight(type, nil, 0); NULL here is Lua's nil.
    api->npc_set_sight_position(self, npc, GWP_SIGHT_PATH_DIRECTION, nullptr);
}

// What the NPC is doing now: whether it looks at look_object. npc_sight_params only reads and does not take self.
// We must fill size: by it the engine knows how many bytes of the struct it may write.
bool looks_at(const GwpEngineApi* api, GwpObjectId npc, GwpObjectId look_object)
{
    GwpSightParams sight{};
    sight.size = sizeof(sight);
    return api->npc_sight_params(npc, &sight) && sight.sight_type == GWP_SIGHT_OBJECT && sight.object == look_object;
}
```

## Group functions

| Function | Thread | Description |
|---|---|---|
| `npc_set_sight_type(self, npc, sight_type, torso_look, path)` | main | `set_sight(type, torso_look, path)`: a type without a point |
| `npc_set_sight_position(self, npc, sight_type, point_xyz)` | main | `set_sight(type, point, 0)`: a type with a point, `NULL` means without one |
| `npc_set_sight_direction(self, npc, sight_type, dir, torso_look)` | main | `set_sight(type, dir, torso_look)`: a type with a direction |
| `npc_set_sight_object(self, npc, target, torso_look, fire_object, no_pitch)` | main | `set_sight(obj, torso_look, fire_object, no_pitch)`: at an object |
| `npc_sight_params(npc, out)` | main | `sight_params()`: `1` and `GwpSightParams`; `0` means not a stalker |

Setter functions for an online object that is not a stalker return `GWP_ERROR_INVALID_ARGUMENT`, and for an object that is not online (the NPC or the `npc_set_sight_object` target), `GWP_ERROR_NOT_FOUND` (for the other codes, see "[General rules](#general-rules)"). Types: `GwpSightParams`. Constants: `GWP_SIGHT_*`.

The functions are at the end of `GwpEngineApi`, version 0.1. To check for the group, use `GWP_API_HAS(api, npc_sight_params)`.
