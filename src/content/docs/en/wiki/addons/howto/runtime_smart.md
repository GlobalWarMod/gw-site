---
title: "How to: a smart terrain from an addon"
description: "An addon places its own smart terrain in a running game, such as a base, a camp, or a lair where there was none, without a location pack and without engine changes: alife():create of its own smart section, NPC jobs…"
sidebar:
  label: "A smart terrain from an addon"
  order: 98
importedUpdated: 2026-11-15
---

An addon places its own smart terrain in a running game, such as a base, a camp, or a lair where there was none, without a location pack and without engine changes. It uses `alife():create` of its own smart section, NPC jobs without patrol paths (points of the `beh` scheme), and a smart terrain record in the addon save. Below is a step-by-step recipe using the `my_bases` addon (a player camp) as an example. For the function reference, see "[Smart terrains created at runtime](../../lua_api/#smart-terrains-created-at-runtime)".

> **Status.** The base game extension points were checked by reading the code and by a smoke test of the Lua outside the game; they were not checked in the game. Some features work only after a rebuild: `level.game_vertex_id`, `game.world2ui`, and `level.draw_*` need the engine, and the smart terrain type by `sim_props` needs the `gw_eoc` plugin. A complete working example is the `gwd_base_building` addon (`gwd_base_building_smarts*.script`).

## What do you get, and what not?

| What | How |
|---|---|
| the smart terrain type in the simulation (base, camp, lair) | the `sim_props` key of the smart section + a DLTX patch of `simulation_objects_props.ltx` |
| creation | `alife():create(<section>, pos, lvid, gvid)` from Lua |
| the radius and population of a specific smart terrain | the `smart_terrain_on_read_params` event |
| NPC jobs | the `gulag_general` job provider: point jobs of the `beh` scheme (guard, rest, sleep, sniper, patrol by points, shelter during a surge) |
| saving | the engine saves the smart terrain object (NPCs on jobs, the owner); the smart terrain record (the "passport": jobs, radius, title) is saved by the addon in its `m_data` |
| removal | `smart_terrain.release_runtime_smart(se)` |
| a shelter from a surge | the area `surge_manager.register_cover_area` |
| where the squads of a smart terrain appear | the spawn point provider `smart_terrain.register_spawn_point_provider` (without it, the center of the smart terrain) |
| the title in the PDA and in the news | the title provider `utils.register_smart_title_provider` |
| the owner, capture, spawn of defense and attacks | standard: the smart terrain is a regular one, `sim_smart.set_owner`, `gw_eoc` |

What you **cannot** do without engine changes (they do not exist yet; `level.game_vertex_id` is already in the engine code and works after the engine is rebuilt, see "[Graph vertex](../../lua_api/#graph-vertex-levelgame_vertex_id)"):

- patrol paths in smart terrain jobs: `walker` / `camper` / `sleeper` / `patrol` jobs by paths. A smart terrain from an addon has only `beh` points. You can already add the paths themselves from ltx (`level.patrol_paths_load`, DLTX `![gw_patrol_files]`, see "[Patrol paths from ltx](../../lua_api/#patrol-paths-from-ltx-levelpatrol_paths_load-patrol_path_remove-patrol_path_is_runtime)"), but smart terrain jobs do not use them;
- your own smart terrain name: the name is the section and the id, and everything the game looks up "by name" (paths, smart covers, campfires `<smart>_campfire_<n>`, terrain masks) is not found;
- the shape of a smart terrain: `npc_in_zone(<smart>)` and restrictions by smart terrain do not work, and squads arrive only by `arrive_dist`;
- smart covers and animpoints with your own name.

Do you just need a player base rather than your own mechanism? The `gwd_base_building` addon has a public API: `gwd_base_building.smart_create{type, pos, radius, title, player}`, `smart_job_add` (and squad spawn points), `smart_cover_set`, `register_smart_job_kind` (your own job kinds), access (`smart_access`, `register_smart_access_condition`), prices (`smart_prices`), and the events `gwd_bb_on_smart_created` / `gwd_bb_on_smart_removed` / `gwd_bb_on_smart_jobs`. For how to use them, see "[How do you get by with the Base building addon?](#how-do-you-get-by-with-the-base-building-addon)" below; for the full list, see the addon README. An addon with `depends = gwd_base_building` does not need to write anything else.

## How do you describe a smart terrain type?

A smart terrain section is a descendant of `smart_terrain` from `system.ltx`: the class `SMRTTRRN`, and all "this is a smart terrain" checks (`IsSmart`, the `gw_eoc` smart terrain registry) work unchanged. You do not need your own class.

```ini
; gamedata\configs\mod_system_my_bases.ltx - a DLTX patch of the system.ltx tree
[my_bases_smart_camp]:smart_terrain
; spawn ini of the new object: the engine copies the TEXT of this file into the object and stores it in the save
custom_data = my_bases\smart_custom.ltx
; the type in the simulation: sections of misc\simulation_objects_props.ltx, comma separated, the first existing one is taken
; (your own from the addon patch, then the base type template - if the patch did not apply)
sim_props   = my_bases_props_camp, default_camp
```

```ini
; gamedata\configs\my_bases\smart_custom.ltx - custom_data of the smart terrain
[smart_terrain]
cfg = my_bases\smart_cfg.ltx    ; the parameters file, a path from gamedata\configs
```

```ini
; gamedata\configs\my_bases\smart_cfg.ltx - parameters common to all smart terrains of the section
[smart_terrain]
max_population = 4     ; squads on the smart terrain; the event (below) sets its own value for a specific smart terrain
arrive_dist    = 30    ; m: a squad closer to the center has "arrived"; 26 by default
; [exclusive] is not needed: the addon provider gives the jobs (the reason is in the reference)
```

- New files are UTF-8 without BOM. `custom_data` is read when the object is created: if you change the file, new smart terrains get the new text, and the existing ones keep the saved one.
- If `cfg` is missing or the path is wrong, the smart terrain is `disabled` with no jobs, and the log has `ERROR!: smart_terrain: no configuration file defined in spawn ini for <name>` or `ERROR: There is no configuration file [...]`.
- The name of the future smart terrain is the section and the id: `my_bases_smart_camp12345`. For a terrain mask by such a name there is no warning (`sim_props` silences it), and the NPCs of the smart terrain are not restricted by terrain.

## How do you set a smart terrain type in the simulation?

