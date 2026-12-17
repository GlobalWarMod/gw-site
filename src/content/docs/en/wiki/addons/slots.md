---
title: "Addons: slots"
description: "A slot is a subsystem that has exactly one working variant at a time: the main menu, the PDA, the weather, the game world. The variants are called providers. The base game is the core provider of each…"
sidebar:
  label: "Slots"
  order: 14
importedUpdated: 2026-11-23
---

## What a slot is

A slot is a subsystem that has exactly one working variant at a time: the main menu, the PDA, the weather, the game world. The variants are called **providers**. The base game is the `core` provider of every slot: its files are in the regular gamedata, and choosing `core` means "overlay nothing".

An addon provider brings a **set**: a separate `gamedata\` folder that is overlaid on the game only while this provider is selected. A provider that is not selected is invisible to both the file system and Lua. So several addons can offer their own main menu without conflicts: the player chooses one.

How it differs from a regular file replacement:

| | Shared content `gamedata\` | Provider set |
|---|---|---|
| When it is overlaid | always, while the addon works | only while the provider is selected |
| Where it is in the stack | in addon order | above the shared content of any addon |
| Conflict with another addon | yes, the lower one in the order wins | with another provider of the same slot: no, only one is selected. With shared content: the set is above. Sets of **different** slots from different addons with the same file conflict like regular replacements (see "[File replacement and conflicts](../files/)") |

## Slot catalog

The base game slots are declared in `gamedata\configs\misc\slots\slots.ltx`. The engine reads the file once at startup, before the addons are mounted: replacing `slots.ltx` and `mod_slots_*.ltx` patches from an addon are not supported, and the log gets the warning `~ [addon:<id>] ...configs\misc\slots\<file>: the catalog of the slots is read before the content of the addons is mounted ...`. An addon declares its own slots in the manifest (see below).

```ini
; configs\misc\slots\slots.ltx
; slot id: a-z 0-9 _ and "." between the parts
[ui.cursor]
; id of the name string; by default st_slot_<slot> with "_" instead of "."
name       = st_slot_ui_cursor
; menu (default) - switched on the fly in the main menu,
;   during a game the choice waits until you leave to the main menu;
; live - switched at once, both in the menu and during a game, without a Lua restart
;   (only a set made of interface files, see "Live slot switching");
; restart - the choice takes effect at the next start of the game
apply      = live
; true - the provider is remembered in the save, the save loads with the same one;
; the slot is not switched during a game
save_bound = false
; preview texture of the base variant (core) in the options, without .dds;
; no file - noise. The preview of an addon variant is the preview key in [slot.<slot>]
preview    = ui\slots_preview\ui_cursor
```

`save_bound` together with `apply = restart` or `apply = live` is not supported: the slot is treated as `menu`.

### Variants of a slot by the base

Besides `core`, the base may give a slot variants of its own — for example `ui.hud` has two: `relic` and `aurelius` (a HUD the scripts of the base draw over the standard one). They are not addons: a section `[<slot>.provider.<id>]` in the same `slots.ltx`, and such a variant has no file set.

```ini
; configs\misc\slots\slots.ltx
[ui.hud.provider.relic]
; the name string id; the default is st_slot_provider_<id>
name        = st_slot_ui_hud_relic
; the description string id for the "Details" window (optional)
description = st_slot_ui_hud_relic_desc
; the preview texture without .dds, 4:3 - a file in the base gamedata\textures\ (optional)
preview     = ui\slots_preview\ui_hud_relic
```

- In the options list such a variant stands next to `core` and the providers of addons, it is chosen and stored the same way (`appdata\addons.ltx [slots]`, `-slot ui.hud=relic`, `addons.slot_select`), and the details window marks it as "Built into the game".
- It has no keys besides `name`, `description` and `preview` (the engine logs `~ [slots] ...: '<key>' is not read for a provider of the base ...`): it brings no files and has no `entry`. The scripts of the base read the choice — `addons.slot_active("<slot>")` — and learn about a switch from `ui_on_slot_live_applied`.
- A variant id equal to `core` is refused; `[world.provider.*]` is ignored — the providers of the world are location packs. An addon with the same provider id does not get into that slot (`~ [addon:<id>] [slot.<slot>]: the slot has a provider of the base with this id already, ignored`).

Base game slots. The engine does not check which files are in a set: it overlays the whole set folder. The "Purpose" column describes the convention for what to put into a provider set.

| Slot | Purpose | `apply` | `save_bound` |
|---|---|---|---|
| `world` | the game world: a location pack (see "[Location packs](../location_packs/)") | menu | yes |
| `world.weather` | weather: `environment\weathers\*.ltx` cycles, weather effects, binding of the weather to levels | menu | yes |
| `world.sky` | sky and lighting | menu | |
| `audio.ambient` | level ambient | menu | |
| `audio.music` | music in the game | menu | |
| `ui.main_menu` | main menu: XML, scripts, background, buttons, language flags | menu | |
| `ui.menu_music` | main menu music | menu | |
| `ui.new_game` | new game window: categories and modes (`gw_new_game.script`, `gw_new_game.xml`, `gw_meatgrinder.xml`, `gw_survival_menu.xml`), the own-war window with the faction and sector choice (`ui_mm_faction_select.script`, `ui_mm_faction_select*.xml`) | menu | |
| `ui.options` | settings window | menu | |
| `ui.loading_screen` | loading screen | menu | |
| `ui.pda`, `ui.pda_map`, `ui.pda_tasks`, `ui.pda_war` | the PDA, its map, quests and journal, the war of factions | live | |
| `ui.inventory`, `ui.talk`, `ui.upgrade` | inventory and trade, dialogs, upgrades | live | |
| `ui.hud` | HUD without the minimap (`maingame.xml`, `motion_icon.xml`, etc.) | live | |
| `ui.minimap` | HUD minimap (`zone_map.xml`, `zone_map_16.xml` and its textures); separate from `ui.hud` | live | |
| `ui.crosshair`, `ui.scopes`, `ui.messages` | crosshair, optics, messages and news | live | |
| `ui.detector`, `ui.hints` | detector, hints | menu | |
| `ui.statistic`, `ui.icons` | statistics, icon atlases | live | |
| `ui.keybinding`, `ui.faction_editor` | key bindings window, Faction Editor | menu | |
| `ui.cursor` | cursor | live | |
| `ui.fonts`, `ui.intro` | fonts, intro | restart | |

Weather (`world.weather` and the shared content of addons): on every content change in the main menu (and when the content is mounted at startup) the engine rebuilds the names of the cycles and weather effects from the layers and rereads `environment\ambients.ltx`, `sound_channels.ltx` and `effects.ltx`. So new weather cycles from an addon and from a provider set work right after the change. The content does not change inside a loaded level; if a change still arrives while a level is loaded, the weather is not reread (`! [weathers] the content changed while a level is loaded: the weathers are not read again`).

The list in the game is the console command `slot_list`.

## Slot provider

An addon becomes a provider with a `[slot.<slot>]` section in `addon.ltx`. Use a separate variant section for each additional choice in the same slot.

```ini
[addon]
id      = my_menu
version = 1.0.0
type    = ui

