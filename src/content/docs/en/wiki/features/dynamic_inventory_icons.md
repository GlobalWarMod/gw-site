---
title: "Dynamic weapon inventory icons"
description: "Dynamic weapon icons: rendering the 3D model into a $user$ RT, the inventory and technician presets, an icon from another section's model (inv_icon_model), and bake to DDS."
sidebar:
  order: 30
importedUpdated: 2026-11-15
---

## What it is

The project implements dynamic weapon icons. The engine doesn't assemble the picture from `inv_icon_alt` layers. Instead, it renders the real 3D weapon model into a separate `$user$` render target and shows the result in the UI.

This gives two things:

- the inventory and the technician show the current weapon model together with the installed addons;
- the same presets can be used to bake ready-made DDS icons (the `inv_icon_bake_*` console commands).

The system code is `xrGame\weapon_inv_icon.cpp`. The DX11 part of rendering and DDS saving is `Layers\xrRender_R2\r2_weapon_icon.cpp`. The settings are read at game start and after `reload_system_ini`. Icons are re-created after addon changes and after a weapon hot reload.

## How the system is enabled

Two sides are needed.

### 1. Global enable

The global settings are in:

- `GlobalWar\gamedata\configs\misc\weapon_inv_icon.ltx`

The key section:

```ini
[weapon_inv_icon]
enabled = true
preset_section_inventory = weapon_inv_icon_inventory
preset_section_technician = weapon_inv_icon_technician
```

If `enabled = false`, the runtime queue and the UI switching mostly don't work. The bake commands may still try to render and save DDS, but the engine writes a separate warning that the system is globally off.

### 2. Enabling on the weapon section

On a specific weapon, the system is enabled through:

```ini
use_dynamic_inv_icon = true
```

The check is done in `weapon_inv_icon::IsEnabledForSection()` and `weapon_inv_icon::IsEnabledForItem()`.

Without `use_dynamic_inv_icon = true` (except for sections with `inv_icon_model` — see "[Icon from another section's model](#icon-from-another-sections-model-inv_icon_model)"):

- the section doesn't enter the runtime pipeline
- the UI doesn't switch to the `$user$` RT
- `inv_icon_bake_dds` skips such a section

## Global settings and presets

`misc\weapon_inv_icon.ltx` has two groups of settings:

- general system settings
- preset sections for the two render modes

### The `[weapon_inv_icon]` section

Keys (the default value is in parentheses, used if the key is missing):

- `enabled` (`false`) - turns the dynamic weapon icon system on or fully off.
- `log_config_on_load` (`true`) - writes one log line saying that the dynamic icon config is loaded.
- `icon_size` (`256`) - the old fallback icon size, used only as a fallback if the engine couldn't get a normal size from `inv_grid`.
- `cam_dist_mul` (`1`) - a general camera distance multiplier for all dynamic icons. A smaller value puts the camera closer to the weapon, a larger one puts it farther.
- `fov_deg_mul` (`1`) - a general camera field-of-view multiplier. A smaller value makes the icon bigger, a larger one fits more of the model into the frame.
- `icons_per_frame` (`2`) - how many weapon icons can be finished per frame.
- `icons_per_frame_inventory_open` (`1`) - a separate per-frame limit while the inventory or the trade window is open.
- `model_icons_per_frame` (`2`, allowed 1–64) - the limit of `inv_icon_model` icon snapshots per frame (see below).
- `rt_budget_mb` (`192`, allowed 0–4096) - the video memory budget for icon RTs in MB; on weak hardware the engine can lower it by itself (the log line `icon RT budget ... MB (config ..., hw policy)`). Extra RTs are evicted.
- `pivot_use_root_bone` (`true`) - the camera is centered on the model's root bone; this usually gives neater centering.
- `preset_section_inventory` (`weapon_inv_icon_inventory`) - the section with the base settings for the icon in the regular inventory.
- `preset_section_technician` (`weapon_inv_icon_technician`) - the section with settings for the large icon at the technician.
- `preset_section_model` (`weapon_inv_icon_model`) - the preset section for `inv_icon_model` icons.
- `debug_trace` (`false`) - a detailed log of how the system works.
- `debug_inv_icon_cache` (`false`) - a detailed log of the render queue, the cache, and RT reuse.
- `debug_break_on_schedule` (`false`) - a debug option for programmers: a breakpoint when an item is queued.
- `debug_break_on_process` (`false`) - a debug option for programmers: a breakpoint during the render pass.

