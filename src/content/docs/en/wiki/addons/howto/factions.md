---
title: "How to: factions"
description: "What the Faction Editor does with factions, what an addon does, and why a new faction from an addon is the hardest case."
sidebar:
  label: "Factions"
  order: 106
importedUpdated: 2026-11-09
---

## What can the Faction Editor do without an addon?

The editor (main menu → "Faction Editor") edits base game factions and its own 10 slots, `faction_1` … `faction_10`. It has the buttons "Create Faction", "Copy Faction", and "Delete Faction". Deleting a base game faction means turning it off; its data stays.

| Tab | What it edits |
|---|---|
| General | NPC names, colors, default tactics, neutrality with mutants, respawn |
| Common | settings for all: events without the player, Azazel mode, resilience |
| Equipment | weapons and protection by rank |
| Visuals | NPC models |
| Bases | map points, the faction leader |
| Relations | relations between factions |
| Events | what happens after the leader's death |

- The editor does not create more than 10 factions of your own ("Cannot create more than 10 factions"): the slots are declared in advance in the game data.
- The editor writes its own files: `faction_editor_config.ltx`, `creatures\game_relations_custom.ltx`, `misc\armament\custom\<группировка>.ltx`, and others. Addon patches do not get into files the game writes, so you cannot fill a slot with an addon — these are the player's settings.

More: "[Why does a patch not apply to axr_options.ltx or the Faction Editor configs?](../configs_strings/#why-does-a-patch-not-apply-to-axr_optionsltx-or-the-faction-editor-configs)".

## How do I change relations between factions?

Default relations are the files `configs\creatures\relations\<группировка>.ltx`: a `[<группировка>]` section with lines `<к кому> = <значение>`. Edit them with DLTX patches, one patch for each side.

```ini
; gamedata\configs\creatures\relations\mod_stalker_my_peace.ltx
; patch of relations\stalker.ltx: how stalkers treat bandits
![stalker]
bandit = 0          ; neutral (-4000 in the base game)
```

```ini
; gamedata\configs\creatures\relations\mod_bandit_my_peace.ltx
; the other side: how bandits treat stalkers
![bandit]
stalker = 0
```

- Thresholds (`game_relations.script`): `>= 1000` — friends, `<= -1000` — enemies, in between — neutral. No line means 0.
- A player in a faction (`actor_stalker`) takes the values of their faction (`stalker`) by itself: `actor_*` lines are not needed.
- To check, use the console command `dump_faction_relations`.

