---
title: "Plugin API: типы и константы"
description: "Общие типы, которые используются во всех группах функций. Типы, относящиеся к одной группе, описаны на странице этой группы."
sidebar:
  label: "Типы и константы"
  order: 118
importedUpdated: 2026-11-18
---

Общие типы, которые используются во всех группах функций. Типы, относящиеся к одной группе, описаны на странице этой группы.

## Пример

Типы этой страницы в одном месте: id объекта, значение `GwpValue` и код `GwpResult`.

```cpp
// Внутри класса-наследника gwp::Plugin аддона my_addon:
// api() - таблица GwpEngineApi, self() - дескриптор GwpPlugin
const GwpObjectId actor = api()->actor_id(); // uint16_t
if (actor == GWP_INVALID_OBJECT_ID) // 0xFFFF: нет уровня или актора
    return;
// GwpValue собирает помощник gwp::Value: он сам ставит type
// и обнуляет reserved (иначе движок ответит INVALID_ARGUMENT)
const GwpValue value = gwp::Value::object(actor);
// GwpResult - int32_t. Сравнивайте с GWP_OK, а не с кодом ошибки:
// в новых версиях API могут появиться новые коды
const GwpResult r = api()->data_set(self(), "my_addon/actor", &value, 0);
if (r != GWP_OK)
    log().warn("data_set failed: code {}", r);
```

## Типы

| Имя | Описание |
|---|---|
| `GwpPlugin` | непрозрачный дескриптор плагина, выдаётся движком в `gwp_plugin_init`; содержимое недоступно, передаётся в функции движка как есть |
| `GwpEngineApi` | таблица функций движка, см. "[Базовые функции](../core/)" |
| `GwpPluginDesc` | описание плагина, см. "[Точка входа](../entry_point/)" |
| `GwpPluginInitFn` | тип указателя на `gwp_plugin_init` |
| `GwpObjectId` | `uint16_t`, id игрового объекта |

## Типы событий

Подробно — на странице "[События](../events/)".

