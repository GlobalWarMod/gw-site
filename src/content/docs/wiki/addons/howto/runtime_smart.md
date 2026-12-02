---
title: "Как сделать: смарт-террейн из аддона"
description: "Аддон ставит свой смарт-террейн в идущей игре — базу, лагерь, логово там, где их не было, — без пака локаций и без правок движка: alife():create своей секции смарта, работы НПС…"
sidebar:
  label: "Смарт-террейн из аддона"
  order: 98
importedUpdated: 2026-11-15
---

Аддон ставит свой смарт-террейн в идущей игре — базу, лагерь, логово там, где их не было, — без пака локаций и без правок движка: `alife():create` своей секции смарта, работы НПС без патрульных путей (точки схемы `beh`), запись смарта в сейве аддона. Ниже — рецепт по шагам на примере аддона `my_bases` (лагерь игрока). Справочник функций — "[Смарты, созданные в рантайме](../../lua_api/#смарты-созданные-в-рантайме)".

> **Статус.** Точки расширения базы проверены чтением кода и смоук-тестом Lua вне игры; в игре не проверено. Две части требуют пересборки: `level.game_vertex_id` — движка, тип смарта по `sim_props` в плагине `gw_eoc` — плагина. Рабочий пример целиком — аддон `gwd_base_building` (`gwd_base_building_smarts*.script`).

## Что получится и чего нет?

| Что | Как |
|---|---|
| тип смарта в симуляции (база, лагерь, логово) | ключ `sim_props` секции смарта + DLTX-патч `simulation_objects_props.ltx` |
| создание | `alife():create(<секция>, pos, lvid, gvid)` из Lua |
| радиус и население конкретного смарта | событие `smart_terrain_on_read_params` |
| работы НПС | провайдер работ `gulag_general`: точечные работы схемы `beh` (охрана, отдых, сон, снайпер, патруль по точкам, укрытие в выброс) |
| сохранение | объект смарта (НПС на работах, владелец) сохраняет движок; запись смарта («паспорт»: работы, радиус, название) — аддон в своём `m_data` |
| удаление | `smart_terrain.release_runtime_smart(se)` |
| укрытие от выброса | область `surge_manager.register_cover_area` |
| где появляются отряды смарта | провайдер точек появления `smart_terrain.register_spawn_point_provider` (без него — центр смарта) |
| название в ПДА и новостях | провайдер названий `utils.register_smart_title_provider` |
| владелец, захват, спавн защиты и атаки | штатные: смарт обычный, `sim_smart.set_owner`, `gw_eoc` |

Без движка **нельзя** (это правки РС1–РС3 и РС5–РС9 плана `plans/addon_runtime_smarts/plan.md` §7, их ещё нет; РС4 — `level.game_vertex_id` — уже в коде движка, работает после его пересборки, см. "[Вершина графа](../../lua_api/#вершина-графа-levelgame_vertex_id)"):

- патрульные пути в работах смарта: работы `walker` / `camper` / `sleeper` / `patrol` по путям (РС5) — у смарта из аддона только точки `beh`. Сами пути из ltx добавить уже можно (`level.patrol_paths_load`, DLTX `![gw_patrol_files]` — см. "[Патрульные пути из ltx](../../lua_api/#патрульные-пути-из-ltx-levelpatrol_paths_load-patrol_path_remove-patrol_path_is_runtime)"), но работы смарта их не используют;
- своё имя смарта (РС2): имя — секция и id, всё, что игра ищет «по имени» (пути, смарт-каверы, костры `<смарт>_campfire_<n>`, маски местности), не находится;
- форма смарта (РС3): `npc_in_zone(<смарт>)` и рестрикции по смарту не работают, прибытие отрядов — только по `arrive_dist`;
- смарт-каверы и анимпоинты со своим именем (РС2, РС6).

Нужна просто база игрока, а не свой механизм? У аддона `gwd_base_building` есть публичный API: `gwd_base_building.smart_create{type, pos, radius, title, player}`, `smart_job_add` (и точки появления отрядов), `smart_cover_set`, `register_smart_job_kind` (свои виды работ), доступ (`smart_access`, `register_smart_access_condition`), цены (`smart_prices`) и события `gwd_bb_on_smart_created` / `gwd_bb_on_smart_removed` / `gwd_bb_on_smart_jobs`. Как им пользоваться — "[Как обойтись аддоном «Обустройство баз»?](#как-обойтись-аддоном-обустройство-баз)" ниже, полный список — README аддона; аддону с `depends = gwd_base_building` писать всё остальное не нужно.

## Как описать тип смарта?

Секция смарта — наследник `smart_terrain` из `system.ltx`: класс `SMRTTRRN`, все проверки «это смарт» (`IsSmart`, реестр смартов `gw_eoc`) работают без изменений. Свой класс не нужен.

```ini
; gamedata\configs\mod_system_my_bases.ltx - DLTX-патч дерева system.ltx
[my_bases_smart_camp]:smart_terrain
; spawn ini нового объекта: движок копирует ТЕКСТ этого файла в объект и хранит его в сейве
custom_data = my_bases\smart_custom.ltx
; тип в симуляции: секции misc\simulation_objects_props.ltx через запятую, берётся первая существующая
; (своя из патча аддона, затем шаблон типа базы - если патч не применился)
sim_props   = my_bases_props_camp, default_camp
```

```ini
; gamedata\configs\my_bases\smart_custom.ltx - custom_data смарта
[smart_terrain]
cfg = my_bases\smart_cfg.ltx    ; файл параметров, путь от gamedata\configs
```

```ini
; gamedata\configs\my_bases\smart_cfg.ltx - параметры, общие для всех смартов секции
[smart_terrain]
max_population = 4     ; отрядов на смарте; своё значение конкретному смарту ставит событие (ниже)
arrive_dist    = 30    ; м: отряд ближе к центру - "пришёл"; по умолчанию 26
; [exclusive] не нужен: работы даёт провайдер аддона (почему - в справочнике)
```

- Новые файлы — UTF-8 без BOM. `custom_data` читается при создании объекта: поменяли файл — новые смарты получат новый текст, у стоящих остаётся сохранённый.
- `cfg` нет или путь неверный — смарт `disabled` без работ, в логе `ERROR!: smart_terrain: no configuration file defined in spawn ini for <имя>` или `ERROR: There is no configuration file [...]`.
- Имя будущего смарта — секция и id: `my_bases_smart_camp12345`. Для маски местности по такому имени предупреждения нет (`sim_props` его глушит), НПС смарта по местности не ограничены.

