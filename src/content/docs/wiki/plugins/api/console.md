---
title: "Plugin API: консоль и профиль"
description: "Группа даёт плагину три вещи: читать переменные консоли движка, заводить собственные переменные (игрок меняет их в консоли, значения хранятся в appdata/plugins.ltx), выполнять…"
sidebar:
  label: "Консоль и профиль"
  order: 51
importedUpdated: 2026-11-20
---

Группа доступна с версии **0.1**.

Группа даёт плагину три вещи: читать переменные консоли движка, заводить собственные переменные (игрок меняет их в консоли, значения хранятся в `appdata/plugins.ltx`), выполнять консольные команды и измерять своё время в общем отчёте профилировщика.

## Чтение переменных

```c
int      cvar_exists(const char* name);
int      cvar_get_int(const char* name, int def);
double   cvar_get_float(const char* name, double def);
uint32_t cvar_get_string(const char* name, char* out, uint32_t size);
```

Читать можно **любую** переменную движка: настройки рендера (`r__geometry_lod`), производительности НПС (`npc_perf_*`), игровые (`g_god`). Если переменной нет, возвращается `def` — так плагин работает и на сборке движка, где её ещё или уже нет.

`cvar_get_string` **копирует** значение в буфер вызывающего и возвращает длину, которая для него нужна (0 — переменной нет). Копия, а не указатель: движок отдаёт значение через общий статический буфер, который перезапишет следующий запрос.

Вне главного потока функции чтения возвращают `def` (`cvar_exists` и `cvar_get_string` — 0) и пишут в лог `! [console] <функция> called outside the main thread, ignored`.

Типы: числовые переменные консоли — целые, флаговые (0/1) и вещественные — читают обе функции, число другого вида приводится. `cvar_get_float` отдаёт целое как есть; `cvar_get_int` отбрасывает у вещественного дробную часть (к нулю, как приведение в C), а значение, которое не помещается в `int`, и NaN дают `def`. У нечисловой переменной (токен, строка, команда-действие) обе функции возвращают `def`, а не мусор; её значение текстом даёт `cvar_get_string`.

## Свои переменные плагина

```c
GwpResult cvar_register_int  (const GwpPlugin* self, const char* name, int def, int min, int max);
GwpResult cvar_register_float(const GwpPlugin* self, const char* name, double def, double min, double max);
GwpResult cvar_set_int  (const GwpPlugin* self, const char* name, int value);
GwpResult cvar_set_float(const GwpPlugin* self, const char* name, double value);
```

- Имя обязано начинаться с **id аддона и подчёркивания**: аддон `my_addon` заводит `my_addon_enabled`, `my_addon_distance`. Иначе — `GWP_ERROR_ACCESS_DENIED` и сообщение в лог. Так переменные двух аддонов не сталкиваются, и движок знает, что убрать вместе с аддоном.
- Значение хранит **движок**, а не плагин. Поэтому пересборка библиотеки плагина не оставляет в консоли ссылку на выгруженную память, а значение переменной переживает перезагрузку плагина.
- Повторная регистрация той же переменной тем же плагином ничего не меняет и возвращает `GWP_OK`: значение, которое игрок успел поставить, сохраняется. При выгрузке плагина (выход, падение, `plugin_reload`) его переменные уходят из консоли, а значения остаются в `appdata/plugins.ltx`: загруженный заново плагин регистрирует переменные снова и получает значения, которые поставил игрок.
- Переменной владеет аддон, который её завёл, и префикса для этого мало: аддон `gw` проходит проверку префикса и для `gw_npc_debug_shadow` аддона `gw_npc`. Регистрация или `cvar_set_*` чужой переменной — `GWP_ERROR_ACCESS_DENIED` и в лог `! [plugin:<id>] <функция>('<имя>'): the variable belongs to addon '<владелец>'`.
- Имя принадлежит аддону с самым длинным подходящим id ещё до загрузки его плагина: если установлен аддон `gw_npc`, аддон `gw` не заведёт `gw_npc_*`, даже когда плагин `gw_npc` не загрузился или выключен. Тогда — `GWP_ERROR_ACCESS_DENIED` и в лог `! [plugin:<id>] <функция>('<имя>'): the name belongs to addon '<владелец>'`.
- Переменная попадает в список автодополнения консоли. Её значение переживает перезапуск игры: движок хранит его в `appdata/plugins.ltx`, а не в `user.ltx` (см. "[Где хранятся значения](#где-хранятся-значения-pluginsltx)"). Регистрация сразу получает сохранённое значение, если оно есть, а `def` — только если значения нет или оно не подходит.
- `cvar_set_*` меняет значение своей переменной из кода; чужие переменные плагин менять не может (для этого есть `console_execute`).

