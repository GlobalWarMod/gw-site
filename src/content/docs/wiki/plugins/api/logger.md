---
title: "Plugin API: форматированный лог (gwp::Logger)"
description: "gwp::Logger — C++-обёртка над функцией движка log. Она форматирует сообщение на стороне плагина через std::format из C++20 и отдаёт движку готовую строку."
sidebar:
  label: "Форматированный лог"
  order: 42
importedUpdated: 2026-11-18
---

`gwp::Logger` — C++-обёртка над функцией движка `log`. Она форматирует сообщение на стороне плагина через `std::format` из C++20 и отдаёт движку готовую строку.

## Зачем нужна обёртка

Функция движка `log` принимает только готовый текст. Без обёртки приходится писать так:

```cpp
char text[128];                                              // буфер фиксированного размера: длинная строка обрежется
std::snprintf(text, sizeof(text), "tracked %d npc", count);  // %d должен совпасть с типом count, иначе мусор или падение
api->log(self, GWP_LOG_INFO, text);
```

С обёрткой:

```cpp
log.info("tracked {} npc", count); // тип подставляется сам, длина не ограничена
```

Что это даёт:

- **Строка формата проверяется при компиляции.** Не хватает аргумента или спецификатор не подходит к типу — плагин не соберётся. Опечатка не доживёт до игры.
- **Нет ограничения длины** и не нужен буфер.
- **Любые типы без спецификаторов** `%d`, `%u`, `%zu`, `%s`: числа, `std::string`, `std::string_view`, `bool`, свои типы через `std::formatter`.
- **Двоичный интерфейс не меняется.** Обёртка целиком в заголовке и компилируется внутрь плагина. Движок видит тот же вызов `log`.
- **Отладочные сообщения ничего не стоят**, когда отладка выключена: строка даже не форматируется.

## Подключение

```cpp
// gwp.hpp включает в себя gwp_api.h, поэтому отдельно подключать gwp_api.h не нужно.
#include <gwp/gwp.hpp>
```

Требуется C++20: MSVC 19.29+ (Visual Studio 2019 16.10 и новее, в том числе Visual Studio 2022), GCC 13+, Clang 17+ с libc++. `gw_add_plugin` уже включает C++20. Плагины на чистом C используют `gwp_api.h` и функцию `log` напрямую.

## Использование

```cpp
#include <gwp/gwp.hpp>

namespace
{
// Логгер можно держать глобальным: до привязки к движку он молча пропускает сообщения.
gwp::Logger g_log;
}

GWP_PLUGIN_INIT
{
    if (api->abi_major != GWP_API_VERSION_MAJOR)
        return GWP_ERROR_VERSION_MISMATCH;

    // Привязываем логгер к движку: запоминает таблицу функций и дескриптор плагина.
    g_log.reset(api, self);

    // ... заполнение out ...

    g_log.info("loaded from {}", api->addon_dir(self)); // * [plugin:my_plugin] loaded from C:\...\my_plugin\
    return GWP_OK;
}

// В любом месте плагина:
void on_config_loaded(int entries, double load_ms)
{
    g_log.info("config: {} entries in {:.1f} ms", entries, load_ms); // * [plugin:my_plugin] config: 12 entries in 3.4 ms
    if (entries == 0)
        g_log.warn("config is empty, using defaults");                // ~ [plugin:my_plugin] config is empty, ...
}
```

Логгер можно создать и локально, если так удобнее: `gwp::Logger log{api, self};`. Объект маленький — два указателя.

## Синтаксис формата

Это стандартный синтаксис `std::format`. Самое нужное:

```cpp
g_log.info("{}", 42);                 // 42           - любое значение как есть
g_log.info("{} + {} = {}", 1, 2, 3);  // 1 + 2 = 3    - аргументы по порядку
g_log.info("{1} {0}", "a", "b");      // b a          - по номеру аргумента
g_log.info("{:.2f}", 3.14159);        // 3.14         - два знака после точки
g_log.info("{:5}|", 7);               //     7|       - ширина 5, числа прижаты вправо
g_log.info("{:<5}|", 7);              // 7    |       - прижать влево
g_log.info("{:08.3f}", 3.5);          // 0003.500     - ширина 8, нули слева
g_log.info("{:x} {:#x}", 255, 255);   // ff 0xff      - шестнадцатеричное
g_log.info("{}", true);               // true
g_log.info("{{}}");                   // {}           - фигурные скобки удваиваются
```

Строки `const char*` из API движка (`addon_id`, `addon_dir` и другие) передаются как есть. Внимание: `nullptr` вместо строки — ошибка, как и в `printf`.

Если текст пришёл извне и может содержать `{`, `}`, не делайте его строкой формата. Передайте его аргументом или методом `write`:

```cpp
g_log.info("{}", user_text);            // правильно: текст - аргумент
g_log.write(GWP_LOG_INFO, user_text);   // тоже правильно: без форматирования
// g_log.info(user_text);               // не соберётся: строка формата должна быть известна при компиляции
```

## Отладочные сообщения

```cpp
// Текст форматируется и пишется только при запуске игры с ключом -addon_debug.
// Без ключа debug() сразу выходит: ни форматирования, ни вызова движка.
g_log.debug("cache rebuilt: {} items", cache.size());

// Если сама подготовка данных для сообщения дорогая, проверьте флаг заранее:
if (g_log.debug_enabled())
{
    const std::string dump = build_expensive_dump(); // выполнится только в отладке
    g_log.debug("state: {}", dump);
}
```