[slot.ui.main_menu]
; id of the provider name string in the choice window; the addon id by default
name        = st_my_menu_name
; id of the description string (optional)
description = st_my_menu_desc
; preview texture without .dds, 4:3 (optional): shown in the options in
; the slot row and in the details window; no file - noise
preview     = ui\my_menu_preview
; set folder inside the addon: it has gamedata\. By default slots\<slot>\
files       = slots\ui.main_menu\
; Lua module: <entry>.on_slot_active(slot, provider), see below
; (optional)
entry       = my_menu_slot
; Lua module of the panel in the details window ("Details" button in
; the options) in the shared gamedata\scripts\, see below (optional)
panel       = my_menu_panel
```

```
my_menu\
  addon.ltx
  gamedata\                          shared content: overlaid always
    configs\text\rus\st_my_menu.xml  name and description of the provider -
    configs\text\eng\st_my_menu.xml  here: the choice window shows them
                                     while the provider is not selected yet and its
                                     set is not mounted
    textures\ui\my_menu_preview.dds  the preview is here too, for the same reason
  slots\ui.main_menu\gamedata\       set: overlaid only while
                                     the provider is selected
    configs\ui\ui_mm_main.xml
    scripts\my_menu_slot.script
```

- The shared content of a provider is overlaid **always**. Put there only what is needed before the choice (strings, preview); everything that changes the subsystem goes into the set.
- `files` is a path inside the addon: no drive, no leading `\`, no `..`. A wrong path means the provider is not accepted (`! [addon:<id>] [slot.<slot>] files = ...: a folder inside the addon is expected, the provider is ignored`). If the folder `<files>gamedata\` does not exist, the provider is accepted but brings nothing (a warning).
- `entry` and `panel` with an invalid name are skipped with a warning (`~ [addon:<id>] [slot.<slot>] panel = ...: not a Lua module name (A-Z a-z 0-9 _), ignored`).
- `entry` and `panel` are modules of **the addon itself**: the file `scripts\<module>.script` must be served by a layer of this addon (the shared `gamedata\` or its set), and the file must not replace a script of the base game or of another addon. Otherwise the module is not used, so that the code of the base game or of another addon never runs on behalf of the provider: `! [addon:<id>] <slot>=<provider>: [slot.*] entry = <module> is not a module of the addon (...), it is not used` (for `panel` it is the same with `<slot>|<provider>`). Write module names in lower case and with the `<id>_` prefix: the file is found regardless of case, but the Lua module is named exactly as written in `addon.ltx`. The catalog validator checks that the modules are in the package: `slot_entry_missing`, `slot_panel_missing`.
- An unknown slot gives `~ [addon:<id>] [slot.<slot>]: no such slot (console slot_list), ignored`. `[slot.world]` does not work: the providers of the world are location packs (`type = location`).
- Only a working addon can be a provider. If the required plugin of an addon did not load in this run, its providers cannot become active, and the slot stays on `core`.
- The plugin and `[lua] entry` of a provider addon work only while at least one of its providers is active (see "[Addon types](../layout/#addon-types)"). If none of its `[slot.*]` sections became a provider (unknown slot, wrong `files`, etc.), the addon works as a regular one: the plugin loads at startup, and `[lua] entry` is called in every Lua state.

Samples: `GlobalWar\addons\tests\test_slot` (a provider of `ui.main_menu`), `test_weather` (a provider of `world.weather`).

### Multiple choices from one addon

A pack can add more choices to a single slot with `[slot.<slot>.variant.<key>]`. For example, an addon with `id = gwd_cursors` can offer two cursors.

```ini
[slot.ui.cursor]
name = st_perimeter
preview = ui\gwd_cursors\perimeter

