---
title: "Plugin API: NPC weapons and items"
description: "A stalker's weapon as the state manager sees it (state_mgr_weapon.script, state_mgr.script): which weapon the NPC would fight with, what is in a slot, whether the weapon is on the back or in the hands, and what the NPC does with an item."
sidebar:
  label: "NPC weapons and items"
  order: 75
importedUpdated: 2026-11-18
---

The group is available since version **0.1**.

A stalker's weapon as the state manager sees it (`state_mgr_weapon.script`, `state_mgr.script`): which weapon the NPC would fight with, what is in a slot, whether the weapon is on the back or in the hands, and, most importantly, what the NPC does with an item (`npc:set_item(...)`): take it in the hands, strap it on the back, aim, fire a burst. What an NPC (or the actor) holds in the hands right now is `inventory_active_item` of the "[NPC state](../npc/#inventory_active_item)" group.

Each function calls the same engine method as the Lua call. But before the call, the host checks the thread, the object class, the action, and the item. For a wrong object, Lua writes a script error, and `aim_time` with `nil` instead of a weapon dereferences a null pointer. In these cases the API functions return a default value or an error code (see "[General rules](#general-rules)") without a script error.

Functions that change the game (`npc_set_item`, `npc_set_aim_time`) take `const GwpPlugin* self` as the first argument: the log line about a rejected call names the plugin. The order of error codes is shared by the whole API, see "[Changing the game and error codes](../conventions/#changing-the-game-and-error-codes)".

There is no `gwp::Plugin` wrapper for this group: the plugin calls the raw functions through `api()` (see "[Example](#example)").

## General rules

- The functions work with an **online stalker** (class `AI_STL_S`). Exceptions: `inventory_item_in_slot` accepts any online inventory owner (stalker, actor), like the Lua method; `item_state` and `item_animation_slot` take the item itself, any online object.
- An item (`item`, `weapon`) is an online object by id. If the item is not online, the answer is "no" or an error code (`npc_set_item` returns `GWP_ERROR_NOT_FOUND`, `npc_set_aim_time` returns `GWP_ERROR_INVALID_ARGUMENT`). The Lua method is not called with `nil`.
- Query functions (everything except `npc_set_item` and `npc_set_aim_time`): if the object is of the wrong kind, not online, or `GWP_INVALID_OBJECT_ID`, they return the default value: `GWP_INVALID_OBJECT_ID` / `0` (`npc_aim_time` returns `0xFFFFFFFF`, `item_state` returns `GWP_ITEM_STATE_NONE`, `item_animation_slot` returns `GWP_ANIMATION_SLOT_NONE`). Nothing is written to the log.
- `npc_set_item` and `npc_set_aim_time` take `self` first and answer with an exact code:

| Return | When |
|---|---|
| `GWP_OK` | the call was passed to the engine |
| `GWP_ERROR_NOT_MAIN_THREAD` | the call is not from the main thread; the log has `! [plugin:<addon id>] [inventory] <function> called outside the main thread, ignored` |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL` (the log has `! [inventory] <function> called without the plugin handle (self), ignored`); a value outside its list; `npc` is online but is not a stalker; the item or weapon does not fit (details for each function below) |
| `GWP_ERROR_NOT_FOUND` | there is no online object with id `npc` (including `GWP_INVALID_OBJECT_ID`); for `npc_set_item`, also when the given item `item` is not online |
| `GWP_ERROR_INVALID_STATE` | the call is impossible right now (the level is not loaded) |

A rejected call does not write a script error, unlike Lua. With the `-addon_debug` launch key, the reason for the refusal goes to the log with the plugin name: `~ [plugin:<addon id>] <function>: <reason>`.

- Main thread only. From another thread, the answer is the default one (`GWP_ERROR_NOT_MAIN_THREAD` for functions with `GwpResult`) and a log line: for query functions `! [inventory] <function> called outside the main thread, ignored`, for functions with `self`, with the plugin name: `! [plugin:<addon id>] [inventory] <function> called outside the main thread, ignored`.

## Which weapon the NPC has

```c
GwpObjectId npc_best_weapon(GwpObjectId npc);
GwpObjectId inventory_item_in_slot(GwpObjectId owner, uint32_t slot);
int         npc_weapon_strapped(GwpObjectId npc);
int         npc_weapon_unstrapped(GwpObjectId npc);
int         npc_is_weapon_going_to_be_strapped(GwpObjectId npc, GwpObjectId item);
```

| Function | Lua | Answer |
|---|---|---|
| `npc_best_weapon` | `npc:best_weapon()` | the weapon the NPC would fight with; `GWP_INVALID_OBJECT_ID` means none |
| `inventory_item_in_slot` | `obj:item_in_slot(slot)` | the item in the `GWP_SLOT_*` slot of an inventory owner (stalker or actor); `GWP_INVALID_OBJECT_ID` means the slot is empty, the slot is outside the list, or `owner` is not an inventory owner |
| `npc_weapon_strapped` | `npc:weapon_strapped()` | `1` means the weapon is on the back |
| `npc_weapon_unstrapped` | `npc:weapon_unstrapped()` | `1` means the weapon is in the hands and the draw animation has finished |
| `npc_is_weapon_going_to_be_strapped` | `npc:is_weapon_going_to_be_strapped(item)` | `1` means the NPC is going to strap `item` on the back; `0` means no, or `item` is not online |

The state manager checks "weapon in the hands" like this: the active item is the best weapon, it is not going to be strapped, and `weapon_unstrapped()`. "Weapon on the back" is `is_weapon_going_to_be_strapped(best_weapon)` and `weapon_strapped()` (`state_mgr_weapon.script`).

The `inventory_` prefix means "the owner's inventory" (the naming scheme is in "[Function names](../conventions/#function-names)").

### Slots: GWP_SLOT_*

`slot` in `inventory_item_in_slot` is the slot number **of the engine itself** (the slot enum in `inventory_space.h`). Valid numbers are from `1` to the last slot of the owner's inventory. Besides the named engine slots (`1 .. GWP_SLOT_COUNT - 1`), the mod can add its own: the `slot_persistent_N` lines of the `[inventory]` section in `system.ltx`. GlobalWar has slot `14` (the script animation slot), and the function accepts it too. A number out of range (including `GWP_SLOT_NONE`) gives `GWP_INVALID_OBJECT_ID`.

| Constant | Value | Slot |
|---|---|---|
| `GWP_SLOT_NONE` | 0 | "no slot" (no active item); not passed to `inventory_item_in_slot` |
| `GWP_SLOT_KNIFE` | 1 | knife |
| `GWP_SLOT_PISTOL` | 2 | pistol |
| `GWP_SLOT_RIFLE` | 3 | assault rifle, rifle |
| `GWP_SLOT_GRENADE` | 4 | grenade |
| `GWP_SLOT_BINOCULAR` | 5 | binoculars |
| `GWP_SLOT_BOLT` | 6 | bolt |
| `GWP_SLOT_OUTFIT` | 7 | outfit |
| `GWP_SLOT_PDA` | 8 | PDA |
| `GWP_SLOT_DETECTOR` | 9 | detector |
| `GWP_SLOT_TORCH` | 10 | flashlight |
| `GWP_SLOT_ARTEFACT` | 11 | artefact |
| `GWP_SLOT_HELMET` | 12 | helmet |
| `GWP_SLOT_BACKPACK` | 13 | backpack |
| `GWP_SLOT_COUNT` | 14 | end of the named engine slots, not a slot; mod slots (`slot_persistent_N`) go above it |

**There is no compatibility shift.** The numbers are always engine slots, `GWP_SLOT_*`, without the shift that the Lua method `item_in_slot` applies when the compatibility option `[compatibility] minus_one_slot_ordering` is on. Check a slot number from a Lua script written for that option against the table above. Do not pass it as is.

The constant values are frozen: later versions only add new ones and do not renumber (the full rule is in "[Constant values](../conventions/#constant-values)").

## item_state and item_animation_slot

```c
uint32_t item_state(GwpObjectId item);
uint32_t item_animation_slot(GwpObjectId item);
```

An item in the hands is an online object by id, whoever holds it.

| Function | Lua | Answer |
|---|---|---|
| `item_state` | `item:get_state()` | the state of a weapon or another hud item (firing, reloading, etc.), `GWP_ITEM_STATE_*`; `GWP_ITEM_STATE_NONE` (`65535`) means not a hud item or not online, as in Lua |
| `item_animation_slot` | `item:animation_slot()` | the animation slot of a hud item; `GWP_ANIMATION_SLOT_NONE` (`0xFFFFFFFF`) means no slot, not a hud item, or not online (Lua writes a script error for these, the function does not) |

The functions were declared later than the rest of the group. To check for them, use `GWP_API_HAS(api, item_animation_slot)`.

### Item states: GWP_ITEM_STATE_*

The numbers are the ones the engine returns (`CHUDState::EHudStates` for any hud item, `CWeapon::EWeaponStates` for a weapon): the function passes the engine value as is. States up to `GWP_ITEM_STATE_LAST_BASE` are common to all hud items. From `GWP_ITEM_STATE_FIRE` on, they are **weapon** states. Other hud items (grenades, detectors) number their states above `GWP_ITEM_STATE_LAST_BASE` in their own way: the same numbers mean something else for them, so first make sure the item is a weapon.

| Constant | Value | Engine state |
|---|---|---|
| `GWP_ITEM_STATE_HIDDEN` | 0 | `eHidden`: hidden |
| `GWP_ITEM_STATE_IDLE` | 1 | `eIdle`: in the hands, idle |
| `GWP_ITEM_STATE_SHOWING` | 2 | `eShowing`: being drawn |
| `GWP_ITEM_STATE_HIDING` | 3 | `eHiding`: being put away |
| `GWP_ITEM_STATE_BORE` | 4 | `eBore`: boredom animation |
| `GWP_ITEM_STATE_BOLT_THROW_START` | 5 | `eBoltThrowStart` |
| `GWP_ITEM_STATE_BOLT_THROW_IDLE` | 6 | `eBoltThrowIdle` |
| `GWP_ITEM_STATE_BOLT_THROW_END` | 7 | `eBoltThrowEnd` |
| `GWP_ITEM_STATE_ZOOM_START` | 8 | `eWpnZoomStart` |
| `GWP_ITEM_STATE_ZOOM_IDLE` | 9 | `eWpnZoomIdle` |
| `GWP_ITEM_STATE_ZOOM_END` | 10 | `eWpnZoomEnd` |
| `GWP_ITEM_STATE_LAST_BASE` | 11 | `eLastBaseState`: the border of the common states |
| `GWP_ITEM_STATE_FIRE` | 12 | `eFire`: firing |
| `GWP_ITEM_STATE_FIRE2` | 13 | `eFire2`: second fire mode |
| `GWP_ITEM_STATE_RELOAD` | 14 | `eReload`: reloading |
| `GWP_ITEM_STATE_MISFIRE` | 15 | `eMisfire`: misfire |
| `GWP_ITEM_STATE_MAG_EMPTY` | 16 | `eMagEmpty`: magazine empty |
| `GWP_ITEM_STATE_SWITCH` | 17 | `eSwitch`: mode switch |
| `GWP_ITEM_STATE_UNMISFIRE` | 18 | `eUnMisfire`: clearing a misfire |
| `GWP_ITEM_STATE_AIM_START` | 19 | `eAimStart` |
| `GWP_ITEM_STATE_AIM_END` | 20 | `eAimEnd` |
| `GWP_ITEM_STATE_NONE` | 65535 | not a hud item (the same as Lua `get_state()` returns) |

**The numbers differ from the original game.** This engine has bolt throw and zoom states, so the weapon state numbers are shifted: in the original, a firing weapon was `5` / `6`, here it is `GWP_ITEM_STATE_FIRE` (`12`) / `GWP_ITEM_STATE_FIRE2` (`13`). Do not carry numbers over as is from scripts or edits written for the original. Compare with the constants.

### Animation slot: GWP_ANIMATION_SLOT_NONE

`item_animation_slot` returns the number from the `animation_slot` line of the item section in the config: the stalker animation slot for this kind of weapon. This is an **open list**: the numbers are set by configs, not by the header, and there is only one named constant, `GWP_ANIMATION_SLOT_NONE` (`0xFFFFFFFF`): the item has no slot or the object is not a hud item.

A closed list rejects a number above the last named one (`GWP_ERROR_INVALID_ARGUMENT`), an open one does not (see "[Constant values](../conventions/#constant-values)").

## npc_set_item

```c
GwpResult npc_set_item(const GwpPlugin* self, GwpObjectId npc, uint32_t action, GwpObjectId item,
                       uint32_t queue_size, uint32_t queue_interval);
