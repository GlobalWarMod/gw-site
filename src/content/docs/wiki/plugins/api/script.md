---
title: "Plugin API: вызов Lua"
description: "scriptcall вызывает Lua-функцию по имени и возвращает её результат. Это мост для тех частей логики, которые пока живут только в скриптах: сюжетные id, выброс, состояние ранения…"
sidebar:
  label: "Вызов Lua"
  order: 59
importedUpdated: 2026-11-18
---

Группа доступна с версии **0.1**.

`script_call` вызывает Lua-функцию по имени и возвращает её результат. Это мост для тех частей логики, которые пока живут только в скриптах: сюжетные id, выброс, состояние ранения и всё, что держится на таблицах и `save_var` Lua. Плагин, который переносит в C++ схему НПС, делает на своей стороне дешёвую и частую часть работы и спрашивает Lua только о редком.

Обратное направление — `script_export`: плагин отдаёт свою функцию, а Lua зовёт её через `plugins.call("<id аддона>.<имя>", ...)` (см. "[Функции плагина для Lua](#функции-плагина-для-lua)").

Обёртки в `gwp::Plugin` для этой группы нет: плагин зовёт `api()->script_call(...)` и `api()->script_export(...)`; значения аргументов удобно собирать через `gwp::Value` (см. "[Пример](#пример-gw_npc)").

## script_call

```c
GwpResult script_call(const GwpPlugin* self, const char* function, uint32_t argc, const GwpValue* argv,
                      GwpValue* result);
```

Вызывает `function` с `argc` аргументами из `argv` и кладёт в `result` первое возвращённое значение (`GWP_T_NIL`, если функция ничего не вернула). `result` может быть `NULL`, если результат не нужен; если задан, в начале вызова он всегда становится `GWP_T_NIL`.

