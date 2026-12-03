---
title: "Plugin API: zones, physics, and object models"
description: "The object_ext group: whether a point or object is inside a zone (restrictor), a physical push of an object, and changing its model."
sidebar:
  label: "Zones, physics, and object models"
  order: 65
importedUpdated: 2026-11-18
---

The `object_ext` group: whether a point or object is inside a zone (restrictor), a physical push of an object, and changing its model.

| Function | Thread | What it does |
|---|---|---|
| `zone_inside(zone, position, radius)` | main | `1` means a sphere around the point touches the zone (`zone:inside(position)`) |
| `object_in_zone(zone, id)` | main | `1` means the position of the online object is inside the zone (`zone:inside(obj:position())`) |
| `physics_apply_impulse(self, id, dir, power, bone)` | main | push an online object with the impulse `dir * power` |
| `object_set_visual(self, id, visual)` | main | change the object's model, online and in the server object (`set_visual_name`) |

To check for them, use `GWP_API_HAS(api, object_set_visual)`.

The current model of an online object is `object_visual`, and the position is `object_position`, of the group
"[Game objects](../objects/#object_visual)".
To find a zone by its story name, use `story_object_id` of the group
"[Server objects](../alife/)".

## Zones: zone_inside and object_in_zone

```c
int zone_inside(GwpObjectId zone, const float position[3], float radius);
int object_in_zone(GwpObjectId zone, GwpObjectId id);
```

A zone is an online restrictor (space restrictor): logic zones (script zones), anomalies, smart terrain zones.
Level transitions (level changer) are not restrictors and do not work here.

- `zone_inside` is Lua's `zone:inside(position)`: `1` if a sphere of radius `radius` around `position` touches the shape of
  the zone. `radius <= 0` means the Lua default radius, a millimeter (`EPS_L`).
- `object_in_zone` checks whether the position of an online object is inside the zone: the same as what scripts do as `zone:inside(obj:position())`.
  Only the point of the object's position is checked, not its dimensions.
- `0` means outside, the zone is not an online restrictor, the object is not online, `position == NULL`, or NaN or infinity in
  the position or radius. Nothing is written to the log. A call not from the main thread returns `0` and writes
  `! [object_ext] <function> called outside the main thread, ignored`.

## Push: physics_apply_impulse

```c
GwpResult physics_apply_impulse(const GwpPlugin* self, GwpObjectId id, const float dir[3], float power,
    const char* bone);
```

The impulse is `dir`, normalized by the engine, multiplied by `power` (kg·m/s). Whom you can push and how:

- **An object with an active physics shell**: a physics object (box, barrel), an item lying in the world, a corpse.
  The shell element of the bone `bone` gets the impulse; `bone == NULL` or `""` means the root element.
  - A bone without its own physics element (the model has more bones than the shell has elements): the impulse goes to the
    element of the **nearest parent bone** that has one.
  - A shell without a skeleton (a simple box shell of a physics object) knows no bones: any `bone` other than
    `NULL` / `""` gives `GWP_ERROR_INVALID_ARGUMENT`. Push such an object at the root (`bone = NULL`).
- **A living creature**: through the character controller, the impulse always goes **into the whole body**:
  `bone` is only checked (the model must have such a bone), and it does not affect the point of application. The creature
  loses control for a moment. Impulses do not add up: a second one that arrives while the first is active is
  dropped by the engine. When the engine itself handles hits, it pushes only the actor this way; check a living NPC's behavior in the game.
- **Not possible** (`GWP_ERROR_INVALID_STATE`): there is neither an active shell nor a character controller: an item inside
  an inventory, a "sleeping" static object, **an actor in a vehicle or behind a stationary machine gun** (the character controller
  is destroyed at that time).

If, at the moment of the call, a physics step is running in parallel with the logic, the impulse is applied **right after the physics step**, the same way
the engine treats its own hits. In this case the function returns `GWP_OK` at once, and it means "**queued**",
not "applied". The object is looked up again by id: if by then it has gone offline or lost its shell
and controller, the impulse silently disappears.

## Object model: object_set_visual

```c
GwpResult object_set_visual(const GwpPlugin* self, GwpObjectId id, const char* visual);
```

`visual` is a model path inside `meshes` without an extension, for example `"dynamics\box\box_wood_01"`. The file
`<visual>.ogf` must exist, otherwise `GWP_ERROR_NOT_FOUND`.

