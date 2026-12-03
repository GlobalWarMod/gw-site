---
title: "Addons: layout and mounting"
sidebar:
  label: "Layout and mounting"
  order: 8
importedUpdated: 2026-11-23
---

## Folder layout

```
my_addon\                          addon folder
  addon.ltx                        manifest (required)
  gamedata\                        shared content: overlaid on the game's
                                   gamedata while the addon is running
    configs\  scripts\  textures\  meshes\  sounds\  ...
                                   the same paths as in the game's gamedata
  slots\<slot>\gamedata\           slot provider set: overlaid only
                                   while the provider is selected
  bin\<OS>\<architecture>\         plugin (optional), see the "Plugins" section
  merge\gamedata\                  only in a compatibility patch ([addon] patches):
                                   fragments for merging, not mounted
  merge\targets.ltx                fingerprints of the addon files the
                                   compatibility patch was made for
  .gw_merge\delta.json             merge delta: put there by the launcher, not mounted
  .gw_addon.json                   install marker: written only by the launcher
```

- Inside the addon's `gamedata\` the paths are the same as in the game's gamedata: the game sees the addon file `gamedata\textures\wpn\wpn_ak74.dds` as `textures\wpn\wpn_ak74.dds`.
- `slots\<slot>\` is the default set folder; another folder inside the addon is set by the `files` key in `[slot.<slot>]` (see "[Slots](../slots/)").
- `.db` / `.xdb` archives inside an addon are not mounted: the log gets `! FS: layer '<layer>': archives are not mounted from a layer, skipped [...]`. Put the files loose.
- Hidden files and service names (`Thumbs.db`, `.svn`, `.vs`, `*.sln`, `*.pdb`, and the like) are skipped.
- A folder whose name starts with `@` is skipped at any depth of `gamedata\`: the `@<id>` names are reserved for resource aliases (see "[Alias @&lt;id&gt;](../files/#alias-id)").
- Only `gamedata\` is overlaid. A content folder directly in the addon root (`ai`, `anims`, `configs`, `levels`, `meshes`, `scripts`, `shaders`, `sounds`, `spawns`, `textures`) has no effect, and the engine gives a hint: `~ [addon:<id>] folder '<folder>' at the root of the addon is not mounted: the content of an addon lies in gamedata\ (move it to <addon>\gamedata\<folder>\)`. A folder that the `files` key of one of the `[slot.*]` sections points to is not an error.
- If an addon has neither a `gamedata\` folder nor its own slot provider set, it has nothing to overlay; its `[lua] entry` does not work either (`! [addon:<id>] [lua] entry = ...: the addon has no gamedata folder, its Lua part never runs`). For a provider without `gamedata\` but with a set, `[lua] entry` works while its provider is active.

The `addon.ltx` manifest is described on the page "[Addon manifest](../../plugins/manifest/)": the fields `[addon]`, `depends`, `load_after`, `[lua]`, `[private]`, `[slot.<slot>]`, `[slots_declare]`, `[location]`, `[plugin]`.

## Addon types

`[addon] type` is required by the catalog; the list of values is in the "[manifest](../../plugins/manifest/#addon-types)". The engine does not reject an addon without `type` (or with an empty `type =`): it treats it as `content` and writes the warning `~ [addon:<id>] manifest has no [addon] type, treated as content (set type = <one of: ...>; the catalog requires it)`. The engine handles only two kinds of addons differently:

| Addon | Shared `gamedata\` content | Plugin | `[lua] entry` |
|---|---|---|---|
| `type = location` with `gamedata\spawns\all.spawn` (a location pack; without `all.spawn` it is like "all the others", with a warning) | not overlaid as shared; the whole `gamedata\` folder is the pack and is overlaid only while the pack is active | loaded only while the pack is active | works only while the pack is active |
| an addon with at least one `[slot.<slot>]` section accepted as a slot provider | always overlaid | loaded only while at least one of its providers is active | works only while at least one of its providers is active |
| all the others | always overlaid | loaded at startup | always works |

If none of the addon's `[slot.*]` sections became a provider (an unknown slot, an error in the section — a warning in the log), the addon is treated as one of "all the others": the plugin is loaded at startup, and `[lua] entry` always works.

For now the engine only checks the other `type` values and shows them in `addon_list`.

## Where addons live

The engine looks for folders with `addon.ltx` one level deep:

1. in each folder from the `-addon_dir "<path>"` launch key (it can be given several times). Such addons are always enabled; the `appdata\addons.ltx` list does not apply to them. Handy for development outside the game folder;
2. in the shared folder `GlobalWar\addons\` (the alias `$game_addons$` in `fsgame.ltx`). If there is an `appdata\addons.ltx` with an addon list, only the addons listed and enabled in it work.

Folders whose name starts with a dot (`.staging`, `.trash` — launcher working folders, `.git`) are skipped in both cases: they are not counted as addons even with `addon.ltx` inside, and they do not appear in `addon_list` as `not listed`. An addon in such a folder is loaded only if `appdata\addons.ltx` points to it with an explicit `path`.

The launcher installs addons into `GlobalWar\addons\<id>\` — from the catalog, from a zip, or by copying a folder — and puts the `.gw_addon.json` marker in the folder (`source = index`, `zip`, or `local`; `game` for the game's official addons) and, if there is one, the merge delta `.gw_merge\delta.json`. The engine does not read the marker; only the launcher writes it — do not put it in the addon package. The launcher does not copy a development folder ("Link a development folder"): the `path` key is written in its `[addon.<id>]` section (see "[The addon list from the launcher](../../plugins/loading/#the-addon-list-from-the-launcher)"), the game reads the files from where they are, and the launcher does not change or delete it. For details on the "Addons" view, see "[Limits and diagnostics](../troubleshooting/#other-limitations)".

For details, with all the special cases (`-addon_dir` on the game folder itself, a duplicate id, the states `active` / `failed` / `skipped` / `disabled`), see "[Discovery and loading](../../plugins/loading/#where-the-engine-looks-for-addons)". It is the same procedure for addons with and without plugins.

## The appdata\addons.ltx file

A file in the game's `appdata` folder, next to `user.ltx`. The engine reads it once at startup. A simplified LTX, UTF-8. Sections:

| Section | What it sets | Who writes it |
|---|---|---|
| `[addons]`, `[addon.<id>]` | the addon list: which addons from `GlobalWar\addons\` are enabled, in what order, with what trust | the launcher (the "Addons" view, see "[Limits](../troubleshooting/#other-limitations)") or you by hand. Format — "[The addon list from the launcher](../../plugins/loading/#the-addon-list-from-the-launcher)" |
| `[slots]` | the selected slot providers: `<slot> = <addon id>` | the game (`slot_select`, settings, the "Appearance" section) and the launcher (the "Appearance" screen) |
| `[conflicts]` | the player's rules for file conflicts: `pair:<winner> = <loser>[, ...]`, `file:<file> = <addon id \| core>`, `atom:<file>\|<atom> = <addon id \| core>` (the winner of an atom of a merged file) | the game (console `addon_file_winner` — `file:`, `addon_pair` — `pair:`, `addon_atom_winner` — `atom:`), the launcher (the "Addon conflicts" screen), or you by hand while the game is closed |

```ini
; appdata\addons.ltx

