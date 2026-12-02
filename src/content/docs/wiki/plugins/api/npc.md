---
title: "Plugin API: состояние НПС"
description: "Что НПС знает сейчас: лучший враг, самая серьёзная опасность, когда и где он последний раз видел, слышал или получил хит от другого объекта, его группировка. Функции идут через…"
sidebar:
  label: "Состояние НПС"
  order: 58
importedUpdated: 2026-11-18
---

Группа доступна с версии **0.1**.

Что НПС знает сейчас: лучший враг, самая серьёзная опасность, когда и где он последний раз видел, слышал или получил хит от другого объекта, его группировка. Функции идут через Lua-объект НПС (`CScriptGameObject` — тот самый `game_object`, который видят скрипты), поэтому возвращают **ровно то же**, что Lua-методы `npc:best_enemy()`, `npc:best_danger()`, `npc:memory_time(obj)`, `npc:memory_position(obj)`, `npc:character_community()`, — вместе с их фильтрами мёртвых и ушедших в офлайн объектов.

Ещё четыре функции отвечают, что у НПС в руках, чего он касается, упал ли он от критического хита и сидит ли в смарт-кавере — как Lua-методы `npc:active_item()`, `npc:iterate_feel_touch(...)`, `npc:critically_wounded()`, `npc:in_smart_cover()`. Они читают те же данные движка напрямую, мимо Lua-объекта: у объекта не того вида Lua-методы `active_item`, `critically_wounded` и `in_smart_cover` пишут ошибку скрипта, а функции просто отвечают `0` / `GWP_INVALID_OBJECT_ID`.

`npc_see` отвечает, видит ли НПС объект прямо сейчас, — как `npc:see(obj)`.

Ещё шесть функций нужны сканерам скриптов (трупы, раненые, опасность): список визуальной памяти (`npc:memory_visible_objects()`), отношение к объекту (`npc:relation(obj)`), флаг ранения схемы `wounded` (`npc:wounded()`), граната главной опасности (`bd:dependent_object()`), здоровье и пси-здоровье (`npc.health`, `npc.psy_health`).

Обёртки в `gwp::Plugin` для этой группы нет: плагин зовёт сырые функции через `api()` (см. "[Пример](#пример)").

## Префиксы имён

В группе есть функции не только с префиксом `npc_`: группа собирает их по смыслу (что персонаж знает и с кем говорит), а префикс имени говорит, **какой объект функция принимает**. Схема одна на весь API, полное правило — "[Правила интерфейса: имена функций](../conventions/#имена-функций)".

| Префикс | Какой объект принимает | Примеры |
|---|---|---|
| `object_` | любой онлайн-объект | `object_set_tip_text` |
| `creature_` | живое существо: актор, сталкер, монстр | `creature_health`, `creature_psy_health`, `creature_relation` |
| `character_` | инвентарный владелец с профилем персонажа: сталкер, актор, торговец | `character_community`, `character_is_talking`, `character_enable_talk` |
| `inventory_` | инвентарь такого владельца | `inventory_active_item` |
| `item_` | предмет инвентаря | `item_state` (группа "[Оружие и предметы НПС](../inventory/)") |
| `npc_` | сталкер или монстр (только сталкер — там, где это сказано в описании функции) | `npc_best_enemy`, `npc_wounded` |
| `alife_` | серверный объект, онлайн или офлайн | `alife_object_squad` (группа "[Серверные объекты](../alife/)") |

## Кто считается НПС

- `npc_best_enemy`, `npc_best_danger`, `npc_memory_time`, `npc_memory_position` — онлайн-сталкеры и монстры; `npc_current_enemy` — живые онлайн-сталкеры и монстры.
- `character_community` и `inventory_active_item` — онлайн-владельцы инвентаря (`CInventoryOwner`): сталкеры, актор, торговцы и монстры — в этом движке монстр тоже владелец инвентаря.
- `npc_feel_touch` — любой онлайн-объект со списком касаний: сталкеры, монстры, актор, а также движковые объекты с тем же механизмом (аномалии, детекторы, PDA).
- `npc_critically_wounded` — онлайн-сталкеры и монстры.
- `npc_in_smart_cover` — только онлайн-сталкеры.
- `npc_see` — живые онлайн-сталкеры, монстры и актор (у актора — его визуальная память).
- `npc_memory_visible_objects`, `npc_best_danger_dependent` — онлайн-сталкеры и монстры.
- `creature_relation`, `creature_health`, `creature_psy_health` — онлайн-существа: сталкеры, монстры и актор (у `creature_relation` — оба объекта).
- `npc_wounded` — только онлайн-сталкеры.
- `character_is_talking`, `character_enable_talk`, `character_disable_talk`, `character_stop_talk`, `character_is_talk_enabled` — онлайн-владельцы инвентаря: сталкеры, актор, торговцы, монстры.
- `object_set_tip_text` — любой онлайн-объект.
- Функции, которые только читают, для любого другого id (офлайн, не НПС, `GWP_INVALID_OBJECT_ID`) возвращают `0` / `GWP_INVALID_OBJECT_ID` / `NULL` (`creature_relation` — `-1`, `creature_health` и `creature_psy_health` — `-1.f`) и в лог ничего не пишут.
- Функции, которые меняют игру (`character_enable_talk`, `character_disable_talk`, `character_stop_talk`, `object_set_tip_text`), принимают первым аргументом `self` — хэндл плагина, чтобы лог отказа назвал плагин, — и возвращают `GwpResult` с точным кодом отказа (см. "[Разговорные вызовы](#разговорные-вызовы-character_enable_talk-и-другие)" и "[Изменение игры и коды ошибок](../conventions/#изменение-игры-и-коды-ошибок)").
- Все функции — только с главного потока; с другого функция чтения отвечает значением по умолчанию и пишет `! [npc] <функция> called outside the main thread, ignored`, изменяющая — возвращает `GWP_ERROR_NOT_MAIN_THREAD` и пишет `! [plugin:<id>] [npc] <функция> called outside the main thread, ignored`.

