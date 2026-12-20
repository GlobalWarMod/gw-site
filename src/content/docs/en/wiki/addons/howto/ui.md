---
title: "How to: interface"
description: "Short answers about editing game windows, menu buttons, PDA and settings tabs. For your own windows, HUD, a Faction Editor tab and a panel in the Appearance details window, see \"How to:…"
sidebar:
  label: "Interface"
  order: 83
importedUpdated: 2026-11-23
---

Short answers about editing game windows, menu buttons, PDA and settings tabs. For your own windows, HUD, a Faction Editor tab and a panel in the Appearance details window, see "[How to: your own windows and tabs](../ui_windows/)". For an addon's debug window in the F10 editor (ImGui), see "[How to: your own debug tool on ImGui](../imgui_tools/)".

## How do I change the position, texture or font of a window element without copying the XML?

Put an XMLOverride patch `mod_<file name>_<addon id>.xml` next to the window's XML: it holds only the path to the node and the node itself with `override="replace"`. `replace` writes the whole node, with all children. To change one attribute (a caption, a size), use `override="modify"`: the node's other attributes and children stay ("[XML patches](../../patches/)").

```xml
<!-- gamedata\configs\ui\mod_ui_mm_main_my_menu.xml -->
<!-- patch of configs\ui\ui_mm_main.xml (the in-game menu, 4:3) -->
<!-- the root is the same as in the target file -->
<w>
    <!-- the node is replaced entirely: the coordinates, font and color are new -->
    <static_version x="14" y="20" override="replace">
        <text align="l" font="letterica18" r="200" g="200" b="120"
              complex_mode="0"/>
    </static_version>
</w>
```

```xml
<!-- gamedata\configs\ui\mod_ui_mm_main_16_my_menu.xml -->
<!-- the same patch for 16:9 (ui_mm_main_16.xml) -->
<w>
    <static_version x="14" y="20" override="replace">
        <text align="l" font="letterica18" r="200" g="200" b="120"
              complex_mode="0"/>
    </static_version>
</w>
```

- A node is searched by tag and the `id` (or `name`) attribute; a node without `override` is only a "descent" along the path. Besides `replace` there are `add` (append a node) and `remove` (delete).
- An element's texture is changed the same way: `replace` of the node with a different `<texture>`. The start menu (tiles) is built from another file - `gw_main_tiles.xml`.
- The log shows `* [addon:my_menu] ...mod_ui_mm_main_my_menu.xml patches ...ui_mm_main.xml`; `no node` means the path did not match. XML edits are visible after the game restarts.

