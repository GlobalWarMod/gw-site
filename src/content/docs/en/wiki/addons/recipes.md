---
title: "Addons: recipes"
description: "Five common tasks from an empty folder to the catalog. Each recipe is a minimal working path; see the links for details."
sidebar:
  label: "Recipes: from zero to the catalog"
  order: 5
importedUpdated: 2026-11-15
---

Five common tasks from an empty folder to the catalog. Each recipe is a minimal working path; see the links for details.

## Common to all recipes

**Development folder.** Keep your addons in your own folder outside the game, for example `D:\work\my_addons\<id>\`, and start the game with the `-addon_dir` key:

```bat
rem -addon_dir - a folder WITH ADDONS: the engine looks for addon.ltx exactly one level
rem below it (D:\work\my_addons\<id>\addon.ltx).
rem Addons from it are always enabled: the launcher list appdata\addons.ltx
rem does not apply to them, you do not need to write anything there.
xrEngine.exe -addon_dir "D:\work\my_addons"
```

If you put an addon straight into `GlobalWar\addons\`, and the launcher has already written `appdata\addons.ltx`, the addon will be `disabled` (`not listed in appdata/addons.ltx`) — enable it in the launcher or use `-addon_dir`.

**Checking in the game.** The console command `addon_list` — the addon is in the `active` state (the state legend is below the list). The log is `GlobalWar\appdata\logs\openxray_<user>.log`, lines with the tag `[addon:<id>]`. The engine itself hints at layout errors: a content folder not in `gamedata\`, `addon.ltx` one level deeper, `-addon_dir` pointing at the addon's own folder (see "[Limitations and diagnostics](../troubleshooting/)").

**Check before publishing** — with one command, by the same validator as the catalog CI:

```bat
rem gw_addon_tool.pyz - a single file, Python 3.10+:
rem https://github.com/Global-War-Addons/index/releases/latest/download/gw_addon_tool.pyz
rem The first argument is the addon's working folder; --repo is a clone of its repository
rem (addon.ltx + catalog/), if it is separate.
rem At the end of the report: RESULT: READY - you can publish;
rem NOT READY - every finding has a fix: line saying what to fix.
rem Exit code: 0 - READY; 1 - errors or template leftovers (NOT READY);
rem 2 - the launch itself failed.
rem Merging with game files is checked by gw_merge revision 3+
rem (<game>\bin\gw_merge.exe, --gw-merge <path> or GW_MERGE):
rem without it these checks go to NOT CHECKED, the rest is checked.
python gw_addon_tool.pyz check D:\work\my_addons\my_tex --repo D:\repos\my_tex
```

**Publishing** (details — "[Publishing in the catalog](../publishing/)"):

1. A "new addon" request (Issue) in the repository `Global-War-Addons/index`; after approval a bot creates the repository `Global-War-Addons/<id>` from the template and invites you. Fill in the `catalog/` card in it (the template README).
2. A GitHub token (fine-grained, `Contents: write` on the addon repository).
3. Launcher → "Addons" → "Author mode": the working folder and the repository → "Check" → "Check and pack" → the token → "Publish".
4. The catalog CI polls the organization every 15 minutes: the version appears in the catalog in about 15 minutes. The first publication and new capabilities (`[capabilities]`) go through moderator review.

## Do not replace base game scripts and configs entirely

A copy of a base game file in your addon is the most fragile path. It has to be merged with other addons and carried over to every new game version (`game_version`, deltas), and Lua merging has a strict rule: if two sides changed the same top-level code region (the code between functions) differently, this is a **conflict of the whole region**. A typical case: two addons each added their own `RegisterScriptCallback(...)` to the end of the same base game script — one wins, and the other's code does not get into the game (see "[Top-level Lua code](../files/#top-level-lua-code)").

Instead:

| You need | Use | Described in |
|---|---|---|
| change config keys | a DLTX patch `mod_<file>_<id>.ltx` | "[Patches](../patches/)" |
| change an XML node or a translation string | XMLOverride `mod_<file>_<id>.xml` | the same place |
| change the behavior of a base game function | the hook `addons.hook_before` / `hook_after` / `hook` | "[addons.* reference](../lua_api/#hooks)" |
| react to a game event | `RegisterScriptCallback` from your module | "[The Lua part of an addon](../lua/#events)" |
| your own logic condition or effect | `addons.register_condition` / `register_effect` | "[addons.* reference](../lua_api/)" |

An error in a callback passed through `addons.*` (a condition, an effect, a hook, an option) does not crash the game: the engine catches it, writes `! [addon:<id>] ... failed:` with a stack, and substitutes a safe value (a condition — `false`, a hook — the call goes on without it). Details — "[Protected callback calls](../lua/#protected-callback-calls)".

## Recipe 1. Replacing a texture

The addon puts a file with the same path and name as a base game file, and the game takes it instead of the base one.

```
D:\work\my_addons\my_tex\
  addon.ltx
  gamedata\                     all addon content - only inside gamedata\
    textures\wpn\wpn_ak74.dds   the same path as the base game texture
                                (relative to gamedata\)