## Как задать тип смарта в симуляции?

Секцию props из `sim_props` аддон добавляет DLTX-патчем файла `misc\simulation_objects_props.ltx`. Наследуйте шаблон типа базы `default_<тип>` (`default_base`, `default_camp`, `default_territory`, `default_resource`, `default_point`, `default_lair`): так смарт получит все флаги `[default]` (какие группировки и мутанты могут прийти) и `max_population` своего типа.

```ini
; gamedata\configs\misc\mod_simulation_objects_props_my_bases.ltx - DLTX-патч simulation_objects_props.ltx
[my_bases_props_camp]:default_camp    ; тип "лагерь": camp = 1, max_population = 10, флаги [default]
sim_avail = true                      ; смарт доступен симуляции (отряды могут выбрать его целью)
; surge оставьте 0, как в [default]: смарт с surge > 0 - укрытие от выброса для ВСЕХ отрядов.
; Своё укрытие аддон даёт объекту смарта (ниже, "Как сделать укрытие от выброса?")
```

- Тип в Lua (`simulation_objects.get_props`) и в плагине `gw_eoc` (спавн отрядов, лимиты по типу, владельцы) ищется по одному правилу. **Плагину нужна пересборка** с правилом `sim_props`, до неё он берёт props по имени смарта — `[default]`.
- По коду патч применяется и к `ini_file` Lua, и к `ini_open` плагина: оба открывают файл только на чтение, а движок накладывает на такое чтение `mod_*.ltx` (в игре не проверено). Если патч не применился, сработает запасная `default_camp` из `sim_props`.
- Проверка: `simulation_objects.sim_props_of(se)` — имя найденной секции. Ни одной секции нет — в логе `simulation_objects: sim_props = ... names no section of misc\simulation_objects_props.ltx: the props of the name are used`.

## Как создать смарт в игре?

`alife():create` смарта вызывает его `on_before_register` и `on_register` **внутри себя**: параметры, тип и работы смарт строит до того, как `create` вернёт объект. Поэтому запись нового смарта аддон кладёт в `pending` перед вызовом, а подписчик событий и провайдер работ находят её там по секции. Внутри `create` id объекта уже выдан — запись сразу к нему привязывается.

```lua
-- gamedata\scripts\my_bases.script - смарты аддона my_bases: записи, создание, работы, сейв, удаление
local SECTION = "my_bases_smart_camp"   -- секция смарта (mod_system_my_bases.ltx)
local SAVE_KEY = "my_bases"             -- ключ аддона в m_data сейва

local recs = {}      -- [uid] = запись смарта ("паспорт"): из неё строятся параметры, работы, укрытие, название
local by_id = {}     -- [ALife id смарта] = запись
local next_uid = 1   -- uid следующей записи; не повторяется в пределах сейва
local pending = nil  -- запись смарта, который создаётся прямо сейчас (внутри alife():create)

-- Запись смарта по серверному объекту: стоящего или создаваемого. nil - смарт не наш
function passport_of(smart)
  if smart:section_name() ~= SECTION then
    return nil                            -- смарты игры и других аддонов
  end
  local rec = by_id[smart.id]
  if rec then
    return rec
  end
  if pending and pending.id == nil then
    -- первый вызов внутри alife():create (on_before_register): id объекта уже выдан, create ещё не вернулся
    pending.id = smart.id
    by_id[smart.id] = pending
    return pending
  end
  return nil                              -- наш смарт без записи (например, потерян сейв Lua)
end

-- Вершина графа для вершины AI-сетки: по cross table (движок с РС4) или вершина актора (грубо, но тот же уровень)
local function game_vertex_of(lvid)
  if level.game_vertex_id then
    local gvid = level.game_vertex_id(lvid)
    if gvid < MAX_U16_TYPE_SIZE then
      return gvid
    end
  end
  return db.actor:game_vertex_id()
end

-- Создаёт смарт в точке pos (vector) уровня актора, радиус radius, м. ALife id смарта или nil и причина
function create(pos, radius)
  if pending then
    return nil, "busy"                    -- вызов изнутри другого create
  end
  if not alife():has_enough_ids(1000) then
    return nil, "no_ids"                  -- смарту нужны id и на отряды, которые на него придут
  end
  local lvid = level.vertex_id(pos)       -- вершина AI-сетки под точкой
  if lvid >= MAX_U32_TYPE_SIZE then
    return nil, "no_ai"                   -- вне AI-сетки: НПС туда не дойдут
  end
  local rec = {
    uid = next_uid, id = nil,             -- id появится внутри create
    level = level.name(), x = pos.x, y = pos.y, z = pos.z,
    radius = radius,                      -- станет arrive_dist смарта
    title = nil,                          -- текст игрока; nil - строка перевода с номером
    jobs = {}, next_juid = 1,             -- работы и номер следующей работы
    cover = nil                           -- укрытие от выброса {x, y, z, r}
  }
  next_uid = next_uid + 1
  pending = rec
  -- внутри: on_before_register (read_params -> smart_terrain_on_read_params, props по sim_props, SIMBOARD)
  -- и on_register (load_jobs -> провайдер работ). Оба находят запись через pending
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
  sim_smart.set_owner(se, get_actor_faction())   -- смарт принадлежит группировке игрока; спавн защиты - gw_eoc
  utils.debug("[addon:my_bases] smart %s [%s] created, uid %s", se:name(), se.id, rec.uid)
  return se.id
end
```

- Точка — на AI-сетке уровня актора: `level.vertex_id` есть только у текущего уровня. Ставьте смарт на уровне актора и не вплотную к чужим смартам (своя проверка расстояния — как `min_dist_to_smart` у `gwd_base_building`).
- `gvid` решает, на каком уровне смарт и когда отряд «дошёл». Без движка с `level.game_vertex_id` (**нужна пересборка**) — вершина актора: годится, если актор стоит рядом.
- `create` нельзя звать внутри регистрации другого объекта (`on_register`, провайдер работ, подписчик `smart_terrain_on_read_params`). Объекты, нужные смарту (смарт-каверы, рестрикторы), создавайте до него.
- Ошибка Lua в провайдере или подписчике срывает создание посреди регистрации — держите их простыми.
- Для проверки в сборке без `MASTER_GOLD`: консоль `run_string my_bases.create(db.actor:position(), 20)`.

