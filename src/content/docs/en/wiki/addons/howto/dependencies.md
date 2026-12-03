---
title: "How to: dependencies, order, and versions"
description: "Short answers about links between addons and releasing new versions: how to require another addon, load after it, make a library, and update without breaking players' saves."
sidebar:
  label: "Dependencies and versions"
  order: 93
importedUpdated: 2026-11-15
---

## How do I specify that my addon needs another addon?

Use the `depends` field in `[addon]`: ids separated by commas, and each can have version conditions. Without the dependency (or with an unsuitable version), your addon gets `failed` and does not load. A dependency always loads before you.

```ini
[addon]
id      = my_weapons_pack
version = 1.0.0
type    = content
;   gw_npc             - needs the gw_npc addon of any version
;   my_lib >=1.2.0     - needs my_lib 1.2.0 or newer
;                        (the needed functions appeared in 1.2.0)
;   my_textures >=2 <3 - any 2.x.x: in 3.0.0 the author will rename files
depends = gw_npc, my_lib >=1.2.0, my_textures >=2 <3
```

| Situation | Reason in `addon_list` |
|---|---|
| there is no dependency | `missing dependency '<id>'` |
| the dependency is turned off in the launcher | `dependency '<id>' is disabled` |
| the dependency itself is `failed` | `dependency '<id>' failed (<её причина>)` |
| the version does not fit | `dependency '<id>' is version 1.1.0, needed: my_lib >=1.2.0` |

- Operators: `>=`, `>`, `<=`, `<`, `=`. A `depends` syntax error is a manifest error, and the addon is `failed`.
- `depends` does not check whether the dependency's **plugin** loaded (when its `required = false`): check that yourself (`plugins.has`).

