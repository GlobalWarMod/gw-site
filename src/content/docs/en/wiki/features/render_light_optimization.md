---
title: "Light source render optimization (render_lights)"
description: "CRender::render_lights optimizations: shadow culling and budget, lamp conversion, NPC blob shadows, and the r2_* console variables."
sidebar:
  label: "Light source render optimization"
  order: 35
importedUpdated: 2026-09-05
---

Optimizations of `CRender::render_lights` — the function that renders the shadow map and accumulates lighting (accum) for dynamic light sources. The main CPU load appears when the scene has many light sources with shadows and many dynamic objects (NPCs).

The settings are the `r2_*` console variables (the list is below). Some optimizations are always on and have no variable of their own (see "Always on").

## Optimization overview

| Optimization | What it does | Effect |
|---|---|---|
| Distance culling | Lights beyond the threshold get no shadow map | Fewer flush lights blocks |
| Budget | A limit on shadow light slots: ranking by distance, whole lights (omnipart groups), a free slot for the light at the camera | Near lights always have shadows, no hemispheres and no flashlight flicker |
| Budget hysteresis | A distance bonus for lights rendered in the previous frame | No popping at the budget border |
| Faster re-test | Visibility re-test of budget lights every 4 frames | A light behind a wall gives up its slot sooner |
| Lamp conversion | Lamp POINT → SPOT along the light bone | 6 slots → 1, shadows are kept |
| Caster hull test | A caster is skipped if its shadow cannot reach the camera frustum | Less geometry in each smap |
| smapvis cache | Learned caster lists are kept during micro-movement of the light | Moving NPC flashlights get culling |
| Async occq | Non-blocking reads of occq visibility queries | Removes the CPU stall (up to 500 ms) |
| Parallel recording | Writing the smap in deferred contexts on workers | Draw call recording runs in parallel |
| NPC blob shadows | A box/skip instead of the full skeleton in the smap | Saves CalculateBones + draw calls |
| Shared spatial query | One q_sphere instead of a q_frustum per light | Removes the multiplier of DB traversals |

---

## Console variables

### Shadow distance culling

| CVar | `r2_light_shadow_dist` |
|---|---|
| Type | float |
| Default | 20 |
| Range | 0–200 |
| Description | The maximum distance from the camera to the **edge of the light volume** for rendering a shadow map (in meters). Lights beyond the threshold are skipped completely (neither shadow nor accum is rendered). 0 = off (all shadow lights are rendered). Hysteresis ×1.2: a light rendered in the previous frame is kept up to 20% beyond the threshold, so there is no flicker when you walk back and forth. For OMNIPART (point lights with a shadow = 6 parts), the distance is computed from the parent's `position + range` — all 6 parts are decided together. |

### Shadow light budget

| CVar | `r2_light_shadow_budget` |
|---|---|
| Type | int |
| Default | 64 |
| Range | 0–512 |
| Description | The maximum number of shadow light slots per `render_lights` call. 0 = no limit. The choice is made by **whole lights**: a shadow POINT = 6 OMNIPART = 6 slots, and the parts of one light are taken or dropped only together (no "hemisphere with a shadow"); a SPOT = 1 slot. Ranking is by the distance from the camera to the edge of the light volume (not by LOD — LOD saturates to 1.0 for most lights and doesn't tell near from far), with a bonus for lights rendered in the previous frame (see `r2_light_budget_hysteresis`). **Lights at the camera** (origin within 2 m — the player's flashlight) are always in the budget and don't use slots (the budget effectively grows). |

### Shadow budget hysteresis

| CVar | `r2_light_budget_hysteresis` |
|---|---|
| Type | float |
| Default | 0.8 |
| Range | 0.5–1.0 |
| Description | A distance bonus for a light rendered in the previous frame: its effective distance is multiplied by this value (0.8 = counted 20% closer). Anti-popping at the budget border — the shadow doesn't flicker at a borderline distance. 1.0 = off (pure sorting by distance). |

### Faster visibility re-test

| CVar | `r2_light_vis_refresh` |
|---|---|
| Type | int |
| Default | 4 |
| Range | 0–30 |
| Description | Re-tests the occq visibility of a light that holds a budget slot at least once every N frames (by default the engine tests once every 10–20 frames). A light that went behind a wall frees the scarce slot sooner. `_min` with the current schedule only shortens the wait and never extends it. 0 = the old behavior (10–20 frames). |

### Conversion of static level lights

| CVar | `r2_static_light_mode` |
|---|---|
| Type | int |
| Default | 0 |
| Range | 0–2 |
| Description | Engine conversion of static level lights (the `LIGHT_DYNAMIC` chunk, loaded in `CLight_DB::Load`). It works only when `r2_allow_r1_lights` is on (off by default — the static level lighting is rendered through lightmaps). **0** = off. **1** = large POINT lights are converted to a SPOT pointing down (6 budget slots → 1). **2** = remove the shadow (the light passes through geometry). The size threshold is `r2_static_light_range`. Read when the level loads. |

| CVar | `r2_static_light_cone` |
|---|---|
| Type | float |
| Default | 110 |
| Range | 30–120 |
| Description | The cone angle (in degrees) for mode 1 conversion (and for `r2_lamp_light_mode 1`). 110° is a wide cone, as close to a point light as possible. The engine's hard limit is 120°. |

