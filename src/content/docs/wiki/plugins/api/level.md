---
title: "Plugin API: уровень и мир"
description: "Группа отвечает на вопросы о текущем уровне: как он называется, сколько на нём времени, какие объекты на нём есть, где можно ходить и что находится в заданном направлении."
sidebar:
  label: "Уровень и мир"
  order: 52
importedUpdated: 2026-11-18
---

Группа доступна с версии **0.1**.

Группа отвечает на вопросы о текущем уровне: как он называется, сколько на нём времени, какие объекты на нём есть, где можно ходить и что находится в заданном направлении.

## Есть ли уровень

```c
int         level_present(void);
const char* level_name(void);
```

Уровня нет в главном меню и во время загрузки. Все остальные функции группы в этот момент возвращают 0, пустой результат или `GWP_INVALID_LEVEL_VERTEX` (исключение — `level_time_parts`: без уровня он берёт время у ALife, если симуляция уже есть) — проверять `level_present()` перед каждым вызовом не обязательно, но полезно, чтобы не делать лишнюю работу. Вызов не с главного потока даёт тот же пустой ответ и строку `! [level] <функция> called outside the main thread, ignored`.

Событие `actor_on_spawn` означает, что **актор** на месте: имя уровня, время, позиция актора, AI-граф и лучи по геометрии в этот момент уже работают.

**Но мир в этот момент ещё не населён.** При загрузке сейва и переходе на другой уровень актор появляется первым, а объекты уровня — следом. На новой игре в этот момент их около полутора сотен, при загрузке сейва — один (сам актор). Если нужно перечислить объекты, подождите: поставьте таймер на секунду времени уровня (группа "[Таймеры](../timers/)") или посчитайте кадры в `level_on_frame`. Так сделано в образце `gw_sample_world`.

## Игровое время

```c
int level_time_parts(uint32_t out_parts[7]);
```

Заполняет `год, месяц, день, часы, минуты, секунды, миллисекунды` за **один** вызов. В Lua каждое из `level.get_time_days/hours/minutes` заново раскладывает полное время, поэтому три вопроса подряд стоят втрое дороже.

Возвращает 0, если игрового времени ещё нет (меню до начала игры). Абсолютное время в миллисекундах отдаёт `game_time_ms()` из группы "[Таймеры](../timers/)"; там же `game_time_factor()` — сколько игровых секунд идёт за реальную.

## Время уровня: level_time_ms

```c
uint32_t level_time_ms(void);
```

`time_global()` Lua: реальные миллисекунды уровня. Время стоит на паузе и начинается заново с каждой загрузкой уровня (новая игра, загрузка сейва, переход на другой уровень). Без уровня — `0`.

Это база времени для всего, что в скриптах меряется через `time_global()`: `npc_memory_time` и `GwpDanger::time` группы "[Состояние НПС](../npc/#время)", TTL-кэши эвалюаторов и схем. Кэш плагина с таким сроком годности переносится из Lua один в один (`tg + 500` → `level_time_ms() + 500`); после загрузки уровня время начинается заново, поэтому срок, который оказался далеко впереди, — от прошлого уровня (так проверяет `gw_npc`, см. "[Планировщик НПС](../goap/#пример-gw_npc-и-eva_npc_vs_heli)").

Не путать с игровым временем: `level_time_parts` выше и `game_time_ms()` группы "[Таймеры](../timers/)" — это часы мира, которые идут в `game_time_factor()` раз быстрее и сохраняются в сейв.

## Объекты уровня

```c
uint32_t level_object_count(void);
uint32_t level_objects(GwpObjectId* out, uint32_t max);
```

`level_objects` складывает id онлайн-объектов в ваш массив (не больше `max`) и возвращает, **сколько их всего** на уровне — как все функции API, заполняющие буфер (правило "[Имена функций](../conventions/#имена-функций)"). Ответ может быть больше `max`: тогда записано только `max` id, и перебирать нужно `min(ответ, max)`. `out` может быть `NULL` при `max == 0` — так узнают одно число, то же, что даёт `level_object_count()`.