[slot.ui.cursor.variant.frost]
name = st_frost
preview = ui\gwd_cursors\frost
```

The first choice keeps the ID `gwd_cursors` and uses `slots\ui.cursor\gamedata\`. The second has the ID `gwd_cursors__frost` and uses `slots\ui.cursor.variant.frost\gamedata\`. The optional `files` key overrides the folder as usual. Put translations and previews in the shared content. Only the chosen set is mounted. Older engines recognize only the plain section.

Use lowercase ASCII letters, digits and single underscores in the key. It cannot start with an underscore. The full provider ID must fit in 64 characters and must not match an addon ID or another provider of the slot. An exact declared slot name takes precedence over interpreting a variant suffix. The `world` slot still uses location packs.

Pass the full provider ID to `addons.slot_select`. The same ID appears in `addons.slot_active`, callbacks and the saved choice. The addon owns every variant and its Lua modules. Read `provider.owner` to identify it.

## Own slots of an addon

An addon can declare a slot for its own subsystem. For example, a UI library can declare a theme slot, and other addons provide themes.

```ini
; addon.ltx of the addon my_ui_lib
[slots_declare]
; <addon id>.<name> = <id of the name string>[, save_bound][, restart][, live]
my_ui_lib.theme = st_my_ui_lib_theme_slot
my_ui_lib.state = st_my_ui_lib_state_slot, save_bound
```

- The slot id must start with `<addon id>.`; otherwise there is a warning and the slot is not declared.
- Flags: `save_bound`, `restart`, `live`. `save_bound` together with `restart` or `live` is not supported (both are dropped), `restart` with `live` too (`live` is dropped). An unknown flag gives a warning.
- The `live` flag makes the slot live (like `apply = live` for base game slots): providers of the slot whose set contains only interface files and which have no `entry` and no plugin are switched without a Lua restart, see "[Live slot switching and choosing during the game](#live-slot-switching-and-choosing-during-the-game)". A slot with `live` and a provider that does not fit it work as a regular slot.
- A slot with an id that is already taken is not declared.
- In the log: `* [slots] my_ui_lib.theme declared by addon 'my_ui_lib'`.
- Providers declare `[slot.my_ui_lib.theme]` in their manifests, as for base game slots.

Sample: `GlobalWar\addons\tests\test_lua_errors_slot`.

## Choosing a provider

The provider for a game launch is determined like this:

1. the launch key `-slot <slot>=<provider>`: for this launch only, it can be repeated for different slots;
2. `appdata\addons.ltx`, section `[slots]`: `<slot> = <provider>`;
3. otherwise `core`.

If the chosen provider is not installed or does not work, the result is `core` and the warning `~ [slots] <slot>: ... chose '<id>', it is not installed or does not work - core`.

Where the player chooses:

- **the game:** main menu or game menu → "Options" → the "Appearance" section at the end of the tab. The `ui.*` slots (except `ui.menu_music`) and addon slots by default are on the "Interface" tab, `audio.*` and `ui.menu_music` are on "Sound", `world.*` (except `world` itself) are on "Weather". Every slot has its own row, even if it has only the base variant (then it says "Standard only" and the list is unavailable). The row has: the slot name, the list of variants (the base game and addons), under the name when the choice takes effect, and on the right the preview of the variant selected in the list. The "Details" button (present for slots with more than one variant) opens the details window: the variant description, the addon and version, the addon panel (see "[Provider panel](#provider-panel)"). The choice is applied with the "Apply" button of the settings window. A `save_bound` slot is locked during a game (the row is unavailable, "Main menu only"). The `world` slot is not shown in the options;
- **the launcher:** the "Appearance (variants from addons)" screen: the same choice without launching the game, it writes `[slots]`; `world` is only shown;
- **the console** (both in the main menu and during a game; the choice is handled the same way as `addons.slot_select`, see below):

  ```
  slot_list
      - slots and their providers: * - active, > - chosen for the next launch
  slot_select ui.main_menu my_menu
      - choose a provider
  slot_select ui.main_menu core
      - return the base game
  ```

- **Lua:** `addons.slot_select(slot, provider, action)` (see "[Reference](../lua_api/#slots)").

A choice made in the game is written to `appdata\addons.ltx [slots]` and kept between launches. Switching a `menu` slot in the main menu is done on the next menu frame: the layers are rebuilt, Lua restarts, the menu is built again. Several slots are switched by one procedure. A live slot (`apply = live`) is switched without a Lua restart, and during a game the slots that cannot be switched live wait until you leave to the main menu; details are in "[Live slot switching and choosing during the game](#live-slot-switching-and-choosing-during-the-game)". A `restart` slot only records the choice: `- [slots] <slot> = <provider>: takes effect at the next start of the game`.

For the `world` slot, `slot_select world <pack>` is the same as switching the pack (`core` is the built-in pack).

## Live slot switching and choosing during the game

A regular slot switch (`apply = menu`) rebuilds the layers and restarts Lua: this takes seconds and loses the state of the windows. The interface does not need that, so a slot can be **live** (`apply = live`): the switch only swaps the interface files and builds the interface again, while the Lua state (modules, `on_load`, subscriptions) stays. A live switch works both in the main menu and during a game.

Live slots of the base game: `ui.pda`, `ui.pda_map`, `ui.pda_tasks`, `ui.pda_war`, `ui.inventory`, `ui.talk`, `ui.hud`, `ui.minimap`, `ui.statistic`, `ui.upgrade`, `ui.scopes`, `ui.crosshair`, `ui.messages`, `ui.icons`, `ui.cursor`. An addon makes its own slot live with the `live` flag (see "[Own slots of an addon](#own-slots-of-an-addon)").

**When a provider takes part in a live switch.** At startup the engine marks a provider as "live" (`live_ok`) if all of the following are true:

- the slot has `apply = live` (or the `live` flag);
- the provider set consists only of files under `configs\ui\`, `textures\ui\` and `textures\map\` (HUD and map textures), in any letter case;
- the `[slot.<slot>]` section has no `entry` (it works only in a new Lua state);
- the addon has no plugin;
- the addon has no `[lua] entry` without shared content (`<addon>\gamedata\`): such a Lua part works only while the provider is active and is loaded in a new Lua state;
- the set folder was read completely.

A provider that does not fit stays working, but it is switched like a regular slot (in the menu with a Lua restart, in the game after leaving to the menu), and the log gets the warning `~ [addon:<id>] [slot.<slot>]: the set is not UI only (...)`. A provider without a set of files (only strings and a preview) fits. For a live switch **both** providers must fit: the previous active one and the new one; `core` always fits. If your set puts scripts, strings or configs outside `configs\ui\`, it will not be live.

**What happens on `addons.slot_select(slot, provider, action)`** (the same for the console `slot_select`, `gw_slots.slot_select` and `addon_slots.select`):

| Slot and providers | In the main menu without a game | During a game |
|---|---|---|
| `apply = live`, both providers are live | on the next frame, without a Lua restart | the same: on the next frame |
| another slot (`apply = menu`, or a provider is not live) | on the next menu frame, Lua restarts | the choice is recorded and waits until you leave to the main menu (a deferred request), then goes as a regular switch in the menu |
| `apply = restart` | the choice is recorded, it takes effect at the next launch | the same |
| `save_bound` | like a regular switch in the menu | refused: `false`, the log gets `! [slots] select ...: a slot bound to the save, only in the main menu, without a game` |

- The choice is always written to `appdata\addons.ltx [slots]`, including a deferred one: if you close the game without leaving to the menu, the next launch starts with it.
- A new choice for the same slot replaces the previous request (live or deferred). Choosing the provider that is already active just cancels the request.
- A deferred request is visible in `addons.slots()[slot].deferred` (the provider id or an empty string) and in `addon_slots.deferred(slot)` (this is an engine export, use `addons.slots()`). A deferred switch runs when the player has left to the main menu and it has been shown for a couple of frames.
- `slot_select` returns `true` if the request is accepted; whether it is applied at once is decided by the table above.

In the options, under the name of every slot row, it says when the choice takes effect: "Changes at once", "Menu will reload", "After leaving to menu", "After a restart" or "Main menu only" (for a `save_bound` slot during a game).

**What is rebuilt on a live switch.** The layers with files are rebuilt; configs, strings and Lua are not reread. The engine rebuilds the UI texture descriptions and colors, the HUD with the minimap, the PDA, the inventory, dialogs, map spots, scopes and the cursor; the main menu is rebuilt on its nearest frame. A window held by Lua (for example, your window over the HUD) keeps the old picture until you recreate it; there is a callback and an event for that.

**Callback and event.** After the switch the engine calls `gw_slots.on_slots_live_applied(slot, provider, action, ok)` (once per request, in the same Lua state): `slot` and `provider` are the slot and provider ids, `action` is the string from `slot_select`, `ok` means the provider really became active (`false` if the set did not mount). In response the base game sends the script event `ui_on_slot_live_applied(slot, provider, ok)`. Addons with their own windows need the event:

```lua
-- my_hud_widget_main.script (the [lua] entry of the addon)
-- The addon window over the HUD: its pictures stayed old after the slot switch,
-- so the window must be created again.

