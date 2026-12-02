---
title: "Как сделать: задания (квесты)"
description: "Задание аддона описывается одной Lua-таблицей и регистрируется в onload: addons.registertask(id, def). Дальше база делает всё сама: предлагает задание в штатном диалоге «Есть…"
sidebar:
  label: "Задания (квесты)"
  order: 104
importedUpdated: 2026-11-15
---

Задание аддона описывается одной Lua-таблицей и регистрируется в `on_load`: `addons.register_task(id, def)`. Дальше база делает всё сама: предлагает задание в штатном диалоге «Есть работа?» у нужных НПС, принимает отказ и отмену, ведёт этапы и цели, ставит метки на карте, проверяет срок и условия провала, принимает сдачу, выдаёт награду и сохраняет состояние в сейве. Секция в `misc\task_manager.ltx` не нужна, но её можно взять основой. Полный список полей — "[Справочник: задания](../../lua_api/#задания-квесты)". Пример целого аддона — `gwd_quests` в каталоге аддонов команды (вступление «Подойти к торговцу за новыми квестами» и девять квестов: «Охота», «Зачистка вражеских баз», «Захват соседней локации», «Захват ресурсных точек», «Оборона базы», «Новый торговец», «Голова лидера», «Заказ на поставку», «Снабжение», «Принадлежности к оружию» (у рядового сталкера, общий диалог работ); общий модуль наград артефактами — `gwd_quests_rewards`).

## Что умеет API заданий?

| Нужно | Чем |
|---|---|
| задание без ltx-секции или поверх неё | `addons.register_task(id, def)`, `def.section` |
| предложить у торговцев, лидеров, медиков… группировки игрока или любой другой, у рядового сталкера, командира отряда, отдыхающего отряда, у конкретного НПС; у любого НПС — без своего диалога (общий диалог работ) | `givers` — правило НПС: `role = "regular" / "commander"`, `resting` |
| сдать или отменить у любого подходящего НПС или только у выдавшего | `turn_in`, `cancel` (`"giver"` — тот же НПС) |
| выдать при старте игры, по событию, по таймеру | `auto_give` (`period` — как часто пробовать) |
| этапы и несколько целей с прогрессом «3/5» (и «0/1» у одной цели) | `stages`, `objectives`, `show_count` |
| несколько меток со своей подсказкой у каждой, метка «вернитесь к торговцу» (и на офлайн-НПС на другой локации) | `target`, `spots`, `hint`, `return_target`, `task:return_target()` |
| срок, смерть выдавшего или охраняемого, смена группировки, своё условие; тихо снять по сроку, по гибели выдавшего или по своему условию | `time_limit`, `fail_if`, `fail`; `time_limit_action = "remove"`, `fail_if.giver_dead = "remove"`, `return причина, "remove"` из `fail` |
| разовое, повторяемое с перерывом и пределом, цепочка заданий | `repeatable`, `cooldown`, `max_completions`, `requires` |
| деньги, предметы, случайное оружие с патронами, отношения; что выдано на деле | `reward`, `on_reward` |
| цель «спросить у НПС работу» («Есть работа?») | событие шины `actor_on_job_request(npc)` в `events` |
| колбэки на каждый шаг | `on_offer`, `on_accept`, `on_decline`, `on_give`, `on_stage`, `on_objective`, `on_complete`, `on_turn_in`, `on_reward`, `on_fail`, `on_cancel`, `on_end`, `on_update`, `on_load` |
| данные задания в сейве, данные прошлой выдачи | `task.data` (сохраняется само), `task.prev_data` |
| квестовый предмет: не выбросить, не продать, не использовать, снимается по концу | секция от `[gw_task_item]`, `task:give_quest_item` |
| цели «дойти / постоять / уйти», «принести N предметов», «убить», «захватить смарты» | виды целей `reach`, `fetch`, `kill`, `smarts` |
| отряд, НПС, предмет для задания с уборкой по концу; сопровождение, «идёт за игроком» | `task:spawn_squad`, `spawn_object`, `track`, `follow`, `send_squad` |
| таймеры, провал за тревогу или выстрел, проверка провала только до готовности | `task:start_timer` + `timers`, `fail_if.alarm / attack` (и у этапа), `fail_when` |
| следующее задание после этого, ветки, перерыв по итогу | `next`, `requires.no_tasks`, `cooldown = {completed, failed, cancelled}` |
| отношения двух группировок, патроны к оружию игрока | `reward.relation`, `reward.ammo_for` |
| управление из кода | `addons.tasks.give / complete / fail / cancel / set_stage / add_progress ...` |
| несколько одновременных выдач одного задания (доска заказов, три поручения от разных НПС) | `addons.register_task_slots(id, n, def)`, `addons.tasks.give_slot` |

Задание аддона — обычное задание базы: та же строка в ПДА, те же новости, тот же `task_manager`. Проверить, что функция есть в этой версии игры: `if not addons.register_task then utils.warn(...) end`.

## Как сделать задание у торговцев своей группировки?

Штатные диалоги «Есть работа?», «Я выполнил задание» и «Хочу отказаться» (`dm_sim_ordered_task_*`) есть у всех сим-торговцев и лидеров группировок и у рядовых НПС симуляции. Там, где их нет (медики и механики, сюжетные НПС), база показывает общий диалог работ с теми же пунктами — см. "[Задание у любого НПС: общий диалог работ](#задание-у-любого-нпс-общий-диалог-работ)". Своих диалогов писать не нужно: задание с `givers` попадает в список работ нужного НПС.

```lua
-- gamedata\scripts\my_hunt_main.script - точка входа аддона ([lua] entry = my_hunt_main в addon.ltx)

function on_load(ctx)
  -- Старая игра без API заданий: ничего не регистрируем, а пишем в лог, почему.
  if not addons.register_task then
    utils.warn("[addon:%s] addons.register_task is missing: update the game", ctx.id)
    return
  end

  -- Имя задания начинается с id аддона: так оно не столкнётся с заданием базы или другого аддона.
  addons.register_task("my_hunt_bandits", {
    -- Заголовок и описание в ПДА - id строк из text\rus|eng\st_my_hunt.xml (текст литералом не пишем).
    title = "st_my_hunt_title",
    descr = "st_my_hunt_descr",
    icon = "ui_inGame2_D_Ohotnik_na_mutantov",

    -- Кто предлагает: любой торговец той группировки, за которую сейчас играет игрок.
    -- "actor" вычисляется в момент разговора - сменил игрок группировку, сменились и торговцы.
    givers = {role = "trader", faction = "actor"},
    -- turn_in и cancel не заданы: сдать и отменить можно у любого НПС из givers (у любого торговца группировки).

    -- Реплика торговца с предложением. task:text - перевод строки с подстановкой %s.
    offer_text = function(task, npc)
      return task:text("st_my_hunt_offer", 5)
    end,

    -- Одна цель: убить 5 бандитов. Строка цели в описании ПДА будет "Бандиты: 2/5".
    objectives = {
      {id = "kill", text = "st_my_hunt_obj_kill", count = 5}
    },

    -- Счётчик - по событию шины. Обработчик зовётся, только пока задание активно.
    events = {
      squad_on_npc_death = function(task, squad, se_npc, killer)
        -- killer - серверный объект убийцы; 0 - игрок
        if killer and killer.id == 0 and squad and squad.player_id == "bandit" then
          task:add_progress("kill", 1)
        end
      end
    },

    -- Срок - игровые сутки, пока цель не выполнена (выполненное, но не сданное задание срок не проваливает).
    time_limit = 24 * 60 * 60,

    -- Награда при сдаче: 10000 и 3 аптечки (новости о деньгах и предметах база пошлёт сама).
    reward = {money = 10000, items = {medkit = 3}}
  })
end
```

Что увидит игрок:

1. У торговца своей группировки — «Есть работа?» → реплика `st_my_hunt_offer`. «Берусь» выдаёт задание, «Другую работу» и выход — отказ (`on_decline`), задание предлагается дальше.
2. После пятого убийства задание «готово к сдаче»: описание «Задание выполнено. Вернитесь за наградой.», метка на ближайшем торговце группировки.
3. «Я выполнил задание» у **любого** торговца группировки — награда. Задание разовое: больше не предлагается.

