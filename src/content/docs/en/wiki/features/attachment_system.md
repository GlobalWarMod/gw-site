---
title: "Attachment system"
description: "The attachment system in GlobalWar lets you assemble a weapon from several independent addons that attach not only to the weapon itself but also to each other."
sidebar:
  order: 27
importedUpdated: 2026-11-15
---

## What it is

The attachment system in GlobalWar lets you assemble a weapon from several independent addons that attach not only to the weapon itself but also to each other.

Put simply:

- a weapon has a set of slots
- you can put an addon into a slot
- an addon can have its own slots
- you can put other addons into those slots

The result is a tree-like system, not just the classic "weapon + scope + silencer + underbarrel launcher" scheme.

The system code is in `xray-16\src\xrGame\`: `Weapon.cpp` (slots, default addons, installation, automatic slot choice, saving, conflict zones), `WeaponMagazined.cpp` (`CanAttach`, `Attach`, `Detach`), and `ui\UIActorMenuInventory.cpp` (the context menu and drag&drop).
## Quick start

The minimal working setup, using the OTs-14 "Groza" as an example (`configs\weapons\AR\w_groza.ltx` and `configs\weapons\weapon_addons.ltx`):

```ini
[wpn_groza]
; turn on the attachment system for this weapon
use_attachment_system   = true

; root weapon slots: attachment type, xyz position, HPB rotation, model bone
; the offsets are zero because the addon_1..addon_3 bones in the model set the attachment point
addon_slot_1_offset     = 133,0.000000,0.000000,0.000000,0.000000,0.000000,0.000000,addon_1
addon_slot_2_offset     = 135,0.000000,0.000000,0.000000,0.000000,0.000000,0.000000,addon_2
addon_slot_3_offset     = 136,0.000000,0.000000,0.000000,0.000000,0.000000,0.000000,addon_3

; default addons: what to put into the slots on the weapon's first spawn
slot_1                  = atch_groza_upper
slot_2                  = atch_groza_cev_up_1
slot_3                  = atch_groza_grip_1

; addons in these slots can only be replaced, the slot can't be left empty
dont_detachable_slots   = slot_2, slot_3

