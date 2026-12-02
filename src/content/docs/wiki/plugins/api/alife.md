---
title: "Plugin API: серверные объекты"
description: "У каждого объекта игры две стороны. Онлайн-объект (gameobject в Lua) существует, пока объект рядом с актором и уровень его обсчитывает: у него есть позиция на сцене, анимации,…"
sidebar:
  label: "Серверные объекты"
  order: 60
importedUpdated: 2026-11-18
---

Группа доступна с версии **0.1**.

У каждого объекта игры две стороны. **Онлайн-объект** (`game_object` в Lua) существует, пока объект рядом с актором и уровень его обсчитывает: у него есть позиция на сцене, анимации, планировщик, с ним работают группы "[Игровые объекты](../objects/)" и "[Состояние НПС](../npc/)". **Серверный объект** ALife (`alife_object(id)` в Lua: `se_stalker`, `se_monster`, `sim_squad_scripted`, `se_smart_terrain`, ...) существует всё время, пока объект есть в игре, — и онлайн, и в офлайне, на любом уровне. Отряды (`sim_squad_scripted`) — только серверные объекты: онлайн-объекта у отряда нет, онлайн выходят его члены.

Функции этой группы работают с серверной стороной: читают поля объектов и перебирают реестр, создают и удаляют объекты, переносят их по игровому графу, переключают онлайн/офлайн и убивают; для объекта в онлайне и в офлайне отвечают одинаково. Отряды и смарты на запись — группа "[Отряды и смарты](../squads/)", игровой граф и уровни — "[Игровой граф, погода и время](../world/)". Id у обеих сторон общий: `npc:id()` в Lua равен `alife_object(npc:id()).id`, поэтому id из событий (`GWP_T_OBJECT`), из биндеров и из `GWP_T_SERVER_OBJECT` (`gwp::EventView::server_object`, события `squad_on_*`) подходят одинаково.

Обёртки в `gwp::Plugin` для этой группы нет: плагин зовёт сырые функции через `api()` (см. "[Пример](#пример)").

## Общие правила

- Объект ищется в реестре ALife по id; онлайн он или нет — не важно.
- Без ALife (главное меню, загрузка до создания симуляции), для `GWP_INVALID_OBJECT_ID` и для id, которого нет в реестре, функции возвращают «нет» своего типа (`GWP_INVALID_OBJECT_ID` для id, у остальных — см. "[Соглашения](#pull-аксессоры-полей-отряда-и-серверного-объекта)") и в лог ничего не пишут.
- Только главный поток. С другого потока — тот же ответ «нет» и `! [alife] <функция> called outside the main thread, ignored`.
- Функции, которые только читают, не принимают `self`: ответ не зависит от того, какой плагин спрашивает. `self` первым аргументом берут только функции, которые меняют игру (см. "[Изменение игры и коды ошибок](../conventions/#изменение-игры-и-коды-ошибок)").

## alife_object_squad

```c
GwpObjectId alife_object_squad(GwpObjectId id);
```

Отряд, в котором состоит объект, — то, что в Lua лежит в `alife_object(id).group_id` (на нём держится `get_object_squad(obj)` из `_g.script`). Работает для сталкеров и монстров: у них на серверной стороне есть поле `group_id`.

`GWP_INVALID_OBJECT_ID` — объект не в отряде (в Lua `group_id == MAX_COUNT_ID_SIZE`), это не сталкер и не монстр (актор, предмет, сам отряд, смарт-террейн) или объекта нет.

## alife_squad_commander

```c
GwpObjectId alife_squad_commander(GwpObjectId squad);
```

Командир отряда — `squad:commander_id()` в Lua: тот же член отряда, которого движок отдаёт скриптам. Командир — обычный член отряда: он может быть в онлайне (тогда с ним работают группы `objects` и `npc`) или в офлайне.

`GWP_INVALID_OBJECT_ID` — в отряде нет членов, `squad` не отряд (например, id самого НПС) или объекта нет.

## Pull-аксессоры полей отряда и серверного объекта

Остальные функции группы читают **Lua-поля se-объекта по требованию** (дизайн плана 16 §4):
отряды мода — скрипт-классы (`sim_squad_scripted`), их состояние лежит в Lua-полях серверного
объекта; эти функции только читают (запись части полей — `alife_field_set`, см. "[Поля по белому списку](#поля-по-белому-списку-alife_field_get-и-alife_field_set)") и возвращают живые значения — настолько же
свежие, как точка в Lua, около микросекунды на поле. Чтение идёт через luabind-обёртку
(`wrap_base`), тот же путь, что и виртуальный диспатч движка; у объекта чистого C++-класса
Lua-поля отсутствуют — возвращается «нет».

```c
GwpObjectId alife_squad_assigned_target(GwpObjectId squad);   /* squad.assigned_target_id */
GwpObjectId alife_squad_current_target(GwpObjectId squad);    /* squad.current_target_id */
GwpObjectId alife_squad_smart(GwpObjectId squad);             /* squad.smart_id */
int32_t     alife_squad_current_action(GwpObjectId squad);    /* squad.current_action (INT32_MIN = nil) */
GwpObjectId alife_squad_script_target(GwpObjectId squad);     /* get_script_target(): id или nil */
int         alife_squad_always_arrived(GwpObjectId squad);    /* squad.always_arrived */
int         alife_squad_is_monster(GwpObjectId squad);        /* is_squad_monster[squad.player_id] */
int         alife_squad_registered(GwpObjectId squad);        /* squad.registered_in_simultaion */
uint32_t    alife_squad_npc_count(GwpObjectId squad);         /* squad:npc_count() */
uint32_t    alife_squad_members(GwpObjectId squad, GwpObjectId* out, uint32_t max); /* squad:squad_members() */
GwpObjectId alife_object_smart(GwpObjectId id);               /* se_obj.m_smart_terrain_id */
int         alife_object_position(GwpObjectId id, float out_xyz[3]);  /* серверная позиция, онлайн или нет */
uint32_t    alife_object_game_vertex(GwpObjectId id);         /* m_tGraphID; 0xFFFFFFFF = нет */
uint32_t    alife_object_level_vertex(GwpObjectId id);        /* m_tNodeID; 0xFFFFFFFF = нет */
int32_t     alife_object_level_id(GwpObjectId id);            /* -1 = нет/невалидная вершина */
uint32_t    alife_object_class_id(GwpObjectId id, char* out, uint32_t cap);  /* CLASS_ID текстом без пробелов; полная длина */
float       alife_smart_arrive_dist(GwpObjectId smart);       /* smart.arrive_dist; -1.f = нет */
uint32_t    alife_smart_owner(GwpObjectId smart, char* out, uint32_t cap);  /* smart.owning_faction; полная длина, 0 = nil */
uint32_t    alife_smart_targets(GwpObjectId smart, GwpObjectId* out, uint32_t max); /* ключи smart.target_smarts; полное число */
int         alife_smart_global_position(GwpObjectId smart, float out_xyz[3]); /* smart.global_position; 0 = nil */
```

Соглашения: `GWP_INVALID_OBJECT_ID`/`0`/`-1`/`INT32_MIN` — «нет» для своего типа ответа;
`alife_squad_script_target` **вызывает Lua-метод** при каждом обращении (без кэша) — число вызовов
влияет на общий поток `math.random` сейва, потребитель обязан сохранять паритет с Lua-режимом
(пример — нативный эвалюатор `reached_task_location` в `gw_npc`, TTL 0); ошибка метода — ответ
`GWP_INVALID_OBJECT_ID` и строка `! [alife] alife_squad_script_target: get_script_target: <текст ошибки>`;
`alife_object_class_id` отдаёт стабильный id класса (`CLASS_ID`) текстом («SMRTTRRN»/«ON_OFF_S»/«S_ACTOR»),
а не имя скрипт-класса — имена закрыты в object_factory, id класса один-в-один соответствует классу и
лежит в сейвах.

`alife_object_class_id` — та же форма, что у `object_class_id` онлайн-объекта (группа
"[Игровые объекты](../objects/#object_class_id)"),
но для серверного объекта, онлайн или офлайн:

- текст — до 8 символов **без пробелов-заполнителей**: движок хранит id класса как 8 байт и дополняет
  короткие пробелами (`"S_ACTOR "`), функция их отрезает (`"S_ACTOR"`) — сравнивайте с именем без пробелов;
- текст копируется в `out` с завершающим нулём и обрезается до `cap - 1` символов;
- результат — **полная длина** текста без нуля, даже если `out` мал; `0` — объекта нет (в `out` тогда `""`);
- `out` может быть `NULL` (с `cap = 0`) — только узнать длину;
- буфер `GWP_CLASS_ID_SIZE` (9 байт) вмещает любой id класса с нулём, поэтому длину заранее спрашивать не нужно.

```cpp
// Отряды, смарты и прочие серверные объекты различаются по id класса: он тот же, что лежит в сейве.
// GWP_CLASS_ID_SIZE вмещает любой id класса с завершающим нулём - обрезки не бывает.
char cls[GWP_CLASS_ID_SIZE];
if (m_api->alife_object_class_id(id, cls, sizeof(cls)) == 0)
    return; // объекта уже нет в реестре ALife
// Сравниваем с текстом без пробелов: "ON_OFF_S" - отряд (sim_squad_scripted).
const bool is_squad = std::strcmp(cls, "ON_OFF_S") == 0;
```

Первый потребитель — нативный эвалюатор `reached_task_location` плагина `gw_npc` (план 16, A3).

### Поля смарта: владелец, цели, глобальная позиция

Три читателя Lua-полей смарт-террейна (`se_smart_terrain`, id класса `SMRTTRRN`), которые пишет
`sim_smart.script`. Смарт ищется как серверный объект, онлайн он или нет — не важно. Для объекта, который
не смарт-террейн скрипт-класса, и для отсутствующего объекта ответ — «нет» функции.