```cpp
// Массив по текущему числу объектов. Между двумя вызовами объектов может стать больше,
// поэтому ответ level_objects ограничиваем размером массива.
std::vector<GwpObjectId> ids(api->level_object_count());
const uint32_t cap = static_cast<uint32_t>(ids.size());
const uint32_t total = api->level_objects(ids.data(), cap); // сколько объектов всего
const uint32_t n = total < cap ? total : cap;               // сколько реально записано
```

Считать объекты сразу в `actor_on_spawn` бесполезно: в этот момент их ещё нет (см. выше).

Полученные id — **снимок**: объект может исчезнуть к моменту, когда вы до него дойдёте. Перед любым обращением проверяйте `object_exists(id)` (группа "[Игровые объекты](../objects/)").

Перебор идёт по списку живых объектов движка. Lua-аналог `level.iterate_online_objects` устроен иначе: он проходит все 65536 возможных id и делает приведение типа на каждом.

## Вершины AI-графа

AI-граф — это сетка точек, по которым ходят НПС. Позиция в мире переводится в вершину, вершина — обратно в позицию.

```c
uint32_t level_vertex_at_position(const float xyz[3]);
int      level_vertex_valid(uint32_t vertex_id);
int      level_vertex_position(uint32_t vertex_id, float out_xyz[3]);
uint32_t level_vertex_in_direction(uint32_t vertex_id, const float dir[3], float distance);
```

- `level_vertex_at_position` — `level.vertex_id(pos)` Lua: вершина под позицией; для позиции вне графа (в воздухе, за границей уровня) возвращает `GWP_INVALID_LEVEL_VERTEX`.
- `level_vertex_in_direction` идёт по графу от вершины в сторону `dir` и возвращает самую дальнюю достижимую вершину в пределах `distance` метров. Если двинуться нельзя, возвращает исходную вершину — так же ведёт себя Lua-аналог.
- `dir` нормализовать не нужно.

Так проверяют, дойдёт ли НПС до точки, и ищут место, куда его послать.

Именование: функция, которая отвечает вершину чего-то, оканчивается на `_level_vertex` (вершина AI-графа уровня) или `_game_vertex` (вершина глобального графа): `object_level_vertex` — вершина, которую движок держит за объектом (группа "[Игровые объекты](../objects/#object_level_vertex)"), `npc_dest_level_vertex`, `alife_object_game_vertex`. Вершина под произвольной позицией — `level_vertex_at_position`.

## Укрытие вершины

```c
float level_high_cover_in_direction(uint32_t level_vertex, const float dir[3]);
float level_low_cover_in_direction(uint32_t level_vertex, const float dir[3]);
```

`level.high_cover_in_direction(vertex, dir)` / `level.low_cover_in_direction(vertex, dir)`: насколько вершина AI-графа прикрыта в направлении `dir` — от `0` (открыто) до `1` (закрыто), по данным укрытий графа (высокое — стоя, низкое — сидя). Кемпер садится там, где высокое укрытие меньше `0.2`. `-1.f` — вершина невалидна (Lua тогда падает на проверке графа); нулевое направление даёт укрытие под углом 0, как в Lua.

```cpp
// xr_camper: стоять или присесть - открыта ли позиция в сторону угрозы.
// self - описатель плагина из gwp_plugin_init: npc_set_body_state меняет игру и принимает его первым,
// чтобы отказ в логе назывался именем плагина.
float dir[3]{};
api->object_direction(npc, dir);
// Вершина, которую движок держит за НПС (не обязательно точно под ним) - по ней же смотрит и Lua-схема.
const float cover = api->level_high_cover_in_direction(api->object_level_vertex(npc), dir);
if (cover >= 0.f && cover < 0.2f)
    api->npc_set_body_state(self, npc, GWP_BODY_CROUCH); // стоя не прикрыт: присесть
```

## Луч через уровень

```c
int level_ray_pick(const float from_xyz[3], const float dir[3], float distance, uint32_t targets,
                   GwpObjectId ignore, float* out_distance, GwpObjectId* out_object);
```

Пускает луч и сообщает, во что он попал. Возвращает 1 при попадании.