[atch_groza_upper]:addon
visual                  = dynamics\weapons\wpn_addon_world_models\atch_groza_upper
; attachment is a structural part, not a scope (see the section about addon_type)
addon_type              = attachment
; which attachment type the addon itself goes onto: matches the weapon's slot_1 type
slot_type               = 133
; which type the nested slots get that the addon opens with the slot_1, slot_2... bones
provided_slot_type      = 134
inv_weight              = 0.15
inv_name                = st_addon_atch_groza_upper
```

Each element is described in detail below.

## How the system is enabled

For a weapon, the system is enabled with the prop:

- `use_attachment_system = true`

If this prop is not enabled, the weapon works by the old attachment scheme.

Only items of class `WP_SCOPE` (`CScope`) go through the attachment system. All addons of the new system inherit from the `[addon]` section in `weapon_addons.ltx`, which has `class = WP_SCOPE` — including the silencers of the new system (`addons\silencers.ltx`, `addon_type = silencer`). Items of classes `WP_SILEN` (`CSilencer`) and `WP_GLAUN` (`CGrenadeLauncher`) attach by the old scheme through flags even on a weapon with `use_attachment_system`, without a tree and without conflict zones.

## What the system consists of

The system has three main entities:

1. Weapon
A weapon has a root slot grid.

2. Slot
A slot describes a place where something can be put. A slot has a name, an attachment type, a transform, and, optionally, a bone.

3. Addon
An addon has a model and an attachment type, can occupy a slot, and can also open new nested slots.

## Root weapon slots

Root slots are set in the weapon section with `addon_slot_<name>_offset` lines. The internal slot name is obtained by dropping the `addon_` prefix and the `_offset` suffix.

### Numbered slots

- `addon_slot_1_offset` → slot `slot_1`
- `addon_slot_2_offset` → slot `slot_2`
- and so on with no upper limit (the configs currently have `slot_1`..`slot_8`)

Numbered slots are read strictly in a row, starting from 1, up to the first missing number. A gap in the numbering stops loading: if there are `addon_slot_1_offset` and `addon_slot_3_offset` but no `addon_slot_2_offset`, the slot `slot_3` is not created.

`slot_1` is the main weapon slot (`WPN_MAIN_SLOT`): the automatic slot choice for scopes and the "first line" aiming correction depend on it (see below).

### Named slots

The list of named slots is fixed in the code, and arbitrary names are not supported:

| Config line | Slot name | Purpose |
|---|---|---|
| `addon_slot_mag_offset` | `slot_mag` | magazine |
| `addon_slot_dtk_offset` | `slot_dtk` | muzzle brake / muzzle device |
| `addon_slot_grip_offset` | `slot_grip` | pistol grip |
| `addon_slot_tac_grip_offset` | `slot_tac_grip` | tactical grip |
| `addon_slot_sight_offset` | `slot_sight` | sighting device |
| `addon_slot_cover_offset` | `slot_cover` | receiver cover |
| `addon_slot_cev_up_offset` | `slot_cev_up` | upper part of the handguard |
| `addon_slot_cev_down_offset` | `slot_cev_down` | lower part of the handguard |
| `addon_slot_bh_offset` | `slot_bh` | bolt handle attachment |

The purpose in the table is a content convention: the engine handles all named slots the same way. Only `slot_mag` (reload animations by `mag_type`) and `slot_1` have separate logic.

### Slot line format

```ini
; slot_type, pos_x, pos_y, pos_z, rot_h, rot_p, rot_b [, bone [, bone_2]]
addon_slot_1_offset = 0,0.001277,0.094234,0.137982,0.000000,0.000000,0.000000
```

Here:

- `0` — the slot type (an integer `u16`, see "Slot types")
- then 3 position numbers
- then 3 rotation numbers in the order H, P, B, **in radians** (`1.5708` is 90°)
- optionally the name of the bone the slot is bound to

Parsing rules (`sscanf("%hu,%f,%f,%f,%f,%f,%f,%255s")`):

- if there are fewer than 7 numbers (including an empty value or `none`), the slot is silently not created
- a space before a comma between the numbers breaks parsing
- the bone list is read up to the first space, so bones are written separated by a comma **without spaces**: `magazine,magazine2`, not `magazine, magazine2`
- more than two bones are not supported

Bone binding:

```ini
; the slot takes the position and orientation of the addon_1 bone, the offsets are zero
addon_slot_1_offset = 133,0.000000,0.000000,0.000000,0.000000,0.000000,0.000000,addon_1
```

The bone is searched first in the HUD model, and for the world model, in the world model by the same name. If the world model has no such bone, the addon is silently attached to the model root. Besides the `addon_*` bones, the configs also use regular model bones (`magazin`, `mag`, `cover`, `zatvor`, and so on).

### World offset

```ini
; 6 numbers: pos_x, pos_y, pos_z, rot_h, rot_p, rot_b — no type and no bone
addon_slot_mag_offset_world = -0.0743740,0.2324190,-0.2241300,0.000000,0.000000,0.000000
```

If there is no `_world` line, the world model uses the same values as the HUD. The `_world` line works only for root slots.

A common mistake is to copy the whole main line into `_world` (`0,0.0,...,addon_1`): the engine reads the first 6 numbers, so the slot type becomes the X position and the last rotation angle is lost.

### Two bones and `_offset_2`

```ini
; the first bone is the magazine in the weapon, the second is an extra magazine model for animation
addon_slot_mag_offset   = 92,0.002087,0.082131,-0.047899,0.000000,0.000000,0.000000,magazine,magazine2
; the transform of the second copy relative to the second bone: 6 numbers, as in _world
addon_slot_mag_offset_2 = 0.0141174,0.004160,0.024961,0.000000,0.000000,0.000000
```

This mode is needed first of all for the magazine. It is used when the weapon's HUD model has two magazines at once:

- the first magazine is in the weapon itself
- the second magazine is next to the HUD model

This is needed because of animations. During some animations, two magazines end up in the left hand at the same time, that is, two magazine models with different transforms. Thanks to the second bone, the animations use the same magazine attach objects, not separate unrelated stubs.

Limits:

- `_offset_2` is read only if the slot line has two bones
- `_offset_2` is applied only if its **position is non-zero**: a pure rotation without a shift is ignored
- the second copy is drawn only on the HUD
- only a root slot can have a second bone; nested addons don't get a second copy

### Slots in `parent_section`

If the weapon section has no `addon_slot_1_offset` line, all slot lines (`addon_slot_*_offset`, `_world`, `_2`) are taken from the section named in `parent_section`, provided it has `addon_slot_1_offset`. This lets weapon variants avoid duplicating the parent's slots.

Limits:

- a weapon with only named slots (without `addon_slot_1_offset`) doesn't fall back to `parent_section`
- default addons and `<addon>_scale` are not read from `parent_section` (ordinary ltx inheritance `[a]:b` still works as always)

### How to cancel what is inherited

With ltx inheritance `[a]:b,c`, the child gets all keys of its parents, including slots, default addons, and `dont_detachable_slots`. For a weapon variant not to get them, override the key with the value `none`:

```ini
[wpn_rpk16]:wpn_rpk74m
; the parent's magazine slot is not created: the line has fewer than 7 fields
addon_slot_mag_offset   = none
; the default addon is not installed: the section [none] doesn't exist
slot_2                  = none
; no slot is protected: there is no slot named none
dont_detachable_slots   = none
```

The nested default path key (`slot_1.<addon>.slot_1`) can't be canceled this way: a non-existent section in it crashes the game on `R_ASSERT`. It just must not be inherited.

### `addon_` bones

You can add special bones to a weapon model that have `addon_` in their name.

The engine excludes such bones from animations: when animations are loaded, their keys are skipped (`xrCore\Animation\SkeletonMotions.cpp`), and the local matrix of such a bone is always equal to its bind pose from the model (`Layers\xrRender\SkeletonAnimated.cpp`). This is needed so you don't have to redo animations for the new skeleton and to avoid a crash when the weapon animations don't have these bones.

At the same time, an `addon_` bone inherits the full transform of its parent — both position and rotation. So you can make it a child of a movable model bone, and the addon will move together with it:

- the `addon_1` bone under the receiver cover bone — an addon on the cover rises during reload
- the `addon_4` bone under the magazine bone — a magazine addon leaves together with the magazine in the animation

Previously, such cases were solved by binding the slot directly to a movable bone with a tuned offset (for example, `top_cover` on the M60). This way still works.

Important details:

- the check is by **substring occurrence** of `addon_` anywhere in the name, not by prefix
- this is engine behavior for all animated skeletons, not only for the HUD
- if an animation is still exported with such a bone, its keys are read from the file and discarded, and the other animation bones are read correctly
- the HUD tuner (`player_hud_tune.cpp`) skips ltx lines that start with `addon_`

The practical meaning is:

- you can add a bone like `addon_1` to the weapon model
- in the slot config, set zero offsets and rotations
- at the end of the slot line, specify this bone
- then the addon's position and orientation are taken from the position of the bound bone

In this variant, the bone in the model effectively becomes the attachment point. This is especially handy when it is easier to place the slot exactly in a 3D editor than to tune offsets by hand in the config.

If a slot has a bone, the slot's roll is zeroed in the aiming calculation. Nested addons inherit the parent's bone.

## Slot types

Each slot has an attachment type, and an addon has `slot_type`. An addon can be put only into a slot whose type is **strictly equal** to the addon's `slot_type`. This is the basic compatibility filtering, before whitelists and conflict zones.

The type is just a `u16` number, not a bit mask. The engine declares:

```cpp
enum EWeaponAddonSlotType { ePicatinny = 0, eWeaver, eDovetail, eG3, eNone = u16(-1) };
```

The names 0..3 are for reference: the logic never tells "Picatinny" from "dovetail", only the number is compared. So any other number (for example `133`) is just a unique attachment identifier for a specific part.

The conventions currently used in the configs:

| Type | What it is |
|---|---|
| 0 | Picatinny: most scopes, laser sights, rails |
| 1 | weaver |
| 2 | dovetail |
| 3 | G3 mount |
| 4–7 | pistol and machine gun adapters |
| 80 | rail extensions `atch_plnk_ext_*` |
| 90–94 | magazines: 90 AK, 92 5.56 NATO, 93 7.62x51, 94 SVU |
| 100, 200 | tactical grips |
| 101–149 | unique modules for specific weapon models |
| 500–505 | silencers |
| 65534 | `[unused_slot_type]` — "doesn't go anywhere" |
| 99999 | old `wpn_addon_scope*` sections — effectively "doesn't go anywhere" |

Before using a new unique type, it is worth checking by searching the configs, so you don't get accidental compatibility with someone else's addon.

The value `65535` (`eNone`) goes to an addon without `slot_type` and to a nested slot without an explicit type and without `provided_slot_type`. Because of the strict equality, such an addon is compatible with such a slot, so for "doesn't go anywhere" use not `65535` but your own number (for example `65534`). Values above 65535 don't fit into `u16` and are truncated (`99999` becomes `34463`).

For convenience, `weapon_addons.ltx` has template sections for inheritance: `[picatinny_slot_type]` (`slot_type = 0`, `provided_slot_type = 0`), `[weaver_slot_type]`, `[dovetail_slot_type]`, `[attachment]`, `[attachment_pica]`, `[lsa]`, `[colim]`.

## Slot addon whitelist

For a root slot, you can explicitly list which addons are allowed to be put into it:

```ini
; key: <slot_name>_addons, values are addon sections separated by commas
slot_mag_addons = atch_552_mag_20_1,atch_hk416_mag_30_1,atch_scar_556_mag_30_1
```

If a slot has no list, the slot is open to any addons compatible by type. If it has one, the addon must:

- match by `slot_type`
- and at the same time be in the list (an exact match of the section name)

The key is searched in the weapon section, and then in the section the slot lines were taken from (`parent_section`, see above).

The whitelist works **only for root weapon slots**. Nested addon slots have no whitelist: for them, compatibility is determined by type only.

### Extra addon transforms on a specific weapon

```ini
; the addon model scale, HUD only
atch_hk416_mag_30_1_scale  = 1.250000
; xyz shift relative to the attachment point, on the HUD and on the world model
atch_hk416_mag_30_1_offset = 0.003000,0.000000,-0.011500
```

- `<addon_section>_scale` is read from the weapon section for any addon, but applied only to the HUD model
- `<addon_section>_offset` is read **only for addons listed in some `<slot>_addons`** of this weapon; for the others the key is ignored

This is handy when the same magazine must be fitted to different weapon models.

## Addon section

An addon of the new system is a section that inherits `[addon]`. The keys the system reads:

| Key | Type | Default | What it does |
|---|---|---|---|
| `visual` | path | required | the addon model; it must have a skeleton (kinematics) |
| `addon_type` | string | required for default addons | the addon role, see below |
| `slot_type` | `u16` | `65535` | which slot type the addon goes onto |
| `provided_slot_type` | `u16` | `65535` | the default type of nested slots |
| `slot_<N>` | `u16` | — | the type of a specific nested slot `slot_<N>`, overrides `provided_slot_type` |
| `has_ort` | bool | false | the addon has a left and a right orientation |
| `visual_right` | path | — | the model for the right orientation (with `has_ort`) |
| `inverted_attachment` | bool | false | zeroes the inherited aiming roll for the addon and its children |
| `inv_weight` | float | required | added to the weapon weight |
| `inv_name` | string id | — | the addon name in the attach and detach menu |
| `mag_type` | string | — | for an addon in `slot_mag`: the reload animation suffix `anm_reload_<mag_type>_N` |
| `grip_type` | string | — | for an addon in `slot_tac_grip`: the reload animation suffix `anm_reload_<grip_type>[_<mag_type>]_N` |
| `ammo_mag_size` | `u32` | — | changes the weapon's magazine capacity |
| `scope_texture`, `scope_dynamic_zoom`, `scope_zoom_factor`, etc. | — | — | scope parameters, see "Aiming" |
| `laser_*` | — | — | laser sight parameters, see [Laser sights and the laser dot](../laser_sights/) |
| `attachment_occupy_groups`, etc. | — | — | conflict zones, see [Conflict zones](../conflict_zones/) |

Note that the key `slot_<N>` means different things depending on the section. In an **addon** section, this number is the type of a nested slot. In a **weapon** section, it is a section name — the slot's default addon.

### `addon_type`

| Value | Meaning |
|---|---|
| `base_scope` | a scope; the default value from the `[addon]` section |
| `colim_scope` | a collimator scope; affects the choice of the main aiming point |
| `lsa` | a laser sight / tactical module; a separate priority in the automatic slot choice |
| `attachment` | a structural part: a rail, an adapter, a handguard, a magazine, a grip |
| `silencer` | a silencer: sets the weapon's silencer flag and loads its coefficients |

`addon_type` determines whether the weapon counts as "with a scope" (`mainScopeSlotIsBusy`). A weapon counts as with a scope if:

- any installed addon has `scope_texture`
- or a root slot with zero roll holds an addon whose `addon_type` is neither `silencer` nor `attachment`
- or such a slot holds an `attachment` that has a child that is neither `attachment` nor `silencer`

When a weapon counts as with a scope, `weapon_is_scope()` returns `true`, the weapon's `wpn_scope` bone is hidden, and the price of the main scope (or `wpn_addon_scope`) is added to the weapon price. So all structural parts (magazines, grips, covers) must get `addon_type = attachment`.

## Nested addons

An ordinary addon can not only occupy a slot but also open new slots for other addons itself.

It works like this:

- in the addon model, bones named strictly `slot_1`, `slot_2`, and so on are searched, in a row up to the first missing number
- for each found bone, a nested slot with the same name is created
- the slot transform is the bone transform (on both the HUD and the world model; there is no separate `_world` for nested slots)
- the slot type is taken from `slot_<N>` in the addon section, otherwise from `provided_slot_type`, otherwise `65535`

There are no named nested slots (`slot_mag` and the like). Nested slots are not stored in the save: they are rebuilt from the model bones each time an addon is installed.

So:

- an upper rail can have its own scope slot
- a handguard can have its own slots for extra equipment
- an adapter can become an intermediate link for installing other equipment

An example of an addon with different types of nested slots:

```ini
[atch_ks23_barrel_1]:addon
addon_type          = attachment
; the model's slot_1 accepts an addon with slot_type = 149, slot_2 — with slot_type = 501 (silencer)
slot_1              = 149
slot_2              = 501
; the type for the other slot_N bones, if there are any
provided_slot_type  = 149
```

## Addon orientation

An addon with `has_ort = 1` can be put in the left or the right orientation (for example, a side mount):

```ini
[plnk_1]:attachment_pica
; the model for the left orientation and for the world model
visual          = dynamics\weapons\wpn_addon_world_models\atch_plnk_1_left
; the model for the right orientation, loaded when "right" is chosen
visual_right    = dynamics\weapons\wpn_addon_world_models\atch_plnk_1_right
has_ort         = 1
```

- in the context menu, such an addon gets two items for each slot: L and R (`st_attach_ort_l`, `st_attach_ort_r`)
- with drag&drop, the orientation is chosen automatically and only for `plnk_*` sections: a slot roll below -1 rad means right, otherwise left
- in default addons, the orientation is set by the suffix `|left` or `|right` (only for nested slots)

## Default addons

The system can automatically spawn starting addons set in the weapon config. `SpawnDefaultAddons()` does this on the weapon's `net_Spawn`, **once per instance lifetime**: the flag `default_addons_was_loaded` is written to the save, so after the player removes the addons, they don't appear again.

### Root slots

```ini
; the key is the root slot name, the value is the addon section
slot_mag    = atch_ak_mag_30_1
slot_cover  = atch_74u_cover_1
slot_1      = atch_groza_upper
```

- orientation is not supported for root slots: `секция|left` fails the section existence check and is silently skipped
- an addon is installed only if the slot is free and the addon passes the slot whitelist
- if the section doesn't exist or the value is empty, the key is silently skipped (the reset `slot_X = none` works this way too)

### Nested slots

For nested slots, the key is the full path from the root slot through all addons and slots:

```ini
; <root_slot>.<addon>.<slot>[.<addon>.<slot>...] = <section>[|left|right]

