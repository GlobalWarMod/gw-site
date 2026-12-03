---
title: "Plugin API: game objects"
description: "Queries to online objects by id: section, name, class, model, position, alive or not. Everything except object_hit is read-only."
sidebar:
  label: "Game objects"
  order: 46
importedUpdated: 2026-11-18
---

The group is available since version **0.1**.

Queries to online objects by id: section, name, class, model, position, alive or not. Everything except `object_hit` is read-only. The plugin gets object ids from event arguments (`GWP_T_OBJECT`, see "[Events](../events/)") or from `actor_id`.

## General rules

- The functions work with **online objects** of the current level, the ones available in Lua as `game_object`. ALife server objects (`GWP_T_SERVER_OBJECT`, offline NPCs, squads, smart terrains) are not found by these functions. For them there is the "[Server objects](../alife/)" group.
- If there is no level (main menu, loading before objects spawn) or there is no online object with this id right now, read functions return `0` / `NULL` / `GWP_INVALID_OBJECT_ID` / `GWP_INVALID_LEVEL_VERTEX`, and `object_hit` returns `GWP_ERROR_NOT_FOUND`. This is a normal answer, not an error.
- `GWP_INVALID_OBJECT_ID` as input always gives the "no object" answer.
- Main thread only. From another thread the functions do nothing and return the same "no object" answer, without a log message. The exceptions are `object_visual`, `object_level_vertex`, `object_bone_position`, `object_parent`, and `object_death_time`: they write `! [objects] <function> called outside the main thread, ignored`. `object_hit` returns `GWP_ERROR_NOT_MAIN_THREAD` and writes a line with the plugin id: `! [plugin:<addon id>] [objects] object_hit called outside the main thread, ignored`.
- Strings (`object_section`, `object_name`, `object_visual`) belong to the engine and live while the object is online. If you need to keep one for long, copy it into your own `std::string`.
- An id belongs to an object while it exists; after the object is deleted, the id can go to a new one. An object that went offline is not found by these functions until it comes online again. Check a remembered id before use (`object_exists`, `object_section`).

Read functions do not take `self`: the answer does not depend on which plugin asks. `object_hit` changes the game and takes `self` as the first argument: by it, a rejected call in the log names the plugin (the rule "[Changing the game and error codes](../conventions/#changing-the-game-and-error-codes)").