- `targets` — комбинация флагов: `GWP_RAY_OBJECT` (игровые объекты), `GWP_RAY_STATIC` (геометрия уровня), `GWP_RAY_SHAPE` (формы зон и рестрикторов), `GWP_RAY_OBSTACLE` (препятствия). `GWP_RAY_ANY` — объекты и геометрия, обычный выбор для «что передо мной»; `targets == 0` работает как `GWP_RAY_ANY`. При `distance <= 0` луч не пускается, ответ `0`.
- `ignore` — объект, сквозь который луч проходит (обычно тот, из кого луч пускают); `GWP_INVALID_OBJECT_ID`, если пропускать нечего.
- `out_distance` — расстояние до попадания, `out_object` — в кого попали. **`GWP_INVALID_OBJECT_ID` в `out_object` означает статическую геометрию**, а не ошибку. Оба параметра можно передать `NULL`.

Так проверяют прямую видимость между двумя точками, находят стену перед актором, выбирают место для метки.

### Луч с нормалью и материалом: level_ray_pick_ex

```c
int level_ray_pick_ex(const float from_xyz[3], const float dir[3], float distance, uint32_t targets,
                      GwpObjectId ignore, float* out_distance, GwpObjectId* out_object,
                      float out_normal[3], uint32_t* out_material);
const char* level_material_name(uint32_t material);
```

Тот же луч и тот же ответ, что у `level_ray_pick`, плюс поверхность в точке попадания — для расстановки объектов по полу и стенам и запрета установки на воду или стекло. Сделано для аддона «Обустройство баз» (правка Д2), то же в Lua — поля `rq_result.normal`, `material`, `material_id` ("[Справочник addons.*](../../../addons/lua_api/#поверхность-луча-rq_result)").

- `out_normal` — единичная нормаль. Статика уровня — нормаль треугольника, повёрнутая к началу луча. Объект со скелетом — от центра задетой кости к точке попадания (приблизительно, как у пуль). Иное — `-dir`.
- `out_material` — индекс игрового материала (`gamemtl.xr`): у статики — материал треугольника, у объекта со скелетом — материал кости; `GWP_INVALID_MATERIAL`, если материала нет. Индекс стабилен в пределах сессии, но не между сборками `gamemtl.xr` — храните имя.
- `level_material_name` — имя материала по индексу (`materials\earth`), `NULL` для неизвестного; строка живёт всю сессию.
- Любой выходной параметр можно передать `NULL`. Без попадания — `0`, выходные параметры обнулены (`out_material` — `GWP_INVALID_MATERIAL`).

```cpp
// Можно ли поставить объект в точку прицела: пол не круче 20 градусов и не вода
// eyes, dir - начало и направление луча (float[3]), actor - id актора: луч сквозь него не идёт
float dist = 0.f, normal[3]{};
GwpObjectId hit = GWP_INVALID_OBJECT_ID;
uint32_t material = GWP_INVALID_MATERIAL;
if (GWP_API_HAS(api(), level_ray_pick_ex) &&               // движок с правкой Д2
    api()->level_ray_pick_ex(eyes, dir, 6.f, GWP_RAY_STATIC, actor, &dist, &hit, normal, &material))
{
    const char* name = api()->level_material_name(material); // NULL - материала нет
    const bool water = name && std::strcmp(name, "materials\\water") == 0;
    const bool flat = normal[1] >= std::cos(20.f * 3.14159265f / 180.f); // y нормали - косинус наклона
    const bool can_place = flat && !water;
}
```

## Объекты в радиусе: level_objects_in_radius

```c
uint32_t level_objects_in_radius(const float center[3], float radius, const char* class_id,
                                 GwpObjectId* out, uint32_t cap);
```

Онлайн-объекты не дальше `radius` метров от `center`, **ближайшие первыми** (по позиции объекта, а не по его
форме).

- `class_id` — класс в текстовом виде, как его отдаёт `object_class_id` группы "[Игровые объекты](../objects/)"
  (`"AI_STL_S"` — сталкер, `"O_ACTOR"` — актор); `NULL` или `""` — любой класс.
- В `out` копируется не больше `cap` id, ответ — **сколько объектов подошло всего** (может быть больше `cap`:
  тогда записаны `cap` ближайших). `out == NULL` при `cap == 0` — узнать только число.
