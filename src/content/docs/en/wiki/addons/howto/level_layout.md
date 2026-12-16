---
title: "How to: a level layout for a mode"
description: "Short answers for the author of a mode addon who needs to place start points, areas, wave routes, NPC patrols, and decor on a level, without hardcoding coordinates in Lua. All of this lives in one ltx file…"
sidebar:
  label: "Level layout for a mode"
  order: 99
---

Short answers for the author of a mode addon who needs to place start points, areas, wave routes, NPC patrols, smart terrains, and decor on a level, without hardcoding coordinates in Lua. All of this lives in one ltx file, the **layout**. The `gwd_level_editor` editor addon draws it right in the game, and the mode connects it with the `rules.layout` rule. For the full reference, see "[Level layout](../../lua_api/#level-layout-addonslayout_)" in `lua_api.md`.

## What is a layout and when do you need it?

| In the layout | What it is for |
|---|---|
| points (`point@<level>`) | the player start, spawn places, targets, by name and tags; with the `use` option, usable points (the `layout_point_on_use` event) |
| areas (`area@<level>`) | circles with a radius: a safe area, an event area (`layout_area_on_enter` / `layout_area_on_leave`) |
| routes (`route@<level>@<name>`) | wave squads follow them (`addons.route_follow`) |
| patrol paths (`patrol@<level>@<name>`) | paths an NPC walks in logic (`path_walk`) |
| smart terrains (`smart@<level>@<name>`) | persistent smart terrains from the layout: camps, bases, resources, lairs without editing `all.spawn` |
| decor (`decor@<level>`) | placed items: barricades, tables, crates |
| bounds (`bound@<level>@<name>`) | a closed area with a bottom and a top limit: the base game reports who entered and left (the `layout_bound_on_enter` / `layout_bound_on_leave` events) |

You need a layout when a mode has more than a couple of coordinates, or when it is easier to place objects with the mouse in the game than with numbers. For one or two values, constants in Lua are enough.

## How do you make a layout in gwd_level_editor?

The editor is a developer tool (the `addons_gwd/gwd_level_editor` folder; the description is in its `README.md`). It is a mode right in the game, built like the placement mode of Base building: the engine panel is on the right, and the cursor goes to the panel with **Alt**. The panel is the base game service `addons.mode_panel()` ("[Mode panel](../../lua_api/#mode-panel-addonsmode_panel)"). Enable the addon and go to the level you need.

1. Turn on the mode with **Num 5** ("Editor mode", the "Level layout editor" group in "Options → Controls"). The weapon is put away, the panel appears on the right, and a cursor marker is drawn where the crosshair was. To exit, use the same key, RMB (not during a move), Esc, death, any other window, a vehicle, or a level change.
2. Pick a tool (**Tab** for the next one, or `<` / `>` on the panel): Point, Area, Route, Patrol, Smart Terrain, Contour, Decor, Select. Place an object with **LMB** (under the crosshair) or **V** (under your feet).
3. Edit what you placed: **F** selects the object under the crosshair, **R** moves it with the crosshair (LMB puts it down, RMB cancels), **Q / E** rotate, **PageUp / PageDown** move it higher / lower (for an area, the radius), the **mouse wheel** changes the area radius before placement (its circle is visible at the crosshair), **Del** deletes, **U / Y** undo / redo (up to 50 steps), **Z / X** pick the previous / next catalog model (for the Decor tool), or otherwise the previous / next level object.
   A route and a patrol are built from points. Each LMB places a point after the marked point of the path being built: usually the last one, or an insertion if a point in the middle is marked. The path being built and the marked point are shown in the tool line (`Route: route_1 (3/5)`), and a line of the future leg is drawn from the marked point to the crosshair. Selecting other objects does not reset the path. To switch the path, select another one (F or a click in the list). To start a new one, press **N** or the "New path" button. **Z / X** move the mark along the points of the path. The list of points with leg lengths is on the "Props" tab. There, a click marks a point, and `X` deletes it, and its neighbors join.
