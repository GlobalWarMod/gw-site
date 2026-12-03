---
title: "How to: a new mutant"
description: "Short answers for an addon that adds a mutant: the creature section, sounds, squads in the simulation, loot. Everything is done with DLTX patches and Lua, no base game files are copied."
sidebar:
  label: "Mutants"
  order: 100
importedUpdated: 2026-11-09
---

Short answers for an addon that adds a mutant: the creature section, sounds, squads in the simulation, loot. Everything is done with DLTX patches and Lua, no base game files are copied.

## How do I add a new mutant?

Declare the section with a patch and inherit it from a similar base game mutant (`configs\creatures\m_<species>.ltx`). The class, species, animations and behavior come from the parent. The new section has only its own differing keys.

```
my_dogs\
  addon.ltx
      [addon]: id, version, type
  gamedata\
    configs\creatures\mod_m_dog_my_dogs.ltx
        mutant section (a patch of m_dog.ltx and the whole system.ltx tree)
    meshes\monsters\my_dogs\my_dog.ogf
    meshes\monsters\my_dogs\my_dog_dead.ogf
        own model (optional)
    sounds\monsters\my_dogs\...
        own sounds (optional)
```

```ini
; gamedata\configs\creatures\mod_m_dog_my_dogs.ltx
; A new mutant based on the base black dog: class SM_DOG_S, species = dog
[my_dog_alpha]:dog_strong_black
; model of the live and the dead body, path from meshes\ without .ogf
visual          = monsters\my_dogs\my_dog
corpse_visual   = monsters\my_dogs\my_dog_dead
MaxHealthValue  = 1.6                 ; base game dogs have 0.75...1.33
immunities_sect = my_dog_alpha_immunities

; Immunities: a damage multiplier, lower means tougher.
; We inherit the strong dog's immunities and change two keys
[my_dog_alpha_immunities]:dog_immunities_strong
fire_wound_immunity = 0.3             ; bullets
burn_immunity       = 0.4             ; fire
```

- Check: `g_spawn my_dog_alpha` in the console (non-MASTER_GOLD builds) spawns the mutant next to the actor. The log shows `* [addon:my_dogs] ...mod_m_dog_my_dogs.ltx patches ...system.ltx`.
- Use a model with the bones and animations of the parent's species: the dog class expects dog animations.
- Editing `![dog_normal]` changes all base game dogs. For a new mutant, make a new section.

