---
title: "Как сделать: Lua-механика"
description: "Короткие ответы про Lua-часть аддона: точка входа, хуки на функции базы, условия и эффекты логики, бинды, биндеры, задания. События, таймеры, сейв и отладка — \"Как сделать:…"
sidebar:
  label: "Lua-механика"
  order: 86
importedUpdated: 2026-11-20
---

Короткие ответы про Lua-часть аддона: точка входа, хуки на функции базы, условия и эффекты логики, бинды, биндеры, задания. События, таймеры, сейв и отладка — "[Как сделать: события, таймеры, сейв и отладка](../lua_events/)". Сквозной рабочий образец — аддон [`gwd_quests`](https://github.com/Global-War-Addons/gwd_quests) (`addons_gwd\gwd_quests`): пример квестов в аддонах.

## Как сделать минимальный Lua-аддон?

Нужны `addon.ltx` с `api_min` и секцией `[lua]` и модуль точки входа с функцией `on_load(ctx)`. Модуль называйте `<id аддона>_...`: скрипт с именем скрипта базы заменил бы его целиком.

```
D:\work\my_addons\my_mech\
  addon.ltx
  gamedata\scripts\my_mech_main.script
```

```ini
; addon.ltx
[addon]
id      = my_mech
version = 0.1.0
type    = script       ; геймплей на Lua
api_min = 0.1.0        ; у аддона есть код - нужна минимальная версия Addons API
[lua]
entry   = my_mech_main ; gamedata\scripts\my_mech_main.script
```

```lua
-- gamedata\scripts\my_mech_main.script
-- on_load: в каждом новом Lua-состоянии (главное меню, старт или загрузка
-- партии), до меню, настроек и ПДА
function on_load(ctx)
  -- видно в логе при запуске с -logs
  utils.debug("[addon:%s] on_load %s", ctx.id, ctx.version)
end

-- on_game_start: при старте или загрузке партии - мир уже создаётся,
-- здесь подписки на события игры
function on_game_start()
  RegisterScriptCallback("actor_on_first_update", function()
    utils.debug("[addon:my_mech] the actor is on the level")
  end)
end
```

- Запуск в разработке: `xrEngine.exe -addon_dir "D:\work\my_addons"`; проверка — консоль `addon_list`, аддон `active`, `lua=my_mech_main`.
- `api_min` нужен только аддонам с кодом; аддону с одними текстурами и DLTX его не ставят.

Подробнее: [Точка входа: \[lua\] entry](../../lua/#точка-входа-lua-entry), [Рецепт 3](../../recipes/#рецепт-3-lua-механика-с-опцией-и-сохранением).

## Что делать в on_load, а что в on_game_start?

| | `on_load(ctx)` | `on_game_start()` |
|---|---|---|
| когда | каждое Lua-состояние, и в главном меню | только старт или загрузка партии |
| мир | нет: `alife()` — `nil`, актора нет | создаётся; актор появится к `actor_on_first_update` |
| что делать | регистрации: кнопки, вкладки, опции, хуки, условия, эффекты, бинды | подписки на события игры |

- Обе функции вызываются защищённо: ошибка не закрывает игру, аддон помечается `failed`; при ошибке в `on_load` всё, что он успел зарегистрировать, снимается.
- Регистрации живут до конца Lua-состояния; снимать их не нужно — в новом состоянии `on_load` вызывается снова.

Подробнее: [Функции модуля точки входа](../../lua/#функции-модуля-точки-входа), порядок шагов от `on_load` до `on_game_start` — "[Как игра собирает аддоны](../../pipeline/#lua-состояние-с-аддонами)" (и "[Старт партии и сейвы](../../pipeline/#старт-партии-и-сейвы)").

## Как изменить функцию базы, не копируя её скрипт?

Хук. `addons.hook_before` — код до вызова, `addons.hook_after` — после (можно заменить результат), `addons.hook` — вокруг: сами решаете, звать ли исходную функцию через `next`. Цель — строка `"модуль.функция"` или `"модуль.Класс.метод"`.

```lua
function on_load(ctx)
  -- before: fn(...) получает аргументы вызова; результат fn отбрасывается
  addons.hook_before("xr_effects.give_actor", function(actor, npc, params)
    utils.debug("[addon:my_mech] give_actor: %s", params and params[1])
  end)

  -- after: fn(result, ...); вернули не nil - это значение заменяет
  -- первый результат
  addons.hook_after("xr_conditions.is_day", function(result, actor, npc)
    return nil                                   -- nil - результат как был
  end)

  -- around: fn(next, ...); next(...) зовёт следующее звено
  -- (в конце - исходную функцию)
  addons.hook("xr_conditions.is_day", function(next, actor, npc)
    if level.rain_factor() > 0.5 then
      -- в ливень "дня" для логики нет; исходная функция не зовётся
      return false
    end
    return next(actor, npc)
  end)
end
```

- Хуки нескольких аддонов на одну функцию работают вместе; порядок — `opts.order` (меньше — снаружи).
- Не перехватываются ссылки, сохранённые до хука: `local f = module.func` и функции, уже переданные в `RegisterScriptCallback`.
- Скрипт базы целиком в аддон не копируйте: копию надо сливать с другими аддонами и переносить на каждую версию игры.

Подробнее: [Хуки](../../lua_api/#хуки); образец — `GlobalWar\addons\tests\test_hooks`.

## Как заменить функцию базы целиком?

`addons.hook(target, fn, { replace = true })`: хук встаёт на место исходной функции и получает её как `next` — можно звать, можно нет. Из нескольких `replace` на одну цель действует один (с большим `order`), в логе — конфликт с именами владельцев. Поэтому чаще хватает обычного `around` без `replace`.

```lua
-- my_lib.calc_price - функция модуля другого аддона или базы (пример)
addons.hook("my_lib.calc_price", function(next, item, base)
  -- своя формула; исходную не зовём
  return math.floor(base * 1.5)
end, { replace = true })
```

Подробнее: [Хуки: opts](../../lua_api/#хуки).

## Что будет, если мой хук упадёт?

Хук аддона вызывается защищённо: ошибка пишется в лог `! [addon:<id>] <вид> hook on '<цель>' (...) failed:` со стеком, функция работает дальше — `before` как без хука, `after` с прежним результатом, `around` / `replace` зовут следующее звено с исходными аргументами (или возвращают то, что уже вернул `next`). Ошибка изнутри `next` (в самой базе) — не ошибка хука, она идёт дальше как обычно.

```lua
addons.hook("xr_effects.give_actor", function(next, actor, npc, params)
  -- только если правда нужно поймать ошибку базы
  local ok, res = pcall(next, actor, npc, params)
  if not ok then
    utils.warn("[addon:my_mech] give_actor failed")
    -- перебросить: текст и стек не меняются
    error(res, 0)
  end
  return res
end)
```

- Правило проекта для скриптов мода — без `pcall`; защиту колбэков аддонов делает движок. Пример выше — только если ошибку базы нужно обработать.
- Первые 3 ошибки одного хука пишутся полностью, дальше — счётчик (10-я, 100-я...). Аддон не помечается и не снимается.

Подробнее: [Защищённые вызовы колбэков](../../lua/#защищённые-вызовы-колбэков).

## Как добавить своё условие или эффект для логики?

`addons.register_condition` / `addons.register_effect` в `on_load`: функция попадает в `xr_conditions` / `xr_effects`, и её можно писать в кондлистах любых конфигов — логике НПС, заданиях, диалогах.

```lua
function on_load(ctx)
  -- {=my_mech_is_rainy} / {!my_mech_is_rainy}; fn(actor, npc, params) -> bool
  addons.register_condition("my_mech_is_rainy", function(actor, npc, params)
    return level.rain_factor() > 0.1
  end)
  -- %=my_mech_pay(500)%; params - массив аргументов из скобок
  -- (числа приходят числами, остальное - строками)
  addons.register_effect("my_mech_pay", function(actor, npc, params)
    db.actor:give_money(tonumber(params and params[1]) or 0)
  end)
end
```

```ini
; кондлист в секции задания (DLTX-патч misc\task_manager.ltx):
; {условие} %эффект%
on_complete = {=my_mech_is_rainy} %=my_mech_pay(500)%
```

- Имена начинайте с `<id аддона>_`. Имя базы регистрацией не заменить — для этого хук `addons.hook("xr_conditions.<имя>", fn)`.
- Ошибка в условии — условие `false`, в эффекте — эффект не сработал; строка в логе, игра идёт. Условие проверяется часто — держите его дешёвым.
- Своя схема логики (секции `my_mech_guard@...`) — `addons.register_scheme(name, module, stype)`.

Подробнее: [Условия, эффекты, схемы, бинды, классы](../../lua_api/#условия-эффекты-схемы-бинды-классы).

## Как повесить действие на клавишу?

`addons.register_keybind(name, key, fn)`. `key` — клавиша `"DIK_F7"` (игрок может поменять её в `axr_options.ltx`) или действие движка `"kCUSTOM12"`...`"kCUSTOM15"` — тогда строка появится в «Настройки» → «Управление», группа «Аддоны».

```lua
function on_load(ctx)
  -- fn(state): 1 - нажата, 0 - отпущена, 2 - удерживается
  addons.register_keybind("my_mech_scan", "kCUSTOM12", function(state)
    if state == 1 then
      utils.debug("[addon:my_mech] scan")
    end
  end, { label = "st_my_mech_kb_scan" }) -- id строки подписи в «Управлении»
end
```

- Бинды работают в игре, не в главном меню. `kCUSTOM11` занят быстрым ножом базы.
- Совпадение клавиши с чужим биндом — только предупреждение: сработают оба.

Подробнее: [Условия, эффекты, схемы, бинды, классы](../../lua_api/#условия-эффекты-схемы-бинды-классы); образец — `GlobalWar\addons\tests\test_ui_paging`.

## Можно ли добавить свою консольную команду?

Да: `addons.register_command(name, fn, help, opts)` в `on_load`. Команда появляется в консоли (с дополнением по `Tab` и подсказкой `help`), `fn(args)` получает строку после имени (`""` — без аргументов). Возвращает `true` или `false, причина`.

```lua
-- gamedata\scripts\my_mech_main.script (модуль точки входа)
function on_load(ctx)
  -- my_mech_count stalker: в консоли набрать имя команды и аргумент
  local ok, why = addons.register_command("my_mech_count", function(args)
    -- args - всё, что игрок набрал после имени команды: "stalker"
    -- ("" - команду набрали без аргументов)
    if not db.actor then
      -- консоль работает и в главном меню, где партии (и отрядов) нет
      utils.debug("[addon:my_mech] my_mech_count: no game")
      return
    end
    local faction = args ~= "" and args or "actor"
    -- id отрядов группировки с бойцами ("actor" - группировка игрока)
    local ids = addons.squads.list(faction)
    -- в логе (с -logs): [addon:my_mech] squads of stalker: 12
    utils.debug("[addon:my_mech] squads of %s: %d", faction, #ids)
  end, "st_my_mech_cmd_count_help") -- подсказка консоли: id строки или текст
  if not ok then
    -- why: "bad name", "exists" (команда движка или плагина), "owner",
    -- "limit", "no console", "not supported" (старый движок)
    utils.warn("[addon:my_mech] my_mech_heal is not registered: %s", why)
  end
end
```

- Имя — `a-z 0-9 _`, 2–63 символа, начинайте с `<id аддона>_`. Команду движка или плагина заменить нельзя.
- `addon_reload <id>` снимает команды аддона, новый `on_load` регистрирует их снова.
- Ошибка Lua в `fn` — строка `! [addon:<id>] console command '<имя>' failed:` со стеком; игра идёт дальше.
- Свои консольные переменные (значения в `appdata\plugins.ltx`) может объявить только нативный плагин аддона.
- Для отладки свою функцию можно вызвать из консоли и без регистрации: `run_string my_mech_main.debug_dump()` — только в сборках без `MASTER_GOLD`, см. "[Как выполнить Lua из консоли?](../console/#как-выполнить-lua-из-консоли)".

Подробнее: [Консольные команды аддона](../../lua_api/#консольные-команды-аддона), [Plugin API: свои переменные плагина](../../../plugins/api/console/#свои-переменные-плагина).

## Как повесить свой биндер на свой предмет или объект?

Биндер — Lua-класс от `object_binder`, его ставит ключ `script_binding = <модуль>.<функция>` в секции объекта. Для своей секции пишите ключ в её конфиге (DLTX-патч).

```ini
; секция своего предмета - там, где аддон её объявил
; (например, в DLTX-патче configs\mod_system_my_mech.ltx)
[my_mech_beacon]
; ... остальные ключи предмета
; модуль.функция: движок зовёт её для каждого объекта этой секции
script_binding = my_mech_binder.init
```

```lua
-- gamedata\scripts\my_mech_binder.script
-- движок зовёт при создании клиентского объекта
function init(obj)
  obj:bind_object(my_mech_beacon_binder(obj))
end

class "my_mech_beacon_binder"(object_binder)

function my_mech_beacon_binder:__init(obj)
  super(obj)
end

-- часто, пока объект онлайн: только лёгкий код
function my_mech_beacon_binder:update(delta)
  object_binder.update(self, delta)
end
```

- `script_binding` у секции базы заменяет её биндер (`bind_physic_object.init` и др.) — базовая логика объекта пропадёт.
- `addon_reload` биндеры уже созданных объектов не обновляет: новый код — после загрузки сейва.
- Свой класс объекта (`clsid`) — `addons.register_class` в `on_register_classes(ctx)`.

Подробнее: [Функции модуля точки входа](../../lua/#функции-модуля-точки-входа), [Патчи DLTX](../../patches/#dltx-патчи-ltx).

## Как сделать задание (квест)?

Опишите задание Lua-таблицей и зарегистрируйте его в `on_load`: `addons.register_task(id, def)`. Секция в `misc\task_manager.ltx`, свои условия кондлистов, функтор задания и `save_state` для него не нужны. Предложение в штатном диалоге «Есть работа?», отказ, отмена, этапы и цели, метки, срок, сдача, награда и сейв — всё это делает API заданий.

```lua
-- gamedata\scripts\my_mech_main.script - точка входа ([lua] entry = my_mech_main)
function on_load(ctx)
  -- имя задания - с id аддона: это id задания в ПДА и ключ его состояния в сейве
  addons.register_task("my_mech_hunt", {
    -- id строк из text\<язык>\ аддона, не текст
    title = "st_my_mech_task_name",
    descr = "st_my_mech_task_descr",
    -- предлагает любой торговец группировки игрока; сдать и отменить -
    -- у любого из них (turn_in и cancel по умолчанию - те же НПС)
    givers = {role = "trader", faction = "actor"},
    -- цель с прогрессом: под описанием в ПДА - «Бандиты: 1/5»
    objectives = {{id = "kill", text = "st_my_mech_obj_kill", count = 5}},
    -- событие шины: обработчик зовётся, только пока задание выдано
    events = {
      squad_on_npc_death = function(task, squad, se_npc, killer)
        -- убил игрок (id актора - 0) бойца отряда бандитов - +1
        if killer and killer.id == 0 and squad and squad.player_id == "bandit" then
          -- дошло до count - задание «готово к сдаче», метка «вернитесь»
          -- на торговце (это API делает само)
          task:add_progress("kill", 1)
        end
      end
    },
    time_limit = 24 * 60 * 60,                      -- игровые сутки, потом провал
    reward = {money = 10000, items = {medkit = 3}}  -- при сдаче
  })
end
```

- Свои данные выдачи — в `task.data` (сохраняются сами); время — `task:mark_time` / `task:since`.
- Заголовок и описание могут быть функциями `function(task) ... end`: API зовёт их раз в 0.5–1 с, так в тексте можно показать прогресс («убито 1 из 3») и живую цель. Метка на карте — `target` цели (`id` объекта, например отряда; story id; имя смарта или функция).
- В списке «Текущие задания» ПДА движок показывает только заголовок, описание — во всплывающей подсказке при наведении: прогресс удобно держать в заголовке.
- Задание поверх своей секции `task_manager.ltx` и свои функторы `title_functor` / `status_functor` — `addons.register_task_functor` / `register_task_status_functor`, класть функции в `task_functor` вручную не нужно.
- Полный рабочий пример — цель-отряд с меткой на карте, поиск следующей цели, счёт убийств, сдача любому торговцу, награда, опция: квест «Охота» аддона [`gwd_quests`](https://github.com/Global-War-Addons/gwd_quests) (`addons_gwd\gwd_quests`, `gwd_quests_hunt.script`).

Подробнее: "[Как сделать: задания (квесты)](../quests/)", [Рецепт 3](../../recipes/#рецепт-3-lua-механика-с-опцией-и-сохранением).

## Как проверить, что другой аддон загружен?

`addons.is_loaded("my_lib")` — `true`, если `on_load` аддона `my_lib` уже прошёл в этом Lua-состоянии. Чтобы к вашему `on_load` он успел пройти, `my_lib` должен стоять в порядке раньше: обязательный — `depends = my_lib`, необязательный — `load_after = my_lib` плюс проверка `is_loaded`.

Подробнее: "[Можно ли сделать необязательную зависимость?](../dependencies/#можно-ли-сделать-необязательную-зависимость)", [Lua-части аддонов](../../lua_api/#lua-части-аддонов).

## Как разбить код на несколько файлов?

Каждый файл в корне `scripts\` — модуль: `scripts\my_mech_util.script` доступен отовсюду как `my_mech_util.func()`. Файлы в подпапках подключают через `require`, они возвращают таблицу.

```lua
-- gamedata\scripts\my_mech\helper.script: выполняется в глобалах,
-- поэтому всё local и return таблицы
local M = {}
function M.sum(a, b) return a + b end
return M
```

```lua
-- в любом модуле аддона
local helper = require("my_mech.helper")       -- точки - разделители папок
```

- Модули из подпапок не получают `on_game_start` и не перезагружаются `addon_reload`.

Подробнее: [require: модули из подпапок](../../lua/#require-модули-из-подпапок).