```

`npc:set_item(action, item, ...)` is what the NPC does with the item `item`. `self` is the plugin handle (`self()` in `gwp::Plugin`). `action` is `GWP_OBJECT_*` (the `object` table in Lua). `item` is an online object or `GWP_INVALID_OBJECT_ID`, which is `nil` in Lua: `set_item(object.idle, nil)` means hold nothing in the hands.

| Return | When |
|---|---|
| `GWP_OK` | the action was passed to the engine |
| `GWP_ERROR_NOT_MAIN_THREAD` | the call is not from the main thread |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL`; `npc` is online but is not a stalker; `action` is greater than `GWP_OBJECT_TAKE` or is one the engine does not execute (see below); `item` is online but not in this NPC's inventory; the item does not fit the action (see below); a queue interval without a size (see below) |
| `GWP_ERROR_NOT_FOUND` | there is no online object with id `npc`; `item` is given (not `GWP_INVALID_OBJECT_ID`) but is not online. This is an error, not `nil`: `nil` means "nothing in the hands" |
| `GWP_ERROR_INVALID_STATE` | the call is impossible right now (the level is not loaded) |

## Item actions

The numbers are the same as in the engine and in the Lua `object` table: you can pass them without conversion.

| Constant | Value | Lua |
|---|---|---|
| `GWP_OBJECT_SWITCH1` | 0 | `object.switch1` |
| `GWP_OBJECT_SWITCH2` | 1 | `object.switch2` |
| `GWP_OBJECT_RELOAD1` | 2 | `object.reload1`, `object.reload` |
| `GWP_OBJECT_RELOAD2` | 3 | `object.reload2` |
| `GWP_OBJECT_AIM1` | 4 | `object.aim1` |
| `GWP_OBJECT_AIM2` | 5 | `object.aim2` |
| `GWP_OBJECT_FIRE1` | 6 | `object.fire1` |
| `GWP_OBJECT_FIRE2` | 8 | `object.fire2` |
| `GWP_OBJECT_IDLE` | 9 | `object.idle` |
| `GWP_OBJECT_STRAP` | 10 | `object.strap` |
| `GWP_OBJECT_DROP` | 11 | `object.drop` |
| `GWP_OBJECT_ACTIVATE` | 16 | `object.activate` |
| `GWP_OBJECT_DEACTIVATE` | 17 | `object.deactivate` |
| `GWP_OBJECT_USE` | 18 | `object.use` |
| `GWP_OBJECT_TURN_ON` | 19 | `object.turn_on` |
| `GWP_OBJECT_TURN_OFF` | 20 | `object.turn_off` |
| `GWP_OBJECT_SHOW` | 21 | `object.show` |
| `GWP_OBJECT_HIDE` | 22 | `object.hide` |
| `GWP_OBJECT_TAKE` | 23 | `object.take` |