4. **Alt** (hold) puts the cursor on the panel: the camera stands still, LMB presses buttons, and the game is not paused. The panel tabs are "Objects" (everything on the level, with search), "Props" (name, tags, heading, radius, model, and so on of the selected object; Enter or a click outside the field applies them), "Catalog" (decor models with search and pictures), "Check", and "File".
5. Name the objects on the "Props" tab. Names are lowercase Latin letters, digits, and `_` (the engine lowercases section names, so the path `Guard_A` would become `guard_a`). The name of a patrol path must start with `<layout id>_` (the paths of all layouts live in one engine storage, so names must not collide).
6. The "Check" tab → "Check the layout" finds points outside the AI grid, duplicate names, route legs that are too long or too short, and decor with no section or model. Fix everything it finds.

The mode keys are rebound in "Options → Controls": "Editor mode" is in the "Level layout editor" group, and the rest are in the "Layout editor: in the mode" group. The ImGui window (F10 → "Addons" → "Level layout") is kept as a debug view: the same thing in one window.

## How do you check a layout without leaving the game?

On the "Check" tab:

- "Send along the route": a squad walks the selected route of the draft (`addons.route_define`).
- "Load patrol paths": gives the draft paths to the engine (`level.patrol_paths_load`). NPCs that already took a path do not re-read it; you need an engine build with this function.
- "Show draft decor": temporary objects; they do not go into the save.

## How do you export?

The editor does not write to `gamedata`. The files are in the addon folder in the game's appdata: `<game folder>\appdata\addons\gwd_level_editor\` (the path is shown on the "File" tab, and the "Open folder" button opens it in Explorer):

- `<id>.draft.ltx` is the draft, autosaved every 5 s after an edit;
- `<id>.ltx` is the export: the finished layout;
- `<id>.prev.ltx` is the previous export; the check uses it to find missing patrol paths.

Copy `<id>.ltx` by hand into your mode addon, for example to `gamedata\configs\plugins\my_mode\layout.ltx`. "Import" opens such a file from `$game_config$` for further editing.

## How do you connect a layout in a mode addon?

Persistent smart terrains only need a layout file and a DLTX patch with `[gw_level_layouts]`. For patrols, add `[gw_patrol_files]`. To activate a layout only in a specific mode, use its `rules.layout` rule without registering the smart terrains globally.

```
my_mode\                               ; addon folder
  gamedata\
    configs\
      plugins\my_mode\layout.ltx       ; editor export
      mod_system_my_mode.ltx           ; DLTX patch: the file with smart terrains and patrols
    scripts\
      my_mode.script                   ; addon Lua
```

**1. The mode rule.** In the addon's `on_load`, register the mode with the `layout` rule:

```lua
function on_load(ctx)
  addons.register_game_mode{
    id = "my_mode",                              -- mode id
    title = "st_my_mode",                        -- localization string of the card title
    open = function(c) c.start({}) end,          -- a click on the card starts the game at once
    -- The layout file (a path from $game_config$). The base game loads it itself when the game
    -- of this mode reaches the level, and shows the decor. The log will have the line
    -- "[layout] my_mode loaded from plugins\my_mode\layout.ltx: 1 level(s), owner core"
    rules = {layout = "plugins\\my_mode\\layout.ltx"},
  }
end
```

`rules.layout` can also take a list of files `{"a.ltx", "b.ltx"}`. This rule is responsible for points, areas, routes, and decor. Smart terrains are also read from the active layout, but for stable installation and for showing them in the Faction Editor, add the file to `[gw_level_layouts]`.

**2. A DLTX patch for smart terrains.** Layout smart terrains must be known to the simulation before start positions are populated and to the Faction Editor already in the menu. So a file with `[smart@...]` is written into `[gw_level_layouts]`:

```ini
; gamedata\configs\mod_system_my_mode.ltx
; "!" before a section is a DLTX patch: a key is added to the base game section, the base game file does not change
![gw_level_layouts]
; the key is any name (by convention, the mode id), the value is the layout file from $game_config$
my_mode = plugins\my_mode\layout.ltx
```