| Возврат | Когда |
|---|---|
| `GWP_OK` | переменная заведена (или уже была) |
| `GWP_ERROR_ACCESS_DENIED` | имя не начинается с `<id аддона>_` (в лог `! [plugin:<id>] <функция>('<имя>'): the name of a console variable must start with '<id>_'`), имя принадлежит другому установленному аддону или переменную завёл другой аддон |
| `GWP_ERROR_INVALID_ARGUMENT` | пустое или слишком длинное (от 128 байт) имя, `min > max`, `def` вне границ; имя занято командой движка (id аддона `hud`, `ai`, `r2`… совпал с префиксом движка); повторная регистрация с другим типом; для `cvar_set_*` — переменная другого типа (`cvar_set_int` у вещественной, `cvar_set_float` у целой), значение вне `[min, max]` или не число (NaN, бесконечность) |
| `GWP_ERROR_INVALID_STATE` | консоли ещё нет (или уже нет) — для регистрации новой переменной |
| `GWP_ERROR_NOT_FOUND` | для `cvar_set_*` — такую переменную не заводил ни один плагин |
| `GWP_ERROR_NOT_MAIN_THREAD` | вызов не с главного потока |

### Где хранятся значения: plugins.ltx

Значения переменных всех плагинов движок хранит в одном файле `appdata/plugins.ltx`. `user.ltx` для этого не годится: движок выполняет его при старте раньше, чем загружает плагины, и записывает при выходе уже после того, как их выгрузил.

Формат тот же, что у `user.ltx` — одна строка на переменную, строки по алфавиту:

```
gw_npc_debug_shadow 1
gw_npc_state_mgr_idle_skip_ms 1500
gw_sample_config_interval 5.
```

Как движок с ним работает:

- **Чтение** — один раз при старте, до загрузки первого плагина. Файл есть, но не открылся — в лог `! [console] cannot open '<путь>': plugin variables start with their defaults`, и движок его потом не перезаписывает, чтобы не потерять значения игрока.
- **Значение переменной** берётся при её регистрации (`cvar_register_*`), когда бы она ни случилась: при загрузке плагина или позже, например в `on_game_start`. Порядок: строка из `plugins.ltx`, иначе строка из `user.ltx`, если игрок когда-то вписал её туда руками (она переезжает в `plugins.ltx` и пропадает из `user.ltx`), иначе `def`.
- **Значение не подходит** (не число нужного типа или вне `[min, max]`) — в лог `! [console] plugins.ltx: the saved value '<значение>' of '<имя>' is not an integer in [<min>, <max>], the default is used` (у вещественной переменной — `is not a number`, у значения из `user.ltx` в начале стоит `user.ltx:`), переменная получает `def`, и в файл при следующей записи попадает `def`.
- **Запись** — в конце кадра, в котором изменилась хотя бы одна переменная (из консоли, через `cvar_set_*`, командой `console_execute`), и при выгрузке плагинов. Значение не теряется, даже если игра упала сразу после изменения.
- **Строки без переменной** — аддон удалён, отключён, не загрузился или ещё не завёл переменную — движок не трогает: они остаются в файле и переписываются как есть. Лишнюю строку можно удалить руками при закрытой игре; удалённый файл — это все переменные со значениями по умолчанию.
- **Кривая строка** (не `имя значение`, несколько значений, недопустимые символы в имени, длиннее 512 байт) отбрасывается с сообщением в лог и в файл больше не пишется.
- **Точность вещественных.** Значение пишется так, как его печатает консоль: пять знаков после запятой, хвостовые нули срезаны (`0.5`, `100.`); число меньше `0.00001` станет нулём. Так же ведёт себя `user.ltx`.
- **Файл только для чтения** движок не перезаписывает: один раз `~ [console] '<путь>' is read-only: the values of plugin variables are not saved`, изменения живут до выхода. Другая ошибка записи (файл занят) повторяется раз в секунду и ещё раз при выходе.

