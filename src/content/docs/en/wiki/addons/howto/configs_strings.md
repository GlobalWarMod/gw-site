---
title: "How to: configs, XML, and strings"
description: "Short answers about DLTX patches (ltx), XMLOverride (interface XML), and translation strings. A patch contains only the changes; base game files are not copied."
sidebar:
  label: "Configs, XML, and strings"
  order: 81
importedUpdated: 2026-11-15
---

## How do I change a config key without copying the file?

Put a DLTX patch `mod_<имя файла>_<id аддона>.ltx` in the same folder as the target file. In it, write only the keys you need under `![секция]`.

```
my_tweaks\
  addon.ltx                                   [addon]: id, version, type
  gamedata\configs\mod_system_my_tweaks.ltx   patch of the system.ltx tree
```

```ini
; gamedata\configs\mod_system_my_tweaks.ltx
; Name: mod_<target name>_<anything>.ltx;
; the target is configs\system.ltx in the same folder.
![wpn_ak74_n]          ; "!" - edit an existing section
; set or replace a key; the other keys and parents stay as in the base game
cost = 15000
```

- An addon with only patches does not need `api_min`: it is set for addons with code.
- To check that the patch was applied, look in the log for `* [addon:my_tweaks] ...mod_system_my_tweaks.ltx patches ...system.ltx`. All patched keys are shown by the console command `dltx_conflicts all`.
- Configs have no hot reload: restart the game after editing a patch.

