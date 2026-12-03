---
title: "Plugin API: базовые функции"
description: "Все функции движка приходят в плагин одной таблицей — параметр api в gwp_plugin_init. Заголовок таблицы одинаков во всех версиях, функции групп идут за ним."
sidebar:
  label: "Базовые функции"
  order: 41
importedUpdated: 2026-11-18
---

Группа доступна с версии **0.1**.

## Таблица GwpEngineApi

Все функции движка приходят в плагин одной таблицей — параметр `api` в `gwp_plugin_init`. Заголовок таблицы одинаков во всех версиях, функции групп идут за ним. Новые функции добавляются только в конец.

```c
// Движок заполняет эту таблицу и передаёт её в gwp_plugin_init. Плагин вызывает функции через неё:
//   api->log(self, GWP_LOG_INFO, "text");
// Это обычные указатели на функции внутри движка; плагин не линкуется с движком напрямую.
typedef struct GwpEngineApi
{
    // --- заголовок: одинаков во всех версиях, всегда в начале ---
    uint32_t abi_major;   // мажорная версия Plugin API движка; сравните с GWP_API_VERSION_MAJOR
    uint32_t size;        // sizeof(GwpEngineApi) в движке; по нему GWP_API_HAS проверяет наличие функций
    uint32_t api_version; // полная версия API движка, упакованная GWP_MAKE_VERSION
    uint32_t reserved;    // 0; держит указатели на функции выровненными на 8 байт на всех платформах

    // --- базовые функции, v0.1 (GWP_CALL у указателей здесь опущен для краткости) ---
    void        (*log)(const GwpPlugin* self, GwpLogLevel level, const char* text); // строка в лог игры
    const char* (*addon_id)(const GwpPlugin* self);      // [addon] id нашего аддона
    const char* (*addon_version)(const GwpPlugin* self); // [addon] version нашего аддона
    const char* (*addon_dir)(const GwpPlugin* self);     // папка нашего аддона, где лежит addon.ltx
    uint32_t    (*engine_build_id)(void);                // номер сборки движка
    int         (*is_main_thread)(void);                 // вызвано ли с потока игровой логики
    int         (*is_debug_log)(void);                   // включён ли отладочный лог (-addon_debug)

    // --- события, v0.1: event_id, event_subscribe, event_unsubscribe, event_declare, event_emit (events.md) ---
    // --- игровые объекты, v0.1: object_exists, object_section, object_name,
    //     object_position, object_is_alive, actor_id (objects.md) ---
    // --- данные в сейве, v0.1: save_write, save_read (save.md) ---
    // --- шина данных, v0.1: data_set, data_erase, data_get (data.md) ---
    // --- таймеры, v0.1: timer_start, timer_stop, timer_remaining, game_time_ms, game_time_factor (timers.md) ---
    // --- события: event_subscribe_ex, event_declare_ex, event_schema (events.md) ---
    // --- дальше - остальные группы: конфиги (ini.md), консоль и профиль (console.md), уровень (level.md),
    //     биндеры, хранилище, планировщик и состояние НПС и другие; порядок полей - all.md ---

    // --- новые функции добавляются только в конец таблицы, чтобы старые плагины не ломались ---
} GwpEngineApi;
```

Функции групп описаны на своих страницах: "[События](../events/)", "[Игровые объекты](../objects/)", "[Данные в сейве](../save/)" и другие; все группы — в "[Справочнике Plugin API](../)", все поля таблицы по порядку — в "[Полном списке API](../all/)".

## log

```c
void log(const GwpPlugin* self, GwpLogLevel level, const char* text);
```

Пишет строку в лог движка с тегом `[plugin:<id аддона>]`. Текст в UTF-8. Сама функция не форматирует: она принимает готовую строку.

Лог потокобезопасен: `log` можно вызывать с любого потока, в том числе из своих потоков плагина и из кусков `task_parallel_for` (тег `@thread any`).

В C++-плагинах удобнее пользоваться обёрткой `gwp::Logger` из `gwp.hpp`: `log.info("tracked {} npc", count)` с проверкой строки формата при компиляции. Подробно — "[Форматированный лог](../logger/)". Ниже описан вызов напрямую, он нужен плагинам на C.

