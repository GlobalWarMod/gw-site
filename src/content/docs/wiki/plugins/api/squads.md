---
title: "Plugin API: отряды и смарты"
description: "Изменение отрядов симуляции: создать отряд, убрать, привязать к смарт-террейну, дать приказ идти к цели, перенести, сменить группировку; найти смарт по имени."
sidebar:
  label: "Отряды и смарты"
  order: 61
importedUpdated: 2026-11-18
---

Группа доступна с версии **0.1**.

Изменение отрядов симуляции: создать отряд, убрать, привязать к смарт-террейну, дать приказ идти к цели, перенести, сменить группировку; найти смарт по имени. Читать поля отряда (командир, бойцы, цель, смарт) — группа "[Серверные объекты](../alife/)".

Отряды мода — скрипт-классы (`sim_squad_scripted`), их учёт ведёт Lua-симуляция: `SIMBOARD` (`sim_board.script`), `sim_squad.script`, `sim_tables`. Если плагин создаст отряд в обход неё (`alife_create` с секцией отряда), отряд останется без бойцов и вне учёта. Поэтому `alife_create` секцию отряда отклоняет, а функции этой группы идут через Lua-модуль `gw_plugin_sim.script` теми же вызовами, что и скрипты мода.

Обёртки в `gwp::Plugin` для этой группы нет: плагин зовёт сырые функции через `api()`.

## Общие правила

- Только главный поток; без игры (нет ALife) — `GWP_ERROR_INVALID_STATE` у изменяющих, «нет» у читающих.
- Id отряда и смарта — id серверных объектов (те же, что дают `alife_object_squad`, `alife_squad_smart`, события `squad_on_*`).
- Аргументы движок проверяет до вызова Lua: секция существует и это отряд, `squad` — отряд, `smart` — смарт-террейн, цель — смарт или отряд, группировка известна. Неподходящий объект — `GWP_ERROR_INVALID_ARGUMENT`, id отряда, смарта или цели не в реестре — `GWP_ERROR_NOT_FOUND`. Симуляция ещё не создана (`SIMBOARD` нет) — `GWP_ERROR_INVALID_STATE`.
- Вложенность Lua-вызовов этой группы ограничена 16 (обработчик `squad_on_npc_creation`, который снова зовёт `squad_create`, ...): глубже — `GWP_ERROR_INVALID_STATE`.
- Ошибка внутри Lua (например, в секции отряда указан несуществующий НПС) — `GWP_ERROR_CRASHED` и строка в логе `! [plugin:<id>] <функция>: gw_plugin_sim.<функция>: <текст ошибки>`. Частично созданный отряд при этом может остаться.
- Lua-функции модуля нет (скрипт `gw_plugin_sim.script` удалён или не загрузился) — `GWP_ERROR_NOT_SUPPORTED` и строка `! [plugin:<id>] <функция>: no Lua function 'gw_plugin_sim.<функция>'`.
- Коды, которые возвращает Lua-модуль, движок переводит так: `-2` (`SIMBOARD` ещё нет) и `-3` (симуляция отказала) — `GWP_ERROR_INVALID_STATE`; `-1` (не отряд; у `squad_create` в точке — `alife():create` не создал отряд), `-4` (смарт не на доске, цель не смарт и не отряд) и `-5` (группировки нет у отрядов) — `GWP_ERROR_INVALID_ARGUMENT`; `false` у `squad_remove` и `squad_teleport` — тоже `GWP_ERROR_INVALID_ARGUMENT`.
- Внутри обработчиков `server_object_on_register` / `server_object_on_unregister` и в `on_save` биндера во время записи сейва изменяющие функции отклоняются (`GWP_ERROR_INVALID_STATE`), как `alife_create`.
- Каждое успешное создание с ключом `-addon_debug` пишет `~ [plugin:<id>] squad_create: '<секция>' id=<id>`.

## squad_create

```c
GwpResult squad_create(const GwpPlugin* self, const char* section, GwpObjectId smart,
    const float position[3], uint32_t level_vertex, uint32_t game_vertex, GwpObjectId* out_id);
```

Создаёт отряд секции `section` (секция ltx класса `ON_OFF_S` из `configs\misc\squad_descr\*.ltx`, например `stalker_sim_squad_novice`) вместе с бойцами и пишет его id в `out_id` (может быть `NULL`).

- **На смарте** (`smart` — id смарт-террейна): `SIMBOARD:create_squad(smart, section)` — отряд появляется в точке смарта (центр или точка провайдера Lua `smart_terrain.get_spawn_point` — "[Точки появления отрядов](../../../addons/lua_api/#точки-появления-отрядов)") и сразу ему принадлежит. `position` и вершины не используются. Смарт должен быть на доске симуляции: выключенный смарт (`disabled`) или смарт несвязанного уровня — `GWP_ERROR_INVALID_ARGUMENT`.
- **В точке** (`smart = GWP_INVALID_OBJECT_ID`): отряд и бойцы появляются в `position`, ни к какому смарту не привязаны (дальше — `squad_assign_smart` или `squad_set_target`). Вершины — как у `alife_create`: `GWP_INVALID_LEVEL_VERTEX` / `GWP_INVALID_GAME_VERTEX` значит «взять по позиции на текущем уровне», для другого уровня передайте game vertex.