Не выполняйте файл командой `cfg_load plugins`: незнакомые на тот момент имена консоль запомнит и запишет в `user.ltx`. Переменные движка (`npc_perf_*`, `gw_event_*` и другие) по-прежнему живут в `user.ltx`.

Команда консоли `plugin_cvar_list` печатает переменные плагинов — имя, значение, аддон, откуда взято значение (`plugins.ltx`, `user.ltx` или `default`) — и строки файла без переменной.

### Переменная на одну сессию

**Флага «не сохранять» в Plugin API нет**: любая переменная плагина попадает в `plugins.ltx`, и регистрация в следующем запуске (и после `plugin_reload`) получает сохранённое значение. Для обычных настроек это и нужно. Для аварийных переключателей и проверочных режимов — нет: игрок или разработчик включил тяжёлую сверку или аварийный путь на один прогон, а она тихо осталась на все следующие запуски и ест время кадра.

Такую переменную плагин сам возвращает к значению по умолчанию сразу после регистрации и пишет об этом строку в лог. Значение, введённое в этой сессии, держится до выгрузки плагина; `plugin_reload` регистрирует переменную заново и тоже вернёт её к значению по умолчанию. Так были сделаны переключатели официального плагина `gw_eoc` (`src/session_cvar.h` в `GlobalWar/addons/gw_eoc`); в плане 57 (C1, 2026-10-25) все его консольные переменные удалены вместе с этим файлом, пример ниже самодостаточен.

```cpp
#include <gwp/gwp.hpp>

// Регистрирует целую переменную, у которой значение не по умолчанию живёт одну сессию.
// Вызывать с главного потока, из on_init (или позже, где плагин регистрирует свои переменные).
inline void register_session_cvar(const GwpEngineApi* api, const GwpPlugin* self, gwp::Logger& log,
    const char* name, int def, int min, int max)
{
    // Переменная уже есть - её завёл другой модуль этого же плагина в этой загрузке: значение,
    // которое игрок мог успеть поставить, не трогаем
    if (api->cvar_exists(name))
        return;
    // Регистрация сразу отдаёт значение из plugins.ltx, если оно там сохранено
    if (api->cvar_register_int(self, name, def, min, max) != GWP_OK)
        return;
    const int saved = api->cvar_get_int(name, def);
    if (saved == def)
        return; // сохранено значение по умолчанию (или ничего): делать нечего
    // Значение прошлой сессии: возвращаем значение по умолчанию. cvar_set_int записывает и файл
    // (в конце кадра), так что в следующем запуске оттуда придёт уже значение по умолчанию
    if (api->cvar_set_int(self, name, def) == GWP_OK)
        log.info("{} {} from plugins.ltx is a value of the last session: back to the default {}", name, saved, def);
    else
        log.warn("{} {} from plugins.ltx: cvar_set_int failed, the value stays", name, saved);
}

// В on_init плагина:
//     register_session_cvar(api(), self(), log(), "my_addon_verify", 0, 0, 1); // проверочный режим
//     register_session_cvar(api(), self(), log(), "my_addon_native", 1, 0, 1); // 0 - аварийный путь
```

Строку лога стоит писать: без неё не видно, почему режим, включённый в прошлый раз, выключился. Обычные настройки (дальность, частота, «включить фичу») так не регистрируйте — их игрок ставит один раз и ждёт, что они сохранятся.

### Строковые переменные

```c
#define GWP_CVAR_STRING_MAX 255u
GwpResult cvar_register_string(const GwpPlugin* self, const char* name, const char* def);
GwpResult cvar_set_string     (const GwpPlugin* self, const char* name, const char* value);
```

Строковая переменная консоли (как `CCC_String` движка): имя файла, режим словом, список через запятую. Правила имени, владельца и хранения — те же, что у числовых (см. выше): имя начинается с `<id аддона>_`, значение хранит движок и пишет в `appdata/plugins.ltx`, читается оно через `cvar_get_string`.

