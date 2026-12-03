---
title: "How to: your own windows and tabs"
description: "Short answers about your own window from Lua, a HUD element, a Faction Editor tab, an Appearance panel and changing the behavior of base game windows. For window XML edits, menu buttons, the PDA and settings, see…"
sidebar:
  label: "Your own windows and tabs"
  order: 84
importedUpdated: 2026-11-23
---

Short answers about your own window from Lua, a HUD element, a Faction Editor tab, an Appearance panel and changing the behavior of base game windows. For window XML edits, menu buttons, the PDA and settings, see "[How to: interface](../ui/)".

## How do I make my own window (dialog) from Lua?

A window is a Lua class derived from `CUIScriptWnd`, and its controls come from your own XML in `gamedata\configs\ui\`. Show it with `ShowDialog(true)`, close it with `HideDialog()`. Below, the window opens with the F8 key in the game.

```xml
<!-- gamedata\configs\ui\my_window.xml. The root is <w>;
     coordinates are in UI 1024x768. The text in <text> is a string id,
     the engine translates it itself. For a different 16:9 layout,
     put my_window_16.xml next to it. -->
<w>
    <background x="312" y="284" width="400" height="200" stretch="1">
        <texture>ui_inGame2_message_box</texture>
        <caption x="20" y="20" width="360" height="110">
            <text font="letterica18" align="c" vert_align="c"
                  complex_mode="1">st_my_window_text</text>
        </caption>
        <btn_close x="136" y="150" width="127" height="28">
            <text font="letterica18">st_my_window_close</text>
            <texture>ui_inGame2_Mp_bigbuttone</texture>
        </btn_close>
    </background>
</w>
```

```lua
-- gamedata\scripts\my_window_main.script ([lua] entry of the my_window addon)
class "my_window_wnd"(CUIScriptWnd)

function my_window_wnd:__init()
  super()
  self:SetWndRect(Frect():set(0, 0, 1024, 768))
  local xml = CScriptXmlInit()
  -- searched in configs\ui\ (taking addon layers into account)
  xml:ParseFile("my_window.xml")
  local bg = xml:InitStatic("background", self)
  xml:InitStatic("background:caption", bg)
  -- a button: Register gives it a name in the window, AddCallback attaches a click handler
  self:Register(xml:Init3tButton("background:btn_close", bg), "btn_close")
  self:AddCallback("btn_close", ui_events.BUTTON_CLICKED, self.on_close, self)
end

function my_window_wnd:on_close()
  self:HideDialog()
end

-- Esc closes the window, like the other game windows
function my_window_wnd:OnKeyboard(dik, action)
  CUIScriptWnd.OnKeyboard(self, dik, action)
  if action == ui_events.WINDOW_KEY_PRESSED
     and dik_to_bind(dik) == key_bindings.kQUIT then
    self:HideDialog()
  end
  return true
end

local wnd = nil   -- create the window once and show it again

function on_load(ctx)
  addons.register_keybind("my_window_open", "DIK_F8", function(state)
    if state == 1 then                                   -- 1 - the key is pressed
      wnd = wnd or my_window_wnd()
      if not wnd:IsShown() then
        wnd:ShowDialog(true)
      end
    end
  end)
end
```

- The strings `st_my_window_text` and `st_my_window_close` are in the addon's `configs\text\rus\` and `eng\`; do not write literal text in XML and Lua.
- A window on top of the main menu is opened differently (the menu hides and comes back on "Back") - see the sample `open` in `gamedata\scripts\ui_mm_appearance.script`.
- A window created before `addon_reload` works with the old code until a save is loaded.

More: [Binds](../../lua_api/#conditions-effects-schemes-keybinds-classes), [The Lua part of an addon](../../lua/).

## How do I put my own element on the HUD?

The simplest way is `addons.register_hud_widget{id, create, update, period, visible, order}` from `on_load`: the base game itself puts the window on the HUD at level start, removes it on exit, level change and load, calls `update` with the needed period, and removes the widget on `addon_reload`. For an example and the fields, see "[HUD widgets](../../lua_api/#hud-widgets)".

Below is the same by hand, if you need full control. A `CUIScriptWnd` window is added to HUD rendering with `get_hud():AddDialogToRender(wnd)` and removed with `RemoveDialogToRender`. Do it when the actor is on a level, and remove it when the actor is destroyed (exit, level change). The base game `slot_hud.script` works the same way.

```lua
-- gamedata\scripts\my_hud_main.script
-- the label template is in configs\ui\my_hud.xml (as in the example above)
class "my_hud_wnd"(CUIScriptWnd)