```

```ini
; addon.ltx
[addon]
; a-z 0-9 _, up to 64 characters; the addon is visible in the log by it: [addon:my_tex]
id      = my_tex
; MAJOR.MINOR.PATCH; the release tag will be v1.0.0
version = 1.0.0
; the main purpose: for the catalog (the type filter);
; the engine changes nothing based on it
type    = graphics
; api_min is not needed: the addon has no code, it is set only for addons
; with [lua], scripts, or a plugin
```

Checking:

- in the log `~ [addon:my_tex] replaces 1 base files (console: addon_files my_tex)`: the `~` here is not an error but a note "replaces base game files";
- the console `addon_resource textures\wpn\wpn_ak74.dds` — which layer serves the file (this is also how you can find the exact name of a base game texture: the base game lies in `.db` archives);
- `addon_files my_tex` — the list of replaced files.

Where people stumble: a `textures\` folder at the addon root, not in `gamedata\` — it is not mounted, and the engine writes `~ [addon:my_tex] folder 'textures' at the root of the addon is not mounted: the content of an addon lies in gamedata\ (move it to ...)`; an archive unpacked into a folder with the same name (`my_tex\my_tex\addon.ltx`) — the hint `... move the contents of ... up into ...`. New files and edits are visible after the game restarts.

If the texture is needed only by your model, and base game models must stay as they were — `[private]` and the alias `@<id>` ("[File replacement and conflicts](../files/#private-files-private)").

## Recipe 2. Editing a weapon through DLTX

A patch changes only the section keys you need, without copying the file. Look for the section name in the base game configs: for example, `[wpn_ak74]:wpn_ak74_n` in `configs\weapons\weapons.ltx`.

```
D:\work\my_addons\my_ak\
  addon.ltx                              [addon]: id, version, type = content
                                         (api_min is not needed)
  gamedata\configs\mod_system_my_ak.ltx  a patch of the system.ltx tree
```

```ini
; gamedata\configs\mod_system_my_ak.ltx
; Name: mod_<target name>_<anything>.ltx. The target is system.ltx in the same
; configs\ folder: the patch applies to the whole system.ltx tree, including
; files from #include (that is where weapons.ltx lies).
; The addon id in the patch name is so that the log and conflicts show
; at once whose it is.

; "!" - an edit of an existing section; without "!" the section would be replaced entirely
![wpn_ak74]
; set or replace a key (the base game has 650 - inherited from wpn_ak74_n)
rpm           = 700
; the other keys of the section and its parents stay as in the base game
ammo_mag_size = 45
```

Checking:

- in the log `* [addon:my_ak] ...mod_system_my_ak.ltx patches ...system.ltx` — the patch was found and applied;
- the console `dltx_conflicts` — who else edits the same keys and who won (`dltx_conflicts all` — all patched keys, even without conflicts);
- a typo in the patch name (`mod_sytem_my_ak.ltx`) or a patch in the wrong folder — `~ [patches] [my_ak] gamedata\configs\mod_sytem_my_ak.ltx: no file of this folder is its target (...) - check the name and the folder`.

There is no hot reload of configs: after editing a patch, restart the game. Syntax (`!key` — delete a key, `>key` / `<key` — append or remove list items, changing parents, `!![sec]`) — "[Patches for configs, XML, and strings](../patches/#syntax)".

## Recipe 3. A Lua mechanic with an option and saving

A ready complete sample is the "The Hunt" quest of the addon [`gwd_quests`](https://github.com/Global-War-Addons/gwd_quests) (in the workspace — `addons_gwd\gwd_quests`). Any trader of the player's faction offers a task: within a game day, kill N members of the nearest hostile squad, where N is an option. The target squad is marked on the map. You can hand in the task and get the reward (10000 and 3 medkits) from any trader of the faction. The task is one-time. The whole task is one Lua table for `addons.register_task`. A `task_manager.ltx` section, your own conditions, a task functor, and `save_state` are not needed: the quest API handles the offer, dialogs, progress, marks, the deadline, the reward, and the save, in detail — "[How to: quests](../howto/quests/)". `gwd_quests` is an example of quests in addons: each quest has its own script module and its own strings. The code is commented in detail, and the addon's `README.md` has a step-by-step check. Launch: `-addon_dir "C:\Games\stalker\GW\addons_gwd"` (or the folder where `gwd_quests` was copied).

```
gwd_quests\
  addon.ltx
      [addon] + api_min (there is code) + [lua] entry
  gamedata\configs\text\rus\st_gwd_quests.xml, st_gwd_quests_hunt.xml
      strings (rus): common and of the quest; the same ids - in text\eng\
  gamedata\scripts\gwd_quests_main.script
      entry point module: on_load - the settings tab and register(ctx) of quests
  gamedata\scripts\gwd_quests_hunt.script
      the "The Hunt" quest: register(ctx) - options and addons.register_task