## Как задать радиус и население своего смарта?

Общие значения дал cfg, свои значения смарта ставит подписчик `smart_terrain_on_read_params`. Событие приходит для каждого смарта: при загрузке сейва — из `STATE_Read` (до `on_register`), при создании — из `on_before_register`.

```lua
-- (my_bases.script, дальше) Параметры своего смарта из записи
local function on_read_params(smart)
  local rec = passport_of(smart)          -- nil - чужой смарт или запись потеряна: значения cfg остаются
  if not rec then
    return
  end
  smart.arrive_dist = rec.radius          -- радиус прибытия = радиус, который выбрал игрок, м
  smart.max_population = 4                -- сколько отрядов смарт принимает
end
```

При загрузке сейва записи уже на месте: `load_state` скриптов идёт до чтения объектов сейва и до их `on_register`.

## Как дать смарту работы?

Работы гулага ищутся по имени смарта, у нашего смарта их нет. Работы даёт провайдер `gulag_general.register_job_provider`: при каждом `load_jobs` он дописывает в текст логики смарта свои секции. Работа без путей — схема `beh` (`axr_beh.script`): точки задаются координатами прямо в строке.

| Работа | Анимация в точке | Формат точки | Тип и предусловие игры |
|---|---|---|---|
| охрана | `guard` | `pos:x,y,z look:x,y,z` | 25, `safe_job_guard` |
| патруль по 2–16 точкам | `guard` (короткая остановка) | `pt1`…`ptN`, `path_end = loop` или `reverse` | 25, `safe_job_patrol` |
| сон | `sleep` | `pos:… look:…` | 10, `safe_job_sleeper` (ночью) |
| отдых сидя | `sit_ass` | `pos:x,y,z animpoint:x,y,z,dx,dy,dz` — анимация в точке без смарт-кавера, `(dx, dy, dz)` — куда лицом | 15, `animpoint` |
| снайпер | `hide` | `pos:… look:…` | 30, `sniper` |
| укрыться в выброс | `hide` | `pos:… look:…` + `cover_pos` у работы | 60, `surge` |

Строка точки: `pt<N> = <задержка, мс>,<анимация> | <координаты>`. Точка обязана стоять на AI-сетке: `beh` ищет вершину `level.vertex_id(pos)`.

```lua
-- gamedata\scripts\my_bases_jobs.script - текст логики работ смартов my_bases (схема beh, без путей)
TYPE_GUARD = gulag_general.FIRST_ADDON_JOB_TYPE_ID   -- 100: охрана. Номера типов - один раз и навсегда
TYPE_REST = TYPE_GUARD + 1                           -- 101: отдых сидя
TYPE_PATROL = TYPE_GUARD + 2                         -- 102: патруль по точкам
TYPE_SURGE = TYPE_GUARD + 3                          -- 103: укрыться во время выброса

-- Общая секция beh-работ: копия [beh@general] из configs\beh_gulag_jobs.ltx.
-- Логика смарта - отдельный ini (create_ini_file): он наследует только секции своего текста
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

-- Число для точки beh: с точкой и БЕЗ экспоненты. Парсер берёт после "pos:" символы, которые не буквы,
-- поэтому "1e-05" обрывается на "e", и точка ломается
local function f(v)
  return string.format("%.3f", v)
end

-- Точка записи: {x, y, z, dx, dz}, (dx, dz) - единичное направление взгляда
-- "pos:x,y,z look:x,y,z": встать в точку и смотреть на 3 м вперёд на высоте глаз
local function pos_look(pt)
  return "pos:" .. f(pt.x) .. "," .. f(pt.y) .. "," .. f(pt.z) ..
    " look:" .. f(pt.x + pt.dx * 3) .. "," .. f(pt.y + 1.5) .. "," .. f(pt.z + pt.dz * 3)
end

-- "pos:x,y,z animpoint:x,y,z,dx,dy,dz": анимация в самой точке, лицом по (dx, 0, dz)
local function pos_anim(pt)
  local xyz = f(pt.x) .. "," .. f(pt.y) .. "," .. f(pt.z)
  return "pos:" .. xyz .. " animpoint:" .. xyz .. "," .. f(pt.dx) .. ",0," .. f(pt.dz)
end

-- Работа из одной точки: [logic@name] выбирает схему, [beh@name] - её точка
local function one_point(name, anim, point)
  return table.concat({
    "[logic@" .. name .. "]",
    "active = beh@" .. name,
    "",
    "[beh@" .. name .. "]:beh@my_bases_general",
    "meet = meet@generic_lager",               -- встреча с актором: секция есть в начале логики каждого смарта
    "pt1 = 60000," .. anim .. " | " .. point,  -- 60 с в точке с анимацией, затем beh проверяет точку снова
    "path_end = loop",
    ""
  }, "\n")
end

-- Текст работы job под именем name, тип работы и (необязательно) её доп. поля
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
      lines[#lines + 1] = "pt" .. i .. " = 3000,guard | " .. pos_look(pt)   -- 3 с остановки в каждой точке
    end
    -- loop - после последней точки к первой; reverse - обратно тем же путём
    lines[#lines + 1] = "path_end = " .. (job.reverse and "reverse" or "loop")
    lines[#lines + 1] = ""
    return table.concat(lines, "\n"), TYPE_PATROL
  end
  local pt = job.pts[1]
  if job.kind == "rest" then
    return one_point(name, "sit_ass", pos_anim(pt)), TYPE_REST
  elseif job.kind == "surge" then
    -- cover_pos: точка работы для проверки укрытия в выброс; без него проверяется центр смарта
    return one_point(name, "hide", pos_look(pt)), TYPE_SURGE, {cover_pos = vector():set(pt.x, pt.y, pt.z)}
  end
  return one_point(name, "guard", pos_look(pt)), TYPE_GUARD
end

-- Типы работ: приоритеты и предусловия как у таких же работ игры (gulag_general.job_info_by_job_type_id)
function register_types()
  local o = "my_bases"                         -- владелец: тот же владелец может перерегистрировать id
  gulag_general.register_job_type(TYPE_GUARD, {prior = 25, precondition = "safe_job_guard", owner = o})
  gulag_general.register_job_type(TYPE_REST, {prior = 15, precondition = "animpoint", owner = o})
  gulag_general.register_job_type(TYPE_PATROL, {prior = 25, precondition = "safe_job_patrol", owner = o})
  -- только во время выброса и выше всех других работ, как работы выброса игры
  gulag_general.register_job_type(TYPE_SURGE, {prior = 60, precondition = "surge", owner = o})
end
```