| Возврат | Когда |
|---|---|
| `GWP_OK` | функция отработала |
| `GWP_ERROR_NOT_FOUND` | такой функции нет (`no such function` в логе) |
| `GWP_ERROR_CRASHED` | функция выбросила ошибку Lua (текст ошибки — в логе) |
| `GWP_ERROR_INVALID_STATE` | Lua ещё не запущен (без сообщения) или вложенность глубже 16 (`calls nested too deep`) |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL`, `function == NULL`, пустое имя или имя длиннее 255 символов (без сообщения в логе); `argc > 64` (`too many arguments`); значение аргумента не проходит проверку `GwpValue` (`argc > 0` при `argv == NULL`, `reserved != 0`, тип выше `GWP_T_ARRAY`, строка длиннее 1 МиБ, массив за пределами 4096 элементов / 8 уровней, больше 65 536 значений или 16 МиБ строк в одном аргументе — `an invalid argument value`). Последние два случая пишутся в лог, см. "[Ошибки](#ошибки)" |
| `GWP_ERROR` | стек Lua не может вырасти под аргументы (`the Lua stack cannot grow`) — практически не встречается |
| `GWP_ERROR_NOT_MAIN_THREAD` | вызов не с главного потока (`! [script] script_call called outside the main thread, ignored`) |

## Имя функции

- `"module.function"` — функция скрипта `module.script`: `"xr_conditions.surge_started"`. Если скрипт ещё не загружен, движок загружает его — тем же путём, что свои вызовы по имени (условия логики, `xr_effects`).
- `"function"` без точки — глобальная функция, например из `_g.script`: `"IsWounded"`, `"get_object_story_id"`.
- Найденная функция запоминается по имени. Если после первого вызова скрипт подменит функцию в своей таблице, плагин продолжит звать прежнюю. Промах не запоминается: функцию, объявленную позже (например, в `on_game_start`), следующий вызов найдёт, но каждый вызов несуществующей функции заново ищет имя — не зовите такую функцию часто. Запомненное сбрасывается при каждом новом Lua-состоянии: движок перезапускает Lua при новой игре, загрузке сейва и переходе на другой уровень (без ключа `-keep_lua`). Счётчик ошибок по функциям сбрасывается там же.

## Аргументы и результат

Перевод значений тот же, что у событий (см. "[Как Lua-значения становятся GwpValue и обратно](../events/#как-lua-значения-становятся-gwpvalue-и-обратно)"):

| Аргумент `GwpValue` | В Lua |
|---|---|
| `GWP_T_NIL` | `nil` |
| `GWP_T_BOOL` | boolean |
| `GWP_T_INT`, `GWP_T_NUMBER` | число |
| `GWP_T_STRING`, `GWP_T_BYTES` | строка |
| `GWP_T_VEC3` | `vector` |
| `GWP_T_OBJECT` | `game_object`, если объект онлайн, иначе `nil` |
| `GWP_T_SERVER_OBJECT` | серверный объект из реестра ALife, если он есть, иначе `nil` |
| `GWP_T_ARRAY` | новая таблица `{1..n}` (элементы — по этой же таблице) |
| `GWP_T_LUA_REF` | `nil` |

| Результат в Lua | `GwpValue` |
|---|---|
| `nil` | `GWP_T_NIL` |
| boolean | `GWP_T_BOOL` |
| число | `GWP_T_NUMBER` (всегда `double`) |
| строка | `GWP_T_STRING`, копия (см. ниже) |
| `game_object` | `GWP_T_OBJECT`, id |
| `vector` | `GWP_T_VEC3` |
| серверный объект | `GWP_T_SERVER_OBJECT`, id |
| таблица с ключами ровно `1..n` (до 4096), элементы которой — значения из этой таблицы (вложенные — до 8 уровней, всего не больше 65 536 значений и 16 МиБ строк) | `GWP_T_ARRAY`, копия (см. ниже) |
| другая таблица, функция, прочая userdata | `GWP_T_LUA_REF` без содержимого |

Так плагин может вызвать `xr_effects.*` / `xr_conditions.*`, которые ждут таблицу параметров `p`: массив строк приходит в Lua обычной таблицей.

```cpp
// xr_effects.<имя>(actor, npc, p): p - таблица параметров из логики, например {"zat_b14_smart", "10"}.
// Собираем массив из двух строк: в Lua это будет новая таблица {"zat_b14_smart", "10"}.
const GwpValue params[] = { gwp::Value::string("zat_b14_smart"), gwp::Value::string("10") };
const GwpValue args[] = {
    gwp::Value::object(m_api->actor_id()), // actor - game_object
    gwp::Value::object(npc),               // npc - game_object
    gwp::Value::array(params),             // p - таблица {1..2}; params живут до возврата script_call - достаточно
};
const GwpResult r = m_api->script_call(m_self, "xr_effects.some_effect", 3, args, nullptr);
if (r == GWP_ERROR_NOT_FOUND)
{
    // Функции нет в этой сборке мода: выполнить нативную замену или пропустить эффект.
}
else if (r == GWP_ERROR_CRASHED)
{
    // Функция есть, но упала с ошибкой Lua: текст уже в логе, повторять вызов смысла нет.
}
```

Функция получает объект так, как его ждут скрипты: `gwp::Value::object(npc)` приходит в Lua как `game_object` НПС, `gwp::Value::number(npc)` — как число id. Смотрите, что принимает функция: `IsWounded(npc)` ждёт объект, `get_object_story_id(id)` — число.

«Истинность» результата в духе Lua (всё, кроме `nil` и `false`) проверяется так: `result.type != GWP_T_NIL && !(result.type == GWP_T_BOOL && !result.u.b)`.

## Сколько живёт результат

Строка, байты и массив результата (вместе со вложенными строками и элементами) — копия в памяти движка, у каждого плагина своя. Она действительна **до следующего `script_call` этого же плагина**, в том числе вложенного (Lua-функция вызвала `plugins.call` этого плагина, а он — `script_call`). Вызовы других плагинов её не трогают. Нужно дольше — копируйте сразу. Результат можно передать в `event_emit` (движок копирует аргументы перед рассылкой) и в следующий `script_call` аргументом: он переводится в Lua раньше, чем копия заменяется.

## Ошибки

Ошибка Lua не роняет плагин: `script_call` возвращает код ошибки (таблица кодов — в "[script_call](#script_call)"), в лог пишется

```
! [plugin:<id>] script_call '<имя>': <причина>
```

| Причина | Что случилось |
|---|---|
| `no such function` | скрипта или функции с таким именем нет (`GWP_ERROR_NOT_FOUND`) |
| `<текст ошибки Lua>` | функция выбросила ошибку: текст как у `error()` — обычно `файл:строка: сообщение`, без стека вызовов (`GWP_ERROR_CRASHED`) |
| `error without a message` | функция выбросила ошибку не строкой (`GWP_ERROR_CRASHED`) |
| `calls nested too deep` | вложенность `script_call` больше 16, см. ниже (`GWP_ERROR_INVALID_STATE`) |
| `too many arguments (at most 64)` | `argc` больше 64 (`GWP_ERROR_INVALID_ARGUMENT`) |
| `an invalid argument value` | аргумент не прошёл проверку `GwpValue` (`GWP_ERROR_INVALID_ARGUMENT`) |
| `the Lua stack cannot grow` | стек Lua не вмещает аргументы (`GWP_ERROR`) |

На одну функцию в лог попадают **первые 5** ошибок за Lua-состояние (счётчик сбрасывается при новой игре, загрузке сейва, смене уровня — см. "[Имя функции](#имя-функции)"), пятая — с припиской ` (further errors of this function are not logged)`, дальше движок молчит. Счёт идёт по имени функции, общий для всех плагинов. Код возврата приходит всегда.

## Вложенные вызовы

Lua-функция, вызванная из плагина, может сама отправить событие или вызвать что-то, что снова придёт в плагин, а тот снова позовёт `script_call`. Это разрешено. Движок считает глубину вложенных `script_call`: семнадцатый уровень получает `GWP_ERROR_INVALID_STATE` и сообщение `calls nested too deep` — обычно это бесконечная рекурсия «плагин → Lua → плагин».

## Цена и когда применять

Сам вызов стоит порядка микросекунды (поиск имени кэширован) плюс время Lua-функции. Это дёшево для редкого вопроса, но не для каждого кадра каждого НПС: сотни НПС × десятки вызовов в секунду быстро съедают выигрыш от переноса в C++.

Правило: частая и дешёвая часть решения — на стороне плагина, `script_call` — для редкого и того, что держится на состоянии скриптов. Лучше всего — за дешёвыми проверками, которые почти всегда отсекают вопрос.

Сколько вызовов делает плагин на самом деле, показывает команда консоли `script_call_list` (см. "[Консоль: script_call_list](#консоль-script_call_list)").

## Пример: gw_npc

Нативный эвалюатор `eva_npc_vs_heli` (`GlobalWar/addons/gw_npc/src/npc_vs_heli.cpp`, см. "[Планировщик НПС](../goap/#пример-gw_npc-и-eva_npc_vs_heli)") проверяет нативно всё, что может: вертолёты онлайн, поля `db.storage`, инфопоршни, врага и опасность. Условия, которые живут только в Lua — сюжетный НПС, выброс, ранение, — он спрашивает **в самом конце**, когда рядом уже найден враждебный вертолёт, то есть почти никогда.

Вызовы собраны в классе `LuaFacts` (`GlobalWar/addons/gw_npc/src/lua_facts.cpp`). Ответ о выбросе он помнит на один кадр, о сюжетном НПС — на всё время жизни записи НПС в `db.storage`. Ранение считается нативно по полям `wounded.*`; `IsWounded` через `script_call` зовётся, только если этих полей нет.

```cpp
// Ответ Lua «истинно ли»: всё, кроме nil и false.
// 1 — да, 0 — нет, -1 — вызов не удался (NOT_FOUND — нет функции, CRASHED — ошибка Lua; движок уже записал её в лог).
// Что делать с -1, решает вызывающий: для выброса и сюжетного НПС это «да» (осторожный ответ), для IsWounded — «нет».
int LuaFacts::call_truthy(const char* function, const GwpValue* argv, uint32_t argc) const
{
    GwpValue result{};
    if (m_api->script_call(m_self, function, argc, argv, &result) != GWP_OK)
        return -1;
    return result.type != GWP_T_NIL && !(result.type == GWP_T_BOOL && !result.u.b) ? 1 : 0;
}