```

```ini
; addon.ltx (the main part)
[addon]
id      = gwd_quests
version = 0.1.0
type    = script           ; gameplay in Lua
api_min = 0.1.0            ; the addon has code: the minimum Addons API version
[lua]
; gamedata\scripts\gwd_quests_main.script; the name starts with "<id>_",
; so as not to replace a base game script
entry   = gwd_quests_main
```

```lua
-- gamedata\scripts\gwd_quests_main.script (abridged; full code - in the sample)
-- on_load: in every new Lua state, before the menu and settings.
-- Registrations only - there is no game world yet.
function on_load(ctx)
  -- A settings tab shared by all quests of the addon: the label is the string
  -- ui_mm_<tab id> (without it the player will see the raw id)
  addons.options.register_tab({id = "gwd_quests", order = 950})
  -- A quest module is not an entry point: the engine will not call its on_load. So
  -- the quest registers itself in register(ctx), and the entry point calls it - this way
  -- the owner of the registrations is the addon whose on_load is running now
  gwd_quests_hunt.register(ctx)
end
```

```lua
-- gamedata\scripts\gwd_quests_hunt.script (abridged; full code - in the sample)
function register(ctx)
  -- Options on the addon tab: the labels are the strings ui_mm_<id> and ui_mm_<id>_hint.
  -- The value is read like this: addons.options.get("<tab>:<option id>")
  addons.options.register("gwd_quests", {
    id = "gwd_quests_hunt_enabled", typ = "check", default = true
  })
  addons.options.register("gwd_quests", {
    id = "gwd_quests_hunt_kills", typ = "track", default = 3, min = 1, max = 10
  })

  -- The whole task is one table. The name starts with the addon id: this is the task id
  -- in the PDA and the key of its state in the save
  addons.register_task("gwd_quests_hunt", {
    -- Texts are string ids (we do not write text as a literal) or a function that
    -- returns text: the API calls it every 0.5-1 s and updates the PDA itself.
    -- task:progress("kill") -> how many killed, how many needed
    title = function(task)
      local n, need = task:progress("kill")
      return task:text("st_gwd_quests_hunt_title", n, need) -- "The Hunt: 1 of 3"
    end,
    icon = "ui_inGame2_Nochnaya_ohota",

    -- Who offers: any trader of the faction the player is playing for now
    -- (the "Got any work?" dialog). By default you can hand in and cancel the task
    -- with the same NPCs - any trader of the faction
    givers = {role = "trader", faction = "actor"},
    -- Offer while the option is enabled. The API does not offer an already taken or
    -- completed task by itself: repeatable = false (the default) - after
    -- a successful hand-in the task is not offered again
    available = function(task)
      return addons.options.get("gwd_quests:gwd_quests_hunt_enabled") and true or false
    end,
    -- The trader's line with the offer: %s in the string are the number of targets, the deadline (h), and
    -- the reward (money, medkits) - the same numbers as in time_limit and reward below
    -- (in the sample they are module constants: the line will not diverge from the reward)
    offer_text = function(task, npc)
      return task:text("st_gwd_quests_hunt_job",
        addons.options.get("gwd_quests:gwd_quests_hunt_kills"), 24, 10000, 3)
    end,

    -- "I'll do it": task.data is the data of this offer. It goes into the save by itself
    -- (numbers, strings, bool, tables), you do not need your own save_state
    on_give = function(task)
      task.data.need = addons.options.get("gwd_quests:gwd_quests_hunt_kills")
      task.data.squad_id = find_target_squad() -- the nearest hostile squad
    end,

    -- An objective with progress: under the description in the PDA - the line "Members of the target squad: 1/3"
    objectives = {
      {
        id = "kill",
        text = "st_gwd_quests_hunt_obj",
        -- the number of targets is known only after the offer - a function
        count = function(task) return task.data.need end,
        -- the task mark on the PDA map follows the target squad
        target = function(task) return task.data.squad_id end
      }
    },

    -- A subscription to a bus event: the handler is called only while the task
    -- is taken, with task as the first argument
    events = {
      squad_on_npc_death = function(task, squad, se_npc, killer)
        -- count members of the target squad killed by the player (the actor id is 0)
        if squad.id == task.data.squad_id and killer and killer.id == 0 then
          -- when progress reaches count, the API itself moves the task to "ready
          -- to hand in" and puts a "come back" mark on the trader
          task:add_progress("kill", 1)
        end
      end
    },

    time_limit = 24 * 60 * 60,                    -- a game day for the hunt
    reward = {money = 10000, items = {medkit = 3}} -- on hand-in to any trader
  })
