---
title: "Plugin API: патрульные пути"
description: "Патрульный путь — именованная цепочка точек уровня (way-объекты редактора): по ним ходят патрули, walker, кемпер, sleeper, ими размечены места схем. В Lua это класс…"
sidebar:
  label: "Патрульные пути"
  order: 77
importedUpdated: 2026-11-18
---

Группа доступна с версии **0.1**.

Патрульный путь — именованная цепочка точек уровня (`way`-объекты редактора): по ним ходят патрули, walker, кемпер, sleeper, ими размечены места схем. В Lua это класс `patrol(name)`, а путь НПС ставит `npc:set_patrol_path(...)`. Группа `patrol` отдаёт данные путей без Lua-объекта; функции пути у НПС и события прихода в точку — в группе `npc_body` (страница "[Движение и тело НПС](../npc_body/#путь-нпс)").

## Хэндл пути

```c
typedef uint32_t GwpPatrol; /* 0 = GWP_INVALID_PATROL */
#define GWP_INVALID_PATROL_POINT ((uint32_t)0xFFFFFFFFu)

GwpPatrol patrol_find(const char* name);
```

Хэндл называет путь по имени, а не одну его загрузку: пути уровня пересоздаются с каждым уровнем, и хэндл, полученный на одном уровне, на другом отвечает «пути нет» (нули и `GWP_INVALID_*`), пока там нет пути с тем же именем. `patrol_find` возвращает `0`, если на текущем уровне пути с таким именем нет (Lua-конструктор `patrol(name)` тогда падает с «There is no patrol path»), и один и тот же хэндл для одного имени при каждом вызове. Кэш точек в плагине сбрасывается по событию `level_on_start`.

## Точки пути

```c
uint32_t patrol_point_count(GwpPatrol path);
int      patrol_point_position(GwpPatrol path, uint32_t point, float out_xyz[3]);
uint32_t patrol_point_level_vertex(GwpPatrol path, uint32_t point);
uint32_t patrol_point_game_vertex(GwpPatrol path, uint32_t point);
uint32_t patrol_point_flags(GwpPatrol path, uint32_t point);
int      patrol_point_terminal(GwpPatrol path, uint32_t point);
uint32_t patrol_point_name(GwpPatrol path, uint32_t point, char* out, uint32_t cap);
uint32_t patrol_point_index(GwpPatrol path, const char* point_name);
uint32_t patrol_nearest_point(GwpPatrol path, const float xyz[3]);
```

Точка — номер в пути, `0 .. count - 1`, те же числа, что Lua передаёт в `patrol:point(i)`.

| Функция | Lua | Ответ без пути или точки |
|---|---|---|
| `patrol_point_count` | `patrol:count()` | `0` |
| `patrol_point_position` | `patrol:point(i)` | `0`, `out_xyz` не тронут (Lua пишет ошибку и отдаёт первую точку) |
| `patrol_point_level_vertex` | `:level_vertex_id(i)` | `GWP_INVALID_LEVEL_VERTEX` |
| `patrol_point_game_vertex` | `:game_vertex_id(i)` | `GWP_INVALID_GAME_VERTEX` |
| `patrol_point_flags` | `:flags(i):get()`; `:flag(i, n)` — бит `n` | `0` |
| `patrol_point_terminal` | `:terminal(i)` — дальше точки ссылок нет | `0` |
| `patrol_point_name` | `:name(i)` — полное имя с полями: `wp00\|a=walk\|p=50` | `0`; иначе длина полного имени, в `out` — копия с нулём, обрезанная до `cap - 1` |
| `patrol_point_index` | `:index(name)` | `GWP_INVALID_PATROL_POINT` |
| `patrol_nearest_point` | `:get_nearest(pos)` | `GWP_INVALID_PATROL_POINT` |

Поля точки (`a=`, `p=`, `t=`, `sig=`, `ret=`, `syn`) — часть имени: разбирает их сам плагин, как `utils.parse_waypoint_data` в Lua.

## Путь НПС

```c
GwpResult npc_set_patrol_path(const GwpPlugin* self, GwpObjectId npc, const char* name, uint32_t start_type,
                              uint32_t route_type, int random);
GwpResult npc_set_start_point(const GwpPlugin* self, GwpObjectId npc, uint32_t point);
uint32_t  npc_patrol_point_index(GwpObjectId npc);
uint32_t  npc_patrol_path_name(GwpObjectId npc, char* out, uint32_t cap);
```

Как НПС входит в путь (`start_type`, `EPatrolStartType` движка):

| Константа | Значение | Lua |
|---|---|---|
| `GWP_PATROL_START_FIRST` | 0 | `patrol.start` — с первой точки |
| `GWP_PATROL_START_LAST` | 1 | `patrol.stop` — с последней точки |
| `GWP_PATROL_START_NEAREST` | 2 | `patrol.nearest` — с ближайшей точки |
| `GWP_PATROL_START_POINT` | 3 | `patrol.custom` — с точки из `npc_set_start_point` |
| `GWP_PATROL_START_NEXT` | 4 | `patrol.next` — со следующей точки |

