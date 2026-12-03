---
title: "Plugin API: класс gwp::Plugin"
description: "gwp::Plugin — базовый класс C++-плагина из gwp.hpp: берёт на себя точку входа, проверки версий, подписки, блок сейва, таймеры, биндеры и ImGui-окна."
sidebar:
  label: "Класс gwp::Plugin"
  order: 43
importedUpdated: 2026-11-20
---

`gwp::Plugin` — базовый класс C++-плагина из заголовка `gwp.hpp`. Он берёт на себя протокол C-интерфейса (точка входа, проверки версий, `GwpPluginDesc`, выгрузка), подписки на события, блок данных плагина в сейве, таймеры, биндеры объектов и ImGui-окна. Плагин — класс-наследник, который переопределяет только нужные обработчики.

Класс компилируется внутрь плагина и на совместимость с движком не влияет: движок видит только `gwp_plugin_init` и таблицу `GwpEngineApi`. Плагинам на C и плагинам с ручным управлением нужен `gwp_api.h` — см. "[Точка входа и описание плагина](../entry_point/)".

## Зачем нужен класс

Без класса каждый плагин повторяет одно и то же: проверяет версии, заполняет `GwpPluginDesc`, хранит состояние в глобальной структуре и передаёт её через `user`, оборачивает обработчики в `try`/`catch`, сам читает и пишет блок сейва. Класс делает это один раз:

| Что делает класс | Как это выглядит в плагине |
|---|---|
| Точка входа `gwp_plugin_init` и экспорт `gwp_plugin_api_built`, проверка версий `GWP_API_FITS` (причина отказа — в лог), `GwpPluginDesc`, `on_unload`, перехват исключений | `GWP_DEFINE_PLUGIN(MyPlugin)` |
| Подписки лямбдами или методами класса; обработчики хранятся до выгрузки | `subscribe("npc_on_death_callback", [this](const gwp::EventView& e) { ... })` |
| Подписки пачками, с троттлингом, на один объект, с приоритетом; отписка по id | `subscribe_batch("npc_on_update", 5000, 2000, [this](std::span<const GwpEvent> events) { ... })`, `auto id = subscribe_object("npc_on_update", npc, ...)`, `unsubscribe(id)` |
| Блок данных аддона в сейве с версией и объявлением совместимости | `on_game_start`, `on_save(gwp::BinaryWriter&)`, `on_load(gwp::BinaryReader&, version)`, `save_version()`, `save_min_compatible_version()` |
| Таймеры без выбора события: одно событие `"<id аддона>_on_timer"` на все таймеры плагина | `timer_start("hour", 3600.0, 3600.0, GWP_TIMER_PERSISTENT)` и `on_timer(name)` / `on_timer_event(name, e)` |
| Биндеры объектов: класс `gwp::Binder` вместо таблицы колбэков; все снимаются перед `on_unload` | `bind("AI_STL_S", nullptr, m_stalkers)` |
| Окно плагина в меню «Аддоны» редактора F10: класс `gwp::ImGuiTool`, обёртка виджетов `gwp::Ui`; исключения из `draw` закрывают окно | `imgui_tool_register(m_tool, options)` — "[ImGui-инструменты](../imgui/)" |
| Логгер, привязанный к плагину | `log().info("x = {}", x)` |

Сырой API остаётся доступен через `api()` и `self()`: класс ничего не прячет, он только убирает повторяющийся код.

## Минимальный плагин

Это аддон-образец `GlobalWar/addons/examples/gw_sample_hello`:

```cpp
// gwp.hpp = C-интерфейс (gwp_api.h) + C++-помощники: gwp::Plugin, gwp::Logger, gwp::EventView, ...
#include <gwp/gwp.hpp>

// Плагин - класс-наследник gwp::Plugin. Базовый класс делает протокол C-интерфейса (точка входа, проверки
// версий, выгрузка), плагин переопределяет только те обработчики, которые ему нужны.
class HelloPlugin : public gwp::Plugin
{
    // Вызывается из gwp_plugin_init: при запуске игры, до главного меню, до исполнения Lua.
    // Уровня и игровых объектов ещё нет - здесь только подготовка. GWP_OK оставляет плагин загруженным.
    GwpResult on_init() override
    {
        // log() - gwp::Logger, привязанный к этому плагину: строка формата проверяется при компиляции.
        // addon_id() - id из нашего addon.ltx; addon_version / engine_build_id - функции движка через api().
        log().info("loaded: addon {} {}, engine build {}", addon_id(), api()->addon_version(self()),
            api()->engine_build_id());
        log().debug("printed only when the game runs with -addon_debug");
        return GWP_OK;
    }

    // Вызывается прямо перед выгрузкой DLL (выход из игры, падение плагина, plugin_reload). Здесь освобождают ресурсы плагина.
    void on_unload() override { log().info("unloaded"); }
};

// Объявляет экспортируемую точку входа gwp_plugin_init: создаёт HelloPlugin и вызывает его on_init.
GWP_DEFINE_PLUGIN(HelloPlugin)
```

Всё, что нужно плагину, — один заголовок, один класс и один макрос. Обработчики можно объявлять приватными: базовый класс вызывает их через виртуальные функции.

## Полный пример

Плагин считает смерти НПС, хранит счётчик и имя последней жертвы в сейве (формат версии 2, с чтением старой версии 1), раз в игровой час пишет в лог и получает обновления НПС пачками. По частям тот же код разобран в образцах `gw_sample_events`, `gw_sample_save` и `gw_sample_timers`.

