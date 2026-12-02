---
title: "Plugin API: движение и тело НПС"
description: "Как сталкер двигается и держит тело: тип движения (стоять, идти, бежать), поза (стоя, присев), психическое состояние (спокоен, в опасности, в панике), тип пути. Этим управляет…"
sidebar:
  label: "Движение и тело НПС"
  order: 72
importedUpdated: 2026-11-18
---

Группа доступна с версии **0.1**.

Как сталкер двигается и держит тело: тип движения (стоять, идти, бежать), поза (стоя, присев), психическое состояние (спокоен, в опасности, в панике), тип пути. Этим управляет менеджер состояний: его экшены выставляют состояние (`state_mgr_movement.script`, `state_mgr_bodystate.script`, `state_mgr_mental.script`), а эвалюаторы сравнивают нужное состояние с тем, к которому НПС уже переходит (`target_movement_type`, `target_body_state`, `target_mental_state`). Функции группы нужны плагину, который делает то же самое в C++ — например, в экшенах "[своего планировщика](../goap/#свои-планировщики-плагина)".

Каждая функция вызывает **тот же метод движка**, что и Lua-вызов, который она заменяет (`CScriptGameObject` — объект `game_object` скриптов), поэтому движок делает ровно то же, что для Lua, со всеми своими проверками. До вызова хост проверяет то, о чём Lua-метод только написал бы в лог: поток, класс объекта, значение из списка. Неверный вызов возвращает значение по умолчанию или точный код ошибки (см. "[Общие правила](#общие-правила)") — без ошибки скрипта в логе.

Обёртки в `gwp::Plugin` для этой группы нет: плагин зовёт сырые функции через `api()` (см. "[Пример](#пример)").

## Общие правила

- Почти все функции работают только с **онлайн-сталкером** (класс `AI_STL_S`). `npc_is_body_turning`, `npc_movement_enabled`, `npc_enable_movement`, `npc_accessible`, `npc_accessible_position`, `npc_accessible_nearest`, `npc_location_on_path`, `npc_path_completed`, `npc_play_sound`, `npc_set_start_point`, `npc_patrol_point_index` и `npc_patrol_path_name` — с любым онлайн-НПС: сталкером или монстром (`object_game_vertex` — с любым онлайн-объектом).
- Функции установки (все, что меняют игру) первым аргументом принимают `const GwpPlugin* self` — хэндл плагина из `gwp_plugin_init` (в `gwp::Plugin` — `self()`): по нему лог отклонённого вызова называет плагин. Правило общее для всего API, см. "[Изменение игры и коды ошибок](../conventions/#изменение-игры-и-коды-ошибок)".
- Функции чтения `self` не принимают. Объект не того вида, не онлайн или `GWP_INVALID_OBJECT_ID` — значение по умолчанию (для `npc_movement_type` и `npc_target_*` — то же, что вернул бы Lua-метод, см. "[Текущее и целевое состояние](#текущее-и-целевое-состояние)"); с другого потока — тоже значение по умолчанию и `! [npc_body] <функция> called outside the main thread, ignored` в логе.
- Только главный поток.

Коды функций установки, в порядке проверок:

| Возврат | Когда |
|---|---|
| `GWP_OK` | изменение передано движку |
| `GWP_ERROR_NOT_MAIN_THREAD` | вызов не с главного потока; в логе — `! [plugin:<id аддона>] [npc_body] <функция> called outside the main thread, ignored` |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL` (в логе — `! [npc_body] <функция> called without the plugin handle (self), ignored`); значение не из своего списка констант; объект онлайн, но другого класса (не сталкер, а для функций «любого НПС» — не сталкер и не монстр); прочие неверные аргументы, описанные у функции |
| `GWP_ERROR_NOT_FOUND` | онлайн-объекта с таким id нет (в том числе `GWP_INVALID_OBJECT_ID`) |
| `GWP_ERROR_INVALID_STATE` | вызов сейчас невозможен: уровень не загружен; свои случаи — у функций (например, у уровня нет AI-графа для `npc_set_dest_level_vertex`) |

Отклонённый вызов не пишет ошибку скрипта, как Lua. С ключом запуска `-addon_debug` причина отказа попадает в лог с именем плагина: `~ [plugin:<id аддона>] <функция>: <причина>`.

## Константы

Числа — те же, что у движка и в Lua-таблицах: их можно передавать без перевода, а значения из Lua (например, из поля `db.storage`) — принимать как есть.

Значения констант заморожены: следующие версии API только добавляют константы и никогда не перенумеровывают существующие. Функция, принимающая значение из списка, отклоняет всё, что больше последней именованной константы списка, с `GWP_ERROR_INVALID_ARGUMENT`; исключение — открытые списки (здесь — звуки `GWP_STALKER_SOUND_*` выше `GWP_STALKER_SOUND_SCRIPT`, см. "[Поза, звук и снайпер](#поза-звук-и-снайпер)"). Полное правило — "[Значения констант](../conventions/#значения-констант)".

| Константа | Значение | Lua |
|---|---|---|
| `GWP_MOVEMENT_WALK` | 0 | `move.walk` |
| `GWP_MOVEMENT_RUN` | 1 | `move.run` |
| `GWP_MOVEMENT_STAND` | 2 | `move.stand` |
| `GWP_BODY_CROUCH` | 0 | `move.crouch` |
| `GWP_BODY_STAND` | 1 | `move.standing` |
| `GWP_MENTAL_DANGER` | 0 | `anim.danger` |
| `GWP_MENTAL_FREE` | 1 | `anim.free` |
| `GWP_MENTAL_PANIC` | 2 | `anim.panic` |
| `GWP_PATH_GAME` | 0 | `game_object.game_path` |
| `GWP_PATH_LEVEL` | 1 | `game_object.level_path` |
| `GWP_PATH_PATROL` | 2 | `game_object.patrol_path` |
| `GWP_PATH_NONE` | 3 | `game_object.no_path` |
| `GWP_DETAIL_PATH_SMOOTH` | 0 | `move.line`, `move.curve` |
| `GWP_DETAIL_PATH_SMOOTH_DODGE` | 1 | `move.dodge` |
| `GWP_DETAIL_PATH_SMOOTH_CRITERIA` | 2 | `move.criteria`, `move.curve_criteria` |
| `GWP_ALIFE_MOVEMENT_MASK` | 0 | `game_object.alifeMovementTypeMask` |
| `GWP_ALIFE_MOVEMENT_RANDOM` | 1 | `game_object.alifeMovementTypeRandom` |

`GWP_DETAIL_PATH_*` берёт `npc_set_detail_path_type`, `GWP_ALIFE_MOVEMENT_*` — `npc_set_movement_selection_type` (см. "[Путь НПС](#путь-нпс)"). Нет вершины глобального графа — `GWP_INVALID_GAME_VERTEX` (`0xFFFFFFFF`). Константы патрульного пути (`GWP_PATROL_START_*`, `GWP_PATROL_ROUTE_*`) — на странице "[Патрульные пути](../patrol/)", типы звука `GWP_STALKER_SOUND_*` — в "[Поза, звук и снайпер](#поза-звук-и-снайпер)".

## Установка состояния

```c
GwpResult npc_set_movement_type(const GwpPlugin* self, GwpObjectId npc, uint32_t movement_type); /* GWP_MOVEMENT_* */
GwpResult npc_set_body_state(const GwpPlugin* self, GwpObjectId npc, uint32_t body_state);       /* GWP_BODY_* */
GwpResult npc_set_mental_state(const GwpPlugin* self, GwpObjectId npc, uint32_t mental_state);   /* GWP_MENTAL_* */
GwpResult npc_set_path_type(const GwpPlugin* self, GwpObjectId npc, uint32_t path_type);         /* GWP_PATH_* */
```

Lua: `npc:set_movement_type(move.walk)`, `npc:set_body_state(move.crouch)`, `npc:set_mental_state(anim.free)`, `npc:set_path_type(game_object.level_path)`. Как и в Lua, это **цель**: НПС переходит в состояние за несколько кадров (анимация, поворот), а что уже выставлено — показывают `npc_target_*`.

| Возврат | Когда |
|---|---|
| `GWP_OK` | состояние передано движку |
| `GWP_ERROR_NOT_MAIN_THREAD` | вызов не с главного потока |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL`; объект онлайн, но не сталкер; значение не из своего списка констант (для позы другое значение внутри Lua-метода — ошибка движка `THROW`, поэтому отклоняется до вызова) |
| `GWP_ERROR_NOT_FOUND` | онлайн-объекта с таким id нет |
| `GWP_ERROR_INVALID_STATE` | вызов сейчас невозможен (уровень не загружен) |

## Текущее и целевое состояние

```c
uint32_t npc_movement_type(GwpObjectId npc);        /* GWP_MOVEMENT_*: чем НПС двигается сейчас */
uint32_t npc_target_movement_type(GwpObjectId npc); /* GWP_MOVEMENT_*: к чему переходит */
uint32_t npc_target_body_state(GwpObjectId npc);    /* GWP_BODY_* */
uint32_t npc_target_mental_state(GwpObjectId npc);  /* GWP_MENTAL_* */
```

Lua: `npc:movement_type()`, `npc:target_movement_type()`, `npc:target_body_state()`, `npc:target_mental_state()`. Эвалюаторы менеджера состояний сравнивают нужное состояние именно с `target_*`: `state_mgr_movement` — `target_movement_type()` и отсутствие поворота, `state_mgr_bodystate` — `target_body_state()`, `state_mgr_mental` — `target_mental_state()`.

Для объекта, который не онлайн-сталкер, функции возвращают то же, что Lua-метод, — `GWP_MOVEMENT_STAND`, `GWP_MOVEMENT_STAND`, `GWP_BODY_STAND`, `GWP_MENTAL_DANGER` — но без ошибки скрипта (`CAI_Stalker : cannot access class member ...!`), которую пишет Lua.

## Поворот и разрешение двигаться

```c
int       npc_is_body_turning(GwpObjectId npc);
int       npc_movement_enabled(GwpObjectId npc);
GwpResult npc_enable_movement(const GwpPlugin* self, GwpObjectId npc, int enable);
```

Любой онлайн-НПС — сталкер или монстр.

- `npc_is_body_turning` — `npc:is_body_turning()`: `1`, пока тело (у сталкера — и голова) не повернулось к целевому направлению. Менеджер состояний не считает движение выставленным, пока НПС поворачивается.
- `npc_movement_enabled` — `npc:movement_enabled()`: `1`, если НПС вообще может ходить.
- `npc_enable_movement` — `npc:movement_enabled(enable)`: разрешить (`enable != 0`) или запретить движение.

