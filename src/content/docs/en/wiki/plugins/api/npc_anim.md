---
title: "Plugin API: NPC animations"
description: "A stalker's script animations: a queue that npc:add_animation(...) fills and the engine plays one after another. The state manager's animations rest on it."
sidebar:
  label: "NPC animations"
  order: 74
importedUpdated: 2026-11-18
---

The group is available since version **0.1**.

A stalker's script animations: a queue that `npc:add_animation(...)` fills and the engine plays one after another. The state manager's animations (`state_mgr_animation.script`: sit down, drink, talk on the radio, and so on) rest on it. Lua learns the end of each animation from the callback `npc:set_callback(callback.script_animation, ...)`; a plugin learns it from the engine event `npc_on_script_animation_end`.

Each function calls the same engine method as the Lua call (`CScriptGameObject::add_animation` and its neighbors), so the engine does the same as for Lua. Before the call, the host checks the thread, the plugin handle, the object class, and the arguments: a wrong call returns an exact error code (see "[General rules](#general-rules)") without the script error `CGameObject : cannot access class member ...!` in the log.

There is no `gwp::Plugin` wrapper for this group: the plugin calls the raw functions through `api()` (see "[Example](#example)").

## General rules

- All functions work only with an **online stalker** (class `AI_STL_S`), like the Lua methods.
- Functions that change the queue (`npc_add_animation`, `npc_add_animation_at`, `npc_clear_animations`) take `const GwpPlugin* self` as the first argument: the plugin handle from `gwp_plugin_init` (`self()` in `gwp::Plugin`). By it the log of a rejected call names the plugin. The rule is common to the whole API, see "[Changing the game and error codes](../conventions/#changing-the-game-and-error-codes)".
- `npc_animation_count` and `npc_has_script_animation_callback` only read and do not take `self`: for an object that is not an online stalker, and from another thread, they return `-1` and `0` (from another thread there is also `! [npc_anim] <function> called outside the main thread, ignored` in the log).
- Main thread only.

Codes of the functions that change the queue, in the order of the checks:

| Return | When |
|---|---|
| `GWP_OK` | the animation was queued / the queue was cleared |
| `GWP_ERROR_NOT_MAIN_THREAD` | the call is not from the main thread; the log has `! [plugin:<addon id>] [npc_anim] <function> called outside the main thread, ignored` |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL` (the log has `! [npc_anim] <function> called without the plugin handle (self), ignored`); the object is online but is not a stalker; `name == NULL`; for `npc_add_animation_at`, `position` or `rotation` is `NULL` or contains `NaN` / infinity |
| `GWP_ERROR_NOT_FOUND` | there is no online object with this id (including `GWP_INVALID_OBJECT_ID`); the NPC's model has no animation `name` |
| `GWP_ERROR_INVALID_STATE` | the call is impossible right now: the level is not loaded; the NPC has a global animation selector set |

A rejected call does not write a script error, unlike Lua. With the `-addon_debug` launch key, the reason for the refusal goes to the log with the plugin name: `~ [plugin:<addon id>] <function>: <reason>`.

## npc_add_animation

```c
GwpResult npc_add_animation(const GwpPlugin* self, GwpObjectId npc, const char* name, int hand_usage,
                            int use_movement_controller);
```

`npc:add_animation(name, hand_usage, use_movement_controller)`: put an animation at the end of the queue.

| Argument | What it means |
|---|---|
| `name` | the animation (motion) name of the NPC's model |
| `hand_usage` | as in Lua; the state manager always passes `true` (`1`) |
| `use_movement_controller` | the animation moves the NPC itself (root motion): `npc:add_animation(anm, true, true)` |

| Return | When |
|---|---|
| `GWP_OK` | the animation was queued |
| `GWP_ERROR_NOT_MAIN_THREAD` | the call is not from the main thread |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL`; the object is online but is not a stalker; `name == NULL` |
| `GWP_ERROR_NOT_FOUND` | there is no online object with this id; the NPC's model has no animation `name` (in this case Lua writes to the log and queues nothing) |
| `GWP_ERROR_INVALID_STATE` | the NPC has a global animation selector set (Lua writes the script error `Cannot add animation ...: global selector is set ...` and queues nothing; the function refuses without it); the level is not loaded |

