---
title: "How to: addon conflicts"
description: "How to see that two addons interfere with each other, what the engine resolves on its own, and how to bring them together."
sidebar:
  label: "Addon conflicts"
  order: 94
importedUpdated: 2026-11-09
---

## How do I tell that two addons conflict?

A conflict is when two addons provide the same file or change the same place (a key, an XML node, a function) in different ways. Where you can see it:

- **launcher**: the "Addons" view → the "Conflicts" tab (which files are provided by several addons and who wins). Above the launch button there is "Addon file conflicts: N" and a warning about unresolved merge conflicts;
- **main menu**: a warning line about unresolved merge conflicts (for about 15 seconds);
- **console** and the **report** `GlobalWar\appdata\logs\addons_report.json` (the fields `file_conflicts`, `patch_conflicts`, `merges`, `merge_summary.unresolved`).

```
addon_conflicts
    the layer stack and all file conflicts: who provided the file and who won
addon_conflicts my_ak
    the same, only for the my_ak addon
addon_merges
    files that the engine merged from several addons, and conflicts inside them
dltx_conflicts
    one ltx key / XML node / string is changed by patches of two addons
```

A file conflict log line: `~   conflict file <файл> addons: <снизу вверх> winner: addon:<id> (<почему>)`.

More: "[File conflict](../../files/#file-conflict)", "[The addons_report.json report](../../files/#the-addons_reportjson-report)".

## What does the engine resolve on its own, and what does it not?

| What overlapped | What happens |
|---|---|
| the same `.dds`, `.ogf`, `.ogg`, or other non-text file | not merged: the file of one addon works, the lowest in the order |
| a **base game** `.ltx`, `.xml`, or `.script` file that two or more addons replaced entirely | merged by atoms (key, node, function): the game gets the edits of all. One atom changed differently by both goes to the lower one — this is an **unresolved** conflict |
| a new file (not in the base game) that two addons brought | not merged: the lower one's file works |
| `mod_*` patches of two addons to one file | all are applied. For the same key / node / string, the patch of the lower addon wins |
| two hooks on one function, two subscriptions to one event | work together, this is not a conflict (except hooks with `replace = true`: only one of them works, and the log shows a conflict) |
| identical ids in Lua registries (`addons.register_*`) | the **first** registration wins — the addon higher in the list |

- The `adjacent` mark in `addon_merges` means adjacent edits of one atom, merged without a conflict. It is not an error.
- `fallback` means the merged text failed validation (Lua does not compile, a section repeats, unpaired tags): the lower addon provides the whole file.

More: "[Merging replacements of one file](../../files/#merging-replacements-of-one-file)", "[Patch conflicts](../../patches/#patch-conflicts)".

## Who is the "winner" and how is it chosen?

The winner is the addon whose file (or atom) the game currently serves. By default, it is the addon **lower** in the addon order (`addon_list` prints them in this order). The order is overridden by rules, from strongest to weakest:

| What is decided | Rule chain |
|---|---|
| a whole file | the player's `file:` → the slot provider's set or a location pack → the player's `pair:` → the author's `load_after` → addon order |
| an atom of a merged file | the player's `atom:` → a compatibility patch (`[addon] patches`) → `pair:` → `load_after` → addon order |

The `file:`, `pair:`, and `atom:` rules are written by the player in `appdata\addons.ltx [conflicts]` (launcher or console). `load_after` and `patches` are written by the author in `addon.ltx`. The `file:` rule turns off merging of the file: the chosen addon provides the whole file.

A slot provider's set is always above general content, and a location pack is above everything. The `pair:` rule does not lower them; only `file:` can.

More: "[Who wins](../../files/#who-wins)", "[Atom conflict](../../files/#atom-conflict)".

## How can an author make their addon win over another?

Specify that addon in `load_after = <id>`. If it is installed, yours goes after it and wins in shared files and patches. If there is no such addon, it is not an error. The player's `pair:` rule is stronger than `load_after`.

More: "[How do I make my addon load after another one?](../dependencies/#how-do-i-make-my-addon-load-after-another-one)".

## How does a player choose whose file works?

The easiest way is to change the addon order in the launcher (the "Installed" tab): the lower one wins. For a precise choice, use the launcher's "Addon conflicts" screen or the console. In the main menu, the content is rebuilt on the next frame; in a running session, the rule takes effect from the next build.

```
addon_pair my_balance realism_pack
    my_balance goes on top of realism_pack in all shared files
addon_file_winner textures\ui\ui_icon_equipment.dds icons_classic
    this file is provided by icons_classic
addon_file_winner configs\ui\ui_mm_main.xml core
    this file is provided by the game, addons yield it
addon_file_winner configs\ui\ui_mm_main.xml
    remove the rule
```

The commands write lines to `appdata\addons.ltx`. You can also edit the section by hand while the game is closed:

```ini
[conflicts]
; my_balance on top of realism_pack
pair:my_balance = realism_pack
; path from the gamedata root, without "gamedata\"
file:textures\ui\ui_icon_equipment.dds = icons_classic
```

More: "[Player rules: \[conflicts\]](../../files/#player-rules-conflicts)".

## How do I choose whose function or key to take from a merged file?

Use the `atom:` rule. Copy the atom label from `addon_merges` or `addon_merge_show <файл>`:

```
addon_merges
    find the conflict: <файл> <атом> addons: ... winner: ...
addon_atom_winner scripts\ranks.script|ranks.parse_ranks my_ranks
    this atom is taken from my_ranks
addon_atom_winner scripts\ranks.script|ranks.parse_ranks core
    the atom from the game, addon edits are discarded
addon_atom_winner scripts\ranks.script|ranks.parse_ranks -
    remove the rule
```