- `0` — нет уровня, `radius <= 0`, NaN или бесконечность в аргументах.
- Это проход по онлайн-объектам уровня: дёшево, но не для каждого кадра сотен плагинов. Раз в 100–500 мс
  (таймер, `subscribe_throttled`) — нормально.

```cpp
// Ближайшие к актору сталкеры в 30 м: не больше 8, ближайший - первым.
// Массив фиксированного размера: лишние объекты (дальние) функция просто не запишет
float pos[3]{};
if (api->object_position(api->actor_id(), pos))
{
    GwpObjectId near_ids[8];
    const uint32_t total = api->level_objects_in_radius(pos, 30.f, "AI_STL_S", near_ids, 8);
    // total - сколько сталкеров в радиусе всего; записано не больше 8
    const uint32_t count = total < 8 ? total : 8;
    for (uint32_t i = 0; i < count; ++i)
    {
        // Снимок, как у level_objects: объект к этому моменту ещё онлайн (вызов в том же кадре),
        // но если id запоминаете на потом - проверяйте object_exists перед обращением
        // ...
    }
}
```

## Отладочные фигуры: draw_*

```c
GwpResult draw_line(const GwpPlugin* self, const char* id, const float a[3], const float b[3], uint32_t color);
GwpResult draw_circle(const GwpPlugin* self, const char* id, const float center[3], float radius,
                      uint32_t color, uint32_t segments);
GwpResult draw_sphere(const GwpPlugin* self, const char* id, const float center[3], float radius, uint32_t color);
GwpResult draw_box(const GwpPlugin* self, const char* id, const float center[3], const float half[3],
                   const float hpb[3], uint32_t color);
GwpResult draw_arrow(const GwpPlugin* self, const char* id, const float from[3], const float to[3],
                     uint32_t color, float head);
GwpResult draw_remove(const GwpPlugin* self, const char* id);

#define GWP_DRAW_MAX_ID 56u // самый длинный id фигуры плагина, байт
```

Те же фигуры, что у Lua `level.draw_*` ("[Фигуры в мире](../../../addons/lua_api/#фигуры-в-мире-leveldraw_)"):
линии толщиной 1 пиксель, с проверкой глубины (стены и земля перед фигурой её закрывают), непрозрачные — альфа
цвета `0xAARRGGBB` игнорируется. Рисуются каждый кадр, пока их не уберут. Сделаны для отладки и режимов
редактирования: зоны, маршруты, точки работ.

**Фигуры удерживаются.** Фигура задаётся один раз по своему `id` и видна, пока её не зададут снова (тот же `id` —
замена), не уберут `draw_remove`, не остановится плагин или не выгрузится уровень. Слать её каждый кадр не нужно.

- `id` — 1..`GWP_DRAW_MAX_ID` байт из `a-z 0-9 _ . -`. Id у каждого плагина свои: движок дописывает к ним id
  аддона, поэтому `"ring"` двух плагинов — разные фигуры, а Lua-фигуры плагину не видны.
- `draw_line` — отрезок `a`–`b`.
- `draw_circle` — окружность в горизонтальной плоскости на высоте `center`; `segments == 0` — по радиусу (16..64),
  иначе ограничивается диапазоном 3..128.
- `draw_sphere` — сфера тремя окружностями: горизонтальной и двумя вертикальными.
- `draw_box` — бокс: центр, половины размеров по его осям, поворот `hpb` — радианы `(heading, pitch, bank)`;
  `hpb == NULL` — без поворота.
- `draw_arrow` — отрезок и наконечник из 4 линий у `to`; `head` — длина наконечника, `0` — четверть стрелки, но не
  больше 0.5 м.
- `draw_remove` — убрать фигуру; `id == NULL` — убрать **все** фигуры плагина.

Коды:

- `GWP_OK` — фигура задана (убрана).
- `GWP_ERROR_INVALID_ARGUMENT` — плохой `id`; NaN или бесконечность; `radius <= 0`, отрицательный `head`.
- `GWP_ERROR_INVALID_STATE` — нет уровня; лимит фигур: 1024 на всех — все аддоны и Lua вместе (о лимите в логе одна
  строка `! [world_draw] ...` до выгрузки уровня). Тот же код и строка `! [world_draw] ...` — радиус или половина
  размера бокса вне `0..10000`.
