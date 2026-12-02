---
title: "Как сделать: рецепты плагинов"
description: "Короткие рецепты для плагина, когда минимальный уже собран (см. \"Как сделать: аддон с плагином\"). Фрагменты — методы и поля класса MyScan : public gwp::Plugin аддона myscan из…"
sidebar:
  label: "Рецепты плагинов"
  order: 92
importedUpdated: 2026-11-18
---

Короткие рецепты для плагина, когда минимальный уже собран (см. "[Как сделать: аддон с плагином](../plugins/)"). Фрагменты — методы и поля класса `MyScan : public gwp::Plugin` аддона `my_scan` из того рецепта. Всё выполняется на главном потоке игры, если не сказано иное.

## Как отреагировать на событие движка или изменить его исход?

Подпишитесь в `on_init` методом `subscribe("<имя события>", лямбда)`: имена, аргументы и момент прихода — в "[Списке событий](../../../plugins/api/events_list/)". Аргументы читаются через `gwp::EventView` по индексу, у событий **с результатом** новое значение пишут `e.set_result(...)` / `e.set_result_number(...)`.

```cpp
GwpResult on_init() override
{
    // actor_on_item_take(item): предмет попал в инвентарь актора
    subscribe("actor_on_item_take", [this](const gwp::EventView& e) {
        const GwpObjectId item = e.object(0); // аргумент 0: OBJECT
        // строка живёт, пока объект онлайн: нужна дольше - копируйте
        const char* section = api()->object_section(item);
        log().debug("taken: {}", section ? section : "?");
    });
    // npc_on_before_hit: результат - сила хита. Хиты актора
    // по сталкерам в 1.5 раза сильнее; false отменил бы хит.
    subscribe("npc_on_before_hit", [this](const gwp::EventView& e) {
        // аргумент 3 - кто нанёс хит (OBJECT или NIL)
        if (e.object(3) != api()->actor_id())
            return;
        // результат общий: bool - другой подписчик уже отменил
        // хит (false) или вернул исходную силу (true)
        if (e.result().type() == GWP_T_BOOL)
            return;
        const double power = e.result_number(e.number(1));
        e.set_result_number(power * 1.5); // число - новая сила
    });
    return GWP_OK;
}
```

- Чужой тип или лишний индекс не роняют плагин: геттер вернёт значение по умолчанию (`GWP_INVALID_OBJECT_ID`, `0`, пустую строку). Числа из Lua всегда приходят как `NUMBER`, целые читайте `e.integer(i)`.
- Результат общий для всех подписчиков, побеждает последний записавший (сначала Lua, потом плагины). Подписка пачкой результата не видит.
- Частое событие (`npc_on_update`) берите пачкой: `subscribe_batch(имя, throttle_ms, max_batch, fn)` — один вызов вместо сотни.

