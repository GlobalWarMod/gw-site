---
title: "Addons: file replacement and conflicts"
description: "Addon files are not copied into the game. The engine overlays the addon folders in layers on top of the game file system: a file with the same path in an upper layer hides the file of the lower one, new files are simply added…"
sidebar:
  label: "File replacement and conflicts"
  order: 9
importedUpdated: 2026-11-20
---

## File system layers

Addon files are not copied into the game. The engine overlays the addon folders in **layers** on top of the game file system: a file with the same path in an upper layer hides the file of the lower one, new files are simply added. Layers from bottom to top:

| Layer | Layer name in the log and console | What is in it |
|---|---|---|
| base game | — | the `database\` archives and the game's `gamedata\` folder |
| shared addon content | `addon:<id>` | the `<addon>\gamedata\` of each working addon, except location packs, in addon order |
| sets of the selected slot providers | `slot:<slot>:<id>` | `<addon>\slots\<slot>\gamedata\` (or the folder from `files`), in the order of their addons |
| merged files | `addons_merged` | `.ltx`, `.xml`, `.script` files merged from the replacements of several addons (`appdata\addons_merged\<set>\gamedata\`); the layer exists only if the merge produced something, see "[The addons_merged layer and cache](#the-addons_merged-layer-and-cache)" |
| location pack | `level_pack:<id>`, `level_pack_user:<id>` | the active pack's `gamedata\` and above it the folder where the game writes pack files (`appdata\level_packs\<id>\gamedata\`) |

It follows that:

- **an addon lower in the addon order wins** over an addon above it;
- a slot provider set always lies above the shared content of any addon;
- the location pack lies above everything;
- an unselected provider and an inactive pack are not mounted: nobody sees their files.

The `addon:<id>` layer is not given to: location packs (`type = location` with `all.spawn`), addons not in the `active` state, addons without a `gamedata\` folder, and addons whose required plugin failed to load in this launch. An addon `type = location` without `gamedata\spawns\all.spawn` is not a pack: its `gamedata\` is mounted as shared content (see "[Location packs](../location_packs/#layout-and-manifest)").

## When content is overlaid

Content is mounted at game launch **right after the game materials, before the interface and the main menu are created** — by the same procedure as a slot provider or pack change in the menu. In the log before it: `- [level_pack] the content of the start is mounted before init_game_globals, the UI and the menu are built on it`. So configs, strings, the interface, and the menu are read once and right away with the addon layers. The assembly notifications (`gw_slots.on_slots_applied`, `gw_slots.on_merge_report`, the `addons_content_applied` event with `"startup"`) arrive later — on the first frame of the main menu, when the menu already exists; at the same time the `addons_report.json` report (`startup`) is written once more, now with the UI file patches. When starting straight into a level (`-start`, `-load`) mounting runs at the end of engine startup, before the level (see "[Saves and starting straight into a level](../saves/#launching-straight-into-a-level)").

The procedure: background file system reads are stopped, the plugins of the outgoing providers and pack are unloaded, the layers are changed, `system.ltx` and `game.ltx` are reread, then the `init_game_globals` data (dialogs, info portions, the encyclopedia, profiles, factions, ranks, reputation), the plugins of the new providers are loaded, the string table is recreated, the model and texture caches are reset, Lua is restarted with the menu rebuilt, and the report is written. If there is nothing to mount (no addon with content, no provider and no pack), there is no procedure.

Before mounting the game sees only the base game. This means:

- the Lua state that the engine creates before mounting sees only the base game and is recreated right after mounting; the addons' `on_load` is called already in the new state, before the menu is built;
- what the engine reads once at startup before mounting and does not reread later (the `gamemtl.xr` materials, the slot catalog) never sees addon files — see "[Limits](../troubleshooting/#what-is-not-picked-up-or-needs-a-restart)".

## Replacing a base game file

Put a file at the same path in the addon's `gamedata\` — the game will take it instead of the base game file while the addon is working. It works for any file that the game reads through its file system: textures, models, sounds, configs, XML, scripts.

```
my_hud\gamedata\textures\ui\ui_hud.dds     hides the base game's textures\ui\ui_hud.dds
```

A summary is written to the log for each layer:

```
~ [addon:<id>] replaces N base files (console: addon_files <id>)
~ [addon:<id>] <layer>: covers N file(s) of the content mounted before it (console: addon_conflicts <id>)
```

`replaces` counts only base game files, `covers` — files of addon layers mounted earlier (that is, file conflicts). Patches with the same name from several addons are not included in `covers`: they are all applied (see "[Patches](../patches/#patch-file-name-and-location)").

Replacing a whole file is the crudest way. For configs, XML, and strings, patches are better ("[Config, XML, and string patches](../patches/)"); for Lua functions, hooks ("[addons.* reference](../lua_api/#hooks)"): two patches of different keys or two hooks of one function always work together. Two addons that replaced one `.ltx`, `.xml`, or `.script` file are merged by the engine by atoms (see "[Merging replacements of one file](#merging-replacements-of-one-file)"), but when edits overlap, one atom still goes to one addon; other files (textures, models, sounds) are not merged: the file of one addon works.

## File conflict

A conflict is when one path lies in the layers of two **different** addons. These do not count as a conflict:

- replacing a base game file;
- a provider set on top of the same addon's shared content;
- private files (`[private]`) and files under `@<id>` aliases;
- files of an unselected provider and an inactive pack (they are not mounted);
- identical ltx keys, XML nodes, and string ids from patches — these are patch conflicts, shown by `dltx_conflicts` (see "[Patch conflicts](../patches/#patch-conflicts)");
- `mod_*` patch files with the same name from several addons: all are applied. A `file:` rule on such a file is an exception: it counts among file conflicts.

After each layer assembly the engine writes a summary (the first 20 conflicts):

```
~ [addons] N file(s) come from more than one addon: the one lower in the order of the addons wins, ... (console addon_conflicts)
~   conflict file configs\test_conflict\probe.ltx addons: test_conflict_b, test_conflict_a winner: addon:test_conflict_a (load_after)
```

`addons:` — the owners from bottom to top, `winner:` — the layer that currently provides the file, in parentheses — why it won.

An `.ltx`, `.xml`, or `.script` file merged from the replacements of several addons stays a file conflict, but the merge layer provides it: `winner: addons_merged (merge)`. If the merge failed, the `addon_conflicts` line has `not merged: ...` after the winner (see "[Merging replacements of one file](#merging-replacements-of-one-file)").

## Who wins

| Why (`resolved_by`) | When |
|---|---|
| `player` | the player's `file:` rule for this file (see below); the strongest |
| `slot` | a slot provider set won, and the file is also in another addon's shared content: a set is always higher |
| `pack` | the location pack won: it is above everything |
| `pair` | the player's `pair:` rule put the winner's layers above the loser's layers |
| `load_after` | the winner named the loser in its `[addon] load_after` |
| `order` | none of the above: simply the addon lower in the addon order; also so if the base game provides the file |

The reason is chosen in the order of the table: the player's `file:` → a part of the stack (`slot`, `pack`) → the player's `pair:` → the author's `load_after` → addon order. A pair rule works only inside one part of the stack: among shared content or among provider sets — you cannot raise shared content above a provider set or above a pack.

This table chooses the winner of the **whole file**. If the file is a base game `.ltx`, `.xml`, or `.script` and two or more addons replaced it entirely, the file is merged: in `file_conflicts` of the report it has `resolved_by: merge`, and the same chain (`order`, `pair`, `load_after`, `slot`) decides the individual conflicting atoms (see "[Atom conflict](#atom-conflict)").

## Player rules: [conflicts]

The `[conflicts]` section in `appdata\addons.ltx` (see "[The appdata\addons.ltx file](../layout/#the-appdataaddonsltx-file)"). It is read at game launch; the `file:`, `pair:`, and `atom:` lines are changed by the console commands `addon_file_winner`, `addon_pair`, and `addon_atom_winner` right in the game.

```ini
[conflicts]
; A pair rule: the addon on the left is above each addon on the right - in all their
; shared files. The winner's layers go right above the loser's layers;
; the rest of the order does not change.
pair:realism_b = balance_a, weapons_x

; A pointwise choice: this file is given by the specified addon, even if by order
; and rules another one would have won.
; The path is from the gamedata root, without "gamedata\"; "/" instead of "\" and spaces at the
; edges do not matter, the case does not matter on Windows (on Linux and macOS - as for the
; file on disk).
file:textures\ui\ui_icon_equipment.dds = icons_classic

; core: the file is given by the base game - all addons that have it give it up
file:configs\ui\ui_mm_main.xml = core

; Choosing one atom of a merged file (see "Merging replacements of one file"
; below): the file is still merged from all addons, but the conflicting atom
; is taken from the specified addon, not from the winner by order.
; To the left of "|" is the file (as in file:), to the right is the atom label, as the
; log, addon_merges, and addon_merge_show write it.
; Here the atom is the text of the ls_header string; "=" inside the label is written as %3D,
; otherwise the ini reader would take it for the start of a value. The console
; addon_atom_winner encodes such characters itself.
atom:configs\text\rus\ui_st_loadscreen.xml|string_table/string[id%3Dls_header]/text#text = test_merge_a