### Preset sections

By default these are used:

- `[weapon_inv_icon_inventory]`
- `[weapon_inv_icon_technician]`

Both sections support the same set of keys (the default value is in parentheses, used if the key is missing):

- `yaw_deg` (`0`) - turns the weapon in the frame left or right.
- `pitch_deg` (`-15`) - tilts the weapon up or down.
- `roll_deg` (`0`) - rolls the weapon sideways around its long axis.
- `cam_dist` (`1.2`) - the camera distance to the weapon for this preset.
- `fov_deg` (`35`) - the camera field of view for this preset.
- `proj_aspect` (`1`) - an extra frame proportion correction if the model looks too stretched or too narrow.
- `frame_shift_ax` (`0`) - shifts the weapon in the frame horizontally.
- `frame_shift_ay` (`0`) - shifts the weapon in the frame vertically.
- `rt_grid_width` (`64`) - how many render target pixels of width are allocated per icon cell.
- `rt_grid_height` (`64`) - how many render target pixels of height are allocated per icon cell.
- `ui_grid_width` (same as `rt_grid_width`) - what width of the finished texture the UI takes to show one icon cell.
- `ui_grid_height` (same as `rt_grid_height`) - what height of the finished texture the UI takes to show one icon cell.

Inside the engine this is stored as two presets:

- `eWpnInvIcon_Inventory`
- `eWpnInvIcon_Technician`

## Overrides in the weapon section

Any weapon section with `use_dynamic_inv_icon = true` can override the parameters of a specific preset. They are read through `ReadPresetFloatOverride()` and `ResolveWeaponPreset()`.

The keys supported for `inventory`:

- `yaw_deg_inventory` - turns the weapon for the inventory icon left or right.
- `pitch_deg_inventory` - tilts the weapon for the inventory icon up or down.
- `roll_deg_inventory` - rolls the weapon sideways for the inventory icon.
- `cam_dist_inventory` - sets the camera distance to the weapon for the inventory icon.
- `fov_deg_inventory` - sets the camera field of view for the inventory icon.
- `proj_aspect_inventory` - adjusts the frame proportions for the inventory icon if the model looks too narrow or stretched.
- `frame_shift_ax_inventory` - shifts the weapon in the inventory icon frame horizontally.
- `frame_shift_ay_inventory` - shifts the weapon in the inventory icon frame vertically.
- `rt_grid_width_inventory` - sets the render target width for one inventory icon cell.
- `rt_grid_height_inventory` - sets the render target height for one inventory icon cell.
- `ui_grid_width_inventory` - sets what width of the finished texture the UI takes to show the inventory icon.
- `ui_grid_height_inventory` - sets what height of the finished texture the UI takes to show the inventory icon.

And the same set for `technician`:

- `yaw_deg_technician` - turns the weapon for the technician icon left or right.
- `pitch_deg_technician` - tilts the weapon for the technician icon up or down.
- `roll_deg_technician` - rolls the weapon sideways for the technician icon.
- `cam_dist_technician` - sets the camera distance to the weapon for the technician icon.
- `fov_deg_technician` - sets the camera field of view for the technician icon.
- `proj_aspect_technician` - adjusts the frame proportions for the technician icon if the model looks too narrow or stretched.
- `frame_shift_ax_technician` - shifts the weapon in the technician icon frame horizontally.
- `frame_shift_ay_technician` - shifts the weapon in the technician icon frame vertically.
- `rt_grid_width_technician` - sets the render target width for one technician icon cell.
- `rt_grid_height_technician` - sets the render target height for one technician icon cell.
- `ui_grid_width_technician` - sets what width of the finished texture the UI takes to show the technician icon.
- `ui_grid_height_technician` - sets what height of the finished texture the UI takes to show the technician icon.