| Имя | Описание |
|---|---|
| `GwpEventId` | `uint32_t`, id события; получается из имени функцией `event_id`, не меняется, пока запущена игра; `0` — недействительный |
| `GwpSubscriptionId` | `uint32_t`, id подписки, возвращается `event_subscribe` и `event_subscribe_ex`; `0` — недействительный |
| `GwpValueType` | тип значения `GwpValue`: `GWP_T_NIL`, `GWP_T_BOOL`, `GWP_T_INT`, `GWP_T_NUMBER`, `GWP_T_STRING`, `GWP_T_VEC3`, `GWP_T_OBJECT`, `GWP_T_SERVER_OBJECT`, `GWP_T_LUA_REF`, `GWP_T_BYTES` (двоичные данные в `u.s`), `GWP_T_ARRAY` (массив в `u.a`). Незнакомый тип (из более новой версии) читайте как `GWP_T_LUA_REF`: значение есть, содержимое недоступно. См. "[Значения GwpValue](../events/#значения-gwpvalue)" |
| `GwpValue` | значение с типом: аргумент события или результат. Поле `type` — `uint32_t` (размер `enum` зависит от компилятора), `reserved` — всегда 0 (иначе движок отвергает значение с `GWP_ERROR_INVALID_ARGUMENT`), значение — в union `u` |
| `GwpString` | строка с длиной: `ptr` (UTF-8, не всегда с нулём на конце) и `len`; у `GWP_T_BYTES` — любые байты. Строку или байты длиннее 1 МиБ (1 048 576 байт) плагин передать не может: `GWP_ERROR_INVALID_ARGUMENT`. `ptr == NULL` допустим только при `len == 0`: в Lua это `nil` (у `GWP_T_BYTES` — пустая строка), в копиях, которые хранит движок, — пустая строка |
| `GwpArray` | элементы массива `GWP_T_ARRAY`: `items` (`count` значений `GwpValue`) и `count` (до 4096); вложенность массивов — до 8 уровней; всего в одном значении — не больше 65 536 значений и 16 МиБ строк и байтов (сумма `len`) вместе с вложенными (массив или строка, общие для нескольких элементов, считаются при каждой ссылке). Из Lua массивом приходит таблица с ключами ровно `1..n`, в Lua массив становится новой таблицей `1..count`, см. "[Как Lua-значения становятся GwpValue](../events/#как-lua-значения-становятся-gwpvalue-и-обратно)" |
| `GwpEvent` | то, что получает обработчик: `size` (размер структуры движка), `flags` (`GWP_EVENT_FLAG_*`), `id`, `argc`, `name`, `argv`, `result`; действительно только во время вызова |
| `GwpEventHandler` | тип обработчика: `void GWP_CALL handler(void* user, const GwpEvent* event)` |
| `GwpEventBatchHandler` | тип обработчика пачки: `void GWP_CALL handler(void* user, uint32_t count, const GwpEvent* events, uint32_t stride)`. `events` — `count` записей, накопленных с прошлой доставки, в порядке отправки, через `stride` байт друг от друга (шагайте через `stride`, а не через `sizeof(GwpEvent)` плагина); аргументы — глубокие копии на момент отправки (строки, байты и элементы массивов тоже), `result` у записей `NULL`; всё действительно только во время вызова. См. "[События](../events/#пачки-gwp_subscribe_batch)" |
| `GwpSubscribeOptions` | опции `event_subscribe_ex`: `size` (`sizeof(GwpSubscribeOptions)` плагина; движок читает только первые `size` байт, меньше конца поля `object` — отказ), `flags` (`GWP_SUBSCRIBE_*`; неизвестный бит — отказ), `throttle_ms` (не чаще раза в интервал, мс; с пачками — минимальный интервал между доставками; `0` — без ограничения), `max_batch` (сколько записей копить между доставками, `0` — 4096), `batch_handler` (обработчик пачки, обязателен с `GWP_SUBSCRIBE_BATCH`), `object` (с `GWP_SUBSCRIBE_OBJECT`: id объекта, он должен быть онлайн), `reserved` (0; другое значение — отказ), `reserved2` (0; другое значение — отказ, если `size` его покрывает; закрывает хвост выравнивания на 64-битной платформе), `priority` (порядок вызова среди плагинов: больше — раньше, `0` — по умолчанию; движок без шага `task_async` поле не читает), `reserved3` (последнее поле, 0; другое значение — отказ, если `size` его покрывает). Обнулите структуру и задайте `size`. См. "[События](../events/#опции-gwpsubscribeoptions)" |

## Коды результата GwpResult

`GwpResult` — это `int32_t`, а коды — константы `#define`, не `enum`: размер `enum` зависит от компилятора, а тип
проходит через границу движка и плагина. То же у `GwpLogLevel` (`GWP_LOG_DEBUG` ... `GWP_LOG_ERROR`). Сравнивайте
результат с `GWP_OK`: в следующих версиях могут появиться новые коды ошибок.

| Значение | Смысл |
|---|---|
| `GWP_OK` | успех |
| `GWP_ERROR` | общая ошибка |
| `GWP_ERROR_VERSION_MISMATCH` | несовместимая версия API |
| `GWP_ERROR_NOT_MAIN_THREAD` | функция вызвана не с главного потока |
| `GWP_ERROR_INVALID_ARGUMENT` | неверный аргумент |
| `GWP_ERROR_ACCESS_DENIED` | нет прав на операцию: например, `data_set` / `data_erase` с ключом вне префикса `"<id аддона>/"` или `cvar_register_*` / `cvar_set_*` с именем вне префикса `<id аддона>_` либо чужой переменной, см. "[Шина данных](../data/#ключи-и-владение)" |
| `GWP_ERROR_NOT_FOUND` | ничего не сломалось, но искомого нет: ключа, объекта, функции, таймера, события с таким id |
| `GWP_ERROR_NOT_SUPPORTED` | неизвестный флаг или значение более новой версии, устаревшая функция |
| `GWP_ERROR_INVALID_STATE` | не сейчас: нет игры или уровня, вызов изнутри того же колбэка, слишком глубокая вложенность событий |
| `GWP_ERROR_CRASHED` | вызванный код (Lua или плагин) упал; подробности — в логе |

