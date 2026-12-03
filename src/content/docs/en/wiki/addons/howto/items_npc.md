---
title: "How to: items, weapons, NPCs, and traders"
description: "Short answers for addons that add or change items and equipment. Everything is done with DLTX patches: base game files are not copied."
sidebar:
  label: "Items, weapons, NPCs, and traders"
  order: 80
importedUpdated: 2026-11-15
---

## How do I add a new weapon?

Declare a new section with a DLTX patch and inherit it from a similar base game weapon. Give it only the keys that differ. In the base game configs, `wpn_ak74` is an alias, and the real section is `wpn_ak74_n` (`configs\weapons\AR\w_ak74_n.ltx`).

```
my_ak\
  addon.ltx
      [addon]: id, version, type
  gamedata\
    configs\mod_system_my_ak.ltx
        the new weapon section (a patch of the system.ltx tree)
    configs\text\rus\st_my_ak.xml
        strings; the same ids go in text\eng\st_my_ak.xml
    meshes\dynamics\weapons\my_ak\my_ak_world.ogf
    meshes\dynamics\weapons\my_ak\my_ak_hud.ogf
        your own models (optional: you can use base game models)
    textures\ui\ui_icon_equipment\weapons\my_ak.dds
        an icon (optional, see the question about icons)
```

```ini
; gamedata\configs\mod_system_my_ak.ltx
; A new weapon: everything (ammo, upgrades, sounds, ballistics)
; is inherited from the base game's AK-74.
[my_ak]:wpn_ak74_n
; the base game has wpn_ak74_n here: without the replacement, scope scripts will take
; my_ak for a variant of the AK-74 and return the base game AK when the scope is removed
parent_section = my_ak
inv_name       = st_my_ak                  ; string ids, not text
inv_name_short = st_my_ak
description    = st_my_ak_descr
cost           = 40000
rpm            = 750
; the world model, path from meshes\
visual         = dynamics\weapons\my_ak\my_ak_world.ogf
hud            = my_ak_hud                 ; your own HUD section (below)
; the icon, path from textures\ui\ without .dds
inv_icon       = ui_icon_equipment\weapons\my_ak

; HUD: inherit the AK-74's HUD (hand positions, animations), change only the model
[my_ak_hud]:wpn_ak74_n_hud
item_visual    = dynamics\weapons\my_ak\my_ak_hud.ogf
```

```xml
<?xml version="1.0" encoding="utf-8"?>
<!-- gamedata\configs\text\rus\st_my_ak.xml - the addon's strings (UTF-8) -->
<!-- in text\eng\ - the same file with English text -->
<string_table>
	<string id="st_my_ak"><text>АК аддона</text></string>
	<string id="st_my_ak_descr"><text>Описание АК аддона.</text></string>
</string_table>
```

- To check, use `g_spawn_to_inventory my_ak` in the console (non-MASTER_GOLD builds); in the log, look for `* [addon:my_ak] ...mod_system_my_ak.ltx patches ...system.ltx`.
- For the weapon to appear in the game, add it to traders and NPCs (questions below).
- If a player turns the addon off, the addon's items disappear when the save loads, and the game does not crash ([Saves](../../saves/#objects-of-a-disabled-addon)).