The smart terrain gets a stable name `gwls_<layout>_<level>_<name>`, for example `gwls_my_mode_l01_escape_camp`. Type and owner from the Faction Editor take priority over the layout file: the base game reads them from `simulation_objects_props_custom.ltx` and `simulations\default_custom.ltx` by this name.

**3. A DLTX patch for patrols.** The engine reads patrol paths when it loads the spawn, before NPCs go online. So a file with `[patrol@...]` is also written into `[gw_patrol_files]`:

```ini
; gamedata\configs\mod_system_my_mode.ltx
![gw_patrol_files]
; the key is any name (by convention, the mode id), the value is the layout file from $game_config$
my_mode = plugins\my_mode\layout.ltx
```

In the log after the game loads: `* [GW] patrol paths: 1 path(s) of [plugins\my_mode\layout.ltx]`. If there is no file: `! [GW] patrol paths: no file [...]`. If a path name is taken: `! [GW] patrol path [...] ... the name is taken by ...`.

This file is read always while the addon is enabled, not only in the game of the mode. So give paths unique names with the addon prefix.

**4. By hand from any addon.** Instead of the rule (or in addition to it):

```lua
-- Load the layout yourself. Returns the layout id ("my_mode") or nil, the reason.
local id, why = addons.layout_load("plugins\\my_mode\\layout.ltx")
-- decor = false: do not show decor, you need only points and routes
-- local id = addons.layout_load("plugins\\my_mode\\layout.ltx", {decor = false})
utils.debug("[my_addon] layout: %s %s", tostring(id), tostring(why))   -- "my_mode nil"
```

Your addon becomes the owner of such a layout, both in `on_load` and later (`on_game_start`, `actor_on_first_update`). On `addon_reload` and when the addon is disabled, the layout is removed by itself; you do not need to call `addons.layout_unload` for that. The base game does not change your `opts` table.

For a preview or a file check without creating persistent smart terrains, pass `smarts = false`: `addons.layout_load("plugins\\my_mode\\layout.ltx", {smarts = false})`. An editor draft loaded through `layout_load_text` with `opts.id` does not create smart terrains.

## How do you use points, areas, and routes?

```lua
-- All functions take the layout id; the level defaults to the loaded one.
local p = addons.layout_point("my_mode", "spawn_1")
if p then
  -- p.position is a vector; p.vertex is an AI grid vertex (present on the loaded level)
  db.actor:set_actor_position(p.position)
  utils.debug("[my_addon] start at %.1f %.1f %.1f", p.x, p.y, p.z)
end

-- All areas with the "safe" tag: the player is in the area if closer than radius
for _, a in ipairs(addons.layout_areas("my_mode", nil, "safe")) do
  if db.actor:position():distance_to(a.position) <= a.radius then
    utils.debug("[my_addon] actor is in %s", a.name)
  end
end

-- A layout route: the id for route_follow and props from the .props section
local route, props = addons.layout_route("my_mode", "wave_red")
-- squad is a server squad created by the mode; props.target is the smart terrain from [route@...@wave_red.props]
if route and squad then
  addons.route_follow(squad.id, route, props.target)
end
```

`layout_route` returns `nil, "other_level"` if the route is described for a level other than the loaded one: points are checked against the AI grid of the loaded level.

## How do you add a layout smart terrain?

A layout smart terrain is a regular smart terrain that the base game creates from the file. It lives in the save, gets a stable name, and participates in the simulation as `base`, `camp`, `resource`, `point`, `lair`, or `territory`. It needs coordinates and both vertices (`level_vertex_id`, `game_vertex_id`); the editor takes them from a point on the AI grid.