Строки (`text\rus\st_my_hunt.xml`, те же id в `text\eng\`):

```xml
<?xml version="1.0" encoding="utf-8" ?>
<string_table>
  <string id="st_my_hunt_title"><text>Охота на бандитов</text></string>
  <string id="st_my_hunt_descr"><text>Бандиты обнаглели. Проредить их.</text></string>
  <!-- %s - число из offer_text -->
  <string id="st_my_hunt_offer"><text>Бандиты достали. Убей %s - заплачу.</text></string>
  <string id="st_my_hunt_obj_kill"><text>Бандиты</text></string>
</string_table>
```

## Как описать этапы и цели?

`stages` — массив этапов, этап — массив целей (`objectives`). Этап закончен, когда выполнены все его обязательные цели (и `done(task)` истинно, если задано). После последнего этапа задание готово к сдаче. Короткие формы: `objectives = {...}` — единственный этап с этими целями; `complete = function(task) ... end` — единственный этап без целей, закончен, когда функция вернула `true`.

```lua
addons.register_task("my_docs", {
  title = "st_my_docs_title",
  stages = {
    {
      id = "find",                      -- имя этапа: task:stage() == "find"
      descr = "st_my_docs_find",        -- описание этого этапа
      objectives = {
        -- Цель с опросом: done(task, obj) зовётся раз в 0.5-1 с, пока цель не выполнена.
        {id = "docs", text = "st_my_docs_obj", target = "my_docs_stash_story_id",
         done = function(task, obj)
           return db.actor:object("my_docs_item") ~= nil
         end},
        -- Необязательная цель: этап не ждёт её; число - в описании "Тайники: 1/3".
        {id = "stashes", text = "st_my_docs_stashes", count = 3, optional = true}
      },
      on_enter = function(task) utils.debug("[addon:my_docs] stage find") end
    },
    {
      id = "bring",
      descr = "st_my_docs_bring",
      target = "my_docs_scientist",     -- главная метка этапа: story id НПС
      -- Этап без целей: закончен, когда done вернёт true.
      done = function(task)
        return task.data.delivered == true
      end
    }
  },
  -- Колбэки шагов: новый этап и выполненная цель.
  on_stage = function(task, stage_id, prev_id) utils.debug("[addon:my_docs] %s -> %s", prev_id, stage_id) end,
  on_objective = function(task, objective_id) utils.debug("[addon:my_docs] done %s", objective_id) end,
  turn_in = false   -- сдавать некому: после этапа bring задание завершится само, награда - сразу
})
```

| Поле цели | Смысл |
|---|---|
| `id` | имя цели (уникально во всём задании): `task:add_progress(id, n)` |
| `text` | строка цели в описании: id строки, текст или `fn(task, obj)`; при `count > 1` — «текст: n/N» |
| `show_count` | `true` — «текст: n/N» при любом `count` (и при одной цели: «0/1»); `false` — без чисел; не задано — только при `count > 1` |
| `count` | сколько нужно; число или `fn(task, obj)` — например, число целей, известное только после выдачи. `0` прогрессом не выполняется (см. ниже) |
| `target`, `spot`, `hint` | метки цели (следующий раздел); `hint` — id строки, текст или `fn(task, id, obj)` — своя подсказка каждой метке |
| `done` | `fn(task, obj) -> bool` — опрос; иначе цель выполнена, когда прогресс ≥ `count` |
| `optional`, `hidden` | необязательная (этап её не ждёт), скрытая (не пишется в описание) |
| `on_done` | `fn(task, obj)` — цель выполнена |

**Цель с `count = 0`** (функция `count` не нашла ни одной цели) прогрессом не выполняется: иначе `0 ≥ 0` засчитало бы её сразу, и задание можно было бы сдать без единого действия. Такая цель выполняется только своим `done`, `task:complete_objective(id)` или вместе с заданием (`task:ready()`, `fail`, `cancel`); в лог один раз за выдачу пишется `gw_tasks: task [...]: objective [...] has count 0`. Что делать, решает задание: «Зачистка» аддона `gwd_quests` при выдаче без целей сразу зовёт `task:ready()`, «Захват» проваливается своим `fail`.

```lua
-- Число баз известно только после выдачи. Пустой список - не «всё выполнено»: решаем сами в on_give.
objectives = {
  {id = "bases", text = "st_my_bases", show_count = true,  -- «Базы: 0/1» и при одной базе
   count = function(task) return #task.data.bases end}
},
on_give = function(task)
  task.data.bases = my_pick_bases()
  if #task.data.bases == 0 then
    task:ready()   -- целей нет: сразу «готово к сдаче» (или вернуть причину из fail - провал)
  end
end,
```

Строки целей под описанием отключаются `show_objectives = false`. Новости ПДА «Задание обновлено» база шлёт на новый этап, выполненную цель и готовность к сдаче (не на каждое изменение числа); `news = false` — без них. Выполненная цель, новый этап и «готово к сдаче» видны в ПДА в ту же проверку задания, в которой они случились: заголовок, описание (`ready_descr`) и метка «вернитесь» пересчитываются сразу, а не на следующей проверке.

## Как поставить метки на карте?

| Что | Где задаётся |
|---|---|
| главная метка задания (стрелка в ПДА, переход на другой уровень) | `target` этапа; иначе ближайшая к игроку цель первой невыполненной цели; иначе `def.target` |
| дополнительные метки на всех целях невыполненных целей | `objectives[i].target`, тип — `spot` (по умолчанию `"red_location"`), подсказка — `hint` (id строки, текст или `fn(task, id, obj)`); `spot = false` — без меток |
| метки сверх целей | `spots = {{target = <цель>, type = "green_location", hint = "st_..." \| fn(task, id)}, ...}` у этапа или задания |
| метка «вернитесь» в состоянии «готово к сдаче» | `return_target` (ниже) |

**Метка «вернитесь»** (`return_target`):

| Значение | Где метка |
|---|---|
| не задано или `"nearest"` | на выдавшем, если он жив и принимает сдачу (офлайн — тоже: по его отряду); иначе на ближайшем к игроку, кто принимает сдачу |
| `"nearest_any"` | на ближайшем к игроку, кто принимает сдачу; выдавший не в приоритете («сдать любому торговцу — метка на ближайшем») |
| цель (id, story id, имя смарта, `fn(task)`…) | на ней (из нескольких — на ближайшей) |
| `false` | без метки |

«Кто принимает сдачу» база ищет на **всех** локациях и выбирает ближайшего по глобальной карте: НПС онлайн — по правилу `turn_in` (любому, и функции тоже); офлайн — отряды симуляции по спецификациям правила с `role` / `faction` / `relation` (торговцы — отряды `<группировка>_sim_squad_trader`, лидер — `<группировка>_sim_squad_leader`, условие `when` учитывается) и объекты спецификаций со `story_id` / `id`. Правило-функция `fn(npc, task)` офлайн-НПС не находит: ей нужен НПС онлайн — для лидера, который обычно далеко, пишите правило таблицей (раздел «Кто выдаёт…»). Выбор пересчитывается раз в 5 с и при `task:refresh()`. Куда метка стоит сейчас — `task:return_target()` (`addons.tasks.return_target(id)`): id или `nil`, если сдать некому.

```lua
-- Описание «готово к сдаче»: подсказать, если ближайший торговец - не на этой локации
ready_descr = function(task)
  local text = task:text("st_my_ready")
  local id = task:return_target()                   -- id НПС или отряда с меткой «вернитесь» | nil
  local se = id and alife_object(id)
  local sim = alife()
  local here = sim and game_graph():vertex(sim:actor().m_game_vertex_id):level_id()
  if not se or game_graph():vertex(se.m_game_vertex_id):level_id() ~= here then
    text = text .. " " .. task:text("st_my_no_trader_here")  -- «торговцев группировки здесь нет»
  end
  return text
end,
```

Цель (`target`) — id объекта, story id, имя смарта, `"giver"`, `{id = n}`, `{story = "..."}`, `{smart = "..."}`, массив таких или `function(task)`, которая возвращает одно из этого. Функция зовётся каждую проверку задания (0.5–1 с) — держите её дешёвой.

```lua
objectives = {
  {
    id = "bases",
    text = "st_my_clear_bases",
    -- число целей - после выдачи (список баз кладёт on_give в task.data)
    count = function(task) return #task.data.bases end,
    -- метки на всех ещё не зачищенных базах; главная метка - на ближайшей из них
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
    -- подсказка каждой метки своя: id - объект этой метки (здесь - смарт), obj - эта цель.
    -- Функция зовётся на каждой проверке задания - держите её дешёвой; текст поменялся - подсказка метки тоже
    hint = function(task, id, obj)
      return task:text("st_my_clear_base_hint", utils.smart_title_by_id(id))  -- «Вражеская база «%s»»
    end
  }
}
```

Метки ставятся с проверкой `level.map_has_object_spot` (без дублей), снимаются при выполнении цели, смене этапа и конце задания. Одну метку на объекте делят несколько заданий: снимается, когда она не нужна никому. Метку, которую убрал кто-то другой, задание ставит снова на следующей проверке. Иконка смарта больше не стирает чужие метки на нём (`sim_smart.set_smart_spot` меняет только свою иконку), а пропавшую метку задания `CGeneralTask` восстанавливает сам — это работает и для заданий базы.

## Кто выдаёт, кому сдавать, кто отменяет?

Правило НПС — таблица-спецификация, массив спецификаций (подходит любая) или функция `fn(npc, task) -> bool`:

```lua
-- все заданные поля должны совпасть
{
  role = "trader",          -- "trader" | "leader" | "medic" | "mechanic" | "barmen" | "unik" | "explorer" | "any" | {список}
                            -- и "regular" (рядовой: без роли) | "commander" (командир своего отряда)
  faction = "actor",        -- "actor" - группировка игрока сейчас; "<community>"; {список}
  relation = "neutral",     -- отношение группировки НПС к игроку: "friend" | "neutral" | "enemy" | "not_enemy"
  story_id = "my_npc",      -- или {список}
  id = 12345,               -- id объекта
  name = "trader",          -- подстрока имени объекта
  resting = true,           -- отряд НПС отдыхает на точке (true) или нет (false)
  check = function(npc, task) return npc:character_rank() > 500 end,  -- своё условие (нужен НПС онлайн)
  when = function(task) return task.data.phase == 2 end  -- условие без НПС: спецификация действует, пока оно истинно
}
```

| Поле | Значения |
|---|---|
| `givers` | правило. Нет — задание не предлагается в диалогах (только `auto_give` или `addons.tasks.give`) |
| `turn_in` | `"giver"` — только выдавший (тот же НПС, по id); `"givers"` — любой из `givers` (по умолчанию); `"any"` — любой НПС; правило; `false` — сдача без НПС: задание завершается само |
| `cancel` | те же и `"turn_in"` (по умолчанию: как сдача); `false` — отменить нельзя |

Роль: лидер — командир отряда `<группировка>_sim_squad_leader`; торговец, медик, бармен, механик — по имени НПС (`utils.get_npc_trade_role`), затем по секции отряда (`utils.npc_faction_role`). Ещё две роли не исключают остальные:

| Роль / поле | Кто подходит | Для чего |
|---|---|---|
| `role = "regular"` | рядовой НПС: без роли (`addons.tasks.npc_role(npc)` → `nil`) — не торговец, не лидер, не медик, не механик, не бармен; охрана лидера — тоже рядовые | «любой сталкер» |
| `role = "commander"` | командир своего отряда (`squad:commander_id()`); лидер — тоже командир. Без отряда — нет | «помощь в захвате» у командира (пример — `gwd_quests_assault`: состояние отряда — цель симуляции, бой, путь — проверяет `check`) |
| `resting = true` | отряд НПС стоит на своей точке: действие отряда «отдых» (`current_action = 1`, подсказка отряда «отдыхает») и нет боя симуляции; `false` — отряд идёт или в бою | «охота вместе» с отдыхающими (пример — `gwd_quests_hunt_together`: `{role = {"regular", "commander"}, resting = true, relation = "friend"}`, отряд и стаю на локации проверяет `check`) |
| `turn_in = "giver"` / `cancel = "giver"` | ровно тот НПС, что выдал (id в записи задания; у отряда — и его командир, которому `CGeneralTask` передаёт задание) | сдать тому же НПС |

Поля сочетаются: `{role = "commander", resting = true}` — командир отряда, отдыхающего на точке; `{role = {"regular", "commander"}}` — любая из ролей. На отрядах симуляции (поиск метки «вернитесь») `"commander"` подходит любому отряду, `"regular"` — отряду без роли, `resting` проверяется так же.

`check(npc, task)` видит НПС и работает только для НПС онлайн (в диалоге). `when(task)` НПС не видит — поэтому спецификацию с `when` база проверяет и на отрядах симуляции: по ней она ставит метку «вернитесь» на офлайн-НПС на любой локации. Задание лидера, которое без лидера даёт и принимает любой торговец:

```lua
-- utils.faction_has_npc_leader("actor") - у группировки игрока есть живой НПС-лидер. false, когда лидер
-- погиб (флаг вкладки группировок ПДА), лидеры выключены при создании игры или лидер - сам игрок
-- (купил лидерство, убил лидера и занял его место, начал игру лидером: utils.actor_is_faction_leader).
-- Без такой проверки квест лидера в этих случаях взять негде: НПС-лидера нет или он больше не лидер.
local function npc_leader() return utils.faction_has_npc_leader("actor") end

-- Список спецификаций: подходит любая. when переключает их без НПС, поэтому база сама найдёт
-- отряд лидера (или ближайших торговцев) на другой локации и поставит туда метку «вернитесь».
local NPC_RULE = {
  {role = "leader", faction = "actor", when = npc_leader},
  {role = "trader", faction = "actor", when = function(task) return not npc_leader() end}
}

-- Одно правило на выдачу и сдачу (отмена по умолчанию - как сдача): взял у лидера, а лидер потом
-- погиб или игрок сам стал лидером - сдать можно торговцу, метка «вернитесь» переедет на него.
givers = NPC_RULE,
turn_in = NPC_RULE,
```

Только «лидер погиб» без остальных случаев — `utils.is_faction_leader_dead("actor")`.

То же можно написать функцией `turn_in = function(npc, task) ... end` (`addons.tasks.npc_matches(npc, правило)` проверяет правило вне задания), но тогда офлайн-лидера база не найдёт, и метку «вернитесь» придётся ставить своим `return_target`.

Принять или отказать в момент «Берусь» — `on_accept(task, npc)`: вернуть `false` (и, по желанию, id строки отказа) — задание не выдаётся, НПС отвечает `refuse_text` или этой строкой, задание уходит из списка работ этого разговора.

### Задание у любого НПС: общий диалог работ

Задание с `givers` можно получить, сдать и отменить у любого НПС, на которого указывают правила — не только у торговцев и лидеров.

- **Штатные диалоги.** `dm_sim_ordered_task_*` есть почти у всех НПС симуляции: торговцы, лидеры, рядовые сталкеры, командиры (`#include "gameplay\character_dialogs.xml"` / `character_dialogs_leaders.xml` в `configs\gameplay\character_desc_*.xml`, 5358 из 5757 профилей). `dm_ordered_task_*` — у ~30 сюжетных НПС с работами (Сидорович, Сахаров, Волк…). Задания реестра попадают в эти диалоги.
- **Общий диалог работ.** У остальных диалогов работ нет: сим-медики и механики части группировок, бармены, сюжетные НПС без работ. Им база даёт три общих диалога: `gw_task_job_dialog` («Есть работа?»), `gw_task_finished_dialog` («Я выполнил задание»), `gw_task_cancel_dialog` («Хочу отказаться»). Они лежат в инфопоршне `global_dialogs`, поэтому видны у любого собеседника.
- **Когда виден общий диалог.** Только если у этого НПС есть что предложить, сдать или отменить по `givers` / `turn_in` / `cancel`. Пустых пунктов у рядовых НПС он не добавляет. Тексты и дерево — как у штатных: «Берусь», «Другую работу», `offer_text`, `on_accept`, `turn_in_refuse_text`.
- **Без второго пункта.** Двух одинаковых пунктов нет. Движок проверяет диалоги инфопоршней игрока раньше `<actor_dialog>` НПС, в одном кадре. Если общий диалог показан, штатный того же вида (первое условие `dialogs.native_task_dialog_precond`) прячется и запоминает, какой у НПС штатный диалог этого вида («sim» / «ordered») — для каждого из трёх пунктов отдельно. Дерево общего диалога строит список так же, как его построил бы штатный того же пункта, с работами базы; список «Я выполнил задание» и «Хочу отказаться» заполняет действие первой фразы (условие фразы «0» движок не проверяет). Со следующего списка тем у этого НПС виден только штатный пункт, а там, где штатного нет, остаётся общий: у сим-механиков есть штатные «Я выполнил задание» и «Хочу отказаться», но нет штатного «Есть работа?» — их «Есть работа?» всегда общий.
- **«Есть работа?» у рядовых.** Штатный пункт у рядовых НПС симуляции был в базе всегда: он показывается и без заданий, НПС отвечает «работы нет». Это не изменилось.
- **Событие.** `actor_on_job_request(npc)` шлёт и «Есть работа?» общего диалога.
- **Старые сейвы.** Инфопоршень `global_dialogs` игрок получает при первом апдейте (`bind_stalker`). Список его диалогов движок читает из XML при каждом разговоре, поэтому общий диалог работает и в старом сейве. Профили НПС (`actor_dialog`) не правились.

Выдавший погиб или пропал (объекта нет или его id занял другой объект) — `fail_if = {giver_dead = true}` (провал `"giver_dead"`) или `fail_if = {giver_dead = "remove"}` (тихо снять, как `time_limit_action = "remove"`; причина — в `task:info().fail_reason`). Пример «сдать тому же рядовому НПС»:

```lua
addons.register_task("my_addon_errand", {
  title = "st_my_addon_errand_title",
  -- рядовой сталкер не враждебной группировки; check - своё условие (НПС онлайн)
  givers = {role = "regular", relation = "not_enemy", check = function(npc, task)
    return not xr_wounded.is_wounded(npc)
  end},
  turn_in = "giver",              -- сдать только ему
  cancel = "giver",               -- и отказаться - только у него
  fail_if = {giver_dead = "remove"},  -- погиб - задание тихо снимается
  on_cancel = function(task, npc)
    -- npc = nil - тихое снятие (срок или гибель выдавшего); почему - в info().fail_reason
    if not npc and task:info().fail_reason == "giver_dead" then
      task:news("st_my_addon_errand_giver_dead")
    end
  end,
  objectives = {{id = "item", text = "st_my_addon_errand_obj", fetch = {section = "medkit", count = 2}}},
  reward = {money = 3000}
})
```

Рабочий пример — «Принадлежности к оружию» аддона `gwd_quests` (`gwd_quests_parts.script`): несколько одновременных заданий одного типа через слоты, перерыв по НПС, `accept` по запомненной секции оружия. Сдача и отказ по состоянию предмета в момент диалога — правила `turn_in` / `cancel` функциями и живая цель с `done` (`latch = false`), метка, которая идёт за предметом (`target` и `hint` функциями по `parent_id` серверного объекта), — «Починить оружие» (`gwd_quests_weapon_repair.script`).

## Как выдать задание без НПС?

```lua
auto_give = {
  on_start = true,    -- в начале игры (или при первой загрузке с аддоном); до первой выдачи пробует раз в секунду
  event = "gw_eoc_smart_owner_changed",  -- или по событию шины (можно список имён)
  -- условие выдачи: с event - аргументы события после task; без event - опрос раз в секунду (таймеры, условия мира)
  when = function(task, smart_id, old_owner, new_owner)
    return new_owner == "bandit"
  end,
  giver = function(task) return nil end,  -- id «выдавшего» для turn_in = "giver" и fail_if.giver_dead
  -- как часто (мс реального времени) пробовать выдать по on_start и when без event: первая попытка - сразу,
  -- следующие - не чаще period (по умолчанию - раз в секунду). Событие (event) не ограничивается
  period = 10000
},
```

Задание выдаётся, только если доступно (не активно, не закрыто, не на перерыве, `requires` и `available` выполнены). `available` на одну попытку авто-выдачи зовётся один раз (выдача его не повторяет), поэтому в нём можно готовить черновик данных и писать в лог. Дорогой `available` (поиск целей по нескольким локациям) — повод задать `period`. Из кода — `addons.tasks.give(id, {giver_id = npc:id()})`; `force = true` — без проверки доступности. «Через час после старта»: `when = function(task) return game.get_game_time():diffSec(start) > 3600 end`, где `start` хранится в данных аддона.

Когда база зовёт `available`: при открытии списка работ НПС — только если НПС подходит под `givers` (сначала дешёвая проверка НПС, потом `available`); при «Берусь» (`addons.tasks.give` без `force`) — ещё раз, мир мог измениться; при авто-выдаче — раз на попытку.

Первые секунды после загрузки или новой игры симуляция ещё не готова (`sim_brain.initialized` ложно до первого медленного апдейта, событие шины `sim_initialized`): списки `sim_brain.level_smarts` не построены, `utils.level_bases` отдаёт только часть баз (второе значение — `false`). Пока так, задание недоступно (`is_available` → `false, "not_ready"`): его не предлагают в диалогах, не выдаёт `auto_give` и `addons.tasks.give` без `force`; `on_start` и `when` пробуют снова раз в секунду, так что первая выдача `on_start` приходит после инициализации, а не на первом апдейте актора. Событие `auto_give.event`, пришедшее до инициализации, задание не выдаёт. `addons.tasks.give(id, {force = true})` не ждёт — цели, выбранные в `on_give` в эти секунды, проверяйте сами (`sim_brain.initialized`).

Задание реестра может выдать и база — эффектом логики `%=give_task(<id>)%` или скриптом `task_manager.get_task_manager():give_task(id)`: оно идёт через реестр, как `addons.tasks.give(id, {force = true})` (запись, этапы, колбэки), активное — не выдаётся заново.

## Как сделать разовое, повторяемое задание или цепочку?

| Поле | Смысл |
|---|---|
| `repeatable = false` | по умолчанию: после успешной сдачи задание больше не предлагается; после провала или отмены — снова |
| `repeatable = true`, `max_completions = N` | повторяется; `N` — предел успешных сдач |
| `cooldown = секунды` | игровое время после любого конца до нового предложения |
| `retry = false` | провал или отмена — больше попыток нет |
| `requires = {tasks = {...}, no_tasks = {...}, info = {...}, no_info = {...}, factions = {...}, condlist = "..."}` | цепочка: задания реестра, сданные хотя бы раз; `no_tasks` — ни одно не сдано и не идёт (развилка); инфопоршни есть / нет; группировка игрока из списка; кондлист логики (`true` — можно) |
| `cooldown = {completed = N, failed = M, cancelled = K}` | перерыв по итогу последнего конца (итога нет в таблице — без перерыва) |
| `next = "<id>"`, `next_on` | выдать следующее задание после конца этого (раздел «Как сделать цепочку заданий») |
| `available = function(task) ... end` | своё условие (опция аддона включена, есть цели) |

Причина «нельзя» — `addons.tasks.is_available(id)` → `false, "active" | "closed" | "cooldown" | "not_ready" | "requires" | "available"` (`"not_ready"` — симуляция ещё не инициализирована, см. выше). Состояние — `addons.tasks.status(id)`: `"active"`, `"ready"` (готово к сдаче), `"inactive"`, `"cooldown"`, `"closed"`.

## Как задать срок и условия провала?

```lua
time_limit = 3 * 24 * 60 * 60,   -- игровых секунд от выдачи; или function(task) return ... end (зовётся после on_give)
-- time_limit_until = "turn_in", -- срок и после готовности к сдаче (по умолчанию срок не проваливает выполненное)
-- time_limit_action = "remove", -- срок вышел - тихо снять (итог cancelled, без новости «провалено»); "fail" - провал
fail_if = {
  giver_dead = true,             -- погиб или пропал выдавший; "remove" - тихо снять (итог cancelled)
  faction_changed = true,        -- игрок сменил группировку после выдачи
  dead = {my_escort_id},         -- погиб или пропал охраняемый объект (цель: id, story id, функция)
  alarm = {relation = "enemy"},  -- НПС-враг начал считать игрока врагом (тревога); true - любой НПС
  attack = true                  -- игрок попал по НПС (правило НПС или true)
},
-- fail_when = "active",         -- fail_if и fail - только до готовности к сдаче (по умолчанию "always")
-- fail_if у этапа (stages[i].fail_if) действует только на этом этапе
-- своё условие: true или строка-причина; проверка раз в 0.5-1 с. Второе значение "remove" - не провал, а тихое
-- снятие с этой причиной (как time_limit_action = "remove": итог cancelled, причина - в task:info().fail_reason)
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

Оставшееся время — `task:time_left()` (секунды), строка «1 д. 5 ч. 0 мин.» — `addons.tasks.format_time(сек)`. Новый срок — `task:set_time_limit(сек)` (от текущего момента). Заголовок и описание пересчитываются раз в 0.5–1 с, поэтому оставшееся время в тексте обновляется само; новость «обновлено» на это не шлётся.

Срок-функция `time_limit = function(task) ... end` зовётся один раз — при выдаче, после `on_give` (видит `task.data` выдачи), результат хранится в записи задания и в сейве: что изменилось в мире после выдачи, срок уже не меняет. Так «Зачистка» аддона `gwd_quests` даёт 3 дня и ещё 2 за каждого лидера на целевых базах, посчитанного при выдаче.

**Тихо снять по сроку** — `time_limit_action = "remove"` (по умолчанию `"fail"` — провал с причиной `"time"`): срок вышел — задание снимается без новости «Задание провалено» и без `on_fail`. Итог — `"cancelled"`: `on_cancel(task, nil)` (НПС нет), `on_end(task, "cancelled")`, в истории — отмена (`times_cancelled`), `retry` и `cooldown.cancelled` действуют как при отмене; счётчики статистики игрока «провалено» / «отменено» не растут. Для заданий-подсказок, у которых нет провала («подойдите к торговцу»):

```lua
time_limit = 14 * 24 * 60 * 60,   -- 14 игровых дней
time_limit_action = "remove",     -- не успел - задание просто исчезает из ПДА
retry = false,                    -- и больше не выдаётся
```

**Тихо снять по своему условию** — второе значение `"remove"` у `fail`: `return "причина", "remove"`. Итог тот же, что у `time_limit_action = "remove"` (`"cancelled"`, без новости «Задание провалено», `on_cancel(task, nil)`), причина — в `task:info().fail_reason`. Так снимают задание, которое стало невыполнимым не по вине игрока, а провал оставляют для его неудачи. Пример — «Помощь в захвате» аддона `gwd_quests` (`gwd_quests_assault.script`): отряд погиб или точку занял кто-то третий — провал, отряд получил от симуляции другую цель — тихое снятие с новостью:

```lua
fail = function(task)
  -- захват проверяйте первым: база засчитает цель smarts в ту же проверку, сразу после fail
  if my_point_taken(task) then
    return false
  end
  if not my_squad_alive(task) then
    return "squad_lost"                 -- провал: on_fail(task, "squad_lost"), новость «Задание провалено»
  end
  if my_squad_goes_elsewhere(task) then
    return "retarget", "remove"         -- тихо: on_cancel(task, nil), task:info().fail_reason == "retarget"
  end
  return false
end,
on_cancel = function(task, npc)
  -- npc = nil - тихое снятие; причина - в fail_reason
  if not npc and task:info().fail_reason == "retarget" then
    task:news("st_my_squad_got_other_orders")
  end
end,
```

## Как считать убийства и другие события?

`events = {[имя события] = function(task, ...) end}` — подписка на шину событий (`RegisterScriptCallback`) на всё время, пока зарегистрировано задание; обработчик зовётся, только пока задание активно. Имена и аргументы — "[Список событий](../../../plugins/api/events_list/)".

```lua
events = {
  -- смерть НПС отряда: убил игрок - +1
  squad_on_npc_death = function(task, squad, se_npc, killer)
    if killer and killer.id == 0 then
      task:add_progress("kill", 1)
    end
  end,
  -- смена владельца смарта (плагин gw_eoc): база из списка целей перестала быть вражеской - отметка
  gw_eoc_smart_owner_changed = function(task, smart_id, old_owner, new_owner)
    if task.data.bases_set[smart_id] and not game_relations.is_factions_enemies(new_owner, utils.actor_base_faction()) then
      task.data.cleared[smart_id] = true
      task:add_progress("bases", 1)
    end
  end
},
-- Тик задания раз в 0.5-1 с; update_period (мс) - реже. Для проверок, у которых нет события.
on_update = function(task) end,
update_period = 3000,
-- on_update зовётся и в состоянии «готово к сдаче» (по умолчанию "always": например, следить, жив ли тот, кому
-- сдавать). "active" - только пока задание не готово (поиск целей, опрос баз)
update_when = "active",
```

**«Игрок отдал предмет НПС».** `npc_on_item_take(npc, item)` движок шлёт не только когда НПС получил предмет от игрока (диалог, `transfer_item`), но и за **весь собственный инвентарь** НПС при каждом его выходе в онлайн (вещи снаряжения приходят ему заново). Засчитывать «игрок отдал аптечку» по одному `npc_on_item_take` нельзя: у новичка в снаряжении бывает аптечка — цель выполнится сама, как только НПС выйдет в онлайн. Передача от игрока (`db.actor:transfer_item`) идёт двумя событиями подряд: сначала `actor_on_item_drop(item)` (предмет ушёл из инвентаря игрока), затем `npc_on_item_take(npc, item)` с тем же предметом — сверяйте id. Так сделан «Раненый на точке» аддона `gwd_quests` (`gwd_quests_wounded.script`):

```lua
local drops = {}  -- id предмета -> time_global(): только что ушёл от игрока (в сейв не нужен - доли секунды)
events = {
  -- аптечка ушла из инвентаря игрока: передача в диалоге, а также выброс или использование
  actor_on_item_drop = function(task, item)
    if item:section() == "medkit" then
      drops[item:id()] = time_global()
    end
  end,
  -- НПС получил предмет: засчитать, только если этот id только что (5 с) ушёл от игрока
  npc_on_item_take = function(task, npc, item)
    local at = drops[item:id()]
    drops[item:id()] = nil
    if npc:id() == task.data.target_npc and at and time_global() - at <= 5000 then
      task.data.helped = true  -- цель с done = function(task) return task.data.helped end
      task:refresh()
    end
  end
},
```

**«Спросить работу у НПС».** Когда игрок у НПС выбирает «Есть работа?» (штатные диалоги `dm_ordered_task_dialog` / `dm_sim_ordered_task_dialog`), база шлёт событие шины `actor_on_job_request(npc)` — после того, как собрала список работ НПС (и когда работ нет). Цель «поговорить с торговцем о работе» — обработчик в `events` и правило НПС через `addons.tasks.npc_matches`. Так сделано вступление «Подойти к торговцу за новыми квестами» аддона `gwd_quests` (`gwd_quests_intro.script`):

```lua
local TRADERS = {role = "trader", faction = "actor"}
addons.register_task("my_intro", {
  title = "st_my_intro_title",
  descr = "st_my_intro_descr",                  -- «Подойдите к любому торговцу группировки за заданиями»
  auto_give = {on_start = true, period = 10000},
  -- turn_in нужен только для метки: «готово к сдаче» задание не бывает, его завершает событие ниже
  turn_in = TRADERS,
  cancel = false,
  return_target = "nearest_any",
  objectives = {
    -- метка на ближайшем торговце группировки (онлайн или отряд торговцев на любой локации)
    {id = "trader", text = "st_my_intro_obj", spot = false,
     target = function(task) return task:return_target() end}
  },
  events = {
    -- игрок спросил работу: у торговца своей группировки - задание выполнено (награды нет - reward не задан)
    actor_on_job_request = function(task, npc)
      if npc and addons.tasks.npc_matches(npc, TRADERS, task) then
        task:complete()
      end
    end
  },
  time_limit = 14 * 24 * 60 * 60,
  time_limit_action = "remove",                 -- не дошёл за 14 дней - задание тихо снимается
  repeatable = false,
  retry = false
})
```

`task:return_target()` работает и до готовности к сдаче: это «кто ближе всех из тех, кто принимает сдачу» по правилу `turn_in` и `return_target`, поэтому им удобно ставить метку на ближайшем НПС роли. Выдать такое задание только в новой игре: новая игра не шлёт `load_state` — подпишитесь на него в `on_game_start` модуля и проверяйте флаг в `available`. Режим игры: `addons.game_mode()` (id режима: `meatgrinder`, `survival`, режим аддона; `gw_game_modes.special()` — только мясорубка и выживание, режимы аддонов он не видит), а как режим ведёт игру, лучше спрашивать правилами `addons.game_mode_rule(имя)` (см. "[Правила режима](../../lua_api/#правила-режима-rules)"), а не сравнением id. Сектор новой игры — `gw_game_state.get("sector")` (`"default"` — обычная игра, `"vs_<группировка>"` — «Последний рубеж», `"empty"` — пустая Зона, `"gw_survival"` — выживание).

## Как выдать награду?

```lua
reward = {
  money = 100000,
  items = {medkit = 3, "bandage"},          -- секция = число или просто секция (1 штука)
  one_of = {"wpn_ak74", "wpn_abakan"},      -- одна случайная существующая секция
  ammo = 5,                                 -- 5 пачек первого ammo_class выданного оружия
  goodwill = {faction = "actor", delta = 50}, -- отношение группировки к игроку (или массив таких)
  relation = {faction = "ecolog", with = "actor", delta = 200}, -- отношение двух группировок (with = "actor" - игрока)
  ammo_for = "actor_weapon", ammo_for_packs = 3, -- 3 пачки к оружию игрока в момент сдачи
  reputation = 10, rank = 5,
  info = {"my_quest_done"},                 -- инфопоршни
  fn = function(task, npc) end              -- своё; npc - кому сдали (или nil)
},
-- или reward = function(task, npc) ... end
```

Любое значение может быть функцией `fn(task, npc)`. Награда выдаётся при сдаче (после `on_turn_in`), с `turn_in = false` — сразу по готовности. Секции, которых нет в игре (оружие удалил другой аддон), пропускаются с предупреждением. Те же действия из кода: `addons.tasks.give_money(n)`, `give_item(секция, n)`, `give_random_item(список, n)`, `give_weapon(список_или_секция, пачки)` (→ секция оружия, секция патронов), `weapon_ammo(секция)`, `change_goodwill(группировка, n)`, `news(заголовок, текст, иконка)`.

Что выдано на деле (какое оружие выпало из `one_of`, какие секции пропущены) — колбэк `on_reward(task, given, npc)` после выдачи награды-таблицы, строка лога базы `[addon:<id>] task <id> reward: money 10000, medkit x3, ...` и `addons.tasks.info(id).last_reward`:

```lua
-- given = {money = N, items = {[секция] = число} (предметы, оружие и патроны вместе), weapon = секция,
--          ammo = секция, ammo_packs = N, goodwill = {{faction, delta}, ...}, reputation = N, rank = N, info = {...}}
-- Награда-функция (reward = function ... end) даёт given = {items = {}}: что выдала, знает она сама.
on_reward = function(task, given, npc)
  utils.debug("[addon:my] reward: weapon %s, ammo %s x%s", tostring(given.weapon), tostring(given.ammo),
    tostring(given.ammo_packs))
end,
```

## Где хранить данные задания и что с сейвом?

`task.data` — таблица этой выдачи, сохраняется сама вместе с заданиями (`m_data.gw_tasks` в состоянии актора). Значения — числа, строки, `bool`, таблицы из них. Время — не `CTime`, а `task:mark_time("key")` / `task:since("key")` (внутри — `utils.CTime_to_table`).

- До выдачи (`available`, `on_offer`, `on_accept`) `task.data` — черновик следующей выдачи: что положил `on_accept`, будет в `task.data` выданного задания. При новой выдаче данные начинаются заново.
- Черновик, к которому никто не обращался дольше секунды, при выдаче из кода (`addons.tasks.give`, выдача базой) отбрасывается: он остался от давнего предложения. Выдача без `force` заново зовёт `available` (он и готовит черновик), с `force` — данные начинаются пустыми, их заполняет `on_give`. Подготовить данные и сразу выдать (`task.data.x = 1; addons.tasks.give(id, {force = true})`) можно. Диалог («Берусь») и `auto_give` выдают с тем черновиком, который только что приготовили.
- `task.data = {...}` — можно: таблица становится данными выдачи (или черновиком вне выдачи). `task.owner`, `task.def`, `task.prev_data` — только для чтения.
- `task:progress(id)` и `task:objective_done(id)` вне выдачи — `0` и `false`: прогресс прошлой выдачи (до новой он лежит в записи) видно только в `addons.tasks.info(id).progress`.
- В `on_turn_in`, `on_reward`, `on_fail`, `on_cancel`, `on_end` — данные закончившейся выдачи; после конца — `addons.tasks.info(id).data`.
- `task.prev_data` — данные прошлой (закончившейся) выдачи: вне выдачи и в `on_give` новой выдачи; во время выдачи после `on_give` — `nil` (нужное перенесите в `task.data`). Так новая выдача узнаёт, что осталось от прошлой: отряд-напарник, выбранную цель.
- `task:news(текст)` — новость с заголовком задания; в `on_give` и `on_accept` (задания ПДА ещё нет) заголовок берётся из `title` (уже видит `task.data`).
- Этап, прогресс, выдавший, время и история (сколько раз выдано, сдано, провалено) сохраняются тоже — свой `save_state` для задания не нужен.
- `on_load(task)` — после загрузки сейва с активным заданием: подписки и метки аддона, которые задание не ведёт само.

## Как управлять заданием из кода?

```lua
local task = addons.tasks.get("my_hunt_bandits")  -- объект задания (тот же, что в колбэках) | nil
if task and task:status() == "active" then
  task:add_progress("kill", 2)       -- прогресс цели
  task:set_stage("bring")            -- перейти на этап (колбэки этапа зовутся)
  task:ready()                       -- всё выполнено: ждать сдачи
  task:complete()                    -- завершить успехом сейчас (награда)
  task:fail("my_reason")             -- провалить с причиной
  task:cancel()                      -- отменить
end
local list = addons.tasks.list({owner = "my_hunt", status = {"active", "ready"}})
```

Плоские вызовы с одним результатом и аргументами без таблиц — `addons.tasks.stage(id)`, `progress(id, цель)` → `n, count, done`, `give_from(id, giver_id, force)` → `"ok"` или причина, `list_by(owner, status)`. Их же зовёт плагин через `script_call` ("[Задания аддонов из плагина](../../../plugins/api/script/#задания-аддонов-из-плагина)").

Остальное — `task:stage()`, `task:progress(id)` → `n, count`, `task:objective_done(id)`, `task:giver()`, `task:elapsed()`, `task:info()`, `task:refresh()` (пересчитать текст и метку сейчас), `task:return_target()` (где метка «вернитесь») — "[справочник](../../lua_api/#объект-задания)".

## Как сделать задание поверх секции task_manager.ltx и свои функторы?

Секция задания (DLTX-патч `misc\task_manager.ltx`) с тем же id, что и регистрация, — основа: из неё берутся `title`, `descr`, `icon`, `job_descr`, `task_complete_descr`, `abandoned_reason`, `condlist_N`, `on_init` и др., поля `def` их перекрывают. Если у `def` нет своих этапов, задание ведёт `status_functor` секции. Регистрация поверх секции нужна, чтобы задать, кто выдаёт и кому сдавать:

```ini
; gamedata\configs\misc\mod_task_manager_my_delivery.ltx - DLTX-патч task_manager.ltx: новая секция
[my_delivery]
title          = st_my_delivery_title
descr          = st_my_delivery_descr
job_descr      = st_my_delivery_job
status_functor = my_delivery_status
stage_complete = 1
```

```lua
-- секция есть - она основа; Lua задаёт только, кто предлагает (turn_in по умолчанию - те же НПС)
addons.register_task("my_delivery", {givers = {role = "barmen", faction = "actor"}})

-- Свой статус-функтор секции (status_functor = my_delivery_status): fn(tsk, task_id) -> "complete" | "fail" | nil.
-- Ставит tsk.stage = stage_complete, когда пора сдавать. Ошибка в нём - nil (ничего не меняется).
addons.register_task_status_functor("my_delivery_status", function(tsk, task_id)
  if db.actor:object("my_delivery_item") then
    tsk.stage = 1
  end
end)

-- Свой функтор заголовка/описания/цели секции (title_functor = my_delivery_text):
-- fn(task_id, field, value, tsk); field - "title" | "descr" | "target"; при ошибке - value (цель - nil).
addons.register_task_functor("my_delivery_text", function(task_id, field, value, tsk)
  if field == "target" then
    return get_story_object_id("my_delivery_receiver")
  end
  return value
end)
```

Имя функтора — с префиксом аддона и не совпадает с именем скрипта или глобала (иначе отказ, как у условий).

## Как дать игроку отряд-напарник?

`utils.create_companion_squad(секция, имя_смарта)` создаёт отряд на смарте и делает его напарниками игрока, как купленный отряд: не гарнизон смарта, без цели симуляции. `nil` — не создан (нет секции или смарта, мало свободных id). Секцию той силы, с какой группировка ходит в атаку, даёт `sim_squad.get_spawn_section_name(группировка)`.

```lua
on_give = function(task)
  -- Отряд прошлой выдачи ещё жив (задание отменили и взяли снова) - второго не даём: иначе отменой можно
  -- набрать сколько угодно бесплатных отрядов. task.prev_data - данные прошлой выдачи, в on_give они ещё есть.
  local prev = task.prev_data
  local old = prev and prev.squad_id and alife_object(prev.squad_id)
  if old and old:npc_count() > 0 then
    task.data.squad_id = prev.squad_id
    return
  end
  -- Смарт выдавшего (лидера); task:giver_id() - id выдавшего НПС
  local se_giver = task:giver_id() and alife_object(task:giver_id())
  local smart = se_giver and se_giver.m_smart_terrain_id and alife_object(se_giver.m_smart_terrain_id)
  local faction = utils.actor_base_faction()
  local squad = smart and utils.create_companion_squad(sim_squad.get_spawn_section_name(faction), smart:name())
  -- задание выдаётся и без отряда; id отряда - в данных задания (сохранится)
  task.data.squad_id = squad and squad.id or nil
end,
```

Другие хелперы для квестов в `utils`: `npc_faction_role(npc)`, `squad_role(squad)`, `is_faction_npc_role(npc, роль, группировка)`, `level_neighbours(level_id)`, `nearest_level(level_id, pred, глубина)`, `level_bases(level_id)`, `weapon_ammo(секция)`, `nearest_faction_squad(группировка, роль, level_id)` (ближайший отряд роли на одной локации), `faction_squads(группировка, роль, level_id)` (отряды роли на всех локациях или на одной; ближайший — `addons.tasks.nearest(ids)`), `is_faction_leader_dead(группировка)` (лидер погиб; `"actor"` — группировка игрока), `faction_has_npc_leader(группировка)` (есть живой НПС-лидер: лидеры включены, лидер не погиб и это не сам игрок), `actor_is_faction_leader(группировка)` (лидер — игрок: купил лидерство, убил лидера и занял его место, начал игру лидером), `smart_title_by_id(id)` (название смарта для игрока). У `level_bases(level_id)` второе значение — список полный (`false` — `sim_brain` ещё не инициализирован, баз из `sim_brain.level_smarts` в списке нет).

Владелец смарта — `sim_smart.get_smart_owner(id)`: фракция или `nil`. `nil` там и «никто не владеет», и «состояние владельцев недоступно» (нет плагина `gw_eoc`, его экспорт упал). Где сбой не должен засчитаться как смена владельца (цель «база больше не вражеская»), берите `sim_smart.get_smart_owner_state(id)` → `owner, true` (фракция или `nil` — нет владельца) или `nil, false` — владелец неизвестен, цель не трогать.

## Как выдать квестовый предмет?

Квестовый предмет — предмет, который игрок несёт по заданию («ящик с припасами», «посылка лидеру», «взрывчатка»): его нельзя выбросить, продать или использовать, а по концу задания он исчезает сам. Нужны две вещи: секция предмета и `task:give_quest_item`.

**Секция.** Наследуйте базовую `[gw_task_item]` (`configs\misc\items\gw_task_items.ltx`): в ней `quest_item = true` (движок не даёт выбросить предмет, продать, подарить, положить в ящик или в труп), `can_trade = false` и `gw_task_item = true` (база отменяет его использование — съесть, выпить, применить; игрок видит новость «Это предмет задания — использовать его нельзя»).

```ini
; gamedata\configs\mod_system_my_supply.ltx - DLTX-патч дерева system.ltx аддона: новая секция предмета
; Наследуем всё от gw_task_item, меняем только вид и вес. story_id НЕ задаём: с ним в игре может быть
; только один такой предмет, а мы выдаём несколько.
[my_supply_box]:gw_task_item
inv_name        = st_my_supply_box_name      ; id строки (text\rus|eng\st_my_supply.xml)
inv_name_short  = st_my_supply_box_name
description     = st_my_supply_box_descr
inv_weight      = 8.0
visual          = dynamics\devices\dev_instrument_1\dev_instrument_1.ogf
inv_icon        = ui_icon_equipment\items\supplies_container_weapons
inv_grid_x      = 14
inv_grid_y      = 10
```

**Выдача.** `task:give_quest_item(секция, n, opts)` — только в активном задании (в `on_give` и позже). Предметы записываются в задание (и в сейв) и снимаются с игрока по концу выдачи:

```lua
on_give = function(task)
  -- 3 ящика. remove: "end" (по умолчанию) - снять при любом конце; "fail" - только при провале и отмене
  -- (после сдачи остаются); false - не снимать никогда
  task:give_quest_item("my_supply_box", 3)
end,
```

**Сдача предмета НПС.** Предмет, который нужно отдать, удобнее всего описать целью `fetch` (раздел ниже): цель выполнена, пока предметы у игрока, а при сдаче база сама передаёт их НПС (только подходящие под фильтр `accept`, если он задан). Отдать «вручную» — `task:take_items(секция, n, npc)`: `npc` — `game_object` или id НПС онлайн (предметы перейдут в его инвентарь), без него предметы удаляются; возвращает, сколько забрано. Забранные так квестовые предметы по концу задания уже не снимаются. Предмет с `gw_task_item = true` НПС не получает никогда (ни `take_items`, ни `fetch.to`, ни сдача): он удаляется — иначе остался бы квестовым у НПС, и игрок снял бы его с трупа навсегда.

```lua
-- Отряд снабжения на месте: забрать один ящик и отдать командиру (если он онлайн), прибавка отряду
on_update = function(task)
  local squad = alife_object(task.data.squad_id)
  local dist = squad and task:distance_to(task.data.squad_id)   -- метры; nil - отряд на другом уровне
  if dist and dist < 10 then
    local commander = db.storage[squad:commander_id()] and db.storage[squad:commander_id()].object
    if task:take_items("my_supply_box", 1, commander) == 1 then
      task:add_progress("deliver", 1)
    end
  end
end,
```

Что у игрока: `task:quest_items()` → `{[секция] = выдано и не забрано}`, `task:item_count(секция_или_список[, filter])` — сколько предметов в инвентаре (`filter` — как у `fetch.accept`). Без задания — `addons.tasks.item_count`, `addons.tasks.take_items`, `addons.tasks.is_quest_item(предмет_или_секция)`. Все они, как и `fetch`, не видят надетого (слоты снаряжения, пояс) и квестовых предметов секций, не названных в списке. Те же правила вне API заданий — `opts` хелперов `utils`:

```lua
-- Сколько аптечек игрок может отдать НПС и забрать две. opts - как у базы заданий:
--   skip_equipped = true - не считать предметы в слотах снаряжения и на поясе (то, что надето и в руках);
--   skip_quest = true    - не считать квестовые предметы (quest_item, gw_task_item) секций, не названных в списке.
-- Без opts (nil) - старое поведение: весь инвентарь, надетое и квестовое тоже.
local MEDS = {"medkit", "medkit_army", "medkit_scientic"}
local opts = {skip_equipped = true, skip_quest = true}
if utils.actor_item_count(MEDS, nil, opts) >= 2 then      -- filter = nil: все предметы секций списка
  -- те же opts при изъятии, иначе забрался бы не тот предмет, что посчитан. npc - game_object НПС онлайн
  -- (предметы перейдут ему) или nil (удалить). Вернёт число забранных и {[секция] = сколько}
  local taken, by_section = utils.take_actor_items(MEDS, 2, npc, nil, opts)
end
```

- Секция без `quest_item = true` — предупреждение в лог: такой предмет можно выбросить и продать. Предметы базы со `story_id` (например `supplies_container_weapons`) — только по одному.
- Квестовые предметы задания, которое пропало из сейва (аддон удалён), снимаются после загрузки.
- Страховка: после загрузки (первый апдейт актора) и раз в 10 с база снимает с игрока предметы `gw_task_item = true` сверх тех, что числятся за заданиями (идущие выдачи и оставленные `remove = false`). Поэтому такие предметы выдавайте только `task:give_quest_item` — выданный мимо него (`give_item`, `alife():create`) исчезнет.
- Похожий базовый квест — «доставка припасов отрядам» у Сахарова (`yan_stalker_sakharov_task_4`): секции `supplies_container_*` с `quest_item = true`, снятие эффектом `=remove_item(...)` в `on_complete` / `on_fail` секции. Здесь то же делает реестр.

## Какие цели база проверяет сама: дойти, принести, убить, захватить?

Кроме счётчика (`count` + `add_progress`) и опроса (`done`) у цели может быть **вид** — база проверяет его сама на каждой проверке задания (0.5–1 с). Видов у цели может быть несколько: выполнена, когда выполнены все (и `done`, если задана).

```lua
objectives = {
  -- Дойти: игрок в 15 м от смарта и простоял там 60 игровых секунд без перерыва. Метка - на смарте.
  {id = "reach", text = "st_my_reach", reach = {target = "l01_base_a", radius = 15, stay = 60}},

  -- Довести: отряд (who) у смарта; all = true - все объекты who, иначе любой.
  {id = "bring", text = "st_my_bring", reach = {target = "l02_base_b", who = function(t) return t.data.squad_id end,
                                                radius = 20}},

  -- Уйти: игрок дальше 80 м от точки (away). Точка без объекта: x, y, z и имя уровня (метки на ней нет).
  {id = "leave", text = "st_my_leave", reach = {point = {x = 120.5, y = 0, z = -48, level = "l01_escape"},
                                                radius = 80, away = true}},

  -- Принести: 3 артефакта любой из секций. «Артефакты: 1/3» - сколько у игрока сейчас.
  -- Цель живая: продал - снова не выполнена, задание возвращается на её этап (и из «готово к сдаче»).
  -- take = "turn_in" (по умолчанию): при сдаче 3 штуки уходят НПС, которому сдали.
  {id = "arts", text = "st_my_arts", fetch = {section = {"af_medusa", "af_vyvert"}, count = 3}},
  -- Какие именно предметы засчитываются (только целые, к нужному оружию...) - фильтр accept, раздел ниже.

  -- Убить: все объекты цели (список берётся при первой проверке). «2/5», метки на живых.
  {id = "kill", text = "st_my_kill", kill = function(t) return t.data.mutant_squads end},

  -- Захватить: владелец смартов - группировка игрока. Засчитанный смарт остаётся засчитанным,
  -- неизвестный владелец (нет плагина gw_eoc) не засчитывается, пропавший смарт - засчитывается.
  -- owner: "actor" | "friend" | "not_enemy" | "neutral" | "enemy" | "none" | "<community>" | fn(owner, id, task)
  {id = "bases", text = "st_my_bases", smarts = function(t) return t.data.bases end, owner = "actor"},

  -- Захватить, и именно сменой хозяина: owner_changed = true - смарт засчитывается, только если его владелец
  -- отличается от первого известного после выдачи (база запоминает его в записи задания, rec.smarts_from, сейв).
  -- Зачем: owner = "actor" / "not_enemy" считается относительно группировки игрока, а её меняет нашивка или
  -- костюм. Надел нашивку хозяина вражеских точек - без owner_changed все они засчитались бы без боя.
  {id = "points", text = "st_my_points", smarts = function(t) return t.data.points end, owner = "actor",
   owner_changed = true},
}
```

| Поле | Смысл |
|---|---|
| `reach = {target \| point, radius = 10, stay = 0, stay_real, who, all, away}` | кто (`who`, по умолчанию игрок; отряд — по командиру онлайн, иначе по позиции отряда) в радиусе от ближайшего объекта `target` на его уровне; `stay` — **игровых** секунд подряд (1 реальная секунда — несколько игровых, по скорости времени игры; начало — в сейве), `stay_real = true` — реальных секунд (не в сейве: после загрузки отсчёт заново); `task:stay_left(id)` — сколько ещё; `away` — вне радиуса |
| `fetch = {section, count = 1, take = "turn_in" \| "done" \| false, to, accept}` | предметы у игрока; `take = "done"` — забрать сразу при выполнении (НПС `to`, если онлайн, иначе удалить) — «отдать НПС на месте», такая цель не живая. Предметы `gw_task_item` удаляются всегда, `to` для них не нужен. `accept` — какие предметы засчитываются и забираются (функция или таблица-фильтр, [ниже](#какие-предметы-засчитываются-accept)); с ним `section` не обязателен. Не считается и не забирается надетое и взятое в руки: предметы в слотах снаряжения 1–3, 5, 7–14 (нож, оружие, бинокль, костюм, ПДА, детектор, фонарь, артефакт, шлем, рюкзак; 14 — предмет в руках скриптовой анимации) и на поясе; гранаты (слот 4) и болт (слот 6) считаются. Не считаются и квестовые предметы (`quest_item` / `gw_task_item`), если их секция не названа в `section` явно |
| `kill = <цель>` | все объекты цели мертвы или пропали |
| `smarts = <цель>`, `owner = ...`, `owner_changed = true` | владелец смартов такой, как нужно; `latch = false` — владелец сейчас, а не «однажды»; `owner_changed = true` — и не тот, что был первым известным после выдачи (против смены группировки игрока нашивкой при `owner = "actor"` / `"not_enemy"`) |
| `latch = false` | у любой цели: проверять и после выполнения (не выполнена — назад на её этап). У `fetch` так по умолчанию. У цели с `done` без видов (`reach`, `fetch`, `kill`, `smarts`) выполненность и потом решает `done` (или прогресс `add_progress` / `set_progress` ≥ `count`): прогресс при выполнении до `count` не поднимается, `done` вернул `false` — задание назад из «готово» |

`count` без числа: у `fetch` — `fetch.count`, у `kill` и `smarts` — сколько объектов в списке. Метки ставятся сами: на `reach.target`, на живых из `kill`, на незасчитанных смартах (`target` цели, если задан, важнее). Прогресс этих целей («n/N», заголовок и описание, которые читают `task:progress`, метки) обновляется в ту же проверку задания, в которой база его посчитала: звать для этого `task:refresh()` не нужно.

Список `smarts` база берёт один раз — на первой проверке, где нашёлся хотя бы один смарт цели, — и хранит в записи задания: смарты, появившиеся позже, в него не попадут. Пропавший смарт (например, построенный во время игры и снесённый) засчитывается, и неважно когда он пропал: позже или ещё до первой проверки. Во втором случае он всё равно остаётся в списке и засчитывается сразу, поэтому N в «n/N» — число переданных смартов, а `count = #targets` достижим. Если не нашёлся ни один смарт цели, список не берётся: следующая проверка пробует снова, а цель пока не выполнена (N = 0 — награды ни за что нет). Проверяется только то, что объект с этим id существует, поэтому ошибочный id без объекта тоже засчитается как пропавший смарт — передавайте id настоящих смартов. У `kill` наоборот: в список попадают только живые на первой проверке объекты, поэтому `count` больше их числа никогда не наберётся. Лучше не задавайте `count` у `kill` (тогда N — размер списка).

### Какие предметы засчитываются: accept

Без `accept` цель `fetch` считает **все** предметы секций `section` — целые и сломанные, полные пачки и начатые, — а при сдаче забирает первые `count`, что найдутся в рюкзаке. Фильтр `accept` говорит, **какие именно** предметы засчитываются. Он действует везде, где `fetch` считает предметы:

- прогресс «n/N» и `task:progress(id)`;
- готовность: цель выполнена, когда подходящих предметов `≥ count`; цель живая — продал или испортил подходящий предмет, она снова не выполнена;
- изъятие: при сдаче (`take = "turn_in"`) и сразу при выполнении (`take = "done"`, `to`) база забирает **только подходящие** предметы. Неподходящие той же секции (например, с низким состоянием) остаются у игрока.

`accept` — функция или таблица-фильтр. Функция — когда правило своё (полная пачка, нетронутый ремнабор):

```lua
-- Функция: fn(item, task, objective) -> bool.
--   item      - game_object предмета в инвентаре игрока (у него есть condition(), ammo_get_count() и т. д.);
--   task      - объект задания (task.data - данные выдачи);
--   objective - таблица этой цели из описания.
-- База зовёт её для каждого предмета секций section на каждой проверке задания (0.5-1 с) и при сдаче, поэтому
-- функция должна быть быстрой и без побочных эффектов. Ошибка внутри - предмет не засчитан (false) и строка
-- "[addon:<id>] ... fetch.accept failed" в логе.
{id = "meds", text = "st_my_meds", fetch = {section = "medkit", count = 3,
  accept = function(item, task, objective)
    return item:condition() >= 0.99   -- только нетронутые аптечки
  end}},
```

Таблица-фильтр — когда хватает готовых полей. Все заданные поля проверяются вместе (И), незаданное поле не проверяет ничего:

| Поле | Предмет засчитывается, если |
|---|---|
| `sections` | его секция — одна из списка (строка или список) |
| `exclude` | его секция — ни одна из списка (строка или список) |
| `category` / `categories` | `utils.item_category(предмет)` — одно из значений: `"weapon"`, `"grenade"`, `"explosive"`, `"outfit"`, `"helmet"`, `"artefact"`, `"ammo"`, `"medical"`, `"food"`, `"quest"`, `"addon"`, `"consumable"`, `"misc"` |
| `kind` / `kinds` | `utils.item_kind(предмет)` — одно из значений: категория, уточнённая для оружия (`"knife"`, `"pistol"`, `"smg"`, `"shotgun"`, `"rifle"`, `"sniper_rifle"`, `"heavy"`; без `debugger_category` — `"weapon"`) и обвесов (`"scope"`, `"silencer"`, `"grenade_launcher"`); у остальных `kind` равен категории |
| `min_condition` | состояние `game_object:condition()` не ниже числа `0..1` |
| `for_weapon` | он подходит к оружию этой секции: патроны, прицел, глушитель, подствольник (ниже). Строка или `fn(task, objective)` → секция — например, оружие, выбранное при выдаче и лежащее в `task.data`. Нет такой секции или функция вернула `nil` — не засчитывается ничего |

У `category` и `categories` (так же у `kind` и `kinds`) значение — строка или список; заданы оба поля — подходит любое значение из них. Неизвестное поле или значение (опечатка вроде `min_condtion` или `category = "medicine"`) — задание не регистрируется, причина в логе: опечатка в фильтре иначе молча засчитала бы не те предметы.

```lua
objectives = {
  -- Любые медикаменты, кроме армейской аптечки, не ниже 50% состояния. section не нужен: кандидаты - весь рюкзак,
  -- отбирает фильтр. Сдача (take = "turn_in" по умолчанию) заберёт 5 подходящих, остальное останется у игрока.
  {id = "meds", text = "st_my_meds", fetch = {count = 5, accept = {
    category = "medical",        -- utils.item_category: аптечки, бинты, антирад...
    exclude = "medkit_army",     -- эту секцию не берём
    min_condition = 0.5,         -- game_object:condition() >= 0.5
  }}},

  -- 4 пачки патронов к оружию, выданному игроку в on_give (task.data.weapon = секция оружия).
  -- for_weapon - функция: оружие известно только после выдачи. kind = "ammo" отсекает прицелы и глушители,
  -- которые тоже «подходят к оружию».
  {id = "ammo", text = "st_my_ammo", fetch = {count = 4, accept = {
    for_weapon = function(task, objective) return task.data.weapon end,
    kind = "ammo",
  }}},

  -- Любой прицел к АК-74: фильтр без section, kind = "scope" - только обвесы-прицелы этого оружия.
  {id = "scope", text = "st_my_scope", fetch = {accept = {for_weapon = "wpn_ak74", kind = "scope"}}},
}
```

**`section` и `accept` вместе.** Приоритета нет — работают оба условия:

- есть и `section`, и `accept` — засчитывается предмет из `section`, **который** проходит `accept`. `section` задаёт кандидатов, `accept` отбирает среди них; `accept.sections` с `section` не объединяется, а сужает его: засчитываются секции, которые есть в обоих списках;
- нет `section` — решает только `accept`, кандидаты — все предметы инвентаря. Пустая таблица `accept = {}` без `section` — отказ в регистрации: засчитывался бы и забирался при сдаче любой предмет, вплоть до оружия в руках;
- функция `section` вернула `nil` (например, пустой цель-слот) — не засчитывается ничего: `accept` не расширяет цель до «любой секции»;
- нет ни `section`, ни `accept` — отказ в регистрации (как раньше без `section`).

**Как считается `for_weapon`.** Так же, как движок показывает совместимые предметы в инвентаре (`CUIDragDropListEx:AddWeaponAttachments`), по ключам секции оружия:

- патроны — `ammo_class`; если у оружия есть подствольник (`grenade_launcher_status` 1 — встроенный или 2 — съёмный), то и гранаты `grenade_class`;
- глушитель — `silencer_name` при `silencer_status = 2`; подствольник — `grenade_launcher_name` при `grenade_launcher_status = 2`. Встроенные (статус 1) не засчитываются: снять их с оружия нельзя;
- прицелы у оружия с `use_attachment_system = true` — обвесы категории `scopes` (`debugger_category`), чей `slot_type` подходит к слоту оружия (`addon_slot_<N>_offset` и именованные слоты в секции оружия или в его `parent_section`, белый список `<слот>_addons`) или к слоту, который даёт уже подходящий обвес (`provided_slot_type`, `slot_1`…`slot_16` — планки-адаптеры). В GW к категории `scopes` относятся и планки, и ЛЦУ: они тоже засчитываются как `kind = "scope"`;
- прицелы у остального оружия — список `scopes` (кроме `none`), а без него при `scope_status = 2` — `scope_name` (у секций `scopes_sect` или у самого оружия).

Весь список — `utils.weapon_parts(секция)` → `{[секция предмета] = "ammo" | "scope" | "silencer" | "grenade_launcher"}` (кешируется: `system.ltx` в игре не меняется).

**Функция поверх фильтра.** Нужны и готовые поля, и своё правило — проверьте поля через `addons.tasks.item_matches(item, фильтр)`:

```lua
-- Полные пачки патронов к оружию из task.data: поля фильтра проверяет item_matches (тот же разбор, что у
-- таблицы accept; плохой фильтр - false и строка в логе), полноту пачки - сама функция.
accept = function(item, task)
  return addons.tasks.item_matches(item, {for_weapon = task.data.weapon, kind = "ammo"})
    and item:ammo_get_count() >= item:ammo_box_size()
end,
```

- Квестовые предметы (`quest_item = true` или `gw_task_item = true`) засчитываются, только если их секция названа в `section` (посылка, ящик снабжения — как раньше: проходят фильтр, при сдаче `gw_task_item` удаляются, НПС их не получает). Фильтр сам по себе квестовый предмет не засчитывает никогда: `accept = {category = "artefact"}` не возьмёт артефакт с `quest_item = true`.
- Надетое и взятое в руки (слоты снаряжения 1–3, 5, 7–14 и пояс) не засчитывается и не забирается ни с каким фильтром: костюм, оружие в слоте, артефакт на поясе остаются у игрока. Нужно их забрать — пусть игрок снимет предмет в рюкзак.
- Тот же фильтр и те же исключения есть у ручных функций: `task:item_count(секции, filter)`, `task:take_items(секции, n, npc, filter)`, `addons.tasks.item_count(секции, filter)`, `addons.tasks.take_items(секции, n, npc, filter)`; `filter` — функция `fn(item) -> bool` или таблица-фильтр, с ним `секции = nil` значит «любые секции».
- Пример в аддоне: «Заказ на поставку» (`gwd_quests_contract`) — `accept` засчитывает и отдаёт заказчику только целые вещи (полная пачка, нетронутый многоразовый предмет) и не купленные у самого заказчика (id купленного модуль запоминает по событию `actor_on_trade_deal`), остальные остаются у игрока.

## Как заспавнить отряд или предмет для задания?

Объекты, созданные заданием, принадлежат выдаче: записаны в задании (и в сейве) и убираются по его концу — «не оставлять мусор».

```lua
on_give = function(task)
  -- Отряд на смарте. cleanup: "end" (по умолчанию) - удалить при любом конце, "fail" - при провале и отмене,
  -- false - оставить (уйдёт в симуляцию). Отряд онлайн не исчезает на глазах: удалится, когда уйдёт в офлайн.
  local squad = task:spawn_squad("stalker_sim_squad_novice", "l01_base_b", {cleanup = "end"})
  if not squad then
    -- нет секции или смарта, мало свободных id (alife.ltx bound_spawn_squads_value) - строка в логе уже есть
    return
  end
  task.data.squad_id = squad.id   -- id в данных задания (сохранится)

  -- Предмет на земле у объекта цели (смарт, story id, id) или {pos = {x, y, z}, lvid = , gvid = };
  -- parent = id - в инвентарь объекта
  local stash = task:spawn_object("af_medusa", "l01_base_a")

  -- Взять в выдачу объект, созданный не заданием (например, базой): по умолчанию cleanup = false
  -- task:track(some_id, {cleanup = "end"})
end,
```

`task:objects()` — id объектов выдачи, `task:release(id)` — удалить сейчас. Отряд, созданный `spawn_squad`, стоит на своём смарте до конца выдачи (не уходит в симуляцию), после конца без удаления — уходит в симуляцию. Атака «как у игры» (секция атаки группировки, новости, волна «Последнего рубежа») — `utils.spawn_attack_squad(from_id, группировка, target_id, {news = true})` → id отряда или `nil, причина` (`"no_smart"`, `"no_target"`, `"no_section"`, `"not_created"`; при `"no_section"` третьим значением — секция, которой нет в `system.ltx`, или `nil`, если у группировки нет секции атаки); взять его в выдачу — `task:track(id, {cleanup = "fail"})`.

## Как сделать сопровождение и «довести до точки»?

```lua
on_give = function(task)
  -- Конвой: отряд идёт на смарт и стоит там (target). Цель reach с who = отряд, провал при гибели.
  local squad = task:spawn_squad("ecolog_sim_squad_novice", "l01_base_b", {target = "l02_base_a"})
  task.data.convoy = squad and squad.id
end,
objectives = {
  {id = "arrive", text = "st_my_convoy", reach = {target = "l02_base_a", who = function(t) return t.data.convoy end,
                                                  radius = 30}}
},
fail_if = {dead = function(t) return t.data.convoy end},   -- погиб весь отряд - провал "dead"
```

| Нужно | Чем |
|---|---|
| отряд идёт за игроком (пленный, перебежчик, напарники) | `task:follow(id)` (отряд или НПС — берётся его отряд) до конца выдачи, `{keep = true}` — и после; `spawn_squad(..., {companion = true})` |
| перестать идти за игроком | `task:unfollow(id)`; по концу выдачи — само (кроме `keep`) |
| отряд идёт на смарт и ждёт там | `task:send_squad(id, смарт)`; `spawn_squad(..., {target = смарт})`; по концу выдачи — снова в симуляцию (`{restore = true}` — к смарту, где стоял до закрепления); после загрузки закрепление база возвращает сама |
| отряд преследует игрока (засада, погоня) | `task:send_squad(id, "actor")` до `send_squad(id, nil)` или конца выдачи; после загрузки — снова за игроком |
| «дошли» | цель `reach` с `who` |
| расстояние до объекта | `task:distance_to(цель[, who])`, `addons.tasks.distance(a, b)` (метры, `nil` — разные уровни) |

`utils.make_companion_squad(squad)` / `utils.dismiss_companion_squad(squad)` / `utils.send_squad_to_smart(squad, смарт)` / `utils.send_squad_to_actor(squad)` — то же без задания (закрепление после загрузки тогда возвращаете сами).

## Как сделать таймер внутри задания?

```lua
on_enter = function(task)                       -- этап «заложить заряд»
  task:start_timer("boom", 120)                 -- 120 игровых секунд; тот же ключ - начать заново
end,
timers = {
  -- зовётся один раз, когда таймер истёк (на проверке задания). Таймеры - в сейве (время - таблицей),
  -- по концу выдачи снимаются сами
  boom = function(task, key)
    task:news("st_my_boom")
    task:next_stage()
  end
},
descr = function(task)
  local left = task:timer_left("boom")          -- секунды | nil (таймера нет)
  return left and task:text("st_my_boom_left", addons.tasks.format_time(left)) or task:text("st_my_descr")
end,
```

`task:stop_timer(key)` — снять. Отметка времени без колбэка — по-прежнему `task:mark_time(key)` / `task:since(key)`.

## Как провалить задание за тревогу или бой?

```lua
stages = {
  {id = "scout", objectives = {...},
   -- только на этом этапе: НПС-враг поднял тревогу (начал считать игрока врагом) или игрок попал по НПС
   fail_if = {alarm = {relation = "enemy"}, attack = true}},
  {id = "back", ...}                              -- на обратном пути стрелять можно
},
on_fail = function(task, reason)                  -- "alarm" | "attack" | ...
end,
```

`alarm` и `attack` — `true` (любой НПС) или правило НПС (как `givers`). Источник — события шины `npc_on_fighting_actor` (один раз на НПС) и `npc_on_hit_callback` (кто — игрок); база подписывается на них, только пока такое задание зарегистрировано. «Сейчас в бою?» — `addons.tasks.actor_in_combat(правило)` → id НПС, у которого лучший враг — игрок, или `nil`. `fail_if` у этапа понимает и прежние ключи (`giver_dead`, `faction_changed`, `dead`).

`fail_when = "active"` — `fail_if` и `fail` проверяются только до готовности к сдаче: выполненное задание не проваливается сменой группировки или гибелью охраняемого.

## Как сделать цепочку заданий (кампанию)?

```lua
-- Шаг 1: после сдачи сам выдаёт шаг 2 (тот же выдавший - кто принял сдачу)
addons.register_task("my_camp_1", {givers = {role = "leader", faction = "actor"}, objectives = {...},
  next = "my_camp_2"})                            -- или {"a", "b"}, или fn(task, result) -> id | список | nil
-- next_on = "completed" (по умолчанию) | "failed" | "cancelled" | "end" | {список}: после какого итога

-- Шаг 2: и вручную не взять раньше шага 1
addons.register_task("my_camp_2", {requires = {tasks = {"my_camp_1"}}, turn_in = "giver", objectives = {...}})

-- Развилка: ветка B недоступна, если ветку A уже взяли или прошли
addons.register_task("my_camp_3b", {requires = {no_tasks = {"my_camp_3a"}}, ...})
```

Следующее задание выдаётся на ближайшем опросе реестра (раз в секунду), а не внутри конца предыдущего: так выдача не попадает в цикл `task_manager` по заданиям. Его условия проверяются (`requires`, `available`); `"not_ready"` — попытка повторяется; очередь сохраняется в сейве. Перерыв по итогу: `cooldown = {completed = 86400, failed = 3600, cancelled = 600}`.

## Отказ в сдаче, отмена готового задания, шаг назад

```lua
turn_in = {role = "leader", faction = "actor"},
-- Торговец (givers) не принимает сдачу, но объясняет: «Я выполнил задание» -> эта реплика, задание не завершается.
-- turn_in_refuse - кто так отвечает (правило; по умолчанию givers)
turn_in_refuse_text = "st_my_go_to_leader",
-- Отмена и у готового к сдаче задания (например, если «готово» может стать невыполнимым)
cancel_when_ready = true,
```

- `task:reset_objective(id)` — цель снова не выполнена (и прогресс 0; `keep_progress = true` — прогресс остаётся); её этап раньше текущего — задание возвращается на него.
- `task:set_stage(id, {reset = true})` — перейти на этап и снять выполнение с целей этого и следующих этапов.
- Спецификация `turn_in` с `check` теперь находит и офлайн-отряды по `role` / `faction` / `relation` (`check` проверяется только у НПС онлайн, в диалоге) — метка «вернитесь» не пропадает, когда лидер далеко.

## Как добавить или снять цель после выдачи?

Цели из `def` известны с регистрации. Если число или состав целей становится известен только в игре (доска заказов: «принеси N предметов секции X»; расследование: новая улика открывает новую цель), цели добавляют в **текущую выдачу**:

```lua
addons.register_task("my_board_order", {
  -- Функции целей, которые добавляются после выдачи. В сейв пишутся только данные цели, поэтому функции живут
  -- в описании задания (оно регистрируется заново в каждом on_load), а цель подключает их по имени шаблона.
  objective_templates = {
    clue = {
      text = "st_my_clue",                                             -- текст по умолчанию (цель может задать свой)
      done = function(task, obj) return has_alife_info(obj.info) end   -- obj - цель с полями из add_objective
    }
  },
  stages = {
    {id = "search", objectives = {{id = "first_clue", text = "st_my_first", count = 1}}},
    {id = "report", objectives = {{id = "talk", text = "st_my_talk", count = 1}}}
  },
  on_give = function(task)
    -- Цель из одних данных (без функций): принести 3 аптечки. Сохраняется вместе с выдачей.
    task:add_objective({id = "medkits", text = "st_my_medkits", fetch = {section = "medkit", count = 3}})
  end
})

-- Позже, например в обработчике события: новая улика - цель по шаблону "clue" на этапе "search".
-- Поля таблицы (info, text) ложатся поверх полей шаблона; функция done шаблона читает obj.info.
local task = addons.tasks.get("my_board_order")
task:add_objective({id = "clue_2", template = "clue", info = "my_clue_2_found", text = "st_my_clue_2"}, "search")

task:remove_objective("first_clue")      -- цель из def тоже можно снять (только в этой выдаче)
task:has_objective("clue_2")             -- true
task:objective_ids("search")             -- {"medkits", "clue_2"}: цели этапа в этой выдаче (nil - текущий этап)
```

- `task:add_objective(obj, stage)` → `true` / `false`. `obj` — цель в том же формате, что в `def` (`id` обязателен; виды `reach` / `fetch` / `kill` / `smarts`, `count`, `optional`, `hidden`, `spot`…), но **только данные**: строки, числа, булевы и таблицы из них. Функция, userdata или ключ не строка и не число — отказ с предупреждением в логе. Функции (`done`, `count`, `hint`, `fetch.accept`, `on_done`…) кладутся в `def.objective_templates[имя]`, цель ссылается на шаблон полем `template = "имя"`, её поля ложатся поверх полей шаблона. `stage` — id или номер этапа, `nil` — текущий (у задания «готово к сдаче» — последний).
- Обязательная цель на уже пройденном этапе (или у задания «готово к сдаче») возвращает задание на этот этап — как `reset_objective`. Необязательная (`optional = true`) не возвращает.
- Отказ (`false` и предупреждение): задание не активно; `id` уже есть в выдаче или в `def` (снятая цель из `def` своё `id` не освобождает); нет такого шаблона или этапа; цель не проходит проверки регистрации (например, `fetch` без `section` и `accept`).
- `task:remove_objective(id)` → `true` / `false`: цель (добавленная или из `def`) уходит из выдачи вместе с прогрессом и метками. Этап, у которого сняли все цели, считается пройденным (если у этапа есть `done` — когда `done` вернёт `true`). Этап, у которого целей не было и в `def`, по-прежнему ждёт `set_stage` / `ready`.
- Добавленные и снятые цели живут до конца выдачи и сохраняются в сейве (поля записи `extra` и `removed`); следующая выдача снова начинается с целей `def`. Если в новой версии аддона шаблона или этапа больше нет, цель из сейва идёт без функций шаблона (или пропускается, если нет этапа) — с предупреждением в логе.
- То же из кода: `addons.tasks.add_objective(task_id, obj, stage)`, `remove_objective(task_id, id)`, `has_objective(task_id, id)`, `objective_ids(task_id, stage)`.

У одного id задания по-прежнему одна активная выдача. Несколько одновременных выдач одного задания — слоты (следующий раздел).

## Как выдать одно задание несколько раз одновременно: слоты

У одного id задания одна активная выдача. Если нужно несколько одновременных выдач одного описания — доска заказов, три поручения «принеси N предметов» от разных НПС, несколько расследований сразу, — задание регистрируют **слотами**: `addons.register_task_slots(id, n, def)` регистрирует задания `<id>_1 .. <id>_<n>` с одним описанием.

```lua
-- Модуль аддона my_board. Доска заказов: до трёх заказов «принеси N предметов» одновременно, каждый - от своего НПС.
local ORDERS = {
  {section = "medkit", count = 3},
  {section = "bandage", count = 5},
  {section = "conserva", count = 2},
}

local ORDER_DEF = {
  -- Заголовок и описание - функции: все слоты делят одно описание, а различает их только task.data. Без этого
  -- в ПДА и в диалоге сдачи было бы три одинаковые строки.
  title = function(task)
    return game.translate_string("st_my_board_order_title") .. " " .. addons.tasks.item_name(task.data.section)
  end,
  givers = {role = "trader", faction = "actor"},   -- предлагают торговцы группировки игрока
  turn_in = "giver",                               -- сдавать тому же торговцу, что выдал
  repeatable = true,                               -- слот можно брать снова после сдачи
  cooldown = 3600,                                 -- перерыв считается у каждого слота отдельно (игровые секунды)
  -- Черновик заказа: available зовётся перед предложением в диалоге и при выдаче без force; до выдачи task.data -
  -- черновик именно этого слота. Заказ выбирается один раз, чтобы при «Берусь» не поменялся тот, что предложили.
  available = function(task)
    if task.data.section == nil then
      local o = ORDERS[math.random(#ORDERS)]
      task.data.section, task.data.count = o.section, o.count
    end
    return true
  end,
  on_give = function(task)
    -- Цель из данных черновика: у каждого слота своя секция и своё число (task:add_objective)
    task:add_objective({id = "bring", text = "st_my_board_bring",
      fetch = {section = task.data.section, count = task.data.count, take = "turn_in"}})
  end,
  reward = {money = 2000},
}

function on_load(ctx)
  -- Регистрирует my_board_order_1, my_board_order_2, my_board_order_3. Имя группы (my_board_order) заданием не
  -- становится. false - отказ (плохое имя, n вне 1..32, ошибка в def, auto_give, имя слота занято); в логе - причина.
  if not addons.register_task_slots("my_board_order", 3, ORDER_DEF) then
    utils.warn("[my_board] order slots are not registered")
  end
end

-- Выдать заказ из своего кода (например, по кнопке на доске): первый свободный слот.
local function take_order(giver_id)
  local slot, why = addons.tasks.give_slot("my_board_order", {giver_id = giver_id})
  if not slot then
    -- why: "full" - все три слота заняты; иначе причина give для этого слота ("available", "requires", "no_actor"...)
    utils.debug("[my_board] no order: %s", tostring(why))
    return nil
  end
  return slot                                      -- "my_board_order_2" и т. п.: id задания для addons.tasks.*
end

-- Сколько заказов сейчас идёт (выдан или готов к сдаче)
local function orders_running()
  return #addons.tasks.slots("my_board_order", {"active", "ready"})
end

-- Событие о любом слоте приходит с id слота: группу и номер даёт slot_of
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

- **Каждый слот — обычное задание.** Своя запись и свой ключ в сейве (`m_data.gw_tasks["my_board_order_2"]`), свой `status` / `info`, своя строка ПДА, свой `task.data`, свои счётчики, `cooldown` и `max_completions`. Все функции `addons.tasks.*` принимают id слота, событие `gw_task_state` приходит с id слота. Формат сейва и смысл остального API заданий слоты не меняют.
- **Штатный диалог работ предлагает один слот группы** — первый, который проходит `givers` и `is_available`. Без этого НПС показывал бы `n` одинаковых предложений. Взяли слот 1 — в следующем разговоре предлагается слот 2.
- `addons.tasks.give_slot(id, opts)` → id слота или `false, причина`. Выдаёт **первый свободный** слот: свободный — со статусом `"inactive"` (не выдан, не в `cooldown`, не закрыт). `opts` — как у `give` (`giver_id`, `force`). Причина: `"unknown"` — нет такой группы, `"full"` — свободного слота нет, иначе причина `give` для выбранного слота.
- `addons.tasks.free_slot(id)` → id первого свободного слота или `nil`; `addons.tasks.slots(id, status)` → id слотов по порядку (`status` — как в `list`: строка или список, `nil` — все); `addons.tasks.slot_of(task_id)` → имя группы и номер слота или `nil`.
- Конкретный слот можно выдать и напрямую — `addons.tasks.give("my_board_order_3")`, как любое задание.
- `def.auto_give` слоты не принимают: на одно событие выдались бы все свободные слоты сразу. Выдавайте `give_slot` из своего обработчика события.
- `n` — от 1 до 32: все слоты перебираются при каждом предложении. Не уменьшайте `n` в новой версии аддона: активный в сейве слот `<id>_5` без регистрации станет «сиротой» — его строка в ПДА провалится (раздел «Что будет при ошибке в функции или удалении аддона?»). Увеличивать можно.
- В строке ошибки колбэка в логе (`! [addon:<id>] task '<id>' ...`) может стоять имя другого слота той же группы: функция одна на все слоты. Какой слот работает — смотрите `task.id`.
- `addon_reload` снимает слоты вместе с регистрациями аддона; задания слотов идут дальше, `on_load` регистрирует группу снова (можно с другим `n`).

## Как узнать, что задание сменило состояние: событие gw_task_state

Событие шины `gw_task_state(task_id, state, stage, owner, prev, reason)` приходит при каждой смене состояния задания реестра — своего и чужого аддона. Подходит для достижений, журналов, статистики и квестов «после чужого задания».

```lua
-- Модуль аддона: подписка в on_game_start (при addon_reload она снимается сама)
local function on_task_state(task_id, state, stage, owner, prev, reason)
  -- state: "active" - выдано (prev == nil), перешло на этап stage или вернулось из «готово» (prev == "ready");
  --        "ready" - все этапы пройдены, ждёт сдачи (stage == nil);
  --        "completed" | "failed" | "cancelled" - конец выдачи (stage - этап, на котором она закончилась, или nil)
  -- reason: причина у "failed" и у тихого "cancelled" ("time", "giver_dead", своя причина fail), иначе nil
  if state == "completed" and owner == "gwd_quests" then
    utils.debug("[my_stats] quest %s done", task_id)
  end
end

function on_game_start()
  RegisterScriptCallback("gw_task_state", on_task_state)
end
```

- Приходит после колбэков задания (`on_give`, `on_enter`, `on_stage`, `on_end`…): `addons.tasks.status` и `info` в обработчике уже новые.
- Выдача — одно событие `"active"` с этапом, на котором задание оказалось после `on_give` (если `on_give` вызвал `set_stage` — сразу новый этап). Задание, завершённое внутри своей выдачи (`on_give` / `on_enter` вызвали `fail` или `cancel`), событий не даёт.
- Загрузка сейва событий не даёт: текущее состояние — `addons.tasks.list` / `status`.
- Задания базы из `task_manager.ltx` без регистрации в реестре события не дают.
- Плагин подписывается так же (`event_subscribe("gw_task_state", ...)`): все аргументы — строки или `NIL`.

## Цели-слоты, закрепление отрядов, текст награды, хелперы

**Цели-слоты.** Цели `def` известны с регистрации; добавить или снять цель в текущей выдаче можно через `task:add_objective` / `remove_objective` (раздел «Как добавить или снять цель после выдачи?»). Другой путь, без изменения выдачи, — переменное число получателей («отнести ящики 2–5 гарнизонам») — это `N` целей-слотов, где `optional` и `hidden` — функции: слот без получателя не держит этап и не пишется в описание.

```lua
-- Слоты 1..MAX: получатели выбраны в on_give и лежат в task.data.recipients (массив id отрядов).
-- optional / hidden спрашиваются на каждой проверке задания: fn(task, obj) -> bool (ошибка в функции - false)
local MAX = 5
local function slot(i)
  return {
    id = "slot_" .. i,
    text = "st_my_slot",
    -- пустой слот: не обязателен (этап закончится без него) и не виден в описании
    optional = function(task) return task.data.recipients[i] == nil end,
    hidden = function(task) return task.data.recipients[i] == nil end,
    -- цель слота - его отряд (nil - метки нет)
    reach = {target = function(task) return task.data.recipients[i] end, radius = 5, stay = 3},
  }
end
local objectives = {}
for i = 1, MAX do objectives[i] = slot(i) end
```

**Закрепить отряд на смарте или пустить за игроком.** `task:send_squad(id, смарт)` ставит отряду цель-смарт (`scripted_target`): он идёт туда и стоит, не уходит в атаку и не упаковывается в гарнизон (`sim_garrison_pack`), когда игрок уходит с локации. `task:send_squad(id, "actor")` — отряд преследует игрока (засада, погоня). `task:spawn_squad` без `target` и `companion` так же держит отряд на смарте спавна.

Цель держится, потому что закрепление помечено: `utils.send_squad_to_smart` и `utils.send_squad_to_actor` ставят отряду `__gw_keep_target` (`send_squad_to_smart(squad, nil)` снимает), а `sim_squad.squad_tick_state` сообщает такой отряд плагину `gw_eoc` как охотника (флаги `0x4000 | 0x8000`): `SquadTick::control` плагина не стирает его `scripted_target`, апдейт отряда ведёт Lua-тело. Без метки плагин стирает цель на ближайшем апдейте отряда — так остаётся у `alun_utils.create_squad` (ставит `scripted_target` без метки) и у присваивания `squad.scripted_target = ...` напрямую: держите отряд через `send_squad` или хелперы `utils`. Ни `scripted_target`, ни метку движок в сейв отряда не пишет — база возвращает закрепление сама после загрузки (первый апдейт актора) по записи задания; ставить его снова опросом не нужно. Отряд с чужим `scripted_target` (напарник, охотник, отряд режима) база не трогает.

```lua
on_give = function(task)
  -- держать гарнизон на его смарте до конца выдачи; restore = true - при отпуске (send_squad(id, nil) или конец
  -- выдачи) целью симуляции отряда станет смарт, где он стоял до закрепления, - отряд не уйдёт с базы
  task:send_squad(task.data.squad_id, task.data.smart_id, {restore = true})

  -- засада: отряд идёт за игроком, где бы тот ни был, до send_squad(id, nil) или конца выдачи
  -- (так «Посылка» аддона gwd_quests ведёт засаду: gwd_quests_parcel.script)
  -- task:send_squad(task.data.ambush_id, "actor")
end,
-- отпустить сейчас (restore берётся из закрепления; {restore = false} - отпустить без цели)
-- task:send_squad(task.data.squad_id, nil)
```

Цена удержания: закреплённый отряд (как любой со `scripted_target`, а с меткой — ещё и как охотник для плагина) не участвует в офлайн-бою: ни в мета-бою с упакованными гарнизонами (`sim_offline_control`, `is_meta_combat_candidate`), ни в парных офлайн-стычках. Если отряд должен воевать, не держите его закреплённым.

По концу выдачи база отпускает отряд уже после колбэков концов (`on_end`): к смарту, где он стоял (`restore = true`), или без цели. Цели «другая точка» — например, ближайшая к тому месту, где отряд сейчас, — у `send_squad` нет, а поставленную в `on_end` отпуск базы сотрёт. Для такого конца закрепляйте отряд сами: `utils.send_squad_to_smart(squad, смарт)` при выдаче и снова опросом `on_update` (после загрузки `scripted_target` нет), а в `on_end` — `utils.send_squad_to_smart(squad, nil)` и `sim_squad.set_target(squad, id смарта)`. Подходит ли смарт отряду по правилам симуляции — `smart:target_precondition(squad)`. Пример — «Охота вместе» аддона `gwd_quests` (`gwd_quests_hunt_together.script`: после охоты отряд идёт на ближайшую точку, свободную или своей группировки).

**Текст награды.** `addons.tasks.reward_text(reward, task, opts)` — награда одной строкой для реплики («Заплачу %s»): деньги, предметы по `inv_name`, `one_of`. `reward = nil` — награда этого задания; функции награды зовутся так же, как при сдаче, поэтому функция `items`, которая один раз выбирает артефакты в `task.data`, назовёт в реплике те же, что потом выдаст.

```lua
reward = {money = 20000, items = function(task) return my_pick_artefacts(task) end},
offer_text = function(task, npc)
  -- "20000 руб., «Медуза» и «Душа»"; {dot = false} - без точки в конце: в строке после %s своя точка
  return task:text("st_my_job", addons.tasks.reward_text(nil, task, {dot = false}))
end,
```

Срок в тексте — `addons.tasks.format_time(сек, {dot = false})`: «1 д. 5 ч. 0 мин» без точки, для строк вида «Осталось времени: %s.» (без опции — «...мин.» и в такой строке получится «мин..»). Имена предметов — `addons.tasks.item_name(секция)`, список — `names_text({секции})` («А», «Б» и «В»), любые тексты через «и» — `join_text({...})`.

**Хелперы финального раунда.**

| Нужно | Чем |
|---|---|
| убийца — игрок или его напарник | `addons.tasks.is_actor_side(id \| game_object \| серверный объект)` |
| ближайший по переходам, потом по расстоянию | `addons.tasks.nearest_by_level(ids, кольца)` → `id, кольцо` |
| гарнизон смарта, и упакованный | `utils.smart_garrison(smart_id, группировка)` → `{squads, packed, npc_count}` |
| торговец (механик...) на смарте, и упакованный | `utils.smart_service_squad(smart_id, роль, группировка)` → `id` \| `nil, true` (только упакованный) \| `nil, false` |
| лидеры есть в этой игре; отряды живых лидеров врагов | `utils.leaders_enabled()`, `utils.enemy_leader_squads(группировка)` → `ids, {[id] = группировка}` |
| спавн мутантов включён в настройках игры (квест про мутантов — только тогда) | `utils.mutants_enabled()` (`mm_options` `enable_spawn_mutants`); отряд мутантов — `is_squad_monster[squad.player_id]` |
| у группировки есть живой НПС-лидер; лидер — сам игрок | `utils.faction_has_npc_leader(группировка)`, `utils.actor_is_faction_leader(группировка)` (`"actor"` или `nil` — группировка игрока) |
| категория предмета | `utils.item_category(предмет_или_секция)` → `"weapon"`, `"outfit"`, `"helmet"`, `"artefact"`, `"medical"`, `"food"`, `"ammo"`...; уточнённый вид — `utils.item_kind` (`"pistol"`, `"rifle"`, `"scope"`, `"silencer"`...) |
| что подходит к оружию; предмет под фильтр | `utils.weapon_parts(секция)` → `{[секция] = "ammo" \| "scope" \| "silencer" \| "grenade_launcher"}`; `addons.tasks.item_matches(предмет, фильтр)` (поля `fetch.accept`) |
| функция-цель тяжёлая (обход всех отрядов) | `target_period = мс` в `def`: результат держится столько (сбрасывают новый этап, выполненная цель, `task:refresh()`) |
| сделка: цены по предметам, торговец | `actor_on_trade_deal(..., sold_prices, bought_prices)`; `addons.trade_partner()`; есть ли событие в движке — `addons.has_engine_event(name)` (`lua_api.md`, «События для квестов») |

## Наброски идей на этом API

Короткие наброски (не готовые квесты): что из API берёт каждая идея. Имена строк и секций — примеры.

**Конвой.** Отряд группировки идёт на дальнюю базу, игрок сопровождает.

```lua
on_give = function(task)
  local s = task:spawn_squad(sim_squad.get_spawn_section_name(utils.actor_base_faction()), task.data.from,
    {target = task.data.to, cleanup = "fail"})     -- дошли - остаются на базе, провал - удаляются
  task.data.convoy = s and s.id
end,
objectives = {{id = "go", text = "st_my_convoy", reach = {target = function(t) return t.data.to end,
  who = function(t) return t.data.convoy end, radius = 40}}},
fail_if = {dead = function(t) return t.data.convoy end},
```

**Артефакт под заказ.** `objectives = {{id = "art", fetch = {section = function(t) return t.data.art end}}}`, секция выбирается в `on_accept`; при сдаче артефакт уходит заказчику, `reward.money`.

**Диверсия.** Квестовая взрывчатка, «заложить» — простоять у цели, затем уйти до взрыва.

```lua
on_give = function(task) task:give_quest_item("my_charge", 1) end,
stages = {
  {id = "plant", objectives = {{id = "plant", text = "st_my_plant",
     -- 10 с у объекта на вражеской базе с зарядом в инвентаре; при выполнении заряд забирается (take = "done")
     reach = {target = function(t) return t.data.base end, radius = 5, stay = 10},
     fetch = {section = "my_charge", take = "done"},
     on_done = function(task, obj)
       task:spawn_object("my_charge_planted", "actor")   -- заряд на земле, cleanup "end"
       task:start_timer("boom", 60)
     end}}},
  {id = "leave", objectives = {{id = "leave", reach = {target = function(t) return t.data.base end, radius = 100,
     away = true}}}}
},
timers = {boom = function(task) if task:stage() == "leave" then task:fail("caught") end end},
```

**Разведка.** Посетить N смартов, не поднимая тревогу: по цели `reach` на каждый (или одна цель `done` со счётчиком посещённых), `fail_if = {alarm = {relation = "enemy"}}` у этапа разведки, сдача — лидеру.

**Спасение пленного.** НПС на вражеской базе (`spawn_squad` своей группировки на смарте врага, `cleanup = "fail"`), этап «найти» — `reach = {target = <отряд>, radius = 5}`, `on_leave` — `task:follow(id)`; этап «домой» — `reach = {target = <своя база>, who = <отряд>}`; `fail_if = {dead = <отряд>}`.

**Перебежчик.** То же, что пленный, но НПС — существующий (`task:track(id)`, `task:follow(id, {keep = true})` — остаётся напарником), сдача — `turn_in = "giver"`.

**После выброса.** `auto_give = {event = "surge_on_end", when = function(task, kind, skipped) return kind == "surge" end}`; цели — `fetch` артефактов (`count`) и/или `kill` мутантов ближайшего логова (`utils.level_lairs(level_id)`, отряды на нём).

**Переговорщик.** Посылка лидеру нейтральной группировки → отношения.

```lua
givers = {role = "leader", faction = "actor"},
turn_in = {role = "leader", relation = "neutral"},  -- сдача - лидеру нейтралов (метка «вернитесь» - на его отряде)
on_give = function(task) task:give_quest_item("my_parcel", 1) end,
objectives = {{id = "parcel", fetch = {section = "my_parcel"}}},   -- при сдаче посылка уходит лидеру
-- npc - лидер, которому сдали: отношения его группировки с группировкой игрока +300.
-- Функцией может быть только поле награды целиком (relation), не значение внутри его таблицы
reward = {relation = function(task, npc)
  return npc and {faction = character_community(npc), with = "actor", delta = 300} or nil
end},
```

**Цепочка кампании.** `next` + `requires.tasks` (раздел «Как сделать цепочку заданий»).

**Снабжение.** `give_quest_item` ящиков, цель «отряды снабжены» — счётчик по `task:take_items(..., commander)` у каждого отряда (или `reach` + `fetch` с `take = "done"` на каждый отряд), `sim_offline_control.add_power_bonus` в `on_done`.

## Подписки на события и addon_reload

Своя подписка модуля аддона (`RegisterScriptCallback` в `on_game_start`) снимается при `addon_reload` сама: база находит её по модулю, где объявлен обработчик. Поле `events` задания — подписка на всё время регистрации задания, обработчик зовётся, только пока задание активно. Если подписка нужна только во время задания, `events` удобнее: ничего не нужно снимать вручную.

Другие хелперы второго этапа в `utils`: `level_smarts(level_id, pred)` / `level_resources(level_id)` / `level_lairs(level_id)` → `ids, полный` (как `level_bases`), `nearest_level_smart(level_id, pred)` → ближайший к игроку смарт уровня по условию и расстояние, `actor_near_smart(id, м)` (игрок рядом со смартом; 100 м по умолчанию), `faction_stat(группировка, ключ)` → `значение, известно` (`resource_count`, `base_count`, `total_power`… из `sim_factions.faction_information`), `squad_removed_by_packing()` — в обработчике `squad_on_remove`: отряд упакован в мета-гарнизон смарта, а не погиб; `hire_smart_trader(smart_id, {role = "mechanic", pay = false})` → `true` или `false, причина` и `smart_trader_cost(роль)` — найм торговца (механика) на смарт, как в диалоге отрядов. В `addons.tasks`: `nearest_n(ids, n)` — `n` ближайших, `actor_weapon()` → секция оружия игрока и его патроны (и награда `ammo_for = "actor_weapon", ammo_for_packs = N`), `change_relation(группировка, with, delta)` (и награда `relation = {faction, with, delta}`). Метка `yellow_location` — жёлтая, как `red_location`.

## Что будет при ошибке в функции или удалении аддона?

- Ошибка Lua в любой функции `def` — строка `! [addon:<id>] task '<id>' <что> failed:` со стеком в логе и безопасное значение: правила НПС, условия и `done` — `false`, `fetch.accept` — `false` (предмет не засчитан), `on_accept` — `false` (задание не выдаётся), тексты — текст по умолчанию, цели — без метки, колбэки — ничего. Задание продолжается.
- `addon_reload <id>` снимает регистрацию, но не задание: после `on_load` аддон регистрирует его снова, и активное задание идёт дальше с прежними этапами и данными.
- Аддон удалили, а в сейве его задание активно: задание без регистрации и без секции `task_manager.ltx` не создаётся, его строка в ПДА проваливается, в логе — предупреждение `task [...] has no registration and no section`. Вылета нет; вернули аддон — история задания на месте.

## Ограничения

- Задания предлагаются в диалогах работ: штатных `dm_sim_ordered_task_*` / `dm_ordered_task_*` и общих `gw_task_*_dialog` (у НПС без штатных). Список общего диалога считается при каждом показе тем разговора с НПС, у которого штатных диалогов нет или они ещё не встречались в этой сессии: правила `givers` и `available` должны быть дешёвыми.
- У одного id задания — одна активная выдача. Несколько одновременных заданий одного типа — слоты `addons.register_task_slots(id, n, def)` (раздел «Как выдать одно задание несколько раз одновременно: слоты»): число слотов задаётся заранее (до 32), в ПДА и логе видны имена слотов `<id>_1..N`. Тот же приём вручную — несколько `register_task` одного описания и правило «первый свободный слот» в `available` — в `gwd_quests_parts`.
- Сим-НПС предлагает базовые работы случайно (30% — ничего, одна работа на визит); задания аддонов от этой случайности не зависят и предлагаются все, какие подходят.
- Смену состояния задания другой аддон видит по событию шины `gw_task_state` (раздел «Как узнать, что задание сменило состояние»), текущее состояние — `addons.tasks.status` / `list` / `info`.
- Отдельного диалога «отдать предмет НПС» посреди задания нет: сдача предмета — через сдачу задания (`fetch`, `take = "turn_in"`), близость (`reach` + `fetch` с `take = "done"`) или свой диалог аддона.
- Точка `reach.point` без объекта меток не даёт (метка ПДА ставится только на объект): для метки берите смарт или объект.
- Таймер движка в ПДА (`give_task` со временем) не используется: срок считает реестр, чтобы выполненное задание не проваливалось.
- `alun_utils.create_squad(секция, смарт)` ставит новому отряду `scripted_target` **без метки удержания** `__gw_keep_target`, и с плагином `gw_eoc` цель живёт только до первого апдейта отряда: `squad_control` её стирает, отряд уходит в обычную симуляцию. Так ведут себя базовые вызовы — покупные отряды (`dialogs_buy_squads`), охотники (`gm_actor_hunter`), последствия смерти лидера (`gm_faction_leaders_events_after_dead`), отряды обороны смарта (`sim_smart`, `sim_squad`). Метку в сам `create_squad` не ставим намеренно: отряд с удерживаемой целью не упаковывается в гарнизон и выпадает из офлайн-боя (раздел «Цели-слоты, закрепление отрядов…»), а это поменяло бы поведение всех этих отрядов. Аддону, которому отряд нужен на месте, — `task:spawn_squad` / `task:send_squad` (база ставит метку сама) или `utils.send_squad_to_smart` / `utils.send_squad_to_actor` сразу после `create_squad`.