function my_hud_wnd:__init()
  super()
  self:SetWndRect(Frect():set(0, 0, 1024, 768))
  local xml = CScriptXmlInit()
  xml:ParseFile("my_hud.xml")
  self.label = xml:InitStatic("label", self)
end

local hud = nil

-- the actor appeared on the level
local function on_first_update()
  hud = my_hud_wnd()
  get_hud():AddDialogToRender(hud)
end

-- the actor is leaving: exit to the menu, a level change
local function on_net_destroy()
  if hud then
    get_hud():RemoveDialogToRender(hud)
    hud = nil
  end
end

-- update the text not more often than once per 250 ms
local function on_update()
  if hud then
    -- st_my_hud_health = "Здоровье: %s" in the addon strings
    hud.label:TextControl():SetText(strformat(
      game.translate_string("st_my_hud_health"),
      math.floor(db.actor.health * 100)))
  end
end

function on_game_start()
  RegisterScriptCallback("actor_on_first_update", on_first_update)
  RegisterScriptCallback("actor_on_net_destroy", on_net_destroy)
  -- the third argument is throttle_ms
  RegisterScriptCallback("actor_on_update", on_update, 250)
end
```

- Do not update the HUD more often than needed: `actor_on_update` runs about 5 times per second, and throttling reduces the load. What must follow the camera every frame (the point under the crosshair, a ghost) goes on `actor_on_frame`, and a caption over a world point is `level.ui_anchor` ("[Reference](../../lua_api/#every-frame-actor_on_frame)").
- To replace the base game HUD entirely, use the `ui.hud` slot (see "[How do I replace the main menu](../ui/#how-do-i-replace-the-main-menu-or-another-window-entirely)").

More: [Events](../../lua/#events), [Event list](../../../plugins/api/events_list/).

## How do I add a tab to the Faction Editor?

`addons.register_faction_editor_tab` in `on_load`. The editor itself places the button, shows and hides the controls and calls your functions: `build` - create the controls, `refresh` - show the values of the selected faction, `save` - write on "Save", `discard` - forget edits on exit without saving.

```lua
-- gamedata\scripts\my_raids_main.script
-- the my_raids:* templates are in configs\ui\my_raids_fe.xml
-- your own section in axr_options.ltx: <faction> = true / false
local SECTION = "my_raids"

local function stored(faction)
  -- 1 - read as boolean
  return axr_main.config:r_value(SECTION, faction, 1, false)
end

function on_load(ctx)
  addons.register_faction_editor_tab{
    id      = "my_raids",
    -- the button is narrow (68 px): keep the caption short
    caption = "st_my_raids_tab",
    -- once, when the editor window is assembled
    build   = function(c)
      -- edits before "Save": faction -> true / false
      c.data.pending = {}
      -- your own XML; ParseFile on c.editor_xml breaks the editor
      c.xml:ParseFile("my_raids_fe.xml")
      c.add("label", c.xml:InitStatic("my_raids:raids_label", c.parent))
      local check = c.add("raids", c.xml:InitCheck("my_raids:raids", c.parent))
      c.on("raids", check, ui_events.BUTTON_CLICKED, function(c2)
        c2.data.pending[c2.faction()] = c2.get("raids"):GetCheck()
        -- without this, "Save" will not call save
        c2.mark_edited()
      end)
    end,
    -- the tab is shown, or the faction changed; may come several times
    refresh = function(c, faction)
      local v = c.data.pending[faction]
      if v == nil then v = stored(faction) end
      c.get("raids"):SetCheck(v)
    end,
    -- "Save" after mark_edited
    save    = function(c)
      for faction, v in pairs(c.data.pending) do
        axr_main.config:w_value(SECTION, faction, v and "true" or "false")
      end
      axr_main.config:save()
      c.data.pending = {}
    end,
    -- "Cancel" / Esc without saving
    discard = function(c) c.data.pending = {} end
  }
