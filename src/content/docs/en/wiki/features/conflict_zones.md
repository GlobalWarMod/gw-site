---
title: "Addon and slot conflict zones"
description: "The conflict zone system works as part of useattachmentsystem and solves two tasks: it determines whether a new addon conflicts with the installed ones, and if there is a conflict, either automatically removes the old addon or…"
sidebar:
  order: 29
importedUpdated: 2026-11-09
---

## Summary

The conflict zone system works as part of `use_attachment_system` and solves two tasks: it determines whether a new addon conflicts with the installed ones, and if there is a conflict, it either automatically removes the old addon or forbids the attach.

The main logic lives in `xrGame\Weapon.cpp` (`GetAddonConflictDesc`, `CollectAddonConflicts`, `RemoveChildAddonConflicts`, `ResolveAddonConflictsBeforeAttach`, `CanAttachWithoutEviction`) and is called from the attach path `CWeaponMagazined::AttachAttachment` in `xrGame\WeaponMagazined.cpp`.

Conflicts are checked only for addons of the new system (class `WP_SCOPE`, descendants of `[addon]`). `WP_SILEN` items and underbarrel launchers follow the old scheme without conflicts.

## Example: Groza

Right now, conflict zones are used in one place — the OTs-14 "Groza" (`configs\weapons\AR\w_groza.ltx`, `configs\weapons\weapon_addons.ltx`). A handguard with a Picatinny rail doesn't let you put a scope into its slot while the stock upper with a grip is on the weapon:

```ini
[wpn_groza]
use_attachment_system   = true
addon_slot_1_offset     = 133,0.000000,0.000000,0.000000,0.000000,0.000000,0.000000,addon_1
addon_slot_2_offset     = 135,0.000000,0.000000,0.000000,0.000000,0.000000,0.000000,addon_2
addon_slot_3_offset     = 136,0.000000,0.000000,0.000000,0.000000,0.000000,0.000000,addon_3
slot_1                  = atch_groza_upper
slot_2                  = atch_groza_cev_up_1
slot_3                  = atch_groza_grip_1
; slot_1 is not in the list: the upper can be removed, so detach will work on a conflict
dont_detachable_slots   = slot_2, slot_3

[atch_groza_upper]:addon
addon_type              = attachment
slot_type               = 133
provided_slot_type      = 134
; the upper with the grip occupies the space above the handguard
attachment_occupy_groups = groza_upper_handle_space

[atch_groza_cev_up_2]:addon
addon_type              = attachment
slot_type               = 135
provided_slot_type      = 0
; everything placed into the nested slot_1 of this handguard conflicts with the space of the upper's grip
slot_1_conflict_groups  = groza_upper_handle_space
; on a conflict, the upper is removed automatically
slot_1_conflict_mode    = detach
```

What happens: the player puts a scope into `slot_1` of the handguard `atch_groza_cev_up_2`. For the new scope, `conflict_groups` is taken from the handguard's section (`slot_1_conflict_groups`), and for the already installed upper, `occupy_groups` is taken from its own section. The groups intersect, the mode is `detach`, and the upper's slot is removable — the upper goes to the inventory, and the scope is installed.

## Supported props

At the level of the addon's own section:

- `attachment_occupy_groups`
- `attachment_conflict_groups`
- `attachment_conflict_mode`

At the level of overrides in the weapon section, its `parent_section`, or the addon container:

- `<slot_name>_occupy_groups`
- `<slot_name>_conflict_groups`
- `<slot_name>_conflict_mode`
- `<addon_section>_occupy_groups`
- `<addon_section>_conflict_groups`
- `<addon_section>_conflict_mode`

Here `<slot_name>` is the name of the slot the addon is placed into (or sits in): `slot_1`, `slot_mag`, and so on; `<addon_section>` is the section of the addon itself.

Examples:

- `slot_1_conflict_groups = groza_upper_handle_space`
- `slot_1_conflict_mode = detach`
- `attachment_occupy_groups = groza_upper_handle_space`

Groups are set as a comma-separated list:

- each name is lowercased, so group comparison is case-insensitive
- spaces around names are trimmed
- empty items are dropped

Supported modes:

- `detach`
This is the default mode when nothing is set.
- `deny`
If at least one of the conflicting sides has mode=`deny`, the attach is forbidden.

The mode value is lowercased, so `Deny` and `DENY` also work as `deny`. An empty value and any unknown value work as `detach`.

## How the system reads the config

A `SAddonConflictDesc` is built for each addon:

- `occupy_groups`
- `conflict_groups`
- `conflict_mode`

The section search order is:

1. `override_section`, if there is one. For an addon in a nested slot, it is the section of its **direct** parent container. An addon in a root slot has none.
2. The current weapon section `m_section_id`
3. The weapon's `parent_section`, if it is set
4. A fallback to the addon's own section: `attachment_occupy_groups`, `attachment_conflict_groups`, `attachment_conflict_mode`

Inside each of sections 1–3, the priority is:

1. `<slot_name>_*`
2. `<addon_section>_*`

Important: each of the three fields is looked up through this chain **independently**. A found `slot_1_conflict_groups` overrides only `conflict_groups`, while `occupy_groups` and `conflict_mode` keep being searched further and can come, for example, from the addon's own `attachment_*`. Likewise, inside one section you can combine `slot_X_conflict_groups` and `<addon_section>_occupy_groups`.

This matters for nested slots too: a slot-based override for a nested slot can be not only in the weapon section but also in the section of the parent container addon.

