---
title: "How to: models and textures"
description: "Short answers about addons with models, textures and retextures. See the links at the end of each answer for details."
sidebar:
  label: "Models and textures"
  order: 79
importedUpdated: 2026-11-09
---

Short answers about addons with models, textures and retextures. See the links at the end of each answer for details.

## How do I make an addon with my own model and textures?

Put the `.ogf` in the addon's `gamedata\meshes\` and the `.dds` in its `gamedata\textures\`, then declare the item that uses the model with a DLTX patch. Keep your files in a folder named after the addon id. This way they do not clash with files from the base game or other addons.

```
my_kettle\
  addon.ltx                               [addon]: id, version, type = content
  gamedata\
    meshes\dynamics\my_kettle\kettle.ogf  model; the texture name is baked into
                                          the OGF on export: my_kettle\kettle
    textures\my_kettle\kettle.dds         model texture
                                          (path = name from the OGF + .dds)
    textures\ui\ui_icon_equipment\items\my_kettle.dds
                                          inventory icon
                                          (each item has its own .dds)
    configs\mod_system_my_kettle.ltx      patch of the system.ltx tree: the new item
    configs\text\rus\st_my_kettle.xml     name and description
                                          (same ids in text\eng\)
```

```ini
; gamedata\configs\mod_system_my_kettle.ltx
; The new section inherits the base canned food: all food parameters, HUD
; and icon size come from it. We change only the model, the icon and the strings.
[my_kettle]:conserva
; path from meshes\, with .ogf
visual         = dynamics\my_kettle\kettle.ogf
; path from textures\ui\, without .dds
inv_icon       = ui_icon_equipment\items\my_kettle
; string id, not text
inv_name       = st_my_kettle
inv_name_short = st_my_kettle
description    = st_my_kettle_descr
```

- The game sees the addon's model and textures while the addon is running. Game files are not changed.
- Check: `g_spawn my_kettle` in the console (non-MASTER_GOLD builds) puts the item at your feet. `addon_resource dynamics\my_kettle\kettle` shows which layer provides the model.
- New files appear after the game restarts: the addon's file list is built when it is mounted.

