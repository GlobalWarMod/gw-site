---
title: "How to: upgrades"
description: "Short answers for addons that give upgrades to their own weapons and outfits or add upgrades to base game trees."
sidebar:
  label: "Upgrades"
  order: 102
importedUpdated: 2026-11-15
---

Short answers for addons that give upgrades to their own weapons and outfits or add upgrades to base game trees.

## How is the upgrade tree built?

An item has three keys: `upgrades` - the root groups, `upgrade_scheme` - the template of the mechanic window cells, `installed_upgrades` - upgrades that are installed as soon as the item appears. Then comes a chain of sections:

```ini
; an excerpt from base game configs (not an example to copy)
[wpn_ak74_n]                    ; the item
upgrades       = up_gr_firstab_ak74, ...     ; root groups
upgrade_scheme = upgrade_scheme_ak74         ; a template from inventory_upgrade.xml

[up_gr_firstab_ak74]            ; a group: one upgrade is installed from it
elements = up_firsta_ak74

[up_firsta_ak74]                ; an upgrade: a cell, an icon, strings
scheme_index = 0, 0             ; column, row in the template
effects      = up_gr_firstcd_ak74            ; groups opened after it
section      = up_sect_firsta_ak74

[up_sect_firsta_ak74]           ; what it changes: numbers are added to keys
cost           = 1600           ; the price at the mechanic
cam_dispersion = -0.16
```

- Weapon trees are `configs\weapons\upgrades\w_*_up.ltx`, outfit and helmet trees are `configs\misc\outfit_upgrades\*.ltx`, and cell templates are `configs\ui\inventory_upgrade.xml` and `inventory_upgrade_16.xml`.
- Every cell of the template needs an upgrade with its `scheme_index`, otherwise the mechanic window crashes: `Upgrade with index <x,y> in inventory item [...] does not exist!`. An upgrade without a cell in the template is simply not visible.
- The `up_sect_*` sections are also read by `inventory_upgrades.script` - through `item_upgrades.ltx`. So put upgrades in a patch of a file that is included both there and in `system.ltx`: `weapons\weapon_upgrades.ltx` (weapons) or `misc\outfit_upgrades\<file>.ltx` (outfits). A section only in `mod_system_*.ltx` is not found by the script, and the mechanic window crashes on `Can't find section`.