If an override is not set, the value from the preset section is used.

## How the RT and UI sizes are computed

The system separates two notions:

- the render target size in pixels
- the size of the area that the UI actually samples from the finished texture

The weapon sizes come from:

- `inv_grid_alt_width` and `inv_grid_alt_height`, if they exist
- otherwise `inv_grid_width` and `inv_grid_height`

The RT size is computed like this:

```text
RT width  = inv_grid_width  * rt_grid_width_<preset>
RT height = inv_grid_height * rt_grid_height_<preset>
```

The UI source rect is computed like this:

```text
UI width  = inv_grid_width  * ui_grid_width_<preset>
UI height = inv_grid_height * ui_grid_height_<preset>
```

This lets you make the RT wider or taller than the regular icon, and then take exactly the needed area in the UI without squashing the model.

Separately, `BuildIconViewProj()` builds the projection aspect as:

```text
aspect = (rt_height / rt_width) * proj_aspect
```

## How the icon frame is built

`BuildIconViewProj()` builds the camera from:

- the preset's yaw/pitch/roll
- `cam_dist`
- `fov_deg`
- `frame_shift_ax`
- `frame_shift_ay`
- the global multipliers `cam_dist_mul` and `fov_deg_mul`

The pivot point is taken through:

- the root bone, if `pivot_use_root_bone = true`
- otherwise through the old behavior by origin or bounding box

The world weapon path uses `WeaponIconModelPivot()`. The visual-only bake path has an analog, `VisualIconModelPivot()`.

## Runtime pipeline

### Queue

Items are put into the render queue (`ScheduleItem()`, `ScheduleWeapon()`), and `ProcessRenderPass()` does the pass. Not everything is drawn in one frame, only the budget: `icons_per_frame`, or `icons_per_frame_inventory_open` if the inventory or the trade window is open. This way a series of offscreen 3D renders doesn't drop the FPS. If an icon is not finished within a frame, the item goes into the queue again.

### Shared RT per section

For a just-spawned item, a shared `$user$` RT for the whole weapon section is used:

```text
$user$itm_inv_sect_<section>_<preset>
```

When both presets are already rendered for a section, the next item of the same section gets the ready icon right away without a new GPU pass.

### Per-instance RT after a model change

When the model composition really changes (`CInventoryItem::InvalidateDynamicInventoryIcons()`), the item switches to its own texture:

```text
$user$itm_inv_<section>_<object_id>_<preset>
```

The icons of all presets are reset, and the item is queued again. This way an instance with unique addons doesn't show the shared RT of the "bare" section.

## When an icon is invalidated

The key point is that the world model composition must match what is actually displayed on the item.

So invalidation is done:

- after addon changes
- after spawning default addons
- after a weapon hot reload
- after `reload_system_ini`
- after a device reset (`vid_restart`, a resolution change): `CResourceManager::reset_begin/reset_end` re-creates all `$user$` RTs empty, so `weapon_inv_icon` listens to `Device.seqDeviceReset`, resets the RTs, the UI shader cache, the section map, and the epoch, and queues all items with `use_dynamic_inv_icon` again

The default addons case is especially important. In `Weapon.cpp`, there is separate logic that, after `SpawnDefaultAddons()`, sets the flag `m_defer_inv_icon_invalidate_after_reload`, and then calls `InvalidateDynamicInventoryIcons()` when the needed `IKinematics` are already created.

This is needed so the shared RT doesn't stay from a "clean" barrel if the default addons added new meshes.

Separately, `CWeapon::HotReloadModelsAfterSystemIni()` does:

- `InvalidateDynamicInventoryIcons()`
- `weapon_inv_icon::RenderDynamicInvIconsImmediateForItem(this)`

That is, after a hot reload, the active weapon can be rebuilt right away, without waiting for the queue.

## How the UI switches to the dynamic RT

The hookup is done in two places.

### Inventory and the drag-drop cell

`UICellCustomItems.cpp`:

- checks `weapon_inv_icon::IsEnabledForItem()` or `IsEnabledForSection()`
- watches `DynamicInvIconRevision()` and the readiness of the needed preset
- shows the regular `inv_icon` while the RT is not ready yet
- once it is ready, attaches a shader to the `$user$` RT through `InventoryUtilities::GetInstanceRtIconShader()`

