---
title: "How to: your own ImGui debug tool"
description: "An addon adds its own window to the in-game editor (F10, the \"Addons\" menu): a list of objects around the actor, a panel for tuning parameters on the fly, a view of its mechanic's state. The window…"
sidebar:
  label: "Your own ImGui debug tool"
  order: 85
importedUpdated: 2026-11-18
---

The window is drawn with ImGui functions (`ui.Button`, `ui.SliderFloat`, `ui.BeginTable`...); the engine handles the window frame, position, and size. For the reference, see "[ImGui tools](../../lua_api/#imgui-tools)"; for all `ui` functions and rules, see "[ui functions](../../lua_api/#ui-functions)". A ready example with all widget groups is the test addon `GlobalWar\addons\tests\test_imgui_tools`.

## When do I use an ImGui tool, and when my own window or HUD?

| You need | What to use |
|---|---|
| A window for the author and tester: debugging, viewing, tuning on the fly; tables, trees, and sliders without XML layout | an ImGui tool (this page) |
| A window for the player in the game's style (trade, dialog, your own menu) | your own `CUIScriptWnd` window — "[Your own windows and tabs](../ui_windows/)" |
| An icon or text over the screen during the game | the HUD widget `addons.register_hud_widget` — in the same place |

An ImGui window is visible only while the editor (F10) is open. While it is in `full` mode, the mouse and keyboard belong to the editor, not the game (the actor stands still, but the game is not paused).

## How do I make an "Objects nearby" window?

The tool: online objects around the actor with a filter by section, a table with row selection, and a "medkit into the backpack" button.

