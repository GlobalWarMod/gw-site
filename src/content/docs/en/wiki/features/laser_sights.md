---
title: "Laser sights and the laser dot"
description: "The laser sight dot in the weapon addon system: the dot bone and the laser_* parameters in the addon section."
sidebar:
  order: 28
importedUpdated: 2026-11-09
---

## What it is

The laser sight dot works on top of the weapon addon system (`use_attachment_system`, see [Weapon addon system](../attachment_system/)). The dot is drawn as a separate `glow` and appears only where the beam hits a surface. The dot is not drawn in the air, and it has no separate model.

## How it works

If the addon model has a `dot` bone, the engine treats the addon as a laser sight source. If there is no such bone, no laser sight is created for this addon.

Every frame, while the weapon is active for the player and shown in the HUD (first person):

1. The engine takes the position of the `dot` bone on the addon's HUD model.
2. The beam direction is chosen so that, in the rest pose, the dot sits exactly at the screen center at any distance. Then this direction is carried over to the current (animated) weapon pose. So when the weapon animates, the dot moves with it.
3. A `RayPick` is done for the distance `laser_range`.
4. If there is a hit, the `glow` is placed at the hit point. If not, the dot is turned off.
5. If an obstacle is closer than the `dot` bone itself (the barrel is pressed against a wall), the dot is placed at the screen center.

The `dot` bone itself is hidden on the laser sight model.

## Parameters in the addon section

The parameters are read from the addon item's section. All of them are optional.

### `laser_glow_texture`

The `glow` texture for the dot. The default is `glow\glow_torch_r2`.

```ini
laser_glow_texture = glow\fx_volume1
```

### `laser_glow_radius`

The `glow` radius in world units: the bigger it is, the larger the dot. The default is `0.1`.

```ini
laser_glow_radius = 0.03
```

### `laser_color`

The dot color in the `r, g, b, a` format. The default is red: `1.0, 0.0, 0.0, 1.0`.

```ini
laser_color = 1.0, 0.0, 0.0, 1.0
```

### `laser_range`

The maximum beam distance. If there is no obstacle within this distance, the dot is not shown. The default is `20000.0`.

```ini
laser_range = 2000.0
```

## Example addon section

```ini
[lsa_1]
visual = dynamics\weapons\wpn_upgrade\lsa_1.ogf
laser_glow_texture = glow\fx_volume1
laser_glow_radius = 0.03
laser_color = 1.0, 0.0, 0.0, 1.0
laser_range = 2000.0
```