A separate overlay is used for the dynamic icon, and the base icon can be hidden when the RT is ready.

In addition, for a dynamic icon the old layered icon overlays and addon decals are turned off, because the new RT icon already contains the whole weapon with its addons.

### Technician window

`UIInventoryUpgradeWnd.cpp` uses the preset:

```text
eWpnInvIcon_Technician
```

If the RT is ready, the technician window takes the dynamic `$user$` texture. If not, the regular upgrade/inventory icon stays.

## Icon from another section's model (`inv_icon_model`)

The item icon is a snapshot of **another** 3D model, not the model of the item itself. An example is the kits of the "Base Building" addon (`gwd_base_building`): on the ground the kit is a toolbox, but in the inventory, at the trader, and in the stash you see the furniture it places. The mechanism is the same as for weapons: rendering into a `$user$` RT, one RT per section, shown on top of `inv_icon`.

```ini
[my_kit_chair]:my_kit_base
inv_icon       = ui_icon_equipment\items\repairkits\toolkit_1 ; fallback icon (until the snapshot is ready, old engine)
inv_icon_model = my_chair_type                               ; the section whose visual is snapshotted
; or the model directly, as a visual key:
;inv_icon_model = dynamics\stul\stul_wood_01
inv_grid_width  = 2
inv_grid_height = 1
```

- The value is a section name (its `visual` is taken, with inheritance) or a model name (as a `visual` key; you can leave out `.ogf`). If there is no section with that name, the value counts as a model.
- `use_dynamic_inv_icon` is not needed: the key enables the icon by itself (if `[weapon_inv_icon] enabled = true`). An explicit `use_dynamic_inv_icon = false` turns it off — `inv_icon` stays.
- The frame is built from the model's box (`vis_data.box`): the camera looks at the box center at the preset angles and stands so close that all eight box corners take the `fill` share of the icon; the projection is centered. A large model and a small one fit their cells equally well.
- The whole RT is drawn into the item's cell (`inv_grid_width` × `inv_grid_height`), without the 1:1 mapping to the 64-texel grid that weapons have. By default there are 128 RT texels per cell: 2×1 gives 256×128 (128 KB of video memory).
- The model is taken from the pool (`model_Create`) only for the time of the snapshot and is returned to the pool without `discard` (`model_Delete`): releasing someone else's instance from the pool was the cause of the crash from the `addon_base_building` plan, §17.25. The model file is checked before `model_Create` (`gw::preview_model::ModelFileExists`): without a file, the pool would stop the game. The instance is not changed (neither shaders nor bone visibility).
- Only the opaque g-buffer passes (`render_graph`) get into the frame, without light — as for weapons. A model made entirely of glass or emission will give an empty icon: for such an item, use `use_dynamic_inv_icon = false`.

### Angle

The default preset (in code; the `[weapon_inv_icon_model]` section or the name from `[weapon_inv_icon] preset_section_model` overrides it):

| Key | Default | Meaning |
|---|---|---|
| `yaw_deg` | `35` | camera rotation around the vertical; `0` — the camera is on the +Z side of the model |
| `pitch_deg` | `25` | the camera is this many degrees above the horizon (−80…80) |
| `fov_deg` | `20` | vertical field of view: smaller is closer to a flat (orthogonal) picture |
| `fill` | `0.9` | the share of the icon taken by the model's box (0.3…1) |
| `rt_grid_width` / `rt_grid_height` | `128` | RT texels per cell |
| `ui_grid_width` / `ui_grid_height` | same as `rt_grid_*` | how many RT texels to show |

`roll_deg`, `cam_dist`, `frame_shift_*`, `proj_aspect`, `cam_dist_mul`, `fov_deg_mul`, and `pivot_use_root_bone` don't apply to such icons. On the item section, there are the same overrides with the `_inventory` suffix: `yaw_deg_inventory`, `pitch_deg_inventory`, `fov_deg_inventory`, `fill_inventory`, `rt_grid_width_inventory`, and so on.