- `alife_smart_owner` — `smart.owning_faction`, группировка-владелец (`"stalker"`, `"dolg"`, ...). У смарта
  без владельца Lua хранит строку `"none"` (`sim_smart.reset_owner`) — функция так и возвращает текст `"none"`.
  До первого апдейта смарта поле равно `nil` — ответ `0` и `""` в `out`; скрипты читают его как
  `smart.owning_faction or "none"`, поэтому для плагина `0` и `"none"` означают одно и то же: владельца нет.
  Текст копируется в `out` с завершающим нулём и обрезается до `cap - 1`; результат — полная длина текста
  (`out = NULL`, `cap = 0` — только длина).
- `alife_smart_targets` — ключи таблицы `smart.target_smarts` (`{[id смарта] = true}`, её заполняет
  `sim_smart.set_targets`): только ключи-числа в диапазоне id объекта (0..65534) с истинным для Lua значением.
  Порядок — по возрастанию id (у `pairs` Lua порядка нет, а плагину нужен одинаковый ответ). В `out` пишется
  не больше `max`, результат — полное число целей (`out = NULL`, `max = 0` — только число). Счётчик
  `smart.target_smart_count` отдельно не читается: `set_targets` пересчитывает его сам.
- `alife_smart_global_position` — `smart.global_position`: позиция смарта в общем пространстве всех уровней
  (серверная позиция плюс смещение уровня из `sim_tables.level_offsets`, `sim_smart.get_smart_global_position`).
  `1` и вектор в `out_xyz`; `0` и `out_xyz` не тронут, пока поле `nil` (до первого апдейта смарта).

```c
#include <gwp/gwp_api.h>
#include <string.h>

/* Кусок скоринга целей в духе gm_find_tardets_for_smarts.find_targets: насколько смарт `other`
   интересен смарту `smart` как цель. Возвращает 0, если other не годится, иначе вес (больше - лучше). */
static float score_target(const GwpEngineApi* api, GwpObjectId smart, GwpObjectId other)
{
    char owner[64];
    float a[3], b[3];
    float dx, dy, dz, dist_sqr, priority;
    GwpObjectId targets[64];
    uint32_t count, i;

    /* Функции добавлены в конец GwpEngineApi: движок без них не заполнит слоты, поэтому сначала
       проверяем наличие последней из трёх (GWP_API_HAS сравнивает размер таблицы движка) */
    if (!GWP_API_HAS(api, alife_smart_global_position))
        return 0.f;

    /* Владелец. 0 - поле ещё nil (смарт не обновлялся) или это не смарт; для скриптов это тоже "none",
       поэтому сводим оба случая к одному тексту. Буфер 64 байта больше любого имени группировки;
       если бы имя не влезло, текст обрезался бы до 63 символов, а результат показал бы полную длину */
    if (api->alife_smart_owner(other, owner, sizeof(owner)) == 0)
        strcpy(owner, "none");
    priority = strcmp(owner, "none") == 0 ? 2.f : 1.f; /* свободный смарт захватить проще */

    /* Глобальная позиция появляется на первом апдейте смарта. Lua в этом случае сам зовёт
       get_smart_global_position; плагин без неё расстояние не посчитает и просто пропускает смарт */
    if (!api->alife_smart_global_position(smart, a) || !api->alife_smart_global_position(other, b))
        return 0.f;

    /* other уже нацелен на нас - отвечаем ему: бонус к приоритету (other.target_smarts[smart.id] в Lua).
       set_targets держит меньше 10 целей, буфера на 64 хватает; если бы целей было больше, в буфере
       оказались бы первые 64 id по возрастанию, а count показал бы полное число */
    count = api->alife_smart_targets(other, targets, 64);
    for (i = 0; i < count && i < 64; ++i)
    {
        if (targets[i] == smart)
        {
            priority += 7.f;
            break;
        }
    }

    /* Квадрат расстояния, как distance_to_sqr в Lua: корень для сравнения не нужен */
    dx = a[0] - b[0];
    dy = a[1] - b[1];
    dz = a[2] - b[2];
    dist_sqr = dx * dx + dy * dy + dz * dz;
    return priority / (dist_sqr + 1.f); /* +1: смарт сам себе или совпадающие точки не дают деления на 0 */
}
```

Первый потребитель — нативный `find_targets` плагина `gw_eoc` (план 28, E3.5).

### Отряд в симуляции: alife_squad_registered

```c
int alife_squad_registered(GwpObjectId squad);
```

`squad.registered_in_simultaion` (имя поля — как в скриптах, с опечаткой) с истинностью Lua: `1` — отряд
учитывается симуляцией, `0` — поле `nil` или `false`. Поле ставит `init_squad` в конструкторе
`sim_squad_scripted` (кроме отрядов с группировкой `"trader"` и `"monster"` в этот момент), пишут `sim_squad`
и `sim_brain`, снимает `remove_squad`; в сейв оно не попадает. Все счётчики гарнизона `sim_smart`
(`npc_count`, `squad_count`, `get_squad_count_without_unique`, ...) пропускают отряды без этого флага, поэтому
нативный счётчик должен проверять его так же. `0` и для объекта, которого нет, который не отряд (id класса
`ON_OFF_S`), и для отряда чистого C++-класса.

Значение живое: функция читает поле при каждом вызове, кэшировать его в плагине нельзя — события на его
смену нет.

```c
#include <gwp/gwp_api.h>
#include <string.h>

/* Сколько бойцов у группировки `faction` в пассивных отрядах из списка `squads` - то же, что
   sim_smart.npc_count(faction) считает по отрядам смарта: отряд в симуляции, current_action == 1
   (стоит в смарте) и его группировка совпадает. Возвращает 0, если движок старый. */
static uint32_t passive_npc_count(const GwpEngineApi* api, const GwpObjectId* squads, uint32_t count,
    const char* faction)
{
    char community[64];
    uint32_t total = 0, i;

    /* alife_squad_registered - последний слот таблицы: движок без неё не заполнит слот,
       поэтому до первого вызова проверяем, что таблица движка его содержит */
    if (!GWP_API_HAS(api, alife_squad_registered))
        return 0;

    for (i = 0; i < count; ++i)
    {
        /* Отряд вне симуляции (например, торговец или отряд после remove_squad) Lua не считает */
        if (!api->alife_squad_registered(squads[i]))
            continue;
        /* current_action: 1 - стоит в смарте, 0 - идёт к цели, INT32_MIN - nil (ещё нет действия) */
        if (api->alife_squad_current_action(squads[i]) != 1)
            continue;
        /* squad_community читает squad_community_by_behaviour[player_id] без вызова Lua; 0 - не отряд или
           у player_id нет группировки. 64 байта больше любого имени группировки */
        if (api->squad_community(squads[i], community, sizeof(community)) == 0 ||
            strcmp(community, faction) != 0)
            continue;
        total += api->alife_squad_npc_count(squads[i]); /* squad:npc_count() */
    }
    return total;
}
```

Первый потребитель — нативные счётчики гарнизона плагина `gw_eoc` (план 28, E3.3).

### Много отрядов за один вызов: alife_squads_state

```c
typedef struct GwpSquadState
{
    uint32_t size;          /* вход (первый элемент): sizeof(GwpSquadState) плагина; выход: сколько байт заполнил движок */
    uint32_t found;         /* 1 - отряд в ALife; 0 - объекта нет или это не отряд: остальные поля - "нет" */
    int32_t level_id;       /* GWP_SQUAD_STATE_LEVEL: как alife_object_level_id; -1 - нет */
    uint32_t npc_count;     /* GWP_SQUAD_STATE_NPC_COUNT: как alife_squad_npc_count; 0 - нет */
    int32_t current_action; /* GWP_SQUAD_STATE_ACTION: как alife_squad_current_action; INT32_MIN - nil или нет */
    int32_t registered;     /* GWP_SQUAD_STATE_REGISTERED: как alife_squad_registered (1 / 0) */
} GwpSquadState;

GwpResult alife_squads_state(const GwpObjectId* ids, uint32_t count, GwpSquadState* out, uint32_t stride,
    uint32_t fields);
```

Те же поля, что у аксессоров выше, но для многих отрядов за один вызов. Каждый аксессор отдельно ищет объект в
реестре ALife (дерево `xr_map`, при обходе тысячи отрядов почти каждый поиск — промах кэша) и приводит его к своему
классу; Lua-поля — ещё и приведение к Lua-объекту. `alife_squads_state` делает на отряд **один** поиск, одно приведение
и одно обращение к Lua-объекту (только если запрошено Lua-поле). Нужна там, где плагин обходит все отряды на каждом
тике: первый потребитель — снимок счётчиков уровней `gw_eoc` (план 52, E4.4), который раньше звал три аксессора на отряд.

- `out[i]` — состояние `ids[i]`. Элементы лежат через `stride` байт: для обычного массива `stride =
  sizeof(GwpSquadState)`, для своей структуры, в которой `GwpSquadState` — первое поле, — её `sizeof`.
- `fields` — какие поля читать (биты `GWP_SQUAD_STATE_*`). Незапрошенное поле содержит своё «нет». Дешёвые поля без
  Lua — `LEVEL` и `NPC_COUNT`; `ACTION` и `REGISTERED` читают Lua-поля отряда (одно чтение таблицы на поле).
- Каждое поле — **ровно ответ своего аксессора** для отряда (те же правила `nil`, истинности Lua и невалидной вершины).
  Объекта нет или это не отряд (id класса не `ON_OFF_S`) — `found = 0`, все поля «нет», вызов идёт дальше.
- Размер структуры — как у прочих структур с `size`: плагин пишет свой `sizeof(GwpSquadState)` **в первый элемент**,
  движок заполняет в каждом элементе `min(size, свой sizeof)` байт и пишет это число в `size` каждого элемента. Плагин,
  собранный с более длинной структурой (поля будущей версии), видит по `size`, что хвост не заполнен.
- Ничего не меняет и Lua не вызывает (только читает поля), поэтому порядок вызова относительно других чтений не важен.

Коды (при ошибке не пишется ничего):