Сравнивайте результат с `GWP_OK`, а не с конкретным кодом ошибки: в следующих версиях могут появиться новые коды.

## Уровни лога GwpLogLevel

| Значение | Когда выводится |
|---|---|
| `GWP_LOG_DEBUG` | только с ключом запуска `-addon_debug` |
| `GWP_LOG_INFO` | всегда |
| `GWP_LOG_WARNING` | всегда |
| `GWP_LOG_ERROR` | всегда |

## Константы и макросы

| Имя | Описание |
|---|---|
| `GWP_INVALID_OBJECT_ID` | `0xFFFF`, «нет объекта» |
| `GWP_INVALID_EVENT_ID` | `0`, недействительный id события |
| `GWP_INVALID_SUBSCRIPTION_ID` | `0`, недействительный id подписки |
| `GWP_EVENT_HAS_RESULT` | `0x1`, флаг `event_declare` / `event_declare_ex`: у события есть результат, см. "[События](../events/#результат-события)". Другие биты флагов `event_declare*` — `GWP_ERROR_INVALID_ARGUMENT` |
| `GWP_EVENT_FLAG_ENGINE` | `0x1`, бит `GwpEvent::flags`: событие отправил сам движок (не Lua-скрипт и не плагин), см. "[События](../events/#обработчик-и-gwpevent)" |
| `GWP_SUBSCRIBE_BATCH` | `0x1`, флаг `GwpSubscribeOptions::flags`: копить события и доставлять их раз в кадр одним вызовом `batch_handler`, см. "[События](../events/#пачки-gwp_subscribe_batch)" |
| `GWP_SUBSCRIBE_OBJECT` | `0x2`, флаг `GwpSubscribeOptions::flags`: только рассылки, где первый аргумент — объект `object` (игровой или серверный); подписка заканчивается сама, когда объект уходит в офлайн, см. "[События](../events/#подписка-на-события-одного-объекта-gwp_subscribe_object)" |
| `GWP_DATA_PERSISTENT` | `0x1`, флаг `data_set`: значение сохраняется в сейв; новая игра его стирает, загрузка сейва заменяет, см. "[Шина данных](../data/#persistent-значения-и-жизненный-цикл)" |
| `GWP_TIMER_REAL_TIME` | `0x1`, флаг `timer_start`: таймер идёт по времени уровня (реальные секунды без паузы) вместо игрового, см. "[Таймеры](../timers/#игровое-время-и-время-уровня)" |
| `GWP_TIMER_PERSISTENT` | `0x2`, флаг `timer_start`: таймер сохраняется в сейв и возвращается при загрузке, см. "[Таймеры](../timers/#сейв-новая-игра-и-смена-уровня)" |
| `GWP_CALL` | соглашение о вызове для функций на границе (`__cdecl` на Windows); указывайте его у своих обработчиков |
| `GWP_EXPORT` | экспорт символа из библиотеки; используется макросом `GWP_PLUGIN_INIT` |
| `GWP_PLUGIN_INIT` | объявление точки входа `gwp_plugin_init` |
| `GWP_PLUGIN_ENTRY_NAME` | строка `"gwp_plugin_init"` |
| `GWP_PLUGIN_DESC_MAX_SIZE` | `4096`, верхняя граница `sizeof(GwpPluginDesc)` в любой версии API; такого размера буфер движок передаёт в `gwp_plugin_init` |
| `GWP_API_VERSION_MAJOR`, `_MINOR`, `_PATCH`, `GWP_API_VERSION`, `GWP_MAKE_VERSION`, `GWP_API_HAS` | см. "[Версии и совместимость](../versioning/)" |
| `GWP_DEPRECATED` | пустой макрос-маркер устаревшей функции в комментарии `gwp_api.h`, см. "[Устаревшие функции](../versioning/#устаревшие-функции)" |
| `GWP_STATIC_ASSERT(cond, msg)` | проверка раскладки при компиляции: `static_assert` в C++, `_Static_assert` в C11, массив отрицательного размера в C89/C99; одна проверка на строку, см. "[Структуры, массивы и зарезервированные поля](../versioning/#структуры-массивы-и-зарезервированные-поля)" |