## Время

Все времена группы — в базе `level_time_ms()` (группа "[Уровень и мир](../level/#время-уровня-level_time_ms)"): это `time_global()` Lua, миллисекунды уровня, которые стоят на паузе и начинаются заново с загрузкой уровня. Сколько прошло с события — `level_time_ms() - время`.

## npc_best_enemy

```c
GwpObjectId npc_best_enemy(GwpObjectId npc);
```

Лучший враг НПС — `npc:best_enemy()`. Возвращает id живого онлайн-врага или `GWP_INVALID_OBJECT_ID`, если врага нет, он мёртв или ушёл в офлайн. Какие кандидаты вообще могут стать врагом, решают движок, Lua-колбэк `set_enemy_callback` и фильтры плагинов (группа "[Решения движка](../callbacks/)").

Текущий враг — другая функция:

```c
GwpObjectId npc_current_enemy(GwpObjectId npc);
```

`obj:get_enemy()` в Lua: враг, с которым НПС работает прямо сейчас (`CCustomMonster::GetCurrentEnemy`). У монстра это менеджер врагов монстра, а не выбор памяти, который отдаёт `npc_best_enemy`, — ответы могут различаться. `GWP_INVALID_OBJECT_ID`, если врага нет, НПС мёртв (Lua тогда пишет ошибку скрипта) или это не онлайн-НПС. Биндер монстров по нему решает, отдать ли управление движку.

## npc_best_danger и GwpDanger

```c
int npc_best_danger(GwpObjectId npc, GwpDanger* out);

typedef struct GwpDanger
{
    uint32_t size;       /* sizeof(GwpDanger) плагина: следующие версии могут дописать поля в конец */
    uint32_t type;       /* GWP_DANGER_*: danger_object.* в Lua */
    uint32_t time;       /* когда опасность замечена, level_time_ms() */
    GwpObjectId object;  /* кто её вызвал; GWP_INVALID_OBJECT_ID - никто */
    uint16_t reserved;
    float position[3];
} GwpDanger;
```

Самая серьёзная опасность, которую НПС сейчас помнит, — `npc:best_danger()`. Перед вызовом обнулите структуру и заполните `size = sizeof(GwpDanger)`: движок пишет `min(size, свой sizeof)` байт и записывает это число в `size` (плагин новее движка видит, какие поля не заполнены). Возвращает `1` и заполняет `out`, или `0`: опасности нет, `npc` не НПС, `out == NULL` или `size` меньше, чем нужно для `type` (тогда в `out` ничего не пишется). При `0` с правильным `size` структура обнулена, `object` = `GWP_INVALID_OBJECT_ID`.

Забытый `size` (`GwpDanger danger{};` без него) — это `0` при любой опасности: функция молча отвечает «опасности нет».

| Поле | Lua (`danger_object`) |
|---|---|
| `type` | `bd:type()` |
| `time` | `bd:time()` |
| `object` | `bd:object()` — здесь id |
| `position` | `bd:position()` |

`perceive_type()` и `dependent_object()` в структуру не входят; `dependent_object()` отдаёт `npc_best_danger_dependent`.

| Константа | Значение | Lua |
|---|---|---|
| `GWP_DANGER_BULLET_RICOCHET` | 0 | `danger_object.bullet_ricochet` |
| `GWP_DANGER_ATTACK_SOUND` | 1 | `danger_object.attack_sound` |
| `GWP_DANGER_ENTITY_ATTACKED` | 2 | `danger_object.entity_attacked` |
| `GWP_DANGER_ENTITY_DEATH` | 3 | `danger_object.entity_death` |
| `GWP_DANGER_FRESH_ENTITY_CORPSE` | 4 | `danger_object.entity_corpse` |
| `GWP_DANGER_ATTACKED` | 5 | `danger_object.attacked` |
| `GWP_DANGER_GRENADE` | 6 | `danger_object.grenade` |
| `GWP_DANGER_ENEMY_SOUND` | 7 | `danger_object.enemy_sound` |

