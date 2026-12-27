---
title: "How to: install, develop and publish"
description: "The addon's path from a folder on disk to the catalog in the launcher, and what the player sees along the way."
sidebar:
  label: "Install and publish"
  order: 96
importedUpdated: 2026-11-09
---

The addon's path from a folder on disk to the catalog in the launcher, and what the player sees along the way.

## How do I install an addon manually?

Put the addon folder in `GlobalWar\addons\` so that `addon.ltx` is exactly one level below. If the launcher has already created the list `appdata\addons.ltx`, the new folder will be `disabled` - enable it in the launcher (the "Addons" view → "Installed"). The same place has "Install from zip" and "Copy a folder": the launcher unpacks or copies the addon into `addons\<id>` itself and adds it to the list.

```
GlobalWar\addons\
  my_ak\        the addon folder (better if the name = id: then the list needs no path)
    addon.ltx   exactly here, not deeper: the engine will not find my_ak\my_ak\addon.ltx
    gamedata\...
```

Without the launcher, you can edit the list by hand **while the game is closed**:

```ini
; appdata\addons.ltx - section order = addon order
; (the lower one wins for the same file)
; id from addon.ltx; without path the folder = GlobalWar\addons\my_ak\
[addon.my_ak]
enabled = true         ; false - disabled
; manual install; the plugin of such an addon loads only with the player's consent
trust   = local
```

- If there is no `appdata\addons.ltx` file, the game loads all `addons\` folders without a list.
- `.db` archives inside an addon are not mounted: put files in loose.

More: "[Where addons live](../../layout/#where-addons-live)", "[The addon list from the launcher](../../../plugins/loading/#the-addon-list-from-the-launcher)".

## How do I enable or disable an addon and change the order?

In the launcher, the "Installed" tab: enabling, load order, removal. Changes take effect from the next game start; while the game is running, the launcher does not change addons. To check in the game, use the console command `addon_list`: addons in the final order, the state and the reason for a refusal.

- The lower addon in the list wins for the same file and DLTX key; a dependency (`depends`) always goes above the dependent.
- A disabled addon is not mounted and its Lua does not run; it did not change game files, so the game is again as without it.

More: "[Addon order](../../layout/#addon-order)".

## How do I develop an addon without touching the launcher list?

Keep addons in a folder of your own and run the game with `-addon_dir`: addons from there are always enabled, and the list does not apply to them. You can repeat the key for several folders.

```bat
rem -addon_dir - the folder that CONTAINS the addon folders
rem              (D:\work\my_addons\my_ak\addon.ltx)
rem -logs      - write utils.debug debug lines to the log
xrEngine.exe -addon_dir "D:\work\my_addons" -logs
```

- An addon from `-addon_dir` can be reloaded in the game: `addon_reload my_ak` (Lua modules and the plugin).
- Its plugin loads without a hash check and consent (if `appdata\addons.ltx` is readable).
- In the launcher, "Link a development folder" gives the same effect: the folder is not copied, and `path` is written to the list.

More: "[Common to all recipes](../../recipes/#common-to-all-recipes)".

## How do I check an addon before publishing?

With one command, `gw_addon_tool.pyz check` - the same validator as the catalog CI (Python 3.10+, download - `https://github.com/Global-War-Addons/index/releases/latest/download/gw_addon_tool.pyz`).

```bat
rem The first argument is the addon's working folder, --repo is a clone of its repository
rem (addon.ltx + catalog/), if it is separate.
rem Exit code: 0 - RESULT: READY; 1 - errors or template leftovers (NOT READY);
rem 2 - failure of the launch itself.
python gw_addon_tool.pyz check D:\work\my_addons\my_ak --repo D:\repos\my_ak
```

- Every finding has a `fix:` line - what to correct.
- Checks of merging with game files are done by `gw_merge` (`<game>\bin\gw_merge.exe`, the `--gw-merge` key or `GW_MERGE`); without it they are in the `NOT CHECKED` block.
- In the launcher it is the same: "Author mode" → "Check" (except the Lua scanner, addon links and game file replacements).

More: "[Folder check](../../publishing/#folder-check)".

## How do I publish an addon in the catalog?

1. A "new addon" request (Issue) in the `Global-War-Addons/index` repository. The bot creates the `Global-War-Addons/<id>` repository from a template and invites you.
2. In the repository, fill in `addon.ltx` (the same as in the package) and the `catalog/` card. Addon files are not put in git.
3. Publish a GitHub Release with the tag `v<version>` and the package archive - from the launcher ("Addons" → "Author mode") or by hand.
4. The catalog CI polls the organization on a schedule, checks the archives and adds the version. A moderator looks first at the first publication, extended `[capabilities]`, a Lua scanner hit and a change of `type`.

```
my_ak\                    repository Global-War-Addons/my_ak (name = addon id)
  addon.ltx               version = 1.2.0 -> release with tag v1.2.0
  catalog\catalog.ltx     name, short description, tags, authors, license
  catalog\description.md  description (markdown);
                          description.<language>.md - in another language
  catalog\icon.webp       256 × 256 px WebP icon, up to 256 KiB (optional)
```

When exporting the icon by hand, set WebP quality to 90. The Workshop sets this quality automatically.

