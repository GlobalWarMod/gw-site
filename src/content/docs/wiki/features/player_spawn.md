---
title: "Стартовый спавн игрока"
description: "В проекте xray-16 в Lua проброшены функции, которые позволяют переопределить точку старта новой игры. С их помощью можно не только задать точные координаты спавна актёра, но и…"
sidebar:
  order: 32
importedUpdated: 2026-11-09
---

## Что это такое

В проекте xray-16 в Lua проброшены функции, которые позволяют переопределить точку старта новой игры. С их помощью можно не только задать точные координаты спавна актёра, но и выбрать старт через smart terrain, чтобы игра сразу загрузила нужную локацию.

Практический смысл фичи такой:

- можно запустить новую игру не из дефолтной стартовой точки, а из любой нужной позиции
- можно стартовать сразу на целевой локации без лишней первой загрузки промежуточного уровня
- можно управлять стартом новой игры из Lua-логики меню, сценариев или кастомных режимов

Фича относится именно к старту новой игры. Это не система телепорта уже живого актёра во время обычного геймплея.

## Где находится логика

Основные точки системы находятся в следующих местах:

- `xray-16\src\xrGame\alife_simulator_script.cpp` — Lua-экспорт функций `set_start_position_from_smart`, `set_start_position`, `set_start_game_vertex_id`, `set_start_game_level_id`
- `xray-16\src\xrGame\Actor.h` и `Actor_Network.cpp` — глобальные переменные `g_start_position`, `g_start_game_vertex_id`, `g_start_level_vertex_id`, `g_start_position_smart`
- `xray-16\src\xrGame\alife_spawn_registry.cpp` — поиск smart terrain по имени и заполнение стартовой позиции и обоих vertex ID
- `xray-16\src\xrGame\alife_graph_registry.cpp` — применение стартовых данных к server actor и загрузка нужного уровня

Связанная Lua-цепочка новой игры сейчас проходит через:

- `GlobalWar\gamedata\scripts\ui_mm_faction_select.script`
- `GlobalWar\gamedata\scripts\se_actor.script`
- `GlobalWar\gamedata\scripts\sim_board.script`
- `GlobalWar\gamedata\scripts\sim_brain.script`

Дополнительно в `GlobalWar\gamedata\scripts\_g.script` есть защитная проверка: если функций нет в Lua, игра пишет предупреждение о неподходящей сборке движка.

## Lua API

В Lua доступны четыре связанные функции:

```lua
set_start_position_from_smart("pre_basa1")
set_start_position(vector():set(123.0, 4.5, 678.0))
set_start_game_vertex_id(181)
set_start_game_level_id(310937)
```

### `set_start_position_from_smart("smart_name")`

Принимает строку с именем smart terrain. Движок сохраняет это имя в `g_start_position_smart`, а затем при загрузке spawn registry ищет smart, у которого `smart->name_replace()` совпадает с переданной строкой.

Если совпадение найдено, из smart terrain берутся:

- `o_Position`
- `m_tGraphID`
- `m_tNodeID`

После этого новая игра стартует уже с этими значениями.

### `set_start_position(vector)`

Сохраняет мировую позицию стартового спавна в `g_start_position`.

### `set_start_game_vertex_id(id)`

Сохраняет стартовый `game_vertex_id` в `g_start_game_vertex_id`.

### `set_start_game_level_id(id)`

Сохраняет стартовый `level_vertex_id` в `g_start_level_vertex_id`.

Этот метод не был упомянут в исходном запросе игрока, но в коде он есть и для ручного low-level сценария он обязателен.

## Как работает старт через smart terrain

Это основной и самый удобный сценарий.

Последовательность работы такая:

1. Lua вызывает `set_start_position_from_smart("имя_smart")`.
2. В `alife_simulator_script.cpp` имя записывается в `g_start_position_smart`.
3. При загрузке spawn registry функция `CALifeSpawnRegistry::load_spawn_position_from_smart()` проходит по всем spawn-объектам.
4. Если найден `CSE_ALifeSmartZone` с таким же `name_replace()`, движок выставляет:
   - `g_start_level_vertex_id = smart->m_tNodeID`
   - `g_start_game_vertex_id = smart->m_tGraphID`
   - `g_start_position = smart->o_Position`
5. Когда в `CALifeGraphRegistry::update()` создаётся actor с флагом `M_SPAWN_OBJECT_ASPLAYER`, эти значения подставляются в actor server entity.
6. В `setup_current_level()` движок уже использует новый `m_tGraphID` актёра, определяет соответствующий level и вызывает загрузку нужной локации.

Именно поэтому фича убирает лишнюю первую загрузку дефолтной стартовой карты: игра с самого начала открывает уровень, которому принадлежит выбранный smart terrain.

## Как работает ручной старт по координатам

Это более низкоуровневый путь, который подходит для кастомных сценариев, отладки или специальных режимов.

Нужно задать три значения:

```lua
local pos = vector():set(266.99, 0.00, -131.07)

set_start_position(pos)
set_start_game_vertex_id(181)
set_start_game_level_id(310937)
```

Важно: по коду одних `set_start_position(...)` и `set_start_game_vertex_id(...)` недостаточно.

В `CALifeGraphRegistry::update()` стартовая подмена применяется только если одновременно валидны:

- `g_start_game_vertex_id != (u16)-1`
- `g_start_level_vertex_id != (u32)-1`

Если `level_vertex_id` не задан, actor не получит новую стартовую точку, даже если позиция и `game_vertex_id` уже записаны.

## Текущий пример в проекте

Сейчас реальный рабочий сценарий используется в:

- `GlobalWar\gamedata\scripts\ui_mm_faction_select.script`

Меню новой игры делает следующее:

1. пишет выбранные параметры в `axr_main.config`
2. вызывает `read_start_location_coords()`
3. берёт `new_game_map` и записывает его в `start_smart`
4. вызывает `set_start_position_from_smart(start_smart)`
5. запускает новую игру через `self.owner:StartGame()`

Фактически в текущем UI строка для `set_start_position_from_smart(...)` приходит из `new_game_map`.

## Скриптовая цепочка применения

После вызова из меню новая игра проходит через следующую цепочку:

1. `ui_mm_faction_select.script` задаёт стартовый smart.
2. При регистрации актёра `se_actor:on_register()` вызывает `SIMBOARD:fill_start_position()`.
3. `simulation_board:fill_start_position()` из `sim_board.script` отправляет callback `fill_start_position`.
4. В `sim_brain.script` этот callback зарегистрирован через `RegisterScriptCallback`.
5. Параллельно движок во время загрузки spawn-данных вызывает `load_spawn_position_from_smart()` и переносит позицию smart terrain в глобальные стартовые переменные.
6. При создании actor server object `alife_graph_registry.cpp` применяет новые координаты и вершины графа.
7. Затем `setup_current_level()` загружает уже нужную локацию.

Для самой подмены стартовых координат ключевыми являются именно `alife_spawn_registry.cpp` и `alife_graph_registry.cpp`. Lua-цепочка `SIMBOARD` и `sim_brain` относится к сопутствующей логике старта новой игры в проекте и использует тот же выбранный `new_game_map`, но не заменяет собой движковую подмену стартовой позиции.

## Ограничения и нюансы

- Фича относится к созданию новой игры, а не к обычному телепорту уже существующего актёра.
- `set_start_position_from_smart` работает только если переданная строка совпадает с именем smart terrain, которое движок видит как `name_replace()`.
- В практическом смысле это должно быть имя smart-а из spawn/simulation данных, а не произвольная строка.
- Позиция при старте через smart берётся из `smart->o_Position`. Это позиция server object smart terrain, а не любая произвольная точка внутри базы.
- Ручной режим требует корректных `game_vertex_id` и `level_vertex_id`.
- После загрузки нужного уровня `setup_current_level()` сбрасывает `g_start_game_vertex_id` и `g_start_level_vertex_id` обратно в `-1`.
- В коде есть только один глобальный набор стартовых значений. Если переписать их повторно до старта новой игры, будет использовано последнее записанное значение.

## Troubleshooting

### Новая игра стартует в старом месте

Проверьте одно из следующих условий:

- Lua вообще не вызвал `set_start_position_from_smart(...)` или ручной набор функций
- для ручного сценария не был вызван `set_start_game_level_id(...)`
- имя smart terrain не совпало с `name_replace()`

### Старт через smart не сработал

Обычно это значит, что переданная строка не нашлась среди smart terrain в spawn registry. Нужно проверять именно имя smart-а, а не просто название локации или произвольную config-секцию.

### Стартовая локация не переключилась

Если не были выставлены корректные `m_tGraphID` и `m_tNodeID`, `alife_graph_registry.cpp` не сможет подменить старт actor так, чтобы `setup_current_level()` загрузил новый уровень.

### Вызовы из Lua не существуют

В проекте для этого есть явная проверка в `_g.script`. Если `set_start_position`, `set_start_game_vertex_id` или `set_start_position_from_smart` отсутствуют, значит запущена неподходящая сборка движка без нужных экспортов.

### Координаты указаны, но игрок всё равно не появляется в нужной точке

Для ручного сценария проверьте:

- корректен ли сам `vector`
- соответствует ли `game_vertex_id` выбранной локации
- соответствует ли `level_vertex_id` этой же точке

Если один из ID неверный или не задан, стартовая подмена не будет применена корректно.

## Итоги

Система стартового спавна игрока в GlobalWar состоит из двух слоёв:

- Lua задаёт желаемую стартовую точку через smart terrain или вручную через позицию и вершины графа
- движок на этапе загрузки spawn-данных и создания actor применяет эти значения и сразу грузит нужный уровень

Для обычных игровых сценариев удобнее использовать `set_start_position_from_smart("smart_name")`, потому что этот путь автоматически подставляет и позицию, и `game_vertex_id`, и `level_vertex_id`.