More: [XMLOverride: XML patches](../../patches/#xmloverride-xml-patches).

## Why is my XML edit visible only in 4:3 (or only in 16:9)?

Many windows have two files: `<window>.xml` and `<window>_16.xml`. On a wide screen the game takes `_16` if it exists, otherwise the regular one. A patch `mod_ui_mm_main_*.xml` applies only to `ui_mm_main.xml` - `ui_mm_main_16.xml` needs its own `mod_ui_mm_main_16_*.xml`.

- Before editing, check whether the window has a `_16` twin, and patch both.
- Your own XML (an addon window) needs a twin only if the 16:9 layout is different: without `my_window_16.xml` the game takes `my_window.xml`.

More: [XMLOverride: 16:9 variants](../../patches/#xmloverride-xml-patches).

## How do I replace an interface picture?

Put a texture at the same path as the base one: `gamedata\textures\ui\<name>.dds`. If the picture is a piece of an atlas (`ui\textures_descr\*.xml`), you can override its description with an addon description file or a patch `mod_<file>_<id>.xml` next to it.

```
my_ui\
  addon.ltx                                [addon]: id, version, type = ui
                                           (api_min is not needed - no code)
  gamedata\textures\ui\gw_menu\canvas.dds  main menu background; the path is the same
                                           as in the base game - the game takes the addon's file
```

- Which layer currently provides the file is shown by the console command `addon_resource textures\ui\gw_menu\canvas.dds`.
- A whole-file replacement conflicts with other addons that change the same file: the lower one in the addon order wins.

More: [Recipe 1. Replacing a texture](../../recipes/#recipe-1-replacing-a-texture), [String tables](../../patches/#string-tables) (UI texture descriptions).

## How do I add my own text or change a base game text?

All text for the player is string ids from the tables in the addon's `gamedata\configs\text\<language>\`; a string with a base game id in your table replaces the base game text. In window XML, write the id right in `<text>` (the engine translates it itself); in Lua use `game.translate_string("st_my_ui_hello")`. Do not write text as a string in a script or UI XML: a player with another language will see it as is.

More: "[How do I add my own translation strings?](../configs_strings/#how-do-i-add-my-own-translation-strings)", "[How do I change a base game string?](../configs_strings/#how-do-i-change-a-base-game-string)".

## Why do I see an id instead of text?

There is no string with such an id in the current language. Check: the file is in `configs\text\rus\` (and `eng\`), the root is `<string_table>`, the id matches character for character, the file is UTF-8. Strings are read at startup - restart the game after an edit.

- Option captions are taken by the rule `ui_mm_<option id>` and `ui_mm_<option id>_hint`, list items by `ui_mm_list_<id>_item_<value>`: without these strings the player sees the id (see below).

More: [String tables](../../patches/#string-tables).

## How do I add a button to the main menu?

Register the button in `on_load` of the entry point: the button appears as a column in the main menu. Which menu is chosen by the `menu` field: `"start"` is the start menu (before loading a save or a new game), `"game"` is the in-game menu (Esc), `"both"` or no field - in both.

```lua
-- gamedata\scripts\my_ui_main.script
-- addon.ltx: [addon] ... api_min = 0.1.0, [lua] entry = my_ui_main
function on_load(ctx)
  -- A button only in the in-game menu (Esc): for example, a window with the
  -- statistics of the current session - there is nothing to show in the start menu.
  addons.register_menu_button{
    id       = "my_ui_stats",        -- unique button id
    caption  = "st_my_ui_stats",     -- caption string id
    order    = 200,                  -- place in the column: lower - higher up
    menu     = "game",               -- "start" | "game" | "both" (default)
    -- menu (the argument) is the main menu window; menu.tile_menu == true -
    -- the start menu, otherwise the in-game menu
    on_click = function(menu)
      utils.debug("[addon:%s] the stats button is pressed", ctx.id)
    end
  }

  -- A button only in the start menu: for example, a setting that can
  -- be changed only before a session starts.
  addons.register_menu_button{
    id       = "my_ui_setup",
    caption  = "st_my_ui_setup",
    order    = 210,
    menu     = "start",
    on_click = function(menu)
      utils.debug("[addon:%s] the setup button is pressed", ctx.id)
    end
  }

  -- A button in both menus (the menu field is not set), but visible by a condition:
  -- visible is checked on every menu show.
  addons.register_menu_button{
    id       = "my_ui_help",
    caption  = "st_my_ui_help",
    order    = 220,
    on_click = function(menu)
      utils.debug("[addon:%s] the help button is pressed", ctx.id)
    end,
    -- optional: false - the button is hidden for this menu show;
    -- here - by the addon checkbox from addons.options.register
    visible  = function(menu)
      return addons.options.get("my_ui:my_ui_show_help") ~= false
    end
  }
end
```

- `menu` chooses the menu, `visible` chooses the display inside the menu. A button that is not in the current menu leaves no empty space in the column and is not scrolled with arrows.
- A wrong `menu` (for example, `"main"`) is a refusal: `register_menu_button` returns `false`, and the log has `field [menu] must be "start", "game", "both" or a list of them`.
- An error in `on_click` or `visible` does not crash the menu: the log has the line `! [addon:my_ui] menu button 'my_ui_help' ... failed:`, and a `visible` with an error hides the button.
- A button registered later than `on_load` appears in the next menu window.

More: [Main menu buttons](../../lua_api/#main-menu-buttons).

## How do I add a tab to the PDA?

`addons.register_pda_tab` with your own window (`CUIScriptWnd`). `create` is called on every opening of the tab - create the window once and keep it.

```lua
-- gamedata\scripts\my_pda_main.script
class "my_pda_tab_wnd"(CUIScriptWnd)

function my_pda_tab_wnd:__init()
  super()
  -- a full-screen window (UI coordinates are 1024x768)
  self:SetWndRect(Frect():set(0, 0, 1024, 768))
  local xml = CScriptXmlInit()
  -- base game templates here; your own - configs\ui\my_pda.xml
  xml:ParseFile("pda_radio.xml")
  xml:InitFrame("frame1", self)
  local caption = xml:InitStatic("frame2:caption", self)
  -- the text is through a string id
  caption:TextControl():SetText(game.translate_string("st_my_pda_text"))
end

local tab_wnd = nil

function on_load(ctx)
  addons.register_pda_tab{
    id      = "my_pda_tab",         -- tab id
    caption = "st_my_pda_tab",      -- button caption (string id)
    order   = 650,                  -- place among tabs; base game ones have 100...800
    create  = function(pda_wnd, id)
      tab_wnd = tab_wnd or my_pda_tab_wnd()
      return tab_wnd
    end
  }
end
```

- The number of addon tabs is not limited: if they do not fit in a row, scroll arrows appear in the row.
- To open the PDA on your tab from code, use `addons.pda_open_tab("my_pda_tab")`.

More: [PDA tabs](../../lua_api/#pda-tabs); a sample is `GlobalWar\addons\tests\test_entry`.

## How do I add my own settings tab with options?

The tab is `addons.options.register_tab`, the rows are `addons.options.register`. Captions are taken from the strings `ui_mm_<id>` / `ui_mm_<id>_hint`, and values are stored in `axr_options.ltx`, section `[<addon id>]`.

```lua
function on_load(ctx)
  addons.options.register_tab{
    id = "my_hud", caption = "st_my_hud_tab", order = 900
  }

  -- a checkbox: the value is true / false (in ltx - the key enable_my_hud_enabled)
  addons.options.register("my_hud", {
    id = "my_hud_enabled", typ = "check", default = true
  })
  -- a slider: a number from min to max; value_display - show the number on the right
  addons.options.register("my_hud", {
    id = "my_hud_scale", typ = "track", default = 100, min = 50, max = 200,
    value_display = true
  })
  -- a dropdown list: the value is a string from list;
  -- item captions are ui_mm_list_my_hud_pos_item_<value>
  addons.options.register("my_hud", {
    id = "my_hud_pos", typ = "list", default = "top", list = {"top", "bottom"}
  })
  -- an input field: the value is a string
  addons.options.register("my_hud", {
    id = "my_hud_title", typ = "input", default = ""
  })
end
```

```xml
<!-- gamedata\configs\text\rus\st_my_hud.xml (a fragment): -->
<!-- a caption and a hint for each row, list items -->
<string id="st_my_hud_tab">
    <text>Мой HUD</text>
</string>
<string id="ui_mm_my_hud_enabled">
    <text>Показывать HUD</text>
</string>
<string id="ui_mm_my_hud_enabled_hint">
    <text>Включает панель аддона</text>
</string>
<string id="ui_mm_list_my_hud_pos_item_top">
    <text>Сверху</text>
</string>
<string id="ui_mm_list_my_hud_pos_item_bottom">
    <text>Снизу</text>
</string>
```

- Give options ids with the `<addon id>_` prefix: then they do not clash with base game options.
- There can be any number of addon tabs (those that do not fit are scrolled), but one tab per addon is better.
- A row without `default` is not written to ltx and gets no callbacks.

More: [Settings window options](../../lua_api/#settings-window-options); a sample is the addon [`gwd_quests`](https://github.com/Global-War-Addons/gwd_quests) (`addons_gwd\gwd_quests`: the tab is in `gwd_quests_main.script`, the options are in `gwd_quests_hunt.script`).

## How do I read an option value in Lua and learn that the player changed it?

Read `addons.options.get("<tab>:<option>")` at the moment the value is needed - then a change in the settings is picked up by itself. If you need to react at once, attach a callback to the row: `on_check` for `check`, `on_change` for `track` and `input`, `on_list_item_select` for `list`.

```lua
-- At the moment of use: the default value is taken from the registration
local function hud_enabled()
  return addons.options.get("my_hud:my_hud_enabled")
end

function on_load(ctx)
  -- the same row as in the example above, with a callback
  -- (registering "my_hud:my_hud_scale" again is a refusal)
  addons.options.register("my_hud", {
    id = "my_hud_scale", typ = "track", default = 100, min = 50, max = 200,
    -- fn(handler, ctrl, t): the slider was moved in the settings window
    -- (the value is not applied yet)
    on_change = function(handler, ctrl, t)
      utils.debug("[addon:my_hud] scale moved")
    end
  })
end
```

- Values are written to `axr_options.ltx` by the "Apply" button; the whole "Apply" event is `opt_menu_on_accept`.
- A callback of a different type (for example, `on_change` on a `check`) is silently not called.

To learn about the new value after it is written, use the event `addon_option_changed(key, new, old)`: it arrives on "Apply" in the settings window and after `addons.options.set`, one per option and only if the value really changed. Row callbacks (`on_change` and others) are not called on `addons.options.set` - listen to the event.

```lua
function on_game_start()
  RegisterScriptCallback("addon_option_changed", function(key, new, old)
    -- key is "<tab>:<option>"; skip other addons' options
    if key == "my_hud:my_hud_scale" then
      -- in the log (with -logs): [addon:my_hud] scale 100 -> 150
      utils.debug("[addon:my_hud] scale %s -> %s", tostring(old), tostring(new))
    end
  end)
end

-- write a value from code (like the window on "Apply"):
-- true or false and a reason: "unknown" (no such option), "custom" (the row has its
-- own get_value), "no_cvar" (no console variable), "bad_value"
local ok, why = addons.options.set("my_hud:my_hud_scale", 150)
```

More: [Settings window options](../../lua_api/#settings-window-options).

## How do I add an option to an existing tab or change someone else's option?

The first argument of `register` is a base game tab id (`"gameplay"`); the place is `opts.after` / `opts.before`. Someone else's row is changed by `addons.options.patch`: fields are replaced, and callbacks are chained after the base game ones.

```lua
function on_load(ctx)
  -- your own checkbox in the "Game" tab; without after / before - at the end of the tab
  addons.options.register("gameplay", {
    id = "my_hud_hardcore", typ = "check", default = false
  })
  -- the base game slider "smart icon size" goes up to 80 instead of 50
  addons.options.patch("interface:pda_smart_icons_size", { max = 80 })
end
```

- If a base game tab (`video`, `controls`, `interface` ...) already has a row with such an id, the option is refused: the log has `option [...] is refused: the base tab [...] has a row with this id`. Give ids with the addon prefix.

More: [Settings window options](../../lua_api/#settings-window-options); a sample is `GlobalWar\addons\tests\test_hooks`.

## How do I replace the main menu (or another window) entirely?

Declare a provider in `addon.ltx` with `[slot.ui.main_menu]` for a menu or the matching section for `ui.pda`, `ui.hud`, `ui.minimap` or `ui.inventory`. The game mounts `slots\<slot>\gamedata\` only while the player has that provider selected in Options → Appearance. Use [ui.background](../../slots/#shared-menu-background) to offer a shared background independently of the menu, or XMLOverride to move an individual button.

To restyle elements in an existing window, add rules for them in `gw_theme.ltx`. In your own window, give the screen and controls a `theme_id` so a theme provider can target them by ID. [ui.theme slot](../../slots/#gw_ui-interface-theme), [window and element IDs](../../slots/#window-and-element-ids), [theme options](../../lua_api/#ui-kit-themes)

More: [How do I make my own main menu](../slots_alternatives/#how-do-i-make-my-own-main-menu), [which slot do I take for the PDA, HUD, inventory](../slots_alternatives/#which-slot-do-i-take-for-the-pda-hud-inventory), [Slots: slot provider](../../slots/#slot-provider), [slot catalog](../../slots/#slot-catalog); a sample is `GlobalWar\addons\tests\test_slot`.