Не НПС: `0` / `GWP_ERROR_INVALID_ARGUMENT` (объекта нет онлайн — `GWP_ERROR_NOT_FOUND`, остальные коды — см. "[Общие правила](#общие-правила)").

## special_danger_move и патрульный путь

```c
int       npc_special_danger_move(GwpObjectId npc);
GwpResult npc_set_special_danger_move(const GwpPlugin* self, GwpObjectId npc, int value);
GwpResult npc_inactualize_patrol_path(const GwpPlugin* self, GwpObjectId npc);
```

Только онлайн-сталкер.

- `npc_special_danger_move` / `npc_set_special_danger_move` — `npc:special_danger_move()` и `npc:special_danger_move(value)`: «опасный» вариант анимаций ходьбы. Менеджер состояний включает его для состояний с полем `special_danger_move` в `state_lib` и выключает для остальных (`state_mgr.script`).
- `npc_inactualize_patrol_path` — `npc:inactualize_patrol_path()`: патрульный путь пересоберётся на следующем обновлении. Менеджер состояний зовёт его, когда НПС уходит в простой, перед `set_path_type(game_object.level_path)`.

Не онлайн-сталкер: `0` / `GWP_ERROR_INVALID_ARGUMENT` (объекта нет онлайн — `GWP_ERROR_NOT_FOUND`, остальные коды — см. "[Общие правила](#общие-правила)").

## npc_accessible

```c
int npc_accessible(GwpObjectId npc, uint32_t level_vertex);
```

`1`, если НПС может пойти в вершину AI-графа `level_vertex`: её пускают его рестрикторы (зоны, куда НПС нельзя или откуда нельзя выходить) — `npc:accessible(vertex_id)` в Lua. Любой онлайн-НПС: сталкер или монстр. Вершину объекта даёт `object_level_vertex` группы "[Игровые объекты](../objects/)", вершину под точкой — `level_vertex_at_position(xyz)` группы "[Уровень и мир](../level/#вершины-ai-графа)".

`0` — вершина недоступна, вершина невалидна (`GWP_INVALID_LEVEL_VERTEX` или вне графа; Lua тогда тоже отвечает `false`), объект не онлайн-НПС (Lua-метод тогда пишет ошибку скрипта `CRestrictedObject : cannot access class member accessible!`).

```cpp
// Первая проверка utils.send_to_nearest_accessible_vertex: доступна ли НПС вершина цели (здесь - трупа).
// object_level_vertex - вершина, которую движок хранит за объектом (obj:level_vertex_id() в Lua);
// для трупа не онлайн она GWP_INVALID_LEVEL_VERTEX, и npc_accessible ниже честно ответит 0.
const uint32_t vertex = api->object_level_vertex(corpse);
// Функции чтения self не принимают: они ничего не меняют в игре.
if (!api->npc_accessible(npc, vertex))
    return; // за рестриктором или вне AI-графа: Lua-скрипт тогда ищет ближайшую доступную (accessible_nearest)
```

## Путь НПС

Куда и как идёт сталкер — сеттеры движения экшенов схем (`reach_task`, анимточка, укрытие, солдаты патруля). Каждая функция зовёт тот же метод `CScriptGameObject`, что и Lua. То, что Lua только пишет в лог (не тот объект, значение вне списка, невалидная вершина), здесь отклоняется с `GWP_ERROR_INVALID_ARGUMENT` (объекта нет онлайн — `GWP_ERROR_NOT_FOUND`, остальные коды — см. "[Общие правила](#общие-правила)") и без ошибки скрипта в логе. То, на чём Lua падает, отклоняется тоже.

Значения `GWP_DETAIL_PATH_*` и `GWP_ALIFE_MOVEMENT_*` — в "[Константах](#константы)".

```c
GwpResult npc_set_dest_level_vertex(const GwpPlugin* self, GwpObjectId npc, uint32_t level_vertex);
GwpResult npc_set_dest_game_vertex(const GwpPlugin* self, GwpObjectId npc, uint32_t game_vertex);
GwpResult npc_set_desired_position(const GwpPlugin* self, GwpObjectId npc, const float* xyz);
GwpResult npc_set_desired_direction(const GwpPlugin* self, GwpObjectId npc, const float* dir);
GwpResult npc_set_detail_path_type(const GwpPlugin* self, GwpObjectId npc, uint32_t detail_path_type);
GwpResult npc_set_movement_selection_type(const GwpPlugin* self, GwpObjectId npc, uint32_t selection_type);
uint32_t  npc_path_type(GwpObjectId npc);
uint32_t  npc_detail_path_type(GwpObjectId npc);
uint32_t  npc_mental_state(GwpObjectId npc);
int       npc_accessible_position(GwpObjectId npc, const float xyz[3]);
uint32_t  npc_accessible_nearest(GwpObjectId npc, const float xyz[3], float out_xyz[3]);
uint32_t  npc_location_on_path(GwpObjectId npc, float distance, float out_xyz[3]);
int       npc_path_completed(GwpObjectId npc);
uint32_t  object_game_vertex(GwpObjectId id);
uint32_t  npc_dest_level_vertex(GwpObjectId npc);
uint32_t  npc_dest_game_vertex(GwpObjectId npc);
```

