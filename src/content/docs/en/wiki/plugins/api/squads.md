---
title: "Plugin API: squads and smart terrains"
description: "Changing simulation squads: create a squad, remove it, attach it to a smart terrain, order it to go to a target, teleport it, change its faction; find a smart terrain by name."
sidebar:
  label: "Squads and smart terrains"
  order: 61
importedUpdated: 2026-11-18
---

The group is available since version **0.1**.

Changing simulation squads: create a squad, remove it, attach it to a smart terrain, order it to go to a target, teleport it, change its faction; find a smart terrain by name. To read a squad's fields (commander, members, target, smart terrain), use the group "[Server objects](../alife/)".

The mod's squads are script classes (`sim_squad_scripted`), and the Lua simulation keeps track of them: `SIMBOARD` (`sim_board.script`), `sim_squad.script`, `sim_tables`. If a plugin creates a squad bypassing it (`alife_create` with a squad section), the squad stays without members and outside the tracking. So `alife_create` rejects a squad section, and the functions of this group go through the Lua module `gw_plugin_sim.script` with the same calls as the mod's scripts.

There is no `gwp::Plugin` wrapper for this group: the plugin calls the raw functions through `api()`.

## General rules

- Main thread only; without a game (no ALife), `GWP_ERROR_INVALID_STATE` for the changing functions and "no" for the reading ones.
- A squad id and a smart terrain id are server object ids (the same ones given by `alife_object_squad`, `alife_squad_smart`, and the `squad_on_*` events).
- The engine checks the arguments before calling Lua: the section exists and is a squad, `squad` is a squad, `smart` is a smart terrain, the target is a smart terrain or a squad, the faction is known. A wrong object gives `GWP_ERROR_INVALID_ARGUMENT`; a squad, smart terrain, or target id not in the registry gives `GWP_ERROR_NOT_FOUND`. If the simulation is not created yet (no `SIMBOARD`), `GWP_ERROR_INVALID_STATE`.
- The nesting of this group's Lua calls is limited to 16 (a `squad_on_npc_creation` handler that calls `squad_create` again, ...): deeper gives `GWP_ERROR_INVALID_STATE`.
- An error inside Lua (for example, a nonexistent NPC is given in the squad section) gives `GWP_ERROR_CRASHED` and a log line `! [plugin:<id>] <function>: gw_plugin_sim.<function>: <error text>`. A partially created squad may remain.
- If the module has no Lua function (the script `gw_plugin_sim.script` is deleted or did not load), `GWP_ERROR_NOT_SUPPORTED` and the line `! [plugin:<id>] <function>: no Lua function 'gw_plugin_sim.<function>'`.
- The codes returned by the Lua module are translated by the engine like this: `-2` (no `SIMBOARD` yet) and `-3` (the simulation refused) give `GWP_ERROR_INVALID_STATE`; `-1` (not a squad; for `squad_create` at a point, `alife():create` did not create a squad), `-4` (the smart terrain is not on the board, the target is neither a smart terrain nor a squad), and `-5` (squads have no such faction) give `GWP_ERROR_INVALID_ARGUMENT`; `false` from `squad_remove` and `squad_teleport` also gives `GWP_ERROR_INVALID_ARGUMENT`.
- Inside the `server_object_on_register` / `server_object_on_unregister` handlers and in a binder's `on_save` while a save is being written, the changing functions are rejected (`GWP_ERROR_INVALID_STATE`), like `alife_create`.
- Each successful creation with the `-addon_debug` key writes `~ [plugin:<id>] squad_create: '<section>' id=<id>`.

## squad_create

```c
GwpResult squad_create(const GwpPlugin* self, const char* section, GwpObjectId smart,
    const float position[3], uint32_t level_vertex, uint32_t game_vertex, GwpObjectId* out_id);
```

Creates a squad of the section `section` (an ltx section of class `ON_OFF_S` from `configs\misc\squad_descr\*.ltx`, for example `stalker_sim_squad_novice`) together with its members and writes its id into `out_id` (can be `NULL`).

- **On a smart terrain** (`smart` is the id of a smart terrain): `SIMBOARD:create_squad(smart, section)`. The squad appears at the smart terrain's point (the center or a point from the Lua provider `smart_terrain.get_spawn_point`, see "[Squad spawn points](../../../addons/lua_api/#squad-spawn-points)") and belongs to it at once. `position` and the vertices are not used. The smart terrain must be on the simulation board: a disabled smart terrain (`disabled`) or a smart terrain of an unlinked level gives `GWP_ERROR_INVALID_ARGUMENT`.
- **At a point** (`smart = GWP_INVALID_OBJECT_ID`): the squad and members appear at `position` and are not attached to any smart terrain (then use `squad_assign_smart` or `squad_set_target`). The vertices are as in `alife_create`: `GWP_INVALID_LEVEL_VERTEX` / `GWP_INVALID_GAME_VERTEX` means "take by position on the current level"; for another level, pass the game vertex.