```cpp
#include <gwp/gwp.hpp>

#include <span>
#include <string>
#include <string_view>

class MyPlugin : public gwp::Plugin
{
    // --- состояние плагина: обычные поля класса ------------------------------------------------------
    // Указатель user и глобальная структура состояния не нужны: обработчики - лямбды с захватом this
    // или методы класса, а объект живёт от gwp_plugin_init до on_unload.

    // Данные, которые хранятся в сейве. Раскладка байт, которую пишет on_save:
    //  - версия 1: deaths
    //  - версия 2: deaths, last_victim
    uint32_t deaths = 0;
    std::string last_victim;

    // --- загрузка и выгрузка -------------------------------------------------------------------------

    // Вызывается из gwp_plugin_init, когда базовый класс уже проверил версии и заполнил GwpPluginDesc.
    // Здесь подписываются на события. Вернуть не GWP_OK - плагин не загрузится (on_unload не вызовется).
    GwpResult on_init() override
    {
        // subscribe(имя, обработчик): обработчик - лямбда, функтор или связанный метод, получает
        // gwp::EventView. Подписаться можно до запуска Lua: шина запоминает имя. Класс хранит
        // обработчик до выгрузки; после on_unload движок снимает все подписки плагина сам.
        subscribe("npc_on_death_callback", [this](const gwp::EventView& e) {
            // npc_on_death_callback(victim, killer): аргумент 0 - game_object жертвы, 1 - убийца
            // (может быть nil в Lua: тогда object(1) вернёт GWP_INVALID_OBJECT_ID, а object_name() - пусто).
            ++deaths;
            last_victim = object_name(e.object(0)); // копируем: string_view живёт только во время вызова
            log().info("npc {} killed by {} (total {})", last_victim, object_name(e.object(1)), deaths);
        });

        // Событие с результатом: actor_on_before_hit(hit, bone). Таблицу флагов, которую Lua передаёт третьим
        // аргументом, плагин получает не аргументом, а через результат события. set_result(false) отменил бы хит;
        // здесь только читаем текущее значение (другой подписчик мог уже отменить).
        subscribe("actor_on_before_hit", [this](const gwp::EventView& e) {
            log().debug("actor hit, bone {}, allowed so far: {}", e.integer(1), e.result_bool());
        });

        // Пачки: движок копит все npc_on_update(npc, storage) и отдаёт их одним вызовом, здесь не чаще
        // раза в 5 секунд и не больше 2000 записей между доставками (лишние отбрасываются с предупреждением).
        // std::span - "окно" на массив записей движка: без копирования, действителен только во время вызова.
        // Возвращает false на движке без event_subscribe_ex - тогда можно подписаться обычным subscribe.
        if (!subscribe_batch("npc_on_update", 5000, 2000, [this](std::span<const GwpEvent> events) {
                uint32_t online = 0;
                for (const GwpEvent& raw : events)
                {
                    // Записи - копии на момент отправки: НПС мог с тех пор уйти в офлайн, проверяем.
                    const gwp::EventView e(&raw);
                    online += api()->object_exists(e.object(0)) ? 1 : 0;
                }
                log().debug("npc_on_update: {} updates, {} NPC still online", events.size(), online);
            }))
        {
            log().warn("engine without batch subscriptions, npc_on_update is not tracked");
        }

        // Таймеры ставить ещё нельзя: игры нет. Ставим их в actor_on_spawn - оно приходит при каждом
        // старте игры: новая игра, загрузка, смена уровня и загрузка сейва того же уровня из игры.
        subscribe("actor_on_spawn", [this](const gwp::EventView&) {
            // Игровое время, повтор каждые 3600 игровых секунд, PERSISTENT - таймер пишется в сейв.
            // timer_start_if_missing: если таймер вернулся из сейва, не трогаем его - он сохранил остаток.
            timer_start_if_missing("hour", 3600.0, 3600.0, GWP_TIMER_PERSISTENT);
            // Время уровня (реальные секунды без паузы), разовый, не в сейве: 5 секунд после появления актора.
            // timer_start заменяет существующий таймер с тем же именем.
            timer_start("greeting", 5.0, 0.0, GWP_TIMER_REAL_TIME);
        });
        return GWP_OK;
    }

    // Перед выгрузкой DLL (выход из игры, падение плагина, plugin_reload). Подписки снимать не нужно; освобождайте только своё.
    void on_unload() override { log().info("unloaded after {} deaths", deaths); }

    // --- данные в сейве ------------------------------------------------------------------------------

    // alife_on_start(reason): начало игровой сессии - "new_game", "load" или "level_change".
    // Приходит ДО чтения сейва: забываем прошлую игру. При загрузке следом придёт on_load и вернёт
    // сохранённые значения; при новой игре ничего не придёт, и сброшенное состояние останется.
    void on_game_start(std::string_view reason) override
    {
        deaths = 0;
        last_victim.clear();
        log().debug("game session starts: {}", reason);
    }

    // Версия раскладки, которую пишет on_save. Увеличивайте при каждом изменении раскладки
    // и читайте старые версии в on_load по аргументу version.
    uint32_t save_version() const override { return 2; }

    // alife_on_before_save: всё, что записано в out, попадёт в сейв как блок этого аддона
    // с версией save_version(). Ничего не записать - блока в сейве не будет (старый блок удалится).
    void on_save(gwp::BinaryWriter& out) override
    {
        out.write(deaths);             // любое тривиально копируемое значение: числа, bool, простые структуры
        out.write_string(last_victim); // строка: u32 длина + байты
    }

    // alife_on_load: блок, записанный on_save. НЕ вызывается, если блока этого аддона в сейве нет
    // (сейв сделан до установки аддона): тогда остаётся сброс из on_game_start. version - save_version()
    // плагина, который писал блок; блок с версией новее текущей класс пропускает с предупреждением,
    // если писавший плагин не объявил совместимость с нашей версией (save_min_compatible_version).
    void on_load(gwp::BinaryReader& in, uint32_t version) override
    {
        // Читаем в том же порядке, что писали. read_or вернёт 0, если данные кончились (in.ok() станет false).
        deaths = in.read_or<uint32_t>(0);
        if (version >= 2)                 // в версии 1 имени не было: last_victim остаётся пустым
            in.read_string(last_victim);
        // Проверять in.ok() здесь не обязательно: класс сам напишет предупреждение, если блок оказался
        // короче, чем ожидалось. Но если обрезанные данные нельзя использовать - проверьте и сбросьте.
        log().info("loaded: {} deaths, last victim '{}'", deaths, last_victim);
    }

    // --- таймеры ------------------------------------------------------------------------------------

    // Сюда приходят все таймеры плагина, name - имя из timer_start.
    void on_timer(std::string_view name) override
    {
        if (name == "hour")
            log().info("one more game hour passed (game time {} ms)", api()->game_time_ms());
        else if (name == "greeting")
            log().info("5 seconds on the level");
    }
};

// Точка входа. Второй аргумент (необязательный) - минимальная версия Plugin API движка; по умолчанию
// GWP_API_VERSION - версия заголовков, с которыми собран плагин:
// GWP_DEFINE_PLUGIN(MyPlugin, GWP_MAKE_VERSION(0, 1, 0))
GWP_DEFINE_PLUGIN(MyPlugin)
```

## Макрос GWP_DEFINE_PLUGIN

```cpp
GWP_DEFINE_PLUGIN(Type)           // api_min = GWP_API_VERSION: версия заголовков, с которыми собран плагин
GWP_DEFINE_PLUGIN(Type, api_min)  // своя минимальная версия API движка, например GWP_MAKE_VERSION(0, 1, 0)
```

Макрос раскрывается в экспортируемую точку входа `gwp_plugin_init` (через `GWP_PLUGIN_INIT`), которая:

1. создаёт объект `Type` оператором `new (std::nothrow)`; при нехватке памяти возвращает `GWP_ERROR`;
2. вызывает `plugin->init(api, self, out, api_min)` — см. "[Жизненный цикл объекта](#жизненный-цикл-объекта)";
3. если `init` вернул не `GWP_OK`, удаляет объект (`on_unload` при этом **не вызывается**) и возвращает этот код движку — плагин не загружается.

Требования: `Type` наследует `gwp::Plugin` и имеет конструктор по умолчанию; макрос пишется ровно один раз на библиотеку, в области видимости пространства имён (не внутри `namespace { }` и не внутри класса).

`api_min` в макросе — вторая проверка после манифеста. Движок сначала сравнивает свою версию с `[plugin] api_min` из `addon.ltx` (без него — с `[addon] api_min`) и не загружает библиотеку при несовпадении; затем `init` сравнивает `api->api_version` с `api_min` макроса и возвращает `GWP_ERROR_VERSION_MISMATCH`. Держите оба значения одинаковыми: передайте в макрос `GW_PLUGIN_API_MIN` — `gw_add_plugin` берёт его из `addon.ltx` (`GWP_DEFINE_PLUGIN(MyPlugin, GW_PLUGIN_API_MIN)`, см. "[Функция gw_add_plugin](../../build/#функция-gw_add_plugin)"). Если в `addon.ltx` нет `api_min`, это имя не определено.

По умолчанию `api_min` — `GWP_API_VERSION`: на движке старее плагин не загрузится, зато все функции его заголовка в таблице есть. Меньшее значение позволяет загрузиться на более старом движке той же версии (до 1.0 — с тем же `0.MINOR`); тогда каждую функцию новее `api_min` проверяйте через `GWP_API_HAS(api(), имя)` перед вызовом (см. "[Версии и совместимость](../versioning/#проверка-наличия-функции)"). Методы класса, опирающиеся на необязательные группы (`subscribe_batch`, таймеры, биндеры), проверяют их сами.

## Жизненный цикл объекта

| Шаг | Когда | Что происходит |
|---|---|---|
| 1. Конструктор | внутри `gwp_plugin_init`, до проверки версий и привязки к движку | `api()` и `self()` ещё `nullptr`, `log()` молча пропускает сообщения, `addon_id()` пуст. Вызывать движок в конструкторе и в инициализаторах полей нельзя — всё, что требует движка, делайте в `on_init`. Конструкторы статических объектов библиотеки выполняются ещё раньше, при её загрузке — в том числе у плагина, который потом получит отказ по версии |
| 2. `init` | сразу после конструктора | проверяет `api != nullptr`, `out != nullptr` и `GWP_API_FITS(api, api_min)` — мажор таблицы (до 1.0 — пара `0.MINOR`) и `api->api_version >= api_min`. Иначе пишет причину в лог (`gwp::log_version_refusal`: `Plugin API mismatch, the plugin does not load: built with Plugin API ..., needs ... or newer of the same major ..., the engine has ...`) и возвращает `GWP_ERROR_VERSION_MISMATCH`, других функций движка не вызывая; запоминает `api`, `self`, `addon_id`, привязывает логгер; заполняет `out` (`abi_major`, `size`, `api_min`, `api_built = GWP_API_VERSION`, `reserved = 0`, `on_unload`, `user = this`); подписывает сейв-хуки на `alife_on_start`, `alife_on_before_save`, `alife_on_load`; вызывает `on_init()` |
| 3. `on_init` | из `init`, при запуске игры до главного меню | подписки, объявление своих событий, чтение своих файлов. `GWP_OK` — плагин загружен. Исключение из `on_init` ловится: в лог пишется `init failed: <текст>`, возвращается `GWP_ERROR` |
| 4. Отказ | `init` вернул не `GWP_OK` | объект удаляется макросом, `on_unload` не вызывается; движок снимает всё, что плагин успел зарегистрировать в `on_init` (подписки, в том числе сейв-хуки, биндеры, переменные консоли, открытые конфиги и т.д.), и выгружает библиотеку |
| 5. Игра | до выхода, падения плагина или `plugin_reload` | движок вызывает обработчики подписок, сейв-хуки и событие таймеров — все на главном потоке. Объект живёт всё это время, поэтому лямбды могут захватывать `this` |
| 6. `on_unload` | выход из игры (после остановки Lua), начало кадра после падения плагина, `plugin_reload` | вызывается через `GwpPluginDesc::on_unload`; перед ним класс снимает все свои биндеры (`unbind_all`): прикреплённые объекты получают `on_destroy`, пока поля плагина живы; исключение ловится (`on_unload failed`) |
| 7. Деструктор | сразу после `on_unload`, внутри того же вызова | `delete` объекта. Таблица движка ещё действительна. После этого движок снимает все подписки плагина и выгружает библиотеку — отписываться в `on_unload` не нужно |

`GWP_DEFINE_PLUGIN` создаёт один экземпляр на библиотеку. К нему можно обращаться из свободных функций через указатель, сохранённый в `on_init`, но проще держать всю логику методами класса.

После падения плагина и по `plugin_reload` библиотека выгружается и загружается снова в том же процессе: после падения выгрузка — в начале следующего кадра, загрузка — при следующей загрузке игры (не больше двух автоматических перезапусков за запуск игры); по `plugin_reload` и то и другое — в начале следующего кадра. Шаги повторяются с первого, с новым объектом и заново инициализированными статическими данными. Плагин, перезагруженный `plugin_reload` посреди игры, не получает `alife_on_start` этой игры, поэтому `on_game_start` и `on_load` до следующей загрузки сейва не придут; движок предупреждает об этом в логе (см. "[Падение и перезапуск плагина](../../loading/#падение-и-перезапуск-плагина)").

## Методы класса

### Публичные

Вызываются макросом и кодом плагина. Колонка «Поток» — с какого потока можно вызывать (см. "[Правила интерфейса и потоки](../conventions/)").

