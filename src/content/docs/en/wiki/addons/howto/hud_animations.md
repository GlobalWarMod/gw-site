---
title: "How to: HUD, hands, and animations"
description: "A weapon's HUD section, weapon position in hands and when aiming, new .omf animations, your own hands, shifting attachments on the HUD, and tuning all of this right in the game. How to add the weapon itself…"
sidebar:
  label: "HUD, hands, and animations"
  order: 107
importedUpdated: 2026-11-09
---

How to add the weapon itself: "[How to: items and NPCs](../items_npc/#how-do-i-add-a-new-weapon)".

## What keys does a weapon's HUD section have?

A weapon refers to a HUD section with the `hud` key. The HUD section describes the first-person model, its position in the hands, and the animations. Inherit your own HUD section from the HUD of a similar weapon: the required keys will come from it.

```ini
; my_ak\gamedata\configs\mod_system_my_ak.ltx
[my_ak_hud]:wpn_ak74_n_hud
; the first-person model (no key - a monolithic model: visual is used, and the position comes from position / orientation)
item_visual             = dynamics\weapons\my_ak\my_ak_hud.ogf
; hands relative to the camera: _16x9 - for a widescreen,
; no suffix - for 4:3 (no key - _16x9 is used)
hands_position_16x9     = 0.008475,-0.020600,0.191500
hands_orientation_16x9  = 0,0,0
hands_position          = 0.008475,-0.020600,0.191500
hands_orientation       = 0,0,0
; hands shift when aiming
aim_hud_offset_pos_16x9 = -0.067172,0.019509,-0.091801
aim_hud_offset_rot_16x9 = 0,0.000530,0
aim_hud_offset_pos      = -0.067172,0.019509,-0.091801
aim_hud_offset_rot      = 0,0.000530,0
; the bullet and shell exit point: a bone + an offset, always as a pair
fire_bone               = wpn_body
fire_point              = 0,0.0126,0.3581
```

| Key | What it sets |
|---|---|
| `item_position`, `item_orientation` | the weapon model relative to the hands bone (required) |
| `aim_hud_offset_alt_pos/rot` | the second aiming mode (a weapon without the attachment system) |
| `gl_hud_offset_pos/rot` | aiming from the grenade launcher (required, by default from `hud_base`) |
| `fire_bone2` + `fire_point2`, `shell_bone` + `shell_point` | the grenade launcher, shell ejection |
| `hud_material_N`, `model_cache_suffix` | your own texture for the model's N-th material without a new `.ogf` |
| `anm_*` | animations (see below) |

- Set the same values in the keys with `_16x9` and without: most players have a widescreen, and the `_16x9` keys are read.
- `fire_bone` without `fire_point` (and vice versa) is an error on load. The same goes for `fire_bone2` / `shell_bone`.

More: "[How to: two addons change one weapon](../weapon_conflicts/#how-do-i-keep-both-versions-of-a-weapon)".

## How do I shift a base game weapon in the hands without copying the file?

Use a DLTX patch to edit only the needed keys of the HUD section. Do not copy the `w_*.ltx` file: every copied key is a possible conflict.

```ini
; my_hud_fix\gamedata\configs\mod_system_my_hud_fix.ltx
; "!" - edit an existing section, the other keys stay
![wpn_fn2000_hud]
hands_position_16x9     = 0.010000,-0.022000,0.190000
hands_position          = 0.010000,-0.022000,0.190000
aim_hud_offset_pos_16x9 = -0.067172,0.020100,-0.091801
aim_hud_offset_pos      = -0.067172,0.020100,-0.091801
```

- Weapon variants (`wpn_fn2000_sk1_hud` and so on) inherit from the base HUD section: an edit of the base one also applies to them, if the variant does not set the key itself.
- It is easier to pick the numbers in the game, see the next question.

More: "[DLTX: ltx patches](../../patches/#dltx-ltx-patches)".

## How do I tune the position right in the game?

The engine has a **Hud Tuner** window. Launch the game with the `-uidbg` key, take a weapon in your hands, press `F10` (it opens the editor window), and choose **Tools → Hud Tuner** in the menu. The sliders change the position of the hands, aiming, the grenade launcher, `item_*`, exit points, and attachment shifts on the fly.

```
xrEngine.exe -uidbg -addon_dir "D:\work\my_addons"
    -uidbg opens the Tools menu in the editor window (F10)
```

The **Copy formatted values to clipboard** button copies the result to the clipboard as ltx keys with a `[<худ-секция>]` header. Paste them into your patch and replace the header with `![<худ-секция>]`.

- The copied keys are only for the current screen format (`_16x9` or no suffix). Add the other variant yourself with the same numbers.
- The clipboard gets all the window's keys, and not only HUD ones: `addon_slot_*_offset`, `<аттач>_offset` / `_scale`, `attachment_system_offset_on_world_model` are weapon section keys, so move them to `![<оружие>]`. Leave in the patch only what you actually changed.
- While the window is active, input goes to it. The **Pause** checkbox stops the game.

## How do I add new animations?

The key is `anm_<действие> = <анимация рук>, <анимация оружия>, <скорость>`. The hands animation is looked up in the hands models, and the weapon animation in the `item_visual` model. The second and third parts are optional: without the second, the name is the same for hands and weapon, and without the third, the speed is `1`.