function on_load(ctx)
  -- subscribe to the event; Lua registrations are removed automatically at the end of the state
  RegisterScriptCallback("ui_on_slot_live_applied", on_slot_live_applied)
end

-- slot - slot id ("ui.hud"), provider - id of the new active provider
-- ("core" - the base game), ok - true if the provider became active
function on_slot_live_applied(slot, provider, ok)
  -- we care about the slots whose files we use: HUD and minimap
  if slot ~= "ui.hud" and slot ~= "ui.minimap" then
    return
  end
  -- in the log (with -dbg): [addon:my_hud_widget] slot ui.hud -> core, ok = true
  utils.debug("[addon:my_hud_widget] slot %s -> %s, ok = %s", slot, provider, tostring(ok))
  rebuild_my_widget() -- your own function: destroy the window and build it again
end
```

The event arrives both from the main menu and from the game.

**Options tab for addon slots.** A slot row goes to a tab by the beginning of the slot id; the longest match wins:

| Beginning of the slot id | Tab (id) |
|---|---|
| `ui.menu_music` | "Sound" (`sound`) |
| `ui.` | "Interface" (`interface`) |
| `audio.` | "Sound" (`sound`) |
| `world.` | "Weather" (`weather`) |
| everything else, including addon slots | "Interface" (`interface`) |

An addon can send its slots to another tab: `ui_mm_opt_appearance.register_slot_tab(prefix, tab)`. `prefix` is a slot id or its beginning, `tab` is the id of an options tab; it returns `true`, and with empty or non-string arguments it returns `false` and writes the warning `[slot options] register_slot_tab: bad arguments`. There is no `addons.*` facade for this: the function lives in the base game module `ui_mm_opt_appearance` and is not part of the stable `addons.*` API. Call it in `on_load`: the slot rows are created once per Lua state, when the first options window is built, and the `on_load` of addons always runs earlier. A call after that returns `false` and writes `[slot options] register_slot_tab(...): the rows of the slots are made already` to the log. The "Details" button exists only on tabs with the XML section `tab_interface`, `tab_sound`, `tab_weather` or the generic `tab_generic` (the addon tabs without their own markup are built on it); on a tab with its own section the slot row has no such button.

```lua
-- my_ui_lib_main.script, the [lua] entry of the addon my_ui_lib
function on_load(ctx)
  -- show the my_ui_lib.* slots (for example my_ui_lib.theme) on the
  -- "Sound" tab (id "sound"), not on "Interface".
  -- Returns true; false and a warning in the log - for bad arguments
  ui_mm_opt_appearance.register_slot_tab("my_ui_lib.", "sound")