end
```

What else is in the sample: when the target squad is gone, the `on_update` callback (`update_period = 3000`, every 3 s; `update_when = "active"` — only while the task is not ready to hand in) looks for the next hostile squad in `SIMBOARD.squads` (hostility — `game_relations.get_squad_goodwill_to_actor_by_id`), see `find_target_squad` and `check_target`. The description has the target label and the time left (`task:time_left()`, `addons.tasks.format_time`). `return_target = "nearest_any"` puts the "come back" mark on the nearest trader of the faction (online, or their squad on any location), not on the one who gave the task. What was given as the reward — `on_reward(task, given, npc)`. Your own hand-in and refusal lines — `complete_text`, `abandon_reason`, `abandon_reply`. Failure when the player dies — `fail`. Data outside the task (your own counters, time) the addon stores itself: `save_state` / `load_state` under a key with the addon id, time through `utils.CTime_to_table`, see "[Saves](../saves/)".

Checking: `addon_list` — `gwd_quests active`, `lua=gwd_quests_main`. The log has the sample's `[addon:gwd_quests]` lines (with `-logs`). "Settings" → the "Quests" tab. At a trader of your own faction, "Got any work?" — the offer of "The Hunt". You can reload Lua without restarting the game: `addon_reload gwd_quests` (for addons from `-addon_dir`), and a taken task continues. Before publishing, `gw_addon_tool check` also checks `[capabilities]`: if the code writes files (`io.open` for writing), uses `ffi` or `os.execute`, you must declare it. Details — "[How to: quests](../howto/quests/)", "[The Lua part of an addon](../lua/)", "[addons.* reference](../lua_api/)".

## Recipe 4. A native plugin

A plugin is a C/C++ library (`.dll` / `.so` / `.dylib`), for when Lua is not enough in speed or engine access. The whole path — "[Plugins: quick start](../../plugins/quick_start/)"; in short:

1. Your own addon folder `D:\work\my_addons\` with copies of `CMakeLists.txt` and `cmake\` from `GlobalWar\addons\`; in it, the addon folder: `addon.ltx` (`[addon]` with `api_min`, `[plugin] name = <library name>`), `CMakeLists.txt` with `gw_add_plugin(...)`, `src\*.cpp` with a class derived from `gwp::Plugin` and `GWP_DEFINE_PLUGIN`.
2. Build: `xray-16\src\gw_plugins\build_plugins.cmd Mixed x64 build D:\work\my_addons` — the library goes into `<addon>\bin\windows\x64\`.
3. Launch: `xrEngine.exe -addon_dir "D:\work\my_addons"`. The line `~ ... plugin '<name>' is loaded unchecked` in the log is normal for `-addon_dir`: a plugin from the development folder loads without a hash check and without the player's consent, so you can rebuild it as often as you like (`plugin_reload <id>` picks up the new build without a restart).
4. Do not write the addon into `appdata\addons.ltx` by hand: there it is `local`, the plugin needs the player's consent, and it is reset on every rebuild.

**Distribution.** The official catalog does not accept plugins yet (`package_bin`: a `bin/` folder in the package is an error). Distribute a zip with `addon.ltx`, `bin/<OS>/<architecture>/`, and `gamedata/`; the player installs it in the launcher ("Install from zip") and allows the plugin — details "[How to distribute a plugin now](../../plugins/quick_start/#how-to-distribute-a-plugin-now)".

## Recipe 5. Your own tab in the Faction Editor

The addon adds a tab to the Faction Editor with its own settings for each faction — here it is one "Night raids" checkbox per faction. The editor itself puts the button into the row of tabs, shows and hides the controls, calls `refresh` when the faction changes, `save` on "Save", `discard` when leaving without saving, and after "Create", "Copy", "Delete", "Reset", and "Reset All" — `on_faction_*` / `on_reset_all`, so that the tab's data follows the factions. The reference for fields and `ctx` — "[Faction Editor tabs](../lua_api/#faction-editor-tabs)". A full test addon (a checkbox, a string, a button from the editor template, a tab with a deliberate error, scrolling) — `GlobalWar\addons\tests\test_fe_tab`.

```
D:\work\my_addons\my_raids\
  addon.ltx
      [addon] (id = my_raids, type = script, api_min) + [lua] entry
  gamedata\configs\ui\my_raids_fe.xml
      templates of the tab controls
  gamedata\configs\text\rus\st_my_raids.xml
      strings (rus); the same ids - in text\eng\
  gamedata\scripts\my_raids_main.script
      entry point module: on_load registers the tab
