---
title: "What's new in the Addons API"
description: "Versioning policy and a list of changes that matter to an addon author. The Addons API and Plugin API have not been released yet: the version stays 0.1.0, and contracts may change before release without a version bump…"
sidebar:
  label: "What's new in the Addons API: versions and changes"
  order: 21
importedUpdated: 2026-11-27
---

The versioning policy and a list of changes that matter to an addon author. **The Addons API and Plugin API have not been released yet**: the version stays `0.1.0`, and contracts may change before release without a version bump.

See also: "[Glossary](../glossary/)", "[How the game assembles addons](../pipeline/)", "[How-to and FAQ](../howto/)", "[Addons](../)".

2026-12-30 — Added [game_graph():routes_from](../lua_api/) for directed batch routing.

2026-12-29 — Added combat orders, nearby cover search and tree steps [Zone Tactics](../lua_api/).

2026-12-29 — Added squad scheduling, cover pose and firing checks [Zone Tactics](../lua_api/).

2026-12-29 — Added pair selection, GOAP actions and managed SmartCover lifetime [Zone Tactics](../lua_api/).

2026-12-29 — Added combat position and SmartCover step reservations [`level.reserve_combat_position`](../lua_api/).

2026-12-29 — Added combat position queries [`level.combat_positions`](../lua_api/).

2026-12-29 — Added batched obstacle scanning for cover [`level.scan_cover_obstacles`](../lua_api/).