Numbers without constants inside the range (7, 12–15) are internal engine actions. They are not in the Lua `object` table. The function does not reject them and passes them to the engine as is.

## Queue: GWP_QUEUE_DEFAULT

`queue_size` and `queue_interval` (ms) set the firing queue for `GWP_OBJECT_FIRE1`. The Lua method has four forms, and the short ones take the engine's own default queue values. `GWP_QUEUE_DEFAULT` (`0xFFFFFFFF`) means "argument not passed", and the function calls the same form as Lua:

| Call | Lua form |
|---|---|
| `npc_set_item(self, npc, action, item, GWP_QUEUE_DEFAULT, GWP_QUEUE_DEFAULT)` | `set_item(action, item)` |
| `npc_set_item(self, npc, action, item, size, GWP_QUEUE_DEFAULT)` | `set_item(action, item, size)` |
| `npc_set_item(self, npc, action, item, size, interval)` | `set_item(action, item, size, interval)` |
| `npc_set_item(self, npc, action, item, GWP_QUEUE_DEFAULT, interval)` | there is no such form: `GWP_ERROR_INVALID_ARGUMENT` |

### Which actions and items are accepted

The engine item handler (`CObjectHandlerPlanner`) does not execute every `GWP_OBJECT_*` action, and it builds a goal with an item from the properties of the item itself. Where it would crash (Lua does the same), `npc_set_item` answers `GWP_ERROR_INVALID_ARGUMENT`:

| Case | Why it is rejected |
|---|---|
| `GWP_OBJECT_RELOAD1`, `_RELOAD2`, `_TURN_ON`, `_TURN_OFF`, `_SHOW`, `_HIDE`, `_TAKE`, with an item and without | there is no branch for them in `object_property`: `NODEFAULT` in a debug build, undefined behavior in release |
| the item is not in this NPC's inventory | the NPC handler has no operators and properties for a foreign item |
| the item is neither a weapon nor a grenade (except `GWP_OBJECT_DEACTIVATE`) | the handler creates properties only for `CWeapon` and `CMissile` |
| a weapon and `GWP_OBJECT_USE` | a weapon has no "used" property |
| a grenade and an action other than `FIRE1`, `IDLE`, `DROP`, `ACTIVATE`, `DEACTIVATE` | a grenade has no other properties |

The handler's solver does not find a goal without a property at each step: in release this is an exception in the NPC update, in Master Gold a crash. `GWP_OBJECT_DEACTIVATE` removes the item from the hands, whatever it is, and is accepted with any own item and without one. Without an item (`GWP_INVALID_OBJECT_ID`), any action the engine executes is accepted.

The state manager fires like this (`state_mgr.script`): a sniper shot is `set_item(object.fire1, wpn, 1, aim)` with a random `aim` from 500 to 1500 ms, that is `npc_set_item(self, npc, GWP_OBJECT_FIRE1, weapon, 1, aim)`. Normal firing is `set_item(object.fire1, wpn, size, interval)` with the state's queue parameters from `state_mgr_weapon.get_queue_params`.

## npc_aim_time and npc_set_aim_time

```c
uint32_t  npc_aim_time(GwpObjectId npc, GwpObjectId weapon);
GwpResult npc_set_aim_time(const GwpPlugin* self, GwpObjectId npc, GwpObjectId weapon, uint32_t aim_time_ms);
```

`npc:aim_time(weapon)` and `npc:aim_time(weapon, ms)`: the NPC's aiming time with the weapon `weapon`, in milliseconds. `weapon` must be an online weapon in this NPC's inventory. The Lua method does not check the weapon, and the engine finds the operator of a foreign weapon imprecisely and would change the time of a neighboring operator.