- **An online object** changes its model at once (Lua's `obj:set_visual_name(visual)`), and the function writes the model into its
  server object: it stays in the save and at the next spawn.
- **A call from the logic thread while a frame render is running nearby** (event bus handlers, timers, `level_on_frame`
  in a frame where game logic runs in parallel with 3D rendering): an online object, including the actor, changes its model
  **at the end of this frame**, after the render has finished working with it. In this case the function returns
  `GWP_OK` at once, and until the end of the frame the object still has the old model (`get_visual_name` returns the old name). The server
  object is written at once. If by the end of the frame the object has gained a physics shell (an item was thrown out in the same
  frame), the model change is skipped with a message in the log. Lua's `set_visual_name` works the same way.
- **The actor** changes the model completely (bones, animations, physics) by the same path as when changing an outfit. An outfit with its
  own actor model returns **its** model when it is put on or taken off, and on a save load: the model
  set by a plugin holds only until then.
- **A live online stalker** changes the model completely, like Lua's `npc:set_visual(visual)`
  ("[Changing an NPC's model](../../../addons/lua_api/#changing-an-npc-model-npcset_visual)"):
  the engine rebuilds animations (the current one starts at once on the new model), the bones of weapons, legs, sounds, and particles,
  damage coefficients, immunities, and bone armor of the model, IK, and death animations. The server object is written **when the
  model is set** (in the deferred case, at the end of the frame). A model without the stalker's bones (`bone_head`, `bone_shoulder`,
  `bone_spin`, `weapon_bone0..2` of the NPC section) or without its animations is not accepted: the previous one stays. For an immediate change
  this is `GWP_ERROR_INVALID_ARGUMENT`; for a deferred one, only a line `! [visual] stalker [...]: ... is put back` in the log
  (the function has already returned `GWP_OK`).
- **Another creature** (mutant, trader, corpse: anything except the actor and a live stalker) gives `GWP_ERROR_NOT_SUPPORTED`: the engine
  keeps a mutant's skeleton in the animation and physics managers, and a corpse's skeleton in its ragdoll. Change the model while the
  creature is **offline**: it will come online already with the new model.
- **An online object with a physics shell** (a box, barrel, item lying on the ground, vehicle) also gives
  `GWP_ERROR_NOT_SUPPORTED`: the shell holds the bones of the old model. Change the model while the object is **offline**.
- **An offline object**: only the server object changes; the new model appears when it comes online.

## Result and errors

| Code | When |
|---|---|
| `GWP_OK` | done; for `physics_apply_impulse`, the impulse was applied or queued until the end of the physics step |
| `GWP_ERROR_NOT_MAIN_THREAD` | the call is not from the main thread; the log has `! [plugin:<addon id>] [object_ext] <function> called outside the main thread, ignored` |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL` (the log has `! [object_ext] <function> called without the plugin handle (self), ignored`); `physics_apply_impulse`: the object is online but not physical, a zero `dir`, NaN or infinity, the bone `bone` is not in the model, a bone on a shell without a skeleton (a simple box shell: push at the root); `object_set_visual`: an empty or too long name, an object without a model, a model without the stalker's bones or animations (a live online stalker, immediate change) |
| `GWP_ERROR_NOT_FOUND` | there is no online object with this id (`physics_apply_impulse`); for `object_set_visual`, the object is neither online nor in ALife, or there is no model file |
| `GWP_ERROR_NOT_SUPPORTED` | `object_set_visual` for an online creature other than the actor and a live stalker (mutant, corpse), and for an online object with a physics shell (box, barrel, item on the ground, vehicle) |
| `GWP_ERROR_INVALID_STATE` | the level is not loaded; for `physics_apply_impulse`, there is neither an active shell nor a character controller (including an actor in a vehicle or behind a stationary machine gun); for `object_set_visual`, an offline object without a game (ALife) |

Refusals, except a call without `self` and not from the main thread, are written to the log only with the `-addon_debug` key:
`~ [plugin:<addon id>] <function>: <reason>`.

## Example: a trampoline zone

An actor who enters a script zone is thrown up.

```cpp
#include <gwp/gwp.hpp>

// Engine handles and the zone id: the zone is looked up once by story name (alife.md)
struct JumpZone
{
    const GwpEngineApi* api = nullptr;
    const GwpPlugin* self = nullptr;
    GwpObjectId zone = GWP_INVALID_OBJECT_ID;
    bool was_inside = false; // push once on entry, not every frame
};

// The level_on_frame handler: checks the actor and pushes it up on entering the zone
void GWP_CALL OnFrame(void* user, const GwpEvent* /*event*/)
{
    JumpZone& state = *static_cast<JumpZone*>(user);
    const GwpEngineApi* api = state.api;

    // story_object_id gives the id of the server object; the zone is online only near the actor
    if (state.zone == GWP_INVALID_OBJECT_ID)
        state.zone = api->story_object_id("my_addon_jump_zone");

    // object_in_zone: 0 both for "outside" and for a zone that is not online right now - both cases mean "do not push"
    const bool inside = api->object_in_zone(state.zone, api->actor_id()) != 0;
    if (inside && !state.was_inside)
    {
        // Direction up; the length does not matter - the engine normalizes dir itself
        const float up[3] = { 0.0f, 1.0f, 0.0f };
        // The actor is a living creature: the impulse goes into the whole body through the character controller, no bone needed (bone = NULL).
        // The power is tuned in the game: it is kg*m/s, not a speed
        const GwpResult r = api->physics_apply_impulse(state.self, api->actor_id(), up, 600.0f, nullptr);
        // INVALID_STATE - for example, the actor drove into the zone in a vehicle or sits behind a stationary machine gun:
        // there is no character controller at that time. GWP_OK may mean "queued until the end of the physics step"
        if (r != GWP_OK)
            api->log(state.self, GWP_LOG_DEBUG, "jump zone: impulse refused"); // the reason is in the log with -addon_debug
    }
    state.was_inside = inside;
}

