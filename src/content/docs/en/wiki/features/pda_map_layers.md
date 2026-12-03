---
title: "Two-layer PDA map and the PDA Map Editor"
description: "The global PDA map with two layers (surface and underground), the pda_map_* keys in game_maps_single.ltx, and the in-game PDA Map Editor."
sidebar:
  order: 34
importedUpdated: 2026-11-09
---

## What it is

The global PDA map supports two independent layers: surface (`surface`) and underground (`underground`). For underground levels, you can set a separate global texture and lay local maps out on it. Transitions, smarts, and other map spots work within the selected layer.

To set the position of local maps, there is an in-game tool, the `PDA Map Editor`: you can tune the keys right in the game, without editing configs and restarting.

## How it works in the game

The player sees one active layer at a time. Each layer has its own global texture, its own set of local maps, and its own `global_rect` values.

- **Auto-switching.** When you open the PDA, the layer where the actor is located is selected: a surface location gives the surface layer, an underground one gives the underground layer. When you focus on a level or a position, the layer is also selected in advance.
- **Manual switching.** The map tab has the buttons `S` (surface layer) and `U` (underground layer). They help compare the layout of the layers and debug `global_rect` without teleporting.
- **The `bind map` binding** opens the same map window as the PDA tab.
- **Sublevels.** If a level has `[sub_level_map]` and `map_name#N` textures, the level map in the PDA, like the minimap, uses the texture of the current sector (see below).

## Keys in the data

### Level layer

In the level section in `game_maps_single.ltx`:

```ini
pda_map_layer = surface        ; or underground
```

Without the key (or with any value other than `underground`), the level counts as surface. A level lives in only one layer.

### Global map of a layer

```ini
[global_map]                   ; surface layer
texture    = ui\ui_global_map
bound_rect = ...
max_zoom   = ...

[global_map_underground]       ; underground layer
texture    = ui\ui_global_map_underground
bound_rect = ...
max_zoom   = ...
```

If there is no `[global_map_underground]` section, the underground layer uses `[global_map]`. For the surface layer, you can add an optional `[global_map_surface]` section; without it, `[global_map]` is used.

### Local level map fields

```ini
global_rect = x1, y1, x2, y2
pda_map_heading = 90
pda_map_texture_offset = 0.0, 0.0
pda_map_texture_scale = 1.0, 1.0
```

- `global_rect` — the logical rectangle of the level on the global map. It defines the position of spot objects.
- `pda_map_heading` — the rotation of the local map in the PDA, in degrees.
- `pda_map_texture_offset` — the shift of the image inside the logical rectangle.
- `pda_map_texture_scale` — the scale of the image inside the logical rectangle.

`offset` and `scale` adjust only the image. Don't use them instead of a correct `global_rect`.

## PDA Map Editor

An in-game ImGui tool for setting up local PDA maps. Start the game with the `-uidbg` key, open the ImGui editor, and choose **Tools → PDA Map Editor**. The editor works only at runtime and writes nothing to configs by itself: you tune the parameters in the game, then copy the block and paste it into `game_maps_single.ltx` by hand.

What it can do:

- choose the `surface` or `underground` layer and a specific local level map (the **Focus selection** button focuses the PDA on it);
- change `global_rect` (shift and size buttons), `pda_map_heading`, `pda_map_texture_offset`, `pda_map_texture_scale`;
- show the current values and the texture status; the **Reset to original** button restores the original values;
- copy a ready config block to the clipboard (**Copy block to clipboard**).

The **Switch global map textures** button temporarily swaps the textures of the surface and underground global maps. This shows where the underground local map lies relative to the surface. It is only a positioning mode: it is not written to configs.

## Local map sublevels

For labs, multi-floor complexes, and levels with several zones, the PDA switches textures like this:

```ini
map_labx8#0
map_labx8#1
map_labx8#2
map_labx8#3
```

The number is chosen by the current sector from `[sub_level_map]`. The map in the PDA shows the current floor and matches the minimap.

## Map setup order

1. Split the levels into layers with `pda_map_layer`.
2. Prepare a separate global texture for the underground layer.
3. Set rough `global_rect` values for the underground levels.
4. Open the `PDA Map Editor`, select a level, and fine-tune `global_rect`.
5. If needed, set `pda_map_heading`.
6. If the spot objects sit logically but the image is shifted, correct it with `pda_map_texture_offset`, and if the scale doesn't match, with `pda_map_texture_scale`.
7. Copy the final block to the clipboard and move it to `game_maps_single.ltx`.

For levels with sublevels, first check the `map_name#N` texture switching, and only then tune `offset` and `scale`.

If the spot objects sit logically but the image doesn't, the problem is usually in the texture, not in the object positions.