The addon adds the props section from `sim_props` with a DLTX patch of the `misc\simulation_objects_props.ltx` file. Inherit the base type template `default_<type>` (`default_base`, `default_camp`, `default_territory`, `default_resource`, `default_point`, `default_lair`): this way the smart terrain gets all `[default]` flags (which factions and mutants can come) and the `max_population` of its type.

```ini
; gamedata\configs\misc\mod_simulation_objects_props_my_bases.ltx - a DLTX patch of simulation_objects_props.ltx
[my_bases_props_camp]:default_camp    ; the "camp" type: camp = 1, max_population = 10, the [default] flags
sim_avail = true                      ; the smart terrain is available to the simulation (squads can choose it as a target)
; leave surge at 0, as in [default]: a smart terrain with surge > 0 is a surge shelter for ALL squads.
; The addon gives its own shelter to the smart terrain object (below, "How do you make a surge shelter?")
```

- The type in Lua (`simulation_objects.get_props`) and in the `gw_eoc` plugin (squad spawn, limits by type, owners) is looked up by one rule. **The plugin needs a rebuild** with the `sim_props` rule; until then it takes props by the smart terrain name, which gives `[default]`.
- According to the code, the patch applies both to the Lua `ini_file` and to the plugin `ini_open`: both open the file for reading only, and the engine applies `mod_*.ltx` to such reading (not checked in the game). If the patch did not apply, the fallback `default_camp` from `sim_props` is used.
- Check: `simulation_objects.sim_props_of(se)` gives the name of the found section. If no section exists, the log has `simulation_objects: sim_props = ... names no section of misc\simulation_objects_props.ltx: the props of the name are used`.

## How do you create a smart terrain in the game?

`alife():create` of a smart terrain calls its `on_before_register` and `on_register` **inside itself**: the smart terrain builds its parameters, type, and jobs before `create` returns the object. So the addon puts the record of the new smart terrain into `pending` before the call, and the event subscriber and the job provider find it there by section. Inside `create`, the object id is already assigned, and the record is bound to it at once.

```lua
-- gamedata\scripts\my_bases.script - smart terrains of the my_bases addon: records, creation, jobs, save, removal
local SECTION = "my_bases_smart_camp"   -- the smart terrain section (mod_system_my_bases.ltx)
local SAVE_KEY = "my_bases"             -- the addon key in the save m_data

local recs = {}      -- [uid] = a smart terrain record (the "passport"): parameters, jobs, shelter, and title are built from it
local by_id = {}     -- [ALife id of the smart terrain] = the record
local next_uid = 1   -- the uid of the next record; not repeated within a save
local pending = nil  -- the record of the smart terrain being created right now (inside alife():create)

-- The record by a server object: a standing or a being-created one. nil: not our smart terrain
function passport_of(smart)
  if smart:section_name() ~= SECTION then
    return nil                            -- smart terrains of the game and of other addons
  end
  local rec = by_id[smart.id]
  if rec then
    return rec
  end
  if pending and pending.id == nil then
    -- the first call inside alife():create (on_before_register): the object id is assigned, create has not returned yet
    pending.id = smart.id
    by_id[smart.id] = pending
    return pending
  end
  return nil                              -- our smart terrain without a record (for example, the Lua save is lost)
end

-- The graph vertex for an AI grid vertex: by the cross table (an engine with level.game_vertex_id) or the actor vertex (rough, but the same level)
local function game_vertex_of(lvid)
  if level.game_vertex_id then
    local gvid = level.game_vertex_id(lvid)
    if gvid < MAX_U16_TYPE_SIZE then
      return gvid
    end
  end
  return db.actor:game_vertex_id()
end

-- Creates a smart terrain at the point pos (a vector) of the actor's level, radius radius, m. The ALife id of the smart terrain, or nil and the reason
function create(pos, radius)
  if pending then
    return nil, "busy"                    -- a call from inside another create
  end
  if not alife():has_enough_ids(1000) then
    return nil, "no_ids"                  -- the smart terrain needs ids for the squads that will come to it too
  end
  local lvid = level.vertex_id(pos)       -- the AI grid vertex under the point
  if lvid >= MAX_U32_TYPE_SIZE then
    return nil, "no_ai"                   -- outside the AI grid: NPCs will not get there
  end
  local rec = {
    uid = next_uid, id = nil,             -- the id appears inside create
    level = level.name(), x = pos.x, y = pos.y, z = pos.z,
    radius = radius,                      -- becomes the arrive_dist of the smart terrain
    title = nil,                          -- the player's text; nil is a translation string with a number
    jobs = {}, next_juid = 1,             -- jobs and the number of the next job
    cover = nil                           -- the surge shelter {x, y, z, r}
  }
  next_uid = next_uid + 1
  pending = rec
  -- inside: on_before_register (read_params -> smart_terrain_on_read_params, props by sim_props, SIMBOARD)
  -- and on_register (load_jobs -> the job provider). Both find the record through pending
  local se = alife():create(SECTION, pos, lvid, game_vertex_of(lvid))
  pending = nil
  if not se then
    if rec.id then
      by_id[rec.id] = nil
    end
    return nil, "create_failed"
  end
  rec.id = se.id
  by_id[se.id] = rec
  recs[rec.uid] = rec
  sim_smart.set_owner(se, get_actor_faction())   -- the smart terrain belongs to the player's faction; the spawn of defense is gw_eoc
  utils.debug("[addon:my_bases] smart %s [%s] created, uid %s", se:name(), se.id, rec.uid)
  return se.id
end
```

- The point must be on the AI grid of the actor's level: `level.vertex_id` exists only for the current level. Place the smart terrain on the actor's level and not right next to other smart terrains (do your own distance check, like `min_dist_to_smart` in `gwd_base_building`).
- `gvid` decides which level the smart terrain is on and when a squad has "arrived". Without an engine with `level.game_vertex_id` (**a rebuild is needed**), it is the actor's vertex: this is fine if the actor stands nearby.
- You must not call `create` inside the registration of another object (`on_register`, a job provider, a `smart_terrain_on_read_params` subscriber). Create the objects the smart terrain needs (smart covers, restrictors) before it.
- A Lua error in the provider or the subscriber breaks the creation in the middle of registration, so keep them simple.
- To test in a build without `MASTER_GOLD`: the console `run_string my_bases.create(db.actor:position(), 20)`.

## How do you set the radius and population of your smart terrain?