| Код | Когда |
|---|---|
| `GWP_OK` | заполнены все `count` элементов; `count = 0` — делать нечего |
| `GWP_ERROR_NOT_SUPPORTED` | в `fields` неизвестный бит (поле более поздней версии) |
| `GWP_ERROR_INVALID_ARGUMENT` | `ids` или `out` равен `NULL`; `out[0].size` меньше полей `size` и `found` (8 байт); `stride` меньше `out[0].size` |
| `GWP_ERROR_INVALID_STATE` | нет ALife (главное меню, загрузка до создания симуляции) |
| `GWP_ERROR_NOT_MAIN_THREAD` | вызов не с главного потока (и строка `! [alife] alife_squads_state called outside the main thread, ignored`) |

```cpp
#include <gwp/gwp_api.h>

#include <unordered_map>
#include <vector>

// Сколько бойцов идёт к цели (current_action == 0) на каждом уровне - по списку отрядов `squads`.
// Новый движок: один вызов alife_squads_state на весь список. Старый движок: по аксессору на поле, как раньше.
std::unordered_map<int32_t, uint32_t> moving_npc_by_level(const GwpEngineApi* api,
    const std::vector<GwpObjectId>& squads)
{
    std::unordered_map<int32_t, uint32_t> result;
    // Функция добавлена в конец GwpEngineApi: движок старше неё слот не заполнит, поэтому сначала проверяем
    // размер таблицы движка (GWP_API_HAS). Без неё - прежний путь: три поиска объекта на отряд
    if (!GWP_API_HAS(api, alife_squads_state))
    {
        for (const GwpObjectId squad : squads)
        {
            const int32_t level = api->alife_object_level_id(squad);
            if (level >= 0 && api->alife_squad_current_action(squad) == 0)
                result[level] += api->alife_squad_npc_count(squad);
        }
        return result;
    }
    if (squads.empty())
        return result;

    // Массив держим снаружи цикла тиков (здесь - локальный ради краткости): выделение памяти на каждый тик дороже
    // самого вызова. Размер структуры плагина - в первый элемент: движок заполнит не больше этих байт
    std::vector<GwpSquadState> states(squads.size());
    states[0].size = sizeof(GwpSquadState);
    // Только нужные поля: registered не нужен - на него ушло бы лишнее чтение Lua на каждый отряд
    const uint32_t fields = GWP_SQUAD_STATE_LEVEL | GWP_SQUAD_STATE_NPC_COUNT | GWP_SQUAD_STATE_ACTION;
    if (api->alife_squads_state(squads.data(), static_cast<uint32_t>(squads.size()), states.data(),
            sizeof(GwpSquadState), fields) != GWP_OK)
        return result; // нет игры, другой поток или ошибка аргументов: ничего не записано

    for (const GwpSquadState& state : states)
    {
        // found = 0 (отряд уже удалён) даёт level_id = -1 - отдельная проверка found здесь не нужна
        if (state.level_id >= 0 && state.current_action == 0)
            result[state.level_id] += state.npc_count;
    }
    return result;
}
```

## Поля по белому списку: alife_field_get и alife_field_set

```c
GwpResult alife_field_get(GwpObjectId id, uint32_t field, GwpValue* out);
GwpResult alife_field_set(const GwpPlugin* self, GwpObjectId id, uint32_t field, const GwpValue* value);
```

Общий доступ к Lua-полям отрядов (`sim_squad_scripted`, id класса `ON_OFF_S`) и смартов (`se_smart_terrain`,
`SMRTTRRN`) вместо отдельной функции на каждое поле (план 31, §4.2). Поле задаётся номером `GWP_FIELD_*`: номер
определяет имя Lua-поля, его тип и класс объекта. Номера не переиспользуются, новые версии только добавляют их, поэтому
новое поле — это новая константа, а не новый слот таблицы.

- **Чтение** — как точка в Lua (около микросекунды), онлайн объект или нет. Значение живое: кэшировать его в плагине
  нельзя, событий на смену этих полей нет.
- **Запись** — только у полей с пометкой rw, и это **чистое присваивание** `squad.field = value`: ни одна Lua-функция
  мода не вызывается, больше ничего не меняется, скрипты увидят новое значение при следующем чтении. Поэтому
  записываемы только поля, у которых в Lua присваивание и есть всё изменение. Поля с побочными эффектами — только
  чтение: владельца смарта меняют Lua-функции `sim_smart.set_owner` / `reset_owner` (поле, метка на карте, состояние
  владельцев плагина `gw_eoc` — экспорт `gw_eoc.smart_owner_set` и событие `gw_eoc_smart_owner_changed`; новость и
  приоритеты — `sim_smart.apply_owner`; таблица `sim_smart.smart_owners` теперь только зеркало для чтения; их зовут
  через `script_call`), смарт отряда — `squad_assign_smart` (группа "[Отряды и смарты](../squads/)"),
  регистрацию в симуляции — функции `sim_squad`; `idle_time` и `max_population` приходят из ltx.

| Константа | Lua-поле | Класс | Тип значения | Доступ | Что это |
|---|---|---|---|---|---|
| `GWP_FIELD_SQUAD_SCRIPTED_TARGET` (1) | `scripted_target` | отряд | `GWP_T_STRING` | rw | цель по сценарию: `"actor"`, имя смарта или `""`; её читает `get_script_target` |
| `GWP_FIELD_SQUAD_ARRIVE_TIME` (2) | `arrive_time` | отряд | `GWP_T_INT`, игровые мс | rw | когда отряд прибыл (CTime в Lua); не сохраняется |
| `GWP_FIELD_SQUAD_WAIT_TIME` (3) | `wait_time` | отряд | `GWP_T_NUMBER`, игровые секунды | rw | сколько ждать после прибытия (`math.random(10, 60)`) |
| `GWP_FIELD_SQUAD_ASSIGNED_TARGET` (4) | `assigned_target_id` | отряд | `GWP_T_SERVER_OBJECT` | rw | назначенная цель (смарт, отряд, актор) |
| `GWP_FIELD_SQUAD_COMBAT_TARGET` (5) | `combat_target_id` | отряд | `GWP_T_SERVER_OBJECT` | rw | противник офлайн-боя (`sim_combat_manager`) |
| `GWP_FIELD_SQUAD_CURRENT_ACTION` (6) | `current_action` | отряд | `GWP_T_INT` | rw | `0` — идёт к цели, `1` — стоит у неё; `nil` — действия нет |
| `GWP_FIELD_SMART_TARGETS` (7) | `target_smarts` | смарт | `GWP_T_ARRAY` из `GWP_T_SERVER_OBJECT` | rw | цели атаки `{[id смарта] = true}` (`sim_smart.set_targets`) |
| `GWP_FIELD_SMART_MAX_POPULATION` (8) | `max_population` | смарт | `GWP_T_NUMBER` | r | лимит отрядов смарта (из `simulation_objects_props.ltx`) |
| `GWP_FIELD_SQUAD_CURRENT_TARGET` (9) | `current_target_id` | отряд | `GWP_T_SERVER_OBJECT` | rw | цель, у которой отряд стоит |
| `GWP_FIELD_SQUAD_LATEST_TARGET` (10) | `latest_target_id` | отряд | `GWP_T_SERVER_OBJECT` | rw | последняя назначенная цель (`generic_update`) |
| `GWP_FIELD_SQUAD_STAY_TIME` (11) | `stay_time` | отряд | `GWP_T_INT`, игровые мс | rw | с какого момента отряд стоит у цели (CTime в Lua) |
| `GWP_FIELD_SQUAD_IDLE_TIME` (12) | `idle_time` | отряд | `GWP_T_NUMBER`, игровые секунды | r | сколько стоять у цели (ltx или случайно при создании) |
| `GWP_FIELD_SQUAD_LOCKED` (13) | `__lock` | отряд | `GWP_T_BOOL` | rw | `generic_update` больше не ищет цель (ставится, когда цели нет) |
| `GWP_FIELD_SQUAD_REGISTERED` (14) | `registered_in_simultaion` | отряд | `GWP_T_BOOL` | r | отряд учитывается симуляцией (как `alife_squad_registered`, но `nil` и `false` различаются) |
| `GWP_FIELD_SQUAD_SMART` (15) | `smart_id` | отряд | `GWP_T_SERVER_OBJECT` | r | смарт отряда; меняет `squad_assign_smart` |
| `GWP_FIELD_SQUAD_DISABLED` (16) | `disabled` | отряд | `GWP_T_BOOL` | r | отряд выключен из симуляции (уровень не связан с уровнем актора) |
| `GWP_FIELD_SMART_OWNER` (17) | `owning_faction` | смарт | `GWP_T_STRING` | r | группировка-владелец, `"none"` — без владельца (как `alife_smart_owner`) |
| `GWP_FIELD_SMART_DISABLED` (18) | `disabled` | смарт | `GWP_T_BOOL` | r | смарт выключен |
| `GWP_FIELD_SQUAD_RUSH_TO_TARGET` (19) | `rush_to_target` | отряд | `GWP_T_BOOL` | rw | бойцы бегут к цели (`sim_squad` ставит `current_action == 0`; читают `xr_reach_task` и диалоги) |
| `GWP_FIELD_SQUAD_PROTECT` (20) | `protect` | отряд | `GWP_T_BOOL` | rw | отряд послан защищать цель; по прибытии Lua ставит `nil` |
| `GWP_FIELD_SQUAD_DIST_TO_ACTOR` (21) | `dist_to_actor` | отряд | `GWP_T_NUMBER`, метры | rw | расстояние до актора, его обновляет апдейт отряда; читают квесты (`task_functor`) и `get_help_target_id` |
| `GWP_FIELD_SQUAD_META_COMBAT_SMART` (22) | `meta_combat_smart_id` | отряд | `GWP_T_SERVER_OBJECT` | rw | смарт мета-боя с упакованным гарнизоном (`sim_offline_control`); `nil` — боя нет |

**Чтение** (`alife_field_get`):

- `nil` в Lua — `GWP_T_NIL` и `GWP_OK`.
- Значение другого типа (в поле id лежит строка, в поле времени — число) — тоже `GWP_T_NIL`, а в лог один раз на поле
  пишется `! [alife] alife_field_get: field <номер> (<имя>) of object <id> holds a Lua <тип>, answered as nil (logged once)`.