В обоих случаях каждому бойцу ставятся группа и отношения (`setup_squad_and_group`), отправляется `squad_on_npc_creation(squad, npc, smart)` — в точке аргумент `smart` равен `nil`, — отряд вносится в `sim_tables.registered_squads` своей группировки.

Ошибки: `GWP_ERROR_NOT_FOUND` — нет такой секции или нет смарта с id `smart`; `GWP_ERROR_INVALID_ARGUMENT` — секция не отряд, `smart` не смарт или не на доске, в точке нет `position`, вершины не найти; `GWP_ERROR_INVALID_STATE` — нет игры или свободных id меньше 256 (у каждого бойца ещё и снаряжение — исчерпание id останавливает игру). В последнем случае в лог идёт `! [plugin:<id>] squad_create: '<секция>' refused, fewer than 256 free object ids`.

Отряд выходит в онлайн не сразу, а когда ALife его включит (рядом с актором — на ближайшем проходе). Узнать, что бойцы в онлайне, — биндер (`binder_register`) или событие `npc_on_net_spawn`.

## squad_remove

```c
GwpResult squad_remove(const GwpPlugin* self, GwpObjectId squad);
```

Убирает отряд целиком: `sim_squad.remove_squad` — снимает его из учёта симуляции (`registered_squads`, таблицы офлайн-боя), прячет и удаляет вместе со всеми бойцами. Для каждого удалённого объекта придёт `server_object_on_unregister`; бойцы в онлайне удаляются через сетевые события, на следующем кадре. `alife_release` для отряда отклоняется именно потому, что не делает этого учёта.

## squad_assign_smart и squad_set_target

```c
GwpResult squad_assign_smart(const GwpPlugin* self, GwpObjectId squad, GwpObjectId smart);
GwpResult squad_set_target(const GwpPlugin* self, GwpObjectId squad, GwpObjectId target);
```

**`squad_assign_smart`** — `SIMBOARD:assign_squad_to_smart`: отряд принадлежит смарту и считается в его населении (`population`). `smart = GWP_INVALID_OBJECT_ID` отвязывает. Это не приказ идти: куда отряд пойдёт, решает симуляция. Смарт, которого нет на доске симуляции (выключенный, несвязанный уровень), — `GWP_ERROR_INVALID_ARGUMENT` (Lua молча отложил бы привязку).

**`squad_set_target`** — приказ, который даёт ПДА (`pda_pda_flagger`): `sim_squad.set_target` и сразу `sim_squad.squad_on_update`. Цель — смарт (идти к нему) или отряд (преследовать). Отряд бросает следование за лидером, его цель запоминается в `registered_squads`, смарт-цель получает `on_reach_target`. Симуляция может отказать — тогда `GWP_ERROR_INVALID_STATE`: секция отряда в `sim_tables.ignore` (сюжетные, торговцы) или лидерский отряд. Эти условия проверяются до приказа: `sim_squad.set_target` при них молча ничего не делает. Прочитать цель потом — `alife_squad_assigned_target`.

## squad_teleport

```c
GwpResult squad_teleport(const GwpPlugin* self, GwpObjectId squad, uint32_t game_vertex,
    uint32_t level_vertex, const float position[3]);
```

`TeleportSquad` из `_g.script`: отряд и все его бойцы — в вершину игрового графа любого уровня. Онлайн-бойцы сначала уходят в офлайн и возвращаются обычным переключением, если место рядом с актором. Вершины и позиция — как у `alife_teleport`: `level_vertex = GWP_INVALID_LEVEL_VERTEX` и `position = NULL` берут AI-вершину и точку самой game-вершины.

## Группировка отряда и поиск смарта

```c
uint32_t    squad_community(GwpObjectId squad, char* out, uint32_t cap);
GwpResult   squad_set_community(const GwpPlugin* self, GwpObjectId squad, const char* community);
GwpObjectId smart_find(const char* name);
```