The cfg gave the common values, and the `smart_terrain_on_read_params` subscriber sets the values of the specific smart terrain. The event arrives for every smart terrain: when a save loads, from `STATE_Read` (before `on_register`), and at creation, from `on_before_register`.

```lua
-- (my_bases.script, continued) The parameters of your own smart terrain from the record
local function on_read_params(smart)
  local rec = passport_of(smart)          -- nil: another's smart terrain or the record is lost: the cfg values stay
  if not rec then
    return
  end
  smart.arrive_dist = rec.radius          -- the arrival radius = the radius the player chose, m
  smart.max_population = 4                -- how many squads the smart terrain accepts
end
```

When a save loads, the records are already in place: the scripts' `load_state` runs before the save objects are read and before their `on_register`.

## How do you give a smart terrain jobs?

Gulag jobs are looked up by the smart terrain name, and our smart terrain has none. The jobs come from a provider, `gulag_general.register_job_provider`: on every `load_jobs`, it appends its own sections to the smart terrain logic text. A job without paths is the `beh` scheme (`axr_beh.script`): the points are set by coordinates right in the line.

| Job | The animation at the point | The point format | The game type and precondition |
|---|---|---|---|
| guard | `guard` | `pos:x,y,z look:x,y,z` | 25, `safe_job_guard` |
| patrol by 2–16 points | `guard` (a short stop) | `pt1`…`ptN`, `path_end = loop` or `reverse` | 25, `safe_job_patrol` |
| sleep | `sleep` | `pos:… look:…` | 10, `safe_job_sleeper` (at night) |
| sitting rest | `sit_ass` | `pos:x,y,z animpoint:x,y,z,dx,dy,dz`: an animation at the point without a smart cover, `(dx, dy, dz)` is where it faces | 15, `animpoint` |
| sniper | `hide` | `pos:… look:…` | 30, `sniper` |
| take shelter in a surge | `hide` | `pos:… look:…` + `cover_pos` on the job | 60, `surge` |

The point line is `pt<N> = <delay, ms>,<animation> | <coordinates>`. The point must be on the AI grid: `beh` looks for the vertex `level.vertex_id(pos)`.

```lua
-- gamedata\scripts\my_bases_jobs.script - the job logic text of my_bases smart terrains (the beh scheme, without paths)
TYPE_GUARD = gulag_general.FIRST_ADDON_JOB_TYPE_ID   -- 100: guard. Type numbers are set once and forever
TYPE_REST = TYPE_GUARD + 1                           -- 101: sitting rest
TYPE_PATROL = TYPE_GUARD + 2                         -- 102: patrol by points
TYPE_SURGE = TYPE_GUARD + 3                          -- 103: take shelter during a surge

-- The common section of beh jobs: a copy of [beh@general] from configs\beh_gulag_jobs.ltx.
-- The smart terrain logic is a separate ini (create_ini_file): it inherits only the sections of its own text
HEADER = table.concat({
  "[beh@my_bases_general]",
  "behavior_state = beh_move",
  "target = waypoint",
  "walk_dist = 100",
  "jog_dist = 220",
  "wait_anim = guard",
  "walk_anim = patrol",
  "jog_anim = patrol",
  "run_anim = rush",
  "delay_anim = guard",
  ""
}, "\n")

-- A number for a beh point: with a dot and WITHOUT an exponent. After "pos:" the parser takes characters that are not letters,
-- so "1e-05" breaks off at "e", and the point breaks
local function f(v)
  return string.format("%.3f", v)
end

-- A record point: {x, y, z, dx, dz}, (dx, dz) is the unit look direction
-- "pos:x,y,z look:x,y,z": stand at the point and look 3 m ahead at eye height
local function pos_look(pt)
  return "pos:" .. f(pt.x) .. "," .. f(pt.y) .. "," .. f(pt.z) ..
    " look:" .. f(pt.x + pt.dx * 3) .. "," .. f(pt.y + 1.5) .. "," .. f(pt.z + pt.dz * 3)
end

-- "pos:x,y,z animpoint:x,y,z,dx,dy,dz": an animation at the point itself, facing (dx, 0, dz)
local function pos_anim(pt)
  local xyz = f(pt.x) .. "," .. f(pt.y) .. "," .. f(pt.z)
  return "pos:" .. xyz .. " animpoint:" .. xyz .. "," .. f(pt.dx) .. ",0," .. f(pt.dz)
end

-- A job from one point: [logic@name] picks the scheme, [beh@name] is its point
local function one_point(name, anim, point)
  return table.concat({
    "[logic@" .. name .. "]",
    "active = beh@" .. name,
    "",
    "[beh@" .. name .. "]:beh@my_bases_general",
    "meet = meet@generic_lager",               -- meeting the actor: the section is at the start of every smart terrain's logic
    "pt1 = 60000," .. anim .. " | " .. point,  -- 60 s at the point with the animation, then beh checks the point again
    "path_end = loop",
    ""
  }, "\n")
end

-- The text of the job job under the name name, the job type, and (optionally) its extra fields
function build(name, job)
  if job.kind == "patrol" then
    local lines = {
      "[logic@" .. name .. "]",
      "active = beh@" .. name,
      "",
      "[beh@" .. name .. "]:beh@my_bases_general",
      "meet = meet@generic_lager"
    }
    for i, pt in ipairs(job.pts) do
      lines[#lines + 1] = "pt" .. i .. " = 3000,guard | " .. pos_look(pt)   -- a 3 s stop at each point
    end
    -- loop: after the last point to the first; reverse: back along the same way
    lines[#lines + 1] = "path_end = " .. (job.reverse and "reverse" or "loop")
    lines[#lines + 1] = ""
    return table.concat(lines, "\n"), TYPE_PATROL
  end
  local pt = job.pts[1]
  if job.kind == "rest" then
    return one_point(name, "sit_ass", pos_anim(pt)), TYPE_REST
  elseif job.kind == "surge" then
    -- cover_pos: the job point for the shelter check during a surge; without it, the smart terrain center is checked
    return one_point(name, "hide", pos_look(pt)), TYPE_SURGE, {cover_pos = vector():set(pt.x, pt.y, pt.z)}
  end
  return one_point(name, "guard", pos_look(pt)), TYPE_GUARD
end

-- Job types: priorities and preconditions like the game's own such jobs (gulag_general.job_info_by_job_type_id)
function register_types()
  local o = "my_bases"                         -- the owner: the same owner can re-register the id
  gulag_general.register_job_type(TYPE_GUARD, {prior = 25, precondition = "safe_job_guard", owner = o})
  gulag_general.register_job_type(TYPE_REST, {prior = 15, precondition = "animpoint", owner = o})
  gulag_general.register_job_type(TYPE_PATROL, {prior = 25, precondition = "safe_job_patrol", owner = o})
  -- only during a surge and above all other jobs, like the game's surge jobs
  gulag_general.register_job_type(TYPE_SURGE, {prior = 60, precondition = "surge", owner = o})
end
```