```ini
[level@l01_escape]
smarts = camp

[smart@l01_escape@camp]
position = -202.0, -19.9, -159.0
level_vertex_id = 123456
game_vertex_id = 789
type = camp
title = st_my_mode_camp
owner = stalker
radius = 30
max_population = 10
jobs = counter
services = trader, mechanic

[job@l01_escape@camp@counter]
kind = generic_point

[service@l01_escape@camp@trader]
job = counter
trade = misc\trade\trade_stalker.ltx

[service@l01_escape@camp@mechanic]
```

```lua
local rec = addons.layout_smart("my_mode", "camp")
local obj = addons.layout_smart_object("my_mode", "camp")
if rec then
  utils.debug("[my_addon] layout smart %s type=%s", rec.name, rec.type)
end
```

- Add the file with the smart terrain to `[gw_level_layouts]` (see above). The same file may stay in `rules.layout`; the duplicate does not create a second smart terrain.
- The stable name will be `gwls_my_mode_l01_escape_camp`. The Faction Editor stores owner and type overrides by this name.
- To populate the point later, leave `owner` empty. In Faction Editor → Bases, select the location pack, assign the owner and point type, then start a new game. Leave both `section` and `faction` empty for a service that follows the owner. Clearing the owner on the map overrides the layout default.
- Assign faction leaders on the Bases tab. Services, including `unik`, cannot use `*_sim_squad_leader` sections. You can station squads at a layout smart terrain. Player start locations are limited to `all.spawn` points because the engine places the player before it creates layout smart terrains.
- In this example the trader receives the `counter` job and the `trade_stalker.ltx` profile. Choose a profile in the HUD or ImGui. For a custom NPC use the `unik` role and specify a squad in `section`. Replace the sample coordinates and vertex IDs with your own export.
- If you only need to inspect the layout without smart terrains, load it with `{smarts = false}`.
- More: "[Layout smart terrains](../../lua_api/#layout-smart-terrains-smart)".

## How do you use a patrol in NPC logic?

An engine patrol is the same path as in the spawn. The layout just adds it when the spawn loads, and after that it is used like a regular one.

**In Lua:**

```lua
-- Check that the engine knows the path (the file is in [gw_patrol_files], the name is not taken)
local name = addons.layout_patrol("my_mode", "my_mode_guard")   -- "my_mode_guard" or nil
if name then
  local path = patrol(name)             -- the engine path object
  -- count() is the number of points, point(i) is the point position (from 0), name(i) is the point name
  for i = 0, path:count() - 1 do
    utils.debug("[my_addon] %s point %d %s", name, i, path:name(i))
  end
end
```

**In NPC logic:** in a `walker` scheme section, the path is set with the `path_walk` key. If the NPC works in a smart terrain, the game prepends `<smart name>_` to the value (`utils.prefix_r_string`), so the path in the layout must be named `<smart>_<value>`. For an NPC outside a smart terrain, the name is taken as is. If there is no path, the log gets: `ERROR: There is no patrol path <name>`.

## How do you outline an area with a bound and catch entry and exit?

A **bound** is a closed area on a level (a camp, an arena, a forbidden area): a polygon by points that has a bottom and a top limit. The base game watches who entered and left it and sends events. What to do with that is up to your addon. A bound forbids nothing and does not restrict NPCs.

**In the editor.** The Bound tool (Tab, `<` / `>` on the panel) works like Route:

- **LMB** places a point after the marked one; **X** deletes a point, and its neighbors join; **Z / X** move the mark along the points; **N** starts a new bound. The line from the marked point to the crosshair also shows the closing leg to the first point.
- A bound is drawn as a closed line on the ground and also as a prism: rings at the bottom and top height and posts at the vertices.
- The "Props" tab: name (lowercase Latin letters, digits, `_`), tags, bottom and top limit. The "Heights by the points" switch computes the limits itself: the lowest point minus 5 m and the highest plus 10 m. As soon as you type a height by hand, it turns off.
- The "Check" tab finds: fewer than 3 points, more than 128 points, a top limit not higher than the bottom, and crossing sides.

