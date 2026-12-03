---
title: "Plugin API: level and world"
description: "The group answers questions about the current level: what it is called, how much time has passed on it, what objects are on it, where you can walk, and what lies in a given direction."
sidebar:
  label: "Level and world"
  order: 52
importedUpdated: 2026-11-18
---

The group is available since version **0.1**.

## Is there a level

```c
int         level_present(void);
const char* level_name(void);
```

There is no level in the main menu and during loading. At that moment all the other functions of the group return 0, an empty result, or `GWP_INVALID_LEVEL_VERTEX` (the exception is `level_time_parts`: without a level it takes the time from ALife, if the simulation already exists) — checking `level_present()` before every call is not required, but it is useful to avoid extra work. A call not from the main thread gives the same empty answer and the line `! [level] <function> called outside the main thread, ignored`.

The `actor_on_spawn` event means that the **actor** is in place: the level name, time, actor position, AI graph, and geometry rays already work at this moment.

**But the world is not populated yet at this moment.** When a save is loaded or you move to another level, the actor appears first and the level objects follow. On a new game there are about a hundred and fifty of them at this moment, and when loading a save, one (the actor itself). If you need to enumerate objects, wait: set a timer for one second of level time (the "[Timers](../timers/)" group) or count frames in `level_on_frame`. This is how the `gw_sample_world` sample does it.

## Game time

```c
int level_time_parts(uint32_t out_parts[7]);
```

Fills `year, month, day, hours, minutes, seconds, milliseconds` in **one** call. In Lua each of `level.get_time_days/hours/minutes` breaks the full time down again, so three questions in a row cost three times as much.

Returns 0 if there is no game time yet (the menu before the game starts). The absolute time in milliseconds is given by `game_time_ms()` from the "[Timers](../timers/)" group; `game_time_factor()` is there too — how many game seconds pass per real one.

## Level time: level_time_ms

```c
uint32_t level_time_ms(void);
```

Lua's `time_global()`: real level milliseconds. The time stands still on pause and starts over with every level load (new game, loading a save, moving to another level). Without a level — `0`.

This is the time base for everything that is measured through `time_global()` in scripts: `npc_memory_time` and `GwpDanger::time` of the "[NPC state](../npc/#time)" group, TTL caches of evaluators and schemes. A plugin cache with such a lifetime is carried over from Lua one to one (`tg + 500` → `level_time_ms() + 500`); after a level loads the time starts over, so a deadline that turned out to be far ahead comes from the previous level (this is how `gw_npc` checks, see "[NPC planner](../goap/#example-gw_npc-and-eva_npc_vs_heli)").

Do not confuse it with game time: `level_time_parts` above and `game_time_ms()` of the "[Timers](../timers/)" group are the world clock, which runs `game_time_factor()` times faster and is saved in the save.

## Level objects

```c
uint32_t level_object_count(void);
uint32_t level_objects(GwpObjectId* out, uint32_t max);
```

`level_objects` puts the ids of online objects into your array (at most `max`) and returns **how many there are in total** on the level — like all API functions that fill a buffer (the "[Function names](../conventions/#function-names)" rule). The answer can be greater than `max`: then only `max` ids are written, and you must iterate over `min(answer, max)`. `out` can be `NULL` with `max == 0` — this is how you learn just the number, the same one `level_object_count()` gives.

```cpp
// An array sized to the current number of objects. Between two calls there may be more objects,
// so we limit the level_objects answer by the array size.
std::vector<GwpObjectId> ids(api->level_object_count());
const uint32_t cap = static_cast<uint32_t>(ids.size());
const uint32_t total = api->level_objects(ids.data(), cap); // how many objects in total
const uint32_t n = total < cap ? total : cap;               // how many were actually written
```

Counting objects right in `actor_on_spawn` is useless: they are not there yet at that moment (see above).

The ids you get are a **snapshot**: an object may disappear by the time you get to it. Before any access, check `object_exists(id)` (the "[Game objects](../objects/)" group).

## AI graph vertices

The AI graph is a grid of points that NPCs walk along. A position in the world is converted to a vertex, and a vertex back to a position.

```c
uint32_t level_vertex_at_position(const float xyz[3]);
int      level_vertex_valid(uint32_t vertex_id);
int      level_vertex_position(uint32_t vertex_id, float out_xyz[3]);
uint32_t level_vertex_in_direction(uint32_t vertex_id, const float dir[3], float distance);
```