; the atch_plnk_zenit_b12_pica rail into the second slot of the handguard sitting in slot_cev_down
slot_cev_down.atch_74u_cev_down_pica_1.slot_2                 = atch_plnk_zenit_b12_pica
; the plnk_1 mount with right orientation into the first slot of the same handguard
slot_cev_down.atch_74u_cev_down_pica_1.slot_1                 = plnk_1|right
; the kemper scope into the first slot of the plnk_1 mount (the third nesting level)
slot_cev_down.atch_74u_cev_down_pica_1.slot_1.plnk_1.slot_1   = kemper
```

The full path guarantees the key is unique, even if the weapon has two identical addons in different places. Orientation: no suffix means none, `left` means left, any other value means right.

Traversal order:

1. Default addons of root slots are installed
2. For each addon with nested slots, the path keys are searched
3. Found addons are installed, and their nested slots are checked too
4. The process repeats while new addons appear in the tree

Thanks to this, you can describe a fully assembled base weapon configuration in advance.

### What is not checked when defaults spawn

Default addons are installed directly, bypassing `CanAttach`, so the author is responsible for config correctness:

- **a `slot_type` match doesn't block installation**: the addon is still installed, but a warning is written to the log (once per "weapon + slot" pair): `! [AttachmentSystem] [<weapon>]: default addon [<addon>] has slot_type N, but slot [<slot>] has type M`. After removal, the player can't put such an addon back, so the warning must be fixed in the config
- slot occupancy is not checked for nested slots
- conflict zones are not checked
- defaults are read only from the weapon section itself (with ltx inheritance taken into account), but not from `parent_section`
- a non-existent section in the path key of a nested default crashes the game on `R_ASSERT`

## `dont_detachable_slots`

```ini
; root slot names separated by commas
dont_detachable_slots = slot_mag, slot_cover, slot_cev_down, slot_grip, slot_dtk
```

This prop is needed for the mandatory structural parts of a weapon, without which the weapon must not stay "bare": the receiver cover, the magazine, the barrel, and other base load-bearing modules.

Its meaning is:

- an addon in such a slot can't be removed by hand so that the slot stays empty
- but an addon in such a slot can be replaced with another compatible addon

Where it is taken into account:

- the "detach" item is not shown in the context menu
- quick weapon disassembly skips such an addon
- removing addons before an upgrade skips such an addon
- automatic detach when resolving conflicts: if the conflicting addon is in a non-detachable slot, the attach of the new addon is rejected

Implementation details (`CWeapon::IsAddonCanBeDetached`):

- it works **only on root slots**; nested slots can't be protected
- names are compared in full, and spaces around commas are allowed
- an empty value or `none` removes protection from all slots (handy for canceling an inherited list)
- without `use_attachment_system`, any addon counts as non-removable

## How an addon gets into a slot

There are three ways.

### Context menu

The player chooses the slot. The menu is built only for weapons in inventory slots 2 and 3 (the main weapon):

- all available slots (root and nested) with a suitable type are shown, including occupied ones — for them there is a "replace" item (`st_attach_replace_addon`)
- for root slots, the whitelist is also applied
- for addons with `has_ort`, there are two items per slot
- the slot name in the menu is a localization string id (`StringTable().translate(slot_name)`). The strings `slot_1`..`slot_16` and all named slots (`slot_mag`, `slot_dtk`, and so on) are in `configs\text\<lang>\ui_st_inventory.xml`. For a numbered slot above 16, you need to add a string, otherwise the menu shows the raw name

### Drag&drop and NPCs

The slot is chosen by `CWeapon::DeterminateParentSlotForAddon()`. This is not a generic algorithm but a hard-coded priority by the names `slot_1`..`slot_5`, the section prefixes `plnk_` / `atch_`, and the addon type:

1. A scope (`scope_texture`): the weapon's free `slot_1` → `slot_1` of a `plnk_*`/`atch_*` addon → occupied variants of the same (for the player only, with replacement)
2. `lsa`: `slot_3` → `slot_2` → `slot_1` and `slot_2` of `plnk_*` → the last free root slot → the last free nested slot
3. A `plnk_*` section: `slot_2` → `slot_3` → `slot_4` → `slot_5` → the last free root slot → a free nested slot
4. Others: `slot_1` → `slot_1`/`slot_2` of `plnk_*` → `slot_2`..`slot_5` → the last free root slot → a free nested slot

"Last" here means in alphabetical order of the slot name. Drag&drop can replace an occupied slot only for a scope in `slot_1`. If you need a specific slot (magazine, muzzle device, named slots), it is more reliable to use the context menu.

### Lua

`weapon_addon_attach(item)` chooses the slot with the same algorithm as drag&drop (see the section "Scripts and NPCs").

## Replacing an occupied slot

If a slot is already occupied and the attach goes into the same slot, the old addon is removed (together with its children), and then the new one is put in its place.

Before removal, the engine checks everything that could reject the new addon: the slot whitelist and conflict zones (`CWeapon::CanReplaceAddonInSlot`). The replaced addon and its children don't count as conflicts in this check — they are removed in any case. If the new addon doesn't pass the check, the old one stays in place, so a slot from `dont_detachable_slots` can't be left empty.

## How detach works

If the addon being removed is itself a container for other addons, its child elements are removed first, recursively.

This means:

- you can't get a "hanging" scope without a parent rail
- you can't leave a child module after its base is removed

Each removed addon, including children, is spawned as a separate item in the weapon owner's inventory.

## How the structure is stored

The system stores not just a list of addons but a tree of links. For each addon, `CWeapon::save/load` writes:

- the section and `addon_type`
- the name of the slot it sits in, and the orientation
- its own `id` and `parent_id` (`0` — the addon sits directly on the weapon; ids are issued starting from 1)
- `has_scope_texture`, `provided_slot_type`, `has_ort`, `scope_dynamic_zoom`, the presence of `ammo_mag_size`, and the flag `was_inited_in_default_slots`

`default_addons_was_loaded` is also written.

This allows:

- to assemble complex chains correctly
- to know exactly where a specific module is installed
- to recursively remove child elements when the parent is detached

Important: the tree is stored **only in the object's client data** (`save/load`). The server entity `CSE_ALifeItemWeapon` and `net_Export` have only the old `addon_flags`. So anything that re-creates a weapon by section or copies it through the server entity loses the addon tree (only the defaults remain), for example:

- `alife():clone_weapon` and `clone_addons` — copy only the flags
- packing the offline squad inventory in `sim_squad_scripted.script` — the weapon is re-created by section
- `azazel_mode.script`, creating an actor for cutscenes in `xr_effects.script`

A save can survive config edits. If on load the addon section no longer exists, the weapon or the parent addon no longer has its slot, or the parent was not restored, the addon (with its children) is dropped with the log message `! [AttachmentSystem] [<weapon>]: saved addon [<addon>] in slot [<slot>] is dropped: <reason>`. The item disappears, so it is better not to delete or rename slots in already released content.

## How the system affects visuals

After an attach or detach, the system updates:

- the composition of addon models
- addon initialization and HUD offsets
- world model offsets
- the availability of extra aiming modes
- data for the inventory icon (see [Dynamic weapon inventory icons](../dynamic_inventory_icons/))

Of the weapon bone visibility, the system changes only the `wpn_scope` bone: it is hidden when the weapon counts as with a scope. There is no separate key for hiding weapon bones for a specific addon.

Weapon props related to visuals:

```ini
; a common shift of all root addons on the world model: x, y, z, roll (rad)
attachment_system_offset_on_world_model = 0.0696240,-0.1344130,0.1806356,0.0
```

## How the system works with aiming

The addon model bones the system uses:

- `wpn_scope` — the main aiming point
- `wpn_scope_2` — the secondary aiming point; its presence automatically enables the second zoom mode
- `dot` — the laser sight source; the bone itself is hidden, and the second zoom mode is enabled

In the second zoom mode, the mouse wheel switches addons with a secondary point. The weapon's main scope is chosen among the installed addons; `colim_scope` affects the choice of the main point.

If an addon became the main scope, the scope parameters are read from its section: `scope_texture`, `3d_fov`, `3d_zoom_factor`, `scope_reticle_sfp`, `scope_zoom_factor` (default 83.3), `scope_zoom_factor_alt` (73), `scope_nightvision`, `scope_dynamic_zoom`, `scope_zoom_steps`, `min_zoom_k`, `scope_alive_detector`, `scope_inertion_factor`.

The mark of optics is the mere presence of the `scope_texture` key in the addon section, even if the value is `none`.

Props for aiming setup:

- in the weapon's HUD section: `aim_hud_correct_offset_pos` / `_rot` (and the `_16x9` variants) — the correction for "first line" addons, that is, the chain from the root `slot_1`
- in the weapon's HUD section: `aim_hud_correct_alt_offset_pos` / `_rot` (and `_16x9`) — the correction for the other addons
- in the weapon section: `apply_anchor_transform = true` — take the hands anchor rotation into account when computing the aiming point (the default is `false`)
- in the addon section: `inverted_attachment = true` — don't inherit the parent's roll

So the same attachment tree affects not only the weapon model but also the in-game UX while aiming.

### Shot kick while aiming with a 3D scope

The shot animation on the HUD moves the hands root bone (`bip01` / `lead_gun`) 1–15 cm toward the camera within 1–3 frames. While aiming, the 3D scope eyepiece sits a few centimeters from the camera, so this shift looks like a sharp "swelling" of the scope on every shot. With a 2D reticle (`g_3d_scopes 0`), the HUD is not drawn in zoom, and the kick is not visible.

Two things work against it.

**1. A separate shot animation through the scope.** In zoom with a scope installed (`IsScopeAttached()`: an addon in the main scope slot, an old-scheme scope, or a built-in one), the engine first looks for the OGSR keys in the HUD section:

| Key | When it plays |
|---|---|
| `anm_shots_aim_scope` | a shot in zoom with a scope |
| `anm_shots_last_aim_scope` | the last round in zoom with a scope |
| `anm_shots_aim_scope_w_gl` | the same with an underbarrel launcher installed (not in launcher mode) |
| `anm_shots_last_aim_scope_w_gl` | the last round with an underbarrel launcher; read only if the weapon has `anm_shot_w_gl_l` |
| `anm_shots_when_aim_last` | the last round in any zoom (after `anm_shots_aim_l`) |
| `anm_shots_last` | the last round from the hip (after `anm_shot_l`) |

The search order on the last round: `anm_shots_last_aim_scope` → `anm_shots_aim_l` → `anm_shots_when_aim_last` → `anm_shots_aim_scope` → `anm_shots_aim` → `anm_shot_l` → `anm_shots_last` → `anm_shots`. On the other rounds: `anm_shots_aim_scope` → `anm_shots_when_aim` → `anm_shots_aim` → `anm_shots`. Without the new keys, the behavior is the same as before.

```ini
[wpn_ak74u_n1_hud]:hud_base
anm_shots           = ak105_sp_shoot, shoot          ; from the hip: lead_gun moves toward the camera by about 1.2 cm
; in zoom with a scope: the same pose, a kick of about 0.3 cm; the second name is the weapon model animation, as in anm_shots
anm_shots_aim_scope = ak105_sp_shoot_scope, shoot
```

The first frame of such an animation must match the `anm_idle_aim` pose, otherwise the weapon jumps at the start of the shot. An example of the mistake: `ump45_shoot_scope` and `pp2000_shoot_scope` are made for a different rig (a shift of 28 and 13 cm), so in `w_ump45.ltx` and `w_pp2000.ltx` these keys are commented out.

**2. Kick damping in the engine.** For weapons without an aiming animation (half of the HUD sections don't have one, and the hip `anm_shots` plays in zoom), the engine damps the kick itself. Every frame it compares the hands anchor bone (`ancor_0` from the hands section, usually `lead_gun`) in the current pose and in the static aiming pose (the first frame of `anm_idle_aim`), and shifts the whole hands model so that only the share `factor` of the "rest → animation" path remains. The weapon hangs on the anchor and moves together with the hands, so the hands don't come off it.

Only the start of the shot animation is damped — the kick itself. The count goes from the animation start by animation time (taking `anm_*` speed and OMF speed into account): until `kick_time` the kick is fully damped, then over `kick_fade` the factor smoothly (smoothstep) returns to 1, and after that the bolt cycling and the return play as they are. So bolt-action weapons need no separate logic: their bolt starts moving no earlier than 300 ms. If another animation replaced the shot animation before the end of the window, the fade finishes in real time, without a jump.

The effect is multiplied by the aiming factor (`m_fZoomRotationFactor`), so it turns on and off smoothly when entering and leaving zoom. It doesn't work in underbarrel launcher mode and on monolithic HUDs (without `item_visual`).

Keys (all optional):

```ini
; example: the values match the defaults
[wpn_svds_hud]:hud_base
; the share of the kick that remains: 0 - no kick, 1 - as in the animation (otherwise the cvar hud_shot_aim_factor)
shot_aim_hud_factor    = 0.3
; ms of animation time from the shot start while the kick is fully damped (otherwise hud_shot_aim_kick_time)
shot_aim_hud_kick_time = 150
; ms of the smooth return to the animation after the window (otherwise hud_shot_aim_kick_fade)
shot_aim_hud_kick_fade = 100