| Функция | Lua | Особенности |
|---|---|---|
| `npc_set_dest_level_vertex` | `set_dest_level_vertex_id(v)` | отклоняет и вершину, которую не пускают рестрикторы НПС: Lua пишет «not accessible by its restrictors» и оставляет старую цель. Невалидная вершина и запрещённая рестрикторами — `GWP_ERROR_INVALID_ARGUMENT`, у уровня нет AI-графа — `GWP_ERROR_INVALID_STATE` |
| `npc_set_dest_game_vertex` | `set_dest_game_vertex_id(v)` | вершина глобального графа (идти на другую локацию или в другой её край). Невалидная вершина — `GWP_ERROR_INVALID_ARGUMENT`, глобального графа нет — `GWP_ERROR_INVALID_STATE` |
| `npc_set_desired_position` | `set_desired_position(pos)` | `NULL` — `set_desired_position()`, сброс; позиция с NaN или бесконечностью — `GWP_ERROR_INVALID_ARGUMENT` |
| `npc_set_desired_direction` | `set_desired_direction(dir)` | `NULL` — сброс; нулевой вектор отклоняется (Lua пишет в лог и всё равно ставит нулевое направление — эта ошибка движка не перенесена), остальные нормализуются один раз, как в Lua вне режима ТЧ |
| `npc_set_detail_path_type` | `set_detail_path_type(move.line)` | `GWP_DETAIL_PATH_*` |
| `npc_set_movement_selection_type` | `set_movement_selection_type(game_object.alifeMovementType*)` | Lua-метод падает на не-сталкере, здесь — отказ |
| `npc_path_type` | `path_type()` | `GWP_PATH_*`; `GWP_PATH_NONE` для не того объекта |
| `npc_detail_path_type` | `detail_path_type()` | значение менеджера движения; Lua-метод всегда отвечает `move.line` (дефект движка, сюда не перенесён) |
| `npc_mental_state` | `mental_state()` | текущая психика (целевая — `npc_target_mental_state`); `GWP_MENTAL_DANGER` для не того объекта |
| `npc_accessible_position` | `accessible(pos)` | позицию пускают рестрикторы; любой НПС |
| `npc_accessible_nearest` | `accessible_nearest(pos)` | ближайшая доступная вершина для запрещённой позиции, её позиция — в `out_xyz`; для разрешённой позиции — `GWP_INVALID_LEVEL_VERTEX` без лога (Lua пишет «already accessible»); любой НПС |
| `npc_location_on_path` | `location_on_path(dist)` | точка в `dist` метрах впереди по текущему пути — в `out_xyz`, её вершина — результат; без актуального пути (или в его конце) — позиция и вершина самого НПС, как в Lua; `GWP_INVALID_LEVEL_VERTEX` — только не тот объект или НПС без вершины; любой НПС |
| `npc_path_completed` | `path_completed()` | путь пройден до конца; любой НПС |
| `object_game_vertex` | `obj:game_vertex_id()` | вершина глобального графа AI-локации объекта; любой онлайн-объект; `GWP_INVALID_GAME_VERTEX` без него. Пара к `object_level_vertex` группы "[Игровые объекты](../objects/)" |
| `npc_target_path_type`, `npc_target_detail_path_type` | — (в Lua геттера нет) | целевой тип пути и детального пути: что запросил последний сеттер. `npc_path_type` / `npc_detail_path_type` отдают текущие — их менеджер движения берёт из цели только на своём следующем обновлении, сразу после сеттера там ещё старое значение. Для сверки нативного экшена (режим `2`) сравнивайте целевые |
| `npc_dest_level_vertex`, `npc_dest_game_vertex` | — (в Lua геттера нет) | куда ведёт путь сейчас: что оставил последний `set_dest_*_vertex_id` или сам движок; для сверки нативного экшена с Lua-шагом (режим `2`) |

Укрытие вершины в направлении (`level.high_cover_in_direction`) — группа `level`, страница "[Уровень и мир](../level/#укрытие-вершины)".

Патрульный путь НПС — `npc_set_patrol_path(self, npc, name, start_type, route_type, random)`, `npc_set_start_point(self, npc, point)`, `npc_patrol_point_index(npc)`, `npc_patrol_path_name(npc, out, cap)` — описан вместе с точками путей и событиями прихода в точку на странице "[Патрульные пути](../patrol/#путь-нпс)".

Вместе `npc_accessible`, `npc_accessible_nearest` и `npc_set_dest_level_vertex` дают `utils.send_to_nearest_accessible_vertex`:

```cpp
// utils.send_to_nearest_accessible_vertex(npc, vertex): идти в вершину, а если её не пускают рестрикторы
// (зона, из которой НПС нельзя выходить) - в ближайшую доступную. Возвращает вершину, куда НПС пошёл,
// или GWP_INVALID_LEVEL_VERTEX, если идти некуда или движок отказал.
// self - хэндл плагина из gwp_plugin_init (в gwp::Plugin - self()): его берут все функции, которые меняют
// игру, чтобы в логе отказа было видно, какой плагин ошибся.
uint32_t send_to_nearest_accessible_vertex(const GwpEngineApi* api, const GwpPlugin* self, GwpObjectId npc,
                                           uint32_t vertex)
{
    // Функции чтения (npc_accessible, level_vertex_position, npc_accessible_nearest) self не принимают
    if (!api->npc_accessible(npc, vertex))
    {
        // Позиция вершины - та же точка, от которой Lua ищет ближайшую доступную
        float target[3]{};
        float nearest[3]{};
        if (!api->level_vertex_position(vertex, target))
            return GWP_INVALID_LEVEL_VERTEX; // вершины нет в графе: Lua здесь тоже ничего не находит
        vertex = api->npc_accessible_nearest(npc, target, nearest);
        if (vertex == GWP_INVALID_LEVEL_VERTEX)
            return vertex;
    }
    // Тип пути - по уровню: Lua-экшены ставят его перед этим вызовом, здесь для наглядности.
    // Код проверяем: GWP_ERROR_NOT_FOUND - НПС ушёл в офлайн, GWP_ERROR_INVALID_ARGUMENT - это не сталкер;
    // в обоих случаях ставить цель пути дальше бессмысленно.
    if (api->npc_set_path_type(self, npc, GWP_PATH_LEVEL) != GWP_OK)
        return GWP_INVALID_LEVEL_VERTEX;
    // Цель пути. Отказ здесь (GWP_ERROR_INVALID_ARGUMENT) бывает и для вершины, которую не пускают
    // рестрикторы, - но мы только что выбрали доступную
    if (api->npc_set_dest_level_vertex(self, npc, vertex) != GWP_OK)
        return GWP_INVALID_LEVEL_VERTEX;
    return vertex;
}
```

Командир отряда идёт к цели на другом конце уровня или на другой локации (`reach_task`, `commander_execute`):

```cpp
// Командир идёт к цели. api и self передаёт вызывающий: их плагин запомнил в gwp_plugin_init
// (в gwp::Plugin - api() и self()). self - первый аргумент каждой функции, которая меняет игру:
// по нему строка лога об отказе называет плагин.
void commander_go_to(const GwpEngineApi* api, const GwpPlugin* self, GwpObjectId npc, GwpObjectId target)
{
    // Своя вершина глобального графа против вершины цели: разные - идти по глобальному графу,
    // та же - по пути уровня в точку цели.
    // Цель может быть офлайн (другая локация), поэтому её вершину берём у серверного объекта (группа alife),
    // а свою - у онлайн-объекта НПС: object_game_vertex = obj:game_vertex_id() в Lua
    // (до переименования функция называлась object_game_vertex_id).
    const uint32_t target_game_vertex = api->alife_object_game_vertex(target);
    if (api->object_game_vertex(npc) != target_game_vertex)
    {
        // Глобальный путь: сначала тип пути, потом цель - как делает reach_task.
        // Отказ типа пути (NOT_FOUND - НПС ушёл в офлайн, INVALID_ARGUMENT - это не сталкер) означает,
        // что и цель не встанет: дальше не идём.
        if (api->npc_set_path_type(self, npc, GWP_PATH_GAME) != GWP_OK)
            return;
        // GWP_ERROR_INVALID_ARGUMENT - у цели нет вершины глобального графа (GWP_INVALID_GAME_VERTEX)
        api->npc_set_dest_game_vertex(self, npc, target_game_vertex);
    }
    else
    {
        // Та же вершина глобального графа: идём по пути уровня к вершине цели (или к ближайшей доступной)...
        float target_xyz[3]{};
        api->alife_object_position(target, target_xyz);
        if (send_to_nearest_accessible_vertex(api, self, npc, api->alife_object_level_vertex(target)) !=
            GWP_INVALID_LEVEL_VERTEX)
        {
            // ...и встаём в точку цели внутри этой вершины (set_desired_position(pos) в Lua)
            api->npc_set_desired_position(self, npc, target_xyz);
        }
    }
}
```

### Поза, звук и снайпер

Функции кемпера:

```c
uint32_t  npc_body_state(GwpObjectId npc);
GwpResult npc_play_sound(const GwpPlugin* self, GwpObjectId npc, uint32_t sound_type, uint32_t max_start_ms,
                         uint32_t min_start_ms, uint32_t max_stop_ms, uint32_t min_stop_ms);
int       npc_sniper_update_rate(GwpObjectId npc);
GwpResult npc_set_sniper_update_rate(const GwpPlugin* self, GwpObjectId npc, int value);
```

- `npc_body_state` — `npc:body_state()`: текущая поза (целевая — `npc_target_body_state`); `GWP_BODY_STAND` для не-сталкера, как в Lua.
- `npc_play_sound` — `npc:play_sound(type, max_start, min_start, max_stop, min_stop)`: звук звукового плеера НПС, время в миллисекундах — как Lua передаёт; сталкер или монстр. Тип звука у сталкера — `GWP_STALKER_SOUND_*` (таблица ниже) или число, которое скрипт зарегистрировал через `npc:add_sound(prefix, count, type, ...)`; у монстра свои типы (`MonsterSound::EType` движка), в заголовке они не названы. Кемпер при тревоге: `npc_play_sound(self, npc, GWP_STALKER_SOUND_ALARM, 1, 0, 1, 0)`.
- `npc_sniper_update_rate` / `npc_set_sniper_update_rate` — `npc:sniper_update_rate()` / `(value)`: ускоренное обновление видимости снайпера (кемпер-снайпер включает его на время скана); сталкер.

Коды `npc_play_sound`:

| Возврат | Когда |
|---|---|
| `GWP_OK` | звук передан звуковому плееру |
| `GWP_ERROR_NOT_MAIN_THREAD` | вызов не с главного потока |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL`; объект онлайн, но не сталкер и не монстр; `max_start_ms < min_start_ms` или `max_stop_ms < min_stop_ms` |
| `GWP_ERROR_NOT_FOUND` | онлайн-объекта с таким id нет; у НПС нет звуков этого типа (Lua тогда молча ничего не играет) |
| `GWP_ERROR_INVALID_STATE` | вызов сейчас невозможен (уровень не загружен) |

Типы звука сталкера (`StalkerSpace::EStalkerSounds` движка). Список **открыт** выше `GWP_STALKER_SOUND_SCRIPT`: номера, которые зарегистрировали скрипты (`add_sound`), — их собственные, функция передаёт их как есть, и гарантии заголовка на них не распространяются. Остальные значения заморожены (см. "[Значения констант](../conventions/#значения-констант)").

| Константа | Значение | Lua |
|---|---|---|
| `GWP_STALKER_SOUND_DIE` | 0 | `stalker_ids.sound_die` |
| `GWP_STALKER_SOUND_DIE_IN_ANOMALY` | 1 | `stalker_ids.sound_die_in_anomaly` |
| `GWP_STALKER_SOUND_INJURING` | 2 | `stalker_ids.sound_injuring` |
| `GWP_STALKER_SOUND_HUMMING` | 3 | `stalker_ids.sound_humming` |
| `GWP_STALKER_SOUND_ALARM` | 4 | `stalker_ids.sound_alarm` |
| `GWP_STALKER_SOUND_ATTACK_NO_ALLIES` | 5 | `stalker_ids.sound_attack_no_allies` |
| `GWP_STALKER_SOUND_ATTACK_ALLIES_SINGLE_ENEMY` | 6 | `stalker_ids.sound_attack_allies_single_enemy` |
| `GWP_STALKER_SOUND_ATTACK_ALLIES_SEVERAL_ENEMIES` | 7 | `stalker_ids.sound_attack_allies_several_enemies` |
| `GWP_STALKER_SOUND_BACKUP` | 8 | `stalker_ids.sound_backup` |
| `GWP_STALKER_SOUND_DETOUR` | 9 | `stalker_ids.sound_detour` |
| `GWP_STALKER_SOUND_SEARCH1_WITH_ALLIES` | 10 | `stalker_ids.sound_search1_with_allies` |
| `GWP_STALKER_SOUND_SEARCH1_NO_ALLIES` | 11 | `stalker_ids.sound_search1_no_allies` |
| `GWP_STALKER_SOUND_ENEMY_LOST_NO_ALLIES` | 12 | `stalker_ids.sound_enemy_lost_no_allies` |
| `GWP_STALKER_SOUND_ENEMY_LOST_WITH_ALLIES` | 13 | `stalker_ids.sound_enemy_lost_with_allies` |
| `GWP_STALKER_SOUND_INJURING_BY_FRIEND` | 14 | `stalker_ids.sound_injuring_by_friend` |
| `GWP_STALKER_SOUND_PANIC_HUMAN` | 15 | `stalker_ids.sound_panic_human` |
| `GWP_STALKER_SOUND_PANIC_MONSTER` | 16 | `stalker_ids.sound_panic_monster` |
| `GWP_STALKER_SOUND_TOLLS` | 17 | `stalker_ids.sound_tolls` |
| `GWP_STALKER_SOUND_WOUNDED` | 18 | `stalker_ids.sound_wounded` |
| `GWP_STALKER_SOUND_GRENADE_ALARM` | 19 | `stalker_ids.sound_grenade_alarm` |
| `GWP_STALKER_SOUND_FRIENDLY_GRENADE_ALARM` | 20 | `stalker_ids.sound_friendly_grenade_alarm` |
| `GWP_STALKER_SOUND_NEED_BACKUP` | 21 | `stalker_ids.sound_need_backup` |
| `GWP_STALKER_SOUND_RUNNING_IN_DANGER` | 22 | `stalker_ids.sound_running_in_danger` |
| `GWP_STALKER_SOUND_KILL_WOUNDED` | 23 | `stalker_ids.sound_kill_wounded` |
| `GWP_STALKER_SOUND_ENEMY_CRITICALLY_WOUNDED` | 24 | `stalker_ids.sound_enemy_critically_wounded` |
| `GWP_STALKER_SOUND_ENEMY_KILLED_OR_WOUNDED` | 25 | — (`stalker_ids.sound_enemy_killed_or_wounded` в Lua — другое число: экспорт движка отдаёт под этим именем маску звука, а не тип) |
| `GWP_STALKER_SOUND_THROW_GRENADE` | 26 | — (в Lua имени нет) |
| `GWP_STALKER_SOUND_SCRIPT` | 27 | `stalker_ids.sound_script`: первый номер звуков скриптов, выше — открытый список |

```cpp
// Кемпер заметил врага: крикнуть «тревога» (xr_camper: npc:play_sound(stalker_ids.sound_alarm, 1, 0, 1, 0)).
// api и self плагин запомнил в gwp_plugin_init (в gwp::Plugin - api() и self()); self - первый аргумент
// npc_play_sound, как у всех функций, которые меняют игру: по нему лог отказа называет плагин.
void camper_alarm(const GwpEngineApi* api, const GwpPlugin* self, GwpObjectId npc)
{
    // Времена в миллисекундах: max_start = 1, min_start = 0 - начать сразу, max_stop = 1, min_stop = 0 - сразу
    // отпустить плеер для следующего звука. max меньше min отклоняется с GWP_ERROR_INVALID_ARGUMENT.
    const GwpResult r = api->npc_play_sound(self, npc, GWP_STALKER_SOUND_ALARM, 1, 0, 1, 0);
    if (r == GWP_ERROR_NOT_FOUND)
    {
        // Либо НПС уже не онлайн, либо в его звуковой схеме нет звуков тревоги (Lua в этом случае
        // молча ничего не играет). Это не ошибка плагина: просто остаёмся без звука.
    }
}
```

## Отличия от Lua

| | Lua | Plugin API |
|---|---|---|
| объект не того вида | ошибка скрипта `CAI_Stalker : cannot access class member ...!`, метод ничего не делает или возвращает значение по умолчанию | то же значение по умолчанию или `GWP_ERROR_INVALID_ARGUMENT` (объекта нет онлайн — `GWP_ERROR_NOT_FOUND`), без ошибки скрипта |
| кто меняет НПС | любой скрипт, в логе не видно кто | функции установки принимают `self`: отказ в логе называет плагин |
| `play_sound` с типом, звуков которого у НПС нет | молча ничего не играет | `GWP_ERROR_NOT_FOUND` |
| поза не из списка | `THROW` внутри движка | `GWP_ERROR_INVALID_ARGUMENT` |
| значения | таблицы `move.*`, `anim.*`, `game_object.*_path` | `GWP_MOVEMENT_*`, `GWP_BODY_*`, `GWP_MENTAL_*`, `GWP_PATH_*` — те же числа |
| `movement_enabled` | один метод: без аргумента читает, с аргументом пишет | `npc_movement_enabled` и `npc_enable_movement` |
| `accessible` | один метод для вершины и для позиции | `npc_accessible` — вершина, `npc_accessible_position` — позиция |
| `set_desired_position`, `set_desired_direction` | две перегрузки: без аргумента — сброс | `NULL` — сброс |
| `detail_path_type` | всегда `move.line` | настоящее значение |

## Пример

То, что делают экшены и эвалюаторы менеджера состояний для состояния «идти спокойно стоя»: выставить позу, психику и движение, а о готовности судить по `target_*` и повороту.

```cpp
// Состояние плагина: api и self запоминаются в gwp_plugin_init (в gwp::Plugin это api() и self()).
// self - хэндл плагина: его первым аргументом берут все функции, которые меняют игру, чтобы лог
// отклонённого вызова назвал плагин.
struct State
{
    const GwpEngineApi* api;
    const GwpPlugin* self;
};