- `GWP_ERROR_NOT_FOUND` — у `draw_remove`: такой фигуры нет.

```cpp
// Показать вокруг каждого найденного сталкера кольцо, а от актора к нему - стрелку.
// Вызывается редко (по таймеру), а не каждый кадр: фигуры удерживаются движком сами
void ShowStalkers(const GwpEngineApi* api, const GwpPlugin* self, const GwpObjectId* ids, uint32_t count)
{
    if (!GWP_API_HAS(api, draw_remove)) // фигуры появились в шаге 2026-11-14
        return;

    // Сначала убираем все свои фигуры прошлого раза: сталкеров могло стать меньше,
    // а старые кольца иначе висели бы до выгрузки уровня
    api->draw_remove(self, nullptr);

    float actor[3]{};
    if (!api->object_position(api->actor_id(), actor))
        return;
    actor[1] += 1.f; // стрелку поднимаем над землёй: с проверкой глубины на земле её закроет трава и рельеф

    for (uint32_t i = 0; i < count && i < 16; ++i)
    {
        float p[3]{};
        if (!api->object_position(ids[i], p))
            continue;

        // id - только a-z 0-9 _ . - : номер фигуры кладём в имя, чтобы каждая была отдельной
        const std::string n = std::to_string(i);
        // Кольцо радиусом 1 м, segments = 0 - число сегментов движок подберёт по радиусу.
        // Цвет 0xAARRGGBB: альфа не учитывается, фигуры всегда непрозрачные
        api->draw_circle(self, ("ring." + n).c_str(), p, 1.f, 0xFF00FF00u, 0);
        p[1] += 1.f;
        // head = 0: наконечник - четверть длины стрелки, не больше 0.5 м
        api->draw_arrow(self, ("arrow." + n).c_str(), actor, p, 0xFFFFFF00u, 0.f);
    }
}
```

Фигуры плагина убираются сами при его остановке (выгрузка, падение, `plugin_reload`) и при выгрузке уровня — после
загрузки сейва их нужно задать заново.

## Клавиатура и мышь: input_*

```c
int input_key_down(int dik);
int input_action_down(const char* action);
int input_action_key(const char* action, uint32_t index);
```

Состояние клавиш и кнопок мыши **сейчас** — для плагина, который опрашивает их сам (апдейт, таймер). Сами нажатия
приходят событиями (`on_key_press`, `level_input_on_key_press` и др., см. "[Список событий](../events_list/)").

- `input_key_down` — `1`, пока клавиша зажата. `dik` — код клавиши движка, те же числа, что в Lua-таблице
  `DIK_keys` (в OpenXRay это коды SDL, а не DirectInput), кнопки мыши тоже: `MOUSE_1 = 337` и далее. `0` —
  неизвестный код.
- `input_action_down` — `1`, пока зажата одна из клавиш, назначенных действию. `action` — игровое действие (`"jump"`,
  `"use"` — имена `bind` из `user.ltx`) или действие группы клавиш аддона (`addons.register_key_group`). `0` —
  неизвестное действие.
- `input_action_key` — DIK-код клавиши, назначенной действию: `index 0` — первая клавиша, `1` — вторая. `-1` —
  клавиша не назначена, действие неизвестно.
- Состояние — то, что видит ввод движка: клавиша, зажатая над открытым окном (инвентарь, консоль) или в главном
  меню, тоже читается как зажатая. Плагин, который реагирует на клавиши в мире, сам проверяет состояние игры.
- Своих групп клавиш у плагина нет: зарегистрируйте их из Lua (`addons.register_key_group` в Lua-части аддона) и
  опрашивайте здесь по именам действий `"<группа>.<id>"` — см. "[Свои клавиши плагина: маленькая Lua-часть](#свои-клавиши-плагина-маленькая-lua-часть)".