// Выброс: функция без аргументов.
const int surge = call_truthy("xr_conditions.surge_started", nullptr, 0);
// Сюжетный НПС: get_object_story_id ждёт число id.
const GwpValue id_arg = gwp::Value::number(npc);
const int story = call_truthy("get_object_story_id", &id_arg, 1);
// Ранен ли НПС: _g.IsWounded ждёт game_object.
const GwpValue object_arg = gwp::Value::object(npc);
const bool wounded = call_truthy("IsWounded", &object_arg, 1) > 0;
```

В Lua-версии эти три проверки идут первыми и выполняются при каждом промахе кэша; в нативной — только в редкой ветке, где ответ может стать «да».

## Функции плагина для Lua

```c
/* Функция плагина, которую вызывает Lua. Аргументы и результат - как у событий.
   GWP_OK - Lua получает *result; другой код - Lua получает nil и текст кода. */
typedef GwpResult(GWP_CALL* GwpExportFn)(void* user, uint32_t argc, const GwpValue* argv, GwpValue* result);

GwpResult script_export(const GwpPlugin* self, const char* name, GwpExportFn fn, void* user);
```

Обратное направление `script_call`: плагин отдаёт свою функцию, Lua зовёт её и получает результат.

```lua
local r, err = plugins.call("<id аддона>.<имя>", ...) -- результат функции или nil и текст ошибки
if plugins.has("<id аддона>.<имя>") then ... end      -- есть ли такая функция сейчас
local v = plugins.version("<id аддона>")              -- "0.1.0": с какой версией Plugin API собран плагин
```

Так Lua-фасад остаётся в скриптах, а его тело переезжает в плагин: например, `state_mgr.set_state(...)` остаётся функцией Lua, которую зовут все схемы, а внутри проверяет `plugins.has` один раз и дальше зовёт `plugins.call`, если плагин загружен, или старый Lua-код, если нет.

### script_export

- Регистрирует `fn` под именем `"<id аддона>.<name>"`: id аддона движок подставляет сам, поэтому имена разных плагинов не пересекаются. `user` приходит в `fn` первым аргументом.
- `name` — от 1 до 64 символов из `a-z`, `0-9`, `_`. Иначе (а также при `self == NULL` или `fn == NULL`) — `GWP_ERROR_INVALID_ARGUMENT` и `! [plugin:<id>] script_export '<имя>': the name must be 1-64 characters a-z 0-9 _, and a function is needed`.
- Повторный `script_export` с тем же именем заменяет функцию и `user`.
- С другого потока — `GWP_ERROR_NOT_MAIN_THREAD` без сообщения в логе.
- Экспорт живёт до выгрузки или падения плагина, в том числе через перезапуски Lua (новая игра, загрузка, смена уровня): таблица `plugins` создаётся в каждом новом Lua-состоянии до загрузки скриптов, а список экспортов хранит движок. Отдельной функции «снять экспорт» нет. Экспортировать можно прямо в `on_init`.

### plugins.call, plugins.has и plugins.version

- `plugins.call(name, ...)` вызывает функцию. Функция вернула `GWP_OK` — `plugins.call` возвращает **одно** значение, `*result` функции (`nil`, если функция его не тронула). Любой другой код — **два** значения: `nil` и текст кода (обычная для Lua пара `nil, err`). Аргументов — не больше 16, лишние не передаются.
- Текст ошибки — имя кода без `GWP_ERROR_` строчными буквами:

| Код | `err` |
|---|---|
| `GWP_ERROR_NOT_FOUND` | `"not_found"` — так же, если такой функции нет |
| `GWP_ERROR_INVALID_ARGUMENT` | `"invalid_argument"` — так же, если `name` не строка |
| `GWP_ERROR_NOT_SUPPORTED` | `"not_supported"` |
| `GWP_ERROR_INVALID_STATE` | `"invalid_state"` |
| `GWP_ERROR_ACCESS_DENIED` | `"access_denied"` |
| `GWP_ERROR_CRASHED` | `"crashed"` — так же, если функция упала (см. "[Падения](#падения)") |
| `GWP_ERROR_NOT_MAIN_THREAD` | `"not_main_thread"` |
| `GWP_ERROR_VERSION_MISMATCH` | `"version_mismatch"` |
| `GWP_ERROR` и коды, которых этот движок не знает | `"error"` |

- Нет такой функции (или `name` не строка) — `nil, "not_found"` (`nil, "invalid_argument"`) и в лог **один раз на имя** `! [plugins] plugins.call: no exported function '<имя>' (logged once)` (`(not a string)` вместо имени). Фасаду всё равно лучше один раз проверить `plugins.has(name)` — он отвечает `true` / `false` без сообщений — и запомнить ответ: так промах не стоит поиска на каждый вызов.
- Код, отличный от `GWP_OK`, в лог движок **не пишет**: что считать ошибкой, решает вызывающий скрипт.
- `plugins.version(addon_id)` — версия Plugin API, с которой **собран** плагин аддона (`GwpPluginDesc::api_built`, её подставляет `GWP_DEFINE_PLUGIN` / `gwp::Plugin`), строкой `"MAJOR.MINOR.PATCH"`. `nil` — аддона нет, его плагин сейчас не загружен (не собран, отключён, упал и ещё не перезагружен). Плагин без `api_built` движок не загружает, поэтому у загруженного плагина версия есть всегда. Это не версия самого аддона из `addon.ltx`. Нужна, например, чтобы скрипт выбрал путь по возможностям плагина или записал версию в отчёт об ошибке.
- `script_call`, вызванный плагином изнутри `plugins.call`, выполняется в том же Lua-потоке (корутине), что и сам `plugins.call`.

### Перевод значений

Аргументы из Lua переводятся так же, как аргументы событий из Lua (см. "[Как Lua-значения становятся GwpValue и обратно](../events/#как-lua-значения-становятся-gwpvalue-и-обратно)"), результат — обратно в Lua так же, как аргументы `script_call`:

| Аргумент в Lua | `argv[i]` |
|---|---|
| `nil` | `GWP_T_NIL` |
| boolean | `GWP_T_BOOL` |
| число | `GWP_T_NUMBER` (всегда `double`) |
| строка | `GWP_T_STRING`: указывает в данные Lua и живёт, пока функция не вернулась |
| `game_object` | `GWP_T_OBJECT`, id |
| `vector` | `GWP_T_VEC3` |
| серверный объект | `GWP_T_SERVER_OBJECT`, id |
| таблица с ключами ровно `1..n` (до 4096) из значений этой таблицы, вложенные — до 8 уровней, всего не больше 65 536 значений и 16 МиБ строк | `GWP_T_ARRAY`: копия, элементы и их строки живут, пока функция не вернулась (копия — потому что функция может вызвать Lua через `script_call`, а тот поменять исходную таблицу) |
| другая таблица, функция, прочая userdata | `GWP_T_LUA_REF` без содержимого |

| `*result` | В Lua |
|---|---|
| `GWP_T_NIL`, `GWP_T_LUA_REF` | `nil` |
| `GWP_T_BOOL` | boolean |
| `GWP_T_INT`, `GWP_T_NUMBER` | число |
| `GWP_T_STRING`, `GWP_T_BYTES` | строка (копия) |
| `GWP_T_VEC3` | `vector` |
| `GWP_T_OBJECT` | `game_object`, если объект онлайн, иначе `nil` |
| `GWP_T_SERVER_OBJECT` | серверный объект из реестра ALife, если он есть, иначе `nil` |
| `GWP_T_ARRAY` | новая таблица `{1..n}` (копия) |
| значение, не прошедшее проверку `GwpValue` (`reserved != 0`, неизвестный тип, `NULL` при ненулевой длине, строка длиннее 1 МиБ, массив за пределами, больше 65 536 значений или 16 МиБ строк) | `nil`, в лог один раз на функцию: `! [plugin:<id>] plugins.call '<имя>': GWP_OK with an invalid result value (...), Lua gets nil (logged once per function)` |

`*result` перед вызовом — `GWP_T_NIL`. Строку, байты и массив результата (с элементами) движок копирует **сразу после возврата** функции, поэтому они должны пережить возврат: строка из `argv`, литерал или буфер-член плагина подходят, локальная `std::string` или локальный массив `GwpValue` функции — нет. Результат копируется, только если функция вернула `GWP_OK`.

### Падения

Вызов защищён так же, как остальные функции плагина: исключение C++ или (на Windows) аппаратное исключение внутри библиотеки плагина перехватывается.

- Lua получает `nil, "crashed"`.
- Падение останавливает **весь плагин**: снимаются все его экспорты (`plugins.has` отвечает `false`, фасад, проверяющий его, уходит на Lua-путь), а также подписки, биндеры, колбэки движка, эвалюаторы; планировщики останавливаются.
- В общей строке хоста `<что>` — `its exported function '<id аддона>.<имя>'`, в строках про само исключение — `<id аддона>.<имя>`.
- Библиотека выгружается в следующем кадре и загружается снова при следующей загрузке сейва или новой игре (не больше 2 раз за запуск игры); заново загруженный плагин экспортирует функции в `on_init` как обычно. До этого Lua-скрипты, которые уже работали через экспорты, получают `nil, "not_found"` из `plugins.call` (в лог один раз — `no exported function '<имя>' (logged once)`).

Строки лога, перезапуск и команда `plugin_reload` — в "[Падение и перезапуск плагина](../../loading/#падение-и-перезапуск-плагина)".

### Цена

На каждый вызов движок ищет имя в словаре экспортов (имя не кэшируется), переводит аргументы и делает защищённый вызов; строка или массив результата копируются. Массив в аргументах или результате стоит перевода каждого элемента: для больших списков считайте это частью цены вызова. Это один переход «Lua → C++» на вызов фасада: выгодно, когда внутри функции много работы (весь `set_state`, а не одна проверка). Функцию, которую Lua звал бы по разу на каждый кадр каждого НПС ради одного числа, лучше не экспортировать, а перенести в плагин вместе с вызывающим кодом.

### Пример: функция плагина и её вызов из Lua

C++-сторона: функция `distance` считает расстояние между двумя онлайн-объектами, функция `distances` — от одного объекта до списка (массив на входе и на выходе).

```cpp
#include <gwp/gwp.hpp>

