---
title: "How to: quests"
description: "An addon quest is described by one Lua table and registered in on_load: addons.register_task(id, def). After that, the base game does everything itself: it offers the quest in the standard dialog \"I need work. Got anything in mind?\"…"
sidebar:
  label: "Quests"
  order: 104
importedUpdated: 2026-11-15
---

An addon quest is described by one Lua table and registered in `on_load`: `addons.register_task(id, def)`. After that, the base game does everything itself: it offers the quest in the standard "I need work. Got anything in mind?" dialog of the right NPCs, accepts a refusal and a cancel, runs the stages and objectives, puts marks on the map, checks the deadline and fail conditions, accepts the turn-in, gives the reward, and saves the state in the save. A section in `misc\task_manager.ltx` is not needed, but you can use one as a base. For the full list of fields, see "[Reference: quests](../../lua_api/#quests)". An example of a whole addon is `gwd_quests` in the team addon catalog: an introduction, "Go to the trader for new quests", and more than ten quests (hunting, clearing and capturing points, base defense, a supply order, supplies, a parcel, weapon accessories, and others); the shared module for artefact rewards is `gwd_quests_rewards`.

## What does the quest API provide?

| What you need | What to use |
|---|---|
| a quest without an ltx section or on top of one | `addons.register_task(id, def)`, `def.section` |
| who offers it: traders, leaders, medics… of your own or any faction; a rank-and-file stalker, a commander, a resting squad, a specific NPC; any NPC without its own dialog (the common job dialog) | `givers` is an NPC rule: `role` (including `"regular"` and `"commander"`), `faction`, `resting`… |
| turn in or cancel with any suitable NPC or only with the giver | `turn_in`, `cancel` (`"giver"` is the same NPC) |
| give at game start, on an event, on a timer | `auto_give` (`period` is how often to try) |
| stages and several objectives with progress "3/5" (and "0/1" for a single objective) | `stages`, `objectives`, `show_count` |
| several marks, each with its own hint; the "go back to the trader" mark (also on an offline NPC on another location) | `target`, `spots`, `hint`, `return_target`, `task:return_target()` |
| a deadline, the death of the giver or of a guarded NPC, a faction change, an alarm, a shot, your own condition; quietly remove instead of failing | `time_limit`, `fail_if` (`alarm`, `attack`, and per stage), `fail`, `fail_when`; `time_limit_action = "remove"`, `fail_if.giver_dead = "remove"`, `return reason, "remove"` from `fail` |
| one-time, repeatable with a pause and a limit, a chain, branches | `repeatable`, `cooldown`, `max_completions`, `requires` (`no_tasks`), `next` |
| money, items, a random weapon with ammo, relations; what was actually given | `reward` (`relation`, `ammo_for`), `on_reward` |
| an objective "ask an NPC for work" ("I need work. Got anything in mind?") | the event bus event `actor_on_job_request(npc)` in `events` |
| callbacks for each step | `on_offer`, `on_accept`, `on_decline`, `on_give`, `on_stage`, `on_objective`, `on_complete`, `on_turn_in`, `on_reward`, `on_fail`, `on_cancel`, `on_end`, `on_update`, `on_load` |
| quest data in the save, data from the previous issue | `task.data` (saved by itself), `task.prev_data` |
| a quest item: cannot be dropped, sold, or used, and is removed at the end | a section inheriting `[gw_task_item]`, `task:give_quest_item` |
| objectives "reach / stand / leave", "bring N items", "kill", "capture smart terrains" | objective kinds `reach`, `fetch`, `kill`, `smarts` |
| a squad, an NPC, or an item for a quest with cleanup at the end; escort, "follows the player" | `task:spawn_squad`, `spawn_object`, `track`, `follow`, `send_squad` |
| timers inside a quest | `task:start_timer` + `timers` |
| control from code | `addons.tasks.give / complete / fail / cancel / set_stage / add_progress ...` |
| several simultaneous issues of one quest (a job board, three assignments from different NPCs) | `addons.register_task_slots(id, n, def)`, `addons.tasks.give_slot` |

An addon quest is a regular base game quest: the same line in the PDA, the same news, the same `task_manager`. To check that the function exists in this version of the game: `if not addons.register_task then utils.warn(...) end`.

## How do you make a quest from the traders of your faction?

The standard dialogs "I need work. Got anything in mind?", "Assignment complete.", and "I couldn't complete the assignment." (`dm_sim_ordered_task_*`) are present on simulation traders, leaders, and rank-and-file simulation NPCs. Where they are missing (medics, mechanics, story NPCs), the base game shows a common job dialog with the same items; see "[A quest from any NPC: the common job dialog](#a-quest-from-any-npc-the-common-job-dialog)". You do not need to write your own dialogs: a quest with `givers` gets into the job list of the right NPC.

```lua
-- gamedata\scripts\my_hunt_main.script - the addon entry point ([lua] entry = my_hunt_main in addon.ltx)

function on_load(ctx)
  -- An old game without the quest API: register nothing, and write the reason to the log.
  if not addons.register_task then
    utils.warn("[addon:%s] addons.register_task is missing: update the game", ctx.id)
    return
  end

  -- The quest name starts with the addon id: this way it does not collide with a base game quest or another addon's (otherwise a warning in the log;
  -- a repeated name is refused, and the first registration stays).
  addons.register_task("my_hunt_bandits", {
    -- The title and description in the PDA are string ids from text\rus|eng\st_my_hunt.xml (we do not write text as literals).
    title = "st_my_hunt_title",
    descr = "st_my_hunt_descr",
    icon = "ui_inGame2_D_Ohotnik_na_mutantov",

    -- Who offers it: any trader of the faction the player is playing for now.
    -- "actor" is computed at the moment of the talk: if the player changes faction, the traders change too.
    givers = {role = "trader", faction = "actor"},
    -- turn_in and cancel are not set: you can turn in and cancel with any NPC from givers (any trader of the faction).

    -- The trader's line with the offer. task:text is a string translation with %s substitution.
    offer_text = function(task, npc)
      return task:text("st_my_hunt_offer", 5)
    end,

    -- One objective: kill 5 bandits. The objective line in the PDA description will be "Бандиты: 2/5".
    objectives = {
      {id = "kill", text = "st_my_hunt_obj_kill", count = 5}
    },

    -- The counter is on an event bus event. The handler is called only while the quest is active.
    events = {
      squad_on_npc_death = function(task, squad, se_npc, killer)
        -- killer is the killer's server object; 0 is the player
        if killer and killer.id == 0 and squad and squad.player_id == "bandit" then
          task:add_progress("kill", 1)
        end
      end
    },

    -- The deadline is a game day, until the objective is done (a done but not turned-in quest does not fail by the deadline).
    time_limit = 24 * 60 * 60,

    -- The reward on turn-in: 10000 and 3 medkits (the base game sends the news about money and items itself).
    reward = {money = 10000, items = {medkit = 3}}
  })
end
```

What the player sees:

1. At a trader of their faction: "I need work. Got anything in mind?" → the line `st_my_hunt_offer`. "I'll take it." gives the quest; "Got anything else?" and leaving are a refusal (`on_decline`), and the quest is offered further.
2. After the fifth kill, the quest is "ready to turn in": the description is "The task is done. Return for the reward.", and the mark is on the nearest trader of the faction.
3. "Assignment complete." at **any** trader of the faction gives the reward. The quest is one-time: it is not offered again.