- `def` — первое значение: одна строка, не длиннее `GWP_CVAR_STRING_MAX` (255) байт без завершающего нуля; `NULL` — пустая строка.
- В `plugins.ltx` значением считается **весь остаток строки** после имени, так что пробелы внутри значения сохраняются (`my_addon_greeting Привет, сталкер`).
- **Пустое значение в файл не пишется**: строки для такой переменной в `plugins.ltx` нет, и при следующем запуске регистрация вернёт `def`. Если пустая строка — осмысленное значение, отличное от `def`, заведите для неё своё слово (`none`, `off`).
- Сохранённое значение длиннее 255 байт — в лог `! [console] plugins.ltx: the saved value of '<имя>' is not one line of at most 255 bytes, the default is used`, переменная получает `def`.
- Повторная регистрация тем же плагином (после `plugin_reload`) возвращает `GWP_OK` и сохраняет значение.
- `cvar_set_string` меняет только строковую переменную этого плагина; значение проверяется так же, как `def`.

| Возврат | Когда |
|---|---|
| `GWP_OK` | переменная заведена (или уже была) / значение записано |
| `GWP_ERROR_ACCESS_DENIED` | имя без префикса `<id аддона>_`, имя или переменная другого аддона (как у числовых) |
| `GWP_ERROR_INVALID_ARGUMENT` | пустое или длинное (от 128 байт) имя; значение длиннее 255 байт или с переводом строки; переменная с таким именем уже числовая; имя занято командой движка; `cvar_set_string` для числовой переменной |
| `GWP_ERROR_INVALID_STATE` | консоли ещё нет — для регистрации |
| `GWP_ERROR_NOT_FOUND` | для `cvar_set_string` — такую переменную не заводил ни один плагин |
| `GWP_ERROR_NOT_MAIN_THREAD` | вызов не с главного потока |

```cpp
// Плагин хранит в консоли имя профиля настроек: игрок пишет "my_addon_profile hard",
// значение переживает перезапуск игры (appdata/plugins.ltx).
GwpResult on_init() override
{
    // Строковые переменные появились в одном шаге с task_async: на старом движке их нет.
    if (GWP_API_HAS(api(), task_async))
        api()->cvar_register_string(self(), "my_addon_profile", "normal");
    return GWP_OK;
}

std::string profile() const
{
    // cvar_get_string копирует значение: буфер на GWP_CVAR_STRING_MAX байт плюс ноль хватает всегда.
    char value[GWP_CVAR_STRING_MAX + 1] = {};
    if (api()->cvar_get_string("my_addon_profile", value, sizeof(value)) == 0)
        return "normal"; // переменной нет (старый движок): значение по умолчанию
    // Пустую строку движок в plugins.ltx не пишет - после перезапуска вернётся "normal".
    // Поэтому пустое значение здесь тоже считаем значением по умолчанию.
    return value[0] ? value : "normal";
}
```

## Выполнение команд

```c
GwpResult console_execute(const GwpPlugin* self, const char* command);
GwpResult console_execute_deferred(const GwpPlugin* self, const char* command);
```

Выполняет строку так же, как если бы её ввели в консоль: `"g_god 1"`, `"save my_save"`, `"r__geometry_lod 0.7"`.

Пустая команда или команда длиннее 511 байт — `GWP_ERROR_INVALID_ARGUMENT`, вызов не с главного потока — `GWP_ERROR_NOT_MAIN_THREAD`, `console_execute` до создания консоли — `GWP_ERROR_INVALID_STATE`. С ключом `-addon_debug` `console_execute` пишет каждую команду в лог: `  [plugin:<id>] console: <команда>`.

**Разница между ними — момент выполнения.** `console_execute` выполняет команду **внутри вашего вызова**. Для команд, которые разрушают уровень (`quit`, `disconnect`, `load`, `start`, `main_menu`, `g_restart`), это опасно: объекты, события и данные, с которыми вы работаете, исчезнут прямо посреди вашего обработчика. `console_execute_deferred` ставит команду в очередь, которая выполняется **в конце кадра**, когда обработчики уже отработали.

Правило: команду, меняющую настройку, можно выполнять сразу; команду, меняющую состояние игры (загрузка, выход, перезапуск уровня), — только через `console_execute_deferred`.

Очередь выполняется по порядку; команда, поставленная из другой команды, выполнится в следующем кадре.

### Свои команды консоли