#include <cmath>
#include <vector>

class MyPlugin : public gwp::Plugin
{
    // Расстояние между двумя онлайн-объектами; false - кого-то из них нет онлайн.
    bool distance_between(GwpObjectId a_id, GwpObjectId b_id, double& out) const
    {
        float a[3];
        float b[3];
        if (!api()->object_position(a_id, a) || !api()->object_position(b_id, b))
            return false;
        const float dx = a[0] - b[0];
        const float dy = a[1] - b[1];
        const float dz = a[2] - b[2];
        out = std::sqrt(dx * dx + dy * dy + dz * dz);
        return true;
    }

    // plugins.call("my_addon.distance", a, b) -> число метров; nil, "invalid_argument" - не два game_object;
    // nil, "not_found" - кто-то из них не онлайн.
    static GwpResult GWP_CALL distance(void* user, uint32_t argc, const GwpValue* argv, GwpValue* result)
    {
        const auto* plugin = static_cast<const MyPlugin*>(user);
        // Lua передаёт game_object как GWP_T_OBJECT; что-то другое - ошибка вызывающего, а не «нет ответа»
        if (argc < 2 || argv[0].type != GWP_T_OBJECT || argv[1].type != GWP_T_OBJECT)
            return GWP_ERROR_INVALID_ARGUMENT;
        double meters = 0.0;
        if (!plugin->distance_between(argv[0].u.id, argv[1].u.id, meters))
            return GWP_ERROR_NOT_FOUND;
        *result = gwp::Value::number(meters);
        return GWP_OK; // только при GWP_OK Lua получит *result
    }

