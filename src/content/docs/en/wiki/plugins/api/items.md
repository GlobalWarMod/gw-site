---
title: "Plugin API: inventory and items"
description: "The items group: what is in an inventory or a box, moving and dropping items, actor slots, items on the owner's model, item condition, weapon magazine, and upgrades."
sidebar:
  label: "Inventory and items"
  order: 64
importedUpdated: 2026-11-18
---

The `items` group: what is in an inventory or a box, moving and dropping items, actor slots, items on the owner's
model, item condition, weapon magazine, and upgrades.

| Function | Thread | What it does |
|---|---|---|
| `inventory_find(owner, section)` | main | the first item of a section in an inventory owner's inventory or in a box (`obj:object(section)`); `GWP_INVALID_OBJECT_ID` means none |
| `inventory_items(owner, out, max)` | main | all items of an inventory or a box (`iterate_inventory`, `iterate_inventory_box`); returns the full count |
| `inventory_transfer(self, item, from, to)` | main | move an item from `from` to `to` (`from:transfer_item(item, to)`); a network event |
| `inventory_drop(self, owner, item, position)` | main | the owner drops an item (`drop_item` / `drop_item_and_teleport`); a network event |
| `inventory_active_slot(owner)` | main | the slot of the item in hands (`GWP_SLOT_*`); `GWP_SLOT_NONE` means the hands are empty |
| `inventory_activate_slot(self, owner, slot)` | main | the actor takes the slot's item in hands (`actor:activate_slot(slot)`) |
| `item_set_attachable(self, item, enable)` | main | show or hide an item on the owner's model (`enable_attachable_item`) |
| `item_attachable_enabled(item)` | main | `1` means the item is shown on the model, `0` means it is hidden or it is not an attachable item |
| `item_condition(item)` | main | the item condition `0 .. 1`; `-1.f` means it is not an online item |
| `item_set_condition(self, item, condition)` | main | set the item condition (`set_condition`) |
| `item_ammo_elapsed(item)` | main | rounds in the magazine (`get_ammo_in_magazine`); `-1` means it is not a weapon |
| `item_magazine_size(item)` | main | the magazine size; `-1` means it is not a weapon |
| `item_set_ammo_elapsed(self, item, count)` | main | set the number of rounds in the magazine (`set_ammo_elapsed`) |
| `item_ammo_type(item)` | main | the index of the current ammo type (`get_ammo_type`); `-1` means it is not a weapon |
| `item_set_ammo_type(self, item, type)` | main | the ammo type the weapon will load next (`set_ammo_type`) |
| `item_ammo_type_count(item)` | main | the length of the weapon's ammo type list; `0` means it is not a weapon |
| `item_ammo_section(item, type, out, cap)` | main | the ltx section of an ammo type (`weapon_get_ammo_section`) |
| `item_has_upgrade(item, upgrade)` | main | `1` means the upgrade is installed (`has_upgrade`) |
| `item_upgrade_count(item)` | main | the number of installed upgrades |
| `item_upgrade_at(item, index, out, cap)` | main | the section of an installed upgrade by number (`iterate_installed_upgrades`) |
| `item_install_upgrade(self, item, upgrade, flags)` | main | install an upgrade (`install_upgrade` / `add_upgrade`) or only check it |
| `item_params(item, out)` | main | the item parameters as the engine applies them now: the section plus installed upgrades (`GwpItemParams`); read only |

Availability check: `GWP_API_HAS(api, item_install_upgrade)`; for `item_params` it is `GWP_API_HAS(api, item_params)` (the
2026-11-14 step, which `GWP_API_HAS(api, task_async)` also checks; see "[Versions and compatibility](../versioning/)").

What a stalker or the actor has in a slot (`inventory_item_in_slot`), what is in hands (`inventory_active_item`), and how an NPC
handles a weapon (`npc_set_item`) is in "[NPC weapons and items](../inventory/)"
and "[NPC state](../npc/#inventory_active_item)".
Where an item is located is `object_parent` of the "[Game objects](../objects/#object_parent)" group.
To create and delete an item, use `alife_create` / `alife_release` of the "[Server objects](../alife/#spawn-alife_create)" group.

## General rules

- All functions work only with **online objects**. These functions don't see an item of an offline NPC.
- An item created by `alife_create` goes online after a few frames: the group's functions see it only after that.
- An **inventory owner** is an online object with an inventory: the actor, a stalker, a trader, a mutant. `inventory_find`,
  `inventory_items`, and `inventory_transfer` (both as `from` and as `to`) also accept a **box** (`inventory_box`).
- A car (`CCar`) is neither an inventory owner nor a box: the group's functions don't see its trunk and don't
  move items out of it.