- `level_vertex_at_position` — Lua's `level.vertex_id(pos)`: the vertex under a position; for a position outside the graph (in the air, beyond the level boundary) it returns `GWP_INVALID_LEVEL_VERTEX`.
- `level_vertex_in_direction` walks the graph from a vertex toward `dir` and returns the farthest reachable vertex within `distance` meters. If it cannot move, it returns the original vertex — the Lua analog behaves the same way.
- `dir` does not need to be normalized.

This is how you check whether an NPC will reach a point and look for a place to send it.

A function that answers the vertex of something ends in `_level_vertex` (the level's AI graph) or `_game_vertex` (the global graph): `object_level_vertex` (the "[Game objects](../objects/#object_level_vertex)" group), `npc_dest_level_vertex`, `alife_object_game_vertex`. The vertex under an arbitrary position is `level_vertex_at_position`.

## Vertex cover

```c
float level_high_cover_in_direction(uint32_t level_vertex, const float dir[3]);
float level_low_cover_in_direction(uint32_t level_vertex, const float dir[3]);
```

`level.high_cover_in_direction(vertex, dir)` / `level.low_cover_in_direction(vertex, dir)`: how covered an AI graph vertex is in the direction `dir` — from `0` (open) to `1` (closed), from the graph's cover data (high — standing, low — crouching). A camper sits down where the high cover is less than `0.2`. `-1.f` — the vertex is invalid (Lua then crashes on a graph check); a zero direction gives the cover at angle 0, as in Lua.

```cpp
// xr_camper: stand or crouch - whether the position is open toward the threat.
// self is the plugin handle from gwp_plugin_init: npc_set_body_state changes the game and takes it first,
// so a refusal in the log is named by the plugin name.
float dir[3]{};
api->object_direction(npc, dir);
// The vertex the engine keeps for the NPC (not necessarily exactly under it) - the Lua scheme looks at the same one.
const float cover = api->level_high_cover_in_direction(api->object_level_vertex(npc), dir);
if (cover >= 0.f && cover < 0.2f)
    api->npc_set_body_state(self, npc, GWP_BODY_CROUCH); // not covered when standing: crouch
```

## A ray through the level

```c
int level_ray_pick(const float from_xyz[3], const float dir[3], float distance, uint32_t targets,
                   GwpObjectId ignore, float* out_distance, GwpObjectId* out_object);
```

Casts a ray and reports what it hit. Returns 1 on a hit.

- `targets` — a combination of flags: `GWP_RAY_OBJECT` (game objects), `GWP_RAY_STATIC` (level geometry), `GWP_RAY_SHAPE` (zone and restrictor shapes), `GWP_RAY_OBSTACLE` (obstacles). `GWP_RAY_ANY` — objects and geometry, the usual choice for "what is in front of me"; `targets == 0` works as `GWP_RAY_ANY`. With `distance <= 0` the ray is not cast and the answer is `0`.
- `ignore` — an object the ray passes through (usually the one the ray is cast from); `GWP_INVALID_OBJECT_ID` if there is nothing to skip.
- `out_distance` — the distance to the hit, `out_object` — what was hit. **`GWP_INVALID_OBJECT_ID` in `out_object` means static geometry**, not an error. Both parameters can be passed as `NULL`.

This is how you check line of sight between two points, find a wall in front of the actor, and choose a place for a marker.

### A ray with normal and material: level_ray_pick_ex

```c
int level_ray_pick_ex(const float from_xyz[3], const float dir[3], float distance, uint32_t targets,
                      GwpObjectId ignore, float* out_distance, GwpObjectId* out_object,
                      float out_normal[3], uint32_t* out_material);
const char* level_material_name(uint32_t material);
```

The same ray and the same answer as `level_ray_pick`, plus the surface at the hit point — for placing objects on floors and walls and for forbidding placement on water or glass. Made for the Base Building addon (change D2); the same in Lua are the fields `rq_result.normal`, `material`, `material_id` ("[addons.* reference](../../../addons/lua_api/#ray-surface-rq_result)").

- `out_normal` — a unit normal. For level statics, it is the triangle normal turned toward the ray origin. For an object with a skeleton, it points from the center of the hit bone to the hit point (approximately, as with bullets). Otherwise — `-dir`.
- `out_material` — the game material index (`gamemtl.xr`): for statics, the triangle's material, for an object with a skeleton, the bone's material; `GWP_INVALID_MATERIAL` if there is no material. The index is stable within a session, but not between builds of `gamemtl.xr` — store the name.
- `level_material_name` — the material name by index (`materials\earth`), `NULL` for an unknown one; the string lives for the whole session.
- Any output parameter can be passed as `NULL`. Without a hit — `0`, and the output parameters are zeroed (`out_material` — `GWP_INVALID_MATERIAL`).

```cpp
// Whether an object can be placed at the aim point: the floor is not steeper than 20 degrees and is not water
// eyes, dir - the ray origin and direction (float[3]), actor - the actor id: the ray does not pass through it
float dist = 0.f, normal[3]{};
GwpObjectId hit = GWP_INVALID_OBJECT_ID;
uint32_t material = GWP_INVALID_MATERIAL;
if (GWP_API_HAS(api(), level_ray_pick_ex) &&               // an engine with the D2 change
    api()->level_ray_pick_ex(eyes, dir, 6.f, GWP_RAY_STATIC, actor, &dist, &hit, normal, &material))
{
    const char* name = api()->level_material_name(material); // NULL - no material
    const bool water = name && std::strcmp(name, "materials\\water") == 0;
    const bool flat = normal[1] >= std::cos(20.f * 3.14159265f / 180.f); // the normal's y is the cosine of the slope
    const bool can_place = flat && !water;
}
```

## Objects in a radius: level_objects_in_radius

```c
uint32_t level_objects_in_radius(const float center[3], float radius, const char* class_id,
                                 GwpObjectId* out, uint32_t cap);
```

Online objects no farther than `radius` meters from `center`, **nearest first** (by the object's position, not its shape).

- `class_id` — the class in text form, as `object_class_id` of the "[Game objects](../objects/)" group returns it
  (`"AI_STL_S"` — a stalker, `"O_ACTOR"` — the actor); `NULL` or `""` — any class.
- At most `cap` ids are copied to `out`, and the answer is **how many objects matched in total** (it can be greater than `cap`:
  then the `cap` nearest are written). `out == NULL` with `cap == 0` — learn just the number.
- `0` — there is no level, `radius <= 0`, NaN or infinity in the arguments, or `class_id` is longer than 8 characters.
- Items inside an inventory (they have an owner) are not included in the answer. This is a pass over the level's online objects: cheap, but not for every frame. Once every 100–500 ms (a timer, `subscribe_throttled`) is fine.

```cpp
// The stalkers nearest to the actor within 30 m: at most 8, the nearest first.
// A fixed-size array: the function simply will not write the extra (farther) objects
float pos[3]{};
if (api->object_position(api->actor_id(), pos))
{
    GwpObjectId near_ids[8];
    const uint32_t total = api->level_objects_in_radius(pos, 30.f, "AI_STL_S", near_ids, 8);
    // total - how many stalkers in the radius in total; at most 8 were written
    const uint32_t count = total < 8 ? total : 8;
    for (uint32_t i = 0; i < count; ++i)
    {
        // A snapshot, as with level_objects: the object is still online at this moment (the call is in the same frame),
        // but if you remember the id for later - check object_exists before accessing it
        // ...
    }
}
```

## Debug shapes: draw_*

```c
GwpResult draw_line(const GwpPlugin* self, const char* id, const float a[3], const float b[3], uint32_t color);
GwpResult draw_circle(const GwpPlugin* self, const char* id, const float center[3], float radius,
                      uint32_t color, uint32_t segments);
GwpResult draw_sphere(const GwpPlugin* self, const char* id, const float center[3], float radius, uint32_t color);
GwpResult draw_box(const GwpPlugin* self, const char* id, const float center[3], const float half[3],
                   const float hpb[3], uint32_t color);
GwpResult draw_arrow(const GwpPlugin* self, const char* id, const float from[3], const float to[3],
                     uint32_t color, float head);
GwpResult draw_remove(const GwpPlugin* self, const char* id);

#define GWP_DRAW_MAX_ID 56u // the longest plugin shape id, in bytes
```

The same shapes as Lua's `level.draw_*` ("[Shapes in the world](../../../addons/lua_api/#shapes-in-the-world-leveldraw_)"):
lines 1 pixel thick, with a depth test (walls and ground in front of a shape hide it), opaque — the alpha
of the color `0xAARRGGBB` is ignored. They are drawn every frame until removed. Made for debugging and editing
modes: zones, routes, work points.

**Shapes are retained.** A shape is set once by its `id` and stays visible until it is set again (the same `id` is a
replacement), removed with `draw_remove`, the plugin stops, or the level unloads. You do not need to send it every frame.

- `id` — 1..`GWP_DRAW_MAX_ID` bytes from `a-z 0-9 _ . -`. Each plugin has its own ids: the engine appends the addon
  id to them, so the `"ring"` of two plugins are different shapes, and Lua shapes are not visible to the plugin.
- `draw_line` — the segment `a`–`b`.
- `draw_circle` — a circle in the horizontal plane at the height of `center`; `segments == 0` — by radius (16..64),
  otherwise it is limited to the range 3..128.
- `draw_sphere` — a sphere made of three circles: one horizontal and two vertical.
- `draw_box` — a box: the center, half-sizes along its axes, the rotation `hpb` in radians `(heading, pitch, bank)`;
  `hpb == NULL` — no rotation.
- `draw_arrow` — a segment and an arrowhead of 4 lines at `to`; `head` is the arrowhead length, `0` — a quarter of the arrow, but no
  more than 0.5 m.
- `draw_remove` — remove a shape; `id == NULL` — remove **all** of the plugin's shapes.

Codes:

- `GWP_OK` — the shape was set (removed).
- `GWP_ERROR_INVALID_ARGUMENT` — a bad `id`; NaN or infinity; `radius <= 0`, a negative `head`.
- `GWP_ERROR_INVALID_STATE` — there is no level; the shape limit: 1024 for everyone — all addons and Lua together (about the limit, the log gets one
  line `! [world_draw] ...` until the level unloads). The same code and the line `! [world_draw] ...` — a radius or box half-size
  outside `0..10000`.
- `GWP_ERROR_NOT_FOUND` — for `draw_remove`: there is no such shape.

```cpp
// Show a ring around each found stalker, and an arrow from the actor to it.
// Called rarely (by a timer), not every frame: the engine retains the shapes itself
void ShowStalkers(const GwpEngineApi* api, const GwpPlugin* self, const GwpObjectId* ids, uint32_t count)
{
    if (!GWP_API_HAS(api, draw_remove)) // shapes appeared in the 2026-11-14 step
        return;

    // First remove all our shapes from last time: there may be fewer stalkers now,
    // and the old rings would otherwise hang until the level unloads
    api->draw_remove(self, nullptr);

    float actor[3]{};
    if (!api->object_position(api->actor_id(), actor))
        return;
    actor[1] += 1.f; // raise the arrow above the ground: with the depth test, grass and terrain would hide it on the ground

    for (uint32_t i = 0; i < count && i < 16; ++i)
    {
        float p[3]{};
        if (!api->object_position(ids[i], p))
            continue;

        // id - only a-z 0-9 _ . - : put the shape number into the name so that each one is separate
        const std::string n = std::to_string(i);
        // A ring of radius 1 m, segments = 0 - the engine picks the number of segments by radius.
        // The color is 0xAARRGGBB: alpha is ignored, shapes are always opaque
        api->draw_circle(self, ("ring." + n).c_str(), p, 1.f, 0xFF00FF00u, 0);
        p[1] += 1.f;
        // head = 0: the arrowhead is a quarter of the arrow length, no more than 0.5 m
        api->draw_arrow(self, ("arrow." + n).c_str(), actor, p, 0xFFFFFF00u, 0.f);
    }
}
```

A plugin's shapes are removed automatically when it stops (unload, crash, `plugin_reload`) and when the level unloads — after
a save loads, they must be set again.

## Keyboard and mouse: input_*

```c
int input_key_down(int dik);
int input_action_down(const char* action);
int input_action_key(const char* action, uint32_t index);
```

The state of keys and mouse buttons **right now** — for a plugin that polls them itself (an update, a timer). The presses
themselves arrive as events (`on_key_press`, `level_input_on_key_press`, and others, see "[Event list](../events_list/)").

- `input_key_down` — `1` while the key is held. `dik` is the engine's key code, the same numbers as in the Lua table
  `DIK_keys` (in OpenXRay these are SDL codes, not DirectInput), mouse buttons too: `MOUSE_1 = 337` and on. `0` —
  an unknown code.
- `input_action_down` — `1` while one of the keys assigned to the action is held. `action` is a game action (`"jump"`,
  `"use"` — the `bind` names from `user.ltx`) or an action of an addon key group (`addons.register_key_group`). `0` —
  an unknown action.
- `input_action_key` — the DIK code of a key assigned to the action: `index 0` — the first key, `1` — the second. `-1` —
  no key is assigned, or the action is unknown.
- The state is what the engine's input sees: a key held over an open window (inventory, console) or in the main
  menu also reads as held. A plugin that reacts to keys in the world checks the game state itself.
- A plugin has no key groups of its own: register them from Lua (`addons.register_key_group` in the addon's Lua part) and
  poll here by the action names `"<group>.<id>"` — see "[A plugin's own keys: a small Lua part](#a-plugins-own-keys-a-small-lua-part)".

```cpp
// The "show stalkers" mode: works while the player holds the action key of the addon's key group.
// The group "my_addon" with the action "show" is registered by the addon's Lua part (addons.register_key_group) - the player can
// reassign the key in settings, and the plugin learns about it only by the action name "<group>.<id>"
void PollShowKey(const GwpEngineApi* api, const GwpPlugin* self, bool& shown)
{
    // input_action_down looks at both assigned keys, there is no need to iterate input_action_key by hand
    const bool held = api->input_action_down("my_addon.show") != 0;
    if (held == shown)
        return; // the state has not changed - no reason to touch the shapes
    shown = held;
    if (!held)
        api->draw_remove(self, nullptr); // the key was released - remove all our shapes
    // when held == true, ShowStalkers (the example above) sets the shapes by a timer
}
```

### A plugin's own keys: a small Lua part

Rows in "Controls" (addon key groups) are registered only by Lua: `addons.register_key_group`. The engine rebuilds groups in every Lua state (new game, loading a save) and erases all of them before the addons' `on_load`, and the plugin is not told about it. So a plugin with keys needs a small Lua part — the entry point `[lua] entry`, which registers the group in its `on_load`. A key group API for the plugin itself is not planned: it will be added when a purely native addon with keys appears.

```ini
; addon.ltx - the addon has both a plugin and a Lua part
[addon]
id      = my_tactics
name    = st_my_tactics_name
version = 1.0.0
type    = library

[lua]
entry   = my_tactics_main         ; gamedata\scripts\my_tactics_main.script of this addon

[plugin]
name    = my_tactics              ; bin/<OS>/<architecture>/my_tactics.dll
```

```lua
-- gamedata\scripts\my_tactics_main.script - the whole Lua part of the addon.
-- The event Lua uses to tell the plugin about a key press. The name starts with the addon id.
local KEY_EVENT = "my_tactics_key"

function on_load(ctx)
  -- The schema "sI": a string (the action id) and an integer (the key state). Without the declaration the plugin's subscription
  -- will not get a single call. Declaring again in a new Lua state breaks nothing.
  event_bus.declare(KEY_EVENT, "sI")

  -- The group is rebuilt in every Lua state - we register in every on_load.
  addons.register_key_group({
    id = "my_tactics",                         -- the group name; the actions are "my_tactics.hold", "my_tactics.follow"
    title = "st_my_tactics_kg",                -- the title in "Controls" (strings are in text\rus and text\eng)
    actions = {
      -- fn(state): 1 - pressed, 0 - released, 2 - held (called every frame while held).
      -- We send the plugin only the press: it does not need "held" every frame.
      { id = "hold", label = "st_my_tactics_key_hold", key = "DIK_H", fn = function(state)
        if state == 1 then
          SendScriptCallback(KEY_EVENT, "hold", state)
        end
      end },
      -- Without fn: the plugin itself polls the key through input_action_down("my_tactics.follow").
      { id = "follow", label = "st_my_tactics_key_follow", key = "DIK_J" },
    },
  })
end
```

```cpp
#include <gwp/gwp.hpp>

class TacticsPlugin : public gwp::Plugin
{
    GwpResult on_init() override
    {
        // Subscribing by name works even before Lua starts: the bus remembers the name, and the Lua part declares the event.
        subscribe("my_tactics_key", [this](const gwp::EventView& e) {
            if (e.string(0) == "hold")
                order_hold(); // the key of the action my_tactics.hold was pressed
        });
        return GWP_OK;
    }

    // The second way is polling: from your own update or timer. The action name is "<group>.<id>";
    // input_action_down looks at both keys assigned by the player.
    bool follow_held() const { return api()->input_action_down("my_tactics.follow") != 0; }

    void order_hold() { /* an order to companions */ }
};
```

- `fn` does not get presses in the main menu or with a window open: the base game calls it only in the game. Polling with
  `input_action_down` sees the key always — check the game state yourself.
- `addon_reload` removes the group together with the Lua part, and the new `on_load` registers it again; the plugin is reloaded
  by the same `addon_reload` and subscribes again in `on_init`.
- For details on groups (mode keys, `key2`, the `addons.key_is` check) see "[How to: key groups](../../../addons/howto/key_groups/)".

## Differences from Lua

| | Lua | Plugin API |
|---|---|---|
| time | `level.get_time_days/hours/minutes` — three calls, each breaks the time down again | `level_time_parts` — one call, all fields |
| level time | `time_global()` | `level_time_ms()` — the same value |
| iterating objects | `level.iterate_online_objects` — a pass over all 65536 ids | `level_objects` — over the list of live objects |
| a vertex outside the graph | `level.vertex_id` returns 4294967296 (a luabind bug workaround) | `GWP_INVALID_LEVEL_VERTEX` (0xFFFFFFFF) |
| an invalid vertex | `level.vertex_position` writes an error to the log and returns a zero vector | `level_vertex_position` returns 0, the log is not cluttered |
| ray | the classes `ray_pick` / `rq_result` (with the fields `normal`, `material`, `material_id`) | `level_ray_pick`; with normal and material — `level_ray_pick_ex` |
| nearby objects | iterating all objects and the distance in the script | `level_objects_in_radius` — with a class filter, nearest first |
| shapes in the world | `level.draw_*`: shared `id`s of all addons, there are `draw_polyline`, `draw_remove_prefix`, `draw_clear`, `draw_count` | the plugin's `draw_*`: its own `id`s (the engine adds the addon id), `draw_remove(self, NULL)` — all its own; no polyline; shapes leave with the plugin |
| keys | key events (`on_key_press` and others), `bind_to_dik` | `input_key_down`, `input_action_down`, `input_action_key` — polling; presses — as events |

## Example

```cpp
#include <gwp/gwp.hpp>
#include <vector>

class WorldPlugin : public gwp::Plugin
{
    GwpResult on_init() override
    {
        // actor_on_spawn: the level is loaded, the actor is in place.
        subscribe("actor_on_spawn", [this](const gwp::EventView&) { look_around(); });
        return GWP_OK;
    }

    void look_around()
    {
        if (!api()->level_present())
            return;

        uint32_t t[7] = {};
        if (api()->level_time_parts(t))
            log().info("уровень '{}', время {:02}:{:02}", api()->level_name(), t[3], t[4]);

        const GwpObjectId actor = api()->actor_id();
        float pos[3] = {};
        if (actor == GWP_INVALID_OBJECT_ID || !api()->object_position(actor, pos))
            return;

        // Level objects appear after the actor, so you cannot count them right here -
        // the sample moves this into a one-second timer. The iteration itself is shown below.
        // A snapshot of ids: an object may have disappeared, so we check each one before accessing it.
        std::vector<GwpObjectId> ids(api()->level_object_count());
        const uint32_t cap = static_cast<uint32_t>(ids.size());
        // level_objects answers how many objects there are in total, but writes at most cap:
        // we iterate over the smaller of the two, otherwise we run past the end of the array.
        const uint32_t total = api()->level_objects(ids.data(), cap);
        const uint32_t count = total < cap ? total : cap;
        uint32_t near_actor = 0;
        for (uint32_t i = 0; i < count; ++i)
        {
            float p[3] = {};
            if (ids[i] == actor || !api()->object_exists(ids[i]) || !api()->object_position(ids[i], p))
                continue;
            const float dx = p[0] - pos[0], dy = p[1] - pos[1], dz = p[2] - pos[2];
            if (dx * dx + dy * dy + dz * dz <= 30.f * 30.f)
                ++near_actor;
        }
        log().info("объектов рядом: {}", near_actor);

        // A ray from the actor's eyes forward: what is in front and at what distance.
        float dir[3] = {};
        api()->object_direction(actor, dir);
        const float eyes[3] = { pos[0], pos[1] + 1.6f, pos[2] };
        float distance = 0.f;
        GwpObjectId hit = GWP_INVALID_OBJECT_ID;
        if (api()->level_ray_pick(eyes, dir, 50.f, GWP_RAY_ANY, actor, &distance, &hit))
        {
            // hit == GWP_INVALID_OBJECT_ID - this is level geometry, not an error.
            log().info("впереди {} на {:.1f} м",
                hit == GWP_INVALID_OBJECT_ID ? "стена" : api()->object_name(hit), distance);
        }
    }
};

GWP_DEFINE_PLUGIN(WorldPlugin)
```

A ready sample addon is `GlobalWar/addons/examples/gw_sample_world`.

## Group functions

| Function | Thread | Description |
|---|---|---|
| `level_present()` | main | whether a level is loaded |
| `level_name()` | main | the level name; `NULL` without a level |
| `level_time_parts(out[7])` | main | year, month, day, hour, minute, second, ms |
| `level_time_ms()` | main | Lua's `time_global()`: level milliseconds; `0` without a level |
| `level_object_count()` | main | how many online objects are on the level |
| `level_objects(out, max)` | main | object ids; returns how many there are in total (at most `max` written) |
| `level_vertex_at_position(xyz)` | main | the AI graph vertex under a position |
| `level_vertex_valid(vertex)` | main | whether the vertex exists |
| `level_vertex_position(vertex, out)` | main | the vertex position |
| `level_vertex_in_direction(vertex, dir, distance)` | main | the farthest vertex in a direction |
| `level_ray_pick(from, dir, distance, targets, ignore, out_distance, out_object)` | main | what the ray will hit |
| `level_ray_pick_ex(from, dir, distance, targets, ignore, out_distance, out_object, out_normal, out_material)` | main | the ray and the hit surface: normal and game material |
| `level_material_name(material)` | main | the game material name by index |
| `level_high_cover_in_direction(vertex, dir)` | main | the vertex's high cover in a direction, `0..1`, `-1` — none |
| `level_low_cover_in_direction(vertex, dir)` | main | the vertex's low cover in a direction, `0..1`, `-1` — none |
| `level_objects_in_radius(center, radius, class_id, out, cap)` | main | online objects in a radius, nearest first; returns how many matched in total |
| `draw_line(self, id, a, b, color)` | main | a debug segment in the world |
| `draw_circle(self, id, center, radius, color, segments)` | main | a horizontal circle |
| `draw_sphere(self, id, center, radius, color)` | main | a sphere made of three circles |
| `draw_box(self, id, center, half, hpb, color)` | main | a rotated box |
| `draw_arrow(self, id, from, to, color, head)` | main | an arrow |
| `draw_remove(self, id)` | main | remove a plugin shape; `id == NULL` — all |
| `input_key_down(dik)` | main | `1` while a key (mouse button) is held |
| `input_action_down(action)` | main | `1` while the action's key is held |
| `input_action_key(action, index)` | main | the DIK code of the action's key; `-1` — none |

The functions are at the end of `GwpEngineApi`, version 0.1. To check that the group is present: `GWP_API_HAS(api, level_ray_pick)`. `level_time_ms` was added later than the main group: check for it separately, `GWP_API_HAS(api, level_time_ms)`. `level_high_cover_in_direction` and `level_low_cover_in_direction` were declared even later — `GWP_API_HAS(api, level_low_cover_in_direction)`. `level_ray_pick_ex` and `level_material_name` — later still, `GWP_API_HAS(api, level_material_name)`. `level_objects_in_radius`, `draw_*`, and `input_*` — the 2026-11-14 step (the plugin group), `GWP_API_HAS(api, task_async)`: in this step the engine provides all the functions or none (see "[Versions and compatibility](../versioning/)").
