---
title: "Plugin API: info portions"
description: "An info portion is a named flag that the game remembers about a character: \"met the trader\", \"quest completed\", \"saw an anomaly\". Half of the mod's logic rests on them."
sidebar:
  label: "Info portions"
  order: 53
importedUpdated: 2026-11-18
---

The group is available since version **0.1**.

An info portion is a named flag that the game remembers about a character: "met the trader", "quest completed", "saw an anomaly". Half of the mod's logic rests on them: conditions in `condlist`, dialog branches, quest handout. In Lua these are `has_info`, `give_info_portion`, `disable_info_portion`, and the `has_alife_info` wrapper.

## Reading

```c
int      info_has(GwpObjectId owner, const char* info);
uint64_t info_time(GwpObjectId owner, const char* info);
```

You can read from **any** character: both one who is nearby right now and an NPC at the other end of the map. Info portions are stored in the ALife registry, not in the online object. This matches the Lua call `alife():has_info(id, name)`, not `obj:has_info(name)`.

`info_time` returns the game time of receipt in milliseconds (the same clock as `game_time_ms()`), or 0 if the character does not have the portion.

This is **absolute** time on the game calendar, not "how long ago": the number itself is huge and means nothing. The difference from the current time is useful:

```c
const uint64_t given = api->info_time(actor, "my_addon_visited");
const uint64_t now = api->game_time_ms();
const double hours_ago = now > given ? (now - given) / (3600.0 * 1000.0) : 0.0;
```

The actor's info portions are the most common case; the actor id is given by `actor_id()`.

Without ALife (main menu), for `GWP_INVALID_OBJECT_ID`, an empty name (`info_has`, `info_time`), and when called not from the main thread, the read functions return `0` / `NULL`; from another thread the log gets `! [info] <function> called outside the main thread, ignored`.

## Giving and removing

```c
GwpResult info_give(const GwpPlugin* self, GwpObjectId owner, const char* info);
GwpResult info_disable(const GwpPlugin* self, GwpObjectId owner, const char* info);
```

Giving and removing require an **online character**. The reason: an info portion is not just a flag; it has a description in the configs and script actions that the engine runs at the moment of giving. For an offline character there is no one to run them for, so the functions return `GWP_ERROR_NOT_FOUND`.

| Return | When |
|---|---|
| `GWP_OK` | the portion was given or removed |
| `GWP_ERROR_NOT_FOUND` | there is no online object with this id (the character is offline, deleted) |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL` (`! [info] info_give called without the plugin handle (self), ignored`), the portion name is `NULL` or empty; the online object is not a character, that is, not an inventory owner (an item, a physics object; a mutant in this engine is an inventory owner and gets the portion) |
| `GWP_ERROR_INVALID_STATE` | there is no level (main menu, loading) |
| `GWP_ERROR_NOT_MAIN_THREAD` | the call is not from the main thread (`! [plugin:<addon id>] [info] info_give called outside the main thread, ignored`) |

With the `-addon_debug` key, a refusal because of the object is written to the log with the plugin id: `~ [plugin:<id>] info_give: ...` (for removal, `info_disable`). The order of checks and the general code rules are in "[Changing the game and error codes](../conventions/#changing-the-game-and-error-codes)".

Giving goes by the same path as in Lua: a network message and loading the portion's description. So subscribers of the Lua event `actor_on_info_callback` will see a give from a plugin the same way as a give from a script.

Giving a portion that is already there changes nothing.

## Iteration

```c
uint32_t    info_count(GwpObjectId owner);
const char* info_at(GwpObjectId owner, uint32_t index);
```

Iteration is in the order of receipt. `info_at` returns `NULL` if the index is outside the list.

The string lives until the character gets or loses a portion: copy it if you need it longer.

## Your own info portions

A plugin can create its own names; like event names and console variable names, they should start with the addon id (`my_addon_visited_base`). Then they will not collide with the mod's portions and other addons'.

Your own portion **does not have to** be described in the configs: the engine will give it and remember it. A description is needed only where the portion must run script actions.

## Cost

Checking a portion is a map lookup by owner id and a **linear pass** over its list of portions (the list is not sorted). For an actor in a long game, there are hundreds of entries.

For a one-off check this is unnoticeable. If you check in a loop over NPCs or every frame, cache the result per frame.

## Differences from Lua

| | Lua | Plugin API |
|---|---|---|
| reading from a distant NPC | `alife():has_info(id, name)` | `info_has(id, name)` works the same way for offline |
| reading from the actor | `has_alife_info(name)` (a wrapper over `db.actor:has_info`) | `info_has(actor_id(), name)` |
| giving | `obj:give_info_portion(name)` needs an online object | the same, `GWP_ERROR_NOT_FOUND` for offline |
| time of receipt | `obj:get_info_time(name)` returns `CTime` | `info_time` returns milliseconds of game time |
| iteration | `alife():iterate_info(id, functor)` | `info_count` + `info_at` |

## Example

```cpp
#include <gwp/gwp.hpp>

class QuestPlugin : public gwp::Plugin
{
    // A name with the addon prefix: will not collide with the mod's portions.
    static constexpr const char* kVisited = "my_addon_visited";

    GwpResult on_init() override
    {
        subscribe("actor_on_spawn", [this](const gwp::EventView&) { on_actor(); });

        // An NPC's info portions are read even without its presence on the level.
        subscribe("npc_on_death_callback", [this](const gwp::EventView& e) {
            const GwpObjectId victim = e.object(0);
            if (api()->info_has(victim, "my_addon_marked"))
                log().info("убит отмеченный НПС");
        });
        return GWP_OK;
    }

    void on_actor()
    {
        const GwpObjectId actor = api()->actor_id();
        if (actor == GWP_INVALID_OBJECT_ID)
            return;

        if (api()->info_has(actor, kVisited))
        {
            // The difference from the current time, not the value itself: info_time is absolute game time.
            const uint64_t given = api()->info_time(actor, kVisited);
            const uint64_t now = api()->game_time_ms();
            log().info("актор был здесь {:.1f} игровых часов назад",
                now > given ? (now - given) / (3600.0 * 1000.0) : 0.0);
            return;
        }

        // Giving requires an online character; the actor is on the level, so it is possible.
        if (api()->info_give(self(), actor, kVisited) != GWP_OK)
            log().warn("не удалось выдать '{}'", kVisited);
    }
};

GWP_DEFINE_PLUGIN(QuestPlugin)
```

A ready sample addon is `GlobalWar/addons/examples/gw_sample_world`.

## Group functions

| Function | Thread | Description |
|---|---|---|
| `info_has(owner, info)` | main | whether the portion exists; works for an offline character too |
| `info_give(self, owner, info)` | main | give a portion; an online character is needed |
| `info_disable(self, owner, info)` | main | remove a portion; an online character is needed |
| `info_time(owner, info)` | main | the game time of receipt in ms; 0 means no portion |
| `info_count(owner)` | main | how many portions the character has |
| `info_at(owner, index)` | main | a portion name by index |

The functions are at the end of `GwpEngineApi`, version 0.1. To check for the group, use `GWP_API_HAS(api, info_at)`.