Two more functions with the `object_` prefix are described on the pages of their own groups: `object_set_tip_text` (the tip over the use crosshair for any online object, takes `self`) in "[NPC state](../npc/#talk-calls-character_enable_talk-and-others)", and `object_game_vertex` (the object's global graph vertex) in "[NPC movement and body](../npc_body/)".

## object_exists

```c
int object_exists(GwpObjectId id);
```

A nonzero value if an online object with this id is on the level.

```cpp
// Check that the NPC we remembered earlier is still online
// before asking anything about it.
if (!api->object_exists(g_tracked_npc))
{
    g_tracked_npc = GWP_INVALID_OBJECT_ID; // the object went offline or was deleted - forget it
    return;
}
```

## object_section

```c
const char* object_section(GwpObjectId id);
```

The object's section in the configs (`ltx`), for example `"stalker_bandit_1"` or `"wpn_ak74"`. `NULL` if there is no object.

```cpp
// The section is the main way to find out "what kind of object this is" from the configs' point of view.
const char* section = api->object_section(item_id);
if (section == nullptr)
    return; // the object is not online

// The string lives while the object is online. Save a copy if it is needed later (for example, after the NPC dies).
std::string saved_section = section;

// Comparing with a known section: strcmp, because this is a C string.
if (std::strcmp(section, "medkit") == 0)
{
    // ... reaction to a medkit ...
}
```

## object_name

```c
const char* object_name(GwpObjectId id);
```

The object's unique name on the level (`obj:name()` in Lua), for example `"esc_bandit_12345"`. `NULL` if there is no object.

```cpp
// The name is handy for logs: it makes the object easy to find in the game log and in Lua debugging.
const char* name = api->object_name(npc_id);
g_log.info("npc {}: {}", npc_id, name ? name : "?"); // "?" - the object is no longer online
```

## object_class_id

```c
uint32_t object_class_id(GwpObjectId id, char* out, uint32_t cap);
```

The object's class **as text**, up to 8 characters: the one under which the engine registered the class. It is the `class` value in the object's ltx section and the fourth argument of the `cs_register` call in `class_registrator.script` (for example, `cs_register(object_factory, "CAI_Stalker", "se_stalker.se_stalker", "AI_STL_S", "script_stalker")`). For example, `"AI_STL_S"` is a stalker, `"SM_DOG_S"` is a blind dog, `"AI_RAT"` is a rat. This is the form that `binder_register` accepts (the "[Object binders](../binders/)" group).

- The text has no trailing spaces, with which the engine pads a short id to 8 characters: `"AI_RAT"`, not `"AI_RAT  "`.
- It is copied into `out` with a terminating zero and truncated to `cap - 1` characters. It returns the **full** text length without the zero, like all API functions that fill a buffer (the rule "[Function names](../conventions/#function-names)"). A buffer of size `GWP_CLASS_ID_SIZE` (9 bytes: 8 characters and a zero) holds any class id, so one call is enough.
- `0` (and an empty string in `out`) means the object is not online. `out` can be `NULL` with `cap == 0`: this is how you get only the length.
- The text is the same in any build and with any set of mods. There is no numeric `clsid` (`obj:clsid()` in Lua) in the Plugin API: it is an index in the factory's class list, and it shifts when classes are added. The object's class is learned only through `object_class_id`.
- The class of a server object, including an offline one, in the same form is given by `alife_object_class_id` of the "[Server objects](../alife/)" group.

```cpp
// The object's class as text: you can compare it with a constant right in the code, nothing needs to be learned beforehand.
// GWP_CLASS_ID_SIZE holds any class id with the terminating zero, so there is no truncation
// and no second call with a bigger buffer is needed.
char cls[GWP_CLASS_ID_SIZE];
if (api->object_class_id(id, cls, sizeof(cls)) == 0)
    return;                                        // the object is not online, cls is an empty string
const bool is_stalker = std::strcmp(cls, "AI_STL_S") == 0;
```

## object_visual

```c
const char* object_visual(GwpObjectId id);
```

The object's model (visual): what `obj:get_visual_name()` returns in Lua, for example `"dynamics\box\box_wood_01"`. `NULL` if the object is not online. The string lives while the object is online.

By the visual, the script `axr_npc_vs_box.script` (and its native part in `gw_npc`) recognizes a wooden box that an NPC can smash.

```cpp
// Is this a box: compare the model with the known ones, like is_box in axr_npc_vs_box.script.
const char* visual = api->object_visual(id);
const bool is_box = visual != nullptr &&
    (std::strcmp(visual, "dynamics\\box\\box_wood_01") == 0 || std::strcmp(visual, "dynamics\\box\\box_wood_02") == 0);
```

## object_position

```c
int object_position(GwpObjectId id, float out_xyz[3]);
```

Writes the object's world coordinates (x, y, z) into `out_xyz` and returns a nonzero value. If there is no object or `out_xyz == NULL`, it returns `0` and does not touch the array.

```cpp
float actor_pos[3];               // the engine will write the actor's coordinates here
float npc_pos[3];                 // and the NPC's coordinates
if (!api->object_position(api->actor_id(), actor_pos) || !api->object_position(npc_id, npc_pos))
    return;                       // one of the two is not online: nothing to compare

// The distance between the actor and the NPC. Coordinates are in meters, the y axis points up.
const float dx = npc_pos[0] - actor_pos[0];
const float dy = npc_pos[1] - actor_pos[1];
const float dz = npc_pos[2] - actor_pos[2];
const float distance = std::sqrt(dx * dx + dy * dy + dz * dz);
```

## object_direction

```c
int object_direction(GwpObjectId id, float out_xyz[3]);
```

Writes the object's look direction into `out_xyz`, a unit vector, the same as `game_object:direction()` in Lua, and returns a nonzero value. For example, to cast a ray forward from the object through `level_ray_pick`. If the object is not online or `out_xyz == NULL`, it returns `0` and does not touch the array. The function was declared later than the main group. To check for it, use `GWP_API_HAS(api, object_direction)`.

## object_is_alive

```c
int object_is_alive(GwpObjectId id);
```

A nonzero value if the object is a living creature (stalker, mutant, actor) and it is alive. For dead ones, for objects that cannot be alive (items, physics objects), and for missing objects, it returns `0`.

```cpp
// 0 does not tell "dead" from "not a creature" and from "no object". If that matters, ask separately.
if (!api->object_exists(id))
    return;                            // the object is not online
if (api->object_is_alive(id))
{
    // ... a living creature ...
}
else
{
    // ... a corpse or an item: tell them apart by object_class_id ...
}
```

## actor_id

```c
GwpObjectId actor_id(void);
```

The id of the actor (the player) if the level is loaded and the actor exists, otherwise `GWP_INVALID_OBJECT_ID`. The same id arrives in the `actor_on_spawn` and `actor_on_destroy` events.

```cpp
// Tell the actor from an NPC among event arguments, for example in npc_on_hit_callback(obj, amount, dir, who, bone).
const gwp::EventView event(raw);
const GwpObjectId who = event.object(3);  // who dealt the hit; GWP_INVALID_OBJECT_ID if it is not a game_object
if (who != GWP_INVALID_OBJECT_ID && who == api->actor_id())
{
    // ... the NPC was damaged by the player ...
}
```

## object_level_vertex

```c
uint32_t object_level_vertex(GwpObjectId id);
```

The AI graph vertex that the engine keeps for the object, `obj:level_vertex_id()` in Lua. It is not necessarily the vertex under the current position: that one is given by `level_vertex_at_position(xyz)` of the "[Level and world](../level/#ai-graph-vertices)" group. `GWP_INVALID_LEVEL_VERTEX` if the object is not online. The global graph vertex of the same object is given by `object_game_vertex` of the "[NPC movement and body](../npc_body/)" group.

There is no `_id` suffix in the name, unlike the Lua method: a function that answers a vertex of something ends with `_level_vertex` / `_game_vertex` (the rule "[Function names](../conventions/#function-names)").

The state manager takes it to send an NPC to the nearest available vertex (`state_mgr.script`) and to pick a smart cover (`state_mgr_smartcover.script`).

## object_hit

```c
GwpResult object_hit(const GwpPlugin* self, GwpObjectId id, const GwpHit* hit);

typedef struct GwpHit
{
    uint32_t size;       /* the plugin's sizeof(GwpHit) */
    uint32_t hit_type;   /* GWP_HIT_* */
    GwpObjectId who;     /* who hits */
    uint16_t reserved;   /* 0 */
    float power;
    float impulse;
    float direction[3];
    const char* bone;
} GwpHit;
```

A hit `hit` on the online object `id`: `obj:hit(h)` in Lua with a filled `hit()`. `self` is the plugin handle from `gwp_plugin_init`: the function changes the game, and by it a refusal in the log names the plugin. The `GwpHit` fields:

| Field | The `hit()` field in Lua |
|---|---|
| `size` | none: `sizeof(GwpHit)` of the header the plugin was built with |
| `hit_type` | `h.type`, `GWP_HIT_*` (table below) |
| `who` | `h.draftsman`: who hits, an online object; for a hit on itself, `id` itself |
| `reserved` | none: always `0` |
| `power` | `h.power`, a finite number |
| `impulse` | `h.impulse`, a finite number |
| `direction` | `h.direction`: a finite nonzero vector |
| `bone` | `h:bone(name)`; `NULL` or `""` means bone `0` |

**Zero the whole struct** (`GwpHit hit{};`) and set `size = sizeof(GwpHit)`. The engine reads `min(hit->size, sizeof(GwpHit))` bytes of its own version: fields that the next version adds are treated as zeros for a plugin built earlier. A `size` smaller than `GWP_HIT_MIN_SIZE` (the size of the first version's struct, up to the end of the `bone` field) and a nonzero `reserved` are a refusal.

The hit goes out as a `GE_HIT` network event, as from Lua: the object gets it not at once, but when the engine processes events. The bone name is not checked: the engine looks for it in the skeleton the same way as for Lua.

| Return | When |
|---|---|
| `GWP_OK` | the hit was sent |
| `GWP_ERROR_NOT_MAIN_THREAD` | the call is not from the main thread |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL`, `hit == NULL`, `hit->size` is smaller than `GWP_HIT_MIN_SIZE`, `reserved != 0`, `hit_type` is greater than `GWP_HIT_PHYSIC_STRIKE`, a zero or non-finite `direction`, a non-finite `power` or `impulse`, a bone name for an object without a skeleton |
| `GWP_ERROR_NOT_FOUND` | there is no online object `id` or `who` |

The engine method under `obj:hit(h)` without a `draftsman` stops at the check `Where is hit initiator??!` (in a release build it dereferences a null pointer), and it looks for the bone name in the skeleton without checking that a skeleton exists. `object_hit` refuses in advance in these cases.

| Constant | Value | Lua |
|---|---|---|
| `GWP_HIT_BURN` | 0 | `hit.burn` |
| `GWP_HIT_SHOCK` | 1 | `hit.shock` |
| `GWP_HIT_CHEMICAL_BURN` | 2 | `hit.chemical_burn` |
| `GWP_HIT_RADIATION` | 3 | `hit.radiation` |
| `GWP_HIT_TELEPATIC` | 4 | `hit.telepatic` |
| `GWP_HIT_WOUND` | 5 | `hit.wound` |
| `GWP_HIT_FIRE_WOUND` | 6 | `hit.fire_wound` |
| `GWP_HIT_STRIKE` | 7 | `hit.strike` |
| `GWP_HIT_EXPLOSION` | 8 | `hit.explosion` |
| `GWP_HIT_WOUND_2` | 9 | not in the Lua table (the second knife strike) |
| `GWP_HIT_LIGHT_BURN` | 10 | `hit.light_burn` |
| `GWP_HIT_PHYSIC_STRIKE` | 11 | `hit.physic_strike` |

The numbers are the same as in the engine and in the `hit` table in Lua: you can pass them without conversion. The values are frozen; the function rejects a `hit_type` greater than `GWP_HIT_PHYSIC_STRIKE` with `GWP_ERROR_INVALID_ARGUMENT`. A type that the next version adds will not be interpreted in its own way by an old engine (the rule "[Constant values](../conventions/#constant-values)").

```cpp
// A hit on itself, as in state_mgr_animation.script (the animation's sh field): h.type = hit.wound, h.impulse = 200,
// h.draftsman = self.npc. dir is the hit direction computed beforehand (in Lua, the NPC's rotated direction).
// self is the plugin handle from gwp_plugin_init: object_hit changes the game, and a refusal in the log will name our plugin.
const float dir[3] = { 1.0f, 0.0f, 0.0f };

GwpHit hit{};                   // zero everything: reserved and the fields we do not set must be 0
hit.size = sizeof(GwpHit);        // the size of the struct of our header: the engine will read as much as it knows itself
hit.hit_type = GWP_HIT_WOUND;     // h.type = hit.wound
hit.who = npc;                    // h.draftsman: a hit on itself - the NPC itself hits (the engine will not accept a hit without a hitter)
hit.power = power;                // h.power - the power computed beforehand
hit.impulse = 200.0f;             // h.impulse
hit.direction[0] = dir[0];        // h.direction: a finite nonzero vector, otherwise a refusal
hit.direction[1] = dir[1];
hit.direction[2] = dir[2];
hit.bone = nullptr;               // without h:bone(): bone 0

const GwpResult r = api->object_hit(self, npc, &hit);
if (r == GWP_ERROR_NOT_FOUND)
    return;                       // the NPC is no longer online - a normal situation, not an error
if (r != GWP_OK)
    g_log.error("object_hit({}) failed: {}", npc, r); // INVALID_ARGUMENT / NOT_MAIN_THREAD - a bug in the plugin code
```

## object_bone_position

```c
int object_bone_position(GwpObjectId id, const char* bone, float out_xyz[3]);
```

The world position of a bone of an online object: `obj:bone_position(bone)` in Lua, for example `"bip01_head"` for an NPC. It is computed the same way as in Lua: the model's bone matrix as the engine last computed it, multiplied by the object's matrix. `NULL` or `""` is the root bone, like an empty name in Lua.

It returns `1` and the coordinates in `out_xyz`. It returns `0` and the array is unchanged if: the object is not online, it has no skeleton (the Lua method then dereferences a null pointer), the skeleton has no such bone (Lua then reads past the end of the bone list), or `out_xyz == NULL`.

```cpp
// Where to aim or look from: the NPC's head, and if there is no bone, the object's position plus its height.
float head[3];
if (!api->object_bone_position(npc, "bip01_head", head) && api->object_position(npc, head))
    head[1] += 1.7f;
```

## object_parent

```c
GwpObjectId object_parent(GwpObjectId id);
```

The online object that holds this one: `obj:parent()` in Lua. The owner of an item in an inventory (stalker, actor, box). `GWP_INVALID_OBJECT_ID` means the object has no parent (it lies in the world) or the object is not online.

```cpp
// An item from visual memory that someone has already picked up is not a target for collecting.
if (api->object_parent(item) != GWP_INVALID_OBJECT_ID)
    return; // in someone's inventory
```

## object_death_time

```c
uint32_t object_death_time(GwpObjectId id);
```

When the creature died: `obj:death_time()` in Lua, in the base game `level_time_ms()` (the "[Level and world](../level/#level-time-level_time_ms)" group). How much time has passed is `level_time_ms() - object_death_time(id)`. A creature that came online already dead (a save load, a corpse that came from offline) gets the time it came online, not the real time of death. Lua does the same.

`0` means the creature is alive, or the object is not an online creature (stalker, mutant, actor). The Lua method on an object that is not a creature writes a script error and also returns `0`.

```cpp
// A fresh corpse: died less than a minute ago.
const uint32_t died = api->object_death_time(id);
const bool fresh_corpse = died != 0 && api->level_time_ms() - died < 60000;
```

## Example: NPC death report

```cpp
#include <gwp/gwp.hpp>

#include <cmath>   // std::sqrt
#include <string>  // std::string - copies of engine strings

namespace
{
struct PluginState
{
    const GwpEngineApi* api = nullptr;
    const GwpPlugin* self = nullptr;
    gwp::Logger log;
};
PluginState g_state;

// npc_on_death_callback(victim, who). Note: the event has two sources (see events_list.md):
// for an online death the arguments are game_object (GWP_T_OBJECT), for the offline death of a faction leader they are server
// objects (GWP_T_SERVER_OBJECT). The objects functions work only with online objects, so the second case
// is filtered out automatically: event.object() returns GWP_INVALID_OBJECT_ID.
void GWP_CALL on_npc_death(void* user, const GwpEvent* raw)
{
    auto* s = static_cast<PluginState*>(user);
    const gwp::EventView event(raw);

    const GwpObjectId victim = event.object(0);  // the victim
    const GwpObjectId killer = event.object(1);  // the killer; may not be a game_object
    if (victim == GWP_INVALID_OBJECT_ID)
        return;                                  // not an online death - skip

    // Copy the section and name into std::string right away: engine strings live while the object is online,
    // and the corpse may soon disappear.
    const char* section = s->api->object_section(victim);
    const char* name = s->api->object_name(victim);
    const std::string victim_section = section ? section : "?";
    const std::string victim_name = name ? name : "?";

    // Did the player kill it?
    const bool by_actor = killer != GWP_INVALID_OBJECT_ID && killer == s->api->actor_id();

    // The distance to the actor at the moment of death (if both are online).
    float victim_pos[3];
    float actor_pos[3];
    float distance = -1.0f;                      // -1: could not compute
    if (s->api->object_position(victim, victim_pos) && s->api->object_position(s->api->actor_id(), actor_pos))
    {
        const float dx = victim_pos[0] - actor_pos[0];
        const float dy = victim_pos[1] - actor_pos[1];
        const float dz = victim_pos[2] - actor_pos[2];
        distance = std::sqrt(dx * dx + dy * dy + dz * dz);
    }

    s->log.info("{} ({}) died{}, {:.1f} m from actor", victim_name, victim_section,
        by_actor ? " by actor" : "", distance);
}
} // namespace

// In gwp_plugin_init:
//   api->event_subscribe(self, "npc_on_death_callback", &on_npc_death, &g_state);
```

## Group functions

| Function | Thread | No object |
|---|---|---|
| `object_exists(id)` | main | `0` |
| `object_section(id)` | main | `NULL` |
| `object_name(id)` | main | `NULL` |
| `object_class_id(id, out, cap)` | main | `0`, `out` is an empty string |
| `object_visual(id)` | main | `NULL` |
| `object_position(id, out_xyz)` | main | `0`, `out_xyz` is unchanged |
| `object_direction(id, out_xyz)` | main | `0`, `out_xyz` is unchanged |
| `object_is_alive(id)` | main | `0` |
| `actor_id()` | main | `GWP_INVALID_OBJECT_ID` |
| `object_level_vertex(id)` | main | `GWP_INVALID_LEVEL_VERTEX` |
| `object_hit(self, id, hit)` | main | `GWP_ERROR_NOT_FOUND` |
| `object_bone_position(id, bone, out_xyz)` | main | `0`, `out_xyz` is unchanged |
| `object_parent(id)` | main | `GWP_INVALID_OBJECT_ID` |
| `object_death_time(id)` | main | `0` |

The functions are at the end of `GwpEngineApi`, version 0.1. To check for them: `GWP_API_HAS(api, actor_id)`; `object_visual` is `GWP_API_HAS(api, object_visual)`; `object_class_id` is `GWP_API_HAS(api, object_class_id)`; `object_level_vertex` and `object_hit` are `GWP_API_HAS(api, object_hit)`; `object_bone_position`, `object_parent`, and `object_death_time` are `GWP_API_HAS(api, object_death_time)`; `object_direction` is `GWP_API_HAS(api, object_direction)`. Constants: `GWP_HIT_*`, `GWP_HIT_MIN_SIZE`, `GWP_CLASS_ID_SIZE`; the `GwpHit` struct.