Что НПС делает в конце пути (`route_type`, `EPatrolRouteType` движка):

| Константа | Значение | Lua |
|---|---|---|
| `GWP_PATROL_ROUTE_STOP` | 0 | `patrol.stop` — остановиться в конце |
| `GWP_PATROL_ROUTE_CONTINUE` | 1 | `patrol.continue` — идти дальше по ссылкам |

Имя `stop` Lua-экспорт объявляет в обоих списках (как тип старта — `1`, как тип конца пути — `0`), а в таблице `patrol` у имени одно значение; в плагине это две разные константы.

Значения совпадают с таблицей `patrol` Lua и заморожены; значение выше последнего именованного (`GWP_PATROL_START_NEXT`, `GWP_PATROL_ROUTE_CONTINUE`) `npc_set_patrol_path` отклоняет с `GWP_ERROR_INVALID_ARGUMENT` (см. "[Правила интерфейса: значения констант](../conventions/#значения-констант)").

| Функция | Lua | Особенности |
|---|---|---|
| `npc_set_patrol_path` | `npc:set_patrol_path(name, start, route, random)` | сталкер; путь, которого нет на уровне, пустое имя и `start_type` / `route_type` вне `GWP_PATROL_START_*` / `GWP_PATROL_ROUTE_*` отклоняются (на пути, которого нет, Lua падает на `assert`) |
| `npc_set_start_point` | `npc:set_start_point(i)` | сталкер или монстр с путём, в котором есть точка (Lua иначе пишет «Path not specified») |
| `npc_patrol_point_index` | `npc:get_current_point_index()` | `GWP_INVALID_PATROL_POINT` без пути и для не-НПС |
| `npc_patrol_path_name` | имя пути НПС | длина имени, копия в `out`; `0` без пути |

`npc_set_patrol_path` и `npc_set_start_point` меняют НПС, поэтому первым аргументом принимают `self` — хэндл плагина (строка лога об отказе называет плагин). Обе функции — группы `npc_body`; общие коды отказа и строки лога у них те же, что у всех функций установки этой группы (см. "[Движение и тело НПС: общие правила](../npc_body/#общие-правила)" и "[Изменение игры и коды ошибок](../conventions/#изменение-игры-и-коды-ошибок)"):

| Возврат | Когда |
|---|---|
| `GWP_OK` | путь или точка переданы движку |
| `GWP_ERROR_NOT_MAIN_THREAD` | вызов не с главного потока |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL`; объект онлайн, но другого класса (для `npc_set_patrol_path` — не сталкер, для `npc_set_start_point` — не сталкер и не монстр); `name` — `NULL` или `""`; `start_type` / `route_type` выше последней именованной константы; у пути НПС нет точки `point` |
| `GWP_ERROR_NOT_FOUND` | онлайн-объекта с id `npc` нет; у `npc_set_patrol_path` — на уровне нет пути с именем `name` |
| `GWP_ERROR_INVALID_STATE` | уровень не загружен; у `npc_set_start_point` — у НПС нет патрульного пути |

Тип пути `GWP_PATH_PATROL` ставит `npc_set_path_type`. Пока пути нет, НПС с этим типом стоит на месте: движок ждёт путь, а не обращается к пустому (раньше так падал и Lua).

**Порядок с `GWP_PATROL_START_POINT`:** сначала `npc_set_patrol_path`, потом `npc_set_start_point`. Новый путь сбрасывает стартовую точку, поэтому точка, заданная до смены пути, теряется. Без точки НПС с этим типом старта идёт к своей текущей позиции (как для недоступной точки), а движок на каждом обновлении пишет в лог его рестрикторы; в отладочной сборке срабатывает проверка. Тот же путь повторно (`npc_set_patrol_path` с тем же именем) точку не сбрасывает.

## События

| Событие | Схема | Аргументы | Когда |
|---|---|---|---|
| `npc_on_patrol_point` | `oII` | 0: НПС, 1: тип действия (`eActionTypeMovement`), 2: точка | менеджер патрульного пути пришёл в точку, сразу после Lua-колбэка `callback.patrol_path_in_point` объекта (`patrol_path_manager.cpp`, `select_point`) |
| `npc_on_patrol_extrapolate` | `oI` | 0: НПС, 1: точка | на каждом вызове `extrapolate_path` («идти ли дальше точки»), до Lua-колбэка `set_patrol_extrapolate_callback`; наблюдатель: ответ остаётся за Lua и за `patrol_extrapolate_register` (страница "[Решения движка](../callbacks/)") |

Оба события объявляются движком при первой надобности и отправляются только при подписчике: патрульных НПС много, аргументы без подписчика не собираются. Подписка на одного НПС — `event_subscribe_ex` с `GWP_SUBSCRIBE_OBJECT` (первый аргумент — НПС).

Из обработчика `npc_on_patrol_point` (как и из Lua-колбэка `callback.patrol_path_in_point`) можно сменить путь НПС — `npc_set_patrol_path`: менеджер пути после события видит, что пути или точки больше нет, и заканчивает выбор точки, а на следующем обновлении начинает его заново на новом пути.

## Отличия от Lua

| | Lua | Plugin API |
|---|---|---|
| путь, которого нет | `patrol(name)` падает | `patrol_find` → `0`, функции отвечают значениями по умолчанию |
| номер точки вне пути | ошибка скрипта, иногда первая точка | значение по умолчанию, лог чистый |
| флаги | объект `Flags32` | `uint32_t` |
| приход в точку | колбэк объекта, один на НПС | событие, подписчиков сколько угодно; колбэк Lua остаётся |

## Пример

Нативный `move_mgr` собирает точки пути один раз на уровень и узнаёт о приходе в точку из события:

```cpp
// Кэш пути: позиции, вершины и разобранные поля точек. Пути живут столько же, сколько уровень.
struct PathCache
{
    GwpPatrol handle = GWP_INVALID_PATROL;
    std::vector<std::array<float, 3>> positions;
    std::vector<uint32_t> vertices;
    std::vector<std::string> names; // "wp00|a=walk|p=50": поля разбирает плагин
};