```

```xml
<!-- gamedata\configs\ui\my_raids_fe.xml. The root is <w>, like the game's UI files.
     Coordinates are inside the tab container (ctx.parent, width 680 px):
     (0, 0) is the top left corner of the scroll area.
     There is no _16 file: for 16:9 the engine takes this same one, the editor's
     scroll area is the same in both modes. -->
<w>
    <my_raids>
        <!-- the caption; the text is a string id, the engine translates it itself -->
        <caption x="16" y="30" width="600" height="24">
            <text r="190" g="190" b="190" font="graffiti22" align="l"
                  vert_align="c">st_my_raids_caption</text>
        </caption>
        <!-- the checkbox: the texture of the game's standard checkbox -->
        <raids x="16" y="70" width="35" height="29" stretch="1">
            <texture>ui_inGame2_checkbox</texture>
        </raids>
        <!-- the label to the right of the checkbox -->
        <raids_label x="56" y="74" width="500" height="20">
            <text r="190" g="190" b="190" font="arial_14" align="l"
                  vert_align="c">st_my_raids_flag</text>
        </raids_label>
    </my_raids>
</w>
```

```lua
-- gamedata\scripts\my_raids_main.script
-- our own section in axr_options.ltx: keys <faction> = true/false
local SECTION = "my_raids"

-- The saved value of a faction. axr_main.config is the shared object of
-- axr_options.ltx (ini_file_ex): r_value(section, key, 1 = boolean,
-- default). Write to the same object, do not open the file a second time -
-- otherwise the caches diverge.
local function stored(faction)
  return axr_main.config:r_value(SECTION, faction, 1, false)
end

