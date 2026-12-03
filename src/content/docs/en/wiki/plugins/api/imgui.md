---
title: "Plugin API: ImGui tools"
description: "The imgui group: a plugin window in the Addons menu of the F10 editor — tool registration, the GwpImGuiApi widget table, the gwp::ImGuiTool and gwp::Ui classes."
sidebar:
  label: "ImGui tools"
  order: 70
importedUpdated: 2026-11-20
---

The `imgui` group: a plugin's own window in the "Addons" menu of the in-game editor (F10). A plugin registers a tool, the engine shows its item in the menu and, while the window is open, calls the plugin's `draw` function every frame. Inside `draw` the plugin draws the window contents with ImGui widgets through the engine function table `GwpImGuiApi`.

- The plugin does not need its own copy of ImGui or its headers: `GwpImGuiApi` is a stable GW C interface, not the ImGui ABI. Updating ImGui in the engine does not break the plugin. Widget flags are GW's own constants (`GWP_IMGUI_TABLE_BORDERS`), and the engine translates them to ImGui flags.
- Lua addons get the same through `addons.register_imgui_tool` — "[ImGui tools](../../../addons/lua_api/#imgui-tools)". The menu, window saving, limits and error rules are shared: Lua and plugin tools live in one registry and one menu.
- There is no native mode (the plugin's own ImGui on the engine context): only the `GwpImGuiApi` table.

Test plugin: `GlobalWar/addons/tests/test_imgui_plugin` (the build and steps are in `addons/tests/README.md`).

## Overview

| `GwpEngineApi` function | `gwp::Plugin` helper | Thread | What it does |
|---|---|---|---|
| `imgui_tool_register(self, desc)` | `imgui_tool_register(tool, options)` | main | add a window to the "Addons" menu |
| `imgui_tool_unregister(self, id)` | `imgui_tool_unregister(id)` | main | remove your own tool (an open window gets `on_close`) |
| `imgui_tool_set_open(self, id, open, flags)` | `imgui_tool_set_open(id, open, show_editor)` | main | open or close the window of any tool |
| `imgui_tool_is_open(self, id)` | `imgui_tool_is_open(id)` | main | whether the window is open |
| — | `has_imgui_tools()` | any | whether the engine has the group |

The C++ classes of `gwp.hpp`: `gwp::ImGuiTool` (the window: `draw`, `on_open`, `on_close`), `gwp::ImGuiToolOptions` (registration fields), `gwp::Ui` (a wrapper over `GwpImGuiApi`), `gwp::UiScope` (the RAII end of a `Begin*`/`End*` pair), `gwp::UiVec2`.

## Availability check

The group is a Plugin API step **without a version bump**: an engine `0.1.0` can be built without it. `api_min` does not express this step, so check the function in the table:

```cpp
// Whether this engine build has ImGui tools: compares the engine table size with the field offset.
// The step is atomic: if imgui_tool_register exists, all four functions and the whole GwpImGuiApi table of version 0.1 exist.
if (GWP_API_HAS(api(), imgui_tool_register))
    register_my_tools();
// In a class derived from gwp::Plugin it is the same: has_imgui_tools(); the imgui_tool_* helpers themselves answer
// GWP_ERROR_NOT_SUPPORTED (is_open - false) on an engine without the group.
```

The widget table grows by appending to the end and has its own size. Check a function added after version 0.1 with the `GWP_IMGUI_HAS(ui, field)` macro — an analogue of `GWP_API_HAS`. All functions of the first version (up to `begin_disabled` / `end_disabled`) are always there when `imgui_tool_register` is. Added later: `set_clipboard_text` (2026-11-18) — `GWP_IMGUI_HAS(ui, set_clipboard_text)`.

## Registration: GwpImGuiToolDesc

```c
GwpImGuiToolDesc desc = {0};        /* zero it: unset fields and reserved are 0 */
desc.size = sizeof(desc);           /* the plugin's structure size: the engine reads its own version of the fields */
desc.id = "my_addon_tool";          /* the tool id */
desc.title = "st_my_addon_tool";    /* a translation string id or ready text */
desc.draw = &my_draw;               /* the window contents, required */
desc.user = &my_state;              /* comes back as the first argument of draw / on_open / on_close */
api->imgui_tool_register(self, &desc);
```

| Field | Meaning |
|---|---|
| `size` | the plugin's `sizeof(GwpImGuiToolDesc)`; less than the version 0.1 structure — refusal |
| `flags` | `GWP_IMGUI_TOOL_DEV_ONLY` — the item is visible only with `-uidbg` / `-dbg` / `-addon_debug`; `GWP_IMGUI_TOOL_HIDE_IN_LIGHT` — do not draw in `light` mode; `GWP_IMGUI_TOOL_NO_SAVE_OPEN` — do not remember "open" in `imgui.ini` |
| `id` | `a-z 0-9 _ . -`, 2–63 bytes, starts with `<addon id>_` (like a plugin's console variables); unique among all Lua and plugin tools |
| `title` | the window title and menu item: a string id or text, up to 127 bytes; `NULL` — `id` |
| `menu` | a submenu in "Addons", levels separated by `/` (`"Мой аддон/Отладка"`), up to 3 levels and 127 bytes; each level is a string id or text; `NULL` — the addon id |
| `tooltip` | the menu item tooltip: a string id or text, up to 511 bytes; `NULL` — none |
| `draw` | `void draw(void* user, const GwpImGuiApi* ui, const GwpImGuiFrame* frame)`, required |
| `on_open` | the window opened (menu, `imgui_tool_set_open`, a flag from `imgui.ini`): before the first `draw`; `NULL` — none |
| `on_close` | the window closed (the cross, menu, `imgui_tool_set_open(0)`, `imgui_tool_unregister`); `NULL` — none |
| `user` | the plugin's pointer for the callbacks |
| `window_flags` | `GWP_IMGUI_WINDOW_*`: `AUTO_RESIZE`, `NO_RESIZE`, `NO_COLLAPSE`, `NO_SCROLLBAR`, `HORIZONTAL_SCROLLBAR`, `MENU_BAR` (the window menu bar for `begin_menu_bar`) |
| `order` | the order inside the submenu: lower is higher, on a tie — by title |
| `size_w`, `size_h` | the size on first open (after that — as the player left it, `imgui.ini`); `0` — auto |
| `pos_x`, `pos_y` | the position on first open; `(0, 0)` — ImGui decides |
| `min_w`, `min_h` | the smallest size; `0` — none |
| `reserved[2]` | `0` |

- Strings are copied: after the call returns, you can free the buffers.
- `title`, `menu` and `tooltip` are translated when shown and again after a language change (`g_language`). The ImGui font covers Latin and Cyrillic; characters of other scripts are shown as `?`.
- Registration works in the main menu too, before the game. The usual place is `gwp_plugin_init` (the class's `on_init`).
- Up to 32 tools per addon (the Lua part and the plugin together) and 256 in total.

## Lifecycle

- **When `draw` is called.** Every frame while the window is open and the editor is not hidden: in `full` mode (input goes to the windows, the game gets no input but runs without a pause) and `light` mode (the windows are transparent, no input; the frame flag `GWP_IMGUI_FRAME_LIGHT`). In `hidden` mode tools are not called and cost nothing. The thread is the main one, the game logic thread; the moment is the editor's ImGui frame, between `NewFrame` and `EndFrame`.
- **The engine makes the window.** The engine handles the window's `Begin` / `End`, its title, cross, position and size; `draw` draws only the contents.
- **Where the menu is visible.** The "Addons" menu is available to all players in the editor's `full` mode (F10), without `-uidbg`, if there is at least one visible tool. The console variable `addon_imgui_tools 0` (saved in `user.ltx`) hides the menu and the windows of all addons.
- **`imgui.ini`.** ImGui stores the window geometry by the window name `<title>###gw.<addon id>.<id>`: a language or title change does not lose it. The engine stores "open": `[GWAddonTool][<addon id>/<id>] Open=1`. Lines of tools that are not present now (the addon is off) are not lost.
- **Plugin stop** (unload, crash, `plugin_reload`, `addon_reload`): the engine removes all the plugin's tools itself, and `on_close` is **not** called — plugin code must not be called after `on_unload` and after a crash. The "open" flag stays: the new instance after `plugin_reload` or an automatic restart registers the tool again, and the window is open again. The exception is a tool in whose `draw` or `on_open` the plugin crashed: its "open" flag is reset (in `imgui.ini` too), otherwise the window would open by itself and crash the plugin again. A Lua tool window with an error in `draw` is closed the same way.
- **Registering and removing from `draw`** and other tool callbacks is allowed: a new tool is drawn from the next frame, a removed one is freed after the frame.
- **Other people's tools.** `imgui_tool_set_open` and `imgui_tool_is_open` work with any tool (for example, a hotkey opens another addon's window); opening clears the tool's error mark. You can remove only your own — `imgui_tool_unregister` on someone else's tool or a tool from the Lua part gives `GWP_ERROR_ACCESS_DENIED`.
- **The time** of each `draw` call is visible in `addon_perf_report` (the console `addon_perf 1`) as the line `imgui:<id>` under the plugin's addon.

### GwpImGuiFrame

The second argument of `draw`. The engine fills it in; read a field added later only if `frame->size` covers it.

| Field | Meaning |
|---|---|
| `size` | the engine's `sizeof(GwpImGuiFrame)` |
| `flags` | `GWP_IMGUI_FRAME_LIGHT` — `light` mode, no input; `GWP_IMGUI_FRAME_FIRST` — the first `draw` after the window opened; `GWP_IMGUI_FRAME_IN_GAME` — a level is loaded and there is an actor (otherwise the main menu or loading) |
| `dt` | real-time seconds since the previous frame |
| `reserved` | `0` |
| `id` | the tool id |

## The GwpImGuiApi widget table

### Rules

1. **Only inside `draw`.** The `ui` pointer is valid until `draw` returns. A call outside `draw` (from an event handler, a timer, a console command, your own thread) does nothing and returns `0`; the log gets one warning per plugin: `~ [plugin:<addon id>] GwpImGuiApi::<function> called outside draw of an ImGui tool ...` (the table has no `self`: the engine identifies the plugin by the call address; a call not from the plugin library or from a foreign thread gives the line `~ [plugin api] ... by the module '<file>'`, one per module). Your window cannot draw from event handlers: collect data in events, show it in `draw`.
2. **Text is printed as is.** `text`, `text_wrapped`, `label_text`, `bullet_text`, `set_tooltip` and the rest do not parse a printf format: the string `"%s%n"` is safe and is shown literally. The plugin does the formatting (`snprintf`, `std::format`, `gwp::Ui::text_fmt`). Strings are UTF-8 with a terminating zero; `text_n(text, length)` takes a length and does not need the zero.
3. **The format of numeric widgets** (`fmt` of `slider_*`, `drag_*`, `input_float*`): exactly one conversion of the widget's type — `%d %i %u %x %X` for integers, `%f %F %e %E %g %G` for fractions; flags (up to 5), width and precision (up to 2 digits each) are allowed, plus any number of `%%`; up to 64 bytes. `NULL` — the default ImGui format. Any other format (`%s`, `%n`, two conversions) is replaced with the default, with one warning per tool in the log.
4. **A label is also the widget id.** `"Text##id"` shows `Text`, and the id is computed from the whole label; `"##id"` is a widget without text. Two buttons with the same label in one window are one id: tell them apart with `##` or `push_id_*`.
5. **`Begin*` / `End*` pairs.**
   - The end is needed **always**: `begin_child` / `end_child` (even if `begin_child` returned 0), `begin_group`, `push_id_*` / `pop_id`, `push_style_color` / `pop_style_color`, `push_style_var_*` / `pop_style_var`, `push_item_width`, `push_text_wrap_pos`, `begin_disabled`, `indent` / `unindent`.
   - The end is needed **only after a non-zero** `begin_*`: `begin_table`, `begin_combo`, `begin_list_box`, `begin_menu`, `begin_menu_bar`, `begin_popup*`, `begin_tooltip`, `begin_item_tooltip`, `begin_tab_bar`, `begin_tab_item`, `tree_node*`.
   - An `end_*` without a matching `begin_*` or in the wrong order does nothing, with one warning per tool in the log (`GwpImGuiApi::end_table: EndTable without BeginTable ...`). Whatever `draw` left open, the engine closes itself in reverse order (`~ [addon:<id>] ImGui tool '<id>': BeginChild without EndChild (1 pair(s) left open), closed by the engine (this warning is shown once)`).
   - No more than `GWP_IMGUI_MAX_STACK_DEPTH` (64) open pairs: a `begin_*` beyond that does nothing and returns 0.
6. **Where to call.** `table_*` — only directly inside a table (without a `begin_child` in between), `table_setup_column` and `table_setup_scroll_freeze` — before the first row, `begin_tab_item` — directly inside `begin_tab_bar`. A call in the wrong place does nothing, with one warning.
7. **Flags** are the `GWP_IMGUI_*` constants of this header (GW values, not ImGui's: the engine translates them). Unknown bits are dropped with one warning per tool (`GwpImGuiApi::<function>: unknown flag bits 0x... are ignored`). From groups where ImGui accepts a single variant, the engine keeps the lowest bit (the first constant of the group in header order) and silently clears the rest: `GWP_IMGUI_TABLE_SIZING_*`, `GWP_IMGUI_TABLE_COLUMN_WIDTH_STRETCH` / `_WIDTH_FIXED`, `GWP_IMGUI_TABLE_COLUMN_INDENT_ENABLE` / `_INDENT_DISABLE`, `GWP_IMGUI_COMBO_HEIGHT_*`, `GWP_IMGUI_COLOR_DISPLAY_*`, `GWP_IMGUI_COLOR_UINT8` / `_FLOAT`, `GWP_IMGUI_COND_*`. Also silently cleared: `GWP_IMGUI_COMBO_NO_ARROW_BUTTON` and `GWP_IMGUI_COMBO_WIDTH_FIT_PREVIEW` next to `GWP_IMGUI_COMBO_NO_PREVIEW`, `GWP_IMGUI_SLIDER_WRAP_AROUND` on `slider_*` (it is for `drag_*` only), `GWP_IMGUI_INPUT_PASSWORD` on `input_text_multiline`, and `GWP_IMGUI_HOVERED_*` flags that do not fit the function (see the value table below).
8. **Booleans are `int`**: `0` — no, anything else — yes. The return is `0` or `1`: what the ImGui function returns (`1` — pressed, changed, open).
9. **Values** are passed by pointer (`int* v`, `float* v`) and changed in place; `NULL` where a value is required — the call does nothing, with one warning.
10. **Colors** are `uint32_t 0xAARRGGBB` (like `draw_*` of the `level` group); color editors take `float[3]` / `float[4]` from 0 to 1.
11. **Limits.** The `input_text` / `input_text_with_hint` buffer — up to `GWP_IMGUI_MAX_INPUT_TEXT` (16 KiB), `input_text_multiline` — up to `GWP_IMGUI_MAX_INPUT_TEXT_MULTILINE` (64 KiB): a larger `cap` is used up to the limit. A buffer without a zero in `cap` bytes gets a zero at `cap - 1`. While an input field is active, the engine does not let `cap` grow above the value at activation (ImGui keeps a copy of the text of that size); a field activated with `READ_ONLY` stays read-only until it loses focus. `combo` / `list_box` arrays — up to 1024 strings (none `NULL`), graphs — up to 4096 values; the excess is cut off with one warning.

### Functions

Names and arguments follow C++ ImGui in snake_case style (`ImGui::SliderFloat` → `slider_float`). The Lua `ui` table has the same set with ImGui names (`ui.SliderFloat`).

| Group | Functions |
|---|---|
| Layout | `same_line(offset_from_start_x, spacing)` (`spacing < 0` — by style), `new_line`, `spacing`, `separator`, `separator_text(label)`, `dummy(w, h)`, `indent(w)` / `unindent()`, `begin_group` / `end_group`, `begin_child(str_id, w, h, child_flags, window_flags)` / `end_child`, `set_next_item_width(w)`, `push_item_width(w)` / `pop_item_width`, `align_text_to_frame_padding`, `get_content_region_avail(&w, &h)`, `get_window_size(&w, &h)`, `get_cursor_pos(&x, &y)` / `set_cursor_pos(x, y)` (the window grows only from widgets: to move the cursor past the contents, put a `dummy`), `calc_text_size(text, wrap_width, &w, &h)`, `get_text_line_height()`, `get_frame_height()` |
| Text | `text(text)`, `text_n(text, length)`, `text_colored(argb, text)`, `text_disabled`, `text_wrapped`, `label_text(label, text)`, `bullet_text`, `bullet`, `push_text_wrap_pos(x)` / `pop_text_wrap_pos` |
| Buttons | `button(label, w, h)`, `small_button`, `invisible_button(str_id, w, h)` (size greater than 0), `arrow_button(str_id, GWP_IMGUI_DIR_*)`, `checkbox(label, int* v)`, `checkbox_flags(label, uint32_t* flags, flags_value)`, `radio_button(label, active)`, `progress_bar(fraction, w, h, overlay)` |
| Numbers | `slider_float`, `slider_float_n` (2–4 components), `slider_int`, `slider_int_n`, `slider_angle` (radians, limits in degrees), `drag_float`, `drag_float_n`, `drag_int`, `drag_int_n` (`v_min == v_max` — no limits), `input_float`, `input_float_n`, `input_int`; the `GWP_IMGUI_SLIDER_*` flags (`WRAP_AROUND` — `drag_*` only), for `input_*` — `GWP_IMGUI_INPUT_*` (`ENTER_RETURNS_TRUE` on `input_float*` / `input_int` is dropped with a warning: the end of input is `is_item_deactivated_after_edit`) |
| Text input | `input_text(label, buf, cap, flags)`, `input_text_with_hint(label, hint, buf, cap, flags)`, `input_text_multiline(label, buf, cap, w, h, flags)`; the `GWP_IMGUI_INPUT_*` flags (`ENTER_RETURNS_TRUE` — `1` only on Enter) |
| Selection | `combo(label, int* current, items, count, popup_max_height_in_items)`, `begin_combo(label, preview, GWP_IMGUI_COMBO_*)` / `end_combo`, `selectable(label, selected, GWP_IMGUI_SELECTABLE_*, w, h)`, `list_box(label, int* current, items, count, height_in_items)`, `begin_list_box(label, w, h)` / `end_list_box` |
| Color | `color_edit3(label, float rgb[3], flags)`, `color_edit4(label, float rgba[4], flags)`, `color_button(desc_id, argb, flags, w, h)`; the `GWP_IMGUI_COLOR_*` flags |
| Trees | `tree_node(label)`, `tree_node_ex(label, GWP_IMGUI_TREE_*)`, `tree_pop`, `collapsing_header(label, flags)` (without `tree_pop`), `set_next_item_open(is_open, GWP_IMGUI_COND_*)` |
| Tabs | `begin_tab_bar(str_id, GWP_IMGUI_TAB_BAR_*)` / `end_tab_bar`, `begin_tab_item(label, int* p_open, GWP_IMGUI_TAB_ITEM_*)` / `end_tab_item` (`p_open` not `NULL` — the tab has a cross) |
| Tables | `begin_table(str_id, columns, GWP_IMGUI_TABLE_*, outer_w, outer_h)` (1–511 columns) / `end_table`, `table_next_row(GWP_IMGUI_TABLE_ROW_*, min_row_height)`, `table_next_column()`, `table_set_column_index(n)`, `table_setup_column(label, GWP_IMGUI_TABLE_COLUMN_*, init_width_or_weight)`, `table_setup_scroll_freeze(cols, rows)`, `table_headers_row()` |
| Graphs | `plot_lines(label, values, count, values_offset, overlay, scale_min, scale_max, w, h)`, `plot_histogram(...)`; `GWP_IMGUI_AUTO_SCALE` — scale by the values |
| Tooltips | `set_tooltip(text)`, `set_item_tooltip(text)` (on hover over the last widget), `begin_tooltip` / `begin_item_tooltip` / `end_tooltip` |
| Popups | `open_popup(str_id, flags)`, `begin_popup(str_id, window_flags)`, `begin_popup_modal(name, int* p_open, window_flags)`, `begin_popup_context_item(str_id, flags)` (the right button by default, `GWP_IMGUI_POPUP_MOUSE_LEFT` / `_MIDDLE` — another one; `str_id = NULL` — the id of the last widget, text has none), `end_popup`, `close_current_popup`, `is_popup_open(str_id, flags)` (`GWP_IMGUI_POPUP_ANY_POPUP_LEVEL` — the popup `str_id` at any level of the popup stack) |
| Window menu | `begin_menu_bar` / `end_menu_bar` (needs `GWP_IMGUI_WINDOW_MENU_BAR`), `begin_menu(label, enabled)` / `end_menu`, `menu_item(label, shortcut, int* p_selected, enabled)` |
| State | `is_item_hovered(GWP_IMGUI_HOVERED_*)`, `is_item_active`, `is_item_clicked(GWP_IMGUI_MOUSE_*)`, `is_item_edited`, `is_item_deactivated_after_edit`, `is_window_focused(GWP_IMGUI_FOCUSED_*)`, `is_window_hovered(GWP_IMGUI_HOVERED_*)`, `set_keyboard_focus_here(offset)`, `set_item_default_focus` |
| ID and style | `push_id_str(str)` / `push_id_int(n)` / `pop_id`, `push_style_color(GWP_IMGUI_COL_*, argb)` / `pop_style_color`, `push_style_var_float(GWP_IMGUI_STYLE_*, v)` / `push_style_var_vec2(GWP_IMGUI_STYLE_*, x, y)` / `pop_style_var`, `begin_disabled(disabled)` / `end_disabled` |
| Clipboard (added later, `GWP_IMGUI_HAS(ui, set_clipboard_text)`) | `set_clipboard_text(text)` — UTF-8 text to the OS clipboard, up to 64 KiB (longer is cut at a character boundary, one warning per tool); `NULL` — the call is skipped with a warning. **Write only**: there is no function to read the clipboard and there will not be (privacy: the clipboard may contain what the player copied in another program). In `gwp::Ui` — `bool set_clipboard_text(std::string_view)`: `false` — the engine has no such function, nothing was copied |

Not bound (and will not be in this version): the window's `Begin` / `End` (the engine does it), images and textures (`Image`), custom primitives (`DrawList`), docking and viewports, fonts, global style, reading the clipboard (writing — `set_clipboard_text`), opening URLs, reading and writing `imgui.ini`, ImGui windows outside the "Addons" menu.

### Constants

The constant values are in the "[Full API list](../all/#macros-and-constants)" and in `gwp_api.h` (the "ImGui tools of addons" section). What belongs to what is in the table below ("Flag values") and in the limits table.

#### Flag values

The numbers are in the "[Full API list](../all/#macros-and-constants)"; flags combine with `|`, `0` means nothing.

| Where | Constants | Notes |
|---|---|---|
| `GwpImGuiFrame::flags` | `GWP_IMGUI_FRAME_LIGHT`, `GWP_IMGUI_FRAME_FIRST`, `GWP_IMGUI_FRAME_IN_GAME` | see "[GwpImGuiFrame](#gwpimguiframe)" |
| `GwpImGuiToolDesc::flags` | `GWP_IMGUI_TOOL_DEV_ONLY`, `GWP_IMGUI_TOOL_HIDE_IN_LIGHT`, `GWP_IMGUI_TOOL_NO_SAVE_OPEN` | see "[Registration](#registration-gwpimguitooldesc)" |
| `imgui_tool_set_open` | `GWP_IMGUI_SHOW_EDITOR` | on open, the editor switches to `full` mode from the next frame, and the window is visible |
| the tool window, `begin_child`, `begin_popup`, `begin_popup_modal` | `GWP_IMGUI_WINDOW_AUTO_RESIZE` (size by contents), `GWP_IMGUI_WINDOW_NO_RESIZE`, `GWP_IMGUI_WINDOW_NO_COLLAPSE`, `GWP_IMGUI_WINDOW_NO_SCROLLBAR` (the wheel still scrolls), `GWP_IMGUI_WINDOW_HORIZONTAL_SCROLLBAR`, `GWP_IMGUI_WINDOW_MENU_BAR` | |
| `begin_child`, the `child_flags` argument | `GWP_IMGUI_CHILD_BORDERS` (a border and window padding), `GWP_IMGUI_CHILD_ALWAYS_USE_WINDOW_PADDING` (padding without a border), `GWP_IMGUI_CHILD_RESIZE_X` / `_RESIZE_Y` (the player drags the right / bottom edge), `GWP_IMGUI_CHILD_AUTO_RESIZE_X` / `_AUTO_RESIZE_Y` (width / height by contents), `GWP_IMGUI_CHILD_FRAME_STYLE` (looks like a widget frame) | |
| `begin_table` | `GWP_IMGUI_TABLE_RESIZABLE`, `_REORDERABLE`, `_HIDEABLE`, `_CONTEXT_MENU_IN_BODY`, `_ROW_BG`, `_BORDERS_INNER_H`, `_BORDERS_OUTER_H`, `_BORDERS_INNER_V`, `_BORDERS_OUTER_V`, `_NO_BORDERS_IN_BODY`, `_SIZING_FIXED_FIT`, `_SIZING_FIXED_SAME`, `_SIZING_STRETCH_PROP`, `_SIZING_STRETCH_SAME`, `_NO_HOST_EXTEND_X`, `_NO_HOST_EXTEND_Y`, `_NO_KEEP_COLUMNS_VISIBLE`, `_PRECISE_WIDTHS`, `_NO_CLIP`, `_PAD_OUTER_X`, `_NO_PAD_OUTER_X`, `_NO_PAD_INNER_X`, `_SCROLL_X`, `_SCROLL_Y`, `_HIGHLIGHT_HOVERED_COLUMN` | shortcuts: `GWP_IMGUI_TABLE_BORDERS_H` / `_V` / `_INNER` / `_OUTER` / `GWP_IMGUI_TABLE_BORDERS` (all borders). `SIZING_*` — only one; `SCROLL_X` / `SCROLL_Y` need a table size (`outer_w`, `outer_h` of `begin_table`) |
| `table_setup_column` | `GWP_IMGUI_TABLE_COLUMN_DEFAULT_HIDE`, `_WIDTH_STRETCH`, `_WIDTH_FIXED`, `_NO_RESIZE`, `_NO_REORDER`, `_NO_HIDE`, `_NO_CLIP`, `_NO_HEADER_LABEL`, `_NO_HEADER_WIDTH`, `_INDENT_ENABLE`, `_INDENT_DISABLE` | one of `WIDTH_*` and one of `INDENT_*`. `init_width_or_weight > 0` works only together with `GWP_IMGUI_TABLE_SIZING_*` or `WIDTH_*` |
| `table_next_row` | `GWP_IMGUI_TABLE_ROW_HEADERS` | the row looks like a header |
| `tree_node_ex`, `collapsing_header` | `GWP_IMGUI_TREE_SELECTED`, `_FRAMED`, `_ALLOW_OVERLAP`, `_DEFAULT_OPEN`, `_OPEN_ON_DOUBLE_CLICK`, `_OPEN_ON_ARROW`, `_LEAF`, `_BULLET`, `_FRAME_PADDING`, `_SPAN_AVAIL_WIDTH`, `_SPAN_FULL_WIDTH`, `_SPAN_ALL_COLUMNS` | |
| `input_text*`, `input_float*`, `input_int` | `GWP_IMGUI_INPUT_CHARS_DECIMAL`, `_CHARS_HEXADECIMAL`, `_CHARS_SCIENTIFIC`, `_CHARS_UPPERCASE`, `_CHARS_NO_BLANK`, `_ALLOW_TAB_INPUT`, `_ENTER_RETURNS_TRUE`, `_ESCAPE_CLEARS_ALL`, `_CTRL_ENTER_FOR_NEW_LINE`, `_READ_ONLY`, `_PASSWORD`, `_AUTO_SELECT_ALL`, `_NO_UNDO_REDO` | `PASSWORD` — not for `input_text_multiline`; `ENTER_RETURNS_TRUE` — `input_text*` only |
| `slider_*`, `drag_*` | `GWP_IMGUI_SLIDER_LOGARITHMIC`, `_NO_ROUND_TO_FORMAT`, `_NO_INPUT` (no text input by Ctrl+click), `_ALWAYS_CLAMP` (text input is clamped to min..max too), `_WRAP_AROUND` (`drag_*` only: past max — back to min) | |
| `color_edit3`, `color_edit4`, `color_button` | `GWP_IMGUI_COLOR_NO_ALPHA`, `_NO_PICKER`, `_NO_OPTIONS`, `_NO_SMALL_PREVIEW`, `_NO_INPUTS`, `_NO_TOOLTIP`, `_NO_LABEL`, `_NO_DRAG_DROP`, `_NO_BORDER`, `_ALPHA_BAR`, `_DISPLAY_RGB`, `_DISPLAY_HSV`, `_DISPLAY_HEX`, `_UINT8`, `_FLOAT` | one `DISPLAY_*`, one of `UINT8` / `FLOAT` |
| `selectable` | `GWP_IMGUI_SELECTABLE_NO_AUTO_CLOSE_POPUPS`, `_SPAN_ALL_COLUMNS`, `_ALLOW_DOUBLE_CLICK`, `_DISABLED`, `_ALLOW_OVERLAP`, `_HIGHLIGHT` | |
| `begin_combo` | `GWP_IMGUI_COMBO_POPUP_ALIGN_LEFT`, `_HEIGHT_SMALL`, `_HEIGHT_REGULAR`, `_HEIGHT_LARGE`, `_HEIGHT_LARGEST`, `_NO_ARROW_BUTTON`, `_NO_PREVIEW`, `_WIDTH_FIT_PREVIEW` | one `HEIGHT_*`; `NO_PREVIEW` — without `NO_ARROW_BUTTON` and `WIDTH_FIT_PREVIEW` |
| `begin_tab_bar` | `GWP_IMGUI_TAB_BAR_REORDERABLE`, `_AUTO_SELECT_NEW_TABS`, `_TAB_LIST_POPUP_BUTTON`, `_NO_CLOSE_WITH_MIDDLE_MOUSE_BUTTON`, `_NO_TAB_LIST_SCROLLING_BUTTONS`, `_NO_TOOLTIP` | |
| `begin_tab_item` | `GWP_IMGUI_TAB_ITEM_UNSAVED_DOCUMENT`, `_SET_SELECTED`, `_NO_CLOSE_WITH_MIDDLE_MOUSE_BUTTON`, `_NO_TOOLTIP`, `_NO_REORDER` | |
| `set_next_item_open`, the `cond` argument | `GWP_IMGUI_COND_ALWAYS`, `GWP_IMGUI_COND_ONCE` (once per game run), `GWP_IMGUI_COND_FIRST_USE_EVER` (when nothing is saved for the node), `GWP_IMGUI_COND_APPEARING` (when the node appeared after being hidden) | one condition; `0` — always |
| `arrow_button`, the `dir` argument | `GWP_IMGUI_DIR_LEFT` (0), `GWP_IMGUI_DIR_RIGHT` (1), `GWP_IMGUI_DIR_UP` (2), `GWP_IMGUI_DIR_DOWN` (3) | a value, not flags |
| `is_item_clicked`, the `mouse_button` argument | `GWP_IMGUI_MOUSE_LEFT` (0), `GWP_IMGUI_MOUSE_RIGHT` (1), `GWP_IMGUI_MOUSE_MIDDLE` (2) | a value, not flags |
| `is_item_hovered`, `is_window_hovered` | window only: `GWP_IMGUI_HOVERED_CHILD_WINDOWS`, `_ROOT_WINDOW`, `_ANY_WINDOW`; widget and window: `_ALLOW_WHEN_BLOCKED_BY_POPUP`, `_ALLOW_WHEN_BLOCKED_BY_ACTIVE_ITEM`, `_FOR_TOOLTIP` (tooltip delay), `_STATIONARY`; widget only: `_ALLOW_WHEN_OVERLAPPED`, `_ALLOW_WHEN_DISABLED`, `_DELAY_SHORT`, `_DELAY_NORMAL` | flags of the other function are silently cleared |
| `is_window_focused` | `GWP_IMGUI_FOCUSED_CHILD_WINDOWS`, `_ROOT_WINDOW`, `_ANY_WINDOW` | |
| `open_popup`, `begin_popup_context_item`, `is_popup_open` | `GWP_IMGUI_POPUP_MOUSE_LEFT`, `_MOUSE_MIDDLE` (the mouse button of `begin_popup_context_item`; without them — the right one), `_NO_REOPEN`, `_NO_OPEN_OVER_EXISTING_POPUP`, `_ANY_POPUP_ID` (`is_popup_open`: any popup, `str_id` can be `NULL`), `_ANY_POPUP_LEVEL` (`is_popup_open`: at any level of the popup stack) | |
| `push_style_color`, the `idx` argument | `GWP_IMGUI_COL_TEXT` (0), `_TEXT_DISABLED`, `_WINDOW_BG`, `_CHILD_BG`, `_POPUP_BG`, `_BORDER`, `_FRAME_BG`, `_FRAME_BG_HOVERED`, `_FRAME_BG_ACTIVE`, `_CHECK_MARK`, `_SLIDER_GRAB`, `_SLIDER_GRAB_ACTIVE`, `_BUTTON`, `_BUTTON_HOVERED`, `_BUTTON_ACTIVE`, `_HEADER`, `_HEADER_HOVERED`, `_HEADER_ACTIVE`, `_SEPARATOR`, `_TAB`, `_TAB_HOVERED`, `_TAB_SELECTED`, `_PLOT_LINES`, `_PLOT_LINES_HOVERED`, `_PLOT_HISTOGRAM`, `_PLOT_HISTOGRAM_HOVERED`, `_TABLE_HEADER_BG`, `_TABLE_BORDER_STRONG`, `_TABLE_BORDER_LIGHT`, `_TABLE_ROW_BG`, `_TABLE_ROW_BG_ALT`, `_TEXT_SELECTED_BG` (31) | indexes in a row from 0; `GWP_IMGUI_COL_COUNT` (32) is their number |
| `push_style_var_float` / `push_style_var_vec2`, the `idx` argument | a number (`_float`): `GWP_IMGUI_STYLE_ALPHA`, `_DISABLED_ALPHA`, `_FRAME_ROUNDING`, `_FRAME_BORDER_SIZE`, `_INDENT_SPACING`, `_GRAB_MIN_SIZE`, `_GRAB_ROUNDING`, `_CHILD_ROUNDING`, `_CHILD_BORDER_SIZE`; a pair (`_vec2`): `_WINDOW_PADDING`, `_FRAME_PADDING`, `_ITEM_SPACING`, `_ITEM_INNER_SPACING`, `_CELL_PADDING`, `_BUTTON_TEXT_ALIGN` (0..1), `_SELECTABLE_TEXT_ALIGN` (0..1) | indexes 0..15, `GWP_IMGUI_STYLE_COUNT` (16) is their number. An index of the wrong function — the call does nothing, with one warning |
| `plot_lines`, `plot_histogram` | `GWP_IMGUI_AUTO_SCALE` | `scale_min` / `scale_max` by the graph values |

The `GWP_IMGUI_MAX_*` limits:

| Constant | Value | What it limits |
|---|---|---|
| `GWP_IMGUI_MAX_STACK_DEPTH` | 64 | open `Begin*` / `End*` pairs per `draw` |
| `GWP_IMGUI_MAX_INPUT_TEXT` | 16384 | bytes of the `input_text`, `input_text_with_hint` buffer |
| `GWP_IMGUI_MAX_INPUT_TEXT_MULTILINE` | 65536 | bytes of the `input_text_multiline` buffer |
| `GWP_IMGUI_MAX_LIST_ITEMS` | 1024 | strings of `combo`, `list_box` |
| `GWP_IMGUI_MAX_PLOT_VALUES` | 4096 | values of `plot_lines`, `plot_histogram` |
| `GWP_IMGUI_MAX_FORMAT` | 64 | bytes of the `fmt` format of `slider_*` / `drag_*` / `input_float*` |
| `GWP_IMGUI_MAX_ID` | 63 | bytes of `GwpImGuiToolDesc::id` |
| `GWP_IMGUI_MAX_TITLE` | 127 | bytes of `title` |
| `GWP_IMGUI_MAX_MENU` | 127 | bytes of `menu` |
| `GWP_IMGUI_MAX_MENU_DEPTH` | 3 | submenu levels in `menu` |
| `GWP_IMGUI_MAX_TOOLTIP` | 511 | bytes of `tooltip` |
| `GWP_IMGUI_MAX_TOOLS_PER_ADDON` | 32 | tools of one addon (the Lua part and the plugin together) |
| `GWP_IMGUI_MAX_TOOLS` | 256 | tools of all addons |

## C++: gwp::ImGuiTool and gwp::Ui

- **`gwp::ImGuiTool`** is the window: override `draw(gwp::Ui& ui, const GwpImGuiFrame& frame)`, and optionally `on_open()` and `on_close()`. The object must live as long as the tool is registered: usually it is a member of the plugin class.
- **`gwp::Plugin::imgui_tool_register(tool, options)`** is the registration; `gwp::ImGuiToolOptions` repeats the fields of `GwpImGuiToolDesc` (empty strings are `NULL`, `size` / `pos` / `min_size` are `gwp::UiVec2`). The codes are the engine's codes; without the group in the engine — `GWP_ERROR_NOT_SUPPORTED`.
- **Exceptions** from `draw`, `on_open` and `on_close` are caught by `gwp::Plugin`: the line `! [plugin:<id>] ImGui tool '<id>' draw failed: <what> (the window is closed)`, the window closes, and the plugin keeps working. Scopes on the exception's path are closed by destructors, so pairs stay balanced.
- **`gwp::Ui`** is a thin wrapper over `GwpImGuiApi`: strings are `std::string_view` (copied with a zero into a stack buffer, up to 255 bytes without allocating memory), values are references, booleans are `bool`. The raw table is `ui.raw()`.
  - `text_fmt("Попаданий: {}", n)` formats through `std::format_to_n` into a 1024-byte stack buffer and prints as is; the format is checked at compile time.
  - `input_text(label, std::string& value, max_bytes)` is input into a `std::string` (and a variant with a plugin-owned `char*` buffer, `cap`). A `max_bytes` greater than the engine limit (`GWP_IMGUI_MAX_INPUT_TEXT - 1`, for multiline — `GWP_IMGUI_MAX_INPUT_TEXT_MULTILINE - 1`) is reduced to it. A value longer than `max_bytes` is shown truncated at a UTF-8 character boundary, but stays whole in `value` until the player edits it.
  - `combo(label, int& current, items)` and `list_box(...)` take a `std::span<const char* const>` — an array or `std::array` of string pointers.
  - `table_headers({"N", "Урон"})` is `table_setup_column` for each label and `table_headers_row` in one call.
  - Layout getters return `gwp::UiVec2` (`x`, `y`) instead of two pointers: `content_region_avail()`, `window_size()`, `cursor_pos()`, `calc_text_size(text, wrap_width = 0)`; as a number — `text_line_height()`, `frame_height()`.
  - The argument order is different in places from the C table: `progress_bar(fraction, overlay = "", w = 0, h = 0)` (an empty `overlay` — percent), `plot_lines` / `plot_histogram(label, values, scale_min = GWP_IMGUI_AUTO_SCALE, scale_max = GWP_IMGUI_AUTO_SCALE, w = 0, h = 0, overlay = "", values_offset = 0)`.
  - `radio_button(label, int& value, int button_value)` is a variant for a group of radio buttons: on a press it writes `button_value` into `value` itself.
  - The "open" flag of `tab_item(label, bool* open = nullptr, flags)` and `popup_modal(name, bool* open = nullptr, window_flags)`, and the "selected" flag of `menu_item(label, shortcut = "", bool* selected = nullptr, enabled = true)` are `bool*`; `nullptr` — no cross / no check mark.
  - `set_clipboard_text(text)` returns `false` if the engine does not have this function (an older table, nothing was copied).
- **`gwp::UiScope`** is the RAII end of a pair. The scope methods: `child`, `group`, `indent`, `item_width`, `text_wrap_pos`, `table`, `tree`, `combo(label, preview)`, `list_box(label, w, h)`, `tab_bar`, `tab_item`, `tooltip`, `item_tooltip`, `popup`, `popup_modal`, `popup_context_item`, `menu_bar`, `menu`, `id`, `style_color`, `style_var`, `disabled`. A scope converts to `bool` (`explicit operator bool`: whether to draw the contents); the destructor calls `End*` only when the pair needs it (`table` — after `true`, `child` — always). An early `return` and an exception do not break the pair. To end earlier — `scope.end()` (the destructor then does nothing). A scope is move-only, it cannot be copied (one `End*` per `Begin*`); the methods are marked `[[nodiscard]]` — a scope not saved to a variable closes the pair immediately on the same line, and the compiler warns about it. An empty scope `gwp::UiScope()` is `false` and closes nothing; `UiScope(open, end)` is your own scope from the result of `begin_*` and an end function from `ui.raw()`.

The `gwp::Ui` methods and their defaults (all are main thread, only inside `draw`):

| Group | Methods |
|---|---|
| Layout | `same_line(offset_from_start_x = 0, spacing = -1)`, `new_line()`, `spacing()`, `separator()`, `separator_text(label)`, `dummy(w, h)`, `indent(w = 0)` (scope), `group()` (scope), `child(id, w = 0, h = 0, child_flags = 0, window_flags = 0)` (scope), `set_next_item_width(w)`, `item_width(w)` (scope), `align_text_to_frame_padding()`, `content_region_avail()`, `window_size()`, `cursor_pos()`, `set_cursor_pos(x, y)`, `calc_text_size(text, wrap_width = 0)`, `text_line_height()`, `frame_height()` |
| Text | `text(value)`, `text_fmt(fmt, args...)`, `text_colored(argb, value)`, `text_disabled(value)`, `text_wrapped(value)`, `label_text(label, value)`, `bullet_text(value)`, `bullet()`, `text_wrap_pos(wrap_local_pos_x = 0)` (scope) |
| Buttons | `button(label, w = 0, h = 0)`, `small_button(label)`, `invisible_button(id, w, h)`, `arrow_button(id, dir)`, `checkbox(label, bool& value)`, `checkbox_flags(label, uint32_t& flags, flags_value)`, `radio_button(label, bool active)`, `radio_button(label, int& value, button_value)`, `progress_bar(fraction, overlay = "", w = 0, h = 0)` |
| Numbers (`fmt = nullptr` — the ImGui format, `flags = 0`) | `slider_float(label, float& v, v_min, v_max, fmt, flags)`, `slider_float_n(label, std::span<float> v, v_min, v_max, fmt, flags)`, `slider_int(...)`, `slider_int_n(...)`, `slider_angle(label, float& v_rad, v_degrees_min = -360, v_degrees_max = 360, fmt, flags)`, `drag_float(label, float& v, v_speed = 1, v_min = 0, v_max = 0, fmt, flags)`, `drag_float_n(...)`, `drag_int(label, int& v, v_speed = 1, v_min = 0, v_max = 0, fmt, flags)`, `drag_int_n(...)`, `input_float(label, float& v, step = 0, step_fast = 0, fmt, flags)`, `input_float_n(label, std::span<float> v, fmt, flags)`, `input_int(label, int& v, step = 1, step_fast = 100, flags = 0)` |
| Text input | `input_text(label, char* buf, cap, flags = 0)`, `input_text(label, std::string& value, max_bytes = 255, flags = 0)`, `input_text_with_hint(label, hint, std::string& value, max_bytes = 255, flags = 0)`, `input_text_multiline(label, std::string& value, max_bytes = 4095, w = 0, h = 0, flags = 0)` |
| Selection | `combo(label, int& current, items, popup_max_height_in_items = -1)`, `combo(label, preview, flags = 0)` (scope), `selectable(label, selected = false, flags = 0, w = 0, h = 0)`, `list_box(label, int& current, items, height_in_items = -1)`, `list_box(label, w = 0, h = 0)` (scope) |
| Color | `color_edit3(label, float (&rgb)[3], flags = 0)`, `color_edit4(label, float (&rgba)[4], flags = 0)`, `color_button(id, argb, flags = 0, w = 0, h = 0)` |
| Trees and tabs | `tree(label, flags = 0)` (scope, `tree_node_ex`), `collapsing_header(label, flags = 0)`, `set_next_item_open(open, cond = 0)`, `tab_bar(id, flags = 0)` (scope), `tab_item(label, bool* open = nullptr, flags = 0)` (scope) |
| Tables | `table(id, columns, flags = 0, outer_w = 0, outer_h = 0)` (scope), `table_next_row(row_flags = 0, min_row_height = 0)`, `table_next_column()`, `table_set_column_index(column)`, `table_setup_column(label, flags = 0, init_width_or_weight = 0)`, `table_setup_scroll_freeze(cols, rows)`, `table_headers_row()`, `table_headers({...})` |
| Graphs | `plot_lines(...)`, `plot_histogram(...)` — the argument order is above |
| Tooltips and clipboard | `set_tooltip(value)`, `set_item_tooltip(value)`, `tooltip()` (scope), `item_tooltip()` (scope), `set_clipboard_text(value)` |
| Popups and menus | `open_popup(id, popup_flags = 0)`, `popup(id, window_flags = 0)` (scope), `popup_modal(name, bool* open = nullptr, window_flags = 0)` (scope), `popup_context_item(id = "", popup_flags = 0)` (scope; an empty `id` — the id of the last widget), `close_current_popup()`, `is_popup_open(id, popup_flags = 0)`, `menu_bar()` (scope), `menu(label, enabled = true)` (scope), `menu_item(label, shortcut = "", bool* selected = nullptr, enabled = true)` |
| State | `is_item_hovered(flags = 0)`, `is_item_active()`, `is_item_clicked(mouse_button = GWP_IMGUI_MOUSE_LEFT)`, `is_item_edited()`, `is_item_deactivated_after_edit()`, `is_window_focused(flags = 0)`, `is_window_hovered(flags = 0)`, `set_keyboard_focus_here(offset = 0)`, `set_item_default_focus()` |
| ID and style (scopes) | `id(std::string_view)`, `id(int)`, `style_color(idx, argb)`, `style_var(idx, value)`, `style_var(idx, x, y)`, `disabled(disabled = true)` |

An example of getters and scopes (C++, inside `draw`):

```cpp
void draw(gwp::Ui& ui, const GwpImGuiFrame& frame) override
{
    // Free space from the cursor to the window edge: UiVec2 {x, y} in pixels
    const gwp::UiVec2 avail = ui.content_region_avail();
    // A button across the whole window width and one widget row tall
    if (ui.button("Сбросить", avail.x, ui.frame_height()))
        m_count = 0;  // m_count - a field of the tool class

    // A style scope: red text only inside the braces, pop_style_color - in the destructor
    {
        auto red = ui.style_color(GWP_IMGUI_COL_TEXT, 0xFFFF4040u);  // 0xAARRGGBB
        ui.text_fmt("Счётчик: {}", m_count);
    }   // here the text color is normal again

    // A disabling scope: the buttons are gray and cannot be pressed while m_count == 0
    if (auto off = ui.disabled(m_count == 0))  // disabled is an "always" scope: always true
    {
        if (ui.button("-1"))
            --m_count;
    }
}
// In the window: a full-width "Сбросить" button, a red line "Счётчик: 0", a gray "-1" button.
// Nothing is written to the log: there are no errors.
```

## Errors and crashes

| What happened | What the engine does |
|---|---|
| the plugin crashed in `draw`, `on_open` or `on_close` (a write to `nullptr` and so on) | as with any plugin crash: a crash block with a stack, `! [plugin:<id>] plugin '<name>' crashed in the ImGui tool '<id>' and is stopped ...`; the plugin is stopped, all its tools are removed, the ImGui stack is restored, and other addons' windows are drawn in this same frame. The plugin comes back on the next game load or on `plugin_reload`; the window where it crashed (in `draw` or `on_open`) stays closed — the "open" flag is reset, while the plugin's other open windows open again |
| a C++ exception from a `gwp::ImGuiTool` method | `gwp::Plugin` writes an error and closes the window (`imgui_tool_set_open(0)`), the plugin keeps working |
| a pair left open, an `end_*` without a `begin_*`, a call in the wrong place, a bad argument, unknown flags, a bad format | the call is skipped or fixed, one `~` warning per tool and kind of error |
| a `GwpImGuiApi` call outside `draw` | does nothing, returns `0`, one warning per plugin |
| `imgui_tool_register` refusal | the line `! [plugin:<id>] imgui_tool_register('<id>'): <reason>` and a code (below) |

The `imgui_tool_register` codes: `GWP_ERROR_INVALID_ARGUMENT` — `desc` is `NULL`, `size` is less than the version 0.1 structure, `draw` is `NULL`, a bad id (characters, length, no `<addon id>_` prefix, or the name belongs to a longer id of another addon, as with console variables: `gw_npc_x` is the name of the addon `gw_npc`, not `gw`), a length over the limit, a negative / NaN / infinite size or position, `reserved` is not 0; `GWP_ERROR_NOT_SUPPORTED` — an unknown bit of `flags` or `window_flags`; `GWP_ERROR_INVALID_STATE` — the id is taken (by any addon), the tool limit, the plugin is stopped. `imgui_tool_unregister`: `GWP_ERROR_NOT_FOUND`, `GWP_ERROR_ACCESS_DENIED`. `imgui_tool_set_open`: `GWP_ERROR_NOT_FOUND` (there is no such tool or it is hidden: `DEV_ONLY` without the switches), `GWP_ERROR_NOT_SUPPORTED` (an unknown flag). All of them: `GWP_ERROR_NOT_MAIN_THREAD` outside the main thread, `GWP_ERROR_INVALID_ARGUMENT` — `self` or `id` is `NULL`; `imgui_tool_is_open` then returns `0`.

## Example: "Hits on the actor" (C++)

```cpp
// src/my_hits.cpp — the plugin of the addon my_hits (addon.ltx: [plugin] name = my_hits, api_min = 0.1.0)
#include <gwp/gwp.hpp>  // gwp::Plugin, gwp::ImGuiTool, gwp::Ui

#include <deque>
#include <vector>

// A tool is an ordinary class with draw(). The engine calls draw every frame while the window is open and the editor (F10)
// is not hidden: the main thread, inside the window (Begin/End are done by the engine), the ui object is valid only until return.
class HitsTool final : public gwp::ImGuiTool
{
public:
    std::deque<float> damage;  // the latest hits: written by the event handler, read by draw (both on the main thread)
    bool paused = false;       // window state lives in the object, not in draw: draw is called anew every frame

    void draw(gwp::Ui& ui, const GwpImGuiFrame& frame) override
    {
        // text_fmt formats by itself (std::format_to_n, the format is checked at compile time) and prints the string as is
        ui.text_fmt("Попаданий: {}", damage.size());
        // Light mode (a transparent overlay over the game): no input, buttons are useless - show only the numbers
        if (frame.flags & GWP_IMGUI_FRAME_LIGHT)
            return;

        ui.checkbox("Пауза записи", paused);  // bool& - the value changes in place, the return is "changed"
        if (ui.button("Очистить"))            // true - the button was pressed in this frame
            damage.clear();

        // An RAII scope: end_table is called in the destructor and only when begin_table returned true (the table is visible) -
        // the Begin/End balance holds by construction, even on an early return or an exception
        if (auto table = ui.table("hits", 2, GWP_IMGUI_TABLE_BORDERS | GWP_IMGUI_TABLE_ROW_BG))
        {
            ui.table_headers({"№", "Урон"});  // columns and the header row in one call
            int index = 0;
            for (float value : damage)
            {
                ui.table_next_row();
                ui.table_next_column(); ui.text_fmt("{}", ++index);
                ui.table_next_column(); ui.text_fmt("{:.3f}", value);
            }
        }
        // A graph: the array is passed by pointer and length (std::span), the engine takes no more than 4096 values.
        // Scale limits 0..1, width 0 - by the window, height 80 pixels
        std::vector<float> values(damage.begin(), damage.end());
        ui.plot_lines("##plot", values, 0.f, 1.f, 0.f, 80.f);  // "##plot" - an id without a visible label
    }

    // The window was closed (the cross, the menu): give the memory back. On plugin unload on_close is not called
    void on_close() override { damage.shrink_to_fit(); }
};

class HitsPlugin final : public gwp::Plugin
{
    HitsTool m_tool;  // lives as long as the plugin; the engine removes the tool itself on unload, crash, plugin_reload

    GwpResult on_init() override
    {
        // An API step without a version bump: api_min does not express it, check that the function is in the table
        if (!has_imgui_tools())  // the same as GWP_API_HAS(api(), imgui_tool_register)
        {
            log().info("this engine has no ImGui tools of addons: the window is off");
        }
        else
        {
            gwp::ImGuiToolOptions options;
            options.id = "my_hits_tool";        // starts with "<addon id>_", like console variable names
            options.title = "st_my_hits_tool";  // a string id or text; the engine translates it, also on a language change
            options.menu = "My hits";           // a submenu of the "Addons" menu
            options.size = {360.f, 300.f};      // the size on first open; after that - as the player left it
            // A registration error (a taken id, the limit) is no reason not to load: the plugin works without the window
            if (imgui_tool_register(m_tool, options) != GWP_OK)
                log().warn("the ImGui tool is not registered");
        }
        // The tool's data is collected by events, not in draw: draw only shows it.
        // You cannot draw from an event handler - there is no ImGui frame there
        subscribe("actor_on_hit_callback", [this](const gwp::EventView& e) {
            if (m_tool.paused)
                return;
            m_tool.damage.push_back(static_cast<float>(e.number(1)));  // argument 1 is the damage (events_list.md)
            if (m_tool.damage.size() > 256)
                m_tool.damage.pop_front();
        });
        return GWP_OK;
    }
};
// api_min by default is the header version (0.1.0): on an engine 0.1 without the step the plugin loads and works without the window
GWP_DEFINE_PLUGIN(HitsPlugin)
```

## Example: the same in plain C

```c
#include <gwp/gwp_api.h>
#include <stdio.h>

typedef struct MyState
{
    int count;
    float scale;
    char name[64];  /* the input_text buffer belongs to the plugin: the engine writes into it in place */
} MyState;

static MyState g_state = { 0, 1.f, "stalker" };

/* draw: user - the pointer from GwpImGuiToolDesc::user, ui - the widget table (only until return), frame - the frame */
static void GWP_CALL draw(void* user, const GwpImGuiApi* ui, const GwpImGuiFrame* frame)
{
    MyState* s = (MyState*)user;
    char line[64];
    ui->text("Hello from C");                    /* the string is printed as is, no printf */
    if (frame->flags & GWP_IMGUI_FRAME_LIGHT)    /* light: no input */
        return;
    if (ui->button("Reset", 0.f, 0.f))           /* 1 - pressed; size 0 - by the label */
        s->count = 0;
    ui->same_line(0.f, -1.f);                    /* the next widget on the same line */
    if (ui->button("+1", 0.f, 0.f))
        ++s->count;
    snprintf(line, sizeof(line), "count = %d", s->count);  /* the plugin formats */
    ui->text(line);
    if (GWP_IMGUI_HAS(ui, slider_float))         /* this is how to check a function added after version 0.1 */
        ui->slider_float("Scale", &s->scale, 0.f, 2.f, "%.2f", 0u);
    ui->input_text("Name", s->name, (uint32_t)sizeof(s->name), 0u);
    if (ui->begin_table("t", 2, GWP_IMGUI_TABLE_BORDERS, 0.f, 0.f))
    {
        ui->table_next_row(0u, 0.f);
        ui->table_next_column();
        ui->text("a");
        ui->table_next_column();
        ui->text("b");
        ui->end_table();                         /* only after a non-zero begin_table */
    }
    ui->begin_child("child", 0.f, 80.f, GWP_IMGUI_CHILD_BORDERS, 0u);
    ui->text("inside a child");
    ui->end_child();                             /* always, whatever begin_child returned */
}

/* in gwp_plugin_init, after the version check (GWP_API_FITS): */
if (GWP_API_HAS(api, imgui_tool_register))
{
    GwpImGuiToolDesc d = { 0 };
    d.size = (uint32_t)sizeof(d);
    d.id = "my_addon_c_tool";   /* "<addon id>_..." */
    d.title = "My C tool";
    d.draw = &draw;
    d.user = &g_state;
    d.size_w = 320.f;
    d.size_h = 240.f;
    if (api->imgui_tool_register(self, &d) != GWP_OK)
        api->log(self, GWP_LOG_WARNING, "the ImGui tool is not registered");
}
```

## Differences from the Lua binding

| | Lua (`addons.register_imgui_tool`) | Plugin (`GwpImGuiApi`) |
|---|---|---|
| widget names | as in C++ ImGui: `ui.SliderFloat` | snake_case: `slider_float` |
| values | returned: `v, changed = ui.SliderFloat(...)` | pointers, changed in place; the return is "changed" |
| flags | subtables `ui.TableFlags` and so on with ImGui values | GW constants `GWP_IMGUI_*`, the engine translates them |
| an error in `draw` | only this window is closed, the menu item is marked "(error)" | a crash stops the whole plugin; a C++ exception (through `gwp::Plugin`) closes the window |
| `tool.defer` | exists | not needed: the plugin does world actions from its own events and timers |
| a pair error / a call outside `draw` | a Lua error | the call is skipped, a warning in the log |

The menu, the "open" flag in `imgui.ini`, the limits (32 tools per addon together with the Lua part), `dev_only`, `addon_imgui_tools 0` are shared.
