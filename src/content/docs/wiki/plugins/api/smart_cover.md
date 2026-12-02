---
title: "Plugin API: смарт-укрытия"
description: "Смарт-укрытие (smart cover) — точка уровня с бойницами, из которых сталкер стреляет и выглядывает по своим анимациям. НПС заводит в укрытие и выводит из него менеджер состояний…"
sidebar:
  label: "Смарт-укрытия"
  order: 76
importedUpdated: 2026-11-18
---

Группа доступна с версии **0.1**.

Смарт-укрытие (smart cover) — точка уровня с бойницами, из которых сталкер стреляет и выглядывает по своим анимациям. НПС заводит в укрытие и выводит из него менеджер состояний (`state_mgr_smartcover.script`): при входе — «укрываться только в смарт-укрытиях», укрытие и бойница назначения; при выходе — сброс цели, выбора цели и запрета. Имена укрытия и бойницы он берёт из полей `smartcover.cover_name` / `smartcover.loophole_name` записи `db.storage`, которые пишет схема `xr_smartcover` (их видно плагину через "[Хранилище объектов](../storage/#зеркалируемые-поля)"). В укрытии ли НПС сейчас — `npc_in_smart_cover` группы "[Состояние НПС](../npc/#npc_in_smart_cover)".

Каждая функция вызывает тот же метод движка, что и Lua-вызов, поэтому движок делает то же, что для Lua. До вызова хост проверяет поток, класс объекта и цель: неверный вызов возвращает значение по умолчанию или код ошибки без ошибки скрипта `CAI_Stalker : cannot access class member ...!` в логе.

Все функции, которые меняют НПС (`npc_set_*`, `npc_clear_smart_cover_target_selector`), первым аргументом принимают `const GwpPlugin* self` — хэндл плагина (`self()` в `gwp::Plugin`): строка лога об отклонённом вызове называет плагин. Порядок кодов ошибок — общий для всего API, см. "[Изменение игры и коды ошибок](../conventions/#изменение-игры-и-коды-ошибок)".

Обёртки в `gwp::Plugin` для этой группы нет: плагин зовёт сырые функции через `api()` (см. "[Пример](#пример)").

## Общие правила

- Все функции работают только с **онлайн-сталкером** (класс `AI_STL_S`), как и Lua-методы.
- Функции-вопросы (`npc_use_smart_covers_only`, `npc_dest_smart_cover_name`): объект не онлайн-сталкер, не онлайн или `GWP_INVALID_OBJECT_ID` — `0` / `NULL`, в лог ничего не пишется.
- Сеттеры отвечают точным кодом:

| Возврат | Когда |
|---|---|
| `GWP_OK` | вызов передан движку |
| `GWP_ERROR_NOT_MAIN_THREAD` | вызов не с главного потока |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL` (в логе — `! [smart_cover] <функция> called without the plugin handle (self), ignored`); `npc` онлайн, но не сталкер; точка с NaN или бесконечностью (подробно — у каждой функции ниже) |
| `GWP_ERROR_NOT_FOUND` | объекта с id `npc` нет онлайн; цели-объекта `target` нет онлайн; укрытия с таким именем нет на уровне; в укрытии назначения нет бойницы с таким именем |
| `GWP_ERROR_INVALID_STATE` | вызов сейчас невозможен: уровень не загружен; бойница задаётся, а укрытия назначения нет |

- Только главный поток. С другого потока — ответ по умолчанию (`GWP_ERROR_NOT_MAIN_THREAD` у функций с `GwpResult`) и строка в логе: у функций-вопросов `! [smart_cover] <функция> called outside the main thread, ignored`, у сеттеров — с именем плагина: `! [plugin:<id>] [smart_cover] <функция> called outside the main thread, ignored`.
- Имена укрытия и бойницы хост проверяет до вызова (Lua-вызов с таким именем в релизной сборке падает): неизвестное укрытие или бойница, которой в укрытии назначения нет, — `GWP_ERROR_NOT_FOUND`, бойница без укрытия назначения — `GWP_ERROR_INVALID_STATE`.
- С ключом запуска `-addon_debug` причина отказа попадает в лог с именем плагина: `~ [plugin:<id аддона>] <функция>: <причина>`. Подробно — "[Укрытие и бойница назначения](#укрытие-и-бойница-назначения)".

## Только смарт-укрытия

```c
int       npc_use_smart_covers_only(GwpObjectId npc);
GwpResult npc_set_use_smart_covers_only(const GwpPlugin* self, GwpObjectId npc, int value);
```

`npc:use_smart_covers_only()` и `npc:use_smart_covers_only(value)`: укрываться ли НПС только в смарт-укрытиях. Менеджер состояний включает это при входе в укрытие и выключает при выходе.

## Укрытие и бойница назначения

```c
GwpResult   npc_set_dest_smart_cover(const GwpPlugin* self, GwpObjectId npc, const char* cover_name);
const char* npc_dest_smart_cover_name(GwpObjectId npc);
GwpResult   npc_set_dest_loophole(const GwpPlugin* self, GwpObjectId npc, const char* loophole_name);
```

- `npc_set_dest_smart_cover` — `npc:set_dest_smart_cover(name)`: укрытие, в которое идёт НПС. `NULL` или `""` — `npc:set_dest_smart_cover()` без аргумента: назначения нет. Укрытия с таким именем на уровне нет — `GWP_ERROR_NOT_FOUND` (Lua-вызов с таким именем в релизе падает).
- `npc_dest_smart_cover_name` — `npc:get_dest_smart_cover_name()`: укрытие назначения; `NULL` или `""` — назначения нет (`NULL` — ещё и для объекта, который не онлайн-сталкер). Строка принадлежит движку и живёт, пока назначение не сменится: копируйте, если нужна дольше. Менеджер состояний сравнивает её с `cover_name` своего состояния (`""`, если укрытие не нужно).
- `npc_set_dest_loophole` — `npc:set_dest_loophole(name)`: бойница в укрытии назначения; `NULL` или `""` — `set_dest_loophole()` без аргумента. Без укрытия назначения — `GWP_ERROR_INVALID_STATE` (сначала `npc_set_dest_smart_cover`), бойницы с таким именем в нём нет — `GWP_ERROR_NOT_FOUND` (Lua-вызов в обоих случаях в релизе падает).

## Цель в укрытии

```c
GwpResult npc_set_smart_cover_target(const GwpPlugin* self, GwpObjectId npc, const float* point_xyz);
GwpResult npc_set_smart_cover_target_object(const GwpPlugin* self, GwpObjectId npc, GwpObjectId target);
GwpResult npc_clear_smart_cover_target_selector(const GwpPlugin* self, GwpObjectId npc);
```

- `npc_set_smart_cover_target` — `npc:set_smart_cover_target(point)`: куда стрелять из укрытия. `point_xyz == NULL` — `set_smart_cover_target()` без аргумента: цели нет. Так менеджер состояний начинает выход из укрытия. Точка с NaN или бесконечностью — `GWP_ERROR_INVALID_ARGUMENT`.
- `npc_set_smart_cover_target_object` — `npc:set_smart_cover_target(obj)`: цель — онлайн-объект `target`. `target` не онлайн (в том числе `GWP_INVALID_OBJECT_ID`) — `GWP_ERROR_NOT_FOUND`, как и для самого НПС: функция отказывает до вызова, потому что Lua-метод с `nil` обращается по пустому указателю.
- `npc_clear_smart_cover_target_selector` — `npc:set_smart_cover_target_selector()` без функции: вернуть выбор цели движку по умолчанию. Задать свою Lua-функцию выбора из плагина нельзя.

## Отличия от Lua

| | Lua | Plugin API |
|---|---|---|
| сброс назначения, бойницы, цели | вызов без аргумента | `NULL` (для имён — и `""`) |
| `nil` вместо цели-объекта | обращение по пустому указателю | `GWP_ERROR_NOT_FOUND` |
| неизвестное укрытие или бойница | падение в релизной сборке | `GWP_ERROR_NOT_FOUND` (бойница без укрытия назначения — `GWP_ERROR_INVALID_STATE`) |
| свой выбор цели | `set_smart_cover_target_selector(func, obj)` | нет; только сброс к выбору движка |
| не сталкер | ошибка скрипта `CAI_Stalker : cannot access class member ...!` | `0` / `NULL` / `GWP_ERROR_INVALID_ARGUMENT` (`GWP_ERROR_NOT_FOUND` — объекта нет онлайн) |

## Пример

Вход и выход экшенов `act_state_mgr_smartcover_enter` / `act_state_mgr_smartcover_exit` из `state_mgr_smartcover.script`. Имена укрытия и бойницы — из полей хранилища `smartcover.cover_name` / `smartcover.loophole_name`.

```cpp
// api и self вызывающий передаёт сюда сам: сырой плагин запоминает их в gwp_plugin_init, а наследник
// gwp::Plugin берёт через api() и self() (например, в on_init или в обработчике события).
// self нужен каждому сеттеру: по нему строка лога об отказе называет плагин.

