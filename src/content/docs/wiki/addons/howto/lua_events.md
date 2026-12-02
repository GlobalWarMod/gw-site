---
title: "Как сделать: события, таймеры, сейв и отладка"
description: "Короткие ответы про подписки на события игры, таймеры, данные аддона в сейве, производительность и отладку Lua. Точка входа, хуки, условия, бинды и задания — \"Как сделать:…"
sidebar:
  label: "События, таймеры, сейв и отладка"
  order: 88
importedUpdated: 2026-11-20
---

Короткие ответы про подписки на события игры, таймеры, данные аддона в сейве, производительность и отладку Lua. Точка входа, хуки, условия, бинды и задания — "[Как сделать: Lua-механика](../lua_gameplay/)".

## Как отреагировать на событие игры?

`RegisterScriptCallback(<событие>, fn)` в `on_game_start` своего модуля — так же, как в скриптах базы. Подписка встаёт рядом с подписками базы, скрипт базы не меняется.

```lua
-- gamedata\scripts\my_mech_main.script
local function on_death(victim, who)             -- who может быть nil
  if who and who:id() == db.actor:id() then
    utils.debug("[addon:my_mech] the actor killed %s", victim:section())
  end
end

function on_game_start()
  -- смерть сталкера
  RegisterScriptCallback("npc_on_death_callback", on_death)
  -- смерть мутанта, те же аргументы
  RegisterScriptCallback("monster_on_death_callback", on_death)
end
```

- Подписки живут до конца Lua-состояния (новая игра, загрузка) и снимаются сами; повторная подписка той же функции вторую не создаёт.
- Ошибка в обработчике не мешает игре и другим подписчикам: строка `! Script callback [<событие>] failed: ...` в логе.
- Имена и аргументы событий — колонка «Схема» в списке событий.
- События для заданий — атака на смарт, смерть лидера фракции, начало и конец выброса, сделка с торговцем, служебный отряд (торговец) на смарте: "[События для квестов](../../lua_api/#события-для-квестов-атака-на-смарт-смерть-лидера-выброс-сделка)".