Things to keep in mind:

- **An override in the weapon section by slot name doesn't tell levels apart.** The key `slot_1_conflict_groups` in the weapon section applies both to the root `slot_1` and to the nested `slot_1` of any container, unless the container overrode this field itself. To make a rule affect only one container, put it in the container's section.
- **An empty value is also an override.** The line `slot_1_occupy_groups =` (with no value) counts as found and gives an empty list, which means it "zeroes" the addon's `attachment_occupy_groups`. Likewise, an empty `*_conflict_mode =` overrides the addon's mode and gives the default mode `detach`.

## How a conflict is determined

The check is symmetric:

- `lhs.conflict_groups` intersects with `rhs.occupy_groups`
- or `lhs.occupy_groups` intersects with `rhs.conflict_groups`

The meaning is:

- `occupy_groups` says "I occupy this space"
- `conflict_groups` says "I can't exist next to this space"

So it is enough for one side to "occupy" and the other to "conflict" with the same group. Two addons that both only "occupy" a group don't conflict.

## How attach works

The path is:

1. In `CWeaponMagazined::Attach`, the engine first checks whether the same slot is already occupied. If it is, this is an ordinary replacement in the same slot and is not part of conflict groups: `CanReplaceAddonInSlot()` runs steps 2–11 in advance without removing anything, and it doesn't count the replaced addon and its children as conflicts. If the replacement would be rejected, the attach is aborted and the old addon stays in place. Otherwise, the old addon (with its children) is removed.
2. In `AttachAttachment`, the whitelist `<slot>_addons` is checked for a root slot.
3. `ResolveAddonConflictsBeforeAttach(...)` is called.
4. The new addon gets its conflict desc.
5. If the new addon has neither `occupy_groups` nor `conflict_groups`, the conflict system does nothing.
6. The new addon is compared with all installed ones, except **all of its ancestors** — the direct parent (`parent_id`) and further up the chain to the weapon. The addon rests on this whole chain, so a container can't conflict with what sits on it, and removing any ancestor would also remove the target slot itself.
7. For installed nested addons, the desc is also built with their parent container in mind. Installed addons with empty groups are skipped.
8. Each found conflict is added to a list, and the `deny` flag is accumulated right away.
9. `RemoveChildAddonConflicts()` removes from the list the addons that already have **any** ancestor in the list (along the whole `parent_id` chain). This avoids extra detaches along the chain: the children are removed together with the ancestor.
10. If the `deny` flag is set, the attach is aborted. The flag also counts conflicts that were removed at step 9.
11. Otherwise, the engine checks whether **all** conflicting addons can be removed (`IsAddonCanBeDetached`). If at least one can't, the attach is aborted and nothing is removed.
12. The conflicting addons are detached, and the new addon is attached as usual.

## How detach works

`Detach(u32 addon_id)` uses recursive removal of child addons: dependent nested elements are removed first, then the parent. This matters for conflicts, because when a container is removed, its child scopes and attachments are not left orphaned.

Each removed conflicting addon and each of its children is spawned as a separate item in the weapon owner's inventory.

## What the player sees

- The UI doesn't check conflicts in advance: not `CanAttach`, not the context menu, not drag&drop. The "attach" item is shown even if the attach will be rejected.
- On a refusal (`deny` or a non-detachable conflicting addon), there is no on-screen message. The attach sound plays, the addon stays in the inventory, and the reason is written only to the log:
  - `[AttachmentSystem] Cannot attach [...] to [...]: conflict mode is deny`
  - `[AttachmentSystem] Cannot attach [...] to [...]: conflicting addon [...] is not detachable`
- If the refusal happened while replacing an addon in an occupied slot, the old addon stays in place.

## Where conflicts are not checked

- when default addons are spawned (`SpawnDefaultAddons`) — conflicting defaults will simply stay on the weapon
- when loading a save and during hot reload — addons are restored directly
- for `WP_SILEN` items and underbarrel launchers of the old scheme

## NPC

NPCs use a separate "dry" check, `CanAttachWithoutEviction()`: it runs the same conflict collection but removes nothing. An NPC installs an addon only if the target slot is free and there is **no** conflict at all, even in `detach` mode. This way NPCs don't attach/detach in circles and don't push out addons that are already installed.

## Link to existing props

The system depends on:

- `use_attachment_system`
Without it, the new attach tree and conflict logic are not used.
- `dont_detachable_slots`
If a conflicting addon sits in such a slot, `IsAddonCanBeDetached()` returns `false`, and the attach of the new addon is rejected even if mode=`detach`. Only root addons (`parent_id == 0`) are protected; nested addons are always considered removable. Slot names are compared in full.

## Practical setup template

If an addon physically occupies space:

- in its section, set `attachment_occupy_groups = some_space`

If a slot inside a container must not accept something next to this space:

- in the container's section, set `slot_X_conflict_groups = some_space`
- and if needed, `slot_X_conflict_mode = detach` or `deny`

If the rule must be attached not to a slot but to a specific addon:

- in the weapon or container section, you can use `<addon_section>_conflict_groups`

If a conflicting addon must be removed automatically, its slot must not be in `dont_detachable_slots`. If the slot is mandatory, use `deny`, so the player first replaces the part themselves.

## Known limitations

- a conflict with its own ancestor is always ignored: a rule like "a scope on a mount can't sit next to the rail that the mount is on" can't be expressed through conflict zones
- there are no Lua exports for checking conflicts