### Queue and cost

- Rendering on request: as for weapons, only when the cell with the item is shown. A cell made from a section string (Lua `CUIDragDropListEx:AddItem("секция")`, the debug spawner) also asks for a snapshot by itself (`weapon_inv_icon::ScheduleSection`): a live item is not needed for such an icon. For sections without `inv_icon_model`, a cell made from a string still waits until a live item draws the icon.
- The first time a model is met, its `.ogf` and textures are loaded from disk (a few ms), so there are at most `[weapon_inv_icon] model_icons_per_frame` such snapshots per frame (default `2`) — on top of the general `icons_per_frame`. A trader with 90 kits of different models fills all icons in about 45 frames; until then `inv_icon` is visible.
- The RT lives until the end of the session, or until it is evicted by `rt_budget_mb` / `vid_restart` / a hot reload — then it is captured again on request. It is not written to disk.
- If there will be no snapshot (the key is empty, the section has no `visual`, there is no model file, the box is empty), one line `! [weapon_inv_icon] gave up the model icon of [...]` is written, and `inv_icon` is shown until the settings are reloaded. A render failure (the device is not ready, `albedo_wo`) is retried up to 8 more times.

## Console commands

```ini
inv_icon_bake_dds [section]
inv_icon_bake_current_dds
inv_icon_stats
```

`inv_icon_stats` writes a summary to the log: how many items with dynamic icons are online, how many requested an icon, how many are ready per preset, the render queue length (`icons_per_frame`, the limit with an open inventory), and the state of `inv_icon_model` icons (`model icons (inv_icon_model): N section(s) pending, ..., given up`). Without a renderer, it writes `! [inv_icon_stats] no renderer on this instance`.

### `inv_icon_bake_dds [section]`

The command calls:

```text
weapon_inv_icon::BakeDynamicInvIconsToDds(a)
```

Behavior:

- if a section is specified, the bake runs only for it
- if the argument is empty, the engine goes through all `pSettings` sections
- for each valid section, both presets are made: `inventory` and `technician`

Output paths:

- `ui\weapon_inv_bake\inventory\<section>.dds`
- `ui\weapon_inv_bake\technician\<section>.dds`

Save format:

- persisted `$user$` RT
- DDS DXT5 / BC3
- DX11 only

### `inv_icon_bake_current_dds`

The command bakes the weapon the actor currently holds in their hands.

Behavior:

- the command arguments are ignored
- `actor->inventory().ActiveItem()` is taken
- if the active item is not a weapon, the command ends with an error
- the icon is captured from the current state of the world model, including the current addons

The files are saved to the same directories:

- `ui\weapon_inv_bake\inventory\<section>.dds`
- `ui\weapon_inv_bake\technician\<section>.dds`

## How the bake pipeline works

There are two close but different variants.

### Bake of all sections

`BakeDynamicInvIconsToDds()`:

- checks that the game runs on a client with a renderer
- requires a level and singleplayer
- checks the section conditions
- creates a temporary weapon object through `F_entity_Create`, `Level().Objects.Create()`, and `net_Spawn()`
- turns on snapshot mode through `SetWeaponIconSnapshot(true)`
- calls `WeaponIcon_RenderToTexture()` for each preset
- then calls `WeaponIcon_SavePersistedUserRtToDdsDxt5()`
- after that, frees the temporary `$user$` RT

The temporary `CWeapon` is needed precisely because default addons and part of the world-model logic live on a real weapon object, not on a plain OGF.

### Bake of the player's current weapon

`BakeCurrentActorWeaponInvIconToDds()`:

- doesn't create a temporary object
- uses the already existing `CWeapon*` of the active item
- renders the current real state of the world model

## Limits and required conditions

For runtime and bake, keep the following conditions in mind.

### Required conditions for bake

- not a dedicated server
- `GEnv.Render` exists
- there is an active level
- the game type must be singleplayer

### Required section conditions for `inv_icon_bake_dds`

- `use_dynamic_inv_icon = true`
- there is a `visual`
- there is `inv_grid_width/inv_grid_height` or `inv_grid_alt_width/inv_grid_alt_height`
- `class` contains `WP_`