```c
typedef void (*GwpConsoleCommandFn)(void* user, const char* args);
GwpResult console_command_register  (const GwpPlugin* self, const char* name, GwpConsoleCommandFn fn,
                                     void* user, const char* help);
GwpResult console_command_unregister(const GwpPlugin* self, const char* name);
```

Команда-действие плагина: игрок вводит её в консоли (или её выполняет `console_execute`), движок вызывает `fn(user, args)` на главном потоке. `args` — текст после имени без пробелов по краям (`""`, если аргументов нет), действителен только во время вызова; регистр аргументов не меняется. Как разбирать аргументы, решает плагин.

- **Имя** — по правилу переменных: начинается с `<id аддона>_`, имя другого аддона — `GWP_ERROR_ACCESS_DENIED`. Имя, которое в консоли уже есть (команда или переменная движка, своя переменная, своя же команда), — `GWP_ERROR_INVALID_ARGUMENT`.
- **`help`** — строка для справки консоли, копируется (обрезается до 255 байт); `NULL` — справки нет, консоль покажет `(a command of a plugin)`.
- **Время жизни.** Команда уходит из консоли вместе с плагином (выгрузка, `plugin_reload`, падение) и по `console_command_unregister`. Значения у команды нет, в `user.ltx` и `plugins.ltx` она не пишется. После `plugin_reload` плагин регистрирует команду заново в `on_init`.
- **Падение в `fn`** останавливает плагин, как падение в обработчике события.
- `console_command_unregister` можно звать и из самой команды: движок удалит её после возврата из `fn`.

| Возврат | Когда |
|---|---|
| `GWP_OK` | команда заведена / снята |
| `GWP_ERROR_ACCESS_DENIED` | имя без префикса `<id аддона>_` или имя другого аддона |
| `GWP_ERROR_INVALID_ARGUMENT` | пустое или длинное (от 128 байт) имя, `fn == NULL`, имя в консоли уже занято |
| `GWP_ERROR_INVALID_STATE` | консоли ещё нет |
| `GWP_ERROR_NOT_FOUND` | для `console_command_unregister` — у этого плагина нет такой команды |
| `GWP_ERROR_NOT_MAIN_THREAD` | вызов не с главного потока |

```cpp
class DumpPlugin : public gwp::Plugin
{
    GwpResult on_init() override
    {
        // Команды появились в одном шаге с task_async: на старом движке просто живём без команды.
        if (!GWP_API_HAS(api(), task_async))
            return GWP_OK;
        // fn - обычная функция C, поэтому this передаём через user и достаём обратно в обработчике.
        // help видит игрок в справке консоли.
        api()->console_command_register(self(), "my_addon_dump", &DumpPlugin::on_dump, this,
            "my_addon_dump [npc|all] - print the state of the addon to the log");
        return GWP_OK;
        // Снимать команду в on_unload не нужно: движок убирает её вместе с плагином.
    }

    static void GWP_CALL on_dump(void* user, const char* args)
    {
        auto* self = static_cast<DumpPlugin*>(user);
        // args уже без пробелов по краям; "" - игрок ввёл команду без аргументов.
        const std::string_view what = (args[0] != '\0') ? args : "all";
        if (what != "npc" && what != "all")
        {
            self->log().warn("my_addon_dump: unknown argument '{}', use npc or all", what);
            return;
        }
        self->log().info("my_addon_dump {}: ...", what); // свой вывод состояния
    }
};
```

## Профилирование

```c
uint32_t profile_stage(const GwpPlugin* self, const char* name);
void     profile_add(uint32_t stage, uint64_t ticks);
uint64_t profile_ticks(void);
```

Плагин заводит свою **стадию** и добавляет в неё измеренное время. Стадии плагинов печатаются в том же отчёте, что и стадии движка, когда игра запущена с ключом `-npc_cpp_profile`:

```
* npc_cpp_profile top=20 interval=5000ms
*   StalkerPlannerSolve total=412.30ms calls=18422 avg=22.38us max=310.00us
*   ...
*   plugin:my_addon.read_config total=3.12ms calls=240 avg=13.00us
```