**Checking events without leaving the editor.** While "Draft decor in the world" is on in the "Check" tab, the draft is loaded into the base game under the id `<id>__draft`. Subscribe to the events in your addon (below) and walk into the drawn bound, and `layout_bound_on_enter` arrives in the log with `layout_id = "<id>__draft"`. If the game also has the mode layout with the same id loaded, its bounds are tracked too: each entry and exit arrives twice, with `<id>` and with `<id>__draft`. If you shift a bound so that someone ends up outside, an exit with `"move"` arrives.

**In the mode addon.**

```lua
-- The bound drawn in the editor is in the mode layout.ltx: [bound@l01_escape@camp]
local LAYOUT, BOUND = "my_mode", "camp"

-- Entry: the player, a stalker, or a mutant ended up inside the bound. object_id == 0 is the player.
-- reason: "move" (came in), "online" (appeared online already inside),
-- "start" (was inside when tracking began: level entry, a save load).
local function on_enter(layout_id, bound_name, object_id, level_name, reason)
  if layout_id ~= LAYOUT or bound_name ~= BOUND then return end   -- skip other bounds
  if object_id == 0 then
    -- In the log: "[my_addon] player entered camp (start)" after loading a save inside the camp
    utils.debug("[my_addon] player entered %s (%s)", bound_name, reason)
  end
end

-- Exit: reason is "move", "offline", "death", or "unload".
local function on_leave(layout_id, bound_name, object_id, level_name, reason)
  if layout_id ~= LAYOUT or bound_name ~= BOUND then return end
  utils.debug("[my_addon] %s left %s (%s)", tostring(object_id), bound_name, reason)
end

function on_game_start()
  -- Tracking runs only while someone is subscribed to the events
  RegisterScriptCallback("layout_bound_on_enter", on_enter)
  RegisterScriptCallback("layout_bound_on_leave", on_leave)
end

function on_unload()
  -- Unsubscribe: without subscriptions, the base game stops checking bounds
  UnregisterScriptCallback("layout_bound_on_enter", on_enter)
  UnregisterScriptCallback("layout_bound_on_leave", on_leave)
end

-- Queries without a subscription: who is inside now and which bounds the player is in
local ids = addons.layout_bound_objects(LAYOUT, BOUND)           -- {id, ...}, the actor is 0
local here = addons.layout_bounds_at(db.actor:position())        -- {{layout = "my_mode", name = "camp"}, ...}
local in_camp = addons.layout_inside(LAYOUT, BOUND, db.actor)    -- true / false
```

- A layout with a bound is connected like any other: with the `rules.layout` rule of the mode (see above).
- The check runs once per 300 ms (`bound_interval` in `gw_level_layout.ltx`), so an instant pass through a thin bound can be missed.
- After a save loads, everyone inside arrives again with `reason = "start"`: do not hand out anything "for entering" without checking that it was not already handed out.
- `addons.layout_unload` sends an exit with `"unload"` for everyone who was inside, immediately, in the same call.
- If you subscribe when someone is already subscribed to the events, `"start"` does not arrive for those already inside: get the current set through `addons.layout_bound_objects`.
- For the full description of events and functions, see "[Bounds](../../lua_api/#contours-bound)" in `lua_api.md`.

## How do you catch entry into an area and the use of a point?

An **area** (`[area@<level>]`, a circle with a radius) is tracked like a bound: the `layout_area_on_enter` / `layout_area_on_leave` events with the same arguments and reasons. Inside an area means closer than the radius in the plan and from `y - 5` to `y + max(radius, 10)` m in height. A **usable point** is a point with the `use` option: the player aims at it and presses the "Use" key, the base game sends an event, and what to do is up to your addon.

In the editor, a point has three fields on the "Props" tab: "Use" (`use`, the localization string of the tip), "Use radius" (`use_radius`, only in the ImGui window), and "Object" (`prop`, the section or model that will stand on the point). A usable point is drawn as a ring of its radius. The check finds "No translation of the tip" and "No section or model of the object".

