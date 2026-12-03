---
title: "File-based item icons"
description: "One item icon is one texture file: the keys inv_icon, inv_upgrade_icon, inv_grid_width, and inv_grid_height."
sidebar:
  order: 33
importedUpdated: 2026-11-09
---

## What it is

GlobalWar has no shared atlas file `ui_icon_equipment.dds` from which the UI cuts a rectangle by coordinates. Now one item icon is one separate texture file:

- regular icons are in `gamedata\textures\ui\ui_icon_equipment\...`;
- icons for the technician and upgrades window are in `gamedata\textures\ui\ui_icon_upgrade_equipment\...`.

You don't need to build an atlas and pick `inv_grid_x` and `inv_grid_y`. You can replace one icon without rebuilding a shared texture.

The working contract for an item section:

```ini
inv_icon = ui_icon_equipment\...
inv_upgrade_icon = ui_icon_upgrade_equipment\...
inv_grid_width = N
inv_grid_height = M
```

## Keys

### `inv_icon`

The path to the regular icon without the `ui\` prefix and without an extension. It is used in the inventory, the item description, the pickup icon, and other regular windows.

```ini
inv_icon = ui_icon_equipment\weapons\wpn_knife
```

If a section inherits from a section that has `inv_icon`, you can leave the key out.

The engine loads the texture `ui\<inv_icon>`: the string `ui_icon_equipment\weapons\wpn_sks_b` becomes `ui\ui_icon_equipment\weapons\wpn_sks_b`. If the path is empty, the `ui\unknown` placeholder is used.

### `inv_upgrade_icon`

A separate icon for the technician and upgrades window. The regular `inv_icon` is not used in this window.

```ini
inv_upgrade_icon = ui_icon_upgrade_equipment\weapons\wpn_knife
```

The key is read strictly: if it is in neither the section nor its parents, `CInventoryItem::GetUpgrIconPath()` calls `R_ASSERT2` ("Item '…' doesn't has property 'inv_upgrade_icon'") and the game crashes. For items that open at the technician, the key is required (directly or through inheritance).

For weapons, the technician window first tries the dynamic icon (see [Dynamic inventory icons](../dynamic_inventory_icons/)). Until it is ready, the window shows the static one from `inv_upgrade_icon`.

### `inv_grid_width` and `inv_grid_height`

The icon size in grid cells. The keys are still needed: the UI uses them to compute the cell size in the inventory, the picture size in the item description, the pickup icon, and the fallback size in the technician window.

## The old `inv_grid_x` and `inv_grid_y`

The main scheme doesn't need them: the icon rectangle starts at `(0, 0)` (in `UICellCustomItems.cpp`, `gx = 0, gy = 0`), and the size comes from `inv_grid_width/height` or from the real texture resolution. Changing these keys in items is useless.

Two places still read them:

- `UIStatsIcon.cpp` — always reads both keys on an artefact (`r_float`);
- `UIHudStatesWnd.cpp` — the ammo icon in the bodycam panel; the keys are optional and default to `0`.

The old atlas infrastructure remains in `xrUICore\XML\UITextureMaster.cpp`, but item icons don't use it.

## Examples

`GlobalWar\gamedata\configs\weapons\ML\w_knife.ltx`:

```ini
inv_icon = ui_icon_equipment\weapons\wpn_knife
inv_upgrade_icon = ui_icon_upgrade_equipment\weapons\wpn_knife
inv_grid_width = 2
inv_grid_height = 1
```

`GlobalWar\gamedata\configs\weapons\SR\w_sks_b.ltx`:

```ini
inv_icon = ui_icon_equipment\weapons\wpn_sks_b
inv_upgrade_icon = ui_icon_upgrade_equipment\weapons\wpn_sks_b
inv_grid_width = 5
inv_grid_height = 1
```

The base values come through inheritance from `configs\defines.ltx` and `configs\misc\items\base.ltx`. There, `inv_upgrade_icon` is a placeholder that points to the regular set: `ui_icon_equipment\items\anm_base`.

## Directories

`ui_icon_equipment`: `ammo`, `backpacks`, `helmets`, `items`, `outfit`, `weapons`.

`ui_icon_upgrade_equipment`: `helmets`, `outfit`, `weapons`.

## Troubleshooting

**An item shows `ui\unknown`.** `inv_icon` is not set (and was not inherited), or there is no texture file at that path.

**The icon doesn't show in the technician window, or the game crashes with an assert.** Check `inv_upgrade_icon`: it is required, see above.

**The file is right, but the size is wrong.** Check `inv_grid_width` and `inv_grid_height`.

**I changed `inv_grid_x` and `inv_grid_y`, and nothing happens.** This is normal, see the section about the old keys.

**A child section works without `inv_icon`.** The value was inherited from the parent.

## Where the logic is (for engine developers)

- `inventory_item.cpp` — `GetInvIconPath()`, `GetUpgrIconPath()`;
- `ui\UIInventoryUtilities.cpp` — `GetEquipmentIconShader()` (the shader on `ui\<path>`);
- `ui\UICellCustomItems.cpp` — the main inventory and drag&drop;
- `ui\UIInventoryUpgradeWnd.cpp` — the technician window.