If the weapon does not fit or `npc` is not an online stalker:

- `npc_aim_time` returns `0xFFFFFFFF` (as Lua does on error);
- `npc_set_aim_time` returns `GWP_ERROR_INVALID_ARGUMENT` (wrong weapon, `npc` is online but is not a stalker, `self == NULL`) or `GWP_ERROR_NOT_FOUND` (there is no online object with id `npc`). `GWP_ERROR_INVALID_STATE` and `GWP_ERROR_NOT_MAIN_THREAD` work as in "[General rules](#general-rules)".

The state manager changes the aiming time of the best weapon for the state and returns the old one (`get_queue_params` in `state_mgr_weapon.script`).

## Differences from Lua

| | Lua | Plugin API |
|---|---|---|
| `nil` instead of an item | "nothing in the hands" for `set_item`; a script error for `is_weapon_going_to_be_strapped`; a null pointer dereference for `aim_time` | `GWP_INVALID_OBJECT_ID` means "nothing in the hands" for `npc_set_item`; for the others, `0` / `0xFFFFFFFF` / `GWP_ERROR_INVALID_ARGUMENT` without a log line |
| not a weapon in `aim_time` | script error `... aim_time (not a weapon passed)!` | `0xFFFFFFFF` / `GWP_ERROR_INVALID_ARGUMENT` |
| the item is not online | there is no such object in Lua | `npc_set_item` returns `GWP_ERROR_NOT_FOUND` |
| an action the handler does not execute, a foreign item, an item without the needed property | `NODEFAULT` or a solver exception in the NPC update, in Master Gold a crash | `npc_set_item` returns `GWP_ERROR_INVALID_ARGUMENT` |
| a foreign weapon in `aim_time` | the time of another operator is changed | `0xFFFFFFFF` / `GWP_ERROR_INVALID_ARGUMENT` |
| `set_item` forms | by the number of arguments | `GWP_QUEUE_DEFAULT` in place of the skipped ones |
| not a stalker | script error `CAI_Stalker : cannot access class member ...!` | the default value or a code (`GWP_ERROR_INVALID_ARGUMENT`, `GWP_ERROR_NOT_FOUND` if the object is not online), without a script error |
| slot number | `item_in_slot(n)` with a shift under the compatibility option `minus_one_slot_ordering` | `inventory_item_in_slot` is always the engine number `GWP_SLOT_*`, without a shift |
| values | the `object.*` table | `GWP_OBJECT_*`: the same numbers |

## Example

`state_mgr_weapon.script`: take the best weapon in the hands or strap it on the back. Functions that change the game require `self`, the plugin handle, so the helper keeps it next to the engine table.

