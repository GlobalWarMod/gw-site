---
title: "Addons: publishing in the catalog"
description: "The official addon catalog is the GitHub organization Global-War-Addons. Each addon has its own repository Global-War-Addons/<id>: the catalog bot creates it from a request (the Issue \"new…"
sidebar:
  label: "Publishing in the catalog"
  order: 17
importedUpdated: 2026-11-09
---

## How a version gets into the catalog

The official addon catalog is the GitHub organization `Global-War-Addons`. Each addon has its own repository `Global-War-Addons/<id>`: the catalog bot creates it from a request (the Issue "new addon" in the `index` repository) from the template `Global-War-Addons/template` and invites the author. What to fill in the repository (`addon.ltx`, the `catalog/` card) is described in the template README.

An addon version is a GitHub Release with the tag `v<version>` and the package archives. The catalog CI checks for new releases on the [`build-index` schedule](https://github.com/Global-War-Addons/index/blob/master/.github/workflows/build-index.yml). It downloads the archives, computes SHA-256, validates the package and adds the version. GitHub may delay scheduled runs. Approval updates the index immediately. The site checks for changes separately every 30 minutes. A moderator reviews the version before publishing if it is the addon's first publication (including the first release of a recreated repository), `[capabilities]` expanded, the Lua scanner triggered, or the `type` changed. The CI does not see drafts. The `release.yml` workflow in the addon repository only checks the release assets (the report is in the Actions run summary) and cannot publish a version.

You can make a release in two ways:

- by hand — `gw_addon_tool.pyz check`, then `pack` and `gh release create` (see "[Checking without the launcher: gw_addon_tool](#checking-without-the-launcher-gw_addon_tool)" and the template README, the section "Publish a version");
- from the launcher — **author mode**: checking, packing, creating the release, and uploading the archives in one window, without Python and `gh`.

Author mode works with any GitHub repository where the token has the right to create releases — including a third-party catalog made from the `index` template (see "[Limitations and diagnostics](../troubleshooting/#other-limitations)", the "Sources" tab). The repository name is always equal to the addon id.

## What you need beforehand

- **The addon repository** on GitHub (name = `[addon] id`).
- **The addon's working folder** — what goes into the package: `addon.ltx` and `gamedata\` (and, if present, slot set folders, the compatibility patch `merge\`). It is convenient when the working folder is a clone of the repository: the repository's service files at the root do not go into the package. The exclusion list is the same for the launcher and for `gw_addon_tool.py pack` / `validate` (the template README).
- **The `catalog/` card** of the repository — in the working folder or separately (then you specify its folder in the window).
- **A GitHub token** (below).

The card icon at `catalog/icon.webp` is optional. CI checks the WebP format, the dimensions of 256 × 256 px and the file limit of 256 KiB. The Workshop saves the icon at quality 90. Use the same quality when exporting by hand. Screenshots are stored separately in `catalog/screenshots/`.

The validator rejects PNG files in the repository and release archive. Use WebP for description images. Screenshots may also be JPEG. Each screenshot can be at most 1920 px on its longest side and 1 MiB. You can include up to 10.

```
my_weapons\                  working folder = a clone of the repository
                             Global-War-Addons/my_weapons
  .git\                      not in the package: the git service folder
                             (and the .git file of a working tree or submodule)
  .github\                   not in the package: the template workflows
                             (validate.yml, release.yml)
  .gitignore                 not in the package (like .gitattributes,
                             .gitmodules at the root)
  .gw_merge\                 not in the package: the merge delta is written
                             by the player's launcher, not by the author
  .gw_addon.json             not in the package: a marker the launcher
                             writes into every folder it installs
  AGENTS.md                  not in the package: the addon development rules
                             (for agents and people)
  catalog\                   not in the package, but checked:
                             catalog.ltx, description*.md, icon.webp,
                             screenshots\
  addon.ltx                  in: id = my_weapons (= the repository name),
                             version = 1.2.0 -> a release with the tag v1.2.0
  gamedata\                  in: the addon content
  README.md                  in: only addon.ltx, README*, LICENSE*,
                             CHANGELOG* are allowed at the package root
```

If the repository (`addon.ltx` + `catalog/`) lies separately from the working folder, its `addon.ltx` must match the `addon.ltx` of the latest version's package: a different `id` or `version` gives the warning `repo_manifest_differs` ("copy it to the repository"), and unfilled template placeholders `{{...}}` in values give the error `repo_placeholder` (in the package's own `addon.ltx` — the error `package_placeholder`, which `gw_addon_tool check` shows).