Провайдер — в `my_bases.script`:

```lua
-- (my_bases.script, дальше) Провайдер работ: gulag_general.load_job зовёт его для КАЖДОГО смарта игры
local function job_provider(smart, gname, add)
  local rec = passport_of(smart)
  if not rec then
    return                                     -- не наш смарт: сразу выходим, ничего не добавляем
  end
  add(nil, my_bases_jobs.HEADER)               -- только текст: общая секция, от которой наследуются работы
  for _, job in ipairs(rec.jobs) do
    -- имя из номера работы в записи: то же на каждой загрузке. НПС из сейва найдёт работу по этому имени
    local name = gname .. "_my_bases_" .. job.juid
    local text, type_id, extra = my_bases_jobs.build(name, job)
    local entry = {section = "logic@" .. name, job_type_id = type_id}
    if extra then
      entry.cover_pos = extra.cover_pos        -- поле работы: его читает surge_manager.job_in_surge_cover
    end
    add(entry, text)                           -- kind не указан - работа для сталкеров
  end
end
```

- **Имена секций детерминированы.** НПС из сейва ищет работу по сохранённому имени секции. Номер работы (`juid`) хранится в записи и не переиспользуется; номер по порядку в массиве после удаления работы указал бы на чужую.
- Провайдер не создаёт и не удаляет объекты (`load_job` идёт внутри `on_register`) и не зовёт `alife():create`.
- Задача ALife точечной работы — центр смарта. Онлайн-НПС идут на точку работы, офлайн-НПС стоят в вершине графа смарта.
- Тип `point_job` (по умолчанию) — единственный, который работает без путей и смарт-каверов.

### Куда смотрит НПС на работе?

Направление работы — это `look` у `beh` (точка в 3 м впереди) и направление `animpoint` (у сидячих анимаций). Оба строятся из одного вектора `(dx, dz)` точки, поэтому охранник, снайпер и сидящий у костра смотрят в одну сторону.

Если игрок ставит работу, глядя на точку, направление по умолчанию — **куда смотрит камера**: горизонталь `device().cam_dir`. Разворачивать его на 180° нельзя: это «лицом к игроку», так ставят декор, а у работы НПС встанет спиной туда, куда игрок целился.

```lua
-- Направление новой работы: куда смотрит игрок (горизонталь взгляда), повернутое на turn радиан влево
local function job_dir(turn)
  local d = device().cam_dir
  local h = math.atan2(-d.x, d.z) + (turn or 0)  -- курс: forward = (-sin h, cos h) совпадает с (d.x, d.z)
  return -math.sin(h), math.cos(h)               -- (dx, dz) для записи точки
end
```

Покажите направление при установке — например, линией из 2–3 маркеров-партиклов от точки вперёд на 1–2 м. Число видно плохо: «37°» игроку ничего не говорит, «северо-восток» или «по взгляду» — понятнее. Так сделано в аддоне «Обустройство баз» (режим «Смарт», подрежим работ): курс следует за камерой, Q / E поворачивают его влево / вправо от взгляда, линия маркеров идёт от точки под прицелом и от точек уже поставленных работ выбранного смарта.

## Как поменять работы на живом смарте?

Записать работу в запись и пересобрать работы смарта: `se:reload_jobs()` сбрасывает счётчики и работы НПС, снова вызывает `load_jobs` (а с ним провайдер) и сразу раздаёт работы. Онлайн-НПС получают логику из нового текста.

```lua
-- (my_bases.script, дальше) Работы смарта записи заново, если он стоит
local function reload(rec)
  local se = rec.id and alife_object(rec.id)
  if se and se.reload_jobs then
    se:reload_jobs()    -- false: смарт не на уровне актора - работы построятся при загрузке уровня
  end
end

-- Добавляет работу: kind - "guard", "rest", "patrol", "surge"; pts - точки {x, y, z, dx, dz} на AI-сетке.
-- Номер работы или nil
function job_add(uid, kind, pts, reverse)
  local rec = recs[uid]
  if not rec then
    return nil
  end
  local copy = {}
  for i, p in ipairs(pts) do
    -- в записи только числа: она уйдёт в сейв (vector в m_data не сохранить)
    copy[i] = {x = p.x, y = p.y, z = p.z, dx = p.dx, dz = p.dz}
  end
  local job = {juid = rec.next_juid, kind = kind, pts = copy, reverse = reverse == true}
  rec.next_juid = rec.next_juid + 1           -- номера не переиспользуются: имя секции однозначно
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

## Как сделать укрытие от выброса?

Без укрытия гарнизон погибнет в первый же выброс. Штатные укрытия — именованные рестрикторы `surge_manager.ltx`; у аддона — **область**: шар или бокс, проверка по геометрии, работает и для офлайн-НПС. Нужны три вещи:

1. область `surge_manager.register_cover_area` — регистрировать **заново на каждой загрузке** (`surge_manager` держит области только в памяти);
2. `props.surge = 1` на объекте смарта с областью: отряды смарта с `surge <= 0` гибнут в выброс в любом случае. В секции props `surge` оставлен `0` — иначе смарт стал бы укрытием для всех отрядов;
3. работа выброса (`kind = "surge"`) с точкой внутри области: во время выброса она выше всех работ, НПС бегут на неё.

```lua
-- (my_bases.script, дальше) Имя области: одно на запись, с префиксом аддона
local function cover_id(rec)
  return "my_bases_cover_" .. rec.uid
end

-- Регистрирует область записи (если смарт стоит и укрытие задано)
local function register_cover(rec)
  if not (rec.cover and rec.id) then
    return
  end
  local ok, reason = surge_manager.register_cover_area({
    id = cover_id(rec),                          -- тот же id заменяет старую область
    level = rec.level,                           -- имя уровня смарта
    pos = {x = rec.cover.x, y = rec.cover.y, z = rec.cover.z},
    radius = rec.cover.r                         -- шар, м; бокс: box = {x = 4, y = 2, z = 6, yaw = 0.5}
  })
  if not ok then
    utils.warn("[addon:my_bases] cover %s not registered: %s", rec.uid, reason)
  end
end

-- props.surge объекта следует за укрытием. props строятся при регистрации объекта: звать после создания
-- и на каждой загрузке
local function sync_surge(rec)
  local se = rec.id and alife_object(rec.id)
  if se and se.props then
    se.props.surge = rec.cover and 1 or 0
  end