- Id — число Lua `0..65534` без дробной части (`0` — актор, это валидный id).
- Время — CTime Lua, переведённый в игровые миллисекунды: та же шкала, что у `game_time_ms` (группа
  "[Таймеры](../timers/)"). `diffSec` из Lua — это
  `(game_time_ms() - value) / 1000.0`.
- Строка и элементы массива живут до следующего вызова `alife_field_get` (любого плагина): нужно дольше — копируйте.
- `GWP_FIELD_SMART_TARGETS` — ключи таблицы с истинным для Lua значением, только id объектов, по возрастанию (как
  `alife_smart_targets`); пустая таблица — массив из 0 элементов.

**Запись** (`alife_field_set`):

| Тип поля | Что принимается | `GWP_T_NIL` |
|---|---|---|
| строка | `GWP_T_STRING` до 1 МиБ (`ptr = NULL`, `len = 0` — тоже `nil`) | `nil` |
| время | `GWP_T_INT` ≥ 0, игровые мс: в поле кладётся новый CTime | `nil` |
| число | `GWP_T_NUMBER` (конечное) или `GWP_T_INT` | `nil` |
| id | `GWP_T_SERVER_OBJECT` или `GWP_T_OBJECT` с id объекта, который есть в ALife | `nil` |
| `current_action` | `GWP_T_INT` `0` или `1` | `nil` |
| логическое | `GWP_T_BOOL` | `nil` |
| `target_smarts` | `GWP_T_ARRAY` до 4096 id смартов, которые есть в ALife (повторы допустимы) | таблица очищается |

`target_smarts` меняется **на месте**: в той же таблице остаются ровно ключи массива со значением `true`. Другой
Lua-код может держать ссылку на эту таблицу, а `sim_smart.set_targets` обходит её без проверки на `nil`, поэтому поле
никогда не становится `nil`. Если таблицы ещё нет (смарт не обновлялся), создаётся новая.

**Коды** (обе функции):

| Код | Когда |
|---|---|
| `GWP_ERROR_NOT_SUPPORTED` | неизвестный номер поля (поле более поздней версии) |
| `GWP_ERROR_ACCESS_DENIED` | запись поля только для чтения |
| `GWP_ERROR_NOT_FOUND` | объекта с таким id нет в ALife (и `GWP_INVALID_OBJECT_ID`) |
| `GWP_ERROR_INVALID_ARGUMENT` | объект другого класса (поле отряда у смарта) или чистого C++-класса (Lua-полей нет); `out` / `value` равен `NULL`; значение не того типа или вне диапазона; ненулевой `reserved` |
| `GWP_ERROR_INVALID_STATE` | нет игры; для записи ещё и внутри `server_object_on_register` / `_on_unregister` и в `on_save` биндера во время сейва (тот же запрет, что у остальных изменяющих функций группы, см. "[События регистрации](#события-регистрации)") |
| `GWP_ERROR_CRASHED` | присваивание в Lua вызвало ошибку (строка в логе `! [plugin:<id>] alife_field_set: field ...`) |
| `GWP_ERROR_NOT_MAIN_THREAD` | вызов не с главного потока |

При `-addon_debug` каждая отклонённая запись пишет причину: `~ [plugin:<id>] alife_field_set: <причина>`.

```cpp
#include <gwp/gwp.hpp>

// Кусок нативного апдейта отряда (план E1): отряд дошёл до назначенной цели. Lua делает то же самое в
// sim_squad_scripted:specific_update - current_target_id = assigned_target_id, current_action = 1,
// stay_time = game.get_game_time(). Здесь это три чистых присваивания полей: Lua-функции не вызываются,
// поэтому всё, что в Lua идёт рядом (on_after_reach смарта), плагин делает сам или зовёт через script_call.
// Возвращает false, если движок старый или отряда уже нет.
static bool mark_arrived(const GwpEngineApi* api, const GwpPlugin* self, GwpObjectId squad)
{
    // Функции добавлены в конец GwpEngineApi: движок без них не заполнит слоты
    if (!GWP_API_HAS(api, alife_field_set))
        return false;

    // Читаем назначенную цель. GWP_T_NIL - цели нет (поле nil): отряду некуда "прибывать"
    GwpValue target{};
    if (api->alife_field_get(squad, GWP_FIELD_SQUAD_ASSIGNED_TARGET, &target) != GWP_OK ||
        target.type != GWP_T_SERVER_OBJECT)
        return false;

    // current_target_id = assigned_target_id: то же значение, тот же тип GWP_T_SERVER_OBJECT
    if (api->alife_field_set(self, squad, GWP_FIELD_SQUAD_CURRENT_TARGET, &target) != GWP_OK)
        return false; // INVALID_STATE - внутри события реестра или сейва: попробуем на следующем апдейте

    // current_action = 1 (стоит у цели). Любое другое число - INVALID_ARGUMENT
    GwpValue action{};
    action.type = GWP_T_INT;
    action.u.i = 1;
    api->alife_field_set(self, squad, GWP_FIELD_SQUAD_CURRENT_ACTION, &action);

    // stay_time = сейчас. В поле ляжет новый CTime: Lua потом сравнит его через diffSec с idle_time
    GwpValue stay{};
    stay.type = GWP_T_INT;
    stay.u.i = static_cast<int64_t>(api->game_time_ms());
    api->alife_field_set(self, squad, GWP_FIELD_SQUAD_STAY_TIME, &stay);
    return true;
}

// Истекло ли ожидание у цели (условие sim_squad_scripted:generic_update: stay_time + idle_time).
// Нет stay_time (nil) - отряд ещё не стоял: ожидание не начиналось, считаем его истёкшим, как Lua.
static bool stay_elapsed(const GwpEngineApi* api, GwpObjectId squad)
{
    GwpValue stay{}, idle{};
    if (api->alife_field_get(squad, GWP_FIELD_SQUAD_STAY_TIME, &stay) != GWP_OK || stay.type != GWP_T_INT)
        return true;
    if (api->alife_field_get(squad, GWP_FIELD_SQUAD_IDLE_TIME, &idle) != GWP_OK || idle.type != GWP_T_NUMBER)
        return true;
    // diffSec в Lua = (сейчас - stay_time) в секундах; обе величины в игровых миллисекундах
    const double waited_s = static_cast<double>(api->game_time_ms() - static_cast<uint64_t>(stay.u.i)) / 1000.0;
    return waited_s >= idle.u.n;
}
```

```cpp
// Цели атаки смарта: прочитать, убрать одну, записать обратно (то, что set_targets делает с
// smart.target_smarts[id] = nil). Таблица меняется на месте: ссылки на неё в Lua остаются верными.
static void drop_target(const GwpEngineApi* api, const GwpPlugin* self, GwpObjectId smart, GwpObjectId target)
{
    GwpValue targets{};
    if (api->alife_field_get(smart, GWP_FIELD_SMART_TARGETS, &targets) != GWP_OK || targets.type != GWP_T_ARRAY)
        return; // не смарт, нет игры или таблицы ещё нет (смарт не обновлялся)

    // Элементы ответа живут до следующего alife_field_get: копируем, прежде чем звать что-то ещё
    GwpValue kept[64];
    uint32_t count = 0;
    for (uint32_t i = 0; i < targets.u.a.count && count < 64; ++i)
    {
        if (targets.u.a.items[i].u.id != target)
            kept[count++] = targets.u.a.items[i]; // GWP_T_SERVER_OBJECT, reserved = 0
    }

    // Массив: каждый элемент - id смарта, который есть в ALife, иначе запись целиком отклоняется (INVALID_ARGUMENT)
    GwpValue value{};
    value.type = GWP_T_ARRAY;
    value.u.a.items = count ? kept : nullptr;
    value.u.a.count = count;
    api->alife_field_set(self, smart, GWP_FIELD_SMART_TARGETS, &value);
}
```

## Хук офлайн-апдейта: alife_update_hook_*

```c
typedef int (*GwpAlifeUpdateFn)(void* user, GwpObjectId id, uint32_t phase);

GwpUpdateHookId alife_update_hook_register(const GwpPlugin* self, const char* class_id, GwpAlifeUpdateFn fn,
    void* user, uint32_t mode);
GwpResult alife_update_hook_set_mode(const GwpPlugin* self, GwpUpdateHookId hook, uint32_t mode);
GwpResult alife_update_hook_unregister(const GwpPlugin* self, GwpUpdateHookId hook);
```

Плагин берёт на себя **офлайн-апдейт** всех отрядов (`class_id = "ON_OFF_S"`) или всех смартов (`"SMRTTRRN"`) — тот,
что планировщик ALife (`CALifeScheduleRegistry`) делает по очереди для объектов в офлайне (план 31, §4.4). Без хука
планировщик зовёт виртуальный `update()` объекта: luabind-обёртка вызывает Lua-апдейт класса
(`sim_squad_scripted:update` / `se_smart_terrain:update`), а тот первым делом — C++-апдейт класса
(`cse_alife_online_offline_group.update(self)`: мозг и позиция отряда; у смарта C++-апдейт пустой). Онлайн-объекты
хук не видит: онлайн-смарт обновляет его Lua-биндер, онлайн-отряд планировщик не обновляет вовсе.

| Режим | Что происходит на апдейте объекта |
|---|---|
| `GWP_UPDATE_LUA` (0) | как без хука: Lua-апдейт, `fn` не вызывается. Хук зарегистрирован, но ничего не стоит |
| `GWP_UPDATE_NATIVE` (1) | `fn(id, GWP_UPDATE_PHASE_QUERY)`: ответ `GWP_UPDATE_HANDLE` (1) — C++-апдейт класса, затем `fn(id, GWP_UPDATE_PHASE_RUN)`, Lua-апдейт **не выполняется**; любой другой ответ (`GWP_UPDATE_FALLBACK` (0), мусор, падение `fn`) — обычный Lua-апдейт |
| `GWP_UPDATE_SHADOW` (2) | обычный Lua-апдейт, затем `fn(id, GWP_UPDATE_PHASE_SHADOW)`: плагин только смотрит (сверка своего решения с Lua) |

