---
title: "How to: artefacts and anomalies"
description: "Short answers for addons with new artefacts and anomaly tweaks. Everything is done with DLTX patches; base game files are not copied."
sidebar:
  label: "Artefacts and anomalies"
  order: 101
importedUpdated: 2026-11-09
---

## How do I add a new artefact?

Declare the section with a `system.ltx` patch and inherit it from a base game artefact (`configs\misc\artefacts.ltx`, `artefacts_new.ltx`). Write only the keys that differ: the model, particles, detector sounds, and jumps come from the parent.

```
my_af\
  addon.ltx
      [addon]: id, version, type
  gamedata\
    configs\mod_system_my_af.ltx
        artefact section
    configs\text\rus\st_my_af.xml
        strings; the same ids go in text\eng\st_my_af.xml
    textures\ui\ui_icon_equipment\items\artefacts\my_af.dds
        icon, 1x1 cell
```

```ini
; gamedata\configs\mod_system_my_af.ltx
; A new artefact based on "Medusa": the model, particles, belt (belt = true),
; and the bind_artefact binder all come from the parent.
[my_af]:af_medusa
inv_name       = st_my_af_name             ; string ids, not text
inv_name_short = st_my_af_name
description    = st_my_af_descr
; path from textures\ui\ without .dds
inv_icon       = ui_icon_equipment\items\artefacts\my_af
cost           = 12000
; 0 - visible without a detector; 1..3 - needs a detector of this class
af_rank        = 2
; Change per second while the artefact is on the belt (x artefact condition)
health_restore_speed    = 0.0005           ; > 0 heals
radiation_restore_speed = 0.001            ; > 0 adds radiation
satiety_restore_speed   = 0                ; satiety
power_restore_speed     = 0.002            ; stamina
bleeding_restore_speed  = 0.001            ; > 0 closes wounds
additional_inventory_weight = 3            ; + to carry weight
hit_absorbation_sect    = my_af_absorbation

; Protection: the value is subtracted from the power of each hit of this type.
; The other *_immunity keys (0) come from the "Medusa" protection section.
[my_af_absorbation]:af_medusa_absorbation
fire_wound_immunity = 0.04                 ; bullets
burn_immunity       = 0.02                 ; fire
```

```xml
<?xml version="1.0" encoding="utf-8"?>
<!-- gamedata\configs\text\rus\st_my_af.xml; the same goes in text\eng\ -->
<string_table>
	<string id="st_my_af_name"><text>Осколок</text></string>
	<string id="st_my_af_descr"><text>Описание артефакта.</text></string>
</string_table>
```

- The engine always reads the five `*_restore_speed` keys. Without an artefact parent, the game crashes with `Can't find variable ...`.
- The other immunities are `strike`, `shock`, `wound`, `radiation`, `telepatic`, `chemical_burn`, `explosion` (`*_immunity`).
- Belt slots come from the outfit: the `artefact_count` key (0..5).