The provider is in `my_bases.script`:

```lua
-- (my_bases.script, continued) The job provider: gulag_general.load_job calls it for EVERY smart terrain of the game
local function job_provider(smart, gname, add)
  local rec = passport_of(smart)
  if not rec then
    return                                     -- not our smart terrain: exit at once, add nothing
  end
  add(nil, my_bases_jobs.HEADER)               -- text only: the common section the jobs inherit from
  for _, job in ipairs(rec.jobs) do
    -- the name from the job number in the record: the same on every load. An NPC from the save finds the job by this name
    local name = gname .. "_my_bases_" .. job.juid
    local text, type_id, extra = my_bases_jobs.build(name, job)
    local entry = {section = "logic@" .. name, job_type_id = type_id}
    if extra then
      entry.cover_pos = extra.cover_pos        -- a job field: surge_manager.job_in_surge_cover reads it
    end
    add(entry, text)                           -- kind is not set: a job for stalkers
  end
end
```

- **Section names are deterministic.** An NPC from the save looks for a job by the saved section name. The job number (`juid`) is stored in the record and is not reused; a number by position in the array would point at someone else's job after a job is removed.
- The provider does not create or remove objects (`load_job` runs inside `on_register`) and does not call `alife():create`.
- The ALife task of a point job is the center of the smart terrain. Online NPCs go to the job point, and offline NPCs stand at the smart terrain's graph vertex.
- The `point_job` type (the default) is the only one that works without paths and smart covers.

### Where does an NPC look at a job?

The direction of a job is the `look` of `beh` (a point 3 m ahead) and the `animpoint` direction (for sitting animations). Both are built from one vector `(dx, dz)` of the point, so a guard, a sniper, and someone sitting by a fire all look the same way.

If the player places a job while looking at a point, the default direction is **where the camera looks**: the horizontal part of `device().cam_dir`. You must not turn it by 180°: that is "facing the player", which is how decor is placed, but an NPC on a job would stand with its back to where the player aimed.

```lua
-- The direction of a new job: where the player looks (the horizontal part of the view), turned left by turn radians
local function job_dir(turn)
  local d = device().cam_dir
  local h = math.atan2(-d.x, d.z) + (turn or 0)  -- heading: forward = (-sin h, cos h) matches (d.x, d.z)
  return -math.sin(h), math.cos(h)               -- (dx, dz) for the point record
end
```

Show the direction during placement, for example as a line of 2–3 particle markers from the point forward by 1–2 m. A number is hard to read: "37°" tells the player nothing, while "northeast" or "along the view" is clearer. This is how it is done in the Base building addon (the "Smart" mode, the jobs submode): the heading follows the camera, Q / E turn it left / right from the view, and the marker line goes from the point under the crosshair and from the points of the already placed jobs of the selected smart terrain.

## How do you change jobs on a live smart terrain?

Write the job into the record and rebuild the jobs of the smart terrain: `se:reload_jobs()` resets the counters and NPC jobs, calls `load_jobs` again (and the provider with it), and hands out jobs at once. Online NPCs get logic from the new text.

```lua
-- (my_bases.script, continued) The jobs of the record's smart terrain anew, if it stands
local function reload(rec)
  local se = rec.id and alife_object(rec.id)
  if se and se.reload_jobs then
    se:reload_jobs()    -- false: the smart terrain is not on the actor's level - the jobs are built when the level loads
  end
end

-- Adds a job: kind is "guard", "rest", "patrol", "surge"; pts are points {x, y, z, dx, dz} on the AI grid.
-- The job number or nil
function job_add(uid, kind, pts, reverse)
  local rec = recs[uid]
  if not rec then
    return nil
  end
  local copy = {}
  for i, p in ipairs(pts) do
    -- the record holds only numbers: it goes into the save (a vector cannot be saved in m_data)
    copy[i] = {x = p.x, y = p.y, z = p.z, dx = p.dx, dz = p.dz}
  end
  local job = {juid = rec.next_juid, kind = kind, pts = copy, reverse = reverse == true}
  rec.next_juid = rec.next_juid + 1           -- numbers are not reused: the section name is unambiguous
  rec.jobs[#rec.jobs + 1] = job
  reload(rec)
  return job.juid
end

function job_remove(uid, juid)
  local rec = recs[uid]
  if not rec then
    return false
  end
  for i = #rec.jobs, 1, -1 do
    if rec.jobs[i].juid == juid then
      table.remove(rec.jobs, i)
    end
  end
  reload(rec)
  return true
end
```

## How do you make a surge shelter?

Without a shelter, the garrison dies in the first surge. The standard shelters are the named restrictors of `surge_manager.ltx`; an addon uses an **area**: a sphere or a box, checked by geometry, and it works for offline NPCs too. You need three things:

1. the area `surge_manager.register_cover_area`: register it **again on every load** (`surge_manager` keeps areas only in memory);
2. `props.surge = 1` on the smart terrain object with the area: squads of a smart terrain with `surge <= 0` die in a surge in any case. In the props section, `surge` is left at `0`; otherwise the smart terrain would become a shelter for all squads;
3. a surge job (`kind = "surge"`) with a point inside the area: during a surge it is above all jobs, and NPCs run to it.

```lua
-- (my_bases.script, continued) The area name: one per record, with the addon prefix
local function cover_id(rec)
  return "my_bases_cover_" .. rec.uid
end

-- Registers the record's area (if the smart terrain stands and a shelter is set)
local function register_cover(rec)
  if not (rec.cover and rec.id) then
    return
  end
  local ok, reason = surge_manager.register_cover_area({
    id = cover_id(rec),                          -- the same id replaces the old area
    level = rec.level,                           -- the level name of the smart terrain
    pos = {x = rec.cover.x, y = rec.cover.y, z = rec.cover.z},
    radius = rec.cover.r                         -- a sphere, m; a box: box = {x = 4, y = 2, z = 6, yaw = 0.5}
  })
  if not ok then
    utils.warn("[addon:my_bases] cover %s not registered: %s", rec.uid, reason)
  end
end

-- props.surge of the object follows the shelter. props are built when the object registers: call after creation
-- and on every load
local function sync_surge(rec)
  local se = rec.id and alife_object(rec.id)
  if se and se.props then
    se.props.surge = rec.cover and 1 or 0
  end
end

-- The smart terrain shelter: a sphere of radius r around pos. Place it under a roof and so that the sphere covers the smart terrain's graph vertex
function cover_set(uid, pos, r)
  local rec = recs[uid]
  if not rec then
    return false
  end
  rec.cover = {x = pos.x, y = pos.y, z = pos.z, r = r}
  register_cover(rec)
  sync_surge(rec)
  return true
end
```