| CVar | `r2_static_light_range` |
|---|---|
| Type | float |
| Default | 0 |
| Range | 0–100 |
| Description | The range threshold: convert only lights/lamps with a `range` greater than the value. 0 = all. It lets you convert only the expensive large sources and leave the small ones original. |

### Level lamp conversion (HangingLamp)

| CVar | `r2_lamp_light_mode` |
|---|---|
| Type | int |
| Default | 0 |
| Range | 0–2 |
| Description | Conversion of level lamps (`CHangingLamp`, created from all.spawn — street lamps, ceiling lamps). By default a lamp is a POINT with a shadow = **6 budget slots**; this is the main consumer in `render_lights`. **0** = off. **1** = POINT → SPOT along the light bone (6 slots → 1, shadows are kept, including NPC ones; swinging physical lamps light correctly — the direction is updated every frame). **2** = remove the shadow (0 slots, light through walls, **lamp shadows disappear completely**). The cone is `r2_static_light_cone`, the threshold is `r2_static_light_range`; author-made SPOT lamps are not converted again. It is applied when the lamp spawns, so it **requires a level reload** after a change. |

### Spot lights from level data

| CVar | `r2_light_editor_spot` |
|---|---|
| Type | int |
| Default | 0 |
| Range | 0–1 |
| Description | Respect the Spot type from the level data (`Flight::Type::Spot` + `direction` + `phi`): the engine used to ignore author-made spots and force everything to POINT. It works independently of `r2_static_light_mode`. Read when the level loads. |

### LOD shadow skip

| CVar | `r2_light_degrade_lod` |
|---|---|
| Type | float |
| Default | 1 |
| Range | 0–1 |
| Description | Skip shadow lights whose LOD is below the threshold. 0 = off. OMNIPART parts are not skipped by LOD separately. `accum_spot` multiplies the color by `get_LOD()`, so a skipped light gives only a few percent of intensity anyway — the disappearance is practically unnoticeable. |

### smapvis cache during micro-movement

| CVar | `r2_smapvis_move_eps` |
|---|---|
| Type | float |
| Default | 0.02 |
| Range | 0–0.5 |
| Description | The micro-movement tolerance of a light for keeping the smapvis cache (relative to the light range). 0 = always invalidate (the old behavior). Without the tolerance, moving NPC flashlights are re-learned every frame, so smapvis is useless. With the tolerance, the cache is kept for movements up to 2% of the range. It is invalidated when the direction, range, or cone changes. |

### NPC blob shadows

| CVar | `r2_smap_npc_blob` |
|---|---|
| Type | int |
| Default | 2 |
| Range | 0–3 |
| Description | The NPC shadow mode in the shadow map. **0** = full skeleton (the old behavior). **1** = blob (a unit cube of 12 triangles by the bounding sphere) when the model has no LOD model. **2** = blob for all distant NPCs. **3** = NPCs are fully excluded from the shadow map (maximum CPU saving). The SSA threshold is `r2_ssa_lod_char_a` (default 64). Near NPCs are always rendered with the full skeleton. |

---

## Always on

These optimizations work without console variables (they used to have `r2_smap_hull_cull`, `r2_light_occq_async`, `r2_mt_light_render`, and `r2_light_common_dynamic`; in `user.ltx` these lines no longer do anything).

- **Caster hull test.** A hull is built from the light's vertex through the caster's AABB up to the light range. If the hull is fully outside the camera frustum, the caster is skipped: at the visual level in `insert_static` and at the sector level in `build_subspace`.
- **Async occq.** Light visibility queries are read without blocking (`occq_try_get`): if the GPU result is not ready, the light is rendered by its previous visibility, and the query is finished in the next frame. This removes the CPU stall in `render_lights`.
- **Parallel shadow map recording** (DX11). Draw calls are recorded into deferred contexts on workers, and only `ExecuteCommandList` stays on the main thread. It is controlled by the shared variable `r2_mt_render` (0–1, default 1); on OpenGL it is always off.
- **Shared spatial query.** One `q_sphere` around the camera instead of a `q_frustum` for each light. The radius is `r2_light_shadow_dist` plus the maximum light range in the batch; with `r2_light_shadow_dist 0` the radius can be huge and there is no gain.

---

## Performance profiles

| CVar | Max performance | Balance | Quality |
|---|---|---|---|
| `r2_light_shadow_dist` | 15 | 30 | 0 (off) |
| `r2_light_shadow_budget` | 12 | 32 | 0 |
| `r2_light_budget_hysteresis` | 0.8 | 0.8 | 0.8 |
| `r2_light_vis_refresh` | 4 | 4 | 0 |
| `r2_lamp_light_mode` | 2 (no shadows) | 1 (SPOT conversion) | 0 |
| `r2_static_light_mode` | 2 | 1 | 0 (only with `r2_allow_r1_lights 1`) |
| `r2_smap_npc_blob` | 3 (skip) | 2 (blob) | 0 (full skeleton) |
| `r2_light_degrade_lod` | 1 (default) | 1 (default) | 0 |

---