```lua
-- gamedata\scripts\my_debug_main.script  (addon.ltx: [lua] entry = my_debug_main)
-- The "Objects nearby" tool: online objects around the actor with a section filter and a "medkit into the backpack" button.

-- State lives in the module, not in draw: draw is called every frame, and its local variables live for one frame.
-- Everything that must outlive a frame (field values, the selected row, a snapshot of the list) is stored here.
local radius = 30        -- search radius, m
local filter = ""        -- a section substring; "" - all
local rows = {}          -- a snapshot of objects: collected on a button or after the radius changes, not every frame
local selected = nil     -- the id of the selected object

-- Translation strings (st_my_debug_*) are in gamedata\configs\text\rus|eng\st_my_debug.xml: interface texts -
-- only through string ids, not as literals in the script
local function tr(id)
  return game.translate_string(id)
end

-- Walking over online objects is expensive (level.objects_in_radius goes through all level objects): only on request.
-- The section filter is not part of it - we apply it to the snapshot in draw, which is cheap and works on every character
local function refresh()
  rows = {}
  local pos = db.actor:position()
  -- -1 - any object class; the nearest go first
  for _, obj in ipairs(level.objects_in_radius(pos, radius, -1)) do
    rows[#rows + 1] = {id = obj:id(), section = obj:section(), dist = obj:position():distance_to(pos)}
  end
end

-- draw(ui, tool): ui - the ImGui functions (work only inside draw), tool - the tool's persistent table.
-- The window (Begin/End) is already opened by the engine: only the content is here
local function draw(ui, tool)
  -- The tool can also be opened in the main menu: there is no actor there
  if not tool.in_game then
    ui.TextDisabled(tr("st_my_debug_no_game"))
    return
  end
  -- The first frame after opening the window - fill the list right away
  if tool.first then
    refresh()
  end

  -- A slider returns the new value and a "changed" flag: assign the value right away.
  -- "##radius" - the hidden part of the label: only the part before ## is visible, and the widget ID does not change with the language
  radius = ui.SliderInt(tr("st_my_debug_radius") .. "##radius", radius, 5, 200)
  -- While the slider is dragged, the value changes every frame; we collect the list when it is released
  if ui.IsItemDeactivatedAfterEdit() then
    refresh()
  end
  -- An input field: 64 - how many bytes the text can hold (Cyrillic - 2 bytes per letter).
  -- While the text is unchanged, the same string is returned - a new one is not created
  filter = ui.InputTextWithHint("##filter", tr("st_my_debug_filter"), filter, 64)
  ui.SameLine() -- the button - on the same line, to the right of the field
  if ui.Button(tr("st_my_debug_refresh") .. "##refresh") then
    refresh()
  end

  -- A table: BeginTable returns false if the table is not visible (the window is collapsed, scrolled) - then we do not call EndTable.
  -- This is an ImGui rule; the engine does not allow a violation (a Lua error, or closing the pair with a warning in the log).
  -- ScrollY with height 240 - the table has its own scrolling, the header row stays in place (TableSetupScrollFreeze)
  local flags = bit.bor(ui.TableFlags.Borders, ui.TableFlags.RowBg, ui.TableFlags.ScrollY)
  if ui.BeginTable("objects", 3, flags, 0, 240) then
    -- Columns are described before the first row; width 60 makes the column fixed
    ui.TableSetupColumn("id", ui.TableColumnFlags.WidthFixed, 60)
    ui.TableSetupColumn(tr("st_my_debug_section"))
    ui.TableSetupColumn(tr("st_my_debug_dist"), ui.TableColumnFlags.WidthFixed, 60)
    ui.TableSetupScrollFreeze(0, 1)
    ui.TableHeadersRow()
    for i = 1, #rows do
      local r = rows[i]
      -- string.find with true - a substring search, not a Lua pattern: "." and "-" in the filter do not break the search
      if filter == "" or string.find(r.section, filter, 1, true) then
        ui.TableNextRow()
        ui.TableNextColumn()
        -- PushID makes the ID unique even if row texts match; PopID - right after the row
        ui.PushID(r.id)
        -- Selectable across the whole table row: a click on any cell selects the object
        if ui.Selectable(tostring(r.id), selected == r.id, ui.SelectableFlags.SpanAllColumns) then
          selected = r.id
        end
        ui.PopID()
        ui.TableNextColumn(); ui.Text(r.section)                  -- Text is not printf: the string is printed as is
        ui.TableNextColumn(); ui.Text(strformat("%.1f", r.dist))  -- we format numbers in Lua
      end
    end
    ui.EndTable() -- only inside if: BeginTable returned true
  end

  ui.Separator()
  -- The light mode (a transparent overlay) does not accept input: buttons are not needed there
  if tool.light then
    return
  end
  if ui.Button(tr("st_my_debug_medkit") .. "##medkit") then
    -- Actions on the world - through tool.defer: the function runs at the start of the next frame,
    -- outside the ImGui window (not in the middle of drawing and not in parallel with render preparation)
    tool.defer(function()
      if db.actor then -- during the frame the game may have exited to the main menu
        alife():create("medkit", db.actor:position(), db.actor:level_vertex_id(), db.actor:game_vertex_id(),
          db.actor:id())
      end
    end)
  end
  ui.SetItemTooltip(tr("st_my_debug_medkit_hint"))  -- a tooltip for the last button when it is hovered
end

function on_load(ctx)
  -- An old game build without addon ImGui tools: the function is missing - the addon works without the tool
  if not addons.register_imgui_tool then
    return
  end
  -- We register in on_load: the Lua state already exists in the main menu, and every new one (load, new game)
  -- starts without addon tools. You do not need to specify the owner - it is the addon of this on_load,
  -- addon_reload removes the tool and the new on_load brings it back (an open window stays open)
  addons.register_imgui_tool{
    id = "my_debug_objects",          -- a unique id: starts with "<addon id>_" (otherwise the "prefix" refusal)
    title = "st_my_debug_objects",    -- a string id: the window title and menu item, translated when the language changes
    menu = "st_my_debug_menu",        -- a submenu in the "Addons" menu (nil - a submenu named as the addon id)
    draw = draw,                      -- required; an error in draw closes the window, a log line, the game goes on
    on_close = function(tool)         -- the window was closed: free the snapshot, reset the selection
      rows = {}
      selected = nil
    end,
    size = {520, 380},                -- the size on first open; then as the player left it (imgui.ini)
    dev_only = true,                  -- a debug tool: visible only with -uidbg / -dbg / -addon_debug
  }
end
```