More: [DLTX: syntax](../../patches/#syntax); for models and textures, see [Models and textures](../models_textures/).

## How do I change a weapon's stats without copying the file?

To edit an existing section, use `![секция]` and only the needed keys; everything else stays as in the base game.

```ini
; gamedata\configs\mod_system_my_balance.ltx
; "!" - an edit; without "!" the section would be replaced entirely
![wpn_ak74_n]
cost          = 15000         ; set or replace a key
ammo_mag_size = 45
>ammo_class   = ammo_9x39_ap  ; append an item to the end of the list
```

- Edit the real section, not the alias: `![wpn_ak74]` will change only the alias `[wpn_ak74]:wpn_ak74_n` itself.
- To see who else edits the same keys and who won, use the console command `dltx_conflicts`.

More: [Recipe 2. Editing a weapon with DLTX](../../recipes/#recipe-2-editing-a-weapon-through-dltx).

## How do I delete a key, section, or list item?

In a DLTX patch: a key is `!ключ` inside `![секция]`, a list item is `<ключ = элемент`, and a section is `!![секция]`.

- Deleting base game sections is dangerous: traders, NPCs, and saves may refer to them. Editing keys is usually enough.

More: "[What can DLTX do?](../configs_strings/#what-can-dltx-do)", [DLTX: syntax](../../patches/#syntax).

## How do I add a new outfit?

The same as a weapon: a new section from a similar base game outfit (`configs\misc\outfit\*.ltx`).

```ini
; gamedata\configs\mod_system_my_suit.ltx
[my_suit]:stalker_outfit
inv_name     = st_my_suit
description  = st_my_suit_descr
; textures\ui\ui_icon_equipment\outfit\my_suit.dds
inv_icon     = ui_icon_equipment\outfit\my_suit
visual       = dynamics\outfit\my_suit                    ; the model on the ground
; the player model in the outfit
actor_visual = actors\my_suit\my_suit_actor.ogf
cost         = 12000
```

- Protection, weight, and icon size (`inv_grid_width` / `inv_grid_height`) are inherited; change only what you need.

More: [DLTX: syntax](../../patches/#syntax).

## How do I make an item icon?

In this build, each item has its own icon texture: the `inv_icon` key is a path from `textures\ui\` without `.dds`. The size in cells is `inv_grid_width` / `inv_grid_height`, and the picture is stretched to them. `inv_grid_x` / `inv_grid_y` are not needed for an inventory icon.

```ini
![my_ak]
; gamedata\textures\ui\ui_icon_equipment\weapons\my_ak.dds
inv_icon             = ui_icon_equipment\weapons\my_ak
inv_grid_width       = 5                                 ; width in cells
inv_grid_height      = 2
; for a base game weapon: the icon is drawn from the 3D model
use_dynamic_inv_icon = true
```

- An icon can be rendered from the 3D model of another section: `inv_icon_model = <секция или модель>` — for example, a kit that places furniture shows the furniture itself in the inventory, and `inv_icon` stays as a fallback (while the snapshot is not ready and on an old engine). More: [An icon from another section's model](../../../features/dynamic_inventory_icons/#icon-from-another-sections-model-inv_icon_model).
- A base game item's icon is changed by replacing its `.dds` at the same path (see [Models and textures](../models_textures/)).

More: [File replacement and conflicts](../../files/#replacing-a-base-game-file).

## How do I add an item to a trader?

With one patch — to all traders of the needed role at once. `configs\misc\trade\supplies_addons.ltx` declares empty sections by role; each trader's assortment inherits them (the section from `buy_supplies` of its `trade_<...>.ltx` file). The lines are `предмет = количество, вероятность`. Prices are in the profiles `misc\trade\profiles\`, where empty `*_modded` sections exist for addons.

```ini
; gamedata\configs\misc\trade\mod_supplies_addons_my_ak.ltx
; patch of supplies_addons.ltx (placed next to it)
![supplies_addons_weapons]
my_ak            = 1, 0.5     ; 1 piece with a 50% chance when the trader restocks
![supplies_addons_ammo]
ammo_my_ak       = 5, 1
```

```ini
; gamedata\configs\misc\trade\profiles\modded\mod_weapons_modded_my_ak.ltx
; prices for all traders: weapons_modded.ltx is included in the profiles
; of every trade_*.ltx, and the patch applies to the whole tree
![sell_weapons_modded]
my_ak = 1.4, 1.5              ; same as base game weapons
![buy_weapons_modded]
my_ak = 0.2, 0.2
```

| Section | Traders |
|---|---|
| `supplies_addons_all` | everyone with an assortment (66 files) |
| `supplies_addons_weapons` | weapons and attachments (44) |
| `supplies_addons_ammo` | ammo and grenades: weapon traders and ammo sellers (49) |
| `supplies_addons_outfits` | outfits and helmets (50) |
| `supplies_addons_medic` | medics and traders with a large first-aid stock (15) |
| `supplies_addons_food` | bartenders and food sellers (16) |
| `supplies_addons_artefacts` | scientists, artefacts (3) |
| `supplies_addons_tech` | repair: mechanics and sellers of oils, glue, patches, repair kits (44) |

- Who belongs to each role is in the comments of `supplies_addons.ltx`. To see who will get an addon's item, run `python utils\check_trade_supplies.py --addon <папка аддона>` from the `GlobalWar` folder.
- A trader's own line takes priority over a role line: if the trader already sells the item, its quantity and probability stay.
- A trader restocks on the first update, and again only when `buy_supplies` chose a different section. Check in a new game: a trader who already restocked in an old save will not get the new lines.
- An item for a single trader is a patch of their file (the `trade` key in the NPC's logic; without it, by role or faction, for example `trade_stalker.ltx`): `mod_trade_stalker_my_ak.ltx` with `![supplies_generic]`. The section is declared in each file separately, and the patch applies only to traders with that file. Some traders have several sections (Sakharov also has `supplies_for_ecolog`) — look at `buy_supplies`.
- For outfits, ammo, and so on, use your own price files in `profiles\modded\` (`outfits_modded.ltx`, `ammo_modded.ltx` ...).
- Except for artefacts: `profiles\modded\artefacts_modded.ltx` and `artefacts_stalker_modded.ltx` are not connected, and a patch to them has no effect. Patch artefact prices in `profiles\artefacts.ltx` and `artefacts_rest_stalkers.ltx`, see "[How do I sell an artefact to scientists?](../artefacts_anomalies/#how-do-i-sell-an-artefact-to-scientists)".
- The sample is `GlobalWar\addons\tests\test_trade_supplies`.

More: [Patch file name and location](../../patches/#patch-file-name-and-location).

## How do I give a weapon to the NPCs of a faction?

When NPCs spawn, `gm_armament.script` gives them weapons from the file `configs\misc\armament\<группировка>.ltx` (`stalker`, `dolg`, `killer`, `army` ...). Each section is an equipment variant for a rank; one is chosen at random from those that fit the rank. Add your own section:

```ini
; gamedata\configs\misc\armament\mod_stalker_my_ak.ltx
; patch of misc\armament\stalker.ltx
[my_ak_professional]          ; a new section: any name, better with the addon id
; required: novice, trainee, experienced, professional, veteran, expert,
; master, legend; leader - for NPCs whose section has "_leader"
rank     = professional
; weapons and chances; the sum in each random_N is exactly 100
random_0 = my_ak, 70, wpn_ak74_n, 30
medkit   = 1, 0.5             ; other items: quantity, probability (0..1)
```

- Do not append `>random_0` to base game sections: the sum of chances will stop being 100, and `gm_armament` will raise an error.
- If the player saved the faction's armament in the Faction Editor, the game reads `misc\armament\custom\<группировка>.ltx` instead of the base file — a patch of the base file then has no effect.
- A pack of ammo for the weapon is given automatically (the first type from `ammo_class`).

More: [DLTX: syntax](../../patches/#syntax).

## How do I add an item to the new game starting kit?

The choice of a kit at the start of a new game is `configs\plugins\new_game_loadouts.ltx`. A line is `предмет = в_списке_выбора, количество, очки`: `false` — straight into the inventory, `true` — into the pick list for points.

```ini
; gamedata\configs\plugins\mod_new_game_loadouts_my_ak.ltx
; a section for addons: the kits of all factions inherit it
![custom]
my_ak = true, 1, 1500         ; in the pick list for everyone, 1 piece for 1500 points

![stalker_loadout]            ; only the start as a free stalker
my_ak = false, 1, 0           ; straight into the inventory, free
```

- Ammo for the chosen weapon (1–2 packs) is added automatically.

More: [DLTX: syntax](../../patches/#syntax).

## How do I add my own NPC (profile, character, dialog)?

Put your own XML in the addon's `gamedata\configs\gameplay\` and append them to the `system.ltx` lists with a patch. This data is re-read on every content build, so new ids work.

```ini
; gamedata\configs\mod_system_my_npc.ltx
![profiles]
; gameplay\my_npc_profile.xml (<character id=...>)
>files                     = my_npc_profile
; gameplay\my_npc_character.xml (<specific_character id=...>)
>specific_characters_files = my_npc_character
![dialogs]
>files = my_npc_dialogs                          ; gameplay\my_npc_dialogs.xml
![info_portions]
>files = my_npc_info                             ; gameplay\my_npc_info.xml
```

- `>files` appends the name to the list: the base game files stay.
- Names, biographies, and lines are string ids in `text\<язык>\`.
- Append a new faction only to the end of `communities` in the `game_relations` section: the save stores its position in the list.

More: [What is re-read](../../troubleshooting/#what-is-not-picked-up-or-needs-a-restart); a working sample is `GlobalWar\addons\tests\test_globals_data`.

## Why did the item not appear or show its id as the name?

| Symptom | Cause |
|---|---|
| `st_my_ak` instead of the name | no string in the current language: add strings to both `text\rus\` and `text\eng\` |
| `Can't find section` | the new section's parent is misspelled or does not exist |
| the patch was not applied, base game keys disappeared | see "[Why is the patch not applied?](../configs_strings/#why-is-the-patch-not-applied)" |

More: [Common patch errors](../../patches/#common-mistakes).