; core: the base game's atom - the edits of all addons in this atom are discarded,
; the other atoms of the file are still merged
atom:scripts\ranks.script|ranks.parse_ranks = core
```

- Keys are normalized: for `pair:<id>` the id is lowercased and trimmed of spaces; the `file:` path is trimmed of spaces, `/` becomes `\`, leading separators and empty folders are dropped, and on Windows the path is lowercased. On Linux and macOS, `file:` paths and `[private]` masks are compared case-sensitively, as on disk.
- In `pair:` — only addon ids; the winner cannot be among the losers. A rule that closes a cycle with the previous ones (including through several addons: `a` above `b`, `b` above `c`, `c` above `a`) is not applied: `contradicts an earlier pair rule of [conflicts], not taken`. Several `pair:` lines of one winner add up.
- `file:` — a path to a file, not a folder; without `..` and `.` in the path, without `:*?"<>|;=`, shorter than 256 characters. Two rules for one file — the first applies (`~ [addons] appdata/addons.ltx: [conflicts] file:<file> is there twice, the first one counts`).
- An addon that gave up a file by `file:` stops providing it under the public name, but its own models and textures still see their version through `@<id>` (see below).
- `core` for a file that is not in the base game removes the file from the game entirely: the winner is `none`.
- A rule that cannot be carried out does not break the game: the log gets `~ [addons] rule ...: not applied, <reason>`, and the report gets `applied: false` and `note`. The reasons: `<id> has no content mounted` (the addon is not installed or has no content), `<id> has no such file (or keeps it [private])`, `contradicts an earlier pair rule of [conflicts], not taken`, `not in one part of the stack: ...`.
- A carried-out rule is `* [addons] rule ...: applied, <what was done>`.

The `atom:<file>|<atom> = <addon id | core>` rule chooses the winner of one atom of a merged file (see "[Atom conflict](#atom-conflict)"):