end
```

## Provider entry point

`[slot.<slot>] entry = <module>` is a module whose `on_slot_active(slot, provider)` the engine calls in every Lua state where the provider is active: after a set change in the menu and at the start of a game. The call happens once per state, after the `on_load` of all addons; once more after the console reload of the addon `addon_reload <id>` (the module is reloaded, its registrations are removed). The owner of registrations made in `on_slot_active` is the provider addon, as in `on_load` (no `opts.owner` needed). The module can be in the set (`slots\<slot>\gamedata\scripts\`) or in the shared content.

```lua
-- slots\ui.main_menu\gamedata\scripts\my_menu_slot.script
-- slot - slot id ("ui.main_menu"), provider - full provider id
function on_slot_active(slot, provider)
  utils.debug("[addon:my_menu] %s: provider %s is active", slot, provider)
  -- When the game starts straight into a level (-start, -load), this call
  -- happens in a Lua state where the menu is not built yet: code that needs
  -- menu windows must check that they exist.
end
```

- If the Lua part of the addon is `failed` in this state (`on_load` failed, there is no entry module or no `on_load` in it, an error in `on_register_classes`, the Lua part of a dependency failed), `on_slot_active` is not called: `WARNING! [gw_slots] <slot>=<provider>: the Lua part of addon <id> did not load, <module>.on_slot_active is not called`.
- The module has no function `on_slot_active`: `WARNING! [gw_slots] <slot>=<provider>: entry module <module> has no function on_slot_active`.
- An error inside `on_slot_active`: `! [slots] on_slot_active of a slot provider failed: ...`, the other providers are still called.
- Only the engine calls `on_slot_active`, each under its own error protection; scripts do not repeat it. If the engine is older than the scripts and does not call the entry points, the log gets `WARNING! [gw_slots] <slot>=<provider>: <module>.on_slot_active is not called: the engine does not run the entries of the slot providers ...`.
- After all the `on_slot_active` calls, the base game calls `ui_main_menu.on_slots_applied(action, ok)`; `action` is the string from `slot_select`: the options pass `options:<tab>` (for example, `options:interface`), the details window passes `appearance`, the console and a deferred switch after leaving the game pass an empty string.

## Provider panel

The details window ("Details" button at a slot row in the options, see "[Choosing a provider](#choosing-a-provider)") shows a provider by the fields `name`, `description`, `preview`. To show more (details, provider settings, a richer preview), the addon supplies a **panel**: its own controls in place of the preview and description (an area of 406 × 116). The name, the "addon and version" line and the slot marks stay; a provider without a panel looks as before.

```ini
[slot.my_ui_lib.theme]
name  = st_my_theme_name
; gamedata\scripts\my_theme_panel.script - in the SHARED content of the addon
panel = my_theme_panel
```

```lua
-- gamedata\scripts\my_theme_panel.script. The window loads the module and calls
-- appearance_panel on the first opening in a Lua state - for all
-- providers of the slots with a choice, even while the provider is not selected: that is why the module
-- is in the shared gamedata\, not in the set slots\<slot>\. The top-level code
-- of the module runs at this load (both in the menu and in the game): only
-- declarations, no side effects.
function appearance_panel(slot, provider)
  return {
    -- once per window: the controls go to ctx.parent
    build = function(ctx)
      ctx.xml:ParseFile("my_theme_panel.xml")
      ctx.xml:InitStatic("caption", ctx.parent)
    end,
    show = function(ctx, slot, provider) end -- on every showing of the provider
    -- hide, apply ("Apply" after ctx.mark_edited()),
    -- discard ("Back" with edits) - optional
  }