// Вход: только смарт-укрытия, бегом, укрытие и (если задана) бойница назначения.
// Порядок важен: бойница ищется в укрытии назначения, поэтому сначала укрытие, потом бойница -
// иначе npc_set_dest_loophole ответит GWP_ERROR_INVALID_STATE.
GwpResult enter_cover(const GwpEngineApi* api, const GwpPlugin* self, GwpObjectId npc, const char* cover,
    const char* loophole)
{
    api->npc_set_use_smart_covers_only(self, npc, 1);        // use_smart_covers_only(true)
    api->npc_set_movement_type(self, npc, GWP_MOVEMENT_RUN); // set_movement_type(move.run)
    // set_dest_smart_cover(cover_name)
    const GwpResult result = api->npc_set_dest_smart_cover(self, npc, cover);
    if (result != GWP_OK)
        return result; // НПС уже не онлайн или укрытия с таким именем нет (оба - NOT_FOUND), не сталкер (INVALID_ARGUMENT)
    if (loophole && loophole[0])
        // set_dest_loophole(loophole_name); NOT_FOUND - в этом укрытии нет такой бойницы
        return api->npc_set_dest_loophole(self, npc, loophole);
    return GWP_OK;
}

// Выход: сбросить цель, запрет и выбор цели. Дальше Lua отправляет НПС к ближайшей доступной
// вершине от object_level_vertex(npc) (utils.send_to_nearest_accessible_vertex; до переименования
// функция называлась object_level_vertex_id).
void exit_cover(const GwpEngineApi* api, const GwpPlugin* self, GwpObjectId npc)
{
    api->npc_set_smart_cover_target(self, npc, nullptr);   // set_smart_cover_target()
    api->npc_set_use_smart_covers_only(self, npc, 0);      // use_smart_covers_only(false)
    api->npc_clear_smart_cover_target_selector(self, npc); // set_smart_cover_target_selector()
}

// Эвалюатор: идёт ли НПС в нужное укрытие ("" - укрытие не нужно). Только читает, поэтому без self.
bool dest_is(const GwpEngineApi* api, GwpObjectId npc, const char* wanted)
{
    const char* dest = api->npc_dest_smart_cover_name(npc);
    return dest && std::strcmp(dest, wanted ? wanted : "") == 0;
}
```

## Функции группы

| Функция | Поток | Не онлайн-сталкер |
|---|---|---|
| `npc_use_smart_covers_only(npc)` | главный | `0` |
| `npc_set_use_smart_covers_only(self, npc, value)` | главный | `GWP_ERROR_INVALID_ARGUMENT`; нет онлайн — `GWP_ERROR_NOT_FOUND` |
| `npc_set_dest_smart_cover(self, npc, cover_name)` | главный | `GWP_ERROR_INVALID_ARGUMENT`; нет онлайн — `GWP_ERROR_NOT_FOUND` |
| `npc_dest_smart_cover_name(npc)` | главный | `NULL` |
| `npc_set_dest_loophole(self, npc, loophole_name)` | главный | `GWP_ERROR_INVALID_ARGUMENT`; нет онлайн — `GWP_ERROR_NOT_FOUND` |
| `npc_set_smart_cover_target(self, npc, point_xyz)` | главный | `GWP_ERROR_INVALID_ARGUMENT`; нет онлайн — `GWP_ERROR_NOT_FOUND` |
| `npc_set_smart_cover_target_object(self, npc, target)` | главный | `GWP_ERROR_INVALID_ARGUMENT`; нет онлайн — `GWP_ERROR_NOT_FOUND` |
| `npc_clear_smart_cover_target_selector(self, npc)` | главный | `GWP_ERROR_INVALID_ARGUMENT`; нет онлайн — `GWP_ERROR_NOT_FOUND` |

Свои коды сеттеров: `npc_set_dest_smart_cover` — `GWP_ERROR_NOT_FOUND` для неизвестного укрытия; `npc_set_dest_loophole` — `GWP_ERROR_INVALID_STATE` без укрытия назначения и `GWP_ERROR_NOT_FOUND` для бойницы, которой в нём нет; `npc_set_smart_cover_target` — `GWP_ERROR_INVALID_ARGUMENT` для точки с NaN или бесконечностью; `npc_set_smart_cover_target_object` — `GWP_ERROR_NOT_FOUND`, если `target` не онлайн. Остальное — см. "[Общие правила](#общие-правила)".

В укрытии ли НПС — `npc_in_smart_cover` группы `npc`.

Функции — в конце `GwpEngineApi`, версия 0.1. Проверка наличия группы: `GWP_API_HAS(api, npc_clear_smart_cover_target_selector)`.