end

-- Укрытие смарта: шар радиуса r вокруг pos. Ставьте под крышу и так, чтобы шар накрыл вершину графа смарта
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

- Актор в области считается в укрытии. Метка задания «укрыться» по-прежнему ведёт к ближайшему штатному рестриктору: у области нет объекта (не сделано).
- Офлайн-НПС ALife держит в вершине графа смарта, а не на точке работы: область, которая её не накрывает, офлайн-гарнизон не спасёт.
- Проверить точку: `surge_manager.get_surge_manager():pos_in_cover(pos, level.name())` — сначала штатные укрытия, затем области.

## Где появляются отряды смарта?

В центре смарта: так делает `sim_squad_scripted:create_npc` (`spawn_point = self` по умолчанию), а все отряды смарта — и защиту `gw_eoc`, и купленные в диалоге — создаёт `simulation_board:create_squad`. Если смарт игрока стоит у стены или в здании, центр может оказаться в стене, и НПС застрянут. Своя точка — **провайдер точек появления** базы `smart_terrain.register_spawn_point_provider` (контракт — "[Lua API: точки появления отрядов](../../lua_api/#точки-появления-отрядов)").

1. Игрок ставит точки (своя «работа» без логики) — сохраните в записи смарта позицию **и вершину AI-сетки**: провайдер зовут и тогда, когда игрок на другом уровне, а `level.vertex_id` есть только у уровня актора.
2. Позицию берите с самой вершины — `level.vertex_position(lvid)`: точка луча может быть на крыше над вершиной.
3. Провайдер отдаёт случайную точку своего смарта; для чужих смартов и смарта без точек — `nil` (центр, как раньше).

```lua
-- (my_bases.script, дальше) Точка появления: вершина AI-сетки внутри радиуса смарта.
-- В записи - только числа: {x, y, z, lvid} (запись уходит в сейв)
function spawn_add(uid, pos)
  local rec = recs[uid]
  if not rec then
    return false
  end
  local lvid = level.vertex_id(pos)             -- только уровень актора: ставит игрок, он здесь
  if lvid >= MAX_U32_TYPE_SIZE then
    return false                                -- вне AI-сетки: на такой точке отряд не создать
  end
  local vp = level.vertex_position(lvid)        -- ровно на вершину, а не в точку луча
  rec.spawns = rec.spawns or {}
  rec.spawns[#rec.spawns + 1] = {vp.x, vp.y, vp.z, lvid}
  return true                                   -- работы пересобирать не нужно: это не работа гулага
end

-- Провайдер: simulation_board:create_squad спрашивает его один раз на отряд, отряд и НПС - в этой точке
local function spawn_point_provider(smart, squad_section)
  local rec = passport_of(smart)
  if not rec or not rec.spawns or #rec.spawns == 0 then
    return nil                                  -- чужой смарт или без точек: центр смарта
  end
  local pt = rec.spawns[math.random(#rec.spawns)]
  utils.debug("[addon:my_bases] squad %s appears at %.1f, %.1f, %.1f", squad_section, pt[1], pt[2], pt[3])
  -- вершина графа смарта: точки внутри его радиуса, уровень тот же
  return vector():set(pt[1], pt[2], pt[3]), pt[4], smart.m_game_vertex_id
end
```

- Данные игры важнее провайдера: `spawn_vid` и `spawn_point` (не `self`) в секции отряда или cfg смарта, волны режима «Выживание» (`origin`) работают как раньше.
- Провайдер не создаёт и не удаляет объекты: он работает внутри создания отряда.
- В `gwd_base_building` это вид работы «Точка появления» (`kind = "spawn"`, по умолчанию до 4 точек на смарт, своя цена); для смартов этого аддона свой провайдер не нужен.

## Как показать своё название?

Игрок видит название смарта в ПДА (метка, подсказка отряда «Позиция» и «Цель», вкладка фракций, приказы), в HUD (название под полосой захвата в правом верхнем углу), в новостях, диалогах и заданиях; база берёт его через `utils.smart_title(smart)` (полный список мест — "[Lua API: название смарта](../../lua_api/#название-смарта-utilssmart_title)"). Без провайдера это перевод имени, то есть техническое `my_bases_smart_camp12345`.

```lua
-- (my_bases.script, дальше) Название: текст игрока из записи или строка перевода с номером
local function title_provider(smart)
  local rec = passport_of(smart)
  if not rec then
    return nil                                   -- не наш смарт
  end
  return rec.title or strformat(game.translate_string("st_my_bases_camp_title"), rec.uid)
end
```

```xml
<!-- gamedata\configs\text\rus\st_my_bases.xml (и eng) -->
<string id="st_my_bases_camp_title">
    <text>Лагерь игрока №%s</text>
</string>
```

Название, которое ввёл игрок, — его текст, а не строка скрипта: в перевод его не выносят.

### Как дать игроку переименовать смарт?

1. Окно ввода — `CUIScriptWnd` с `CUIEditBox` (образцы в базе: `ui_itm_backpack.script` — подпись тайника, `ui_save_dialog.script`). OK / Отмена, Enter — OK, Esc — Отмена; разметка в `configs\ui\<файл>.xml` и `<файл>_16.xml`.
2. Длину ограничивайте **в байтах**: буфер поля ввода движка — байты (`max_symb_count` в XML), а буква кириллицы в UTF-8 — 2 байта. Обрезка без разрыва символа — `utils.utf8_truncate_bytes(text, max_bytes)`; `string.sub` режет посреди буквы.
3. Чистите текст: управляющие символы и `%` (название подставляют в тексты ПДА и новостей), пробелы по краям (`utils.trim`). Пустое поле — вернуть название по умолчанию.
4. Запишите текст в запись смарта (она сохраняется — см. ниже) и обновите метку: `sim_smart.show_smart(se)`. Остальные места возьмут новое название через провайдер при следующем показе.
5. Пункт в меню метки на карте ПДА — `pda_pda_flagger.register_menu_provider` ("[Lua API: пункты в меню метки](../../lua_api/#пункты-в-меню-метки-на-карте-пда)").

