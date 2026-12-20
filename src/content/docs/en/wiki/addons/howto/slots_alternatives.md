---
title: "How to: main menu, weather and PDA variants (slots)"
description: "Short answers for an author who wants to give the player a choice: your own main menu, weather or PDA instead of the base ones, without conflicting with other such addons."
sidebar:
  label: "Slots: subsystem variants"
  order: 89
importedUpdated: 2026-11-23
---

Short answers for an author who wants to give the player a **choice**: your own main menu, weather or PDA instead of the base ones, without conflicting with other such addons.

## What is a slot, and why is a provider better than a simple file replacement?

A slot is a subsystem in which exactly one variant works (the main menu, the PDA, the weather). The variants are **providers**; the base game is the `core` provider. A provider brings a **set** - a separate `gamedata\` folder that is applied only while the player has chosen this provider. So three addons with three main menus do not conflict: one works, the chosen one.

| | The addon's shared `gamedata\` | The provider set `slots\<slot>\gamedata\` |
|---|---|---|
| when it is applied | always, while the addon is running | only while the provider is chosen |
| conflict with another provider of the same slot | - | no: one is chosen |

- Sets of **different** slots from different addons with the same file conflict like regular replacements.
- The list of slots in the game is the console command `slot_list`.

More: [Slots](../../slots/#what-a-slot-is)

## How do I make my own main menu?

A `[slot.ui.main_menu]` section in `addon.ltx` and a set in `slots\ui.main_menu\gamedata\`. Put the provider's name and description in the **shared** `gamedata\`: the choice window shows them while the set is not mounted yet.

```
my_menu\
  addon.ltx
  gamedata\configs\text\rus\st_my_menu.xml    provider name and description
                                              (and in text\eng\)
  slots\ui.main_menu\gamedata\                the set: only while the provider is chosen
    configs\ui\mod_ui_mm_main_my_menu.xml     XMLOverride patch of the 4:3 main menu
    configs\ui\mod_ui_mm_main_16_my_menu.xml  the same for 16:9 (ui_mm_main_16.xml)
    configs\text\rus\st_my_menu_set.xml       strings needed only by the menu
                                              (and in text\eng\)
```

```ini
; addon.ltx
[addon]
id      = my_menu
version = 1.0.0
type    = ui

[slot.ui.main_menu]
; string id of the name in the choice window (by default - the addon id)
name        = st_my_menu_name
description = st_my_menu_desc     ; string id of the description (optional)
; preview texture without .dds, 4:3, in the shared gamedata\ (optional)
preview     = ui\my_menu_preview
; set folder: this is the default value, no need to write it
; files = slots\ui.main_menu\
```

```xml
<!-- slots\ui.main_menu\gamedata\configs\ui\mod_ui_mm_main_my_menu.xml:
     while my_menu is chosen, the "Options" button has a different caption.
     override="replace" - replace the node (found by name) entirely -->
<w>
	<menu_main>
		<btn name="btn_options" caption="st_my_menu_options"
			override="replace"/>
	</menu_main>
</w>
```

```xml
<?xml version="1.0" encoding="utf-8"?>
<!-- gamedata\configs\text\rus\st_my_menu.xml - in the SHARED content:
     needed before the provider is chosen too.
     st_my_menu_options is in the set's st_my_menu_set.xml:
     it is needed only while the menu is chosen -->
<string_table>
	<string id="st_my_menu_name">
		<text>Меню «Ночь»</text>
	</string>
	<string id="st_my_menu_desc">
		<text>Тёмное главное меню с другим фоном</text>
	</string>
</string_table>
```

- Everything that changes the subsystem goes in the set. Only what is needed before the choice (strings, preview) goes in the shared `gamedata\`.
- A whole base game file in a set also works, but an XMLOverride / DLTX patch changes only the needed nodes and survives game updates more easily.

More: [Slot provider](../../slots/#slot-provider), sample `GlobalWar\addons\tests\test_slot`

## How do I make my own weather?

The same way, only the slot is `world.weather`, and the set holds weather cycles `configs\environment\weathers\*.ltx`, weather effects, and weather-to-level bindings. New cycles work right after the provider changes, no restart is needed.

```
my_weather\
  addon.ltx                                         the [slot.world.weather] section
  gamedata\configs\text\rus\st_my_weather.xml       provider name
                                                    (and in text\eng\)
  slots\world.weather\gamedata\
    configs\environment\weathers\af3_day_foggy.ltx  your own variant of a base game cycle:
                                                    the same path and name