// «Идти спокойно стоя». Возвращает true, когда движок уже переходит в это состояние и НПС не поворачивается.
bool walk_calm(const State* s, GwpObjectId npc)
{
    const GwpEngineApi* api = s->api;

    // Экшены: state_mgr_bodystate (set_body_state(move.standing)), state_mgr_mental (set_mental_state(anim.free)),
    // state_mgr_movement (set_movement_type(move.walk)). Это цели: НПС переходит в них за несколько кадров.
    // Первый отказ говорит обо всём: GWP_ERROR_NOT_FOUND - НПС ушёл в офлайн, GWP_ERROR_INVALID_ARGUMENT -
    // это не сталкер. Остальные вызовы тогда тоже откажут, поэтому выходим сразу.
    if (api->npc_set_body_state(s->self, npc, GWP_BODY_STAND) != GWP_OK)
        return false;
    api->npc_set_mental_state(s->self, npc, GWP_MENTAL_FREE);
    api->npc_set_movement_type(s->self, npc, GWP_MOVEMENT_WALK);

    // Эвалюатор state_mgr_movement: движение уже выставлено (сравниваем с целевым, а не текущим
    // movement_type - текущее движок сменит только через кадр-другой) и тело не поворачивается.
    // Функции чтения self не принимают.
    return api->npc_target_movement_type(npc) == GWP_MOVEMENT_WALK && !api->npc_is_body_turning(npc);
}

