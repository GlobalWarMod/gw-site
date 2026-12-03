---
title: "How to: port an addon from Anomaly and GAMMA"
description: "What from an Anomaly addon works here as is, what to rewrite and into what. A GAMMA addon is an Anomaly addon that often depends on other addons of the build: port it together with its dependencies or remove the dependency…"
sidebar:
  label: "Porting from Anomaly and GAMMA"
  order: 109
importedUpdated: 2026-11-15
---

What from an Anomaly addon works here as is, what to rewrite and into what. A GAMMA addon is an Anomaly addon that often depends on other addons of the build: port it together with its dependencies or remove the dependency.

## What is ported as is, and what is not?

GlobalWar is not Anomaly: it has its own engine (a fork of OpenXRay) and its own base game scripts and configs. Resources are usually ported, but copies of Anomaly base game files are not.

| What is in the addon | Here |
|---|---|
| `.ogf` models, `.dds` textures + `.thm`, `.ogg` sounds | usually work as is: put them in the addon's `gamedata\` at the same paths |
| new ltx sections, DLTX patches `mod_system_*.ltx` | work; the differences are below |
| copies of Anomaly config files (`configs\items\weapons\w_*.ltx` and so on) | do not fit: the paths here are different (weapons are in `configs\weapons\`) and so is the content. Rewrite them as DLTX |
| copies of UI XML windows | do not fit: the base game windows are different. Rewrite them as XMLOverride |
| your own string tables `text\rus\`, `text\eng\` | work; better to resave as UTF-8 |
| DXML (XML editing from Lua) | no, only XMLOverride |
| the MCM menu | no, only `addons.options` options |
| your own scripts | work if everything they call exists here |
| copies of Anomaly base game scripts | break the game: they replace our script entirely |

- What exactly the addon changed in a copy is shown by `gw_merge suggest <kind> <original Anomaly file> <addon copy>`: a draft of DLTX, XMLOverride or hooks with only the addon's edits. Then check the section, node and function names against our base game (see "[gw_merge suggest](../../patches/#a-patch-draft-from-a-file-copy-gw_merge-suggest)").
- Windows-1251 strings are also read, but the engine writes warnings to the log. When converting XML to UTF-8, also change the declaration to `encoding="utf-8"`.

More: [Models and textures](../models_textures/), [Items, weapons, NPCs and traders](../items_npc/).

## How do I port DLTX patches?

The name and the operators are the same: `configs\mod_system_<anything>.ltx`, `![sec]`, `!![sec]`, `!key`, `>key`, `<key`. Such a file usually works without edits if the sections it touches exist here.

```ini
; gamedata\configs\mod_system_my_port.ltx - a patch of the system.ltx tree.
; Next to system.ltx it edits any section of the tree,
; in whichever subfolder it lies.
; The section must exist in our base game: the names here are our own
; (instead of wpn_ak74 from Anomaly - for example, wpn_ak74m_n).
![wpn_ak74m_n]
cost = 30000
; append a cartridge to the list (ammo_my_port_545 is an addon section)
>ammo_class = ammo_my_port_545
```

Differences:

- There is no `@[sec]` header: write `![sec]` for an existing section and `[sec]` for a new one.
- Patches of different addons go in the addon order, not in alphabetical name order: `zzz_` prefixes decide nothing. To go after another addon, use `load_after` in `addon.ltx`.
- An edit of a section that does not exist here is skipped: `~ [addon:<id>] <patch>: ![<sec>] - <root> has no such section, skipped`. Check base game section names against our configs.

More: [DLTX syntax](../../patches/#syntax), [What can DLTX do?](../configs_strings/#what-can-dltx-do).

## How do I port DXML?

In Anomaly, DXML edits XML from Lua in the `on_xml_read` callback. We do not have this event. XML is edited with an XMLOverride patch file `mod_<file name>_<id>.xml` next to the target.

```xml
<?xml version="1.0" encoding="utf-8"?>
<!-- gamedata\configs\ui\mod_ui_mm_main_my_port.xml -->
<!-- patch of ui_mm_main.xml: the same root and tag path -->
<w>
	<!-- override="replace": the node is replaced entirely, with all children;
	     add - append a node, remove - delete -->
	<static_version x="14" y="20" override="replace">
		<text align="l" font="letterica18" r="200" g="200" b="120"
			complex_mode="0"/>
	</static_version>
</w>
```

- A window with a 16:9 variant needs a second patch: `mod_ui_mm_main_16_my_port.xml`.
- Inside a node with `add` or `replace`, nested `override` does not work; a single attribute is changed by `override="modify"` (the node's other attributes and children stay).
- A node is searched by tag and `id` (or `name`); a node without `override` is only a path to the target.

More: [How do I change the position, texture or font of a window element without copying the XML?](../ui/#how-do-i-change-the-position-texture-or-font-of-a-window-element-without-copying-the-xml), [XMLOverride: XML patches](../../patches/#xmloverride-xml-patches).

## How do I port MCM settings?

We do not have the `ui_mcm` module, and nobody calls `on_mcm_load()`. Register the tab and rows through `addons.options` in `on_load` of the entry point, and read them through `addons.options.get`.

| MCM | Here |
|---|---|
| `on_mcm_load()` with a tab table | `addons.options.register_tab` + `addons.options.register` |
| type `check` / `list` / `track` / `input` | `typ` with the same name |
| `ui_mcm.get("my_port/radius")` | `addons.options.get("my_port:my_port_radius")` |
| the `on_option_change` event | a row callback (`on_change`, `on_check`) or the `opt_menu_on_accepted` event |
| a key in MCM | `addons.register_keybind` |

```lua
-- gamedata\scripts\my_port_main.script ([lua] entry = my_port_main)
function on_load(ctx)
  -- the tab button caption is the string st_my_port_tab
  addons.options.register_tab{ id = "my_port", caption = "st_my_port_tab" }
  -- the row caption is the string ui_mm_my_port_radius
  addons.options.register("my_port", {
    id = "my_port_radius", typ = "track", default = 50, min = 10, max = 200
  })
end

-- it was in MCM: ui_mcm.get("my_port/radius")
function get_radius()
  return addons.options.get("my_port:my_port_radius")
end
```

```xml
<!-- gamedata\configs\text\rus\st_my_port.xml (a fragment) -->
<string id="st_my_port_tab">
	<text>Мой аддон</text>
</string>
<string id="ui_mm_my_port_radius">
	<text>Радиус</text>
</string>
```

- Values are stored in `axr_options.ltx`, section `[<addon id>]`. Old MCM values are not carried over.

More: [How do I add my own settings tab with options?](../ui/#how-do-i-add-my-own-settings-tab-with-options), [Settings window options](../../lua_api/#settings-window-options).

## Do RegisterScriptCallback and SendScriptCallback work?

Yes: `RegisterScriptCallback`, `UnregisterScriptCallback` and `SendScriptCallback` are declared in `_g.script` and work through the engine's event bus. The familiar `save_state` / `load_state`, `actor_on_first_update`, `npc_on_death_callback`, `on_key_press` and others exist too. `on_game_start()` of a module in the root of `scripts\` is called at the start of a game session, as in Anomaly.

Some Anomaly events are not sent by anyone here, for example: `on_before_key_press`, `on_xml_read`, `on_option_change`, `ActorMenu_on_mode_changed`, `actor_on_interaction`, `server_entity_on_unregister`. A subscription to such an event is not treated as an error, but the handler will never be called, and the log will have one line:

```
~ [events] Lua: subscription of undeclared event 'on_xml_read' (declare it: axr_main intercepts, event_bus.declare, event_declare)
```

These events exist: `on_console_execute(name, args)` (after a console command is executed), `on_localization_change(language)`, `GUI_on_show(name, class)` and `GUI_on_hide(name, class)` ("[Windows: GUI_on_show and GUI_on_hide](../../lua_api/#windows-gui_on_show-and-gui_on_hide)"), `actor_on_sleep(hours, forced)` (the second argument is forced sleep), `actor_on_save` and `actor_on_load` (no arguments). For your own console commands, see "[Addon console commands](../../lua_api/#addon-console-commands)".

- What exists is in the "[Event list](../../../plugins/api/events_list/)". If the event you need does not exist, hook the function that performs this action.
- Declare your own event with `event_bus.declare` and send it with `SendScriptCallback`.

**Instead of `actor_on_interaction`.** In Anomaly this is a single event with the vague meaning "the player interacts with something" - a dialog, trading, an upgrade, a box. We do not have it and do not plan to add it: for each case there is a precise event with its own arguments. When porting an addon, subscribe to what it actually needs:

| What the addon needs | Event | Arguments |
|---|---|---|
| the player started talking to an NPC (pressed "use" on a live NPC) | `npc_on_use` | the NPC, who uses |
| the talk window opened / closed | `GUI_on_show` / `GUI_on_hide` with the class `CUITalkWnd` | window name, window class |
| the conversation ended | `actor_on_leave_dialog` | the speaker's id or `nil` |
| the player asked an NPC for a job ("Got any work?") | `actor_on_job_request` | the NPC |
| the trade window opened / closed | `TrdWndOpened` / `TrdWndClosed` | the partner or `nil` |
| a deal is made (all items and money with one button) | `actor_on_trade_deal` | partner, received, given, ids sold, ids bought, prices |
| each sold or bought item | `actor_on_trade` | the item, sale (`true`) or purchase, money |
| the actor menu mode changed: inventory, trading, upgrade, searching a corpse or a box | `actor_menu_mode_changed` | new and previous mode: `0` - closed, `1` - inventory, `2` - trading, `3` - upgrade, `4` - search |
| an upgrade is installed on an item (by a technician or from code) | `item_on_upgrade` | the item, the upgrade section |
| the player took an item from a box or a corpse | `actor_on_item_take_from_box` | the box, the item |
| the player used a physics object, a dead monster, a vehicle | `physic_object_on_use_callback`, `monster_on_actor_use_callback`, `actor_on_use_vehicle` | the object (and who used it) |
| any game window is shown or hidden | `GUI_on_show` / `GUI_on_hide` | window name, class (`CUIActorMenu`, `CUIPdaWnd`, `CUITalkWnd`...) |

The arguments and exact timing of each event are in the "[Event list](../../../plugins/api/events_list/)". If an Anomaly addon expects exactly `actor_on_interaction(type, obj, name)`, the easiest way is to make a small adapter module: subscribe to the needed events from the table and, from their handlers, call the addon's old handler with the arguments it expects.

More: [How do I react to a game event?](../lua_events/#how-do-i-react-to-a-game-event), [How do I declare and send my own event?](../lua_events/#how-do-i-declare-and-send-my-own-event).

## Which Anomaly global functions and modules are missing?

Our base game scripts grew from Call of Chernobyl, not from Anomaly. Common losses and replacements:

| In Anomaly | Here |
|---|---|
| `exec_console_cmd(cmd)` | `get_console():execute(cmd)` |
| `get_console_cmd(...)` | `get_console():get_string(name)`, `get_float(name)` |
| `SYS_GetParam(0, sec, key)`, `ini_sys` | `system_ini():r_string_ex(sec, key)`, `r_float_ex` |
| `alife_create_item(sec, obj)` | `alife():create(sec, pos, lvid, gvid, parent_id)` |
| `ui_mcm` | `addons.options` (see above) |
| `utils_xml`, `dxml_core` | XMLOverride; parse XML with your own code |
| `utils_data`, `utils_item`, `utils_obj`, `utils_ui`, `game_statistics` | no: move the functions you need into your own module |

These exist as in Anomaly: `printf`, `CreateTimeEvent` / `RemoveTimeEvent`, `IsWeapon`, `is_empty`, `empty_table`, `alife_object`.

- A missing module or function shows in the log as the Lua error `attempt to index global '<name>' (a nil value)` or `attempt to call ... (a nil value)`.
- Base game global functions are declared in `gamedata\scripts\_g.script`; helpers are in `utils.script`.

More: [The Lua part of an addon](../../lua/).

## How do I rewrite replacing someone else's function (a monkey patch)?

With a hook. Overwriting `module.func = function(...)` wipes out the same edit of another addon and is not undone by `addon_reload` (the new copy of the module wraps the old wrapper). Hooks of several addons on one function work together and are removed when the addon is reloaded.

```lua
-- Was (Anomaly), top-level script code:
--   local orig = xr_effects.give_actor
--   function xr_effects.give_actor(actor, npc, p)
--     orig(actor, npc, p)
--     ... your code ...
--   end

-- Now: a hook in on_load of the entry point
function on_load(ctx)
  addons.hook("xr_effects.give_actor", function(next, actor, npc, p)
    local res = next(actor, npc, p)   -- the original function
    utils.debug("[addon:my_port] give_actor done")
    return res
  end)
end
```

- Code before the call is `addons.hook_before`, after it is `addons.hook_after`; a full replacement is `{ replace = true }`.
- If someone overwrites the function bypassing hooks, the next `addons.hook` on it writes `'<target>' was overwritten after the hook chain was installed` and wraps the new function.

More: [How do I change a base game function without copying its script?](../lua_gameplay/#how-do-i-change-a-base-game-function-without-copying-its-script), [Hooks](../../lua_api/#hooks).

## How do I avoid name clashes?

A script file name is the name of a global module. A script with the name of a base game script replaces it entirely, and with the name of another addon's script it conflicts with it. The same goes for ltx sections, string ids and events: the names are shared by all addons.

```
my_port\gamedata\scripts\
  my_port_main.script    entry point
  my_port_hud.script     was hud_indicators.script
```

- Start new names with `<addon id>_`. After renaming a module, fix the `old_name.func` calls in all addon files, including ltx (`script_binding`, condlists).
- The log line `~ [addon:<id>] replaces N base files (console: addon_files <id>)` is the list of what the addon replaced in the base game.
- `gw_addon_tool check` warns about new scripts, sections and strings without a prefix.

More: [How do I avoid creating conflicts myself?](../conflicts/#how-do-i-avoid-creating-conflicts-myself).

## Which engine functions are missing and how do I check?

The GlobalWar engine is a fork of OpenXRay, not the Anomaly engine: Anomaly exports (and those of its modded exes) may be missing here. The list of engine exports to Lua is written by the console command `dump_lua` (or the `-dump_bindings` launch key) to the file `appdata\ScriptBindings_<N>.txt` - look for the name there.

```lua
-- An engine function that may be missing here (the name is an example):
-- check before calling, otherwise the error "attempt to call ... nil"
local function try_engine_func(a)
  if level.anomaly_only_func then
    level.anomaly_only_func(a)
  end
end
```

- If the export you need is missing, look for a Lua workaround (an event, a hook) or make a native plugin.

More: [When do I need a plugin, and when is Lua enough?](../plugins/#when-do-i-need-a-plugin-and-when-is-lua-enough).

## Porting checklist

1. A `my_port\` folder with `addon.ltx` (`id`, `version`, `type`; `api_min` and `[lua] entry` if there are scripts) and `gamedata\`.
2. Models, textures, sounds - as is.
3. Copies of Anomaly configs → `configs\mod_system_my_port.ltx`: new sections and `![sec]` for edits.
4. Copies of UI XML → XMLOverride patches (and `_16`).
5. Strings - your own tables in `text\rus\`, `text\eng\`, UTF-8.
6. MCM → `addons.options`; DXML → XMLOverride.
7. Function replacements → `addons.hook*` in `on_load`.
8. Scripts, sections, strings, events - with the `my_port_` prefix.
9. Copies of Anomaly base game scripts - remove.
10. Run with `-addon_dir`: in `addon_list` the addon is `active`, and the log has no `attempt to ... (a nil value)` or `has no such section`.
11. `python gw_addon_tool.pyz check <addon folder>` → code 0.

More: [How do I develop an addon without touching the launcher list?](../publish_install/#how-do-i-develop-an-addon-without-touching-the-launcher-list), [How do I check an addon before publishing?](../publish_install/#how-do-i-check-an-addon-before-publishing).