To check: launch the game with `-addon_debug` (or `-dbg`), load a save, then F10 → "Addons" → submenu → "Objects nearby".

## How do I open the window with my own key?

The tool has no key field of its own: create an addon key group — the player will see the key in "Controls" and can rebind it. A full example is "[Hotkey](../../lua_api/#hotkey)"; for key groups, see "[How to: your own keys in "Controls"](../key_groups/)".

```lua
-- fn of a key group action: state 1 - the key is pressed
fn = function(state)
  if state == 1 then
    local id = "my_debug_objects"
    -- show = true - also show the editor (full): otherwise the window opens, but the editor stays hidden
    addons.imgui_tool_set_open(id, not addons.imgui_tool_is_open(id), {show = true})
  end
end
```

While the editor is in `full`, the keyboard belongs to it. In `full`, you can close the window with the cross, a menu item, or F10.

## Common mistakes

- **`End*` after a `Begin*` that returned `false`.** `BeginTable`, `BeginCombo`, `BeginListBox`, `BeginMenu`, `BeginMenuBar`, `BeginPopup*`, `BeginTooltip`, `BeginTabBar`, `BeginTabItem`, `TreeNode` require `End*` / `TreePop` **only inside `if`**. But `BeginChild`, `BeginGroup`, `BeginDisabled`, `Push*`, `Indent` — always. An extra `End*` is the Lua error `ui.EndTable: EndTable without BeginTable`, and the window closes. A forgotten one — the engine closes the pair itself and writes one warning `~ [addon:<id>] ImGui tool '<tool>': BeginChild without EndChild ...`.
- **Two buttons with one label.** ImGui tells widgets apart by label: two "OK" in one window are one widget, and the second cannot be clicked. Add a hidden part: `"OK##save"`, `"OK##load"`; in a loop, use `ui.PushID(i)` ... `ui.PopID()`.
- **A translated label without `##`.** The label changes with the language — and so does the ID: expanded nodes and field state reset. Write `tr("st_...") .. "##radius"`.
- **printf in `ui.Text`.** `ui.Text("%d", n)` does not format (the extra argument is dropped, `%d` is printed as is). Write `ui.Text(strformat("%d", n))`. The `format` of sliders is one conversion of its own type (`"%.2f"` for `SliderFloat`, `"%d"` for `SliderInt`).
- **`ui` outside `draw`.** A call from `level_on_frame`, `actor_on_frame`, a timer, an event, or `tool.defer` is the Lua error `ui.<Имя>: only inside draw of an ImGui tool`. An ImGui frame exists only inside `draw`.
- **Heavy work in `draw`.** `draw` is called every frame: walking over objects, reading configs, and searching `alife()` should happen on a button or after `IsItemDeactivatedAfterEdit`, with the result put into a module snapshot. The `draw` time is visible in `addon_perf_report` as the line `imgui:<id>` (`addon_perf 1`).
- **World changes directly in `draw`.** Spawn, deletion, teleport, save, and level change go through `tool.defer(fn)`: `draw` runs in the middle of an ImGui frame, in parallel with render preparation.
- **A `Combo` index from 0.** `current` of `ui.Combo` and `ui.ListBox` starts at 1, like a Lua array (`items[current]`), and `0` means nothing is selected. Table columns (`TableSetColumnIndex`) start at 0, as in ImGui.
- **No menu bar.** `ui.BeginMenuBar()` returns `false` if the tool is registered without `flags = {menu_bar = true}`.
- **Letters that are not Cyrillic or Latin.** The ImGui font does not contain them — you get blanks or `?` instead.