[wpn_addon_scope_susat]
; in the scope addon section: overrides the weapon's shot_aim_hud_factor while this scope is the main one
; (the eyepiece is closer to the eye - the factor is smaller)
shot_aim_hud_factor    = 0.2
```

The priority of `factor`: the main scope section → the weapon's HUD section → `hud_shot_aim_factor`. `kick_time` and `kick_fade` are read only from the HUD section, otherwise from the console.

Console commands (saved in `user.ltx`):

| Command | Default | What it does |
|---|---|---|
| `hud_shot_aim_mode` | `1` | `0` — off, `1` — 3D scopes only (`g_3d_scopes` is not `0` and a scope is installed), `2` — any aiming, including iron sights and collimators |
| `hud_shot_aim_factor` | `0.3` | the share of the kick that remains, `0..1` |
| `hud_shot_aim_kick_time` | `150` | the full damping window, ms of animation time, `0..2000` |
| `hud_shot_aim_kick_fade` | `100` | the smooth return after the window, ms, `0..1000` |

The default values were chosen from measuring the `.omf` files of all HUD sections with a shot animation: the 150 + 100 ms window covers the `lead_gun` shift peak and the main return, and ends before the bolt cycling starts on bolt-action weapons (the earliest is 300 ms on the Winchester 1873).

Code: `xrGame\player_hud.cpp` (`attachable_hud_item::shot_aim_kick_weight`, `player_hud::apply_shot_aim_kick`), animation choice — `CWeaponMagazined::PlayAnimShoot` and `CWeaponMagazinedWGrenade::PlayAnimShoot`. Details and the check log: `plans\weapons\scope_shot_kick.md`.

## Magazines

A magazine is an ordinary addon in the `slot_mag` slot with `addon_type = attachment`:

- `ammo_mag_size` in the magazine section changes the weapon's magazine capacity; when the capacity changes, the rounds in the weapon are zeroed. While such an addon is installed, the `ammo_class` upgrade is unavailable
- `mag_type` sets the reload animation suffix: `anm_reload_<mag_type>_N`; together with the `grip_type` of a tactical grip in `slot_tac_grip` — `anm_reload_<grip_type>_<mag_type>_N`. If there is no animation with the suffix, the next one by priority is used, down to the plain `anm_reload_N`
- for animations with two magazines, a slot with two bones is used (see "Two bones and `_offset_2`")
- `slot_mag` is usually added to `dont_detachable_slots` and limited by the `slot_mag_addons` whitelist

## Weight and price

- the weapon weight includes `inv_weight` of all installed addons (a silencer of the new system is counted once)
- only the price of the main scope and the price of the silencer are added to the weapon price; the prices of the other addons in the tree are not summed. If the weapon counts as with a scope but has no main scope, the price of the `wpn_addon_scope` section is used. The scope price is added only if the weapon has a non-empty `scopes` (in the configs it is usually `scopes = wpn_addon_scope`)

## Scripts and NPCs

All the system logic is written in C++. There is no Lua API for working with the addon tree (the addon list, slots, `parent_id`, compatibility or conflict checks).

The existing exports and their behavior on a weapon with `use_attachment_system`:

- `weapon_addon_attach(item)` — for an addon of the new system, first chooses the slot and the parent through `DeterminateParentSlotForAddon` (like drag&drop), then calls `CanAttach` and `Attach`. If there is no suitable slot, it writes an error to the Lua log and does nothing
- `weapon_addon_detach(section)` — removes from the tree the first addon with this section that can be removed (`dont_detachable_slots` is taken into account), together with its children; the items go to the inventory. If an addon with this section is only in a non-removable slot, nothing happens. If this section sits on the weapon several times, which instance is removed is undefined
- `weapon_is_scope()` — returns the "weapon with a scope" flag (see `addon_type`)
- `CUIDragDropListEx:AddWeaponAttachments(weapon_section)` — used by the Faction Editor for the addon list. It takes into account all root slots (numbered, named, from `parent_section`) with their whitelists, and then adds the addons that fit the slots of the addons already in the list (by `provided_slot_type` and `slot_N`). Model bones are not loaded for this, so an addon with `provided_slot_type` but without `slot_N` bones still expands the list

NPCs:

- `gm_armament.script` gives NPCs weapons and addons as separate items (the format `wpn_x|addon1|addon2` in `misc\armament\*.ltx`), sorting them so that `attachment` goes first, then scopes, then the rest, then `lsa`
- the engine itself attaches the addons when the item is picked up (`on_after_take_scope`): the slot is chosen through `DeterminateParentSlotForAddon`, and `CanAttachWithoutEviction` allows installation only if the slot is free and there are **no** conflicts at all (even `detach`). NPCs don't push out default addons, and an unsuitable addon stays in the backpack
- traders and technicians don't get addons attached, and the addons stay as goods
- the actor has no auto-attach

## How the system is compatible with the old scheme

If `use_attachment_system` is off, the old logic is used:

- ordinary attachable scope, silencer, grenade launcher through `addon_flags` and `*_status`
- without a tree of nested addons
- without dynamic nested slots

Even with the system on, the underbarrel grenade launcher and `WP_SILEN` items work by the old scheme (see "How the system is enabled").

This is important for backward compatibility of old content.

## How the system relates to conflict zones

Conflict zones are an add-on on top of the attachment system.

First, the attachment system determines:

- exactly where the addon goes
- who its parent is
- which slots are already occupied

And only then the conflict logic decides:

- whether it can coexist with the already installed addons
- whether the conflicting module must be removed automatically
- whether the attach must be forbidden

That is, conflict zones don't replace the attachment system but work on top of it. For details, see the section [Addon and slot conflict zones](../conflict_zones/).

## Full examples from the configs

### AKS-74U: named slots and a deep chain

`configs\weapons\AR\w_ak74u_n1.ltx`, the sections `wpn_ak74u_n1` and `wpn_ak74u_n4`:

```ini
[wpn_ak74u_n1]
use_attachment_system                   = true
; a shift of the root addons on the world model
attachment_system_offset_on_world_model = 0.0696240,-0.1344130,0.1806356,0.0
; the magazine is bound to the mag bone and has a separate transform for the world model
addon_slot_mag_offset                   = 90,-0.001374,0.096419,-0.046630,0.000000,0.000000,0.000000,mag
addon_slot_mag_offset_world             = -0.0743740,0.2324190,-0.2241300,0.000000,0.000000,0.000000
addon_slot_dtk_offset                   = 111,-0.001374,0.070182,0.313364,0.000000,0.000000,0.000000
addon_slot_grip_offset                  = 102,-0.001374,0.034711,-0.001724,0.000000,0.000000,0.000000
addon_slot_cover_offset                 = 109,-0.000650,0.071256,-0.034456,0.000000,0.000000,0.000000
addon_slot_cev_down_offset              = 108,-0.001065,0.081699,0.181177,0.000000,0.000000,0.000000
; side "dovetail"
addon_slot_1_offset                     = 2,-0.023962,0.057288,0.044275,0.000000,0.000000,0.000000
; the bolt handle attachment moves together with the zatvor bone
addon_slot_bh_offset                    = 121,0.020044,-0.006309,0.024459,0.000000,0.000000,0.000000,zatvor
; these parts can only be replaced
dont_detachable_slots                   = slot_mag, slot_cover, slot_cev_down, slot_grip, slot_dtk
; default addons of the root slots
slot_mag                                = atch_ak_mag_30_1
slot_dtk                                = atch_ak_dtk_1
slot_grip                               = atch_saiga12_grip_1
slot_cover                              = atch_74u_cover_1
slot_cev_down                           = atch_74u_cev_down_1

