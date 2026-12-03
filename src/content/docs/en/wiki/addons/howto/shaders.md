---
title: "How to: shaders and post-effects"
description: "Where shaders live, how to replace a base game shader, when a replacement starts working, the shader cache, .ppe post-effects and conflicts between shader addons."
sidebar:
  label: "Shaders and post-effects"
  order: 108
importedUpdated: 2026-11-09
---

Where shaders live, how to replace a base game shader, when a replacement starts working, the shader cache, `.ppe` post-effects and conflicts between shader addons.

## Where do shaders live and which folder does the game read?

The base game's `gamedata\shaders\` has the folders `r1`, `r2`, `r3`, `r4`, `r5`, `gl`, but the GlobalWar engine reads only two. Which one is decided by the renderer chosen in the settings:

| Renderer (`renderer` in the console) | API | Folder |
|---|---|---|
| `renderer_r2`, `renderer_r2.5`, `renderer_r3`, `renderer_r4` | DirectX 11 | `shaders\r3\` |
| `renderer_rgl` | OpenGL | `shaders\gl\` |

The renderer folder holds HLSL (DirectX 11) or GLSL (OpenGL) files: `.ps`, `.vs`, `.gs`, `.cs`, `.h` include files, and also shader descriptions in Lua (`.s`). `#include "x.h"` is searched in the folder of the same renderer.

- A project rule: a shader is written **for all renderers**. In this engine that means both folders, `r3` and `gl`. Without a `gl` version, a player on OpenGL gets the base game shader or an error.
- The engine does not read the folders `r1`, `r2`, `r4`, `r5`: files there affect nothing.

More: "[Replacing a base game file](../../files/#replacing-a-base-game-file)".

## How do I replace a base game shader?

Put a file with the same path in the addon's `gamedata\`, separately for each renderer. The addon has no code: type `graphics`, `api_min` is not needed.

```
my_shaders\
  addon.ltx
  gamedata\shaders\r3\deffer_base_bump.ps
  gamedata\shaders\gl\deffer_base_bump.ps
```

```ini
; my_shaders\addon.ltx
[addon]
id      = my_shaders
version = 1.0.0
; textures, models, shaders
type    = graphics
```

Take the copy from the game version you make the addon for, and change only what you need in it. Do not replace include files (`common.h` and others) without need: dozens of shaders include them, and a replacement changes them all.

- A base game shader changes between game versions: include files and parameters (`shader_param_*`) disappear and get renamed. An old copy will give a compile error or quietly get zeros. After every game update, compare your copy with the base game.
- To check that the file is provided by your addon: `addon_resource shaders\r3\deffer_base_bump.ps`, `addon_files my_shaders`.

More: "[Replacing a base game file](../../files/#replacing-a-base-game-file)", "[Console commands](../../files/#console-commands)".

## Can I add a new shader?

Only as a new file that a replaced base game shader includes. An addon cannot add a new effect for models (your own shader name in the `.ogf`): that needs a new `.s` description or an entry in `shaders.xr`, and the engine reads them when the device is created - before addons are mounted.

```hlsl
// my_shaders\gamedata\shaders\r3\deffer_base_bump.ps
// the replaced base game shader includes a new addon file:
// a name with the addon id will not override someone else's file
#include "common.h"
#include "sload.h"
#include "my_shaders_tint.h"
// ... then the base game shader text with a call of a function from my_shaders_tint.h
```

- A new `.h` is needed in both folders, `r3` and `gl`: the file is searched in the folder of the current renderer.
- `.s` and `shaders.xr` in an addon affect nothing, neither new nor replacements (according to the engine code, only device creation reads them).

More: "[What is not picked up or needs a restart](../../troubleshooting/#what-is-not-picked-up-or-needs-a-restart)".

## Why was my shader not applied?

The engine compiles a shader when it is first needed. Level and model shaders are compiled when a level loads, when addons are already mounted, so the replacement works at once. Screen shaders (lighting, post-processing: `combine_*`, `bloom_*` and so on) are created by the engine at startup, before addons are mounted, and they stay from the base game. According to the engine code, `vid_restart` recreates them - check after it.

```
vid_restart
    recreate the screen shaders (now with the addons' files)
addon_resource shaders\r3\combine_2_naa.ps
    whose file the game provides now
```