    // plugins.call("my_addon.distances", a, {b1, b2, ...}) -> {d1, d2, ...}: Lua-таблица {1..n} приходит
    // массивом GWP_T_ARRAY, результат-массив уходит в Lua новой таблицей.
    static GwpResult GWP_CALL distances(void* user, uint32_t argc, const GwpValue* argv, GwpValue* result)
    {
        auto* plugin = static_cast<MyPlugin*>(user);
        const gwp::ValueView from(argc > 0 ? &argv[0] : nullptr);
        const gwp::ValueView list(argc > 1 ? &argv[1] : nullptr);
        if (from.object() == GWP_INVALID_OBJECT_ID || !list.is_array())
            return GWP_ERROR_INVALID_ARGUMENT;
        // Результат движок копирует сразу после возврата: элементы держим в члене класса, а не в локальном
        // векторе (локальный исчез бы до копирования).
        plugin->m_distances.clear();
        for (const GwpValue& item : list.array())
        {
            double meters = -1.0; // -1: объекта нет онлайн (элемент nil или не game_object)
            plugin->distance_between(from.object(), gwp::ValueView(&item).object(), meters);
            plugin->m_distances.push_back(gwp::Value::number(meters));
        }
        *result = gwp::Value::array(plugin->m_distances);
        return GWP_OK;
    }

