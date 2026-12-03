---
title: "Plugin API: игровой граф, погода и время"
description: "Мир вокруг объектов, которого нет в группе \"Уровень и мир\": игровой граф всех уровней и имена уровней, перенос онлайн-объекта и поворот камеры актора, взрыв, погода и запись…"
sidebar:
  label: "Игровой граф, погода и время"
  order: 62
importedUpdated: 2026-11-18
---

Группа доступна с версии **0.1**.

Мир вокруг объектов, которого нет в группе "[Уровень и мир](../level/)": игровой граф всех уровней и имена уровней, перенос онлайн-объекта и поворот камеры актора, взрыв, погода и запись игрового времени. Lua делает то же самое через `game_graph()`, `alife():level_name`, `obj:set_actor_position` / `set_npc_position` / `force_set_position`, `obj:set_actor_direction`, `obj:explode`, `level.set_weather*` и `level.change_game_time` / `level.set_time_factor`.

Обёртки в `gwp::Plugin` для этой группы нет: плагин зовёт сырые функции через `api()` (см. "[Пример](#пример)").

## Общие правила

- Только главный поток. С другого потока функция возвращает «нет» своего типа (`GWP_ERROR_NOT_MAIN_THREAD` у изменяющих) и пишет `! [world] <функция> called outside the main thread, ignored`.
- Функции, которые меняют мир, принимают первым аргументом `self` и работают только на загруженном уровне: без уровня — `GWP_ERROR_INVALID_STATE`.
- Чтения возвращают документированное «нет» без записи в лог: `-1` для id уровня, `GWP_INVALID_GAME_VERTEX` / `GWP_INVALID_LEVEL_VERTEX` для вершин, `0` и пустую строку для остального.
- Строки наружу — `(char* out, uint32_t cap)`: результат — полная длина без завершающего нуля, `out` может быть `NULL` (узнать длину), строка обрезается до `cap - 1` символов.
- Каждое успешное изменение с ключом `-addon_debug` пишет строку `~ [plugin:<id>] <функция>: ...`.

## Игровой граф и уровни

Игровой граф (game graph) — вершины всех уровней сразу, по ним симуляция ALife двигает объекты в офлайне и между уровнями. Не путать с AI-графом уровня (level vertex, группа `level`): он есть только у текущего уровня, а у каждой вершины игрового графа есть «своя» AI-вершина на своём уровне. Id вершины игрового графа — то же число, что `alife_object_game_vertex` и `object_game_vertex`.

```c
uint32_t graph_vertex_count(void);
int32_t  graph_vertex_level_id(uint32_t game_vertex);
uint32_t graph_vertex_level_vertex(uint32_t game_vertex);
int      graph_vertex_position(uint32_t game_vertex, float out_xyz[3]);
uint32_t graph_vertex_by_level_vertex(uint32_t level_vertex);
uint32_t level_name_by_id(int32_t level_id, char* out, uint32_t cap);
int32_t  level_id_by_name(const char* name);
int32_t  level_current_id(void);
```

- `graph_vertex_count` — число вершин (`0` без игры). Валидные id — `0 .. count - 1`.
- `graph_vertex_level_id` — уровень вершины (`game_graph():vertex(id):level_id()`), `-1` для плохого id.
- `graph_vertex_level_vertex` — AI-вершина её уровня (`:level_vertex_id()`).
- `graph_vertex_position` — точка вершины на её уровне (`:level_point()`). Это мировые координаты того уровня, куда телепортирует движок; `game_point()` — координаты общей карты, для расстояний между уровнями и ПДА, здесь не отдаётся.
- `graph_vertex_by_level_vertex` — к какой вершине игрового графа относится AI-вершина **текущего** уровня (таблица `cross_table`, так же движок ставит `game_vertex` объекту). Нужна, чтобы из позиции на уровне получить game vertex: `level_vertex_at_position(xyz)` группы `level`, затем эта функция.
- `level_name_by_id` / `level_id_by_name` — имя уровня из заголовка игрового графа (`alife():level_name(id)`) и обратно; `0` / `-1` для неизвестного.
- `level_current_id` — id уровня, на котором идёт игра (`alife():level_id()`); `-1` без уровня. Имя текущего уровня даёт `level_name` группы `level`.