- `profile_stage` возвращает **0**, если профилировщик выключен. Это дешёвая проверка: плагин по ней пропускает и замер, и вызов `profile_add`.
- Имя стадии в отчёте — `<id аддона>.<имя>`. Повторный вызов с тем же именем возвращает тот же номер, в том числе после перезагрузки плагина: стадия держит свой номер до выхода из игры.
- Стадий не больше **1024** на всю игру: это массив фиксированного размера, номера не освобождаются. Сверх предела `profile_stage` возвращает 0 и пишет `! [console] profile_stage: more than 1024 profiling stages, '<id>.<имя>' is not registered`. Имя длиной от 128 байт — тоже 0.
- `profile_ticks()` — счётчик высокого разрешения движка (`SDL_GetPerformanceCounter`, частота — `CPU::qpc_freq`), из разницы двух значений получаются `ticks` для `profile_add`. Единицы в миллисекунды и микросекунды переводит сам отчёт.
- Счётчики сбрасываются при каждой печати (раз в 5 секунд), так что в отчёте — время за последний интервал.
- `profile_add` и `profile_ticks` можно звать **из любого потока**: счётчики атомарные, а стадии лежат в массиве, который не перемещается и не освобождается, — плагин может измерять и свою фоновую работу. Кроме них, с любого потока можно звать только `profile_zone_begin` / `profile_zone_text` / `profile_zone_end` (см. ниже). `profile_stage` заводит стадию и вызывается только с главного потока (с другого вернёт 0). `profile_add` с номером 0 или незаведённой стадии ничего не делает.

### Счётчики без времени

`profile_add(stage, 0)` — вызов без времени: так плагин считает события (сколько раз сработал аварийный путь, сколько расхождений нашла сверка, сколько объектов пропущено). Стадия, у которой за интервал были вызовы, но время равно нулю, печатается счётчиком:

```
*   plugin:my_addon.verify_mismatch count=3
```

Строки нет, если за интервал не было ни одного вызова. Не смешивайте в одной стадии замеры времени и счётчик: если у стадии есть хоть один ненулевой замер, она печатается как время (`total=... calls=... avg=...`), и `calls` включает вызовы без времени — среднее занижается. Заводите для счётчика отдельную стадию.

```cpp
// Две стадии: время апдейта и счётчик возвратов на аварийный путь
m_update_stage = api()->profile_stage(self(), "update");            // total / calls / avg
m_fallback_stage = api()->profile_stage(self(), "update/fallback"); // count=N
...
if (!native_path_ok)
    api()->profile_add(m_fallback_stage, 0); // только счётчик: 0 тактов
```

### Пики апдейта ALife

С ключом `-npc_cpp_profile` движок дополнительно ловит долгие апдейты ALife: если один апдейт длился дольше порога `-alife_peak_ms N` (целые мс, по умолчанию 5), в лог пишется строка `- alife peak: total=...mks ...` с частями апдейта, самым дорогим объектом и пятью самыми дорогими стадиями этого апдейта. Время стадий плагинов (`profile_add`), потраченное внутри этого апдейта на том же потоке, — например, в обработчике хука офлайн-апдейта ("[Серверные объекты](../alife/#хук-офлайн-апдейта-alife_update_hook_)"), — тоже попадает в топ под именем `plugin:<id аддона>.<имя>`. Стадии вложены: время стадии плагина входит и во время стадии движка, из которой его вызвали.

### Зоны в Tracy

```c
GwpZoneSite profile_zone_site(const GwpPlugin* self, const char* name, const char* file, uint32_t line,
                              uint32_t color);
GwpZone     profile_zone_begin(GwpZoneSite site);
void        profile_zone_text(GwpZone zone, const char* text, uint32_t length);
void        profile_zone_end(GwpZone zone);
```

Стадии выше дают суммы раз в 5 секунд. Зоны показывают каждый проход через код плагина на шкале времени Tracy Profiler, рядом с зонами движка: видно, из какой зоны движка пришёл вызов, сколько он длился и что было внутри.

