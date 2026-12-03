---
title: "Plugin API: patrol paths"
description: "A patrol path is a named chain of level points (the editor's way objects): patrols, walker, camper, and sleeper walk along them, and scheme places are marked with them. In Lua this is the patrol(name) class."
sidebar:
  label: "Patrol paths"
  order: 77
importedUpdated: 2026-11-18
---

The group is available since version **0.1**.

A patrol path is a named chain of level points (the editor's `way` objects): patrols, walker, camper, and sleeper walk along them, and scheme places are marked with them. In Lua this is the `patrol(name)` class, and an NPC's path is set by `npc:set_patrol_path(...)`. The `patrol` group gives path data without a Lua object; the NPC's path functions and arrival-at-a-point events are in the `npc_body` group (page "[NPC movement and body](../npc_body/#npc-path)").

## Path handle

```c
typedef uint32_t GwpPatrol; /* 0 = GWP_INVALID_PATROL */
#define GWP_INVALID_PATROL_POINT ((uint32_t)0xFFFFFFFFu)

GwpPatrol patrol_find(const char* name);
```

A handle names a path by name, not one load of it: level paths are recreated with each level, and a handle obtained on one level answers "no path" on another (zeros and `GWP_INVALID_*`) until a path with the same name exists there. `patrol_find` returns `0` if the current level has no path with that name (the Lua constructor `patrol(name)` then fails with "There is no patrol path"), and the same handle for one name on every call. The plugin's point cache is reset on the `level_on_start` event.

## Path points

```c
uint32_t patrol_point_count(GwpPatrol path);
int      patrol_point_position(GwpPatrol path, uint32_t point, float out_xyz[3]);
uint32_t patrol_point_level_vertex(GwpPatrol path, uint32_t point);
uint32_t patrol_point_game_vertex(GwpPatrol path, uint32_t point);
uint32_t patrol_point_flags(GwpPatrol path, uint32_t point);
int      patrol_point_terminal(GwpPatrol path, uint32_t point);
uint32_t patrol_point_name(GwpPatrol path, uint32_t point, char* out, uint32_t cap);
uint32_t patrol_point_index(GwpPatrol path, const char* point_name);
uint32_t patrol_nearest_point(GwpPatrol path, const float xyz[3]);
```

A point is a number in the path, `0 .. count - 1`, the same numbers that Lua passes to `patrol:point(i)`.

| Function | Lua | Answer without a path or point |
|---|---|---|
| `patrol_point_count` | `patrol:count()` | `0` |
| `patrol_point_position` | `patrol:point(i)` | `0`, `out_xyz` is untouched (Lua writes an error and returns the first point) |
| `patrol_point_level_vertex` | `:level_vertex_id(i)` | `GWP_INVALID_LEVEL_VERTEX` |
| `patrol_point_game_vertex` | `:game_vertex_id(i)` | `GWP_INVALID_GAME_VERTEX` |
| `patrol_point_flags` | `:flags(i):get()`; `:flag(i, n)` is bit `n` | `0` |
| `patrol_point_terminal` | `:terminal(i)`: there are no links past the point | `0` |
| `patrol_point_name` | `:name(i)`: the full name with fields: `wp00\|a=walk\|p=50` | `0`; otherwise the length of the full name, and `out` has a copy with a zero, truncated to `cap - 1` |
| `patrol_point_index` | `:index(name)` | `GWP_INVALID_PATROL_POINT` |
| `patrol_nearest_point` | `:get_nearest(pos)` | `GWP_INVALID_PATROL_POINT` |

A point's fields (`a=`, `p=`, `t=`, `sig=`, `ret=`, `syn`) are part of the name: the plugin parses them itself, like `utils.parse_waypoint_data` in Lua.

## NPC path

```c
GwpResult npc_set_patrol_path(const GwpPlugin* self, GwpObjectId npc, const char* name, uint32_t start_type,
                              uint32_t route_type, int random);
GwpResult npc_set_start_point(const GwpPlugin* self, GwpObjectId npc, uint32_t point);
uint32_t  npc_patrol_point_index(GwpObjectId npc);
uint32_t  npc_patrol_path_name(GwpObjectId npc, char* out, uint32_t cap);
```

How an NPC enters a path (`start_type`, the engine's `EPatrolStartType`):

| Constant | Value | Lua |
|---|---|---|
| `GWP_PATROL_START_FIRST` | 0 | `patrol.start`: from the first point |
| `GWP_PATROL_START_LAST` | 1 | `patrol.stop`: from the last point |
| `GWP_PATROL_START_NEAREST` | 2 | `patrol.nearest`: from the nearest point |
| `GWP_PATROL_START_POINT` | 3 | `patrol.custom`: from the point set by `npc_set_start_point` |
| `GWP_PATROL_START_NEXT` | 4 | `patrol.next`: from the next point |

What the NPC does at the end of the path (`route_type`, the engine's `EPatrolRouteType`):

| Constant | Value | Lua |
|---|---|---|
| `GWP_PATROL_ROUTE_STOP` | 0 | `patrol.stop`: stop at the end |
| `GWP_PATROL_ROUTE_CONTINUE` | 1 | `patrol.continue`: keep going along the links |

The Lua export declares the name `stop` in both lists (as a start type, `1`; as a route end type, `0`), while the `patrol` table has one value per name; in the plugin these are two different constants.

The values match the Lua `patrol` table and are frozen; `npc_set_patrol_path` rejects a value above the last named one (`GWP_PATROL_START_NEXT`, `GWP_PATROL_ROUTE_CONTINUE`) with `GWP_ERROR_INVALID_ARGUMENT` (see "[Interface rules: constant values](../conventions/#constant-values)").

| Function | Lua | Notes |
|---|---|---|
| `npc_set_patrol_path` | `npc:set_patrol_path(name, start, route, random)` | a stalker; a path that is not on the level, an empty name, and a `start_type` / `route_type` outside `GWP_PATROL_START_*` / `GWP_PATROL_ROUTE_*` are rejected (on a path that does not exist, Lua fails on an `assert`) |
| `npc_set_start_point` | `npc:set_start_point(i)` | a stalker or mutant with a path that has the point (otherwise Lua writes "Path not specified") |
| `npc_patrol_point_index` | `npc:get_current_point_index()` | `GWP_INVALID_PATROL_POINT` without a path and for a non-NPC |
| `npc_patrol_path_name` | the NPC's path name | the name length, a copy in `out`; `0` without a path |

`npc_set_patrol_path` and `npc_set_start_point` change the NPC, so they take `self` as the first argument, the plugin handle (the refusal log line names the plugin). Both functions belong to the `npc_body` group; their common refusal codes and log lines are the same as for all setter functions of that group (see "[NPC movement and body: general rules](../npc_body/#general-rules)" and "[Changing the game and error codes](../conventions/#changing-the-game-and-error-codes)"):

| Return | When |
|---|---|
| `GWP_OK` | the path or point was passed to the engine |
| `GWP_ERROR_NOT_MAIN_THREAD` | the call is not from the main thread |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL`; the object is online but of another class (for `npc_set_patrol_path`, not a stalker; for `npc_set_start_point`, neither a stalker nor a mutant); `name` is `NULL` or `""`; `start_type` / `route_type` above the last named constant; the NPC's path has no point `point` |
| `GWP_ERROR_NOT_FOUND` | there is no online object with id `npc`; for `npc_set_patrol_path`, the level has no path named `name` |
| `GWP_ERROR_INVALID_STATE` | the level is not loaded; for `npc_set_start_point`, the NPC has no patrol path |

The path type `GWP_PATH_PATROL` is set by `npc_set_path_type`. While there is no path, an NPC with this type stands still: the engine waits for a path and does not reach for an empty one.

**The order with `GWP_PATROL_START_POINT`:** first `npc_set_patrol_path`, then `npc_set_start_point`. A new path resets the start point, so a point set before the path change is lost. Without a point, an NPC with this start type walks to its current position (as for an unreachable point), and on every update the engine writes its restrictors to the log; in a debug build a check fires. The same path again (`npc_set_patrol_path` with the same name) does not reset the point.

## Events

| Event | Schema | Arguments | When |
|---|---|---|---|
| `npc_on_patrol_point` | `oII` | 0: NPC, 1: action type (`eActionTypeMovement`), 2: point | the patrol path manager arrived at a point, right after the object's Lua callback `callback.patrol_path_in_point` |
| `npc_on_patrol_extrapolate` | `oI` | 0: NPC, 1: point | on each `extrapolate_path` call ("whether to go past the point"), before the Lua callback `set_patrol_extrapolate_callback`; an observer: the answer stays with Lua and with `patrol_extrapolate_register` (page "[Engine decisions](../callbacks/)") |

Both events are declared by the engine when first needed and are sent only if there is a subscriber: there are many patrol NPCs, and arguments are not collected without a subscriber. A subscription to one NPC is `event_subscribe_ex` with `GWP_SUBSCRIBE_OBJECT` (the first argument is the NPC).

From an `npc_on_patrol_point` handler (as from the Lua callback `callback.patrol_path_in_point`) you can change the NPC's path with `npc_set_patrol_path`: after the event the path manager sees that the path or point is gone and ends the point choice, and at the next update it starts it again on the new path.

## Differences from Lua

| | Lua | Plugin API |
|---|---|---|
| a path that does not exist | `patrol(name)` fails | `patrol_find` → `0`, functions answer with default values |
| a point number outside the path | a script error, sometimes the first point | the default value, the log is clean |
| flags | a `Flags32` object | `uint32_t` |
| arrival at a point | an object callback, one per NPC | an event, any number of subscribers; the Lua callback stays |

## Example

The native `move_mgr` collects the path points once per level and learns about arrival at a point from an event:

```cpp
// The path cache: positions, vertices, and parsed point fields. Paths live as long as the level.
struct PathCache
{
    GwpPatrol handle = GWP_INVALID_PATROL;
    std::vector<std::array<float, 3>> positions;
    std::vector<uint32_t> vertices;
    std::vector<std::string> names; // "wp00|a=walk|p=50": the plugin parses the fields
};

bool load_path(const GwpEngineApi* api, const char* name, PathCache& cache)
{
    cache.handle = api->patrol_find(name);
    if (cache.handle == GWP_INVALID_PATROL)
        return false; // there is no such path on this level: a scheme with it will not start, as in Lua
    const uint32_t count = api->patrol_point_count(cache.handle);
    for (uint32_t i = 0; i < count; ++i)
    {
        std::array<float, 3> xyz{};
        api->patrol_point_position(cache.handle, i, xyz.data());
        cache.positions.push_back(xyz);
        cache.vertices.push_back(api->patrol_point_level_vertex(cache.handle, i));
        // First the length, then a copy: a name with fields can be long
        const uint32_t length = api->patrol_point_name(cache.handle, i, nullptr, 0);
        std::string point_name(length, '\0');
        api->patrol_point_name(cache.handle, i, point_name.data(), length + 1);
        cache.names.push_back(std::move(point_name));
    }
    return true;
}

// Send the NPC along the path from the nearest point and keep going along the links (a method of the plugin class, a gwp::Plugin descendant).
// self is the plugin handle that the engine passed to gwp_plugin_init; gwp::Plugin stores it and returns it through self().
// All functions that change an NPC require it: by it the refusal log line names the plugin.
const GwpEngineApi* api = this->api();
const GwpPlugin* self = this->self();
// First the path type, then the path itself - as in Lua schemes; without a path an NPC with the PATROL type just stands.
api->npc_set_path_type(self, npc, GWP_PATH_PATROL);
if (api->npc_set_patrol_path(self, npc, "esc_patrol_walk", GWP_PATROL_START_NEAREST, GWP_PATROL_ROUTE_CONTINUE, 1) !=
    GWP_OK)
    return; // the level has no path or the NPC is no longer online: the scheme does not start, as in Lua

// Arrival at a point: a subscription to this NPC, the arguments are the NPC, the action type, the point
GwpSubscribeOptions options{};
options.size = sizeof(options);
options.flags = GWP_SUBSCRIBE_OBJECT;
options.object = npc;
api->event_subscribe_ex(self, "npc_on_patrol_point", &options, &on_patrol_point, this);
```

## Group functions

| Function | Thread | Without a path or point |
|---|---|---|
| `patrol_find(name)` | main | `GWP_INVALID_PATROL` |
| `patrol_point_count(path)` | main | `0` |
| `patrol_point_position(path, point, out_xyz)` | main | `0` |
| `patrol_point_level_vertex(path, point)` | main | `GWP_INVALID_LEVEL_VERTEX` |
| `patrol_point_game_vertex(path, point)` | main | `GWP_INVALID_GAME_VERTEX` |
| `patrol_point_flags(path, point)` | main | `0` |
| `patrol_point_terminal(path, point)` | main | `0` |
| `patrol_point_name(path, point, out, cap)` | main | `0` |
| `patrol_point_index(path, point_name)` | main | `GWP_INVALID_PATROL_POINT` |
| `patrol_nearest_point(path, xyz)` | main | `GWP_INVALID_PATROL_POINT` |

The NPC path (`npc_set_patrol_path(self, npc, name, start_type, route_type, random)`, `npc_set_start_point(self, npc, point)`, `npc_patrol_point_index(npc)`, `npc_patrol_path_name(npc, out, cap)`) belongs to the `npc_body` group, in its function table on the page "[NPC movement and body](../npc_body/#group-functions)".

The functions are at the end of `GwpEngineApi`, version 0.1. To check for the group, use `GWP_API_HAS(api, patrol_nearest_point)`; for the NPC path, `GWP_API_HAS(api, npc_patrol_path_name)`.