In both cases each member gets a group and relations (`setup_squad_and_group`), `squad_on_npc_creation(squad, npc, smart)` is sent (at a point, the `smart` argument is `nil`), and the squad is entered into `sim_tables.registered_squads` of its faction.

Errors: `GWP_ERROR_NOT_FOUND` means there is no such section or no smart terrain with id `smart`; `GWP_ERROR_INVALID_ARGUMENT` means the section is not a squad, `smart` is not a smart terrain or not on the board, there is no `position` at a point, or the vertices cannot be found; `GWP_ERROR_INVALID_STATE` means there is no game or fewer than 256 free ids (each member also has equipment, and running out of ids stops the game). In the last case the log gets `! [plugin:<id>] squad_create: '<section>' refused, fewer than 256 free object ids`.

The squad does not come online at once, but when ALife switches it on (near the actor, on the nearest pass). To learn that the members are online, use a binder (`binder_register`) or the `npc_on_net_spawn` event.

## squad_remove

```c
GwpResult squad_remove(const GwpPlugin* self, GwpObjectId squad);
```

Removes a whole squad: `sim_squad.remove_squad` takes it out of the simulation tracking (`registered_squads`, the offline battle tables), hides it, and deletes it together with all its members. `server_object_on_unregister` arrives for each deleted object; online members are deleted through network events, on the next frame. `alife_release` is rejected for a squad exactly because it does not do this tracking.

## squad_assign_smart and squad_set_target

```c
GwpResult squad_assign_smart(const GwpPlugin* self, GwpObjectId squad, GwpObjectId smart);
GwpResult squad_set_target(const GwpPlugin* self, GwpObjectId squad, GwpObjectId target);
```

**`squad_assign_smart`** is `SIMBOARD:assign_squad_to_smart`: the squad belongs to the smart terrain and is counted in its population (`population`). `smart = GWP_INVALID_OBJECT_ID` detaches it. This is not an order to go: where the squad goes is decided by the simulation. A smart terrain that is not on the simulation board (disabled, an unlinked level) gives `GWP_ERROR_INVALID_ARGUMENT` (Lua would silently postpone the attachment).

**`squad_set_target`** is the order that the PDA gives (`pda_pda_flagger`): `sim_squad.set_target` and at once `sim_squad.squad_on_update`. The target is a smart terrain (go to it) or a squad (pursue it). The squad stops following its leader, its target is remembered in `registered_squads`, and a smart terrain target gets `on_reach_target`. The simulation may refuse, then `GWP_ERROR_INVALID_STATE`: the squad's section is in `sim_tables.ignore` (story squads, traders) or it is a leader squad. These conditions are checked before the order: `sim_squad.set_target` silently does nothing in these cases. To read the target afterwards, use `alife_squad_assigned_target`.

## squad_teleport

```c
GwpResult squad_teleport(const GwpPlugin* self, GwpObjectId squad, uint32_t game_vertex,
    uint32_t level_vertex, const float position[3]);
```

`TeleportSquad` from `_g.script`: the squad and all its members go to a game graph vertex of any level. Online members first go offline and come back through the usual switching if there is room near the actor. The vertices and position are as in `alife_teleport`: `level_vertex = GWP_INVALID_LEVEL_VERTEX` and `position = NULL` take the AI vertex and the point of the game vertex itself.

## Squad faction and smart terrain lookup

```c
uint32_t    squad_community(GwpObjectId squad, char* out, uint32_t cap);
GwpResult   squad_set_community(const GwpPlugin* self, GwpObjectId squad, const char* community);
GwpObjectId smart_find(const char* name);
```

- `squad_community` is `squad:get_squad_community()`: the squad's faction by its `player_id` (`"stalker"`, `"bandit"`, for any monster squad `"monster"`, ...). The full length without the zero, `out` can be `NULL`; `0` and an empty string mean not a squad or the `player_id` has no faction. The value is read in place, without a Lua call: the same `squad_community_by_behaviour[squad.player_id]` that the method returns, anew on each call (it is changed by `squad_set_community`), so the function can be called in counters over all squads. For a `player_id` without a faction, the log gets, as before, the method's line `squad community is 'nil' for player_id [...]`.
- `squad_set_community` is `squad:set_squad_community(community)`: the squad and each member (both online and offline) move to the faction. `GWP_ERROR_INVALID_ARGUMENT`: the faction is not in the engine's list (on an unknown name Lua stops the game) or among the squads' (`squad_community_by_behaviour`), or it is a monster squad (monster members have no character faction).
- `smart_find` is a smart terrain by name (`SIMBOARD.smarts_by_names[name]`, the name is `se_smart:name()`, for example `"esc_smart_terrain_2_12"`). `GWP_INVALID_OBJECT_ID` means there is no such one.