- **Место** (`GwpZoneSite`) регистрируется один раз: имя, которое покажет Tracy, файл и строка, цвет `0xRRGGBB` (0 — по умолчанию). Вместо имени функции Tracy показывает id аддона. Строки копируются и хранятся до конца работы игры, поэтому мест должно быть фиксированное число — не регистрируйте место на каждый вызов (предел — 4096 на всю игру). Повторная регистрация того же места (то же имя, файл, строка, цвет и аддон — так бывает после `plugin_reload` или перезапуска после падения) возвращает прежний номер, поэтому перезагрузки предел не расходуют. Сверх предела — 0 и в лог `! [console] profile_zone_site: more than 4096 zone sites, '<имя>' of addon '<id>' is not registered`. Вне главного потока `profile_zone_site` возвращает 0.
- **Зона** (`GwpZone`) — один проход: `profile_zone_begin` в начале, `profile_zone_end` в конце, **на том же потоке** и в обратном порядке открытия. `profile_zone_text` добавляет к зоне текст — id объекта, количество.
- Если движок собран без Tracy, `profile_zone_site` возвращает 0 (`GWP_INVALID_ZONE_SITE`), а остальные функции ничего не делают. Отдельно проверять не нужно.
- Типы: `GwpZoneSite` — `uint32_t`, `GwpZone` — `uint64_t`. Константа `GWP_INVALID_ZONE_SITE` — `0`, «места нет»: так отвечает `profile_zone_site` при отказе, и с таким местом `gwp::Zone` ничего не делает.

В C++ удобнее класс `gwp::Zone` и макрос `GWP_ZONE` из `gwp.hpp`: макрос регистрирует место при первом проходе (статическая переменная функции), зона закрывается в деструкторе.

```cpp
bool NpcVsHeli::evaluate(GwpObjectId npc)
{
    GWP_ZONE(m_api, m_self, zone, "npc_vs_heli/evaluate"); // зона до конца функции
    zone.text_number(npc);                                  // id НПС рядом с зоной
    ...
}
```

Место со своим цветом — через `gwp::Zone::site` напрямую:

```cpp
static const GwpZoneSite site = gwp::Zone::site(api(), self(), "my/lua_part", __FILE__, __LINE__, 0xE08030);
const gwp::Zone zone(api(), site);
```

Члены `gwp::Zone` (класс компилируется внутрь плагина):

| Член | Поток | Описание |
|---|---|---|
| `static GwpZoneSite site(api, self, name, file, line, color = 0)` | главный | зарегистрировать место (`profile_zone_site`); движок без функций зон — `GWP_INVALID_ZONE_SITE`. `GWP_ZONE` хранит результат в статической переменной функции |
| `Zone(api, site)` | любой | начать зону места `site` (`profile_zone_begin`); при `GWP_INVALID_ZONE_SITE` или движке без функций зон объект пустой и ничего не делает |
| `~Zone()` | любой | закончить зону (`profile_zone_end`) — на том же потоке, где её начали |
| `text(std::string_view value)` | любой | текст рядом с зоной (`profile_zone_text`): имя, состояние |
| `text_number(uint64_t value)` | любой | число как текст зоны: id объекта, количество |

Копировать `gwp::Zone` нельзя (конструктор копирования и `operator=` удалены): одна зона — одно закрытие. Макрос `GWP_ZONE(api, self, var, name)` объявляет переменную `var` типа `gwp::Zone` до конца блока; `api` и `self` должны быть одинаковыми при каждом проходе (так и есть внутри одного плагина).

Так размечен официальный плагин `gw_npc`: зоны `npc_vs_heli/evaluate`, `compute`, `enemy`, `heli_search`, `lua_conditions`.

## Отличия от Lua

| | Lua | Plugin API |
|---|---|---|
| чтение переменной | `get_console():get_integer("name")` (значения по умолчанию нет) | `cvar_get_int("name", def)` |
| нет такой переменной | возвращается 0 | возвращается `def` |
| свои переменные | нельзя (только опции мода в `axr_options.ltx`) | `cvar_register_int/float` с префиксом аддона |
| выполнение команды | `get_console():execute("...")` и `get_console():execute_deferred("...")` | `console_execute` и `console_execute_deferred` |
| профилирование | `-npc_update_profile` по событиям | своя стадия в отчёте `-npc_cpp_profile` |

## Пример