end
```

- The `[lua] entry` of a provider addon works only while its provider is active, so for a provider that is not selected the panel is given only by the `panel` key. From `on_load` a panel is registered by `addons.register_appearance_panel`: this is what the base game does, as does an addon with its own slot (one panel for all providers of the slot, `provider = "*"`) and the selected provider.
- **Whose panel.** The `panel` module must be a module of the provider itself (see "[Slot provider](#slot-provider)"), otherwise the window does not load it. Only the base game and the addon that declared the slot can register a panel for a provider of another addon or for all providers of a slot (`"*"`); everyone else is refused with a warning. A provider's own panel (the `panel` module or its `on_load`) takes priority over the panel of the base game or of the slot owner for the same pair and replaces it.
- **Module in lower case:** `panel = my_theme_panel`, not `My_Theme_Panel`. The file would be found anyway, but the Lua module would be named as written, and the same file could be loaded as a second instance.
- **During a game.** The details window opens from the options in the game too ("Details" at a slot row). You cannot change the provider in it (the status line says so): the provider is chosen in the slot row in the options, and the window only shows it. But "Apply" in the window applies the panel settings: `apply` of the panels that have edits. Panel modules are loaded on the first opening of the window in the game too. A panel finds out whether providers can be changed right now through `ctx.can_change()`, which is `false` during a game. For example, use it to hide settings that work only together with a provider change.
- Panel functions are called under protection: an error in `build` or `show` hides the panel in this window, the provider is shown by its fields, and the window keeps working.
- The launcher does not show panels: this is the Lua of the game.

The fields of `def`, `ctx`, the panel selection rules and an example with a setting are in "[addons.* reference: Panels of the Appearance window](../lua_api/#appearance-window-panels)". Sample: `GlobalWar\addons\tests\test_appearance_panel`.

## Slots and saves

For a `save_bound` slot the provider is written to the save (the data bus key `gw/slots/<slot>` and the provider version in `gw/slots/<slot>/version`). Before loading a save, the game checks the key:

| Provider from the save | What happens |
|---|---|
| matches the active one | the save loads |
| installed but not active | the provider is switched (together with the pack if needed), then the save loads: `- [slots] saved game <save> was made with the provider '<id>' of the slot <slot>: switching to it` |
| not installed or does not work | loading is cancelled: `! Cannot load saved game <save>: the provider '<id>' of its slot <slot> is not installed or does not work`, the player sees a window with the message |
| no key (a save from before the slot appeared) | the save loads with the current provider |

If a save names a slot that does not exist in this run (the addon that declared it in `[slots_declare]` is disabled or removed): with the `core` provider the save loads (`~ [slots] saved game <save> names the slot <slot> that is not declared in this run (its provider was core)`), with another provider loading is cancelled, as in the last row of the table (`! Cannot load saved game <save>: its slot <slot> (provider '<id>') is not declared in this run - ...`).

The keys `gw/slots/<slot>` and `gw/game/level_pack*` are written by the engine on top of what Lua and plugins wrote, so a replaced base game script will not lose them. The provider version is written but is not checked on load. Slots without `save_bound` do not go into the save: the save loads with any provider. The `world` slot is stored by the keys of the pack (see "[Location packs](../location_packs/#the-pack-and-saves)").

## Log messages

| Line | What it means |
|---|---|
| `* [slots] N slot(s), N provider(s) from addons, N addon(s) with content (mounted at the first frame ...)` | the summary at startup |
| `* [slots] applying the content: world 'a' -> 'b'`, `* [slots]   <slot>: 'a' -> 'b'` | a set change; `applying the content of the start: ...` is the content mounting at startup (at launch before the main menu is created, or before a level from the command line) |
| `* [slots] the content is applied, X sec` | the change is finished |
| `! [slots] <slot>: the set of '<id>' cannot be mounted, core is active` | the set did not mount, the slot has `core` in this run |
| `! [slots] <slot>: the required plugin of '<id>' did not load in this run, core is active` | the required plugin of the provider failed, the slot has `core` in this run |
| `~ [slots] <slot>: the choice '<id>' is kept for the next start` | after one of the two lines above: the fallback to `core` is for this run only, the player's choice in `[slots]` is not changed, the next launch tries the provider again. The same for a location pack: `~ [level_pack] the choice '<id>' is kept for the next start (g_level_pack), '<id>' is active in this run` |
| `~ [slots] addon '<id>' does not work (addon_list), its slot providers are left out` | the addon is not `active` |
| `! [slots] select: no slot '<slot>'`, `select: slot <slot> has no provider '<id>'`, `select <slot> = <provider>: a slot bound to the save, only in the main menu, without a game`, `select ...: its required plugin did not load in this run` | a `slot_select` error: no such slot or provider, a `save_bound` slot during a game, the required plugin of the provider did not load |
| `! [slots] select <slot> = <provider>: appdata/addons.ltx is not written (see above): the next start keeps its choice` | the choice is not written (the file is read-only or busy), the line above gives the reason: a `menu` slot changes only in this run, a `restart` slot is not chosen |
| `~ [slots] appdata/addons.ltx [slots] <slot>: no such slot, ignored` | an unknown slot in `[slots]` |
| `~ [slots] appdata/addons.ltx [slots] world = ...` | `world` cannot be chosen in `[slots]`, see "[Location packs](../location_packs/)" |
| `* [slots] live: <slot> 'a' -> 'b'`, `* [slots] live switch applied, X sec` | a live slot switch (`apply = live`) went through: the layers are rebuilt, the interface is built again. Then Lua gets `gw_slots.on_slots_live_applied` (if there is no such function: `~ [slots] Lua function gw_slots.on_slots_live_applied not found`) |
| `- [slots] <slot> = <provider>: switches at the next frame` | the choice of a live slot is accepted, the switch is on the next frame (in the menu or in the game) |
| `- [slots] <slot> = <provider>: takes effect when the game is left for the main menu` | the choice during a game is deferred until the main menu (see "[Live slot switching and choosing during the game](#live-slot-switching-and-choosing-during-the-game)") |
| `- [slots] <slot> = <provider>: the switch chosen during the game` | the player left to the main menu: the deferred choice went as a regular switch in the menu (with a Lua restart) |
| `~ [addon:<id>] [slot.<slot>]: the set is not UI only (<reason>), it switches in the main menu only, not during a game` | the provider of a live slot does not take part in the live switch (`live_ok = false`); the reason is: `[slot.*] entry`, `a plugin`, `[lua] entry`, `the folder is not read: ...` or the first file of the set outside `configs\ui\`, `textures\ui\`, `textures\map\` |
| `! [slots] live: the set of '<id>' (<slot>) is not mounted, core is active` | the set did not mount on a live switch, the slot has `core` |
| `! [slots] live: the layer group '<group>' did not mount again, the switch is undone`, then `* [slots] live switch undone, X sec` | a layer that is not part of the switchable sets (the pack, its writable folder, the shared content of an addon) did not mount again: the layer stack went back to the previous one, the live switch is undone, the choice waits for the main menu (`~ [slots] <slot> = <provider>: cannot switch during a game, ...`) |
| `~ [slots] <slot> = <provider>: cannot switch during a game, it waits for the main menu` | a safety net: the request for a live switch did not pass the check at the moment of applying, the switch waits for the main menu |
| `~ [slots] configs\misc\slots\slots.ltx: [<slot>] apply = ... (menu, restart, live), taken as menu` | an unknown `apply` value in `slots.ltx` |
