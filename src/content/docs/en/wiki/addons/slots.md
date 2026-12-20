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
| `ui.main_menu` | main menu layout, scripts, buttons and language flags | menu | |
| `ui.menu_music` | main menu music | menu | |
| `ui.new_game` | new game window: categories and modes (`gw_new_game.script`, `gw_new_game.xml`, `gw_meatgrinder.xml`, `gw_survival_menu.xml`), the own-war window with the faction and sector choice (`ui_mm_faction_select.script`, `ui_mm_faction_select*.xml`) | menu | |
| `ui.options` | settings window | menu | |
| `ui.loading_screen` | [loading screen](#layered-loading-screen) | menu | |
| `ui.background` | [shared background for the menu, pause screen and standard sections](#shared-menu-background) | live | |
| `ui.theme` | [gw_ui interface theme](#gw_ui-interface-theme) | menu | |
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

### Shared menu background

Declare `[slot.ui.background]` with `name = st_my_background` in `addon.ltx`. Put the DDS in `slots\ui.background\gamedata\textures\ui\gw_background\canvas.dds` and add the translated name to shared `gamedata\configs\text\{rus,eng}`. Select the provider under Options → Appearance → Shared menu background or run `slot_select ui.background my_addon`, where `my_addon` is the addon ID.

`gw_menu_background.script` applies the background when building windows. The DDS can be any size. The game fills the screen with a centered crop and preserves the aspect ratio. Meatgrinder and Survival draw their own scenes. Addons can cover the shared background with their own artwork. If the DDS is missing or unreadable, the window uses its default background and logs `[ui.background] … missing or invalid …` in the debug log.

### Layered loading screen

Declare `[slot.ui.loading_screen]` in `addon.ltx` and put the layout in `slots\ui.loading_screen\gamedata\configs\ui\gw_loading_screen.xml`. This requires an engine build that supports the file. If the file is absent, the engine reads `ui_mm_loading_screen.xml` and uses V6 or legacy. Select the provider under Appearance or run `slot_select ui.loading_screen my_addon` from the main menu.

The engine draws each `layer` in declaration order in 1024×768 UI coordinates. Each layer needs a positive `width` and `height`. The first layer is a permanent background with a `texture` and no `bind`. Use a texture atlas ID or a path relative to `textures` without `.dds`. Text requires a `font`. Include at least one static text layer with `when="ready"` and a string ID translated in the active locale. Add custom captions and the provider name to shared `gamedata\configs\text\{rus,eng}`.

| Attribute | Effect |
|---|---|
| `when` | `always` by default, `loading` before the world is ready, `ready` afterwards |
| `bind` | `progress` changes the width of a textured bar, `percent` shows a whole percentage, `phase` shows the loading stage, and `level` shows the location name or the general loading caption. The percentage reaches 100% when the world is ready |
| `pulse_ms`, `offset_ms` | opacity pulse period and phase offset in milliseconds. The default period is 0, with no pulse |
| `music` | root attribute. Use a path relative to `sounds` without `.ogg`. If the attribute or file is missing, the screen plays no music of its own |

```xml
<w music="ui\gw_loading_music">
  <layer x="0" y="0" width="1024" height="768" stretch="1">
    <texture>ui\gw_menu\canvas</texture>
  </layer>
  <layer bind="percent" x="48" y="630" width="200" height="36">
    <text font="letterica25"/>
  </layer>
  <layer when="ready" pulse_ms="2200" x="48" y="680" width="800" height="36">
    <text font="letterica18">gw_loading_v6_continue</text>
  </layer>
</w>
```

The example uses the built-in translated prompt. If the first layer fails the background rules, `when`, `bind` or the size is invalid, a texture is missing, or a `font` or named `color` in `text` or `texture` is unknown, the engine logs `! [ui.loading_screen] …` and falls back to `ui_mm_loading_screen.xml`. It also falls back if a required font, the `progress` texture or a translated ready prompt is missing. See `GlobalWar\addons\tests\test_loading_screen` for a full example with a progress bar.

### gw_ui interface theme

Declare `[slot.ui.theme]` in `addon.ltx`. Put the settings in `slots\ui.theme\gamedata\configs\ui\gw_theme.ltx` and localize the provider name and description in shared `gamedata\configs\text\{rus,eng}`. Select the provider in Options → Appearance → gw_ui interface theme or run `slot_select ui.theme my_addon` from the main menu. The switch follows the `menu` rules and recreates Lua.

`ui.theme` styles kit controls and configured elements in native and scripted windows. Players choose the shared background, loading screen, cursor, and menu, PDA, and HUD assets through their own [slots](#slot-catalog).

The file applies a patch to the built-in theme. Dots in section names create nested tables and comma-separated values form arrays. `colors` stores RGB triplets with values from 0 to 255. `control` uses palette names or numbers for numeric fields. `texture` sets texture names, `texture_size` sets their dimensions, `metrics` and `time` set sizes and durations, and `template` names XML nodes. `button.<name>` defines a button preset and supports inheritance through `extends`.

`styles` defines theme presets, `windows` selects a window theme by `theme_id`, `controls` selects it by control kind, and `elements` selects it by instance ID. `defaults` supplies options to controls that support them, such as `style` and `size` for buttons, `popup_alpha` for combos, and `padding` for edit controls. Explicit control options take precedence.

```ini
[colors]
ink = 225, 239, 255
toggle_selected = 44, 75, 96

[control]
caption = ink

[controls.list.control]
fill = card

[influence]
edge = 6, 14, 21
top_alpha = 56
bottom_alpha = 85

[template]
text16 = text18

[button.ice_action]
extends = action
edge = ink

[styles.cool.colors]
card = 25, 42, 61

[windows.my_addon_dialog]
extends = cool

[controls.combo.defaults]
popup_alpha = 235

[elements.my_addon_apply.defaults]
style = ice_action
```

The window in this example applies the `cool` preset if its `theme_id` is `my_addon_dialog`. A button with `theme_id = "my_addon_apply"` uses `ice_action` when it has no explicit `style`. If the LTX file is missing or its data is rejected, the built-in theme stays active. The log reports the reason under `[ui.theme]`. See `GlobalWar\addons\tests\test_ui_theme` for a theme provider example. [UI kit reference](../lua_api/#ui-kit-themes)

`[font]` can map `text16` to `letterica18` or another built-in kit font (`letterica16`, `letterica22`, `letterica25`). For custom fonts use `[template]` and provide the XML nodes in both aspect ratios. An explicit template takes precedence. `defaults.bar_width` sets the width of the scrollbar, and `defaults.alpha` and `defaults.frame_alpha` control panel opacity.

Use `parts.<name>` for individual parts and `states.<state>.<name>` for their states. This example for the Apply button and a combo row uses `copper = 255,199,139` added to `[colors]`. See [Control states and parts](../lua_api/#control-states-and-parts).

```ini
[windows.options.elements.ui_mm_apply.states.focus.frame]
color = copper
alpha = 255

[windows.options.elements.ui_mm_apply.states.hover.caption]
color = white

[controls.combo_row.states.hover.row_bg]
color = selected
alpha = 185
```

In this example, `toggle_selected` sets the checked row background, `fill = card` selects the `card` color for lists alone, and `edge` and the two alpha values control the edges of the `influence` track. You can also use a `[toggle_selected]` section with separate red, green and blue keys `1`, `2`, `3`. Supply all three channels or a single triplet in `[colors]`. Setting both forms in one rule is an error.

Built-in mode profiles prefix the template name. For example, `text22 = text25` asks the `last_stand` screen for `last_stand_text25`. The new build checks the node and its font in the loaded layout, including `XMLOverride` changes and included files. If the check rejects the replacement, the screen keeps `last_stand_text22`. On older builds the stock-node check reads `gw_ui.xml` and `gw_ui_16.xml` through the VFS and requires the template in both files. It may miss nodes provided by `XMLOverride` or includes. Provide templates for both layouts.

Use texture paths relative to `textures` without the `.dds` extension. On the new build the kit checks replacement images in `texture` and supported texture fields in button and card presets. It checks atlas IDs and DDS files in the mounted content. If a check fails, the kit restores the inherited value or drops the field if it has no inherited value. The remaining properties apply if the theme passes its usual validation. For example, a new preset that requires a texture must inherit one or supply a valid replacement. The kit logs one `[ui.theme]` warning for that texture name. On older builds, a missing DDS at a path with a directory separator in a `texture` section causes the entire theme LTX to be rejected. [UI resource checks](../lua_api/#ui-resource-checks)

Select `test_ui_theme` in the `ui.theme` slot and open the console in the main menu. Run `test_ui_theme_probe` to compare the original XML label, a label drawn by the kit and a label created through `xml_view`. Close the dialog and run `test_ui_theme_probe core` to see the base theme in the same window. The `core` argument affects only this instance. Switching the slot itself back to `core` unregisters the addon command. On the new build the command also checks that XMLOverride adds and removes nodes and logs the result with a `[test_ui_theme]` prefix.

#### Window and element IDs

Use `[windows.<window>]` for a window rule. To target elements within the window, append `.controls.<kind>` or `.elements.<key>`. The kit applies the window theme, the control type rule, and then the element rule. The element key is the `theme_id` or the XML path supplied by the script. Keep any colons in the key. A mode panel with `spec.ui = true` uses `spec.theme_id` or the panel ID.

For connected XML elements, shared rules for colors, fonts, and decorations use the `native` type. Scrollbar width uses `scroll_view`. For captions in these windows, `parts.caption.size` selects a built-in kit font template. A localized caption baked into a texture, such as in the exit confirmation, can be tinted.

If a native three-texture button is wired up for font changes alone, XML supplies its state colors and textures. Relationship, reputation, and result colors, along with gameplay icons and portraits, come from the relevant game data where the window preserves those signals.

This example sets the Save button's font and the selected save's name color.

```ini
[windows.save_dialog.elements.form:btn_save.parts.caption]
size = text18

[windows.save_dialog.elements.file_item:fn.states.selected.caption]
color = gold
```

| Window | Example element keys |
|---|---|
| `main_menu`, `exit_dialog`, `pause`, `pause_actions` | Main menu `btn_options` and `btn_quit` support `caption`, `frame`, and `glow`. Addon buttons use `gw_addon_btn_<id>`. The version label uses `static_version` and the message window uses `msg_wnd` and `msg_wnd:text`. Exit confirmation has `question`, `yes`, and `no`. Pause has `btn_save`, `btn_options`, and `hint_text`. |
| `new_game`, `quick_game`, `command` | Category `category1`, mode `mode_<id>`, and `mode_status`. Quick Game has `faction_<id>`. Command has `command:title` and `command:start`. |
| `load_dialog`, `save_dialog` | Load has `title`, `count`, and `status`. The dossier also has `row:name`, `row:date`, and `btn_load`. Save has `form:caption`, `form:edit` (`native_edit`) and `form:list` (`native_list`). Columns `column_1` and `column_2` style the save name and date. Properties absent from the column and `row_text` still use `file_item:fn` and `file_item:fd`. |
| `options`, `appearance`, `notify` | Options uses the option row ID, `ui_mm_apply`, `gw_opt_reset`, and `key_<command>`. Appearance has `provider_<id>`, `detail`, `apply`, and `back`. Notifications use `toast`, `banner`, `toast_type_<id>`, and `banner_type_<id>`. |
| `faction_editor` | `tab_<id>`, `search`, `roster_faction`, `create_faction`, and `save`. Tabs and dialogs inherit the editor theme. Child window IDs include `faction_editor_<tab id>`, `faction_editor_prompt`, and `faction_editor_point_menu`. |
| `last_stand`, `survival`, `survival_awards`, `meat`, `achievements` | `inventory_grid` and `picker_entry` in Last Stand, `hero_gallery` and `hero_<id>` in Survival, `directive_entry` in Meatgrinder, and `achievement_card` and `category_entry` in Achievements. The awards dialog inherits `survival`. |
| `custom_war`, `faction_select`, `faction_mode`, `faction_pack` | `relation` and `loadout_grid` for Custom War, `faction_entry` and `portrait_entry` for faction selection, `mode_<id>` for mode selection, and `pack_entry` for pack selection. |
| `pda_radio_tab`, `pda_contacts_tab`, `pda_factions_tab`, `pda_encyclopedia_tab`, `map_menu`, `mm_opt_radio` | `playing` in Radio, `contact_name` in Contacts, `zone_name` in Factions, `frame1:caption` in the Encyclopedia, `gw_mm_title` in the map menu, and `option_<key>` in radio options. |
| `mutant_evolution_ui`, `evolution_phase_shift`, `survival_results`, `survival_roulette_hud`, `meat_eye`, `meat_pda`, `meat_terminal` | `species_row`, `scan_lines`, `kill_list`, `choice1`, `target` (`frame` part), `eptGwMeatSupply`, and `wallet_amount`, respectively. |
| `dyn_msg_box`, `sleep_dialog`, `numpad`, `itm_backpack`, `itm_repair`, `mutant_loot` | `<section>:file_item:fn` in the scripted list, `sleep_hour`, `edit_box`, `itm_backpack:btn_ok`, `itm_repair:form:caption_parts`, and `loot:file_item:fn`, respectively. |
| `addon_azazel_faction_chooser`, `addon_companion_quick_menu`, `companion_menu`, `checkers` | `label_static_*` for faction selection, `button_<id>` for a registered companion button, and `title` and `confirm` in Checkers. |
| `gwd_bb_hud`, `gwd_bb_rename` | In the Base Building addon, the HUD uses `gwd_bb_hud`, `gwd_bb_msg`, and `gwd_bb_label_<style>`. The rename dialog has the `gwd_bb_rename` panel, `gwd_bb_rename:caption` heading, `gwd_bb_rename:hint` hint, and `gwd_bb_rename:btn_ok` button. |

#### Styling compound native controls

On the new build, a `[controls.<kind>]` rule enables styling for that kind in all supported windows. For example, `[controls.native_edit.states.focus.caret]` styles the caret while the field has captured input. For an individual control, use `skin:bind` and a `[windows.<window>.elements.<key>]` rule. Use `parts.<part>` or `states.<state>.<part>` to style a part.

| Kind | Control | Parts |
|---|---|---|
| `native_edit` | Single-line field | `caption`, `frame`, `bg`, `caret`, `selection` |
| `native_multiline` | Multiline field | `caption`, `frame`, `caret`, `selection` |
| `native_list` | List | `row`, `row_text` |
| `native_menu` | Context menu | `frame`, `row`, `row_text` |
| `native_combo` | Combo box | `frame`, `caption`, `popup`, `row`, `row_text` |
| `native_tabs` | Tabs | `caption`, `bg` |
| `native_spin` | Spin box | `caption`, `frame`, `up`, `down` |
| `native_track` | Slider | `caption`, `track`, `thumb` |
| `native_scroll` | Scrollbar | `rail`, `thumb`, `decrement`, `increment` |
| `native_progress` | Progress bar | `bg`, `fill`, `minimum`, `middle`, `maximum` |
| `native_double_progress` | Comparison bar | `bg`, `fill`, `minimum`, `middle`, `maximum`, `less`, `more` |
| `native_progress_shape` | Circular indicator | `bg`, `fill`, `caption` |

List, context menu and combo box rules can include scrollbar parts. For a multicolumn row, `column_1` through `column_128` override text properties by column number. Other properties come from `row_text`. Use `selected`, `focus`, `hover`, `pressed` and `disabled` for supported states. For input fields, `focus` means captured input and `selection` is the part behind selected text.

Set `bar_width` under `[controls.native_scroll.defaults]` to change the thickness of a regular scrollbar in a `CUIScrollView` or a standalone scrollbar with no parent. The window controls the dimensions in `CUIListWnd` and inventory grids. An explicit `CUIScrollView:SetScrollBarWidth(width)` takes precedence. Fixed scrollbars use their XML profile dimensions. The `invisible` and `wheel_only` profiles retain their original appearance.

The indicator's owner can let a theme override fill color and opacity by setting `theme_colors="1"` on the indicator's XML node or calling `CUIProgressBar:SetThemeColorsAllowed(true)` in Lua. `minimum`, `middle` and `maximum` set gradient color stops. `less` and `more` style the result on a comparison bar. [Engine methods](../lua_api/#styling-native-controls)

#### Styling system dialogs

On the new build, `CUIMessageBox` and `CUIMessageBoxEx` use `[windows.message_box]` rules. Append `.windows.<id>` for a specific dialog, where `<id>` is the XML preset name or the key supplied by `SetThemeId`. Shared `controls.native` rules apply first, followed by the specific control kind and the `elements.<id>` rule.

| Key | Kind and parts |
|---|---|
| `message_text`, `caption_text` | `native_label`, `caption` part |
| `background`, `picture` | `native_static`, `bg` and `icon` parts respectively |
| `button_ok`, `button_yes`, `button_no`, `button_cancel`, `button_copy` | `native_button`, `caption` and `bg` parts for buttons present in the preset |
| `cap_host`, `cap_password`, `cap_user_password`, `cap_login` | `native_label`, `caption` part |
| `edit_host`, `edit_password`, `edit_user_password`, `edit_login`, `edit_url` | `native_edit`, including `caret` and `selection` |
| Value of `theme_id` on an `auto_static` or `auto_frameline` XML node | `native_static` with the `bg` part or `native_frame_line` with the `frame` part respectively |

To replace a texture, set an alias in `parts.<part>.texture` or in a state rule. Declare single images in `[texture]` and base names for composite frame and button sets in `[native_texture]`. Use unique alias names across both sections. The engine checks each set against the control's type and orientation. If the check fails, the control keeps its original texture. Use `native_frame` to bind a `CUIFrameWindow` explicitly from Lua. [UI resource checks](../lua_api/#ui-resource-checks)

```ini
[windows.message_box.controls.native_button.states.hover.caption]
color = gold

[windows.message_box.windows.gw_save_message_empty.elements.message_text.parts.caption]
size = text18
```

With the `test_ui_theme` provider active, run `test_ui_theme_native` from the main menu. Close the dialog and run `test_ui_theme_native alt` to open the same preset with the `probe_alt` key. On the new build, both commands log the applied rules under `[ui.theme]`. [Native control API](../lua_api/#styling-native-controls)

#### Styling conversations, the Faction Editor, the PDA and the map

On the new build, these windows use `windows.<window>` and `elements.<key>` rules. XML from layout slots still defines the window structure.

| Window | Example element keys and contexts |
|---|---|
| `talk` | Backgrounds `top_background` and `bottom_background`, buttons `button`, `button_upgrade`, `button_exit`, and scroll views `answers_list` and `questions_list`. In `windows.question_item`, use `question` and `num_text`. In `windows.actor_answer_item` and `windows.other_answer_item`, use `content_text` and `name_caption`. |
| `hint` | `description` for the label, `frame` or `frame_line` for the border. |
| `faction_grid` | `page` with the `caption` part and `hover`, `selected`, `placeholder` and `outline` with the `bg` part. For a specific grid, add `windows.visuals_grid` or `windows.visuals_popup_grid`. An explicit persistent highlight color takes precedence. |
| `pda` | Backdrop `background_static`, divider `background_rule`, `caption_static`, `clock_wnd`, `close_button` and `tab`. Use the tab button ID to style a specific tab, for example `windows.pda.windows.eptTasks.elements.tab`. |
| `pda_tasks`, `pda_war` | `task_list`, `detail_text`, `btn_focus`, `task_rule` and `task_arrow` in Tasks, and `target_caption` and `static_our_name` in Faction War. |
| `pda_ranking`, `pda_logs` | `fraction_list`, `achievements_wnd` and `money_value` in Ranking, and `logs_list`, `filter_news`, `text_static` and `item_rule` in the logs. |
| `pda_statistic` | `master_list`, `detail_list` and `info_frame_window` in the optional tab from `actor_statistic.xml`. |
| `map` | `btn_zoom_more`, `filter_smarts`, the `properties` context menu, labels such as `t_hint_text` and `legend_text`, and scrollbars `scroll_h` and `scroll_v`. Decorations include `nav_shadow`, `map_background`, `map_frame_line` and `main_map_frame`. |

`pda_*` rules inherit the `pda` theme. The scripted Radio, Contacts, Factions and Encyclopedia tabs also inherit `pda` and keep their `pda_*_tab` keys. The map inherits its owner's theme, then applies shared `windows.map` rules and the `windows.map.windows.pda` or `windows.map.windows.faction_editor` override. The game supplies colors and icons that convey map data.

The game colors the task name at `pda_tasks.windows.second_task_wnd.elements.name` to distinguish active, read and unread tasks. Use `states.selected.bg` to highlight the selection. You can change the label size and opacity. In Ranking, `stat_caption` and `stat_info` style statistic labels and values.

Scripted tab lists apply scrollbar parts from `native_scroll`, followed by `native_list` and the individual element rules. In Contacts, `row` styles the row background and the fields on each card use their own keys. Relation and reputation colors are preserved.

```ini
[windows.pda.windows.eptTasks.elements.tab.states.selected.caption]
color = gold

[windows.map.windows.faction_editor.elements.main_map_frame.parts.frame]
color = gold
```

#### Styling inventory, trade, and looting

In the new build, the actor menu applies shared `windows.actor_menu` rules and the overrides under `windows.actor_menu.windows.<mode>`. Use `inventory` for inventory, `trade` for trading, `upgrade` for upgrades, `search` for looting, `exchange` for exchanging items with a living NPC, and `equipment` for managing that NPC's gear. The menu updates the styling context when the mode changes. Item cells use the context of their current list.

| Keys in `elements` | What they style |
|---|---|
| `grid`, `cell_frame` | The `bg` part of empty and occupied tiles respectively. Occupied tiles fall back to `grid` when they have no rule of their own. Selection, marks, and equipped highlights use the original tile styling. |
| `slot_highlight`, `grid_scroll`, `cell_item_text` | The slot highlight (`bg`), scrollbar, and stack count (`caption`). |
| `condition_progress_bar`, `slot_condition` | Item and equipment condition bars (`native_progress`). |
| `background_frame`, `static_name`, `static_weight`, `static_cost`, `description`, `descr_list` | The item tooltip frame, labels, and scrollbar. |
| `repair_button`, `upgrade_frame`, `info_name`, `info_cost`, `info_desc`, `info_prerequisites` | The repair button and upgrade tooltip. |
| `progress_state`, `progress_accuracy`, `progress_damage`, `progress_handling`, `progress_rpm` | Double comparison bars (`native_double_progress`). |

Text elements with the `$game` role, such as `weight`, `static_no_trade`, `info_prerequisites`, and `cap_ammo_count2`, keep their in-game RGB values. Themes can change their font and opacity. The game controls comparison bar fill colors by default. It also controls condition values, item icons, the availability of trades and upgrades, and drag-and-drop rules.

```ini
[windows.actor_menu.windows.trade.elements.cell_frame.parts.bg]
color = gold
```

#### Styling the HUD, minimap, and messages

In the new build, these windows use `windows.<window>.elements.<key>` rules. The available widgets depend on the selected HUD layout and game mode.

| Window | Example keys in `elements` |
|---|---|
| `hud` | Backgrounds `back`, `back_v`, `motion_background`, `static_health`, `static_armor`, `static_weapon`. Labels `quick_info`, `quick_key`, `quick_counter`, `static_ammo`, `ammo_clip`, `ammo_reserve`. Bars `progress_bar_health`, `progress_bar_stamina`, `progress_bar_armor`, `power_progress`, `luminosity_bar`, `noise_bar`. Circular indicators `progress`, `luminosity_shape`, `noise_shape`. |
| `minimap` | Backgrounds `background`, `compass`, `static_counter`, `command_edge` and labels `clock_wnd`, `counter_text`, `dist_text`. |
| `messages` | The `bodycam_frame` frame with the `bg` part, scrollbars `sp_log_list`, `mp_log_list`, `chat_log_list`, and labels `time_static`, `caption_static`, `msg_static`, `name_static`, `log_text`, `chat_text`. |
| `smart_capture_info`, `smart_show_info` | The `background` element with the `bg` part, the `smart_capture` bar (`native_progress`), and labels `status_text`, `status_text_2`, `status_text_3`. |
| `enemy_health` | The `background` element with the `bg` part and the `enemy_health` bar (`native_progress`). |

The stock capture and enemy health bar XML enables `theme_colors="1"`. Themes can change the fill color and opacity of these bars. The game controls the actual fill level, warning and in-game marker colors, blinking, fading, and Bodycam effects. When the theme sets an element's opacity, it multiplies the element's current opacity. The labels `static_fmj_ammo`, `static_ap_ammo`, `static_third_ammo`, and `static_grenade` use the `$game` role to preserve their colors.

See `GlobalWar\addons\tests\test_ui_theme` for example rules for inventory tiles, trade prices, and HUD bars.

#### Theme compatibility

| Engine build and game files | Applied styles |
|---|---|
| Engine without native exports, updated game files | Kit styling and existing scripted bindings. `skin:bind`, `skin:select` and `skin:unbind` return `false`. |
| Engine with native exports, game files without `gw_ui_native_theme.resolve` | Native windows use their original XML styling. |
| Engine with native exports and updated game files | Lua bindings and the catalog below are available. Themes using existing kit and Lua keys continue to work. |
| `ui.theme` set to `core` or without a working provider | The default kit theme and native XML styling apply. If native style resolution fails, the engine uses the original XML styling and logs a `[ui.theme]` warning. |

These builds share Addons API version `0.1.0`. Check for a native method before calling it from Lua. [Versioning policy](../changelog/#versioning-policy) · [Native controls API](../lua_api/#styling-native-controls)

#### Native key catalog

The table lists every element for which the engine requests shared theme rules. The property path is `windows.<window>.elements.<id>.parts.<part>`. A dash in the Part column means the rule can target every supported part of that control type. For `native_button` these are `caption` and `bg`. For compound controls, see the [parts table](#styling-compound-native-controls). The asterisk under system dialogs denotes shared rules for decorations with a `theme_id`. Use the value of `theme_id` to target one decoration.

The `caption` part takes `size` from the kit's font templates. The `ink` role supplies a fallback palette color when the theme changes that color. The `$game` role preserves the game's RGB. The `alpha` value ranges from 0 to 255 and multiplies the current opacity. Use supported textures and fonts. The game supplies indicator values, in-game warning colors and action availability.

| Window | Control type | Part | Element IDs |
|---|---|---|---|
| `message_box` | `native_label` | `caption` | `message_text` (`ink`) |
| `message_box` | `native_label` | `caption` | `caption_text`, `cap_host`, `cap_password`, `cap_user_password`, `cap_login` |
| `message_box` | `native_static` | `bg` | `background`, `*` |
| `message_box` | `native_static` | `icon` | `picture` |
| `message_box` | `native_frame_line` | `frame` | `*` |
| `message_box` | `native_button` | `caption` | `button_ok`, `button_yes`, `button_no`, `button_cancel`, `button_copy` |
| `message_box` | `native_button` | `bg` | `button_ok`, `button_yes`, `button_no`, `button_cancel`, `button_copy` |
| `message_box` | `native_edit` | — | `edit_host`, `edit_password`, `edit_user_password`, `edit_login`, `edit_url` |
| `messages` | `native_static` | `bg` | `bodycam_frame` |
| `messages` | `native_scroll` | — | `sp_log_list`, `mp_log_list`, `chat_log_list` |
| `messages` | `native_label` | `caption` | `time_static`, `caption_static`, `msg_static`, `name_static`, `log_text`, `chat_text` |
| `minimap` | `native_static` | `bg` | `background`, `compass`, `static_counter`, `command_edge` |
| `minimap` | `native_label` | `caption` | `clock_wnd`, `counter_text`, `dist_text` |
| `hud` | `native_label` | `caption` | `quick_info`, `quick_counter`, `quick_key`, `static_ammo`, `static_cur_ammo`, `static_fire_mode`, `ammo_clip`, `ammo_reserve` |
| `hud` | `native_static` | `bg` | `disk_io`, `back`, `back_v`, `back_over_arrow`, `static_health`, `static_armor`, `static_weapon`, `resist_back_rad`, `resist_back_fire`, `resist_back_acid`, `resist_back_psi`, `motion_background` |
| `hud` | `native_scroll` | — | `icons_scroll_view` |
| `hud` | `native_progress` | — | `progress_bar_health`, `progress_bar_stamina`, `progress_bar_armor`, `power_progress`, `luminosity_bar`, `noise_bar` |
| `hud` | `native_progress_shape` | — | `progress`, `luminosity_shape`, `noise_shape` |
| `hud` | `native_label` | `caption` | `static_fmj_ammo`, `static_ap_ammo`, `static_third_ammo`, `static_grenade` (`$game`) |
| `actor_menu` | `native_static` | `bg` | `background`, `right_background`, `left_background`, `trade_bar`, `slot_highlight`, `grid`, `cell_frame`, `upgrade_background`, `upgr_line`, `prop_line` |
| `actor_menu` | `native_label` | `caption` | `actor_money_static`, `partner_money_static`, `partner_equipment_caption`, `clock_value`, `trade_caption`, `trade_price`, `trade_weight_max`, `weight_caption`, `weight_max`, `cell_item_text`, `static_name`, `static_weight`, `static_cost`, `description`, `info_name`, `info_cost`, `info_desc`, `cap_accuracy`, `cap_damage`, `cap_handling`, `cap_rpm`, `cap_ammo_count`, `cap_ammo_types`, `cap_ammo_used_type`, `condition_caption` |
| `actor_menu` | `native_label` | `caption` | `weight`, `static_no_trade`, `info_prerequisites`, `property_text`, `cap_ammo_count2` (`$game`) |
| `actor_menu` | `native_button` | — | `trade_button`, `trade_buy_button`, `trade_sell_button`, `takeall_button`, `exit_button`, `repair_button` |
| `actor_menu` | `native_menu` | — | `properties_box` |
| `actor_menu` | `native_scroll` | — | `grid_scroll`, `descr_list` |
| `actor_menu` | `native_progress` | — | `condition_progress_bar`, `slot_condition` |
| `actor_menu` | `native_frame` | `frame` | `background_frame`, `upgrade_frame` |
| `actor_menu` | `native_double_progress` | — | `progress_accuracy`, `progress_damage`, `progress_handling`, `progress_rpm`, `progress_state` |
| `pda_war` | `native_frame` | `frame` | `background`, `center_background` |
| `pda_war` | `native_static` | `bg` | `center_background` |
| `pda_war` | `native_frame_line` | `frame` | `background_line`, `static_line1`, `static_line2`, `static_line3`, `static_line4`, `static_line_left`, `static_line_right` |
| `pda_war` | `native_label` | `caption` | `target_static`, `target_caption`, `target_decs`, `state_static`, `static_our_name`, `static_our_frac_info`, `static_our_mem_count`, `static_our_resource`, `static_enemy_name`, `static_enemy_frac_info`, `static_enemy_mem_count`, `static_enemy_resource` |
| `pda_statistic` | `native_frame` | `frame` | `chicon_frame_window`, `info_frame_window` |
| `pda_statistic` | `native_frame_line` | `frame` | `chicon_frame_line`, `info_frame_line` |
| `pda_statistic` | `native_scroll` | — | `detail_list`, `master_list` |
| `pda_statistic` | `native_label` | `caption` | `text_0`, `text_1`, `text_3` |
| `pda_ranking` | `native_frame` | `frame` | `background`, `down_background`, `actor_icon_over`, `monster_background`, `monster_over`, `favorite_weapon_ramka`, `favorite_weapon_over`, `achievements_background`, `coc_ranking_background` |
| `pda_ranking` | `native_frame_line` | `frame` | `background_line`, `fraction_line1`, `fraction_line2` |
| `pda_ranking` | `native_static` | `bg` | `center_background`, `favorite_weapon_back` |
| `pda_ranking` | `native_label` | `caption` | `money_caption`, `money_value`, `center_caption`, `fraction_static`, `stat_caption`, `stat_info`, `serial_number`, `name`, `location_static`, `location_value`, `power_static`, `power_value`, `descr` |
| `pda_ranking` | `native_scroll` | — | `fraction_list`, `achievements_wnd`, `coc_ranking_wnd`, `coc_ranking_wnd_actor` |
| `pda_logs` | `native_static` | `bg` | `item_rule`, `center_background` |
| `pda_logs` | `native_frame` | `frame` | `background`, `center_background` |
| `pda_logs` | `native_frame_line` | `frame` | `background_line` |
| `pda_logs` | `native_label` | `caption` | `center_caption`, `date_caption`, `date`, `period_caption`, `period`, `caption_static`, `date_static`, `text_static` |
| `pda_logs` | `native_scroll` | — | `logs_list` |
| `pda_logs` | `native_button` | — | `filter_news`, `filter_talk`, `btn_prev_period`, `btn_next_period` |
| `pda_tasks` | `native_static` | `bg` | `task_rule`, `task_arrow`, `top_shade`, `bottom_shade`, `keys`, `center_background`, `line_devider` |
| `pda_tasks` | `native_frame` | `frame` | `background`, `background_frame` |
| `pda_tasks` | `native_frame_line` | `frame` | `background_line`, `task_split` |
| `pda_tasks` | `native_button` | — | `btn_task_focus2`, `btn_second_task`, `btn_task_focus`, `btn_close`, `btn_view`, `btn_focus`, `expand` |
| `pda_tasks` | `native_label` | `caption` | `second_task_index`, `t_caption`, `detail_time`, `detail_text` |
| `pda_tasks` | `native_button` | — | `name` (`$game`) |
| `pda_tasks` | `native_scroll` | — | `task_list` |
| `pda` | `native_static` | `bg` | `background_rule`, `background_static`, `task_host`, `noice_static` |
| `pda` | `native_label` | `caption` | `caption_static`, `clock_wnd` |
| `pda` | `native_frame_line` | `frame` | `mbbackground_frame_line`, `timer_frame_line` |
| `pda` | `native_button` | — | `close_button` |
| `pda` | `native_tabs` | — | `tab` |
| `talk` | `native_static` | `bg` | `top_background`, `bottom_background`, `frame_top`, `frame_bottom` |
| `talk` | `native_frame_line` | `frame` | `frame_top`, `frame_bottom` |
| `talk` | `native_button` | — | `button`, `button_upgrade`, `button_exit`, `question` |
| `talk` | `native_label` | `caption` | `content_text`, `name_caption`, `num_text` |
| `talk` | `native_scroll` | — | `answers_list`, `questions_list` |
| `hint` | `native_frame` | `frame` | `frame` |
| `hint` | `native_frame_line` | `frame` | `frame_line` |
| `hint` | `native_label` | `caption` | `description` |
| `faction_grid` | `native_label` | `caption` | `page` |
| `faction_grid` | `native_static` | `bg` | `hover`, `selected`, `placeholder`, `outline` |
| `map` | `native_static` | `bg` | `nav_shadow`, `btn_nav_parent` |
| `map` | `native_frame_line` | `frame` | `map_background`, `map_frame_line`, `main_map_header` |
| `map` | `native_button` | — | `btn_legend`, `btn_up`, `btn_zoom_more`, `btn_left`, `btn_actor`, `btn_right`, `btn_zoom_less`, `btn_down`, `btn_zoom_reset`, `btn_layer_surface`, `btn_layer_underground`, `filter_treasures`, `filter_quest_npcs`, `filter_secondary_tasks`, `filter_primary_objects`, `filter_smarts`, `filter_squads`, `filter_transitions`, `legend_close` |
| `map` | `native_label` | `caption` | `simple_text`, `t_caption`, `t_time`, `t_time_rem`, `t_hint_text`, `header_text`, `legend_caption`, `legend_text` |
| `map` | `native_frame` | `frame` | `hint_frame`, `legend_frame`, `main_map_frame` |
| `map` | `native_scroll` | — | `scroll_h`, `scroll_v`, `legend_list` |
| `map` | `native_menu` | — | `properties` |

#### Targeted styling and returning to core

This example styles the price label in the trade context and restores the default styling of native controls for looting.

```ini
[windows.actor_menu.windows.trade.elements.trade_price.parts.caption]
color = ink
size = text18

[windows.actor_menu.windows.search]
extends = core
```

To restore the default for the whole slot, select the base provider under Options → Appearance → gw_ui interface theme, or run `slot_select ui.theme core` in the main menu. Switching recreates Lua. The menu, PDA and HUD resources each have their own slot.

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

- **In game**, open Options → Appearance. Each slot except `world` has its own page. Pick a provider card and click Apply. Cards show the preview and when the choice takes effect. When there are several providers, Details opens the [provider panel](#provider-panel). The game locks `save_bound` slots during a playthrough.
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

Live slots of the base game: `ui.background`, `ui.pda`, `ui.pda_map`, `ui.pda_tasks`, `ui.pda_war`, `ui.inventory`, `ui.talk`, `ui.hud`, `ui.minimap`, `ui.statistic`, `ui.upgrade`, `ui.scopes`, `ui.crosshair`, `ui.messages`, `ui.icons`, `ui.cursor`. An addon makes its own slot live with the `live` flag (see "[Own slots of an addon](#own-slots-of-an-addon)").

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

**Options registry keys.** The options window registers the slot pages the first time it opens. For `gw_options.get` the registry uses `appearance_sound` for `ui.menu_music` and `audio.*`, `appearance_weather` for `world.*` and `appearance` for the rest. The row ID is `gw_slot_` followed by the slot ID with dots replaced by underscores, for example `gw_options.get("appearance:gw_slot_ui_background")`.

The internal function `ui_mm_opt_appearance.register_slot_tab(prefix, tab)` changes the registry key for matching slots. The longest prefix wins. Call it from `on_load` before the first options window is built. Late calls and invalid arguments return `false` and log a warning. This function is outside the stable `addons.*` API.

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