- `squad_community` — `squad:get_squad_community()`: группировка отряда по его `player_id` (`"stalker"`, `"bandit"`, у любого отряда монстров — `"monster"`, ...). Полная длина без нуля, `out` может быть `NULL`; `0` и пустая строка — не отряд или у `player_id` нет группировки. Значение читается на месте, без вызова Lua: та же `squad_community_by_behaviour[squad.player_id]`, что отдаёт метод, при каждом вызове заново (её меняет `squad_set_community`), поэтому функцию можно звать в счётчиках по всем отрядам. Для `player_id` без группировки в лог, как и раньше, пишется строка метода `squad community is 'nil' for player_id [...]`.
- `squad_set_community` — `squad:set_squad_community(community)`: отряд и каждый боец (и онлайн, и офлайн) переходят в группировку. `GWP_ERROR_INVALID_ARGUMENT`: группировки нет в списке движка (Lua на неизвестном имени останавливает игру) или у отрядов (`squad_community_by_behaviour`), отряд монстров (у бойцов-монстров нет группировки персонажа).
- `smart_find` — смарт по имени (`SIMBOARD.smarts_by_names[name]`, имя — `se_smart:name()`, например `"esc_smart_terrain_2_12"`). `GWP_INVALID_OBJECT_ID` — нет такого.

## Отличия от Lua

| | Lua | Plugin API |
|---|---|---|
| отряд в точке | ручной код (`alife():create` + `create_npc` + учёт), как в `ui_debug_main` | `squad_create(..., GWP_INVALID_OBJECT_ID, pos, ...)` делает и учёт |
| нехватка id | проверяет вызывающий (`has_enough_ids(50)` в `sim_squad.create_squad`) | `GWP_ERROR_INVALID_STATE` при < 256 свободных id |
| удалить отряд | `sim_squad.remove_squad(squad)`; `SIMBOARD:remove_squad` только отвязывает от смарта | `squad_remove` = `sim_squad.remove_squad` |
| приказ отклонён | молча | `GWP_ERROR_INVALID_STATE` |
| аргументы | объекты (`se_obj`) | id |

## Пример

Плагин «подкрепление»: когда смарт, за которым он следит, теряет защитников, к нему отправляется новый отряд группировки — на соседнем смарте, если тот свободен, иначе в точке рядом.

```cpp
#include <gwp/gwp.hpp>

class Reinforcements : public gwp::Plugin
{
    GwpObjectId m_home = GWP_INVALID_OBJECT_ID;   // смарт, который защищаем
    GwpObjectId m_staging = GWP_INVALID_OBJECT_ID; // смарт, где собирается подкрепление

    GwpResult on_init() override
    {
        // Смарты ищутся по имени после старта игры: SIMBOARD заполняется при регистрации смартов
        subscribe("alife_on_after_load", [this](const gwp::EventView&) { resolve(); });
        // Своё событие: его отправит Lua или другой плагин, когда защитников станет мало
        subscribe("reinforcements_needed", [this](const gwp::EventView&) { send(); });
        return GWP_OK;
    }

    void resolve()
    {
        m_home = api()->smart_find("esc_smart_terrain_5_7");
        m_staging = api()->smart_find("esc_smart_terrain_6_8");
    }

    void send()
    {
        const GwpEngineApi* a = api();
        if (m_home == GWP_INVALID_OBJECT_ID || m_staging == GWP_INVALID_OBJECT_ID)
            return;

        // Отряд появляется на смарте сбора: точку и вершины берёт сам смарт, позиция не нужна
        GwpObjectId squad = GWP_INVALID_OBJECT_ID;
        const GwpResult created = a->squad_create(self(), "stalker_sim_squad_novice", m_staging,
            nullptr, GWP_INVALID_LEVEL_VERTEX, GWP_INVALID_GAME_VERTEX, &squad);
        if (created != GWP_OK)
        {
            // INVALID_STATE - кончаются id или нет игры; CRASHED - ошибка в Lua (подробности в логе)
            log().warn("reinforcements: squad_create failed: {}", created);
            return;
        }

        // Приказ идти к защищаемому смарту - тот же, что игрок даёт из ПДА
        if (a->squad_set_target(self(), squad, m_home) == GWP_ERROR_INVALID_STATE)
            log().warn("reinforcements: the simulation refused the order for squad {}", squad);
    }
};

GWP_DEFINE_PLUGIN(Reinforcements)
```

## Функции группы

| Функция | Поток | Описание |
|---|---|---|
| `squad_create(self, section, smart, pos, lv, gv, out_id)` | главный | создать отряд с бойцами на смарте или в точке |
| `squad_remove(self, squad)` | главный | убрать отряд с бойцами и учётом симуляции |
| `squad_assign_smart(self, squad, smart)` | главный | привязать к смарту (`GWP_INVALID_OBJECT_ID` — отвязать) |
| `squad_set_target(self, squad, target)` | главный | приказ идти к смарту или преследовать отряд |
| `squad_teleport(self, squad, gv, lv, pos)` | главный | перенести отряд с бойцами в вершину любого уровня |
| `squad_community(squad, out, cap)` | главный | группировка отряда |
| `squad_set_community(self, squad, community)` | главный | сменить группировку отряда и бойцов |
| `smart_find(name)` | главный | смарт по имени; `GWP_INVALID_OBJECT_ID` — нет |

Функции — в конце `GwpEngineApi`, версия 0.1. Проверка наличия группы: `GWP_API_HAS(api, smart_find)`.