The strings (`text\rus\st_my_hunt.xml`, the same ids in `text\eng\`):

```xml
<?xml version="1.0" encoding="utf-8" ?>
<string_table>
  <string id="st_my_hunt_title"><text>Охота на бандитов</text></string>
  <string id="st_my_hunt_descr"><text>Бандиты обнаглели. Проредить их.</text></string>
  <!-- %s is the number from offer_text -->
  <string id="st_my_hunt_offer"><text>Бандиты достали. Убей %s - заплачу.</text></string>
  <string id="st_my_hunt_obj_kill"><text>Бандиты</text></string>
</string_table>
```

## How do you describe stages and objectives?

`stages` is an array of stages, and a stage is an array of objectives (`objectives`). A stage is finished when all its required objectives are done (and `done(task)` is true, if set). After the last stage, the quest is ready to turn in. The short forms: `objectives = {...}` is a single stage with these objectives; `complete = function(task) ... end` is a single stage without objectives, finished when the function returns `true`.

```lua
addons.register_task("my_docs", {
  title = "st_my_docs_title",
  stages = {
    {
      id = "find",                      -- the stage name: task:stage() == "find"
      descr = "st_my_docs_find",        -- the description of this stage
      objectives = {
        -- A polled objective: done(task, obj) is called once per 0.5-1 s until the objective is done.
        {id = "docs", text = "st_my_docs_obj", target = "my_docs_stash_story_id",
         done = function(task, obj)
           return db.actor:object("my_docs_item") ~= nil
         end},
        -- An optional objective: the stage does not wait for it; the number is in the description as "Тайники: 1/3".
        {id = "stashes", text = "st_my_docs_stashes", count = 3, optional = true}
      },
      on_enter = function(task) utils.debug("[addon:my_docs] stage find") end
    },
    {
      id = "bring",
      descr = "st_my_docs_bring",
      target = "my_docs_scientist",     -- the main mark of the stage: the NPC story id
      -- A stage without objectives: finished when done returns true.
      done = function(task)
        return task.data.delivered == true
      end
    }
  },
  -- Step callbacks: a new stage and a done objective.
  on_stage = function(task, stage_id, prev_id) utils.debug("[addon:my_docs] %s -> %s", prev_id, stage_id) end,
  on_objective = function(task, objective_id) utils.debug("[addon:my_docs] done %s", objective_id) end,
  turn_in = false   -- no one to turn in to: after the bring stage the quest completes itself, and the reward is given at once
})
```

| Objective field | Meaning |
|---|---|
| `id` | the objective name (unique across the whole quest): `task:add_progress(id, n)` |
| `text` | the objective line in the description: a string id, text, or `fn(task, obj)`; with `count > 1`, "text: n/N" |
| `show_count` | `true` is "text: n/N" for any `count` (and for a single objective: "0/1"); `false` is no numbers; not set is only with `count > 1` |
| `count` | how many are needed; a number or `fn(task, obj)`, for example a number of targets known only after the quest is given. `0` is not completed by progress (see below) |
| `target`, `spot`, `hint` | the objective marks (the next section); `hint` is a string id, text, or `fn(task, id, obj)`, a separate hint for each mark |
| `done` | `fn(task, obj) -> bool` is polling; otherwise the objective is done when progress ≥ `count` |
| `optional`, `hidden` | optional (the stage does not wait for it), hidden (not written into the description) |
| `on_done` | `fn(task, obj)`: the objective is done |

**An objective with `count = 0`** (for example, the `count` function found no targets) is not completed by progress: otherwise `0 ≥ 0` would count it at once, and the quest could be turned in without a single action. Such an objective is completed only by its own `done`, by `task:complete_objective(id)`, or together with the quest (`task:ready()`, `fail`, `cancel`); one line per issue is written to the log: `gw_tasks: task [<id>] of [<addon>]: objective [<objective>] has count 0, ...`. What to do is up to the quest: the "Clearing" quest of the `gwd_quests` addon calls `task:ready()` at once when it is given with no objectives, and "Capture" fails with its own `fail`.

```lua
-- The number of bases is known only after the quest is given. An empty list is not "all done": we decide ourselves in on_give.
objectives = {
  {id = "bases", text = "st_my_bases", show_count = true,  -- "Базы: 0/1" even with one base
   count = function(task) return #task.data.bases end}
},
on_give = function(task)
  task.data.bases = my_pick_bases()
  if #task.data.bases == 0 then
    task:ready()   -- no objectives: "ready to turn in" at once (or return a reason from fail - a failure)
  end
end,
```

Objective lines under the description are turned off with `show_objectives = false`. The base game sends the PDA news "Task updated" on a new stage, on a done objective, and on readiness to turn in (not on every change of a number); `news = false` turns them off. The title, the description (`ready_descr`), and the "go back" mark are recomputed in the same quest check where an objective, a stage, or readiness to turn in changed.

## How do you put marks on the map?

| What | Where it is set |
|---|---|
| the main quest mark (the arrow in the PDA, the switch to another level) | the stage `target`; otherwise the target nearest to the player of the first unfinished objective; otherwise `def.target` |
| extra marks on the targets of all unfinished objectives | `objectives[i].target`, the type is `spot` (`"red_location"` by default; there are also `"green_location"` and `"yellow_location"`), the hint is `hint` (a string id, text, or `fn(task, id, obj)`); `spot = false` means no marks |
| marks beyond objectives | `spots = {{target = <target>, type = "green_location", hint = "st_..." \| fn(task, id)}, ...}` on a stage or the quest |
| the "go back" mark in the "ready to turn in" state | `return_target` (below) |

**The "go back" mark** (`return_target`):

| Value | Where the mark is |
|---|---|
| not set or `"nearest"` | on the giver, if alive and accepting a turn-in (offline too: by its squad); otherwise on the nearest to the player who accepts a turn-in |
| `"nearest_any"` | on the nearest to the player who accepts a turn-in; the giver is not a priority ("turn in to any trader: the mark is on the nearest") |
| a target (id, story id, smart terrain name, `fn(task)`…) | on it (of several, on the nearest) |
| `false` | no mark |

The base game looks for "who accepts a turn-in" on **all** locations and takes the nearest one by the global map: for online NPCs, by the `turn_in` rule (any NPC, and functions too); for offline ones, simulation squads by the rule specs with `role` / `faction` / `relation` (traders are `<faction>_sim_squad_trader` squads, a leader is `<faction>_sim_squad_leader`, the `when` condition is taken into account) and objects of specs with `story_id` / `id`. `check` is checked only for online NPCs, and a rule function `fn(npc, task)` does not find offline NPCs: for a leader, who is usually far away, write the rule as a table (the "Who gives, who accepts, who cancels?" section). The choice is recomputed once per 5 s and on `task:refresh()`. Where the mark stands now is `task:return_target()` (`addons.tasks.return_target(id)`): an id, or `nil` if there is no one to turn in to.

```lua
-- The "ready to turn in" description: give a hint if the nearest trader is not on this location
ready_descr = function(task)
  local text = task:text("st_my_ready")
  local id = task:return_target()                   -- the id of the NPC or squad with the "go back" mark | nil
  local se = id and alife_object(id)
  local sim = alife()
  local here = sim and game_graph():vertex(sim:actor().m_game_vertex_id):level_id()
  if not se or game_graph():vertex(se.m_game_vertex_id):level_id() ~= here then
    text = text .. " " .. task:text("st_my_no_trader_here")  -- "there are no faction traders here"
  end
  return text
end,
```

A target (`target`) is an object id, a story id, a smart terrain name, `"giver"`, `{id = n}`, `{story = "..."}`, `{smart = "..."}`, an array of these, or a `function(task)` that returns one of these. The function is called on every quest check (0.5–1 s), so keep it cheap.

```lua
objectives = {
  {
    id = "bases",
    text = "st_my_clear_bases",
    -- the number of targets is after the quest is given (on_give puts the list of bases into task.data)
    count = function(task) return #task.data.bases end,
    -- marks on all bases not yet cleared; the main mark is on the nearest of them
    target = function(task)
      local left = {}
      for _, id in ipairs(task.data.bases) do
        if not task.data.cleared[id] then
          left[#left + 1] = id
        end
      end
      return left
    end,
    spot = "red_location",
    -- each mark has its own hint: id is the object of this mark (here, a smart terrain), obj is this objective.
    -- The function is called on every quest check, so keep it cheap; if the text changed, the mark hint changes too
    hint = function(task, id, obj)
      return task:text("st_my_clear_base_hint", utils.smart_title_by_id(id))  -- "Enemy base '%s'"
    end
  }
}
```

Marks are placed with a `level.map_has_object_spot` check (no duplicates) and are removed when an objective is done, when the stage changes, and when the quest ends. Several quests share one mark on an object: it is removed when no one needs it. If someone else removed a mark, the quest places it again on the next check. A smart terrain icon does not erase other marks on it (`sim_smart.set_smart_spot` changes only its own icon), and `CGeneralTask` restores a lost quest mark itself; this works for base game quests too.

## Who gives, who accepts, who cancels?

An NPC rule is a spec table, an array of specs (any one fits), or a function `fn(npc, task) -> bool`:

```lua
-- all the set fields must match
{
  role = "trader",          -- "trader" | "leader" | "medic" | "mechanic" | "barmen" | "unik" | "explorer" | "any" | {list}
                            -- and "regular" (rank-and-file: no role) | "commander" (the commander of its own squad)
  faction = "actor",        -- "actor" is the player's faction now; "<community>"; {list}
  relation = "neutral",     -- the NPC faction's relation to the player: "friend" | "neutral" | "enemy" | "not_enemy"
  story_id = "my_npc",      -- or {list}
  id = 12345,               -- the object id
  name = "trader",          -- a substring of the object name
  resting = true,           -- the NPC squad is resting at a point (true) or not (false)
  check = function(npc, task) return npc:character_rank() > 500 end,  -- your own condition (needs an online NPC)
  when = function(task) return task.data.phase == 2 end  -- a condition without an NPC: the spec is in effect while it is true
}
```

| Field | Values |
|---|---|
| `givers` | a rule. If absent, the quest is not offered in dialogs (only `auto_give` or `addons.tasks.give`) |
| `turn_in` | `"giver"` is only the giver (the same NPC, by id); `"givers"` is any of `givers` (the default); `"any"` is any NPC; a rule; `false` is turn-in without an NPC: the quest completes itself |
| `cancel` | the same, plus `"turn_in"` (the default: same as turn-in); `false` means it cannot be canceled |

The role: a leader is the commander of the `<faction>_sim_squad_leader` squad; a trader, medic, barman, or mechanic is determined by the NPC name (`utils.get_npc_trade_role`), then by the squad section (`utils.npc_faction_role`). Two more roles do not exclude the others:

| Role / field | Who fits | What it is for |
|---|---|---|
| `role = "regular"` | a rank-and-file NPC: no role (`addons.tasks.npc_role(npc)` → `nil`), so not a trader, leader, medic, mechanic, or barman; the leader's guards are rank-and-file too | "any stalker" |
| `role = "commander"` | the commander of its own squad (`squad:commander_id()`); a leader is a commander too. Without a squad, no | "help with capture" from a commander (an example is `gwd_quests_assault`: the squad state, the simulation target, combat, and the path are checked by `check`) |
| `resting = true` | the NPC squad stands at its point: the squad action is "rest" (`current_action = 1`, the squad hint "resting") and there is no simulation combat; `false` means the squad is moving or in combat | "hunt together" with resting ones (an example is `gwd_quests_hunt_together`: `{role = {"regular", "commander"}, resting = true, relation = "friend"}`, and `check` verifies the squad and the pack on the location) |
| `turn_in = "giver"` / `cancel = "giver"` | exactly the NPC that gave the quest (the id is in the quest record; for a squad, its commander too, to whom `CGeneralTask` passes the quest) | turn in to the same NPC |

The fields combine: `{role = "commander", resting = true}` is the commander of a squad resting at a point; `{role = {"regular", "commander"}}` is either role. On simulation squads (the search for the "go back" mark), `"commander"` fits any squad, `"regular"` fits a squad without a role, and `resting` is checked the same way.

`check(npc, task)` sees the NPC and works only for online NPCs (in a dialog). `when(task)` does not see the NPC, so the base game checks a spec with `when` on simulation squads too: with it, it puts the "go back" mark on an offline NPC on any location. A leader quest that, without a leader, is given and accepted by any trader:

```lua
-- utils.faction_has_npc_leader("actor") means the player faction has a living NPC leader. It is false when the leader
-- died (the PDA factions tab flag), leaders were turned off at game creation, or the leader is the player
-- (bought leadership, killed the leader and took the place, started the game as the leader: utils.actor_is_faction_leader).
-- Without such a check, in these cases there is nowhere to take a leader quest: there is no NPC leader or it is no longer the leader.
local function npc_leader() return utils.faction_has_npc_leader("actor") end

-- A list of specs: any one fits. when switches them without an NPC, so the base game finds the leader's
-- squad (or the nearest traders) on another location itself and puts the "go back" mark there.
local NPC_RULE = {
  {role = "leader", faction = "actor", when = npc_leader},
  {role = "trader", faction = "actor", when = function(task) return not npc_leader() end}
}

-- One rule for giving and turning in (cancel is the same as turn-in by default): took it from the leader, and the leader later
-- died or the player became the leader: you can turn in to a trader, and the "go back" mark moves to them.
givers = NPC_RULE,
turn_in = NPC_RULE,
```

For just "the leader died" without the other cases, use `utils.is_faction_leader_dead("actor")`.

You can write the same with a function `turn_in = function(npc, task) ... end` (`addons.tasks.npc_matches(npc, rule)` checks a rule outside a quest), but then the base game will not find an offline leader, and you will have to place the "go back" mark with your own `return_target`.

To accept or refuse at the moment of "I'll take it.", use `on_accept(task, npc)`: return `false` (and, optionally, a refusal string id), and the quest is not given; the NPC answers with `refuse_text` or this string, and the quest leaves the job list of this conversation.

### A quest from any NPC: the common job dialog

A quest with `givers` can be received, turned in, and canceled at any NPC that the rules point to, not only at traders and leaders.

- **Standard dialogs.** `dm_sim_ordered_task_*` exist on almost all simulation NPCs: traders, leaders, rank-and-file stalkers, and commanders (connected through `character_dialogs.xml` / `character_dialogs_leaders.xml` in the `configs\gameplay\character_desc_*.xml` profiles). `dm_ordered_task_*` are on about 30 story NPCs with jobs (Sidorovich, Sakharov, Wolf…). Registry quests get into these dialogs.
- **The common job dialog.** For the rest (simulation medics and mechanics of some factions, barmen, story NPCs without jobs), the base game gives three common dialogs: `gw_task_job_dialog` ("I need work. Got anything in mind?"), `gw_task_finished_dialog` ("Assignment complete."), and `gw_task_cancel_dialog` ("I couldn't complete the assignment."). They are in the `global_dialogs` info portion, so they are visible at any interlocutor. The player gets it on the first update (`bind_stalker`), so the common dialog works in an old save too; NPC profiles were not edited.
- **When it is visible.** Only if this NPC has something to offer, accept, or cancel by `givers` / `turn_in` / `cancel`: it does not add empty items. The texts and the tree are like the standard ones: "I'll take it.", "Got anything else?", `offer_text`, `on_accept`, `turn_in_refuse_text`.
- **No duplicate item.** If the common dialog is shown, the standard one of the same kind is hidden (the first condition of the standard one is `dialogs.native_task_dialog_precond`), for each of the three items separately. From the next topic list, only the standard item is visible at this NPC, and where there is no standard one, the common one stays: simulation mechanics have the standard "Assignment complete." and "I couldn't complete the assignment.", but no standard "I need work. Got anything in mind?", so their "I need work. Got anything in mind?" is always the common one.
- **"I need work. Got anything in mind?" at rank-and-file NPCs.** The standard item is shown even without quests: the NPC answers "no work".
- **The event.** `actor_on_job_request(npc)` is also sent by the "I need work. Got anything in mind?" of the common dialog.

If the giver died or disappeared (the object is gone or its id was taken by another object), use `fail_if = {giver_dead = true}` (a failure `"giver_dead"`) or `fail_if = {giver_dead = "remove"}` (quietly remove, like `time_limit_action = "remove"`; the reason is in `task:info().fail_reason`). An example of "turn in to the same rank-and-file NPC":

```lua
addons.register_task("my_addon_errand", {
  title = "st_my_addon_errand_title",
  -- a rank-and-file stalker of a non-hostile faction; check is your own condition (an online NPC)
  givers = {role = "regular", relation = "not_enemy", check = function(npc, task)
    return not xr_wounded.is_wounded(npc)
  end},
  turn_in = "giver",              -- turn in only to them
  cancel = "giver",               -- and refuse only at them
  fail_if = {giver_dead = "remove"},  -- if they died, the quest is quietly removed
  on_cancel = function(task, npc)
    -- npc = nil is a quiet removal (deadline or the giver's death); the reason is in info().fail_reason
    if not npc and task:info().fail_reason == "giver_dead" then
      task:news("st_my_addon_errand_giver_dead")
    end
  end,
  objectives = {{id = "item", text = "st_my_addon_errand_obj", fetch = {section = "medkit", count = 2}}},
  reward = {money = 3000}
})
```

A working example is "Weapon accessories" of the `gwd_quests` addon (`gwd_quests_parts.script`): several simultaneous quests of one type through slots, a per-NPC pause, and `accept` by a remembered weapon section. Turn-in and refusal by the state of an item at the moment of the dialog are `turn_in` / `cancel` rules as functions plus a live objective with `done` (`latch = false`); a mark that follows the item (`target` and `hint` as functions by the `parent_id` of the server object) is "Repair a weapon" (`gwd_quests_weapon_repair.script`).

## How do you give a quest without an NPC?

```lua
auto_give = {
  on_start = true,    -- at game start (or at the first load with the addon); until the first issue it tries once per second
  event = "gw_eoc_smart_owner_changed",  -- or on an event bus event (a list of names is possible)
  -- the issue condition: with event, the event arguments after task; without event, polling once per second (timers, world conditions)
  when = function(task, smart_id, old_owner, new_owner)
    return new_owner == "bandit"
  end,
  giver = function(task) return nil end,  -- the id of the "giver" for turn_in = "giver" and fail_if.giver_dead
  -- how often (real-time ms) to try to give on on_start and on when without event: the first attempt is at once,
  -- the next ones no more often than period (once per second by default). An event (event) is not limited
  period = 10000
},
```

A quest is given only if it is available (not active, not closed, not on a pause, and `requires` and `available` are met). `available` is called once per auto-issue attempt, so you can prepare a data draft and write to the log in it. An expensive `available` (a search for targets across several locations) is a reason to set `period`. From code: `addons.tasks.give(id, {giver_id = npc:id()})` → `true` or `false, reason` (the reasons of `is_available` and also `"no_actor"`, no player (`on_load`, the main menu), `"ended"`, the quest ended right in `on_give`, and `"engine"`, `task_manager` did not create it); `force = true` skips the availability check. "An hour after the start": `when = function(task) return game.get_game_time():diffSec(start) > 3600 end`, where `start` is stored in the addon data.

When the base game calls `available`: when the NPC's job list opens, only if the NPC fits `givers` (the cheap NPC check first, then `available`); on "I'll take it." (`addons.tasks.give` without `force`), once more, because the world could have changed; on auto-issue, once per attempt.

In the first seconds after a load or a new game, the simulation is not ready yet (`sim_brain.initialized` is false until the first slow update, the event bus event `sim_initialized`): the smart terrain lists are not built, and `utils.level_bases` returns only some of the bases (the second value is `false`). While this lasts, the quest is unavailable (`is_available` → `false, "not_ready"`): it is not offered in dialogs, and `auto_give` and `addons.tasks.give` without `force` do not give it. `on_start` and `when` try again once per second, so the first `on_start` issue comes after initialization, not on the actor's first update. An `auto_give.event` event that arrived earlier does not give the quest. `addons.tasks.give(id, {force = true})` does not wait, so check the targets picked in `on_give` in these seconds yourself (`sim_brain.initialized`).

A registry quest can also be given by the base game, with the logic effect `%=give_task(<id>)%` or the script `task_manager.get_task_manager():give_task(id)`: it goes through the registry, like `addons.tasks.give(id, {force = true})` (the record, stages, callbacks), and an active one is not given again.

## How do you make a one-time or repeatable quest, or a chain?

| Field | Meaning |
|---|---|
| `repeatable = false` | the default: after a successful turn-in the quest is no longer offered; after a failure or a cancel, it is offered again |
| `repeatable = true`, `max_completions = N` | repeats; `N` is the limit of successful turn-ins |
| `cooldown = seconds` | game time after any end until a new offer |
| `retry = false` | a failure or a cancel means no more attempts |
| `requires = {tasks = {...}, no_tasks = {...}, info = {...}, no_info = {...}, factions = {...}, condlist = "..."}` | a chain: registry quests turned in at least once; `no_tasks` means none is turned in and none is running (a fork); info portions present / absent; the player's faction from the list; a logic condlist (`true` means allowed) |
| `cooldown = {completed = N, failed = M, cancelled = K}` | a pause by the result of the last end (a result not in the table means no pause) |
| `next = "<id>"`, `next_on` | give the next quest after this one ends (the "How do you make a quest chain (a campaign)?" section) |
| `available = function(task) ... end` | your own condition (an addon option is on, there are targets) |

The reason for "not allowed" is `addons.tasks.is_available(id)` → `false, "unknown" | "active" | "closed" | "cooldown" | "not_ready" | "requires" | "available"` (`"unknown"` means the quest is not registered; `"not_ready"` means the simulation is not initialized yet, see above). The state is `addons.tasks.status(id)`: `"active"`, `"ready"` (ready to turn in), `"inactive"`, `"cooldown"`, `"closed"`, `"unknown"` (neither a registration nor a record).

## How do you set a deadline and fail conditions?

```lua
time_limit = 3 * 24 * 60 * 60,   -- game seconds from the issue; or function(task) return ... end (called after on_give)
-- time_limit_until = "turn_in", -- the deadline also after readiness to turn in (by default the deadline does not fail a done quest)
-- time_limit_action = "remove", -- the deadline passed: quietly remove (the result is cancelled, no "failed" news); "fail" is a failure
fail_if = {
  giver_dead = true,             -- the giver died or disappeared; "remove" is quietly remove (the result is cancelled)
  faction_changed = true,        -- the player changed faction after the issue
  dead = {my_escort_id},         -- a guarded object died or disappeared (the target: id, story id, function)
  alarm = {relation = "enemy"},  -- an enemy NPC began to treat the player as an enemy (an alarm); true is any NPC
  attack = true                  -- the player hit an NPC (an NPC rule or true)
},
-- fail_when = "active",         -- fail_if and fail only until readiness to turn in (the default is "always")
-- fail_if of a stage (stages[i].fail_if) works only on this stage
-- your own condition: true or a reason string; checked once per 0.5-1 s. The second value "remove" is not a failure but a quiet
-- removal with this reason (like time_limit_action = "remove": the result is cancelled, the reason is in task:info().fail_reason)
fail = function(task)
  if task.data.squad_id and not alife_object(task.data.squad_id) then
    return "squad_lost"
  end
  if task.data.squad_moved then
    return "squad_moved", "remove"
  end
end,
on_fail = function(task, reason)   -- "time", "giver_dead", "faction_changed", "dead", "alarm", "attack", "squad_lost", "forced"
  utils.debug("[addon:my] failed: %s", reason)
end,
```

The time left is `task:time_left()` (seconds); the string "1 d. 5 h. 0 min." is `addons.tasks.format_time(sec)`. A new deadline is `task:set_time_limit(sec)` (from the current moment). The title and the description are recomputed once per 0.5–1 s, so the remaining time in the text updates itself; no "updated" news is sent for this.

A deadline function `time_limit = function(task) ... end` is called once, at the issue, after `on_give` (it sees the issue's `task.data`); the result is stored in the quest record and in the save: whatever changes in the world after the issue no longer changes the deadline. This is how "Clearing" of the `gwd_quests` addon gives 3 days plus 2 more for each leader on the target bases, counted at the issue.

**Quietly remove by the deadline** is `time_limit_action = "remove"` (the default is `"fail"`, a failure with the reason `"time"`): the quest is removed without the "Task failed" news and without `on_fail`. The result is `"cancelled"`: `on_cancel(task, nil)` (there is no NPC), `on_end(task, "cancelled")`, and in the history, a cancel (`times_cancelled`); `retry` and `cooldown.cancelled` work as for a cancel, and the player's "failed" / "cancelled" statistics counters do not grow. This suits hint quests without a failure ("go to the trader"):

```lua
time_limit = 14 * 24 * 60 * 60,   -- 14 game days
time_limit_action = "remove",     -- if you were late, the quest just disappears from the PDA
retry = false,                    -- and is not given again
```

**Quietly remove by your own condition** is the second value `"remove"` of `fail`: `return "reason", "remove"`. The result is the same (`"cancelled"`, `on_cancel(task, nil)`, no "Task failed" news), and the reason is in `task:info().fail_reason`. This is how you remove a quest that became impossible not through the player's fault, and leave a failure for the player's own failure. An example is "Help with capture" (`gwd_quests_assault.script`): if the squad died or someone else took the point, it is a failure; if the squad got another target from the simulation, it is a quiet removal with news:

```lua
fail = function(task)
  -- check the capture first: the base game counts the smarts objective in the same check, right after fail
  if my_point_taken(task) then
    return false
  end
  if not my_squad_alive(task) then
    return "squad_lost"                 -- a failure: on_fail(task, "squad_lost"), the "Task failed" news
  end
  if my_squad_goes_elsewhere(task) then
    return "retarget", "remove"         -- quiet: on_cancel(task, nil), task:info().fail_reason == "retarget"
  end
  return false
end,
on_cancel = function(task, npc)
  -- npc = nil is a quiet removal; the reason is in fail_reason
  if not npc and task:info().fail_reason == "retarget" then
    task:news("st_my_squad_got_other_orders")
  end
end,
```

## How do you count kills and other events?

`events = {[event name] = function(task, ...) end}` is a subscription to the event bus (`RegisterScriptCallback`) for as long as the quest is registered; the handler is called only while the quest is active. For names and arguments, see "[Event list](../../../plugins/api/events_list/)".

```lua
events = {
  -- the death of a squad NPC: if the player killed it, +1
  squad_on_npc_death = function(task, squad, se_npc, killer)
    if killer and killer.id == 0 then
      task:add_progress("kill", 1)
    end
  end,
  -- a smart terrain owner change (the gw_eoc plugin): a base from the target list stopped being hostile - mark it
  gw_eoc_smart_owner_changed = function(task, smart_id, old_owner, new_owner)
    if task.data.bases_set[smart_id] and not game_relations.is_factions_enemies(new_owner, utils.actor_base_faction()) then
      task.data.cleared[smart_id] = true
      task:add_progress("bases", 1)
    end
  end
},
-- A quest tick once per 0.5-1 s; update_period (ms) makes it less frequent. For checks that have no event.
on_update = function(task) end,
update_period = 3000,
-- on_update is also called in the "ready to turn in" state (the default is "always": for example, to watch whether the one
-- to turn in to is alive). "active" is only while the quest is not ready (a search for targets, polling bases)
update_when = "active",
```

**"The player gave an item to an NPC".** The engine sends `npc_on_item_take(npc, item)` not only when an NPC got an item from the player (a dialog, `transfer_item`), but also for the NPC's **entire own inventory** each time it goes online (equipment items arrive to it again). You cannot count "the player gave a medkit" by `npc_on_item_take` alone: a newbie may have a medkit in the equipment, and the objective would complete itself as soon as the NPC goes online. A transfer from the player (`db.actor:transfer_item`) goes as two events in a row: first `actor_on_item_drop(item)` (the item left the player's inventory), then `npc_on_item_take(npc, item)` with the same item, so compare the ids. This is how "Wounded at a point" of the `gwd_quests` addon (`gwd_quests_wounded.script`) is made:

```lua
local drops = {}  -- item id -> time_global(): just left the player (not needed in the save - fractions of a second)
events = {
  -- a medkit left the player's inventory: a transfer in a dialog, and also a drop or use
  actor_on_item_drop = function(task, item)
    if item:section() == "medkit" then
      drops[item:id()] = time_global()
    end
  end,
  -- an NPC got an item: count it only if this id just left the player (within 5 s)
  npc_on_item_take = function(task, npc, item)
    local at = drops[item:id()]
    drops[item:id()] = nil
    if npc:id() == task.data.target_npc and at and time_global() - at <= 5000 then
      task.data.helped = true  -- an objective with done = function(task) return task.data.helped end
      task:refresh()
    end
  end
},
```

**"Ask an NPC for work".** When the player picks "I need work. Got anything in mind?" at an NPC (the standard dialogs `dm_ordered_task_dialog` / `dm_sim_ordered_task_dialog`), the base game sends the event bus event `actor_on_job_request(npc)`, after it has built the NPC's job list (and also when there are no jobs). An objective "talk to a trader about work" is a handler in `events` and an NPC rule through `addons.tasks.npc_matches`. This is how the introduction "Go to the trader for new quests" of the `gwd_quests` addon (`gwd_quests_intro.script`) is made:

```lua
local TRADERS = {role = "trader", faction = "actor"}
addons.register_task("my_intro", {
  title = "st_my_intro_title",
  descr = "st_my_intro_descr",                  -- "Go to any trader of the faction for quests"
  auto_give = {on_start = true, period = 10000},
  -- turn_in is needed only for the mark: the quest is never "ready to turn in", the event below completes it
  turn_in = TRADERS,
  cancel = false,
  return_target = "nearest_any",
  objectives = {
    -- the mark on the nearest trader of the faction (online or a trader squad on any location)
    {id = "trader", text = "st_my_intro_obj", spot = false,
     target = function(task) return task:return_target() end}
  },
  events = {
    -- the player asked for work: at a trader of their faction, the quest is done (no reward: reward is not set)
    actor_on_job_request = function(task, npc)
      if npc and addons.tasks.npc_matches(npc, TRADERS, task) then
        task:complete()
      end
    end
  },
  time_limit = 14 * 24 * 60 * 60,
  time_limit_action = "remove",                 -- did not get there in 14 days: the quest is quietly removed
  repeatable = false,
  retry = false
})
```

`task:return_target()` works before readiness to turn in too: it is "who is nearest of those who accept a turn-in" by the `turn_in` rule and `return_target`, so it is handy for putting a mark on the nearest NPC of a role. To give such a quest only in a new game: a new game does not send `load_state`, so subscribe to it in the module's `on_game_start` and check a flag in `available`. The game mode is `addons.game_mode()` (the mode id: `meatgrinder`, `survival`, an addon mode; `gw_game_modes.special()` covers only Meat Grinder and Survival and does not see addon modes), and how a mode runs the game is better asked with the rules `addons.game_mode_rule(name)` (see "[Mode rules](../../lua_api/#mode-rules-rules)") than by comparing ids. The new game sector is `gw_game_state.get("sector")` (`"default"` is a regular game, `"vs_<faction>"` is "Last Frontier", `"empty"` is an empty Zone, `"gw_survival"` is survival).

## How do you give a reward?

```lua
reward = {
  money = 100000,
  items = {medkit = 3, "bandage"},          -- a section = a number, or just a section (1 piece)
  one_of = {"wpn_ak74", "wpn_abakan"},      -- one random existing section
  ammo = 5,                                 -- together with one_of: 5 packs of the first ammo_class of the given weapon
  goodwill = {faction = "actor", delta = 50}, -- the faction's relation to the player (or an array of these)
  relation = {faction = "ecolog", with = "actor", delta = 200}, -- the relation between two factions (with = "actor" is the player)
  ammo_for = "actor_weapon", ammo_for_packs = 3, -- 3 packs for the player's weapon at the moment of turn-in
  reputation = 10, rank = 5,
  info = {"my_quest_done"},                 -- info portions
  fn = function(task, npc) end              -- your own; npc is who it was turned in to (or nil)
},
-- or reward = function(task, npc) ... end
```

Any value can be a function `fn(task, npc)`. The reward is given at turn-in (after `on_turn_in`), and with `turn_in = false`, right on readiness. Sections that do not exist in the game (a weapon removed by another addon) are skipped with a warning. The same actions from code: `addons.tasks.give_money(n)`, `give_item(section, n)`, `give_random_item(list, n)`, `give_weapon(list_or_section, packs)` (→ the weapon section, the ammo section), `weapon_ammo(section)`, `change_goodwill(faction, n)`, `news(title, text, icon)`.

What was actually given (which weapon dropped out of `one_of`, which sections were skipped) is available through the callback `on_reward(task, given, npc)` after a table reward is given, the base game log line `[addon:<id>] task <id> reward: money 10000, medkit x3, ...`, and `addons.tasks.info(id).last_reward`:

```lua
-- given = {money = N, items = {[section] = number} (items, weapons, and ammo together), weapon = section,
--          ammo = section, ammo_packs = N, ammo_for, ammo_for_packs, goodwill = {{faction, delta}, ...},
--          relation = {{faction, with, delta}, ...}, reputation = N, rank = N, info = {...}}
-- A function reward (reward = function ... end) gives given = {items = {}}: it knows what it gave itself.
on_reward = function(task, given, npc)
  utils.debug("[addon:my] reward: weapon %s, ammo %s x%s", tostring(given.weapon), tostring(given.ammo),
    tostring(given.ammo_packs))
end,
```

## Where do you store quest data, and what about the save?

`task.data` is the table of this issue; it is saved by itself together with the quests (`m_data.gw_tasks` in the actor state). Values are numbers, strings, `bool`, and tables of those. Time is not `CTime` but `task:mark_time("key")` / `task:since("key")` (inside, `utils.CTime_to_table`).

- Before the issue (`available`, `on_offer`, `on_accept`), `task.data` is a draft of the next issue: what `on_accept` put there will be in `task.data` of the issued quest. On a new issue, the data starts over.
- A draft that no one touched for more than a second is discarded on an issue from code (`addons.tasks.give`, an issue by the base game): it is left over from an old offer. An issue without `force` calls `available` again (it also prepares the draft), and with `force`, the data starts empty and `on_give` fills it. You can prepare data and give at once (`task.data.x = 1; addons.tasks.give(id, {force = true})`). A dialog ("I'll take it.") and `auto_give` give with the draft that was just prepared.
- `task.data = {...}` is allowed: the table becomes the issue data (or a draft outside an issue). `task.owner`, `task.def`, and `task.prev_data` are read-only.
- `task:progress(id)` and `task:objective_done(id)` outside an issue are `0` and `false`: the progress of the previous issue (it lies in the record until a new one) is visible only in `addons.tasks.info(id).progress`.
- In `on_turn_in`, `on_reward`, `on_fail`, `on_cancel`, and `on_end`, it is the data of the finished issue; after the end, `addons.tasks.info(id).data`.
- `task.prev_data` is the data of the previous (finished) issue: outside an issue and in `on_give` of a new issue; during an issue after `on_give`, it is `nil` (move what you need into `task.data`). This is how a new issue learns what was left from the previous one: a companion squad, a chosen target.
- `task:news(text)` is a news item with the quest title; in `on_give` and `on_accept` (there is no PDA quest yet), the title is taken from `title` (it already sees `task.data`).
- The stage, progress, giver, time, and history (how many times given, turned in, failed) are saved too, so you do not need your own `save_state` for a quest.
- `on_load(task)` runs after a save with an active quest is loaded: the addon subscriptions and marks that the quest does not run itself.

## How do you control a quest from code?

```lua
local task = addons.tasks.get("my_hunt_bandits")  -- the quest object (the same as in callbacks) | nil
if task and task:status() == "active" then
  task:add_progress("kill", 2)       -- objective progress
  task:set_stage("bring")            -- go to a stage (the stage callbacks are called)
  task:ready()                       -- all done: wait for turn-in
  task:complete()                    -- complete successfully now (the reward)
  task:fail("my_reason")             -- fail with a reason
  task:cancel()                      -- cancel
end
local list = addons.tasks.list({owner = "my_hunt", status = {"active", "ready"}})
```

Flat calls with one result and arguments without tables are `addons.tasks.stage(id)`, `progress(id, objective)` → `n, count, done`, `give_from(id, giver_id, force)` → `"ok"` or a reason, and `list_by(owner, status)`. The plugin calls them through `script_call` too ("[Addon quests from a plugin](../../../plugins/api/script/#addon-quests-from-a-plugin)").

The rest is `task:stage()`, `task:progress(id)` → `n, count`, `task:objective_done(id)`, `task:giver()`, `task:elapsed()`, `task:info()`, `task:refresh()` (recompute the text and the mark now), and `task:return_target()` (where the "go back" mark is); see the "[reference](../../lua_api/#quest-object)".

## How do you make a quest on top of a task_manager.ltx section, and your own functors?

A quest section (a DLTX patch of `misc\task_manager.ltx`) with the same id as the registration is a base: `title`, `descr`, `icon`, `job_descr`, `task_complete_descr`, `abandoned_reason`, `condlist_N`, `on_init`, and others are taken from it, and the `def` fields override them. If `def` has no stages of its own, the quest is run by the section's `status_functor`. Registering on top of a section is needed to set who gives and who accepts the turn-in:

```ini
; gamedata\configs\misc\mod_task_manager_my_delivery.ltx - a DLTX patch of task_manager.ltx: a new section
[my_delivery]
title          = st_my_delivery_title
descr          = st_my_delivery_descr
job_descr      = st_my_delivery_job
status_functor = my_delivery_status
stage_complete = 1
```

```lua
-- the section exists, so it is the base; Lua sets only who offers (turn_in by default is the same NPCs)
addons.register_task("my_delivery", {givers = {role = "barmen", faction = "actor"}})

-- The section's own status functor (status_functor = my_delivery_status): fn(tsk, task_id) -> "complete" | "fail" | "reversed" | nil.
-- It sets tsk.stage = stage_complete when it is time to turn in. An error in it is nil (nothing changes).
addons.register_task_status_functor("my_delivery_status", function(tsk, task_id)
  if db.actor:object("my_delivery_item") then
    tsk.stage = 1
  end
end)

-- The section's own title/description/target functor (title_functor = my_delivery_text):
-- fn(task_id, field, value, tsk); field is "title" | "descr" | "target"; on an error, value (for the target, nil).
addons.register_task_functor("my_delivery_text", function(task_id, field, value, tsk)
  if field == "target" then
    return get_story_object_id("my_delivery_receiver")
  end
  return value
end)
```

The functor name has the addon prefix and does not match a script name or a global (otherwise it is refused, as with conditions).

## How do you give the player a companion squad?

`utils.create_companion_squad(section, smart_name)` creates a squad at a smart terrain and makes it the player's companions, like a bought squad: not a smart terrain garrison, with no simulation target. `nil` means it was not created (no section or smart terrain, too few free ids). The section of the force with which a faction goes on attacks is given by `sim_squad.get_spawn_section_name(faction)`.

```lua
on_give = function(task)
  -- The squad of the previous issue is still alive (the quest was canceled and taken again): we do not give a second one, otherwise
  -- by canceling you could collect any number of free squads. task.prev_data is the data of the previous issue; in on_give it is still there.
  local prev = task.prev_data
  local old = prev and prev.squad_id and alife_object(prev.squad_id)
  if old and old:npc_count() > 0 then
    task.data.squad_id = prev.squad_id
    return
  end
  -- The giver's (leader's) smart terrain; task:giver_id() is the id of the giver NPC
  local se_giver = task:giver_id() and alife_object(task:giver_id())
  local smart = se_giver and se_giver.m_smart_terrain_id and alife_object(se_giver.m_smart_terrain_id)
  local faction = utils.actor_base_faction()
  local squad = smart and utils.create_companion_squad(sim_squad.get_spawn_section_name(faction), smart:name())
  -- the quest is given without a squad too; the squad id is in the quest data (it will be saved)
  task.data.squad_id = squad and squad.id or nil
end,
```

Other quest helpers in `utils`: `npc_faction_role(npc)`, `squad_role(squad)`, `is_faction_npc_role(npc, role, faction)`, `level_neighbours(level_id)`, `nearest_level(level_id, pred, depth)`, `level_bases(level_id)`, `weapon_ammo(section)`, `nearest_faction_squad(faction, role, level_id)` (the nearest squad of a role on one location), `faction_squads(faction, role, level_id)` (squads of a role on all locations or on one; the nearest is `addons.tasks.nearest(ids)`), `is_faction_leader_dead(faction)` (the leader died; `"actor"` is the player's faction), `faction_has_npc_leader(faction)` (a living NPC leader exists: leaders are on, the leader has not died, and it is not the player), `actor_is_faction_leader(faction)` (the leader is the player: bought leadership, killed the leader and took the place, started the game as the leader), and `smart_title_by_id(id)` (the smart terrain title for the player). The second value of `level_bases(level_id)` says whether the list is complete (`false` means `sim_brain` is not initialized yet, and the bases from `sim_brain.level_smarts` are not in the list).

The smart terrain owner is `sim_smart.get_smart_owner(id)`: a faction or `nil`. `nil` there means both "no one owns it" and "the owner state is unavailable" (no `gw_eoc` plugin, its export failed). Where a failure must not count as an owner change (the objective "the base is no longer hostile"), use `sim_smart.get_smart_owner_state(id)` → `owner, true` (a faction, or `nil` for no owner) or `nil, false`, an unknown owner: do not touch the objective.

## How do you give a quest item?

A quest item is an item the player carries for a quest ("a crate of supplies", "a parcel for the leader", "explosives"): it cannot be dropped, sold, or used, and it disappears by itself when the quest ends. You need two things: the item section and `task:give_quest_item`.

**The section.** Inherit the base `[gw_task_item]` (`configs\misc\items\gw_task_items.ltx`): it has `quest_item = true` (the engine does not let you drop, sell, give, or put the item into a box or a corpse), `can_trade = false`, and `gw_task_item = true` (the base game cancels its use: eating, drinking, applying; the player sees the news "This is a task item - it can not be used.").

```ini
; gamedata\configs\mod_system_my_supply.ltx - a DLTX patch of the addon system.ltx tree: a new item section
; We inherit everything from gw_task_item and change only the look and the weight. We do NOT set story_id: with it the game can have
; only one such item, and we give several.
[my_supply_box]:gw_task_item
inv_name        = st_my_supply_box_name      ; a string id (text\rus|eng\st_my_supply.xml)
inv_name_short  = st_my_supply_box_name
description     = st_my_supply_box_descr
inv_weight      = 8.0
visual          = dynamics\devices\dev_instrument_1\dev_instrument_1.ogf
inv_icon        = ui_icon_equipment\items\supplies_container_weapons
inv_grid_x      = 14
inv_grid_y      = 10
```

**Giving.** `task:give_quest_item(section, n, opts)` works only in an active quest (in `on_give` and later). The items are written into the quest (and the save) and are taken from the player at the end of the issue:

```lua
on_give = function(task)
  -- 3 crates. remove: "end" (the default) - take at any end; "fail" - only on a failure and a cancel
  -- (they stay after turn-in); false - never take
  task:give_quest_item("my_supply_box", 3)
end,
```

**Handing an item to an NPC.** An item that has to be handed over is most conveniently described with a `fetch` objective (the section below): the objective is done while the items are with the player, and on turn-in the base game hands them to the NPC itself (only those that fit the `accept` filter, if set). To hand over "by hand", use `task:take_items(section, n, npc)`: `npc` is a `game_object` or the id of an online NPC (the items go to its inventory), and without it the items are deleted; it returns how many were taken. Quest items taken this way are no longer taken away at the end of the quest. An NPC never receives an item with `gw_task_item = true` (neither through `take_items`, nor `fetch.to`, nor turn-in): it is deleted, because otherwise it would stay a quest item with the NPC, and the player would take it from the corpse for good.

```lua
-- The supply squad is in place: take one crate and give it to the commander (if online), a bonus for the squad
on_update = function(task)
  local squad = alife_object(task.data.squad_id)
  local dist = squad and task:distance_to(task.data.squad_id)   -- meters; nil means the squad is on another level
  if dist and dist < 10 then
    local commander = db.storage[squad:commander_id()] and db.storage[squad:commander_id()].object
    if task:take_items("my_supply_box", 1, commander) == 1 then
      task:add_progress("deliver", 1)
    end
  end
end,
```

What the player has: `task:quest_items()` → `{[section] = given and not taken}`, `task:item_count(section_or_list[, filter])` is how many items are in the inventory (`filter` is like `fetch.accept`). Without a quest, use `addons.tasks.item_count`, `addons.tasks.take_items`, and `addons.tasks.is_quest_item(item_or_section)`. All of them, like `fetch`, do not see what is worn (equipment slots, the belt) or quest items of sections not named in the list. The same rules outside the quest API are the `opts` of the `utils` helpers:

```lua
-- How many medkits the player can give to an NPC, and take two. opts are like in the base game quests:
--   skip_equipped = true - do not count items in equipment slots and on the belt (what is worn and in the hands);
--   skip_quest = true    - do not count quest items (quest_item, gw_task_item) of sections not named in the list.
-- Without opts (nil) it is the old behavior: the whole inventory, the worn and the quest items too.
local MEDS = {"medkit", "medkit_army", "medkit_scientic"}
local opts = {skip_equipped = true, skip_quest = true}
if utils.actor_item_count(MEDS, nil, opts) >= 2 then      -- filter = nil: all items of the list sections
  -- the same opts when taking, otherwise a different item would be taken than the one counted. npc is the game_object of an online NPC
  -- (the items go to it) or nil (delete). Returns the number taken and {[section] = how many}
  local taken, by_section = utils.take_actor_items(MEDS, 2, npc, nil, opts)
end
```

- A section without `quest_item = true` gives a log warning: such an item can be dropped and sold. Base game items with `story_id` (for example `supplies_container_weapons`) can be given only one at a time.
- Quest items of a quest that disappeared from the save (the addon was removed) are taken away after a load.
- A safety net: after a load (the actor's first update) and once per 10 s, the base game removes from the player the `gw_task_item = true` items beyond those counted for quests (running issues and ones left with `remove = false`). So give such items only with `task:give_quest_item`: an item given past it (`give_item`, `alife():create`) will disappear.

## Which objectives does the base game check itself: reach, bring, kill, capture?

Besides a counter (`count` + `add_progress`) and polling (`done`), an objective can have a **kind**, which the base game checks itself on every quest check (0.5–1 s). An objective can have several kinds: it is done when all of them are done (and `done`, if set).

```lua
objectives = {
  -- Reach: the player is within 15 m of a smart terrain and stayed there for 60 game seconds without a break. The mark is on the smart terrain.
  {id = "reach", text = "st_my_reach", reach = {target = "l01_base_a", radius = 15, stay = 60}},

  -- Bring: a squad (who) at a smart terrain; all = true means all objects of who, otherwise any.
  {id = "bring", text = "st_my_bring", reach = {target = "l02_base_b", who = function(t) return t.data.squad_id end,
                                                radius = 20}},

  -- Leave: the player is farther than 80 m from a point (away). A point without an object: x, y, z and the level name (there is no mark on it).
  {id = "leave", text = "st_my_leave", reach = {point = {x = 120.5, y = 0, z = -48, level = "l01_escape"},
                                                radius = 80, away = true}},

  -- Bring items: 3 artefacts of any of the sections. "Артефакты: 1/3" is how many the player has now.
  -- The objective is live: if you sell, it is not done again, and the quest goes back to its stage (also from "ready to turn in").
  -- take = "turn_in" (the default): on turn-in, 3 pieces go to the NPC you turned in to.
  {id = "arts", text = "st_my_arts", fetch = {section = {"af_medusa", "af_vyvert"}, count = 3}},
  -- Which exact items count (only whole ones, for the right weapon...) is the accept filter, the section below.

  -- Kill: all objects of the target (the list is taken on the first check). "2/5", marks on the living.
  {id = "kill", text = "st_my_kill", kill = function(t) return t.data.mutant_squads end},

  -- Capture: the smart terrain owner is the player's faction. A counted smart terrain stays counted,
  -- an unknown owner (no gw_eoc plugin) is not counted, and a disappeared smart terrain is counted.
  -- owner: "actor" | "friend" | "not_enemy" | "neutral" | "enemy" | "none" | "<community>" | fn(owner, id, task)
  {id = "bases", text = "st_my_bases", smarts = function(t) return t.data.bases end, owner = "actor"},

  -- Capture, and specifically by a change of owner: owner_changed = true counts a smart terrain only if its owner
  -- differs from the first one known after the issue (the base game remembers it in the quest record, rec.smarts_from, the save).
  -- Why: owner = "actor" / "not_enemy" is computed relative to the player's faction, and a patch or
  -- a suit changes it. If you put on the patch of the owner of the enemy points, without owner_changed they would all be counted without a fight.
  {id = "points", text = "st_my_points", smarts = function(t) return t.data.points end, owner = "actor",
   owner_changed = true},
}
```

| Field | Meaning |
|---|---|
| `reach = {target \| point, radius = 10, stay = 0, stay_real, who, all, away}` | who (`who`, the player by default; a squad is checked by its online commander, otherwise by the squad position) is within the radius of the nearest `target` object on its level; `stay` is **game** seconds in a row (1 real second is several game seconds, by the game time speed; the start is in the save), `stay_real = true` is real seconds (not in the save: after a load the count starts over); `task:stay_left(id)` is how much is left; `away` is outside the radius |
| `fetch = {section, count = 1, take = "turn_in" \| "done" \| false, to, accept}` | items with the player; `take = "done"` takes them at once on completion (to the NPC `to` if online, otherwise deleted): "hand over to an NPC on the spot", such an objective is not live. `gw_task_item` items are always deleted, and `to` is not needed for them. `accept` is which items count and are taken (a function or a filter table, [below](#which-items-count-accept)); with it, `section` is not required. What is worn and held in the hands is not counted and not taken: items in equipment slots 1–3, 5, 7–14 (knife, weapon, binoculars, suit, PDA, detector, flashlight, artefact, helmet, backpack; 14 is an item in the hands for a script animation) and on the belt; grenades (slot 4) and the bolt (slot 6) are counted. Quest items (`quest_item` / `gw_task_item`) are not counted either if their section is not named in `section` explicitly |
| `kill = <target>` | all target objects are dead or gone |
| `smarts = <target>`, `owner = ...`, `owner_changed = true` | the smart terrain owner is as needed; `latch = false` means the owner now, not "once"; `owner_changed = true` means also not the one that was first known after the issue (against a change of the player's faction by a patch with `owner = "actor"` / `"not_enemy"`) |
| `latch = false` | on any objective: keep checking after completion (not done means back to its stage). For `fetch` this is the default. For an objective with `done` and no kinds (`reach`, `fetch`, `kill`, `smarts`), the done state afterwards is also decided by `done` (or progress `add_progress` / `set_progress` ≥ `count`): progress is not raised to `count` on completion, and if `done` returned `false`, the quest goes back from "ready" |

`count` without a number: for `fetch`, it is `fetch.count`; for `kill` and `smarts`, it is how many objects are in the list. Marks are placed by themselves: on `reach.target`, on the living ones from `kill`, and on the uncounted smart terrains (the objective's `target`, if set, takes priority). The progress of these objectives ("n/N", the title and the description that read `task:progress`, the marks) updates in the same quest check in which the base game counted it: you do not need to call `task:refresh()` for this.

The base game takes the `smarts` list once, at the first check where at least one target smart terrain was found, and stores it in the quest record: smart terrains that appear later do not get into it. A disappeared smart terrain (for example, built and demolished) is counted whenever it disappeared, so the N in "n/N" is the number of passed smart terrains, and `count = #targets` is reachable. If no smart terrain was found, the list is not taken: the next check tries again, and the objective is not done for now. Only the existence of an object with this id is checked, so a wrong id also counts as a disappeared smart terrain: pass the ids of real smart terrains. For `kill`, only the objects alive at the first check go into the list, so `count` cannot reach a number higher than that; it is better not to set `count` for `kill` (then N is the size of the list).

### Which items count: accept

Without `accept`, a `fetch` objective counts **all** items of the `section` sections, whole and broken, full packs and started ones, and on turn-in it takes the first `count` that are found in the backpack. The `accept` filter says **which exact** items count. It works everywhere `fetch` counts items: in the progress "n/N" and `task:progress(id)`; in readiness (the objective is live: if you sold or spoiled a suitable item, it is not done again); and in taking, on turn-in (`take = "turn_in"`) and at once on completion (`take = "done"`, `to`), the base game takes **only suitable** items, and unsuitable ones of the same section (for example, with low condition) stay with the player.

`accept` is a function or a filter table. A function is for when the rule is your own (a full pack, an untouched repair kit):

```lua
-- A function: fn(item, task, objective) -> bool.
--   item      - the game_object of the item in the player's inventory (it has condition(), ammo_get_count(), etc.);
--   task      - the quest object (task.data is the issue data);
--   objective - the table of this objective from the description.
-- The base game calls it for each item of the section sections on every quest check (0.5-1 s) and on turn-in, so
-- the function must be fast and without side effects. An error inside means the item is not counted (false) and a line
-- "[addon:<id>] ... fetch.accept failed" in the log.
{id = "meds", text = "st_my_meds", fetch = {section = "medkit", count = 3,
  accept = function(item, task, objective)
    return item:condition() >= 0.99   -- only untouched medkits
  end}},
```

A filter table is for when the ready fields are enough. All the set fields are checked together (AND), and an unset field checks nothing:

| Field | An item counts if |
|---|---|
| `sections` | its section is one of the list (a string or a list) |
| `exclude` | its section is none of the list (a string or a list) |
| `category` / `categories` | `utils.item_category(item)` is one of the values: `"weapon"`, `"grenade"`, `"explosive"`, `"outfit"`, `"helmet"`, `"artefact"`, `"ammo"`, `"medical"`, `"food"`, `"quest"`, `"addon"`, `"consumable"`, `"misc"` |
| `kind` / `kinds` | `utils.item_kind(item)` is one of the values: the category, refined for weapons (`"knife"`, `"pistol"`, `"smg"`, `"shotgun"`, `"rifle"`, `"sniper_rifle"`, `"heavy"`; without `debugger_category`, `"weapon"`) and attachments (`"scope"`, `"silencer"`, `"grenade_launcher"`); for the rest, `kind` equals the category |
| `min_condition` | the `game_object:condition()` condition is not lower than a number `0..1` |
| `for_weapon` | it fits the weapon of this section: ammo, a scope, a silencer, a grenade launcher (below). A string or `fn(task, objective)` → a section, for example the weapon chosen at the issue and stored in `task.data`. If there is no such section or the function returned `nil`, nothing is counted |

For `category` and `categories` (and likewise `kind` and `kinds`), the value is a string or a list; if both fields are set, any value from them fits. An unknown field or value (a typo like `min_condtion` or `category = "medicine"`) means the quest is not registered, and the reason is in the log: otherwise a typo in the filter would silently count the wrong items.

```lua
objectives = {
  -- Any medicines except the army medkit, with condition not lower than 50%. section is not needed: the candidates are the whole backpack,
  -- and the filter selects. Turn-in (take = "turn_in" by default) will take 5 suitable ones, and the rest stays with the player.
  {id = "meds", text = "st_my_meds", fetch = {count = 5, accept = {
    category = "medical",        -- utils.item_category: medkits, bandages, antirad...
    exclude = "medkit_army",     -- we do not take this section
    min_condition = 0.5,         -- game_object:condition() >= 0.5
  }}},

  -- 4 packs of ammo for the weapon given to the player in on_give (task.data.weapon = the weapon section).
  -- for_weapon is a function: the weapon is known only after the issue. kind = "ammo" cuts off scopes and silencers,
  -- which also "fit the weapon".
  {id = "ammo", text = "st_my_ammo", fetch = {count = 4, accept = {
    for_weapon = function(task, objective) return task.data.weapon end,
    kind = "ammo",
  }}},

  -- Any scope for the AK-74: a filter without section, kind = "scope" means only scope attachments of this weapon.
  {id = "scope", text = "st_my_scope", fetch = {accept = {for_weapon = "wpn_ak74", kind = "scope"}}},
}
```

**`section` and `accept` together.** Both conditions work:

- if both `section` and `accept` are set, an item from `section` **that** passes `accept` counts; `accept.sections` is not merged with `section` but narrows it: sections that are in both lists count;
- if there is no `section`, only `accept` decides, and the candidates are all inventory items. An empty table `accept = {}` without `section` is refused at registration: any item would be counted and taken, up to a weapon in the hands;
- if the `section` function returned `nil` (for example, an empty slot objective), nothing is counted: `accept` does not widen the objective to "any section";
- if there is neither `section` nor `accept`, registration is refused.

**How `for_weapon` is computed** is by the keys of the weapon section, the same way the engine shows compatible items in the inventory:

- ammo is `ammo_class`; if the weapon has a grenade launcher (`grenade_launcher_status` 1, built in, or 2, detachable), then also grenades `grenade_class`;
- a silencer is `silencer_name` with `silencer_status = 2`; a grenade launcher is `grenade_launcher_name` with `grenade_launcher_status = 2`. Built-in ones (status 1) are not counted: they cannot be removed from the weapon;
- scopes for a weapon with `use_attachment_system = true` are attachments of the `scopes` category (`debugger_category`) whose `slot_type` fits the weapon slot (`addon_slot_<N>_offset` and named slots in the weapon section or in its `parent_section`, the whitelist `<slot>_addons`) or the slot that an already fitting attachment provides (`provided_slot_type`, `slot_1`…`slot_16`, adapter rails). In GW, the `scopes` category includes both rails and laser designators: they also count as `kind = "scope"`;
- scopes for other weapons are the `scopes` list (except `none`), and without it, with `scope_status = 2`, `scope_name` (in the `scopes_sect` sections or in the weapon itself).

The whole list is `utils.weapon_parts(section)` → `{[item section] = "ammo" | "scope" | "silencer" | "grenade_launcher"}` (cached: `system.ltx` does not change in the game).

**A function on top of a filter.** If you need both the ready fields and your own rule, check the fields through `addons.tasks.item_matches(item, filter)`:

```lua
-- Full packs of ammo for the weapon from task.data: the filter fields are checked by item_matches (the same parsing as
-- the accept table; a bad filter gives false and a log line), and the pack fullness is checked by the function itself.
accept = function(item, task)
  return addons.tasks.item_matches(item, {for_weapon = task.data.weapon, kind = "ammo"})
    and item:ammo_get_count() >= item:ammo_box_size()
end,
```

- Quest items (`quest_item = true` or `gw_task_item = true`) count only if their section is named in `section` (a parcel, a supply crate: on turn-in, `gw_task_item` items are deleted, and the NPC does not get them). A filter alone never counts a quest item: `accept = {category = "artefact"}` will not take an artefact with `quest_item = true`.
- What is worn and held in the hands (equipment slots and the belt, see `fetch` above) is not counted and not taken with any filter. To take such an item, the player must move it into the backpack.
- The same filter and the same exceptions exist for the manual functions: `task:item_count(sections, filter)`, `task:take_items(sections, n, npc, filter)`, `addons.tasks.item_count(sections, filter)`, `addons.tasks.take_items(sections, n, npc, filter)`; `filter` is a function `fn(item) -> bool` or a filter table, and with it `sections = nil` means "any sections".
- An example in an addon: "Supply order" (`gwd_quests_contract`): `accept` counts and hands to the client only whole things (a full pack, an untouched reusable item) and not ones bought from the client itself (the module remembers the id of a bought one by the event `actor_on_trade_deal`); the rest stay with the player.

## How do you spawn a squad or an item for a quest?

Objects created by a quest belong to the issue: they are recorded in the quest (and the save) and are removed at its end, "do not leave garbage".

```lua
on_give = function(task)
  -- A squad at a smart terrain. cleanup: "end" (the default) - delete at any end, "fail" - on a failure and a cancel,
  -- false - leave (it goes into the simulation). An online squad does not vanish before your eyes: it is deleted when it goes offline.
  local squad = task:spawn_squad("stalker_sim_squad_novice", "l01_base_b", {cleanup = "end"})
  if not squad then
    -- no section or smart terrain, too few free ids (alife.ltx bound_spawn_squads_value) - the log line already exists
    return
  end
  task.data.squad_id = squad.id   -- the id in the quest data (it will be saved)

  -- An item on the ground at the target object (a smart terrain, story id, id) or {pos = {x, y, z}, lvid = , gvid = };
  -- parent = id puts it into the object's inventory
  local stash = task:spawn_object("af_medusa", "l01_base_a")

  -- Take into the issue an object not created by the quest (for example, by the base game): cleanup = false by default
  -- task:track(some_id, {cleanup = "end"})
end,
```

`task:objects()` gives the ids of the issue objects, and `task:release(id)` deletes now. A squad created by `spawn_squad` stands at its smart terrain until the end of the issue (it does not go into the simulation); after the end without deletion, it goes into the simulation. An attack "like the game's" (the faction attack section, news, a "Last Frontier" wave) is `utils.spawn_attack_squad(from_id, faction, target_id, {news = true})` → the squad id or `nil, reason` (`"no_smart"`, `"no_target"`, `"no_section"`, `"not_created"`; with `"no_section"`, the third value is the section that is not in `system.ltx`, or `nil` if the faction has no attack section); to take it into the issue, use `task:track(id, {cleanup = "fail"})`.

## How do you make an escort and "bring to a point"?

```lua
on_give = function(task)
  -- A convoy: the squad goes to a smart terrain and stands there (target). A reach objective with who = the squad, a failure on its death.
  local squad = task:spawn_squad("ecolog_sim_squad_novice", "l01_base_b", {target = "l02_base_a"})
  task.data.convoy = squad and squad.id
end,
objectives = {
  {id = "arrive", text = "st_my_convoy", reach = {target = "l02_base_a", who = function(t) return t.data.convoy end,
                                                  radius = 30}}
},
fail_if = {dead = function(t) return t.data.convoy end},   -- the whole squad died: a failure "dead"
```

| What you need | What to use |
|---|---|
| a squad follows the player (a prisoner, a defector, companions) | `task:follow(id)` (a squad or an NPC; its squad is taken) until the end of the issue, `{keep = true}` also after it; `spawn_squad(..., {companion = true})` |
| stop following the player | `task:unfollow(id)`; at the end of the issue it happens by itself (except `keep`) |
| a squad goes to a smart terrain and waits there | `task:send_squad(id, smart)`; `spawn_squad(..., {target = smart})`; at the end of the issue, back into the simulation (`{restore = true}` to the smart terrain where it stood before being pinned); after a load, the base game restores the pinning itself |
| a squad chases the player (an ambush, a chase) | `task:send_squad(id, "actor")` until `send_squad(id, nil)` or the end of the issue; after a load, it chases the player again |
| "arrived" | a `reach` objective with `who` |
| the distance to an object | `task:distance_to(target[, who])`, `addons.tasks.distance(a, b)` (meters, `nil` for different levels) |

`utils.make_companion_squad(squad)` / `utils.dismiss_companion_squad(squad)` / `utils.send_squad_to_smart(squad, smart)` / `utils.send_squad_to_actor(squad)` do the same without a quest (you restore the pinning after a load yourself then).

## How do you make a timer inside a quest?

```lua
on_enter = function(task)                       -- the "plant a charge" stage
  task:start_timer("boom", 120)                 -- 120 game seconds; the same key starts over
end,
timers = {
  -- called once when the timer expired (on a quest check). Timers are in the save (the time as a table),
  -- and are removed by themselves at the end of the issue
  boom = function(task, key)
    task:news("st_my_boom")
    task:next_stage()
  end
},
descr = function(task)
  local left = task:timer_left("boom")          -- seconds | nil (no timer)
  return left and task:text("st_my_boom_left", addons.tasks.format_time(left)) or task:text("st_my_descr")
end,
```

`task:stop_timer(key)` removes it. A time mark without a callback is still `task:mark_time(key)` / `task:since(key)`.

## How do you fail a quest for an alarm or a fight?

```lua
stages = {
  {id = "scout", objectives = {...},
   -- only on this stage: an enemy NPC raised an alarm (began to treat the player as an enemy) or the player hit an NPC
   fail_if = {alarm = {relation = "enemy"}, attack = true}},
  {id = "back", ...}                              -- on the way back, shooting is allowed
},
on_fail = function(task, reason)                  -- "alarm" | "attack" | ...
end,
```

`alarm` and `attack` are `true` (any NPC) or an NPC rule (like `givers`). The source is the event bus events `npc_on_fighting_actor` (once per NPC) and `npc_on_hit_callback` (who: the player); the base game subscribes to them only while such a quest is registered. "In combat now?" is `addons.tasks.actor_in_combat(rule)` → the id of an NPC whose best enemy is the player, or `nil`. A stage's `fail_if` understands the old keys too (`giver_dead`, `faction_changed`, `dead`).

`fail_when = "active"` means `fail_if` and `fail` are checked only until readiness to turn in: a done quest does not fail from a faction change or the death of a guarded NPC.

## How do you make a quest chain (a campaign)?

```lua
-- Step 1: after turn-in, it gives step 2 itself (the same giver: whoever accepted the turn-in)
addons.register_task("my_camp_1", {givers = {role = "leader", faction = "actor"}, objectives = {...},
  next = "my_camp_2"})                            -- or {"a", "b"}, or fn(task, result) -> id | list | nil
-- next_on = "completed" (the default) | "failed" | "cancelled" | "end" | {list}: after which result

-- Step 2: you cannot take it by hand before step 1 either
addons.register_task("my_camp_2", {requires = {tasks = {"my_camp_1"}}, turn_in = "giver", objectives = {...}})

-- A fork: branch B is unavailable if branch A was already taken or completed
addons.register_task("my_camp_3b", {requires = {no_tasks = {"my_camp_3a"}}, ...})
```

The next quest is given on the nearest registry poll (once per second), not inside the end of the previous one: this way the issue does not get into the `task_manager` loop over quests. Its conditions are checked (`requires`, `available`); `"not_ready"` means the attempt is repeated; the queue is saved in the save. A pause by result: `cooldown = {completed = 86400, failed = 3600, cancelled = 600}`.

## Refusing a turn-in, canceling a ready quest, a step back

```lua
turn_in = {role = "leader", faction = "actor"},
-- A trader (givers) does not accept the turn-in but explains: "Assignment complete." -> this line, the quest does not complete.
-- turn_in_refuse is who answers this way (a rule; givers by default)
turn_in_refuse_text = "st_my_go_to_leader",
-- A cancel for a quest ready to turn in too (for example, if "ready" can become impossible)
cancel_when_ready = true,
```

- `task:reset_objective(id)` makes the objective not done again (and progress 0; `keep_progress = true` keeps the progress); if its stage is earlier than the current one, the quest goes back to it.
- `task:set_stage(id, {reset = true})` goes to a stage and clears completion of the objectives of this and the following stages.

## How do you add or remove an objective after the issue?

The objectives from `def` are known from registration. If the number or set of objectives becomes known only in the game (a job board: "bring N items of section X"; an investigation: a new clue opens a new objective), objectives are added to the **current issue**:

```lua
addons.register_task("my_board_order", {
  -- The functions of objectives added after the issue. Only the objective data is written to the save, so the functions live
  -- in the quest description (it is registered anew on every on_load), and the objective connects them by the template name.
  objective_templates = {
    clue = {
      text = "st_my_clue",                                             -- the default text (an objective can set its own)
      done = function(task, obj) return has_alife_info(obj.info) end   -- obj is the objective with the fields from add_objective
    }
  },
  stages = {
    {id = "search", objectives = {{id = "first_clue", text = "st_my_first", count = 1}}},
    {id = "report", objectives = {{id = "talk", text = "st_my_talk", count = 1}}}
  },
  on_give = function(task)
    -- An objective from data alone (no functions): bring 3 medkits. It is saved together with the issue.
    task:add_objective({id = "medkits", text = "st_my_medkits", fetch = {section = "medkit", count = 3}})
  end
})

-- Later, for example in an event handler: a new clue is an objective by the "clue" template on the "search" stage.
-- The table fields (info, text) go on top of the template fields; the template's done function reads obj.info.
local task = addons.tasks.get("my_board_order")
task:add_objective({id = "clue_2", template = "clue", info = "my_clue_2_found", text = "st_my_clue_2"}, "search")

task:remove_objective("first_clue")      -- an objective from def can be removed too (only in this issue)
task:has_objective("clue_2")             -- true
task:objective_ids("search")             -- {"medkits", "clue_2"}: the stage objectives in this issue (nil is the current stage)
```

- `task:add_objective(obj, stage)` → `true` / `false`. `obj` is an objective in the same format as in `def` (`id` is required; the kinds `reach` / `fetch` / `kill` / `smarts`, `count`, `optional`, `hidden`, `spot`…), but **data only**: strings, numbers, booleans, and tables of those. A function, userdata, or a key that is not a string or a number is refused with a log warning. Functions (`done`, `count`, `hint`, `fetch.accept`, `on_done`…) go into `def.objective_templates[name]`, the objective refers to a template by the field `template = "name"`, and its fields go on top of the template fields. `stage` is a stage id or number, and `nil` is the current one (for a quest "ready to turn in", the last one).
- A required objective on an already passed stage (or for a quest "ready to turn in") returns the quest to that stage, like `reset_objective`. An optional one (`optional = true`) does not.
- A refusal (`false` and a warning): the quest is not active; the `id` is already in the issue or in `def` (a removed `def` objective does not free its `id`); there is no such template or stage; the objective fails the registration checks (for example, `fetch` without `section` and `accept`).
- `task:remove_objective(id)` → `true` / `false`: the objective (added or from `def`) leaves the issue together with its progress and marks. A stage whose objectives were all removed counts as passed (if the stage has `done`, when `done` returns `true`). A stage that had no objectives in `def` either still waits for `set_stage` / `ready`.
- Added and removed objectives live until the end of the issue and are saved in the save (the record fields `extra` and `removed`); the next issue starts with the `def` objectives again. If a new version of the addon no longer has the template or stage, the objective from the save goes without the template functions (or is skipped if there is no stage), with a log warning.
- The same from code: `addons.tasks.add_objective(task_id, obj, stage)`, `remove_objective(task_id, id)`, `has_objective(task_id, id)`, `objective_ids(task_id, stage)`.

A quest id still has one active issue. Several simultaneous issues of one quest are slots (the next section).

## How do you give one quest several times at once: slots

A quest id has one active issue. If you need several simultaneous issues of one description (a job board, three "bring N items" assignments from different NPCs, several investigations at once), the quest is registered with **slots**: `addons.register_task_slots(id, n, def)` registers the quests `<id>_1 .. <id>_<n>` with one description.

```lua
-- The my_board addon module. A job board: up to three "bring N items" orders at once, each from its own NPC.
local ORDERS = {
  {section = "medkit", count = 3},
  {section = "bandage", count = 5},
  {section = "conserva", count = 2},
}

local ORDER_DEF = {
  -- The title and the description are functions: all slots share one description, and only task.data tells them apart. Without this,
  -- the PDA and the turn-in dialog would have three identical lines.
  title = function(task)
    return game.translate_string("st_my_board_order_title") .. " " .. addons.tasks.item_name(task.data.section)
  end,
  givers = {role = "trader", faction = "actor"},   -- traders of the player's faction offer it
  turn_in = "giver",                               -- turn in to the same trader that gave it
  repeatable = true,                               -- a slot can be taken again after turn-in
  cooldown = 3600,                                 -- the pause is counted for each slot separately (game seconds)
  -- The order draft: available is called before an offer in a dialog and on an issue without force; before the issue, task.data is
  -- the draft of exactly this slot. The order is chosen once, so that on "I'll take it." the one that was offered does not change.
  available = function(task)
    if task.data.section == nil then
      local o = ORDERS[math.random(#ORDERS)]
      task.data.section, task.data.count = o.section, o.count
    end
    return true
  end,
  on_give = function(task)
    -- An objective from the draft data: each slot has its own section and its own number (task:add_objective)
    task:add_objective({id = "bring", text = "st_my_board_bring",
      fetch = {section = task.data.section, count = task.data.count, take = "turn_in"}})
  end,
  reward = {money = 2000},
}

function on_load(ctx)
  -- Registers my_board_order_1, my_board_order_2, my_board_order_3. The group name (my_board_order) does not
  -- become a quest. false is a refusal (a bad name, n outside 1..32, an error in def, auto_give, a slot name is taken); the reason is in the log.
  if not addons.register_task_slots("my_board_order", 3, ORDER_DEF) then
    utils.warn("[my_board] order slots are not registered")
  end
end

-- Give an order from your own code (for example, by a button on the board): the first free slot.
local function take_order(giver_id)
  local slot, why = addons.tasks.give_slot("my_board_order", {giver_id = giver_id})
  if not slot then
    -- why: "full" means all three slots are busy; otherwise the give reason for this slot ("available", "requires", "no_actor"...)
    utils.debug("[my_board] no order: %s", tostring(why))
    return nil
  end
  return slot                                      -- "my_board_order_2" and so on: the quest id for addons.tasks.*
end

-- How many orders are running now (given or ready to turn in)
local function orders_running()
  return #addons.tasks.slots("my_board_order", {"active", "ready"})
end

-- An event about any slot arrives with the slot id: slot_of gives the group and the number
local function on_task_state(task_id, state)
  local group, k = addons.tasks.slot_of(task_id)
  if group == "my_board_order" and state == "completed" then
    utils.debug("[my_board] order %d done", k)
  end
end

function on_game_start()
  RegisterScriptCallback("gw_task_state", on_task_state)
end
```

- **Each slot is a regular quest.** It has its own record and its own key in the save (`m_data.gw_tasks["my_board_order_2"]`), its own `status` / `info`, its own PDA line, its own `task.data`, and its own counters, `cooldown`, and `max_completions`. All `addons.tasks.*` functions accept a slot id, and the `gw_task_state` event arrives with the slot id. Slots do not change the save format or the meaning of the rest of the quest API.
- **The standard job dialog offers one slot of the group**: the first one that passes `givers` and `is_available`. Without this, the NPC would show `n` identical offers. If you took slot 1, slot 2 is offered in the next conversation.
- `addons.tasks.give_slot(id, opts)` → a slot id or `false, reason`. It gives the **first free** slot: a free one has the status `"inactive"` (not given, not in `cooldown`, not closed). `opts` are like for `give` (`giver_id`, `force`). The reason: `"unknown"` means there is no such group, `"full"` means there is no free slot, otherwise the `give` reason for the chosen slot.
- `addons.tasks.free_slot(id)` → the id of the first free slot or `nil`; `addons.tasks.slots(id, status)` → the slot ids in order (`status` is like in `list`: a string or a list, `nil` is all); `addons.tasks.slot_of(task_id)` → the group name and the slot number or `nil`.
- A specific slot can also be given directly: `addons.tasks.give("my_board_order_3")`, like any quest.
- Slots do not accept `def.auto_give`: all free slots would be given at once on one event. Give with `give_slot` from your own event handler.
- `n` is from 1 to 32: all slots are iterated on every offer. Do not reduce `n` in a new version of the addon: an active slot `<id>_5` in the save, without a registration, becomes an "orphan", and its PDA line fails (the section "What happens on an error in a function or when an addon is removed?"). You can increase it.
- In the callback error line in the log (`! [addon:<id>] task '<id>' ...`), the name of another slot of the same group may appear: there is one function for all slots. To see which slot is working, look at `task.id`.
- `addon_reload` removes the slots together with the addon registrations; the slot quests keep going, and `on_load` registers the group again (possibly with a different `n`).

## How do you know a quest changed state: the gw_task_state event

The event bus event `gw_task_state(task_id, state, stage, owner, prev, reason)` arrives on every state change of a registry quest, your own addon's or another's. It suits achievements, journals, statistics, and quests "after someone else's quest".

```lua
-- The addon module: the subscription in on_game_start (on addon_reload it is removed by itself)
local function on_task_state(task_id, state, stage, owner, prev, reason)
  -- state: "active" - given (prev == nil), moved to the stage stage, or returned from "ready" (prev == "ready");
  --        "ready" - all stages passed, waiting for turn-in (stage == nil);
  --        "completed" | "failed" | "cancelled" - the end of the issue (stage is the stage it ended on, or nil)
  -- reason: the reason for "failed" and for a quiet "cancelled" ("time", "giver_dead", your own fail reason), otherwise nil
  if state == "completed" and owner == "gwd_quests" then
    utils.debug("[my_stats] quest %s done", task_id)
  end
end

function on_game_start()
  RegisterScriptCallback("gw_task_state", on_task_state)
end
```

- It arrives after the quest callbacks (`on_give`, `on_enter`, `on_stage`, `on_end`…): `addons.tasks.status` and `info` in the handler are already new.
- An issue is one `"active"` event with the stage the quest ended up on after `on_give` (if `on_give` called `set_stage`, the new stage at once). A quest that finished inside its own issue (`on_give` / `on_enter` called `fail` or `cancel`) gives no events.
- A save load gives no events: the current state is `addons.tasks.list` / `status`.
- Base game quests from `task_manager.ltx` without a registry registration give no events.
- A plugin subscribes the same way (`event_subscribe("gw_task_state", ...)`): all arguments are strings or `NIL`.

## Slot objectives, pinning squads, the reward text, helpers

**Slot objectives.** The `def` objectives are known from registration; to add or remove an objective in the current issue, use `task:add_objective` / `remove_objective` (the section "How do you add or remove an objective after the issue?"). Another way, without changing the issue, for a variable number of recipients ("carry crates to 2–5 garrisons"), is `N` slot objectives where `optional` and `hidden` are functions: a slot without a recipient does not hold the stage and is not written into the description.

```lua
-- Slots 1..MAX: the recipients are chosen in on_give and lie in task.data.recipients (an array of squad ids).
-- optional / hidden are asked on every quest check: fn(task, obj) -> bool (an error in the function means false)
local MAX = 5
local function slot(i)
  return {
    id = "slot_" .. i,
    text = "st_my_slot",
    -- an empty slot: not required (the stage ends without it) and not visible in the description
    optional = function(task) return task.data.recipients[i] == nil end,
    hidden = function(task) return task.data.recipients[i] == nil end,
    -- the slot target is its squad (nil means no mark)
    reach = {target = function(task) return task.data.recipients[i] end, radius = 5, stay = 3},
  }
end
local objectives = {}
for i = 1, MAX do objectives[i] = slot(i) end
```

**Pin a squad to a smart terrain or send it after the player.** `task:send_squad(id, smart)` gives a squad a smart terrain target (`scripted_target`): it goes there and stands, does not go on an attack, and is not packed into a garrison (`sim_garrison_pack`) when the player leaves the location. `task:send_squad(id, "actor")` makes the squad chase the player (an ambush, a chase). `task:spawn_squad` without `target` and `companion` likewise holds the squad at the spawn smart terrain.

The pinning is marked: `utils.send_squad_to_smart` / `utils.send_squad_to_actor` set `__gw_keep_target` on the squad (`send_squad_to_smart(squad, nil)` removes it). Without the mark, the `gw_eoc` plugin erases `scripted_target` on the squad's nearest update; this is what happens with `alun_utils.create_squad` and when assigning `squad.scripted_target = ...` directly. Hold a squad through `send_squad` or the `utils` helpers. After a load (the actor's first update), the base game restores the pinning itself from the quest record: the engine writes neither the target nor the mark to the save. A squad with someone else's `scripted_target` (a companion, a hunter, a mode squad) is not touched by the base game.

```lua
on_give = function(task)
  -- hold the garrison at its smart terrain until the end of the issue; restore = true: on release (send_squad(id, nil) or the end
  -- of the issue) the squad's simulation target becomes the smart terrain where it stood before pinning, so the squad does not leave the base
  task:send_squad(task.data.squad_id, task.data.smart_id, {restore = true})

  -- an ambush: the squad follows the player wherever they are, until send_squad(id, nil) or the end of the issue
  -- (this is how "Parcel" of the gwd_quests addon runs an ambush: gwd_quests_parcel.script)
  -- task:send_squad(task.data.ambush_id, "actor")
end,
-- release now (restore is taken from the pinning; {restore = false} releases without a target)
-- task:send_squad(task.data.squad_id, nil)
```

The price of holding: a pinned squad does not take part in offline combat (neither in meta-combat with packed garrisons nor in paired skirmishes) and is not packed into a garrison. If a squad must fight, do not keep it pinned.

At the end of the issue, the base game releases the squad after `on_end`: to the smart terrain where it stood (`restore = true`) or without a target. You cannot set a different target from `on_end`, for example the one nearest to where the squad is now: the release would erase it. Then pin it yourself: `utils.send_squad_to_smart(squad, smart)` at the issue and again by `on_update` polling (after a load there is no `scripted_target`), and in `on_end`, `utils.send_squad_to_smart(squad, nil)` and `sim_squad.set_target(squad, smart id)`. Whether a smart terrain suits the squad by the simulation rules is `smart:target_precondition(squad)`. An example is "Hunt together" (`gwd_quests_hunt_together.script`): after the hunt, the squad goes to the nearest point that is free or of its own faction.

**The reward text.** `addons.tasks.reward_text(reward, task, opts)` is the reward as one string for a line ("I'll pay %s"): money, items by `inv_name`, `one_of`. `reward = nil` is this quest's reward; reward functions are called the same way as on turn-in, so an `items` function that picks artefacts once in `task.data` will name in the line the same ones it later gives.

```lua
reward = {money = 20000, items = function(task) return my_pick_artefacts(task) end},
offer_text = function(task, npc)
  -- "20000 RU, Medusa and Soul"; {dot = false} means no trailing dot: the string has its own dot after %s
  return task:text("st_my_job", addons.tasks.reward_text(nil, task, {dot = false}))
end,
```

The time in a text is `addons.tasks.format_time(sec, {dot = false})`: "1 d. 5 h. 0 min" without a dot, for strings like "Time left: %s." (without the option, "...min." and in such a string you would get "min.."). Item names are `addons.tasks.item_name(section)`, a list is `names_text({sections})` ("A", "B", and "C"), and any texts joined with "and" are `join_text({...})`.

**Quest helpers.**

| What you need | What to use |
|---|---|
| the role of an NPC and a squad | `addons.tasks.npc_role(npc)`; `utils.npc_faction_role(npc)`, `utils.squad_role(squad)`, `utils.is_faction_npc_role(npc, role, faction)` |
| squads of a faction role | `utils.nearest_faction_squad(faction, role, level_id)` is the nearest on one location; `utils.faction_squads(faction, role, level_id)` is on all locations or on one; the nearest from a list of ids is `addons.tasks.nearest(ids)`, `nearest_n(ids, n)`; "by transitions between locations, then by distance" is `addons.tasks.nearest_by_level(ids, rings)` → `id, ring` |
| locations, bases, smart terrains | `utils.level_neighbours(level_id)`, `utils.nearest_level(level_id, pred, depth)`; `utils.level_bases(level_id)`, `level_smarts(level_id, pred)`, `level_resources(level_id)`, `level_lairs(level_id)` → `ids, complete` (`false` means `sim_brain` is not initialized yet); `utils.nearest_level_smart(level_id, pred)` → the smart terrain nearest to the player and the distance; `utils.actor_near_smart(id, m)` (100 m by default); `utils.smart_title_by_id(id)` is the title for the player |
| a garrison and services at a smart terrain | `utils.smart_garrison(smart_id, faction)` → `{squads, packed, npc_count}`; `utils.smart_service_squad(smart_id, role, faction)` → `id` \| `nil, true` (only a packed one) \| `nil, false`; `utils.hire_smart_trader(smart_id, {role = "mechanic", pay = false})` → `true` or `false, reason`, `utils.smart_trader_cost(role)` is hiring a trader (a mechanic), as in the squads dialog |
| leaders | `utils.leaders_enabled()` means leaders are on in this game; `utils.is_faction_leader_dead(faction)`; `utils.faction_has_npc_leader(faction)` means a living NPC leader exists; `utils.actor_is_faction_leader(faction)` means the leader is the player (`"actor"` or `nil` is the player's faction); `utils.enemy_leader_squads(faction)` → `ids, {[id] = faction}` |
| mutants | `utils.mutants_enabled()` (`mm_options` `enable_spawn_mutants`: a mutant quest only with spawn on); a mutant squad is `is_squad_monster[squad.player_id]`; `utils.squad_removed_by_packing()` in the `squad_on_remove` handler means the squad was packed into the smart terrain meta-garrison and did not die |
| the killer is the player or their companion | `addons.tasks.is_actor_side(id \| game_object \| server object)` |
| faction statistics | `utils.faction_stat(faction, key)` → `value, known` (`resource_count`, `base_count`, `total_power`… from `sim_factions.faction_information`) |
| items | `utils.item_category(item_or_section)` → `"weapon"`, `"outfit"`, `"helmet"`, `"artefact"`, `"medical"`, `"food"`, `"ammo"`…; the refined kind is `utils.item_kind` (`"pistol"`, `"rifle"`, `"scope"`, `"silencer"`…); `utils.weapon_parts(section)` → `{[section] = "ammo" \| "scope" \| "silencer" \| "grenade_launcher"}`; `addons.tasks.item_matches(item, filter)` (the `fetch.accept` fields); `utils.weapon_ammo(section)`; `addons.tasks.actor_weapon()` → the player's weapon section and its ammo |
| a heavy target function (a walk over all squads) | `target_period = ms` in `def`: the result is held this long (a new stage, a done objective, and `task:refresh()` reset it) |
| a deal: prices by items, a trader | `actor_on_trade_deal(..., sold_prices, bought_prices)`; `addons.trade_partner()`; whether the engine has an event is `addons.has_engine_event(name)` (`lua_api.md`, "Events for quests") |
| faction relations | `addons.tasks.change_relation(faction, with, delta)` (and the reward `relation = {faction, with, delta}`) |

## Sketches of ideas on this API

Short sketches (not finished quests): what each idea takes from the API. String and section names are examples.

**An artefact to order.** `objectives = {{id = "art", fetch = {section = function(t) return t.data.art end}}}`, the section is chosen in `on_accept`; on turn-in, the artefact goes to the client, `reward.money`.

**Sabotage.** A quest explosive; "planting" means standing at the target, then leaving before the explosion.

```lua
on_give = function(task) task:give_quest_item("my_charge", 1) end,
stages = {
  {id = "plant", objectives = {{id = "plant", text = "st_my_plant",
     -- 10 s at an object at an enemy base with the charge in the inventory; on completion the charge is taken (take = "done")
     reach = {target = function(t) return t.data.base end, radius = 5, stay = 10},
     fetch = {section = "my_charge", take = "done"},
     on_done = function(task, obj)
       task:spawn_object("my_charge_planted", "actor")   -- the charge on the ground, cleanup "end"
       task:start_timer("boom", 60)
     end}}},
  {id = "leave", objectives = {{id = "leave", reach = {target = function(t) return t.data.base end, radius = 100,
     away = true}}}}
},
timers = {boom = function(task) if task:stage() == "leave" then task:fail("caught") end end},
```

**Reconnaissance.** Visit N smart terrains without raising an alarm: a `reach` objective for each (or one `done` objective with a counter of the visited ones), `fail_if = {alarm = {relation = "enemy"}}` on the reconnaissance stage, and turn-in to a leader.

**Rescuing a prisoner.** An NPC at an enemy base (`spawn_squad` of your own faction at an enemy smart terrain, `cleanup = "fail"`), the "find" stage is `reach = {target = <squad>, radius = 5}`, `on_leave` is `task:follow(id)`; the "home" stage is `reach = {target = <your base>, who = <squad>}`; `fail_if = {dead = <squad>}`.

**A defector.** The same as a prisoner, but the NPC is an existing one (`task:track(id)`, `task:follow(id, {keep = true})` keeps them as a companion), and turn-in is `turn_in = "giver"`.

**After a surge.** `auto_give = {event = "surge_on_end", when = function(task, kind, skipped) return kind == "surge" end}`; the objectives are `fetch` of artefacts (`count`) and/or `kill` of mutants of the nearest lair (`utils.level_lairs(level_id)`, the squads on it).

**A negotiator.** A parcel to the leader of a neutral faction → relations.

```lua
givers = {role = "leader", faction = "actor"},
turn_in = {role = "leader", relation = "neutral"},  -- turn-in is to a neutral leader (the "go back" mark is on their squad)
on_give = function(task) task:give_quest_item("my_parcel", 1) end,
objectives = {{id = "parcel", fetch = {section = "my_parcel"}}},   -- on turn-in, the parcel goes to the leader
-- npc is the leader it was turned in to: the relations of their faction with the player's faction +300.
-- Only the whole reward field (relation) can be a function, not a value inside its table
reward = {relation = function(task, npc)
  return npc and {faction = character_community(npc), with = "actor", delta = 300} or nil
end},
```

**Supplies.** `give_quest_item` of crates, the objective "squads supplied" is a counter by `task:take_items(..., commander)` at each squad (or `reach` + `fetch` with `take = "done"` for each squad), `sim_offline_control.add_power_bonus` in `on_done`.

## Event subscriptions and addon_reload

An addon module's own subscription (`RegisterScriptCallback` in `on_game_start`) is removed on `addon_reload` by itself: the base game finds it by the module where the handler is declared. The quest `events` field is a subscription for the whole time the quest is registered, and the handler is called only while the quest is active. If you need a subscription only during a quest, `events` is more convenient: you do not have to remove anything by hand.

## What happens on an error in a function or when an addon is removed?

- A Lua error in any `def` function is the line `! [addon:<id>] task '<id>' <what> failed:` with a stack in the log, and a safe value: NPC rules, conditions, and `done` give `false`, `fetch.accept` gives `false` (the item is not counted), `on_accept` gives `false` (the quest is not given), texts give the default text, objectives get no mark, and callbacks do nothing. The quest goes on.
- `addon_reload <id>` removes the registration but not the quest: after `on_load`, the addon registers it again, and the active quest goes on with the same stages and data.
- If an addon was removed and its quest is active in the save: a quest with no registration and no `task_manager.ltx` section is not created, its PDA line fails, and the log has the warning `task [...] has no registration and no section`. There is no crash; if you bring the addon back, the quest history is in place.

## Limits

- Quests are offered in job dialogs: the standard `dm_sim_ordered_task_*` / `dm_ordered_task_*` and the common `gw_task_*_dialog` (for NPCs without standard ones). The common dialog list is computed on each showing of the conversation topics with an NPC that has no standard dialogs or has not met them yet in this session: the `givers` and `available` rules must be cheap.
- A quest id has one active issue. Several simultaneous quests of one type are slots `addons.register_task_slots(id, n, def)` (the section "How do you give one quest several times at once: slots"): the number of slots (up to 32) is set in advance, and the names `<id>_1..N` are visible in the PDA and the log.
- A simulation NPC offers base game jobs randomly (30% nothing, one job per visit); addon quests do not depend on this randomness and all that fit are offered.
- Another addon sees a quest state change by the event bus event `gw_task_state` (the section "How do you know a quest changed state"); the current state is `addons.tasks.status` / `list` / `info`.
- There is no separate "give an item to an NPC" dialog in the middle of a quest: handing over an item goes through the quest turn-in (`fetch`, `take = "turn_in"`), proximity (`reach` + `fetch` with `take = "done"`), or your own addon dialog.
- A `reach.point` without an object gives no marks (a PDA mark is placed only on an object): for a mark, use a smart terrain or an object.
- The engine timer in the PDA (`give_task` with a time) is not used: the registry counts the deadline, so that a done quest does not fail.
- `alun_utils.create_squad(section, smart)` sets `scripted_target` **without the holding mark** `__gw_keep_target`: with the `gw_eoc` plugin, the target lives until the squad's first update, then the squad goes into the regular simulation. This is how base game bought squads, hunters, the consequences of a leader's death, and smart terrain defense squads behave. The mark is deliberately not set in `create_squad` itself: a squad with a held target is not packed into a garrison and drops out of offline combat. If an addon needs the squad in place, use `task:spawn_squad` / `task:send_squad` or `utils.send_squad_to_smart` / `utils.send_squad_to_actor` right after `create_squad` (the section "Slot objectives, pinning squads…").