## Перенос объекта и камера актора

```c
GwpResult object_teleport(const GwpPlugin* self, GwpObjectId id, const float position[3]);
GwpResult actor_set_direction(const GwpPlugin* self, const float dir[3]);
```

**`object_teleport`** переносит онлайн-объект в точку текущего уровня сразу, теми же методами, что Lua:

| Объект | Как | Lua |
|---|---|---|
| актор | `ForceTransform` с новой позицией | `db.actor:set_actor_position(pos)` |
| сталкер, монстр | сброс пути и анимационного движения, `ForceTransform` | `npc:set_npc_position(pos)` |
| физический объект с оболочкой, труп | будит оболочку (у трупа — рэгдолл), переносит её | `obj:force_set_position(pos, true)` |

`GWP_ERROR_NOT_FOUND` — нет такого онлайн-объекта; `GWP_ERROR_INVALID_ARGUMENT` — `position == NULL` или не конечные числа, объект в инвентаре; `GWP_ERROR_INVALID_STATE` — актор в машине или за стационарным пулемётом; `GWP_ERROR_NOT_SUPPORTED` — объект другого вида (физобъект без оболочки и т.п.). AI-вершину объект берёт себе сам на следующем обновлении. Перенос на другой уровень и перенос офлайн-объекта — `alife_teleport` группы [alife](../alife/#перенос-alife_teleport); переход актора на другой уровень — `actor_change_level` (ниже).

**`actor_set_direction`** поворачивает камеру актора, чтобы он смотрел вдоль `dir` (рыскание и тангаж, крен — 0). Вектор не обязан быть единичным. Lua-метод `set_actor_direction(yaw)` принимает только рыскание со знаком, обратным `dir:getH()`; здесь знак считать не надо. `GWP_ERROR_INVALID_ARGUMENT` — `dir == NULL`, вектор с NaN или бесконечностью, нулевой или вертикальный вектор (у него нет рыскания); `GWP_ERROR_INVALID_STATE` — нет актора или он в машине / за пулемётом (камерой тогда управляет транспорт).

## Переход актора на другой уровень

```c
GwpResult actor_change_level(const GwpPlugin* self, uint32_t game_vertex, uint32_t level_vertex,
    const float position[3], const float angles[3]);
GwpResult actor_change_level_to(const GwpPlugin* self, const char* level_name);
```

С 2026-11-14. Переводит актора на другой уровень — или в другое место своего — обычной сменой уровня, как Lua `game.jump_to_level`. Вызов только отправляет запрос и сразу возвращается; смена начинается на следующем сетевом обновлении кадра: автосейв, `on_level_changing`, новая загрузка ALife (`alife_on_start` с причиной `"level_change"`) и `level_on_start` нового уровня. Не зовите функцию повторно, пока смена не прошла.

- **`actor_change_level`** — в вершину игрового графа `game_vertex` любого уровня (см. `graph_vertex_*`). `level_vertex = GWP_INVALID_LEVEL_VERTEX` — AI-вершина этой game vertex (своя AI-вершина должна быть вершиной того же уровня: до загрузки уровня движок её не проверит); `position = NULL` — точка game vertex; `angles = NULL` — `(0, 0, 0)`: рыскание, тангаж и крен камеры в радианах. `GWP_ERROR_INVALID_ARGUMENT` — плохая game vertex, NaN или бесконечность в `position` / `angles`.
- **`actor_change_level_to`** — на уровень `level_name` (имя из игрового графа, `"l01_escape"`): в ту его game vertex, до которой первой доходит путь по графу от актора; пути нет — в ближайшую. `GWP_ERROR_INVALID_ARGUMENT` — `level_name` `NULL` или пустой; `GWP_ERROR_NOT_FOUND` — такого уровня нет.
- Обе: `GWP_ERROR_INVALID_STATE` — нет уровня, игры (ALife) или живого актора.
- Состояние плагина переживает смену уровня как обычно: таймеры без `GWP_TIMER_PERSISTENT` сбрасываются, подписки остаются.

```cpp
// Эскорт через уровни (идея E3): когда учёный дошёл до перехода, переводим
// актора на соседний уровень. Всё по шагам — с подробными комментариями.
#include "gwp/gwp.hpp"

static const GwpEngineApi* g_api = nullptr;
static const GwpPlugin* g_self = nullptr;

static void go_to_next_level()
{
    // Эти функции есть только в новом движке: на старом - не зовём
    if (!GWP_API_HAS(g_api, actor_change_level_to))
        return;
    // Только запрос: смена начнётся на следующем кадре. Код результата
    // говорит, принят ли запрос, а не прошла ли смена.
    const GwpResult r = g_api->actor_change_level_to(g_self, "l02_garbage");
    if (r == GWP_ERROR_NOT_FOUND)
        g_api->log(g_self, GWP_LOG_ERROR, "no level l02_garbage in this game graph");
    // Дальше плагин узнает о новом уровне из level_on_start (а таймеры
    // без GWP_TIMER_PERSISTENT к этому моменту уже сброшены)
}
```

## Взрыв

```c
GwpResult object_explode(const GwpPlugin* self, GwpObjectId id);
```

Взрывает взрывоопасный онлайн-объект — гранату, бочку, канистру (`obj:explode()` в Lua): движок отправляет событие взрыва от имени самого объекта с нормалью земли под ним, сам взрыв (урон, эффекты, разрушение) происходит при обработке события, на ближайшем сетевом обновлении. Объект должен лежать в мире. `GWP_ERROR_NOT_FOUND` — нет онлайн-объекта; `GWP_ERROR_INVALID_ARGUMENT` — объект не взрывается или лежит в инвентаре; `GWP_ERROR_INVALID_STATE` — уже взрывается.

## Погода

```c
uint32_t  weather_get(char* out, uint32_t cap);
GwpResult weather_set(const GwpPlugin* self, const char* name, int forced);
GwpResult weather_fx_start(const GwpPlugin* self, const char* name, float time_left);
GwpResult weather_fx_stop(const GwpPlugin* self);
int       weather_fx_playing(void);
float     weather_fx_time(void);
float     weather_rain_factor(void);
```

Погода мода выбирается скриптом `level_weathers.script` на каждой смене игрового часа и при загрузке. Погода, выставленная `weather_set`, держится **до ближайшей смены часа**. Чтобы она держалась дольше, плагин запирает цикл `weather_lock` (см. "[Замок погоды](#замок-погоды-и-событие-weather_on_changed)") — повторять `weather_set` по таймеру не нужно.

- `weather_get` — текущая погода (`level.get_weather()`); пока играет эффект — имя эффекта.
- `weather_set` — цикл погоды (файл из `environment\weathers`, `level.set_weather(name, forced)`): `forced = 1` переключает сразу, `0` плавно переходит. Пока играет эффект, цикл подхватится после него (`forced` тогда не действует). `GWP_ERROR_NOT_FOUND` — нет такого цикла, `GWP_ERROR_INVALID_ARGUMENT` — имя `NULL` или пустое (движок на неизвестное имя только пишет в лог, на пустое — останавливает игру; здесь оба случая отсекаются).
- `weather_fx_start` — погодный эффект (`environment\weather_effects`: выброс, пси-шторм, ...). `time_left = 0` — эффект целиком (`level.set_weather_fx`); `time_left > 0` — продолжить эффект, которому осталось столько **игровых** секунд (`level.start_weather_fx_from_time`; движок ведёт эффект обратным отсчётом, так мод сохраняет и восстанавливает его через `weather_fx_time`), не больше 86400; отрицательное, нечисловое или большее `time_left`, как и пустое имя, — `GWP_ERROR_INVALID_ARGUMENT`. `GWP_ERROR_INVALID_STATE` — уже играет другой эффект (движок молча вернул бы `false`) или погода ещё не настроена после загрузки, а также если движок отказался запустить эффект; `GWP_ERROR_NOT_FOUND` — нет такого эффекта (движок на неизвестное имя падает).
- `weather_fx_stop` — остановить эффект; `GWP_ERROR_INVALID_STATE`, если он не играет (движок без проверки подставил бы устаревшую погоду).
- `weather_fx_playing` / `weather_fx_time` — играет ли эффект и сколько **игровых** секунд ему **осталось** (`0`, если не играет). Пара `weather_fx_time` → `weather_fx_start(name, time_left)` восстанавливает эффект после загрузки так же, как `level_weathers.script`.
- `weather_rain_factor` — плотность дождя текущей погоды, `0..1` (`level.rain_factor()`).

### Замок погоды и событие weather_on_changed

```c
GwpResult weather_lock(const GwpPlugin* self, const char* name, int forced);
GwpResult weather_unlock(const GwpPlugin* self);
uint32_t  weather_locked(char* out, uint32_t cap);
```

Проверка наличия: `GWP_API_HAS(api, weather_locked)`.

`level_weathers.script` на каждой смене часа и при загрузке выбирает погоду сам. Запертый цикл он ставит **вместо** своего выбора, поэтому погода держится, пока замок не снят.

- `weather_lock` — ставит цикл сразу, как `weather_set` (`forced = 1` — переключить, `0` — плавно; пока играет эффект, цикл подхватится после него), и запирает его. Замок один на всех плагинов и Lua (`level.weather_lock`): замок другого владельца — `GWP_ERROR_ACCESS_DENIED`. Свой замок можно перезапереть на другой цикл. `GWP_ERROR_NOT_FOUND` — нет такого цикла, `GWP_ERROR_INVALID_ARGUMENT` — имя `NULL` или пустое, `GWP_ERROR_INVALID_STATE` — нет уровня.
- `weather_unlock` — снять свой замок. `GWP_ERROR_NOT_FOUND` — замка нет, `GWP_ERROR_ACCESS_DENIED` — замок чужой. Погода остаётся до следующего выбора `level_weathers` (смена часа).
- `weather_locked` — запертый цикл (строка по правилам группы), `0` — замка нет.
- Замок переживает смену уровня. Снимается сам, когда плагин останавливается (выгрузка, падение, `plugin_reload`) и когда начинается новая игра или грузится сейв: в сейв он не пишется, запирайте снова в `alife_on_start` / `level_on_start`.

Событие шины `weather_on_changed(weather, previous, fx, cycle)` шлёт движок раз в кадр, если поменялось имя погоды или флаг эффекта: `STRING` погода (`weather_get`: эффект, пока он играет), `STRING`/`NIL` прежняя (`NIL` — первая погода уровня), `BOOL` играет ли эффект, `STRING`/`NIL` цикл под эффектом. Повторная установка того же цикла события не даёт.

```cpp
// Пример: плагин «Сезоны» держит зимний цикл и следит за сменой погоды.
#include <gwp/gwp.hpp>

class Seasons : public gwp::Plugin
{
    GwpResult on_init() override
    {
        // Замок не сохраняется в сейв: ставим его на каждом старте уровня (новая игра, загрузка, смена
        // уровня - тогда он уже стоит, повторный lock тем же владельцем просто подтверждает цикл)
        subscribe("level_on_start", [this](const gwp::EventView&) { lock_winter(); });
        // Событие редкое (смена цикла, начало и конец эффекта): батч и throttle не нужны
        subscribe("weather_on_changed", [this](const gwp::EventView& event) {
            // argv: 0 - погода сейчас, 1 - прежняя или NIL, 2 - играет ли эффект, 3 - цикл под эффектом
            if (event.boolean(2))
                log().info("weather effect {} started", event.string(0));
        });
        return GWP_OK;
    }

    void lock_winter()
    {
        const GwpEngineApi* a = api();
        if (!GWP_API_HAS(a, weather_lock))
            return; // движок старее правки: только weather_set, держится до смены часа
        // forced = 1: переключить сразу, а не плавным переходом
        const GwpResult r = a->weather_lock(self(), "af3_dark_snow", 1);
        if (r == GWP_ERROR_ACCESS_DENIED)
        {
            char locked[64];
            a->weather_locked(locked, sizeof(locked)); // цикл, который держит другой аддон
            log().info("weather is locked by another addon on {}", locked);
        }
    }
};

GWP_DEFINE_PLUGIN(Seasons)
```

## Запись игрового времени

```c
GwpResult game_time_advance(const GwpPlugin* self, uint64_t milliseconds);
GwpResult game_time_set_factor(const GwpPlugin* self, double factor);
```

- `game_time_advance` переводит игровое время вперёд на `milliseconds` (`level.change_game_time(дни, часы, минуты)` в Lua: небо и часы ALife прыгают вместе), не больше десяти игровых лет за вызов (`GWP_ERROR_INVALID_ARGUMENT`). Таймеры на игровом времени сработают на ближайшей проверке, событие `level_on_frame` придёт как обычно. Назад время не идёт. Часы прыгают сразу, а офлайн-движение движок догоняет шагами — так же, как после `level.change_game_time` (см. "[Пропуск времени](#пропуск-времени-догонка-шагами)").
  Это только движковая часть. Скрипты мода, которые пропускают время (сон `ui_sleep_dialog`, быстрое перемещение `fast_travel`, `xr_effects`), после `change_game_time` ещё ставят `time_forwarded = true` менеджерам выброса и пси-шторма и зовут `level_weathers.get_weather_manager():forced_weather_change()` — иначе выброс может начаться сразу, а погода переходит плавно. Плагину, которому это важно, нужно сделать то же через [`script_call`](../script/).
- `game_time_set_factor` — сколько игровых секунд проходит за реальную (`level.set_time_factor`), `0 < factor <= 1e6`; другое значение, NaN или бесконечность — `GWP_ERROR_INVALID_ARGUMENT`. Прочитать текущий множитель — `game_time_factor` группы "[Таймеры](../timers/)"; абсолютное время — `game_time_ms` там же.

Обе — `GWP_ERROR_INVALID_STATE` без игры (главное меню, загрузка).

### Пропуск времени: догонка шагами

Сон, анабиотик, быстрое перемещение, сюжетные `set_game_time` / `forward_game_time`, `level.change_game_time` в Lua и `game_time_advance` переводят игровые часы **сразу**. Офлайн-движение (отряды и другие офлайн-объекты на игровом графе) идёт не по часам, а по **курсору движения**: после скачка движок догоняет его шагами от прежнего времени до нового. Без догонки отряд проходил бы весь путь за один вызов и оказывался у цели без встреч по дороге.

По порядку:

1. Сразу после вызова часы уже новые (Lua и плагин видят новое время), офлайн-объекты стоят там, где были до скачка.
2. На ближайшем кадре логики, до `level_on_frame` (или раньше — перед сохранением и сменой уровня), приходит `alife_on_time_skip_begin(длина мс, число шагов)`.
3. Шаг: курсор сдвигается на `time_skip_step_s` игровых секунд (по умолчанию 300; шагов не больше `time_skip_max_steps`, длинный пропуск берёт шаг длиннее). На каждом `time_skip_tick_steps`-м шаге и на последнем (**шаг-тик**) движок вызывает C++-апдейт каждого офлайн-отряда — выбор цели и движение — без Lua-апдейта класса и без хуков `alife_update_hook_*` (см. "[Хук офлайн-апдейта](../alife/#хук-офлайн-апдейта-alife_update_hook_)"). Затем двигает все офлайн-объекты до курсора. Отряд, который на уровне актора подошёл ближе радиуса онлайна и может выйти в онлайн, останавливается на краю радиуса до конца пропуска. После этого приходит `alife_on_time_skip_step(длина шага мс, номер шага с 1, число шагов, шаг-тик)`.
4. После последнего шага — `alife_on_time_skip_end(длина мс, сделано шагов)` и строка лога `* [alife] time skip ...`.

Что видит обработчик `alife_on_time_skip_step`:

- **Часы шага.** Внутри обработчика (и в апдейтах шага-тика) игровое время — это курсор шага: `game_time_ms()`, `game.get_game_time()` в Lua, часы движка. После шага часы снова конечные. Поэтому прибытие, ожидание и расписания, которые плагин считает по игровому времени внутри обработчика, идут так же, как в обычной игре той же длины.
- **Позиции** офлайн-объектов — на курсоре шага.
- Обработчик вызывается синхронно, вне проходов по реестрам ALife: можно спавнить и удалять объекты (`alife_create`, `alife_release`, группа "[Отряды и смарты](../squads/)"), следующий шаг видит результат.
- **Реальное время во время догонки не идёт.** Таймеры на времени уровня, `level_on_frame` и всё, что плагин считает по реальному времени, за пропуск срабатывают не больше одного раза — после него. Таймеры на игровом времени внутри шагов не проверяются: они сработают на ближайшей обычной проверке (раз в кадр), по конечным часам. Если плагину нужна работа «по ходу» пропуска, её делает обработчик шага.

Вне шагов — между вызовом и первым шагом и после конца — часы конечные, а офлайн-позиции отстают до курсора.

- **Когда.** По умолчанию (`time_skip_budget_ms = 0`) все шаги идут за один кадр. При `time_skip_budget_ms = N` — по N мс за кадр, и между частями идут обычные кадры (`level_on_frame`) с конечными часами.
- **Обрыв.** Сохранение и смена уровня сначала доделывают остаток. Конец ALife (выход в меню, загрузка сейва) отбрасывает остаток **без** `alife_on_time_skip_end`: сбрасывайте своё состояние пропуска и на `alife_on_end`.
- **Без событий.** Короткий скачок (не длиннее одного шага) и `time_skip_step_s = 0` (аварийный путь) — прежний единый скачок: событий нет, офлайн-объекты проходят путь за раз. Не рассчитывайте, что каждый перевод времени сопровождается событиями.
- **Настройки** — секция `[alife]` файла `configs/alife.ltx`; консольных команд нет. `time_skip_step_s` (по умолчанию 300; `0` — отключить догонку), `time_skip_max_steps` (288), `time_skip_tick_steps` (6), `time_skip_budget_ms` (0). Схемы событий — "[Список событий](../events_list/)".

```cpp
#include <gwp/gwp.hpp>

// Плагин-«дозор»: раз в игровой час проверяет офлайн-отряды возле своих точек (своя логика, здесь опущена).
// В обычной игре проверку запускает level_on_frame по игровому времени. Во сне таймер или level_on_frame
// сработали бы за всю ночь один раз, уже после пропуска, - поэтому плагин проверяет и на шагах догонки:
// там часы показывают время шага, а позиции отрядов - позиции этого шага.
class Watch : public gwp::Plugin
{
    uint64_t m_next_check_ms = 0; // игровое время следующей проверки; 0 - проверить при первой возможности
    bool m_in_skip = false;       // идёт догонка: между её частями level_on_frame видит конечные часы

    GwpResult on_init() override
    {
        // Обычный ход: раз в кадр смотрим, не пора ли. Во время догонки (она может идти по частям через
        // несколько кадров) кадр пропускаем: часы там уже конечные, а позиции ещё на курсоре - проверка
        // засчитала бы весь пропуск сразу
        subscribe("level_on_frame", [this](const gwp::EventView&) {
            if (!m_in_skip)
                poll();
        });
        subscribe("alife_on_time_skip_begin", [this](const gwp::EventView&) { m_in_skip = true; });
        // Шаг догонки: game_time_ms() внутри обработчика - время этого шага, поэтому poll() отработает
        // столько раз, сколько игровых часов прошло бы в обычной игре
        // Аргументы шага (number(0) - длина в мс, boolean(3) - шаг-тик, на нём движок обновил цели отрядов)
        // этому плагину не нужны: ему хватает часов
        subscribe("alife_on_time_skip_step", [this](const gwp::EventView&) {
            poll();
        });
        subscribe("alife_on_time_skip_end", [this](const gwp::EventView&) { m_in_skip = false; });
        // Выход в меню или загрузка обрывают догонку без alife_on_time_skip_end - сбрасываем и здесь
        subscribe("alife_on_end", [this](const gwp::EventView&) {
            m_in_skip = false;
            m_next_check_ms = 0;
        });
        return GWP_OK;
    }

    void poll()
    {
        const uint64_t now = api()->game_time_ms(); // в шаге - курсор шага, вне шага - конечные часы
        if (now == 0 || now < m_next_check_ms)
            return; // нет игры или час ещё не прошёл
        m_next_check_ms = now + 3600ull * 1000ull; // следующая проверка - через игровой час
        check_patrols();
    }

    void check_patrols()
    {
        // alife_object_position / alife_squads_state здесь отвечают позициями текущего шага
    }
};

GWP_DEFINE_PLUGIN(Watch)
```

## Отличия от Lua

| | Lua | Plugin API |
|---|---|---|
| вершина игрового графа | `game_graph():vertex(id)` без проверки id: плохой id — чтение за границей массива | `graph_vertex_*` проверяют id, плохой — «нет» |
| уровень по имени | перебор `game_graph():levels()` | `level_id_by_name(name)` |
| направление актора | `set_actor_direction(-dir:getH())`, только рыскание | `actor_set_direction(dir)`, рыскание и тангаж, знак считает движок |
| неизвестная погода | `set_weather` — строка в логе, `set_weather_fx` — падение игры | `GWP_ERROR_NOT_FOUND` |
| эффект поверх эффекта | `set_weather_fx` молча возвращает `false` | `GWP_ERROR_INVALID_STATE` |
| перевод времени | дни, часы, минуты | миллисекунды; догонка офлайн-движения шагами — одинаково у обоих |

## Пример

Плагин «ночная вылазка»: по своему событию переводит время на ближайшую полночь, ставит туман и разворачивает актора к цели. Сначала выясняет, где цель: точка вершины игрового графа и её уровень.

```cpp
#include <gwp/gwp.hpp>

#include <cmath>

class NightRaid : public gwp::Plugin
{
    GwpResult on_init() override
    {
        // Своё событие: его отправит Lua-диалог или другой плагин, аргумент - game vertex цели
        subscribe("night_raid_start", [this](const gwp::EventView& event) { start(event.integer(0)); });
        return GWP_OK;
    }

    void start(int64_t target_vertex)
    {
        const GwpEngineApi* a = api();
        // Цель должна быть на текущем уровне: иначе разворачивать актора не к чему
        const uint32_t vertex = static_cast<uint32_t>(target_vertex);
        if (a->graph_vertex_level_id(vertex) != a->level_current_id())
        {
            log().warn("night_raid: vertex {} is on another level", vertex);
            return;
        }

        // 1. Время: до ближайшей полуночи. level_time_parts (группа level) даёт часы и минуты сейчас
        uint32_t parts[7] = {};
        if (a->level_time_parts(parts))
        {
            const uint64_t now_ms = ((parts[3] * 60ull + parts[4]) * 60ull + parts[5]) * 1000ull + parts[6];
            const uint64_t day_ms = 24ull * 60 * 60 * 1000;
            a->game_time_advance(self(), day_ms - now_ms); // небо и часы ALife прыгают вместе
        }

        // 2. Погода: цикл с туманом сразу (forced = 1). Скрипт погоды сменит её на ближайшем часе -
        //    для вылазки этого достаточно
        if (a->weather_set(self(), "af3_bright_foggy", 1) == GWP_ERROR_NOT_FOUND)
            log().warn("night_raid: no weather cycle af3_bright_foggy");

        // 3. Камера: от актора к точке вершины. graph_vertex_position - мировые координаты её уровня
        float target[3], actor[3];
        if (a->graph_vertex_position(vertex, target) && a->object_position(a->actor_id(), actor))
        {
            const float dir[3] = { target[0] - actor[0], 0.f, target[2] - actor[2] }; // только по горизонтали
            a->actor_set_direction(self(), dir);
        }
    }
};

GWP_DEFINE_PLUGIN(NightRaid)
```

## Функции группы

| Функция | Поток | Описание |
|---|---|---|
| `graph_vertex_count()` | главный | число вершин игрового графа; 0 без игры |
| `graph_vertex_level_id(gv)` | главный | уровень вершины; `-1` — плохой id |
| `graph_vertex_level_vertex(gv)` | главный | AI-вершина её уровня; `GWP_INVALID_LEVEL_VERTEX` — плохой id |
| `graph_vertex_position(gv, out)` | главный | точка вершины на её уровне; 0 — плохой id |
| `graph_vertex_by_level_vertex(lv)` | главный | game vertex AI-вершины текущего уровня; `GWP_INVALID_GAME_VERTEX` — нет |
| `level_name_by_id(id, out, cap)` | главный | имя уровня; полная длина, 0 — нет уровня |
| `level_id_by_name(name)` | главный | id уровня; `-1` — нет |
| `level_current_id()` | главный | id текущего уровня; `-1` без уровня |
| `object_teleport(self, id, pos)` | главный | перенести онлайн-объект на текущем уровне |
| `actor_set_direction(self, dir)` | главный | повернуть камеру актора вдоль вектора |
| `object_explode(self, id)` | главный | взорвать взрывоопасный объект |
| `actor_change_level(self, gv, lv, pos, angles)` | главный | перевести актора в game vertex любого уровня |
| `actor_change_level_to(self, level_name)` | главный | перевести актора на уровень по имени |
| `weather_get(out, cap)` | главный | текущая погода (или эффект) |
| `weather_set(self, name, forced)` | главный | цикл погоды |
| `weather_fx_start(self, name, time_left)` | главный | запустить погодный эффект (целиком или с оставшимся временем) |
| `weather_fx_stop(self)` | главный | остановить погодный эффект |
| `weather_fx_playing()` | главный | играет ли эффект |
| `weather_fx_time()` | главный | игровые секунды до конца эффекта |
| `weather_rain_factor()` | главный | плотность дождя, 0..1 |
| `weather_lock(self, name, forced)` | главный | поставить и запереть цикл погоды против `level_weathers` |
| `weather_unlock(self)` | главный | снять свой замок погоды |
| `weather_locked(out, cap)` | главный | запертый цикл; 0 — замка нет |
| `game_time_advance(self, ms)` | главный | перевести игровое время вперёд |
| `game_time_set_factor(self, factor)` | главный | множитель игрового времени |

Функции — в конце `GwpEngineApi`, версия 0.1. Наличие проверяйте так: группа в целом — `GWP_API_HAS(api, game_time_set_factor)`; замок погоды — `GWP_API_HAS(api, weather_locked)`; переход актора на другой уровень — `GWP_API_HAS(api, actor_change_level_to)` (см. "[Версии и совместимость](../versioning/)").
