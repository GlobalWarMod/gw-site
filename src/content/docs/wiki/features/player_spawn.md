---
title: "Стартовый спавн игрока"
description: "Lua-функции set_start_position_from_smart, set_start_position, set_start_game_vertex_id, set_start_game_level_id: старт новой игры в нужной точке."
sidebar:
  order: 32
importedUpdated: 2026-11-09
---

## Что это такое

Движок GW экспортирует в Lua функции, которые переопределяют точку старта новой игры. Можно указать smart terrain (игра сразу загрузит нужную локацию) или задать координаты и вершины графа вручную.

Это старт **новой игры**, а не телепорт живого актёра. Стартовать можно с любой позиции и сразу на целевой локации, без лишней загрузки стартового уровня по умолчанию.

## Lua API

```lua
set_start_position_from_smart("pre_basa1")
set_start_position(vector():set(123.0, 4.5, 678.0))
set_start_game_vertex_id(181)
set_start_game_level_id(310937)
```

Все четыре функции глобальные (`xray-16/src/xrGame/alife_simulator_script.cpp`). Хранится один набор стартовых значений: если записать их повторно до старта игры, будет использовано последнее.

| Функция | Что делает |
|---|---|
| `set_start_position_from_smart(name)` | Запоминает имя smart terrain (до 63 символов). При загрузке spawn-данных движок ищет smart с таким `name_replace()` и берёт из него позицию (`o_Position`), `game_vertex_id` (`m_tGraphID`) и `level_vertex_id` (`m_tNodeID`). |
| `set_start_position(vector)` | Мировая позиция старта. |
| `set_start_game_vertex_id(id)` | `game_vertex_id` старта. |
| `set_start_game_level_id(id)` | `level_vertex_id` старта (несмотря на имя функции). Для ручного режима обязателен. |

## Старт через smart terrain

Основной и самый удобный способ: сам подставляет позицию и оба ID.

1. Lua вызывает `set_start_position_from_smart("имя_smart")`.
2. При загрузке spawn registry (`CALifeSpawnRegistry::load_spawn_position_from_smart`) движок находит smart с таким же `name_replace()` и заполняет стартовые значения. Имя после этого сбрасывается.
3. Когда создаётся actor (`CALifeGraphRegistry::update`), стартовые значения подставляются в его server entity.
4. `setup_current_level()` берёт новый `game_vertex_id` актёра и загружает уровень, которому принадлежит smart. После этого `game_vertex_id` и `level_vertex_id` сбрасываются в `-1`.

Имя должно быть именем smart terrain из spawn/simulation-данных, а не названием локации или секции конфига. Позиция берётся из `o_Position` smart terrain, а не из произвольной точки внутри базы.

Если smart с таким именем нет в `all.spawn` (другой набор локаций, удалённый smart), в лог пишется строка, а актёр стартует там, где его ставит spawn:

```
! [ALife] the start smart terrain '<имя>' is not in [<spawn>.spawn]: the actor starts at the position of the spawn
```

## Ручной старт по координатам

Для отладки и кастомных режимов. Нужны все три значения:

```lua
set_start_position(vector():set(266.99, 0.00, -131.07))
set_start_game_vertex_id(181)
set_start_game_level_id(310937)
```

Подмена применяется, только если заданы и `game_vertex_id`, и `level_vertex_id` (оба не равны `-1`). Если задан только `game_vertex_id` и позиция, актёр останется на стартовой точке по умолчанию.

## Пример в проекте

Меню новой игры, `GlobalWar\gamedata\scripts\ui_mm_faction_select.script`:

1. Записывает выбранные параметры в `axr_main.config`.
2. `read_start_location_coords()` берёт `new_game_map` из секции `character_creation` и сохраняет как `start_smart`.
3. Вызывает `set_start_position_from_smart(start_smart)`.
4. Запускает игру через `self.owner:StartGame()`.

Дальше `se_actor:on_register()` вызывает `SIMBOARD:fill_start_position()`, и `sim_board.script` рассылает Lua-callback `fill_start_position` (его обрабатывает `sim_brain.script`). Это сопутствующая логика расстановки отрядов: подмену стартовой позиции делает движок.

## Нюансы

- Смена содержимого (набора аддонов/слотов) сбрасывает стартовые значения: выбор старта относится к игровому графу прошлого набора, и меню нового набора ставит его заново.
- Если вызовов нет, новая игра стартует в точке по умолчанию.
- Если нужных функций нет в Lua, `_g.script` пишет предупреждение: запущена неподходящая сборка движка (в `bin` лежит чужой движок).

## Troubleshooting

**Новая игра стартует в старом месте.** Lua не вызвал `set_start_position_from_smart(...)` или в ручном режиме не вызван `set_start_game_level_id(...)`. Либо имя smart не совпало с `name_replace()` (ищите в логе строку `the start smart terrain ... is not in`).

**Локация не переключилась.** Не заданы корректные `game_vertex_id` и `level_vertex_id`: без обоих подмена не применяется.

**Координаты заданы, но игрок появляется не там.** Проверьте, что `vector` корректен и что `game_vertex_id` и `level_vertex_id` относятся к одной и той же локации.