```lua
-- Записать название от игрока: чистка, лимит в байтах, пустое - название по умолчанию
function set_title(id, text)
  local rec = passports[id]
  if not rec then
    return false
  end
  local s = string.gsub(text or "", "%c", " ")   -- переводы строк, табуляция
  s = string.gsub(s, "%%", "")                   -- "%" сломал бы strformat у того, кто подставит название
  s = utils.trim(utils.utf8_truncate_bytes(utils.trim(s), 48))
  rec.title = s ~= "" and s or nil               -- nil - провайдер даст "Лагерь игрока №N"
  local se = alife_object(id)
  if se then
    sim_smart.show_smart(se)                     -- подсказка метки на карте - сразу
  end
  return true
end
```

### Как подписать смарт и работы в мире?

Пока игрок расставляет работы, удобно видеть над точками их названия. Позиция подписи на экране — `game.world2ui(pos)` (движок с РС10, **нужна пересборка**; без неё функции нет — подписей тоже нет, остальное работает): "[Lua API: точка мира на экране](../../lua_api/#точка-мира-на-экране-gameworld2ui)".

1. Окна подписей — пул `CUIStatic` в своём HUD-окне (`get_hud():AddDialogToRender`), шаблоны в `configs\ui\<файл>.xml` и `<файл>_16.xml` (текст по центру, `complex_mode="1"` для двух строк).
2. Каждый кадр — только позиция: `world2ui` и `SetWndPos`; текст ставьте, только когда он изменился (`SetText` заново раскладывает строки).
3. Тексты пересобирайте реже (раз в 200–300 мс) и сразу после правки работ; дальние точки и подписи сверх лимита не показывайте.
4. Подписи — только в своём режиме: при выходе спрячьте все.

Рабочий пример — режим «Смарт» аддона `gwd_base_building`: над центром выбранного смарта — название, тип и «работ N из M», над точками работ — «1. Охрана», «2. Патруль: 3/5»; настройки `label_*` в `configs\gwd_base_building\smarts.ltx`.

Сами точки, кольцо радиуса и направления удобно рисовать фигурами из линий — `level.draw_polyline`, `draw_box`, `draw_sphere`, `draw_arrow` (движок с РС11, **нужна пересборка**; без него — партиклы): "[Lua API: фигуры в мире](../../lua_api/#фигуры-в-мире-leveldraw_)". Фигуры удерживаются по `id`: задавайте их снова только после правки работ, а при выходе из режима уберите свои — `level.draw_remove_prefix("<аддон>.")`.

Зону смарта нагляднее показать не только кольцом по земле, но и каркасом сферы его радиуса: несколько горизонтальных колец-широт (`draw_circle` на высоте `r·sin a` радиусом `r·cos a`) и дуг-меридианов через верх (`draw_polyline`, полуокружность из отрезков). Нижняя половина обычно под землёй и закрыта ей (линии проверяют глубину) — её можно не рисовать. Все фигуры сферы — под одним префиксом `id`, убираются одним `draw_remove_prefix`. Так сделано в `gwd_base_building` (настройки `sphere*` в `smarts.ltx`).

## Как сохранить смарт?

Объект смарта сохраняет движок: имя, позицию, custom_data, НПС на работах (по имени секции работы), владельца хранит `gw_eoc`. Аддон хранит только запись — всё, из чего строятся параметры, работы, укрытие и название.

```lua
-- (my_bases.script, дальше) В записях только числа, строки и таблицы - их можно класть в m_data как есть
local function save_state(m_data)
  m_data[SAVE_KEY] = {v = 1, next_uid = next_uid, recs = recs}
end

-- Приходит ДО чтения объектов сейва: смарты в STATE_Read и on_register уже найдут свои записи
local function load_state(m_data)
  recs, by_id, next_uid, pending = {}, {}, 1, nil
  local data = m_data[SAVE_KEY]
  if type(data) ~= "table" or data.v ~= 1 then
    return                                       -- в сейве нет аддона или чужой формат
  end
  recs = data.recs or {}
  next_uid = data.next_uid or 1
  for _, rec in pairs(recs) do
    if rec.id then
      by_id[rec.id] = rec
    end
  end
end

-- Движок пропустил объекты, чьей секции больше нет (аддон выключали): записи их смартов "спят"
local function on_save_objects_skipped(skipped)
  for id in pairs(skipped) do                    -- skipped = { [id] = секция }, менять её нельзя
    local rec = by_id[id]
    if rec then
      by_id[id] = nil
      rec.id = nil                               -- запись остаётся: смарт можно создать из неё заново
    end
  end
end

-- После загрузки: смарта нет - запись спит; области укрытий и props.surge - заново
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

- **Выключили аддон** — секции `my_bases_smart_camp` нет, движок пропускает объект смарта и снимает ссылки на него (НПС, отряды). Данные Lua выключенного аддона остаются ключом в `m_data` ("[Что аддон оставляет в сейве](../../saves/#что-аддон-оставляет-в-сейве)"), но после повторного включения смарт сам не вернётся: объекта нет, его id мог достаться другому. `on_game_load` выше усыпит такую запись (проверка секции объекта); предложите игроку создать смарт заново из неё.
- Время в записи (если нужно) — через `utils.CTime_to_table` / `utils.CTime_from_table`.
- Переход на другой уровень и обратно смарт не пересоздаёт: он постоянный объект ALife.

## Как удалить смарт?

```lua
-- (my_bases.script, дальше) Удаляет смарт записи uid. Не звать изнутри регистрации объекта
function remove(uid)
  local rec = recs[uid]
  if not rec then
    return false
  end
  surge_manager.unregister_cover_area(cover_id(rec))   -- укрытие уходит вместе с базой
  recs[uid] = nil
  local se = rec.id and alife_object(rec.id)
  if rec.id then
    by_id[rec.id] = nil
  end
  if se and se:section_name() == SECTION then
    -- отряды уходят и ищут новую цель, НПС теряют работы, владелец сброшен, объект удалён
    smart_terrain.release_runtime_smart(se)
  end
  return true
end
```

`gw_eoc` сам снимает владельца, мету и таймеры смарта при удалении объекта. Плагин смарт удалить не может — только Lua. Перенос центра — удалить и создать с той же записью (смарт — рестриктор, телепорт его не двигает); перенос работы — `job_remove` и `job_add`.

## Как всё подключить?

```lua
-- (my_bases.script, конец) Регистрации - до загрузки объектов сейва: on_game_start модуля
function on_game_start()
  my_bases_jobs.register_types()                                 -- типы работ 100..103
  gulag_general.register_job_provider("my_bases", job_provider)  -- работы своих смартов
  utils.register_smart_title_provider("my_bases", title_provider)
  if smart_terrain.register_spawn_point_provider then             -- на старой базе нет: отряды в центре смарта
    smart_terrain.register_spawn_point_provider("my_bases", spawn_point_provider)
  end
  RegisterScriptCallback("smart_terrain_on_read_params", on_read_params)
  RegisterScriptCallback("save_state", save_state)
  RegisterScriptCallback("load_state", load_state)
  RegisterScriptCallback("on_save_objects_skipped", on_save_objects_skipped)
  RegisterScriptCallback("on_game_load", on_game_load)