Подробнее: [События](../../lua/#события), [Список событий](../../../plugins/api/events_list/).

## Как подписаться один раз или только на конкретного НПС?

`event_bus.subscribe(name, fn, options)`: `once = true` — снять после первого вызова, `object = npc` — только рассылки, где первый аргумент — этот объект, `priority = N` — порядок вызова (см. ниже). Возвращает id подписки для `event_bus.unsubscribe(id)`.

`priority = N` — число, дробное округляется вниз до целого. Среди **Lua-подписчиков** события больше — раньше, равные — в порядке подписки, по умолчанию `0`. Плагины всё равно вызываются после всех Lua-подписчиков. Повторная подписка той же функции с другим `priority` переносит её на новое место (а повторный `RegisterScriptCallback` — только с числом — сбрасывает приоритет в `0`).

```lua
-- событие с результатом: побеждает последний записавший. Наш обработчик
-- должен увидеть итог остальных Lua-подписчиков, поэтому приоритет низкий
event_bus.subscribe("actor_on_before_hit", function(hit, bone, flags)
  if flags.ret_value == false then
    utils.debug("[addon:my_mech] hit cancelled by another script")
  end
end, { priority = -100 })
```

```lua
-- первый хит по этому НПС; подписка снимется сама и после хита,
-- и если НПС уйдёт в офлайн
local function watch_first_hit(npc)
  -- nil - объект уже не онлайн, подписки нет
  return event_bus.subscribe("npc_on_hit_callback",
    function(victim, amount, dir, who)
      utils.debug("[addon:my_mech] first hit of %s", victim:name())
    end,
    { object = npc, once = true })
end
```

Подробнее: [Lua API: таблица event_bus](../../../plugins/api/events/#lua-api-таблица-event_bus).

## Как объявить и отправить своё событие?

Объявите событие со схемой аргументов (`event_bus.declare`), отправляйте `SendScriptCallback`. Другие аддоны и плагины подписываются на него как на любое событие.

```lua
function on_game_start()
  -- "Ns": число и строка. Без объявления подписка пишет в лог
  -- "subscription of undeclared event"
  event_bus.declare("my_mech_on_scan", "Ns")
end

local function do_scan()
  -- дорогие аргументы собираем, только если событие кто-то слушает
  if event_bus.has_subscribers("my_mech_on_scan") then
    SendScriptCallback("my_mech_on_scan", 42, "zone_a")
  end
end
```

- Имя события начинайте с `<id аддона>_`. Коды схемы: `N` число, `I` целое, `s` строка, `b` boolean, `o` объект, `t` таблица, `?` после кода — может быть `nil`.

Подробнее: [Схема в Lua: event_bus.declare](../../../plugins/api/events/#схема-в-lua-event_busdeclare-и-event_busschema).

## Как выполнить код через N секунд?

`CreateTimeEvent(ev_id, act_id, секунды, fn, ...)` — по реальному времени уровня, в сейв не попадает. Функция вернула `true` — событие снимается; иначе она вызывается снова каждый кадр.

```lua
-- через 5 секунд одно сообщение в лог; лишние аргументы передаются в функцию
CreateTimeEvent("my_mech", "hello", 5, function(name)
  utils.debug("[addon:my_mech] hello, %s", name)
  return true                                    -- true - больше не вызывать
end, "stalker")
```

- Повтор с тем же `ev_id` / `act_id`, пока событие живо, игнорируется; снять — `RemoveTimeEvent("my_mech", "hello")`.
- Ошибка в функции снимает это событие, остальные идут дальше; в логе `! [addon:<id>] time event [...] ... failed:`.

Подробнее: [Ошибки](../../lua/#ошибки) (таймеры `CreateTimeEvent`), [Сравнение с CreateTimeEvent](../../../plugins/api/timers/#сравнение-с-createtimeevent).

## Как сделать таймер, который переживёт сохранение?

`timer_bus.start(key, event, секунды, period, flags)` с флагом `timer_bus.PERSISTENT`: идёт по игровому времени, хранится в сейве и по истечении шлёт событие. Ставьте его, когда игра уже идёт (`actor_on_first_update`): в `on_game_start` он вернёт `false`.

```lua
-- "<владелец>/<имя>": владелец - id аддона
local TIMER_KEY = "my_mech/visitor"
local TIMER_EVENT = "my_mech_on_timer"

-- name - "visitor", key - весь ключ
local function on_timer(name, key)
  if key == TIMER_KEY then
    utils.debug("[addon:my_mech] two game hours passed")
  end
end

local function on_first_update()
  -- нет таймера: не вернулся из сейва - ставим
  if timer_bus.remaining(TIMER_KEY) == nil then
    -- period nil - разовый
    timer_bus.start(TIMER_KEY, TIMER_EVENT, 7200, nil, timer_bus.PERSISTENT)
  end
end

function on_game_start()
  -- аргументы события таймера: name, key
  event_bus.declare(TIMER_EVENT, "ss")
  RegisterScriptCallback(TIMER_EVENT, on_timer)
  RegisterScriptCallback("actor_on_first_update", on_first_update)
end
```

- Время уровня вместо игрового — флаг `timer_bus.REAL_TIME`. Список таймеров — консоль `timer_list`.
- Остановить таймер — `timer_bus.stop(key)` (`true`, если он был); все таймеры аддона — `timer_bus.list("my_mech/")`.

Проще — фасад `addons.timer`: ключ `"<id аддона>/<имя>"`, событие, его объявление и подписку база делает сама, а `addon_reload` снимает обработчики и непостоянные таймеры аддона. Тот же таймер, что выше:

```lua
-- обработчик ставим в on_load: постоянный таймер из сейва может
-- сработать раньше, чем придёт on_game_start
function on_load(ctx)
  -- name - "visitor" (имя без префикса аддона)
  addons.timer.on("visitor", function(name)
    -- в логе (с -logs): [addon:my_mech] two game hours passed
    utils.debug("[addon:my_mech] two game hours passed")
  end)
  RegisterScriptCallback("actor_on_first_update", function()
    -- таймер вернулся из сейва - не ставим заново
    if addons.timer.remaining("visitor") == nil then
      -- 7200 игровых секунд, persistent - пишется в сейв
      addons.timer.start("visitor", 7200, {persistent = true})
    end
  end)
end
```

Подробнее: [Lua API: таблица timer_bus](../../../plugins/api/timers/#lua-api-таблица-timer_bus), [Таймеры аддона: addons.timer](../../lua_api/#таймеры-аддона-addonstimer).

## Как сохранить данные аддона в сейв?

События `save_state(m_data)` и `load_state(m_data)`: `m_data` — общая таблица всех скриптов, свой ключ в ней — id аддона. Время (`CTime`) — userdata движка: в сейв его пишут через `utils.CTime_to_table` и читают `utils.CTime_from_table`.

```lua
local state = { kills = 0, started_at = nil }    -- started_at - CTime или nil

function on_game_start()
  RegisterScriptCallback("save_state", function(m_data)
    -- ключ = id аддона: не затереть чужие данные
    m_data.my_mech = {
      kills = state.kills,
      started_at = state.started_at
        and utils.CTime_to_table(state.started_at) or nil
    }
  end)
  RegisterScriptCallback("load_state", function(m_data)
    local d = m_data.my_mech or {}               -- сейв без аддона - данных нет
    state.kills = d.kills or 0
    state.started_at = d.started_at
      and utils.CTime_from_table(d.started_at) or nil
  end)
end
```

- Пишите только числа, строки, boolean и таблицы из них: значение, которое сейв записать не может, отбрасывается с ошибкой в логе (`m_data[<ключ>] cannot be saved`).
- Выключили аддон — его ключ остаётся в сейве, читать его некому; сейв грузится.

Формат данных будет меняться между версиями аддона — берите `addons.state(id, opts)`: база хранит блок аддона с версией формата, зовёт `migrate` для старого сейва и не теряет данные при ошибке миграции.

```lua
local st -- объект сохранения аддона, один на Lua-состояние

function on_load(ctx)
  st = addons.state(ctx.id, {
    version = 1,                                 -- версия ФОРМАТА данных, не аддона
    default = {kills = 0},                       -- новая игра или сейв без блока аддона
  })
end

local function on_death(victim, who)
  if who and who:id() == db.actor:id() then
    -- data() брать каждый раз: после загрузки сейва это другая таблица
    local data = st:data()
    data.kills = data.kills + 1
    -- в логе (с -logs): [addon:my_mech] kills: 3
    utils.debug("[addon:my_mech] kills: %d", data.kills)
  end
end

function on_game_start()
  RegisterScriptCallback("npc_on_death_callback", on_death)
end
```

Подробнее: [Что аддон оставляет в сейве](../../saves/#что-аддон-оставляет-в-сейве), [Сохранение аддона в сейве](../../lua_api/#сохранение-аддона-в-сейве).

## Как хранить данные по id объектов?

Таблица `[id] = данные` в своём ключе сейва плюс подписка на `on_save_objects_skipped`: если при загрузке пропущены объекты выключенного аддона, их id освобождаются и могут достаться новым объектам — такие записи надо удалить.

```lua
local marks = {}                                 -- [id объекта] = данные

function on_game_start()
  RegisterScriptCallback("on_save_objects_skipped", function(skipped)
    -- skipped = { [id] = секция }; таблицу не менять
    for id in pairs(skipped) do
      marks[id] = nil
    end
  end)
  RegisterScriptCallback("save_state", function(m_data)
    m_data.my_mech_marks = marks
  end)
  RegisterScriptCallback("load_state", function(m_data)
    marks = m_data.my_mech_marks or {}
  end)
end
```

Подробнее: [Свои данные аддона по id объектов](../../saves/#свои-данные-аддона-по-id-объектов).

## Как не просадить FPS?

- Не делайте тяжёлую работу каждый кадр. `level_on_frame` и `actor_on_frame` идут каждый кадр, `actor_on_update` — около 5 раз в секунду (биндер актора троттлится, ~180 мс), но и его обработчик вызывается постоянно — давайте троттлинг: `RegisterScriptCallback("actor_on_update", fn, 500)` (не чаще раза в 500 мс). Каждый кадр нужен только тому, что следует за камерой, — `actor_on_frame` ("[Каждый кадр: actor_on_frame](../../lua_api/#каждый-кадр-actor_on_frame)").
- Для «раз в N секунд» лучше таймер (`timer_bus` с `period`), чем проверка времени в кадровом событии.
- Условия кондлистов и биндеры объектов вызываются часто — только дешёвые проверки, без перебора объектов.
- Хук стоит времени: защищённый `before` / `after` ~30 нс, `around` ~150 нс на вызов. Для функции, которую игра зовёт тысячи раз в кадр, есть `opts.unsafe = true` (без защиты: ошибка хука станет ошибкой функции).
- Дорогие аргументы для лога собирайте, только если лог включён: `if utils.debug_enabled() then ... end`.

Подробнее: [Защищённые вызовы колбэков: цена](../../lua/#защищённые-вызовы-колбэков), [Хуки](../../lua_api/#хуки).

## Как отлаживать Lua-аддон?

Пишите в лог через `utils.debug(...)` (видно при запуске с `-logs`) и `utils.warn(...)`, начиная строку с `[addon:<id>]`. Лог — `GlobalWar\appdata\logs\openxray_<пользователь>.log`; в нём несколько запусков, читайте от последней строки `========== Game started: ...`.

```bat
rem папка с аддонами в разработке + отладочный лог
xrEngine.exe -addon_dir "D:\work\my_addons" -logs
```

| Что проверить | Чем |
|---|---|
| аддон загружен, Lua-часть `loaded` | консоль `addon_list`; в логе `* [addons] Lua entries: N of M loaded` |
| условия, эффекты, бинды приняты | `addons.list_registrations()` (из кода или через `run_string`) — у каждой записи `state` и `reason`; отказ сразу виден предупреждением в логе |
| хуки стоят | `addons.list_hooks("<цель>")` |
| таймеры | консоль `timer_list` |
| события и подписчики | консоль `event_list` |

- Свою функцию можно вызвать из консоли: `run_string my_mech_main.debug_dump()` (только в сборках без `MASTER_GOLD`, см. "[Как выполнить Lua из консоли?](../console/#как-выполнить-lua-из-консоли)").
- Ключ `-addon_debug` — подробные сообщения загрузчика аддонов.

Подробнее: [Где смотреть](../../troubleshooting/#где-смотреть), [Консольные команды](../../troubleshooting/#консольные-команды).

## Как перезагрузить Lua без перезапуска игры?

Консоль `addon_reload <id>` — в меню и в партии, в режиме разработки: аддон из `-addon_dir`, с `trust = local` или игра запущена с `-addon_debug`. Снимаются все регистрации и подписки аддона, модули грузятся из файлов заново, `on_load` и (в партии) `on_game_start` идут снова, данные `save_state` переносятся.

- Конфиги, XML, строки и текстуры не перезагружаются — только перезапуск игры. Новые файлы, добавленные после запуска, не видны.
- Старый код остаётся там, где его держат: биндеры объектов, открытые окна, `local`-копии функций в чужих скриптах — до загрузки сейва.

Подробнее: [Перезагрузка аддона: addon_reload](../../lua/#перезагрузка-аддона-addon_reload).

## Что будет, если в моём коде ошибка?

Игра не падает: движок ловит ошибку, пишет её в лог со стеком и тегом `[addon:<id>]` и идёт дальше.

| Где ошибка | Что происходит |
|---|---|
| `on_load` | аддон `failed` в этом Lua-состоянии, всё, что он успел зарегистрировать, снимается |
| `on_game_start` модуля | аддон `failed`, остальные модули и игра идут дальше |
| хук, условие, эффект, бинд, кнопка, вкладка, колбэк опции | безопасное значение (условие — `false`, хук — вызов без него), аддон работает дальше |
| обработчик события | строка `Script callback [...] failed`, остальные подписчики получают событие |
| функция `CreateTimeEvent` | событие снимается после первой ошибки |
| синтаксис файла | модуль не загружается; ошибка — в логе выше строки `no module` |

- Не защищены: схемы логики (`register_scheme`), поля опций `get_value` / `default` / `precondition`, хуки с `unsafe = true`, `on_game_start` скрипта аддона, который **заменяет** скрипт базы.
- С ключом `-fatal` игра останавливается на ошибке таймера, как раньше.

Подробнее: [Ошибки](../../lua/#ошибки), [Защищённые вызовы колбэков](../../lua/#защищённые-вызовы-колбэков).