```cpp
// Режим "показать сталкеров": работает, пока игрок держит клавишу действия группы клавиш аддона.
// Группу "my_addon" с действием "show" регистрирует Lua-часть аддона (addons.register_key_group) - игрок может
// переназначить клавишу в настройках, а плагин узнаёт о ней только по имени действия "<группа>.<id>"
void PollShowKey(const GwpEngineApi* api, const GwpPlugin* self, bool& shown)
{
    // input_action_down смотрит обе назначенные клавиши, вручную перебирать input_action_key не нужно
    const bool held = api->input_action_down("my_addon.show") != 0;
    if (held == shown)
        return; // состояние не изменилось - фигуры трогать незачем
    shown = held;
    if (!held)
        api->draw_remove(self, nullptr); // клавишу отпустили - убираем все свои фигуры
    // при held == true фигуры ставит ShowStalkers (пример выше) по таймеру
}
```

### Свои клавиши плагина: маленькая Lua-часть

Строки в «Управлении» (группы клавиш аддонов) регистрирует только Lua: `addons.register_key_group`. Движок строит
группы заново в каждом Lua-состоянии (новая игра, загрузка сейва): перед `on_load` аддонов он стирает все группы, и
плагин об этом не узнаёт. Поэтому плагину с клавишами нужна маленькая Lua-часть — точка входа `[lua] entry`, которая
в своём `on_load` регистрирует группу. API групп клавиш для самого плагина пока не планируется (решение разработчика
2026-11-15): его добавят, когда появится чисто нативный аддон с клавишами.

```ini
; addon.ltx - у аддона и плагин, и Lua-часть
[addon]
id      = my_tactics
name    = st_my_tactics_name
version = 1.0.0
type    = library

[lua]
entry   = my_tactics_main         ; gamedata\scripts\my_tactics_main.script этого аддона

[plugin]
name    = my_tactics              ; bin/<ОС>/<архитектура>/my_tactics.dll
```

```lua
-- gamedata\scripts\my_tactics_main.script - вся Lua-часть аддона.
-- Событие, которым Lua сообщает плагину о нажатии. Имя начинается с id аддона.
local KEY_EVENT = "my_tactics_key"

function on_load(ctx)
  -- Схема "sI": строка (id действия) и целое (состояние клавиши). Без объявления подписка плагина
  -- не получит ни одного вызова. Повторное объявление в новом Lua-состоянии ничего не ломает.
  event_bus.declare(KEY_EVENT, "sI")

  -- Группа строится заново в каждом Lua-состоянии - регистрируем в каждом on_load.
  addons.register_key_group({
    id = "my_tactics",                         -- имя группы; действия - "my_tactics.hold", "my_tactics.follow"
    title = "st_my_tactics_kg",                -- заголовок в «Управлении» (строки - в text\rus и text\eng)
    actions = {
      -- fn(state): 1 - нажата, 0 - отпущена, 2 - удерживается (зовётся каждый кадр, пока держат).
      -- Плагину отправляем только нажатие: "удерживается" каждый кадр плагину не нужно.
      { id = "hold", label = "st_my_tactics_key_hold", key = "DIK_H", fn = function(state)
        if state == 1 then
          SendScriptCallback(KEY_EVENT, "hold", state)
        end
      end },
      -- Без fn: плагин сам опрашивает клавишу через input_action_down("my_tactics.follow").
      { id = "follow", label = "st_my_tactics_key_follow", key = "DIK_J" },
    },
  })
end
```

```cpp
#include <gwp/gwp.hpp>

class TacticsPlugin : public gwp::Plugin
{
    GwpResult on_init() override
    {
        // Подписка по имени работает и до запуска Lua: шина запомнит имя, а событие объявит Lua-часть.
        subscribe("my_tactics_key", [this](const gwp::EventView& e) {
            if (e.string(0) == "hold")
                order_hold(); // нажата клавиша действия my_tactics.hold
        });
        return GWP_OK;
    }

    // Второй способ - опрос: из своего апдейта или таймера. Имя действия - "<группа>.<id>";
    // input_action_down смотрит обе клавиши, назначенные игроком.
    bool follow_held() const { return api()->input_action_down("my_tactics.follow") != 0; }

    void order_hold() { /* приказ напарникам */ }
};
```

- Нажатия в главном меню и при открытом окне `fn` не получает: база зовёт его только в игре. Опрос
  `input_action_down` видит клавишу всегда — проверяйте состояние игры сами.