- Query functions for an unsuitable id (not online, another class, `GWP_INVALID_OBJECT_ID`) return the default
  value from the table above and write nothing to the log. A call from a thread other than the main thread returns the same value and writes
  `! [items] <function> called outside the main thread, ignored`.
- Functions that change the game take `self` first and answer with a code (see "[Result and errors](#result-and-errors)").
  The order of codes is common to the whole API, see "[Changing the game and error codes](../conventions/#changing-the-game-and-error-codes)".
- Functions that copy a string (`item_ammo_section`, `item_upgrade_at`) write at most `cap - 1`
  bytes and a zero into `out`, and return the **full** length without the zero. `out` can be `NULL`: that's how you find out the needed size.
  On an error, an empty string is written to `out`, and the result is `0`.

## What is in the inventory: inventory_find and inventory_items

```c
GwpObjectId inventory_find(GwpObjectId owner, const char* section);
uint32_t    inventory_items(GwpObjectId owner, GwpObjectId* out, uint32_t max);
```

- `inventory_find` is the first item of the `section` section, like `obj:object(section)` in Lua. For an inventory owner, the search
  goes through the whole inventory; for a box, through its items (online only). `GWP_INVALID_OBJECT_ID` means there is no such item,
  `owner` is neither an owner nor a box, or `section` is empty or `NULL`.
- `inventory_items` returns **all** items in the order the inventory stores them (the order of arrival): like
  `iterate_inventory` in Lua, including quest items and items in slots. The Lua method `inventory_for_each`
  lists fewer: only what can be sold (the trade filter). For a box, it is its items that are online now
  (`iterate_inventory_box`).
- `inventory_items` writes at most `max` ids into `out` and returns the **full** number of items: if it is greater than
  `max`, enlarge the buffer and call again. `out` can be `NULL` (with `max = 0`); then the function only counts.
  For anything that is neither an owner nor a box, it returns `0`.

## Moving: inventory_transfer and inventory_drop

```c
GwpResult inventory_transfer(const GwpPlugin* self, GwpObjectId item, GwpObjectId from, GwpObjectId to);
GwpResult inventory_drop(const GwpPlugin* self, GwpObjectId owner, GwpObjectId item, const float* position);
```

Both functions are engine **network events**, like the Lua methods. Right after the call, the item is still in the old place:
it moves when the engine processes the events (in this frame or the next). `GWP_OK` means "the events
are sent", not "the item is already with the receiver". Check where the item ended up on the next frame through
`object_parent` ("[Game objects](../objects/#object_parent)").

- `inventory_transfer` is `from:transfer_item(item, to)` in Lua: the item goes from `from` to `to`. `from` is the item's current
  holder (`object_parent(item) == from`), and it must be an inventory owner or a box. Other
  holders, such as a car trunk or an anomaly with its artefact, give `GWP_ERROR_INVALID_ARGUMENT`: they don't handle the
  "give away" event, and the server would move the item while the client would keep it with the old holder too. `to` is an inventory
  owner or a box that is not equal to `from`. The engine first sends "give away" from `from`, then "take" to `to`, in that
  order; otherwise the server won't attach the item to the receiver.
- A stalker who can't carry the item (the weight limit) **drops it at once** on the ground: after the transfer,
  the item may end up in the world instead of with `to`.
- `inventory_drop` is `obj:drop_item(item)`: the owner (`owner`, an inventory owner, not a box) drops the item.
  `position == NULL` means the item falls where the engine drops it (at the owner). Otherwise, after the drop, the item
  is moved to `position`, like `drop_item_and_teleport(item, position)`.

## Slots: inventory_active_slot and inventory_activate_slot

```c
uint32_t  inventory_active_slot(GwpObjectId owner);
GwpResult inventory_activate_slot(const GwpPlugin* self, GwpObjectId owner, uint32_t slot);
```