| Метод | Поток | Описание |
|---|---|---|
| `Plugin()`, `virtual ~Plugin()` | главный | конструктор по умолчанию и виртуальный деструктор: наследник может иметь свой деструктор |
| `init(api, self, out, api_min = GWP_API_VERSION) noexcept` | главный | вызывается макросом `GWP_DEFINE_PLUGIN` из `gwp_plugin_init`; проверяет версии, заполняет `out` (в том числе `api_built = GWP_API_VERSION`, `reserved = 0`), подписывает сейв-хуки, вызывает `on_init`. Вручную вызывать не нужно |
| `api()` | любой | таблица функций движка `const GwpEngineApi*` — для вызовов, которых у класса нет |
| `self()` | любой | дескриптор плагина `const GwpPlugin*` — первый аргумент функций движка |
| `addon_id()` | любой | id аддона из `addon.ltx` (`const std::string&`), скопирован в `init` |
| `log()` | главный | `gwp::Logger&`, привязанный к плагину: `log().info("x = {}", x)`; см. "[Форматированный лог](../logger/)" |
| `object_name(id)` | главный | имя онлайн-объекта (`std::string_view`), пустое, если объекта нет; действительно, пока объект онлайн — копируйте, если нужно хранить |
| `has_imgui_tools()` | любой | есть ли в таблице движка ImGui-инструменты (`GWP_API_HAS(api, imgui_tool_register)`) |
| `imgui_tool_register(tool, options)` | главный | `GwpResult`. Регистрирует `gwp::ImGuiTool& tool` окном в меню «Аддоны» редактора F10 (`gwp::ImGuiToolOptions`: `id`, `title`, `menu`, `tooltip`, `flags`, `window_flags`, `order`, `size`, `pos`, `min_size`). Коды — коды `imgui_tool_register` движка; без группы в движке — `GWP_ERROR_NOT_SUPPORTED`. `tool` должен жить, пока инструмент зарегистрирован; при остановке плагина движок снимает его сам. Подробно — "[ImGui-инструменты](../imgui/)" |
| `imgui_tool_unregister(id)` | главный | `GwpResult`. Снимает свой инструмент (открытое окно получает `on_close`) |
| `imgui_tool_set_open(id, open, show_editor = false)` | главный | `GwpResult`. Открывает или закрывает окно любого инструмента; `show_editor` — заодно показать редактор |
| `imgui_tool_is_open(id)` | главный | `bool`: открыто ли окно |
| `has_user_data()`, `user_data_dir()`, `user_data_read` / `_write` / `_remove` / `_list` / `_update` | любой | файлы аддона в профиле игрока — "[Файлы в профиле игрока](../user_data/)" |

### Переопределяемые (protected virtual)

Все обработчики вызываются на главном потоке. Реализация по умолчанию ничего не делает (`on_init` возвращает `GWP_OK`, `save_version` — `1`, `save_min_compatible_version` — `save_version()`, `on_timer_event` вызывает `on_timer(name)`).

| Метод | Когда вызывается | Что делать |
|---|---|---|
| `GwpResult on_init()` | из `gwp_plugin_init`, при запуске игры до главного меню, до Lua | подписаться на события (`subscribe`, `subscribe_batch`), объявить свои события, подготовить данные. `GWP_OK` — остаться загруженным; другой код — движок выгрузит библиотеку |
| `void on_unload()` | перед выгрузкой DLL: при выходе из игры, после падения плагина, по `plugin_reload` | освободить то, что взял `on_init`: файлы, свои потоки. Подписки снимать не нужно. После падения плагина состояние может быть сломано: блокировка, взятая в момент падения, так и осталась занятой (при падении деструкторы не выполняются). Поэтому здесь не ждать блокировок без предела: `try_lock`, ожидание потока с таймаутом |
| `void on_game_start(std::string_view reason)` | событие `alife_on_start`; `reason` — `"new_game"`, `"load"` или `"level_change"` | сбросить состояние прошлой игры. При загрузке следом придёт `on_load`; при новой игре — нет, и сброс останется |
| `void on_save(gwp::BinaryWriter& out)` | событие `alife_on_before_save` | записать данные плагина в `out`; они попадут в сейв с версией `save_version()`. Пустой `out` — блока в сейве не будет |
| `void on_load(gwp::BinaryReader& in, uint32_t version)` | событие `alife_on_load`, только если в сейве есть блок этого аддона и его можно читать | прочитать данные в порядке `on_save`; `version` — версия плагина, писавшего блок: не выше `save_version()` или выше, если писавший объявил совместимость с этой версией (`save_min_compatible_version`) |
| `uint32_t save_version() const` | из сейв-хуков | вернуть номер раскладки `on_save` (от 1 до 32767); увеличивать при каждом изменении раскладки |
| `uint32_t save_min_compatible_version() const` | из `alife_on_before_save` | самая старая `save_version()`, которая сможет прочитать блоки этой версии: раскладка только добавила блоки с тегами (`BinaryWriter::chunk`) или дописала поля в конец, которые старый читатель пропустит. Не больше `save_version()` |
| `void on_timer(std::string_view name)` | истёк таймер, поставленный `timer_start` (из `on_timer_event` по умолчанию) | `name` — имя таймера из `timer_start` |
| `void on_timer_event(std::string_view name, const gwp::EventView& e)` | истёк таймер, поставленный `timer_start` | то же с событием таймера: `e.string(0)` — имя, `e.string(1)` — ключ `"<id аддона>/<имя>"`, с индекса 2 — аргументы, переданные в `timer_start`. По умолчанию вызывает `on_timer(name)`; переопределяйте, когда нужны аргументы |

### Защищённые (для кода наследника)