Правила:

- **Один хук на класс** (на любой плагин): второй `alife_update_hook_register` того же класса отклоняется. Другие
  классы (сталкеры, монстры) не поддерживаются: у них нет Lua-апдейта, который можно заменить.
- **Ответ QUERY — только по именам.** Апдейт забирает лишь `GWP_UPDATE_HANDLE` (1); всё остальное, включая 0 и
  незаполненный ответ, — `GWP_UPDATE_FALLBACK` (0). Возвращайте и сравнивайте `GWP_UPDATE_HANDLE` /
  `GWP_UPDATE_FALLBACK`, а не литералы `0` / `1` и не истинность: так ошибка в плагине отдаёт апдейт Lua, а не
  забирает его.
- **Фаза QUERY ничего не меняет** — только решает «беру / не беру». Работа — в фазе RUN, она идёт уже после C++-апдейта
  класса (позиция и мозг отряда свежие).
- **Отряд без бойцов** в режиме `NATIVE` всегда получает Lua-апдейт, `fn` не спрашивается: Lua сам освобождает пустой
  отряд (`remove_squad`) или пропускает уже освобождённый (`__gw_released`).
- **Бюджет кадра.** `fn` выполняется внутри прохода планировщика ALife и его бюджета кадра (план «spread» по кадрам):
  время `fn` считается так же, как раньше время Lua-апдейта, и тяжёлый `fn` сократит число объектов за кадр. Держите
  QUERY дешёвым (решение по своим данным, без вызовов Lua). Объект, освобождённый в этом апдейте, удаляется только после
  прохода: его id в `fn` ещё валиден, функции API на него уже отвечают «нет объекта».
- **Падение.** `fn` вызывается под той же защитой, что обработчики событий и биндеры: падение останавливает плагин
  целиком (его хуки снимаются, объекты снова получают Lua-апдейт). Объект, на котором упал QUERY, в этот раз получает
  Lua-апдейт; упавший RUN оставляет объект без остатка апдейта на этот раз (C++-часть уже выполнена).
- **Смена режима из `fn`** применяется со следующего апдейта. Хук, снятый в QUERY, больше не вызывается: объект получает
  Lua-апдейт.
- **Без хука — прежняя цена**: планировщик проверяет один счётчик активных хуков (режимы `NATIVE` и `SHADOW`), хук в
  режиме `LUA` тоже ничего не стоит.
- **Поток.** `fn` вызывается только на потоке игровой логики (главном в смысле API, см.
  "[Потоки](../conventions/#потоки)"), из прохода
  планировщика ALife. Функции API из `fn` — по обычным правилам главного потока.
- **Пропуск времени.** Пока движок догоняет офлайн-движение после скачка часов (сон, быстрое перемещение,
  `game_time_advance`; см. "[Пропуск времени](../world/#пропуск-времени-догонка-шагами)"),
  он на каждом шаге-тике сам вызывает C++-апдейт каждого офлайн-отряда (цель через `get_current_task` и движение)
  **без хука и без Lua-апдейта класса**: `fn` в шагах не вызывается, смарты в шагах не обновляются. Плагин, который
  забрал апдейт (`NATIVE`), делает свою часть работы за пропуск сам — в обработчике события `alife_on_time_skip_step`
  на шаге с `tick = true` (так делает `gw_eoc`). После догонки хук снова вызывается по очереди планировщика.
- **Отряд, только что ушедший в офлайн**, получает плановый апдейт сразу, в ближайшей части прохода ALife, а не в свою
  очередь (она пришла бы через десятки секунд и позже): хук в этом апдейте вызывается как обычно.

Коды и отказы:

| Функция | Отказ | Когда |
|---|---|---|
| `alife_update_hook_register` | `GWP_INVALID_UPDATE_HOOK_ID` и строка `! [plugin:<id>] alife_update_hook_register: ...` | `self` или `fn` равен `NULL`; класс не `ON_OFF_S` / `SMRTTRRN` (`class '<класс>' is not supported`); класс занят (`class <класс> is taken by addon '<id>'`); неизвестный режим или бит флагов (`GWP_MODE_FLAGS_MASK`, как у "[Планировщика НПС](../goap/#аргумент-mode-режим-и-флаги)") |
| `alife_update_hook_set_mode` | `GWP_ERROR_NOT_FOUND` / `GWP_ERROR_ACCESS_DENIED` / `GWP_ERROR_NOT_SUPPORTED` | нет такого хука / хук другого плагина / неизвестный режим или бит флагов |
| `alife_update_hook_unregister` | `GWP_ERROR_NOT_FOUND` / `GWP_ERROR_ACCESS_DENIED` | нет такого хука / хук другого плагина |

Регистрация и смена режима пишут в лог `* [plugin:<id>] alife update hook #<n>: class <класс>, mode <режим>` и
`... mode <было> -> <стало>`. Счётчики хуков (`queries`, `handled`, `fallbacks`, `shadows`, время `fn`) печатает
консольная команда `callback_list`.

```cpp
#include <gwp/gwp.hpp>

// Нативный офлайн-апдейт смарта (план 31, E3.7-б): плагин сам делает то, что делал
// se_smart_terrain:update для офлайн-смарта, и возвращает в Lua только то, что знать не может.
class SmartUpdate : public gwp::Plugin
{
    GwpUpdateHookId m_hook = GWP_INVALID_UPDATE_HOOK_ID;

    GwpResult on_init() override
    {
        // Хук - в конце GwpEngineApi: на старом движке его нет, тогда работает прежний Lua-апдейт
        if (!GWP_API_HAS(api(), alife_update_hook_unregister))
            return GWP_OK;
        // Сначала SHADOW: Lua работает как раньше, плагин сверяет свои решения с Lua по логу.
        // В NATIVE переключаем по своему cvar, без перезапуска (alife_update_hook_set_mode)
        m_hook = api()->alife_update_hook_register(self(), "SMRTTRRN", &SmartUpdate::thunk, this, GWP_UPDATE_SHADOW);
        if (m_hook == GWP_INVALID_UPDATE_HOOK_ID)
            log().warn("smart update hook refused (see the line above)"); // класс занят другим плагином
        return GWP_OK;
    }

    // Движок зовёт статическую функцию C ABI: переходим в объект плагина через user
    static int GWP_CALL thunk(void* user, GwpObjectId id, uint32_t phase)
    {
        return static_cast<SmartUpdate*>(user)->on_smart_update(id, phase);
    }

    int on_smart_update(GwpObjectId smart, uint32_t phase)
    {
        if (phase == GWP_UPDATE_PHASE_QUERY)
        {
            // Только решение, без изменений мира. Ответ - именем: апдейт забирает лишь GWP_UPDATE_HANDLE,
            // любое другое значение (в том числе 0) движок считает GWP_UPDATE_FALLBACK.
            // Выключенный смарт показывает метку на карте (self:show()),
            // это контент Lua: отдаём такой апдейт Lua
            GwpValue disabled{};
            if (api()->alife_field_get(smart, GWP_FIELD_SMART_DISABLED, &disabled) == GWP_OK &&
                disabled.type == GWP_T_BOOL && disabled.u.b)
                return GWP_UPDATE_FALLBACK;
            return GWP_UPDATE_HANDLE;
        }
        if (phase == GWP_UPDATE_PHASE_RUN)
        {
            // C++-апдейт класса уже выполнен движком, Lua-апдейт пропущен: здесь - работа плагина
            // (решения спавна, таймеры, цели), применение контента - через script_call Lua-функций
            evaluate(smart);
            return GWP_UPDATE_FALLBACK; // ответ RUN движок не читает
        }
        // GWP_UPDATE_PHASE_SHADOW: Lua уже отработал; считаем своё решение и только сравниваем
        compare_with_lua(smart);
        return GWP_UPDATE_FALLBACK; // ответ SHADOW движок тоже не читает
    }

    void evaluate(GwpObjectId) { /* ... */ }
    void compare_with_lua(GwpObjectId) { /* ... */ }

    void on_unload() override
    {
        // Хуки плагина движок снимает и сам; явное снятие - чтобы смарты сразу вернулись к Lua
        if (m_hook != GWP_INVALID_UPDATE_HOOK_ID)
            api()->alife_update_hook_unregister(self(), m_hook);
    }
};

GWP_DEFINE_PLUGIN(SmartUpdate)
```

## Чтение и перебор объектов

```c
int         alife_present(void);
uint32_t    alife_free_ids(void);
int         alife_object_exists(GwpObjectId id);
uint32_t    alife_object_section(GwpObjectId id, char* out, uint32_t cap);
uint32_t    alife_object_name(GwpObjectId id, char* out, uint32_t cap);
GwpObjectId alife_object_parent(GwpObjectId id);
int         alife_object_online(GwpObjectId id);
int         alife_object_alive(GwpObjectId id);
uint32_t    alife_object_community(GwpObjectId id, char* out, uint32_t cap);
int32_t     alife_object_rank(GwpObjectId id);
GwpObjectId alife_object_by_name(const char* name);
uint32_t    alife_objects(GwpObjectId* out, uint32_t max, const GwpAlifeFilter* filter);
```