bool load_path(const GwpEngineApi* api, const char* name, PathCache& cache)
{
    cache.handle = api->patrol_find(name);
    if (cache.handle == GWP_INVALID_PATROL)
        return false; // на этом уровне такого пути нет: схема с ним не встанет, как и в Lua
    const uint32_t count = api->patrol_point_count(cache.handle);
    for (uint32_t i = 0; i < count; ++i)
    {
        std::array<float, 3> xyz{};
        api->patrol_point_position(cache.handle, i, xyz.data());
        cache.positions.push_back(xyz);
        cache.vertices.push_back(api->patrol_point_level_vertex(cache.handle, i));
        // Сначала длина, потом копия: имя с полями бывает длинным
        const uint32_t length = api->patrol_point_name(cache.handle, i, nullptr, 0);
        std::string point_name(length, '\0');
        api->patrol_point_name(cache.handle, i, point_name.data(), length + 1);
        cache.names.push_back(std::move(point_name));
    }
    return true;
}

// Пустить НПС по пути с ближайшей точки и идти дальше по ссылкам (метод класса плагина, наследника gwp::Plugin).
// self - хэндл плагина, который движок передал в gwp_plugin_init; gwp::Plugin хранит его и отдаёт через self().
// Его требуют все функции, которые меняют НПС: по нему строка лога об отказе называет плагин.
const GwpEngineApi* api = this->api();
const GwpPlugin* self = this->self();
// Сначала тип пути, потом сам путь - как в Lua-схемах; без пути НПС с типом PATROL просто стоит.
api->npc_set_path_type(self, npc, GWP_PATH_PATROL);
if (api->npc_set_patrol_path(self, npc, "esc_patrol_walk", GWP_PATROL_START_NEAREST, GWP_PATROL_ROUTE_CONTINUE, 1) !=
    GWP_OK)
    return; // пути нет на уровне или НПС уже не онлайн: схема не встаёт, как и в Lua

// Приход в точку: подписка на этого НПС, аргументы - НПС, тип действия, точка
GwpSubscribeOptions options{};
options.size = sizeof(options);
options.flags = GWP_SUBSCRIBE_OBJECT;
options.object = npc;
api->event_subscribe_ex(self, "npc_on_patrol_point", &options, &on_patrol_point, this);
```

## Функции группы

| Функция | Поток | Без пути или точки |
|---|---|---|
| `patrol_find(name)` | главный | `GWP_INVALID_PATROL` |
| `patrol_point_count(path)` | главный | `0` |
| `patrol_point_position(path, point, out_xyz)` | главный | `0` |
| `patrol_point_level_vertex(path, point)` | главный | `GWP_INVALID_LEVEL_VERTEX` |
| `patrol_point_game_vertex(path, point)` | главный | `GWP_INVALID_GAME_VERTEX` |
| `patrol_point_flags(path, point)` | главный | `0` |
| `patrol_point_terminal(path, point)` | главный | `0` |
| `patrol_point_name(path, point, out, cap)` | главный | `0` |
| `patrol_point_index(path, point_name)` | главный | `GWP_INVALID_PATROL_POINT` |
| `patrol_nearest_point(path, xyz)` | главный | `GWP_INVALID_PATROL_POINT` |

Путь НПС (`npc_set_patrol_path(self, npc, name, start_type, route_type, random)`, `npc_set_start_point(self, npc, point)`, `npc_patrol_point_index(npc)`, `npc_patrol_path_name(npc, out, cap)`) — группа `npc_body`, в её таблице функций на странице "[Движение и тело НПС](../npc_body/#функции-группы)".

Функции — в конце `GwpEngineApi`, версия 0.1. Проверка наличия группы: `GWP_API_HAS(api, patrol_nearest_point)`; путь НПС — `GWP_API_HAS(api, npc_patrol_path_name)`.