2026-12-19 — Added the [native theme key catalog](../slots/#native-key-catalog), the [build compatibility table](../slots/#theme-compatibility), and [examples of targeted styling and restoring the base theme](../slots/#targeted-styling-and-returning-to-core).

2026-12-19 — The new build adds theme support for [inventory, trade, upgrades, looting, and exchange](../slots/#styling-inventory-trade-and-looting) and for the [HUD, minimap, messages, capture bars, and enemy health bar](../slots/#styling-the-hud-minimap-and-messages). Themes style backgrounds, labels, and supported bars while respecting in-game colors and effects.

2026-12-19 — The new build extends styling for menus, saves and system dialogs. It adds theme keys for [conversations, hints, Faction Editor model grids, the PDA and the map](../slots/#styling-conversations-the-faction-editor-the-pda-and-the-map). Kit input fields and scrollbars apply native styles, and scripted PDA tabs inherit the PDA theme.

2026-12-19 — Added styling for [native input fields, lists, tabs, scrollbars and indicators](../slots/#styling-compound-native-controls). Lua can query captured input, read and set caret and selection colors, and call `CUIScrollView:SetScrollBarVisible` and `CUIProgressBar:SetThemeColorsAllowed`.

2026-12-19 — The new build supports [system dialog themes](../slots/#styling-system-dialogs) and [binding native controls from Lua](../lua_api/#styling-native-controls). Themes supply colors, fonts and textures for supported controls. The `test_ui_theme_native` command opens an example and logs the applied rules.

2026-12-19 — The new build adds [UI resource checks](../lua_api/#ui-resource-checks) through `HasNode`, `HasTextTemplate`, `IsUITextureValid` and `TrySetThemeTexture`. The kit checks templates against the loaded XML and keeps the remaining theme properties when it rejects an image substitution.

2026-12-18 — A [layout smart terrain](../lua_api/#layout-smart-terrains-smart) can use `point` to set the seat and facing direction for a `campfire_point` job. Leave it empty for automatic placement.

2026-12-18 — Added [`CUIDialogWnd:SetWorkInPause(bool)`](../lua_api/#dialog-input-while-paused-setworkinpause) to allow input during pause. Fixed the debug spawner when the "Pause the game" checkbox is enabled.

2026-12-17 — One addon can offer several [choices in a slot](../slots/#multiple-choices-from-one-addon). `addons.slots()` now reports `provider.owner`. Existing provider IDs are unchanged.

2026-12-16 — Added: layout format `2` with smart terrains, installation through `[gw_level_layouts]`, the `addons.layout_smarts`, `layout_smart`, `layout_smart_object` API, `simulation/props/<smart_name>` props snapshots, and preview rules without smart terrains.

2026-12-15 — Fixed: isolated control contexts, input release on tab changes and hiding, screen recreation, list scaling, the default `scroll_view` template, and the split between `suspend` and `release` for a cached window. Options correctly roll back changes and refresh native token combos on reopening.

2026-12-15 — Added: `addons.ui.xml_view`, `addons.ui.templates`, `scroll_view`, the `influence` slider profile, native editor options, `spec.ui=true` for `addons.mode_panel`, and shared mode drawing primitives. Fixed: showing decorations again keeps input disabled; percentage commit callbacks are registered once.

## Versioning policy

- **One version for everything.** The Addons API (manifest, `addons.*`, events, saves) and the Plugin API (`gwp_api.h`) share one `MAJOR.MINOR.PATCH` version, currently `0.1.0`. In the log and in `addon_list` it is called `Plugin API` (`* [addons] Plugin API 0.1.0, platform ...`). It is the same number.
- **"Major"** in semver terms: from `1.0` on, it is the first number. Before `1.0`, it is the pair `0.x` (`0.1` and `0.2` are different majors).
- **What gets bumped:**

| Change | From 1.0 | Before 1.0 |
|---|---|---|
| additions only (new functions, fields at the end of structs, constants, events) | MINOR (`1.2` → `1.3`) | PATCH (`0.1.0` → `0.1.1`) |
| breaking (removal, reordering, a changed signature or meaning) | MAJOR (`1.x` → `2.0`) | MINOR (`0.1` → `0.2`) |

- **Addon compatibility.** An addon loads if its `api_min` has the same major as the engine and `api_min` is not newer than the engine. Otherwise it is `failed`: `needs Addons API <version>, engine has <version>` (you need a newer game) or `built for Addons API <major>.x, engine has <version>` (you need an addon version built for this engine). Addons that depend on it get `dependency '<id>' failed (...)`.
- **Deprecation.** A `GwpEngineApi` function is never removed or set to `NULL` within a major. It is removed only with the next major (before 1.0, with a new MINOR).
- Only the game developer changes the version, at release time.

More: "[Plugin API: versions and compatibility](../../plugins/api/versioning/)", "[The addon section](../../plugins/manifest/#the-addon-section)".

## Which api_min to write

```ini
[addon]
id      = my_mechanic
; has code ([lua], .script/.lua scripts or [plugin]):
; the Addons API version the addon was tested on
api_min = 0.1.0
```

- An addon with **content only** (textures, models, sounds, DLTX, XML) does not need `api_min`: without it, it loads on any API version.
- No field, an empty value, or `0.0.0` means no requirement. Write three numbers: the catalog accepts only `MAJOR.MINOR.PATCH`; the engine reads `1.2` as `1.2.0` with a warning.
- For an addon with a plugin that has no `[plugin] api_min`, `[addon] api_min` applies.

More: "[api_min: only for addons with code](../publishing/#api_min-only-for-addons-with-code)".

## Before the release

- Until the release, everything new is added under `0.1.0`. An engine build with the same version may not have a function from the reference yet. Check optional plugin functions with `GWP_API_HAS`. In Lua, check that the function exists before calling it.
- Breaking changes are possible before the release without a version change: after you update the game, rebuild your plugin and re-read this log.
- Every item in the log is done in code; most of them have not been tested in a built game yet. If the behavior differs from the description, tell the developer.

## Changelog

Only what an addon author sees.

- The optional nonpersistent data bus key `gw_zone_tactics/movers/<squad_id>` sets the share of fighters allowed to advance (0–100 percent). Zero pauses new bounds and preserves active routes. Erase the key on squad removal and unload.
- Squad combat now supports additional fighters via `level.combat_orders` and movement flags in `level.choose_combat_pair`.
- Added `alife():create_temporary_smart_cover` for [temporary smart covers](../lua_api/#temporary-smart-covers), the `temporary` flag and the `attack_offset` profile setting. Lua cover queries now return `cover_point` snapshots. The save format and plugin API and ABI are unchanged.
- Added Lua methods `has_action` and `has_evaluator` for [checking IDs in an NPC planner](../lua_api/#checking-ids-in-an-npc-planner). An addon can check both slots before installing a scheme. `remove_action` finalizes the running action before removal and ignores missing IDs.
- Added the live [`ui.background`](../slots/#shared-menu-background) slot for the shared background of the menu, pause screen and standard sections.
- Added the [`ui.theme` slot](../slots/#gw_ui-interface-theme) and [UI kit themes](../lua_api/#ui-kit-themes) with presets for windows and controls.
- `ui.theme` supports [control states and parts](../lua_api/#control-states-and-parts). List rows, combo entries and tiles can have individual style IDs. `ResetTextColor()` restores the themed button color.
- `ui.theme` now supports checked row colors and `influence` track edges. Lists follow `control.fill`. If a replacement font is missing in a built-in profile, `gw_ui` keeps the original template.
- The theme now covers elements in the main menu, faction editor, Options, game modes, PDA, and other windows. [Window and element IDs](../slots/#window-and-element-ids)
- `xml_view:label` accepts `color_role`. `xml_view:label_color` returns the caption color for the row's current state. [XML view over an addon's XML](../lua_api/#xml-view-over-an-addons-xml)
- Added `gw_loading_screen.xml` to [`ui.loading_screen`](../slots/#layered-loading-screen) with layers, progress, a ready prompt and music.

### 2026-12-16 — layout smart terrains

- Added: layout format `2` with smart terrains `[smart@<level>@<name>]`, jobs `[job@<level>@<smart>@<name>]` / `[job@<level>@<smart>@<name>.params]`, and services `[service@...]`. Old `format = 1` is still read as before. Added 20 built-in jobs, external logic, six service roles and a trade profile picker.
- Added: installing files with smart terrains through a `[gw_level_layouts]` DLTX patch. Smart terrains get stable names `gwls_<layout>_<level>_<smart>`, are created before start positions are populated, and appear in the Faction Editor as external map points. `[gw_patrol_files]` for patrols remains a separate section.
- Added: `addons.layout_smarts(id[, level])`, `addons.layout_smart(id, name[, level])`, `addons.layout_smart_object(id, name[, level])`. The docs cover saved ids, owner/type overrides from Faction Editor files, `opts.smarts = false`, and the rule that a draft with `opts.id` does not create persistent smart terrains.
- Fixed duplicate smart terrain registration and lost service assignments when packing a garrison. Jobs sharing an external logic section can now go to different NPCs. The editor checks guard relief and role conflicts before export.
- Added: runtime props provider documentation for layout smart terrains: final numeric props are published to `data_bus` under `simulation/props/<smart_name>`; the Plugin API ABI did not change. See "[Level layout](../lua_api/#level-layout-addonslayout_)" and "[How to: level layout](../howto/level_layout/)".

### 2026-12-15 — native Lua API for modes and save dossiers

- Added: documentation for the existing `level.command_*` camera, input and NPC selection functions, `level.evolution_*` body control and feedback functions, and `saved_game_dossier_info` save metadata reader. Covers types, limits, lifecycle and consuming pending events: [command mode](../lua_api/#engine-command-mode-levelcommand_), [Evolution](../lua_api/#engine-body-control-in-evolution-levelevolution_), [dossier](../lua_api/#engine-save-dossier-saved_game_dossier_info).

### 2026-12-15 — `addons.ui.xml_view`, `controls.suspend`, and kit mode-panel rendering

- Added: `addons.ui.xml_view(screen, source_xml_or_filename)` — a mixed view over an addon's XML. `container`, `panel`, `label`, `image`, and `scroll` stay native, while `button` and `edit` use kit controls on XML geometry. The source XML keeps the size, text, font, `align`, `complex`, and edit limits; `xml_view` does not apply extra screen scaling, and the source edit template must be textureless.
- Added: `addons.ui.controls.suspend(owner)` for a cached window. It clears focus/capture/popup/drag/hover but keeps registrations and the controls themselves for the next show. `release(owner)` remains the final close.
- Added: opt-in `spec.ui = true` in `addons.mode_panel`. `build(wnd)` receives `wnd.ui` and `wnd.view`, `wnd.xml` is preserved, and `wnd:add_edit`, `new_list`, `new_preview`, and nodes from `wnd.view` use the same kit. The old spec without `ui` stays compatible.

### 2026-12-15 — kit: Meatgrinder footer buttons

- Added: `meat_back` and `meat_start` styles with the original textures, fonts and secondary caption.
- Optimizations: Back and Start use shared `kit.button`; local drawing and handlers were removed. Hover, scaling and launch locking are covered by tests.

### 2026-12-15 — kit: Last Stand buttons

- Added: `theme.last_stand_button` flat button profiles with the original colors, fonts and immediate hover feedback.
- Optimizations: screen buttons, picker cards and clickable fields use `kit.button`; local state drawing and handler registration were removed.
- Fixes: the hidden empty-slot border and the invisible dropdown dismissal area remain hidden after repainting.

### 2026-12-15 — kit: Survival awards button

- Added: the `survival_award` style with the original awards dialog’s gold palette.
- Optimizations: Survival menu and awards buttons use shared `kit.button`; removed the local button handlers and duplicated animation calculations.
- Fixes: Continue plays one click sound instead of two; closing awards releases the kit state.

### 2026-12-15 — shared mode components and kit input

- Added: `selection_card` choice cards, the `radio` facade, Survival bronze button styles, independent mode font templates and row profiles.
- Fixed: keyboard input and text commits, hidden control activation, combo placement without a screen callback and closing when hidden. Options checkboxes follow a two-column grid; mixed rows stay together.
- Verification in the built game remains required: the stand does not reproduce final font rendering or engine input routing.

### `addons.ui` fixes

- A control’s `on_change` now runs instead of the screen callback. Clicking a track to dismiss a combo leaves its value unchanged; deselecting a `plate` button hides its inner border.


### 2026-12-15 — kit: a scroll bar for a long combo list

- An open `addons.ui.combo` list longer than its window (more than `theme.metrics.combo_rows` = 10 items) now has a
  scroll bar on the right — a track and a thumb. The thumb is dragged with the mouse, a click on the track moves it to
  the place of the list: a long list (screen resolutions, sound devices) no longer has to be scrolled with the wheel for
  long. The rows and the text of the list are narrower by the width of the bar, so a click on it does not pick the row
  under it.

### 2026-12-15 — kit: a check box as a row button (`style = "row"`), the check boxes of the options are buttons

- `addons.ui.toggle` got a new style `style = "row"` — the check box as a row button, as the toggles of the last stand
  window: the whole given width is a button (a plate, a frame, the selected shade while the box is on), the box with
  its mark on the left, `text` is the caption next to it and the state text is on the right (`on_text` / `off_text`,
  the strings `ui_mm_option_on` / `ui_mm_option_off` by default). `GetCheck` / `SetCheck` / `activate` are the same
  for both styles; the height of the button is `theme.metrics.toggle_row_height`.
- The options window draws its check rows with that button: a check row is a compact row button with its caption and
  "ON / OFF" (`theme.metrics.toggle_row_width`, 260 — the length of the longest caption, not the whole row). A row
  of two check boxes stays one row: the buttons share its width (`theme.metrics.toggle_col_gap`, the first at the left
  edge, the second at the right one). A mixed row (the "Auto" box next to a slider, a check box next to a list) is
  laid out as separate rows - every column on a row of its own.
- In the last stand window the mark of a check box and the arrows drawn with lines are no longer flipped: the angle
  of a line is set with a minus (`-atan2`), as the kit does.

### 2026-12-15 — kit: a segmented slider (`style = "segments"`)

- `addons.ui.track` got a new style `style = "segments"` — a segmented gauge (a row of cells filled up to the value and
  a wide thumb), the look of the share bar of the factions in the last stand window. `accent` is the color of the fill
  and of the thumb (an RGB triplet, `theme.control.bar_fill` by default), `segments` is the number of cells (by default
  `theme.metrics.segment_count`, 25). The value, `GetIValue` / `SetIValue` and the drag work as on a usual slider.
- The kit palette got the three channel colors `theme.channel_r`, `theme.channel_g`, `theme.channel_b`: the options
  window paints the rows of the RGB editing with them.

### 2026-12-15 — the `ui.hud` slot: HUD variants of the base itself and their previews

- In the slot catalog (`configs\misc\slots\slots.ltx`) the base may now give a slot variants of its own — a section
  `[<slot>.provider.<id>]` with the keys `name`, `description` and `preview`. Such a variant has no file set and no
  `entry`: it is not an addon, the scripts of the base read the choice (`addons.slot_active`) and learn about a switch
  from `ui_on_slot_live_applied`.
- In the settings a variant of the base stands in the list next to `core` and the providers of addons, it is chosen and
  stored as any provider (`appdata\addons.ltx [slots]`, `-slot <slot>=<id>`, `addons.slot_select`), and the details
  window marks it as built in. The preview is the `preview` key, a texture in the base `gamedata\textures\`.
- The base gave its own variants to the `ui.hud` slot: `relic` (the HUD of the Bodycam mode) and `aurelius` (the
  Aurelius HUD); the HUD choice is no longer a separate option in the "HUD" section, but a slot row of "Appearance".
- An addon with the same provider id does not get into such a slot (`~ [addon:<id>] [slot.<slot>]: the slot has a
  provider of the base with this id already, ignored`).

### 2026-12-15 — kit: a double click of a list, the keyboard skips disabled rows, slanted lines

- A double click on a row of a list (`addons.ui.list`): the change callback (`on_change` / `ctx.on_change`) gets
  `reason = "double_click"` as the second argument — the second click on the same row within 250 ms (the rows of the
  list of the kit are buttons, the engine double click event never reaches them, so the list counts the time between
  the clicks itself). Rows of the settings window lists with `on_db_click` get the double click again.
- The keyboard of the kit skips disabled rows (`Enable(false)`), and a screen made by `addons.ui.screen` works from the
  keyboard without an explicit `set_active_group`: the first group of the screen becomes the active one.
- Lines drawn by `draw:line` / `draw:arrow` (`draw:line_id`) are no longer mirrored: the angle is set as `-atan2`, the
  way the engine does it (the arrow of a combo and the tick of a check box pointed the wrong way).

### 2026-12-15 — the mod's UI kit for addons: `addons.ui`

The kit that draws the mode screens and the settings window is now open to addons: the field `addons.ui` gives it whole
— the palette, the drawer, the scale, the controls (a check box, a slider with marks, a switch, a combo, a list, a
text field, a button in the art styles of the mode screens), the animation and the texture cache. It is an addition to
the engine UI, not a replacement: your own windows, `addons.hud_window`, `addons.mode_panel`, the old controls and XML
layouts work as before.

New: `addons.ui.screen(owner, opts)` — the kit screen for your own window (the owner is filled in and the screen is
remembered for the window), `addons.ui.screens(owner)` and `addons.ui.release(owner)` — to release the controls of the
window when it closes and in `on_unload` of the addon. Details: "[The mod's UI kit for addons](../lua_api/#the-mods-ui-kit-for-addons-addonsui)".

### 2026-12-15 — the settings window on its own controls, a faster faction scroll

The settings window is drawn with the game's own controls in the style of the mode screens: check rows, sliders, lists,
text fields and buttons now look like the screens of Last Stand and Quick Game, and the game draws the captions and
the values of the rows too. The values live in a table of the window: "Apply" writes them into the game, "Cancel"
rolls back to the state at opening, "Reset" restores the defaults of the tab, and the status line at the bottom says
when a part of the settings needs a restart. The rows an addon adds (`gw_options.register` / `patch`) work as before:
their storage, callbacks and the `axr_options.ltx` format are unchanged.

In Last Stand (the faction picker of the mode window) the mouse wheel scrolls the list four times faster, as in Quick
Game.

### 2026-12-14 — settings window: categories, two panels and the place of addons

The settings window is made in the style of the save window: two panels on the left (categories and their tabs, both full height, scrolling) and the screen of the chosen tab on the right. The settings of addons live only in the "Addons" category.

**Added**

- `addons.options.register_tab{ category = "..." }` — the category of the first panel: `video`, `sound`, `game`, `controls`, `interface`, `alife`, `optimizations`, `addons`. The label of a row of the second panel is the `sub_caption` field (the `caption` by default).
- `addons.options.get_categories()` (and `gw_options.get_categories()`), `gw_options.get_category(id)`: the categories of the window and their captions. Eight categories in the first panel; the second one holds the tabs of the chosen category by `order`. "Game" holds "General", "Mutants", "Capturing"; "Addons" holds "Weather", "Events", "Night" and the tabs of addons.
- `split = { {id, from = "<id of the anchor row>", caption} }` of `register_tab`: the tab is cut into subsections of the second panel by its heading rows (that is how "Interface" became five subsections: PDA, Inventory, HUD, Fonts, Hitmarkers). The base tab itself is not shown, its rows live in the parts.
- The rows of the choice of a slot provider (the appearance) are subsections of their own, "Appearance": `appearance` (the "Interface" category), `appearance_sound` ("Sound"), `appearance_weather` ("Addons"), not a block inside other tabs.

**Changed**

- The window makes the rows of the panels from the registry itself, so `register_tab` no longer needs the `button` field: a tab goes into the second panel by `order`, an addon needs no buttons of its own. The number of tabs in a category is not limited - the panel scrolls (no slots, no pager).
- A tab of an addon (owner is not `core`) always lands in "Addons", whatever `category` says; the window warns about it in the log.
- The coordinates of the rows (`geometry.x`, `geometry.width`) and the widths of the templates are scaled to the width of the tab area (`ROW_SCALE`), so the old numbers stay valid.
- The controls of the window follow the style of the game-mode windows: the checkboxes of every tab use the new texture (22×22), the sliders got a new track and a bronze knob (the slider ids of `CUITrackBar` moved into the atlas of the options window).
- The mouse wheel of the "Quick game" window (the grid of the factions) scrolls three times further per notch.

**Removed**

- `gw_options.SLOT_BUTTONS`, `gw_options.SLOT_TABS_MAX`, `gw_options.SLOT_BUTTON_PREFIX`, the `main_dialog:tab` and `gw_tab_pager_*` nodes of the layout, the `ui_mm_gw_tabs_page` string.
### 2026-12-11 — spawner: a grid of icons instead of the list

The tab "Spawn" shows the objects as a grid of icons on a new engine component, `CUIItemIconGridWnd` (the way of the faction visual grid): no window per cell, the length of the list costs nothing.

**Added**

- `ctx:grid(x, y, on_select, on_double)` in the kit of a tab: a grid of cells by sections (`:set(sections)`), a click — `on_select(ctx, section)`, a double click — `on_double(ctx, section)`. The icon of a cell is `inv_icon` of the section; an object without one (creatures, squads, anomalies) is a placeholder cell.

**Changed**

- The list of objects of the tab "Spawn" is a grid of icons of any length: 9 000 objects cost what 90 do. An object takes as many cells as its inventory picture (`inv_grid_width` / `inv_grid_height`: a pistol 1×1, a rifle 6×2) and the icons keep the order of the list — left to right and top down, with no overlaps; the cell size (36×40) is the `item_grid` template attributes. The icon textures are read in from the disk by themselves (a few a frame), no clicking is needed. The text list stays where no object has an icon at all — the categories of creatures, squads and anomalies (there one looks for names).

### 2026-12-11 — spawner: panels over the HUD

The look of the debug spawner window. What matters to an addon author: `ctx:panel` and the `ctx:button` highlight look different, and there is a new text style, `panel_title`.

**Added**

- `ctx:label(..., "panel_title")` — the title of a row over the panel of a tab, centered.

**Changed**

- The panels of a tab (`ctx:panel`) are dark and translucent with a thin light line, as in the debug menu of Anomaly. The window has no common backdrop in the game any more: the panels lie over the HUD (the main menu background is drawn only over the main menu without a level).
- The highlight of `ctx:button` on hover is a veil and a light bar at the bottom edge; on the selected tab it stays lit.

### 2026-12-04 — the `[addon] game` field: the game releases an addon is made for

The catalog and the launcher. The engine, the Plugin API and saves are not affected: the engine does not read the field.

**Added**

- The manifest field `[addon] game` — tags of the game releases the addon works on: `*` masks, a lower patch bound (`>= patch_tag`), a comma-separated list (`game = 0.5*-Beta, Global-War-Dev`, `game = Global-War-Dev >= 0.5.5-patch3`). It is now a working field, not a reserved one. See "[Game releases: game](../../plugins/manifest/#game-releases-game)".
- The catalog validator: the format error `manifest_bad_game`, the warnings `manifest_no_game` (no field) and `manifest_empty_game` (an empty value). A version in `index.json` now has the `games` field.
- The launcher compares `game` with the release of the installed game and shows labels: "for another game release" (not installed into this installation), "the game release is not specified" (the version has no `game`: visible with a warning, install and update disabled), a gray "the game release of the installation is unknown" (installable). The launcher does not switch off an already installed addon, it only marks it.

**What authors should do**

- Addons already published without the field need a new version with `game`: the new launcher does not install them while the field is missing. See "[Game releases: game](../publishing/#game-releases-game)".

### 2026-11-30 — owner of layouts, routes, and panels; addon mode rules; mode saves

Base game Lua only, except for the war policy, which needs a rebuild of the `gw_eoc` plugin. The Plugin API did not change, and saves from earlier games are not affected.

**Added**

- `utils.ltx_text_precheck(text)` → `true` or `false, reason`: checks ltx text before `create_ini_file` for structure errors that crash the parser (a section header without `]`, a section defined twice, a parent not declared above) and for `#include`. The reason contains the line number.
- The mode rule `bodycam = true` turns on the bodycam HUD, as in Meat Grinder.

**Changed**

- The owner of `addons.layout_load`, `layout_load_text`, `route_define`, `route_follow`, and `gw_mode_panel.open` is the calling addon, including outside `on_load` (`on_game_start`, `actor_on_first_update`). `addon_reload` and disabling the addon remove its layouts, routes, squads on routes, and panel windows. `opts.owner` takes priority; the base game does not change the `opts` table.
- `layout_load_text`: the same `name` and the same text do nothing; different text without `replace = true` returns `nil, "exists"`; a structure error returns `nil, "format"` and a warning with the line number. Replacing with `replace` keeps the layout's place in the load order. A draft with `opts.id` does not replace runtime paths that another layout has already handed to the engine (a warning).
- `route_define` with ltx text checks the structure and, on error, returns `nil` with a warning. The "keep online" flags of the squad and its members are returned to the engine when the route ends, on `route_stop`, when the squad or the route is lost, and when the owner is unloaded.
- The `sim` rule: `mutants = true` turns on mutant spawning and the initial mutant population of the world, even if the player turned the option off; `false` turns it off; `nil` follows the player's option.
- The `loot = "clear"` rule removes both corpses with items and the weapon dropped from the hands on death.
- The `pda` rule: a shell without the `activate` and `open` functions is ignored, with a warning in the log.
- The `fast_travel(kind, target)` rule: the "fast travel" item in the map menu is checked against the same target (level) as the transition itself.
- Quests: `"any"` and `"giver"` inside `givers` are counted by the offline board (`gw_tasks.append_available_offline`) the same way as online.
- A save of an addon mode or challenge whose addon no longer exists: it is marked in the load window and is not loaded (the "Delete" / "Cancel" window). If it is loaded another way, the player sees a message and the game returns to the main menu.
- The war policy `rules.policy` (the `gw_eoc` plugin, rebuild needed): the policy is sent when a save is loaded, on `on_game_load`, and once more on the actor's first update; on a new game and on a level change, it is sent on the first update. The plugin clears it on `alife_on_start`. `levels_active`: besides `target_levels_deny` and `spawn_levels_deny`, Lua sends a `levels_inactive` entry. Bases on those levels do not look for targets, and their recorded targets are removed. Long-range target search passes through such levels in transit.
- The target ban (`target_smarts_deny`, `target_levels_deny`) is observed everywhere: a banned smart terrain stays an "anchor" for the front distance but does not become a target; already recorded banned `target_smarts` are removed on the next step (including for the passive tactic); they do not take part in the random choice of an attack target; mutants are not sent to them.
- An unknown policy entry and an invalid smart terrain or level id (not an integer, negative, out of range) are skipped with a `mode_policy: ...` warning, and the rest of the policy is applied (before, the whole policy was rejected).

**Fixed**

- The `heli_kills` and `heli_rocket_kills` statistics count only the hit that brought the helicopter down, not hits on the wreckage.

See "[Mode rules](../lua_api/#mode-rules-rules)", "[Level layout](../lua_api/#level-layout-addonslayout_)", "[Routes](../lua_api/#routes-addonsroute_)", "[Mode panel](../lua_api/#mode-panel-addonsmode_panel)".

### 2026-11-29 — engine fixes from the review: patrol paths, map clicks, search window, skills

An engine rebuild is needed; the Plugin API did not change.

- `level.patrol_paths_load(text[, replace])` now also returns an array of the names of the added paths. Bad text (an unclosed `[`, a repeated section, an undeclared parent) does not crash the game but gives `0, {}`. Paths from `[gw_patrol_files]` cannot be replaced or removed from Lua. A removed or shortened path that logic refers to no longer crashes the game. A path name from a section is lowercase; the `name` key keeps its case. `addons.layout_unload` removes only the paths of its own layout. See "[Patrol paths from ltx](../lua_api/#patrol-paths-from-ltx-levelpatrol_paths_load-patrol_path_remove-patrol_path_is_runtime)".
- PDA map: any click (on a spot or on empty space, any button) arrives on release, with the spot that was pressed. A left click on a spot without a quest and a middle click on a spot no longer count as a click on empty space. A right click on a spot that an addon has taken does not open the empty-space menu. `map_spot_on_added` and `map_spot_on_removed` arrive in the order the spots are placed and removed.
- After a corpse or a stash disappears, `addons.inventory_reload()` closes the search window instead of crashing.
- Actor skills (`set_actor_factor`: `reload_speed`, `draw_speed`) no longer speed up NPC weapons. Animation marks take speed into account. A detector shown while aiming goes into the aiming pose.
- `script_light` / `script_glow`: they light up after the first `set_position`, the texture can be changed at any time (applied at the end of the frame), `type` is only 1 or 2, and `set_cone` in radians is limited to 1°…120°.
- `get_console():is_user_command()` is counted separately for each thread.

### 2026-11-26 — Meat Grinder PDA and supply for addon modes

Lua only. The Plugin API did not change, and saves from earlier games are not affected.

**Added**

- `gw_game_modes.meat_pda()` is the Meat Grinder PDA shell (the "Map", "Messages", and "Supply" tabs) for the mode rule `pda`: `rules.pda = function() return gw_game_modes.meat_pda() end`.
- The Meat Grinder supply terminal works in an addon mode if the mode keeps `session.supply = gw_meat_supply.restore(...)` in the session (check with `gw_game_modes.addon_supply()`). Ordering, category refills, and ammo top-ups work as in Meat Grinder. The mode awards tokens itself: `gw_meat_supply.credit(session.supply, n)`. The "Next supply token" timer shows `session.supply_left` (seconds).

For an example, see the "Slaughter" mode of the `test_layout_arena` addon. See "[Mode rules](../lua_api/#mode-rules-rules)".

### 2026-11-26 — layout areas are tracked, usable points, and an object on a point

Base game Lua and event declarations. The Plugin API did not change: a plugin subscribes to the new events by name.

**Added**

- `[area@<level>]` areas are tracked like bounds. Inside means: closer than the radius in the plan view, and in height from `y - 5` to `y + max(radius, 10)` m. Functions: `addons.layout_in_area(id, name, pos|obj|id[, level])`, `addons.layout_area_objects(id, name)`. Event bus events `layout_area_on_enter` and `layout_area_on_leave` (`layout, area, object_id, level, reason`; the reasons are the same as for bounds). `bound_interval` now applies to areas as well.
- Usable points: at the end of a point entry, the options `use = <localization string> | 1`, `use_radius = <m>`, `prop = <section | model>`. Other `key = value` pairs go into the point's `opts` (`addons.layout_point`). Aiming at a point shows the hint "[key] text" (the static `gw_layout_use_hint`, default string `st_gw_layout_use`). Event bus events `layout_point_on_focus` (`layout, point, focused, level`) and `layout_point_on_use` (`layout, point, object_id, level`). The point search runs once every `use_interval` ms (`[gw_layout_settings]`, default `100`) and only while someone is subscribed to `layout_point_on_use`. The addon decides what using the point does.
- Edits during the game: `addons.layout_point_use(id, name, opts|false|nil[, level])`, `addons.layout_point_prop(id, name, what|false|nil[, {level, h, lift}])` (`false` removes it, `nil` returns it to what the file says), `addons.layout_point_prop_object(id, name)`. Nothing is saved: the edits live until the layout is unloaded or the Lua state ends; on the addon's `addon_reload` they return to the file.
- The `gwd_level_editor` editor: the point fields "Use" (`use`), "Use radius" (`use_radius`, ImGui only), and "Object" (`prop`); the checks "The hint has no translation" and "No section or model for the object"; point objects are counted in `requires`.

See "[Areas: enter and exit](../lua_api/#areas-enter-and-leave)", "[Usable points](../lua_api/#usable-points-use-and-an-object-on-a-point-prop)", "[How-to: level layout](../howto/level_layout/)".

### 2026-11-25 — Achievements became part of the game: `addons.achievements` and registries

Base game Lua, event declarations, and the engine (a **xrGame** rebuild is needed). The `gwd_achievements` addon has been moved into the base game.

**Added**

- Achievements are part of the game. The "Achievements" tile of the start menu is always visible, and a click opens the base game window; the `main_menu_on_achievements_click` event still reaches subscribers.
- The `addons.achievements` table (`add`, `raise`, `unlock`, `get`, `register_file`, `emit`, `emit_max`, `open`) and the registries `addons.register_achievement`, `addons.register_achievement_counter`, `addons.register_achievement_category`, `addons.register_achievement_source`, `addons.unregister_achievement(kind, id, opts)`. For your own event source: `register_achievement_source` + `emit` / `emit_max` with filter keys. An addon's registrations are removed on unload; achievements already earned stay in the progress.
- Achievement definitions live in the `configs\gw_achievements\` folder: the base game uses `core.ltx`, an addon uses `<addon id>.ltx`, and a DLTX patch of someone else's entry uses `mod_core_<addon id>.ltx`. The old `configs\gwd_achievements\` folder is not supported.
- The event bus event `gw_achievements_on_unlock` (schema `s`, the achievement id); the former `gwd_achievements_on_unlock` has been removed.
- New base game events: `actor_statistic_changed`, `gw_lastline_conquest_done`, `gw_survival_finished`, `actor_companion_added`, `actor_on_item_repair`, `actor_healed_by_medic`, `crow_on_death`, `debug_cmd_on_execute`.
- The "Achievements" options tab (`gw_achievements`); old `[gwd_achievements]` values are migrated once. Console commands `gw_ach_test_notify`, `gw_ach_reveal_hidden` (`-dbg`), and the launch key `-gw_ach_count_cheats`.
- `_gw_internal.core_user_data_open(name)` is for base game scripts only (from an addon module you get `access_denied`). The folder is `<OS user data folder>/com.ruut.stalker/game/core/<name>/`; `-user_data <folder>` replaces the root. For `achievements`, on first open the files of the old `.../game/addons/gwd_achievements/` are copied if the new folder does not exist.

**Changed**

- `addons.user_data` no longer makes an exception for `gwd_achievements`: the data of all addons lies only in the game's appdata folder. The entry from 2026-11-24 about the exception is outdated.

See "[Achievements](../achievements/)", "[Addon files](../lua_api/#addon-files-the-games-appdata-folder)".

### 2026-11-25 — layout bounds (`bound`): creatures entering and leaving

Base game Lua; no engine rebuild needed. The Plugin API did not change: a plugin subscribes to the events by name.

**Added**

- A bound is a new kind of layout object: the section `[bound@<level>@<name>]` (vertices `pNNN = x, y, z`, `bottom`, `top`, `tags`); the bound names of a level are the `bounds` key of the `[level@<level>]` section. Inside means: inside the polygon in the top view and between `bottom` and `top`; with no limits, it is judged by the points (minus 5 m and plus 10 m). From 3 to 128 points.
- Functions: `addons.layout_bound`, `addons.layout_bounds`, `addons.layout_inside`, `addons.layout_bounds_at`, `addons.layout_bound_objects`.
- Event bus events `layout_bound_on_enter` and `layout_bound_on_leave` (`layout_id, bound_name, object_id, level, reason`): for the player (`0`), stalkers, and mutants. Enter reasons: `move`, `online`, `start`; exit reasons: `move`, `offline`, `death`, `unload`. The check runs once every `bound_interval` ms (`[gw_layout_settings]`, default `300`) and only while someone is subscribed to the events. A bound only reports; it does not restrict NPCs or the player. It is not written to the save; after a load, everyone who is inside arrives again with `start`.
- The `gwd_level_editor` editor: the "Bound" tool. A bound event for a draft arrives with `layout_id = "<id>__draft"` while "Draft decor in the world" is on in the "Check" tab.

See "[Bounds](../lua_api/#contours-bound)", "[How-to: level layout](../howto/level_layout/)".

### 2026-11-24 — the `addons.user_data` root moved to the game's appdata, `store:open_dir()`

An engine rebuild is needed; on an old build `store:open_dir` is `nil` (check `store.open_dir ~= nil`), and the root stays the same. Nothing new in the Plugin API.

**Changed**

- The root of addon files `addons.user_data` and `user_data_*` is now the appdata folder of the game itself: `<game folder>\appdata\addons\<addon id>\` (logs and saves are there too). Before, it lay next to the launcher data (`%APPDATA%\com.ruut.stalker\game\` and the equivalents on Linux and macOS). The launch key `-user_data <folder>` still replaces the root. Now each copy of the game has its own folder; instances of one copy running at the same time share it. Exception: `gwd_achievements` keeps its data in the OS user profile, as before.
- Old files from `%APPDATA%` are not moved automatically: if you need them, copy the `addons\<addon id>\` folder by hand.

**Added**

- `store:open_dir()` → `true` or `false, "io"`: opens the addon's folder in the OS file explorer. It does not accept a path from Lua: you can open only your own folder. See "[Addon files (the game's appdata folder)](../lua_api/#addon-files-the-games-appdata-folder)".
- The `gwd_level_editor` editor: the "Open folder" button in the "File" tab and in the ImGui window; layout files are now in `<game folder>\appdata\addons\gwd_level_editor\`.

### 2026-11-23 — file and section owners, decor addons in the layout

An engine rebuild is needed; on an old build `addon_lua.file_owner` and `addon_lua.section_owner` are `nil`, and the rest works. Additions only.

**Added**

- `addon_lua.file_owner(alias, name)` tells which addon provides the file `<alias>\<name>` (for example `$game_meshes$`, `dynamics\box\box_wood_01.ogf`): the addon id, the layer id for a layer without an addon, `"base"` for the base game, `""` if there is no such file. `addon_lua.section_owner(section)` tells which addon declared the section with its `system.ltx` DLTX patch (the last of the patches); `"base"` means the section comes from the base game, `""` means there is no such section. See "[Lua API](../lua_api/)".
- Level layout: `requires` is now filled in by the `gwd_level_editor` editor. It writes in the decor addons (by sections and models) plus those the author added. The `requires_auto` key lists the ones found from the decor (only the editor reads it). Advice for a mode author: add them to `[addon] depends`; then for a player without the addon, the mode gets `failed` with the reason `missing dependency '<id>'`. See "[How-to: a level layout for a mode](../howto/level_layout/)".
- If an addon from `requires` is missing or not working on the player's side, the base game writes a warning to the log and, once per Lua run, shows a "Missing addons" notification.

### 2026-11-23 — mode panel `addons.mode_panel()`, layout editor on the engine UI

The engine and the Plugin API did not change; you need a game with the new base game. Additions only: the mode panel of "Base Building" has been moved into a shared service. Model pictures in lists and the large picture work on an engine with `level.ui_preview_*`, and walking with the cursor works with the `AllowMovement` fix; without them the panel shows inventory icons, and an actor with the cursor stands still.

**Added**

- **The mode panel** `addons.mode_panel()` (module `gw_mode_panel`): an engine window built from the addon's XML, with a cursor over the game without a pause, while the mode key is held (usually Alt). Functions: `open`, `close`, `is_open`, `window`, `destroy`, `update` (every frame of the mode), `owns(mir)`, `cursor_shown`, `is_typing`, `cursor_off`, `hint_text`, `set_status`, `set_text`, `set_color`, `set_icon`, `set_picture`. Virtual lists with search and categories (`new_list`, `bind_search`, `query_of`, `matches`, `filter`, `categories_of`, list methods `set_items` / `set_filter` / `set_selected` / `visible`), a model picture (`new_preview`), input fields (`wnd:add_edit`, `wnd:on`). The strings are in `st_gw_mode_panel.xml`. `addon_reload` removes the addon's windows itself. This used to be part of the `gwd_base_building` addon. See "[Mode panel](../lua_api/#mode-panel-addonsmode_panel)".

**Changed**

- The `gwd_level_editor` layout editor has been moved from ImGui to the engine UI: it is turned on with **Num 5**, the panel is on the right with the tabs "Objects" / "Properties" / "Catalog" / "Check" / "File", and the cursor goes to the panel with **Alt**. The numpad keys (Num 0 / 1 / . / 3 / 4 / 6 / 7 / 8 / 9 / + / - / * / /) are no longer used. The ImGui window is kept as a debug view. See "[How-to: a level layout for a mode](../howto/level_layout/)".

### 2026-11-23 — level layout and patrol paths from ltx

An engine rebuild is needed; on an old build `level.patrol_paths_load == nil`, and the rest works without patrols. Additions only.

**Added**

- The level layout `addons.layout_*`: one ltx with points, areas, routes, patrol paths, and decor of levels. Functions: `addons.layout_load`, `layout_load_text`, `layout_unload`, `layouts`, `layout_levels`, `layout_point(s)`, `layout_area(s)`, `layout_route(s)`, `layout_patrol(s)`, `layout_decor`, `layout_decor_object`, `layout_decor_enable`. The mode rule `rules.layout` (a file or a list of files): the base game loads the layout itself in a mode game and shows the decor. The decor is temporary instances next to the actor (sections `gw_layout_decor`, `gw_layout_decor_walkable`); they do not go into the save. The settings are `[gw_layout_settings]` in `configs\misc\gw_level_layout.ltx`. See "[Level layout](../lua_api/#level-layout-addonslayout_)" and "[How-to: a level layout for a mode](../howto/level_layout/)".
- Patrol paths from ltx: the section `[patrol@<level>@<name>]`. The engine reads files from `[gw_patrol_files]` when it loads the spawn (an addon adds its own key with the DLTX patch `![gw_patrol_files]`); from Lua, use `level.patrol_paths_load(text)` (runtime paths), `level.patrol_path_remove(name)`, `level.patrol_path_is_runtime(name)`. A spawn path cannot be replaced or removed. See "[Patrol paths from ltx](../lua_api/#patrol-paths-from-ltx-levelpatrol_paths_load-patrol_path_remove-patrol_path_is_runtime)".
- Routes without a file: `addons.route_define(id, points | ltx_text[, section])` and `addons.route_undefine(id)`; `route_follow`, `route_state`, and `route_points` work with them. They are kept until the Lua state ends and are not written to the save.
- The editor addon `gwd_level_editor` (in the `addons_gwd` folder): it places all of this in the game and exports the layout to ltx.

### 2026-11-23 — mode rules and routes

The **gw_eoc** plugin needs a rebuild (the `mode_policy` export; without it `rules.policy` does not work, and a warning goes to the log). The engine and the Plugin API did not change.

**Added**

- Mode rules: the `rules` field in `addons.register_game_mode`. The mode itself says which smart terrains are visible on the map (`smart_visible`), whether you can change levels and fast travel (`level_change`, `fast_travel`), what spawns (`sim`), which weather events are allowed (`weather_events`), how loot is removed, and so on. Handlers: `populate`, `smart_update`, `update(session, dt)`, `relations`, `hud_status`, `npc_spawn`, `npc_update`, `actor_faction`, `starting_kit`. Rules are values or functions; an error in a function is written to the log, and the rule returns the default value. Mode data lives in `session.data` and goes into the save. Meat Grinder and Survival are set up with the same rules (in your own code, instead of comparing the mode id and `gw_game_modes.special()`, ask the rules). The rule of the running mode is read by `addons.game_mode_rule(name, ...)`.
- The war policy `rules.policy` for the `gw_eoc` plugin: who attacks and which smart terrains and levels, who spawns and where, multipliers of spawn periods, tactics, `levels_active`. It is sent at start, on load, and on a level change; it is not written to the plugin's save.
- Routes `addons.route_load`, `route_points`, `route_follow`, `route_stop`, `route_state`: a mutant squad walks along points from ltx and then holds a smart terrain; the route state is stored in the save.

See "[Mode rules](../lua_api/#mode-rules-rules)", "[War policy](../lua_api/#war-policy-rulespolicy)", "[Routes](../lua_api/#routes-addonsroute_)".

### 2026-11-23 — moving to the backpack

A **xrGame** rebuild is needed; the Plugin API did not change. Additions only: one event bus event.

**Added**

- The cancelable event `actor_on_before_item_to_ruck(item, source)` (`flags.ret_value = false` — the item stays where it was): the player in the inventory window puts an item into the actor's backpack — by dragging, by double click, with the "To backpack" menu item, or with "Take all" (it asks about each item). `source`: `"body"` — a corpse or a search partner, `"box"` — a stash, `"npc"` — a companion's equipment, `"slot"` / `"belt"` — your own slot / belt. A stack is moved until the first refusal. It does not ask about: an item pushed out of a slot by another one, trading, picking up from the ground, scripts. See "[Price, canceling a deal, pickup, drop, and news](../lua_api/#price-cancelling-a-deal-pickup-drop-and-news-upgrade)". Not tested in the game.

### 2026-11-23

A **xrGame** rebuild is needed (only for forbidding the load of a save without its addon); the Plugin API did not change. Additions only: five event bus events.

**Added**

- New game modes: `addons.register_game_mode{id, title, art, order, available, open, setup, on_begin, on_load, save_info}`, `addons.unregister_game_mode`, `addons.game_modes()`, `addons.game_mode()`, `addons.game_mode_params()`. An addon adds a card to the "Modes" screen (with more than three cards, it becomes a scrolling strip) and its own window through `open(ctx)` (`ctx.show`, `ctx.back`, `ctx.model`, `ctx.start`). The start parameters (strings, numbers, bool) are stored in the save. See "[New game modes](../lua_api/#new-game-modes)".
- Challenges: `addons.register_challenge{id, name, description, goal, portrait, order, unlock, start, on_begin, on_load, won}`, `addons.unregister_challenge`, `addons.challenges()`, `addons.challenge(id)`, `addons.challenge_is_completed(id)`, `addons.challenge_active()`, `addons.challenge_complete()`, `addons.challenge_fail()`. Unlock rules `unlock`: the addon's own chain (`nil`), `"open"`, `{after = id | {ids}}`, a function. An addon's challenge can be started in a base game mode or in an addon mode (`ctx.start(params, {mode = ...})`). A running challenge is stored in the save. The base game does not implement lives or a save ban — that is the addon's job. See "[Challenges](../lua_api/#challenges)".
- Event bus events `gw_game_mode_on_begin`, `gw_game_mode_on_load`, `gw_challenge_on_begin`, `gw_challenge_on_complete`, `gw_challenge_on_fail` — arguments `(id, addon_id)`; for the base game `addon_id = "core"`. See "[List of events](../../plugins/api/events_list/)".
- Save keys `gw/game/game_mode_addon`, `game_mode_title`, `game_mode_title_text`, `game_mode_info`, `challenge_id`, `challenge_addon`, `challenge_title_text`. The load window shows the name of the addon's mode and challenge. A save whose mode or challenge belongs to an addon that is not installed or not working does not load: the "Delete" / "Cancel" window (`ui_load_dialog.on_save_addon_missing`); on an old engine the game exits to the menu on the first update. Not tested in the game.

**Changed**

- The base challenges are the sections `challenge_01` … `challenge_05` of the file `configs\plugins\gw_challenges.ltx`; their ids are permanent and are part of the API (`unlock = {after = ...}` and the progress file `gw_challenges_progress.ltx` refer to them). Old progress lines `completed=N` are read as `challenge_NN`.

### 2026-11-22

A **xrEngine** rebuild is needed; the Plugin API did not change. One addition only.

**Added**

- `get_console():is_user_command()`, inside an `on_console_execute` handler, returns `true` only if the player typed the command in the console. Commands from `user.ltx`, scripts, and plugins give `false`. An old engine does not know the method: check `get_console().is_user_command`. See "[Console event: on_console_execute](../lua_api/#console-event-on_console_execute)". Not tested in the game.

### 2026-11-21

A **xrGame** rebuild is needed; the Plugin API did not change. Additions only.

**Added**

- Inventory window: `addons.register_inventory_arranger{id, order, arrange = fn(ids, ctx)}` changes the order of items and hides items in the backpack lists (of the actor and the partner: trade, search, stash, companion), `addons.unregister_inventory_arranger(id)`, `addons.inventory_arrangers()`, `addons.inventory_reload()` (refills the lists of the open window). See "[Order and filter of inventory window lists](../lua_api/#order-and-filter-of-the-inventory-window-lists-addonsregister_inventory_arranger)".
- Map spots: `level.map_spots([type])` — an array of `{id, type, user, serializable}`; the event bus event `map_spot_on_added(id, spot_type)`. See "[List of map spots](../lua_api/#map-spot-list-levelmap_spots)".
- Actor multipliers: `actor:get_actor_factor(name)` / `actor:set_actor_factor(name, value)` — `dispersion`, `recoil`, `reload_speed`, `draw_speed`, `visibility`, `noise`; the range is `0.1..3`; they are not written to the save (after a load, `1` again). See "[Actor multipliers](../lua_api/#actor-factors-get_actor_factor-and-set_actor_factor)".
- Light from Lua: the classes `script_light` and `script_glow`. See "[Light from Lua](../lua_api/#light-from-lua-script_light-and-script_glow)".
- Clicks on the PDA map: `addons.register_map_click{id, button, on_spot, on_empty, order}` (left, right, and middle button; on a spot and on empty space), `addons.unregister_map_click`, `addons.map_clicks()`; the event bus event `map_on_click` arrives before the handlers. A handler that returns `true` takes the click. See "[Map clicks](../lua_api/#map-clicks-addonsregister_map_click-and-the-map_on_click-event)".
- `gw_tasks.append_available_offline(npc_id, squad, list[, avail])` appends to `list` the registry quests that the NPC would offer based on offline data (the NPC's `id` / `story_id`, or the `role` / `faction` / `relation` / `resting` specs of its squad). A spec with `check` and a rule function are skipped (they need the NPC online). `avail` is an `is_available` cache for one pass over many NPCs.
- Live slot switching: `apply = live` in `slots.ltx` and the `live` flag in `[slots_declare]` (`my_addon.theme = st_name, live`). A live slot changes at once, in the menu and in the game, without a Lua restart. The base game's live slots: `ui.pda`, `ui.pda_map`, `ui.pda_tasks`, `ui.pda_war`, `ui.inventory`, `ui.talk`, `ui.hud`, `ui.minimap`, `ui.statistic`, `ui.upgrade`, `ui.scopes`, `ui.crosshair`, `ui.messages`, `ui.icons`, `ui.cursor`. A live provider (`live_ok`) is a set of only files under `configs\ui\`, `textures\ui\`, `textures\map\`, with no `[slot.*] entry` and no plugin in the addon; otherwise the slot switches as a normal one, with a warning in the log. `save_bound` is incompatible with `live` and `restart`. See "[Slots: live switching](../slots/#live-slot-switching-and-choosing-during-the-game)".
- Choosing a slot during the game: a live slot changes at once, another one after you exit to the main menu, for `save_bound` the result is `false`, for `restart` the choice is only recorded. In `addons.slots()`, a slot has the new fields `live` and `deferred` (the provider chosen in the game and waiting for the menu, or `""`), and a provider has `live_ok`; the engine export `addon_slots.deferred(slot)`. On an old engine these fields are `nil`.
- The event `ui_on_slot_live_applied(slot, provider, ok)` (`RegisterScriptCallback`) arrives after a live switch. For addons with their own windows over the HUD: recreate the window, because its pictures stay old. The base game sends the event from the engine callback `gw_slots.on_slots_live_applied(slot, provider, action, ok)`. See "[Slots: callback and event](../slots/#live-slot-switching-and-choosing-during-the-game)".
- The new base game slot `ui.minimap` (the HUD minimap, `zone_map.xml`), separated from `ui.hud`. The `preview` key of a base game slot in `slots.ltx` is the preview texture of the `core` variant in the settings, without `.dds`. The preview of an addon provider is the `preview` key in `[slot.<slot>]`, in the addon's shared `gamedata\`; if the file is missing, you get noise.
- The option row flag `no_store = true`: the row does not read or write its value in `axr_options.ltx`, and keeps the value itself (`on_set_values`, `on_accept`, `get_value`). See "[Settings window options](../lua_api/#settings-window-options)".
- `ui_mm_opt_appearance.register_slot_tab(prefix, tab)` sends your slots to another tab of the "Appearance" section (there is no facade in `addons.*`; call it in `on_load`). See "[Slots: the settings tab](../slots/#live-slot-switching-and-choosing-during-the-game)".
- The debug spawner (only with `-dbg`): a spawn and teleport window, opened with the "Open spawner" action in Settings → Controls. Addon sections get into the catalog by themselves. The tools of the old debug window became its tabs. API: `addons.register_spawner_group` / `_category` / `_rule` / `_tab` / `_action` and `unregister_*`, `addons.spawner_open`, `spawner_spawn`, `spawner_catalog`, `spawner_teleport`; event bus events `gw_spawner_on_open`, `gw_spawner_on_close`, `gw_spawner_on_spawn`. See "[Debug spawner](../lua_api/#debug-spawner)".

**Changed**

- Player spots: the engine "rename / delete" box has been removed, and its rows go into the single map menu. `pda.property_box_add_properties` also gets `user` and `spot_type`, and the `ctx` of `addons.register_map_menu` providers has the fields `user` and `spot_type`. The base game provider `core_user_spot` gives the "Delete" row.
- The choice of appearance has been moved into the settings: the "Appearance" window and its button in the main menu have been removed. Instead, at the end of the "Interface", "Sound" (`audio.*`, `ui.menu_music`), and "Weather" (`world.*`) tabs there is an "Appearance" section: a row for each slot, a list of variants, a preview, a "when it applies" caption, and a "Details" button (a window with the description, addon, version, and the panels of `addons.register_appearance_panel`, whose API did not change). The `world` slot is not shown in the settings. See "[Slots: choosing a provider](../slots/#choosing-a-provider)".
- The `ui.cursor` slot is now live (before, `restart`). The HUD minimap has been moved from `ui.hud` to `ui.minimap`: to provide your own minimap, become a provider of `ui.minimap`.
- `addons.slot_select` / `gw_slots.slot_select` / `addon_slots.select` / the console command `slot_select` always returned `false` during the game; now a live slot changes at once, any other slot after you exit to the main menu, `restart` only records the choice, and `save_bound` refuses (`false`).
- The old debug window `ui_debug_main.debug_ui` (the `S` key in the main menu) has been removed together with `ui_debug_main.id_to_spawn_table` and `get_spawn_table`: its tools are tabs of the spawner. The hook `ui_debug_main.debug_ui.Reinit` will no longer fire: catch the opening of the debug window with the event `gw_spawner_on_open`. The windows `ui_debug_main.debug_ui_attach` and `anim_ui` remain.

### 2026-11-20

- Flashlight in the left hand (a rebuild of xrGame and xrScriptEngine is needed): the class `CFlashlight` for `D_FLALIT` — a detector slot device that shines from the hand; the functions `game_object:move_to_slot`, `show_detector`, `hide_detector`, `hanging_lamp:is_on`. See "[Flashlight in the left hand](../lua_api/#flashlight-in-the-left-hand-class-d_flalit-and-the-detector-slot)".
- Fixed a crash when loading a save or exiting the game if a Lua window attached to an engine window (the PDA tab pager) outlived its Lua state.
- PDA map menu: a right click on a spot opens a compact window with icons instead of a text list. `add(text, fn, opts)` of the `addons.register_map_menu` provider accepts `opts = {icon, group, keep_open}` (without an icon — `generic`), `ctx` is extended with `faction` and `title`; `gw_map_menu.current():show_submenu(items)` is a submenu with a `back` icon. The old callback `map_spot_menu_add_property` works (the `generic` icon). See "[PDA map menu](../lua_api/#pda-map-menu)".
- PDA map menu on a right click on an **empty space** of a level map (an xrGame rebuild is needed): the same window, and the title is the level name. The `addons.register_map_menu` provider got the fields `empty = true` (call it for empty space too) and `spot = false` (do not call it for spots); by default, only spots, as before. The `ctx` of an empty space: `empty = true`, `id = nil`, `level_name`, `pos = vector(x, 0, z)`. The old callback `map_spot_menu_add_property` is not called for empty space. The buttons that select smart terrains by type got their own icons (`ui\gw_map_menu\select_all_bases`, `select_all_territories`, `select_all_resources`, `select_all_lairs`, `select_all_camps`, `select_all_key_points`).
- Addon dialogs: `addons.register_dialog{id, precondition = fn(npc, actor), build = fn(dialog, base_id)}` → `bool`, `addons.unregister_dialog(id)`, `addons.addon_dialogs()` → `{id, owner, slot, built}`. A pool of 16 slots for all addons; the engine builds all slots at the first conversation, and `build` runs once per game launch, so close branches with your own `precondition`. A slot is given only to the same `id` (including after a load and `addon_reload`); a slot built empty or with a failed `build` is unavailable until the game restarts. Register dialogs in `on_load` without conditions: a dialog registered after the first conversation does not get a slot until the game restarts. `base_id = 0`; the conditions and actions of phrases are names of global functions `"module.function"`. New `dialog_manager.set_saved_dialog(dialog)`. See "[Addon dialogs](../lua_api/#addon-dialogs)".
- Extending the dialog for surrender of a wounded NPC: `dialog_manager.register_surrender_dialog_extension(fn)` (and `unregister_...`), `fn(dialog, base_id)`, `base_id = 1000 * i`. The flag `st.gw_no_surrender = true` is an addon veto on surrender; factions that never surrender are `never_surrender_communities` in `configs\ai_tweaks\xrs_kill_wounded.ltx`. See "[Extending the wounded surrender dialog](../lua_api/#extending-the-wounded-surrender-dialog)".
- The quest field `remote_ok = true` in `addons.register_task` is an agreement between addons (the base game does not read it; `gwd_task_autocomplete` and `gwd_pda_taskboard` do): the quest can be closed remotely, without an NPC. Set it only if there is no item turn-in and no special `on_turn_in` logic. `CGeneralTask:give_reward` now gives the reward without an NPC too (before, it was lost when the quest was closed without a dialog).
- `artefact_degradation.degrade_factor(arte)` → the multiplier of the artefact decay speed (default `1`), applied to decay by timer and from hits; changed through `addons.hook_after`. See "[Hooks](../lua_api/#hooks)".
- The `map_spot_on_removed` event (an xrGame rebuild is needed) is sent from the game logic thread on the frame after the spot is removed; a LuaJIT crash when calling Lua from the map manager update has been fixed. The arguments did not change.
- Saving at a campfire (base game, not an API for addons): allowed within a radius of 8 m (`SAVE_CAMPFIRE_RADIUS`) of a burning campfire, `bind_campfire.is_actor_near_lit_campfire([radius])`; `_G.ALLOW_SAVING` is a manual override.
- Weapon behavior (an xrGame rebuild is needed): a near-wall pose, lowering the weapon while sprinting, an input buffer. Weapon section keys (defaults in parentheses): `nearwall_pose_on` (`true`; for a knife and binoculars `false`), `nearwall_target_hud_offset` (`-0.0615, -0.4380, 0.1235`), `nearwall_target_hud_rotate` (`-0.9219, -0.0972, 0.2525`, radians), `nearwall_hud_offset_speed` (`0.1` s), `sprint_lower_hud_offset_pos` (`0.02, -0.04, 0`), `sprint_lower_hud_offset_rot` (`0.35, 0.1, 0.15`), `sprint_lower_time` (`0.2` s). Console commands: `hud_nearwall_pose` (0/1, default 1), `hud_sprint_lower` (0/1, 1), `wpn_input_buffer` (0/1, 1 — a press of fire or aim while the weapon is busy is remembered and executed afterwards), `wpn_input_buffer_ms` (100..2000, 400 — how many ms a remembered press lives). Lowering in a sprint applies only to a weapon without its own `anm_idle_sprint`; when aiming, both poses are turned off. The near-wall pose is not triggered by living creatures, passable materials (bushes, nets), or a sharp look down. Buffer: fire during a shotgun's shell-by-shell reload is not buffered; a repeat is canceled if a UI window is open or the key has already been released.
- Fixed (engine): the jump speed with a backpack no longer accumulates.
- Fixed (base game): `stpk_utils.script` — for `ZS_BFUZZ` (`se_zone_visual`) the packet is written through `set_visual_zone_data` (before, `set_anom_zone_data` corrupted the packet).

### 2026-11-19

- On-screen notifications (an **xrGame** rebuild is needed; additions only): `addons.register_notification{id, title, icon, accent, duration, sound, on_click}` is an addon's notification type (`accent` — `"default"` / `"success"` / `"warning"`; `sound = false` means no sound; the id has the prefix `<addon id>_`), `addons.notify(type_id, {text, title, icon, banner, duration, sound, on_click, data})` shows a notification and returns the notification `n` (`n.dismiss()` / `addons.notify_dismiss(n)` removes it). The card slides in from the bottom right, up to 3 in a stack, and the rest wait in a queue; `banner` adds a full-screen line at the top. A left click on a card (when the cursor is visible) calls `on_click(n)`; without it, the card slides away. While the cursor is over a card, it does not slide away. The `"default"` type belongs to the base game and is available to everyone. Also `addons.unregister_notification`, `addons.notify_clear`, `addons.notifications`; `addon_reload` removes the addon's types. They are visible in the game and in the main menu, over the interface through the top window layer `main_menu.overlay_add(wnd)` / `overlay_remove(wnd)` / `overlay_contains(wnd)` (the layer gets mouse clicks before the windows under it, but not the keyboard; it is reset on a Lua restart). On an old engine without the layer, notifications go to the HUD — only in the game and without clicks. See "[On-screen notifications](../lua_api/#on-screen-notifications)".
- A crash in the previous run (a rebuild of **xrCore** and **xrGame** is needed): the global `engine_prev_crash_time()` is the unix time of the engine error that ended the previous run, `0` means the previous run ended without one. Not counted: killing the process in Task Manager, hangs, Lua errors without a crash. Check that the function exists before calling it (`rawget(_G, "engine_prev_crash_time")`).

### 2026-11-18

- **Fixed** after the startup optimization of 2026-11-17 (an **xrGame** and **xrCore** rebuild is needed; the API did not change):
  - at startup, `gw_slots.on_slots_applied`, `gw_slots.on_merge_report`, and the event `addons_content_applied` (`"startup"`) arrived in a Lua state that was recreated right away: the log had false `on_slot_active was not called by the engine in this Lua state` messages, and the main menu warning about merge conflicts was not shown. Now they arrive on the first frame of the main menu;
  - changing a slot provider without files (only `entry` or a plugin) did not restart Lua: `on_slot_active` of the new provider was not called until the game restarted. Now Lua restarts on any change of a provider or a pack;
  - a truncated copy of a plugin library in the cache (a crash or a full disk during copying) is no longer loaded on every launch; an old `<plugin>.pdb` in `cache\plugins\<id>\` is deleted;
  - a CRT invalid parameter from `_invalid_parameter_noinfo_noreturn` (STL checks in Release) still ends the process, but now with a normal crash report (a window, Sentry, a dump); other invalid parameters in Release, Mixed, and Master Gold are only written to the log (`! [error] invalid parameter: ...`). In a Debug build, any invalid parameter opens the error window again;
  - **a crash at startup**: a plugin that called `community_relation` / `community_exists` in `on_init` (for example `test_plugin_groups`) crashed the game, because plugins load before the engine reads factions. Now, until this data is loaded, the faction functions answer "no data" (`0`; setters and `character_set_community` return `GWP_ERROR_INVALID_STATE`), see "[Factions](../../plugins/api/character/)". The id tables (factions, ranks, reputations, info portions, dialogs, profiles) do not crash before loading. The addons' `on_load` at startup now runs after factions, profiles, and dialogs are loaded and after the game interface is created.
- **Clipboard in ImGui tools** (an **xrGame** rebuild is needed; a Plugin API step under `0.1.0`, added to the end of `GwpImGuiApi`): `ui.SetClipboardText(text)` writes text to the OS clipboard (up to 64 KiB; longer text is cut at a UTF-8 character boundary; only inside `draw`). **Write only**: there is no `GetClipboardText`. For plugins: `GwpImGuiApi::set_clipboard_text` (check with `GWP_IMGUI_HAS(ui, set_clipboard_text)`) and `gwp::Ui::set_clipboard_text` (`false` on an engine without the function). An addon checks `if ui.SetClipboardText then`. See "[ui functions](../lua_api/#clipboard)".
- **Fixed:** `GWP_DEFINE_PLUGIN(Type, api_min)` with two arguments did not compile on MSVC with the traditional preprocessor (without `/Zc:preprocessor`). It works now; the one-argument form did not change (`gwp.hpp`; nothing needs a rebuild).
- **Plugin API: ImGui tools for plugins** (an **xrGame** rebuild is needed; a step under `0.1.0` — check `GWP_API_HAS(api, imgui_tool_register)`; the functions are added to the end of `GwpEngineApi`, **old plugins do not need a rebuild**): a plugin adds its own window to the "Addons" menu of the F10 editor — `imgui_tool_register(self, &desc)` (`GwpImGuiToolDesc`: `id` with the prefix `<addon id>_`, `title` / `menu` / `tooltip` — a string id or text, `draw`, `on_open`, `on_close`, `user`, the flags `GWP_IMGUI_TOOL_*` and `GWP_IMGUI_WINDOW_*`, size, position), `imgui_tool_unregister`, `imgui_tool_set_open` (`GWP_IMGUI_SHOW_EDITOR`), `imgui_tool_is_open`. `draw(user, ui, frame)` draws through the `GwpImGuiApi` table — about 120 ImGui functions in snake_case style (`text`, `button`, `slider_float`, `input_text`, `combo`, `begin_table` / `table_*`, `tree_node`, `begin_tab_bar`, `plot_lines`, popups, style...) with their own `GWP_IMGUI_*` flags; you do not need your own copy of ImGui; check new fields with `GWP_IMGUI_HAS(ui, field)`. A call outside `draw` does nothing, an `end_*` without a `begin_*` is skipped, the engine closes unclosed pairs itself, printf formats are not parsed, buffers are limited; `begin_table` takes 1–511 columns. A crash in `draw` stops the plugin (`crashed in the ImGui tool '<id>'`), and the windows of other addons keep drawing; when a plugin stops, its tools are removed, and a window that was open is open again after `plugin_reload`. `ENTER_RETURNS_TRUE` of `input_float*` / `input_int` is dropped with a warning; a tool id that is taken by a longer id of another addon (`gw_npc_x` with the addons `gw` and `gw_npc`) is rejected. C++ (`gwp.hpp`): `gwp::ImGuiTool`, `gwp::ImGuiToolOptions`, `gwp::Plugin::imgui_tool_register` / `_unregister` / `_set_open` / `_is_open` / `has_imgui_tools`, the wrapper `gwp::Ui` (`std::string_view`, `text_fmt` through `std::format`; `input_text(std::string)` limits `max_bytes` to the engine limit), and RAII scopes `gwp::UiScope` (`table`, `tree`, `child`, `combo`, `tab_bar`, `id`, `disabled`...); an exception from `draw` closes the window. The test plugin is `addons/tests/test_imgui_plugin`. See "[ImGui tools (Plugin API)](../../plugins/api/imgui/)".
  - Fixes (an **xrGame** and **xrEngine** rebuild is needed; the API did not change): `ui.InputText*` and the plugins' `input_text*` no longer corrupt memory if the buffer capacity grows during editing or the field is activated read-only; `EnterReturnsTrue` of `ui.InputText*` returns the typed text even without Enter; the format of sliders and drags is limited (no more than 5 flags, width and precision up to 2 digits); `tool.defer` calls postponed until a script restart are not called in the new Lua state; `imgui.ini` is written when the game exits.
  - **Breaking for Lua tools** (an **xrGame** rebuild is needed): **the id of a Lua tool must** start with `<addon id>_` and cannot take the name of an addon with a longer id. Before, there was a warning; now it is a refusal with the reason `"prefix"` and a line in the log (the owners `core` and `unknown` do not need the prefix, but they do not take the name of an installed addon). A window whose `draw` or `on_open` crashed the plugin no longer opens by itself after `plugin_reload` or a restart. See "[ImGui tools](../lua_api/#imgui-tools)".
- ImGui tools of addons, the full Lua binding (an **xrGame** rebuild is needed; additions only): the `ui` table that `draw(ui, tool)` receives now has 128 ImGui functions instead of five — layout (`BeginChild`, `BeginGroup`, `Indent`, `SetNextItemWidth`...), text, buttons, numbers (`SliderFloat`/`SliderInt`/`DragFloat`/`DragInt`/`InputFloat`, `InputInt`...), text input (`InputText`, `InputTextWithHint`, `InputTextMultiline`), selection (`Combo`, `Selectable`, `ListBox`...), color, trees, tabs, tables, plots, popups, the window menu bar, widget state (`IsItemHovered`...), `PushID`, `PushStyleColor`, `PushStyleVar`, `BeginDisabled`; the constants are subtables with ImGui names (`ui.TableFlags.Borders`, `ui.Col.Text`, `ui.Cond.Once`...). Values are `value, changed`; the `Combo` / `ListBox` index starts from 1. The functions work only inside `draw` (otherwise a Lua error `ui.<Name>: only inside draw of an ImGui tool`); an extra or wrong `End*` gives a Lua error, and a forgotten one is closed by the engine with one warning `~ [addon:<id>] ImGui tool '<tool>': BeginChild without EndChild ...`. Texts are printed without printf, the slider `format` is checked (one conversion, otherwise the default format). Limits: text 64 KiB, `InputText` 16 KiB, `InputTextMultiline` 64 KiB, lists 1024 items, plots 4096 values, 64 open pairs. Flags outside the group table and mutually exclusive flags are dropped with a warning. See "[ui functions](../lua_api/#ui-functions)" and "[How-to: your own debug tool on ImGui](../howto/imgui_tools/)".

### 2026-11-17

- ImGui tools of addons, the first stages (an **xrEngine** rebuild is needed: the vtable of the `ide_tool` class changes, so rebuild xrEngine, xrGame, xrUICore, xrServerEntities, and all modules with `ide_tool` tools together): `addons.register_imgui_tool{id, title, menu, tooltip, order, draw, on_open, on_close, flags, size, min_size, pos, light, dev_only, save_open}` is your own window in the new "Addons" menu of the in-game editor (F10); the menu is visible to everyone in the `full` mode, without `-uidbg`, if there is at least one visible tool (`dev_only` — only with `-uidbg` / `-dbg` / `-addon_debug`). `draw(ui, tool)` is called every frame while the window is open; a Lua error closes only this window (the menu item "(error)", the line `! [addon:<id>] ImGui tool '<id>' draw (the window is closed) failed:`); actions on the world go through `tool.defer(fn)`. Also `addons.unregister_imgui_tool`, `imgui_tool_set_open` (with `{show = true}` it also shows the editor; a hotkey goes through `register_key_group`), `imgui_tool_is_open`, `imgui_tools`, `imgui_editor_state`, `imgui_available`. "The window is open" and the geometry are stored in `imgui.ini` (`[GWAddonTool]`). The console command `addon_imgui_tools 0/1` (default `1`, `user.ltx`) hides the menu and the addon windows. Addon windows do not turn on the engine's editor mode (the game runs without a pause); with a window open, F10 switches the editor from `full` to `light` instead of hiding it. **Fixed:** without `-uidbg`, the editor's `About` menu broke the ImGui stack. See "[ImGui tools](../lua_api/#imgui-tools)".
- **Optimization** of addon loading (an xrGame rebuild is needed; the API did not change): a plugin library is read and hashed once, `.pdb` files are not copied into the plugin cache, and an addon's `textures\` and `meshes\` are not scanned twice when alias roots (`@<id>\`) are mounted. A new launch key `-addon_rehash` recomputes the SHA-256 of plugin libraries and does not read the digest cache.
- **Optimization** of startup (an xrGame rebuild is needed; the API did not change): addon content is mounted right after the game materials, not on the first frame of the main menu — configs, strings, and the interface are read once, and the menu does not freeze at startup. `on_load` and `on_slot_active` run before the menu is built (with the fix of 2026-11-18, after the game interface is created and factions, profiles, and dialogs are loaded). Switching a content set that does not change the mounted layers does not reread configs and strings (Lua restarts only if a slot provider or a pack changed). An addon's `gamemtl.xr` still has no effect.

### 2026-11-15

- Several simultaneous issues of one quest (base game Lua; additions only): `addons.register_task_slots(id, n, def)` registers slot quests `<id>_1 .. <id>_<n>` (up to 32) with one description, `addons.tasks.give_slot(id, opts)` gives the first free slot, and `slots`, `free_slot`, `slot_of` find them; the standard jobs dialog offers one slot of the group. See "[How to issue one quest several times at once: slots](../howto/quests/#how-do-you-give-one-quest-several-times-at-once-slots)".
- Wiki (no code changes): a "virtual upgrades" recipe — how to change the parameters of one item (weight, protections) from Lua or a plugin with an upgrade the mechanic does not see — "[How-to: upgrades](../howto/upgrades/#how-do-i-change-the-parameters-of-one-item-from-code-virtual-upgrades)", "[Plugin API: upgrades](../../plugins/api/items/#recipe-change-the-parameters-of-one-item-virtual-upgrades)"; plugin keys through a small Lua part with `addons.register_key_group` — "[Your own plugin keys](../../plugins/api/level/#a-plugins-own-keys-a-small-lua-part)"; what to listen to instead of `actor_on_interaction` (there will be no such event) — "[Porting from Anomaly](../howto/porting/#do-registerscriptcallback-and-sendscriptcallback-work)"; `data_bus` keys are not removed on `addon_reload`, and an addon cleans its own in `on_unload` — "[data_bus keys on reload](../lua/#reloading-an-addon-addon_reload)". Postponed until the release: the `optional` key and `-beta` versions in the manifest, native plugins from the catalog, player rules for DLTX conflicts, a shader slot, a log sink for plugins.
- `[addon] conflicts` in the engine (an xrGame rebuild is needed; additions only): the engine still does not disable either addon of a pair — the launcher decides — but a pair assembled around the launcher (manual install, `-addon_dir`) is now visible: the warning `~ [addon:<id>] [addon] conflicts: '<other>' <version> is active too (rule '<rule>'). Both are loaded: ...` instead of the old `conflicts is not supported by this engine yet, ignored`, a `conflicts with:` line under the addon in `addon_list`, and the field `addons[].conflicts` (`id`, `version`, `state`, `active`, `declared_by`, `rule`) in `addons_report.json` (the report format is the same, `1`). See "[Incompatible addons: conflicts](../../plugins/manifest/#incompatible-addons-conflicts)".
- **A behavior change** of `plugin_reload` (an xrGame rebuild is needed): for addons that are not the developer's (`trust = index` / `first_party`, without `-addon_debug`), the command only restarts a crashed plugin (`crashed`); reloading a working or a not loaded plugin is refused with `only a crashed plugin of this addon may be reloaded ...`. This does not apply to the developer's addons (`trust = local`, `-addon_dir`, a launch without a list) or to a launch with `-addon_debug`; `addon_reload` did not change. See "[Reloading with the plugin_reload command](../../plugins/loading/#reload-with-the-plugin_reload-command)".
- Companion weapon (an xrGame rebuild is needed): an NPC with the `set_equipment_editable` flag always uses the weapon from its slots 2 / 3, even without ammo in the inventory. The functions `npc:equipment_swapped` / `set_equipment_swapped` from an intermediate version have been removed (they were not released). A weapon description no longer crashes on a nonexistent ammo section in `ammo_class` (the line `! [ui] weapon ...` in the log). See "[Companion equipment in the trade window](../lua_api/#companion-equipment-in-the-trade-window)".
- PDA tab buttons (base game Lua and XML; `register_pda_tab` did not change): all buttons in the row narrow equally, and the background of each button shrinks with it; a caption wider than the button is cut with `..`. There are now six slot buttons (`gw_pda_tab_slot_1..6`); the window shows as many as fit with buttons no narrower than 60% of the original (4:3 — 5, 16:9 — 4), and the rest are scrolled with arrows (4:3 — by 4, 16:9 — by 3). The ids `gw_pda_tab_slot_4..6` are now taken by slots: a tab `button` or `id` with such a value is refused. See "[PDA tabs](../lua_api/#pda-tabs)".
- The companion command menu (middle mouse button; base game Lua and XML; additions only): `addons.register_companion_menu{id, text, condition, action, column, order}` is your own button, `addons.register_companion_menu_column{id, title, condition, items, action, order}` is a column of buttons whose list `items(ctx)` is built on every opening of the menu (`action(ctx, item)`). Separate buttons go under the base game buttons, and columns go to the right and to the left. `ctx` has all companion squads (`squads`; commands go to all of them at once), fighters, the player position, the level, and the point and object under the crosshair. Also `unregister_companion_menu`, `companion_menus`, `companion_menu_add(id, text, column)` and the events `companion_menu_on_build(squad_id, look_pos)` / `companion_menu_on_click(id, column)` — for plugins and code without functions. The six base game buttons did not change. Also `addons.squads.spawn_service(smart_id, slot, faction)` (`utils.spawn_smart_service_squad`) is a service squad (a guide `"explorer"`, a trader, a mechanic...) of a faction at a smart terrain; it does not make a second one. See "[Companion command menu](../lua_api/#companion-command-menu)".
- The `level.preview_model_*` ghost (the base game shader `gw_preview_ghost`): the model texture is visible in its own colors and with light "from the camera", and the slot color is blended with it by strength — the largest of `r`, `g`, `b` in `level.preview_model_set_color`. A saturated color (a channel of `1`) works as before; a weak one (for example `(0.157, 0.3, 0.171)`) gives a light tint over the texture. See "[Model preview](../lua_api/#model-preview-without-an-object-levelpreview_model_)".
- Companions (an xrGame rebuild is needed): an NPC with the `set_equipment_editable` flag fights with the weapon from its slots 2 / 3 and does not move what the player gave it into the backpack (from the backpack only if the slots have nothing to shoot with). Player companion squads no longer pack their inventory when they go offline (`sim_squad_scripted:pack_offline_inventory`): fighters' items keep their id, condition, slots, and belt, so addon marks on item ids are not lost.
- **A Plugin API behavior change** of `object_set_visual` (an xrGame rebuild is needed; the `GwpEngineApi` layout did not change): a live online stalker or trader now changes its model completely, like Lua `npc:set_visual`; before, the function answered `GWP_ERROR_NOT_SUPPORTED`. In a frame running in parallel with rendering, the change happens at the end of the frame (`GWP_OK` at once). A new refusal `GWP_ERROR_INVALID_ARGUMENT` — a model without a stalker's bones or animations (with a deferred change, the line `! [visual] ...` in the log, and the previous model stays). Mutants, corpses, and online objects with a physics shell still get `GWP_ERROR_NOT_SUPPORTED`. A plugin that queued an online stalker "until offline" on `NOT_SUPPORTED` now gets `GWP_OK` at once, and the queue is not filled. See "[Object model: object_set_visual](../../plugins/api/object_ext/#object-model-object_set_visual)".
- Ordinary simulation NPCs change their model to match a picked-up outfit (base game Lua; an engine with `npc:set_visual` is needed): an outfit from the ground (the item gathering scheme) or from a corpse (`npc_on_get_all_from_corpse`) gives the NPC the model `utils.get_outfit_npc_visual(section)`; no more than once every 5 s, and the model is written to the save. These do not change: quest NPCs (story_id) and named/unique NPCs (a profile not of the form `sim_default_<faction>_<digit>`, squads of traders, leaders, uniques), player companions and NPCs with `equipment_editable` (their model is the addon's business), and NPCs with `set_visual` in the section or `m_data.visual`. It is turned off together with the gathering scheme (`enable` in `configs\ai_tweaks\xr_gather_items.ltx`). See "[Changing an NPC model](../lua_api/#changing-an-npc-model-npcset_visual)".
- Companion equipment in the trade window (an xrGame rebuild is needed; additions only): a trade window mode with a live NPC where the slots and the belt show and accept the **NPC's items** — `ActorMenu.set_partner_equipment(id)` before `npc:use(db.actor)`, `ActorMenu.is_partner_equipment()`; the NPC flag `npc:set_equipment_editable(bool)` / `npc:equipment_editable()` — the NPC accepts an outfit and a PDA into its slots, its belt works, and the layout survives a load (the flag is runtime: set it in `npc_on_net_spawn`). The events `actor_menu_partner_equipment_before_move(npc, item, to_npc, place, slot, flags)` (the result `false` is a refusal) and `actor_menu_partner_equipment_changed(npc, place, slot, item, old_id)` (the point where the NPC's model changes to match the outfit). The protection of an outfit in the NPC's slot now works; the engine does not apply the properties of artefacts on the NPC's belt. By default the window does not change. See "[Companion equipment in the trade window](../lua_api/#companion-equipment-in-the-trade-window)".
- **A behavior change:** the condition of a partly used multi-use item (an xrGame rebuild is needed). For sections with `use_condition` and `max_uses` > 1 (coagulant, antidote, painkiller, vodka, ration pack, repair kits, and so on), `item:condition()` is now equal to the share of remaining uses `get_remaining_uses() / get_max_uses()` (a ration pack with 5 uses and 3 left — `0.6`). Before, any started item had `0` and a full one had `1`; a full and an empty item did not change. Consequences: a trader buys a started item if the share is not lower than its `buy_item_condition_factor` (`0.3` for most), whereas before it never did; the price follows the usual formula from the condition (a ration pack 3/5 — about 72% of the full price, before about 18%); started items of one section with different remainders no longer stack in one pile. `item:set_remaining_uses(n)` now recomputes the condition at once. Old saves: the condition is recomputed on load. For addons that checked "started = `condition() == 0`" or "a trader will not take a started item", compare `get_remaining_uses()` with `get_max_uses()`.
### 2026-11-14

- Changing the model of a live NPC (requires an xrGame rebuild): `npc:set_visual(visual)` → `bool` changes the model of an online stalker (and of the actor) at any time. It rebuilds animations, bones, sounds, damage, immunities, armor, and IK. The model is written to the server object and survives saves and going offline. `utils.get_outfit_npc_visual(section)` returns the NPC model for an outfit. The old `set_visual_name` on a live stalker no longer "collapses the model into a lump", but it still does not write to the save. The plugin function `object_set_visual` for a live stalker was changed on 2026-11-15 (see above). "[Changing an NPC model](../lua_api/#changing-an-npc-model-npcset_visual)".
- Item context menu entries (requires an xrGame rebuild; plugins do not need a rebuild): `addons.register_item_menu{id, text, condition, action, modes, side, order}` adds a line to the right-click menu of an item. On click, `action(ctx)` is called (the item, the window mode, the item owner `side` `"actor"` / `"partner"`, the window partner). It works in any list of the window: inventory, trade, corpse and box search, companion exchange, technician. Also `unregister_item_menu`, `item_menus`, `item_menu_add(id, text)`, and the events `item_menu_on_build(item, mode, owner, partner)` / `item_menu_on_click(id, item, mode, owner, partner)` for plugins (`script_call`). The `inventory_item_menu_*` events are unchanged. "[Item menu entries](../lua_api/#item-menu-entries-addonsregister_item_menu)", for plugins — "[An item menu line from a plugin](../../plugins/api/script/#an-item-menu-line-from-a-plugin)".
- Companion damage resistances (Lua only): fighters of a companion squad take ×0.7 damage from bullets (`fire_wound`) and ×0.6 from explosions (`explosion`). A dismissed companion takes full damage. The values and other hit types are in the `[hit_resist]` section of `configs\ai_tweaks\axr_companions.ltx`. The base game subscribes to `npc_on_before_hit` with priority `-100`: an addon's Lua handler with priority `0` sees the power before the resistance, and plugins see it after. Canceling the hit (`false`) is unchanged. "[Companion damage resistances](../lua_api/#companion-damage-resistances)".
- Corpse looting (Lua only): a corpse reservation (`db.storage[corpse].corpse_already_selected`) is released when the NPC that reserved it died, went offline, or has looting turned off (before, nobody else looted such a corpse). Looting has no value threshold. Items with `gw_task_item = true` are excluded from `xr_corpse_detection.lootable_table`. "[db.storage fields](../../plugins/api/storage/)".

- Windows, map spots, item menu, event bus timing, addon list (requires an xrGame rebuild; additions only):
  - events `GUI_on_show(name, class)` / `GUI_on_hide(name, class)` — a game or main menu window was shown / hidden, "[Windows](../lua_api/#windows-gui_on_show-and-gui_on_hide)";
  - `map_spot_on_removed(id, spot_type)` — a map spot was removed (arrives on the next frame), "[Removing a spot](../lua_api/#map-spot-removal-map_spot_on_removed)";
  - the events `inventory_item_menu_add_property` / `inventory_item_menu_property_clicked` are now delivered;
  - `addon_perf` timing: event bus subscriber time per addon — console `addon_perf 1`, `addon_perf_report`, Lua `addon_perf.*`, "[addon_perf](../lua_api/#addon-time-on-the-bus-addon_perf)";
  - `data_bus.info(key)` — `{persistent, writer}`: whether the key is persistent and who wrote it (`lua`, `plugin:<id>`, `engine`, `save`);
  - `addon_lua.addons()` / `addon_lua.api_version()` — the full list of addons and the API version for `addons.list()` / `addons.api_version()`;
  - Plugin API `actor_change_level(self, game_vertex, level_vertex, position, angles)` / `actor_change_level_to(self, level_name)` (world group) — moves the actor to another level, like Lua `game.jump_to_level`, "[Moving the actor to another level](../../plugins/api/world/#the-actors-transition-to-another-level)".

- Plugin API: plugin group (requires an xrGame rebuild; additions only at the end of `GwpEngineApi` and `GwpSubscribeOptions`). The version stays `0.1.0`: the whole step is checked with `GWP_API_HAS(api, task_async)`, and `api_min` does not express it — "[Steps before release: GWP_API_HAS only](../../plugins/api/versioning/#steps-before-release-only-gwp_api_has)".
  - read-only access to gamedata files through the VFS: `fs_stat` / `fs_read` / `fs_list`, the `GWP_FS_*` constants — "[Configs: gamedata files](../../plugins/api/ini/#gamedata-files-fs_stat-fs_read-fs_list)";
  - string variables `cvar_register_string` / `cvar_set_string` (`GWP_CVAR_STRING_MAX`; stored in `appdata/plugins.ltx`, an empty value is not written to the file) and custom console commands `console_command_register` / `console_command_unregister` (`GwpConsoleCommandFn`) — "[Console](../../plugins/api/console/#custom-console-commands)";
  - `log_set_level` and `gwp::Logger::set_level` — debug lines of a single plugin without `-addon_debug`; errors always pass — "[Core functions](../../plugins/api/core/#log_set_level)";
  - `game_save` (saves at the start of the next frame) and the event `game_on_before_save(name, kind)` — `false` cancels the save (from Lua too) — "[Data in the save](../../plugins/api/save/#save-the-game-game_save)";
  - `item_params` and `GwpItemParams` (`GWP_ITEM_KIND_*`, `GWP_RESTORE_*`, `GWP_HIT_TYPE_COUNT`) — parameters of an item instance with upgrades, read-only — "[Items](../../plugins/api/items/#item-parameters-item_params)";
  - debug shapes `draw_line` / `draw_circle` / `draw_sphere` / `draw_box` / `draw_arrow` / `draw_remove` (`GWP_DRAW_MAX_ID`), key polling `input_key_down` / `input_action_down` / `input_action_key`, `level_objects_in_radius` — "[Level and world](../../plugins/api/level/)";
  - `task_async` — a background task that completes on the main thread (`GwpAsyncFn`, `GWP_ASYNC_THREADS`, `GWP_ASYNC_MAX_PER_PLUGIN`) — "[Worker threads](../../plugins/api/threads/#background-task-task_async)";
  - `character_start_dialog` and the event `actor_on_before_hit_ex` — a readable replacement of `actor_on_before_hit` for plugins, with the result as in `npc_on_before_hit` — "[Character](../../plugins/api/character/#dialog-character_start_dialog)";
  - `sound_play_attached` — a sound that follows an object's bone (an NPC line — `"bip01_head"`) — "[Sound, particles, and effectors](../../plugins/api/effects/#sound-at-an-objects-bone-sound_play_attached)";
  - `object_luminosity`, `npc_visibility_of` — "[NPC state](../../plugins/api/npc/#luminosity-and-visibility-object_luminosity-and-npc_visibility_of)";
  - the field `GwpSubscribeOptions::priority` (+ `reserved3`): the call order of plugins, higher goes first, Lua subscribers still go first; in Lua — `{priority = N}` in `event_bus.subscribe` — "[Subscriber priority](../../plugins/api/events/#subscriber-priority-priority)";
  - the event `plugin_on_reloaded(addon_id, how, level)` — after `plugin_reload` / `addon_reload` in the middle of a game, the plugin does not receive `alife_on_start` and sets itself up — "[Events: plugin reload](../../plugins/api/events/#reloading-a-plugin-in-the-middle-of-a-game-plugin_on_reloaded)";
  - `gwp.hpp`: `gwp::Plugin` methods `subscribe_ex` (with `Plugin::SubscribeOptions`), `subscribe_throttled`, `subscribe_object`, `subscribe_batch_ex`, `unsubscribe` (allowed from your own handler) — "[gwp::Plugin: subscriptions with an id and unsubscribe](../../plugins/api/events/#gwpplugin-subscriptions-with-id-and-unsubscribe)";
  - documentation fixed: for events with a result (`npc_on_before_hit`, `monster_on_before_hit`, `relation_on_before_action`, `actor_on_before_hit_ex`, `game_on_before_save`), "[Event list](../../plugins/api/events_list/)" said there was no result; the `save_write` limit — 64 MiB per addon — is now named the constant `GWP_SAVE_MAX_SIZE` (in effect from the start).

- Console, language, XMLOverride (requires an xrEngine, xrCore, and xrGame rebuild; additions only):
  - `addons.register_command(name, fn, help, opts)`, `addons.unregister_command(name, opts)`, `addons.list_commands()` — an addon's own console command: `fn(args)` receives the string after the name; `addon_reload <id>` removes the addon's commands; an engine or plugin command cannot be replaced. "[Addon console commands](../lua_api/#addon-console-commands)".
  - The events `on_console_execute(name, args)` (after a command is executed) and `on_localization_change(language)` (the language changed) are now sent by the engine.
  - Fallback to another language: a string that is missing in the current language is taken from `[string_table] fallback_language` (`localization.ltx`, in the game — `eng, rus`) instead of showing the id. A new language from an addon (`text\<language>\`) appears in the list after the content is built, and the choice survives a restart. "[String tables](../patches/#string-tables)".
  - XMLOverride: `override="modify"` changes the attributes (and text) of the found node without replacing it; `override_remove="a, b"` removes attributes; each attribute is its own conflict atom. `add` / `remove` of the document root itself are still rejected. "[XML patches](../patches/)".

- Weather, surge, HUD, objects in a radius (requires an xrGame rebuild; additions only):
  - weather lock: Lua `level.weather_lock(name, forced[, owner])` / `weather_unlock([owner])` / `weather_locked()` / `weather_lock_owner()`, Plugin API `weather_lock` / `weather_unlock` / `weather_locked` (world group). A locked cycle is not reset on the hour change. "[Reference: weather](../lua_api/#weather-the-levelweather_lock-lock-and-the-weather_on_changed-event)", "[Plugin API: weather lock](../../plugins/api/world/#weather-lock-and-the-weather_on_changed-event)";
  - event bus event `weather_on_changed(weather, previous, fx, cycle)` — once per frame when the weather or an effect changes;
  - event with a result `surge_on_before_start(kind, manual)` — `flags.ret_value = false` cancels a surge or psi-storm (treated as skipped, `surge_on_end(kind, true)`); a plugin cancels it through `event->result`;
  - Plugin API `hud_text_set(self, static_id, text_id)` / `hud_text_clear(self, static_id)` (feedback group) — a permanent HUD caption; it survives a level change and is removed together with the plugin. "[Plugin API: permanent caption](../../plugins/api/feedback/#permanent-caption-hud_text_set)";
  - Lua `level.objects_in_radius(pos, radius[, clsid[, with_inventory]])` — online objects in a radius, nearest first. Actor luminosity and visibility already existed in Lua (`obj:get_luminocity()`, `npc:not_yet_visible_objects()`, `npc:visibility_threshold()`) — "[reference](../lua_api/#actor-luminosity-and-visibility)".
- Saves, cross-addon API, settings, relations, and facades (additions only):
  - `addons.state(id, {version, default, migrate, on_load})` — an addon block in the save `m_data.gw_addon_state[<id>]` with a format version and a migration; a failed migration does not lose data, and the block of a disabled addon is kept as is. "[Addon data in the save](../lua_api/#addon-data-in-the-save)".
  - `addons.export(name, tbl, opts)` / `addons.import(name, opts)` / `addons.exports()` — cross-addon API: `import` without an export returns `nil` (an optional dependency), and the proxy sees the new table after the owner's `addon_reload`; an export is removed on `addon_reload` and on an `on_load` error. The loader has no `optional` key and does not enforce `conflicts`. "[Cross-addon API and the addon list](../lua_api/#cross-addon-api-and-the-addon-list)".
  - `addons.list()` / `addons.get(id)` / `addons.api_version()` — addons and their state (Lua part, plugin, exports); with the engine functions `addon_lua.addons` / `addon_lua.api_version` the list is complete, and without them it contains only addons with a Lua part and the version is `nil`.
  - `addons.options.set("tab:option", value)` and the event `addon_option_changed(key, new, old)` — from `set` and from the settings window on "Apply" (before `opt_menu_on_accepted`). Also `addons.options.get_tab` / `get_desc`. "[Writing a value and the addon_option_changed event](../lua_api/#writing-a-value-and-the-addon_option_changed-event)".
  - `addons.relations.get / set / change / reset / list` — faction relations that survive saving and loading; a change of the pair by someone else removes the addon's entry. "[Faction relations](../lua_api/#faction-relations)".
  - `addons.companions.*`, `addons.squads.*`, `addons.trade.*` — stable wrappers over `axr_companions`, `utils`, `actor_menu`. "[Companions, squads, trade](../lua_api/#companions-squads-trade)".
  - `addons.is_failed(id)`, `addons.tasks.is_registered(id)` / `is_ready(id)` — exposed in the facade.
- Timers, hooks, time measurement, and `addon_reload` (the engine was not changed):
  - `addons.timer.on / start / stop / remaining / list` — addon timers over `timer_bus` with the key `"<addon id>/<name>"`; the handler is called in protected mode. "[Addon timers](../lua_api/#addon-timers-addonstimer)".
  - `addons.profile_zone(name, fn, ...)`, `profile_report`, `profile_dump`, `profile_reset`, `profile_enable` — timing of your own code; enabled with `-logs` / `-dbg` / `-dbgdev` / the new key `-addon_profile` or `profile_enable(true)`. "[Time measurement](../lua_api/#time-measurement-addonsprofile_zone)".
  - Hooks: `addons.unhook_owner(owner)` — removes all hooks of an addon; `addons.list_hooks` returns `handle` and `target`; `return addons.NIL` from `hook_after` replaces the first result with `nil`. "[Hooks](../lua_api/#hooks)".
  - `addon_reload` (a development command) now also removes `addons.timer` handlers, non-persistent Lua `timer_bus` timers with the key `"<addon id>/..."` (persistent ones stay), and the providers of jobs and smart terrain spawn points, map spot menu items, smart terrain names, and surge shelter areas. Job types, `data_bus`, and event declarations are not removed. "[Reloading an addon](../lua/#reloading-an-addon-addon_reload)".
  - Fixed: a menu track registered without `opts.owner` outside `on_load` was not removed by `addon_reload`, and registering it again got `already registered`. Now the track is identified by the addon module that called `register_menu_track`.
- Quests (additions only). "[How to: quests](../howto/quests/#how-do-you-add-or-remove-an-objective-after-the-issue)":
  - event bus event `gw_task_state(task_id, state, stage, owner, prev, reason)` — the state of a registry quest changed: `"active"` (given, a new stage, a return from "ready"), `"ready"`, `"completed"` / `"failed"` / `"cancelled"`. It arrives after the quest callbacks; a quest that ends inside `on_give` and a save load do not produce events;
  - objectives after the quest is given: `task:add_objective(obj, stage)`, `task:remove_objective(id)`, `task:has_objective(id)`, `task:objective_ids(stage)` and the same `addons.tasks.*`. An added objective is data only (saved with the quest), the functions are taken from `def.objective_templates`; a required objective on a completed stage returns the quest to that stage; a stage that has had all its objectives removed counts as completed;
  - flat calls for plugins (`script_call`) and Lua: `addons.tasks.stage(id)`, `progress(id, objective)` → `n, count, done`, `give_from(id, giver_id, force)` → `"ok"` / a reason, `list_by(owner, status)`. "[Calling Lua: addon quests from a plugin](../../plugins/api/script/#addon-quests-from-a-plugin)".

- Addon interface (additions only). "[Reference: HUD widgets, encyclopedia, PDA spots, item menu](../lua_api/#hud-widgets-encyclopedia-pda-markers-item-menu)":
  - `addons.register_hud_widget{id, create, update, period, visible, order}` — a permanent HUD widget: the base game puts the window up at the level start and removes it on exit, level change, load, and `addon_reload`; it calls `update` with the given period; on an error the widget is removed until the next level. Also `unregister_hud_widget`, `hud_widget`, `hud_widgets`, `hud_window(xml)`.
  - Encyclopedia: `addons.encyclopedia_unlock(section, {silent, select})`, `encyclopedia_is_unlocked`, `encyclopedia_show`. Fixed: unlocked articles showed as locked again after loading a save; old saves are read correctly.
  - `addons.map_spot_hint_provider(id, type, "module.function")` — a spot hint provider; the base game stores it in the save and sets it again after loading. A spot is saved by the `store` attribute of the type (any value) **or** by `_ser`; for a plugin — only by `store`.
  - Events `inventory_item_menu_add_property(menu, item, mode)` / `inventory_item_menu_property_clicked(menu, item, mode, prop)` — lines in the item context menu; **they start arriving after the engine fix**.

- Event bus events that were declared but never arrived (additions only): `actor_on_save` and `actor_on_load` (no arguments) are now sent by `bind_stalker_ext.script` (addon data is still in `save_state` / `load_state`). New event `actor_on_sleep(hours, forced)` — sleep moved the game time (`forced = true` — forced sleep). `GUI_on_show/hide`, `on_localization_change`, `on_console_execute` are sent by the engine (see above). Description fixed: `level_input_on_key_press` is sent by the engine, not by `level_input.script`. "[Event list](../../plugins/api/events_list/)".

- Six new event bus events (requires an xrGame rebuild; additions only). With a result: `trade_on_item_price(item, partner, actor_buys, price)` — a subscriber changes the price of an item in trade (`flags.ret_value` is the new price, clamped to 1..1000000; the window shows it, and the deal pays it). Cancelable (`flags.ret_value = false`): `actor_on_before_trade_deal(partner, money_got, money_paid, sold_ids, bought_ids)` — before items are transferred; `actor_on_before_item_take(item)` — picking up from the ground; `actor_on_before_item_drop(item)` — dropping by the player; `news_on_before_show(caption, text, icon, show_ms, type)` — any PDA news. Without a result: `item_on_upgrade(item, upgrade)` — an upgrade was installed (removing an upgrade is not done yet). Fixed: a deferred news item is not lost if a handler added another one at the moment it was shown. "[Reference: price, canceling a deal, pickup, drop, and news; upgrade](../lua_api/#price-cancelling-a-deal-pickup-drop-and-news-upgrade)".
- Quests, fixed: a live objective with `done` (`latch = false`, without the `reach` / `fetch` / `kill` / `smarts` kinds) no longer "sticks" after completion. Now the progress of such an objective is only what `add_progress` / `set_progress` gave, and `done` (or progress ≥ `count`) decides whether it is complete. "[How to: quests](../howto/quests/#which-objectives-does-the-base-game-check-itself-reach-bring-kill-capture)".
- `gwd_quests`: the quest "Repair a Weapon" (`gwd_quests_weapon_repair`): a stalker hands over his weapon in poor condition — repair it at a technician or with repair kits and return it at 100%.

### 2026-11-13

- Addon quests after the quest review. "[How to: quests](../howto/quests/)".
  - Behavior changed: `fetch`, `task:item_count` / `take_items`, `addons.tasks.item_count` / `take_items` do not count or take equipped items — items in equipment slots 1–3, 5, 7–14 (14 is the item in hands) and on the belt; grenades (slot 4) and the bolt (slot 6) are counted. Quest items (`quest_item` / `gw_task_item`) are not counted either, unless their section is named explicitly in `fetch.section` (or in the section list). Before, turning in could take a worn outfit or a weapon from a slot.
  - `utils.actor_item_count(sections, filter, opts)` and `utils.take_actor_items(sections, n, npc, filter, opts)` — a new optional `opts = {skip_equipped = true, skip_quest = true}` (the same exclusions); without `opts` the old behavior stays.
  - Fixed: the pinning of `task:send_squad` / `spawn_squad` lasted only until the next squad update. Now `utils.send_squad_to_smart` sets the mark `__gw_keep_target` (`nil` removes it), and the squad stays on the target. `spawn_squad` without `target` and `companion` now keeps the squad at the spawn smart terrain. The cost: pinned squads do not take part in offline combat. `alun_utils.create_squad` was not changed: its `scripted_target` without the mark is still erased.
  - `task:send_squad(id, "actor")` — the squad pursues the player (ambush, chase), and does so again after loading; `utils.send_squad_to_actor(squad)`.
  - The `smarts` objective: `owner_changed = true` — a smart terrain counts only if the owner differs from the first one known after the quest was given (changing the player's faction with a patch does not complete `owner = "actor"` / `"not_enemy"`).
- The "Base Building" addon, placement mode: `bb_mount = floor_wall` — "on the floor and on a wall". When you aim at a wall (a surface steeper than about 70°, `wall_mount_ny` in `settings.ltx`), the object hangs on it at the aim height; the wall sets the heading, and the height (PageUp / PageDown) goes along the wall. When you aim at the floor, a table, or a shelf, it works as `floor`. The new type key `bb_wall_back` sets which side of the model faces the wall: `-z` (the default, as for `bb_mount = wall`), `+z`, `-x`, `+x`, or `-y` (the model lies face up); you do not need to rework the model. A hanging object is recorded in bit `8` of the flags field, and the save format `v = 1` was not changed. The engine was not changed.
- The section key `static_collision = true` for an inventory box (`S_INVBOX`). Before, a box had no collision: the actor and items passed through a stash placed by an addon. With the key, the engine builds static collision from the model's bone shapes. Two more keys, as for a physics object: `npc_collision = false` (NPCs pass through the box) and `is_ai_obstacle` (by default `static_collision` and `npc_collision`). Boxes without the keys (all level stashes) work as before. Requires an engine rebuild. "[Inventory box collision](../lua_api/#inventory-box-collision-static_collision)".
- `utils.mutants_enabled()` — mutant spawn is enabled in the game settings (`mm_options` `enable_spawn_mutants`): when spawn is off, a quest about mutants is not offered. "[Slot objectives, squad pinning, reward text, helpers](../howto/quests/#slot-objectives-pinning-squads-the-reward-text-helpers)".
- Addon quests: `fail` can return a second value `"remove"` — `return "reason", "remove"`: the quest is removed silently (the result is `"cancelled"`, no "Quest failed" news, `on_cancel(task, nil)`, the reason is `task:info().fail_reason`), like `time_limit_action = "remove"`. "[How to set a deadline and fail conditions](../howto/quests/#how-do-you-set-a-deadline-and-fail-conditions)".
- Addon quests: a quest from any NPC (additions only). "[A quest from any NPC: the shared jobs dialog](../howto/quests/#a-quest-from-any-npc-the-common-job-dialog)":
  - **shared jobs dialog** — `gw_task_job_dialog` ("Got any work?"), `gw_task_finished_dialog` ("I've done the task"), `gw_task_cancel_dialog` ("I want to give up") in the infoportion `global_dialogs`. It is visible for NPCs without the standard job dialogs (medics, technicians, story NPCs), and only when that NPC has something to offer, accept, or cancel. If the shared dialog is shown, the standard one of the same kind is hidden. It also works in old saves. The standard `dm_sim_ordered_task_*` exist for ordinary simulation NPCs too, not only for traders and leaders (as the wiki said before);
  - NPC rule roles `role = "regular"` (an ordinary NPC: without a role) and `"commander"` (the commander of its squad), the field `resting = true | false` (the squad is resting at a point); turning in to the same NPC — `turn_in = "giver"` (existed before);
  - `fail_if.giver_dead = "remove"` — the giver died or disappeared: the quest is removed silently (the result is `"cancelled"`, the reason is `task:info().fail_reason`); `true` / `"fail"` — a failure, as before. Any other value — registration is rejected;
  - the event `actor_on_job_request` is also sent by the shared dialog.
- `gwd_quests`: the quests "Hunt Together" (`gwd_quests_hunt_together`, only when mutant spawn is enabled; "Hunt" with spawn disabled no longer picks a mutant squad as the target), "Help with a Capture" (`gwd_quests_assault`), and "Weapon Accessories" (`gwd_quests_parts`, up to three quests at the same time, slots `gwd_quests_parts_1..3`). Review fixes: the addon README; in "Weapon Accessories" and "Wounded at the Point", the giver's death is a failure (`fail_if.giver_dead = "fail"`), not a silent removal.

- Quests: the **`accept`** filter of the `fetch` objective — which items exactly count. A function `fn(item, task, objective) -> bool` or a filter table; the fields are checked together: `sections`, `exclude`, `category` / `categories` (`utils.item_category`), `kind` / `kinds` (new `utils.item_kind`: `pistol`, `rifle`, `scope`, `silencer`…), `min_condition`, `for_weapon` (ammo, scopes, a weapon's detachable silencer and grenade launcher; new `utils.weapon_parts`). The filter applies to the "n/N" progress, readiness, and taking items on turn-in (`take = "turn_in"`, `"done"`, `to`): only matching items are taken. A typo in the filter — registration is rejected. Quests without `accept` work as before. The same filter is used by `task:item_count` / `task:take_items`, `addons.tasks.item_count` / `take_items` (the last argument `filter`), `utils.actor_item_count` / `take_actor_items`; new `addons.tasks.item_matches`, `utils.item_filter`, `utils.item_matches`. Fixed in `utils.item_category`: a grenade launcher was `"grenade"` — now it is `"addon"`; grenade launcher grenades (`S_VOG25`…) were `"misc"` — now they are `"ammo"`. "[Which items count: accept](../howto/quests/#which-items-count-accept)".
- The "Base Building" addon, "Smart terrain" mode: jobs, spawn points, and surge shelter — on the game's original smart terrains too. Without creative mode — only on a smart terrain owned by the player's faction; a game smart terrain is not deleted or renamed. Limits are by player type from the new section `[gwd_bb_smart_native_types]` (`configs\gwd_base_building\smarts.ltx`, DLTX). API (additions only): `smart_job_add` / `smart_job_remove` / `smart_cover_set` / `smart_cover_clear` also take the id of a game smart terrain (new refusals `"owner"`, `"owner_unknown"`, `"native_type"`), new `gwd_base_building.smart_is_native(id)`, `smart_native_info(id_or_name)`, `smart_native_list(level)`; `smart_remove` / `smart_set_title` on a game smart terrain return `false, "native"`; `gwd_bb_on_smart_jobs` arrives for game smart terrains too. The save format `v = 1` is the same (the field `natives`). "[Jobs on game smart terrains](../howto/runtime_smart/#jobs-on-game-smart-terrains)".

### 2026-11-12

- `gwd_quests`: "Trade Contract" was reworked into "Supply Order" (the quest id and options are the same): a trader hands over an order — bring the client 1–2 consumable items; only whole items count. A quest from an old save gets its order in `on_load`.
- `gwd_base_building`: the decor trader is a neutral NPC of the `trader` faction and sells all 97 sets. He stands on smart terrains from `[gwd_bb_vendor_smarts]` (`configs\gwd_base_building\decor_trader.ltx`), is stored in the save, restocks every `restock_hours`, and the map spot is the option "Decor trader spot". Another addon adds and removes smart terrains with a DLTX patch (`![gwd_bb_vendor_smarts]`: a line `smart_name` or `smart_name = x, y, z, heading`; `!smart_name`), and adds its own goods with a patch `misc\trade\mod_trade_gwd_bb_decor_<id>.ltx` (`![supplies_gwd_bb_decor]`). "[How to put your own trader on smart terrains, outside faction wars?](../howto/npc_dialogs/#how-do-i-put-my-own-trader-on-smart-terrains-outside-faction-wars)"; in the example "How to put an NPC in the world?" the smart terrain name was fixed (`esc_smart_terrain_derevnya`).
- An item icon from the 3D model of another section: the key `inv_icon_model = <section or model>` (requires a new xrGame build). The engine renders the `visual` of the named section (or the model itself) into an icon, as for a weapon with `use_dynamic_inv_icon`; `inv_icon` remains the fallback. The view angle is set by `yaw_deg_inventory`, `pitch_deg_inventory`, `fov_deg_inventory`, `fill_inventory`; new settings `[weapon_inv_icon] model_icons_per_frame`, `preset_section_model`. An old engine does not read the key and shows `inv_icon`. "[An icon from the model of another section](../../features/dynamic_inventory_icons/#icon-from-another-sections-model-inv_icon_model)".
- Leader helpers (`utils.script`): `utils.faction_has_npc_leader(faction)` — the faction has a living NPC leader; `utils.actor_is_faction_leader(faction)` — the leader is the player (the infoportion `actor_leader_<faction>` or the game was started as a leader); `"actor"` or `nil` — the player's faction. "[Who gives, who accepts, who cancels?](../howto/quests/#who-gives-who-accepts-who-cancels)". In `gwd_quests`, leader quests without a living NPC leader are offered, accepted, and canceled by any trader of the faction.
- Quests: silent removal on timeout and the "asked for work" event:
  - the field `time_limit_action = "remove"` (the default is `"fail"`): when the time runs out, the quest is removed without the "Quest failed" news and without `on_fail`; the result is `"cancelled"` (`on_cancel(task, nil)`, `times_cancelled`), and the player's statistics do not grow. An unknown value — registration is rejected. "[How to: quests](../howto/quests/#how-do-you-set-a-deadline-and-fail-conditions)";
  - event bus event `actor_on_job_request(npc)` — the player chose "Got any work?" with an NPC, after the job list is built. "[Events for quests](../lua_api/#events-for-quests-smart-terrain-attack-leader-death-surge-deal)", "[Event list](../../plugins/api/events_list/)".
- Quests, the final API round (additions only, except fixes). "[How to: quests](../howto/quests/)", the section "Slot objectives, squad pinning, reward text, helpers".
  - Fixed: a squad pinned by `task:send_squad` / `spawn_squad` lost its pinning after a save load — now the base game sets it again.
  - Fixed: items with `gw_task_item = true` are no longer passed to NPCs (`fetch.to`, turn-in, `take_items`, `utils.take_actor_items`) but are deleted. After a load and every 10 s, the base game removes extra `gw_task_item` items from the player.
  - `task:send_squad(id, smart | nil, {restore = true})`, `spawn_squad(..., {restore = true})` — on release, the squad returns to the smart terrain where it stood. `optional` / `hidden` objectives — a `bool` or `fn(task, obj)`. `target_period` (ms) — throttling of target functions. `reach.stay_real = true` — `stay` in real seconds.
  - `addons.tasks.format_time(sec, {dot = false})` — without a trailing period; `reward_text(reward, task, opts)`, `item_name`, `names_text`, `join_text`, `is_actor_side(v)`, `nearest_by_level(ids, rings)`.
  - `utils.smart_garrison`, `smart_service_squad`, `leaders_enabled`, `enemy_leader_squads`, `item_category`. On `"no_section"`, `utils.spawn_attack_squad` returns as the third value the section that is missing in `system.ltx`; previous calls work as before.
  - Fixed: the progress of the `fetch`, `kill`, `smarts` objectives is visible in the same quest check that counted it (before, it lagged by 0.5–1 s); `task:refresh()` is not needed. A smart terrain of a `smarts` objective that is absent on the first check no longer drops out of the list and counts immediately.
  - `addons.has_engine_event(name)` — whether the current engine sends the event; `addons.trade_partner()` — the partner of the trade window.
  - `actor_on_trade_deal`: `sold_prices` and `bought_prices` were appended at the end (parallel to `sold_ids` / `bought_ids`; requires a new game build). `TrdWndOpened(partner)` / `TrdWndClosed(partner)` receive the trade partner, `actor_menu.get_trade_partner()`. The previous arguments were not changed.
- `gwd_quests`: a final pass for the final API round (quest behavior is the same): the quests were moved to the new helpers; `item_name` / `names_text` were removed from `gwd_quests_rewards` (they are in `addons.tasks`); money in lines is `reward_text({money = N})`. The README — nine quests and a checklist.

- Addon quests, the second API stage (additions only). "[How to: quests](../howto/quests/)", "[Reference](../lua_api/#quests)".
  - Quest items: the section `[gw_task_item]` (`configs\misc\items\gw_task_items.ltx`: `quest_item = true`, `can_trade = false`, `gw_task_item = true`), `task:give_quest_item(section, n, {remove})` — the items are removed when the quest ends, and they cannot be used (`on_before_item_use`); `task:take_items`, `task:quest_items`, `task:item_count`, `addons.tasks.give_quest_item / item_count / take_items / is_quest_item`. Strings `st_gw_task_item_*`.
  - Objective kinds that the base game checks itself: `reach` (get there, stay `stay`, escort `who`, leave `away`, point `point`), `fetch` (bring N items; `take` — hand over on turn-in or at once), `kill`, `smarts` + `owner` (the owner of the smart terrains, with a latch); `latch = false` — a live objective (back to its stage).
  - Quest objects cleaned up at the end and kept in the save: `task:spawn_squad`, `spawn_object`, `track`, `release`, `objects`; escort — `task:follow`, `unfollow`, `send_squad`; `task:distance_to`, `task:stay_left`.
  - Timers: `task:start_timer / stop_timer / timer_left` + the field `timers`. Failing for an alarm or a shot: `fail_if.alarm`, `fail_if.attack`; `fail_if` on a stage; `fail_when = "active"`.
  - Chains: `next` / `next_on`, `requires.no_tasks`, `cooldown = {completed, failed, cancelled}`.
  - Turn-in: `turn_in_refuse_text` / `turn_in_refuse`, `cancel_when_ready`, `task:reset_objective`, `task:set_stage(id, {reset = true})`; a specification with `check` finds offline squads by `role` / `faction` / `relation`.
  - Rewards: `reward.relation`, `reward.ammo_for = "actor_weapon"`; `addons.tasks.change_relation`, `actor_weapon`, `nearest_n`, `actor_in_combat`, `distance`.
  - `utils`: `make_companion_squad`, `dismiss_companion_squad`, `send_squad_to_smart`, `object_position`, `object_distance`, `actor_item_count`, `take_actor_items`, `level_smarts`, `level_resources`, `level_lairs`, `nearest_level_smart`, `actor_near_smart`, `faction_stat`, `spawn_attack_squad`, `squad_removed_by_packing`, `hire_smart_trader`, `smart_trader_cost` (hiring — `dialogs_spawn_trader_on_smart.hire_on_smart` / `hire_cost`).
  - Map spot type `yellow_location` (`map_spots.xml`, `map_spots_16.xml`).

- New event bus events for quests (additions only). "[Events for quests](../lua_api/#events-for-quests-smart-terrain-attack-leader-death-surge-deal)", "[Event list](../../plugins/api/events_list/)".
  - `smart_terrain_on_attack(target_id, faction, squad_id, from_id, owner)` — a squad was created at a smart terrain and sent to a target smart terrain (a faction attack, an attack from the PDA, a "Last Frontier" wave); online and offline, once per squad.
  - `faction_leader_on_death(faction, victim_id, killer_id, killer_faction, consequence, offline)` — a faction leader died, once per leader; `consequence` is the consequence type (`treachery`, `vassalitet`, `disbandment`…).
  - `surge_on_start(kind)`, `surge_on_end(kind, skipped)` — a surge (`"surge"`) and a psi-storm (`"psi_storm"`); `skipped = true` — the surge passed without being shown.
  - `actor_on_trade_deal(partner, money_got, money_paid, sold_ids, bought_ids)` — the outcome of a deal as one event (sent by the engine: requires a new game build).
  - `smart_terrain_on_service_squad(smart_id, squad_id, role, section, faction, reason)` — a service squad appeared at a smart terrain (trader, technician, bartender, medic, unique NPC, scout): a new one (`"spawn"`) or one unpacked from a meta garrison (`"unpack"`, the id is new).
  - Fixed: hiring a trader or technician (`sim_smart.spawnTraderOnSmart` / `spawnMechanicOnSmart`) from afar after a save load crashed with `attempt to concatenate nil`.
- Quests, improvements after feedback from quest authors (additions only). "[How to: quests](../howto/quests/)", "[Reference](../lua_api/#quests)".
  - `return_target = "nearest_any"` — the "go back" spot on the nearest NPC that accepts the turn-in. The search for "who accepts" (also for the default `"nearest"`) runs on all locations: online NPCs by the `turn_in` rule, offline squads by the specifications `role` / `faction` / `relation`, and objects by `story_id` / `id`. Before, offline squads were searched only on the player's location.
  - NPC rule `when = fn(task)` — a condition without an NPC: it also works on simulation squads.
  - `task:return_target()` and `addons.tasks.return_target(id)` — where the "go back" spot is now (`nil` — there is nobody to turn in to).
  - A completed objective, a new stage, and "ready to turn in" are visible in the same quest check (title, `ready_descr`, spot), without waiting 0.5–1 s.
  - `update_when = "active"` — `on_update` only until the quest is ready to turn in; by default (`"always"`) it also runs after, as before.
  - `auto_give.period` (ms) — how often to try to give a quest by `on_start` and `when` without `event` (it was once per second). With auto-give, `available` is called once per attempt (before, twice); in the NPC job list — only after the `givers` check.
  - `task:news()` in `on_give` / `on_accept` returns the title from `title`, not an empty string.
  - `on_reward(task, given, npc)` — what was given by a table reward (`money`, `items`, `weapon`, `ammo`, `ammo_packs`, `goodwill`, `reputation`, `rank`, `info`); the same is in `addons.tasks.info(id).last_reward` and the log line `task <id> reward: ...`. `addons.tasks.give_weapon` returns the section of the given ammo as the second value.
  - Objective `hint` and `spots` — a string id, a text, or `fn(task, id, obj)`: its own hint for each spot.
  - Objective `show_count`: `true` — "n/N" even with `count = 1`, `false` — no numbers.
  - `task.prev_data` — data of the previous giving, available outside giving and in `on_give`.
  - Fixed: an objective with `count = 0` (the `count` function found no targets) is no longer counted at once. It is completed by `done`, `complete_objective`, or `task:ready()`; the log gets the warning `objective [...] has count 0` once per giving.
  - `utils.faction_squads(faction, role, level_id)` — squads of a role with fighters on all locations (or on one), `utils.is_faction_leader_dead(faction)` — the faction leader died.
- The Lua addon sample `GlobalWar\addons\examples\lua_mechanic` was moved to the team addon [`gwd_quests`](https://github.com/Global-War-Addons/gwd_quests) (`addons_gwd\gwd_quests`); "Hunt" is the module `gwd_quests_hunt.script`, the strings are `st_gwd_quests_hunt.xml`. The names changed together with the id: the save key `m_data.lua_mechanic` → `m_data.gwd_quests.hunt`, the timer `lua_mechanic/offer` → `gwd_quests/hunt_offer`, the options `[lua_mechanic]` → `[gwd_quests]`; the "Hunt" progress is not carried over from saves of the old sample. The links in the wiki ("Recipe 3" and others) lead to `gwd_quests`.
- `gwd_quests`: "Hunt" was moved to `addons.register_task` — any trader of the player's faction offers it, and refusal, cancel, and turn-in work with any of them (the "go back" spot is on the nearest one); the reward is 10000 and 3 medkits; one-time. Removed: the DLTX patch `mod_task_manager_gwd_quests_hunt.ltx`, the conditions and effects `gwd_quests_hunt_*`, the functor `task_functor.gwd_quests_hunt`, the timer `gwd_quests/hunt_offer`, and the save key `m_data.gwd_quests.hunt` (the giving data is in `task.data`). "Recipe 3" and "How to make a quest?" (`howto/lua_gameplay.md`) were rewritten for the new API.
- `gwd_quests`: new example quests for authors (an option on the "Quests" tab, strings `st_gwd_quests_<name>.xml`): "Clearing Enemy Bases" (`gwd_quests_clear.script`), "Capturing a Neighboring Location" (`gwd_quests_conquest.script`), "Capturing Resource Points" (`gwd_quests_resources.script`), "Base Defense" (`gwd_quests_defense.script`), "New Trader" (`gwd_quests_trader.script`), "The Leader's Head" (`gwd_quests_leader.script`), "Trade Contract" (`gwd_quests_contract.script`; later replaced by "Supply Order"), and "Supplies" (`gwd_quests_supply.script`, the quest item `[gwd_quests_supply_box]:gw_task_item` in `configs\mod_system_gwd_quests_supply.ltx`). The shared rewards module is `gwd_quests_rewards.script`. The quests were moved to the additions above, workarounds were removed (behavior is the same); the string `st_gwd_quests_conquest_obj_single` was deleted; the READMEs were rewritten.
- New: **addon quests** — `addons.register_task(task_id, def, opts)`. A quest is a Lua table, either whole or on top of a `task_manager.ltx` section: who offers it in the standard job dialogs (`givers`), who it is turned in to and who accepts a cancel (`turn_in`, `cancel`), auto-give (`auto_give`), stages and objectives with progress, spots and the "go back" spot, the deadline and fail conditions (`time_limit`, `fail_if`, `fail`), one-time / repeatable / chains (`repeatable`, `cooldown`, `max_completions`, `requires`), step callbacks, the reward (`reward`), and quest data in the save (`task.data`). Control from code is `addons.tasks.*`. Addon functions are called in protected mode; a quest of a removed addon in the save fails without a crash. "[How to: quests](../howto/quests/)", "[Reference](../lua_api/#quests)".
- New: `addons.register_task_functor(name, fn, opts)` and `addons.register_task_status_functor(name, fn, opts)` — functors of quest sections (`title_functor` / `descr_functor` / `target_functor`, `status_functor`) without writing to `task_functor` by hand; an error in a functor gives the section's title and description, without a spot. `addons.list_registrations` knows the kinds `task_functor`, `task_status_functor`, `task`.
- New in `utils`: `npc_faction_role`, `squad_role`, `is_faction_npc_role`, `level_neighbours`, `nearest_level`, `level_bases`, `weapon_ammo`, `nearest_faction_squad`, `create_companion_squad` (a companion squad, like a purchased one).
- Fixed: the quest spot on a smart terrain disappeared when the smart terrain owner changed and at the first icon display after a load. This also affects the base game quests (`attack_smart_fetch_task`, `general_under_faction_control`, "Capture the Zone").
- Changed in the standard job dialogs: addon quests are offered after the base game ones and do not depend on the random choice of the simulation NPC; the NPC's reply to "I'll take it" is `dialogs.text_npc_task_accepted` (an `on_accept` refusal or the old random line); leaving the offer calls `dialogs.npc_decline_task`; "Another job" after the last one in the list shows the first one, not "no work". Base game quests go the old way.

### 2026-11-11

- Fixed: after a save load, `task_manager` quests (of the base game and addons) and everything stored in the actor state disappeared — `utils.save_var(db.actor, ...)` (pstor), difficulty, dynamic faction relations. Now the actor state is never deleted. Saves are not changed; a quest lost on a previous load does not come back from a save made after it.
- A hidden window no longer holds the mouse capture (`CUIDialogWnd::Show(false)` and `HideDialog` release it along the whole window chain). Before, a window hidden during a slider drag pulled the slider after the cursor the next time it was shown. This affects all dialogs; the Lua API was not changed. Requires an engine rebuild (xrUICore, xrGame). "[Cursor over the game](../lua_api/#cursor-over-the-game-without-pause-allowmovement)".
- The event bus event `actor_on_frame(dt_ms)` (schema `I`). It arrives **every frame** outside pause while the actor is alive, after `actor_on_update`. It is needed for things that must follow the crosshair (a model ghost, a point spot, `level.draw_*` shapes). `actor_on_update` / `_fast` / `_slow` arrive about 5 times per second (the actor binder is throttled, 180 ms); only the description in the event list was fixed. Do not make an `actor_on_frame` handler expensive. The old engine does not have the event: check with `event_bus.list()`, and use `actor_on_update` as a fallback. "[Every frame: actor_on_frame](../lua_api/#every-frame-actor_on_frame)".
- The section key `npc_collision = false` for a physics object (`CPhysicObject`): NPC and mutant controllers pass through the object, and the actor collides with it as before. With this key, `is_ai_obstacle` is `false` by default. Without the key, everything is as before. Requires an engine rebuild. "[NPCs pass through a physics object](../lua_api/#npcs-pass-through-a-physics-object-npc_collision)".
- A window above a world point: `level.ui_anchor(wnd, pos[, dx, dy])`, `ui_anchor_remove(wnd)`, `ui_anchor_clear()` — the engine itself places the attached window (a child of a dialog, `get_hud():AddDialogToRender`) at the world point on the screen every frame before drawing the UI, and hides it behind the camera. Captions via `game.world2ui` from `actor_on_update` jittered: that update arrives once per 180 ms. Requires an engine rebuild; before it, `level.ui_anchor == nil`. "[A window above a world point](../lua_api/#window-above-a-world-point-levelui_anchor)".
- A model picture in a UI window: `level.ui_preview_supported()`, `level.ui_preview_thumb(visual, yaw, pitch, size)` — a thumbnail, cached per session (on DX11 — on disk too), no more than one model per frame; `level.ui_preview_live_set(slot, visual, yaw, pitch, size)` / `ui_preview_live_ready` / `ui_preview_live_texture` / `ui_preview_live_clear` — a "live" picture in slot `0..3`, redrawn only on change (a rotating model). DX11 and OpenGL, not on R1. Requires an engine rebuild; before it, `level.ui_preview_thumb == nil`. "[A model picture in a window](../lua_api/#model-picture-in-a-window-levelui_preview_)".
- Smart terrain squad spawn points (a base game extension point, the standard smart terrains work as before): `smart_terrain.register_spawn_point_provider(id, fn)` / `unregister_spawn_point_provider(id)` / `get_spawn_point(smart, squad_section)`. The provider `fn(smart, squad_section)` → `position, lvid, gvid` or `nil` (not its smart terrain); the first one that gives a point wins, and a point without a valid `lvid` is skipped. `spawn_vid` / `spawn_point` of the squad section or the smart terrain cfg and `origin` ("Survival" waves) take priority — as before. "[Squad spawn points](../lua_api/#squad-spawn-points)", "[Where do smart terrain squads appear?](../howto/runtime_smart/#where-do-the-squads-of-a-smart-terrain-appear)".
- The "Base Building" addon, "Smart terrain" mode: access only for the leader of your faction (the infoportion `actor_leader_<faction>`; creative mode — always), prices and refunds, and the job kind "Spawn point". New addon API: `gwd_base_building.smart_access()`, `register_smart_access_condition(id, fn)` / `unregister_smart_access_condition(id)`, `smart_prices()`; the flag `def.player` of `smart_create` and `opts.player` of `smart_remove`, `smart_job_add`, `smart_job_remove`, `smart_cover_set`, `smart_cover_clear`, `smart_set_title` (access is checked, the price is charged; without the flag — as before), `opts.no_refund`; the fields `price` / `price_point` of `register_smart_job_kind`; removal returns the refund amount as the second value. "[How to use the Base Building addon?](../howto/runtime_smart/#how-do-you-get-by-with-the-base-building-addon)".
- The "Base Building" addon, placement mode: tilt (pitch and roll), height above the aim point (from −1 to +3 m), and a placement distance of up to 30 m. Two new type keys: `bb_free_rotate` (pitch and roll, `true` by default) and `bb_lift` (height, `true` by default). Set `false` for an object with a free physics shell (it would fall on its side or on the floor), a door (the hinge must stand plumb), a lamp (the bones hang under gravity). The base sections already have it set: `gwd_bb_lamp_base` — no tilt, `gwd_bb_stash_base` — no height (see "[A stash outside the AI grid](../lua_api/#stash-outside-the-ai-map-the-use_ai_locations-flag)"). A decor record keeps the manual values in fields 15–18 (`lift`, `mp`, `mb`, `my`), and the format `v = 1` was not changed. New mode keys: "Rotation axis" (wheel / B), "Raise" / "Lower" (arrows), "Reset tilt and height" (Backspace).

- A cursor over the game without pause: `CUIDialogWnd:AllowMovement(bool)` / `IsMovementAllowed()` — the window does not stop the actor, and keys it did not take go to the actor; by default all windows stop the actor, as before. Requires an engine rebuild; before it, `wnd.AllowMovement == nil`. The same place explains how to show the cursor and give the mouse to a window while a key is held, on the standard `ShowDialog` / `AddDialogToRender`. `utils.utf8_lower(s)` — lowercase for UTF-8 Cyrillic, for search. "[Cursor over the game](../lua_api/#cursor-over-the-game-without-pause-allowmovement)", "[utils.utf8_lower](../lua_api/#smart-terrain-name-utilssmart_title)".

- Shapes in the world: `level.draw_line`, `draw_circle`, `draw_polyline`, `draw_box`, `draw_sphere`, `draw_arrow` — persistent shapes made of lines, by a string `id` (visible until replaced, `draw_remove(id)`, `draw_remove_prefix(prefix)`, `draw_clear()`, or level unload), `draw_count()`; DX11 and OpenGL, with depth testing, up to 1024 shapes. Requires an engine rebuild; before it, `level.draw_line == nil`. "[Shapes in the world](../lua_api/#shapes-in-the-world-leveldraw_)".
- "Settings" → "Controls": the **Delete** key clears a cell (for game actions and addon actions). Delete itself can no longer be assigned from the menu. If Delete is an addon's default key, after changing it you can restore it only with the "Defaults" button or through `bind_addon ... kDELETE`. On "Apply", a cleared game action cell gets `unbind` / `unbind_sec` / `unbind_gpad`, and a cleared addon action cell gets `bind_addon ... -`. In `user.ltx`, after `default_controls`, the lines `unbind <action>` are written for cleared cells that have a default key, so the key does not come back after a restart. Fixed: `unbind` with an empty or unknown action name went out of the bindings array; now it writes a message to the log. Requires an engine rebuild. "[Where the player changes keys](../howto/key_groups/#where-does-the-player-change-keys-and-where-are-they-stored)".

- A world point on the screen: `game.world2ui(pos[, hud[, allow_offscreen]])` → `vector2` in `1024×768` UI coordinates (the same for 4:3 and 16:9), `x = -9999` — behind the camera or beyond the screen edge; the call is as in Anomaly and IX-Ray. Requires an engine rebuild; before it, `game.world2ui == nil`. "[A world point on the screen](../lua_api/#world-point-on-screen-gameworld2ui)".

- The smart terrain name for the player goes everywhere through `utils.smart_title`: the squad hint on the PDA map, the name under the capture bar in the HUD, PDA orders and news about them, news about captures, raids, and owner changes, stashes "near …", the guide dialog, orders for a smart terrain. For the standard smart terrains the text is the same. New:
  - `utils.smart_title(smart[, def])` — `def` if no provider knows the smart terrain; `utils.smart_title_by_id(id)`, `utils.smart_title_by_name(name)`, `utils.sim_object_title(obj)` (a smart terrain or a squad);
  - `utils.utf8_truncate_bytes(s, max_bytes)` — truncation to a byte limit without breaking a UTF-8 character;
  - `pda_pda_flagger.register_menu_provider(id, fn)` / `unregister_menu_provider(id)` — your own items in the menu of a smart terrain or squad spot on the PDA map.

  "[Smart terrain name](../lua_api/#smart-terrain-name-utilssmart_title)", "[Items in the spot menu](../lua_api/#items-in-the-pda-map-marker-menu)", "[How to let the player rename a smart terrain](../howto/runtime_smart/#how-do-you-let-the-player-rename-a-smart-terrain)", "[Where an NPC looks at work](../howto/runtime_smart/#where-does-an-npc-look-at-a-job)".

### 2026-11-10

- Smart terrains created by an addon in a running game (base game extension points, the standard smart terrains work as before):
  - a smart terrain from `alife():create` of its own section (class `SMRTTRRN`) reads parameters in `on_before_register`; the event `smart_terrain_on_read_params(smart)` (schema `O`) — a subscriber overrides `arrive_dist`, `max_population`, and others;
  - the object section key `sim_props = <props section>[, <fallback>]` — the smart terrain type in the simulation by section, not by name (Lua `simulation_objects`, plugin `gw_eoc`), `simulation_objects.sim_props_of(obj)`;
  - addon jobs: `gulag_general.register_job_type(type_id, info)` (ids from `FIRST_ADDON_JOB_TYPE_ID = 100`), `get_precondition(name)`, `register_job_provider(id, fn)` / `unregister_job_provider(id)` — the provider appends the smart terrain logic sections in `load_job`; `se_smart_terrain:reload_jobs()`, `smart_terrain.release_runtime_smart(se)`;
  - surge shelters without a restrictor: `surge_manager.register_cover_area{id, level, pos, radius | box, condlist}`, `unregister_cover_area`, `get_cover_area`, `cover_area_at`; `pos_in_cover(pos, level_of)`, `job.cover_pos` for surge jobs;
  - the smart terrain name for the player: `utils.smart_title(smart)`, `register_smart_title_provider([id, ]fn)`, `unregister_smart_title_provider(id)`;
  - engine: `level.game_vertex_id(lvid)`.

  Requires an engine rebuild (`level.game_vertex_id`) and a rebuild of the `gw_eoc` plugin (`sim_props`). "[Smart terrains created at runtime](../lua_api/#smart-terrains-created-at-runtime)", "[A smart terrain from an addon](../howto/runtime_smart/)".
- The section key `static_collision = true` for a physics object (`CPhysicObject`): the object stands as a part of the level — static collision from the bone shapes, the physics shell is fixed and gets no pushes from hits; you can walk and jump on the object without sliding off. Without the key, everything is as before. "[A static physics object, like a level](../lua_api/#immovable-physics-object-as-level-geometry-static_collision)".
- Dimensions for placing objects: `level.model_bounds(visual, box)` — the box of a model from an OGF without creating an object; `level.get_bounding_volume()` (it was in the engine, now it is documented) — the box of the level static geometry; `rq_result.normal` on a hit to an object — the face of the bone shape, not the direction from its center. "[Dimensions](../lua_api/#bounds-levelmodel_bounds-and-levelget_bounding_volume)".
- Fixed: `addon_key_text` and `dik_to_local_name` (`addons.key_text`, `addons.key_name`) crashed with `Trying to use unregistered class: std::string` — now they return a string.

- An addon's own key group in "Settings" → "Controls":
  - `addons.register_key_group{ id, title, mode, actions = { {id, label, key, key2, fn}, ... } }` — the group title and any number of actions `"<group>.<id>"` with labels and two default keys; the player rebinds them, and "Defaults" restores the addon's values; `mode = true` — mode keys, they may match game keys;
  - `addons.key(name[, slot])`, `addons.key_is(name, dik)`, `addons.key_text(name)`, `addons.key_name(dik)`, `addons.key_groups()` — the current keys of an action and their names for hints;
  - changed keys are the console command `bind_addon` in `user.ltx`, shared by all saves; in Lua — `addon_key_*`, `dik_to_local_name`; the strings `st_gw_key_mouse1..5` with mouse button names.

  "[Key groups in "Controls"](../lua_api/#key-groups-in-controls)", "[Your own keys in "Controls"](../howto/key_groups/)".
- The ghost `level.preview_model_*` is semi-transparent, and the color is set by `level.preview_model_set_color(r, g, b, a[, id])`. "[Model preview without an object](../lua_api/#model-preview-without-an-object-levelpreview_model_)".
- A main menu button chooses its menu: the field `menu` of `addons.register_menu_button` — `"start"` (the start menu, before a save load or a new game), `"game"` (the in-game menu on Esc), `"both"`, or a list `{"start", "game"}`; without the field — in both menus, as before. A wrong value — a refusal (`false`) with a warning in the log. A button of the other menu leaves no empty space in the column and is not scrolled to. "[Main menu buttons](../lua_api/#main-menu-buttons)", "[How to add a button to the main menu?](../howto/ui/#how-do-i-add-a-button-to-the-main-menu)".
- Engine changes for the "Base Building" addon (additions only):
  - the event `level_input_on_mouse_wheel(y, x)` with a result: `flags.ret = true` swallows the mouse wheel, and the weapon is not switched;
  - ray fields `rq_result.normal`, `rq_result.material`, `rq_result.material_id`; in the Plugin API — `level_ray_pick_ex` and `level_material_name` at the end of `GwpEngineApi`;
  - a ghost model without a game object: `level.preview_model_show(visual, pos, hpb[, id])`, `preview_model_set_transform`, `preview_model_hide`, `preview_model_hide_all`, `preview_model_shown`, `preview_model_set_color`;
  - the section key `tip_text` for a physics object and a hanging lamp;
  - the section key `alife_switch_distance` — the object's own online radius; a physics object and a lamp with it go offline; it is not written to the save, and `se_obj.switch_distance` is read-only.

  "[Engine: model preview, ray, wheel, online radius](../lua_api/#engine-model-preview-ray-wheel-online-radius)", "[A ray with a normal and a material](../../plugins/api/level/#a-ray-with-normal-and-material-level_ray_pick_ex)".

- Addon files in the user profile, outside the game folder and saves (additions only):
  - Lua: `addons.user_data([id])` — an object with the methods `id`, `dir`, `read`, `write` (atomic replacement), `update` (read — change — write under an inter-process lock), `remove`, `list`; the owner is the addon of the calling module, and someone else's id gives `nil, "access_denied"`;
  - Plugin API: `user_data_dir`, `user_data_read`, `user_data_write`, `user_data_lock`, `user_data_unlock`, `user_data_remove`, `user_data_list` at the end of `GwpEngineApi`, the constants `GWP_USER_DATA_*`, the type `GwpUserDataLock`; the helpers `gwp::Plugin::user_data_*` and `user_data_update`;
  - the root is next to the launcher data: Windows `%APPDATA%\com.ruut.stalker\game\`, Linux `~/.config/com.ruut.stalker/game/`, macOS `~/Library/Application Support/com.ruut.stalker/game/`; the launch key `-user_data <folder>`; a file name is `[a-z0-9_.-]`, up to 64 characters, and a file is up to 4 MiB.

  "[Addon files (the game appdata folder)](../lua_api/#addon-files-the-games-appdata-folder)", "[Plugin API: files in the user profile](../../plugins/api/user_data/)".
- The event `actor_on_money_change(money, delta)`: the actor's money changed (any path through `set_money`); it does not arrive when the actor appears and until the end of its first update. "[The money change event](../lua_api/#money-change-event-actor_on_money_change)".
- Review fixes: an addon with the id `core` does not get a folder in `addons.user_data` — Lua `nil, "access_denied"`, a plugin `GWP_ERROR_INVALID_ARGUMENT`, one log line; the key `tip_text` is read before the binder's `net_spawn` — the binder and subscribers can replace the hint; `level.preview_model_show` rejects a model name of 260 characters or more (`false` and a log line, before — a crash); the console command `r__instancing 0` also turns off the creation of instanced shaders (`1` in the game applies to shaders created later, fully — after a restart).

### 2026-11-08

- Addon tabs in the Faction Editor: `addons.register_faction_editor_tab{ id, caption, order, build, refresh, save, discard, ... }`, the calls are protected, and a row of tabs is scrollable. "[Faction Editor tabs](../lua_api/#faction-editor-tabs)", "[Recipe 5](../recipes/#recipe-5-your-own-tab-in-the-faction-editor)".
- A provider's own panel in the Appearance window: the key `[slot.<slot>] panel = <module>` in `addon.ltx` or `addons.register_appearance_panel(def, opts)`. "[Appearance window panels](../lua_api/#appearance-window-panels)", "[Provider panel](../slots/#provider-panel)".
- The section "[How to and FAQ](../howto/)" appeared, with short examples.

### 2026-11-07 (decision 64)

- A save of a pack with a different `all.spawn` GUID but the same `save_compat` loads with a warning in the log. The spawn was rebuilt in a way that breaks old saves — raise `save_compat`. "[Packs and slot providers in the save](../saves/#packs-and-slot-providers-in-the-save)".
- `CreateTimeEvent` timers are called in protected mode: a failed timer is removed after the first error, and the others keep running; the log shows `! [addon:<id>] time event ...`, and repeats are counted. "[Errors](../lua/#errors)".
- Hooks: an error inside `next` is no longer attributed to the hook and goes further with the stack; a hook on a function with `yield` requires `opts.unsafe = true`. "[Protected callback calls](../lua/#protected-callback-calls)".
- `gw_merge` is part of the game release (`<game>\bin\gw_merge.exe`); the launcher, tools, and validator do not guess the merge without it but report that the check is unavailable. Library revision 3 or newer is required. "[Merging outside the game: gw_merge plan](../files/#merging-outside-the-game-gw_merge-plan)".
- Merge: the rule "the base game wins when both sides edit the gap" is kept only for top-level Lua code; ltx and XML merge through diff3 again. "[Atoms](../files/#atoms)".
- Merge: adjacent edits that repeat a non-empty line are a conflict (the line will not get into the file twice); an identical insertion at the edge of an edit is taken once. "[Top-level Lua code](../files/#top-level-lua-code)".
- `gw_addon_tool check`: exit code 0 — only `RESULT: READY`, 1 — errors or leftover template, 2 — a launch failure. "[Checking without the launcher](../publishing/#checking-without-the-launcher-gw_addon_tool)".
- The plugin CMake also checks `[addon] api_min`: a wrong entry or a different major version is a configuration error. "[Build](../../plugins/build/)".

### 2026-11-06 (decisions 60–63, review fixes)

- No `[addon] type` — the addon is treated as `content`, with a warning in the log; an unknown type is also `content`. "[Addon types](../../plugins/manifest/#addon-types)".
- `api_min` is needed only for addons with code; the template does not fill it in, and the validator warns `manifest_no_api_min` only when there is code.
- `[plugin] api_min` equals `[addon] api_min` by default. "[The plugin section](../../plugins/manifest/#the-plugin-section)".
- `gw_addon_tool check` — checking an addon folder and a repository with one command, as in the addon catalog CI. "[Checking without the launcher](../publishing/#checking-without-the-launcher-gw_addon_tool)".
- Registry callbacks and addon hooks are called in protected mode: an error is written to the log with the owner, and the game goes on; `opts.unsafe = true` turns off the hook protection. "[Protected callback calls](../lua/#protected-callback-calls)".
- A new page "[Recipes](../recipes/)": a texture, DLTX, a Lua mechanic, a plugin.
- A plugin quick start under `-addon_dir`. "[Quick start](../../plugins/quick_start/)".
- Different code of two addons in the same place of top-level Lua is an area conflict; use hooks and events instead of replacing code. "[Top-level Lua code](../files/#top-level-lua-code)".
- A compatibility patch is made through `gw_merge plan`; the launcher has a patch editor. "[How to make a patch: gw_merge](../patches/#how-to-make-a-patch-gw_merge)", "[Patch editor in the launcher](../patches/#the-patch-editor-in-the-launcher)".
- Author mode in the launcher: checking, packing, and publishing a version to the catalog. "[Author mode step by step](../publishing/#author-mode-step-by-step)".
- The environment variable `GW_FIRST_PARTY_ADDONS` for the developer of official addons. "[Other limitations](../troubleshooting/#other-limitations)".
- The engine calls an addon module's `on_game_start` after all base game modules, one protected call at a time; an error marks the addon `failed`. "[Errors](../lua/#errors)".
- A failed `on_load` removes all registrations of the addon; `on_load` is not called when a dependency has failed.
- Save: references to vanished ammo, scopes, grenades, fire modes, and upgrades are reset (`~ [save] ... - dropped`); non-serializable `m_data` values are dropped with an error, and the save is written. "[Objects of a disabled addon](../saves/#objects-of-a-disabled-addon)".
- A content change in the menu rereads weather, `ambients`, `sound_channels`, `effects`. "[Changing a pack: what is reread](../location_packs/#pack-switch-what-is-re-read)".
- A pack's `save_compat` is only an integer ≥ 1; an `#include` cycle or nesting deeper than 64 is a fatal error with the chain.
- `strformat`, `printf`, `sprintf` understand `%d %i %f %g %e %x %X` with flags, width, and precision. "[Addon scripts](../lua/#addon-scripts)".
- The engine checks the plugin version before calling its code (the export `gwp_plugin_api_built`, the macros `GWP_PLUGIN_INIT` / `GWP_DEFINE_PLUGIN`); a refusal by version is written to the log. "[Where the version is checked](../../plugins/api/versioning/#where-the-version-is-checked)".
- A strict `api_min` grammar in the engine, the launcher, and the validator.
- `[private]` files do not take part in the delta, `pairs`, and `replaces`. "[Private files](../files/#private-files-private)".
- One package exclusion list for the launcher and the CLI (`pack` / `validate`); `.gw_addon.json` does not get into the package.

### 2026-11-05 (decisions 51–59)

- A conflict of an atom or of a delta move is resolved by the `atom:` rule and the console command `addon_atom_winner`: `core` — the base game variant, an addon id — that addon's variant. "[Atom conflict](../files/#atom-conflict)".
- The merge parser version is `gw-merge/2`; a catalog addon delta is stored in a separate file. "[An addon on a previous game version: delta](../files/#an-addon-on-a-previous-game-version-delta)".
- A broken catalog delta: the addon is installed without it, with a warning.
- Catalog: the addon repository template, the index, CI, and the validator are prepared locally; the developer creates the organization on GitHub. "[Publishing in the catalog](../publishing/)".
- Version tags like `0.5.5-patch4`, `v0.5.5-Beta` are understood by the engine, the validator, and the scripts. "[Game version: game_version](../../plugins/manifest/#game-version-game_version)".
- A plugin of an addon with `trust = index` is not loaded (the catalog does not build plugins yet); `plugin_sha256` and `plugin_consent` are checked before loading. "[Library check](../../plugins/loading/#library-check-plugin_sha256-and-plugin_consent)".
- `[plugin] api_min` is checked by the major version rule.
- Before 1.0, additions to the API go through PATCH, and a MINOR increase is breaking. "[Compatibility rules](../../plugins/api/versioning/#compatibility-rules)".
- `appdata\addons.ltx` exists but is not read — plugins are not loaded, and the reason is in the log. "[What the engine does](../../plugins/loading/#what-the-engine-does)".

### Basics (decisions 1–50, 2026-11-04 — 2026-11-05)

- The manifest `addon.ltx`, `depends` dependencies, `load_after` order. "[Addon manifest](../../plugins/manifest/)".
- Content addons are mounted as file system layers on the first frame of the menu with a config reread; in v1 — folders only, no `.db`. "[File system layers](../files/#file-system-layers)".
- DLTX patches in the IXRay/Anomaly syntax and XMLOverride. "[Patches](../patches/)".
- The alias `@<id>\...` for textures and models of another addon; the catalog validator requires that addon in `depends`. "[Alias @&lt;id&gt;](../files/#alias-id)".
- File conflicts: the order, `pair:` rules, and a pointwise choice; merging replacements of one file by atoms, and an unresolved conflict — a launch on the winner with a warning. "[File replacement and conflicts](../files/)".
- Compatibility patches `[addon] patches` as fragments, `[addon] game_version`. "[Compatibility patches](../patches/#compatibility-patches-addon-patches)".
- Slots and addon custom slots in v1 through `[slots_declare]`; weather is the slot `world.weather`. "[Slots](../slots/)".
- Location packs. "[Location packs](../location_packs/)".
- An object of an unknown section in the save is skipped with a log line. "[What an addon leaves in the save](../saves/#what-an-addon-leaves-in-a-save)".
- `gamemtl.xr` and the slot catalog cannot be changed by an addon — they are read before mounting. "[What is not picked up](../troubleshooting/#what-is-not-picked-up-or-needs-a-restart)".
- Paths with Cyrillic and the command line in UTF-8.
- The Lua part of an addon: `[lua] entry`, `on_load` / `on_unload`, the `addon_reload` reload. "[The Lua part of an addon](../lua/)".
- Native plugins, the official `gw_eoc`, `gw_npc`, `gw_release` — separate addons with a single `[plugin]`. "[Plugins](../../plugins/)".