-- build(ctx): the editor builds the window (first open, after "Save",
-- a resolution or language change).
-- A Lua error here does not crash the editor: the engine writes it to the log as
-- "[addon:my_raids] ... build (the tab is not shown) failed" with a stack,
-- and the tab is simply absent from this window.
local function build(ctx)
  -- edits before "Save": faction -> true/false; ctx.data lives as long as the window
  ctx.data.pending = {}
  -- your own CScriptXmlInit; ctx.editor_xml (the editor's templates)
  -- do not touch ParseFile
  ctx.xml:ParseFile("my_raids_fe.xml")
  -- the tab container: hidden and shown together with the tab
  local p = ctx.parent
  -- ctx.add - remember a control (ctx.get will return it)
  ctx.add("caption", ctx.xml:InitStatic("my_raids:caption", p))
  ctx.add("label", ctx.xml:InitStatic("my_raids:raids_label", p))
  local check = ctx.add("raids", ctx.xml:InitCheck("my_raids:raids", p))
  -- ctx.on: Register in the window under the unique name "gw_fe_my_raids_raids"
  -- + a callback. fn(ctx) is called protected:
  -- an error in it is a log line, the button just did nothing.
  ctx.on("raids", check, ui_events.BUTTON_CLICKED, function(c)
    -- the checkbox has already toggled, read the new value
    c.data.pending[c.faction()] = c.get("raids"):GetCheck()
    -- without this "Save" will not call save,
    -- and "Cancel" will not ask for confirmation
    c.mark_edited()
  end)
end

-- refresh(ctx, faction): the tab was shown or another faction was selected
-- in the list. It can come several times in a row, so we only set
-- the controls from the data.
local function refresh(ctx, faction)
  local v = ctx.data.pending[faction]
  if v == nil then
    -- there is no unsaved edit - take the saved value
    v = stored(faction)
  end
  ctx.get("raids"):SetCheck(v)
end

-- save(ctx): the player pressed "Save", and the tab called mark_edited.
-- We write only the changed factions.
-- If it fails, the tab stays "edited": "Cancel" will ask for confirmation,
-- the next "Save" will call save again.
local function save(ctx)
  for faction, v in pairs(ctx.data.pending) do
    axr_main.config:w_value(SECTION, faction, v and "true" or "false")
  end
  axr_main.config:save()
  ctx.data.pending = {}
end

-- discard(ctx): the editor was closed without saving ("Cancel" / Esc) -
-- the edits are lost.
local function discard(ctx)
  ctx.data.pending = {}
end

-- The editor's actions on factions. Without them, the checkbox of a deleted slot
-- faction_N would go to a new faction in this slot, and "Reset" /
-- "Reset All" would not reset the tab.

-- Remove the value of a faction. The editor has already written slot deletion and resets
-- to disk (leaving without saving does not undo them), so we write at once,
-- not on "Save".
local function forget(ctx, faction)
  ctx.data.pending[faction] = nil
  axr_main.config:remove_line(SECTION, faction)
  axr_main.config:save()
end

-- "Copy faction": the slot to is a copy of from.
-- This is an edit before "Save", like any other
local function on_faction_copied(ctx, from, to)
  local v = ctx.data.pending[from]
  if v == nil then
    v = stored(from)
  end
  ctx.data.pending[to] = v
  ctx.mark_edited()
end

-- "Delete faction": freed = true - the user's slot is erased and free;
-- freed = false - the base game faction is only switched off (the checkbox in the list
-- brings it back as it was), we keep its value
local function on_faction_deleted(ctx, faction, freed)
  if freed then
    forget(ctx, faction)
  end
end

-- "Reset" the selected faction and "Reset All"
local function on_faction_reset(ctx, faction)
  forget(ctx, faction)
end

local function on_reset_all(ctx)
  for faction in pairs(axr_main.config:collect_section(SECTION)) do
    axr_main.config:remove_line(SECTION, faction)
  end
  axr_main.config:save()
  ctx.data.pending = {}
end

function on_load(ctx)
  -- Register in on_load: it runs before the main menu, and the editor window
  -- already sees the tab on first open.
  -- Registering later works too: the window will be rebuilt the next time
  -- the editor is opened.
  addons.register_faction_editor_tab{
    -- letters, digits, "_"; control names in the window are made from it: gw_fe_my_raids_*
    id       = "my_raids",
    -- id of the button text string (the button is 68 px - keep the label short)
    caption  = "st_my_raids_tab",
    -- the place among addon tabs, left to right
    order    = 100,
    -- the height of the tab's scroll area
    scroll_height = 300,
    build    = build,
    refresh  = refresh,
    save     = save,
    discard  = discard,
    -- optional callbacks for faction actions; they are called for the tab
    -- even when it is not open.
    -- on_faction_created(ctx, faction) is not needed here: the slot value was removed by
    -- on_faction_deleted, stored() will give false
    on_faction_copied  = on_faction_copied,
    on_faction_deleted = on_faction_deleted,
    on_faction_reset   = on_faction_reset,
    on_reset_all       = on_reset_all
  }
end

-- Read the setting in the game with the same stored(): for example, in your raid mechanic
function raids_enabled(faction)
  return stored(faction)
end
```

Checking:

- the log has no `gw_registry.register_faction_editor_tab: ...` (a refusal writes the reason: a repeated id, an id of a base tab, no `build` ...);
- "Faction Editor" — in the row of tabs, after "Events", is the button of your tab; when you change the faction in the list, the checkbox shows its value;
- tick the checkbox → "Cancel" asks for confirmation; "Save" → the section `[my_raids]` appears in `gamedata\configs\axr_options.ltx`;
- create your own faction, tick its checkbox, save, delete the faction, and create a new one in the same slot — the new one has no checkbox; "Reset All" removes the section `[my_raids]`;
- an error in your own code — the line `! [addon:my_raids] faction editor tab 'my_raids' ... failed:` with a stack, and the editor keeps working.

You can edit the tab's Lua without restarting the game: `addon_reload my_raids` in the main menu, then open the editor again — the window is rebuilt with the new code. XML and strings are re-read only after a restart.