```bash
# By hand: pack OUTSIDE the addon folder and create a release.
# If the first line of the notes has "breaks-saves", the version is marked
# as breaking saves.
python gw_addon_tool.pyz pack D:/work/my_addons/my_ak --out D:/dist
gh release create v1.2.0 D:/dist/my_ak-1.2.0.zip \
  --title "1.2.0" --notes-file CHANGELOG.md
```

- CI does not see a draft; a pre-release is the beta channel for players with "Show beta versions".
- Validator errors arrive as an Issue in the addon's repository, and the version is not published.

More: "[Publishing in the catalog](../../publishing/)".

## How do I release a fix for an already published version?

Only as a new version: raise `version` in `addon.ltx` (`1.2.0` → `1.2.1`) and publish the release `v1.2.1`. Do not change the assets of an accepted version: the catalog notices the replacement, **withdraws** the version (`yanked`) and calls moderators - players will no longer install it.

- The exception is a version that the validator **rejected**: the fixed package can be uploaded to the same release (in the launcher, there is the "Allow changing a release already published" checkbox).

More: "[Changing a published release](../../publishing/#changing-a-published-release)".

## How does a player update, roll back and remove an addon?

All in the launcher's "Addons" view:

| Action | Where | What happens |
|---|---|---|
| update | the "Updates" tab, "Update" on an addon, "Update all compatible" | the newest compatible version is installed, the place in the order is kept |
| roll back | "Roll back", or "Details" → "Versions" → "Use this version" | the chosen version is **pinned**: "Update all" leaves it, "Update" unpins it |
| remove | "Remove" | the `addons\<id>` folder with the launcher marker is deleted; the "Also remove the addon settings" checkbox erases `appdata\addons\<id>` too |
| repair | "Verify files", "Reinstall" | files are compared with the package, extra ones are shown separately |

- A folder that the player put there themselves is not deleted by the launcher: it only removes it from the list (the addon is disabled).
- A version with `breaks-saves` in the notes is marked "breaks saves" and a warning in the install plan.

More: "[Other limitations](../../troubleshooting/#other-limitations)".

## What does the player see in the catalog?

The card from `catalog/` and the version data: a compatibility mark with their game (by `api_min` and `game`), dependencies and `conflicts`, the version list (beta, "yanked", "breaks saves"), "What's new" (release notes), how many game files the version replaces and how many of them are merged with the game, and the "Report a problem" button (the addon repository's Issues). The launcher installs catalog dependencies itself.

- By default the catalog shows only versions for the game's Addons API major: after a breaking API update, publish a version with a new `api_min`.
- The author sets the game releases the addon is made for with the `[addon] game` field (`game = Global-War-Dev`). Launcher labels: "for another game release" (not installed into this installation), "the game release is not specified" (the version has no `game`: visible with a warning, installation disabled), "the game release of the installation is unknown" (a gray label, installable). A published addon without the field needs a new version with `game`.

More: "[How a version gets into the catalog](../../publishing/#how-a-version-gets-into-the-catalog)".

## How do I connect a third-party catalog?

The launcher, the "Sources" tab → "Add a source": the name of a GitHub organization (`Some-Org` - the launcher takes `<organization>/index/.../index.json`) or a direct address `https://.../index.json`. First "Check", then the checkbox "I understand that the addons of this catalog are not checked" → "Add". Your own catalog is made from the `index` repository template.

- Addons of a third-party catalog are `trust = local`: their plugin loads only with the player's permission.
- The ids of official addons (`gw_*`) from a third-party catalog are not shown.

More: "[Other limitations](../../troubleshooting/#other-limitations)" (the "Sources" tab).

## Will my addon's plugin load for the player?

It depends on how the addon got into the list (`trust` in `appdata\addons.ltx`, which only the launcher sets):

| How it is installed | `trust` | Plugin |
|---|---|---|
| an official game addon | `first_party` | loads, the hash is checked against the release manifest |
| from the catalog | `index` | **does not load yet**: the catalog does not build plugins yet (and does not accept `bin\` in a package) |
| zip, a folder copy, a development folder, a third-party catalog | `local` | only after the player's consent in the launcher window ("Allow plugin" / "Without plugin"); if the DLL changed, the launcher asks again |
| `-addon_dir` or no list at all | - | loads without a check |

- With `[plugin] required = false` an addon without the plugin keeps working; with `true` it is `failed`.

More: "[Library check](../../../plugins/loading/#library-check-plugin_sha256-and-plugin_consent)".

## What does the launcher put in the addon folder, and what should I not put in the package?

The launcher writes the marker `.gw_addon.json` (where the addon came from: `index`, `zip`, `local`) into every folder it installs, and for a catalog addon the merge delta `.gw_merge\delta.json`. Both files are written only by the player's launcher: do not put them in the package (the packer does not take them either).

```
GlobalWar\addons\my_ak\
  addon.ltx
  gamedata\...
  .gw_addon.json          launcher marker: not part of the package
  .gw_merge\delta.json    delta for carrying replacements over to a new game version:
                          not part of the package
```

- In a catalog package: `addon.ltx`, `gamedata\`, `[slot.*]` set folders, the `merge\` of a compatibility patch, `README*`, `LICENSE*`, `CHANGELOG*`. Not allowed: `bin\` (the catalog does not accept plugin builds yet), `.exe`, `.dll`, `.bat` and other executable files, `catalog\`, `.db` archives.

More: "[What you need beforehand](../../publishing/#what-you-need-beforehand)".