- A conflict resolved by `atom:` is no longer counted as unresolved. The rest of the file is still merged.
- `pair:` and `load_after` change the atom's winner, but the conflict stays unresolved.

More: "[Atom conflict](../../files/#atom-conflict)".

## How do I merge the edits of two addons into one?

Make a **compatibility patch**: a small addon with its own version of the conflicting atoms. The fastest way is in the launcher: the "Addon conflicts" screen → on the conflict, "Create a compatibility patch" → "Take" the variants, merge by hand → "Check" → "Save". The launcher saves a local addon `addons\patch_<A>_<B>` and enables it. By hand, do this:

```
patch_my_ak_realism\
  addon.ltx
  merge\                          NOT mounted: only the merge reads it
    targets.ltx                   fingerprints of the addons' files
                                  (optional; printed by gw_merge targets)
    gamedata\configs\weapons\weapons.ltx  a fragment: only the conflicting atoms
```

```ini
; addon.ltx
[addon]
id      = patch_my_ak_realism
version = 1.0.0
type    = content
; Works only while both addons are active, and loads after them.
; If one is missing - the skipped state, not an error
patches = my_ak, realism_pack
```

```ini
; merge\gamedata\configs\weapons\weapons.ltx
; A fragment: the section and only the disputed key.
; The other keys are not here - that means "I don't touch them", not "delete".
[wpn_ak74]
; the value the patch author chose instead of 0.55 (my_ak) and 0.7 (realism_pack)
hit_power = 0.62
```

- The fragment goes in `merge\gamedata\`, not in `gamedata\`: there it would become a replacement of the whole file.
- DLTX / XMLOverride patches in the patch's `gamedata\` will be applied, but they will not clear the merge conflict — the atom is needed in the fragment.
- If an addon updated and the file no longer matches `targets.ltx`, you get `patch_stale`: the patch works, but the conflict is unresolved again. Update the fragment and the fingerprints.

More: "[Compatibility patches](../../patches/#compatibility-patches-addon-patches)", "[The patch editor in the launcher](../../patches/#the-patch-editor-in-the-launcher)".

## Why did the first addon's code disappear after I installed a second addon?

Both addons replaced the same base game script and added different code in the same place **outside functions** — usually their own `RegisterScriptCallback(...)` at the end. Such code is not merged line by line: the whole area goes to one addon, and a compatibility patch does not resolve it. For the author: do not copy the base game script. Subscribe from your own module instead:

```lua
-- gamedata\scripts\my_ak_main.script
-- The addon's own module, not a copy of the base game script.
-- A subscription from here conflicts with no one: two addons - two subscriptions.
local function on_item_take(item)
  utils.debug("[addon:my_ak] taken %s", item:section())
end

-- the engine calls on_game_start of addon modules itself
-- on session start or load
function on_game_start()
  RegisterScriptCallback("actor_on_item_take", on_item_take)
end
```

For the player: choose whose area you need with `addon_atom_winner <файл>|<метка> <id>` (the label is from `addon_merges`), or turn off one of the addons.

More: "[Top-level Lua code](../../files/#top-level-lua-code)", "[Do not replace base scripts and configs entirely](../../recipes/#do-not-replace-base-game-scripts-and-configs-entirely)".

## How do I avoid creating conflicts myself?

Change only what you need; do not copy game files entirely:

| You need | Use | Conflict with another addon |
|---|---|---|
| a config key | a DLTX patch `mod_<файл>_<id>.ltx` | only if both change the same key |
| a UI XML node, a translation string | XMLOverride `mod_<файл>_<id>.xml` | only the same node / string id |
| the behavior of a Lua function | `addons.hook` / `hook_before` / `hook_after` | no: hooks stack into a chain |
| a reaction to an event | `RegisterScriptCallback` from your own module | no |
| your own texture for your own model | `[private]` and the `@<id>` alias | no |

- Start the names of your files, sections, and string ids with the addon id (`my_ak_...`): then they will not match someone else's.

More: "[Config, XML, and string patches](../../patches/)", "[Hooks](../../lua_api/#hooks)", "[Private files](../../files/#private-files-private)".

## How do I check an addon setup for conflicts before the game?

Run the game with `-addon_strict`: with unresolved merge conflicts, a new game and a save load do not start, and a window shows the list. Without starting the game, `gw_merge plan` (`<игра>\bin\gw_merge.exe`) gives the same result:

```bat
rem -addon_strict: an unresolved merge conflict blocks level start
rem (the menu and console work)
xrEngine.exe -addon_dir "D:\work\my_addons" -addon_strict
rem The layer and merge plan without the game: the base is the unpacked gamedata,
rem the addons go in order; --merge also merges the files
gw_merge plan --base D:\GW\gamedata ^
  --addon D:\work\my_addons\my_ak ^
  --addon D:\mods\realism_pack --merge -o plan.json
```

More: "[Unresolved conflicts and strict mode](../../files/#unresolved-conflicts-and-strict-mode)", "[Merging outside the game: gw_merge plan](../../files/#merging-outside-the-game-gw_merge-plan)".

## Can I forbid installing my addon together with an incompatible one?

Yes, with the `[addon] conflicts` field (the syntax is the same as `depends`). Only the launcher enforces it (`ADDONS_ERR_CONFLICT`); the engine only writes a warning.

More: "[How do I declare that my addon is incompatible with another one?](../dependencies/#how-do-i-declare-that-my-addon-is-incompatible-with-another-one)".