## Differences from Lua

| | Lua | Plugin API |
|---|---|---|
| a squad at a point | manual code (`alife():create` + `create_npc` + tracking), as in `ui_debug_main` | `squad_create(..., GWP_INVALID_OBJECT_ID, pos, ...)` does the tracking too |
| running out of ids | checked by the caller (`has_enough_ids(50)` in `sim_squad.create_squad`) | `GWP_ERROR_INVALID_STATE` at < 256 free ids |
| remove a squad | `sim_squad.remove_squad(squad)`; `SIMBOARD:remove_squad` only detaches from the smart terrain | `squad_remove` = `sim_squad.remove_squad` |
| an order is refused | silently | `GWP_ERROR_INVALID_STATE` |
| arguments | objects (`se_obj`) | ids |

## Example

A "reinforcements" plugin: when the smart terrain it watches loses its defenders, a new squad of the faction is sent to it, from a neighboring smart terrain if it is free, otherwise at a point nearby.

```cpp
#include <gwp/gwp.hpp>

class Reinforcements : public gwp::Plugin
{
    GwpObjectId m_home = GWP_INVALID_OBJECT_ID;   // the smart terrain we defend
    GwpObjectId m_staging = GWP_INVALID_OBJECT_ID; // the smart terrain where the reinforcements gather

    GwpResult on_init() override
    {
        // Smart terrains are looked up by name after the game starts: SIMBOARD is filled when smart terrains register
        subscribe("alife_on_after_load", [this](const gwp::EventView&) { resolve(); });
        // Our own event: Lua or another plugin sends it when defenders run low
        subscribe("reinforcements_needed", [this](const gwp::EventView&) { send(); });
        return GWP_OK;
    }

    void resolve()
    {
        m_home = api()->smart_find("esc_smart_terrain_5_7");
        m_staging = api()->smart_find("esc_smart_terrain_6_8");
    }

    void send()
    {
        const GwpEngineApi* a = api();
        if (m_home == GWP_INVALID_OBJECT_ID || m_staging == GWP_INVALID_OBJECT_ID)
            return;

        // The squad appears at the gathering smart terrain: the point and vertices are taken by the smart terrain itself, no position needed
        GwpObjectId squad = GWP_INVALID_OBJECT_ID;
        const GwpResult created = a->squad_create(self(), "stalker_sim_squad_novice", m_staging,
            nullptr, GWP_INVALID_LEVEL_VERTEX, GWP_INVALID_GAME_VERTEX, &squad);
        if (created != GWP_OK)
        {
            // INVALID_STATE - ids are running out or there is no game; CRASHED - an error in Lua (details in the log)
            log().warn("reinforcements: squad_create failed: {}", created);
            return;
        }

        // An order to go to the defended smart terrain - the same one the player gives from the PDA
        if (a->squad_set_target(self(), squad, m_home) == GWP_ERROR_INVALID_STATE)
            log().warn("reinforcements: the simulation refused the order for squad {}", squad);
    }
};

GWP_DEFINE_PLUGIN(Reinforcements)
```

## Group functions

| Function | Thread | Description |
|---|---|---|
| `squad_create(self, section, smart, pos, lv, gv, out_id)` | main | create a squad with members on a smart terrain or at a point |
| `squad_remove(self, squad)` | main | remove a squad with its members and simulation tracking |
| `squad_assign_smart(self, squad, smart)` | main | attach to a smart terrain (`GWP_INVALID_OBJECT_ID` means detach) |
| `squad_set_target(self, squad, target)` | main | an order to go to a smart terrain or pursue a squad |
| `squad_teleport(self, squad, gv, lv, pos)` | main | teleport a squad with its members to a vertex of any level |
| `squad_community(squad, out, cap)` | main | the squad's faction |
| `squad_set_community(self, squad, community)` | main | change the faction of the squad and its members |
| `smart_find(name)` | main | a smart terrain by name; `GWP_INVALID_OBJECT_ID` means none |

The functions are at the end of `GwpEngineApi`, version 0.1. To check for the group, use `GWP_API_HAS(api, smart_find)`.