    GwpResult on_init() override
    {
        if (GWP_API_HAS(api(), script_export))
        {
            api()->script_export(self(), "distance", &distance, this);   // Lua: "my_addon.distance"
            api()->script_export(self(), "distances", &distances, this); // Lua: "my_addon.distances"
        }
        return GWP_OK;
    }

    std::vector<GwpValue> m_distances; // элементы результата distances, живут до следующего вызова
};

GWP_DEFINE_PLUGIN(MyPlugin)
```

Lua-сторона: фасад проверяет плагин один раз и выбирает путь.

```lua
local native_distance = nil -- nil: ещё не проверяли

function distance(a, b)
  if native_distance == nil then
    native_distance = plugins.has("my_addon.distance") -- true, пока плагин загружен и не падал
  end
  if native_distance then
    -- Вторым значением приходит текст ошибки: "not_found" - кто-то не онлайн (или функции уже нет),
    -- "crashed" - плагин упал. В обоих случаях идём старым путём ниже.
    local meters, err = plugins.call("my_addon.distance", a, b)
    if meters then
      return meters
    end
    if err == "crashed" then
      native_distance = false -- плагин остановлен до перезагрузки: больше не пробуем
    end
  end
  return a:position():distance_to(b:position())      -- старый путь без плагина
end

-- Массивы: таблица {npc1, npc2} уходит в плагин массивом, ответ приходит новой таблицей.
function distances_to(actor, npcs)
  local result, err = plugins.call("my_addon.distances", actor, npcs)
  if not result then
    utils.debug("my_script: distances failed: %s", err)
    return {}
  end
  return result -- {d1, d2, ...}; -1 у тех, кого нет онлайн
end
```

Ответ `plugins.has` фасад запоминает на всё Lua-состояние; после падения плагина `plugins.call` вернёт `nil, "crashed"` (сам вызов, на котором упал), дальше `nil, "not_found"` и один раз напишет в лог `no exported function`. Если это важно, проверяйте `plugins.has` заново, получив `nil`.

## Задания аддонов из плагина

Отдельной группы `task_*` в Plugin API нет: задания аддонов (реестр `addons.register_task`, `gamedata\scripts\gw_tasks.script`) плагин ведёт через `script_call` к фасаду `addons.tasks.*` и событие шины `gw_task_state`. Это **стабильный контракт**: имена и аргументы ниже не меняются (как у остальных функций фасада `addons`), внутренний модуль `gw_tasks` плагин не зовёт.

**Что плагин может и чего нет.**

- Описать задание (`def`) плагин не может: в `def` есть Lua-функции (`done`, `on_give`, правила НПС), а `script_call` передаёт только значения (таблица с ключами не передаётся вообще — `GWP_T_ARRAY` приходит массивом `{1..n}`). Задание регистрирует Lua-часть того же аддона (`[lua] entry`, `on_load`), её колбэки при необходимости зовут плагин через `plugins.call("<id аддона>.<имя>", ...)`.
- Управлять выдачей, этапами и прогрессом плагин может: эти функции фасада принимают только строки и числа.
- Узнать о смене состояния — подпиской на `gw_task_state(task_id, state, stage, owner, prev, reason)`: все аргументы — `GWP_T_STRING` или `GWP_T_NIL`, `stage`, `prev` и `reason` могут быть `NIL` (список значений — "[Список событий](../events_list/)").

**Функции для `script_call`.** Имя — `"addons.tasks.<функция>"`: вложенное имя через точку движок разрешает так же, как `"модуль.функция"` (загружает `addons.script`, затем берёт поле `tasks`). Приходит только первое значение, результат-таблица с ключами — `GWP_T_LUA_REF` без содержимого, поэтому здесь перечислены функции, у которых первое значение — число, строка, булево или массив.

| Функция | Аргументы | Первое значение |
|---|---|---|
| `addons.tasks.give_from` | `task_id`, `giver_id` (`NUMBER` или `NIL`), `force` (`BOOL`: `true` — без условий `is_available`) | `"ok"` или причина отказа: `"unknown"`, `"active"`, `"closed"`, `"cooldown"`, `"not_ready"`, `"requires"`, `"available"`, `"no_actor"`, `"ended"`, `"engine"` |
| `addons.tasks.status` | `task_id` | `"active"`, `"ready"`, `"inactive"`, `"cooldown"`, `"closed"`, `"unknown"` |
| `addons.tasks.stage` | `task_id` | id текущего этапа активного задания; `NIL` — готово к сдаче или не активно |
| `addons.tasks.progress` | `task_id`, `objective` | прогресс цели текущей выдачи (`NUMBER`; `0` — нет выдачи или цели). `count` и `done` — второе и третье значения, плагину не приходят: выполненность — `status` / событие, `count` знает `def` |
| `addons.tasks.list_by` | `owner` (`STRING` или `NIL` — любой аддон), `status` (`STRING` или `NIL` — любой) | массив id заданий (`GWP_T_ARRAY` строк) |
| `addons.tasks.is_available` | `task_id` | `BOOL` (причина — второе значение, не приходит) |
| `addons.tasks.is_registered`, `addons.tasks.is_ready` | `task_id` | `BOOL` |
| `addons.tasks.objective_ids` | `task_id`, `stage` (id или номер этапа; `NIL` — текущий) | массив id целей этапа (`GWP_T_ARRAY` строк); `NIL` — задание не активно или такого этапа нет |
| `addons.tasks.add_progress`, `addons.tasks.set_progress` | `task_id`, `objective`, `n` | новый прогресс \| `NIL` (задание не активно, нет цели) |
| `addons.tasks.complete_objective`, `addons.tasks.reset_objective` | `task_id`, `objective` (у `reset_objective` третий — `keep_progress`) | `BOOL` |
| `addons.tasks.remove_objective`, `addons.tasks.has_objective` | `task_id`, `objective` | `BOOL` |
| `addons.tasks.set_stage` | `task_id`, `stage` (id или номер) | `BOOL` |
| `addons.tasks.ready`, `addons.tasks.complete`, `addons.tasks.cancel` | `task_id` | `BOOL` |
| `addons.tasks.fail` | `task_id`, `reason` (`STRING` или `NIL`) | `BOOL` |

Не для плагина: `addons.tasks.give` (второй аргумент — таблица с ключами), `info`, `get`, `list(filter)` (таблица с ключами в аргументе или результате), `add_objective` (цель — таблица с ключами; добавляйте цель из Lua-части аддона).

Ошибки — как у любого `script_call`: функции фасада не бросают ошибок Lua, неверный вызов (нет задания, нет цели) пишет предупреждение `gw_tasks: ...` в лог и возвращает `false` / `NIL`. Звать — с главного потока (обработчик события, таймер, `on_update`-подобные события).

```cpp
// Плагин аддона my_hunt: его Lua-часть регистрирует задание "my_hunt_contract" с целью "kill" (count = 10).
// Плагин сам считает убийства (дешёвая частая часть на C++) и двигает прогресс задания через фасад.
class HuntPlugin : public gwp::Plugin
{
    bool m_active = false; // задание сейчас активно - знаем по событию, а не спрашиваем Lua на каждом убийстве