Флаг берётся из функции движка `is_debug_log`, см. "[Базовые функции](../core/)". Если уровень поставлен через `set_level` (ниже), решает он.

### Уровень одного плагина: set_level

```cpp
bool set_level(GwpLogLevel level) noexcept;
```

Обёртка над функцией движка [`log_set_level`](../core/#log_set_level): строки этого плагина с уровнем ниже `level` движок отбрасывает, остальные плагины не затронуты.

- `set_level(GWP_LOG_DEBUG)` — отладочные строки плагина видны **без** ключа `-addon_debug`; `debug_enabled()` этого логгера после вызова возвращает `true`, и `debug()` начинает форматировать.
- `set_level(GWP_LOG_WARNING)` прячет `info`, `set_level(GWP_LOG_ERROR)` — и `warn`. Поставленный уровень действует и при `-addon_debug`: после `set_level(GWP_LOG_INFO)` отладка плагина скрыта.
- **Ошибки (`error`) проходят всегда**; уровень выше `GWP_LOG_ERROR` не принимается.
- `false` — движок без `log_set_level` (проверка `GWP_API_HAS` внутри) или уровень вне `GWP_LOG_DEBUG..GWP_LOG_ERROR`; тогда работает поведение по умолчанию.
- Уровень хранит движок для плагина целиком, а `debug_enabled()` помнит его только в том объекте `Logger`, через который вызван `set_level`. Ставьте уровень через логгер, которым пишете (у `gwp::Plugin` — `log()`).
- Уровень живёт до выгрузки плагина; после `plugin_reload` — снова по умолчанию.

```cpp
// В плагине на gwp::Plugin: консольная переменная my_addon_verbose включает подробный лог только этого аддона.
// Игроку не нужен ключ -addon_debug, который включил бы отладочные строки всех плагинов сразу.
GwpResult on_init() override
{
    api()->cvar_register_int(self(), "my_addon_verbose", 0, 0, 1);
    if (api()->cvar_get_int("my_addon_verbose", 0) != 0)
    {
        // false - старый движок: подробный лог тогда только через -addon_debug, об этом и пишем.
        if (!log().set_level(GWP_LOG_DEBUG))
            log().warn("my_addon_verbose needs a newer engine, use -addon_debug");
    }
    log().debug("verbose log is on"); // видно с my_addon_verbose 1 или с -addon_debug
    return GWP_OK;
}
```

## Методы класса

| Метод | Описание |
|---|---|
| `Logger()` | пустой логгер; пропускает все сообщения, пока не вызван `reset` |
| `Logger(api, self)` | логгер, сразу привязанный к движку |
| `reset(api, self)` | привязать или перепривязать; `reset(nullptr, nullptr)` отключает |
| `valid()` | привязан ли логгер к движку |
| `debug_enabled()` | включён ли отладочный вывод (`-addon_debug` или `set_level(GWP_LOG_DEBUG)`); можно вызывать с любого потока |
| `set_level(level)` | порог лога этого плагина (`log_set_level` движка); ошибки проходят всегда; `false` — движок без функции или неверный уровень |
| `debug(fmt, args...)` | уровень `GWP_LOG_DEBUG`; не форматирует, если отладка выключена |
| `info(fmt, args...)` | уровень `GWP_LOG_INFO`, префикс `*` |
| `warn(fmt, args...)` | уровень `GWP_LOG_WARNING`, префикс `~` |
| `error(fmt, args...)` | уровень `GWP_LOG_ERROR`, префикс `!` |
| `print(level, fmt, args...)` | уровень задаётся параметром |
| `write(level, text)` | текст как есть, без форматирования |

Все методы `noexcept`: логирование никогда не бросает исключение в код плагина. Если форматирование не удалось во время выполнения (на практике только нехватка памяти), в лог попадёт строка `gwp::Logger: failed to format a message`. Если памяти не хватило на копию текста в `write`, пишется `gwp::Logger: out of memory while writing a message` с уровнем `GWP_LOG_ERROR`.

Потоки. Функция движка `log` потокобезопасна (`@thread any`), `is_debug_log` — тоже, а методы логгера кроме них ничего у движка не вызывают: форматирование идёт на стороне плагина, в буфер самого вызова. Поэтому все методы `gwp::Logger` (`debug` / `info` / `warn` / `error` / `print` / `write`, конструкторы, `reset()`, `valid()`, `debug_enabled()`, `set_level()`) помечены `@thread any`: логгер можно вызывать с любого потока, в том числе из кусков `task_parallel_for`.

## Ошибки компиляции формата

Ошибка в строке формата выглядит в MSVC так:

```
error C7595: 'std::basic_format_string<char,int>::basic_format_string': call to immediate function is not a constant expression
note: see usage of 'std::_You_see_this_error_because_arg_id_is_out_of_range'
```

Номер строки в ошибке указывает на вызов логгера. Имя функции в примечании `note: see usage of` подсказывает причину:

| Примечание | Что не так | Пример |
|---|---|---|
| `std::_You_see_this_error_because_arg_id_is_out_of_range` | `{}` больше, чем аргументов | `info("{} {}", 1)` |
| `std::_Throw_format_error` | ошибка в самой строке формата: спецификатор не подходит к типу или незакрыта скобка | `info("{:.2f}", "text")`, `info("value {", 1)` |

Литеральная фигурная скобка пишется удвоенной: `{{` и `}}`.

Лишние аргументы, которым не хватило `{}`, ошибкой не считаются и просто не выводятся: `info("{}", 1, 2)` соберётся и напишет `1`.