- `addon_reload` снимает группу вместе с Lua-частью, новый `on_load` регистрирует её снова; плагин перезагружается
  тем же `addon_reload` и подписывается заново в `on_init`.
- Подробно о группах (режимные клавиши, `key2`, проверка `addons.key_is`) — "[Как сделать: группы клавиш](../../../addons/howto/key_groups/)".

## Отличия от Lua

| | Lua | Plugin API |
|---|---|---|
| время | `level.get_time_days/hours/minutes` — три вызова, каждый раскладывает время заново | `level_time_parts` — один вызов, все поля |
| время уровня | `time_global()` | `level_time_ms()` — то же значение |
| перебор объектов | `level.iterate_online_objects` — проход по всем 65536 id | `level_objects` — по списку живых объектов |
| вершина вне графа | `level.vertex_id` возвращает 4294967296 (обход бага luabind) | `GWP_INVALID_LEVEL_VERTEX` (0xFFFFFFFF) |
| неверная вершина | `level.vertex_position` пишет ошибку в лог и возвращает нулевой вектор | `level_vertex_position` возвращает 0, лог не засоряется |
| луч | классы `ray_pick` / `rq_result` (с полями `normal`, `material`, `material_id`) | `level_ray_pick`; с нормалью и материалом — `level_ray_pick_ex` |
| объекты рядом | перебор всех объектов и расстояние в скрипте | `level_objects_in_radius` — с фильтром класса, ближайшие первыми |
| фигуры в мире | `level.draw_*`: общие `id` всех аддонов, есть `draw_polyline`, `draw_remove_prefix`, `draw_clear`, `draw_count` | `draw_*` плагина: свои `id` (движок добавляет id аддона), `draw_remove(self, NULL)` — все свои; ломаной нет; фигуры уходят вместе с плагином |
| клавиши | события клавиш (`on_key_press` и др.), `bind_to_dik` | `input_key_down`, `input_action_down`, `input_action_key` — опрос; нажатия — событиями |

## Пример

```cpp
#include <gwp/gwp.hpp>
#include <vector>

class WorldPlugin : public gwp::Plugin
{
    GwpResult on_init() override
    {
        // actor_on_spawn: уровень загружен, актор на месте.
        subscribe("actor_on_spawn", [this](const gwp::EventView&) { look_around(); });
        return GWP_OK;
    }

    void look_around()
    {
        if (!api()->level_present())
            return;

        uint32_t t[7] = {};
        if (api()->level_time_parts(t))
            log().info("уровень '{}', время {:02}:{:02}", api()->level_name(), t[3], t[4]);

        const GwpObjectId actor = api()->actor_id();
        float pos[3] = {};
        if (actor == GWP_INVALID_OBJECT_ID || !api()->object_position(actor, pos))
            return;

        // Объекты уровня появляются после актора, поэтому считать их прямо здесь нельзя -
        // в образце это вынесено в таймер на секунду. Ниже показан сам перебор.
        // Снимок id: объект мог исчезнуть, поэтому проверяем каждый перед обращением.
        std::vector<GwpObjectId> ids(api()->level_object_count());
        const uint32_t cap = static_cast<uint32_t>(ids.size());
        // level_objects отвечает, сколько объектов всего, а записывает не больше cap:
        // перебираем меньшее из двух, иначе выйдем за конец массива.
        const uint32_t total = api()->level_objects(ids.data(), cap);
        const uint32_t count = total < cap ? total : cap;
        uint32_t near_actor = 0;
        for (uint32_t i = 0; i < count; ++i)
        {
            float p[3] = {};
            if (ids[i] == actor || !api()->object_exists(ids[i]) || !api()->object_position(ids[i], p))
                continue;
            const float dx = p[0] - pos[0], dy = p[1] - pos[1], dz = p[2] - pos[2];
            if (dx * dx + dy * dy + dz * dz <= 30.f * 30.f)
                ++near_actor;
        }
        log().info("объектов рядом: {}", near_actor);

        // Луч из глаз актора вперёд: что перед ним и на каком расстоянии.
        float dir[3] = {};
        api()->object_direction(actor, dir);
        const float eyes[3] = { pos[0], pos[1] + 1.6f, pos[2] };
        float distance = 0.f;
        GwpObjectId hit = GWP_INVALID_OBJECT_ID;
        if (api()->level_ray_pick(eyes, dir, 50.f, GWP_RAY_ANY, actor, &distance, &hit))
        {
            // hit == GWP_INVALID_OBJECT_ID - это геометрия уровня, а не ошибка.
            log().info("впереди {} на {:.1f} м",
                hit == GWP_INVALID_OBJECT_ID ? "стена" : api()->object_name(hit), distance);
        }
    }
};

GWP_DEFINE_PLUGIN(WorldPlugin)
```