- An actor in the area counts as being in shelter. The "take shelter" quest mark still leads to the nearest standard restrictor: the area has no object (not done yet).
- ALife keeps offline NPCs at the smart terrain's graph vertex, not at the job point: an area that does not cover it will not save an offline garrison.
- To check a point: `surge_manager.get_surge_manager():pos_in_cover(pos, level.name())` checks the standard shelters first, then the areas.

## Where do the squads of a smart terrain appear?

At the center of the smart terrain: that is what `sim_squad_scripted:create_npc` does (`spawn_point = self` by default), and `simulation_board:create_squad` creates all squads of a smart terrain, both the `gw_eoc` defense and the ones bought in a dialog. If the player's smart terrain stands by a wall or in a building, the center may end up in a wall, and NPCs get stuck. Your own point comes from the **spawn point provider** of the base game, `smart_terrain.register_spawn_point_provider` (the contract is in "[Lua API: squad spawn points](../../lua_api/#squad-spawn-points)").

1. The player places points (your own "job" without logic): save in the smart terrain record the position **and the AI grid vertex**. The provider is called even when the player is on another level, and `level.vertex_id` exists only for the actor's level.
2. Take the position from the vertex itself, `level.vertex_position(lvid)`: the ray hit point may be on a roof above the vertex.
3. The provider returns a random point of its own smart terrain; for other smart terrains and for a smart terrain without points, it returns `nil` (the center, as before).

```lua
-- (my_bases.script, continued) A spawn point: an AI grid vertex inside the smart terrain radius.
-- The record holds only numbers: {x, y, z, lvid} (the record goes into the save)
function spawn_add(uid, pos)
  local rec = recs[uid]
  if not rec then
    return false
  end
  local lvid = level.vertex_id(pos)             -- the actor's level only: the player places it, and the player is here
  if lvid >= MAX_U32_TYPE_SIZE then
    return false                                -- outside the AI grid: a squad cannot be created at such a point
  end
  local vp = level.vertex_position(lvid)        -- exactly on the vertex, not at the ray point
  rec.spawns = rec.spawns or {}
  rec.spawns[#rec.spawns + 1] = {vp.x, vp.y, vp.z, lvid}
  return true                                   -- no need to rebuild jobs: this is not a gulag job
end

-- The provider: simulation_board:create_squad asks it once per squad, and the squad and its NPCs appear at this point
local function spawn_point_provider(smart, squad_section)
  local rec = passport_of(smart)
  if not rec or not rec.spawns or #rec.spawns == 0 then
    return nil                                  -- another's smart terrain or one without points: the smart terrain center
  end
  local pt = rec.spawns[math.random(#rec.spawns)]
  utils.debug("[addon:my_bases] squad %s appears at %.1f, %.1f, %.1f", squad_section, pt[1], pt[2], pt[3])
  -- the smart terrain graph vertex: the points are inside its radius, the same level
  return vector():set(pt[1], pt[2], pt[3]), pt[4], smart.m_game_vertex_id
end
```

- Game data takes priority over the provider: `spawn_vid` and `spawn_point` (not `self`) in the squad section or the smart terrain cfg, and the waves of the Survival mode (`origin`) work as before.
- The provider does not create or remove objects: it works inside squad creation.
- In `gwd_base_building`, this is the "Spawn point" job kind (`kind = "spawn"`, up to 4 points per smart terrain by default, its own price); for the smart terrains of that addon, you do not need your own provider.

## How do you show your own title?

The player sees the smart terrain title in the PDA (the mark, the squad tooltip "Position" and "Target", the factions tab, orders), in the HUD (the title under the capture bar in the top right corner), in the news, dialogs, and quests. The base game gets it through `utils.smart_title(smart)` (for the full list of places, see "[Lua API: the smart terrain title](../../lua_api/#smart-terrain-name-utilssmart_title)"). Without a provider, it is a translation of the name, that is, the technical `my_bases_smart_camp12345`.

```lua
-- (my_bases.script, continued) The title: the player's text from the record or a translation string with a number
local function title_provider(smart)
  local rec = passport_of(smart)
  if not rec then
    return nil                                   -- not our smart terrain
  end
  return rec.title or strformat(game.translate_string("st_my_bases_camp_title"), rec.uid)
end
```

```xml
<!-- gamedata\configs\text\rus\st_my_bases.xml (and eng) -->
<string id="st_my_bases_camp_title">
    <text>Лагерь игрока №%s</text>
</string>
```

A title the player typed is the player's text, not a script string: do not move it into the translation.

### How do you let the player rename a smart terrain?

1. The input window is a `CUIScriptWnd` with a `CUIEditBox` (samples in the base game: `ui_itm_backpack.script` for a stash caption, `ui_save_dialog.script`). OK / Cancel, Enter is OK, Esc is Cancel; the markup is in `configs\ui\<file>.xml` and `<file>_16.xml`.
2. Limit the length **in bytes**: the engine input field buffer is in bytes (`max_symb_count` in XML), and a Cyrillic letter in UTF-8 is 2 bytes. To cut without breaking a character, use `utils.utf8_truncate_bytes(text, max_bytes)`; `string.sub` cuts in the middle of a letter.
3. Clean the text: control characters and `%` (the title is substituted into PDA and news texts), and spaces at the edges (`utils.trim`). For an empty field, return the default title.
4. Write the text into the smart terrain record (it is saved, see below) and update the mark: `sim_smart.show_smart(se)`. Other places pick up the new title through the provider the next time they are shown.
5. An item in the menu of a PDA map mark is `pda_pda_flagger.register_menu_provider` ("[Lua API: items in the map mark menu](../../lua_api/#items-in-the-pda-map-marker-menu)").

