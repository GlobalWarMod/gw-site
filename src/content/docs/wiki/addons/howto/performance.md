---
title: "Как сделать: быстрый аддон"
description: "Что в Lua-аддоне стоит кадров, как реже вызывать тяжёлый код и чем замерить, сколько он стоит. Короткий список правил — \"Как не просадить FPS?\"."
sidebar:
  label: "Производительность аддонов"
  order: 78
importedUpdated: 2026-11-20
---

Что в Lua-аддоне стоит кадров, как реже вызывать тяжёлый код и чем замерить, сколько он стоит. Короткий список правил — "[Как не просадить FPS?](../lua_events/#как-не-просадить-fps)".

## Что в аддоне стоит дороже всего?

Код, который вызывается часто: его цена умножается на число вызовов. Частота событий — по "[Списку событий](../../../plugins/api/events_list/)".

| Где код | Как часто |
|---|---|
| `level_on_frame`, `actor_on_frame` | каждый кадр |
| `actor_on_update`, `actor_on_update_fast`, `actor_on_update_slow` | около 5 раз в секунду: биндер актора троттлится (`npc_perf_binder_near_interval_ms`, 180 мс) |
| `on_key_hold` | каждый кадр, пока клавиша зажата |
| `monster_on_update` | у **каждого** монстра каждые 100–250 мс |
| `npc_on_update` | у **каждого** живого НПС около 0.8 / 1.5 / 3.5 с — по расстоянию до актора |
| условия кондлистов, биндеры объектов | часто, у многих объектов сразу |
| хук на функцию базы | при каждом вызове функции: защищённый `before` / `after` ~30 нс, `around` ~150 нс сверх самого кода |

- Сам вызов подписчика недорог; дорого то, что делает обработчик: перебор объектов, чтение конфигов, сборка строк, новые таблицы на каждом вызове.
- Редкие события (`npc_on_death_callback`, `actor_on_item_take`, таймеры) можно не экономить.