end
```

Все события (`smart_terrain_on_read_params`, `on_save_objects_skipped` …) объявлены базой, объявлять их не нужно.

## Как обойтись аддоном «Обустройство баз»?

Если хватает смартов игрока аддона `gwd_base_building` (база, лагерь, территория, ресурс, точка, логово; работы охраны, патруля, сна, отдыха, снайпера, укрытия; точки появления; укрытие от выброса; название; работы, точки и укрытие и на изначальных смартах игры — "[Работы на смартах игры](#работы-на-смартах-игры)"), свой механизм не нужен: `[addon] depends = gwd_base_building` и его API (`gwd_base_building.script`, полный список — README аддона).

### Кто может ставить смарты

Режим «Смарт» — только для **лидера своей группировки**. Лидерство в GW выкупается у лидера группировки (диалог `dialog_leader_<группировка>`, 1 000 000 руб.) или достаётся убийце лидера; признак — инфопоршень `actor_leader_<группировка>`. Порядок проверки `gwd_base_building.smart_access()`:

1. творческий режим аддона (опция) — доступно всегда (`true, "creative"`);
2. условия других аддонов в порядке регистрации: первое, давшее `true` или `false`, решает;
3. `require_leader = 0` в `[gwd_bb_smart_settings]` (`smarts.ltx`, DLTX-патч) — доступно всем (`true, "free"`);
4. лидер группировки игрока сейчас — `true, "leader"`, иначе `false, "leader"`.

Без доступа режим не включается, и закрыты все действия игрока над смартами (создание, работы, укрытие, удаление, переименование); уже созданные смарты работают. Своё условие — `register_smart_access_condition(id, fn)`:

```lua
-- my_pack.script: режим «Смарт» без лидерства - для того, кто выполнил задание аддона.
-- fn() -> true (доступно), false[, причина] (недоступно), nil (нет мнения - решают следующие)
local function smart_access_condition()
  if has_alife_info("my_pack_builder_license") then
    return true                     -- доступно; в панели режима - строка «Доступно»
  end
  if has_alife_info("my_pack_license_revoked") then
    -- недоступно даже лидеру: причина - id строки перевода (st_...) или суффикс st_gwd_bb_smart_err_<причина>;
    -- текст покажут в сообщении при входе, в HUD и в строке панели «Недоступно. <причина>»
    return false, "st_my_pack_license_revoked"
  end
  return nil                        -- нет мнения: дальше require_leader и лидерство, как без аддона
end

function on_game_start()
  -- тот же id заменяет функцию (addon_reload); снять - unregister_smart_access_condition("my_pack")
  gwd_base_building.register_smart_access_condition("my_pack", smart_access_condition)
end
```

Условие спрашивают часто (в режиме — при каждой проверке точки прицела): только быстрые проверки, без перебора объектов.

### Деньги и флаг игрока

Создание смарта, работа, точка появления и включение укрытия стоят денег (цены — `smarts.ltx`: `price` + `price_per_m` типа, секция `[gwd_bb_smart_prices]`), удаление возвращает долю `refund_factor` (0.5) уплаченного; в творческом режиме бесплатно. Но это — для **действий игрока**: функции API, которые меняют смарт, проверяют доступ и берут деньги, только если им сказали, что действует игрок:

```lua
-- Действие игрока (например, кнопка в своём окне): доступ проверяется, цена списывается с новостью «-N».
-- Отказ: nil и причина - "leader" (нет доступа), "money" (не хватает денег), "limit", "no_ai", ...
local p = db.actor:position()
local id, reason = gwd_base_building.smart_create({type = "camp", pos = p, player = true})
if id then
  -- остальные функции - через opts. Охрана в центре лагеря, смотрит на север (4-й элемент - курс, рад)
  gwd_base_building.smart_job_add(id, {kind = "guard", pts = {{p.x, p.y, p.z, 0}}}, {player = true})
end

-- Свой сценарий аддона (награда за задание): без player - без проверки доступа и бесплатно, аддон решает сам.
-- reward_pos - точка на AI-сетке уровня актора, которую выбрал аддон
local gift = gwd_base_building.smart_create({type = "camp", pos = reward_pos, radius = 20,
  title = game.translate_string("st_my_pack_reward_camp")})   -- название - из строк перевода