Значения совпадают с `danger_object.*` Lua и заморожены: их можно сравнивать с числами из скриптов без перевода (см. "[Правила интерфейса: значения констант](../conventions/#значения-констант)").

## npc_memory_time

```c
uint32_t npc_memory_time(GwpObjectId npc, GwpObjectId other);
```

Когда НПС последний раз видел, слышал `other` или получил от него хит — `npc:memory_time(other)`, в базе `level_time_ms()`. `0` — не помнит, либо один из двух не онлайн (Lua-метод тоже требует онлайн-объект).

## npc_memory_position

```c
int npc_memory_position(GwpObjectId npc, GwpObjectId other, float out_xyz[3]);
```

Где НПС последний раз видел, слышал `other` или получил от него хит — `npc:memory_position(other)`. Возвращает `1` и позицию, или `0` и нулевой вектор: НПС `other` не помнит (`npc_memory_time` = `0`), один из двух не онлайн или `out_xyz == NULL`. Lua для незнакомого объекта возвращает тот же нулевой вектор, поэтому код, перенесённый из Lua, может просто не смотреть на результат функции (так делает `gw_npc`).

## character_community

```c
const char* character_community(GwpObjectId id);
```

Группировка персонажа — `npc:character_community()`: `"stalker"`, `"bandit"`, `"zombied"` и т.д. Принимает любого владельца инвентаря: сталкера, актора, торговца и монстра — монстру движок при спавне ставит группировку `"monster"` (она есть в `game_relations.ltx` мода), её же отвечает и Lua. `NULL` — объект не онлайн или не владелец инвентаря (предмет, физобъект). Строка живёт, пока персонаж онлайн: храните копию, а не указатель.

## inventory_active_item

```c
GwpObjectId inventory_active_item(GwpObjectId owner);
```

Предмет в руках персонажа — `npc:active_item()`: id предмета в активном слоте инвентаря. `GWP_INVALID_OBJECT_ID` — руки пусты, объект не онлайн или не владелец инвентаря (предмет, физобъект). Что это за предмет — через группу "[Игровые объекты](../objects/)" (`object_section`, `object_class_id`).

## npc_feel_touch

```c
uint32_t npc_feel_touch(GwpObjectId npc, GwpObjectId* out, uint32_t max);
```

Объекты, которых объект сейчас касается, — тот же список, что перебирает `npc:iterate_feel_touch(func)`: то, что достаточно близко, чтобы это использовать, открыть или подобрать. Порядок — как в движке.

Протокол «сколько влезло / сколько всего»:

- функция пишет в `out` не больше `max` id и **возвращает, сколько их всего**;
- результат больше `max` — в `out` только первые `max`: увеличьте массив до результата и вызовите снова;
- `out == NULL` или `max == 0` — ничего не пишется, только число;
- `0` — объект ничего не касается, он не онлайн или у него нет списка касаний.

```cpp
// Из NpcVsBox::box_near (gw_npc): буфер живёт в классе, чтобы не выделять память на каждый вызов.
uint32_t count = m_api->npc_feel_touch(npc, m_touch.data(), static_cast<uint32_t>(m_touch.size()));
if (count > m_touch.size())
{
    m_touch.resize(count); // не влезло: растим массив до полного числа и спрашиваем снова
    count = std::min<uint32_t>(m_api->npc_feel_touch(npc, m_touch.data(), count), count);
}
for (uint32_t i = 0; i < count; ++i)
{
    const GwpObjectId id = m_touch[i]; // онлайн-объект рядом с НПС
    // ... object_visual(id), object_position(id, ...) ...
}
```

## npc_critically_wounded

```c
int npc_critically_wounded(GwpObjectId npc);
```

`1`, если НПС сейчас «критически ранен» — `npc:critically_wounded()`: сталкер или монстр получил критический хит и на мгновение падает. Это не ранение схемы `xr_wounded` (НПС лежит и просит аптечку): такое состояние скрипты держат в полях хранилища `wounded.wound_state` / `wounded.wound_fight` (см. "[Хранилище объектов](../storage/#зеркалируемые-поля)"). `0` — нет, или объект не онлайн-сталкер и не монстр.

`IsWounded` из `_g.script` считает критически раненого **не** раненым: это одна из проверок, которую он делает первой.

## npc_in_smart_cover

```c
int npc_in_smart_cover(GwpObjectId npc);
```

`1`, если сталкер сейчас в смарт-кавере — `npc:in_smart_cover()`. `0` — нет, или объект не онлайн-сталкер. Lua-метод для объекта, который не сталкер, пишет ошибку скрипта (`CAI_Stalker : cannot access class member in_smart_cover_mode!`) и возвращает **`true`**: в движке там стоит `return ("")`, а строка в `bool` превращается в истину. Поэтому `if obj:in_smart_cover()` у монстра срабатывает. Функция в этом случае отвечает `0`.

## npc_see

```c
int npc_see(GwpObjectId npc, GwpObjectId other);
```