Подробнее: [Защищённые вызовы колбэков: цена](../../lua/#защищённые-вызовы-колбэков).

## Как реже вызывать обработчик кадра?

Третий аргумент `RegisterScriptCallback` — не чаще чем раз в столько миллисекунд (реальное время). Повторная подписка той же функции меняет только интервал.

```lua
-- gamedata\scripts\my_hud_main.script
local function on_update()
  -- полоска на HUD: обновлять 4 раза в секунду глазу достаточно
  update_bar()
end

function on_game_start()
  -- не чаще раза в 250 мс вместо каждого кадра
  RegisterScriptCallback("actor_on_update", on_update, 250)
end
```

- Не считайте время по второму аргументу (дельта кадра): при интервале он показывает только последний кадр. Нужен прошедший интервал — храните `time_global()` прошлого вызова.

Подробнее: [Как отреагировать на событие игры?](../lua_events/#как-отреагировать-на-событие-игры)

## Чем заменить проверку «раз в N секунд»?

Повторяющимся таймером `timer_bus`: движок сам отсчитывает время и отправляет событие, Lua не вызывается каждый кадр. `REAL_TIME` — секунды уровня без паузы, без флага — игровое время.

```lua
-- gamedata\scripts\my_scan_main.script
-- ключ "<владелец>/<имя>" и событие - с префиксом аддона
local TIMER_KEY = "my_scan/tick"
local TIMER_EVENT = "my_scan_on_tick"

local function on_tick(name, key)
  scan_nearby()                    -- тяжёлая проверка раз в 2 с
end

local function on_first_update()
  -- таймер уже идёт (повторный вход на уровень) - не ставим
  if timer_bus.remaining(TIMER_KEY) == nil then
    -- через 2 с, дальше каждые 2 с, по времени уровня
    timer_bus.start(TIMER_KEY, TIMER_EVENT, 2, 2, timer_bus.REAL_TIME)
  end
end

function on_game_start()
  event_bus.declare(TIMER_EVENT, "ss")  -- аргументы: name, key
  RegisterScriptCallback(TIMER_EVENT, on_tick)
  RegisterScriptCallback("actor_on_first_update", on_first_update)
end
```

- Таймер ставится только в игре: в `on_game_start` `timer_bus.start` вернёт `false`, поэтому — в `actor_on_first_update`.
- Список таймеров — консоль `timer_list`.

Подробнее: [Lua API: таблица timer_bus](../../../plugins/api/timers/#lua-api-таблица-timer_bus).

## Как растянуть тяжёлую работу на несколько кадров?

Обрабатывайте за вызов порцию: N объектов, дальше — с того же места на следующем вызове. Работа та же, но без пика в одном кадре.

```lua
local ids = {}       -- id для проверки (заполняется по событиям, ниже)
local cursor = 1     -- с какого id продолжить
local BATCH = 20     -- сколько id за один вызов

local function on_update()
  local n = #ids
  for _ = 1, math.min(BATCH, n) do
    if cursor > n then
      cursor = 1     -- дошли до конца списка - по кругу
    end
    check_object(ids[cursor])
    cursor = cursor + 1
  end
end
```

- Удаляя id из списка, сдвигайте `cursor` или перестраивайте список целиком в редком событии, а не в каждом вызове.

## Как не перебирать все объекты игры?

Не обходите `alife_object(id)` от 1 до 65534 в частом колбэке. Ведите свой список: добавляйте объект, когда он появился, убирайте, когда исчез.

```lua
local online = {}    -- id НПС в онлайне -> true

local function on_spawn(npc, se_npc)
  online[npc:id()] = true
end

local function on_destroy(npc)
  online[npc:id()] = nil
end

function on_game_start()
  RegisterScriptCallback("npc_on_net_spawn", on_spawn)
  RegisterScriptCallback("npc_on_net_destroy", on_destroy)
end
```

- То же для предметов и инвентаря: событие `actor_on_item_take` вместо проверки инвентаря каждый кадр.
- Список файлов (`getFS():file_list_open_ex(...)`) и обход всех секций конфига (`section_for_each`) — один раз в `on_game_start`, результат — в локальную таблицу модуля.

## Как не читать конфиг на каждом вызове?

`ini_file(path)` разбирает файл заново при каждом вызове. Создайте объект один раз или берите общий через `utils.ini_cached(path)`; значения, нужные часто, прочитайте в `on_game_start`.

```lua
-- gamedata\scripts\my_scan_main.script
local radius = 30    -- значение по умолчанию

function on_game_start()
  -- один объект на путь на всю игру: файл разбирается один раз
  local ini = utils.ini_cached("my_scan.ltx")
  -- r_float_ex у объектов ini запоминает прочитанное значение
  radius = ini:r_float_ex("settings", "radius") or radius
end
```

- `utils.ini_cached` — только для файлов, которые игра не пишет во время игры, и без `w_*`: объект общий для всех, кто его взял.
- Lua-состояние создаётся заново при новой игре и загрузке, локальные таблицы модуля вместе с ним — устаревших значений не будет.

## Как не тратить время на отладочный лог?

`utils.debug` пишет строку только с ключом `-logs` (или `-dbgdev`), но аргументы вычисляются всегда. Дорогие аргументы (обход таблиц, `string.format` больших данных) считайте под проверкой.

```lua
if utils.debug_enabled() then
  -- dump_state() строит длинную строку: только когда лог включён
  utils.debug("[addon:my_scan] state %s", dump_state())
end
```

## Как узнать, сколько стоит мой обработчик события?

Ключ запуска `-actor_binder_profile`: раз в 5 секунд в лог идёт таблица с временем каждого подписчика `actor_on_update`, `actor_on_update_fast`, `actor_on_update_slow`, `npc_on_hit_callback`, `npc_on_death_callback`, `squad_on_update`, `smart_terrain_on_update`.

```
[LUA]  actor binder Lua profile (top=<N>) use -actor_binder_profile
[LUA]    callback_hnd/actor_on_update/anon@<файл>:<строка> total=<мс>ms calls=<число> avg=<мкс>mks
```

- `anon@<файл>:<строка>` — где объявлена функция-обработчик: ищите свой файл. `total` и `calls` копятся с начала запуска, сравнивайте `avg`.
- Как часто отправляется любое событие — консоль `event_list`, колонка числа отправок.
- Время **всех** подписчиков шины по аддонам (любые события, Lua и плагины) — консоль `addon_perf 1`, потом `addon_perf_report` (нужна пересборка xrGame от 2026-11-14). Владелец Lua-обработчика — аддон файла, где объявлена функция; `base` — скрипты игры. Подробнее: "[Время аддонов на шине: addon_perf](../../lua_api/#время-аддонов-на-шине-addon_perf)".

```
addon_perf 1               - включить замер (0 - выключить; принимается и "on"). В user.ltx не сохраняется
addon_perf_report          - отчёт: итоги по владельцам и 20 самых медленных строк
addon_perf_report 50       - то же, но 50 самых медленных строк
addon_perf_report reset    - обнулить счётчики (в логе "* [addon_perf] the counters are reset")
```

Без включённого замера отчёт пишет `* [addon_perf] no data: switch the measuring on with addon_perf 1`. Время `draw` ImGui-инструментов попадает в отчёт строкой `imgui:<id>`.

```
* [addon_perf] by owner, ms since addon_perf 1 / reset: owner | total | lua | native | zone | calls
  my_addon                              35.20      30.10       5.10       0.00       1840
* [addon_perf] the 20 slowest rows: owner | kind | event or zone | ms | calls | avg ms | max ms
  my_addon                         lua    actor_on_update                               30.10       1200    0.025    0.410
```

## Как замерить свою функцию?

Оберните код в `npc_update_profile_begin` / `npc_update_profile_end` (функции `_g.script`) и запустите игру с `-npc_update_profile`: раз в 5 секунд в логе — строка с вашим именем. Без ключа обёртка почти ничего не стоит: `begin` сразу возвращает `nil`.

```lua
local function scan_nearby()
  -- имя строки в отчёте: с префиксом аддона
  local prof = npc_update_profile_begin("my_scan/scan_nearby")
  -- ... тяжёлая работа ...
  npc_update_profile_end(prof)
end
```

```
[LUA]  npc update profile top=<N>
[LUA]    my_scan/scan_nearby total=<мс>ms calls=<число> avg=<мкс>mks
```

- Разовый замер без ключа — `profile_timer()` движка: `t:start()`, `t:stop()`, `t:time()` — микросекунды.

## Как найти медленный Lua-код, не меняя его?

Встроенный профайлер Lua (из OpenXRay) — команды консоли. Режим выборки (sampling) показывает, где Lua проводит больше всего времени, и мешает игре меньше режима хуков.

```
lua_profiler_start_sampling_mode
  начать выборку (аргумент - интервал выборки, по умолчанию 10)
lua_profiler_log 30
  30 самых частых мест в лог, строки с [P]
lua_profiler_save
  отчёт в appdata\logs\<...>_sampling_profile.perf
lua_profiler_stop
  остановить; lua_profiler_reset - обнулить
```

- `lua_profiler_start` без аргумента — режим хуков: время и число вызовов по функциям, но он сам замедляет каждый вызов — сравнивайте доли, а не абсолютные миллисекунды. С ключом запуска `-lua_profiler` (режим хуков) или `-lua_sampling_profiler` профайлер стартует вместе с Lua.
- Временная диагностическая переменная `npc_perf_lua_spike_us <мкс>` (не сохраняется): вызов Lua из движка дольше порога пишется в лог строкой `! [lua-spike]`; у обработчика события — `fn=<файл>:<строка>`. `0` — выключить.
- `-npc_cpp_profile` меряет движок и логику НПС (эвалюаторы, экшены, биндеры), отчёт тоже раз в 5 с: нужен, если аддон добавляет схемы логики.

Подробнее: [Профилирование](../../../plugins/api/console/#профилирование).

## Когда Lua не хватает?

Если после всех приёмов обработчик всё равно заметен в замерах (большие объёмы данных, работа на каждом НПС каждый кадр) — переносите горячую часть в плагин на C++, Lua оставьте для логики и интерфейса.

Подробнее: [Когда нужен плагин, а когда хватит Lua?](../plugins/#когда-нужен-плагин-а-когда-хватит-lua)