[slots]
; <slot> = <id of the provider addon>. No line - the slot's provider is core (the base game).
ui.main_menu  = test_slot
world.weather = test_weather

[conflicts]
; pair: the addon on the left is above the addons on the right in all
; their shared files (provider sets are separate)
pair:test_conflict_b = test_conflict_a
; file: this file (a path from the gamedata root, without "gamedata\") is given
; by the specified addon; core - given by the base game
file:configs\test_conflict\probe_choice.ltx = test_conflict_b
; atom: in a merged file this atom (a function, key, node) is given by the specified
; addon; core - the base game's atom. Copy the atom label from addon_merges;
; the characters % = ; and the second / of // in a label are encoded as %25 %3D %3B %2F
atom:scripts\ranks.script|ranks.parse_ranks = test_merge_d
```

Rules:

- A file without `[addons]` and without `[addon.<id>]` (only `[slots]` or `[conflicts]`) is not an addon list: the `GlobalWar\addons\` folder is scanned entirely, as if there were no file.
- A file without a single section (0 bytes, only comments or a BOM — this happens after a power failure) is unreadable: plugins are not loaded, and the game writes nothing to such a file. The launcher shows a banner "appdata\addons.ltx is empty …", and the next change on the "Addons" tab will write the list again.
- The game and the launcher change only their own line in the file and do not touch the other lines, sections, and comments. Whoever writes the addon list must keep `[slots]`, `[conflicts]`, and unknown sections.
- The game rereads the file at the moment of writing and writes it through a temporary `addons.ltx.<pid>.tmp`: launcher edits made during the game are not lost. If the write fails, the log has the reason, and the next launch takes the previous choice.
- The `world` slot is not selected in `[slots]`: the location pack is set by `g_level_pack` (see "[Location packs](../location_packs/)"). Such a line is a warning in the log.
- A repeated slot or rules for one file — the first line applies, the others are a warning.
- For details on `[conflicts]`, see "[Player rules: \[conflicts\]](../files/#player-rules-conflicts)"; for `[slots]`, see "[Choosing a provider](../slots/#choosing-a-provider)".

## Addon order

There is one addon order for everything:

- the order of loading plugins;
- the order of file system layers: **an addon lower in the list lies higher and wins** for the same file;
- the order of applying DLTX and XMLOverride patches and string tables: the one applied later wins;
- the order of calling the Lua parts' `on_load`.

How it is built:

1. The base is the discovery order: the `-addon_dir` folders (in key order, inside — by subfolder name), then the order of sections in the `appdata\addons.ltx` list, and without a list — the `GlobalWar\addons\` subfolders by name.
2. A dependency from `depends` is placed earlier than the addon that needs it.
3. An addon with `load_after` is placed after the listed addons (see below).
4. Of those ready to be placed, the one that is earlier in the base is always taken.

`addon_list` prints the addons in the final order.

Note that in the Lua registries (`addons.register_*`) the **first** registration wins for the same name, that is, the addon **higher** in the list — the opposite of files. See "[addons.* reference](../lua_api/)".

## Dependencies and load_after

`depends` is a hard dependency: without the required addon (or with a wrong version) your addon is marked `failed`. For the syntax and all cases, see "[Dependencies: depends](../../plugins/manifest/#dependencies-depends)".

`load_after` is a soft order: "if these addons are installed, go after them".

```ini
[addon]
id         = my_balance
version    = 1.0.0
type       = content
; Go after realism_pack and weapons_overhaul if they are installed and working:
; then my_balance wins in shared files and patches. A missing addon is
; not an error, the line just has no effect.
load_after = realism_pack, weapons_overhaul
```

How it works:

- ids are comma-separated, spaces do not matter. An invalid id (not `a-z 0-9 _`, longer than 64) and the addon's own id are skipped with the warning `~ [addon:<id>] [addon] load_after '<x>': ..., ignored`;
- only addons that are loaded count: disabled, `failed`, and skipped ones do not affect the order;
- `depends` is stronger: if `load_after` and dependencies form a cycle (or two addons name each other), the addon goes first among the waiting ones, and the log gets `~ [addon:<id>] [addon] load_after = <list> does not hold: they wait for this addon themselves (a cycle of load_after or depends), it loads first`;
- `load_after` is the author's rule. The player's `pair:` rule in `[conflicts]` is stronger than it (see "[Who wins](../files/#who-wins)");
- in the conflict report a win by this rule is marked `load_after`; the field is visible in `addons_report.json` (`addons[].load_after`).

`[addon] conflicts` is enforced by the launcher: an addon that conflicts with an installed one (in either direction) is not installed — `ADDONS_ERR_CONFLICT`. The engine does not disable either of the pair, it loads both and shows the pair in the log (`~ ... [addon] conflicts: '<other>' ... is active too ...`), in `addon_list`, and in `addons_report.json` (`addons[].conflicts`): the launcher, that is, the player, decides. For details, see "[Incompatible addons: conflicts](../../plugins/manifest/#incompatible-addons-conflicts)".