- `alife_present` — симуляция создана и загружена (идёт игра). Без неё все функции группы отвечают «нет».
- `alife_free_ids` — сколько свободных id объектов (`alife():get_free_ids()`). Когда id кончаются, движок останавливает игру, поэтому спавн отклоняется, пока их меньше 64 (отряды — меньше 256).
- `alife_object_exists` — id есть в реестре ALife.
- `alife_object_section` / `alife_object_name` — секция ltx и уникальное имя (`se_obj:name()`: имя из редактора уровня или `<секция><id>` для заспавненных, `"esc_smart_terrain_2_12"`, `"wpn_ak74_13075"`). Строки — `(out, cap)`: результат — полная длина без нуля, `out` может быть `NULL`.
- `alife_object_parent` — кто держит объект в инвентаре или ящике (`se_obj.parent_id`); `GWP_INVALID_OBJECT_ID` — объект лежит в мире.
- `alife_object_online` / `alife_object_alive` — объект сейчас в онлайне (`se_obj.online`); живое существо (`se_obj:alive()`, `0` для всего, что не существо).
- `alife_object_community` / `alife_object_rank` — `se_obj:community()` и `se_obj:rank()` сталкера и актора. У монстра есть ранг, но нет группировки. «Нет» — `0` / `INT32_MIN`.
- `alife_object_by_name` — объект по уникальному имени (`alife():object(name)` в Lua). Это перебор всего реестра: для редкого поиска, не в каждом кадре.
- `alife_objects` — id объектов, прошедших фильтр, по возрастанию id. В `out` пишется не больше `max`, результат — сколько прошло всего (`out = NULL` — только число). Тоже перебор всего реестра (десятки тысяч объектов, около миллисекунды), замена Lua-циклу `for id = 1, 65534 do alife_object(id) ... end`.

Фильтр `GwpAlifeFilter` (`NULL` — все объекты):

```c
GwpAlifeFilter filter = {0};           // обнулить, затем заполнить нужное
filter.size = sizeof(filter);          // поля могут дописываться в новых версиях
filter.flags = GWP_ALIFE_STALKER | GWP_ALIFE_ALIVE | GWP_ALIFE_OFFLINE;
filter.level_id = -1;                  // -1 - любой уровень
filter.section_mask = "sim_default_*"; // '*' и '?', без учёта регистра; NULL - любая секция
filter.class_id = NULL;                // текст class id ("AI_STL_S"), пробелы в конце не важны; NULL - любой
```

| Флаг | Объект |
|---|---|
| `GWP_ALIFE_STALKER` | сталкер |
| `GWP_ALIFE_MONSTER` | монстр (существо, не сталкер и не актор) |
| `GWP_ALIFE_ACTOR` | актор |
| `GWP_ALIFE_ITEM` | предмет инвентаря (на земле или в инвентаре) |
| `GWP_ALIFE_SQUAD` | отряд |
| `GWP_ALIFE_SMART` | смарт-террейн |
| `GWP_ALIFE_ONLINE` / `GWP_ALIFE_OFFLINE` | сейчас в онлайне / в офлайне |
| `GWP_ALIFE_ALIVE` / `GWP_ALIFE_DEAD` | живое / мёртвое существо (только существа) |
| `GWP_ALIFE_NO_PARENT` | лежит в мире, не в инвентаре и не в ящике |

Флаги вида (первые шесть) объединяются через «или»: объект проходит, если он любого из отмеченных видов; без флагов вида проходят все. Флаги состояния должны выполняться все. `level_id` — уровень game-вершины объекта (id уровня — см. `level_id_by_name` группы `world`). Неизвестный флаг или ненулевой `reserved` — результат `0` и одна строка в логе `! [alife] alife_objects: unknown filter flags ...`.

## Story-объекты

```c
GwpObjectId story_object_id(const char* name);
uint32_t    object_story_id(GwpObjectId id, char* out, uint32_t cap);
```

Story id мода — **Lua-реестр** `story_objects.script`: имя → id объекта, его заполняют `se_*:on_register` из custom data `[story_object]` объекта и строк `story_id` секций, плюс динамические story id `axr_dynamic_spawn`. Функции зовут `get_story_object_id(name)` / `get_object_story_id(id)` из `_g.script`, то есть отвечают ровно как Lua.

Числовой story id движка (`alife():story_object(n)`, таблица `[story_ids]` в game.ltx) скрипты мода не используют, и этот реестр с ним не совпадает — поэтому API его не отдаёт.

- `story_object_id` — id объекта с таким story-именем; `GWP_INVALID_OBJECT_ID` — нет.
- `object_story_id` — story-имя объекта; полная длина без нуля, `0` — у объекта его нет.

Реестр не сохраняется: он заново строится при регистрации объектов и после загрузки сейва полон к событию `alife_on_after_load`.

## Спавн: alife_create

```c
GwpResult alife_create(const GwpPlugin* self, const char* section, const float position[3],
    uint32_t level_vertex, uint32_t game_vertex, GwpObjectId parent, GwpObjectId* out_id);
GwpResult alife_create_ammo(const GwpPlugin* self, const char* section, const float position[3],
    uint32_t level_vertex, uint32_t game_vertex, GwpObjectId parent, uint32_t count, GwpObjectId* out_id);
```

Создаёт объект, как `alife():create(section, pos, lvid, gvid, parent)` в Lua, и пишет его id в `out_id` (может быть `NULL`).

- **Где.** `position` — точка; `NULL` допустим только с `parent` (берётся место владельца). `level_vertex` / `game_vertex` = `GWP_INVALID_LEVEL_VERTEX` / `GWP_INVALID_GAME_VERTEX` — взять по позиции на **текущем** уровне (AI-вершина под точкой и её game vertex); с `parent` — вершины владельца. Для другого уровня передайте game vertex (AI-вершина возьмётся из неё, если не задана). Точка вне AI-графа без вершин — `GWP_ERROR_INVALID_ARGUMENT`.
- **Кому.** `parent` — персонаж (актор, сталкер, торговец) или ящик, онлайн или офлайн: предмет появится у него в инвентаре. Тогда объект должен быть предметом. `GWP_INVALID_OBJECT_ID` — в мире.
- **Когда в онлайне.** Серверный объект есть сразу после вызова: id годится для функций этой группы, придёт `server_object_on_register`. Игровой (онлайн) объект появляется **через кадры**: объект рядом с актором включит ALife на ближайшем проходе, предмет онлайн-владельца — сетевое обновление. Узнать момент — `on_spawn` биндера (`binder_register` с маской, которая покрывает секцию) или функции группы `objects` (`object_exists`) на следующих кадрах. Пример — "[ниже](#пример-спавн-и-появление-в-онлайне)".
- **Патроны.** `alife_create_ammo` — пачка с `count` патронами (`alife():create_ammo`), `count` от 1 до `box_size` секции; иначе, как и для секции, которая не пачка патронов, — `GWP_ERROR_INVALID_ARGUMENT` (Lua на слишком большом `count` падает).

Ошибки: `GWP_ERROR_NOT_FOUND` — нет секции или у неё нет серверного класса; `GWP_ERROR_INVALID_ARGUMENT` — плохой владелец, предмет-не-предмет у владельца, секция отряда (отряды — `squad_create`, иначе отряд останется пустым и вне учёта симуляции), не найти вершины; `GWP_ERROR_INVALID_STATE` — нет игры, свободных id меньше 64, вызов из обработчика `server_object_on_register` / `_on_unregister`. Ключ `-addon_debug` пишет каждый спавн: `~ [plugin:<id>] alife_create: '<секция>' id=<id>`.

## Удаление: alife_release

```c
GwpResult alife_release(const GwpPlugin* self, GwpObjectId id);
```

Убирает объект из игры (`alife():release(se_obj, true)`). Офлайн-объект уходит сразу, его `server_object_on_unregister` приходит внутри вызова. Онлайн-объект уничтожается через сетевое событие (`GE_DESTROY`): серверный объект ещё есть до следующего кадра, событие придёт тогда. Предметы в инвентаре удаляются вместе с владельцем.

Отклоняется (`GWP_ERROR_INVALID_ARGUMENT`): актор, отряд (только `squad_remove` — он чистит учёт симуляции), смарт-террейн (на нём держатся `SIMBOARD` и логика его обитателей). `GWP_ERROR_NOT_FOUND` — нет объекта; `GWP_ERROR_INVALID_STATE` — нет игры или вызов из обработчика событий регистрации.

## Перенос: alife_teleport

```c
GwpResult alife_teleport(const GwpPlugin* self, GwpObjectId id, uint32_t game_vertex,
    uint32_t level_vertex, const float position[3]);
```

Переносит объект симуляции в вершину игрового графа **любого уровня**: `TeleportObject` из `_g.script` — сбрасывает кэши вершин скриптов (`db.offline_objects`, `db.spawned_vertex_by_id`) и зовёт `alife():teleport_object`. Онлайн-объект сначала уходит в офлайн и возвращается обычным переключением, если новое место рядом с актором. `level_vertex = GWP_INVALID_LEVEL_VERTEX` — AI-вершина самой game-вершины; `position = NULL` — её точка (`graph_vertex_position`).

