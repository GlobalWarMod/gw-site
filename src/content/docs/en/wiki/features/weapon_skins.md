---
title: "Weapon skin system"
description: "Weapon skins without duplicating the model: model_cache_suffix, world_material_N, and hud_material_N replace the textures of .ogf materials."
sidebar:
  order: 31
importedUpdated: 2026-11-09
---

## What it is

The system takes the same `.ogf` model and replaces the textures of individual materials through the config. The geometry is not duplicated, and the set of materials inside the OGF doesn't change. The world model and the HUD model are set up independently.

Three keys:

- `model_cache_suffix` — the model cache suffix (separates the skin from the regular model);
- `world_material_N` — replaces a material texture of the world model;
- `hud_material_N` — replaces a material texture of the HUD model.

## How it works

**World model.** When an object gets its visual (`CGameObject::cNameVisual_set`), the engine reads `model_cache_suffix` and all `world_material_N` from the item section, registers the texture replacements, and creates the model with this suffix. It works for any game object (weapons, addons), not only for `CWeapon`.

**HUD model.** When a HUD item is created (`attachable_hud_item`), the same is done for the HUD section: `model_cache_suffix` and `hud_material_N` are read. The HUD visual comes from `item_visual` (or from `visual` if the model is monolithic).

When the OGF loads, each material is checked for a replacement. If there is one, the path from the config is used instead of the original texture.

### The replacement key and the role of `model_cache_suffix`

The replacement key is built like this:

```text
<visual_name_without_extension>:<material_number><model_cache_suffix>
```

The same suffix is part of the model cache key (the model pool). So one `.ogf` with different suffixes gives different cached variants. Without its own suffix, a skin shares the cache with the regular model: texture replacements can end up on an already loaded regular model. That's why the suffix is **required in both the main section and the HUD section**. It must be stable and unique for a specific skin.

If the suffix is only in the main section, the world model becomes a separate variant, but the HUD model stays regular.

## Keys

### `model_cache_suffix`

The model cache suffix. Examples:

```ini
model_cache_suffix = _sk1
model_cache_suffix = _black
model_cache_suffix = atch_scar_mag_20_2
```

### `world_material_N`

A texture replacement for a material slot of the world model. Set it in the main section of the weapon or item.

```ini
world_material_3 = wpn\w_bas\wpn_scar_main_black
```

### `hud_material_N`

A texture replacement for a material slot of the HUD model. Set it in the weapon's HUD section.

```ini
hud_material_7 = wpn\w_bas\wpn_scar_main_black
```

### What `N` means and the value format

- `N` is the material slot number in the OGF model (starting from 1). It is not a material name or an arbitrary identifier. If the number doesn't match the real slot, the replacement won't work or will change the wrong part of the weapon. Slots in the world and HUD models can differ.
- You can set indexes selectively: you don't need to fill in all values from `1` to `N`. Indexes from 1 to **64** are read (for world and for HUD separately).
- The value is a texture path. The engine also parses a second element (`shader_name`) but doesn't use it, so this replaces textures, not shaders. Use the format `world_material_1 = path\to\texture`.

## Where the keys are set

World model, main section:

```ini
[wpn_example_skin]
visual = dynamics\weapons\...\wpn_example_world.ogf
model_cache_suffix = _sk1
world_material_1 = wpn\example\skin\body
world_material_2 = wpn\example\skin\grip
```

HUD model, the HUD section of the same weapon:

```ini
[wpn_example_skin_hud]
item_visual = dynamics\weapons\...\wpn_example_hud.ogf
model_cache_suffix = _sk1
hud_material_1 = wpn\example\skin\body
hud_material_2 = wpn\example\skin\grip
```

`world_material_N` doesn't affect the HUD model, and `hud_material_N` doesn't affect the world one. Set up both sides separately: for example, recolor some materials in the world and more of them in the hands.

## Examples in the project

**A full skin** — `GlobalWar\gamedata\configs\weapons\SR\w_g3_tac_drum_sk1.ltx`. The sections `[wpn_g3tacdrum_sk1]` and `[wpn_g3tacdrum_sk1_hud]`, both with `model_cache_suffix = _sk1`. The world model has `world_material_1 … 5`, and the HUD has `hud_material_1 … 34`.

**A partial skin** — `GlobalWar\gamedata\configs\weapons\AR\w_scar_siber.ltx`. The sections `[wpn_scar_siber_black]` and `[wpn_scar_siber_black_hud]`, suffix `_sk1`. Only `world_material_3` and `world_material_4` change, and in the HUD, `hud_material_7` and `hud_material_10`.

**An addon skin** — `GlobalWar\gamedata\configs\weapons\addons\mags\mags762x51.ltx`, section `[atch_scar_mag_20_2]`: `model_cache_suffix` and `world_material_1`.

## How to make a skin

1. Create a new weapon section inherited from the base one, and a separate HUD section.
2. Add `model_cache_suffix` (unique for this skin) to both sections.
3. Pick the `world_material_N` numbers for the world model and the `hud_material_N` numbers for the HUD model.
4. Check the result in the world and in the player's hands.

To recolor only part of the weapon, list the needed indexes and leave out the rest.

## Hot reload

The model and the HUD item live in a cache (the model pool and the HUD pool). So after you edit the config, the `.ogf`, or the material indexes, the old instance may remain. You need a hot reload or a full re-creation:

- world model — `CGameObject::ReloadVisualFromDisk()` deletes the visual with `bDiscard = true` and calls `cNameVisual_set()` again;
- HUD model — `player_hud::hot_reload_attached_weapon_hud()` removes the HUD item from the pool, destroys the models with `bDiscard = true`, and creates the item again.

## Link to dynamic icons

The dynamic weapon icon bake (`weapon_inv_icon.cpp`) also calls `model_Create(visual, model_cache_suffix)`, so the icon gets the skinned world model. For details, see [Dynamic inventory icons](../dynamic_inventory_icons/).

## Troubleshooting

**The skin didn't apply to the world model.** Check that: `model_cache_suffix` is set in the main section; the `world_material_N` numbers match the world OGF slots; the texture path is correct; `visual` points to the right model.

**The skin didn't apply to the HUD model.** `model_cache_suffix` and `hud_material_N` must be in the HUD section, not in the main one, and the numbers must match the HUD OGF, not the world one.

**The wrong material is replaced.** Almost always a wrong `N`: compare the numbers with the slots of the right model (world or HUD).

**The skin conflicts with the base model.** Check that the skin has its own `model_cache_suffix`, that it is set the same way in the needed sections, and that another skin of the same model doesn't use the same suffix.

**Nothing changed after I edited the config or the OGF.** An old cached instance remains: do a hot reload (see above) or restart the loading.

**I try to change the shader, and it doesn't work.** The second element of the value is not used: only textures are replaced.