More: [DLTX: syntax](../../patches/#syntax). For models, see [Models and textures](../models_textures/).

## Which keys are usually changed?

| Key | What it sets |
|---|---|
| `visual`, `corpse_visual` | model of the live body and the corpse |
| `immunities_sect` | section of damage multipliers by type (`fire_wound_immunity`, `burn_immunity` ...) |
| `protections_sect` | hide armor (`skin_armor`, `hit_fraction_monster`) |
| `attack_params` | attack section: the 3rd column of a `stand_attack_N` line is the hit power |
| `MaxHealthValue` | toughness of the variant (in the base game: 0.75 for weak ones, 1.33 for the black dog) |
| `sound_*` | sounds (see the question below) |
| `icon` | mutant icon in the PDA |

- Do not touch `class` and `species`: see "[Can I make my own mutant species?](./#can-i-make-my-own-mutant-species)".
- `$spawn` is needed only by the level editor. It has no effect in the game.

More: for samples, see the `[dog_*]` sections in `configs\creatures\m_dog.ltx`.

## Can I make my own mutant species?

Yes, but it is expensive. For monsters, the faction is the `species`. The engine takes relations (`[monster_relations]` in `creatures\game_relations.ltx`) and the `team` number (`[monster_communities]`) from it. An unknown `species` crashes with `item not found, id`. That is why a new mutant takes the `species` and `class` of its parent (`dog`, `boar`, `bloodsucker` ...).

If you still need your own species:

- add it to the **end** of `communities` in the `[monster_communities]` section, with a unique `team`. Numbers 106..127 (monsters) are taken. Free ones are listed in "[Which team number should I give a new faction?](../factions/#what-team-number-do-i-give-a-new-faction)";
- add a species row to `[monster_relations]` and a new column to **every** row of the matrix;
- choose a `class` from those registered in `scripts\class_registrator.script`;
- scripts also use `species`: the butchering window (`ui_mutant_loot.script`, off by default) knows only base game species.

If `team` matches a human faction, monsters of this species do not see its NPCs and the player and do not attack them.

More: "[Which team number should I give a new faction?](../factions/#what-team-number-do-i-give-a-new-faction)" (table of numbers), [What is not picked up or needs a restart](../../troubleshooting/#what-is-not-picked-up-or-needs-a-restart).

## How do I give a mutant its own sounds?

The `sound_*` keys are path prefixes relative to `sounds\`, without `.ogg`. The engine takes the file `<prefix>.ogg` and the numbered `<prefix>0.ogg`, `<prefix>1.ogg` ... - as many as exist.

```ini
![my_dog_alpha]
; sounds\monsters\my_dogs\idle_0.ogg, idle_1.ogg ...
sound_idle        = monsters\my_dogs\idle_
sound_aggressive  = monsters\my_dogs\attack_  ; chases the enemy
sound_take_damage = monsters\my_dogs\hurt_
sound_die         = monsters\my_dogs\die_
```

- The other sounds (`sound_eat`, `sound_threaten`, `sound_panic` ...) stay as in the parent.
- Make the sounds mono. The engine (OpenAL) does not position stereo sound in space, so you cannot tell where it comes from.

More: [How do I replace a game sound?](../sounds_localization/#how-do-i-replace-a-game-sound)

## How does the mutant get into the world?

Mutants live in squads (`faction = monster`). The simulation places them on lairs (smart terrains with `lair = 1`). The squad is chosen from the level list in the new game options (the mutants tab). The easiest way is to add the mutant to the base game squads. Then it appears everywhere they do:

```ini
; gamedata\configs\misc\squad_descr\mod_monsters_squads_my_dogs.ltx
; patch of monsters_squads.ltx: add to the base dog pack composition
![simulation_dog]
>npc_random = my_dog_alpha
```

A pack of your own needs a section of its own. Start the name with `simulation_` or `monster_sim_squad_`: only such squads are shown by the mutants tab in the options.

```ini
; the same file: your own pack
[simulation_my_dogs]:online_offline_group
faction      = monster
npc_random   = my_dog_alpha, dog_strong_black
npc_in_squad = 3, 5
```

- Squad lists by level are player options (`axr_options.ltx`). A patch does not change them. The player adds your pack to a list manually, or Lua places it (next question).
- Old save: squads that already stand in the world do not change. Only new squads get the new composition.

More: [How do I describe my own squad?](../world_spawn/#how-do-i-describe-my-own-squad)

## How do I place my own pack on lairs without player setup?

Hook `sim_smart.spawn_mutants(smart, limit)`. The simulation calls it when a lair is due a mutant squad. Sometimes create your own pack instead of the squad from the options.

```lua
-- gamedata\scripts\my_dogs_main.script (the addon's [lua] entry)
function on_load(ctx)
  addons.hook("sim_smart.spawn_mutants", function(next, smart, limit)
    -- every fifth lair gets your own pack
    if math.random(5) == 1 then
      sim_squad.create_squad(smart, nil, nil, "simulation_my_dogs", nil, 1)
      return
    end
    return next(smart, limit)            -- otherwise - as in the base game
  end)
end
```

- The simulation still decides when and how many squads to place. The hook changes only which squad.

More: [How do I change a base game function without copying its script?](../lua_gameplay/#how-do-i-change-a-base-game-function-without-copying-its-script)

## How do I spawn a mutant for testing?

- One mutant: `g_spawn my_dog_alpha` (next to the actor).
- A pack on a smart terrain: `run_string alun_utils.create_squad("simulation_my_dogs", "esc_smart_terrain_lair_far_east")`.
- From addon code: `alife():create("my_dog_alpha", pos, lvid, gvid)` (see "[How do I place an object or NPC at an exact point?](../world_spawn/#how-do-i-place-an-object-or-npc-at-an-exact-point)").

Both console commands exist only in builds without `MASTER_GOLD`.

More: "[How do I run Lua from the console?](../console/#how-do-i-run-lua-from-the-console)", "[How do I quickly test my item?](../console/#how-do-i-quickly-test-my-item)".

## What loot does my mutant give?

Parts are given by **class**, not by section: `itms_manager.loot_mutant` takes the class section (`dog`, `boar` ...) from `configs\plugins\itms_manager.ltx`. A line is `part, count, probability`. A mutant with the dog class gets dog loot by itself. Give your own part on top of that on the corpse inspection event:

```ini
; gamedata\configs\misc\items\mod_mutant_part_my_dogs.ltx
; own part: model and properties come from the dog tail
[mutant_part_my_dog_fang]:mutant_part_dog_tail
inv_name       = st_my_dog_fang          ; string ids, not text
inv_name_short = st_my_dog_fang
description    = st_my_dog_fang_descr
cost           = 900
```

```lua
-- gamedata\scripts\my_dogs_main.script
local function on_use(obj, who)
  if obj:section() ~= "my_dog_alpha" or obj:alive() then
    return
  end
  -- own flag: each corpse gives a fang only once
  if utils.load_var(obj, "my_dogs_looted") then
    return
  end
  utils.save_var(obj, "my_dogs_looted", true)
  alife():create("mutant_part_my_dog_fang", db.actor:position(),
    0, 0, db.actor:id())                 -- straight into the actor's inventory
  news_manager.relocate_item(db.actor, "in", "mutant_part_my_dog_fang", 1)
end

function on_game_start()
  RegisterScriptCallback("monster_on_actor_use_callback", on_use)
end
```

```xml
<?xml version="1.0" encoding="utf-8"?>
<!-- gamedata\configs\text\rus\st_my_dogs.xml; the same ids go in text\eng\ -->
<string_table>
	<string id="st_my_dog_fang"><text>Клык вожака</text></string>
	<string id="st_my_dog_fang_descr"><text>Клык вожака стаи.</text></string>
</string_table>
```

- You cannot replace class loot with completely different loot without editing a base game script: `loot_mutant` receives only the class.
- The `Spawn_Inventory_Item_*` keys in base game mutant sections are off almost everywhere. Loot comes from the script.

More: [How do I add a new weapon?](../items_npc/#how-do-i-add-a-new-weapon) (a new item and strings).

## What not to do?

- Do not change `class` to your own: the class must be registered in `class_registrator.script`, and loot, kill statistics and news depend on it.
- Do not introduce a new `species` without the full set of edits from the question above: the game crashes when the mutant appears.
- Do not copy `m_dog.ltx` and `game_relations.ltx` in full: a copy loses base game edits and conflicts with other addons. Use patches only.
- Do not append a `team` from the taken numbers: monsters stop noticing humans of that number.

More: [Common patch mistakes](../../patches/#common-mistakes).