A compile error is visible in the log (`appdata\logs\`): a line `! <cache file>`, followed by `! error: <compiler text>`. If a shader file is missing - `CreateShader: <path> is missing. Replacing it with stub_default.ps`.

- Changing a slot provider or the `[conflicts]` rules in the menu rebuilds the layers, but does not recreate screen shaders: run `vid_restart` again after it.

More: "[When content is applied](../../files/#when-content-is-overlaid)".

## Do I need to clear the shader cache?

Usually not. Compiled shaders are in `appdata\shaders_cache_oxr\` (the `r3`/`r4` subfolders - DirectX 11, `gl` - OpenGL). Each one has the checksum of the source recorded together with all its include files. If your file or an include changes, the shader is recompiled by itself.

```
GlobalWar\appdata\shaders_cache_oxr\
  r4\    DirectX 11 (a level 11.0 and above video card)
  gl\    OpenGL
```

- To recompile everything anew, close the game and delete the `shaders_cache_oxr` folder. The first launch after that is longer.
- The cache subfolder name (`r4`) does not match the source folder (`r3`) - this is normal.

## What happens if two addons change the same shader?

Shaders are not merged: merging of replacements works only for `.ltx`, `.xml` and `.script`. One path in two addons is a file conflict: the file of the addon lower in the list wins (or the one chosen by the player's `file:` rule). The other addon's edits in this file are lost entirely.

```
addon_conflicts my_shaders
    which files of the addon are overridden by others and by whom
addon_file_winner shaders\r3\deffer_base_bump.ps my_shaders
    the player's rule: this file is provided by my_shaders
```

- Change as few files as possible: every replaced shader is a possible conflict with another shader pack.
- The author declares incompatibility with a known pack with `conflicts = other_shaders` in `addon.ltx`: the launcher does not let you install both (the engine only warns).
- Two packs can be merged into one file only by hand, with a separate compatibility addon with `patches = a, b` that carries the combined shader.

More: "[File conflict](../../files/#file-conflict)", "[How to: addon conflicts](../conflicts/)".

## How do I make a post-effect (.ppe) and turn it on?

A post-effect is a binary `.ppe` file (color, noise, blur, doubling) from the SDK post-effect editor. It goes in `gamedata\anims\` and is turned on from Lua with `level.add_pp_effector(file, id, cyclic)`. It needs no shaders.

```lua
-- my_drink\gamedata\scripts\my_drink_main.script
-- your own effector id: the same id on someone else's effect will replace it
local PP_ID = 7351

function on_game_start()
  RegisterScriptCallback("actor_on_item_use", function(item)
    if item:section() == "my_drink_vodka" then
      -- gamedata\anims\my_drink_dizzy.ppe, once (false)
      level.add_pp_effector("my_drink_dizzy.ppe", PP_ID, false)
    end
  end)
end

-- remove early (fades out smoothly):
--   level.remove_pp_effector(PP_ID)
-- effect strength 0..1 (the transition speed is the third argument):
--   level.set_pp_effector_factor(PP_ID, 0.5, 1.0)
```

- If the file is missing, the game crashes with `Can't find motion file '<name>'`. Start the file name with the addon id: the same name in two addons is a file conflict.
- Choose a rare id: base game scripts use, for example, `11` and `210410`.
- From a plugin it is `pp_effector_add`, and a plugin has its own id range.

More: "[How to: Lua mechanics](../lua_gameplay/)", "[Plugin API: effectors](../../../plugins/api/effects/#camera-effectors)".

## Is there a slot for graphics?

No: the base game slot catalog (`slots.ltx`) has no slot for shaders and graphics. A shader pack is a regular addon with shared content: when it is enabled, its files are in the game. Weather and sky are made without shaders: they are `environment\` configs and textures, and there are the slots `world.weather` and `world.sky` for them.

```ini
; my_weather\addon.ltx - weather as a slot provider
[addon]
id      = my_weather
version = 1.0.0
type    = graphics

; the default set is my_weather\slots\world.weather\gamedata\
; (environment\weathers\*.ltx cycles, sky textures);
; name, preview and others - see "Slot provider"
[slot.world.weather]
```

- Shaders in a provider set also work, but with the same limits: screen shaders are not recreated when the provider is changed in the menu.
- An addon declares its own slot in the manifest (`[slots_declare]`), but for shaders this gives nothing beyond regular content.

More: "[Slots](../../slots/)", "[How to: slots and alternatives](../slots_alternatives/)".

## How do I check a shader on both renderers?

Run the game on DirectX 11, load a level, check the effect and the log. Then switch the renderer to OpenGL, restart the game and repeat. The renderer is chosen in the game settings or with a line in `appdata\user.ltx`. A renderer change takes effect only after a restart.

```
renderer renderer_r4
    DirectX 11 - the shaders\r3\ folder
renderer renderer_rgl
    OpenGL - the shaders\gl\ folder
```

- On each renderer, look in the log for `! error:` and `is missing` with your addon's paths.
- Check both in the main menu after `vid_restart` and after loading a level: they are different shaders (see above).

More: "[Where to look](../../troubleshooting/#where-to-look)".