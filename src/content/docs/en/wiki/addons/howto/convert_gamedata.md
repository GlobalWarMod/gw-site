---
title: "How to: convert a \"gamedata copy\" into an addon"
description: "A mod installed by copying files into the game's gamedata\\ is first turned into an addon as is, and then the file copies are replaced one by one with patches and hooks."
sidebar:
  label: "Gamedata copy → addon"
  order: 110
importedUpdated: 2026-11-09
---

## Why convert if the copy already works?

A copy of a base game file replaces it entirely. After a game update, such a copy rolls back the base game's edits in that file. When two mods replace one file, the engine tries to merge them by atoms (keys, nodes, functions), but if their edits overlap, an atom goes to only one of them. A DLTX patch, XMLOverride, and a hook contain only the changes and work together with other people's.

| In the copy | What to convert it to |
|---|---|
| changed `.ltx` keys | DLTX `mod_<файл>_<id>.ltx` |
| changed UI XML nodes | XMLOverride `mod_<файл>_<id>.xml` |
| changed translation strings | your own string table with the same ids |
| changed `.script` functions | `addons.hook*` |
| added event subscriptions | `RegisterScriptCallback` in your own module |
| textures, models, sounds | stay as files |
| files that were not changed | delete |

More: [Do not replace base scripts and configs entirely](../../recipes/#do-not-replace-base-game-scripts-and-configs-entirely), [Merging replacements of one file](../../files/#merging-replacements-of-one-file).

## Where do I start?

Turn the copy into an addon as is: a folder with `addon.ltx`, and the copy in its `gamedata\`. It works right away as before, but it can now be turned on and off, and it shows up in the log.

```
D:\work\my_addons\
  my_mod\
    addon.ltx
    gamedata\       the previous copy: configs\, scripts\, textures\ ...
```

```ini
; my_mod\addon.ltx
[addon]
id           = my_mod
version      = 1.0.0
type         = content
; the tag of the game the base game file copies were made on
; (the game's configs\gw_release.ltx): the engine and the catalog use it
; to carry replacements to a new version without rolling back base game edits
game_version = v1.3.0
; only if the copy has .script scripts
api_min      = 0.1.0
```

- Launch: `xrEngine.exe -addon_dir "D:\work\my_addons"`. In the log: `~ [addon:my_mod] replaces N base files (console: addon_files my_mod)`.
- The console command `addon_files my_mod` lists the files the addon replaces (`was: base`). This is your to-do list.

More: [Manifest: game_version](../../../plugins/manifest/#game-version-game_version), [How do I develop an addon without touching the launcher list?](../publish_install/#how-do-i-develop-an-addon-without-touching-the-launcher-list).

## How do I find out what I actually changed?

Compare the copy with the base game of the same game version. You need an unpacked `gamedata` of that version (a player's game files are in `database\` archives). `gw_snapshot.py build` makes a base game snapshot from it, and `check` uses the snapshot to show, for every replaced file, whether it matches the base game.

```bat
rem gw_snapshot.py - from tools\addons_snapshot\ of the catalog's index
rem repository (github.com/Global-War-Addons/index). Python 3.8+.
rem 1. A base game snapshot: the gamedata folder of the version the mod was made on
python gw_snapshot.py build D:\base_v1.3.0\gamedata ^
  --tag v1.3.0 --out D:\snap\v1.3.0
rem 2. A report on the addon (a folder with gamedata\ or the gamedata copy itself)
python gw_snapshot.py check D:\snap\v1.3.0\base_snapshot.json.gz ^
  D:\work\my_addons\my_mod --out report.md
```

- In the report, a file is marked "matches the base game" or "differs". If `gw_merge` is found (`<игра>\bin\gw_merge.exe`, the `--gw-merge` key), differing `.ltx`, `.xml`, `.script` files also get atoms: `+` added, `~` changed, `-` removed.
- You can also compare one file directly: `gw_merge atoms auto <файл базы> <ваш файл>` (JSON of changed atoms) or with any diff program.

More: [An addon on an older game version: the delta](../../files/#an-addon-on-a-previous-game-version-delta).

## How do I remove unchanged copies?

Delete from the addon's `gamedata\` all files marked "matches the base game": texts, textures, models, and sounds alike. They change nothing, but they cover base game files and get in the way of other addons.

- Also remove the files the game writes (`configs\axr_options.ltx`, `faction_editor_config.ltx`): make your own settings as addon options.
- Do this on a copy of the folder or under git: it is handy to compare before and after.

## How do I turn changed ltx keys into a DLTX patch?

`gw_merge suggest` prints a draft patch: sections with changed keys under `![секция]`, deleted keys as `!ключ`, new sections in full, and deleted ones as `!!`.

```bat
rem auto - the file kind by extension; --id - the addon id for the patch name.
rem The first file is from the base game, the second is from the mod copy; the draft goes to stdout.
cd D:\work\my_addons\my_mod\gamedata\configs\weapons\AR
gw_merge suggest auto ^
  D:\base_v1.3.0\gamedata\configs\weapons\AR\w_ak74m_n.ltx ^
  w_ak74m_n.ltx --id my_mod > mod_w_ak74m_n_my_mod.ltx
```

```ini
; mod_w_ak74m_n_my_mod.ltx (DLTX) next to w_ak74m_n.ltx

![wpn_ak74m_n]
cost = 30000
ammo_class = ammo_5.45x39_fmj, ammo_5.45x39_ap, ammo_my_mod_545
```

1. Check the draft `mod_w_ak74m_n_my_mod.ltx` (it already lies next to the target, as it should) and delete the copy `w_ak74m_n.ltx`.
2. If in a list you only appended items, replace the key with `>ammo_class = ammo_my_mod_545`: then it will not overwrite other addons' appends.

- `gw_merge` is in the game: `<игра>\bin\gw_merge.exe`. The commands above are for `cmd`: in Windows PowerShell 5.1, `>` re-saves the output as UTF-16, but the patch needs to be UTF-8.
- Edits of several files of the `system.ltx` tree can be collected into one `configs\mod_system_my_mod.ltx`: a patch next to the root applies to the whole tree.

More: [gw_merge suggest: what it prints for ltx, xml, and script](../../patches/#a-patch-draft-from-a-file-copy-gw_merge-suggest), [How do I change a config key without copying the file?](../configs_strings/#how-do-i-change-a-config-key-without-copying-the-file), [DLTX syntax](../../patches/#syntax).

## How do I turn changed XML nodes into XMLOverride?

Use the same `gw_merge suggest` on an `.xml` file: changed top-level nodes come out with `override="replace"`, new ones with `add`, and deleted ones with `remove`.

```xml
<!-- mod_ui_mm_main_my_mod.xml (XMLOverride) next to ui_mm_main.xml -->
<w>
	<static_version x="14" y="20" override="replace">
		<text align="l" font="letterica18"/>
	</static_version>
</w>
```

- The draft replaces a top-level node entirely. If a deeply nested node was changed, shorten the patch by hand: parents without `override` are only the path to it.
- For windows with a `*_16.xml` file, make a second patch `mod_<файл>_16_my_mod.xml`.
- It is easier not to patch string tables: move the changed strings into your own table `text\rus\st_my_mod.xml` with the same ids. The addon's string replaces the base game string.

More: [XMLOverride: XML patches](../../patches/#xmloverride-xml-patches), [How do I change a base game string?](../configs_strings/#how-do-i-change-a-base-game-string).

## How do I turn script edits into hooks and events?

For a `.script`, `gw_merge suggest` prints an `addons.hook(...)` line for each changed module function, and notes about the rest. You write the hook body yourself: move only your edit into it, and call the original function through `next`.

```lua
-- It was in the copy scripts\xr_effects.script: a line added to give_actor
-- Now: gamedata\scripts\my_mod_main.script ([lua] entry = my_mod_main)
function on_load(ctx)
  addons.hook_after("xr_effects.give_actor", function(result, actor, npc, p)
    -- your added line - after the original function
    utils.debug("[addon:my_mod] give_actor: %s", p and p[1])
  end)
end

-- Subscriptions that the copy appended to the base game script go in your own module
local function on_death(victim, who)
  utils.debug("[addon:my_mod] death: %s", victim:section())
end

function on_game_start()
  RegisterScriptCallback("npc_on_death_callback", on_death)
end
```

| `suggest` note | What to do |
|---|---|
| `addons.hook("модуль.функция", ...) -- changed` | a hook: `hook_before`, `hook_after`, or `hook` |
| `new ... a new atom - put it into a module of the addon` | a new function goes in your own module `my_mod_*.script` |
| `changed ... not a hookable function` | a `local` function or top-level code: hook the calling function, use an event, or keep the replacement |

- A script that could not be broken into hooks, keep as a replacement: with `game_version`, the engine carries it to a new game version by the delta.

More: [How do I change a base game function without copying its script?](../lua_gameplay/#how-do-i-change-a-base-game-function-without-copying-its-script), [How do I react to a game event?](../lua_events/#how-do-i-react-to-a-game-event).

## What do I leave as is?

- Textures, models, sounds — as files. They are not merged: if they match another addon's, one of you wins. For your own version of a base game texture used only by your model, use `[private]` or `gw_addon_tool.pyz remap-textures`.
- The mod's new files (your own sections, scripts, strings) — as is. It is better to give new names the prefix `my_mod_`. Rename already released sections carefully: items with the old section will disappear from players' saves.
- A new world (`all.spawn`, levels) is a location pack, `type = location`.

More: [How do I give my model its own texture without touching the base one?](../models_textures/#how-do-i-give-my-model-its-own-texture-without-touching-the-base-one), [Location pack](../location_pack/).

## How do I check the result?

Launch the game with `-addon_dir` and look at the log, then check the folder with `gw_addon_tool check`.

```bat
xrEngine.exe -addon_dir "D:\work\my_addons" -logs

rem Exit code: 0 - READY; 1 - errors; 2 - launch failure.
rem --gw-merge - merge checks against game files
python gw_addon_tool.pyz check D:\work\my_addons\my_mod ^
  --gw-merge D:\GW\bin\gw_merge.exe
```

- Each patch is a line `* [addon:my_mod] ...mod_<файл>_my_mod.ltx patches ...`. The number in `replaces N base files` went down.
- `~ ... ![<sec>] - ... has no such section, skipped` is a typo in the section. `no node` for XML means the path did not match.
- The console command `dltx_conflicts` shows which keys you share with other addons.

More: [How do I check an addon before publishing?](../publish_install/#how-do-i-check-an-addon-before-publishing), [Why is the patch not applied?](../configs_strings/#why-is-the-patch-not-applied).

## Checklist

1. Copy → `my_mod\gamedata\`, with `addon.ltx` next to it that has `game_version`.
2. `addon_files my_mod` or `gw_snapshot.py check` — the list of replaced files.
3. Files marked "matches the base game" — delete.
4. `.ltx` → `gw_merge suggest` → `mod_<файл>_my_mod.ltx`, delete the copy.
5. UI XML → XMLOverride (and `_16`); strings → your own table.
6. `.script` → hooks in `on_load`, subscriptions in your module's `on_game_start`.
7. Leftovers that cannot be rewritten — a replacement with `game_version`.
8. `-addon_dir` + log, `gw_addon_tool.pyz check` → code 0.