| Уровень | Префикс в логе | Когда выводится |
|---|---|---|
| `GWP_LOG_DEBUG` | пробелы | только с ключом `-addon_debug` или после [`log_set_level`](#log_set_level)`(GWP_LOG_DEBUG)` этого плагина |
| `GWP_LOG_INFO` | `*` | всегда |
| `GWP_LOG_WARNING` | `~` | всегда |
| `GWP_LOG_ERROR` | `!` | всегда |

Пример:

```cpp
// Простое сообщение. self - дескриптор плагина: по нему движок подставит тег [plugin:<id аддона>].
api->log(self, GWP_LOG_WARNING, "config not found, using defaults");
// в логе: ~ [plugin:my_first_plugin] config not found, using defaults

// log принимает готовую строку, printf-форматирования внутри нет. Форматируем сами:
char text[128];
std::snprintf(text, sizeof(text), "tracked %d npc", npc_count);
api->log(self, GWP_LOG_INFO, text);
// в логе: * [plugin:my_first_plugin] tracked 42 npc

// Отладочные подробности: в логе появятся только при запуске игры с ключом -addon_debug,
// поэтому их можно оставлять в коде, не засоряя лог игрокам.
api->log(self, GWP_LOG_DEBUG, "cache rebuilt");
```

## addon_id, addon_version, addon_dir

```c
const char* addon_id(const GwpPlugin* self);      // "my_first_plugin"
const char* addon_version(const GwpPlugin* self); // "0.1.0"
const char* addon_dir(const GwpPlugin* self);     // Windows:     "C:\...\GlobalWar\addons\my_first_plugin\"
                                                  // Linux/macOS: "/home/.../GlobalWar/addons/my_first_plugin/"
```

Сведения об аддоне, которому принадлежит плагин, из его `addon.ltx`:

- `addon_id` — поле `[addon] id`;
- `addon_version` — поле `[addon] version`;
- `addon_dir` — абсолютный путь к папке аддона в UTF-8 с разделителем на конце. Через него плагин находит свои файлы рядом с манифестом. Разделитель — родной для ОС: `\` на Windows, `/` на Linux и macOS. Не склеивайте пути вручную через `"\\"`: используйте `std::filesystem::path` и оператор `/`, как в примере ниже, тогда код одинаково работает на всех платформах.

Строки живут, пока загружен плагин, их можно не копировать. Эти функции и `engine_build_id` помечены в заголовке `@thread main`: вызывайте их с главного потока.

Пример: плагин читает свой файл данных, лежащий рядом с манифестом.

```cpp
#include <filesystem>
#include <fstream>

// addon_dir возвращает UTF-8. Приводим к const char8_t*: так std::filesystem::path знает, что это UTF-8,
// и правильно переводит в путь ОС - код работает и когда в пути к игре есть кириллица.
// (std::filesystem::u8path делает то же, но в C++20 объявлен устаревшим и даёт предупреждение компилятора.)
const std::filesystem::path dir(reinterpret_cast<const char8_t*>(api->addon_dir(self)));

// Файл лежит в папке аддона: addons/my_first_plugin/data/settings.txt
// Оператор / сам ставит нужный для ОС разделитель - этот код работает и на Windows, и на Linux.
std::ifstream file(dir / "data" / "settings.txt");
if (!file)
    api->log(self, GWP_LOG_WARNING, "data/settings.txt not found"); // не ошибка: работаем с настройками по умолчанию
```

## engine_build_id

```c
uint32_t engine_build_id(void);
```

Номер сборки движка, тот же, что печатается в начале лога.

```cpp
// Удобно писать в лог при загрузке: по логу игрока сразу видно, с какой сборкой движка работал плагин.
char text[64];
std::snprintf(text, sizeof(text), "engine build %u", api->engine_build_id());
api->log(self, GWP_LOG_INFO, text);
```

## is_main_thread

```c
int is_main_thread(void);
```

Ненулевое значение, если вызвано на потоке игровой логики. Это главный поток процесса либо рабочий поток, который в этом кадре выполняет задачу `GameThread` (обновление объектов, Lua, ALife) — на нём приходят все события и колбэки плагина. Во всём Plugin API «главный поток» (`is_main_thread`, `GWP_ERROR_NOT_MAIN_THREAD`, тег `@thread main`, сообщение `called outside the main thread`) означает именно поток игровой логики, а не главный поток процесса, см. «[Потоки](../conventions/#потоки)». Поэтому не запоминайте id потока при загрузке, чтобы потом сравнивать с ним: проверяйте `is_main_thread()`. Её, как и `is_debug_log` и `log`, можно вызывать с любого потока.

```cpp
// Пример: защита в своём коде, который может вызваться и из рабочего потока плагина.
void report_actor(const GwpEngineApi* api, const GwpPlugin* self)
{
    // object_position и почти все функции движка - только с главного потока (тег @thread main).
    // В своём рабочем потоке движок не трогаем: пишем в лог (log разрешён с любого потока) и выходим,
    // а сам запрос откладываем в свою очередь, которую разберёт обработчик на главном потоке.
    if (!api->is_main_thread())
    {
        api->log(self, GWP_LOG_DEBUG, "report_actor: not the main thread, postponed");
        return;
    }

    float pos[3] = {};
    if (api->object_position(api->actor_id(), pos)) // 0 - актора нет онлайн (главное меню, загрузка)
    {
        char text[96];
        std::snprintf(text, sizeof(text), "actor at %.1f %.1f %.1f", pos[0], pos[1], pos[2]);
        api->log(self, GWP_LOG_INFO, text);
    }
}
```

## is_debug_log

```c
int is_debug_log(void);
```

Ненулевое значение, если отладочные сообщения (`GWP_LOG_DEBUG`) попадают в лог, то есть игра запущена с ключом `-addon_debug`. Значение не меняется, пока игра запущена. Можно вызывать с любого потока.

Нужна, чтобы не тратить время на подготовку отладочного текста, который движок всё равно отбросит. `gwp::Logger::debug()` проверяет этот флаг сам; напрямую функция полезна в C-плагинах или перед дорогой подготовкой данных.

```cpp
// Без проверки: snprintf выполняется всегда, даже если строка не попадёт в лог.
// С проверкой: при выключенной отладке работа не делается вовсе.
if (api->is_debug_log())
{
    char text[256];
    std::snprintf(text, sizeof(text), "path cache: %zu entries", cache.size());
    api->log(self, GWP_LOG_DEBUG, text);
}
```

`is_debug_log` говорит только о ключе `-addon_debug` для всей игры; уровень, поставленный одному плагину через `log_set_level`, она не учитывает.

## log_set_level

```c
GwpResult log_set_level(const GwpPlugin* self, GwpLogLevel min_level);
```

Порог лога **одного** плагина: строки `log` этого плагина с уровнем ниже `min_level` отбрасываются, остальные плагины пишут как прежде.

- `GWP_LOG_DEBUG` — отладочные строки плагина идут в лог **без** ключа `-addon_debug`: так игрок по просьбе автора включает подробный лог одного аддона (например, консольной переменной плагина), не заваливая лог строками всех остальных.
- `GWP_LOG_WARNING` — прячет информационные строки, `GWP_LOG_ERROR` — оставляет только ошибки. Поставленный уровень действует и при `-addon_debug`: с порогом `GWP_LOG_INFO` отладочные строки плагина не выводятся.
- **Ошибки (`GWP_LOG_ERROR`) не отбрасываются никогда**: `min_level` выше `GWP_LOG_ERROR` (как и ниже `GWP_LOG_DEBUG`) — `GWP_ERROR_INVALID_ARGUMENT`.
- Без вызова — как раньше: `GWP_LOG_DEBUG` с ключом `-addon_debug`, иначе `GWP_LOG_INFO`.
- Уровень живёт до выгрузки плагина; загруженный заново (`plugin_reload`) экземпляр начинает с уровня по умолчанию.
- Можно вызывать с любого потока (тег `@thread any`).

Коды: `GWP_OK` — уровень поставлен; `GWP_ERROR_INVALID_ARGUMENT` — неверный `self` или `min_level` вне `GWP_LOG_DEBUG..GWP_LOG_ERROR`.

Проверка наличия: `GWP_API_HAS(api, log_set_level)` (см. "[Версии и совместимость](../versioning/)"). В C++ удобнее `gwp::Logger::set_level` (см. "[Форматированный лог](../logger/)").

```cpp
// Плагин заводит консольную переменную my_addon_verbose и по ней включает свои отладочные строки,
// не требуя от игрока перезапуска игры с ключом -addon_debug (который включил бы отладку всех аддонов).
void apply_verbose(const GwpEngineApi* api, const GwpPlugin* self)
{
    if (!GWP_API_HAS(api, log_set_level))
        return; // старый движок: отладка только через -addon_debug
    const int verbose = api->cvar_get_int("my_addon_verbose", 0);
    // 1 - отладочные строки этого плагина видны; 0 - только info, warning и error.
    // Вернуть «уровень по умолчанию» вызовом нельзя, а порог INFO спрятал бы отладку плагина и при
    // -addon_debug, поэтому при 0 учитываем ключ сами через is_debug_log.
    // Ошибки пройдут в лог при любом уровне.
    const bool debug = verbose != 0 || api->is_debug_log() != 0;
    api->log_set_level(self, debug ? GWP_LOG_DEBUG : GWP_LOG_INFO);
}
```
