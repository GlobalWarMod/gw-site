---
title: "How to: two addons change the same weapon"
description: "What happens if two addons edit the same weapon (a section, a model, textures, attachments), how to combine their scopes and magazines, and when you need a compatibility addon. The general rules…"
sidebar:
  label: "Two addons change the same weapon"
  order: 95
importedUpdated: 2026-11-09
---

What happens if two addons edit the same weapon (a section, a model, textures, attachments), how to combine their scopes and magazines, and when you need a compatibility addon. The general conflict rules are in "[How to: addon conflicts](../conflicts/)".

## Two addons change the same weapon - what happens?

It depends on how the addons made their edit. The engine resolves ltx keys one by one, and does not merge models and textures at all. "Lower in the list" means later in the addon order (`addon_list`, the launcher's "Installed" tab).

| How they edited | Different keys | The same key |
|---|---|---|
| both with a DLTX patch `![wpn_...]` | both edits are in the game | the addon lower in the list wins, visible in `dltx_conflicts` |
| both with `>key` / `<key` (list elements) | - | not a conflict: both are applied |
| both copied the weapon file from the game (`w_fn2000.ltx`) in full | the file is merged by keys: both edits are in the game | an **unresolved** conflict: the key is taken from the addon lower in the list, the menu shows a warning, and with `-addon_strict` the level does not start |
| one replaced the file, the other made a DLTX patch | the patch is applied to the replaced file: both edits | the patch wins |
| both brought the same **new** file (it is not in the game) | not merged: the whole file is from the addon lower in the list | the same |
| a `.ogf` model, a `.dds` / `.thm` texture at one path | not merged: the file is from the addon lower in the list | the same |

```ini
; my_ak\gamedata\configs\mod_system_my_ak.ltx - the my_ak addon (higher in the list)
; "!" - an edit of an existing section, other keys are not touched
![wpn_fn2000]
; realism_pack changes this key too: its value will be in the game
cost          = 90000
; only my_ak - stays
rpm           = 900

; realism_pack\gamedata\configs\mod_system_realism_pack.ltx
; the realism_pack addon (lower in the list)
![wpn_fn2000]
; a key conflict: realism_pack wins, the log has "... 'realism_pack' wins"
cost          = 120000
; only realism_pack - stays
fire_distance = 700
```

- A DLTX conflict is recorded even if both addons set the same value: the engine compares only "who changed the key".
- A new section `[wpn_fn2000]` (without `!`) in a patch **replaces** the section entirely, and the edits of addons higher in the list are lost. To edit, use only `![...]`.

More: "[DLTX: ltx patches](../../patches/#dltx-ltx-patches)", "[Merging replacements of one file](../../files/#merging-replacements-of-one-file)".

## How do I make both addons add their scopes?

Each addon adds **its own** attachment under its own id and does not touch other people's keys. Most weapons in the game have `use_attachment_system = true`: an attachment fits a weapon by mount type. For a weapon slot the type is the first number in `addon_slot_<slot>_offset`, and for an attachment it is in `slot_type`. If they match, the attachment is installed, and the weapon needs no edit. Two addons with different scopes for a Picatinny rail (type `0`) do not interfere with each other.

```ini
; my_scopes\gamedata\configs\mod_system_my_scopes.ltx
; A new collimator: it inherits deltapoint from weapon_addons.ltx, and with it
; slot_type = 0 (Picatinny), addon_type and debugger_category = scopes
[my_scopes_romeo]:deltapoint
; own model folder
visual         = dynamics\weapons\my_scopes\my_scopes_romeo_world.ogf
; own icon
inv_icon       = ui_icon_equipment\weapons\scopes\my_scopes_romeo
; string id - in the addon's text\rus and text\eng
inv_name       = st_my_scopes_romeo
inv_name_short = st_my_scopes_romeo
description    = st_my_scopes_romeo_descr
cost           = 3100
```

If a weapon slot has a whitelist `slot_<slot>_addons` (for example, `slot_mag_addons` of `wpn_fn2000`), append your attachment to it with the `>` operation. List elements are not an atom: two addons append to one list without a conflict.

```ini
; my_mags\gamedata\configs\mod_system_my_mags.ltx
; own magazine: slot_type = 92, like the fn2000 magazines
[my_mags_hk416_60]:atch_hk416_mag_30_1
ammo_mag_size = 60

![wpn_fn2000]
; append to the end of the list; another addon appends its own -
; both stay
>slot_mag_addons         = my_mags_hk416_60
; the offset of this magazine on this weapon
; (read for attachments from the whitelist) - your own key
my_mags_hk416_60_offset  = 0.001,0.087,-0.0185
```

For a weapon without `use_attachment_system` (the old scheme, the `dxr_scopes` script), a scope is a variant section `<weapon>_<scope>`. Three things are needed, and all of them are your own keys or your own sections:

```ini
; my_scopes\gamedata\configs\mod_system_my_scopes.ltx
![addons_table]
; dxr_scopes installs only attachments from this table
my_scopes_romeo = scope

![wpn_xm250]
; append your scope to the weapon's list
>scopes = my_scopes_romeo

; the weapon with this scope: name = parent_section + "_" + scope
[wpn_xm250_my_scopes_romeo]:wpn_xm250
scope_name   = my_scopes_romeo
; the scope is installed
scope_status = 1
; hud, scope_x / scope_y and aiming offsets -
; follow the neighboring variants (wpn_xm250_eot)
```

- `silencer_name` and `grenade_launcher_name` in the old scheme are a single value: two different suppressors do not coexist on one weapon, and one addon wins.
- `>` does not remove duplicates and acts after inheritance. Weapon variant sections with their own list value (the key is set in the section itself) must be appended separately.
- `slot_1 = ...` (the attachment the weapon appears with) is one key: if both addons change it, it is a conflict.

More: "[DLTX syntax](../../patches/#syntax)", samples `GlobalWar\addons\tests\dltx_test_a` and `dltx_test_b` (one list, `>` and `<` from two addons).

## How do I choose whose weapon version is the main one?

The player chooses with the addon order: the addon lower in the list wins in all shared keys, files and patches. More precisely, with the `[conflicts]` rules from the launcher (the Addon conflicts screen) or from the console:

```
addon_pair realism_pack my_ak
    realism_pack is on top of my_ak in all shared files and patches
addon_file_winner meshes\dynamics\weapons\wpn_fn2000\wpn_fn2000.ogf my_ak
    the model is provided by my_ak
addon_file_winner configs\weapons\AR\w_fn2000.ltx my_ak
    the replaced file as a whole is from my_ak, no merging
addon_atom_winner configs\weapons\AR\w_fn2000.ltx|[wpn_fn2000] cost my_ak
    one key of a merged file
```

- `atom:` works only for files that addons replaced entirely and the engine merged. For DLTX patches there is no per-key choice - only the order, `pair:` or the author's `load_after`.
- A slot does not fit a single weapon. One addon declares a slot, the others must depend on it, and it is switched only in the main menu. Slots are made for subsystems (menu, weather), not for individual items.

More: "[How does a player choose whose file works](../conflicts/#how-does-a-player-choose-whose-file-works)", "[Player rules](../../files/#player-rules-conflicts)".

## How do I keep both versions of a weapon?

Make your version a **separate section** with a model at your own path, not an edit of `wpn_fn2000`. Then both guns are in the game, and they conflict neither by keys nor by files.

```ini
; my_ak\gamedata\configs\mod_system_my_ak.ltx
; everything is taken from the original, below are only the differences
[wpn_fn2000_my_ak]:wpn_fn2000
; your own: with someone else's dxr_scopes it would treat the clone as a wpn_fn2000 variant with a scope
parent_section = wpn_fn2000_my_ak
; own folder - the original's model is not overridden
visual         = dynamics\weapons\my_ak\wpn_fn2000_my_ak.ogf
hud            = wpn_fn2000_my_ak_hud
inv_icon       = ui_icon_equipment\weapons\wpn_fn2000_my_ak
inv_name       = st_wpn_fn2000_my_ak
inv_name_short = st_wpn_fn2000_my_ak
description    = st_wpn_fn2000_my_ak_descr

; the HUD section with your own hands model
[wpn_fn2000_my_ak_hud]:wpn_fn2000_hud
item_visual    = dynamics\weapons\my_ak\wpn_fn2000_my_ak_hud.ogf
```

- The new gun will not appear at traders and NPCs by itself. Add it to their configs too with patches (new keys), not with file replacement.
- Start sections and strings with the addon id. The same new section in the patches of two addons is a warning, and the second addon replaces it entirely.

More: "[DLTX syntax](../../patches/#syntax)", "[String tables](../../patches/#string-tables)".

## When do I need a compatibility addon (a wrapper) and how do I make it?

You do not need one if the addons change different keys or append to lists with `>`: the engine resolves that itself. You need one when both change **one** key, and the game should have a third, shared value. It is a small addon with `patches = <both>`: it works only while both are enabled, and loads after them.

Addons edit weapons with DLTX patches - the wrapper also holds a regular DLTX patch:

```ini
; patch_my_ak_realism\addon.ltx
[addon]
id      = patch_my_ak_realism
version = 1.0.0
type    = content
; if one of them is missing - the skipped state, not an error; loads after both
patches = my_ak, realism_pack

; patch_my_ak_realism\gamedata\configs\mod_system_patch_my_ak_realism.ltx
![wpn_fn2000]
; a shared value instead of 90000 (my_ak) and 120000 (realism_pack):
; the wrapper is below both and wins
cost = 105000
```

If addons **copied the weapon file in full** and have different `scopes` (or another key), such a key is one atom: merging does not combine list elements, and the conflict stays unresolved. Resolve it with a fragment in `merge\gamedata\`. The easiest way is in the launcher: "Addon conflicts" → "Create a compatibility patch" on the conflict. By hand, the fragment looks like this:

```ini
; patch_my_ak_realism\merge\gamedata\configs\weapons\HVY\w_xm250.ltx
; a fragment, NOT in gamedata\
[wpn_xm250]
; the scopes of the game and of both addons in one list
scopes = ac10632, acog, eot, microt1, specter, my_ak_pso, realism_acog
```

- On the player's machine, the game files are in archives, so for ltx the launcher shows no variants: the fragment is written by hand in the same editor.
- A DLTX patch in the wrapper's `gamedata\` changes the value, but does not clear the merge conflict - for that you need the atom in a fragment.
- If the addons append to a list themselves with `>`, the wrapper must not set it anew with `key =`: other people's `>` apply to the new value, and elements get doubled.
- You need one wrapper per pair (triple) of addons. It is better when authors write `>` and their own keys from the start - then wrappers are not needed at all.

More: "[Compatibility patches](../../patches/#compatibility-patches-addon-patches)", "[How do I combine the edits of two addons into one](../conflicts/#how-do-i-merge-the-edits-of-two-addons-into-one)".

## What about models and textures?

Binary files are not merged: one path in two addons means the file of the addon lower in the list works (or the one chosen by a `file:` rule). For both versions to live side by side, put models in your own folder (`meshes\dynamics\weapons\my_ak\...`) and give your section its own `visual`. An addon model first searches for textures in its own folder (`textures\@<id>\`). So your own texture with a base game name, hidden by `[private]`, goes only to its models.

```ini
; my_ak\addon.ltx
[addon]
id      = my_ak
version = 1.0.0
type    = content

[private]
; own version of the original's texture - only for my_ak models,
; the original fn2000 stays as it was
textures\wpn\wpn_fn2000*
```

- `[private]` fits only textures of **your own** models. A retexture of an original model is a public replacement, and it conflicts by file with another retexture.
- The alias does not apply to paths from ltx (`visual`, `inv_icon`, `hud_material_N`, `world_material_N`): specify your own paths there.

More: "[Private files](../../files/#private-files-private)", "[The @&lt;id&gt; alias](../../files/#alias-id)", sample `GlobalWar\addons\tests\test_alias`.

## How do I check the result (what actually got into the game)?

Run the game with both addons and look in the console at who provides which key and file:

```
dltx_conflicts all
    all keys that patches changed: who changed and who won
addon_merges
    merged weapon files and key conflicts in them
addon_merge_show configs\weapons\AR\w_fn2000.ltx
    a merged file: whose each key is, the path to the final text
addon_resource dynamics\weapons\wpn_fn2000\wpn_fn2000
    which layer currently provides the model (and all variants)
addon_files my_ak
    what the addon put, what it replaced, what is private
```

- The same data is in `appdata\logs\addons_report.json` (`patch_conflicts`, `merges`, `file_conflicts`). In the launcher, the Addon conflicts screen has a list "DLTX / XMLOverride edits of the same places".
- The log line `~ [addon:B] system.ltx: [wpn_fn2000] cost is changed by addon 'A' too - 'B' wins` is a key conflict.

More: "[Console commands](../../files/#console-commands)", "[Patch conflicts](../../patches/#patch-conflicts)".

## Checklist: a weapon addon that gets along with others

- Do not copy `w_*.ltx` from the game: edit keys with a patch `mod_system_<id>.ltx` with `![wpn_...]`.
- Change only the keys you need. Every extra key is a possible conflict with another addon.
- New attachments - with your own sections with a suitable `slot_type`. For lists (`slot_<slot>_addons`, `scopes`), only `>`; remove your own elements with `<`.
- Offset your attachment on someone else's weapon with a key with its id (`<attachment>_offset`), old scheme variants with sections `<weapon>_<attachment>`: they do not overlap with others'.
- Your own version of a gun is a new section `wpn_..._<id>` with its own `parent_section`, `hud`, `visual`, not a replacement of the original.
- Models and textures go in your own folders (`meshes\dynamics\weapons\<id>\`, `textures\<id>\`). Hide your version of a base game texture for your model with `[private]`.
- Start section, string and file ids with the addon id.
- If you need an order relative to a known addon, use `load_after`, not `depends`.
- Before publishing, run the game with neighboring weapon addons and check `dltx_conflicts` and `addon_merges`.