| Метод | Возвращает | Описание |
|---|---|---|
| `subscribe(name, fn)` | `bool` | подписывает `fn(const gwp::EventView&)` на событие `name`; `false` — движок отказал (пустое или слишком длинное имя, вызов не с главного потока) |
| `subscribe_batch(name, throttle_ms, max_batch, fn)` | `bool` | подписка в режиме пачек: `fn(std::span<const GwpEvent>)` получает все события с прошлой доставки, не чаще раза в `throttle_ms` мс (0 — каждый кадр), между доставками хранится до `max_batch` записей (0 — 4096); `false` — в движке нет `event_subscribe_ex` или он отказал |
| `subscribe_ex(name, options, fn)` | `GwpSubscriptionId` | подписка `fn(const gwp::EventView&)` с опциями `Plugin::SubscribeOptions` (`throttle_ms`, `object`, `priority`); id — для `unsubscribe`. `GWP_INVALID_SUBSCRIPTION_ID` — отказ (причина в логе) или опции требуют `event_subscribe_ex`, а её в движке нет |
| `subscribe_throttled(name, throttle_ms, fn)` | `GwpSubscriptionId` | не чаще раза в `throttle_ms` мс игрового времени |
| `subscribe_object(name, object, fn, throttle_ms = 0)` | `GwpSubscriptionId` | только отправки, где первый аргумент — онлайн-объект `object`; кончается сама, когда объект уходит в офлайн |
| `subscribe_batch_ex(name, throttle_ms, max_batch, fn, priority = 0)` | `GwpSubscriptionId` | `subscribe_batch` с id для `unsubscribe` и приоритетом |
| `unsubscribe(id)` | `bool` | снимает подписку `subscribe_ex` / `subscribe_throttled` / `subscribe_object` / `subscribe_batch_ex`; можно из её же обработчика. `false` — нет такой живой подписки |
| `timer_start(name, delay_seconds, period_seconds = 0.0, flags = 0, args = {})` | `bool` | ставит или заменяет таймер `name` аддона; по истечении вызывается `on_timer_event(name, e)` (по умолчанию — `on_timer(name)`). `period_seconds > 0` — повторять; `flags` — `GWP_TIMER_REAL_TIME`, `GWP_TIMER_PERSISTENT`. `args` (`std::span<const GwpValue>`) — до 16 значений: движок копирует их и возвращает в событии таймера с индекса 2, у постоянного таймера хранит в сейве; `GWP_T_LUA_REF` не принимается. `false` — нет игры, идёт загрузка сейва, неверный аргумент, движок без таймеров |
| `timer_start_if_missing(name, delay_seconds, period_seconds = 0.0, flags = 0, args = {})` | `bool` | как `timer_start`, но существующий таймер (например, постоянный, вернувшийся из сейва вместе со своими аргументами) не трогает. `true` — таймер после вызова есть |
| `timer_stop(name)` | `bool` | удаляет таймер; `false` — такого нет |
| `timer_remaining(name)` | `double` | секунд до срабатывания в основе времени таймера; отрицательное число — таймера нет |
| `has_timers()` | `bool` | есть ли в таблице движка группа таймеров (`GWP_API_HAS(api, timer_remaining)`) |
| `bind(class_id, section_mask, binder)` | `GwpBinderId` | прикрепляет `gwp::Binder& binder` ко всем объектам класса `class_id` (`"AI_STL_S"`, `nullptr` — любой) и секции по маске `section_mask` (`"wpn_*"`, `nullptr` — любая); хотя бы одно условие обязательно. Объекты, уже онлайн, получают `on_spawn` сразу. `GWP_INVALID_BINDER_ID` — движок без биндеров или отказал (причина в логе) |
| `unbind(id)` | `bool` | снимает биндер: `on_save` (у биндера с `saves_state()`) и `on_destroy` для каждого прикреплённого объекта, затем биндер забыт; `false` — нет такого биндера у плагина или движок отказал (вызов не с главного потока или из `on_save` во время записи сейва), тогда биндер остаётся как был |
| `bound_count(id)` | `uint32_t` | к скольким онлайн-объектам биндер прикреплён сейчас; `0` — неизвестный биндер или движок без биндеров |
| `has_binders()` | `bool` | есть ли в таблице движка группа биндеров (`GWP_API_HAS(api, binder_object_count)`) |

Типы обработчиков объявлены в `gwp.hpp` как алиасы:

```cpp
namespace gwp
{
using EventFn = std::function<void(const EventView&)>;           // обработчик subscribe
using BatchFn = std::function<void(std::span<const GwpEvent>)>;  // обработчик subscribe_batch
}
```

Подписки `subscribe` и `subscribe_batch` живут до выгрузки плагина. Если обработчик нужен на время или на один раз, подписывайтесь методами `subscribe_ex` / `subscribe_throttled` / `subscribe_object` / `subscribe_batch_ex` и снимайте подписку `unsubscribe(id)`, см. "[Подписки с id и отписка](#подписки-с-id-и-отписка)".

### Помощники для значений: gwp::ValueView, gwp::EventView, gwp::Value

Аргументы событий и экспортов читают `gwp::EventView` (аргументы события по индексу и его результат) и `gwp::ValueView` (одно значение: число, строка, объект, массив); `gwp::Value` собирает значения для `event_emit` и `timer_start`. Классы компилируются внутрь плагина. Геттер возвращает запасное значение, если аргумента нет или у него другой тип. Все методы — в "[C++-помощниках: gwp::EventView и gwp::Value](../events/#c-помощники-gwpeventview-и-gwpvalue)".

### Зоны Tracy: gwp::Zone

`gwp::Zone` и макрос `GWP_ZONE(api, self, var, name)` размечают код плагина зонами профилировщика Tracy (RAII: зона закрывается в деструкторе). Без Tracy в движке они ничего не делают. Члены класса — в "[Консоль и профиль: зоны в Tracy](../console/#зоны-в-tracy)".

```cpp
bool MyPlugin::heavy_step(GwpObjectId npc)
{
    GWP_ZONE(api(), self(), zone, "my_addon/heavy_step"); // место регистрируется при первом проходе, зона - до конца функции
    zone.text_number(npc);                                // id НПС виден рядом с зоной в Tracy
    // ... работа плагина ...
    return true;
}
```

## События: subscribe и subscribe_batch

```cpp
template <typename F> bool subscribe(const char* name, F&& fn);
template <typename F> bool subscribe_batch(const char* name, uint32_t throttle_ms, uint32_t max_batch, F&& fn);
```

Как это работает:

- Обработчик (лямбда, функтор, `std::bind`) класс хранит в объекте плагина до выгрузки; движку передаётся статическая функция-трамплин. Захватывать `this` безопасно: объект плагина живёт до `on_unload`, а движок снимает подписки сразу после него.
- Подписаться можно в `on_init`, до запуска Lua: шина запоминает имя. Можно и позже — из любого обработчика.
- Повторный `subscribe` на то же имя — отдельная подписка: обработчик вызывается столько раз, сколько подписок.
- Аргументы и результат читайте через `gwp::EventView` (`e.object(0)`, `e.string(1)`, `e.result_bool()`, `e.set_result(false)`), см. "[C++-помощники: gwp::EventView и gwp::Value](../events/#c-помощники-gwpeventview-и-gwpvalue)". `EventView` и все `string_view` из него действительны только во время вызова.

`subscribe_batch` — подписка через `event_subscribe_ex` с флагом `GWP_SUBSCRIBE_BATCH`. Обработчик получает `std::span<const GwpEvent>` — окно на массив записей движка, без копирования: по нему можно идти `for (const GwpEvent& raw : events)`, каждая запись оборачивается в `gwp::EventView(&raw)`. Записи — **копии** аргументов на момент отправки: указатели и строки действительны только до выхода из обработчика, а объект по id мог уже уйти в офлайн (проверяйте `api()->object_exists`). У записей пачки нет результата. Доставка, троттлинг и переполнение — в "[Подписке с опциями](../events/#подписка-с-опциями-троттлинг-и-пачки-event_subscribe_ex)".