More: [DLTX: syntax](../../patches/#syntax); the sample is `GlobalWar\addons\tests\test_globals_data` (it replaces `relations\ecolog.ltx` entirely; a patch is better).

## Why does a relations edit not take effect in the game?

The `relations\` files are only defaults. On every load and session start, `game_relations.script` applies on top of them:

1. `creatures\game_relations_custom.ltx` — relations the player set on the editor's "Relations" tab;
2. relations changed in this session (kills, events, scripts) — they are stored in the save (`drx_df_<a>_<b>_relations`).

- A pair that the player edited in the editor, or that changed in the session, is not seen by the patch. A new game without editor edits is a clean test.

More: `scripts\game_relations.script` (`on_game_load_callback`).

## How do I change relations from Lua during the game?

`game_relations.change_relation_with_save(a, b, значение)` sets the relation in both directions, together with `actor_a` / `actor_b`, and saves it into the save.

```lua
-- gamedata\scripts\my_peace_main.script
-- a truce between stalkers and bandits after the addon's own event
local function make_peace()
  game_relations.change_relation_with_save("stalker", "bandit", 0)
end

-- check: true if the factions are enemies now (<= -1000)
local function still_enemies()
  return game_relations.is_factions_enemies("stalker", "bandit")
end
```

- Without `_with_save` (`set_factions_community_num`), the value returns to the default after a save is loaded.
- An NPC's personal relation to the player is not this: use `game_relations.set_npcs_relation` and others in the same script.

More: `scripts\game_relations.script`.

## Can I add a new faction with an addon?

Technically yes: the engine does not limit the number of factions. But it takes dozens of files and edits, and such an addon puts saves at risk. If the editor's 10 slots are enough, use a slot.

What a new faction `my_fac` needs (modeled on the `faction_1` slot):

| What | Where |
|---|---|
| name and team number, at the **end** of the list | `communities` in `[game_relations]` (`creatures\game_relations.ltx`) |
| a sympathy line for each new entry | `[communities_sympathy]` in the same place — without it, an `R_ASSERT3` crash on load |
| relations in both directions | `relations\my_fac.ltx` and `my_fac` lines in other factions' files |
| profiles, characters, spawn sections | `gameplay\character_desc_general_<гр.>.xml`, `npc_profile.xml`, `creatures\spawn_sections\` |
| squads, equipment, simulation | `misc\squad_descr\`, `misc\armament\`, `misc\simulations\`, and others |
| map spots | `ui\map_spots*.xml` (regular and `_16`) — without the node, a `map_location.cpp` crash |
| lists in Lua | `sim_tables.script` (`factions`, `squad_icons` ...), `_g.script`, `ui_pda_factions_tab.script`, and others |
| strings | name, description, news |

```ini
; gamedata\configs\creatures\mod_game_relations_my_fac.ltx
; patch of game_relations.ltx (part of the system.ltx tree)
![game_relations]
; only at the end: the save stores the faction's position in the list
>communities = my_fac, 86, actor_my_fac, 87

![communities_sympathy]
; a line is required for every communities entry
my_fac       = 0.0
actor_my_fac = 0.0
```

```ini
; gamedata\configs\creatures\relations\my_fac.ltx - a new file
; how my_fac treats others; no line means 0 (neutral)
[my_fac]
my_fac  =  4000
bandit  = -4000
stalker =  1000
```

- Why it is risky: the save stores the faction's **index** — its position in `communities`. If you turn the addon off or change the order of two such addons, the indexes shift, and when the list shrinks, loading crashes (`ini_id_loader.h`).
- Two addons with the same team number break each other: the number must be unique (next question).
- A new faction touches about 19 config files per faction and 20 shared ones.

More: [Saves](../../saves/), [How do I add my own NPC](../npc_dialogs/#how-do-i-make-my-own-unique-npc).

## What team number do I give a new faction?

`team` is the second number of the pair in `communities`. A monster does not see or attack an entity of its own team, so the number is unique among all human factions and monster species (`[monster_communities]`).

| Numbers | Who |
|---|---|
| 0..63 | base game factions |
| 64..83 | slots `faction_1..10`, `actor_faction_1..10` |
| 84..85 | `gw_butcher`, `actor_gw_butcher` (a base game faction) |
| 86..105 | free: new factions |
| 106..127 | monster species |
| 128..254 | free, only with an engine after 2026-11-08 |
| 255 | "no team" (`actor`, `human` for monsters) |

- A faction takes two numbers: `my_fac` and `actor_my_fac`.
- Do not change the number of an already released faction: the save stores the team of live NPCs and does not recalculate it on load.

## How do I change a faction's equipment or squads?

Equipment is a patch of `configs\misc\armament\<группировка>.ltx`, and squads are a patch of `misc\squad_descr\<группировка>_squads.ltx`. The editor's edits take priority:

- equipment: if the player saved it in the editor, the game reads `misc\armament\custom\<группировка>.ltx` instead of the base file — a patch of the base file has no effect;
- squads: from `misc\squad_descr\custom\<группировка>.ltx`, the editor overrides the number of NPCs in a squad (`npc_in_squad`); the other keys of the patch work.

More: "[How do I give weapons to NPCs of a faction?](../items_npc/#how-do-i-give-a-weapon-to-the-npcs-of-a-faction)".

## How do I add my own tab to the Faction Editor?

Call `addons.register_faction_editor_tab{ id, caption, build, refresh, save, discard }` in `on_load` of the addon's module: the editor places the button itself and calls your functions. The addon stores the tab's data.

- To make the data follow factions on "Copy" / "Delete" / "Reset", add the callbacks `on_faction_copied`, `on_faction_deleted`, and others.

More: "[How do I add a tab to the Faction Editor?](../ui_windows/#how-do-i-add-a-tab-to-the-faction-editor)" (a full example); the sample is `GlobalWar\addons\tests\test_fe_tab`.