Подробнее: [События](../../../plugins/api/events/), [Результат события](../../../plugins/api/events/#результат-события), образец `GlobalWar\addons\examples\gw_sample_events`

## Как хранить данные плагина в сейве?

Переопределите `on_game_start` (сброс), `on_save` и `on_load`: всё, что записано в `on_save`, уходит в сейв блоком вашего аддона. Номер раскладки данных — `save_version()`.

```cpp
uint32_t m_kills = 0; // состояние текущей игры

// Начало сессии: новая игра, загрузка, смена уровня. При загрузке
// следом придёт on_load, при новой игре - нет: сброс остаётся.
void on_game_start(std::string_view) override { m_kills = 0; }

// Номер раскладки: поменяли состав данных - поднимите
uint32_t save_version() const override { return 1; }

// Что записано здесь, уходит в сейв блоком аддона
void on_save(gwp::BinaryWriter& out) override { out.write(m_kills); }

// Тот же порядок, что в on_save. Не вызывается для сейва без блока
// аддона (сделан до его установки) - тогда остаётся сброс
void on_load(gwp::BinaryReader& in, uint32_t version) override
{
    m_kills = in.read_or<uint32_t>(0); // 0, если данных не хватило
    log().debug("loaded block v{}: {} kills", version, m_kills);
}
```

- Новая раскладка — поднимите `save_version` и читайте старую по `version` (строки — `write_string` / `read_string`, совместимость в обе стороны — блоки с тегами `chunk`). Один блок на аддон; аддон отключили — движок хранит блок и переносит в новые сейвы этой игры: включённый снова плагин получит данные.
- Состояние отдельного объекта удобнее хранить в биндере (`gwp::Binder` с `saves_state()`), а значение, которое читает Lua, — в шине данных с флагом `GWP_DATA_PERSISTENT`.

Подробнее: [Данные в сейве](../../../plugins/api/save/), [Биндеры объектов](../../../plugins/api/binders/), образец `gw_sample_save`

## Как сделать таймер?

`timer_start(имя, задержка, период, флаги)`; истёкший таймер приходит в `on_timer(имя)`. Ставьте таймеры, когда игра уже идёт, — в `actor_on_spawn` или позже: раньше `timer_start` вернёт `false`.

```cpp
GwpResult on_init() override
{
    // actor_on_spawn: новая игра, загрузка сейва, смена уровня
    subscribe("actor_on_spawn", [this](const gwp::EventView&) {
        // Игровое время: каждый игровой час (3600 игровых секунд).
        // PERSISTENT: таймер в сейве; после загрузки он уже есть,
        // и _if_missing не сбросит ему остаток.
        timer_start_if_missing("hour", 3600.0, 3600.0,
                               GWP_TIMER_PERSISTENT);
    });
    return GWP_OK;
}

// Все таймеры аддона приходят сюда, имя говорит, какой истёк
void on_timer(std::string_view name) override
{
    if (name == "hour")
        log().info("game hour, time {} ms", api()->game_time_ms());
}
```

- Время уровня (реальные секунды без паузы) — флаг `GWP_TIMER_REAL_TIME`; разовый таймер — период `0`. Имена таймеров у каждого аддона свои. `timer_start` с тем же именем заменяет таймер, `timer_stop(имя)` останавливает.
- Обычный таймер пропадает при загрузке, новой игре и смене уровня, `GWP_TIMER_PERSISTENT` переживает загрузку и смену уровня. Данные для обработчика передавайте аргументами `timer_start` (до 16) и читайте в `on_timer_event` с индекса 2.

Подробнее: [Таймеры](../../../plugins/api/timers/), образец `gw_sample_timers`

## Как прочитать свой конфиг ltx?

Положите файл в `gamedata\configs\plugins\<имя плагина>\` своего аддона и откройте относительным путём: `ini_open(self, "plugins\\<имя плагина>\\<файл>.ltx")`. Каждое чтение принимает значение по умолчанию: нет файла, секции или строки — работает значение из кода.

```ini
; my_scan\gamedata\configs\plugins\my_scan\settings.ltx
[settings]
radius  = 30    ; радиус поиска, м
verbose = true  ; подробный лог: true / false
```

```cpp
double m_radius = 30.0; // значения по умолчанию - в коде
bool m_verbose = false;

// Звать по addons_content_applied (подписка в on_init) и в on_game_start.
// В on_init плагина, загруженного на старте, файла ещё нет: контент
// аддонов монтируется позже. Правка файла видна со следующей игры
void load_config()
{
    // относительный путь ищется в $game_config$ (gamedata\configs
    // со слоями аддонов); нет файла - ошибка в логе, работают умолчания
    const GwpIni ini =
        api()->ini_open(self(), "plugins\\my_scan\\settings.ltx");
    const GwpIniSection sec = api()->ini_section(ini, "settings");
    // нет секции или строки - вернётся значение по умолчанию
    m_radius = api()->ini_read_number(sec, "radius", 30.0);
    m_verbose = api()->ini_read_bool(sec, "verbose", 0) != 0;
    // хэндлы и строки файла живут до ini_close: прочитали - закрыли
    if (ini != GWP_INVALID_INI)
        api()->ini_close(self(), ini);
}
```

- Имена строк регистрозависимы, имена секций — нет. `system.ltx` игры — `ini_system()`, его не закрывают. Читаете в горячем цикле — держите хэндл секции и сверяйте `ini_generation()`: перезагрузка конфигов делает хэндлы недействительными.
- Имя файла — без префикса плагина: чей файл, говорит папка. Файл без нужной секции стоит отметить предупреждением в лог.

Подробнее: [Где лежат конфиги плагина](../../../plugins/api/ini/#где-лежат-конфиги-плагина), образец `gw_sample_config`

## Как завести консольную переменную?

`cvar_register_int` / `cvar_register_float` в `on_init`, имя начинается с `<id аддона>_`. Значение хранит движок (в `appdata\plugins.ltx`), плагин читает его `cvar_get_*` там, где оно нужно.

```cpp
GwpResult on_init() override
{
    // имя, по умолчанию, min, max; чужой префикс - ACCESS_DENIED
    api()->cvar_register_int(self(), "my_scan_enabled", 1, 0, 1);
    api()->cvar_register_float(self(), "my_scan_radius",
                               30.0, 5.0, 200.0);
    return GWP_OK;
}

// Читаем там, где значение нужно: игрок мог поменять его в консоли
bool enabled() const
{
    return api()->cvar_get_int("my_scan_enabled", 1) != 0;
}
double radius() const
{
    return api()->cvar_get_float("my_scan_radius", 30.0);
}
```

- Игрок меняет значение в консоли (`my_scan_radius 50`); оно переживает перезапуск игры и `plugin_reload`. Все переменные плагинов — команда `plugin_cvar_list`.
- Флага «не сохранять» нет: аварийный переключатель на одну сессию плагин сбрасывает сам (пример — в "[Переменная на одну сессию](../../../plugins/api/console/#переменная-на-одну-сессию)").

Подробнее: [Консоль и профиль](../../../plugins/api/console/#свои-переменные-плагина)

## Как обменяться с Lua аргументами и результатом?

Плагин зовёт Lua через `script_call` с массивом `GwpValue`, Lua зовёт плагин через `plugins.call` — функцию, отданную `script_export`. Аргументы `argv` удобно читать через `gwp::ValueView`. Вызов без аргументов — в "[Как сделать: аддон с плагином](../plugins/#как-вызвать-lua-функцию-из-плагина)".

```cpp
// Плагин -> Lua: my_scan_main.on_kill(npc, kills)
void tell_lua(GwpObjectId npc, uint32_t kills)
{
    const GwpValue args[] = {
        gwp::Value::object(npc),   // в Lua - game_object (nil: офлайн)
        gwp::Value::number(kills), // в Lua - число
    };
    // результат не нужен - nullptr; текст ошибки Lua уже в логе
    if (api()->script_call(self(), "my_scan_main.on_kill",
                           2, args, nullptr) != GWP_OK)
        log().warn("my_scan_main.on_kill did not run");
}

// Lua -> плагин: plugins.call("my_scan.condition", item)
static GwpResult GWP_CALL condition(void* user, uint32_t argc,
    const GwpValue* argv, GwpValue* result)
{
    auto* plugin = static_cast<MyScan*>(user);
    // game_object из Lua приходит как GWP_T_OBJECT (id)
    const GwpObjectId item = gwp::ValueView(argc ? argv : nullptr).object();
    const float c = plugin->api()->item_condition(item);
    if (c < 0.f)                           // не предмет или не онлайн
        return GWP_ERROR_INVALID_ARGUMENT; // Lua: nil, "invalid_argument"
    *result = gwp::Value::number(c);
    return GWP_OK;
}
// в on_init: api()->script_export(self(), "condition", &condition, this);
```

```lua
-- my_scan\gamedata\scripts\my_scan_main.script
function on_kill(npc, kills)
  -- npc - game_object или nil, если НПС уже офлайн
  utils.debug("[addon:my_scan] kill #%s: %s", kills,
    npc and npc:name() or "?")
end

-- Внутри своей функции, в игре: состояние предмета в руках актора.
-- Ответ - число или nil и текст ошибки ("not_found" - нет плагина)
local item = db.actor:active_item()
local cond, err = plugins.call("my_scan.condition", item)
```

- `script_call` стоит порядка микросекунды плюс время Lua: не зовите его на каждый кадр каждого НПС. Строка или массив результата живут до следующего `script_call` плагина — копируйте сразу.
- Строку или массив в `*result` экспорта движок копирует после возврата: они должны его пережить (литерал, поле класса), локальная `std::string` не годится.
- Значение, которое Lua читает в любой момент без вызова, проще положить в шину данных: плагин — `data_set(self(), "my_scan/kills", &value, 0)` (ключ только под своим `"<id аддона>/"`), Lua — `data_bus.get("my_scan/kills", 0)`.

Подробнее: [Вызов Lua](../../../plugins/api/script/), [Шина данных](../../../plugins/api/data/)

## Как найти и поменять предметы в инвентаре НПС?

Функции групп `items` и `inventory` работают с онлайн-объектами по id: `inventory_items` перечисляет инвентарь, `item_condition` / `item_set_condition` читают и меняют состояние предмета. Функции, которые меняют игру, первым аргументом берут `self()`.

```cpp
// В on_init: оружие в инвентаре НПС, убитого актором, изнашивается.
// Нужны <algorithm>, <cstring>, <vector>.
subscribe("npc_on_death_callback", [this](const gwp::EventView& e) {
    const GwpObjectId victim = e.object(0);
    if (e.object(1) != api()->actor_id()) // 1: убийца или NIL
        return;
    // первый вызов с nullptr только считает, второй заполняет
    std::vector<GwpObjectId> items(
        api()->inventory_items(victim, nullptr, 0));
    const uint32_t total = api()->inventory_items(
        victim, items.data(), static_cast<uint32_t>(items.size()));
    items.resize(std::min<size_t>(total, items.size()));
    for (const GwpObjectId item : items)
    {
        const char* sec = api()->object_section(item);
        if (!sec || std::strncmp(sec, "wpn_", 4) != 0)
            continue; // не оружие
        const float cond = api()->item_condition(item); // 0..1
        if (cond >= 0.f) // -1 - не предмет инвентаря
            api()->item_set_condition(self(), item, cond * 0.5f);
    }
});
```

- Отказ не роняет игру: вопрос вернёт значение по умолчанию, команда — код ошибки; причина отказа пишется в лог с ключом `-addon_debug`.
- Враги, опасности и память НПС — `npc_best_enemy`, `npc_see`, `npc_memory_time`; оружие сталкера — `npc_best_weapon`, `npc_set_item`.

Подробнее: [Инвентарь и предметы](../../../plugins/api/items/), [Состояние НПС](../../../plugins/api/npc/), [Оружие и предметы НПС](../../../plugins/api/inventory/)

## Как посчитать тяжёлое на нескольких потоках?

Трогать игру можно только с главного потока. Поэтому три шага в одном вызове: снимок данных на главном потоке, расчёт кусками через `task_parallel_for` на рабочих потоках движка, применение результатов после его возврата — снова на главном.

```cpp
struct Job // нужны <array>, <vector>
{
    std::vector<GwpObjectId> ids;          // снимок: кто
    std::vector<std::array<float, 3>> pos; // снимок: где
    std::vector<float> danger;             // результат: по ячейке
};

// Кусок [begin, end) на рабочем потоке: только свои массивы,
// функции игры здесь отвечают GWP_ERROR_NOT_MAIN_THREAD
static void GWP_CALL compute(void* user, uint32_t begin, uint32_t end)
{
    Job& job = *static_cast<Job*>(user);
    for (uint32_t i = begin; i < end; ++i)
        job.danger[i] = heavy_math(job.pos[i]); // свой расчёт плагина
}

void recalc(const std::vector<GwpObjectId>& npcs) // главный поток
{
    Job job;
    for (const GwpObjectId id : npcs) // 1. снимок
    {
        std::array<float, 3> p{};
        if (!api()->object_position(id, p.data()))
            continue; // объекта уже нет онлайн
        job.ids.push_back(id);
        job.pos.push_back(p);
    }
    job.danger.resize(job.pos.size());
    // 2. расчёт кусками по 32; возврат, когда готовы все куски
    const auto n = static_cast<uint32_t>(job.pos.size());
    if (api()->task_parallel_for(self(), n, 32, &compute, &job) != GWP_OK)
        return; // CRASHED: плагин уже остановлен - не применять
    // 3. применение: снова главный поток, job.danger[i] - для ids[i]
}
```

- Куски одного вызова пишут только в свои индексы `[begin, end)` — блокировки не нужны. На десятках дешёвых элементов раздача кусков дороже самого расчёта.
- Свои потоки плагин тоже может запускать, но только для вычислений: движок из них можно звать лишь функциями с пометкой `@thread any` (`log`, `profile_add`, `profile_ticks` и др.). Остановите такой поток в `on_unload`, до выгрузки библиотеки.

Подробнее: [Рабочие потоки](../../../plugins/api/threads/), [Правила интерфейса и потоки](../../../plugins/api/conventions/#потоки)

## Как сделать своё окно в редакторе (ImGui)?

Унаследуйте класс от `gwp::ImGuiTool`, держите объект членом плагина и зарегистрируйте его в `on_init`. Окно появится в меню «Аддоны» игрового редактора (F10); пока оно открыто, движок каждый кадр зовёт `draw`. Шаг API без повышения версии — проверяйте `has_imgui_tools()`.

```cpp
class StatsTool final : public gwp::ImGuiTool // нужен <gwp/gwp.hpp>
{
public:
    uint32_t deaths = 0; // данные копит обработчик события, draw только показывает
    bool details = false;

    // Каждый кадр, пока окно открыто: главный поток, Begin/End окна делает движок,
    // ui валиден только до возврата (вне draw таблица виджетов не работает)
    void draw(gwp::Ui& ui, const GwpImGuiFrame& frame) override
    {
        ui.text_fmt("Смертей НПС: {}", deaths); // формат std::format, вывод как есть
        if (frame.flags & GWP_IMGUI_FRAME_LIGHT)
            return; // прозрачный режим light: ввода нет
        if (ui.button("Сбросить"))
            deaths = 0;
        ui.checkbox("Подробно", details); // bool& меняется на месте
        // RAII: tree_pop в деструкторе и только если узел раскрыт
        if (auto node = ui.tree("Подробности"))
            ui.text(details ? "включено" : "выключено");
    }
};

class StatsPlugin final : public gwp::Plugin
{
    StatsTool m_tool; // живёт, пока жив плагин

    GwpResult on_init() override
    {
        if (has_imgui_tools()) // движок без ImGui-инструментов: работаем без окна
        {
            gwp::ImGuiToolOptions options;
            options.id = "my_stats_tool";       // "<id аддона>_..."
            options.title = "st_my_stats_tool"; // id строки перевода или текст
            options.size = {300.f, 200.f};      // размер при первом открытии
            imgui_tool_register(m_tool, options);
        }
        subscribe("npc_on_death_callback", [this](const gwp::EventView&) { ++m_tool.deaths; });
        return GWP_OK;
    }
};
```

- Рисовать можно только в `draw`: из обработчиков событий, таймеров и консольных команд кадра ImGui нет. Данные собирайте там, показывайте здесь.
- Пары `Begin*` / `End*` закрывают скоупы `gwp::UiScope` (`table`, `tree`, `child`, `combo`, `tab_bar`, `id`, `disabled`...): `End*` — в деструкторе и только когда нужен.
- Падение в `draw` останавливает плагин, как любое падение; исключение C++ закрывает только окно. Снимать инструмент при выгрузке не нужно — движок делает это сам, а открытое окно после `plugin_reload` снова открыто.

Подробнее: [ImGui-инструменты](../../../plugins/api/imgui/) (все функции таблицы `GwpImGuiApi`, флаги, пример на C); Lua-вариант — [Свой отладочный инструмент на ImGui](../imgui_tools/)