На движке без `event_subscribe_ex` метод возвращает `false`, ничего не подписав; запасной вариант (обычный `subscribe` на то же событие) плагин выбирает сам.

Если размер записи `GwpEvent` у движка отличается от `sizeof(GwpEvent)` в заголовке плагина (шаг `stride`, см. "[Версии и совместимость](../versioning/#структуры-массивы-и-зарезервированные-поля)"), трамплин сам копирует записи в массив своего размера; поля, которых у движка нет, остаются нулевыми. То же делает трамплин `gwp::Binder::on_update` для `GwpBinderUpdate`. Плагину со `std::span` ничего делать не нужно.

```cpp
GwpResult on_init() override
{
    // Обычная подписка: обработчик вызывается на каждую рассылку события, синхронно.
    subscribe("actor_on_spawn", [this](const gwp::EventView& e) {
        float pos[3] = {};
        api()->object_position(e.object(0), pos); // сырой вызов движка: у класса нет обёртки над objects
        log().info("actor at ({:.1f}, {:.1f}, {:.1f})", pos[0], pos[1], pos[2]);
    });

    // Метод класса вместо лямбды: любой вызываемый объект с сигнатурой void(const gwp::EventView&).
    subscribe("npc_on_death_callback", [this](const gwp::EventView& e) { on_npc_death(e); });

    // Пачка раз в 5 секунд, до 2000 записей; на старом движке - обычная подписка.
    if (!subscribe_batch("npc_on_update", 5000, 2000, [this](std::span<const GwpEvent> events) {
            for (const GwpEvent& raw : events)
                on_npc_update(gwp::EventView(&raw)); // одна и та же логика для записи пачки и события
        }))
    {
        subscribe("npc_on_update", [this](const gwp::EventView& e) { on_npc_update(e); });
    }
    return GWP_OK;
}

void on_npc_death(const gwp::EventView& e) { /* ... */ }
void on_npc_update(const gwp::EventView& e) { /* ... */ }
```

### Подписки с id и отписка

```cpp
struct SubscribeOptions // gwp::Plugin::SubscribeOptions
{
    uint32_t throttle_ms = 0;                   // не чаще раза в интервал (игровое время, мс); 0 - каждая отправка
    GwpObjectId object = GWP_INVALID_OBJECT_ID; // только отправки про этот онлайн-объект (первый аргумент события)
    int32_t priority = 0;                       // больше - раньше среди плагинов
};
template <typename F> GwpSubscriptionId subscribe_ex(const char* name, const SubscribeOptions& options, F&& fn);
template <typename F> GwpSubscriptionId subscribe_throttled(const char* name, uint32_t throttle_ms, F&& fn);
template <typename F> GwpSubscriptionId subscribe_object(const char* name, GwpObjectId object, F&& fn,
                                                         uint32_t throttle_ms = 0);
template <typename F> GwpSubscriptionId subscribe_batch_ex(const char* name, uint32_t throttle_ms, uint32_t max_batch,
                                                           F&& fn, int32_t priority = 0);
bool unsubscribe(GwpSubscriptionId id);
```

- Методы возвращают id подписки; `GWP_INVALID_SUBSCRIPTION_ID` — подписки нет. `subscribe_ex` со всеми опциями по умолчанию делает обычный `event_subscribe` и работает на любом движке, остальное требует `event_subscribe_ex`.
- `unsubscribe(id)` безопасен внутри обработчика этой же подписки.
- `subscribe_object` кончается сама, когда объект уходит в офлайн. Фильтр сравнивает **первый аргумент** события: у `actor_on_update` это биндер (`LUA_REF`), и такая подписка не получит вызовов — берите события с `OBJECT` первым аргументом (`npc_on_update`, `actor_on_before_hit_ex`).
- `priority` на движке без шага `task_async` считается нулём: проверьте `GWP_API_HAS(api(), task_async)`.

Подробно, с примером — "[События: gwp::Plugin: подписки с id и отписка](../events/#gwpplugin-подписки-с-id-и-отписка)" и "[Приоритет подписчиков](../events/#приоритет-подписчиков-priority)". Свои события класс не оборачивает: объявляйте их `api()->event_declare(self(), ...)` и отправляйте `api()->event_emit(self(), ...)` с аргументами от `gwp::Value` — "[События](../events/#свои-события-объявление-и-отправка)".

## Данные в сейве: on_game_start, on_save, on_load

Класс в `init` подписывается на три события движка и превращает их в вызовы обработчиков. Порядок при загрузке сейва, новой игре и смене уровня — в "[Списке событий](../events_list/#последовательность-событий)"; здесь только то, что делает класс.

| Событие движка | Что делает класс |
|---|---|
| `alife_on_start(reason)` | вызывает `on_game_start(reason)`. Данных сейва ещё нет: сбросьте состояние |
| *(движок читает блоки аддонов из сейва)* | |
| `alife_on_load` | `save_read`. Нет блока этого аддона (`GWP_ERROR_NOT_FOUND`) → выходит молча, `on_load` **не вызывается**. Блоку нужна версия плагина новее `save_version()` (версия блока больше, и писавший не объявил совместимость с этой версией) → в лог `~ save block version N needs version M of the plugin, this is K: ignored`, `on_load` не вызывается. Иначе создаёт `gwp::BinaryReader` на байтах блока и вызывает `on_load(in, version)`. После возврата, если `in.ok() == false` → в лог `~ save block version N (K bytes) is truncated or has another layout` |
| `alife_on_before_save` | создаёт пустой `gwp::BinaryWriter`, вызывает `on_save(out)`, затем `save_write(self, data_version, out.data(), out.size())`. `data_version` — `save_version()` как есть, а если `save_min_compatible_version()` меньше `save_version()` — `0x80000000 | min_compatible << 16 | version` (бит 31 — признак упаковки, обе версии 1..32767; подробно — "[Блоки с тегами и совместимость версий](../save/#блоки-с-тегами-и-совместимость-версий)"). Версия вне 1..32767 или совместимая выше текущей → в лог `! save_version N / save_min_compatible_version M: the version must be 1..32767 and not below the compatible one; the block is written for this version only`, блок пишется без объявления совместимости. Пустой `out` = `size 0` = блок аддона удаляется из сейва |

Что из этого следует:

- **Сброс — в `on_game_start`, всегда.** При новой игре и при сейве без блока этого аддона `on_load` не придёт, и останется состояние после `on_game_start`.
- **Версия.** `save_version()` — номер раскладки `on_save`, от 1 до 32767. Добавили поле — увеличьте версию и читайте его в `on_load` только при `version >= N`. Блок от более новой версии плагина класс по умолчанию не читает (предупреждение в логе).
- **Совместимость назад.** Если новая версия только добавила блоки с тегами (`BinaryWriter::chunk`) или дописала поля в конец, которые старый читатель пропустит, верните из `save_min_compatible_version()` самую старую версию, которая прочитает блок. Тогда плагин той версии (собранный с `gwp.hpp`, где этот метод уже есть) получит блок в `on_load` с `version` **больше** своей `save_version()` и прочитает то, что знает. Пример ниже.
- **Один блок на аддон.** Подсистемы удобно разделять блоками с тегами.
- **Обрезанный блок.** `BinaryReader` не читает за конец: неудачное чтение возвращает значение по умолчанию и переводит `ok()` в `false`. Класс пишет предупреждение после `on_load`; если обрезанные данные использовать нельзя, проверьте `in.ok()` в конце `on_load` и сбросьте состояние.
- **Пустой блок.** Без переопределённого `on_save` (или с пустым `out`) блок не пишется, а старый блок аддона удаляется.
- **Исключения** из `on_save` / `on_load` ловит трамплин подписки; при исключении в `on_save` `save_write` не вызывается, и в сейв уйдёт прошлый блок аддона.

Методы `gwp::BinaryWriter` / `gwp::BinaryReader` и пример с переносом старой версии — в "[Данных в сейве](../save/)".

Пример: настройки плагина в сейве. Версия 1 писала блок `CONF`, версия 2 добавила блок `STAT` и объявила, что её сейвы читает и версия 1.

```cpp
class StatsPlugin : public gwp::Plugin
{
    // Теги - "имена полей" в сейве: четыре символа, упакованные в uint32_t (gwp::make_tag - constexpr).
    static constexpr uint32_t kTagConfig = gwp::make_tag("CONF"); // с версии 1
    static constexpr uint32_t kTagStats = gwp::make_tag("STAT");  // с версии 2

    float difficulty = 1.0f; // версия 1
    uint32_t kills = 0;      // версия 2

    void on_game_start(std::string_view) override
    {
        difficulty = 1.0f;
        kills = 0;
    }

    // Раскладка поменялась (новый блок) - версия выросла до 2.
    uint32_t save_version() const override { return 2; }

    // Но версия 2 только ДОБАВИЛА блок: версия 1 прочитает свой CONF и пропустит незнакомый STAT.
    // Объявляем это, иначе (по умолчанию тут было бы 2) плагин версии 1 выбросил бы весь блок -
    // и игрок, откативший аддон, потерял бы и настройки тоже.
    uint32_t save_min_compatible_version() const override { return 1; }

    void on_save(gwp::BinaryWriter& out) override
    {
        // chunk(тег, fn) пишет тег и длину сам; fn пишет только тело блока.
        out.chunk(kTagConfig, [&](gwp::BinaryWriter& w) { w.write(difficulty); });
        out.chunk(kTagStats, [&](gwp::BinaryWriter& w) { w.write(kills); });
    }

    // version может быть больше save_version(), если блок от более новой совместимой версии:
    // поэтому разбираем блоки по тегам, а не по номеру версии.
    void on_load(gwp::BinaryReader& in, uint32_t) override
    {
        uint32_t tag = 0;
        gwp::BinaryReader body; // next_chunk направляет его на тело очередного блока
        while (in.next_chunk(tag, body))
        {
            if (tag == kTagConfig)
                difficulty = body.read_or<float>(1.0f);
            else if (tag == kTagStats)
                kills = body.read_or<uint32_t>(0);
            // незнакомый тег (блок более новой версии) пропущен: next_chunk уже перешёл за него
        }
    }
};
```

## Таймеры через класс

В сыром API `timer_start` требует имя события, которое движок отправит по истечении, и плагин подписывается на него сам. Класс делает это за плагин:

- одно событие на все таймеры плагина: `"<id аддона>_on_timer"` (например, `gw_sample_timers_on_timer`). Подписка на него ставится при первом `timer_start` / `timer_start_if_missing` и живёт до выгрузки. В событии движок передаёт имя таймера, его ключ и аргументы; класс вызывает `on_timer_event(name, e)`, а тот по умолчанию — `on_timer(name)`;
- `timer_start(name, delay, period, flags, args)` — те же аргументы, что у функции движка, без `self` и имени события. `args` — `std::span<const GwpValue>`, до 16 значений (по умолчанию пусто); `true` — таймер поставлен;
- `timer_start_if_missing` — «поставить, если нет»: постоянный таймер (`GWP_TIMER_PERSISTENT`), вернувшийся из сейва, сохранил остаток и аргументы, и перезапускать его не нужно. Метод проверяет `timer_remaining` и ставит таймер только при его отсутствии; `true` — таймер после вызова есть.

Аргументы движок копирует при `timer_start` (строки, байты и массивы тоже), а у постоянного таймера хранит в сейве; объекты хранятся как их id. `GWP_T_LUA_REF` не принимается — `timer_start` вернёт `false`. Чтобы получить аргументы, переопределите `on_timer_event`:

```cpp
// В обработчике actor_on_spawn: через 60 игровых секунд выдать награду за задание.
// Значения копируются движком сразу (строки тоже), поэтому массив args и строки могут быть локальными.
const GwpValue args[] = { gwp::Value::string("quest_bandits"), gwp::Value::number(500.0) };
timer_start("reward", 60.0, 0.0, GWP_TIMER_PERSISTENT, args); // массив превращается в std::span сам

// Событие таймера: 0 - имя, 1 - ключ "<id аддона>/<имя>", с индекса 2 - аргументы из timer_start.
// PERSISTENT-таймер возвращается из сейва вместе с аргументами, так что их не нужно хранить отдельно.
void on_timer_event(std::string_view name, const gwp::EventView& e) override
{
    if (name == "reward")
    {
        const std::string_view quest = e.string(2); // действительна только во время вызова
        const double money = e.number(3);
        log().info("reward for {}: {}", quest, money);
        return;
    }
    on_timer(name); // остальные таймеры - в обычный on_timer, как делает реализация по умолчанию
}
```

Ограничения те же, что у сырого API: ставить таймеры можно только внутри игры (не в `on_init`, не в `on_game_start`, не во время загрузки сейва) — удобнее всего в обработчике `actor_on_spawn`. На движке без группы таймеров (`has_timers() == false`) методы возвращают `false`. Основы времени, сейв и порядок срабатывания — в "[Таймерах](../timers/)".

Событие `"<id аддона>_on_timer"` — обычное событие шины: на него можно подписаться и из Lua (`RegisterScriptCallback("my_addon_on_timer", handler)`) — придут имя таймера и ключ `"<id аддона>/<имя>"`.