Slot numbers are the `GWP_SLOT_*` constants (the engine's own numbers, `inventory_space.h`): `GWP_SLOT_KNIFE` (1),
`GWP_SLOT_PISTOL` (2), `GWP_SLOT_RIFLE` (3), ... `GWP_SLOT_BACKPACK` (13), `GWP_SLOT_COUNT` (14).
`GWP_SLOT_NONE` (0) means "no slot". A mod can add slots above the named ones (`slot_persistent_N` in the
`[inventory]` section of `system.ltx`): GlobalWar has slot 14 (the script animation slot, taken by `quickdraw.script`). The functions
accept any slot up to the last inventory slot. The full table is in "[NPC weapons and items](../inventory/#which-weapon-the-npc-has)".

- `inventory_active_slot` is `obj:active_slot()`: the slot of the item in hands. `GWP_SLOT_NONE` means the hands are empty or the object
  has no inventory.
- `inventory_activate_slot` is `actor:activate_slot(slot)`: the actor takes the slot's item. The item that is currently in
  hands is put away first, so the switch takes the time of the animations: right after the call, the active slot may still
  be the old one. `GWP_SLOT_NONE` means put the item away from hands.
- **Actor** only. A stalker takes a weapon through `npc_set_item` ("[NPC weapons and items](../inventory/#npc_set_item)").
- `GWP_ERROR_INVALID_STATE` means the engine did not start the switch: an empty slot, a slot that can't be active,
  a locked inventory. In these cases Lua silently does nothing. Check: after the call, the slot must be
  active or next in the switch queue.
- **The grenade slot.** If it is empty, the engine moves a grenade from the backpack into it but doesn't take it in hands: the function
  returns `GWP_ERROR_INVALID_STATE`. Call it again: now the slot is not empty, and the actor takes the grenade.

## Items on the model: item_set_attachable and item_attachable_enabled

```c
GwpResult item_set_attachable(const GwpPlugin* self, GwpObjectId item, int enable);
int       item_attachable_enabled(GwpObjectId item);
```

An attachable item is one that the owner's model can show: a flashlight, props of special state manager animations
(a mug, a cigarette, a guitar, and so on). `item_set_attachable` is `item:enable_attachable_item(enable)`:
`enable != 0` shows the item on the owner's model, `0` hides it.

This is a **local** change of the client object, with no network event, as in Lua: it takes effect at once, but the
server object doesn't know about it.

`item_attachable_enabled` is `1` if the item is shown; `0` means hidden, not online, or not an attachable item.

## Item condition: item_condition and item_set_condition

```c
float     item_condition(GwpObjectId item);
GwpResult item_set_condition(const GwpPlugin* self, GwpObjectId item, float condition);
```

- The condition goes from `0` (broken) to `1` (new): `item:condition()` / `item:set_condition(value)` in Lua.
- `item_condition` returns `-1.f` for anything except an online inventory item.
- `item_set_condition` clamps the value to the range `0 .. 1`. NaN and infinity give `GWP_ERROR_INVALID_ARGUMENT`.
- Weapons, outfits, and helmets pass the condition to the server object with their next network update. Any
  item keeps the condition in its own save data.

## Magazine and ammo

```c
int32_t   item_ammo_elapsed(GwpObjectId item);
int32_t   item_magazine_size(GwpObjectId item);
GwpResult item_set_ammo_elapsed(const GwpPlugin* self, GwpObjectId item, uint32_t count);
int32_t   item_ammo_type(GwpObjectId item);
GwpResult item_set_ammo_type(const GwpPlugin* self, GwpObjectId item, uint32_t type);
uint32_t  item_ammo_type_count(GwpObjectId item);
uint32_t  item_ammo_section(GwpObjectId item, uint32_t type, char* out, uint32_t cap);
```

A weapon here is any weapon with ammo (the `CWeapon` class). A weapon with an underbarrel grenade launcher in launcher mode
answers for the **grenades**: when the mode switches, the engine swaps the two magazines.

- `item_ammo_elapsed` is `get_ammo_in_magazine()`: rounds in the magazine. `item_magazine_size` is how many fit.
  For anything except a weapon, it is `-1`.
- `item_set_ammo_elapsed` is `set_ammo_elapsed(count)`: rounds of the **current** type are added to the magazine or
  removed from it. They come from nowhere and vanish into nowhere: the inventory (ammo boxes) doesn't change.
  A `count` greater than the magazine size gives `GWP_ERROR_INVALID_ARGUMENT`. Adding rounds to a weapon without a current ammo
  type (the index is outside the list) also gives `GWP_ERROR_INVALID_ARGUMENT`.
- `item_ammo_type` is `get_ammo_type()`: the index of the current ammo type in the weapon's list (`-1` means it is not a weapon).
- `item_set_ammo_type` is `set_ammo_type(index)`: the type the weapon will load **next**. Rounds that
  are already in the magazine stay the same (as in Lua). An index outside the list gives `GWP_ERROR_INVALID_ARGUMENT`.
- `item_ammo_type_count` is the length of the ammo type list (`0` means it is not a weapon). Valid indexes are
  `0 .. item_ammo_type_count - 1`.
- `item_ammo_section` is the ltx section of the ammo type with index `type` (`weapon_get_ammo_section` in Lua). `0` means the index is
  outside the list or it is not a weapon.

To make the whole magazine consist of rounds of another type, you need to empty it, change the type, and fill it again; see
"[Example: load a magazine with other ammo](#example-load-a-magazine-with-other-ammo)".
## Upgrades

```c
int       item_has_upgrade(GwpObjectId item, const char* upgrade);
uint32_t  item_upgrade_count(GwpObjectId item);
uint32_t  item_upgrade_at(GwpObjectId item, uint32_t index, char* out, uint32_t cap);
GwpResult item_install_upgrade(const GwpPlugin* self, GwpObjectId item, const char* upgrade, uint32_t flags);

#define GWP_UPGRADE_NO_CHECKS  0x1u // like item:add_upgrade: only "not installed yet"
#define GWP_UPGRADE_CHECK_ONLY 0x2u // install nothing: GWP_OK if the upgrade can be installed now
```

Item upgrades come from the upgrade tree of its section (`configs\inventory\upgrades`).

- `item_has_upgrade` is `item:has_upgrade(upgrade)`. `0` means not installed, not an online item, or the `upgrade` section is not in
  the configs.
- `item_upgrade_count` / `item_upgrade_at` are the installed upgrades in installation order (`iterate_installed_upgrades`
  in Lua). `item_upgrade_at` copies the section of the upgrade with number `index`; `0` means the number is outside the list.
- `item_install_upgrade` with `flags = 0` is Lua `item:install_upgrade(upgrade)`: the tree checks (the upgrade is not yet
  installed, the group order, the upgrade's Lua preconditions), the magazine is unloaded into the inventory, and the upgrade and its effects
  are applied.
- `GWP_UPGRADE_NO_CHECKS` is `item:add_upgrade(upgrade)`: only "not installed yet" is checked; there is no group order,
  no Lua preconditions, no magazine unloading, and no effects.
- `GWP_UPGRADE_CHECK_ONLY` installs nothing and only answers: `GWP_OK` means the upgrade can be installed now,
  `GWP_ERROR_INVALID_STATE` means it can't. It combines with `GWP_UPGRADE_NO_CHECKS` (then the check is like that of `add_upgrade`).
- The upgrade reaches the server object by a network event and stays in the save.
- After installation (both `flags = 0` and `GWP_UPGRADE_NO_CHECKS`, but not `GWP_UPGRADE_CHECK_ONLY`), the engine sends the event
  `item_on_upgrade(item, upgrade)`, the same as on installation in the technician window or from Lua (since 2026-11-14).
- **You can't remove an upgrade**: the engine has no reverse operation. It changes properties by increments and doesn't keep the base values of the section. So the API has no `item_remove_upgrade` function.
- An upgrade that is not in the item's tree, and an item without an upgrade tree, give `GWP_ERROR_INVALID_ARGUMENT`. In Lua, the release
  build of the engine crashes on such a call (the check exists only in the debug build).

### Recipe: change the parameters of one item ("virtual upgrades")

There is no per-instance parameter record (see "[Item parameters](#item-parameters-item_params)"), but the engine
saves an upgrade with the item and applies it again after loading. So "this outfit is 1 kg lighter" is done with an upgrade
that the mechanic doesn't see: the addon declares it in its DLTX in the item's tree (it has no cell in the window template), and the
plugin installs it with `item_install_upgrade`. The full configs (upgrade sections, groups, required keys, your own functors
instead of `inventory_upgrades.*_functor_a`, the item's `inv_upgrade_icon`) are in "[How to: upgrades → virtual
upgrades](../../../addons/howto/upgrades/#how-do-i-change-the-parameters-of-one-item-from-code-virtual-upgrades)".

```cpp
#include <gwp/gwp.hpp>

// Outfit lightening steps declared in the addon's DLTX (up_my_light_1..3 in the specops_outfit tree).
// Each step is in its own group: the engine installs only one upgrade from one group
static const char* const kLightSteps[] = {"up_my_light_1", "up_my_light_2", "up_my_light_3"};

// Lightens the actor's outfit by one step. GWP_OK means installed, otherwise the reason code
GwpResult LightenActorOutfit(const GwpEngineApi* api, const GwpPlugin* self)
{
    if (!GWP_API_HAS(api, item_install_upgrade))
        return GWP_ERROR_NOT_SUPPORTED; // an old engine: the function is not in the table

    const GwpObjectId outfit = api->inventory_item_in_slot(api->actor_id(), GWP_SLOT_OUTFIT);
    if (outfit == GWP_INVALID_OBJECT_ID)
        return GWP_ERROR_NOT_FOUND; // no outfit

    for (const char* step : kLightSteps)
    {
        if (api->item_has_upgrade(outfit, step))
            continue; // this step is already installed - the next one

        // flags = 0: like Lua install_upgrade - the tree checks, the upgrade functors, the up_sect_* keys are applied at once,
        // the engine sends item_on_upgrade. Not GWP_UPGRADE_NO_CHECKS: it would only record the upgrade, and the weight would change
        // only after the save is loaded. An outfit of another section (the steps are not in its tree) gives GWP_ERROR_INVALID_ARGUMENT,
        // with no crash
        return api->item_install_upgrade(self, outfit, step, 0);
    }
    return GWP_ERROR_INVALID_STATE; // all steps are already installed, and an upgrade can't be removed
}
```

- The values are discrete: only the declared `up_sect_*` sections. You can't remove an upgrade, so the effect goes in one direction only.
- The new weight is visible at once: `item_params(outfit, ...)` returns `weight` with the step taken into account.

## Item parameters: item_params

```c
GwpResult item_params(GwpObjectId item, GwpItemParams* out);

#define GWP_ITEM_KIND_OTHER    0u // any other inventory item: weight, cost, condition, immunities
#define GWP_ITEM_KIND_OUTFIT   1u // an outfit (CCustomOutfit)
#define GWP_ITEM_KIND_HELMET   2u // a helmet (CHelmet)
#define GWP_ITEM_KIND_ARTEFACT 3u // an artefact (CArtefact)
#define GWP_ITEM_KIND_BACKPACK 4u // a backpack (CBackpack)

#define GWP_HIT_TYPE_COUNT 12u    // the number of real hit types GWP_HIT_* (0 .. GWP_HIT_PHYSIC_STRIKE)

#define GWP_RESTORE_HEALTH    0u  // indexes of GwpItemParams::restore
#define GWP_RESTORE_RADIATION 1u
#define GWP_RESTORE_SATIETY   2u
#define GWP_RESTORE_POWER     3u
#define GWP_RESTORE_BLEEDING  4u
#define GWP_RESTORE_COUNT     5u
```

The parameters of one item instance **as the engine applies them now**: the section values plus the effects of
installed upgrades. Reading them from the ltx section is not enough: upgrades change the weight, cost, protection, and restore
speeds of a specific item.

Zero the structure and set `size = sizeof(GwpItemParams)`: the engine fills only what the plugin's `size` covers
and leaves `size` as it was. Fields that don't apply to the item kind are `0`.

| Field | Kind | Meaning |
|---|---|---|
| `size` | — | the plugin's `sizeof(GwpItemParams)` |
| `kind` | all | `GWP_ITEM_KIND_*` |
| `weight` | all | the weight in the inventory (`inv_weight` + upgrades) |
| `cost` | all | the base cost (`cost` + upgrades), before the trader's trade coefficients |
| `condition` | all | the condition `0 .. 1` |
| `additional_weight` | outfit, backpack, artefact | for an outfit and a backpack, `additional_inventory_weight` (the weight at which the actor still walks); for an artefact, its `additional_inventory_weight` (the actor gets it multiplied by the condition) |
| `additional_weight_max` | outfit, backpack | `additional_inventory_weight2` (the maximum weight) |
| `power_loss` | outfit, helmet, backpack | `power_loss` as the engine applies it (for an outfit, `GetPowerLoss`) |
| `artefact_count` | outfit | artefact slots on the belt |
| `restore[GWP_RESTORE_COUNT]` | outfit, helmet, artefact | restore speeds by the `GWP_RESTORE_*` indexes; an artefact on the belt gives them multiplied by the condition |
| `protection[GWP_HIT_TYPE_COUNT]` | outfit, helmet, artefact | by `GWP_HIT_*`: for an outfit and a helmet, the protection that the interface shows (a value that accounts for condition); for an artefact, the hit absorption from `hit_absorbation_sect` (the engine's own coefficient, condition is not taken into account) |
| `immunity[GWP_HIT_TYPE_COUNT]` | all | by `GWP_HIT_*`: the item's own `immunities_sect`, the share of damage that a hit deals to the item's own condition (`1` is full) |

- `GWP_OK` means the structure is filled. `GWP_ERROR_NOT_FOUND` means there is no online object with this id. `GWP_ERROR_INVALID_STATE` means the
  level is not loaded. `GWP_ERROR_INVALID_ARGUMENT` means the object is not an inventory item, `out == NULL`, or `out->size`
  is less than the fields up to and including `artefact_count`. From a thread other than the main thread, you get `GWP_ERROR_NOT_MAIN_THREAD` and the line
  `! [items] item_params called outside the main thread, ignored`.
- The function doesn't take `self`: it changes nothing.
- **Read only, no writing.** The engine doesn't store an edit of one item's parameters in the save, on a level change,
  or when going offline: on spawn and load, the item is rebuilt from its section and installed
  upgrades, and any write would be lost. You can change the parameters of a specific item only with an upgrade
  (`item_install_upgrade`); you can't remove an upgrade (see "[Upgrades](#upgrades)"). A ready-made technique is "[Recipe: change the
  parameters of one item](#recipe-change-the-parameters-of-one-item-virtual-upgrades)".

Example: how much weight a worn outfit adds and how it protects from radiation.

```cpp
#include <gwp/gwp.hpp>

#include <string>

// Writes the actor's outfit parameters to the log. We take the values from the item itself, not from the ltx section:
// the engine has already accounted for installed upgrades
void LogActorOutfit(const GwpEngineApi* api, const GwpPlugin* self)
{
    // item_params appeared in the 2026-11-14 step: on an old engine the field is not in the table
    if (!GWP_API_HAS(api, item_params))
        return;

    // The outfit in the actor's slot: inventory_item_in_slot from the inventory group (inventory.md)
    const GwpObjectId outfit = api->inventory_item_in_slot(api->actor_id(), GWP_SLOT_OUTFIT);
    if (outfit == GWP_INVALID_OBJECT_ID)
        return; // no outfit

    // We zero it and set size: the engine fills exactly as many fields as the plugin knows.
    // A plugin built with an old header gets only its own fields - with no overrun of the structure
    GwpItemParams params{};
    params.size = sizeof(params);
    if (api->item_params(outfit, &params) != GWP_OK)
        return; // NOT_FOUND - the item went offline; INVALID_ARGUMENT - it is not an item

    // kind tells which fields are filled: for a non-outfit, artefact_count and additional_weight_max would be 0
    if (params.kind != GWP_ITEM_KIND_OUTFIT)
        return;

    // protection is what the outfit window shows: it is already multiplied by the condition,
    // so a worn outfit shows less than is written in the section
    const float radiation = params.protection[GWP_HIT_RADIATION];
    const std::string line = "outfit: +" + std::to_string(params.additional_weight) + " kg, " +
        std::to_string(params.artefact_count) + " artefact slots, radiation " + std::to_string(radiation);
    api->log(self, GWP_LOG_INFO, line.c_str());
}
```

## Result and errors

| Code | When |
|---|---|
| `GWP_OK` | the change is made; for `inventory_transfer` and `inventory_drop`, the network events are sent; for `item_install_upgrade` with `GWP_UPGRADE_CHECK_ONLY`, the upgrade can be installed |
| `GWP_ERROR_NOT_MAIN_THREAD` | called from a thread other than the main thread; the log has `! [plugin:<addon id>] [items] <function> called outside the main thread, ignored` |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL` (the log has `! [items] <function> called without the plugin handle (self), ignored`); the object is online but of the wrong kind: not an item, not a weapon, not an attachable item, not an inventory owner, not the actor for `inventory_activate_slot`; the item is not with `from` / `owner`; `from` is neither an inventory owner nor a box (a car trunk, an anomaly with an artefact); `to` has no inventory or `to == from`; NaN or infinity; a slot greater than the last inventory slot; more rounds than fit in the magazine, or the weapon has no current ammo type; an ammo index outside the list; no upgrade section, the item has no upgrade tree, the upgrade is not from its tree; an unknown flag |
| `GWP_ERROR_NOT_FOUND` | there is no online object with this id |
| `GWP_ERROR_INVALID_STATE` | the level is not loaded; `inventory_activate_slot`: the engine did not start the switch (including an empty grenade slot, where the engine only moved a grenade from the backpack); `item_install_upgrade`: there is no game (ALife), the tree checks don't allow the upgrade now (already installed, a precondition), or the engine refused on installation |

Refusals, except a call without `self` and a call from a thread other than the main thread, are written to the log only with the `-addon_debug` key:
`~ [plugin:<addon id>] <function>: <reason>`.
## Example: load a magazine with other ammo

```cpp
#include <gwp/gwp.hpp>

#include <string>

// Loads the actor's rifle in slot GWP_SLOT_RIFLE with a full magazine of the second ammo type from the weapon's list
// (usually armor-piercing). The rounds are taken "from nowhere": ammo boxes in the inventory are not spent
GwpResult LoadSecondAmmoType(const GwpEngineApi* api, const GwpPlugin* self)
{
    // The weapon in the actor's slot: inventory_item_in_slot from the inventory group (inventory.md)
    const GwpObjectId rifle = api->inventory_item_in_slot(api->actor_id(), GWP_SLOT_RIFLE);
    if (rifle == GWP_INVALID_OBJECT_ID)
        return GWP_ERROR_NOT_FOUND; // the slot is empty - nothing to load

    // The weapon must have at least two ammo types: indexes 0 .. count - 1
    if (api->item_ammo_type_count(rifle) < 2)
        return GWP_ERROR_INVALID_ARGUMENT;

    // We get the section of the second type - for the log. The first call with NULL gives the length, the second copies the string
    const uint32_t length = api->item_ammo_section(rifle, 1, nullptr, 0);
    std::string section(length, '\0');
    api->item_ammo_section(rifle, 1, section.data(), length + 1); // +1: room for the terminating zero

    // set_ammo_type changes only the type of FUTURE rounds, the magazine stays as it was.
    // So we empty the magazine first: rounds of the current type just disappear (they don't return to the inventory)
    GwpResult r = api->item_set_ammo_elapsed(self, rifle, 0);
    if (r != GWP_OK)
        return r; // NOT_FOUND - the weapon went offline, INVALID_ARGUMENT - it is not a weapon

    // Now type 1: the next added rounds will be of this type
    r = api->item_set_ammo_type(self, rifle, 1);
    if (r != GWP_OK)
        return r;

    // We fill the magazine up to its size: item_set_ammo_elapsed adds rounds of the current (now new) type.
    // In underbarrel mode this would be a grenade magazine - we don't check that here
    const int32_t capacity = api->item_magazine_size(rifle);
    if (capacity > 0)
        r = api->item_set_ammo_elapsed(self, rifle, static_cast<uint32_t>(capacity));

    // We write to the log what we loaded (the DEBUG level is visible only with the -addon_debug key)
    api->log(self, GWP_LOG_DEBUG, ("rifle loaded with " + section).c_str());
    return r;
}
```

## Example: animation prop (special_attach)

In special animations, the NPC state manager shows a prop in hands: the action `a` attaches an item of
a section, and `d` detaches and deletes it. In `gw_npc`, this is done by `process_special_action` in
`GlobalWar/addons/gw_npc/src/state_mgr/animation.cpp`: natively through the `items` and `alife` groups (`inventory_find` +
`item_set_attachable` + `alife_create` / `alife_release`), and if the engine has no such functions, through Lua
`state_mgr_native.special_attach` / `special_detach` from `state_mgr_native.script`. Below is the same algorithm on its own:

- a created item goes online over a few frames: the plugin checks it **every frame** and shows it as soon as it is
  online;
- a second `a` of the same section while the first prop is not yet online **doesn't create** a second item (Lua would create an extra one:
  `npc:object(section)` doesn't see the first one yet, and the extra one would stay in the inventory);
- a `d` that arrives before the prop went online deletes the pending item; otherwise it would appear later and
  stay in hands;
- a refusal of `alife_create` is written to the log.

```cpp
#include <gwp/gwp.hpp>

#include <string>
#include <utility>
#include <vector>

// A prop that is already created in ALife but not yet online: whose it is, its id, and its section.
// The section is needed to recognize "this prop is already waiting" on a repeated "a" and to find it on "d"
struct PendingProp
{
    GwpObjectId npc;
    GwpObjectId id;
    std::string section; // a copy of the string: the caller's pointer may not live until the next frame
};

// The prop state: engine handles and the pending items of all NPCs.
// It lives as long as the plugin (for example, a field of the plugin class or a static variable)
struct PropState
{
    const GwpEngineApi* api = nullptr;
    const GwpPlugin* self = nullptr;
    std::vector<PendingProp> pending; // items to show as soon as they appear online
};

// The "a" action: show an item of section section on the NPC's model (Lua: special_attach)
void SpecialAttach(PropState& state, GwpObjectId npc, const char* section)
{
    const GwpEngineApi* api = state.api;

    // npc:object(section): the item already lies with the NPC - we just turn it on on the model
    const GwpObjectId item = api->inventory_find(npc, section);
    if (item != GWP_INVALID_OBJECT_ID)
    {
        api->item_set_attachable(state.self, item, 1); // locally and at once, with no network event
        return;
    }

    // An item of this section is already created for this NPC and is not online yet: it will show itself when it comes online.
    // inventory_find doesn't see it yet, so without this check we would create a second item,
    // and the extra one would stay in the NPC's inventory (this is how Lua behaves)
    for (const PendingProp& prop : state.pending)
    {
        if (prop.npc == npc && prop.section == section)
            return;
    }

    // There is no item - we create it in the NPC's inventory (alife():create(section, vector(), 0, 0, npc:id()) in Lua).
    // position = NULL is allowed with an owner: the NPC's position and vertices are used
    GwpObjectId created = GWP_INVALID_OBJECT_ID;
    const GwpResult r = api->alife_create(state.self, section, nullptr, GWP_INVALID_LEVEL_VERTEX,
        GWP_INVALID_GAME_VERTEX, npc, &created);
    if (r != GWP_OK || created == GWP_INVALID_OBJECT_ID)
    {
        // NOT_FOUND - no such section, INVALID_ARGUMENT - the section is not an item or the NPC is not a character.
        // We write to the log: otherwise the animation would silently run without the prop, and the cause couldn't be found
        const std::string text = "special_attach: the prop '" + std::string(section) + "' was not created (alife_create: " +
            std::to_string(static_cast<int>(r)) + ")";
        api->log(state.self, GWP_LOG_WARNING, text.c_str());
        return;
    }

    // The server object exists at once, the game object appears over a few frames: you can show it only online.
    // We remember it and turn the item on in OnFrame (in Lua, CreateTimeEvent + delayed_attach does the same)
    state.pending.push_back({ npc, created, section });
}

// The level_on_frame handler: every frame it turns on created items that have already gone online
void GWP_CALL OnFrame(void* user, const GwpEvent* /*event*/)
{
    PropState& state = *static_cast<PropState*>(user);
    for (size_t i = 0; i < state.pending.size();)
    {
        const GwpObjectId id = state.pending[i].id;

        if (state.api->object_exists(id))
        {
            // The item is online - we show it on the model. The answer doesn't matter: the record is no longer needed in any case
            state.api->item_set_attachable(state.self, id, 1);
        }
        else if (state.api->alife_object_exists(id))
        {
            // There is no online object yet, but the server object is alive - we wait for the next frame
            ++i;
            continue;
        }
        // The item is shown or is already gone from ALife (deleted) - there is nothing to wait for, otherwise we'd wait forever.
        // We remove the record: the last element takes its place, we don't increase i
        state.pending[i] = std::move(state.pending.back());
        state.pending.pop_back();
    }
}

// The "d" action: hide an item of the section and delete it (Lua: special_detach)
void SpecialDetach(PropState& state, GwpObjectId npc, const char* section)
{
    const GwpEngineApi* api = state.api;
    const GwpObjectId item = api->inventory_find(npc, section);
    if (item == GWP_INVALID_OBJECT_ID)
    {
        // There is no online item, but the prop from "a" may still be waiting to go online. If we don't delete it now,
        // OnFrame will show it later, and it will stay in the NPC's hands after the animation
        for (size_t i = 0; i < state.pending.size(); ++i)
        {
            if (state.pending[i].npc == npc && state.pending[i].section == section)
            {
                api->alife_release(state.self, state.pending[i].id); // we delete the server object
                state.pending[i] = std::move(state.pending.back());
                state.pending.pop_back();
                return;
            }
        }
        return; // the NPC has no such item - nothing to detach
    }

    // First we hide it from the model: this is visible at once, while deleting an online item goes through a network event
    api->item_set_attachable(state.self, item, 0);

    // We delete the item from the game: the online object is destroyed by the next frame (GE_DESTROY), see alife.md
    api->alife_release(state.self, item);
}

// The frame subscription is from the plugin initialization (gwp_plugin_init or on_init of the gwp::Plugin class)
bool InitProps(PropState& state, const GwpEngineApi* api, const GwpPlugin* self)
{
    state.api = api;
    state.self = self;
    // level_on_frame arrives every frame of the active level while the game is not paused
    return api->event_subscribe(self, "level_on_frame", &OnFrame, &state) != GWP_INVALID_SUBSCRIPTION_ID;
}
```

## Differences from Lua

- A Lua method on an object of the wrong class writes a script error (`cannot access class member ...`) and returns something
  by default; the group's functions answer with a code (`GWP_ERROR_INVALID_ARGUMENT` / `GWP_ERROR_NOT_FOUND`) or
  a "none" value (`-1`, `0`, `GWP_INVALID_OBJECT_ID`) with no log entry.
- `item_set_ammo_type` with an index outside the list refuses. Lua `set_ammo_type` accepts any index, and the engine then
  reads outside the ammo list.
- `item_install_upgrade` with an upgrade that is not from the item's tree, or for an item without a tree, refuses. Lua
  `install_upgrade` / `add_upgrade` crashes in this case on the release build of the engine.
- `inventory_activate_slot` returns `GWP_ERROR_INVALID_STATE` if there will be no switch; Lua `activate_slot`
  silently does nothing. The Lua method exists for any inventory owner, and the plugin function only for the actor.
- `item_set_ammo_elapsed` refuses if there are more rounds than the magazine size; Lua `set_ammo_elapsed` passes the number
  to the engine as is.
- `item_ammo_type` returns `-1` for a non-weapon, Lua `get_ammo_type` returns `255`.
- The slot numbers of `inventory_active_slot` / `inventory_activate_slot` are the same as those of Lua `active_slot` /
  `activate_slot`. The shift of the `minus_one_slot_ordering` option applies only to Lua `item_in_slot` (see
  "[NPC weapons and items](../inventory/)").