```ini
; layout.ltx: a lever with a tip and a model on the point; the entry is after "|": tags, then options
[point@l01_escape]
lever_1 = -200.0, -20.1, -140.0, 0 | gate, use = st_my_lever_on, use_radius = 1.5, prop = dynamics\box\box_wood_01
[area@l01_escape]
camp = -190.0, -20.0, -150.0, 25 | safe
```

```lua
local LAYOUT = "my_mode"
local pulled = false

-- The player (object_id == 0) entered the camp area. In the log: "[my_addon] player entered camp (move)".
local function on_area_enter(layout, area, object_id, level_name, reason)
  if layout ~= LAYOUT or area ~= "camp" or object_id ~= 0 then return end
  utils.debug("[my_addon] player entered %s (%s)", area, reason)
end

-- The use key was pressed on the point under the crosshair. The "[key] text" tip is shown
-- only while someone is subscribed to layout_point_on_use.
local function on_use(layout, point, object_id, level_name)
  if layout ~= LAYOUT or point ~= "lever_1" then return end
  pulled = not pulled
  -- Change the tip on the fly (the strings st_my_lever_on / st_my_lever_off are in the addon localization files)
  addons.layout_point_use(layout, point, {tip = pulled and "st_my_lever_off" or "st_my_lever_on"})
  -- Replace the object on the point (a section or model) or remove it: nil
  addons.layout_point_prop(layout, point, pulled and "dynamics\\box\\box_metall_01" or nil) -- nil: bring back the object from the file
  utils.debug("[my_addon] lever pulled = %s", tostring(pulled))
end

function on_game_start()
  RegisterScriptCallback("layout_area_on_enter", on_area_enter)
  RegisterScriptCallback("layout_point_on_use", on_use)
end

function on_unload()
  UnregisterScriptCallback("layout_area_on_enter", on_area_enter)
  UnregisterScriptCallback("layout_point_on_use", on_use)
end
```

- Changes made by `layout_point_use` and `layout_point_prop` are not saved: they live until the layout is unloaded or the Lua state ends (a save load). After a load, set them again. `layout_point_use(id, name, false)` turns the point off, and `nil` returns it to the state from the file.
- More events: `layout_point_on_focus(layout, point, focused, level)` fires when the crosshair comes to a point or leaves it (for example, to highlight an object). The other `key = value` pairs from the tail of a point are in `addons.layout_point(id, name).opts`.
- The point search runs once per `use_interval` ms (`100` by default), and areas are checked once per `bound_interval` ms (`300`); both are in `[gw_layout_settings]`.
- Point objects (`prop`) go into the layout `requires`, like regular decor.
- For details, see "[Areas: entry and exit](../../lua_api/#areas-enter-and-leave)" and "[Usable points](../../lua_api/#usable-points-use-and-an-object-on-a-point-prop)" in `lua_api.md`.

## How do you make decor?

The `[decor@<level>]` entry holds: a section, `x, y, z`, a heading, a pitch, and a bank in radians, and after `|`, your own model (`visual`) and a lift above the point (`lift`). The `gw_layout_decor` (a crate you can stand on) and `gw_layout_decor_walkable` (NPCs pass through it, for low decor) sections come with the base game. For a section of another class (a `gwd_base_building` decor type, `physic_object`), the base game takes only the model and puts it on `gw_layout_decor`: such decor also does not go into the save. Sections and models from another addon have their ids go into the layout `requires` (the editor writes them itself; see "How do you specify the decor addons?" below).

- Decor is temporary objects that are created near the actor and removed when the actor moves away (a radius of 120 m plus a 30 m margin). **Decor does not go into the save**: the layout file is the only source, so an edit to the file is visible in old saves too.
- If you need to react to an object appearing (set up light, attach logic), use `on_decor` in `addons.layout_load(file, {on_decor = function(obj, info) ... end})`.
- To turn display on and off: `addons.layout_decor_enable("my_mode", false)`.
- An entry that did not appear "sleeps": the log has one warning per level, `streamer: N decor record(s) of <level> sleep: no_floor 2` (the reasons are `no_floor`, no floor under the entry; `unknown_section`; and `create_failed`).