If the NPC is in a smart cover, the engine, as for Lua, writes the script error `Cannot add animation [<name>]: object [<NPC name>] is in smart_cover!`, but it does queue the animation.

## npc_add_animation_at

```c
GwpResult npc_add_animation_at(const GwpPlugin* self, GwpObjectId npc, const char* name, int hand_usage,
                               const float position[3], const float rotation[3], int local_animation);
```

The second Lua form: `npc:add_animation(name, hand_usage, position, rotation, local_animation)`: the animation starts at the point `position` with the rotation `rotation` (x / y / z angles in degrees; the state manager passes `vector():set(0, rot_y, 0)`), and `local_animation` is as in Lua. The returns are as for `npc_add_animation`; in addition, a `position` or `rotation` that is `NULL` or has `NaN` / infinity gives `GWP_ERROR_INVALID_ARGUMENT`.

## npc_clear_animations and npc_animation_count

```c
GwpResult npc_clear_animations(const GwpPlugin* self, GwpObjectId npc);
int32_t   npc_animation_count(GwpObjectId npc);
```

- `npc_clear_animations` is `npc:clear_animations()`: clear the queue. For the codes, see "[General rules](#general-rules)".
- `npc_animation_count` is `npc:animation_count()`: the queue length; `-1` means the object is not an online stalker (the same number Lua returns, but without a script error).

## npc_has_script_animation_callback

```c
int npc_has_script_animation_callback(GwpObjectId npc);
```

`1` means the stalker currently has a Lua callback `callback.script_animation` set (`npc:set_callback(callback.script_animation, f)`): the end of its script animations is owned by some script's Lua animation object. While this is `1`, a native state machine that shares the NPC with Lua scripts leaves `npc_on_script_animation_end` to that owner. `0` means there is no callback, the object is not an online stalker, or the call is not from the main thread. The function was declared later than the rest of the group; to check for it, use `GWP_API_HAS(api, npc_has_script_animation_callback)`.

## The npc_on_script_animation_end event

```
npc_on_script_animation_end(npc, remaining)
```

| Argument | Type | What it is |
|---|---|---|
| 0 | `OBJECT` | the stalker |
| 1 | `INT` | the queue length after the animation ended |

- It arrives at the end of **each** stalker script animation: in the same place where the engine calls the Lua callback `callback.script_animation`, and **right after** it. Whether the NPC has a Lua callback or not does not matter.
- `remaining` is counted after the Lua callback: if the callback queued the next animation, it is already in `remaining`. `0` means the queue is empty.
- The engine sends the event, with the schema `oI`. It is declared lazily, when first needed (some stalker got a script animation); you can subscribe earlier, right in `on_init`: the bus remembers the name (see "[Events](../events/)"). In the "[Event list](../events_list/)" it is a separate line after the table of built-in ones.
- The event is sent even without subscribers, like other engine events: `event_trace` sees it.
- For one NPC, subscribe with `GWP_SUBSCRIBE_OBJECT` (see "[Subscribing to events of one object](../events/#subscribing-to-events-of-one-object-gwp_subscribe_object)"): the handler will get only its events.

## Why the engine updates animations of invisible NPCs

The animation tracks of a visible stalker are updated during rendering. For an invisible one, the engine updates them itself only when needed (`CStalkerAnimationManager::need_update`): otherwise its animation does not reach the end until the NPC is seen. One such case is an NPC with a Lua callback `callback.script_animation` and a non-empty queue of script animations.

While the `npc_on_script_animation_end` event has **at least one subscriber** (a plugin or Lua, with an object filter or without), the engine updates the tracks of **every** stalker with a non-empty queue in the same way. Without this, a plugin that replaced the Lua callback would not learn about the end of an invisible NPC's animation. The cost is updating the skeletons of such NPCs; `GWP_SUBSCRIBE_OBJECT` narrows event delivery but not this update. Subscribe while the event is needed, and unsubscribe when it is not.

## Differences from Lua