-- no_refund = true - удалить без возврата денег; back - сколько вернулось (здесь 0: за подарок не платили)
local ok, back = gwd_base_building.smart_remove(gift, {no_refund = true})
```

Цены для своего интерфейса — `gwd_base_building.smart_prices()` → `{create = fn(type, radius), job = fn(kind_id, points), cover, refund_factor}` (без учёта творческого режима).

Свой вид работ (`register_smart_job_kind`) задаёт цену полями `price` (за работу) и `price_point` (за каждую точку); ключи `<id вида>` / `<id вида>_point` в `[gwd_bb_smart_prices]` важнее полей — игрок или другой аддон поправят цену DLTX-патчем:

```lua
gwd_base_building.register_smart_job_kind({
  id = "my_pack_trader",          -- id вида: хранится в паспорте смарта
  label = "st_my_pack_trader",    -- название вида в HUD и панели режима
  points = "dir", min = 1, max = 1, -- одна точка с направлением
  type_id = 120,                  -- тип работы gulag_general (100..119 заняты аддоном «Обустройство баз»)
  prior = 25, precondition = "safe_job_guard", -- регистрируется с этими приоритетом и предусловием
  build = my_pack_jobs.trader_text, -- function(ctx) -> текст логики работы, см. «Как дать смарту работы?»
  price = 5000,                   -- руб. за работу
  price_point = 0                 -- руб. за каждую точку (патрулю удобно: цена растёт с длиной)
}, {owner = "my_pack"})
```

### Точки появления

Вид `"spawn"` — точка появления отрядов смарта: `smart_job_add(id, {kind = "spawn", pts = {{x, y, z}}}, opts)`, одна точка внутри радиуса и на AI-сетке, ставится ровно на свою вершину; лимит — `max_spawns` типа (по умолчанию 4, отказ `"max_spawns"`), в `max_jobs` не считается, работы смарта не пересобираются. Новые отряды смарта появляются в случайной из точек, без точек — в центре. Для смартов своего механизма — свой провайдер ("[Где появляются отряды смарта?](#где-появляются-отряды-смарта)").

В режиме «Смарт» зона нового и выбранного смарта видна каркасом сферы его радиуса (движок с `level.draw_*`), точка появления — белым шаром со стрелкой вверх.

### Работы на смартах игры

Работы, точки появления и укрытие от выброса можно дать и изначальному смарту игры (из `all.spawn`; рантайм-смарт другого аддона — с `sim_props` в секции — не подходит, отказ `"unknown"`): те же `smart_job_add`, `smart_job_remove`, `smart_cover_set`, `smart_cover_clear` по его ALife id. Аддон хранит их по **имени** смарта (оно одно и то же от сейва к сейву) и строит работы своим провайдером, как у смарта игрока; секции — `logic@<имя смарта>_gwbb_<номер>`. Сам смарт не меняется: не удаляется и не переименовывается (`smart_remove` и `smart_set_title` отвечают `false, "native"`), радиус (`arrive_dist`) и тип у него свои. Точки работ, появления и укрытия должны лежать в радиусе режима: наибольшее из `arrive_dist` смарта, `radius_max` его типа игрока и настройки `native_radius_min` (60 м) секции `[gwd_bb_smart_settings]` `smarts.ltx`; его же отдаёт `smart_native_info(...).radius`.

- **Владелец.** С `opts.player` смарт должен сейчас принадлежать группировке игрока (`sim_smart.get_smart_owner_state`): иначе отказ `"owner"`, владельцы неизвестны (нет `gw_eoc`) — `"owner_unknown"`. Творческий режим и вызов без флага владельца не проверяют. Захватила другая группировка — работы остаются у смарта (ими пользуется тот, кто на нём стоит), игрок менять их не может, пока смарт не вернёт.
- **Лимиты** — `max_jobs` / `max_spawns` типа игрока, к которому сведён вид смарта игры (первый ненулевой флаг props — `simulation_objects.props_type`): секция `[gwd_bb_smart_native_types]` в `configs\gwd_base_building\smarts.ltx`, по умолчанию вид = тип (у логова `max_jobs = 0` — только точки появления и укрытие). Вид без типа — отказ `"native_type"`. Поменять сопоставление — DLTX-патчем:

```ini
; свой аддон: смарты-территории игры получают лимиты обычной точки, логовам игры работы не дают совсем
![gwd_bb_smart_native_types]
territory = point
lair      =
```

- **Узнать и прочитать.** `smart_is_native(id)`; `smart_native_info(id или имя)` — копия записи `{id, name, kind, type, title, level, pos, radius, jobs, cover, sleeping, spent, native = true}` (`kind` — вид смарта игры, `type` — тип игрока, `nil` — работ нет; смарта нет на карте — только по имени, `sleeping = true`); `smart_native_list(level?)` — записи с работами или укрытием. `smart_info` / `smart_list` — по-прежнему только смарты игрока. Событие `gwd_bb_on_smart_jobs (id)` приходит и для смартов игры.

## Какие ограничения?

| Ограничение | Почему и что делать |
|---|---|
| имя смарта — секция и id | `SIMBOARD.smarts_by_names` находит его только по техническому имени; другие аддоны, которые ищут смарт «по имени», его не увидят. Своё имя — правка движка РС2 |
| нет работ по путям | у смарта из аддона нет работ по путям (РС5): только точки `beh`. Сами патрульные пути из ltx добавить можно (`level.patrol_paths_load`, `![gw_patrol_files]`), но к работам смарта это не подключено |
| офлайн-НПС — в центре | задача ALife точечной работы — центр смарта (вершина графа); на работы идут только онлайн-НПС. Укрытие от выброса должно накрывать эту вершину |
| режим «Выживание» (и режим аддона с правилом `smart_visible`) | метки смартов на карте решает правило `smart_visible` (`gw_game_modes.smart_visible(имя)`): Выживание показывает только свои базы по имени — метка рантайм-смарта там скрыта. См. "[Правила режима](../../lua_api/#правила-режима-rules)" |
| тип в `gw_eoc` | правило `sim_props` в плагине работает после его пересборки; до неё плагин видит смарт как `[default]` (спавн, лимиты по типу) |
| `level.game_vertex_id` | после пересборки движка; до неё — вершина актора |
| `game.world2ui` (подписи в мире) | после пересборки движка; до неё подписей нет |
| `level.draw_*` (фигуры в мире) | после пересборки движка; до неё — партиклы |
| `alife():create` внутри регистрации | нельзя: провайдер работ и подписчик `smart_terrain_on_read_params` не создают и не удаляют объекты |
| паки локаций | смарт ставится так же, нужны AI-сетка и граф уровня; на паках не проверялось |

## Почему смарт не работает?

| Что видно | Причина |
|---|---|
| `ERROR!: smart_terrain: no configuration file defined in spawn ini for <имя>` | у секции нет `custom_data` или в нём нет `[smart_terrain] cfg` |
| `ERROR: There is no configuration file [...] in smart_terrain [...]` | неверный путь `cfg` (от `gamedata\configs`) |
| `simulation_objects: sim_props = ... names no section ...` | не применился DLTX-патч props и нет запасной секции `default_<тип>` |
| `gulag_general: a job provider for <смарт> gave a bad job` | у работы нет `section` или её `job_type_id` не зарегистрирован (`register_job_type` вернул `false` — причина в логе) |
| `gulag_general.register_job_type: type <id> is taken by ...` | номер типа занят другим аддоном — выберите другой от `100` |
| НПС после загрузки без работы или на чужой | имена секций работ меняются между загрузками — берите номер работы из записи |
| НПС не идёт на точку или идёт не туда | число с экспонентой в строке точки (`1e-05`) или точка вне AI-сетки |
| отряды не приходят | смарт `disabled` (см. выше), `sim_avail` в props не `true`, неверный `gvid` (другой уровень) или до пересборки `gw_eoc` тип смарта — `[default]` |
| гарнизон погиб в выброс | нет области или она не накрывает вершину графа смарта; `props.surge` объекта не `1` (не вызван `sync_surge` после загрузки) |