More: [Patch file name and location](../../patches/#patch-file-name-and-location).

## Where do I put a patch if the section is in an #include file?

A patch applies to the whole tree of the root: to `system.ltx` itself and to every file connected through `#include`. So both places work:

```
gamedata\configs\mod_system_my_tweaks.ltx
    next to the root: edits any section of the system.ltx tree
gamedata\configs\weapons\mod_weapons_my_tweaks.ltx
    next to weapons\weapons.ltx: applies to the whole tree the same way
```

- The same goes for script configs read through `ini_file(...)`: `configs\misc\trade\mod_trade_stalker_<id>.ltx` patches `trade_stalker.ltx` and everything it includes.
- Patches outside `configs\` do not work. Subfolders are not searched for the target, so the patch lies exactly in the target's folder.

More: [DLTX: ltx patches](../../patches/#dltx-ltx-patches).

## What can DLTX do?

```ini
[my_new_sec]:wpn_ak74_n        ; a new section (can have parents)
inv_name = st_my_new_sec

![wpn_ak74_n]                  ; edit an existing section
hit_power = 0.5                ; set or replace a key
!fire_distance                 ; delete a key of this section
>ammo_class = ammo_9x39_ap     ; append items to the end of a comma-separated list
<ammo_class = ammo_5.45x39_fmj ; remove items from the list

![wpn_ak74_n]:!old_parent,new_parent   ; remove a parent, add a parent

!![some_unused_section]        ; delete the whole section
```

- `[sec]` without `!` for an existing section **replaces** it entirely (with a warning in the log). To edit, always use `![sec]`.
- `>key` / `<key` are applied after inheritance: `>` also appends to the inherited value.
- `#include` inside a patch works: the included file is also read as a patch.

More: [Syntax](../../patches/#syntax).

## How do I change an interface window (UI XML)?

Use an XMLOverride patch `mod_<имя файла>_<id>.xml` next to the target. It has the same root and tag path, and the node you change has `override="add"`, `"replace"`, `"remove"`, or `"modify"` (edit attributes without replacing the node). For a window with a 16:9 variant, you need a second patch for `*_16.xml`.

More: "[How do I change the position, texture, or font of a window element without copying the XML?](../ui/#how-do-i-change-the-position-texture-or-font-of-a-window-element-without-copying-the-xml)", [XMLOverride: XML patches](../../patches/#xmloverride-xml-patches).

## How do I add my own translation strings?

Create your own string table in the addon's `gamedata\configs\text\rus\` and `text\eng\`, in UTF-8. The file name can be anything except `mod_<имя соседнего файла>_*.xml` (that would be a patch).

```xml
<?xml version="1.0" encoding="utf-8"?>
<!-- gamedata\configs\text\rus\st_my_tweaks.xml -->
<!-- in text\eng\st_my_tweaks.xml - the same ids with English text -->
<string_table>
	<!-- it is better to start the id with the addon id: it will not match someone else's -->
	<string id="st_my_tweaks_hello">
		<text>Привет из аддона</text>
	</string>
</string_table>
```

- If a string is missing in the current language, the game takes it from the fallback languages (`fallback_language` in `localization.ltx`, in the game it is `eng, rus`) instead of showing the id. This is a safety net: add strings to all the languages you support. For more, including a new language from an addon, see "[String tables](../../patches/#string-tables)".
- Subfolders are read too: `text\rus\my_tweaks\*.xml`.

More: [String tables](../../patches/#string-tables).

## How do I change a base game string?

Provide a string with the same id in your own string table. With the same id, the later file wins, and addons are read after the base game.

```xml
<?xml version="1.0" encoding="utf-8"?>
<!-- gamedata\configs\text\rus\st_my_tweaks_override.xml -->
<string_table>
	<!-- id of a base game string: the addon's text will replace it -->
	<string id="ui_mm_load_game">
		<text>Загрузить</text>
	</string>
</string_table>
```

- In the log: `* [addon:my_tweaks] replaces 1 strings of the base (rus)`.
- A patch of the strings file gives the same result: `text\rus\mod_ui_st_mm_my_tweaks.xml` next to `ui_st_mm.xml`, with `<string id="..." override="replace">` strings.

More: [String tables](../../patches/#string-tables).

## What happens if two addons patch the same key?

Both patches are applied in addon order. The key's value goes to the addon **lower** in the order. Different keys of the same section always work together. The same goes for XML nodes and string ids.

```
~ [addon:B] system.ltx: [wpn_ak74_n] cost is changed by addon 'A' too - 'B' wins (the order of the addons), console dltx_conflicts

dltx_conflicts
~ conflict ltx     system.ltx [wpn_ak74_n] cost | A, B | winner: B
```

- The author can place the addon after another one: `load_after = A` in `[addon]`. The player can change the order in the launcher.
- `>` / `<` (list items) do not count as conflicts: appends from different addons add up.

More: [Patch conflicts](../../patches/#patch-conflicts), [Addon order](../../layout/#addon-order).

## Can I patch another addon's file?

Yes: the target can be a base game file or a file of any addon. To make your patch apply later (and win on shared keys), set the order.

```ini
; addon.ltx
[addon]
id         = my_fix
version    = 1.0.0
type       = content
; without other_pack the addon is not needed: a hard dependency (otherwise failed)
depends    = other_pack
; or softly: "if installed - go after it"
; load_after = other_pack
; or as a compatibility patch: without other_pack - skipped, not an error
; patches    = other_pack
```

- The patch lies in the folder of the other addon's file, along its path in `gamedata\`: `configs\other_pack\mod_items_my_fix.ltx` for `configs\other_pack\items.ltx`.
- To edit a section that another addon added to the `system.ltx` tree with its patch, use your own `mod_system_<id>.ltx` with `![секция]`, like a game section.

More: [Dependencies and load_after](../../layout/#dependencies-and-load_after).

## Why does a patch not apply to axr_options.ltx or the Faction Editor configs?

Patches never get into files that the game writes. When a script opens a config for writing (`ini_file_ex(<имя>, true)` — `axr_options.ltx`, `*_custom.ltx`, addon options, `faction_editor_config.ltx` in the Faction Editor), the engine reads it again without `mod_*.ltx`:

```
~ [dltx] <файл>: opened for writing - read again without its mod_*.ltx patches (they are never saved into the file)
```

- Do not patch such files: read-only readers will see the patch, but the script that writes the file will not.
- For your own settings, use addon options (`addons.options.register`), see [addons.* reference](../../lua_api/#settings-window-options).

More: [DLTX: ltx patches](../../patches/#dltx-ltx-patches).

## Can I just replace a config or XML entirely?

You can (the same path in the addon's `gamedata\`), but it is the most fragile way. You lose the base game's edits to this file after game updates. If another addon replaced the same file, each atom goes to only one of you. The engine merges such `.ltx`, `.xml`, `.script` files by atoms, but this is a safety net for old addons.

- New addons: use DLTX for keys, XMLOverride for XML nodes and strings, and `addons.hook*` hooks for Lua functions.

More: [Do not replace base scripts and configs entirely](../../recipes/#do-not-replace-base-game-scripts-and-configs-entirely), [Merging replacements of one file](../../files/#merging-replacements-of-one-file).

## What encoding should I use for files?

UTF-8 **without BOM** for ltx, XML, strings, and scripts. In XML, declare `encoding="utf-8"`.

- Windows-1251 is also read, but the engine converts it itself and writes warnings to the log: for XML, `! XML file '...' is not valid UTF-8, converting from Windows-1251 to UTF-8`; for strings from ltx and Lua, a warning for every string printed.
- Do not add a BOM: in ltx it is stripped only from the first line of the root file, not in files from `#include`.

More: [String tables](../../patches/#string-tables).

## Why is the patch not applied?

| Symptom | Cause |
|---|---|
| there is no `patches` in the log | the patch is not in the target's folder; there is no `_` and characters after the target name (`mod_system.ltx`); a typo — `~ [patches] ... no file of this folder is its target` |
| `![sec] - ... has no such section, skipped` | editing a nonexistent section (a typo, or an alias instead of the real section) |
| the keys of a base game section disappeared | `[sec]` without `!`: the section was replaced entirely |
| the 16:9 window is unchanged | there is no `mod_<файл>_16_<id>.xml` patch |
| your own string table `mod_x_*.xml` ended up in someone else's file | `x.xml` lies next to it: the file counts as a patch. Do not start your table names with `mod_` |
| the edit disappeared | another addon lower in the order declared `[sec]` again or deleted it with `!!` |

More: [Common mistakes](../../patches/#common-mistakes), [Limitations and diagnostics](../../troubleshooting/).