## How do you specify the decor addons?

If decor has sections or models from other addons, then for a player without those addons, such decor "sleeps". The layout and the mode must know which addons are needed.

**What the editor does.** On export, it finds the decor addons itself and writes them into `requires`. It learns the addon of a section through `addon_lua.section_owner` and the addon of a model through `addon_lua.file_owner`. On an old engine without these functions, the editor guesses: a type from `[gwd_bb_types]` means `gwd_base_building`, and a model `meshes\<addon id>\...` means that addon. Addons that you typed by hand into the "Required addons" field stay in `requires` too. The ones found by decor are written by the editor under a separate key, `requires_auto`.

**Where you can see it.** On the "File" tab of the panel there are lines "Decor of addons: X (N), … / In addon.ltx of the mode: depends = …". N is how many decor entries belong to the addon.

**What the author does.** Put these addons into `[addon] depends` of the mode's `addon.ltx`.

```ini
; addon.ltx of the mode
[addon]
id      = my_mode
; the decor addons: the line from the panel hint "In addon.ltx of the mode: depends = ..."
depends = gwd_base_building
```

```ini
; layout.ltx, the editor export
[layout]
format = 2
id     = my_mode
levels = l01_escape
; editor comment: which addons and how many decor entries each has
; decor of addons: gwd_base_building (5), my_decor_pack (2) - put them into [addon] depends of the mode
; requires: the addons of the layout, found by decor and typed by the author
requires = gwd_base_building, my_decor_pack
; requires_auto: which of requires the editor found by decor (for the editor only, the base game does not read it)
requires_auto = gwd_base_building, my_decor_pack
```

**What a player without the addon sees.**

- If the addon is in `depends`, the engine does not enable the mode: it becomes `failed` with the reason `missing dependency '<id>'`.
- If the addon is not in `depends` but is in `requires`, the mode starts. When it loads the layout, the base game checks each addon from `requires`: it must be running (`addon_lua.addons()`: `state == "active"`; on an engine without the list, its Lua part is loaded). For the missing ones, the log gets the warning `[layout] my_mode: needs the addons X, Y - their decor sections may sleep`, and the player sees a notification "Missing addons" once per Lua state (the strings `st_gw_layout_missing_title` / `st_gw_layout_missing_text`). The decor of those addons does not appear.

## Common mistakes

| Symptom | Cause |
|---|---|
| `[layout] no layout file ...` | a wrong path: it is from `$game_config$` (without `gamedata\configs\`) |
| `[layout] ...: [layout] id is missing or not [a-z0-9_]` | `[layout]` has no `id`, or it has invalid characters |
| `layout_patrol` returns `nil` | the file is not written in `[gw_patrol_files]`, the path was rejected (the name is taken), or the addon with the patch is disabled; look for `* [GW] patrol paths` in the log |
| draft paths are not visible to NPCs | `level.patrol_paths_load` makes runtime paths: NPCs that already took a path do not re-read it, and the paths disappear after the game loads |
| `layout_route` returns `nil, "other_level"` | the route is for a level other than the loaded one |
| a smart terrain was not created | the file is not in `[gw_level_layouts]` or the active `rules.layout`, `level_vertex_id` / `game_vertex_id` are wrong, the vertex belongs to another level or another location pack |
| decor did not appear | the entry sleeps (the reason is in the log), the layout was loaded with `decor = false`, or the player is farther than 120 m |
| `format N is newer than 2 of this game - not loaded` | the file was made for a newer layout format |

For mode rules in general, see "[Mode rules](../../lua_api/#mode-rules-rules)". For routes, see "[Routes](../../lua_api/#routes-addonsroute_)". For patrol paths in Lua, see "[Patrol paths from ltx](../../lua_api/#patrol-paths-from-ltx-levelpatrol_paths_load-patrol_path_remove-patrol_path_is_runtime)".