    // Первое значение результата как строка; пусто - не строка или ошибка (текст уже в логе движка)
    std::string call_string(const char* function, std::initializer_list<GwpValue> args)
    {
        GwpValue result{};
        if (api()->script_call(self(), function, static_cast<uint32_t>(args.size()), args.begin(), &result) != GWP_OK)
            return {};
        // строка результата живёт до следующего script_call этого плагина - копируем сразу
        return std::string(gwp::ValueView(&result).string());
    }

public:
    GwpResult on_init() override
    {
        // gw_task_state(task_id, state, stage, owner, prev, reason): все аргументы - строки или NIL
        subscribe("gw_task_state", [this](const gwp::EventView& e) {
            if (e.string(0) != "my_hunt_contract")
                return;                                   // чужие задания нас не интересуют
            const std::string_view state = e.string(1);
            m_active = (state == "active");               // "ready" и концы - прогресс больше не нужен
            if (state == "failed")
                log().info("contract failed: {}", e.string(5)); // причина: "time", "giver_dead", своя причина fail
        });
        // Выдача задания в начале игры: "ok" или причина отказа ("active" - уже выдано, "closed" - разовое закрыто)
        subscribe("alife_on_start", [this](const gwp::EventView&) {
            const std::string why = call_string("addons.tasks.give_from",
                {gwp::Value::string("my_hunt_contract"), gwp::Value::nil(), gwp::Value::boolean(false)});
            // после загрузки сейва события gw_task_state нет - состояние спрашиваем один раз
            m_active = (why == "ok") || call_string("addons.tasks.status", {gwp::Value::string("my_hunt_contract")}) == "active";
        });
        subscribe("monster_on_death_callback", [this](const gwp::EventView& e) {
            if (!m_active || e.object(1) != api()->actor_id())
                return;                                   // не активно или убил не игрок
            // +1 к цели "kill"; выполнение цели и этапы задание считает само на своём тике
            const GwpValue args[] = {gwp::Value::string("my_hunt_contract"), gwp::Value::string("kill"),
                                     gwp::Value::number(1)};
            api()->script_call(self(), "addons.tasks.add_progress", 3, args, nullptr);
        });
        return GWP_OK;
    }
};
```

Тот же контракт удобен и Lua-коду, которому не нужны таблицы-опции: `addons.tasks.stage(id)`, `progress(id, цель)` → `n, count, done`, `give_from(id, giver_id, force)`, `list_by(owner, status)` ("[Справочник addons.*: задания](../../../addons/lua_api/#addonstasks)").

## Строка в меню предмета из плагина

Отдельной функции Plugin API для контекстного меню предмета (правый клик в окне инвентаря, торговли, обыска, обмена с напарником) нет: строки ведёт реестр базы (`gamedata\scripts\gw_item_menu.script`, "[Пункты меню предмета](../../../addons/lua_api/#пункты-меню-предмета-addonsregister_item_menu)"), а плагин работает с ним через два события шины и одну функцию фасада:

- `item_menu_on_build(item, mode, owner, partner)` — меню строится: `item` — `OBJECT` предмета, `mode` — `STRING` режима окна (`"inventory"`, `"trade"`, `"dead_body"`, `"upgrade"`), `owner` — `OBJECT` того, в чьём инвентаре предмет, `partner` — `OBJECT` партнёра окна (`owner` и `partner` могут быть `NIL`);
- `script_call("addons.item_menu_add", id, text)` — **только из обработчика `item_menu_on_build`**: добавить строку; `text` — id перевода или готовый текст; результат `BOOL` (`false` — вне рассылки или текст уже занят строкой реестра в этом меню);
- `item_menu_on_click(id, item, mode, owner, partner)` — клик по строке реестра; `id` — `STRING`, тот, что передан в `item_menu_add`.

Обработчик `item_menu_on_build` зовётся синхронно, пока база строит меню, поэтому вложенный `script_call` попадает в то же меню (вложенные вызовы разрешены, см. "[Вложенные вызовы](#вложенные-вызовы)"). Пункты с Lua-функциями (`addons.register_item_menu`) плагин зарегистрировать не может — `script_call` не передаёт функции; для них нужна Lua-часть аддона. Нужен движок с правкой П45 (пересборка xrGame): без неё меню строки аддонов не зовёт и событий нет.

```cpp
// Плагин аддона my_repair: строка «Починить» у оружия напарника в окне обмена с ним.
class RepairPlugin : public gwp::Plugin
{
public:
    GwpResult on_init() override
    {
        // Меню строится: решаем, нужна ли наша строка, и добавляем её через фасад базы
        subscribe("item_menu_on_build", [this](const gwp::EventView& e) {
            if (e.string(1) != "dead_body")
                return;                       // обмен с напарником - режим окна "dead_body"
            const GwpObjectId item = e.object(0);
            const GwpObjectId owner = e.object(2);
            // только чужие вещи (не актора) и только оружие
            if (owner == GWP_INVALID_OBJECT_ID || owner == api()->actor_id())
                return;
            if (!is_weapon(item))
                return;
            // id строки придёт обратно в item_menu_on_click; префикс аддона - чтобы не спутать с чужими
            const GwpValue args[] = {gwp::Value::string("my_repair_fix"), gwp::Value::string("st_my_repair_fix")};
            api()->script_call(self(), "addons.item_menu_add", 2, args, nullptr);
        });
        // Клик по строке реестра: своя ли строка - по id
        subscribe("item_menu_on_click", [this](const gwp::EventView& e) {
            if (e.string(0) != "my_repair_fix")
                return;
            repair(e.object(1));              // предмет - аргумент 1
        });
        return GWP_OK;
    }

private:
    bool is_weapon(GwpObjectId item);         // своя проверка (класс объекта, секция)
    void repair(GwpObjectId item);            // своя логика
};
```

## Консоль: script_call_list

Команда `script_call_list` печатает в лог вызовы между плагинами и Lua по функциям — в обе стороны, от самых дорогих по суммарному времени:

```
- [script] script_call, plugin -> Lua: 3 function(s) over 312.4 s
-        calls   calls/s  errors   total_ms   avg_us  function
-        48213     154.3       0     121.40     2.52  state_mgr_native.main_action_id
-         1920       6.1       0       9.80     5.10  xr_danger.update_danger_for
-          312       1.0       0       0.61     1.96  xr_conditions.surge_started
- [script] plugins.call, Lua -> plugin: 2 function(s) over 312.4 s, 0 call(s) of names not exported
-        calls   calls/s   total_ms   avg_us  function
-       210544     674.0     503.20     2.39  gw_npc.state_flag
-        52011     166.5     301.70     5.80  gw_npc.state_update
```

- `calls/s` — среднее с начала игры или с последнего сброса.
- `total_ms` и `avg_us` — время внутри вызова: для `script_call` — время Lua-функции, для `plugins.call` — время функции плагина. Вложенные вызовы входят в время внешнего.
- `errors` у `script_call` — ошибки Lua и вызовы несуществующей функции.
- `script_call_list reset` печатает и обнуляет счётчики: удобно, чтобы замерить одну сцену.

Счётчики `script_call` переживают перезапуск Lua (новая игра, загрузка сейва), счётчики `plugins.call` живут, пока загружен плагин.

## Функции группы

| Функция | Поток | Описание |
|---|---|---|
| `script_call(self, function, argc, argv, result)` | главный | вызвать Lua-функцию `"module.function"` или глобальную; `GWP_ERROR_NOT_FOUND` — нет функции, `GWP_ERROR_CRASHED` — ошибка Lua (в логе) |
| `script_export(self, name, fn, user)` | главный | отдать Lua функцию плагина: `plugins.call("<id аддона>.<name>", ...)`; `GWP_ERROR_INVALID_ARGUMENT` — неверное имя или нет функции |

Типы: `GwpExportFn` (возвращает `GwpResult`). Lua: таблица `plugins` с функциями `call` (`nil, err` при ошибке), `has` и `version`.

Функции — в `GwpEngineApi`, версия 0.1: `script_call` — после функций группы `npc` (`character_community`), `script_export` — позже, после функций планировщика (`planner_evaluate`). Проверка наличия: `GWP_API_HAS(api, script_call)`; `script_export` — `GWP_API_HAS(api, script_export)`.