```cpp
#include <gwp/gwp.hpp>

class SamplePlugin : public gwp::Plugin
{
    GwpResult on_init() override
    {
        // Свои переменные: имя начинается с id аддона, значение хранит движок.
        api()->cvar_register_int(self(), "my_addon_enabled", 1, 0, 1);
        api()->cvar_register_float(self(), "my_addon_radius", 30.0, 1.0, 200.0);

        // Стадия профиля; 0, если игра запущена без -npc_cpp_profile.
        m_stage = api()->profile_stage(self(), "update");

        subscribe("level_on_frame", [this](const gwp::EventView&) { update(); });
        return GWP_OK;
    }

    void update()
    {
        if (api()->cvar_get_int("my_addon_enabled", 1) == 0)
            return;

        const uint64_t started = m_stage ? api()->profile_ticks() : 0;

        const double radius = api()->cvar_get_float("my_addon_radius", 30.0);
        // ... работа плагина ...

        // Переменная движка читается так же, как своя.
        if (api()->cvar_get_int("npc_perf_binder_far_interval_ms", 0) > 1000)
            log().debug("binder update is throttled hard, radius {:.1f}", radius);

        if (m_stage)
            api()->profile_add(m_stage, api()->profile_ticks() - started);
    }

    void on_hotkey()
    {
        // Команда меняет только настройку - можно сразу.
        api()->console_execute(self(), "r__geometry_lod 0.5");
        // Команда разрушает уровень - только в конце кадра.
        api()->console_execute_deferred(self(), "main_menu on");
    }

    uint32_t m_stage = 0;
};

GWP_DEFINE_PLUGIN(SamplePlugin)
```

Готовый аддон-образец — `GlobalWar/addons/examples/gw_sample_config`. В нём есть самопроверка: поставьте в консоли `gw_sample_config_selftest 1`, загрузите сейв — в логе будет видно, что после `console_execute` значение уже новое, а после `console_execute_deferred` — ещё старое (команда выполнится в конце кадра).

## Функции группы

| Функция | Поток | Описание |
|---|---|---|
| `cvar_exists(name)` | главный | есть ли такая переменная |
| `cvar_get_int(name, def)` | главный | целое значение или `def` |
| `cvar_get_float(name, def)` | главный | вещественное значение или `def` |
| `cvar_get_string(name, out, size)` | главный | копия значения; возвращает нужную длину |
| `cvar_register_int(self, name, def, min, max)` | главный | завести свою целую переменную; значение — из `appdata/plugins.ltx`, если сохранено |
| `cvar_register_float(self, name, def, min, max)` | главный | завести свою вещественную переменную; значение — из `appdata/plugins.ltx`, если сохранено |
| `cvar_set_int(self, name, value)` | главный | изменить свою целую переменную |
| `cvar_set_float(self, name, value)` | главный | изменить свою вещественную переменную |
| `console_execute(self, command)` | главный | выполнить команду немедленно |
| `console_execute_deferred(self, command)` | главный | выполнить команду в конце кадра |
| `cvar_register_string(self, name, def)` | главный | завести свою строковую переменную (до 255 байт); пустое значение в `plugins.ltx` не пишется |
| `cvar_set_string(self, name, value)` | главный | изменить свою строковую переменную |
| `console_command_register(self, name, fn, user, help)` | главный | завести свою команду консоли; уходит вместе с плагином |
| `console_command_unregister(self, name)` | главный | снять свою команду консоли |
| `profile_stage(self, name)` | главный | номер своей стадии профиля; 0 — профиль выключен |
| `profile_add(stage, ticks)` | любой | добавить время в стадию |
| `profile_ticks()` | любой | счётчик тактов для замера |
| `profile_zone_site(self, name, file, line, color)` | главный | зарегистрировать место для зон Tracy; 0 — движок без Tracy |
| `profile_zone_begin(site)` | любой | начать зону |
| `profile_zone_text(zone, text, length)` | любой | текст зоны |
| `profile_zone_end(zone)` | любой | закончить зону (на том же потоке) |

Функции — в `GwpEngineApi`, версия 0.1: переменные, команды и стадии идут сразу за группой конфигов, зоны Tracy добавлены позже, ближе к концу таблицы. Проверка наличия: `GWP_API_HAS(api, profile_ticks)` — переменные, команды и стадии; `GWP_API_HAS(api, profile_zone_end)` — зоны (так проверяет `gwp::Zone`). Строковые переменные и команды консоли (`cvar_register_string`, `cvar_set_string`, `console_command_register`, `console_command_unregister`) добавлены ещё позже, одним шагом с `task_async`: проверка — `GWP_API_HAS(api, task_async)` (см. [Версии и совместимость](../versioning/)).