Готовый аддон-образец — `GlobalWar/addons/examples/gw_sample_world`.

## Функции группы

| Функция | Поток | Описание |
|---|---|---|
| `level_present()` | главный | загружен ли уровень |
| `level_name()` | главный | имя уровня; `NULL` без уровня |
| `level_time_parts(out[7])` | главный | год, месяц, день, час, минута, секунда, мс |
| `level_time_ms()` | главный | `time_global()` Lua: миллисекунды уровня; `0` без уровня |
| `level_object_count()` | главный | сколько онлайн-объектов на уровне |
| `level_objects(out, max)` | главный | id объектов; возвращает, сколько их всего (записано не больше `max`) |
| `level_vertex_at_position(xyz)` | главный | вершина AI-графа под позицией |
| `level_vertex_valid(vertex)` | главный | существует ли вершина |
| `level_vertex_position(vertex, out)` | главный | позиция вершины |
| `level_vertex_in_direction(vertex, dir, distance)` | главный | самая дальняя вершина в направлении |
| `level_ray_pick(from, dir, distance, targets, ignore, out_distance, out_object)` | главный | во что попадёт луч |
| `level_ray_pick_ex(from, dir, distance, targets, ignore, out_distance, out_object, out_normal, out_material)` | главный | луч и поверхность попадания: нормаль и игровой материал |
| `level_material_name(material)` | главный | имя игрового материала по индексу |
| `level_high_cover_in_direction(vertex, dir)` | главный | высокое укрытие вершины в направлении, `0..1`, `-1` — нет |
| `level_low_cover_in_direction(vertex, dir)` | главный | низкое укрытие вершины в направлении, `0..1`, `-1` — нет |
| `level_objects_in_radius(center, radius, class_id, out, cap)` | главный | онлайн-объекты в радиусе, ближайшие первыми; возвращает, сколько подошло всего |
| `draw_line(self, id, a, b, color)` | главный | отладочный отрезок в мире |
| `draw_circle(self, id, center, radius, color, segments)` | главный | горизонтальная окружность |
| `draw_sphere(self, id, center, radius, color)` | главный | сфера тремя окружностями |
| `draw_box(self, id, center, half, hpb, color)` | главный | повёрнутый бокс |
| `draw_arrow(self, id, from, to, color, head)` | главный | стрелка |
| `draw_remove(self, id)` | главный | убрать фигуру плагина; `id == NULL` — все |
| `input_key_down(dik)` | главный | `1`, пока клавиша (кнопка мыши) зажата |
| `input_action_down(action)` | главный | `1`, пока зажата клавиша действия |
| `input_action_key(action, index)` | главный | DIK-код клавиши действия; `-1` — нет |

Функции — в конце `GwpEngineApi`, версия 0.1. Проверка наличия группы: `GWP_API_HAS(api, level_ray_pick)`. `level_time_ms` добавлена позже основной группы: её наличие проверяйте отдельно, `GWP_API_HAS(api, level_time_ms)`. `level_high_cover_in_direction` и `level_low_cover_in_direction` объявлены ещё позже — `GWP_API_HAS(api, level_low_cover_in_direction)`. `level_ray_pick_ex` и `level_material_name` — позже, `GWP_API_HAS(api, level_material_name)`. `level_objects_in_radius`, `draw_*` и `input_*` — шаг 2026-11-14 (группа plugin), `GWP_API_HAS(api, task_async)`: в этом шаге движок даёт все функции или ни одной (см. "[Версии и совместимость](../versioning/)").