// Уход в простой (state_mgr.script): патрульный путь пересобрать на следующем обновлении,
// дальше идти по пути уровня - ровно в таком порядке, как делает Lua.
void go_idle(const State* s, GwpObjectId npc)
{
    s->api->npc_inactualize_patrol_path(s->self, npc);
    s->api->npc_set_path_type(s->self, npc, GWP_PATH_LEVEL);
}
```

## Функции группы

| Функция | Поток | Объект другого класса: не сталкер (не НПС) |
|---|---|---|
| `npc_set_movement_type(self, npc, movement_type)` | главный | `GWP_ERROR_INVALID_ARGUMENT` |
| `npc_set_body_state(self, npc, body_state)` | главный | `GWP_ERROR_INVALID_ARGUMENT` |
| `npc_set_mental_state(self, npc, mental_state)` | главный | `GWP_ERROR_INVALID_ARGUMENT` |
| `npc_set_path_type(self, npc, path_type)` | главный | `GWP_ERROR_INVALID_ARGUMENT` |
| `npc_movement_type(npc)` | главный | `GWP_MOVEMENT_STAND` |
| `npc_target_movement_type(npc)` | главный | `GWP_MOVEMENT_STAND` |
| `npc_target_body_state(npc)` | главный | `GWP_BODY_STAND` |
| `npc_target_mental_state(npc)` | главный | `GWP_MENTAL_DANGER` |
| `npc_is_body_turning(npc)` | главный | `0` (любой НПС) |
| `npc_movement_enabled(npc)` | главный | `0` (любой НПС) |
| `npc_enable_movement(self, npc, enable)` | главный | `GWP_ERROR_INVALID_ARGUMENT` (любой НПС) |
| `npc_special_danger_move(npc)` | главный | `0` |
| `npc_set_special_danger_move(self, npc, value)` | главный | `GWP_ERROR_INVALID_ARGUMENT` |
| `npc_inactualize_patrol_path(self, npc)` | главный | `GWP_ERROR_INVALID_ARGUMENT` |
| `npc_accessible(npc, level_vertex)` | главный | `0` (любой НПС) |
| `npc_set_dest_level_vertex(self, npc, level_vertex)` | главный | `GWP_ERROR_INVALID_ARGUMENT` |
| `npc_set_dest_game_vertex(self, npc, game_vertex)` | главный | `GWP_ERROR_INVALID_ARGUMENT` |
| `npc_set_desired_position(self, npc, xyz)` | главный | `GWP_ERROR_INVALID_ARGUMENT` |
| `npc_set_desired_direction(self, npc, dir)` | главный | `GWP_ERROR_INVALID_ARGUMENT` |
| `npc_set_detail_path_type(self, npc, detail_path_type)` | главный | `GWP_ERROR_INVALID_ARGUMENT` |
| `npc_set_movement_selection_type(self, npc, selection_type)` | главный | `GWP_ERROR_INVALID_ARGUMENT` |
| `npc_path_type(npc)` | главный | `GWP_PATH_NONE` |
| `npc_detail_path_type(npc)` | главный | `GWP_DETAIL_PATH_SMOOTH` |
| `npc_mental_state(npc)` | главный | `GWP_MENTAL_DANGER` |
| `npc_accessible_position(npc, xyz)` | главный | `0` (любой НПС) |
| `npc_accessible_nearest(npc, xyz, out_xyz)` | главный | `GWP_INVALID_LEVEL_VERTEX` (любой НПС) |
| `npc_location_on_path(npc, distance, out_xyz)` | главный | `GWP_INVALID_LEVEL_VERTEX` (любой НПС) |
| `npc_path_completed(npc)` | главный | `0` (любой НПС) |
| `object_game_vertex(id)` | главный | `GWP_INVALID_GAME_VERTEX` (любой объект) |
| `npc_target_path_type(npc)` | главный | `GWP_PATH_NONE` |
| `npc_target_detail_path_type(npc)` | главный | `GWP_DETAIL_PATH_SMOOTH` |
| `npc_dest_level_vertex(npc)` | главный | `GWP_INVALID_LEVEL_VERTEX` |
| `npc_dest_game_vertex(npc)` | главный | `GWP_INVALID_GAME_VERTEX` |
| `npc_set_patrol_path(self, npc, name, start_type, route_type, random)` | главный | `GWP_ERROR_INVALID_ARGUMENT` |
| `npc_body_state(npc)` | главный | `GWP_BODY_STAND` |
| `npc_play_sound(self, npc, sound_type, max_start_ms, min_start_ms, max_stop_ms, min_stop_ms)` | главный | `GWP_ERROR_INVALID_ARGUMENT` (любой НПС) |
| `npc_sniper_update_rate(npc)` | главный | `0` |
| `npc_set_sniper_update_rate(self, npc, value)` | главный | `GWP_ERROR_INVALID_ARGUMENT` |
| `npc_set_start_point(self, npc, point)` | главный | `GWP_ERROR_INVALID_ARGUMENT` (любой НПС) |
| `npc_patrol_point_index(npc)` | главный | `GWP_INVALID_PATROL_POINT` (любой НПС) |
| `npc_patrol_path_name(npc, out, cap)` | главный | `0` (любой НПС) |

Функции установки (с `self`) для объекта, которого нет онлайн, возвращают `GWP_ERROR_NOT_FOUND`, функции чтения — то же значение по умолчанию; остальные коды отказа — см. "[Общие правила](#общие-правила)".

Константы: `GWP_MOVEMENT_*`, `GWP_BODY_*`, `GWP_MENTAL_*`, `GWP_PATH_*`, `GWP_DETAIL_PATH_*`, `GWP_ALIFE_MOVEMENT_*`, `GWP_STALKER_SOUND_*`, `GWP_INVALID_GAME_VERTEX`.

Функции — в конце `GwpEngineApi`, версия 0.1. Проверка наличия группы: `GWP_API_HAS(api, npc_inactualize_patrol_path)`; `npc_accessible` — `GWP_API_HAS(api, npc_accessible)`; путь НПС — `GWP_API_HAS(api, object_game_vertex)` (до переименования — `object_game_vertex_id`), куда ведёт путь — `GWP_API_HAS(api, npc_dest_game_vertex)`, патрульный путь НПС — `GWP_API_HAS(api, npc_patrol_path_name)`; поза, звук и снайпер — `GWP_API_HAS(api, npc_set_sniper_update_rate)`, целевые типы пути — `GWP_API_HAS(api, npc_target_detail_path_type)`.
