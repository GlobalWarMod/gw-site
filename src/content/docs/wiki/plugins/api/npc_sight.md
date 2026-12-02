---
title: "Plugin API: взгляд НПС"
description: "Куда смотрит сталкер: по направлению пути, в точку, в заданном направлении, на объект, по анимации. В Lua это npc:setsight(...) в нескольких формах и npc:sightparams();…"
sidebar:
  label: "Взгляд НПС"
  order: 73
importedUpdated: 2026-11-18
---

Группа доступна с версии **0.1**.

Куда смотрит сталкер: по направлению пути, в точку, в заданном направлении, на объект, по анимации. В Lua это `npc:set_sight(...)` в нескольких формах и `npc:sight_params()`; менеджер состояний выставляет взгляд в `state_mgr_direction.script` и `state_mgr_movement.script`. Функции группы повторяют **те формы `set_sight`, которыми пользуется менеджер состояний**, по одной функции на форму.

Каждая функция вызывает тот же метод движка, что и Lua-вызов (`CScriptGameObject::set_sight` нужной формы), поэтому движок делает то же, что для Lua. До вызова хост проверяет поток, хэндл плагина, класс объекта, тип взгляда и цель: неверный вызов возвращает точный код ошибки (см. "[Общие правила](#общие-правила)") без ошибки скрипта `CSightManager : cannot access class member set_sight!` в логе.

Обёртки в `gwp::Plugin` для этой группы нет: плагин зовёт сырые функции через `api()` (см. "[Пример](#пример)").

## Общие правила

- Все функции работают только с **онлайн-сталкером** (класс `AI_STL_S`), как и Lua-методы `set_sight` и `sight_params`.
- Функции установки первым аргументом принимают `const GwpPlugin* self` — хэндл плагина из `gwp_plugin_init` (в `gwp::Plugin` — `self()`): по нему лог отклонённого вызова называет плагин. Правило общее для всего API, см. "[Изменение игры и коды ошибок](../conventions/#изменение-игры-и-коды-ошибок)". `npc_sight_params` ничего не меняет и `self` не принимает.
- Только главный поток.
- Как и в Lua, функции задают **цель** взгляда: голова и тело поворачиваются к ней за несколько кадров (`npc_is_body_turning` группы "[Движение и тело НПС](../npc_body/#поворот-и-разрешение-двигаться)").
- `torso_look` во всех формах — поворачивать не только голову, но и торс.

Коды функций установки, в порядке проверок:

| Возврат | Когда |
|---|---|
| `GWP_OK` | взгляд передан движку |
| `GWP_ERROR_NOT_MAIN_THREAD` | вызов не с главного потока; в логе — `! [plugin:<id аддона>] [npc_sight] <функция> called outside the main thread, ignored` |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL` (в логе — `! [npc_sight] <функция> called without the plugin handle (self), ignored`); объект онлайн, но не сталкер; тип взгляда больше `GWP_SIGHT_ANIMATION_DIRECTION` (значения заморожены, всё выше последней константы отклоняется, см. "[Значения констант](../conventions/#значения-констант)"); `GWP_SIGHT_OBJECT` / `GWP_SIGHT_FIRE_OBJECT` в формах без объекта, `GWP_SIGHT_LOOK_OVER` в любой форме, `GWP_SIGHT_FIRE_POSITION` везде, кроме `npc_set_sight_position` (см. "[npc_set_sight_type](#npc_set_sight_type)"); нет нужной точки или направления; вектор с `NaN` или бесконечностью |
| `GWP_ERROR_NOT_FOUND` | онлайн-объекта с id НПС нет (в том числе `GWP_INVALID_OBJECT_ID`); у `npc_set_sight_object` — нет онлайн и цели `target` |
| `GWP_ERROR_INVALID_STATE` | вызов сейчас невозможен (уровень не загружен) |

Отклонённый вызов не пишет ошибку скрипта, как Lua. С ключом запуска `-addon_debug` причина отказа попадает в лог с именем плагина: `~ [plugin:<id аддона>] <функция>: <причина>`.

## Типы взгляда

Числа — те же, что у движка и в Lua (`CSightParams.eSightType*`, а часть — ещё и в таблице `look`): их можно передавать без перевода.

| Константа | Значение | Lua |
|---|---|---|
| `GWP_SIGHT_CURRENT_DIRECTION` | 0 | `CSightParams.eSightTypeCurrentDirection`, `look.cur_dir` |
| `GWP_SIGHT_PATH_DIRECTION` | 1 | `CSightParams.eSightTypePathDirection`, `look.path_dir` |
| `GWP_SIGHT_DIRECTION` | 2 | `CSightParams.eSightTypeDirection`, `look.direction` |
| `GWP_SIGHT_POSITION` | 3 | `CSightParams.eSightTypePosition`, `look.point` |
| `GWP_SIGHT_OBJECT` | 4 | `CSightParams.eSightTypeObject` |
| `GWP_SIGHT_COVER` | 5 | `CSightParams.eSightTypeCover`, `look.danger` |
| `GWP_SIGHT_SEARCH` | 6 | `CSightParams.eSightTypeSearch`, `look.search` |
| `GWP_SIGHT_LOOK_OVER` | 7 | `CSightParams.eSightTypeLookOver` |
| `GWP_SIGHT_COVER_LOOK_OVER` | 8 | `CSightParams.eSightTypeCoverLookOver` |
| `GWP_SIGHT_FIRE_OBJECT` | 9 | `CSightParams.eSightTypeFireObject` |
| `GWP_SIGHT_FIRE_POSITION` | 10 | `CSightParams.eSightTypeFirePosition`, `look.fire_point` |
| `GWP_SIGHT_ANIMATION_DIRECTION` | 11 | `CSightParams.eSightTypeAnimationDirection` |
| `GWP_SIGHT_DUMMY` | `0xFFFFFFFF` | `CSightParams.eSightTypeDummy` |

## npc_set_sight_type

```c
GwpResult npc_set_sight_type(const GwpPlugin* self, GwpObjectId npc, uint32_t sight_type, int torso_look, int path);
```

`npc:set_sight(type, torso_look, path)` — тип без точки. Менеджер состояний так отдаёт поворот анимации: `set_sight(CSightParams.eSightTypeAnimationDirection, false, false)` — это `npc_set_sight_type(self, npc, GWP_SIGHT_ANIMATION_DIRECTION, 0, 0)`.

`GWP_SIGHT_OBJECT` и `GWP_SIGHT_FIRE_OBJECT` здесь, в `npc_set_sight_position` и в `npc_set_sight_direction` отклоняются с `GWP_ERROR_INVALID_ARGUMENT`: объект этими формами не передать, и менеджер взгляда на следующем обновлении обратился бы к пустому объекту (вылет). Для взгляда на объект — `npc_set_sight_object`.

Так же отклоняются:

- `GWP_SIGHT_LOOK_OVER` — во всех трёх формах: у действия взгляда движка (`CSightAction`) для него нет ветки, на следующем обновлении сработал бы `NODEFAULT` (в релизе — неопределённое поведение).
- `GWP_SIGHT_FIRE_POSITION` — здесь и в `npc_set_sight_direction`: движок превращает его в `GWP_SIGHT_POSITION` только в форме с точкой (`npc_set_sight_position`), в остальных формах ветки для него тоже нет.

## npc_set_sight_position

```c
GwpResult npc_set_sight_position(const GwpPlugin* self, GwpObjectId npc, uint32_t sight_type, const float* point_xyz);
```

`npc:set_sight(type, point, 0)` — тип с необязательной точкой; `point_xyz == NULL` — `nil` в Lua. Так менеджер состояний ставит взгляд из `look_position_type`: `set_sight(look_position_type(npc, st), nil, 0)`, например `npc_set_sight_position(self, npc, GWP_SIGHT_PATH_DIRECTION, NULL)`.

`GWP_SIGHT_FIRE_POSITION` движок, как и для Lua, превращает в `GWP_SIGHT_POSITION` с поворотом торса. Точка с `NaN` или бесконечностью отклоняется с `GWP_ERROR_INVALID_ARGUMENT` при любом типе: она попала бы в углы головы.

С `GWP_SIGHT_DIRECTION` точка — это направление: нулевая или нечисловая отклоняется с `GWP_ERROR_INVALID_ARGUMENT`, как в `npc_set_sight_direction`.

## npc_set_sight_direction

```c
GwpResult npc_set_sight_direction(const GwpPlugin* self, GwpObjectId npc, uint32_t sight_type, const float dir[3],
                                  int torso_look);