[wpn_ak74u_n4]:wpn_ak74u_n1
; replace the root slot defaults with Picatinny rail versions
slot_cover                              = atch_74u_cover_pica_1
slot_cev_down                           = atch_74u_cev_down_pica_1
; atch_74u_cev_down_pica_1: slot_type = 108, provided_slot_type = 0 - its slot_1..slot_3 bones become slots of type 0
slot_cev_down.atch_74u_cev_down_pica_1.slot_2                 = atch_plnk_zenit_b12_pica
slot_cev_down.atch_74u_cev_down_pica_1.slot_1                 = plnk_1|right
slot_cover.atch_74u_cover_pica_1.slot_1                       = compm4s
; a scope on the plnk_1 mount that sits on the handguard
slot_cev_down.atch_74u_cev_down_pica_1.slot_1.plnk_1.slot_1   = kemper
```

### RU-556: a magazine on two bones and a whitelist

`configs\weapons\AR\w_ru556.ltx`:

```ini
; magazines of type 92 (5.56 NATO), two bones for the reload animation
addon_slot_mag_offset       = 92,0.002087,0.082131,-0.047899,0.000000,0.000000,0.000000,magazine,magazine2
addon_slot_mag_offset_2     = 0.0141174,0.004160,0.024961,0.000000,0.000000,0.000000
addon_slot_mag_offset_world = -0.010000,0.0224999,0.04670000,0.000000,0.000000,0.000000
dont_detachable_slots       = slot_mag, slot_tac_grip
slot_mag                    = atch_552_mag_20_1
; of all magazines of type 92, keep only the ones suitable for this model
slot_mag_addons             = atch_552_mag_20_1,atch_hk416_mag_30_1,atch_scar_556_mag_30_1,atch_ar_mag_40_1,atch_mag_556x45_60_1,atch_mag_556x45_100_1
; fitting someone else's magazines to the model
atch_hk416_mag_30_1_scale   = 1.250000
atch_hk416_mag_30_1_offset  = 0.003000,0.000000,-0.011500
```

### Groza: conflict zones

See the example in the section [Addon and slot conflict zones](../conflict_zones/).

## Known limitations

Features of the current implementation to keep in mind when setting up content:

- numbered weapon slots and the addon's `slot_N` bones must go in a row without gaps
- bones in a slot line are written without spaces
- rotations in slot lines are in radians
- default addons are not blocked by slot type (only a log warning) and don't check conflicts
- nested slots have no whitelist, no `_world`, and no second bone
- `dont_detachable_slots` works only for root slots
- an attach refusal (a conflict, a non-detachable addon) is not shown to the player: the menu item is there, the sound plays, but the addon stays in the inventory; the reason is written only to the log with the prefix `[AttachmentSystem]`
- the addon tree is lost when a weapon is re-created by section and when it is copied through the server entity
- an addon from a save whose slot or section disappeared from the configs is dropped on load

## When to use this system

Use it if:

- the weapon has more than one or two real assembly variants
- you need nested rails, adapters, or containers
- it is important to control module compatibility at the slot level
- an exact visual assembly on the model is required

If a weapon uses only the simple old scheme "scope, silencer, underbarrel launcher", without nested modules, you can keep the old system.