## Биндеры через класс

В сыром API биндер — таблица колбэков `GwpBinderVTable` с указателем `user`. Класс заменяет её объектом `gwp::Binder` с методами `on_reinit` / `on_spawn` / `on_destroy` / `on_update` и (для состояния объекта в сейве) `saves_state` / `on_save` / `on_load`. Сам класс, подбор объектов, порядок колбэков, пачки и пример — на странице "[Биндеры объектов](../binders/#через-gwpplugin)"; методы `bind` / `unbind` / `bound_count` / `has_binders` — в таблице выше.

- Объект `gwp::Binder` должен жить, пока биндер привязан: до `unbind` или до выгрузки плагина. Естественное место — поле класса плагина.
- Перед `on_unload` класс снимает все свои биндеры (`unbind_all`): прикреплённые объекты получают `on_destroy`, пока поля плагина ещё живы. Без этого движок снял бы биндеры молча уже после `on_unload`.
- Исключение из метода биндера ловит трамплин класса: в лог уходит `! [plugin:<id>] binder on_spawn failed: <текст>` (или `on_reinit` / `on_destroy` / `on_update` / `on_save` / `on_load`), биндеры остаются. Без класса падение в колбэке останавливает весь плагин (см. "[Падение и перезапуск плагина](../../loading/#падение-и-перезапуск-плагина)").

## Исключения в обработчиках

Все вызовы из движка в класс проходят через статические функции-трамплины, которые ловят исключения C++:

| Откуда вылетело | Что в логе | Что дальше |
|---|---|---|
| `on_init` | `! [plugin:<id>] init failed: <текст>` | `init` возвращает `GWP_ERROR`, плагин не загружается |
| обработчик `subscribe` (в том числе `on_game_start`, `on_save`, `on_load`, `on_timer_event`, `on_timer`) | `! [plugin:<id>] handler of <событие> failed: <текст>` | рассылка продолжается, подписки остаются |
| обработчик `subscribe_batch` | `! [plugin:<id>] batch handler of <событие> failed: <текст>` | то же |
| метод `gwp::Binder` (`on_reinit`, `on_spawn`, `on_destroy`, `on_update`, `on_save`, `on_load`) | `! [plugin:<id>] binder <метод> failed: <текст>` | биндер остаётся, следующие вызовы приходят; при исключении в `on_save` движок получает размер 0, и прежнее сохранённое состояние объекта удаляется |
| `on_unload` | `! [plugin:<id>] on_unload failed: <текст>` | объект всё равно удаляется |

Для исключений, не наследующих `std::exception`, вместо текста пишется `unknown exception`. Движок этих исключений не видит, поэтому его защита (остановка **всего** плагина после падения, см. "[Падение и перезапуск плагина](../../loading/#падение-и-перезапуск-плагина)") не срабатывает: плагин работает дальше, подписки остаются, следующее событие снова придёт в обработчик. Аппаратные исключения (обращение по неверному адресу, деление на ноль) — не исключения C++: их трамплин не ловит, и с ними движок поступает как описано там.

Логика при этом может остаться в неверном состоянии — как и при любом прерванном обработчике. Исключения, которые плагин умеет обрабатывать, ловите сами внутри обработчика.

## Сырой API: api() и self()

Класс оборачивает только протокол, события, сейв и таймеры. Всё остальное — лог движка, сведения об аддоне, игровые объекты, шина данных, свои события, отписка от подписок, сделанных сырым `event_subscribe` — вызывается напрямую:

```cpp
// api() - таблица GwpEngineApi, self() - дескриптор плагина: те же указатели, что получил gwp_plugin_init.
const char* dir = api()->addon_dir(self());                     // папка аддона (core.md)
const GwpObjectId actor = api()->actor_id();                     // объекты (objects.md)
const bool alive = api()->object_is_alive(actor) != 0;

GwpValue value = gwp::Value::integer(deaths);                    // шина данных (data.md)
api()->data_set(self(), (addon_id() + "/deaths").c_str(), &value, GWP_DATA_PERSISTENT);

// Функции, добавленные после api_min, проверяйте перед вызовом (versioning.md).
if (GWP_API_HAS(api(), event_subscribe_ex))
    /* ... */;
```

`api()`, `self()` и `addon_id()` можно читать с любого потока; вызывать через них функции движка — только по правилам страницы "[Правила интерфейса и потоки](../conventions/)" (почти все — с главного).

Хелперы над сырым API, общие для плагинов проекта (например, типизированная запись в шину данных `gw::shared::data::set_number(api(), self(), "deaths", deaths)`), лежат в `GlobalWar/addons/shared/gw_shared` — см. "[Сборка: общий код плагинов](../../build/#общий-код-плагинов)".

## Отличия от сырого C-интерфейса

| | Сырой C-интерфейс (`gwp_api.h`) | `gwp::Plugin` (`gwp.hpp`) |
|---|---|---|
| язык | C и C++ | только C++20 (`std::format`, `std::span`) |
| точка входа | `GWP_PLUGIN_INIT { ... }` вручную: проверки, `GwpPluginDesc`, `try`/`catch` | `GWP_DEFINE_PLUGIN(Type)` |
| состояние | глобальная структура, указатель через `user` | поля класса, лямбды с `this` |
| обработчики событий | функции `void GWP_CALL f(void* user, const GwpEvent*)` | лямбды и методы с `gwp::EventView` |
| исключения | должен ловить плагин: исключение, вылетевшее в движок, засчитывается как падение — плагин останавливается целиком (в лог `! [plugins] C++ exception out of a plugin function (<что>): <текст>` и стек) | ловит трамплин, подписки остаются |
| отписка | `event_unsubscribe` по id | `unsubscribe(id)` для подписок `subscribe_ex` / `subscribe_throttled` / `subscribe_object` / `subscribe_batch_ex`; `subscribe` и `subscribe_batch` живут до выгрузки |
| блок сейва | подписки на три события, `save_read` / `save_write`, проверка версии вручную | `on_game_start` / `on_save` / `on_load` / `save_version` / `save_min_compatible_version` |
| таймеры | своё событие, своя подписка, `timer_remaining` для «не трогать существующий» | `timer_start` без события, `on_timer` / `on_timer_event`, `timer_start_if_missing` |
| лог | `api->log` или свой `gwp::Logger` | `log()` |
| совместимость с движком | одинаковая: класс компилируется внутрь плагина, движок видит те же вызовы | |

Оба пути дают одну и ту же библиотеку с одной экспортируемой функцией. Смешивать их внутри одного плагина не нужно — но сырые вызовы из класса через `api()` и `self()` в порядке вещей.
