---
title: "Project features"
description: "Description of the GlobalWar engine and game features: the weapon addon system, icons, the PDA map, player spawn, and render optimization."
sidebar:
  order: 0
  label: "Section overview"
importedUpdated: 2026-11-09
---

This section describes the features developed within the GlobalWar project: config keys, console commands, and behavior.

Weapons and addons:

- [Attachment system](attachment_system/) — a weapon is assembled from addons that attach to weapon slots and to each other.
- [Laser sights and the laser dot](laser_sights/) — the `dot` bone and the `laser_*` parameters in the addon section.
- [Addon and slot conflict zones](conflict_zones/) — when a new addon removes an old one or cannot be installed.
- [Weapon skin system](weapon_skins/) — replacing model textures through `model_cache_suffix`, `world_material_N`, `hud_material_N`.

Icons:

- [Dynamic weapon inventory icons](dynamic_inventory_icons/) — the icon is rendered from the 3D model; the `inv_icon_bake_*` console commands.
- [File-based item icons](equipment_icons/) — one item icon is one file: `inv_icon`, `inv_upgrade_icon`.

World and interface:

- [Player starting spawn](player_spawn/) — Lua functions for choosing the start point of a new game.
- [Two-layer PDA map and the PDA Map Editor](pda_map_layers/) — the surface and underground map layers, an in-game editor.

Graphics:

- [Light source render optimization](render_light_optimization/) — the `r2_*` console variables for shadows and light.