`1`, если НПС видит онлайн-объект `other` сейчас — `npc:see(other)`: объект есть в его визуальной памяти как видимый в данный момент. Для актора — то же по визуальной памяти актора. `0` — не видит, `npc` или `other` не онлайн, НПС мёртв.

Lua-метод у мёртвого НПС пишет ошибку скрипта (`CScriptGameObject : cannot check visibility of dead object!`) и возвращает `false`; функция отвечает `0` без сообщения. У объекта, который не НПС и не актор (предмет, физобъект), Lua-метод пишет ошибку скрипта `CScriptGameObject : cannot access class member CheckObjectVisibility!` и тоже возвращает `false`; функция проверяет этот случай заранее и отвечает `0` без сообщения.

## npc_main_action

```c
uint32_t npc_main_action(GwpObjectId npc);
```

Экшен, который сейчас выполняет главный планировщик НПС, — `npc:motivation_action_manager():current_action_id()` в Lua. Это тот планировщик, в который схемы кладут свои эвалюаторы и экшены (`stalker_ids.action_combat_planner`, `xr_actions_id.alife` и другие). `GWP_INVALID_ACTION_ID` — планировщик ещё ни разу не обновлялся (`initialized()` в Lua даёт `false`), НПС мёртв, объект не онлайн-сталкер.

Lua-метод `current_action_id()` у необновлённого планировщика срабатывает на проверке движка; функция в этом случае отвечает `GWP_INVALID_ACTION_ID`.

Потребитель — нативный менеджер состояний `gw_npc` (эвалюатор `state_mgr_end` сверяет с ним флаги `combat` и `alife`): раньше он спрашивал это у Lua через `script_call` на каждом обновлении НПС.

## npc_memory_visible_objects

```c
uint32_t npc_memory_visible_objects(GwpObjectId npc, GwpObjectId* out, uint32_t max);
```

Объекты визуальной памяти НПС — то, что перебирает `for o in npc:memory_visible_objects() do ... o:object() ... end`: что НПС видел и ещё помнит, видит ли он их сейчас или нет (это отвечает `npc_see`). Как и в Lua, список принадлежит группе движка, в которой состоит НПС (команда, отряд, группа), и в нём то, что видели её члены. Порядок — как в движке.

Протокол тот же, что у `npc_feel_touch`:

- функция пишет в `out` не больше `max` id и **возвращает, сколько их всего**;
- результат больше `max` — в `out` только первые `max`: увеличьте массив до результата и вызовите снова;
- `out == NULL` или `max == 0` — ничего не пишется, только число;
- `0` — память пуста, объект не онлайн-сталкер и не монстр, или НПС не состоит в группе движка (списка нет).

Запись памяти может пережить свой объект, пока визуальная память её не выбросит: Lua в этом случае отдаёт `o:object()` уже удалённого объекта. Функция такие записи пропускает — в `out` только id онлайн-объектов, и число считает только их.

```cpp
// Сканер трупов, как в xr_corpse_detection.script: перебор визуальной памяти НПС.
// Буфер живёт в классе, чтобы не выделять память на каждый вызов.
uint32_t count = m_api->npc_memory_visible_objects(npc, m_seen.data(), static_cast<uint32_t>(m_seen.size()));
if (count > m_seen.size())
{
    m_seen.resize(count); // не влезло: растим массив до полного числа и спрашиваем снова
    count = std::min<uint32_t>(m_api->npc_memory_visible_objects(npc, m_seen.data(), count), count);
}
for (uint32_t i = 0; i < count; ++i)
{
    const GwpObjectId id = m_seen[i]; // онлайн-объект, который видел НПС или его группа
    if (m_api->object_death_time(id)) // не 0 - это труп
    {
        // ... труп: проверить секцию, позицию, доступность вершины (npc_accessible) ...
    }
}
```

## creature_relation

```c
int creature_relation(GwpObjectId id, GwpObjectId other);
```

Как существо `id` относится к `other` — `npc:relation(other)`:

| Значение | Lua |
|---|---|
| `0` | `game_object.friend` |
| `1` | `game_object.neutral` |
| `2` | `game_object.enemy` |
| `3` | «злейший враг» из таблицы отношений монстровых сообществ: константы в Lua нет, но Lua получает то же `3` |
| `-1` | `id` или `other` не онлайн-существо |

Сталкер про другого персонажа (сталкера, актора) спрашивает реестр отношений — личные симпатии и отношения группировок; остальные случаи (монстр, сталкер про монстра) решает таблица монстровых сообществ. Оба объекта должны быть онлайн-существами: сталкером, монстром или актором. Lua-метод для другого объекта пишет ошибку скрипта (`... cannot access class member GetRelationType!` или `... cannot apply GetRelationType method for non-alive object!`) и возвращает `game_object.dummy`; функция отвечает `-1` без сообщения.

## npc_wounded

```c
int npc_wounded(GwpObjectId npc);
```