```lua
-- Write the title from the player: cleaning, a limit in bytes, empty means the default title
function set_title(id, text)
  local rec = passports[id]
  if not rec then
    return false
  end
  local s = string.gsub(text or "", "%c", " ")   -- line breaks, tabs
  s = string.gsub(s, "%%", "")                   -- "%" would break strformat in whoever substitutes the title
  s = utils.trim(utils.utf8_truncate_bytes(utils.trim(s), 48))
  rec.title = s ~= "" and s or nil               -- nil: the provider gives "Лагерь игрока №N"
  local se = alife_object(id)
  if se then
    sim_smart.show_smart(se)                     -- the map mark tooltip updates at once
  end
  return true
end
```

### How do you label a smart terrain and jobs in the world?

While the player places jobs, it is handy to see their names above the points. The position of a label on the screen is `game.world2ui(pos)` (**an engine rebuild is needed**; without it the function does not exist, so there are no labels, and everything else works): "[Lua API: a world point on the screen](../../lua_api/#world-point-on-screen-gameworld2ui)".

1. The label windows are a pool of `CUIStatic` in your own HUD window (`get_hud():AddDialogToRender`), with templates in `configs\ui\<file>.xml` and `<file>_16.xml` (centered text, `complex_mode="1"` for two lines).
2. Every frame, only the position: `world2ui` and `SetWndPos`. Set the text only when it changed (`SetText` lays the lines out again).
3. Rebuild the texts less often (once per 200–300 ms) and right after a job edit. Do not show far points and labels over the limit.
4. Labels exist only in your own mode: hide them all on exit.

A working example is the "Smart" mode of the `gwd_base_building` addon: above the center of the selected smart terrain, the title, the type, and "jobs N of M"; above the job points, "1. Guard" and "2. Patrol: 3/5"; the `label_*` settings are in `configs\gwd_base_building\smarts.ltx`.

It is convenient to draw the points themselves, the radius ring, and the directions as shapes made of lines: `level.draw_polyline`, `draw_box`, `draw_sphere`, `draw_arrow` (**an engine rebuild is needed**; without it, particles): "[Lua API: shapes in the world](../../lua_api/#shapes-in-the-world-leveldraw_)". Shapes are held by `id`: set them again only after a job edit, and when you leave the mode, remove your own with `level.draw_remove_prefix("<addon>.")`.

It is clearer to show the zone of a smart terrain as a wireframe sphere of its radius: several latitude rings (`draw_circle` at the height `r·sin a` with the radius `r·cos a`) and meridian arcs over the top (`draw_polyline`, a semicircle made of segments). The lower half is usually underground and hidden by it (the lines are depth-tested), so you can skip it. All the sphere shapes are under one `id` prefix and are removed by one `draw_remove_prefix`. This is how it is done in `gwd_base_building` (the `sphere*` settings in `smarts.ltx`).

## How do you save a smart terrain?

The engine saves the smart terrain object: the name, the position, custom_data, and the NPCs on jobs (by job section name); `gw_eoc` stores the owner. The addon stores only the record: everything the parameters, jobs, shelter, and title are built from.

```lua
-- (my_bases.script, continued) The records hold only numbers, strings, and tables - they can go into m_data as they are
local function save_state(m_data)
  m_data[SAVE_KEY] = {v = 1, next_uid = next_uid, recs = recs}
end

-- Arrives BEFORE the save objects are read: smart terrains in STATE_Read and on_register will find their records
local function load_state(m_data)
  recs, by_id, next_uid, pending = {}, {}, 1, nil
  local data = m_data[SAVE_KEY]
  if type(data) ~= "table" or data.v ~= 1 then
    return                                       -- the save has no addon data or has a foreign format
  end
  recs = data.recs or {}
  next_uid = data.next_uid or 1
  for _, rec in pairs(recs) do
    if rec.id then
      by_id[rec.id] = rec
    end
  end
end

-- The engine skipped objects whose section no longer exists (the addon was disabled): the records of their smart terrains "sleep"
local function on_save_objects_skipped(skipped)
  for id in pairs(skipped) do                    -- skipped = { [id] = section }, do not change it
    local rec = by_id[id]
    if rec then
      by_id[id] = nil
      rec.id = nil                               -- the record stays: the smart terrain can be created from it again
    end
  end
end

-- After a load: no smart terrain means the record sleeps; the shelter areas and props.surge are set again
local function on_game_load()
  for _, rec in pairs(recs) do
    local se = rec.id and alife_object(rec.id)
    if rec.id and not (se and se:section_name() == SECTION) then
      by_id[rec.id] = nil
      rec.id = nil
    end
    register_cover(rec)
    sync_surge(rec)
  end
end
```

- **The addon was disabled**: the `my_bases_smart_camp` section no longer exists, the engine skips the smart terrain object and removes the references to it (NPCs, squads). The Lua data of the disabled addon stays as a key in `m_data` ("[What an addon leaves in the save](../../saves/#what-an-addon-leaves-in-a-save)"), but after the addon is enabled again, the smart terrain does not come back by itself: the object is gone, and its id may have gone to another. The `on_game_load` above puts such a record to sleep (a check of the object section); offer the player to create the smart terrain again from it.
- Time in a record (if you need it) goes through `utils.CTime_to_table` / `utils.CTime_from_table`.
- Moving to another level and back does not recreate the smart terrain: it is a permanent ALife object.

## How do you remove a smart terrain?

```lua
-- (my_bases.script, continued) Removes the smart terrain of the record uid. Do not call from inside object registration
function remove(uid)
  local rec = recs[uid]
  if not rec then
    return false
  end
  surge_manager.unregister_cover_area(cover_id(rec))   -- the shelter goes away with the base
  recs[uid] = nil
  local se = rec.id and alife_object(rec.id)
  if rec.id then
    by_id[rec.id] = nil
  end
  if se and se:section_name() == SECTION then
    -- squads leave and look for a new target, NPCs lose their jobs, the owner is reset, the object is deleted
    smart_terrain.release_runtime_smart(se)
  end
  return true
end
```

`gw_eoc` itself removes the owner, the meta, and the timers of the smart terrain when the object is deleted. The plugin cannot delete a smart terrain, only Lua can. To move the center, delete and create with the same record (a smart terrain is a restrictor, and a teleport does not move it); to move a job, use `job_remove` and `job_add`.

## How do you connect everything?