## The GitHub token

You need a **fine-grained personal access token** with write access to the contents of the addon repository only. GitHub: Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token:

```
Token name         gw-addon-author                 any name: you find and
                                                   revoke the token by it later
Expiration         90 days                         lifetime; when it expires,
                                                   create a new one and set it
                                                   in the launcher
Resource owner     Global-War-Addons               the owner of the addon repository:
                                                   the catalog organization (for
                                                   your own repository - your
                                                   account). The organization may
                                                   require its administrator
                                                   to approve the token
Repository access  Only select repositories        only the addon repository:
                   -> Global-War-Addons/my_weapons
                                                   the token must not see
                                                   the others
Permissions        Repository permissions          create a release, upload and
                   -> Contents: Read and write     delete assets, read
                                                   releases. GitHub adds
                                                   Metadata: Read itself; other
                                                   permissions are not needed
```

Besides the token, your account must have the role `write` or `maintain` in the repository (the official catalog bot invites the author with `maintain`). Without it — `AUTHOR_ERR_NO_PUSH`.

If the developer's GitHub token is already set in the launcher settings, the window has the checkbox "Use the GitHub token of the launcher (the developer token)" — then you do not need a separate token (it must have the same permissions).

## Author mode step by step

The "Addons" view → the "Author mode" button. The window "Author mode: publish a version" has three blocks; "Back to addons" goes back.

1. **"1. Addon".** "Working folder of the addon", "catalog/ folder of the repo (optional)" — if `catalog/` is in the working folder, you can leave the field empty; "GitHub repository" — `owner/name` or the repository address (the official catalog — `Global-War-Addons/<id>`). "Check" shows the release tag, `api_min`, dependencies, the number and size of package files, what is not in the package, the card, and the check findings.
2. **"2. Packing".** "Compression" and "Folder for the packages (optional)", then "Check and pack". With check errors the package is not built.
3. **"3. Publishing".** The token, "Release notes (changelog of the version)" — the launcher shows them to players on update (`breaks-saves` in the first line means the version breaks saves), "Beta (pre-release)", "Keep it a draft (I will publish it on GitHub myself)". "Check access" — whether the token sees the repository and can create releases in it (a private repository gives a warning: the catalog will not download its releases). "Check the release" — what will be done, changing nothing; "Publish version" — do it. After publishing — "Open release". The "Beta" checkbox applies to a new release or draft: for an already published release it does not change the pre-release flag (the window warns; you can change it on GitHub).

"Stop" interrupts packing or publishing; a repeated run continues from the same place. Stopping does not interrupt the folder check (before packing) and the repository and token check (before uploading): the operation stops when this step ends.

Packing and publishing run in the launcher, not in the window: you can leave the window, and the work continues. The window opened again shows the same operation — the fields it was started with, the progress, and "Stop", and after the end its result or error. The result stays until a new operation is started or until the author hides it ("Hide"), changes the folder, or changes the parameters. The remembered "catalog/ folder" and "Repository" are separate for each working folder: when you pick another folder, the fields are taken from it (or are empty), not from the previous addon.

## Folder check

The launcher checks the folder by the same rules as the catalog validator, and with the same finding codes (their texts are in the window): the manifest, the package layout, file names, the `catalog/` card, images, limits. Differences from the catalog CI:

- ids `index`, `template`, `sdk`, `core` (the catalog's service repositories) — an error; ids of official addons (`gw_*` and the `reserved_ids.ltx` list) — the warning `manifest_reserved_id`: the official catalog CI will reject such an id, while a third-party one may allow it;
- the `slots/` folder (provider slot sets) is allowed;
- not checked in the launcher (the finding `ci_checks`; the CI does it after upload): the Lua scanner and `[capabilities]`, references to other addons, game file replacements and the merge delta, the card tag dictionary. `gw_addon_tool check` checks all of this before publishing (see below);
- `manifest_no_api_min`: the CI warns only if the addon has code (see "[api_min](#api_min-only-for-addons-with-code)"), while the launcher so far also warns for a content-only addon — for such an addon you can ignore the warning.

### Checking without the launcher: gw_addon_tool

`gw_addon_tool.pyz` is the author's tool in a single file: the same validator as the catalog CI, with the tags and reserved ids already inside. Download — [`https://github.com/Global-War-Addons/index/releases/latest/download/gw_addon_tool.pyz`](https://github.com/Global-War-Addons/index/releases/latest/download/gw_addon_tool.pyz) (a `.sha256` lies next to it). You need Python 3.10+ (for a zip with zstd compression — 3.14+); third-party packages and git are not needed.

```bash
# The addon's working folder + a clone of its repository (addon.ltx + catalog/):
# everything the CI will check, in one report
python gw_addon_tool.pyz check D:/mods/my_weapons --repo D:/repos/my_weapons
# The working folder is the repository clone itself (catalog/ next to addon.ltx) -
# --repo is not needed
python gw_addon_tool.pyz check D:/mods/my_weapons
# Already built package parts (in order) - the way the CI will see them
python gw_addon_tool.pyz check my_weapons-1.2.0.part1.zip \
  my_weapons-1.2.0.part2.zip --repo D:/repos/my_weapons
# The same report in JSON - for your own scripts
python gw_addon_tool.pyz check D:/mods/my_weapons \
  --format json --out report.json
```

`check` checks the package (like `validate`), the repository (like `validate-repo`), and compares the repository's `addon.ltx` with the package. The report goes by importance:

- `TEMPLATE LEFTOVERS` — first: what is left unfilled from the template (`{{...}}` in values — in the package's `addon.ltx` this is the error `package_placeholder`, a description stub, empty `tags` / `authors` / `maintainers`);
- `ERRORS` (the version will not be published), `MODERATOR REVIEW`, `WARNINGS`, `NOTES`; the `fix:` line of a finding says what to do;
- `NOT CHECKED:` — what was not checked: no `--repo`, no base game snapshot (game file replacements and the delta), no `gw_merge` (which replaced game files are merged, `game_version`, and the delta — the warning `merge_plan_unavailable`), no index config;
- the result: `RESULT: READY` (next — `pack` and the release) or `RESULT: NOT READY`; with no errors but with template leftovers — a separate line about the leftovers.

The exit code of `check`: 0 — only `RESULT: READY`; 1 — there are errors or template leftovers remain (`RESULT: NOT READY - no errors, but the card still has N template leftover(s) ...`), even if the validator counts them as warnings; 2 — the launch itself failed. For the other commands: 0 — no errors, 1 — there are errors, 2 — the launch failed.

**gw_merge.** The checks that need the text of a game file merged with the addon are handled by `gw_merge`, a utility on the engine's merge library; the tool has no copy of these rules of its own. It looks for it like this: `--gw-merge <path>`, the `GW_MERGE` variable, `PATH`, the `xray-16` build folders. Where to get it: from the game — `<game>\bin\gw_merge.exe` (it is part of the release next to the engine); for Linux — the asset `gw_merge-linux-x86_64.tar.gz` of the `xray-16` release; or build it (`cmake -S xray-16/src/utils/gw_merge -B build-gw_merge && cmake --build build-gw_merge --config Release`). You need library revision 3 or newer (`gw_merge version`); an older `gw_merge` is considered absent: `... is too old for the tools: revision N of the library, needs 3 or newer`. Without `gw_merge` the rest is checked, and these checks go to `NOT CHECKED` (the catalog CI does not reject a version without `gw_merge`, but repeats the check later).

The other commands are `validate`, `validate-repo`, `pack <folder> --out <folder outside the addon>`, `remap-textures` (the template README, the section "Check and pack locally").

### api_min: only for addons with code

`[addon] api_min` is the Addons API version that the addon's **code** was written for. Set it only if there is code: a `[lua]` section, `.script` / `.lua` scripts in the package, or `[plugin]`. A content-only addon (textures, models, sounds, DLTX, XML) does not need the field: without it the addon loads on any API version, and with it, it becomes "incompatible" after every breaking API update, although nothing in it broke. The `addon.ltx` template does not fill the field (there is a commented line with an explanation), and the CI warns with `manifest_no_api_min` only an addon with code. The compatibility rule — "[Addon manifest](../../plugins/manifest/)" and the template README, the section "Compatibility: `api_min`".

### Game releases: game

`[addon] game` holds the tags of the game releases the addon is made for: `game = Global-War-Dev`, `game = 0.5*-Beta, Global-War-Dev`, `game = Global-War-Dev >= 0.5.5-patch3`. The format, masks, limits and the list of current tags — "[Game releases: game](../../plugins/manifest/#game-releases-game)".

- Set the field in every version. The CI warns `manifest_no_game` (no field) and `manifest_empty_game` (`game =` without a value); a format error `manifest_bad_game` means the version is not published. The condition goes into the catalog index as the `games` field of the version.
- The launcher compares `game` with the release of the installed game and shows labels: **"for another game release"** — the addon is not installed into this installation (in the catalog it is hidden by the "compatible" filter and visible with "Show incompatible"); **"the game release is not specified"** — the version has no `game`: the addon is visible with a warning, and the install and update buttons are disabled; a gray label **"the game release of the installation is unknown"** — the installation has no record in the release index (for example, a developer's local engine): the condition cannot be checked, and the addon is installed.
- For an already installed addon the label is only a warning: the launcher does not switch it off, and the engine does not read the field. A local install from a zip shows the warning but does not forbid installing.
- Addons already published without the field need a new version with `game`: the new launcher does not install such addons.
- `game` does not replace `api_min`: that is a separate check of the Addons API version.

## Packing: parts and compression

- **Names:** `<id>-<version>.zip`; a package larger than 2 GiB — parts `<id>-<version>.part1.zip`, `part2.zip`, …, each no more than 2 GiB − 1 byte (the GitHub asset limit) and a whole zip on its own. `addon.ltx` is the first file in `part1`. A single file larger than a part does not fit — `AUTHOR_ERR_PART_TOO_LARGE`.
- **Reproducibility:** dates and permissions of files in the archive are fixed, names have the UTF-8 flag, large files use zip64. The same folder gives the same bytes and the same sha256: a repeated publication recognizes the archives already uploaded.
- **No extra work:** next to the archives, `pack.json` with the folder fingerprint is written. If the folder has not changed, the archives are not rebuilt ("The folder has not changed — the archives packed before are used.").
- **Check after packing:** the finished parts are checked by the catalog rules (`AUTHOR_ERR_CHECK`). An error or "Stop" during packing deletes the parts already written.
- **Where to:** `<folder for the packages>\<id>-<version>\`; if not specified — the `addon-author` folder in the launcher data. The launcher will not accept a folder inside the addon folder: on the next packing the archives would get into the package.

**Compression:**

| Option | When to choose |
|---|---|
| deflate (default, level 6) | almost always: any archiver opens the zip, and the catalog's local validator (`gw_addon_tool`) checks it on Python 3.10+ |
| zstd (level 3) | the package packs and unpacks faster and is usually smaller. The player's launcher and the catalog CI accept it, but the catalog's local validator needs Python 3.14+, and not every archiver opens a zip with zstd |
| no compression (stored) | data that barely compresses (for example, `ogg`): packing is faster, the size is almost the same |

## Publishing: a draft first

Before publishing, the launcher checks: the repository exists and the token sees it (`AUTHOR_ERR_REPO_NOT_FOUND`), the token has write access (`AUTHOR_ERR_NO_PUSH`), the repository name equals the addon id (`AUTHOR_ERR_REPO_NAME`; a renamed repository is recognized by its real name on GitHub). The archives must not change after packing (`AUTHOR_ERR_LOCAL_CHANGED` — build the package again).

The order of publishing a new version:

1. There is no release `v<version>` — a **draft** with this tag is created; if a draft already exists, it is continued.
2. The archives are uploaded. After upload, each one is compared with the local one by size and sha256; if it does not match, the uploaded one is deleted (`AUTHOR_ERR_UPLOAD_MISMATCH`), and you run the publication again.
3. Only when all parts are uploaded and verified, the draft is published (without "Keep it a draft"). So the catalog CI never sees a release with an incomplete set of parts.

A repeated run after a network failure or "Stop": archives with the same sha256 are skipped ("uploaded already"), partly uploaded ones are replaced, and in the draft the archives of a different split of the same version are deleted (there was one `.zip`, now there are parts, or the other way round). Other release assets that are not package archives are not touched. Empty notes do not erase notes written on GitHub. Read and delete requests are repeated on GitHub server errors (5xx).

"Check the release" shows the same plan in advance: the state of the release ("no release — a draft will be created", "a draft exists — it will be continued", "the release is published already") and what will happen to each archive ("upload", "uploaded already", "replace", "remove", "differs from the published one") with the reason.

## Changing a published release

The launcher **never silently changes** a published release:

- the same archives — "This version is published with the same archives already — nothing to do";
- different archives — the refusal `AUTHOR_ERR_PUBLISHED_CHANGE`, the release is not touched.

Why: the catalog CI watches the assets of published versions (id, size, modification time). If a version has already been accepted (it is in the catalog or under moderation), and its asset was replaced or deleted, the catalog **yanks the version** (`yanked`) and opens an Issue for moderators: players no longer install it. The fix is a new version (`1.2.1`, tag `v1.2.1`).

The checkbox "Allow changing a release already published" lifts the ban for one publication, after confirmation in the window "Change a published release?". It is needed in one case: the catalog validator **rejected** the version (an Issue with the report in the addon repository), and the fixed package can be uploaded into the same release — the CI will check it again. This works only if the repository has GitHub immutable releases turned off: with them the assets of a published release do not change at all, and GitHub will refuse. The official catalog recommends turning them on at the organization level — then a rejected version is fixed the same way as an accepted one: by a new version. The checkbox is reset after publishing and when the folder or packing parameters change.

## Where the token is stored

- Without "Remember the token" — only in memory, until the launcher is closed.
- With "Remember the token" — the file `addon-author\token` in the launcher data folder:
  - Windows — encrypted with DPAPI for the current Windows user: another user or another computer cannot decrypt it;
  - Linux and macOS — **not encrypted**, only masked; the file is accessible only to your user (permissions `0600`). The window says so, and the checkbox there is off by default.
- The window shows only the masked token. "Forget" also deletes the saved file.
- If the token leaks — revoke it on GitHub (Settings → Developer settings → Fine-grained tokens) and set a new one.

## Errors

| Code | What happened | What to do |
|---|---|---|
| `AUTHOR_ERR_BUSY` | packing or publishing is already running (the window then shows it). The result of a finished operation does not get in the way of a new one — it is just replaced | wait for the end or "Stop" |
| `AUTHOR_ERR_INTERRUPTED` | the operation broke off with no result (a launcher failure, details are in the log) | run again |
| `AUTHOR_ERR_NOT_PACKED` | publishing without a built package | "Check and pack" |
| `AUTHOR_ERR_PACK` | packing failed (including a folder for packages inside the addon folder). If it refuses before writing archives, the empty folders this packing created (`<id>-<version>` and missing parent ones) are deleted; folders that existed before it are not touched | the reason is in the error text |
| `AUTHOR_ERR_PART_TOO_LARGE` | one file is larger than a part (2 GiB) | split or compress the file |
| `AUTHOR_ERR_CANCELLED` | "Stop" was pressed | run again: it continues from the same place |
| `AUTHOR_ERR_CHECK` | the built archives failed the check | fix by the findings and pack again |
| `AUTHOR_ERR_NO_TOKEN`, `AUTHOR_ERR_AUTH`, `INVALID_TOKEN` | there is no token; GitHub did not accept it (expired, revoked); invalid characters | set a new token |
| `AUTHOR_ERR_TOKEN_POLICY` | the organization does not accept the token: a fine-grained token is waiting for approval by the organization administrator or its lifetime is longer than allowed; a classic token needs SAML SSO authorization | wait for approval, create a token with a shorter lifetime, or authorize SSO; details are in the error text |
| `AUTHOR_ERR_REPO_NOT_FOUND` | the repository does not exist or the token cannot see it | check the name and the token's "Repository access" |
| `AUTHOR_ERR_NO_PUSH` | the token has no right to create releases | "Contents: Read and write" on the token and the `write` / `maintain` role on the account |
| `AUTHOR_ERR_BAD_REPO`, `AUTHOR_ERR_REPO_NAME` | not `owner/name`; the repository name is not equal to the addon id | fix the field or `[addon] id` |
| `AUTHOR_ERR_NETWORK`, `AUTHOR_ERR_GITHUB` | a network error or a GitHub error response | run again: the upload continues |
| `AUTHOR_ERR_PUBLISHED_CHANGE` | the release is published and the archives are different | release a new version (see above) |
| `AUTHOR_ERR_UPLOAD_MISMATCH` | the uploaded file did not match the local one, and it was deleted | run the publication again |
| `AUTHOR_ERR_LOCAL_CHANGED` | the archives changed after packing | pack again |

## Limitations

- The operation state lives until the launcher is closed: after a restart the window opens clean (the built package is reused if the folder has not changed).
- Replacing an archive in an already published release (with the checkbox) is a delete and a new upload: between them the release does not have this archive.
- There is no "Create addon from template" in the launcher: the repository is created by the catalog bot from a request, and the author prepares the working folder.
- What the launcher does not check (the Lua scanner, references to other addons, game file replacements, the delta) is checked by the catalog CI: errors will come as an Issue in the addon repository after publishing. Before publishing — `gw_addon_tool check` (see above).