| | Lua | Plugin API |
|---|---|---|
| end of an animation | the `callback.script_animation` callback of each NPC | one event `npc_on_script_animation_end` for all, after the Lua callback |
| whether the animation was added | cannot tell: the method is silent (except for the log) | `GWP_OK`; no such animation gives `GWP_ERROR_NOT_FOUND` |
| global selector | a script error, nothing added | `GWP_ERROR_INVALID_STATE` without a script error |
| not a stalker | the script error `CGameObject : cannot access class member ...!`, `animation_count` is `-1` | `GWP_ERROR_INVALID_ARGUMENT` (the object is not online: `GWP_ERROR_NOT_FOUND`), `-1` |
| who changes the queue | any script, the log does not show who | the functions take `self`: a refusal in the log names the plugin |

## Example

Like `state_mgr_animation.script`: clear the queue, queue an animation, and the next one when the current one ends.

```cpp
class MyPlugin : public gwp::Plugin
{
    GwpObjectId m_npc = GWP_INVALID_OBJECT_ID; // the NPC the plugin controls
    const char* m_next = nullptr;              // the name of the next animation or nullptr

    void play(GwpObjectId npc, const char* first, const char* next)
    {
        m_npc = npc;
        m_next = next;
        // self() is the plugin handle: the first argument of every function that changes the game. By it the log
        // of a rejected call names our plugin, not "some script".
        api()->npc_clear_animations(self(), npc); // self.npc:clear_animations()
        // npc:add_animation(anm, true, false): hand_usage = 1 (the state manager always passes true),
        // without root motion. Unlike Lua, here you can see whether the animation was queued and why not.
        switch (api()->npc_add_animation(self(), npc, first, 1, 0))
        {
        case GWP_OK:
            break;
        case GWP_ERROR_NOT_FOUND:
            // Either the NPC went offline, or its model has no such animation (a typo in the name, a foreign model)
            log().warn("animation {} not queued for {}: no NPC online or no such motion", first, npc);
            m_next = nullptr; // nowhere to queue the next one
            break;
        case GWP_ERROR_INVALID_STATE:
            // The NPC's animations are currently owned by a global selector (for example, a wound): nothing to wait for
            log().warn("animation {} not queued for {}: global animation selector is set", first, npc);
            m_next = nullptr;
            break;
        default:
            // GWP_ERROR_INVALID_ARGUMENT - not a stalker or name == nullptr; GWP_ERROR_NOT_MAIN_THREAD - wrong thread
            m_next = nullptr;
            break;
        }
    }

    GwpResult on_init() override
    {
        if (!GWP_API_HAS(api(), npc_animation_count))
            return GWP_OK;
        // While this subscription exists, the engine updates the animations of all stalkers with a non-empty queue.
        subscribe("npc_on_script_animation_end", [this](const gwp::EventView& e) {
            if (e.object(0) != m_npc || e.integer(1) != 0 || !m_next)
                return; // not our NPC, something is still in the queue, or there is no next animation
            // The queue is empty after the Lua callback (if there was one): queue the next animation
            api()->npc_add_animation(self(), m_npc, m_next, 1, 0);
            m_next = nullptr;
        });
        return GWP_OK;
    }
};
```

## Group functions

| Function | Thread | Description |
|---|---|---|
| `npc_add_animation(self, npc, name, hand_usage, use_movement_controller)` | main | `add_animation(name, hand_usage, use_movement_controller)`; `GWP_ERROR_NOT_FOUND` means no such animation, `GWP_ERROR_INVALID_STATE` means a global selector is set |
| `npc_add_animation_at(self, npc, name, hand_usage, position, rotation, local_animation)` | main | `add_animation(name, hand_usage, position, rotation, local_animation)` |
| `npc_clear_animations(self, npc)` | main | `clear_animations()` |
| `npc_animation_count(npc)` | main | `animation_count()`; `-1` means not an online stalker |
| `npc_has_script_animation_callback(npc)` | main | `1` means the Lua callback `callback.script_animation` is set; `0` means none or not an online stalker |

Event: `npc_on_script_animation_end(npc, remaining)`.

The functions are at the end of `GwpEngineApi`, version 0.1. To check for the group, use `GWP_API_HAS(api, npc_animation_count)`; `npc_has_script_animation_callback` was declared later, so use `GWP_API_HAS(api, npc_has_script_animation_callback)`.