More: [Replacing files and conflicts](../../files/#replacing-a-base-game-file). A working sample of an item on an addon model is `GlobalWar\addons\tests\test_alias`.

## How do I replace a base game texture or model?

Put the file in the addon's `gamedata\` at the same path and with the same name as in the base game. The game takes it instead of the base one.

```
my_tex\
  addon.ltx                       [addon]: id, version, type = graphics
                                  (api_min is not needed - there is no code)
  gamedata\
    textures\wpn\wpn_ak74.dds     overrides the base textures\wpn\wpn_ak74.dds
    meshes\dynamics\weapons\wpn_bas\wpn_ak74_n\wpn_ak74_n_world.ogf
                                  overrides the base AK world model
```

- The log shows `~ [addon:my_tex] replaces N base files (console: addon_files my_tex)`. Here `~` is a marker, not an error.
- The exact name of a base file (the base game is stored in `.db` archives) is shown by `addon_resource textures\wpn\wpn_ak74`.
- The replacement is global: **all** models that reference this texture are recolored.

More: [Recipe 1. Replacing a texture](../../recipes/#recipe-1-replacing-a-texture).

## How do I give my model its own texture without touching the base one?

If the addon model references a base texture name (for example, it is made from a base model), put your texture under the same name and hide it with a `[private]` section. Then only models of this addon see it (through the `@<id>` alias), and base game models keep the base texture.

```ini
; addon.ltx
[addon]
id      = my_conserva
version = 1.0.0
type    = content

; Masks relative to the addon's gamedata\ root, one per line, without "=" and a value;
; "*" - any characters.
[private]
; own version of a base texture: only for models of this addon
textures\item\item_food.dds
```

```
my_conserva\gamedata\
  meshes\dynamics\my_conserva\conserva.ogf  the OGF holds the base name item\item_food
  textures\item\item_food.dds               private: the game and other addons
                                            still see the base one
```

- A model "belongs" to the addon whose layer provided its `.ogf`. Only for such a model is the name `item\item_food` replaced with `@my_conserva\item\item_food`.
- The alias works only for textures and models. It does not work for sounds, particles, UI textures (`textures_descr`) or references from ltx. Do not set `[private]` for `configs\`, `scripts\` or `sounds\`: nobody will see such files.
- The log shows `* [addon:my_conserva] 1 private files (only under @my_conserva\)`.

More: [Private files](../../files/#private-files-private), [The @&lt;id&gt; alias](../../files/#alias-id). See also the sample `GlobalWar\addons\tests\test_alias`.

## How do I make a retexture pack?

It is a regular addon with `type = graphics` that contains only the replaced `.dds` files at base game paths. There is no code, so `api_min` is not needed.

```ini
; addon.ltx
[addon]
id      = my_hd_weapons
version = 1.0.0
; for the catalog (filter by type); the engine does not change anything based on the type
type    = graphics
```

```
my_hd_weapons\gamedata\textures\
  wpn\wpn_ak74.dds          only the files you actually changed
  wpn\wpn_ak74_bump.dds     normal map - if you changed it too
                            (see the next question)
  wpn\wpn_ak74_bump#.dds
```

- Put the files in loose. `.db` / `.xdb` archives inside an addon are not mounted (`! FS: layer ...: archives are not mounted from a layer`).
- Do not copy unchanged base files: every extra file is an extra conflict with other packs.
- Before publishing, run `python gw_addon_tool.pyz check <addon folder>` (exit code 0 means READY).

More: [Structure and mounting](../../layout/#folder-layout), [Publishing in the catalog](../../publishing/).

## Do I need .thm and bump textures?

A `.thm` (texture description: bump, detail, etc.) is a separate file next to the `.dds`. If you do not provide one, the base `.thm` with the same name stays in effect. Provide your own only if you change the description. A normal map is changed as a pair of files whose names are given in the `.thm`.

```
gamedata\textures\wpn\
  wpn_ak74.dds          color
  wpn_ak74.thm          optional: only if you change the description
                        (bump_name, detail_name ...)
  wpn_ak74_bump.dds     normal map pair - names as in bump_name of the description
  wpn_ak74_bump#.dds
```

- For a private texture (`@<id>`) without its own `.thm`, the base description is used. `bump_name` and `detail_name` are converted to `@<id>\...` if the addon has these files. Bump needs **both** files (`<bump>.dds` and `<bump>#.dds`), otherwise the shared one is used.

More: [The @&lt;id&gt; alias](../../files/#alias-id).

## What happens if two addons replace the same texture?

Textures, models and sounds are not merged. The file of one addon wins: the one that is **lower in the addon order**. Only `.ltx`, `.xml` and `.script` files are merged.

```
~ [addons] 1 file(s) come from more than one addon: the one lower in the order of the addons wins, ... (console addon_conflicts)
~   conflict file textures\wpn\wpn_ak74.dds addons: my_hd_weapons, other_retex winner: addon:other_retex (order)
```

How to choose the winner:

- Player: change the order in the launcher or pick the file on the Addon conflicts screen. In the game, use `addon_file_winner textures\wpn\wpn_ak74.dds my_hd_weapons` (it writes a `file:` rule to `appdata\addons.ltx`).
- Author: put `load_after = other_retex` in `[addon]` - "if it is installed, go after it".

- Private files and files under `@<id>` do not cause conflicts.

More: [File conflict](../../files/#file-conflict), [Who wins](../../files/#who-wins), [Addon order](../../layout/#addon-order).

## How do I find out whose file is being used right now?

Console commands show the state after the last content build:

```
addon_resource wpn\wpn_ak74  which layer currently provides the texture/model
                             (all variants found)
addon_resource @my_conserva\item\item_food
                             the same for the addon's private version
addon_files my_tex           what the addon replaced (was: base | <layer>),
                             private files, aliases
addon_conflicts              all file conflicts and winners
```

- The same data is in `appdata\logs\addons_report.json` (`conflicts[]`).

More: [Console commands](../../files/#console-commands).

## Why did my texture or model not appear?

Check in order:

| Symptom in the log or in the game | What to fix |
|---|---|
| `folder 'textures' at the root of the addon is not mounted` | content folders must be inside the addon's `gamedata\` |
| `... move the contents of ... up into ...` | the archive was unpacked into an extra folder (`my_tex\my_tex\addon.ltx`) |
| addon `disabled`, `not listed in appdata/addons.ltx` | enable it in the launcher or run with `-addon_dir` |
| `addon_resource` shows the base game | the path or file name does not match the base game (typo, different folder) |
| the file is replaced, but the main menu shows the old picture | textures held by the main menu are updated after a restart |
| the addon model takes the base texture | the addon has no file with the name from the OGF (check `addon_resource @<id>\<name>`), or the name in the OGF starts with `@` / `$` - such names are not rewritten |

- Changes and new files appear after the game restarts. `addon_reload` does not reread textures and models.
- The alias does not apply to level geometry, particles and the `world_material_N` / `hud_material_N` materials.

More: [Limitations and diagnostics](../../troubleshooting/).