More: [DLTX: syntax](../../patches/#syntax); for icons and models, see [Models and textures](../models_textures/).

## How does an artefact spawn in anomalies?

Anomalous fields spawn artefacts. Each field has its own config, `configs\scripts\<уровень>\anomaly\*.ltx` (130 files). After each emission, the field makes `respawn_tries` attempts. Each attempt succeeds with a 25% chance (30% after the `achieved_geologist` info portion). The artefact is picked from `artefacts` by the `coeff` weights. Add your artefact to the fields you need:

```ini
; gamedata\configs\scripts\escape\anomaly\
;   mod_esc_gravi_country_anomal_zone_my_af.ltx
; patch of esc_gravi_country_anomal_zone.ltx (placed next to it)
![anomal_zone]
>artefacts = my_af            ; append to the end of the list
>coeff     = 1                ; weight - at the same position as the artefact
```

- Append `artefacts` and `coeff` as a pair: without a weight, the field crashes when it picks an artefact.
- One patch is one field. To see which artefacts spawn where, check `artefacts` in the files: gravitational fields, electro, and so on.
- In a new game, the field fills up right away. In an old save, it fills after the next emission.

More: [Patch file name and location](../../patches/#patch-file-name-and-location).

## How do I add an artefact to the loot of killed NPCs?

On death, `death_manager.script` hands out loot according to `configs\misc\death_generic.ltx`. `[item_count]` sets how many pieces, and the faction sections (`death_items_by_communities.ltx`) set the chance. All factions inherit `[base]`.

```ini
; gamedata\configs\misc\mod_death_generic_my_af.ltx
; patch of death_generic.ltx; also applies to the included
; death_items_by_communities.ltx
![item_count]
my_af = 1, 1                  ; from 1 to 1 piece
![base]
my_af = 0.02                  ; 2% chance for all factions
![monolith]
my_af = 0.05                  ; more often for Monolith
```

- A chance below `0.01` never triggers: the script rolls the dice in steps of 0.01.
- Without a line in `[item_count]`, the item does not drop.

More: [DLTX: syntax](../../patches/#syntax).

## How do I sell an artefact to scientists?

The assortment is the `supplies_addons_artefacts` role (Sakharov, the scientists' bunker at Jupiter, the Alpha artefact trader). Prices come from the artefact profiles: `[buy_artefacts]` / `[sell_artefacts]` for scientists (used by Sakharov, Forester, and Beard), and `[buy_artefacts_stalker]` / `[sell_artefacts_stalker]` for all other traders.

```ini
; gamedata\configs\misc\trade\mod_supplies_addons_my_af.ltx
![supplies_addons_artefacts]
my_af = 1, 0.5                ; 1 piece with a 50% chance when restocking
```

```ini
; gamedata\configs\misc\trade\profiles\mod_artefacts_my_af.ltx
; patch of profiles\artefacts.ltx: scientists
![buy_artefacts]
my_af = 1.1, 0.5              ; same as base game artefacts
![sell_artefacts]
my_af = 2.25, 1.5
```

```ini
; gamedata\configs\misc\trade\profiles\
;   mod_artefacts_rest_stalkers_my_af.ltx
; patch of profiles\artefacts_rest_stalkers.ltx: all other traders
![buy_artefacts_stalker]
my_af = 0.7, 0.5
![sell_artefacts_stalker]
my_af = 1.25, 1.5
```

- The trader calculates the price from the artefact's `cost` with the profile coefficient: the first number is for a friend, the second is for an enemy.
- `profiles\modded\artefacts_modded.ltx` and `artefacts_stalker_modded.ltx` are not connected to any trader (unlike the other `*_modded.ltx` files). A patch to them has no effect, so patch `artefacts.ltx` and `artefacts_rest_stalkers.ltx`.
- The trader restocks on the first update, so check in a new game.

More: [How do I add an item to a trader?](../items_npc/#how-do-i-add-an-item-to-a-trader)

## How do I make a detector see an artefact?

Two conditions are needed: the artefact's `af_rank` must not exceed the detector's class, and the artefact's line must be in the detector's list (`configs\misc\items\detectors\*.ltx`). The list is the `af_class_N` keys in sequence starting from 1. The engine does not read a number after a gap.

| Detector | Class | Numbers in the list | Free number |
|---|---|---|---|
| `detector_simple` | 1 | 1..14 | 15 |
| `detector_advanced` | 2 | 1..14 from simple + its own 15..24 | 25 |
| `detector_elite` | 3 | 1..24 from advanced + its own 25..55 | 56 |
| `detector_scientific` | 3 | everything from `detector_elite` | — (takes its 56) |

```ini
; gamedata\configs\misc\items\detectors\mod_elite_my_af.ltx
; patch of elite.ltx; "scientific" inherits "elite" and will also see my_af
![detector_elite]
af_class_56  = my_af
af_sound_56_ = detectors\art_beep1         ; beep, same as the base game
af_freq_56   = 0.05, 2                     ; beep frequency
```

- Each detector's own number overrides the parent's number. For a class 1 artefact, you need three patches across all detectors: `af_class_15` in `simple.ltx`, `af_class_25` in `advanced.ltx`, and `af_class_56` in `elite.ltx`.
- If another addon took the same number, one of the two wins (`dltx_conflicts` shows which). Agree on numbers, or give your addon a dependency.
- `af_rank = 0`: the artefact is always visible on the ground. With 1..3, it is visible only near a suitable detector.

More: [Patch conflicts](../../patches/#patch-conflicts).

## How do I change an anomaly's power or parameters?

Anomaly types are sections in `configs\zones\*.ltx` (`zone_mine_electric_weak`, `zone_mine_gravitational_strong`, and so on). A section patch applies to all anomalies of this type on all maps.

```ini
; gamedata\configs\zones\mod_zone_mine_electric_my_af.ltx
; patch of zone_mine_electric.ltx
![zone_mine_electric_weak]
; was 0.8; also applies to descendants, such as zone_mine_static_weak
max_start_power = 0.5
```

- The hit power is `max_start_power`, the damage type is `hit_type`, and particles and sounds are `*_particles`, `*_sound`.
- Edit the lowest section that sets the key. `zone_mine_electric_weak` has its own `max_start_power`, so editing `zone_mine_electric` does not change it.
- The engine reads the power from the section when the anomaly goes online, so the patch also works in old saves.

More: [DLTX: syntax](../../patches/#syntax).

## Can I make a new anomaly type?

You can make the section: `[my_zone]:zone_mine_electric_weak` in a `system.ltx` patch. But anomalies on maps are objects from the level spawn (`all.spawn`). A config patch changes the ones already placed and does not add new ones. Your own section is useful in the spawn of your own location pack.

More: [When do I need a pack, and when is a regular addon enough?](../location_pack/#when-do-i-need-a-pack-and-when-is-a-regular-addon-enough)

## Why is the artefact not visible or not sold?

| Symptom | Cause |
|---|---|
| the detector is silent, the artefact is not visible | `af_rank` is higher than the detector's class, or there is no `af_class_N` line in its list |
| the `af_class_N` line exists, but the detector is silent | a gap in the numbers: the list is read up to the first missing number |
| the field does not spawn the artefact | no `>artefacts` / `>coeff` pair, or there has not been an emission yet |
| the scientist does not sell it | the trader restocked in an old save, see "[How do I add an item to a trader?](../items_npc/#how-do-i-add-an-item-to-a-trader)" |
| `st_my_af_name` shows instead of the name | no string in the current language (`text\rus\` and `text\eng\`) |

If a player turns the addon off, the addon's artefacts disappear when the save loads ([Saves](../../saves/#objects-of-a-disabled-addon)).