`1`, если на сталкере стоит флаг ранения — `npc:wounded()`. Флаг ставит схема `xr_wounded` (`npc:wounded(true)`, когда НПС ложится раненым) и снимает, когда НПС встаёт; это не критический хит `npc_critically_wounded`. `0` — флага нет или объект не онлайн-сталкер; Lua-метод в этом случае пишет ошибку скрипта (`CAI_Stalker : cannot access class member wounded!`) и возвращает `false`.

## npc_best_danger_dependent

```c
GwpObjectId npc_best_danger_dependent(GwpObjectId npc);
```

Второй объект главной опасности НПС — `npc:best_danger():dependent_object()`, у той же опасности, что отдаёт `npc_best_danger`. Движок заполняет его только для `GWP_DANGER_GRENADE`: это сама граната, а `GwpDanger::object` — тот, кто её бросил. `GWP_INVALID_OBJECT_ID` — опасности нет, у неё нет второго объекта, он не онлайн, или `npc` не НПС.

```cpp
// Граната рядом: бежать от самой гранаты, а не от того, кто её бросил.
GwpDanger danger{};             // обнуляем целиком: поля, которых движок не заполнит, останутся нулями
danger.size = sizeof(danger);   // обязательно: без size движок ничего не пишет и функция отвечает 0
if (m_api->npc_best_danger(npc, &danger) && danger.type == GWP_DANGER_GRENADE)
{
    const GwpObjectId grenade = m_api->npc_best_danger_dependent(npc);
    float grenade_pos[3];
    if (grenade != GWP_INVALID_OBJECT_ID && m_api->object_position(grenade, grenade_pos))
    {
        // ... точка гранаты; если гранаты уже нет - danger.position ...
    }
}
```

## creature_health и creature_psy_health

```c
float creature_health(GwpObjectId id);
float creature_psy_health(GwpObjectId id);
```

Здоровье и пси-здоровье существа — свойства `npc.health` и `npc.psy_health` в Lua: `0..1`, то, что сейчас лежит в его состоянии. Здоровье мёртвого — `0` или чуть ниже (до `-0.01`): движок убивает на нуле. `-1.f` — объект не онлайн-существо (сталкер, монстр, актор): столько же получает Lua, но с ошибкой скрипта. Поэтому мёртвого от «не существа» отличайте сравнением с `-1.f`, а не проверкой `< 0`.

## character_is_talking

```c
int character_is_talking(GwpObjectId id);
```

`1`, если объект сейчас в диалоге — `npc:is_talking()`: флаг, который ставит диалог (инвентарный владелец: сталкер или актор). `0` — диалога нет или объект не онлайн-инвентарный владелец; Lua-метод в этом случае возвращает `false` (без ошибки скрипта, как и здесь). Время жизни флага — от `run_talk_dialog` до конца диалога; `meet`-схема и `xr_meet.update_contact` читают его, чтобы не трогать говорящего.

## Разговорные вызовы: character_enable_talk и другие

```c
GwpResult character_enable_talk(const GwpPlugin* self, GwpObjectId id);
GwpResult character_disable_talk(const GwpPlugin* self, GwpObjectId id);
GwpResult character_stop_talk(const GwpPlugin* self, GwpObjectId id);
int       character_is_talk_enabled(GwpObjectId id);
GwpResult object_set_tip_text(const GwpPlugin* self, GwpObjectId id, const char* text);
```

Разговорные вызовы, которыми `meet`-схема (`xr_meet`) держит доступность диалога, — по одному движковому методу на функцию, те же самые, что зовёт Lua-экспорт (`CInventoryOwner::EnableTalk` / `DisableTalk` / `StopTalk` / `IsTalkEnabled` через `CScriptGameObject`, `CGameObject::set_tip_text`):

| Функция | Lua | Что делает |
|---|---|---|
| `character_enable_talk` | `npc:enable_talk()` | разрешает диалог с объектом |
| `character_disable_talk` | `npc:disable_talk()` | запрещает диалог (зомбированные, раненые враги) |
| `character_stop_talk` | `npc:stop_talk()` | обрывает текущий диалог |
| `character_is_talk_enabled` | `npc:is_talk_enabled()` | `1` — диалог разрешён, `0` — нет или объект не онлайн-инвентарный владелец |
| `object_set_tip_text` | `npc:set_tip_text(text)` | текст подсказки над прицелом использования; `NULL` и `""` — пустая строка (как `""` в `xr_meet`) |

`character_*` — только владельцы инвентаря (сталкеры, актор, торговцы, монстры); `object_set_tip_text` принимает любой онлайн-объект. Аргументов у движковых `enable_talk`/`disable_talk` нет — включение и выключение раздельные функции, как в Lua.

Три изменяющие `character_*` и `object_set_tip_text` принимают первым аргументом `self` — хэндл плагина: лог отказанного вызова называет плагин. Возврат:

| Возврат | Когда |
|---|---|
| `GWP_OK` | вызов выполнен |
| `GWP_ERROR_NOT_MAIN_THREAD` | вызов не с главного потока (`! [plugin:<id>] [npc] <функция> called outside the main thread, ignored`) |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL` (`! [npc] <функция> called without the plugin handle (self), ignored`); для `character_*` — онлайн-объект не владелец инвентаря (предмет, физобъект) |
| `GWP_ERROR_NOT_FOUND` | с таким id нет онлайн-объекта: офлайн, нет в игре, `GWP_INVALID_OBJECT_ID` |
| `GWP_ERROR_INVALID_STATE` | нет уровня (главное меню, загрузка) |

Отказы `GWP_ERROR_INVALID_ARGUMENT` за объект другого класса, `GWP_ERROR_NOT_FOUND` и `GWP_ERROR_INVALID_STATE` в обычный лог не пишутся (часто это просто ушедший в офлайн НПС); с ключом `-addon_debug` — строка `~ [plugin:<id>] <функция>: object <id> is not online` или `... is not a character (an inventory owner)`. Lua-методы для объекта, который не инвентарный владелец, молча ничего не делают и возвращают `false`; здесь такой вызов получает код, а `character_is_talk_enabled` отвечает `0`, так же молча, как Lua. Порядок кодов и общее правило — "[Изменение игры и коды ошибок](../conventions/#изменение-игры-и-коды-ошибок)".

```cpp
// Ветка «зомбирован» шага usability менеджера встречи (xr_meet): с зомбированным говорить нельзя.
// Метод класса плагина (gwp::Plugin): self() - хэндл этого плагина, его требует каждая функция, которая меняет игру.
void block_talk_with_zombied(GwpObjectId npc)
{
    // character_community читает группировку; NULL - не персонаж или уже не онлайн.
    const char* community = api()->character_community(npc);
    if (!community || std::strcmp(community, "zombied") != 0)
        return;

    // Запрещаем диалог и убираем подсказку над прицелом, как Lua: npc:disable_talk(); npc:set_tip_text("").
    const GwpResult talk = api()->character_disable_talk(self(), npc);
    if (talk == GWP_ERROR_NOT_FOUND)
        return; // НПС ушёл в офлайн между проверкой и вызовом: дальше делать нечего, это не ошибка

    // Результат сравниваем только с GWP_OK: список кодов может пополняться.
    if (talk != GWP_OK)
        log().warn("disable_talk refused for {}: code {}", npc, talk);
    api()->object_set_tip_text(self(), npc, ""); // NULL тоже очищает подсказку
}
```

Их использует быстрый путь `gw_npc_input_usability` (см. "[Планировщик НПС](../goap/)"): ветки «зомбирован» и «ранен и враждебен актёру» шага usability — это голый `disable_talk`, они выполняются нативно; кондлисты менеджера встречи остаются в Lua.

## Освещённость и заметность: object_luminosity и npc_visibility_of

```c
GwpResult object_luminosity(GwpObjectId id, float* out);
GwpResult npc_visibility_of(GwpObjectId npc, GwpObjectId target, float* out);
```

Насколько объект освещён и насколько НПС близок к тому, чтобы его заметить, — основа для стелс-механик.

- `object_luminosity` — свет на объекте сейчас, как правило `0..1`: освещённость, которую рендер держит для каждого
  отрисовываемого объекта (Lua `obj:get_luminocity()`). Это же значение используют визуальная память НПС и
  иконка заметности актора в HUD.
- `npc_visibility_of` — насколько визуальная память `npc` (сталкера или монстра) продвинулась в том, чтобы увидеть
  `target`, `0..1`: `1` — видит (цель среди видимых сейчас объектов НПС, как у `npc_see`); меньше — доля, которую НПС
  уже накопил до своего порога (тот же расчёт, что у «глаза» стелс-HUD для актора); `0` — совсем не замечен.
- В `out` при любой ошибке пишется `0`.

| Код | `object_luminosity` | `npc_visibility_of` |
|---|---|---|
| `GWP_OK` | значение в `out` | значение в `out` |
| `GWP_ERROR_NOT_FOUND` | нет такого онлайн-объекта | `npc` или `target` не онлайн |
| `GWP_ERROR_INVALID_STATE` | нет уровня; объект не отрисовывается (данных освещённости ещё нет) | нет уровня |
| `GWP_ERROR_INVALID_ARGUMENT` | `out == NULL` | `out == NULL`; `npc` — не существо с визуальной памятью (предмет, актор) |
| `GWP_ERROR_NOT_MAIN_THREAD` | вызов не с главного потока | вызов не с главного потока |

```cpp
// Стелс-подсказка: насколько актор в тени и насколько близок НПС к тому, чтобы его заметить.
// Обе функции только читают, self им не нужен
void StealthHint(const GwpEngineApi* api, GwpObjectId npc)
{
    if (!GWP_API_HAS(api, npc_visibility_of)) // шаг 2026-11-14
        return;
    const GwpObjectId actor = api->actor_id();

    float light = 0.f;
    // INVALID_STATE - актор ещё ни разу не отрисован (первые кадры уровня): подсказку пропускаем
    if (api->object_luminosity(actor, &light) != GWP_OK)
        return;

    float seen = 0.f;
    // npc должен быть сталкером или монстром: у них есть визуальная память. Для предмета - INVALID_ARGUMENT
    if (api->npc_visibility_of(npc, actor, &seen) != GWP_OK)
        return;

    // seen == 1 - НПС уже видит актора; 0..1 - заполняется "глаз": чем темнее (light меньше),
    // тем медленнее растёт значение. Здесь плагин, например, решает, показать ли предупреждение
    const bool warn = seen > 0.5f && seen < 1.f;
    (void)light;
    (void)warn;
}
```

## Отличия от Lua

| | Lua | Plugin API |
|---|---|---|
| враг | `npc:best_enemy()` — `game_object` или `nil` | `npc_best_enemy` — id или `GWP_INVALID_OBJECT_ID` |
| опасность | `npc:best_danger()` — `danger_object` или `nil`, по методу на поле | `npc_best_danger` — одна структура за вызов |
| память у не-НПС | `memory_time` / `memory_position` пишут ошибку скрипта (`cannot access class member memory!`) | `0`, лог не засоряется |
| группировка не у владельца инвентаря | `npc:character_community()` — ошибка скрипта и `nil` | `NULL` |
| предмет в руках не у владельца инвентаря | `npc:active_item()` — ошибка скрипта | `inventory_active_item` — `GWP_INVALID_OBJECT_ID` |
| касания | `npc:iterate_feel_touch(func)` — `func(id)` на каждый объект | `npc_feel_touch` — массив id за вызов, возвращает полное число |
| смарт-кавер не у сталкера | `npc:in_smart_cover()` — ошибка скрипта и `true` | `npc_in_smart_cover` — `0` |
| критическое ранение не у НПС | `npc:critically_wounded()` — ошибка скрипта и `false` | `npc_critically_wounded` — `0` |
| видимость у мёртвого НПС | `npc:see(obj)` — ошибка скрипта и `false` | `npc_see` — `0` |
| экшен главного планировщика | `npc:motivation_action_manager():current_action_id()`, перед этим `initialized()` | `npc_main_action` — `GWP_INVALID_ACTION_ID`, пока планировщик не обновлялся |
| визуальная память | `npc:memory_visible_objects()` — итератор записей, `o:object()` может отдать уже удалённый объект; у не-НПС — ошибка скрипта, а за ней `NODEFAULT` в движке (падение) | `npc_memory_visible_objects` — массив id только онлайн-объектов; у не-НПС `0` |
| отношение к не-существу | `npc:relation(obj)` — ошибка скрипта и `game_object.dummy` | `creature_relation` — `-1` |
| ранение не у сталкера | `npc:wounded()` — ошибка скрипта и `false` | `npc_wounded` — `0` |
| разговорные вызовы не у инвентарного владельца | `npc:enable_talk()` и другие — no-op / `false`, без ошибки скрипта | `character_enable_talk` и другие — отказ `GWP_ERROR_INVALID_ARGUMENT` (в лог — только с `-addon_debug`); `character_is_talk_enabled` — `0`, так же молча |
| граната опасности | `npc:best_danger():dependent_object()` — `game_object` или `nil` | `npc_best_danger_dependent` — id или `GWP_INVALID_OBJECT_ID` |
| здоровье не у существа | `npc.health`, `npc.psy_health` — ошибка скрипта и `-1` | `creature_health`, `creature_psy_health` — `-1.f` |
| время | `time_global()` | `level_time_ms()` — то же значение |
| освещённость | `obj:get_luminocity()` | `object_luminosity` — код вместо значения у неотрисованного объекта |
| заметность | только «видит / не видит» (`npc:see(obj)`) и порог `npc:visibility_threshold()` | `npc_visibility_of` — накопленная доля до порога, `0..1` |

## Пример

Кусок `NpcVsHeli::compute` из официального плагина `GlobalWar/addons/gw_npc` (см. "[Планировщик НПС](../goap/#пример-gw_npc-и-eva_npc_vs_heli)"): враг, которого НПС видел меньше 10 секунд назад ближе 10 метров, важнее вертолёта — НПС дерётся, а не прячется. То же условие в Lua — `get_cached_enemy_memory_data` в `axr_npc_vs_heli.script`.

```cpp
const uint32_t now = m_api->level_time_ms();
const GwpObjectId enemy = m_api->npc_best_enemy(npc);
if (enemy != GWP_INVALID_OBJECT_ID)
{
    const uint32_t seen = m_api->npc_memory_time(npc, enemy); // 0 - не помнит
    float seen_pos[3] = {};                                   // как в Lua: нулевой вектор для незнакомого
    m_api->npc_memory_position(npc, enemy, seen_pos);
    const float dx = npc_pos[0] - seen_pos[0];
    const float dy = npc_pos[1] - seen_pos[1];
    const float dz = npc_pos[2] - seen_pos[2];
    if (now - seen < 10000 && std::sqrt(dx * dx + dy * dy + dz * dz) < 10.f)
        return false;
}