```

```ini
; addon.ltx
[slot.world.weather]
name = st_my_weather_name
```

- The `world.weather` slot is `save_bound`: the provider is remembered in the save. A save with your weather will not load without your addon (a window with the reason). A save with another installed weather switches it before loading.

More: [Slot catalog](../../slots/#slot-catalog), [Slots and saves](../../slots/#slots-and-saves), sample `GlobalWar\addons\tests\test_weather`

## Which slot do I take for the PDA, HUD, inventory?

Take a slot from the base game catalog and put the changed XML, scripts and textures of that subsystem in its set. The engine does not check what goes in the set - it applies the whole folder.

| Slot | What to change in the set |
|---|---|
| `ui.pda`, `ui.pda_map`, `ui.pda_tasks`, `ui.pda_war` | the PDA, its map, quests and journal, faction war (live) |
| `ui.hud`, `ui.minimap`, `ui.crosshair`, `ui.scopes`, `ui.messages` | the HUD, the HUD minimap (`zone_map.xml`), the crosshair, optics, messages (live) |
| `ui.inventory`, `ui.talk`, `ui.upgrade`, `ui.statistic`, `ui.icons` | inventory and trading, dialogs, upgrades, statistics, icon atlases (live) |
| `ui.background` | [Shared menu background](../../slots/#shared-menu-background) |
| `ui.theme` | [gw_ui interface theme](../../slots/#gw_ui-interface-theme) |
| `ui.loading_screen` | [Layered loading screen](../../slots/#layered-loading-screen) |
| `ui.menu_music`, `audio.music` | menu and game music |
| `ui.cursor` | the cursor (live) |
| `ui.fonts`, `ui.intro` | fonts, the intro - the choice takes effect **after a game restart** |

```ini
[slot.ui.pda]
name = st_my_pda_name             ; the default set is slots\ui.pda\gamedata\
```

- An addon can be a provider of several slots at once: one `[slot.<slot>]` section for each.
- An unknown slot - `~ [addon:<id>] [slot.<slot>]: no such slot (console slot_list), ignored`.

More: [Slot catalog](../../slots/#slot-catalog)

## How do I run my own Lua code only while the provider is chosen?

The `entry` key in `[slot.<slot>]`: the engine calls `<module>.on_slot_active(slot, provider)` in every Lua state where the provider is active (after a change in the menu and at the start of a game session). The module may lie in the set. The provider addon's `[lua] entry` (and its plugin) also work only while at least one of its providers is active.

```ini
[slot.ui.main_menu]
name  = st_my_menu_name
; slots\ui.main_menu\gamedata\scripts\my_menu_slot.script
entry = my_menu_slot
```

```lua
-- slots\ui.main_menu\gamedata\scripts\my_menu_slot.script
-- slot is the slot id ("ui.main_menu"), provider is the provider id (the addon id)
function on_slot_active(slot, provider)
  -- Registrations from here belong to the provider, as from on_load
  -- (opts.owner is not needed)
  utils.debug("[addon:my_menu] %s: provider %s is active", slot, provider)
  -- When starting straight into a level (-start, -load), the menu is not built yet:
  -- check that the menu windows exist