end
```

- Put controls in `ctx.parent` - it is hidden together with the tab. Attach callbacks through `ctx.on`: the window name will be unique, and the call is protected.
- Where to store the data is the addon's decision: here it is `axr_options.ltx`; the editor writes nothing on the addon's behalf.

More: [Recipe 5](../../recipes/#recipe-5-your-own-tab-in-the-faction-editor), [Faction Editor tabs](../../lua_api/#faction-editor-tabs); a sample is `GlobalWar\addons\tests\test_fe_tab`.

## How do I make the Faction Editor tab data follow the factions?

Add the editor action callbacks: `on_faction_created`, `on_faction_copied`, `on_faction_deleted`, `on_faction_reset`, `on_reset_all`. Without them, a deleted faction's checkbox goes to a new faction in the same slot, and "Reset" does not reset the tab.

```lua
-- fields of the same def table as above
on_faction_deleted = function(c, faction, freed)
  -- freed = true: the user slot is erased, the editor has already written this to disk;
  -- freed = false: a base game faction was only turned off - keep the data
  if freed then
    c.data.pending[faction] = nil
    axr_main.config:remove_line(SECTION, faction)
    -- write at once, not on "Save"
    axr_main.config:save()
  end
end,
-- a copy is a regular edit before "Save"
on_faction_copied = function(c, from, to)
  local v = c.data.pending[from]
  if v == nil then v = stored(from) end
  c.data.pending[to] = v
  c.mark_edited()
end,
```

- The editor writes the deletion of your own faction (`freed = true`), "Reset" and "Reset All" at once - write the tab data at once too. "Create" and "Copy" reach the disk on "Save".
- The callbacks are called for every assembled tab, even a closed one.

More: [Faction Editor tabs](../../lua_api/#faction-editor-tabs).

## How do I show my own panel in the Appearance window?

The variant details window is opened by the "Details" button on a slot row in the settings (the "Appearance" section). A slot provider gives a panel in it with the key `panel = <module>` in `[slot.<slot>]`: the `appearance_panel` function of a module from the addon's **shared** `gamedata\scripts\` returns `build` / `show`, and the window draws the controls in place of the preview and the description (406 × 116).

More: "[How do I show my own panel in the Appearance window?](../slots_alternatives/#how-do-i-show-my-own-panel-in-the-appearance-window)" (a module and XML example), [Appearance window panels](../../lua_api/#appearance-window-panels).

## How do I add a line to an item's context menu?

`addons.register_item_menu{id, text, condition, action, modes, side, order}` from `on_load`: the base game itself adds the line on a right click on an item if the condition is met, and calls `action(ctx)` on click. `ctx` holds the item, the window mode, the item's owner and the window's partner. The line works in any list of the window: your own inventory, both sides of trading, searching a corpse and a box, an exchange with a companion (mode `"dead_body"`), a mechanic. You need an engine with registry support in `CUIActorMenu`: on an old engine, addon lines do not appear.

```lua
-- A "Mark" / "Unmark" item for any of your own items in the inventory.
-- Marks are an addon table: item id -> true (a real addon saves it in save_state).
local marked = {}

function on_load(ctx)
  addons.register_item_menu({
    -- an id with the addon prefix (otherwise a warning in the log)
    id = "my_addon_mark",
    -- only your own inventory; without modes the line would be in all window modes
    modes = {"inventory"},
    -- only the actor's items (it is not there in other people's inventories anyway, but this is clearer)
    side = "actor",
    -- the text function is called on every menu show: the text depends on the item's state.
    -- Return a translation id - the base game translates it itself
    text = function(ctx)
      if marked[ctx.id] then
        return "st_my_addon_unmark"
      end
      return "st_my_addon_mark"
    end,
    -- click: change the state; the menu closes by itself, next time the text will be different
    action = function(ctx)
      marked[ctx.id] = not marked[ctx.id] or nil
    end
  })