More: [DLTX: syntax](../../patches/#syntax).

## How do I give upgrades to a new weapon or outfit?

The simplest way is to inherit the item from a base game item: `upgrades`, `upgrade_scheme` and the mechanic window picture come from the parent, and the tree is the same as in the base game.

```ini
; gamedata\configs\mod_system_my_ak.ltx
[my_ak]:wpn_ak74_n            ; the tree and template of the base AK-74
; the picture in the mechanic window, path from textures\ui\ without .dds
inv_upgrade_icon   = ui_icon_upgrade_equipment\weapons\my_ak
installed_upgrades = up_firsta_ak74          ; with the recoil upgrade right away
```

- The engine requires `inv_upgrade_icon` for every item with upgrades; from the parent you would get the base AK picture.
- `installed_upgrades` are upgrade ids (`up_*`), not `up_sect_*`.

More: [How do I add a new weapon?](../items_npc/#how-do-i-add-a-new-weapon)

## How do I make my own upgrade tree?

You need four things: upgrades (a `weapon_upgrades.ltx` patch), the item keys, your own cell template (patches of two window XMLs) and strings. The example is a chain of two upgrades.

```ini
; gamedata\configs\weapons\mod_weapon_upgrades_my_ak.ltx
; patch of weapon_upgrades.ltx: it is seen by both system.ltx and item_upgrades.ltx
[up_sect_my_ak_rpm]
cost  = 3000                  ; the price at the mechanic
value = +15                   ; the number in the hint
rpm   = +75                   ; an addition to the weapon's rpm
[up_sect_my_ak_recoil]
cost           = 5000
value          = -20
cam_dispersion = -0.2

[up_my_ak_rpm]
scheme_index = 0, 0           ; column 0, cell 0 of the template
known        = 1              ; 0 - the upgrade is "unknown", it is not installed
effects      = up_gr_my_ak_recoil     ; the next one in the chain
section      = up_sect_my_ak_rpm
property     = prop_rpm       ; a property from [upgrades_properties]
name         = st_up_my_ak_rpm
description  = st_up_my_ak_rpm_descr
icon         = ui_inGame2_upgrade_AKM_74_2_1   ; an icon from textures_descr
; functors - as in all base game upgrades
precondition_functor   = inventory_upgrades.precondition_functor_a
precondition_parameter = true
effect_functor         = inventory_upgrades.effect_functor_a
effect_parameter       = something_here
prereq_functor         = inventory_upgrades.prereq_functor_a
prereq_tooltip_functor = inventory_upgrades.prereq_tooltip_functor_a
prereq_params          =

; the second is a copy of the first with its own keys
[up_my_ak_recoil]:up_my_ak_rpm
scheme_index = 0, 1
effects      =                ; the end of the chain (otherwise it inherits)
section      = up_sect_my_ak_recoil
property     = prop_recoil
name         = st_up_my_ak_recoil
description  = st_up_my_ak_recoil_descr

[up_gr_my_ak_rpm]
elements = up_my_ak_rpm
[up_gr_my_ak_recoil]
elements = up_my_ak_recoil
```

```ini
; gamedata\configs\mod_system_my_ak.ltx - keys in the weapon section
[my_ak]:wpn_ak74_n
upgrades           = up_gr_my_ak_rpm
upgrade_scheme     = upgrade_scheme_my_ak
installed_upgrades =
inv_upgrade_icon   = ui_icon_upgrade_equipment\weapons\my_ak
```

```xml
<!-- gamedata\configs\ui\mod_inventory_upgrade_my_ak.xml -->
<!-- patch of inventory_upgrade.xml; the same file with the name -->
<!-- mod_inventory_upgrade_16_my_ak.xml - for 16:9 -->
<w>
	<templates>
		<!-- the template: columns and cells; point_* - the lamp on the picture -->
		<template name="upgrade_scheme_my_ak" override="add">
			<column>
				<cell x="0" y="24" point_x="120" point_y="190"/>
				<cell x="0" y="126" point_x="200" point_y="195"/>
			</column>
		</template>
	</templates>
</w>
```

```xml
<?xml version="1.0" encoding="utf-8"?>
<!-- gamedata\configs\text\rus\st_my_ak_upgrades.xml; the same in text\eng\ -->
<string_table>
	<string id="st_up_my_ak_rpm"><text>Ускоренный затвор</text></string>
	<string id="st_up_my_ak_rpm_descr"><text>Темп выше.</text></string>
	<string id="st_up_my_ak_recoil"><text>Дульный тормоз</text></string>
	<string id="st_up_my_ak_recoil_descr"><text>Отдача ниже.</text></string>
</string_table>
```

- For your own upgrade icon (90x44), use your own `.dds` and a description in the addon's `configs\ui\textures_descr\`, see "[How do I replace an interface picture?](../ui/#how-do-i-replace-an-interface-picture)".
- In the second and third columns of base game templates `x` = 100 and 200, and in `_16` it is 80 and 160.
- For an outfit it is the same: the upgrades are in a patch of `misc\outfit_upgrades\<file>.ltx`, with the properties `prop_armor`, `prop_chem` and others.

More: [XMLOverride: XML patches](../../patches/#xmloverride-xml-patches).

## How do I add a single upgrade to an existing tree?

Declare the upgrade and the group as in your own tree, and attach it with `>effects` to a base game upgrade (or `>upgrades` to the item - a new root group). The difficulty is the cell: all base game templates are completely full. You cannot add a cell to a base game template - it is shared by different trees (`upgrade_scheme_ak74` is used by 22 weapons), and the window would crash for the rest. So give the item a copy of the template with one new cell.

```ini
; gamedata\configs\weapons\mod_weapon_upgrades_my_upgrade.ltx
[up_sect_my_ak74_mag]
cost          = 4000
value         = +10
ammo_mag_size = +10

; from a base game upgrade: functors and the icon; own keys are below
[up_my_ak74_mag]:up_fourte_ak74
scheme_index = 2, 5           ; the new cell (in the template below)
effects      =                ; do not inherit the parent's >effects
section      = up_sect_my_ak74_mag
property     = prop_ammo_size
name         = st_up_my_ak74_mag
description  = st_up_my_ak74_mag_descr

[up_gr_my_ak74_mag]
elements = up_my_ak74_mag

; open after the base game "Comfort 3" (cell 2, 4 - right above the new one)
![up_fourte_ak74]
>effects = up_gr_my_ak74_mag
```

```ini
; gamedata\configs\mod_system_my_upgrade.ltx
![wpn_ak74_n]                 ; the alias wpn_ak74 gets the same
upgrade_scheme = upgrade_scheme_my_ak74
```

```xml
<!-- gamedata\configs\ui\mod_inventory_upgrade_my_upgrade.xml -->
<!-- a copy of upgrade_scheme_ak74 + the last cell; for 16:9 - -->
<!-- mod_inventory_upgrade_16_my_upgrade.xml with x 0/80/160 -->
<w>
	<templates>
		<template name="upgrade_scheme_my_ak74" override="add">
			<column>
				<cell x="0" y="24" point_x="80" point_y="185"/>
				<cell x="0" y="126" point_x="101" point_y="183"/>
				<cell x="0" y="228" point_x="112" point_y="186"/>
				<cell x="0" y="330" point_x="105" point_y="193"/>
				<cell x="0" y="409" point_x="111" point_y="163"/>
			</column>
			<column>
				<cell x="100" y="24" point_x="137" point_y="189"/>
				<cell x="100" y="102" point_x="89" point_y="194"/>
				<cell x="100" y="151" point_x="146" point_y="196"/>
				<cell x="100" y="204" point_x="229" point_y="205"/>
				<cell x="100" y="253" point_x="158" point_y="194"/>
				<cell x="100" y="330" point_x="122" point_y="194"/>
				<cell x="100" y="409" point_x="306" point_y="212"/>
			</column>
			<column>
				<cell x="200" y="0" point_x="90" point_y="179"/>
				<cell x="200" y="49" point_x="72" point_y="193"/>
				<cell x="200" y="126" point_x="135" point_y="199"/>
				<cell x="200" y="228" point_x="185" point_y="193"/>
				<cell x="200" y="330" point_x="82" point_y="211"/>
				<!-- the new cell: scheme_index = 2, 5 -->
				<cell x="200" y="409" point_x="150" point_y="200"/>
			</column>
		</template>
	</templates>
</w>
```

- `>effects` / `>upgrades` append to a list: the same edits of other addons are all applied. The item's template and `upgrade_scheme` are shared by everyone: if two addons change it for one item, one wins (`dltx_conflicts`).
- The AK-74 tree exists only for `wpn_ak74_n` (and its alias). Before editing someone else's tree, find all items with these `upgrades` - each needs the template.

More: [DLTX: syntax](../../patches/#syntax), [XMLOverride: XML patches](../../patches/#xmloverride-xml-patches).

## How do I change the parameters of one item from code: "virtual upgrades"

Lua and a plugin read the parameters of a specific item (weight, protections, artefact properties - `item_params` in a plugin), but you cannot write them: the engine does not store instance parameters and rebuilds the item from the section and the installed upgrades on every spawn and load. Whatever you wrote to memory would be lost on the first load or level change.

The only way to change **one** item ("this outfit is 1 kg lighter", "this artefact is stronger") is to install an upgrade on it. The engine saves upgrades with the item and applies them again after a load. A "virtual" upgrade is a regular upgrade of the item's tree that the mechanic does not see (it has no cell in the window template) and that the addon installs from code.

Example: an addon lightens the Specops outfit (`specops_outfit`) in steps of 1 kg, up to three steps.

```ini
; gamedata\configs\misc\outfit_upgrades\mod_o_specops_outfit_up_my_light.ltx
; Patch of o_specops_outfit_up.ltx: this file is included both in system.ltx and in item_upgrades.ltx,
; which inventory_upgrades.script reads (see "How is the upgrade tree built?").

; What a step changes: numbers are ADDED to the item's keys. At least one key must be
; known to the item's class (all items know inv_weight), otherwise the installation is a crash
; "Upgrade <...> is EMPTY or FAILED". We do not write cost: it would be added to the item's price.
[up_sect_my_light_1]
inv_weight = -1
[up_sect_my_light_2]:up_sect_my_light_1
[up_sect_my_light_3]:up_sect_my_light_1

; The common part of the upgrades. The section itself is not in the tree (it is in no group),
; all keys below are required: without any of them the engine crashes when loading the tree (game start).
[up_my_light_base]
known       = 1                          ; 0 - the upgrade is "unknown", install_upgrade will refuse
effects     =                            ; no new groups are opened after the step
property    = prop_weight                ; a property from [upgrades_properties]
name        = st_up_my_light             ; the strings are in the addon's text\rus and text\eng
description = st_up_my_light_descr
icon        = ui_inGame2_upgrade_specops_outfit_1  ; it is not shown, but the key is needed
; Own functors, not the base game inventory_upgrades.*_functor_a: the base game functor without
; a mechanic nearby forbids installation, and effect_functor_a takes money from the player (the section's cost).
precondition_functor   = my_light_upgrades.precondition
precondition_parameter = true            ; the functor parameters are non-empty, as in the base game
effect_functor         = my_light_upgrades.effect
effect_parameter       = something_here
prereq_functor         = my_light_upgrades.prereq
prereq_params          =

; The steps. scheme_index is a cell of the mechanic window: there is no such cell in the upgrade_scheme_specops
; template, so the mechanic does not see the upgrade and the window does not crash. The steps have different indexes.
[up_my_light_1]:up_my_light_base
scheme_index = 90, 0
section      = up_sect_my_light_1
[up_my_light_2]:up_my_light_base
scheme_index = 90, 1
section      = up_sect_my_light_2
[up_my_light_3]:up_my_light_base
scheme_index = 90, 2
section      = up_sect_my_light_3

; Only ONE upgrade is installed from a group. For the steps to add up, each has its own group.
[up_gr_my_light_1]
elements = up_my_light_1
[up_gr_my_light_2]
elements = up_my_light_2
[up_gr_my_light_3]
elements = up_my_light_3
```

```ini
; gamedata\configs\mod_system_my_light.ltx
; The groups are roots in the outfit tree. ">" appends to the end of the list: base game groups
; and the same edits of other addons stay (see DLTX: syntax).
![specops_outfit]
>upgrades = up_gr_my_light_1, up_gr_my_light_2, up_gr_my_light_3
```

```lua
-- gamedata\scripts\my_light_upgrades.script

-- Upgrade functors (the names are in the up_my_light_base section). The engine calls them when loading the tree too.
-- precondition: 0 - can be installed (1 and 2 - cannot). The "what is allowed" check is done by lighten below.
function precondition(param, section)
  return 0
end

-- effect: after installation (loading == 0) and on a save load (loading == 1). We take no money.
function effect(param, section, loading)
end

-- prereq: the "what is missing" text for the mechanic window. The upgrade is not visible there - empty.
function prereq(param, section)
  return ""
end

-- Sections of the items whose trees got the steps. install_upgrade with an upgrade not from the item's
-- tree crashes on the release engine build - we check the section before the call.
local ITEMS = {specops_outfit = true}
local STEPS = {"up_my_light_1", "up_my_light_2", "up_my_light_3"}

-- Lighten the outfit (the item's online game_object) by one step.
-- true - installed; false - the wrong item or all steps are already installed.
function lighten(item)
  if not item or not ITEMS[item:section()] then
    return false
  end
  for _, up in ipairs(STEPS) do
    if not item:has_upgrade(up) then
      -- tree checks, functors, applying the up_sect_* keys; the engine sends item_on_upgrade
      return item:install_upgrade(up)
    end
  end
  return false
end
```

- A plugin installs the same upgrades with the function `item_install_upgrade(self, item, "up_my_light_1", 0)`: an upgrade not from the item's tree gives `GWP_ERROR_INVALID_ARGUMENT` (no crash), one already installed gives `GWP_ERROR_INVALID_STATE`. The `GWP_UPGRADE_NO_CHECKS` flag does not fit here: it only records the upgrade, and the keys apply only after a load (see "[Plugin API: upgrades](../../../plugins/api/items/#upgrades)").
- The result is visible at once: the weight in the inventory window, `item_params` in a plugin. The upgrade goes into the save with the item and survives a level change and offline.
- The steps work for all items with this section: the tree is shared by the section. For another outfit, add your own `>upgrades` in its section and its name in `ITEMS`.

**Limitations.**

- **The values are discrete.** You can do only what is declared in advance by `up_sect_*` sections: "-1 kg", "-2 kg", but not "-1.37 kg". The trick does not fit a continuous value (wear, weight by a formula).
- **An upgrade cannot be removed.** The engine has no reverse operation: an upgrade adds to the parameters, and the section's base values are not stored after a load. "Return it as it was" is possible only with a new item of the same section (with a new id). So the steps go in one direction only, and a "temporary" effect cannot be made this way.
- **One upgrade per group.** Steps that add up each go in their own group (as in the example); "either-or" variants go in one group.
- **Only an item with an upgrade tree.** The item must have `upgrades`, `upgrade_scheme` and `inv_upgrade_icon` (its own or from the parent): without `inv_upgrade_icon` the mechanic window crashes on `R_ASSERT2` (`Item '...' doesn't has property 'inv_upgrade_icon'`), and in a base game template every cell needs an upgrade of the tree. For an item without a tree, the simplest way is to give it the parent's tree (see the section "How do I give upgrades to a new weapon or outfit?") and add your own groups to it.
- **Write out sections in full.** If `name`, `description`, `icon`, `section`, `property`, `scheme_index`, `effects` or any functor is missing, it is a crash when loading the tree, that is, when starting a new game or loading a save (`Can't find variable ... in [...]`). A functor that is not in the scripts is also a crash (`Failed to get precondition functor`).
- If you disable the addon, steps that are no longer in the tree are removed from the item when a save loads (the section below).

More: [Plugin API: item parameters](../../../plugins/api/items/#item-parameters-item_params), [the item_on_upgrade event](../../lua_api/#price-cancelling-a-deal-pickup-drop-and-news-upgrade).

## Which mechanics can install an upgrade?

A mechanic is an NPC with `<mechanic_mode>1</mechanic_mode>` in the character description: in conversation he has a repair button. Upgrade restrictions are in `configs\misc\stalkers_upgrade_info.ltx`: the section `[<NPC section>_upgr]`, the key is `up_sect_*`. If there is no line, any mechanic installs the upgrade, as long as there is money (the price is `cost` from `up_sect_*`).

```ini
; gamedata\configs\misc\mod_stalkers_upgrade_info_my_upgrade.ltx
; patch of the stalkers_upgrade_info.ltx tree (sections are in upgrade_infos\)
; the Zaton mechanic - only after the third tools quest
![zat_a2_stalker_mechanic_upgr]
up_sect_my_ak74_mag = {+zat_a2_stalker_mechanic_upgrade_tier_3} true, false
![bar_visitors_stalker_mechanic_upgr]
up_sect_my_ak74_mag = false   ; the Bar mechanic does not install this upgrade
```

- The value is `true`, `false` or a condition (a condlist). The hint about what is missing is given by an effect at the end of the condition, as in the base game: `... true, false %=upgrade_hint(st_upgr_condlist)%`.
- The info portions `<mechanic>_upgrade_tier_1..3` are given by the mechanic's quests for tool sets (`misc\tasks\tasks_by_level\tm_*.ltx`).
- Your own mechanic is your own NPC with `mechanic_mode`, see "[How to add your own NPC](../items_npc/#how-do-i-add-my-own-npc-profile-character-dialog)".

More: [DLTX: syntax](../../patches/#syntax).

## What happens to a save if I disable an addon with upgrades?

The save loads. Items with the addon's sections disappear. A base game item stays, and an addon upgrade that is no longer in the tree is removed - from the item and from its ALife object. The money for it is not returned. The log has:

```
~ [save] wpn_ak74_5123 [wpn_ak74] (id 5123): its upgrade 'up_my_ak74_mag' is not in the upgrades of now - dropped
```

- The template and `upgrade_scheme` patches go away with the addon: the item has the base game template again, and no cell is left without an upgrade.

More: [Objects of a disabled addon](../../saves/#objects-of-a-disabled-addon).

## Why is the upgrade not visible, or why does the mechanic window crash?

| Symptom | Cause |
|---|---|
| `Upgrade with index <x,y> ... does not exist!` | the template has a cell for which the item's tree has no upgrade (a cell was added to a shared template) |
| `Can't find section 'up_sect_...'` | `up_sect_*` is declared only in `mod_system_*.ltx`: the script reads `item_upgrades.ltx` |
| the upgrade is not in the window | its `scheme_index` is not in the template, or the group is not connected (`effects` / `upgrades`) |
| the upgrade is red, it cannot be installed | `known = 0`, the mechanic has `false` in `stalkers_upgrade_info.ltx`, or there is not enough money |
| `st_up_my_ak_rpm` instead of a name | there is no string in the current language |
| in 16:9 the window crashes or the scheme is someone else's | the template exists only in `inventory_upgrade.xml`: a `mod_inventory_upgrade_16_*.xml` patch is needed too |