```
my_ak\gamedata\
  configs\mod_system_my_ak.ltx
  meshes\globalwar_weapons\wpn_hand_animations\my_ak_hands.omf
  meshes\dynamics\weapons\my_ak\my_ak_hud.ogf
  anims\camera_effects\weapon\my_ak_reload.anm
```

```ini
; my_ak\gamedata\configs\mod_system_my_ak.ltx
; your own HUD section from the first question; for a base game weapon - ![<HUD>]
[my_ak_hud]:wpn_ak74_n_hud
; hands: my_ak_reload from my_ak_hands.omf; weapon: reload from the model;
; speed 1.1
anm_reload       = my_ak_reload, reload, 1.1
anm_reload_empty = my_ak_reload_empty, reload_empty
; one name for hands and weapon
anm_idle         = my_ak_idle
```

- Hands animations: the engine itself loads any `.omf` in `meshes\globalwar_weapons\wpn_hand_animations\` into all hands models from the `dynamics\weapons\wpn_hand\` folder. Weapon animations are references inside the model's `.ogf` (set on export); you cannot add them from ltx.
- A random variant: put `my_ak_idle1` … `my_ak_idle8` next to `my_ak_idle` — the engine chooses between them itself.
- Camera shake: `anims\camera_effects\weapon\<анимация рук>.anm` starts together with the animation by itself.
- No hands animation — a crash with `motion not found [<руки>][<оружие>]`. No weapon animation — the model plays its own `idle`.

More: "[How to: models and textures](../models_textures/)".

## How do I make my own hands?

Hands are a section with the `visual` key (the hands model). An outfit sets its name in `player_hud_section`. Without an outfit, the engine takes the `actor_hud_05` section. Put the model in the `wpn_hand` folder, otherwise the shared hands animations will not load for it.

```ini
; my_hands\gamedata\configs\mod_system_my_hands.ltx
; ancor_0, ancor_1, and others - from the base hands section
[my_hands_hud]:actor_hud
; the path must include \wpn_hand\ - then the animations are loaded
; from globalwar_weapons\wpn_hand_animations\
visual = dynamics\weapons\wpn_hand\my_hands\my_hands_suit

; your own outfit (the other keys are as for a new outfit)
[my_hands_outfit]:stalker_outfit
player_hud_section = my_hands_hud
```

- The model's skeleton must match the skeleton of the base hands (`wpn_hand_01`): weapon animations are made for it.
- Change the hands of a base game outfit with a patch `![<костюм>] player_hud_section = ...`, and hands without an outfit with `![actor_hud_05] visual = ...`. This is one key: two hands addons conflict on it.

More: "[How to: items and NPCs](../items_npc/#how-do-i-add-a-new-outfit)".

## How do I shift an attachment (scope, magazine) on the HUD?

For a weapon with `use_attachment_system = true`, the slot's position is set by `addon_slot_<слот>_offset` in the weapon section: the mount type, the `x,y,z` shift, the rotation, and the bone. The shift and scale of one attachment on one weapon are the keys `<аттач>_offset` (read for attachments from the `slot_<слот>_addons` whitelist) and `<аттач>_scale`. They can also be picked in the Hud Tuner.

```ini
; my_mags\gamedata\configs\mod_system_my_mags.ltx
![wpn_fn2000]
; your own magazine in the slot whitelist
>slot_mag_addons        = my_mags_hk416_60
; the shift and scale of only this magazine on this weapon
my_mags_hk416_60_offset = 0.001,0.087,-0.0185
my_mags_hk416_60_scale  = 1.1
```

- `addon_slot_<слот>_offset` is one key per slot: if two addons change it, it is a conflict. Keep your attachments' shifts in keys with their ids.

More: "[How do I make both addons add their own scopes?](../weapon_conflicts/#how-do-i-make-both-addons-add-their-scopes)".

## What breaks if two addons change the HUD and animations?

| What matched | What happens |
|---|---|
| one HUD section key (`hands_position_16x9`, `anm_reload`) in DLTX patches | the addon lower in the list wins, visible in `dltx_conflicts` |
| one `.omf` / `.ogf` / `.anm` file at one path | not merged: the file of the addon lower in the list |
| one **animation name** in different `.omf` files from `wpn_hand_animations\` | the animation from the file whose name is later alphabetically works — addon order does not apply here |
| an animation name from `wpn_hand_animations\` matched a base game animation | the addon's animation replaces the base one in all hands |
| `player_hud_section` of one outfit, or `[actor_hud_05] visual` | a key conflict: one set of hands wins |

```
dltx_conflicts all
    who changed HUD section keys and who won
addon_resource globalwar_weapons\wpn_hand_animations\my_ak_hands.omf
    whose animation file is in the game now
```

- Start the names of `.omf` files and animations with the addon id (`my_ak_hands.omf`, `my_ak_reload`): then they will not match anyone's.
- Do not replace the base game hands model (`wpn_hand_01.ogf`) or other people's HUD models: replacing a binary file is a conflict, and other people's animations may not fit your skeleton.

More: "[Patch conflicts](../../patches/#patch-conflicts)", "[How to: addon conflicts](../conflicts/)".