Межуровневый перенос **актора** не поддержан (`GWP_ERROR_NOT_SUPPORTED`): это смена уровня, её API не даёт; на своём уровне актора переносит `object_teleport` группы [world](../world/#перенос-объекта-и-камера-актора). `GWP_ERROR_INVALID_ARGUMENT` — предмет в инвентаре, отряд или боец отряда (`squad_teleport` переносит отряд с бойцами; боец, перенесённый отдельно, жил бы отдельно от отряда), плохая вершина. Ошибка внутри Lua-функции `TeleportObject` — `GWP_ERROR_CRASHED` (текст ошибки — в логе).

## Онлайн и офлайн

```c
GwpResult alife_set_switch_online(const GwpPlugin* self, GwpObjectId id, int value);
GwpResult alife_set_switch_offline(const GwpPlugin* self, GwpObjectId id, int value);
GwpResult alife_switch_offline(const GwpPlugin* self, GwpObjectId id);
```

- `alife_set_switch_online` / `_offline` — может ли переключатель ALife выводить объект в онлайн / уводить в офлайн (`alife():set_switch_online(id, value)` / `set_switch_offline`). По умолчанию оба разрешены; само переключение случается на ближайшем проходе переключателя, по расстоянию до актора.
- `alife_switch_offline` — увести онлайн-объект в офлайн прямо сейчас (так делает движок при телепорте; отряд уводит и бойцов). Игровой объект уничтожается через сетевые события. На следующем проходе объект вернётся, если рядом с актором, — чтобы удержать его в офлайне, сначала `alife_set_switch_online(id, 0)`. Так Lua убирает онлайн-отряд перед удалением (`force_release_alife_object`).

Отклоняются с `GWP_ERROR_INVALID_ARGUMENT` все три функции для актора, предмета в инвентаре и бойца отряда: отряд переключает бойцов сам и ждёт, что у каждого бойца оба флага включены (движок проверяет это в `try_switch_online` / `try_switch_offline`), — ставьте флаги и переключайте сам отряд. `alife_switch_offline` для офлайн-объекта — `GWP_ERROR_INVALID_STATE`; объекта нет в реестре — `GWP_ERROR_NOT_FOUND`.

**Правило для Lua-классов серверных объектов (аддоны и моды).** Методы `can_switch_online`, `can_switch_offline` и
`keep_saved_data_anyway` скрипт-класса (`se_stalker`, `se_item`, `sim_squad_scripted` и другие наследники из
`class_registrator.script`) должны **только читать** и отвечать: не менять мир, не спавнить, не считать вызовы. Проход
переключателя ALife спрашивает их не на каждом проходе и не всегда оба: `keep_saved_data_anyway` — только когда у
объекта есть сохранённые клиентские данные; из пары `can_switch_*` первым спрашивается тот, что нужен по расстоянию до
актора, и второй часто не спрашивается вовсе; метод, который Lua-класс не переопределял, движок отвечает своей
C++-версией без вызова Lua. Метод с побочным эффектом поэтому будет вызываться реже, чем раньше, и не в том порядке.
Чтобы запретить или разрешить переключение, ставьте флаги (`alife_set_switch_online` / `_offline`, в Lua —
`alife():set_switch_online` / `set_switch_offline`) или отвечайте из метода по своему состоянию.

## Убийство: object_kill

```c
GwpResult object_kill(const GwpPlugin* self, GwpObjectId id, GwpObjectId who);
```

Убивает существо обычным путём смерти движка; `who` — убийца (`GWP_INVALID_OBJECT_ID` — сам объект).

- **Онлайн** — `obj:kill(who)` в Lua: событие смерти идёт через сеть, дальше всё как при смерти от пули — события `npc_on_death_callback` / `monster_on_death_callback`, Lua-колбэки, труп, серверный `on_death`. Для актора `actor_on_before_death` может смерть отменить; в режиме бога — `GWP_ERROR_INVALID_STATE` (Lua молча ничего не делает).
- **Офлайн** — здоровье обнуляется там, где объект стоит (как `se_obj:kill()` в скриптах мода), и дальше то, что делает сервер при смерти: `on_death` серверного объекта — Lua `se_stalker:on_death` / `se_monster:on_death`, `squad_on_npc_death`, смарт освобождает место. Труп остаётся на месте со всем инвентарём. Колбэков онлайн-объектов (`npc_on_death_callback`) нет: онлайн-объекта нет. `alife():kill_entity` (смерть офлайн-боя) здесь не используется: на существе с предметами он останавливает игру и переносит труп в точку смерти.
- **Убийца** онлайн-жертвы — только онлайн-объект: сервер ищет убийцу среди онлайн-сущностей и без него смерть не проводит. Офлайн-`who` заменяется самой жертвой.

`GWP_ERROR_INVALID_ARGUMENT` — не существо (или существо, у которого нет офлайна, например ворона); `GWP_ERROR_INVALID_STATE` — уже мёртв или объект выходит в онлайн прямо сейчас (на сервере онлайн, игрового объекта ещё нет).

## События регистрации

| Событие | Аргументы | Когда |
|---|---|---|
| `server_object_on_register` | `SERVER_OBJECT` id, `STRING` секция, `STRING` class id | объект зарегистрирован в ALife, сразу после его `on_register` (Lua-биндер `se_*` уже отработал): спавн, бойцы отряда, а при загрузке сейва и новой игре — каждый объект, между `alife_on_load` и `alife_on_after_load` |
| `server_object_on_unregister` | то же | объект уходит из ALife (`alife_release`, `alife():release`, уничтожение онлайн-объекта, удаление лишнего объекта симуляцией): до его `on_unregister`, пока объект ещё в реестрах и функции группы на него отвечают; дети — раньше родителя |

Class id — текст до 8 символов без пробелов-заполнителей (`"AI_STL_S"`, `"ON_OFF_S"`, `"S_ACTOR"`), та же форма, что у `alife_object_class_id` и `object_class_id`. Выход в меню, загрузка другого сейва и смена уровня `server_object_on_unregister` не дают: ALife уничтожается целиком (`alife_on_end`). События отправляются, только если у них есть подписчики, — при загрузке сейва это десятки тысяч вызовов, держите обработчик дешёвым (фильтр по секции или классу в начале).

Внутри обработчиков этих событий изменять реестр нельзя: `alife_create`, `alife_create_ammo`, `alife_release`, перенос, переключение, `object_kill` и изменяющие функции группы `squads` возвращают `GWP_ERROR_INVALID_STATE` — движок в этот момент может перебирать реестр (цикл регистрации при загрузке). Lua-подписчиков это касается тоже: `alife():create`, `create_ammo`, `release`, `register`, `clone_weapon` внутри этих событий пишут ошибку скрипта и ничего не делают (`create` возвращает `nil`).

Так же (`GWP_ERROR_INVALID_STATE`, в логе `! [plugin:<id>] <функция>: refused inside binder on_save while the game is being saved`) отклоняются все эти функции, вызванные из `on_save` биндера во время записи сейва: поток ALife в этот момент собирается, см. "[Биндеры объектов: состояние объекта в сейве](../binders/#состояние-объекта-в-сейве)". Lua из `on_save` движок здесь не останавливает — не вызывайте из него спавн и удаление.

Ещё две особенности момента события: пачка патронов, заспавненная в офлайн, приходит в `server_object_on_register` ещё полной — число патронов `alife_create_ammo` ставит сразу после регистрации; у предмета, выданного в онлайн-инвентарь, в этот момент ещё нет родителя (`alife_object_parent` — `GWP_INVALID_OBJECT_ID`), он придёт с сетевым событием. Нужна реакция — отложите её: [таймер](../timers/) с нулевой задержкой или флаг до `level_on_frame`.

## Отличия от Lua

| | Lua | Plugin API |
|---|---|---|
| отряд объекта | `alife_object(id).group_id`; «нет отряда» — `MAX_COUNT_ID_SIZE` (65535) | `alife_object_squad(id)`; «нет отряда» — `GWP_INVALID_OBJECT_ID` (то же число `0xFFFF`) |
| командир пустого отряда | `squad:commander_id()` — `65535` | `GWP_INVALID_OBJECT_ID` |
| сам объект | `alife_object(id)` — таблица-объект со всеми полями | только отдельные поля через функции группы (отряд, командир, поля отряда, позиция, вершины, класс) |
| перебор объектов | `for id = 1, 65534 do local se = alife_object(id) ... end` или `alife():iterate_objects(f)` | `alife_objects(out, max, filter)` с фильтром по виду, состоянию, уровню, секции, классу |
| спавн с плохой секцией | падение игры (`Cannot find item with section`) | `GWP_ERROR_NOT_FOUND` |
| нехватка id | падение игры (`Not enough IDs`), если вызывающий не проверил `has_enough_ids` | `GWP_ERROR_INVALID_STATE` при < 64 свободных id |
| `create_ammo` с `count` больше пачки | падение (`THROW`) | `GWP_ERROR_INVALID_ARGUMENT` |
| release отряда / смарта | проходит, учёт `SIMBOARD` расходится | отклоняется: `squad_remove` для отряда |
| `set_switch_online` с плохим id | `VERIFY` / обращение к `nullptr` | `GWP_ERROR_NOT_FOUND` |
| убийство в офлайне | `se_obj:kill()` — без `on_death`, Lua-учёт не знает о смерти; `alife():kill_entity` — падает на существе с предметами | `object_kill` — здоровье в ноль и `on_death` сервера, труп на месте |
| story id | `get_story_object_id(name)` / `get_object_story_id(id)` | `story_object_id` / `object_story_id` — те же Lua-функции |

## Пример

Кусок `RadioInHeli::compute` из официального плагина `GlobalWar/addons/gw_npc` (см. "[Планировщик НПС](../goap/#пример-gw_npc-и-eva_npc_vs_heli)"): вызвать вертолёт по рации может только командир отряда. То же условие в Lua — `get_radio_squad_snapshot` в `axr_radio_in_heli.script`.

```cpp
// НПС должен быть в отряде и быть его командиром. Обе функции смотрят на серверные объекты,
// поэтому ответ верен, даже если часть отряда сейчас в офлайне.
const GwpObjectId squad = m_api->alife_object_squad(npc);
if (squad == GWP_INVALID_OBJECT_ID || m_api->alife_squad_commander(squad) != npc)
    return false;
```

## Пример: спавн и появление в онлайне

Плагин «тайник»: по своему событию кладёт аптечку и пачку патронов в ящик-тайник по его story-имени, а рядом с актором спавнит бочку и взрывает её, как только она появится в онлайне. Показывает, как дождаться онлайн-объекта после `alife_create`: серверный объект есть сразу, игровой — через кадры, его приход ловит биндер.

```cpp
#include <gwp/gwp.hpp>

#include <unordered_set>

class Stash : public gwp::Plugin
{
    // id бочек, которые мы заспавнили и ждём в онлайне: биндер видит ВСЕ бочки этой секции,
    // а взорвать нужно только наши
    std::unordered_set<GwpObjectId> m_pending;

    GwpResult on_init() override
    {
        subscribe("stash_fill", [this](const gwp::EventView&) { fill(); });

        // Биндер по маске секции: on_spawn придёт для каждой онлайн-бочки, наши - среди них.
        // Раньше биндера объект в онлайне не используют: до on_spawn его игровой стороны нет
        static const GwpBinderVTable vtable = make_vtable();
        api()->binder_register(self(), nullptr, "explosive_barrel", &vtable, this);
        return GWP_OK;
    }

    static GwpBinderVTable make_vtable()
    {
        GwpBinderVTable v{};
        v.size = sizeof(v);
        v.on_spawn = [](void* user, GwpObjectId id, const char*) { static_cast<Stash*>(user)->on_barrel(id); };
        return v;
    }

    void fill()
    {
        const GwpEngineApi* a = api();
        // Ящик ищется по story-имени из Lua-реестра story_objects (custom data [story_object] ящика)
        const GwpObjectId box = a->story_object_id("esc_stash_box");
        if (box == GWP_INVALID_OBJECT_ID)
            return;

        // В инвентарь ящика: позиция и вершины берутся у владельца (position = NULL)
        a->alife_create(self(), "medkit", nullptr, GWP_INVALID_LEVEL_VERTEX, GWP_INVALID_GAME_VERTEX, box, nullptr);
        // Неполная пачка: count не больше box_size секции, иначе GWP_ERROR_INVALID_ARGUMENT
        a->alife_create_ammo(self(), "ammo_9x18_fmj", nullptr, GWP_INVALID_LEVEL_VERTEX, GWP_INVALID_GAME_VERTEX,
            box, 12, nullptr);

        // Бочка в двух метрах перед актором: вершины по позиции на текущем уровне
        float pos[3], dir[3];
        if (!a->object_position(a->actor_id(), pos) || !a->object_direction(a->actor_id(), dir))
            return;
        pos[0] += dir[0] * 2.f;
        pos[2] += dir[2] * 2.f;
        GwpObjectId barrel = GWP_INVALID_OBJECT_ID;
        const GwpResult r = a->alife_create(self(), "explosive_barrel", pos, GWP_INVALID_LEVEL_VERTEX,
            GWP_INVALID_GAME_VERTEX, GWP_INVALID_OBJECT_ID, &barrel);
        if (r == GWP_OK)
            m_pending.insert(barrel); // серверный объект уже есть, ждём игровой
        else
            log().warn("stash: barrel spawn failed: {}", r); // INVALID_ARGUMENT: точка вне AI-графа
    }

    void on_barrel(GwpObjectId id)
    {
        // Чужая бочка - не наша забота; наша вышла в онлайн - взрываем
        if (m_pending.erase(id))
            api()->object_explode(self(), id);
    }
};

GWP_DEFINE_PLUGIN(Stash)
```

## Функции группы

| Функция | Поток | Описание |
|---|---|---|
| `alife_object_squad(id)` | главный | отряд сталкера или монстра; `GWP_INVALID_OBJECT_ID` — не в отряде или не сталкер/монстр |
| `alife_squad_commander(squad)` | главный | командир отряда; `GWP_INVALID_OBJECT_ID` — пустой отряд или не отряд |
| `alife_squad_assigned_target(squad)` | главный | Lua-поле `assigned_target_id`; «нет» — `GWP_INVALID_OBJECT_ID` |
| `alife_squad_current_target(squad)` | главный | Lua-поле `current_target_id` |
| `alife_squad_smart(squad)` | главный | Lua-поле `smart_id` |
| `alife_squad_current_action(squad)` | главный | Lua-поле `current_action`; `INT32_MIN` = nil |
| `alife_squad_script_target(squad)` | главный | вызывает `squad:get_script_target()`; id или «нет» (без кэша — паритет ГСЧ на потребителе) |
| `alife_squad_always_arrived(squad)` | главный | Lua-поле `always_arrived` (истинность Lua) |
| `alife_squad_is_monster(squad)` | главный | `is_squad_monster[squad.player_id]` |
| `alife_squad_registered(squad)` | главный | Lua-поле `registered_in_simultaion` (истинность Lua); 0 — `nil`/`false` или не отряд |
| `alife_squad_npc_count(squad)` | главный | `squad:npc_count()`; 0 — не отряд |
| `alife_squad_members(squad, out, max)` | главный | id бойцов в порядке `for k in squad:squad_members()` (по возрастанию id, командир первый), в `out` не больше `max`; результат — полное число бойцов (`out = NULL`, `max = 0` — только число); 0 — не отряд |
| `alife_object_smart(id)` | главный | `m_smart_terrain_id` сталкера/монстра; «нет смарта» — `GWP_INVALID_OBJECT_ID` |
| `alife_object_position(id, out)` | главный | серверная позиция (3 float); 0 — не удалось |
| `alife_object_game_vertex(id)` | главный | game-vertex se-объекта; `0xFFFFFFFF` = нет |
| `alife_object_level_vertex(id)` | главный | level-vertex se-объекта; `0xFFFFFFFF` = нет |
| `alife_object_level_id(id)` | главный | id уровня вершины; `-1` = нет/невалидно |
| `alife_object_class_id(id, out, cap)` | главный | id класса текстом без пробелов-заполнителей в `out` (обрезка до `cap - 1`, `GWP_CLASS_ID_SIZE` вмещает любой); результат — полная длина, `0` — нет объекта; `out = NULL` — только длина |
| `alife_smart_arrive_dist(smart)` | главный | `smart.arrive_dist` из ltx; `-1.f` = нет |
| `alife_smart_owner(smart, out, cap)` | главный | `smart.owning_faction` текстом (`"none"` — без владельца); результат — полная длина, `0` — поле `nil` или не смарт; `out = NULL` — только длина |
| `alife_smart_targets(smart, out, max)` | главный | id целей из `smart.target_smarts` по возрастанию, в `out` не больше `max`; результат — полное число; 0 — нет целей или не смарт |
| `alife_smart_global_position(smart, out)` | главный | `smart.global_position` (3 float); 0 — поле `nil` (до первого апдейта) или не смарт, `out` не тронут |
| `alife_squads_state(ids, count, out, stride, fields)` | главный | поля `GWP_SQUAD_STATE_*` (уровень, число бойцов, `current_action`, `registered_in_simultaion`) многих отрядов за один вызов: один поиск объекта на отряд; ответ каждого поля — как у его аксессора |
| `alife_field_get(id, field, out)` | главный | Lua-поле отряда или смарта по белому списку `GWP_FIELD_*` в `GwpValue`; `GWP_T_NIL` — `nil` |
| `alife_field_set(self, id, field, value)` | главный | чистое присваивание Lua-поля с пометкой rw; Lua-функции не вызываются |
| `alife_update_hook_register(self, class_id, fn, user, mode)` | главный | офлайн-апдейт всех отрядов (`ON_OFF_S`) или смартов (`SMRTTRRN`) через плагин: `LUA` / `NATIVE` / `SHADOW`; один хук на класс |
| `alife_update_hook_set_mode(self, hook, mode)` | главный | сменить режим хука (со следующего апдейта) |
| `alife_update_hook_unregister(self, hook)` | главный | снять хук: объекты снова получают Lua-апдейт |
| `alife_present()` | главный | идёт игра (ALife создана и загружена) |
| `alife_free_ids()` | главный | свободные id объектов |
| `alife_object_exists(id)` | главный | id есть в реестре ALife |
| `alife_object_section(id, out, cap)` | главный | секция ltx; полная длина, 0 — нет объекта |
| `alife_object_name(id, out, cap)` | главный | уникальное имя (`se_obj:name()`) |
| `alife_object_parent(id)` | главный | владелец (инвентарь, ящик); `GWP_INVALID_OBJECT_ID` — в мире |
| `alife_object_online(id)` | главный | объект в онлайне |
| `alife_object_alive(id)` | главный | живое существо |
| `alife_object_community(id, out, cap)` | главный | группировка сталкера или актора |
| `alife_object_rank(id)` | главный | ранг; `INT32_MIN` — нет |
| `alife_object_by_name(name)` | главный | объект по уникальному имени (перебор реестра) |
| `alife_objects(out, max, filter)` | главный | id объектов по фильтру `GwpAlifeFilter`; результат — полное число |
| `story_object_id(name)` | главный | объект по story-имени мода; `GWP_INVALID_OBJECT_ID` — нет |
| `object_story_id(id, out, cap)` | главный | story-имя объекта; 0 — нет |
| `alife_create(self, section, pos, lv, gv, parent, out_id)` | главный | создать объект; онлайн — через кадры |
| `alife_create_ammo(self, section, pos, lv, gv, parent, count, out_id)` | главный | создать пачку патронов на `count` |
| `alife_release(self, id)` | главный | удалить объект (не актора, отряд, смарт) |
| `alife_teleport(self, id, gv, lv, pos)` | главный | перенести объект в вершину любого уровня |
| `alife_set_switch_online(self, id, value)` | главный | разрешить или запретить выход в онлайн |
| `alife_set_switch_offline(self, id, value)` | главный | разрешить или запретить уход в офлайн |
| `alife_switch_offline(self, id)` | главный | увести онлайн-объект в офлайн сейчас |
| `object_kill(self, id, who)` | главный | убить существо обычным путём смерти (онлайн и офлайн) |

Функции — в конце `GwpEngineApi`, версия 0.1. Проверка наличия группы: `GWP_API_HAS(api, alife_squad_commander)` (базовые), `GWP_API_HAS(api, alife_smart_arrive_dist)` (pull-аксессоры), `alife_squad_members` объявлена позже них — `GWP_API_HAS(api, alife_squad_members)`; чтение, перебор, story-объекты, спавн, удаление, перенос, переключение и `object_kill` — `GWP_API_HAS(api, object_kill)`; поля смарта `alife_smart_owner` / `alife_smart_targets` / `alife_smart_global_position` — `GWP_API_HAS(api, alife_smart_global_position)`; `alife_squad_registered` — `GWP_API_HAS(api, alife_squad_registered)`; поля по белому списку `alife_field_get` /
`alife_field_set` — `GWP_API_HAS(api, alife_field_set)`; хук офлайн-апдейта —
`GWP_API_HAS(api, alife_update_hook_unregister)`; пакетное чтение отрядов `alife_squads_state` добавлено последним —
`GWP_API_HAS(api, alife_squads_state)` (неизвестный бит `fields` — `GWP_ERROR_NOT_SUPPORTED`). Номер поля, которого движок не знает (поле более поздней версии),
даёт `GWP_ERROR_NOT_SUPPORTED`: проверка наличия поля — сам вызов. События `server_object_on_register` / `server_object_on_unregister` — с той же версии (см. "[Список событий](../events_list/)").