- `<file>` is as in `file:`: from the `gamedata\` root, `\`, the case does not matter. `<atom>` is the label from the log, `addon_merges`, or `addon_merge_show`; its case is preserved. `core` is the base game's atom.
- The characters `%`, `=`, `;`, and the second `/` of `//` inside a label are written as `%25`, `%3D`, `%3B`, `%2F`: otherwise the ini reader will take `=` for the start of a value, and `;` or `//` for a comment. They are decoded when read; the console `addon_atom_winner` encodes them itself.
- Two rules for one file and atom — the first applies, and for a repeat the log has a `~` warning (`... atom:<file>|<atom> is there twice, the first one counts`).
- The `atom:` rule is stronger than a compatibility patch and the addon order.
- The rule works only if the winner is one of the addons that replaced the file, the compatibility patch of this file, or `core`. Otherwise `rules` of the report has `applied: false` and `note`: `<id> does not replace the file`, `no addon changes this atom (or the file has no such atom)`, `the base keeps this atom (<reason>): the variant of <id> has no place in the file, only = core applies to it` (a transfer conflict, where the addon's edit has no place), `the file is not merged: no addon replaces it (or the rule names an addon that does not)`, `the file is not merged (<reason>)`, `the merged file is not served (...)`.
- A carried-out rule is `* [addons] rule atom:<file>|<atom> = <id>: applied, the atom of <id> is served` (for `core` — `the atom of the base is served`); in the report — `{kind: "atom", winner, file, atom, applied, note}`.
- The rule decides both a delta transfer conflict and an atom of a file that one addon replaced: `core` is the base game's atom, `<id>` is that addon's atom (see "[Transfer conflict](#an-addon-on-a-previous-game-version-delta)").
- A changed gap (top-level Lua calls and `if … end`, an ltx preamble) is called `@gap <label>` in the delta and `<label>` in the merge: for a rule this is one atom. The lines `atom:<file>|<label>` and `atom:<file>|@gap <label>` are one rule: the first in the file order applies, and for the second — `~ [addons] appdata/addons.ltx: [conflicts] atom:<file>|<label> and atom:<file>|@gap <label> are one atom, the first one counts` (the spellings are in line order). The console `addon_atom_winner` and the launcher write the label without `@gap ` (the console prints exactly that) and delete the line with the other spelling — keep one line per atom.
- In the launcher the rule is written by the "Addon conflicts" screen (see "[Limits](../troubleshooting/#other-limitations)").

Console:

```
addon_file_winner configs\test_conflict\probe_choice.ltx test_conflict_b
    - write a file: rule
addon_file_winner configs\test_conflict\probe_choice.ltx core
    - the file is given by the base game
addon_file_winner configs\test_conflict\probe_choice.ltx
    - remove the rule

addon_pair test_conflict_b test_conflict_a
    - write pair:test_conflict_b = test_conflict_a
addon_pair test_conflict_b
    - remove all pair rules of this winner
addon_pair
    - a hint and the current rules (the same for addon_file_winner)

addon_atom_winner scripts\ranks.script|ranks.parse_ranks test_merge_a
    - write an atom: rule
addon_atom_winner scripts\ranks.script ranks.parse_ranks core
    - the same without "|": the winner is the last word
addon_atom_winner scripts\ranks.script|ranks.parse_ranks -
    - remove the rule
addon_atom_winner
    - a hint and the current atom: rules
```

- `addon_pair <winner> <loser>` appends the loser to the `pair:<winner>` line and removes the direct reverse rule `pair:<loser> = <winner>`, if there was one. A reverse rule through a third addon is not removed — the cycle check will reject it (see above).
- An unknown id — `! addon_pair: no addon '<id>' (addon_list)`; when removing rules (one id) the addon is not checked.
- `appdata\addons.ltx` was not written (the file is read-only, locked by another program, no space) — `! addon_file_winner: the rule for <file> is not saved: cannot write <file>: <reason>` (`addon_pair` and `addon_atom_winner` — the same, with their own rule). The current launch's rules do not change, and the layers are not rebuilt.
- The game changes in the file only the line of its own key and deletes repeated lines of the same key (keys are compared after normalization); it does not touch the other lines, sections, and comments. The file is reread at the moment of writing, and `addon_pair` changes in the line only one loser: a rule that the launcher added during the game is not lost. The file is written through a temporary `addons.ltx.<pid>.tmp`.
- `addon_atom_winner`: an atom may contain spaces, so the winner is always the last word of the line; without `|` the file is the first word, and the atom is everything between the file and the winner. The winner is lowercased; an unknown id — `! addon_atom_winner: no addon '<id>' (addon_list)`. In the main menu after writing — `- [addons] atom:<file>|<atom> = <id>: the content is built again at the next frame of the main menu`.

In the main menu the layers are rebuilt on the next frame (the menu restarts): `- [addons] pair:<winner> = <loser>: the content is built again at the next frame of the main menu`. During the game the rule is only written and takes effect at the next assembly (a slot or pack change in the menu, the next launch). The path is written without spaces.

## Merging replacements of one file

Two or more addons can replace one text base game file `.ltx`, `.xml`, or `.script` entirely. The engine **merges** their edits: it compares each addon's copy with the base game file (the merge ancestor), finds which atoms (keys, nodes, functions) each one changed, and builds a file with the edits of all of them. If the edits of two addons overlap in one atom, that atom goes to one addon, and the rest of the file is merged.

An addon made on a previous game version is first **transferred** to the current base game by its delta — so its replacement does not roll back the base game's edits that came after it. This works for a file replaced by one addon too (see "[An addon on a previous game version: delta](#an-addon-on-a-previous-game-version-delta)").

Merging is a safety net for old addons, not a way to write new ones. **Do not replace base game scripts and configs entirely**: edit ltx, XML, and strings with patches ("[Config, XML, and string patches](../patches/)"), Lua functions with `addons.hook` hooks ("[addons.* reference](../lua_api/#hooks)"), and subscribe to events from your own addon script ("[The Lua part of an addon](../lua/#events)"); for ready-made scenarios, see "[Recipes](../recipes/)". Top-level script code is especially dangerous: two addons that added different code in the same place (a typical case is your own `RegisterScriptCallback(...)` at the end of a base game script) produce a **conflict**, and only one of them stays in the game (see "[Top-level Lua code](#top-level-lua-code)"). `RegisterScriptCallback` in your own addon script conflicts with nobody.

The samples are `GlobalWar\addons\tests\test_merge_a`, `_b`, `_c`, `_d`, `_bad`, `_patch` (the description and scenarios are in `GlobalWar\addons\tests\README.md`, the `test_merge_*` section), launched with `-addon_dir "<GlobalWar folder>\addons\tests"`.

### When a file is merged

A file is merged if two or more addons **entirely** replace the same base game file of type `.ltx`, `.xml`, or `.script`. A file replaced by **one** addon also gets a merge record if the addon has a delta of this file (its side is transferred to the current base game) or there is an `atom:` rule for the file with the winner `core` or this addon (the `core` atoms are returned from the base game, and the file is provided by the `addons_merged` layer). It is not merged — the file is provided by the upper layer by the rules of "[Who wins](#who-wins)":

| Case | `note` in the console and report |
|---|---|
| the file is replaced by only one addon, it has no delta of this file, and there is no `atom:` rule for the file | — (no merge record). If the addon's `game_version` is older than the game — one warning line per addon, and the files are not read in that case (see "[Delta](#an-addon-on-a-previous-game-version-delta)") |
| the file is replaced by only one addon, the delta of this file is not applied (`stale_delta`), and there is no `atom:` rule: only a warning, the file is provided by the addon | `one_addon` |
| the file is not in the base game: two addons brought the same new file | `no_base` |
| there is a player's `file:` rule for the file | `file_rule` |
| the file is provided by a location pack | `pack` |
| the file is a `mod_*` patch (all such are applied, see "[Patches](../patches/#patch-file-name-and-location)") | `patch_file` |
| an addon or base game file cannot be read | `read_error` |

The state (`status`) of each merge file:

| `status` | What it means |
|---|---|
| `merged` | merged by atoms, the file is provided by the `addons_merged` layer |
| `merged_lines` | the parser did not understand the base game file — merged line by line |
| `single` | only one addon changes the base game, the copies of the others match the base game: its version is provided. For an addon with a delta — the version transferred to the current base game, provided by the `addons_merged` layer (also when only it replaced the file); the `atom:` rule `= core` returns the base game's atom into its version — that is also provided by `addons_merged` |
| `unchanged` | no addon changes the base game. If the upper addon is transferred by a delta and after the transfer matched the base game, the file is provided by the `addons_merged` layer (that is, the base game's text) |
| `fallback` | the merged text failed the check (or the layer was not mounted): the file is provided by the upper addon (see "[Checking the merged text and rollback](#checking-the-merged-text-and-rollback)") |
| `skipped` | not merged, the reason is in `note` (the table above) |

### Atoms

An atom is the smallest part of a file that the merge takes whole. The atom label is the same in the log, console, report, and the `atom:` rule:

| File | Atom | Example label |
|---|---|---|
| `.ltx` | a section key | `[settings] always_help_distance` |
| `.xml` | a node, an attribute, or a node's text; a path from the root, a node in the path has its key in brackets, `@<name>` is an attribute, `#text` is text | `string_table/string[id=ls_header]/text#text`, `w/main_wnd/btn[id=x]@x` |
| `.script` | a top-level statement (a function, `local`, and the like); before the dot is the module, that is, the file name | `ranks.parse_ranks`, `ranks.local f` |

- Different atoms changed by different addons are merged: the result has the edits of all of them.
- Inside a Lua function or a multiline statement (a `local t = { ... }` table over several lines, a multiline ltx key value) that both addons changed, the edits are merged line by line (diff3 with the base game). Neighboring but non-overlapping edits are merged with the `adjacent` mark (a counter in the log, a list in `addon_merge_show` and the report). If one of the neighboring edits is an insertion at the edge of another, of the same lines that the other starts or ends with there (both addons inserted one line, and one also made an edit next to it), these lines are taken once. But if neighboring edits repeat a non-empty line differently (the end of one is the start of another, identical lines at a shared edge, one entirely inside another), it is a conflict: the line will not get into the file twice. A repeat of empty lines does not count as a conflict. A one-line atom (an ltx key, an XML attribute, `local x = 1`) is indivisible: two different edits are a conflict.
- A change of indentation is not an edit: an addon that reformatted a function does not argue with the one that changed it.
- ltx values are compared the way the engine reads them: spaces outside quotes do not matter (`a, b` = `a,b`), inside quotes they do; `key =` and `key` are the same.
- The limit of the cost of line-by-line comparison is about 10 thousand changed lines in one atom: more — a conflict of the whole atom (when merging the file line by line — of the whole file), without a long comparison.

### Top-level Lua code

Script code outside functions and other atoms (calls, `if … end`, top-level assignments) is divided into **regions** — stretches between atoms that the base game and all addons have in the same order:

| Who changed the region's code | Result |
|---|---|
| nobody | the base game's code |
| one side | its region code as is |
| several sides, identically | this code without a conflict — only if their edits also match in all the other regions; otherwise a region conflict |
| two or more sides, differently | a **region conflict**: the whole region is taken from the winner — by the player's `atom:` rule, otherwise from the upper one in order among the sides that changed it |

- There is no line-by-line merging of top-level code, no search for moved lines and calls: different edits by two sides in one region are always a conflict, even if the lines do not overlap. Example: two addons each added their own `RegisterScriptCallback(...)` to the end of a base game script — a conflict, and only one addon's code stays in the game.
- The conflict label is the first gap of the region (the same atom as `@gap <label>` in the delta); the `atom:<file>|<label>` rule chooses whose region is provided whole. Functions and other atoms inside the region are merged by their own rules. A compatibility patch does not resolve a region conflict: code between atoms in a fragment is not taken into account.
- An identical edit requires a match in the other regions too, because a side could have moved a line from this region to another — otherwise the line would get into the file twice.
- As a result, with a region conflict (and when the `atom:` rule resolved it), a line that the losing side moved to another region may end up in the file twice. Such a result always comes with a conflict record (unresolved without a rule); check the merged script (`addon_merge_show`).

### The addons_merged layer and cache

Merged files are mounted as a separate `addons_merged` layer:

| Layer (from bottom to top) | |
|---|---|
| base game | |
| shared addon content `addon:<id>` | |
| slot provider sets `slot:<slot>:<id>` | |
| **`addons_merged`** | merged files |
| location pack | |

- A slot provider set takes part in the merge like shared content: an addon's side in a file becomes its upper layer with that file (while the provider is selected — the set). An addon has one delta per file path. The catalog tools (CI, the validator, `gw_snapshot.py delta`) put into it the files of both `gamedata\` and the `[slot.*]` sets, except `[private]` and `mod_*` patches. A file that is in both `gamedata\` and a set goes into the delta from `gamedata\`: while the provider is selected, the side is the set's file, and the delta does not fit it (`stale_delta`). A file that is in two sets does not go into the delta at all. The tools warn about such files; their edits are better written as DLTX / XMLOverride patches.
- The layer folder is `<appdata>\addons_merged\<set>\gamedata\`; the `<set>` folder name is 16 hex characters of the hash of the merged file list and their cache keys (if taken by another set — `<set>-1` … `<set>-7`). The list lies in `<set>\merge.ltx` (the first line after `[merge]` is `; gw-merge-meta 3`).
- A ready set (its `merge.ltx` matches the plan, the files are in place) is taken as is: a launch with the same set does not rebuild the folder. A new set is assembled in a temporary folder `<set>.tmp<pid>_<n>` and renamed as a whole; cache files are also written through their own temporary file. So two game instances with one `appdata` do not spoil each other's sets.
- Cleanup: a set that has not been mounted for 7 days (mounting and assembly update the `merge.ltx` time), and temporary folders and files older than a day are deleted; cache entries — over 500 files, older than 30 days (a cache hit updates the time).
- The cache is `<appdata>\addons_merged\cache\`, by the hash of the inputs: the base game file, the addon copies, this file's record in each addon's delta (sha1; the launcher updated the delta — the file is merged again), the compatibility patch fragments, the `atom:` rules, and also the parser version and the result revision of the merge library (an engine that merges differently does not take the previous version's cache; `gw_merge version` prints `algorithm`, `revision`, `delta_format`). The size and sha1 of the merged text are checked on every cache take. A repeated launch with the same set takes the result from the cache (`(cache)` in the `[merge]` lines). To erase the cache and merge again — the console `addon_merge_rebuild`.
- The merged text is written in UTF-8 without BOM, with LF line endings.
- If there is not a single file to merge — there is no layer, and the behavior is as before merging.

### An addon on a previous game version: delta

An addon replaced `scripts\sim_squad.script` on game `v1.3.0`, and in `v1.4.0` the base game fixed other functions in this file. If you compare the addon's copy with the current base game, the old versions of these functions look like the addon's edit — and the addon will roll them back. So an addon from the catalog has a **delta**: for each atom it changed, the text of the atom in the base game of its version and the new text. The engine uses it to transfer the addon's edits onto the current base game and takes everything else from the base game.

The sample is `GlobalWar\addons\tests\test_merge_old` (the scenario is in `GlobalWar\addons\tests\README.md`, the `test_merge_old` section).

**The game version** is the base game's `configs\gw_release.ltx` file. The release pipeline writes it right before packing: `python GlobalWar\utils\release\write_gw_release.py <tag> [--gamedata <folder>]` (`--check` — only check). The file is not committed to the repository:

```ini
; configs\gw_release.ltx - read only from the base game: an addon cannot
; substitute the game version
[release]
; the game release tag - the same as --tag of the base game snapshot (GlobalWar\utils\addons_snapshot)
tag = v1.4.0
```

- There is no file — the version is unknown: `game_version` is not compared, no warnings. The file existed at the previous content assembly and vanished — `* [merge] configs\gw_release.ltx is gone: the version of the game is unknown`. A file without `tag` — `~ [merge] configs\gw_release.ltx has no [release] tag: the version of the game is unknown`.
- In the log — once and when the tag changes: `* [merge] the version of the game (configs\gw_release.ltx): v1.4.0`. In the report — `merge_summary.game` (`""` — unknown).

**The addon's version** is the optional manifest field `[addon] game_version` (see "[Manifest](../../plugins/manifest/#game-version-game_version)"):

```ini
[addon]
id           = my_squads
version      = 1.0.0
type         = content
; The game tag on which the base game file replacements were made
; (here - gamedata\scripts\sim_squad.script).
; The catalog uses it to take the base game of this version for the delta, and the engine compares
; it with the game version.
game_version = v1.3.0
```

**The game release tag** (`[release] tag`, `[addon] game_version`) is the whole value (spaces at the edges of the value are dropped on reading, a space inside is no longer a tag):

```
[v|V] N(.N)* [-<suffix>]
```

- `N` — ASCII digits, a number no greater than 4294967295; leading zeros are allowed (`04` = `4`). Any number of numbers separated by single dots.
- The suffix after a single `-` — ASCII letters, digits, and dots. `patch<N>` (`patch` in any case, only digits after it) is the release patch number; any other suffix is a pre-release (`Beta`, `rc.1`, and also `patch`, `patch4b`, `patch4.1`).
- Not tags: an empty string, `v`, `1.`, `1..2`, `1.2-`, `1.2-beta-1`, `1.2 beta`, a number over the limit.

Order: first the numbers (missing ones are `0`: `v1.4` = `1.4.0`, `0.5.5` = `0.5.5.0`); with equal numbers pre-release < release < patch, patches by number, two pre-releases — suffixes as strings, case-insensitive (`rc.10` < `rc.2`). Example: `0.5.5-Beta` < `0.5.5` < `0.5.5-patch0` < `0.5.5-patch1` < `0.5.5-patch4` < `0.5.6-Beta` < `v0.5.6`.

`game_version` is "older" than the game if both tags are set, differ as strings, and `game_version` is lower in this order. An empty field or no field, an unknown game version, tags that match byte for byte — not older. If at least one of the tags does not parse by the scheme, "older" is any textual difference. The same scheme is used by the tools (`GlobalWar\utils\addons_snapshot\gametag.py`: `write_gw_release.py` warns about a tag outside the scheme, `gw_snapshot.py build --tag`) and by the catalog (`game_releases.ltx`, snapshot lookup by an equal tag: `game_version = 1.4` finds the snapshot `v1.4.0`). The release tags of the addons themselves in the catalog are a different scheme, `v<MAJOR.MINOR.PATCH>`.

**Where the delta lies** — `<addon>\.gw_merge\delta.json`. A folder with a dot is not mounted: the game sees only the addon's `gamedata\`.

- It is written by the launcher on install and on update from the catalog. In the catalog the delta is a separate file `files/<id>/<version>.merge.json`; `files/<id>/<version>.json` stores only a link to it: `"merge": {"file": "<version>.merge.json", "algo", "sha256", "size"}` (no link — no delta). A delta that CI recomputed for a new parser version is `files/<id>/<version>.merge.<algo>.json` (`/`, `\`, `:` in `algo` → `-`); the launcher downloads it only if the link's `algo` does not match the engine's parser version (the launcher takes it from `merge_summary.algo` of the previous launch's report).
- The launcher checks the link, the size and sha256 of the file, strict JSON with no repeated keys and `algo`, and writes the delta to `.gw_merge\delta.json` byte for byte; the recomputed one — if it is valid and its `algo` matches the engine, otherwise the published one. The launcher writes only `delta.json`; it does not touch other files in `.gw_merge\`, but nobody reads them either. No link — `delta.json` is deleted. If something does not match — the addon is installed without a delta (the old one is deleted) with a warning; a broken recomputed delta — the published delta is installed.
- The launcher rewrites the delta without reinstalling too: on "Check files" and, when the engine's parser version changed (the game was updated), by itself on opening the "Addons" view — once per addon, version, and `algo`; without a network the delta is not touched (see "[Limits and diagnostics](../troubleshooting/#other-limitations)").
- The engine and `gw_merge plan` (the "Conflicts" tab and the merge prediction in the launcher are built on it) read only `.gw_merge\delta.json` (the launcher puts the recomputed delta there), the engine — once per stack assembly. There is no separate author delta for a parser version (`delta.<algo>.json`). A delta of another parser version (`algo`) is not applied — `stale_delta`.
- An addon from a zip and a local folder has no delta unless the author put it there.

```js
{
  // delta schema version; another one - the delta is not read
  "format": 1,
  // atom parser version; the engine applies only a delta of its own version
  "algo": "gw-merge/2",
  // the author's game tag ([addon] game_version)
  "game": "v1.3.0",
  // true - game_version is not set, CI guessed the version
  "guessed": false,
  "files": {
    // path from gamedata\, lower case, "\"
    "scripts\\sim_squad.script": {
      // ltx | xml | lua | lines (the whole file as one atom: the parser did not
      // understand the file)
      "kind": "lua",
      // sha256 of the normalized base game file of the game tag
      "ancestor_sha256": "…",
      // sha256 of the normalized addon file: the "file was not edited" check
      "addon_sha256": "…",
      // only the atoms the addon changed
      "atoms": [
        // label, as in the report and the atom: rule
        { "atom": "sim_squad.get_spawn_section_name",
          // add | modify | delete
          "op": "modify",
          // atom keys from the file root (for the engine)
          "path": ["get_spawn_section_name"],
          // the atom above in the addon's version (for a human)
          "after": "sim_squad.get_squad_community",
          // what to insert the atom after if it is not in the base game ("^" - at the start)
          "anchor": "get_squad_community",
          // the atom in the base game of the game tag
          "ancestor": "function get_spawn_section_name(...)\n  ...\nend\n",
          // the atom in the addon's version
          "text":     "function get_spawn_section_name(...)\n  ...\nend\n" }
      ] },
    // the addon did not change the file
    "configs\\misc\\x.ltx": { "kind": "ltx", "ancestor_sha256": "…",
      "addon_sha256": "…", "same_as_ancestor": true, "atoms": [] },
    // the file was not in the base game of the game tag: no atom delta, the file
    // is merged as without a delta
    "configs\\misc\\new_in_base.ltx": { "kind": "ltx", "addon_sha256": "…",
      "not_in_ancestor": true }
  }
}
```

- `modify` has `ancestor` and `text`, `add` — only `text`, `delete` — only `ancestor`.
- `"format": true` on an atom — only comments or whitespace changed: such an atom is applied only if the base game's atom stayed the same as the ancestor's, and it is never a conflict (otherwise the addon's formatting would roll back a base game edit).
- `"final_eol": false` on a file — the addon file has no line break at the end; `note` — why the file became `lines`.
- Changed gaps between atoms (`if … end` and calls at the top level of Lua, an ltx preamble) lie as `@gap …` pseudo-atoms.
- If an addon split or glued code between atoms, or moved a code line across an atom, the file is recorded as one atom `kind: lines` (the transfer is a line-by-line diff3). A transfer conflict `@lines` with the reason `both_changed` (in the game — the addon's file): the edits overlapped; the line that the addon moved was moved by the base game too (it would end up twice or vanish); for a Lua script — the base game and the addon changed the top-level code differently.

The engine checks the delta before applying it. The whole delta is invalid (not strict JSON: UTF-8, no repeated keys, no `NaN` / `Infinity` and control characters in strings, nesting up to 64; a wrong field type; a different `format` or `algo`; a file under two spellings of the path — matching after replacing `/` with `\` and lowercasing **Latin only**) — one log line per addon, all its files are `stale_delta`. A file record is invalid (a path outside `gamedata\`, `kind` not by extension, sha256 not 64 lowercase hex, atom fields contradict `op`) or the addon's file does not match it (sha256 ≠ `addon_sha256`, the new atom text is not in the file) — `stale_delta` for this file. A delta is written by the tools (below), not edited by hand.

The author of a local addon can make a delta themselves — it is not required for players:

```
rem Base game texts of the tag v1.3.0 (the unpacked base_texts.tar.gz of the snapshot)
rem and the addon folder: the delta goes to the addon's .gw_merge\
rem Two addon files that differ only in the case of the name are an
rem error (code 2): for the game it is one file
gw_merge delta --ancestor-dir <base game texts of v1.3.0> ^
  --addon <addon folder> --game v1.3.0 ^
  -o <addon folder>\.gw_merge\delta.json

rem The same from a tag snapshot (GlobalWar\utils\addons_snapshot): base_texts.tar.gz
rem is taken next to the snapshot.
rem An existing delta.json is not overwritten without --force;
rem --out - writes the delta to stdout.
rem Atoms are computed by gw_merge (--gw-merge <path>, otherwise $GW_MERGE, PATH,
rem the xray-16 build folders): the tool has no parser copy of its own.
rem gw_merge not found or its revision is below 3 - "error: ..." with a hint
rem on where to get it, code 2
python GlobalWar\utils\addons_snapshot\gw_snapshot.py delta <addon folder> ^
  --snapshot <v1.3.0 snapshot folder>\base_snapshot.json.gz
```

For `gw_merge` an unknown command key is an error (code 2); `merge --delta-of` requires `--name`.

**Transfer.** Before merging, each side with a delta of this file is transferred to the current base game by the delta's atoms:

| Atom | Where it comes from in the transferred side |
|---|---|
| the atom is not in the delta (the addon did not change it) | from the current base game: the base game's edits are **not rolled back** |
| a delta atom, the base game did not change it | from the delta |
| a delta atom, the base game made the same change | from the base game |
| a delta atom is a function or a multiline value, the base game changed it too | line-by-line diff3 (the ancestor from the delta, the base game, the addon); overlapping edits are a transfer conflict |
| a delta atom is indivisible (an ltx key, an attribute, `local`), the base game changed it too; the base game deleted the changed atom; the base game added an atom with the same key but a different one | a transfer conflict: the addon's atom (one deleted by the addon is deleted) |
| an addon deleted an atom, the base game deleted it too | nothing |
| a changed top-level Lua code gap (`@gap`), the base game changed it differently (or in place of the addon's new gap the base game has its own code) | a transfer conflict `both_changed` (for a new gap — `both_added`): the base game's code stays (`winner: core`), the addon's code is not copied |
| a changed ltx / XML gap (`@gap`, for example an ltx preamble), the base game changed it too | line-by-line diff3, if the edits do not overlap and the base game did not move these lines to another gap; otherwise the addon's edit in pieces where its lines stayed in the base game; if that fails — a transfer conflict, the base game stays (`winner: core`) |
| a delta code gap is not found in the base game (the base game changed it or split it with an atom) | a transfer conflict `base_deleted`, the base game's code stays (`winner: core`); a gap deleted by the addon — nothing |
| a new top-level Lua atom, its anchor is not in the base game | a transfer conflict `base_deleted`, the addon wins: the definition goes after the preamble, code — to the end of the file, where exactly — in `note` |
| the rest of the top-level Lua code that the base game and the addon changed differently | a region conflict, as in "[Top-level Lua code](#top-level-lua-code)" (the base game is the lower side, the addon is the upper one): a transfer conflict with the region label (usually `both_changed`), the addon wins |

Then comes the regular merge of the transferred sides with the current base game. If the file was replaced only by this addon, the transfer result is also provided by the `addons_merged` layer. In the report the side has `ancestors: {"<id>": "delta:v1.3.0"}`.

**When the delta is not used** — the side goes as is, the ancestor is the current base game, and the merge may roll back base game edits:

| Case | Log | `ancestors` |
|---|---|---|
| the addon file was edited after publishing: sha256 does not match `addon_sha256` or the new atom text is not in the file | `~ [merge] <file>: the delta of <id> does not agree with its file (the file differs from the published one (addon_sha256)): the delta is ignored, the merge may revert base changes` | `stale_delta` |
| a file record in the delta does not agree with the format (see above) | `~ [merge] <id>: .gw_merge\delta.json: N file(s) of the delta do not agree with the format (<file>: <reason>, ...): stale_delta, those files are merged without the delta, ...` | `stale_delta` |
| a delta of another parser version (`algo` ≠ the engine's version) | `~ [merge] <id>: .gw_merge\delta.json is made by gw-merge/1, the engine parses by gw-merge/2: stale_delta, the addon is merged without its delta, ... (the launcher takes the recomputed delta from the catalog)` | `stale_delta` |
| the delta is not read (not JSON, a repeated key, a different `format`) | `! [merge] <id>: .gw_merge\delta.json is not read (...): stale_delta, the addon is merged without its delta, the merge may revert base changes` | `stale_delta` |
| the delta is not transferred as a whole | `~ [merge] <file>: the delta of <id> is not carried over (...): the file of the addon is used as it is, ...` | a transfer conflict `rebase_failed` |
| there is no delta of this file (or `not_in_ancestor`), and `game_version` is older than the game version | one line per addon per launch: `~ [merge] addon <id> is made for v1.3.0, the game is v1.4.0, and it has no delta (.gw_merge\delta.json): the files of the base it replaces may revert changes of the base (addon_merges)` (there is a delta but it is not valid — `and its delta (...) is stale and not used`) | `current_base_guessed` |
| there is no delta, `game_version` is not set, not older than the game, or the game version is unknown | — | `base` |

The lines about a broken delta and about an old `game_version` are written one per addon, not per file. A file that one addon replaced is not read in that case and gets no merge record; the number of such addons is `merge_summary.guessed_addons`. But if an addon has a file record in the delta that did not match the file (`stale_delta`), there is a merge record: `status: skipped`, `note: one_addon`, the file is provided by the addon, and the roll-back of base game edits is the same.

**A transfer conflict** is when the addon and the base game changed one atom and they cannot be reconciled automatically. Without a rule the addon wins: it replaced the whole file, and without a delta its version would also be provided whole. The exception is a code gap (`@gap`) that the base game changed differently or that is not in the base game, and an atom whose section or node is no longer in the base game: the addon's edit has no place there, and the base game stays (`winner: core`).

```
~ [merge] rebase conflict scripts\sim_squad.script sim_squad.get_spawn_section_name addon: my_squads (both_changed): the atom of the addon is served (addon_atom_winner scripts\sim_squad.script|sim_squad.get_spawn_section_name <id | core>)
```

| `reason` | What happened | What is in the file |
|---|---|---|
| `both_changed` | the base game changed the atom too (for a function — the edits overlapped) | the addon's atom; the addon deleted the atom — there is no atom; for a code gap — the base game's code |
| `base_deleted` | the base game deleted an atom that the addon changed | the addon's atom is returned after the anchor; if the base game deleted the very section or node the atom was in, or a code gap, the addon's edit is lost and the base game wins (`winner: core`) |
| `both_added` | the base game added an atom with the same key as the addon, but a different one | the addon's atom; for a new code gap — the base game's code |
| `rebase_failed` | the delta is not transferred (the reason is in `note`); the atom `@file` | the addon's file as is |

When the base game wins, the log line is `... (<reason>): the base keeps its atom, the change of the addon is lost (addon_atom_winner ...)`. The library's explanation (`note`, for example where an atom without an anchor was placed) is appended after `; `.

A transfer conflict is **unresolved** (`unresolved`, with `-addon_strict` the level does not start) until the `atom:` rule resolves it (`resolved_by: player`):

- `atom:<file>|<atom> = core` — the atom is removed from the delta, and the base game's atom stays (`winner: core`);
- `atom:<file>|<atom> = <addon id>` — the addon's atom stays. If the base game kept a code gap or an atom without a section for itself (`winner: core` without a rule), the `= <id>` rule is not carried out: `rules` has `applied: false` with the `note` `the base keeps this atom (<reason>): the variant of <id> has no place in the file, only = core applies to it`, and the conflict stays unresolved; only `= core` resolves it;
- `= core` for a new atom whose anchor is not in the base game (`base_deleted`) — the addon's atom is not placed; the conflict's `note`: `the anchor '<anchor>' is not in the base: the atom of <id> is not placed, the rule = core keeps the base`;
- `rebase_failed` (`@file`) is not resolved by a rule.

In the launcher the same rule is written by the "Addon conflicts" screen: for a transfer conflict the choice is "the game version" (`= core`) or "<addon>" (`= <id>`, hidden when the addon's edit has no place), and an empty choice removes the rule.

```
* [merge] rebase conflict <file> <atom> addon: <id> (<reason>) decided by the atom: rule: the atom of <id | the base (core)> is served
```

A compatibility patch does not resolve a transfer conflict. Other ways to remove it:

- for the player — update the addon to a version for the current game; choose the whole file with the `addon_file_winner <file> <id | core>` rule (the file is not merged); turn the addon off;
- for the author — release a version on the current game (`game_version` = the game tag) or rewrite the edit as a DLTX / XMLOverride patch or a hook.

### Atom conflict

A conflict is when two addons changed **one atom differently**. The winner is chosen in this order:

| Step | `resolved_by` | Who wins | Unresolved? |
|---|---|---|---|
| 1 | `player` | the addon from the player's `atom:` rule (see "[Player rules](#player-rules-conflicts)") | no |
| 2 | `patch` | a compatibility patch made for **all** addons of the conflict and containing this atom; the winner is the patch id (see "[Compatibility patches](../patches/#compatibility-patches-addon-patches)") | no, until the patch is stale (`patch_stale`) |
| 3 | `order`, `pair`, `load_after`, `slot` | the upper addon by stack order, as for file conflicts: the atom is taken whole from it, and the rest of the file is merged | **yes** |

Addons whose edit of the atom did not get into the result are `lost` in the console and report. The line of the atom in the base game file is `base_line` (0 — the atom is not in the base game, it is new).

How to remove an unresolved conflict:

- for the player — choose the atom winner: `addon_atom_winner <file>|<atom> <id | core>` or the choice on the conflict on the launcher's "Addon conflicts" screen; or turn off one of the addons;
- merge the edits of both addons yourself — the "Create a compatibility patch" button on the conflict on the launcher's "Addon conflicts" screen: the launcher will show the atom's variants, check the fragment, and save a local addon `addons\patch_<A>_<B>` (see "[The patch editor in the launcher](../patches/#the-patch-editor-in-the-launcher)");
- for the author — release a compatibility patch for the pair of addons (`[addon] patches`), see "[Compatibility patches](../patches/#compatibility-patches-addon-patches)".

The `pair:` and `load_after` rules change the winner by order, but the conflict stays unresolved. The `file:` rule turns off merging of this file entirely.

### Checking the merged text and rollback

The merged text is checked before it gets into the game:

| File | Check |
|---|---|
| `.script` | the text is compiled by Lua (`luaL_loadbuffer` in a separate Lua state); it also catches exceeding the limit of 200 `local` |
| `.ltx` | its own parsing: a repeated section, an unclosed quote |
| `.xml` | tag pairing |

Failed — rollback (`fallback`): the upper addon provides the whole file, as without merging. Rollback is done only if the upper addon's file passes the check itself; if it fails too (for example, the base game already has a repeated section), the merged text is served with `note: check_failed` and the line `~ [merge] ...: ...; the merged text is served` — `gw_merge` works the same way. A result write error (`write_error`) is not cached: the next assembly merges the file again.

```
! [merge] scripts\bind_faction.script: the merged text does not compile: scripts\bind_faction.script:52: main function has more than 200 local variables; served the file of test_merge_bad (order)
```

A rollback counts as an unresolved conflict.

### Unresolved conflicts and strict mode

`unresolved` (in the console, the report, `addons.merge_summary()`) is the number of things that the player or author should check:

| Counted as unresolved | Not counted |
|---|---|
| an atom conflict resolved only by stack order (`order`, `pair`, `load_after`, `slot`) | neighboring edits (`adjacent`) |
| a conflict resolved by a stale compatibility patch (`patch_stale`) | a conflict resolved by an `atom:` rule or an up-to-date patch |
| a rollback (`fallback`) | a conflict of files that are not merged (textures, models, and the like) |
| a delta transfer conflict without a rule (`rebase_conflicts`, `resolved_by: rebase`, see "[An addon on a previous game version](#an-addon-on-a-previous-game-version-delta)") | a transfer conflict resolved by an `atom:` rule (`resolved_by: player`); the warnings `stale_delta`, `current_base_guessed`, `guessed_addons` |

**Normal mode.** The game goes on the winners. After each stack assembly the engine calls Lua `gw_slots.on_merge_report(summary)`; if `unresolved > 0`, the main menu shows a warning line in the menu message window (about 15 seconds; the strings `st_addon_merge_unresolved` / `st_addon_merge_unresolved_strict`).

**Strict mode** is the command line key `-addon_strict`. With `unresolved > 0` the **start of a level** is forbidden, not the launch of the game: the main menu works, and the rules can be fixed from the console. The check is placed:

- in a new game — before the faction selection window;
- in loading a save from the menu and the console. A save of another pack or another `save_bound` slot provider needs switching — then the check runs after it, on the set the save will be loaded with;
- in any `start server` and in starting straight into a level (`-start`, `-load`).

Instead of the start there is the window `ui_main_menu.on_addon_strict_blocked()`: up to 8 lines `<file>|<atom>: <addons> -> <winner>` (the rest as a number) and a hint; conflicts resolved by an `atom:` rule are not shown in it. In the log:

```
! [merge] -addon_strict: <what> is refused: N unresolved conflict(s) of the merge of the addons. Choose the winner (console addon_atom_winner <file>|<atom> <id | core>), switch an addon off or start without -addon_strict (console addon_merges)
!   scripts\ranks.script|ranks.parse_ranks addons: test_merge_a, test_merge_d winner: test_merge_d (order)
!   scripts\sim_squad.script|sim_squad.get_spawn_section_name rebase conflict of my_squads (both_changed)
```

There are at most 20 conflict lines, then `!   ... N more (console addon_merges)`.

### Merge log lines

| Line | What it means |
|---|---|
| `* [merge] scripts\ranks.script: merged the changes of 4 addon(s) (...), 4 atom(s), 1 adjacent` | the file is merged |
| `~ [merge] conflict <file> <atom> addons: a, d winner: d (order)` | an unresolved atom conflict: the atom is from the winner by order |
| `* [merge] conflict <file> <atom> addons: ... winner: <id> (player)` / `(patch)` | the conflict was resolved by the player or a compatibility patch |
| `~ [merge] conflict ... winner: <patch> (patch), patch_stale` | the conflict was resolved by a stale patch: unresolved |
| `* [merge] <file>: not merged (<reason>), addons: ...` | the file is not merged (see "[When a file is merged](#when-a-file-is-merged)") |
| `! [merge] <file>: the merged text does not compile: ...; served the file of <id> (order)` | rollback |
| `* [merge] N file(s): M from cache, K merged now, S served by the layer addons_merged, T ms` | the assembly summary |
| `~ [merge] N file(s) several addons replace (or one with its delta or an atom: rule): ... unresolved ..., P stale patch(es); sides: R carried over by deltas, S stale_delta, G current_base_guessed; A addon(s) made for an older game without a delta (console addon_merges); the game goes on the winners (-addon_strict forbids it)` | a summary: there are unresolved ones, `stale_delta`, `current_base_guessed`, or addons on a previous game version without a delta |
| `* [merge] the version of the game (configs\gw_release.ltx): v1.4.0` | the game version to compare with `game_version` |
| `* [merge] <file>: only <id> changes the base: its version carried over onto the current base by its delta is served` | the side is transferred by a delta |
| `~ [merge] rebase conflict <file> <atom> addon: <id> (<reason>): the atom of the addon is served (addon_atom_winner ...)` | a transfer conflict: unresolved, the addon's atom |
| `~ [merge] rebase conflict ... (<reason>): the base keeps its atom, the change of the addon is lost (addon_atom_winner ...)` | a transfer conflict: unresolved, the addon's edit has no place |
| `* [merge] rebase conflict ... decided by the atom: rule: the atom of <id \| the base (core)> is served` | a transfer conflict resolved by an `atom:` rule |
| `* [merge] <file>: atom: rules of the player decided ...` | an `atom:` rule resolved an atom of a file of one addon |
| `~ [merge] <file>: the delta of <id> does not agree with its file (...): the delta is ignored, ...` | `stale_delta`: the addon file was edited after publishing |
| `~ [merge] <id>: <delta>: N file(s) of the delta do not agree with the format (...): stale_delta, ...` | the file records in the author's delta do not agree |
| `~ [merge] addon <id> is made for <tag>, the game is <tag>, and it has no delta (.gw_merge\delta.json): ...` | an addon on a previous game version without a valid delta: one line per addon per launch |
| `* [merge] <file>: not merged (one addon replaces it, its delta is not used: its file is served), addons: <id>` | `one_addon`: the file was replaced by one addon, its delta did not fit the file |
| `! [merge] <id>: .gw_merge\delta.json is not read (...): stale_delta, ...` / `~ [merge] <id>: ... is made by <algo>, the engine parses by <algo>: stale_delta, ...` | the delta is broken or of another parser version, the addon is merged without it |
| `~ [merge] scripts\ranks.script:42 comes from test_merge_a (the file is merged: addon_merge_show scripts\ranks.script)` | a Lua error in a merged script: whose line it is |

The `comes from` line is written after a Lua error in a merged script — both in the script engine's error output (`SCRIPT ERROR`, `[LUA] ...`) and after engine→Lua call errors (`! [addons] Lua error in ...`). The line number is the line of the **merged** file, not of the addon file; the owner is taken from the line map (`addon_merge_show <file>`), and `the base (core)` is a base game line.

### Merging outside the game: gw_merge plan

For analyzing complaints and for tools. `gw_merge plan` makes the same decisions as the engine (the shared code `xrCore\ContentMerge\Plan`), but on folders and without starting the game: which addons work and in what order, the layer stack, the `[conflicts]` rules, which files are merged, with which deltas and compatibility patches. The result is JSON.

```
rem A player's installation: the base game is the unpacked gamedata, the addons and
rem their enabling and order are from appdata\addons.ltx.
rem --game-root - the relative paths from addons.ltx are counted from it
rem (by default - the current folder);
rem $game_addons$ in path and [addon.<id>] without path are taken from the first
rem --addons-dir.
gw_merge plan --base D:\GW\gamedata --addons-dir D:\GW\addons ^
  --list D:\GW\appdata\addons.ltx --game-root D:\GW -o plan.json

rem Your own set of addons: each --addon is an addon folder, the order is as
rem given (then depends / patches / load_after, as in the engine).
rem --merge - also merge the files (without cache) and append the result to the JSON;
rem --check-lua - compile the merged scripts with LuaJIT
rem (LuaJIT.dll next to it or --check-lua=<path to the library>);
rem --texts - put the merged texts into a folder by gamedata paths (to see
rem what the game will get).
gw_merge plan --base D:\GW\gamedata --addon D:\mods\a --addon D:\mods\b ^
  --merge --check-lua --texts D:\tmp\merged -o plan.json

rem A player's installation without an unpacked gamedata: the player's base game lies in
rem database\*.db, and the tool does not read archives.
rem --base-list - the base game file list that the game itself writes
rem (appdata\logs\addons_base_files.txt): you can see which addons and files
rem take part and who wins, but the base game texts are unknown, so the files
rem are not merged (no_base_text).
gw_merge plan --base-list D:\GW\appdata\logs\addons_base_files.txt ^
  --addons-dir D:\GW\addons --list D:\GW\appdata\addons.ltx ^
  --game-root D:\GW -o plan.json

rem The base game from a catalog snapshot (GlobalWar\utils\addons_snapshot): the names and sha256 of the
rem release's base game files, the texts - from --base-texts (without the key - the text archive
rem that the snapshot names next to itself, or the texts inside the snapshot).
rem The texts are read only with --merge; without texts the files that need
rem the base game text are not merged (no_base_text, with a warning).
gw_merge plan --base-snapshot D:\snap\base_snapshot.json.gz ^
  --base-texts D:\snap\base_texts.tar.gz --addon D:\mods\a --merge ^
  -o plan.json
```

- The base game is set by exactly one key: `--base <gamedata>` — a folder (files and texts; the game archives are not read), `--base-snapshot <base_snapshot.json.gz> [--base-texts <base_texts.tar.gz>]` — a catalog snapshot, `--base-list <addons_base_files.txt>` — a file list. None or two — code `2`; `--base-texts` without `--base-snapshot` is also `2`.
- The game writes `appdata\logs\addons_base_files.txt` when assembling the content stack (only if the list changed, through a temporary file): UTF-8 without BOM, LF; the first line is `# gw_base_files 1`, then an optional `# game_tag <tag>` (the `[release]` tag from `configs\gw_release.ltx`), then one virtual path per line — relative to `gamedata\`, sorted, with `\`, lowercase ASCII on Windows. The list has all base game files (layer 0): individual files of the folders from `fsgame.ltx` and the files of archives, including those covered by addons. The tool also accepts a `\t<sha256>` column after the path (the game does not write it), a BOM, and CRLF.
- With `--base-list` an entry that needs the base game text is planned fully (sides, ancestors, patches, rules) but not merged: `merge: false`, `status: skipped`, `note: no_base_text`. In `conflicts[]` such a file has `winner: addons_merged` and `merge_checked: false`: the game will merge this file, but the merge cannot be checked without the text.
- `--all-files` — a record in `files[]` for every text file that an addon (or pack) layer provides, not only for merged ones; this way the file sides and non-merged files are read from the records themselves (the patch editor in the launcher works on it). Records that were not in the plan without the key are marked `extra: true`: `status: skipped`, one side, and a `note` as in a merge record (`file_rule`, `pack`, `patch_file`, `no_base`, `read_error`) or `one_addon` (the addon's file replaces the base game file as is). A file that no layer provides (`[private]`, given up by a `file:` rule, an `@...` folder, a hidden file) has no record. `conflicts[]` and the statuses of `atom:` rules do not change with the key.
- As in the engine, a layer file whose name is longer than fits into the file index is not mounted: the tool skips it with the warning `FS: layer '<id>': name too long ...`. A slot provider with `files =` outside the addon folder (a disk, a root, `.` / `..`) is ignored with the warning `... a folder inside the addon is expected, the provider is ignored`. A `mod_*` file is a patch only if the file it refers to is in the base game or is provided by a layer (`[private]` files and those given up by a `file:` rule do not count), as in the engine.
- Other keys: `--pack <id>` — the active location pack; `--tag <tag>` — the game version (without the key: for a folder — from `configs\gw_release.ltx`, for a snapshot — its game tag, for a list — the `# game_tag` line); `--case windows|posix` — path comparison (by default — as on this OS). Without `-o` the JSON goes to stdout.
- Exit code: `0` — JSON written (conflicts do not affect the code, look at the JSON); `2` — a key or file error. An unknown key is also `2`.
- What cannot be learned from folders, the tool approximates and lists in `approximations`: the addon state — only enabling and working `depends` / `patches` (without `api_min`, version conditions, and plugins: for an exact stack pass `--addon` in the order of `addons_report.json`); the pack — only `--pack`; the base game — as set above (a folder without archives, a snapshot, a list without texts); pack records are not known.

JSON (`plan_format: 1`; a new field does not change the format, a change of a field's meaning — `plan_format: 2`). The fields are named as in `addons_report.json`, where they mean the same:

| Field | What is in it |
|---|---|
| `plan_format`, `algorithm`, `revision`, `case`, `base`, `base_source`, `base_texts`, `base_files`, `game_tag`, `merged`, `all_files` | versions of the format and the merge library, launch parameters (`revision` — the revision of the library's results, the launcher and tools accept a plan not lower than 3); `base_source` — `folder` / `snapshot` / `list`, `base_texts` — where the snapshot texts were taken from (the archive path, `inline`, or empty), `base_files` — how many files the snapshot or list named; `merged` — whether there was `--merge`, `all_files: true` — whether there was `--all-files` |
| `addons[]` | `id`, `dir`, `type`, `enabled`, `active`, `reason`, `load_after`, `depends`, `patches`, `game_version`, `private`, `guessed`, and `delta` (`null` or `{file, stale, error, algo, game, inconsistent}`) |
| `layers[]` | the layer stack after the rules: `id`, `owner`, `folder`, `pack`, `yielded` |
| `rules[]` | the `[conflicts]` rules: `kind` (`pair` / `file` / `atom`), `winner`, `target`, `applied`, `note` |
| `guessed_addons` | addons on a previous game version without a valid delta |
| `files[]` | merge records: `file`, `kind`, `merge`, `alone`, `status`, `note`, `error`, `extra` (only with `--all-files`, see above), `base_sha256` (the sha256 of the base game file the record was planned by; empty — unknown), `sides[]` (`addon`, `layer`, `path`, `ancestor`, `ancestor_note`), `patches[]`, `rules[]`; with `--merge` — `result` (`served`, `text_sha256`, `changed`, `atoms_merged`, `adjacent`, `unresolved`, `rules_applied`, `rules_changed`, `conflicts[]`, `rebase_conflicts[]`, `lines[]` — the line map) |
| `conflicts[]` | file conflicts: `file`, `text`, `layers`, `owners`, `winner`, `resolved_by`, `note`; for a file provided by the merge (`winner: addons_merged`) also `merge_checked: false` (the merge is not checked, for example without the base game text) and `fallback_winner`, `fallback_resolved_by` — whose file is provided and why on a rollback, if the merged text fails the check |
| `approximations`, `warnings` | approximations (see above) and parsing warnings |

## Private files: [private]

The `[private]` section in `addon.ltx` hides addon files from the game's shared file system. This way an addon can bring its own version of a base game texture for **its** model without recoloring the base game's models.

```ini
; addon.ltx
[private]
; One mask per line - as a key without "=" and a value.
; The path is from the root of the addon's gamedata\ (for a provider set - from
; slots\<slot>\gamedata\), "/" and "\" are equal, the case does not matter on Windows
; (on Linux and macOS a mask is compared case-sensitively, as a name on disk).
; "*" - any characters, including "\"; "?" - one character.
; your own version of a base game texture: visible only to this addon's models
textures\item\item_food.dds
textures\my_addon\*                ; all textures in this folder
```

- A private file does not get under the public name: the game and other addons keep seeing the base game file.
- It is visible only under the alias `textures\@<id>\...` or `meshes\@<id>\...` (see below). Only textures and models have aliases, so a private file from `configs\`, `scripts\`, `sounds\` is visible to nobody — do not use `[private]` for such files.
- Private files give no conflicts.
- A line with a value (`mask = x`) is a warning, and the value is dropped. If no mask matched — `~ [addon:<id>] [private]: no file matches the masks`.
- In the log: `* [addon:<id>] N private files (only under @<id>\)`.

## Alias @&lt;id&gt;

For each of its layers the engine additionally mounts the addon's `textures\` and `meshes\` folders under the names `textures\@<id>\` and `meshes\@<id>\`. **All** the addon's textures and models are there — both public and private:

```
my_addon\gamedata\textures\item\item_food.dds
    ->  textures\item\item_food    (if not in [private])
    ->  textures\@my_addon\item\item_food
```

How this is used when a model is loaded. The model's owner is the addon whose layer its `.ogf` came from. For such a model:

- the texture name from the OGF (`item\item_food`) is replaced with `@<id>\item\item_food` if the addon has a file `textures\item\item_food.dds` **and** the public name is currently not provided by this very layer (otherwise there is no point in rewriting). This way the addon's model takes its private texture, and the base game's models take the base texture;
- the same for the skeleton LOD, `.omf` animations (single and by mask: its own names are taken from `@<id>\`, the rest from the base game), and child visuals;
- the `.thm` texture description: if the addon has no `.thm` of its own, the texture `@<id>\T` takes the description of the base game's `T`; `detail_name` and `bump_name` from the description are also translated to `@<id>\...` if the addon has such files. For bump you need the pair `@<id>\<bump>.dds` **and** `@<id>\<bump>#.dds`, otherwise the global one is taken;
- a name in the OGF that already starts with `@` or `$` is not touched: a model can explicitly refer to another addon's resource (`@other_addon\...`). The engine has no check that this addon is installed; the catalog validator requires this addon in `[addon] depends` — otherwise the error `ref_without_depends` (it looks for `@<id>\` in the addon's `.ogf` models, `.thm`, and texts).

The alias is **not** applied to sounds, particles, UI texture descriptions (`textures_descr`), links from ltx, the `world_material_N` / `hud_material_N` materials, and level geometry.

An example is the sample `GlobalWar\addons\tests\test_alias`: the addon's canned food model refers to the base game name `item\item_food`, and the addon's texture with the same name lies in `[private]`. The addon's canned food takes the inverted texture, while the base game's canned food and bread take the regular one. Without `[private]` the same texture would become a public replacement and recolor everything.

The alias is part of a layer, so a provider set's `@<id>\X` hides the shared content's `@<id>\X` of the same addon.

## Console commands

| Command | What it does |
|---|---|
| `addon_conflicts [id]` | the layer stack from bottom to top, the `[conflicts]` rules with their state, and all file conflicts (with `id` — only of this addon) |
| `addon_files <id> [all]` | the files of all mounted layers of the addon from bottom to top (shared content, provider sets, pack): what the layer replaced (`was: <layer \| base>`), private files, aliases; with `all` — all public ones too. The id is case-insensitive |
| `addon_resource <name>` | which layer provides the name **now**: `addon_resource item\item_food`, `addon_resource @test_alias\item\item_food`, `addon_resource dynamics\my_addon\my_model`. It looks as is in `$game_data$`, then for a `.dds` texture (in the loaded level's `$level$` folder, then in `$game_textures$`), then for an `.ogf` model (`$level$`, then `$game_meshes$`) and `.omf` (`$game_meshes$`); a name with an extension is tried as is in each of these folders. It shows all the variants found |
| `addon_file_winner <file> [<id> \| core]` | write or remove a `file:` rule |
| `addon_pair <winner> [<loser>]` | write a `pair:` rule or remove the winner's pair rules |
| `addon_merges [id]` | files that are merged: the state, atom conflicts (marked `patch_stale`), compatibility patches, the side's ancestor if it is not `base` (`ancestor of <id>: delta:v1.3.0`), transfer conflicts (`rebase conflict <atom> addon: <id> (<reason>), winner: <id \| core> (rebase \| player)`); with `id` — only files that this addon replaces |
| `addon_merge_show <file>` | merging of one file: the sides, their layers and ancestors (`side 1: <id> (layer ..., ancestor delta:v1.3.0)`), atoms, transfer conflicts, conflicts (with the atom's line in the base game), patches, `atom:` rules, the line map of the merged file (`lines 14-18: test_merge_d`), the merged file path and the cache key |
| `addon_merge_rebuild` | erase the merge cache and assemble the content again (in the menu — on the next frame) |
| `addon_atom_winner <file>\|<atom> [<id> \| core \| -]` | write an `atom:` rule or remove it (`-`); without arguments — a hint and the list of rules |
| `addons_report` | rewrite `appdata\logs\addons_report.json` now |
| `dltx_conflicts [all]` | ltx / xml / string patch conflicts, see "[Patches](../patches/#patch-conflicts)" |

`addon_files` shows each addon layer separately, with the heading `- FS: layer N '<layer>' (addon '<id>'): ...`. Nothing is mounted — `- [addon:<id>] no content mounted (...)`: the addon has no mounted layer (no `gamedata\`, the addon is not `active`, a provider set and a pack are mounted only while active). The phrase in parentheses about the "first frame of the main menu" is outdated: content is mounted at launch (see "[When content is overlaid](#when-content-is-overlaid)").

## The addons_report.json report

`appdata\logs\addons_report.json` is the state of addons, layers, and conflicts of the last launch. It is handy for the launcher and for analyzing player complaints. UTF-8, written whole through a temporary file `addons_report.json.<pid>.tmp` (each game instance has its own).

When it is written (the `when` field):

| `when` | When |
|---|---|
| `init` | on slot initialization, before mounting |
| `startup` | after the first layer assembly at launch (before the menu is created) and once more on the first frame of the main menu; when starting straight into a level — before the level. If there is nothing to mount (no shared addon content, pack, or selected providers), there is no assembly and no `startup` report either: `init` stays |
| `content` | after a set change in the main menu (a slot provider, a pack, a `[conflicts]` rule) |
| `level` | once per level, when loading a level or save has finished (after precache): configs that the level read also get into `patch_conflicts` |
| `exit` | on exiting the game: the last state of the launch, with the patches of all configs read |
| `console` | by the `addons_report` command |

In the log: `* [addons] report (<when>): N addon(s), M file conflict(s), K patch conflict(s) [<path>]`.

```js
{
  "format": 1,                       // file format version
  "written": 1762300000,             // write time, Unix seconds
  // init | startup | content | level | exit | console
  "when": "startup",
  // The [conflicts] rules the stack was built by (rules, file_conflicts,
  // merges) are appdata\addons.ltx as of this time
  // (Unix seconds). The file is read at startup; the game's own write of a rule
  // shifts the time, a launcher edit during the game does not: the launcher compares
  // the file time with it. 0 - the stack was not built in this launch
  "content_built": 1762300000,
  "plugin_api": "0.1.0",
  "addons": [ {                      // all addons found
    "id": "test_conflict_a", "version": "0.1.0", "type": "content",
    // discovered | active | failed | skipped | disabled
    "state": "active",
    // none | loaded | unavailable | crashed | inactive
    "plugin": "", "plugin_state": "none",
    "reason": "",                    // why failed / disabled
    "dir": "...\\test_conflict_a\\",
    "load_after": ["test_conflict_b"],
    // [addon] patches: which addons this compatibility patch is for
    "patches": [],
    // [addon] game_version: the tag of the game the replacements were made on;
    // "" - not set
    "game_version": "",
    // [addon] conflicts: addons of this launch that the addon
    // conflicts with (in both directions); declared_by - self | other | both.
    // The engine loads both, the launcher decides
    "conflicts": [ { "id": "x", "version": "1.0.0", "state": "active",
                     "active": true, "declared_by": "self", "rule": "..." } ],
    // all mounted layers of the addon: shared content, sets, pack
    "layers": ["addon:test_conflict_a"]
  } ],
  "slots": [ {
    // owner: core - a base game slot, otherwise the id of the addon that declared the slot
    "id": "world.weather", "owner": "core",
    // next - the provider of the next launch
    "active": "core", "next": "test_weather",
    "save_bound": true, "restart": false,
    "providers": ["core", "test_weather"]
  } ],
  "stack": [ {                       // layers from bottom to top
    "layer": "addon:test_conflict_a", "owner": "test_conflict_a",
    // files given up by file: rules
    "yielded": ["configs\\test_conflict\\probe_choice.ltx"]
  } ],
  "rules": [ {                       // [conflicts] rules
    "kind": "file", "winner": "test_conflict_b",
    "file": "configs\\test_conflict\\probe_choice.ltx",
    "applied": true, "note": "1 layer(s) over it give the file up"
  // for kind = "pair" there is "loser" instead of file; for kind = "atom" - also "atom"
  } ],
  "file_conflicts": [ {
    "file": "configs\\test_conflict\\probe.ltx",
    // the id of the winning addon; "base" / "none" - the file is given by the base game / there is no file;
    // "merged" - the file is merged (winner_layer "addons_merged", resolved_by "merge")
    "winner": "test_conflict_a",
    "winner_layer": "addon:test_conflict_a",
    // layers - layers with the file from bottom to top, addons[i] - the owner of layers[i]:
    // an addon repeats if the file is in two of its layers (shared content
    // and a provider set)
    "addons": ["test_conflict_b", "test_conflict_a"],
    "layers": ["addon:test_conflict_b", "addon:test_conflict_a"],
    // player | slot | pack | pair | load_after | order | merge
    "resolved_by": "load_after",
    "note": ""
  } ],
  // patch conflicts since the last layer change (as in dltx_conflicts)
  "patch_conflicts": [ {
    "kind": "ltx",                   // ltx | xml | string | texture
    "file": "system.ltx", "atom": "[wpn_ak74_n] cost",
    // in order of application, "base" - the base game
    "addons": ["dltx_test_a", "dltx_test_b"],
    "winner": "dltx_test_b"          // the last applied
  } ],
  // files that several addons replaced, and their merge (below)
  "merges": [ ... ],
  "merge_summary": { ... }           // the merge summary (below)
}
```

Merging replacements of one file (see "[Merging replacements of one file](#merging-replacements-of-one-file)") — the keys `merges` and `merge_summary`; the file format is the same (`1`), the old keys did not change:

```js
"merges": [ {
  "file": "scripts\\ranks.script",
  "kind": "lua",                     // ltx | xml | lua
  // merged | merged_lines | single | unchanged | fallback | skipped
  "status": "merged",
  // skipped: file_rule | pack | no_base | patch_file | read_error |
  // one_addon; fallback: what failed (compile, parse, write_error,
  // layer_not_mounted, merge_error); merged: check_failed - the merged text
  // failed the check, but so did the upper addon's file, the merged one is served
  "note": "",
  // the sides from bottom to top (the upper one is the winner by order) and the layer of each
  // side
  "addons": ["test_merge_a", "test_merge_b", "test_merge_c", "test_merge_d"],
  "layers": ["addon:test_merge_a", "addon:test_merge_b",
             "addon:test_merge_c", "addon:test_merge_d"],
  // the sides whose text differs from the base game
  "changed": ["test_merge_a", "test_merge_b", "test_merge_c", "test_merge_d"],
  // true - the result is taken from the cache of the previous assembly
  "cached": false,
  // true - the name is provided by the addons_merged layer (merged, merged_lines, and also
  // single / unchanged after a delta transfer or an atom: rule);
  // false - the file is provided by an addon or base game layer
  "served": true,
  // the ancestor of each side: "base" - the current base game; "delta:<tag>" - the side
  // is transferred to the current base game by a delta;
  // "stale_delta" - there is a delta, but it is not applied (the file was edited after
  // publishing, another parser version, the delta is not read or does not
  // agree);
  // "current_base_guessed" - there is no delta, game_version is older than the game version
  // (see "An addon on a previous game version")
  "ancestors": { "test_merge_a": "base", "test_merge_b": "base",
                 "test_merge_c": "base", "test_merge_d": "base" },
  "atoms_merged": 4,                 // how many atoms are merged
  // neighboring edits of one atom
  "adjacent": 1, "adjacent_atoms": ["ranks.get_rank_interval"],
  // atoms that some addon reordered (the base game's order is kept)
  "reordered": [],
  "conflicts": [ {
    "atom": "ranks.parse_ranks",
    // changed the atom differently, from bottom to top
    "addons": ["test_merge_a", "test_merge_d"],
    "winner": "test_merge_d",
    // player | patch | order | pair | load_after | slot
    "resolved_by": "order",
    "lost": ["test_merge_a"],        // whose edit of the atom did not get into the result
    // the atom's line in the base game file; 0 - the atom is not in the base game
    "base_line": 16,
    // true - a stale compatibility patch resolved it: the conflict is unresolved
    "patch_stale": false
  } ],
  // Compatibility patches whose addons replace this file. Empty here:
  // test_merge_patch is not installed. With it the element would be like this, and the conflict
  // above would have "winner": "test_merge_patch", "resolved_by": "patch":
  //   { "id": "test_merge_patch",
  //     "for": ["test_merge_a", "test_merge_d"],
  //         - its [addon] patches
  //     "status": "applied",
  //         - applied | stale | skipped
  //     "note": "",
  //         - skipped: not_a_side: <id> does not replace the file,
  //           read_error: ...
  //     "stale_targets": [],
  //         - stale: whose files did not match merge\targets.ltx
  //     "resolved": 1 }
  //         - how many conflicts it resolved
  "patches": [],
  // atoms that the player's atom: rules resolved
  "rules_applied": [],
  // Delta transfer conflicts (empty here: test_merge_* have no deltas).
  // An element:
  //   { "atom": "sim_squad.get_spawn_section_name", "addon": "my_squads",
  //     "reason": "both_changed",
  //         - both_changed | base_deleted | both_added | rebase_failed
  //     "winner": "my_squads",
  //         - whose atom is in the file: the addon id, "core" - the base game (the addon's edit
  //           has no place or the atom: = core rule)
  //     "resolved_by": "rebase",
  //         - rebase - the transfer rule (unresolved); player - the atom: rule
  //     "note": "..." }
  //         - an explanation (for rebase_failed - why the delta was not transferred,
  //           for an atom without an anchor - where it was placed); empty is not written
  "rebase_conflicts": [],
  // unresolved conflicts of this file: atom conflicts resolved by order
  // or a stale patch, and transfer conflicts with resolved_by = rebase
  "unresolved": 1,
  "error": ""                        // fallback: why
} ],
"merge_summary": {
  "files": 5,                        // merge records (all states)
  "merged": 4,                       // files provided by the addons_merged layer
  "fallback": 1,
  // the sum of unresolved of the files that addons_merged provides (served), plus 1
  // for each rollback (fallback); files that are not provided merged are not
  // counted
  "unresolved": 5,
  "patch_stale": 0,                  // stale compatibility patches
  // sides transferred by a delta (ancestors "delta:<tag>")
  "rebased": 0,
  "stale_delta": 0,                  // sides whose delta is not applied
  // sides without a delta made on a previous game version
  // (current_base_guessed)
  "guessed": 0,
  // addons on a previous game version without a valid delta (their files of one
  // addon are not read)
  "guessed_addons": 0,
  // the engine's parser version: the launcher puts a delta of this version
  "algo": "gw-merge/2",
  // the game tag from configs\gw_release.ltx; "" - unknown
  "game": "",
  "strict": false                    // launched with -addon_strict
}
```
