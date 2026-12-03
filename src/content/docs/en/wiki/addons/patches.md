---
title: "Addons: config, XML, and string patches"
description: "Replacing a whole file (see \"File replacement and conflicts\") moves the entire file into the addon: the base game's edits in this file are lost after a game update, and two addons that replaced one file…"
sidebar:
  label: "Config, XML, and string patches"
  order: 10
importedUpdated: 2026-11-20
---

## Why patches

Replacing a whole file (see "[File replacement and conflicts](../files/)") moves the entire file into the addon: the base game's edits in this file are lost after a game update, and two addons that replaced one file work together only through merging (`.ltx`, `.xml`, `.script`, see "[Merging replacements of one file](../files/#merging-replacements-of-one-file)"), and only while their edits do not overlap. A patch contains only the changes: section keys, XML nodes, strings. Patches from different addons to one file are all applied, in addon order.

## Patch file name and location

```
<target folder>\mod_<target name>_<anything>.<target extension>
```

- The patch lies in the same folder as the target file (in the addon's own `gamedata\`, at the same path). Subfolders are not scanned.
- `<target name>` is the file name without the extension; the patch and the target have the same extension: `configs\mod_system_my_addon.ltx` patches `configs\system.ltx`, `configs\ui\mod_ui_mm_main_my_addon.xml` patches `configs\ui\ui_mm_main.xml`.
- After the target name, `_` and at least one more character are required: `mod_system.ltx` and `mod_system_.ltx` are not patches but regular files.
- If several targets match the name, the longest one is taken: `mod_inventory_new_16_x.xml` patches `inventory_new_16.xml`, not `inventory_new.xml`.
- If there is no target file in this folder, a `mod_*` file is a regular file, not a patch.
- The `mod_` prefix is case-insensitive; on Windows the rest of the name is case-insensitive too.
- Works only for files under `configs\` (`$game_config$`).
- The target can be a base game file or a file of another addon. If an addon replaced the target entirely, patches are applied to its version.
- If several addons replaced the target entirely and it is merged (see "[Merging replacements of one file](../files/#merging-replacements-of-one-file)"), patches are applied to the **merged** file. The owner of the merged file's content is the `addons_merged` layer, not an addon: that is what it is called in string conflicts and in `dltx_conflicts` (for example, a string of a merged string table that another addon also provided is a conflict with `addons_merged`).
- The `mod_*` files themselves are not merged: patches with the same name from several addons are all applied (see below).

Order of application: by layers from bottom to top (the base game, then addons in addon order, provider sets, the pack), and inside one layer — by the full path of the patch file (in lower case on Windows). For patches of one file this is the same as the order of names. For DLTX the patches of a tree lie in different folders (patches of the root and of its `#include`s), and inside a layer they go in path alphabetical order: `configs\items\mod_...` before `configs\mod_system_...`, and that before `configs\weapons\mod_...`. The one applied later wins.

**Include the addon id in the patch name** (`mod_system_<id>.ltx`): then the log and the conflicts show right away whose patch it is. Patches with the same name from several addons also work: all are applied, in layer order, and the log gets `* [patches] <patch> is given by several addons (<a>, <b>, ...): each one is applied, in this order`. They do not count as a file conflict and are not included in `covers N`; their overlaps are regular patch conflicts (`dltx_conflicts`). There remain two cases of replacement:

- an addon put a patch with the name of a base game patch — the base game patch is not applied: `~ [addon:<id>] <patch> replaces the patch of the base of the same name - that one is not applied`;
- one addon has a patch with the same name in two of its layers (shared content and a provider set) — the upper one is applied: `~ [addon:<id>] <patch> of its layer '<layer>' is covered by the file of the same name of its upper layer - not applied`.

## DLTX: ltx patches

DLTX applies to configs that the game opens read-only: the `system.ltx` tree, the `game.ltx` tree, script `ini_file(...)`. A patch applies to the whole root tree — to the root itself and to any file connected through `#include`. For example, `configs\weapons\mod_w_ak74_my_addon.ltx` patches `w_ak74.ltx`, and through it `system.ltx`, if it includes this file.

It does not apply to writable ini files (`user.ltx`, `openxray.ltx`), to in-memory ini files, or to files outside `configs\`.

Patches never get into a file that the game writes. A script first opens such a config for reading (with patches) and then makes it writable — for example, `ini_file_ex(<name>, true)` for `axr_options.ltx`, `*_custom.ltx`, and addon options. At that moment the engine rereads the file without its `mod_*.ltx`: the script sees and saves only the content of the file itself. The log gets `~ [dltx] <file>: opened for writing - read again without its mod_*.ltx patches (they are never saved into the file)`. But if a script saves a copy that was opened read-only (`save_as` without `set_readonly(false)`), the patches will be written to the file, and the engine warns: `~ [dltx] <file>: saved with its mod_*.ltx patches applied - open the file for writing (set_readonly(false)) to save it without them`. Regular read-only `ini_file(...)` still sees the patches.

Reading order: first the whole root tree as usual, then each patch in order, then section inheritance and list operations.

### Syntax

```ini
; configs\mod_system_my_addon.ltx - a patch of the system.ltx tree

; A new section - as in a regular ltx, parents are allowed
[my_addon_rifle]:wpn_ak74
inv_name       = st_my_addon_rifle      ; keys of this section
cost           = 25000

; "!" before [ - an edit of an existing section
; (keys that are not in the patch stay as they were)
![wpn_ak74]
hit_power      = 0.5                     ; set or replace a key
; delete a key of this section (one inherited from a parent stays)
!fire_distance
; append items to the end of a comma-separated list (no key - it is created)
>ammo_class    = ammo_9x39_ap, ammo_x
; remove items from a list (all occurrences; no key - nothing happens)
<ammo_class    = ammo_5.45x39_fmj

; Changing parents: after ":" comma-separated - "!name" removes a parent,
; "name" adds it to the end (the last parent wins)
![wpn_ak74]:!old_parent,new_parent

; "!!" before [ - delete the whole section; the lines after it
; up to the next section are ignored (with a warning)
!![some_unused_section]
```

Rules:

- section and parent names are case-insensitive, key names are case-sensitive;
- one patch can have several blocks for one section — they are applied in turn;
- `[new]` for a section that already exists is a warning, and the section is **replaced** entirely (keys and parents). To edit, write `![sec]`;
- `![sec]` for a nonexistent section is a warning, and the block is skipped; `!![sec]` for a nonexistent one is a warning;
- changing parents works only in `![sec]:...`; in the header of a new section `!name` is simply dropped;
- lists: the separator is a comma, items are trimmed of spaces, and the result is joined with `,` without spaces; `>` does not remove duplicates;
- `>key` / `<key` are applied **after** inheritance and regular keys: `>key` appends to an inherited value too;
- `key =` or `!key` cancels only the **same patch's own** earlier `>` / `<` of this key. Other patches' `>` / `<` are applied to the new value in any addon order: one addon's "set" does not cancel another addon's "append";
- an inheritance cycle through patches is `! [dltx] ...: [sec] inherits itself (through the patches) - the cycle is cut`; a parent that a patch deleted is a warning, and the parent is skipped. A missing parent named by the base game is, as without patches, the error `Can't find section`;
- `#include` in a patch works: the included file is also read as a patch of this addon;
- `![...]` and `!![...]` in a regular file (not a patch) is a warning, and the section is skipped;
- keys before the first section header in a patch are lost without a warning.

While there is not a single `mod_*.ltx` under `configs\`, configs are read the old way. If there is at least one, all roots are read in DLTX mode: section inheritance is computed after reading all files, and a parent can be declared later than its descendant. On a clean base game such a forward reference is the error `Can't find section`, so in DLTX mode it gives a warning (once):

```
~ [dltx] <root>: [<sec>] inherits [<parent>] that is declared after it (later in the tree or by a patch) - this loads in the DLTX mode only: without mod_*.ltx under configs\ it is "Can't find section"
```

The `-dltx_force` launch key turns DLTX mode on without a single `mod_*.ltx` (`* [dltx] -dltx_force: every read only root ltx is read in the DLTX mode ...`): this lets you check that the base game is read in DLTX mode the same way as without it, and find forward references in it.

### DLTX log lines

| Line | What it means |
|---|---|
| `* [addon:<id>] <patch> patches <root>` | the patch is applied |
| `! [addon:<id>] <patch>: the patch file cannot be opened` | the file cannot be read |
| `~ [addon:<id>] <patch>: [<sec>] of <root> exists already (...) and is declared again without '!' - replaced by the new one` | a new section with the name of an existing one: it replaced it |
| `~ [addon:<id>] <patch>: ![<sec>] - <root> has no such section, skipped` | an edit of a nonexistent section |
| `~ [addon:<id>] <patch>: !![<sec>] - <root> has no such section, nothing to delete` | deleting a nonexistent section |
| `~ [addon:<id>] <patch>: !![<sec>] - the keys after it are ignored` | keys after a section deletion |
| `~ [dltx] <file>: '<header>' - a patch section in a file that is not a patch (mod_<file>_*.ltx), skipped` | `![...]` outside a patch. `<file>` is the full path of the file where the header stands (the root or its `#include`), `<header>` is the whole header line, for example `![wpn_ak74]:old_parent` |
| `~ [dltx] <file>: opened for writing - read again without its mod_*.ltx patches (they are never saved into the file)` | a patched config became writable: it is reread without patches (see above) |
| `~ [dltx] <file>: saved with its mod_*.ltx patches applied - open the file for writing (set_readonly(false)) to save it without them` | a script saved a read-only copy: the patches got into the file |
| `~ [patches] [<id>] gamedata\configs\<path>: no file of this folder is its target (mod_<target>_<name>.ltx patches <target>.ltx next to it), it is not applied as a patch - check the name and the folder` | an addon's `mod_*` file found no target in its folder and is not applied as a patch (a typo in the name or the wrong folder). Written when the game reads files of this folder with the same extension; for `.xml` — the same with `.xml`. There is no such line for the base game's `mod_*` |
| `~ [addon:B] system.ltx: [sec] key is changed by addon 'A' too - 'B' wins (the order of the addons), console dltx_conflicts` | a conflict: two addons change one key |

Warnings about patches (except the two lines about writing, which are written on every open or save) are written once per layer set: scripts open one root many times, but the line is printed only on the first read. After the layers change (content assembly in the menu, a slot or pack change) the counter is reset, and the lines appear again on the next read.

## XMLOverride: XML patches

An XML patch is a file with the same root and tag path as the target; the `override` attribute of a node says what to do with it. It applies to all XML that the game reads from `configs\` through its own loader: UI (`configs\ui\`), `gameplay\`, string tables `text\<language>\`, `ui\textures_descr\`. A patch acts on a file read after the addons are mounted. Characters, dialogs, info portions, and the encyclopedia are reread on every content assembly, so their patches work too; for what is not reread, see "[Limits](../troubleshooting/#what-is-not-picked-up-or-needs-a-restart)".

```xml
<!-- configs\ui\mod_ui_mm_main_my_addon.xml -->
<!-- a patch of configs\ui\ui_mm_main.xml (4:3) -->
<w>                                          <!-- root as in the target -->
	<!-- a node without override - only a path: descend into the first such node of the target -->
	<menu_main>
		<!-- replace the whole node -->
		<btn name="btn_quit" caption="st_my_addon_quit"
			override="replace"/>
		<!-- append to the end of the parent -->
		<btn name="btn_my_addon" caption="st_my_addon_btn" override="add"/>
		<!-- delete a node -->
		<btn name="btn_load" override="remove"/>
	</menu_main>
</w>
```

How the target node is found: on each level — the **first** child element with the same tag and the same value of the `id` attribute; if the patch node has no `id` — by the `name` attribute; if it has neither — the first element with that tag. The comparison is case-sensitive.

| `override` | What it does |
|---|---|
| no attribute | navigation only: descend into the found node. The other attributes and the text of such a patch node are not applied |
| `add` | the patch node with its whole subtree is appended to the end of the found parent. If the parent already has a node with the same tag and `id` / `name`, `add` works as `replace` (with a warning). Not supported at the very top level of the document |
| `replace` | the found node is replaced by the patch node entirely, in the same place (all attributes and children come from the patch) |
| `remove` | the found node is deleted; not supported at the top level |
| `modify` | the found node stays in place with its children: the attributes of the patch node (except `override`, `override_remove`, and the `id` / `name` the node was found by) are set on it, the attributes from the list `override_remove="a, b"` are deleted from it, the text of the patch node (if any) replaces its text, and the children of the patch node are applied to it as for a node without `override` (inside you can write `add`, `replace`, `remove`, `modify` again) |

Inside a node with `add` or `replace`, nested `override` attributes are not processed — the subtree is carried over as is. To change one attribute without replacing the node, use `modify`:

```xml
<!-- configs\ui\mod_ui_mm_main_my_addon.xml: only the caption of the "Settings" button and the height of the menu buttons -->
<w>
	<!-- for menu_main only btn_height changes, the other attributes and all buttons stay -->
	<menu_main btn_height="40" override="modify">
		<!-- found by name; caption is new, the other button attributes come from the base game -->
		<btn name="btn_options" caption="st_my_addon_options" override="modify"/>
		<!-- remove the hint attribute from the button (if it is not there - nothing happens) -->
		<btn name="btn_quit" override="modify" override_remove="hint"/>
	</menu_main>
</w>
```

With `modify`, each attribute and the text is a separate conflict atom (`w/menu_main/btn[name=btn_options]/@caption`, `.../text()`): two addons that change **different** attributes of one node do not conflict, and both edits are applied; the same attribute is a conflict, and the lower addon wins. `modify` of a node that does not exist is the warning `override="modify": no node`.

**The top level of the document** is its root element (`<w>`, `<string_table>`, `<header>`). All readers take the first element of the document, so nobody will read a second root (`add`), and a document without a root (`remove`) will not load — these two modes at the top level are rejected with a warning. `replace` and `modify` of the root work; nodes **under** the root (`<w><my_node override="add"/></w>`) accept all modes.

**16:9 variants.** Many windows have a separate `*_16.xml` file; a `ui_mm_main.xml` patch does not apply to it. Put two patches: `mod_ui_mm_main_<id>.xml` and `mod_ui_mm_main_16_<id>.xml` (this is how it is done in the `dltx_test_a` sample).

`add` of a node with an `id` / `name` that the target already has does not create a second node: the target node is replaced, as with `replace`, and counts as the same atom for conflicts. The log gets `~ [addon:<id>] <patch>: override="add" of a node that exists already - replaced by this one (as override="replace"): <node path> (<target>)`. For replacement, write `replace` explicitly.

Log lines: `* [addon:<id>] <patch> patches <target>`; `! [addon:<id>] <patch>: <error> (row N), the patch is skipped` — an XML parsing error; warnings `~ [addon:<id>] <patch>: <what> <node path> (<target>)`, where `<what>` is `no node`, `override="replace": no node`, `override="remove": no node`, `override="modify": no node`, `override_remove: the attribute the node is matched by stays:`, `override="add" at the top of the document is not supported:`, `override="remove" at the top of the document is not supported:`, `override must be add, replace, remove or modify:`. A node path looks like `w/menu_main/btn[name=btn_quit]`.

## String tables

Addon strings are regular string table files in the addon's `gamedata\configs\text\<language>\` (`rus`, `eng`), UTF-8:

```xml
<?xml version="1.0" encoding="utf-8"?>
<!-- gamedata\configs\text\rus\st_my_addon.xml - any file name,
     except mod_<name of a neighboring file>_*.xml (that would be a patch) -->
<string_table>
	<!-- it is better to start the id with the addon id: then it will not clash with someone else's -->
	<string id="st_my_addon_rifle">
		<text>Винтовка аддона</text>
	</string>
</string_table>
```

- All `text\<language>\*.xml` files are read, **including subfolders** (`text\rus\my_addon\*.xml`).
- Order: by layers (the base game, then addons in order), inside a layer — by file path. With the same id the **later** file wins.
- An addon that overrode a base game string — `* [addon:<id>] replaces N strings of the base (<language>)`; a string given by two addons — the conflict `~ [addon:<id>] string id [<id>] (...) is given by addon '<other>' too - '<winner>' wins ...`.
- **Fallback to another language.** A string that is missing in the current language is taken by the game from the languages of the `fallback_language` key of the `[string_table]` section (`configs\localization.ltx`, in the game — `eng, rus`): from the first one in the list that has it; the current language is skipped. An addon with only Russian strings in an English game will show Russian text, not the id; with English ones in a Russian game — English. The log gets `* StringTable: N string ids missing in 'rus' are taken from the fallback language 'eng'`. The fallback is a safety net, not a replacement for translation: put strings in all languages. Without the key there is no fallback.
- **A new language.** A `gamedata\configs\text\<language>\` folder in an addon (for example, `ukr`) adds the language to the "Language" list in the settings after the content assembly (at launch, before the main menu). The player's choice (`g_language ukr` in `user.ltx`) survives a restart: at startup, while addons are not mounted yet, the engine remembers it (`~ g_language: language 'ukr' is not installed now ...`) and switches as soon as an addon provides the folder (`* StringTable: language 'ukr' asked for earlier is installed now, switched to it`). If the addon is turned off — the language from `localization.ltx`. Fonts: `font_prefix` is taken only for the language from `localization.ltx` and for the known ones (`fra`, `ger`, `ita`, `spa` — `_west`; `pol`, `cze` — `_cent`); a new language gets the default fonts (UTF-8 text is drawn by code points). Strings missing in the new language come from `fallback_language`.
- A patch of a string file (`text\rus\mod_ui_st_mm_<id>.xml` next to `ui_st_mm.xml`) works too. A `<string id>` directly under `<string_table>` without `override` or with `add` is put into the target: strings with a new id are added, with an existing one — replaced; `replace` replaces an existing one. The log gets `* [addon:<id>] <patch>: N string ids added to <target>, M replaced (a patch of a string table)`. A string from a patch counts as a string of the addon that owns the patch and of its layer, so `replaces N strings of the base` and string conflicts are counted for it the same way as for the addon's own table. For a new string, your own file is usually enough.

UI texture descriptions `ui\textures_descr\` are read by the same rules (all layers, subfolders, the later one wins). Like `color_defs`, the engine reads them again on every content assembly, after the addons are mounted (game launch, a slot or pack change): the texture descriptions of an addon and a pack work without `ui_restart`. A `mod_<name>_*.xml` file there is an XMLOverride patch of the file `<name>.xml`, not a separate description file.

## Patch conflicts

A conflict is when two addons change the same "atom" (the base game does not count):

| Kind | Atom |
|---|---|
| `ltx` | a section key `[sec] key`, a whole section (`[sec]` as a new section, or `!!`), parents `[sec]:parents`. List items (`>` / `<`) do not count as atoms |
| `xml` | a node (a path like `w/menu_main/btn[name=btn_quit]`) |
| `string` | a string id |
| `texture` | a UI texture description id |

The one applied last wins — the addon lower in addon order. There are no player rules for individual patch atoms (the `atom:` rule applies only to merging file replacements, see "[Merging replacements of one file](../files/#merging-replacements-of-one-file)"): change the addon order (the `pair:` rule changes the layer order, and with it the patch order) or the author sets `load_after`. The player's `file:` rule on a patch file name (see "[Player rules](../files/#player-rules-conflicts)") acts on the whole file: addons above the winner give up this patch, and the winner's patch and the patches below it are applied; with `= core` — only the base game's patch. Such a rule is visible in `file_conflicts` of the report.

Only files that the game really read after the last layer change are counted. Overlapping edits of different atoms (`!![sec]` of one addon and `![sec] key` of another; `replace` of a parent and an edit of its descendant) do not count as a conflict — the result depends on the order.

Console:

```
dltx_conflicts          - conflicts only
dltx_conflicts all      - all patched atoms

~ conflict ltx     system.ltx [wpn_ak74_n] cost | dltx_test_a, dltx_test_b | winner: dltx_test_b
- dltx_conflicts: N atoms patched, M conflicts (dltx_conflicts all - every patched atom)
```

The same data is in `patch_conflicts` of the `addons_report.json` file (see "[Report](../files/#the-addons_reportjson-report)").

## Compatibility patches: [addon] patches

When two addons replace one `.ltx`, `.xml`, or `.script` file entirely, the engine merges their edits by atoms (see "[Merging replacements of one file](../files/#merging-replacements-of-one-file)"). If both changed **one** atom differently, the atom goes to the upper one in order, and the conflict stays unresolved: a warning in the menu, and with `-addon_strict` the level does not start.

A compatibility patch is a separate small addon that resolves such conflicts for a specific pair (or several) of addons: it holds its own version of the conflicting atoms, merged by hand. The author of any of the addons or a third person can make it; the addons themselves do not need to be changed.

### Manifest and layout

```ini
; addon.ltx of a compatibility patch
[addon]
id      = test_merge_patch
version = 0.1.0
type    = content
; Which addons this patch is for. The patch works only while ALL
; of the listed ones are active, and it loads after them.
patches = test_merge_a, test_merge_d
```

```
test_merge_patch\
  addon.ltx
  merge\                              - the folder is NOT mounted: only the
                                        merge reads it
    targets.ltx                       - fingerprints of the addon files the
                                        fragment was written for (optional)
    gamedata\
      scripts\ranks.script            - a FRAGMENT of scripts\ranks.script:
                                        only the needed atoms
  gamedata\                           - optional: regular patch content
                                        (own files, DLTX / XMLOverride)
```

The `patches` field (for details, see "[Manifest: patches](../../plugins/manifest/#compatibility-patch-patches)"):

- if at least one addon from the list is missing or disabled, the patch is in the `skipped` state with the reason `patches: <id> is not active`. This is not an error: it is visible in `addon_list` and `addons_report.json`;
- the patch loads after all the addons from the list — a hard order, like `depends`;
- old addons are not affected by the field: without it an addon loads as before.

You cannot put a fragment in the patch's `gamedata\`: there it would become a regular replacement and cover the whole file. So fragments lie in `merge\gamedata\<base game file path>`.

### Fragments

A fragment is written in the same syntax as the target file but contains **only the needed atoms**:

| File | What is in the fragment |
|---|---|
| `.script` | whole functions; comments above a function belong to it and travel with it |
| `.ltx` | sections with only the needed keys |
| `.xml` | nodes at the same paths as in the target file, with the same keys (`id`) |

An atom that is not in the fragment means "I do not touch it", not "delete".

```lua
-- test_merge_patch\merge\gamedata\scripts\ranks.script -
-- a fragment of scripts\ranks.script.
-- Only the parse_ranks function: test_merge_a and test_merge_d changed it
-- differently (an atom conflict of ranks.parse_ranks).
-- The other functions of the file are not in the fragment - the addons'
-- edits are still merged for them.

-- parses the given rank string into the given table.
-- returns the name of the maximum rank
-- (a comment above a function is part of the atom: it goes into the merged file
-- together with the function)
function parse_ranks(s, tbl)
  -- a version merged by hand: here the patch author combines the edits of both addons
  if s == "test_merge_conflict" then return "test_merge_patch" end
  s = "0," .. s .. ",10000"

  local t = parse_names(s)
  local i = 2

  while i < #t do
    tbl[t[i]] = {tonumber(t[i - 1]), tonumber(t[i + 1])}
    i = i + 2
  end

  return t[i - 2]
end
```

```ini
; merge\gamedata\configs\ai_tweaks\xr_help_wounded.ltx - an ltx fragment
; (an example: in test_merge_patch there is only a Lua fragment).
; The section and only the conflicting key with the value the patch author chose.
; The other keys of [settings] are not written here: their absence means
; "I do not touch", not "delete".
[settings]
always_help_distance = 700
```

```xml
<?xml version="1.0" encoding="utf-8" ?>
<!-- merge\gamedata\configs\text\rus\ui_st_loadscreen.xml -
     an xml fragment (an example): only the ls_header string -->
<string_table>
	<!-- the node is found by path and the id key,
	     as the atom string_table/string[id=ls_header] -->
	<string id="ls_header">
		<!-- atom ...string[id=ls_header]/text#text - the text from the fragment -->
		<text>Подсказки Сталкера (патч)</text>
	</string>
</string_table>
```

How a fragment takes part in the merge:

- a fragment is one more side of the merge, on top of the addons. An addon with a delta is first transferred to the current base game (see "[An addon on a previous game version](../files/#an-addon-on-a-previous-game-version-delta)"), and the fragment is merged with the already transferred side. A fragment does not remove a transfer conflict;
- a fragment takes part only if **all** addons from `patches` replace this file. Otherwise the patch for this file is `skipped` with the `note` `not_a_side: <id> does not replace the file`; a patch without a fragment of this file does not appear in the file's record;
- a fragment atom resolves a conflict if the patch is made for all addons of this conflict: `resolved_by: patch`, the winner is the patch id. Such a conflict does not count as unresolved;
- a fragment atom that nobody else changed is simply taken from the fragment;
- the player's `atom:` rule is stronger than a patch.

In the log:

```
* [merge] conflict scripts\ranks.script ranks.parse_ranks addons: test_merge_a, test_merge_d, test_merge_patch winner: test_merge_patch (patch)
* [merge] scripts\ranks.script: the compatibility patch test_merge_patch (for test_merge_a, test_merge_d) decides 1 conflict(s)
~ [merge] <file>: the compatibility patch <id> (for ...) is not used: <note>
```

### Fingerprints: merge\targets.ltx and patch_stale

A fragment is written for specific versions of the addon files. When an addon is updated, a function merged by hand may become outdated. So that the engine notices this, the patch puts fingerprints in `merge\targets.ltx`:

```ini
; merge\targets.ltx - which addon files the fragments were written for.
; The section is the file path, as in the fragment merge\gamedata\<path>.
[scripts\ranks.script]
; <addon id> = sha256 of the raw bytes of this addon's file
; (like sha256sum or certutil -hashfile <file> SHA256);
; the hex case does not matter. A ready section is printed by gw_merge targets (below).
test_merge_a = 79c0c680664601cd20ec45e4fddb3a7b9d116eeb1a08c4d2c0cadeb6c5f83475
test_merge_d = c1b6d2efabf4c9a4da5ccd74ff42e176c10d76fed66b62760af3d3b4e6844f6e
```

- The file of the installed addon version did not match the fingerprint — `patch_stale`. The patch is still applied, but the conflicts it resolved count as **unresolved**: the `patch_stale` flag on the conflict, the `merge_summary.patch_stale` counter, and with `-addon_strict` the level does not start. In the log:

  ```
  ~ [merge] <file>: patch_stale: the compatibility patch <id> is made for other versions of the file of <a> (merge\targets.ltx): the N conflict(s) it decides count as unresolved
  ```

- There is no `targets.ltx` or it has no section for the file — versions are not checked (`note`: `merge\targets.ltx has no [<file>]: the versions are not checked`).
- The section has no key for some addon — that addon is not checked.

### How to make a patch: gw_merge

`gw_merge` is a console utility from `xray-16\src\utils\gw_merge` on the same merge library as the engine: its result matches the game. Exit code: `0` — done, `1` — there are unresolved conflicts or the check failed, `2` — an argument or file error.

1. **A draft of the conflicting atoms.** Merge the addon copies with the base game file and print only the conflicting atoms (with the text of the winner by order):

   ```
   rem --base - the base game file; --side <id>=<file> - a copy of each addon,
   rem from bottom to top in order;
   rem --name - the file path in gamedata (atom labels are built from it,
   rem for example ranks.parse_ranks);
   rem --fragment - print not the whole file but only the conflicting atoms
   gw_merge merge lua --base <base game file> ^
     --side test_merge_a=<file A> --side test_merge_d=<file D> ^
     --name scripts\ranks.script --fragment -o ranks.script
   ```

   With `--markers` instead of `--fragment` the whole merged file is printed, with git markers on conflicts (`<<<<<<< a`, `||||||| core`, `=======`, `>>>>>>> d`): handy for seeing what each addon changed. Merge the draft's atoms by hand and put the file in the patch's `merge\gamedata\scripts\ranks.script`.

2. **Check.** Merge again — now with the fragment as a patch:

   ```
   rem --patch <patch id>=<fragment>; --patches - its [addon] patches;
   rem --report - a json report
   gw_merge merge lua --base <base game file> ^
     --side test_merge_a=<file A> --side test_merge_d=<file D> ^
     --patch test_merge_patch=merge\gamedata\scripts\ranks.script ^
     --patches test_merge_a,test_merge_d ^
     --name scripts\ranks.script -o out.script --report out.json
   ```

   In `out.json` the conflict must have `resolved_by: patch`, and `unresolved: 0`.

3. **Fingerprints.** Print a ready section for `merge\targets.ltx`:

   ```
   gw_merge targets scripts\ranks.script ^
     test_merge_a=<file A> test_merge_d=<file D>
   ```

The sample is `GlobalWar\addons\tests\test_merge_patch` (a patch for the pair `test_merge_a` + `test_merge_d`).

### The patch editor in the launcher

The launcher does the same three steps itself: the "Addon conflicts" screen (a menu item, or the "Addon conflicts…" button on the "Conflicts" tab of the "Addons" view). The conflicts on the screen come from the report of the previous game launch (`addons_report.json`), so first start the game with the needed addons.

**Where the button is.** For an atom conflict that was resolved by order (`order`, `pair`, `load_after`), by a stale patch (`patch_stale`), or by a patch, there is the "Create a compatibility patch" button. If a patch made by the launcher already exists for these addons, the button is called "Edit the compatibility patch" and opens it. The "Compatibility patches" section below on the same screen shows all installed patches (`[addon] patches`), whether the patch is enabled, who made it ("made by the launcher" / "from a catalog or by hand"), and its fragments with their state and an "Edit" button.

**Where the patch lies and what is in it.** The launcher writes a regular local addon of the same format as `test_merge_patch` above and enables it right away:

```
addons\patch_test_merge_a_test_merge_d\   id = patch_<A>_<B> (targets in
                                          load order); an id longer than 64
                                          characters - the first 55 characters,
                                          "_", and 8 hex of the sha256 of the targets
  addon.ltx                               patch manifest (below)
  .gw_addon.json                          launcher marker: source = local -
                                          the launcher recognizes its patch by it
  merge\
    targets.ltx                           fingerprints of the target files: a section
                                          for each fragment file
    gamedata\scripts\ranks.script         fragment: UTF-8 without BOM, LF line
                                          endings, at most 4 MB
```

```ini
; Compatibility patch test_merge_a + test_merge_d
; ^ the first line is the name from the "Name:" field of the editor. It is a comment:
;   there is no name key in [addon], the engine and the catalog do not read it,
;   the launcher takes it from here when the patch is reopened.
[addon]
id      = patch_test_merge_a_test_merge_d   ; = the folder name
; a new patch is 1.0.0; on resave the launcher does not change the version
version = 1.0.0
type    = content
; the patch works only while both are enabled, and it loads after them
patches = test_merge_a, test_merge_d
```

```ini
; merge\targets.ltx - the gw_merge targets format. The launcher rewrites the sections
; of the files it saves; the other sections (for example, ones added by hand
; for other files) stay as they were.
[scripts\ranks.script]
; sha256 of the raw bytes of the target file at the time of saving
test_merge_a = 79c0c680664601cd20ec45e4fddb3a7b9d116eeb1a08c4d2c0cadeb6c5f83475
test_merge_d = c1b6d2efabf4c9a4da5ccd74ff42e176c10d76fed66b62760af3d3b4e6844f6e
; A line is written only for a target that is currently a side of this file's
; merge (its shared content is mounted, the file exists and is not covered by [private]):
; the engine does not check a target without a line.
```

- In `appdata\addons.ltx` the patch is added as enabled, with `trust = local`. As with any operation on the list, the `ADDONS_ERR_GAME_TOO_OLD` protection is checked first; with it the patch is not created.
- The launcher only reads addons A and B and never changes them. A folder with the same id that was not made by the launcher (no marker of it, other targets) is not overwritten (`MERGE_PATCH_ERR_EXISTS`).
- A new patch is assembled in `addons\.staging\` and moved into place with a single rename. On resave each file is written atomically (a temporary file and a rename), first the fragment, then `targets.ltx` and `addon.ltx`.
- Load order: the launcher puts the patch after all its targets (like a dependency). If you put a patch above a target by hand, the order is not kept — `ADDONS_ERR_ORDER`.
- The patch takes effect from the next game launch.

**The editor window** (one file, one part-atom at a time):

- "Variants" — the text of the part in the game (without addons) and in each addon that replaces the file (`gw_merge merge --markers` on the current sides: load order, addon deltas). "Take" inserts a variant into the fragment as a whole and by the file structure: Lua — a definition of a function or value with its continuation lines (a definition with the same name in the fragment is replaced); ltx — a key under the header of its section, the header is written with parents, as in the merged file (a header without parents would change the `[sec]:parents` part); xml — a node, text, or attribute inside the nodes of its path (by `id` / `name`). After that the fragment is edited by hand: merge the edits of both addons in it.
- "Check" — first `gw_merge check` of the fragment itself (for a script — with LuaJIT compilation, if LuaJIT lies next to `gw_merge`), then merging the file with the fragment the way the engine will do it: sides, deltas, the `atom:` rules of this file (only those whose winner is the base game, one of the addons, or this patch), `--check-lua`. It shows the merge status, how many conflicts remain unresolved, whether the patch resolved the conflict of this part (`resolved_by: patch`), and the merged file. Only the patch being edited takes part in the check: other patches of this file are not applied. If one of the targets does not replace the file (there is no file or it is in `[private]`) — "The fragment does not apply" (the engine will skip the fragment, `not_a_side`). If there is a `file:` rule for the file — also "The fragment does not apply" with the rule's winner: the engine does not merge such a file; for the fragment to work, remove the rule.
- "Save" — write the patch (see above) and enable it.

**The `atom:` rule is stronger than a patch.** If a winner is already chosen for this part (the `atom:` rule, in the launcher — the choice on the conflict on the same screen), the editor warns: You chose "Take from: …" for this part — it is stronger than the patch. For the patch to work, return the choice "— by load order —".

**`mod_*` patch files** (DLTX / XMLOverride / string patches, see "[Name and location](#patch-file-name-and-location)") are not merged by the engine — each such patch is applied on its own, so a compatibility patch is not needed for them. The editor refuses to create, open, and save a fragment of such a file: `MERGE_PATCH_ERR_PATCH_FILE` ("A mod_* file is a patch of the configs…").

**Fragment states** in the "Compatibility patches" section are computed the same way the engine decides a patch's fate (`PlanContentMerge`), in this order of checks:

| State in the launcher | What it means | What happens in the game |
|---|---|---|
| "not working: … disabled, not installed or not loading" (`inactive`) | one of the targets is not loaded by the engine (disabled, not installed, a broken manifest, its `depends` is missing); if all targets load — the patch itself (disabled, its `depends` is missing) | the whole patch is `skipped` (`patches: <id> is not active`) |
| "not applied: the engine does not merge this file — the file: rule … gives it to …" (`notMerged`, reason `fileRule`) | `appdata\addons.ltx [conflicts]` has a `file:` rule for this file; its winner is shown (an addon id or `core`), even if the winner does not have this file | the file is not merged, the fragment is not read. For the patch to work, remove the rule (the "Addon conflicts" screen or `addon_file_winner <file>`) |
| "not applied: a mod_* file is a patch of the configs …" (`notMerged`, reason `patchFile`) | the fragment lies at the path of a `mod_*` patch file (made by hand: the editor does not create such ones) | the file is not merged, the fragment is not read |
| "not applied: … does not replace this file …" (`notASide`) | one of the targets does not have this file, it is covered by its `[private]`, or its content is not mounted as shared content (for example, the file is only in a location pack) | `skipped`, `not_a_side` |
| "the versions of the files are not checked …" (`unchecked`) | `merge\targets.ltx` has no section for this file (a patch made by hand without fingerprints) | the fragment takes part, the target versions are not checked |
| "stale: the files of … changed …" (`stale`) | the file of one of the targets does not match the fingerprint: the addon was updated | `patch_stale`: the fragment takes part, but its decisions count as unresolved. Open the file ("Edit"), "Check", fix the fragment, and "Save" — the fingerprints will be rewritten |
| "up to date" (`ok`) | all targets are loaded and replace the file, there is no `file:` rule for the file, the target files match `merge\targets.ltx` (a target without a line in the section is not checked) | the fragment takes part, the conflicts it resolves are `resolved_by: patch` |

The section is updated after every rule change on the screen (`file:`, `pair:`, `atom:`): a `file:` rule turns merging of the file on and off.

**Limits:**

- Without `gw_merge` (next to the engine or specified with the "Choose gw_merge…" button on the "Conflicts" tab of the "Addons" view) or without its plan (`gw_merge plan --all-files`: `gw_merge` is outdated, the game has not been started yet, an error), the editor does not know the sides of the file: the fragment states are "state unknown (no gw_merge plan)", there are no variants, "Check" checks only the fragment itself (without `gw_merge` — nothing), and "Save" refuses (`MERGE_PATCH_ERR_NO_PLAN`, "No gw_merge plan: the sides of the addons are unknown, the patch is not saved."). The launcher has no copy of the engine's rules of its own: it takes the file sides, `[private]`, `file:` rules, and `mod_*` patch files only from the plan.
- Without the game file loose in `gamedata\`. For players, the game files are packed in `database\` archives, and the launcher does not read them. For a script the variants are shown against an empty base game — only the addon variants (a function is a whole part); for ltx and xml there are no variants, and the fragment is written by hand. Merging with the fragment is unavailable on "Check" — only the fragment itself is checked (`gw_merge check`); the result is visible in the report after the game is started (`addon_merges`, `addon_merge_show <file>`). The editor works fully in the developer's game folder.
- Where the state may differ from the engine. The state does not take into account other reasons why the engine skips a file (`note` in the report, see "[Report](../files/#the-addons_reportjson-report)"): a file of the active location pack (`pack`), the file is not in the base game (`no_base`); slot provider sets are not taken into account either. There the launcher may show "up to date" while the engine will not read the fragment — check against `addon_merges` after launching.
- A part that already lies in the fragment in a form the editor does not recognize (xml text next to child nodes, a whole ltx section) is not replaced by "Take" — edit it by hand (`MERGE_PATCH_ERR_ATOM_EXISTS`).
- A launcher patch is a regular addon: it can be given to another player or published (see "[Publishing to the catalog](../publishing/)"). Before publishing a new revision, raise `version` in `addon.ltx` by hand — the launcher does not change it.

### Fragment or DLTX, XMLOverride

You can also put regular DLTX / XMLOverride patches in the compatibility patch's `gamedata\` — they are applied on top of the merged file, like any patches. But the merge does not know about them: the atom conflict in the report stays unresolved. To remove the conflict, the atom must be in a fragment in `merge\gamedata\`.

| | Fragment `merge\gamedata\` | DLTX / XMLOverride patch in `gamedata\` |
|---|---|---|
| files | `.ltx`, `.xml`, `.script` | `.ltx` / `.xml` under `configs\` |
| when it acts | when the file is merged and all addons from `patches` replace it | always, on top of the final file |
| resolves a merge conflict | yes (`resolved_by: patch`) | no, the conflict stays unresolved |
| syntax | as in the target file, only the needed atoms | `![sec]`, `override="..."` |

## A patch draft from a file copy: gw_merge suggest

If a base game file is copied into an addon and something is changed in it, `gw_merge suggest` compares the copy with the base game file and prints a draft: a DLTX patch for `.ltx`, an XMLOverride patch for `.xml`, a list of hooks for `.script`. `gw_merge` ships with the game: `<game>\bin\gw_merge.exe`.

```
rem gw_merge suggest <kind> <base game file> <copy> [--name <name>] [--id <id>]
rem kind: ltx, xml, lua (or script), auto - by the file extension;
rem --id - the addon id for the patch name (without it the name will have <id>);
rem --name - the target file name, if the copy is named differently
gw_merge suggest auto <base>\configs\weapons\AR\w_ak74m_n.ltx ^
  w_ak74m_n.ltx --id my_mod > mod_w_ak74m_n_my_mod.ltx
```

| Kind | What it prints |
|---|---|
| `ltx` | a comment line `; mod_<file>_<id>.ltx (DLTX) next to <file>`; changed sections — `![section]` with only new and changed keys, deleted keys — `!key`, parent changes — `![section]:new,!removed`; new sections — whole; deleted ones — `!![section]` |
| `xml` | a comment with the name `mod_<file>_<id>.xml`; the target root, in it the changed top-level nodes with `override="replace"`, new ones with `add`, deleted ones — an empty tag with `id` / `name` and `override="remove"` |
| `lua` | for each changed global function — a line `addons.hook("<module>.<function>", function(...) end)` with a line number; for other changes — comments: not a function (keep the replacement or ask for an event), a new atom (move it to the addon's module) |

- This is a draft: the output goes to stdout, the exit code is `0`. Check it, delete the copy from the addon, and put the patch next to the target. You write the hook body yourself.
- In `cmd` use `>`; Windows PowerShell 5.1 resaves the output as UTF-16.
- An XML node changed deep inside comes out as a replacement of the whole top-level node: shorten the patch by hand.

For a step-by-step example, see "[How to: convert a "gamedata copy" into an addon](../howto/convert_gamedata/)".

## Common mistakes

| Symptom | Cause |
|---|---|
| the patch is not applied, there is no `patches` in the log | the file does not lie in the target's folder; there is no `_` after the target name; there is no target with that name in this folder; the patch has the same name as a base game patch or as its own patch of the upper layer (see "[Name and location](#patch-file-name-and-location)") |
| your own string table `mod_<x>_*.xml` ended up in someone else's file | `<x>.xml` lies next to it: the file is treated as a patch, and its strings are put into `<x>.xml` (`N string ids added to ...`). It works, but it is better not to start the names of your own tables with `mod_` |
| the `![sec]` edit disappeared | another addon lower in the order declared `[sec]` again or deleted it with `!!` |
| the 16:9 window is unchanged | there is no `*_16.xml` patch |
| `[new]` for an existing section erased its keys | an edit needs `![sec]` |
| the compatibility patch is `skipped`, `patches: <id> is not active` | one of the addons in the `patches` list is not installed or is disabled — this is by design |
| the fragment does not take part, `not_a_side: <id> does not replace the file` | one of the `patches` addons does not replace this file entirely: the file is not merged with it |
| the fragment replaced the whole file | the fragment lies in the patch's `gamedata\`, not in `merge\gamedata\` |
| the merge conflict stayed unresolved although the patch's `gamedata\` has DLTX / XMLOverride | DLTX / XMLOverride patches do not resolve merge conflicts — the atom must be in a fragment in `merge\gamedata\` |
| `patch_stale` | the addon was updated, its file does not match `merge\targets.ltx`: check the fragment and update the fingerprints (`gw_merge targets`) |