```

`npc:set_sight(type, dir, torso_look)` — тип с вектором, обычно `GWP_SIGHT_DIRECTION` с единичным направлением: `set_sight(look.direction, dir, true)` в `state_mgr_direction.script`.

- Для `GWP_SIGHT_DIRECTION` направление длиной не 1 движок нормализует, как для Lua (в отладочной сборке срабатывает проверка `non-normalized direction passed`). Lua-вызов при этом меняет сам переданный `vector`; здесь нормализуется копия, массив плагина не меняется.
- Нулевой или нечисловой (`NaN`, бесконечность) вектор для `GWP_SIGHT_DIRECTION` отклоняется с `GWP_ERROR_INVALID_ARGUMENT`: в менеджере взгляда он дал бы `NaN`. Нечисловой вектор отклоняется и при любом другом типе.
- `dir == NULL` — `GWP_ERROR_INVALID_ARGUMENT`.

## npc_set_sight_object

```c
GwpResult npc_set_sight_object(const GwpPlugin* self, GwpObjectId npc, GwpObjectId target, int torso_look,
                               int fire_object, int no_pitch);
```

`npc:set_sight(target, torso_look, fire_object, no_pitch)` — смотреть на онлайн-объект `target`. `fire_object` — целиться в него, `no_pitch` — держать голову ровно, без наклона. Трёхаргументная форма Lua `set_sight(obj, torso, fire)` — это та же функция с `no_pitch = 0`. Менеджер состояний: `set_sight(obj, true, false, false)` и `set_sight(obj, true, true)`.

`target` не онлайн (в том числе `GWP_INVALID_OBJECT_ID`) — `GWP_ERROR_NOT_FOUND`, как и сам НПС `npc` не онлайн; функция отказывает до вызова, потому что Lua-метод с `nil` вместо объекта обращается по пустому указателю.

## npc_sight_params и GwpSightParams

```c
int npc_sight_params(GwpObjectId npc, GwpSightParams* out);