end
```

- The module must be your own: a file named like a base game script or another addon's script is not used. The name is lowercase, with the `<id>_` prefix.
- If the addon's `on_load` crashed, `on_slot_active` is not called.

More: [Provider entry point](../../slots/#provider-entry-point)

## How do I declare my own slot so that other addons provide variants for it?

The `[slots_declare]` section in `addon.ltx`. The slot id starts with `<addon id>.`; providers declare it in their manifests like a regular slot.

```ini
; addon.ltx of the interface library my_ui_lib
[slots_declare]
; <addon id>.<name> = <name string id>[, save_bound][, restart][, live]
; theme: changes in the menu on the fly (with a Lua restart)
my_ui_lib.theme = st_my_ui_lib_theme_slot
; the provider is remembered in the save
my_ui_lib.state = st_my_ui_lib_state_slot, save_bound
; a live slot: changes at once, both in the menu and in the game, without a Lua restart
; (only for providers with a set of interface files only)
my_ui_lib.skin = st_my_ui_lib_skin_slot, live
```

```ini
; addon.ltx of the theme addon my_theme
[addon]
id      = my_theme
version = 1.0.0
type    = ui
depends = my_ui_lib               ; without the library there is no slot

[slot.my_ui_lib.theme]
name = st_my_theme_name
```

- `save_bound` together with `restart` or `live` is not supported (both are dropped); `restart` with `live` is not either (`live` is dropped).
- If the addon that declared the slot is disabled, the slot does not exist. A save where such a slot had something other than `core` will not load.

More: [The addon's own slots](../../slots/#own-slots-of-an-addon), sample `GlobalWar\addons\tests\test_lua_errors_slot`

## How do I show my own panel in the Appearance window?

The panel is shown in the details window: it is opened by the "Details" button on a slot row in the settings (the "Appearance" section). The key is `panel = <module>` in `[slot.<slot>]`. Put the module in the **shared** `gamedata\scripts\` (the window asks for it for an unchosen provider too). The `appearance_panel` function returns a table: `build` creates the controls in a 406 × 116 area in place of the preview and the description, and `show` updates them on every show.

```ini
[slot.ui.main_menu]
name  = st_my_menu_name
; gamedata\scripts\my_menu_panel.script (shared content)
panel = my_menu_panel
```

```lua
-- gamedata\scripts\my_menu_panel.script. The module is loaded on the first
-- opening of the window - both in the menu and in the game: at the top level only
-- declarations, no subscriptions and no heavy work.
function appearance_panel(slot, provider)
  return {
    -- once per window: controls go in ctx.parent
    build = function(ctx)
      -- the addon's own XML (and my_menu_panel_16.xml for 16:9)
      ctx.xml:ParseFile("my_menu_panel.xml")
      ctx.xml:InitStatic("caption", ctx.parent)
    end,
    -- on every show of the provider; slot, provider are tables
    show = function(ctx, slot, provider) end
    -- hide, apply ("Apply" after ctx.mark_edited()),
    -- discard ("Back" with edits) - optional
  }
end
```

```xml
<!-- gamedata\configs\ui\my_menu_panel.xml (and a copy my_menu_panel_16.xml):
     coordinates are inside the 406x116 area.
     The text is the string id st_my_menu_panel_caption from the addon strings,
     not the text itself -->
<w>
	<caption x="0" y="0" width="406" height="22">
		<text font="letterica18" vert_align="c">st_my_menu_panel_caption</text>
	</caption>
</w>
```

- An error in `build` or `show` hides the panel in this window: the provider is shown by its fields, and the window works.
- The launcher does not show the panel - this is the game's Lua.

More: [Provider panel](../../slots/#provider-panel), [Appearance window panels](../../lua_api/#appearance-window-panels), sample `GlobalWar\addons\tests\test_appearance_panel`

## Can I give one panel to all providers of my slot?

Yes, if you declared the slot: call `addons.register_appearance_panel` with `provider = "*"` from `on_load`. For someone else's provider and for `"*"`, only the base game and the addon that declared the slot can register a panel; everyone else is refused with a warning. A provider's own panel (`panel` or its `on_load`) takes priority and replaces yours for this pair.

```lua
-- my_ui_lib_main.script: the library's on_load always runs
-- (it is not a provider itself)
function on_load(ctx)
  addons.register_appearance_panel{
    slot     = "my_ui_lib.theme",   -- slot id
    provider = "*",                 -- any provider of this slot
    build    = function(ctx) end,   -- required: controls in ctx.parent
    show     = function(ctx, slot, provider) end
  }