```lua
-- (my_bases.script, the end) Registrations come before the save objects load: the module's on_game_start
function on_game_start()
  my_bases_jobs.register_types()                                 -- job types 100..103
  gulag_general.register_job_provider("my_bases", job_provider)  -- the jobs of your own smart terrains
  utils.register_smart_title_provider("my_bases", title_provider)
  if smart_terrain.register_spawn_point_provider then             -- an old base game does not have it: squads at the smart terrain center
    smart_terrain.register_spawn_point_provider("my_bases", spawn_point_provider)
  end
  RegisterScriptCallback("smart_terrain_on_read_params", on_read_params)
  RegisterScriptCallback("save_state", save_state)
  RegisterScriptCallback("load_state", load_state)
  RegisterScriptCallback("on_save_objects_skipped", on_save_objects_skipped)
  RegisterScriptCallback("on_game_load", on_game_load)
end
```

All the events (`smart_terrain_on_read_params`, `on_save_objects_skipped`, and so on) are declared by the base game; you do not need to declare them.
## How do you get by with the Base building addon?

If the player smart terrains of the `gwd_base_building` addon are enough for you (base, camp, territory, resource, point, lair; the jobs of guard, patrol, sleep, rest, sniper, and shelter; spawn points; a surge shelter; a title; jobs, points, and a shelter on the original smart terrains of the game too, see "[Jobs on game smart terrains](#jobs-on-game-smart-terrains)"), you do not need your own mechanism: use `[addon] depends = gwd_base_building` and its API (`gwd_base_building.script`; for the full list, see the addon README).

### Who can place smart terrains

The "Smart" mode is only for the **leader of your own faction**. In GW, leadership is bought from the faction leader (the dialog `dialog_leader_<faction>`, 1,000,000 rubles) or goes to the killer of the leader; the sign is the info portion `actor_leader_<faction>`. The order of the `gwd_base_building.smart_access()` check:

1. the addon creative mode (an option) is always available (`true, "creative"`);
2. conditions of other addons in registration order: the first one that gave `true` or `false` decides;
3. `require_leader = 0` in `[gwd_bb_smart_settings]` (`smarts.ltx`, a DLTX patch) is available to everyone (`true, "free"`);
4. the leader of the player's faction at the moment is `true, "leader"`, otherwise `false, "leader"`.

Without access, the mode does not turn on, and all player actions on smart terrains are closed (creation, jobs, shelter, removal, renaming); the already created smart terrains keep working. Your own condition is `register_smart_access_condition(id, fn)`:

```lua
-- my_pack.script: the "Smart" mode without leadership - for whoever completed the addon quest.
-- fn() -> true (available), false[, reason] (unavailable), nil (no opinion - the next ones decide)
local function smart_access_condition()
  if has_alife_info("my_pack_builder_license") then
    return true                     -- available; in the mode panel it is the line "Available"
  end
  if has_alife_info("my_pack_license_revoked") then
    -- unavailable even to a leader: the reason is a translation string id (st_...) or the suffix st_gwd_bb_smart_err_<reason>;
    -- the text is shown in the message on entering, in the HUD, and in the panel line "Unavailable. <reason>"
    return false, "st_my_pack_license_revoked"
  end
  return nil                        -- no opinion: then require_leader and leadership, as without the addon
end

function on_game_start()
  -- the same id replaces the function (addon_reload); to remove it, unregister_smart_access_condition("my_pack")
  gwd_base_building.register_smart_access_condition("my_pack", smart_access_condition)
end
```

The condition is asked often (in the mode, at every check of the crosshair point): use only fast checks, with no iteration over objects.

### Money and the player flag

Creating a smart terrain, a job, a spawn point, and turning on a shelter cost money (the prices are in `smarts.ltx`: `price` + `price_per_m` of the type, the `[gwd_bb_smart_prices]` section). Removal returns the `refund_factor` share (0.5) of what was paid; in creative mode, it is free. But this is for **player actions**: the API functions that change a smart terrain check access and take money only if they are told that the player is acting:

```lua
-- A player action (for example, a button in your own window): access is checked, the price is charged with a "-N" news item.
-- A refusal: nil and the reason - "leader" (no access), "money" (not enough money), "limit", "no_ai", ...
local p = db.actor:position()
local id, reason = gwd_base_building.smart_create({type = "camp", pos = p, player = true})
if id then
  -- the other functions go through opts. A guard at the camp center, looking north (the 4th element is the heading, rad)
  gwd_base_building.smart_job_add(id, {kind = "guard", pts = {{p.x, p.y, p.z, 0}}}, {player = true})
end

-- The addon's own scenario (a quest reward): without player, with no access check and free, the addon decides itself.
-- reward_pos is a point on the AI grid of the actor's level that the addon chose
local gift = gwd_base_building.smart_create({type = "camp", pos = reward_pos, radius = 20,
  title = game.translate_string("st_my_pack_reward_camp")})   -- the title is from translation strings

-- no_refund = true: delete without returning money; back is how much came back (here 0: nothing was paid for the gift)
local ok, back = gwd_base_building.smart_remove(gift, {no_refund = true})
```

The prices for your own interface are `gwd_base_building.smart_prices()` → `{create = fn(type, radius), job = fn(kind_id, points), cover, refund_factor}` (without creative mode taken into account).

Your own job kind (`register_smart_job_kind`) sets the price with the fields `price` (per job) and `price_point` (per point); the keys `<kind id>` / `<kind id>_point` in `[gwd_bb_smart_prices]` take priority over the fields, so a player or another addon can fix the price with a DLTX patch:

```lua
gwd_base_building.register_smart_job_kind({
  id = "my_pack_trader",          -- the kind id: stored in the smart terrain passport
  label = "st_my_pack_trader",    -- the kind name in the HUD and the mode panel
  points = "dir", min = 1, max = 1, -- one point with a direction
  type_id = 120,                  -- the gulag_general job type (100..119 are taken by the Base building addon)
  prior = 25, precondition = "safe_job_guard", -- registered with this priority and precondition
  build = my_pack_jobs.trader_text, -- function(ctx) -> the job logic text, see "How do you give a smart terrain jobs?"
  price = 5000,                   -- rubles per job
  price_point = 0                 -- rubles per point (handy for a patrol: the price grows with its length)
}, {owner = "my_pack"})
```

### Spawn points