typedef struct GwpSightParams
{
    uint32_t size;       /* sizeof(GwpSightParams) плагина: в следующих версиях поля могут добавиться в конец */
    uint32_t sight_type; /* GWP_SIGHT_* */
    GwpObjectId object;  /* на кого смотрит, GWP_INVALID_OBJECT_ID - ни на кого */
    uint16_t reserved;
    float vector[3];     /* направление или точка типа взгляда */
} GwpSightParams;
```

`npc:sight_params()`: поля `m_sight_type`, `m_object`, `m_vector` Lua-объекта `CSightParams`. Перед вызовом заполните `out->size = sizeof(GwpSightParams)`: движок пишет `min(size, свой sizeof)` байт и записывает это число в `size` (плагин новее движка видит, какие поля не заполнены). Возвращает `1` и заполняет `out`. `0` — объект не онлайн-сталкер, `out == NULL` или `size` меньше, чем нужно для `sight_type` (тогда в `out` ничего не пишется); для не-сталкера в `out` — то, что вернул бы Lua: `GWP_SIGHT_DUMMY`, `GWP_INVALID_OBJECT_ID`, вектор из `FLT_MAX`.

## Отличия от Lua

| | Lua | Plugin API |
|---|---|---|
| формы | один `set_sight` с восемью перегрузками | четыре функции по формам менеджера состояний |
| не сталкер | ошибка скрипта `CSightManager : cannot access class member set_sight!` | `GWP_ERROR_INVALID_ARGUMENT`; объекта нет онлайн — `GWP_ERROR_NOT_FOUND` |
| кто меняет взгляд | любой скрипт, в логе не видно кто | функции установки принимают `self`: отказ в логе называет плагин |
| `nil` вместо объекта | обращение по пустому указателю | `GWP_ERROR_NOT_FOUND` |
| ненормированное направление | нормализуется переданный `vector` | нормализуется копия |
| нулевое направление | `NaN` в менеджере взгляда | `GWP_ERROR_INVALID_ARGUMENT` |
| `look_over`, `fire_point` не в форме с точкой | `NODEFAULT` на следующем обновлении взгляда | `GWP_ERROR_INVALID_ARGUMENT` |
| вектор с `NaN` / бесконечностью | `NaN` в углах головы | `GWP_ERROR_INVALID_ARGUMENT` |
| `sight_params` не у сталкера | ошибка скрипта и `CSightParams` по умолчанию | `0` и те же значения по умолчанию в `out` |

## Пример

Ветки `state_mgr_direction.script`: смотреть на объект, если он задан, иначе в заданном направлении, иначе — по пути.

```cpp
// api и self плагин запоминает в gwp_plugin_init (в gwp::Plugin это api() и self()).
// self - хэндл плагина: его первым аргументом берут функции, которые меняют игру, чтобы лог отказа назвал плагин.
void update_look(const GwpEngineApi* api, const GwpPlugin* self, GwpObjectId npc, GwpObjectId look_object,
                 const float* look_dir /* NULL - направление не задано */)
{
    // look_object: set_sight(obj, true, false, false) - на объект, с поворотом торса, без прицеливания.
    // Если цель уже ушла в офлайн, функция вернёт GWP_ERROR_NOT_FOUND (как и для самого НПС не онлайн), и мы
    // спокойно перейдём к следующей ветке, как Lua-скрипт, у которого объекта больше нет.
    if (look_object != GWP_INVALID_OBJECT_ID &&
        api->npc_set_sight_object(self, npc, look_object, 1, 0, 0) == GWP_OK)
        return;
    // look_dir: set_sight(look.direction, dir, true). Направление - единичный вектор; нулевой вектор
    // движок не принимает (GWP_ERROR_INVALID_ARGUMENT), поэтому его задают только когда он есть.
    if (look_dir)
    {
        api->npc_set_sight_direction(self, npc, GWP_SIGHT_DIRECTION, look_dir, 1);
        return;
    }
    // Иначе - тип из look_position_type без точки: set_sight(type, nil, 0); NULL здесь - это nil из Lua.
    api->npc_set_sight_position(self, npc, GWP_SIGHT_PATH_DIRECTION, nullptr);
}

// Что НПС делает сейчас: смотрит ли он на look_object. npc_sight_params только читает и self не принимает.
// size заполняем обязательно: по нему движок понимает, сколько байт структуры можно записать.
bool looks_at(const GwpEngineApi* api, GwpObjectId npc, GwpObjectId look_object)
{
    GwpSightParams sight{};
    sight.size = sizeof(sight);
    return api->npc_sight_params(npc, &sight) && sight.sight_type == GWP_SIGHT_OBJECT && sight.object == look_object;
}
```

## Функции группы

| Функция | Поток | Описание |
|---|---|---|
| `npc_set_sight_type(self, npc, sight_type, torso_look, path)` | главный | `set_sight(type, torso_look, path)`: тип без точки |
| `npc_set_sight_position(self, npc, sight_type, point_xyz)` | главный | `set_sight(type, point, 0)`: тип с точкой, `NULL` — без неё |
| `npc_set_sight_direction(self, npc, sight_type, dir, torso_look)` | главный | `set_sight(type, dir, torso_look)`: тип с направлением |
| `npc_set_sight_object(self, npc, target, torso_look, fire_object, no_pitch)` | главный | `set_sight(obj, torso_look, fire_object, no_pitch)`: на объект |
| `npc_sight_params(npc, out)` | главный | `sight_params()`: `1` и `GwpSightParams`; `0` — не сталкер |

Функции установки для онлайн-объекта, который не сталкер, возвращают `GWP_ERROR_INVALID_ARGUMENT`, для объекта, которого нет онлайн (НПС или цель `npc_set_sight_object`), — `GWP_ERROR_NOT_FOUND` (остальные коды — см. "[Общие правила](#общие-правила)"). Типы: `GwpSightParams`. Константы: `GWP_SIGHT_*`.

Функции — в конце `GwpEngineApi`, версия 0.1. Проверка наличия группы: `GWP_API_HAS(api, npc_sight_params)`.