bool InitJumpZone(JumpZone& state, const GwpEngineApi* api, const GwpPlugin* self)
{
    state.api = api;
    state.self = self;
    // level_on_frame - every frame of the active level while the game is not paused
    return api->event_subscribe(self, "level_on_frame", &OnFrame, &state) != GWP_INVALID_SUBSCRIPTION_ID;
}
```

## Example: change an NPC's model

A live stalker changes its model at once, online or offline. An online mutant, a corpse, and an online object with a physics shell
(box, barrel, item on the ground, vehicle) answer `GWP_ERROR_NOT_SUPPORTED`: the plugin remembers the wish and repeats
the call until the object goes offline.

```cpp
#include <gwp/gwp.hpp>

#include <string>
#include <vector>

// A deferred model change: the NPC id and the model path (a copy of the string - the caller's pointer may not survive)
struct PendingVisual
{
    GwpObjectId id;
    std::string visual;
};

struct VisualState
{
    const GwpEngineApi* api = nullptr;
    const GwpPlugin* self = nullptr;
    std::vector<PendingVisual> pending;
};

// Tries to change the model. A live stalker changes at once (GWP_OK; in a frame parallel to rendering - at the end of the frame).
// An online mutant, a corpse, or an online object with a physics shell (NOT_SUPPORTED) goes to the queue until it goes offline
GwpResult RequestVisual(VisualState& state, GwpObjectId npc, const char* visual)
{
    const GwpResult r = state.api->object_set_visual(state.self, npc, visual);
    if (r == GWP_ERROR_NOT_SUPPORTED)
        state.pending.push_back({ npc, visual }); // we will change it when the object is offline
    return r;
}

// Call periodically (for example, from a timer every few seconds): an offline NPC is changed on the server object
void RetryPending(VisualState& state)
{
    for (size_t i = 0; i < state.pending.size();)
    {
        const PendingVisual& item = state.pending[i];
        const GwpResult r = state.api->object_set_visual(state.self, item.id, item.visual.c_str());
        if (r == GWP_ERROR_NOT_SUPPORTED)
        {
            ++i; // still online (mutant, corpse, physics object) - wait
            continue;
        }
        // GWP_OK - the model is written into the server object, the object will come online with it.
        // Another code (NOT_FOUND - the NPC was deleted, no model file) - nothing to wait for. In both cases we remove the entry
        state.pending[i] = state.pending.back();
        state.pending.pop_back();
    }
}
```

## Rules

- `object_in_zone` checks only the point of the object's position. For "does the object touch the zone", use `zone_inside` with
  the object's radius.
- A zone that is not online right now answers `0`, like "outside". If that matters, check the zone with `object_exists`.
- An impulse to a living creature does not add up: do not push it every frame.
- Change the model of a mutant, a corpse, or an object with a physics shell (box, barrel, item on the ground, vehicle)
  while it is offline; a live stalker also changes online. The actor's model will be returned by an outfit with its own model: on putting it on,
  taking it off, and loading.
- `GWP_OK` from `physics_apply_impulse` does not guarantee a push if it was queued until the end of the physics step.
- Push an object with a simple box shell at the root (`bone = NULL`): such a shell has no bones.

## Differences from Lua

- `zone:inside()` on an object that is not a restrictor writes a script error; `zone_inside` / `object_in_zone` silently
  return `0`.
- Lua's `set_visual_name` changes only the client object: the model is lost when the object goes offline and on a save load
  (for a live stalker it rebuilds bones and animations, for the others it changes only the model).
  Lua's `set_visual` and `object_set_visual` on a live online stalker and on the actor change the model completely and write
  the server object. Lua's `set_visual_name` does not check the object class or the presence of the model file;
  the plugin function refuses online mutants, corpses, and online objects with a physics shell (`GWP_ERROR_NOT_SUPPORTED`) and
  nonexistent models
  (`GWP_ERROR_NOT_FOUND`), and it changes an offline object without bringing it online.
- In Lua, pushing is done through `obj:get_physics_shell()` and `apply_force` of the shell or element: this is a force, and only for
  objects with a physics shell. `physics_apply_impulse` gives an impulse, can push a living creature through the
  character controller, and itself postpones the push until the end of the physics step when needed.