More: [Dependencies: depends](../../../plugins/manifest/#dependencies-depends)

## How do I make a library addon for other addons?

Use `type = library`, put the shared code in a module with the `<id>_` prefix, and other addons add it to `depends` and call the module's functions directly. The library itself changes nothing in the game.

```ini
; my_lib\addon.ltx
[addon]
id      = my_lib
version = 1.2.0
type    = library              ; a library for other addons
api_min = 0.1.0                ; has code
```

```lua
-- my_lib\gamedata\scripts\my_lib_api.script - the library's public functions.
-- The module loads on the first call to my_lib_api.<function>()
-- from any script.

-- Distance from the actor to an object in meters; nil - there is no actor yet
function distance_to_actor(obj)
  if not db.actor then
    return nil
  end
  return db.actor:position():distance_to(obj:position())
end
```

```ini
; the consumer's addon.ltx: the distance_to_actor function appeared in my_lib 1.2.0
[addon]
depends = my_lib >=1.2.0
```

- If the library's Lua part (`[lua] entry`) failed in this state, `on_load` of addons that depend on it is not called (`dependency <id> failed`).
- The library's functions are its public API: renaming them or changing arguments breaks consumers, and is a reason to raise MAJOR (see the versions section below).
- For a library plugin used by other plugins, use services: `service_register` / `service_get`.

More: [The addon section](../../../plugins/manifest/#the-addon-section), [Plugin services](../../../plugins/api/services/)

## Can I make an optional dependency?

There is no separate key. Combine `load_after` (go after the addon if it exists) with a check in code: whether its Lua part works, and whether its section or plugin function exists.

```ini
[addon]
id         = my_balance
version    = 1.0.0
type       = script
api_min    = 0.1.0
; no realism_pack - not an error, the line simply has no effect
load_after = realism_pack

[lua]
entry      = my_balance_main
```

```lua
-- my_balance\gamedata\scripts\my_balance_main.script
function on_load(ctx)
  -- realism_pack with a Lua part: its on_load has already run
  -- if it comes earlier in the order (load_after)
  if addons.is_loaded("realism_pack") then
    utils.debug("[addon:%s] realism_pack found: compatibility mode", ctx.id)
  end
end

function on_game_start()
  -- Check a content-only addon by its section
  -- (it has no Lua part, is_loaded will return false)
  if system_ini():section_exist("realism_medkit") then
    utils.debug("[addon:my_balance] realism medkit is there")
  end
end
```

- For another addon's plugin, use `plugins.has("<id>.<функция>")`.
- If the dependency addon publishes an API through `addons.export`, the check and access take one line: `local lib = addons.import("<имя>")`, where `nil` means there is no dependency (see "[Cross-addon API](../../lua_api/#export-and-import)"). The same goes for a library: instead of a global module `my_lib_api`, you can hand out a table through `addons.export` — then the library's `addon_reload` replaces the functions for all importers.
- The full list of addons in the game is `addons.list()` / `addons.get(id)`.

More: [Order: load_after](../../../plugins/manifest/#order-load_after), [Lua parts of addons](../../lua_api/#addon-lua-parts)

## How do I make my addon load after another one?

`load_after = <id>, ...` is a soft order: go after the listed addons if they are installed and working. There is one addon order for everything: file layers (the lower one in the order wins for the same file), DLTX / XMLOverride patches (the one applied later wins), `on_load` calls, and plugin loading.

```ini
[addon]
id         = my_balance
version    = 1.0.0
type       = content
; my_balance will win in shared files and patches
load_after = realism_pack, weapons_overhaul
```

- `depends` is stronger than `load_after`; the player's `pair:` rule in `appdata\addons.ltx [conflicts]` is stronger than both.
- Lua registries (`addons.register_*`) are the opposite: with the same name, the **first** registration wins, that is, the addon higher in the order.
- Do not use `depends` only for ordering: without that addon, yours becomes `failed`. Use `depends` when the addon really does not work without it.

More: [Addon order](../../layout/#addon-order)

## How do I declare that my addon is incompatible with another one?

Use the `conflicts` field, with the same syntax as `depends`. The **launcher** enforces it: it rejects installing the pair (`ADDONS_ERR_CONFLICT`) in both directions. The engine does not enforce the field yet and only writes a warning.

```ini
[addon]
id        = my_hud
version   = 1.0.0
type      = ui
; old_menu before 2.0.0 breaks our HUD, from 2.0.0 it is compatible
conflicts = other_hud, old_menu <2.0.0
```

- If the incompatibility is solved by merging edits rather than by forbidding, use a compatibility patch (`[addon] patches`).

More: [Reserved fields](../../../plugins/manifest/#reserved-fields), [Compatibility patch](../../../plugins/manifest/#compatibility-patch-patches)

## Does my addon need api_min?

Only if the addon has code: `[lua]`, `.script` / `.lua` scripts, or `[plugin]`. A content-only addon (textures, models, sounds, DLTX, XML) does not need the field: with it, the addon would become "incompatible" after every breaking API update.

```ini
[addon]
api_min = 0.1.0    ; the Addons API version the code is written for; currently 0.1.0
```

- Compatibility: the same "major" as the engine (before 1.0, the `0.x` pair), and not newer than the engine. Otherwise the addon is `failed`: `needs Addons API ...` or `built for Addons API ...`.
- The catalog warns `manifest_no_api_min` if there is code but no field.

More: [api_min: only for addons with code](../../publishing/#api_min-only-for-addons-with-code); for the versioning policy and changelog, see "[What's new in the Addons API](../../changelog/#which-api_min-to-write)".

## How do I number addon versions?

`version` is three numbers, `MAJOR.MINOR.PATCH`, with no suffixes (`1.0.0-beta` is not allowed). Other addons write conditions in `depends` by this version, and a catalog release gets the tag `v<version>`.

| What changed | Which number to raise | Example |
|---|---|---|
| fixes, no new features | PATCH | `1.2.0` → `1.2.1` |
| new functions, sections, items; old things work as before | MINOR | `1.2.1` → `1.3.0` |
| functions, files, or sections that other addons rely on were renamed or deleted | MAJOR | `1.3.0` → `2.0.0` |

- A version that does not follow the scheme gives only a warning, but version conditions in other addons' `depends` on your addon are never met.
- A published release is not changed: a fix is a new version (`1.2.1`). The catalog revokes replaced archives of an accepted version.

More: [The addon section](../../../plugins/manifest/#the-addon-section), [Changing a published release](../../publishing/#changing-a-published-release)

## How do I update an addon without breaking players' saves?

Store your data in the save under your own key with a format number, and read the old format on load. Do not rename or delete sections of items and NPCs that are already in players' saves.

The easiest way is `addons.state(id, {version, default, migrate})`: the base game stores the addon's block with a format number, calls `migrate` for an old save, and does not lose data if the migration fails. See "[Saving an addon in the save](../../lua_api/#addon-data-in-the-save)". Below is the same with your own `save_state` / `load_state`.

```lua
-- my_hunt_main.script: the addon's data in the save.
-- The m_data key is the addon id, ver is the data format number
local DATA_VERSION = 2
local state = {kills = 0, given_at = nil}

function on_game_start()
  RegisterScriptCallback("save_state", function(m_data)
    m_data.my_hunt = {
      ver      = DATA_VERSION,
      kills    = state.kills,
      -- CTime is an engine object: into the save only through a table
      given_at = state.given_at and utils.CTime_to_table(state.given_at)
    }
  end)
  RegisterScriptCallback("load_state", function(m_data)
    -- no key: the save was made before the addon was installed
    local d = m_data.my_hunt or {}
    if (d.ver or 1) < 2 then
      d.kills = d.count                -- in format 1 the field was called count
    end
    state.kills = d.kills or 0
    state.given_at = d.given_at and utils.CTime_from_table(d.given_at)
  end)
end
```

- A value the save cannot write (userdata, a function, a coroutine) is dropped from the save entirely by its key with the error `ERROR! [save] ... it is dropped from the save`. Store only tables, numbers, strings, and booleans.
- An item with a deleted or renamed section from an old save is skipped (`~ [save] object ... of unknown section ... skipped`) along with its contents. An object of a base game section that you edit with a patch loads as usual.
- A plugin stores the format number in `data_version` (`save_version()` of `gwp::Plugin`); a location pack raises `save_compat`.

More: [Saves](../../saves/#what-an-addon-leaves-in-a-save), [Data in the save (plugin)](../../../plugins/api/save/#data-version), [Pack and saves](../../location_packs/#the-pack-and-saves)

## What happens to a save if a player turns off my addon?

The save loads: objects of the addon's sections are skipped along with their contents, and `save_state` data stays as keys that nobody reads. A save does not load only without a location pack or a `save_bound` slot provider. Clean up data by object ids on the `on_save_objects_skipped` event.

More: "[Can an addon break saves?](../faq/#can-an-addon-break-saves)", "[How do I store data by object ids?](../lua_events/#how-do-i-store-data-by-object-ids)"