// Граната рядом, и схема danger уже подняла флаг: бежать от неё важнее.
GwpDanger danger{};
danger.size = sizeof(danger); // размер структуры нашего заголовка: движок пишет не больше него
if (m_api->npc_best_danger(npc, &danger) && danger.type == GWP_DANGER_GRENADE && danger_flag)
    return false;
```

## Функции группы

| Функция | Поток | Описание |
|---|---|---|
| `npc_best_enemy(npc)` | главный | лучший враг; `GWP_INVALID_OBJECT_ID` — нет |
| `npc_current_enemy(npc)` | главный | текущий враг (`get_enemy`, у монстра — его менеджер врагов); `GWP_INVALID_OBJECT_ID` — нет |
| `npc_best_danger(npc, out)` | главный | главная опасность: `1` и `GwpDanger`, `0` — нет |
| `npc_memory_time(npc, other)` | главный | когда НПС последний раз воспринимал `other`; `0` — не помнит |
| `npc_memory_position(npc, other, out_xyz)` | главный | где НПС последний раз воспринимал `other`; `0` — не помнит |
| `character_community(id)` | главный | группировка персонажа; `NULL` — нет |
| `inventory_active_item(owner)` | главный | предмет в руках; `GWP_INVALID_OBJECT_ID` — нет |
| `npc_feel_touch(npc, out, max)` | главный | объекты, которых НПС касается: пишет до `max` id, возвращает, сколько их всего |
| `npc_critically_wounded(npc)` | главный | `1` — упал от критического хита |
| `npc_in_smart_cover(npc)` | главный | `1` — сталкер в смарт-кавере |
| `npc_see(npc, other)` | главный | `1` — НПС видит `other` сейчас |
| `npc_main_action(npc)` | главный | экшен главного планировщика сейчас, `GWP_INVALID_ACTION_ID` — не обновлялся |
| `npc_memory_visible_objects(npc, out, max)` | главный | объекты визуальной памяти: пишет до `max` id, возвращает, сколько их всего |
| `creature_relation(id, other)` | главный | отношение: `0` друг, `1` нейтрал, `2` враг, `3` злейший враг; `-1` — не существа |
| `npc_wounded(npc)` | главный | `1` — флаг ранения схемы `wounded` |
| `npc_best_danger_dependent(npc)` | главный | граната главной опасности; `GWP_INVALID_OBJECT_ID` — нет |
| `creature_health(id)` | главный | здоровье `0..1`; `-1.f` — не существо |
| `creature_psy_health(id)` | главный | пси-здоровье `0..1`; `-1.f` — не существо |
| `character_is_talking(id)` | главный | `1` — объект в диалоге сейчас |
| `character_enable_talk(self, id)` | главный | разрешить диалог с объектом; `GwpResult` |
| `character_disable_talk(self, id)` | главный | запретить диалог с объектом; `GwpResult` |
| `character_stop_talk(self, id)` | главный | оборвать текущий диалог; `GwpResult` |
| `character_is_talk_enabled(id)` | главный | `1` — диалог разрешён |
| `object_set_tip_text(self, id, text)` | главный | текст подсказки использования; `NULL`/`""` — пустая; `GwpResult` |
| `object_luminosity(id, out)` | главный | освещённость объекта сейчас, как правило `0..1`; `GwpResult` |
| `npc_visibility_of(npc, target, out)` | главный | насколько НПС близок к тому, чтобы увидеть `target`, `0..1` (`1` — видит); `GwpResult` |

Типы: `GwpDanger`. Константы: `GWP_DANGER_*`. Время — `level_time_ms()` группы "[Уровень и мир](../level/#время-уровня-level_time_ms)".

Функции — в конце `GwpEngineApi`, версия 0.1. Проверка наличия группы: `GWP_API_HAS(api, character_community)`; `inventory_active_item` и `npc_feel_touch` — `GWP_API_HAS(api, npc_feel_touch)`, `npc_critically_wounded` и `npc_in_smart_cover` — `GWP_API_HAS(api, npc_in_smart_cover)`, `npc_see` — `GWP_API_HAS(api, npc_see)`, `npc_main_action` — `GWP_API_HAS(api, npc_main_action)`; `npc_memory_visible_objects`, `creature_relation`, `npc_wounded`, `npc_best_danger_dependent`, `creature_health` и `creature_psy_health` — `GWP_API_HAS(api, creature_psy_health)`, `character_is_talking` — `GWP_API_HAS(api, character_is_talking)`; `character_enable_talk`, `character_disable_talk`, `character_stop_talk`, `character_is_talk_enabled` и `object_set_tip_text` — `GWP_API_HAS(api, object_set_tip_text)`; `npc_current_enemy` — `GWP_API_HAS(api, npc_current_enemy)`; `object_luminosity` и `npc_visibility_of` — шаг 2026-11-14 (группа plugin), `GWP_API_HAS(api, task_async)` (см. "[Версии и совместимость](../versioning/)").