```cpp
// Helper for NPC weapons. api and self are taken once in the plugin's on_init
// (api() and self() of gwp::Plugin) and live while the plugin is loaded.
struct Weapons
{
    const GwpEngineApi* api = nullptr;
    const GwpPlugin* self = nullptr; // needed by functions that change the game: the log names the plugin by it

    // Weapon in the hands - the same way the state manager checks: the active item is the best weapon,
    // the NPC is not going to strap it on the back, and the draw animation has finished.
    bool armed(GwpObjectId npc) const
    {
        const GwpObjectId best = api->npc_best_weapon(npc);
        // inventory_active_item (npc group): what is in the hands right now
        return best != GWP_INVALID_OBJECT_ID && api->inventory_active_item(npc) == best &&
               !api->npc_is_weapon_going_to_be_strapped(npc, best) && api->npc_weapon_unstrapped(npc);
    }

    // set_item(object.idle, best_weapon): hold the weapon in the hands without an action.
    // If there is no best weapon, best_weapon returns GWP_INVALID_OBJECT_ID, and it becomes set_item(object.idle, nil) -
    // "nothing in the hands", also a valid form.
    GwpResult arm(GwpObjectId npc) const
    {
        return api->npc_set_item(self, npc, GWP_OBJECT_IDLE, api->npc_best_weapon(npc), GWP_QUEUE_DEFAULT,
            GWP_QUEUE_DEFAULT);
    }

    // Strap the weapon on the back or, if there is none, free the hands.
    GwpResult strap(GwpObjectId npc) const
    {
        const GwpObjectId best = api->npc_best_weapon(npc);
        if (best != GWP_INVALID_OBJECT_ID) // set_item(object.strap, weap)
            return api->npc_set_item(self, npc, GWP_OBJECT_STRAP, best, GWP_QUEUE_DEFAULT, GWP_QUEUE_DEFAULT);
        // set_item(object.idle, nil): GWP_INVALID_OBJECT_ID in place of the item is Lua's nil
        return api->npc_set_item(self, npc, GWP_OBJECT_IDLE, GWP_INVALID_OBJECT_ID, GWP_QUEUE_DEFAULT,
            GWP_QUEUE_DEFAULT);
    }

    // Whether the owner (stalker or actor) is reloading the weapon from the rifle slot.
    // The slot is the engine number GWP_SLOT_*, without the minus_one_slot_ordering shift; compare the state
    // with a constant, not a number: state numbers differ from the original game.
    bool reloading_rifle(GwpObjectId owner) const
    {
        const GwpObjectId rifle = api->inventory_item_in_slot(owner, GWP_SLOT_RIFLE);
        return rifle != GWP_INVALID_OBJECT_ID && api->item_state(rifle) == GWP_ITEM_STATE_RELOAD;
    }
};
```

At least check the setter's return code in debug: `GWP_ERROR_NOT_FOUND` means the NPC (or the item) went offline between the decision and the call, `GWP_ERROR_INVALID_ARGUMENT` means the action or item does not fit (see "[Which actions and items are accepted](#which-actions-and-items-are-accepted)").

## Group functions

| Function | Thread | Description |
|---|---|---|
| `npc_best_weapon(npc)` | main | `best_weapon()`; `GWP_INVALID_OBJECT_ID` means none |
| `inventory_item_in_slot(owner, slot)` | main | `item_in_slot(slot)`, any inventory owner, `slot` is `GWP_SLOT_*` without a shift; `GWP_INVALID_OBJECT_ID` means empty |
| `npc_weapon_strapped(npc)` | main | `weapon_strapped()`: `1` means on the back |
| `npc_weapon_unstrapped(npc)` | main | `weapon_unstrapped()`: `1` means in the hands |
| `npc_is_weapon_going_to_be_strapped(npc, item)` | main | `is_weapon_going_to_be_strapped(item)` |
| `npc_set_item(self, npc, action, item, queue_size, queue_interval)` | main | `set_item(...)`; `GWP_QUEUE_DEFAULT` means argument not passed |
| `npc_aim_time(npc, weapon)` | main | `aim_time(weapon)`; `0xFFFFFFFF` means error |
| `npc_set_aim_time(self, npc, weapon, aim_time_ms)` | main | `aim_time(weapon, ms)` |
| `item_state(item)` | main | `get_state()`, `GWP_ITEM_STATE_*`; `GWP_ITEM_STATE_NONE` means not a hud item or not online |
| `item_animation_slot(item)` | main | `animation_slot()`; `GWP_ANIMATION_SLOT_NONE` means no slot, not a hud item, or not online |

Constants: `GWP_OBJECT_*`, `GWP_QUEUE_DEFAULT`, `GWP_SLOT_*`, `GWP_ITEM_STATE_*`, `GWP_ANIMATION_SLOT_NONE`.

The functions are at the end of `GwpEngineApi`, version 0.1. To check for the group, use `GWP_API_HAS(api, npc_set_aim_time)`; `item_state` and `item_animation_slot` were declared later, so use `GWP_API_HAS(api, item_animation_slot)`.