end
```

More: [Appearance window panels](../../lua_api/#appearance-window-panels)

## Can I change the provider during the game?

Yes, but not always at once. The player chooses a variant in the settings (the "Appearance" section of the "Interface", "Sound" and "Weather" tabs), in the game and in the menu; `addons.slot_select(slot, provider, action)` and the console command `slot_select` work the same way. What happens next depends on the slot:

| Slot | During the game |
|---|---|
| live (`apply = live`: the PDA, HUD, minimap, inventory, cursor and others), both variants have a set of interface files only | at once, on the next frame, without a Lua restart |
| any other, or the provider's set is not interface-only | after exiting to the main menu (the choice is remembered, in `addons.slots()[slot].deferred`) |
| `apply = restart` (`ui.fonts`, `ui.intro`) | only the choice is recorded, it takes effect from the next launch |
| `save_bound` (for example `world.weather`) | not allowed: `slot_select` returns `false`, the row in the settings is unavailable |

```
slot_list                         - slots: * - the active provider,
                                    > - chosen for the next launch
slot_select ui.main_menu my_menu  - choose (the menu and Lua restart
                                    on the next frame)
slot_select ui.main_menu core     - return the base game
```

- The choice is stored in `appdata\addons.ltx [slots]`; the `-slot ui.main_menu=my_menu` launch key chooses only for this launch.
- The details window ("Details" on a slot row) does not change providers in the game: "Apply" there applies only the addon panel settings. A panel learns this through `ctx.can_change()`.

## How do I make my interface variant change without a restart?

You need a live slot and a "live" set. The base game interface slots (`ui.pda`, `ui.hud`, `ui.minimap`, `ui.inventory`, `ui.cursor` and others) are already live. Three things are needed from your provider: all files of the set lie under `configs\ui\`, `textures\ui\` or `textures\map\`; `[slot.<slot>]` has no `entry`; the addon has no plugin.

```
my_hud\
  addon.ltx                           the [slot.ui.hud] section
  gamedata\configs\text\rus\st_my_hud.xml   name (in the shared gamedata\)
  slots\ui.hud\gamedata\              the set: interface only
    configs\ui\maingame.xml           HUD layout
    textures\ui\ui_my_hud.dds         textures
```

```ini
; addon.ltx
[slot.ui.hud]
; string id of the variant name in the settings
name    = st_my_hud_name
; preview (without .dds), in the addon's shared gamedata\; no file - noise
preview = ui\my_hud_preview
```

- Make your own slot live with the `live` flag: `my_ui_lib.theme = st_my_ui_lib_theme_slot, live`. `save_bound` is incompatible with `live`.
- If your addon's windows lie on top of the HUD and kept the old pictures after the change, subscribe to the `ui_on_slot_live_applied(slot, provider, ok)` event and recreate the window. An example is in "[Slots](../../slots/#live-slot-switching-and-choosing-during-the-game)".
- The set did not fit (a script, strings, a plugin)? The provider still works, but changes like a regular slot: in the menu with a Lua restart, in the game after exiting to the menu. The log has the warning `the set is not UI only`.

More: [Live slot change and choice during the game](../../slots/#live-slot-switching-and-choosing-during-the-game), [Provider choice](../../slots/#choosing-a-provider)

## Why did the provider not appear in the choice?

Look at the log: each cause has a line with the tag `[addon:<id>]` or `[slots]`.

| Cause | Log line |
|---|---|
| a typo in the slot id | `~ [addon:<id>] [slot.<slot>]: no such slot (console slot_list), ignored` |
| `files` with a drive, `..` or a leading `\` | `! [addon:<id>] [slot.<slot>] files = ...: a folder inside the addon is expected, the provider is ignored` |
| the addon is not `active` (a manifest error, a dependency) | `~ [slots] addon '<id>' does not work (addon_list), its slot providers are left out` |
| the provider's required plugin did not load | `! [slots] <slot>: the required plugin of '<id>' did not load in this run, core is active` |
| a live slot provider does not change at once (it changes only in the menu) | `~ [addon:<id>] [slot.<slot>]: the set is not UI only (<reason>), it switches in the main menu only, not during a game` |

- The provider exists but has no name - the strings are in the set, not in the shared `gamedata\`.

More: [Log messages](../../slots/#log-messages)