There is also a filter by `parent_section`:

- if `parent_section` is set
- and it is not equal to the section's own name
- the section counts as a variant/child and is skipped

This is done so the bake doesn't produce DDS files for child scope or variant sections if they have the same base root section.

### Renderer path limits

Saving DDS works only on the DX11 path.

In `Render.h`, the base implementation of `WeaponIcon_RenderToTexture()` and `WeaponIcon_SavePersistedUserRtToDdsDxt5()` is a stub.

The working implementation is in:

- `xray-16\src\Layers\xrRender_R2\r2_weapon_icon.cpp`

There:

- the persisted UI RT is stored in `s_persist_icon_ui_rt`
- DDS is saved through `DirectXTex`
- compression goes into `DXGI_FORMAT_BC3_UNORM`

If the DX11 path is not active, the log says that `WeaponIcon_RenderToTexture` is not supported and returns `false`.

## Practical section example

You can take a real example from `GlobalWar\gamedata\configs\weapons\SR\w_sks_b.ltx`.

```ini
use_dynamic_inv_icon = true
; inventory icon
yaw_deg_inventory = -70
pitch_deg_inventory = -0
cam_dist_inventory = 1.1
fov_deg_inventory = 46
frame_shift_ax_inventory = -0.34
frame_shift_ay_inventory = -0.08
; technician icon
cam_dist_technician = 3.4
fov_deg_technician = 40
frame_shift_ax_technician = -0.3
frame_shift_ay_technician = -0.2

rt_grid_width_technician = 128
rt_grid_height_technician = 308
ui_grid_width_technician = 128
ui_grid_height_technician = 308
```

The practical meaning of this set:

- for the inventory, the weapon is captured closer and more compact
- for the technician, a farther camera and a tall frame are used
- the technician portrait gets a separate RT/UI size, not equal to the regular inventory icon

## Typical usage scenarios

### Enable a dynamic icon on a new weapon

1. Make sure `misc\weapon_inv_icon.ltx` has `enabled = true`.
2. Add `use_dynamic_inv_icon = true` to the weapon section.
3. Set up `*_inventory` and, if needed, `*_technician`.
4. Check the icon in the inventory and in the technician window.

### Generate DDS for a set of weapons

```ini
inv_icon_bake_dds
```

Or only for one section:

```ini
inv_icon_bake_dds wpn_sks_b
```

### Capture DDS from the player's current weapon

```ini
inv_icon_bake_current_dds
```

This is useful if it is important to save the icon with exactly the set of addons already installed on the active instance.

## Troubleshooting

### A section is skipped in `inv_icon_bake_dds`

Look at the final log of this kind:

- `skip [section] (no visual)`
- `skip [section] (no inv_grid)`
- `skip [section] (class not WP_*)`

A section can also quietly land in the skip counters if:

- `use_dynamic_inv_icon = false`
- `parent_section` points to another root section

### `render failed`

Check:

- that a client with a renderer is running
- that it is not a dedicated server
- that the DX11 path is active
- that the section has a valid `visual`
- that the renderer has no unsupported state like `albedo_wo`

### `save DDS failed`

Check:

- that `$game_textures$` resolves correctly
- that the path `ui\weapon_inv_bake\...` is writable
- that the RT was really created and filled successfully
- that a DX11 build with `WeaponIcon_SavePersistedUserRtToDdsDxt5()` is used

### The icon in the UI didn't update after an addon change

Check that after the weapon composition change, the flow really reached:

- `InvalidateDynamicInventoryIcons()`
- or `QueueDynamicInvIconRefresh()`
- or `RenderDynamicInvIconsImmediateForItem()`

On an ini hot reload, the system additionally resets all user RTs, clears the shader cache, and queues dynamic-icon items again through `HotReloadInvIconSettings()`.

### The inventory shows the old and the new logic at once

If a dynamic-icon weapon still shows layered overlays or addon decals, this is not the intended behavior. For sections with `use_dynamic_inv_icon = true`, the UI deliberately turns off the old layers and separate addon decals, because the final RT already contains the whole assembled model.