The `"spawn"` kind is a squad spawn point of a smart terrain: `smart_job_add(id, {kind = "spawn", pts = {{x, y, z}}}, opts)`, one point inside the radius and on the AI grid, placed exactly on its own vertex. The limit is `max_spawns` of the type (4 by default, the refusal is `"max_spawns"`); it is not counted in `max_jobs`, and the smart terrain jobs are not rebuilt. New squads of the smart terrain appear at a random one of the points, and without points, at the center. For the smart terrains of your own mechanism, use your own provider ("[Where do the squads of a smart terrain appear?](#where-do-the-squads-of-a-smart-terrain-appear)").

In the "Smart" mode, the zone of a new and a selected smart terrain is visible as a wireframe sphere of its radius (an engine with `level.draw_*`), and a spawn point is a white ball with an arrow up.

### Jobs on game smart terrains

You can give jobs, spawn points, and a surge shelter to an original smart terrain of the game too (from `all.spawn`; a runtime smart terrain of another addon, with `sim_props` in its section, does not fit: the refusal is `"unknown"`): the same `smart_job_add`, `smart_job_remove`, `smart_cover_set`, `smart_cover_clear` by its ALife id. The addon stores them by the smart terrain **name** (it is the same from save to save) and builds the jobs with its own provider, as for a player smart terrain; the sections are `logic@<smart name>_gwbb_<number>`. The smart terrain itself does not change: it is not deleted or renamed (`smart_remove` and `smart_set_title` answer `false, "native"`), and its radius (`arrive_dist`) and type stay its own. The points of jobs, spawn, and shelter must lie within the mode radius: the largest of the `arrive_dist` of the smart terrain, the `radius_max` of its player type, and the `native_radius_min` setting (60 m) of the `[gwd_bb_smart_settings]` section of `smarts.ltx`; `smart_native_info(...).radius` returns the same.

- **The owner.** With `opts.player`, the smart terrain must currently belong to the player's faction (`sim_smart.get_smart_owner_state`): otherwise the refusal is `"owner"`, and if the owners are unknown (no `gw_eoc`), `"owner_unknown"`. Creative mode and a call without the player flag do not check the owner. If another faction captured it, the jobs stay with the smart terrain (whoever stands on it uses them), and the player cannot change them until the smart terrain returns.
- **The limits** are `max_jobs` / `max_spawns` of the player type to which the game smart terrain kind is mapped (the first non-zero props flag, `simulation_objects.props_type`): the `[gwd_bb_smart_native_types]` section in `configs\gwd_base_building\smarts.ltx`; by default, the kind equals the type (for a lair, `max_jobs = 0`: only spawn points and a shelter). A kind without a type gets the refusal `"native_type"`. To change the mapping, use a DLTX patch:

```ini
; your own addon: the game territory smart terrains get the limits of a regular point, and the game lairs get no jobs at all
![gwd_bb_smart_native_types]
territory = point
lair      =
```

- **Find out and read.** `smart_is_native(id)`; `smart_native_info(id or name)` is a copy of the record `{id, name, kind, type, title, level, pos, radius, jobs, cover, sleeping, spent, native = true}` (`kind` is the game smart terrain kind, `type` is the player type, `nil` means no jobs; if the smart terrain is not on the map, only by name, `sleeping = true`); `smart_native_list(level?)` returns the records with jobs or a shelter. `smart_info` / `smart_list` still cover only player smart terrains. The event `gwd_bb_on_smart_jobs (id)` arrives for game smart terrains too.

## What are the limits?

| Limit | Why and what to do |
|---|---|
| the smart terrain name is the section and the id | `SIMBOARD.smarts_by_names` finds it only by the technical name; other addons that look for a smart terrain "by name" will not see it. Your own name is possible only by changing the engine |
| no jobs by paths | a smart terrain from an addon has only `beh` points; there are no `walker` / `camper` / `sleeper` / `patrol` jobs by patrol paths. You can add the paths themselves from ltx (`level.patrol_paths_load`, `![gw_patrol_files]`), but they are not connected to the smart terrain jobs |
| offline NPCs are at the center | the ALife task of a point job is the smart terrain center (the graph vertex); only online NPCs go to jobs. A surge shelter must cover this vertex |
| the Survival mode (and an addon mode with the `smart_visible` rule) | the smart terrain marks on the map are decided by the `smart_visible` rule (`gw_game_modes.smart_visible(name)`): Survival shows only its own bases by name, so the mark of a runtime smart terrain is hidden there. See "[Mode rules](../../lua_api/#mode-rules-rules)" |
| the type in `gw_eoc` | the `sim_props` rule in the plugin works after its rebuild; until then the plugin sees the smart terrain as `[default]` (spawn, limits by type) |
| `level.game_vertex_id` | after an engine rebuild; until then, the actor's vertex |
| `game.world2ui` (labels in the world) | after an engine rebuild; until then there are no labels |
| `level.draw_*` (shapes in the world) | after an engine rebuild; until then, particles |
| `alife():create` inside registration | not allowed: the job provider and the `smart_terrain_on_read_params` subscriber do not create or remove objects |
| location packs | a smart terrain is placed the same way; you need the AI grid and the graph of the level; not tested on packs |

## Why does a smart terrain not work?

| What you see | Cause |
|---|---|
| `ERROR!: smart_terrain: no configuration file defined in spawn ini for <name>` | the section has no `custom_data`, or it has no `[smart_terrain] cfg` |
| `ERROR: There is no configuration file [...] in smart_terrain [...]` | a wrong `cfg` path (from `gamedata\configs`) |
| `simulation_objects: sim_props = ... names no section ...` | the props DLTX patch did not apply and there is no fallback section `default_<type>` |
| `gulag_general: a job provider for <smart> gave a bad job` | the job has no `section`, or its `job_type_id` is not registered (`register_job_type` returned `false`; the reason is in the log) |
| `gulag_general.register_job_type: type <id> is taken by ...` | the type number is taken by another addon: choose another, starting from `100` |
| an NPC has no job after a load, or has someone else's | the job section names change between loads: take the job number from the record |
| an NPC does not go to the point or goes the wrong way | a number with an exponent in the point line (`1e-05`), or the point is outside the AI grid |
| squads do not come | the smart terrain is `disabled` (see above), `sim_avail` in props is not `true`, a wrong `gvid` (another level), or, before the `gw_eoc` rebuild, the smart terrain type is `[default]` |
| the garrison died in a surge | there is no area, or it does not cover the smart terrain's graph vertex; `props.surge` of the object is not `1` (`sync_surge` was not called after the load) |