end
```

For the fields, `ctx` and the path for plugins (`item_menu_on_build` + `addons.item_menu_add`), see "[Item menu items](../../lua_api/#item-menu-entries-addonsregister_item_menu)". A ready example is the addon `gwd_companion_extended`, the script `gwd_companion_extended_menu.script` (the "Don't sell" item in the companion exchange window).

The low level is the events `inventory_item_menu_add_property(menu, item, mode)` and `inventory_item_menu_property_clicked(menu, item, mode, prop)` (you add the line yourself and learn about the click by its text), see "[Item menu in the inventory](../../lua_api/#item-menu-in-the-inventory)". For your own sections, without editing the engine, the keys `use1_functor` … `use4_functor` (the line text, `function(item) -> string | nil`) and `use1_action_functor` … `use4_action_functor` (the action, `true` - the item is used after it) work: up to four lines per section, only in your own inventory and in the search window (the engine does not show them in trading).

## Which parts of the interface are API, and which are not?

Stable (signatures are kept between game versions):

- the `addons.*` facade: PDA and settings tabs (no limit: extra ones scroll), main menu buttons, Faction Editor tabs and Appearance panels (their `ctx` is described in the reference), HUD widgets and `addons.hud_window`;
- engine UI classes and functions: `CUIScriptWnd`, `CScriptXmlInit` and its `Init*`, `get_hud():AddDialogToRender`, `level.ui_anchor`, `level.ui_preview_*`, `game.world2ui`;
- window events: `main_menu_on_init`, `opt_menu_on_init` / `opt_menu_on_accept`, `ActorMenu` events (`CUIActorMenu_OnItem*`, `TrdWndOpened` / `TrdWndClosed`), `map_spot_menu_*`.

Not API are the fields and methods of base game windows (`ui_inventory`, `actor_menu`, `ui_pda_*_tab`, `ui_mm_*`): they change without warning, and a hook on them may stop finding its target. The base game has no shared set of ready widgets yet (a list, a grid, an item cell) - windows are built from `CScriptXmlInit` and your own XML.

## How do I change the behavior of an existing base game window?

Look for an event first: the main menu sends `main_menu_on_init(menu)`, and the settings window sends `opt_menu_on_init` and `opt_menu_on_accept`. If there is no event, hook a method of the window class: `addons.hook_after("<module>.<class>.<method>", fn)`, where `fn(result, self, ...)`.

```lua
-- Your own caption in the main menu:
-- the my_menu_label template is in configs\ui\my_menu_label.xml
local function add_label(menu)
  local xml = CScriptXmlInit()
  xml:ParseFile("my_menu_label.xml")
  -- a field with the addon prefix - do not overwrite someone else's
  menu.my_menu_label = xml:InitStatic("my_menu_label", menu)
end

function on_load(ctx)
  -- option 1: an event (a subscription from on_load is in time before the menu is built)
  RegisterScriptCallback("main_menu_on_init", add_label)
  -- option 2: a method hook - if there is no suitable event.
  -- A method without a result: return nil
  -- addons.hook_after("ui_main_menu.main_menu.InitControls",
  --   function(result, menu) add_label(menu) end)
end
```

- The fields and methods of base game windows are not API: in a new game version they may be renamed, and the hook will stop finding its target (`nil` and a warning in the log). Check after updates.
- An error in a hook does not break the window: the hook is skipped, and the log has `! [addon:<id>] after hook on '<target>' ... failed:`. A hook on `Update` or another method called every frame costs time - keep it short.
- Hook the class whose method is actually called: methods of a base class are copied into a derived one at declaration.

More: [Hooks](../../lua_api/#hooks); a sample is `GlobalWar\addons\tests\test_hooks`.