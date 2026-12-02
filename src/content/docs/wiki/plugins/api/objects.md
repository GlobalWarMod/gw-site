---
title: "Plugin API: игровые объекты"
description: "Запросы к онлайн-объектам по id: секция, имя, класс, модель, позиция, жив ли. Всё, кроме objecthit, — только чтение. Id объектов плагин получает из аргументов событий…"
sidebar:
  label: "Игровые объекты"
  order: 46
importedUpdated: 2026-11-18
---

Группа доступна с версии **0.1**.

Запросы к онлайн-объектам по id: секция, имя, класс, модель, позиция, жив ли. Всё, кроме `object_hit`, — только чтение. Id объектов плагин получает из аргументов событий (`GWP_T_OBJECT`, см. "[События](../events/)") или от `actor_id`.

## Общие правила

- Функции работают с **онлайн-объектами** текущего уровня — теми, что в Lua доступны как `game_object`. Серверные объекты ALife (`GWP_T_SERVER_OBJECT`, офлайн-НПС, отряды, смарт-террейны) этими функциями не находятся — для них группа "[Серверные объекты](../alife/)".
- Если уровня нет (главное меню, загрузка до спавна объектов) или объекта с таким id сейчас нет онлайн, функции чтения возвращают `0` / `NULL` / `GWP_INVALID_OBJECT_ID` / `GWP_INVALID_LEVEL_VERTEX`, а `object_hit` — `GWP_ERROR_NOT_FOUND`. Это обычный ответ, а не ошибка.
- `GWP_INVALID_OBJECT_ID` на входе всегда даёт ответ «нет объекта».
- Только главный поток. С другого потока функции ничего не делают и возвращают тот же ответ «нет объекта», без сообщения в логе. Исключения — `object_visual`, `object_level_vertex`, `object_bone_position`, `object_parent` и `object_death_time`: они пишут `! [objects] <функция> called outside the main thread, ignored`. `object_hit` возвращает `GWP_ERROR_NOT_MAIN_THREAD` и пишет строку с id плагина: `! [plugin:<id аддона>] [objects] object_hit called outside the main thread, ignored`.
- Строки (`object_section`, `object_name`, `object_visual`) принадлежат движку и живут, пока объект онлайн. Нужно сохранить надолго — копируйте в свою `std::string`.
- Id принадлежит объекту, пока тот существует; после удаления объекта id может достаться новому объекту. Объект, ушедший в офлайн, этими функциями не находится, пока снова не выйдет в онлайн. Запомненный id перед использованием проверяйте (`object_exists`, `object_section`).

Функции чтения не принимают `self`: ответ не зависит от того, какой плагин спрашивает. `object_hit` меняет игру и принимает `self` первым аргументом — по нему отказанный вызов в логе называет плагин (правило "[Изменение игры и коды ошибок](../conventions/#изменение-игры-и-коды-ошибок)").

Ещё две функции с префиксом `object_` описаны на страницах своих групп: `object_set_tip_text` (подсказка над прицелом использования у любого онлайн-объекта, принимает `self`) — "[Состояние НПС](../npc/#разговорные-вызовы-character_enable_talk-и-другие)", `object_game_vertex` (вершина глобального графа объекта) — "[Движение и тело НПС](../npc_body/)".

## object_exists

```c
int object_exists(GwpObjectId id);
```

Ненулевое значение, если онлайн-объект с таким id есть на уровне.

```cpp
// Проверяем, что НПС, которого мы запомнили раньше, всё ещё онлайн,
// прежде чем что-то о нём спрашивать.
if (!api->object_exists(g_tracked_npc))
{
    g_tracked_npc = GWP_INVALID_OBJECT_ID; // объект ушёл в офлайн или удалён - забываем его
    return;
}
```

## object_section

```c
const char* object_section(GwpObjectId id);
```

Секция объекта в конфигах (`ltx`), например `"stalker_bandit_1"` или `"wpn_ak74"`. `NULL`, если объекта нет.

```cpp
// Секция - основной способ узнать, "что это за объект" с точки зрения конфигов.
const char* section = api->object_section(item_id);
if (section == nullptr)
    return; // объекта нет онлайн

// Строка живёт, пока объект онлайн. Сохраняем копию, если она нужна позже (например, после смерти НПС).
std::string saved_section = section;

// Сравнение с известной секцией: strcmp, потому что это C-строка.
if (std::strcmp(section, "medkit") == 0)
{
    // ... реакция на аптечку ...
}
```

## object_name

```c
const char* object_name(GwpObjectId id);
```

Уникальное имя объекта на уровне (в Lua — `obj:name()`), например `"esc_bandit_12345"`. `NULL`, если объекта нет.

```cpp
// Имя удобно для логов: по нему объект легко найти в логе игры и в Lua-отладке.
const char* name = api->object_name(npc_id);
g_log.info("npc {}: {}", npc_id, name ? name : "?"); // "?" - объекта уже нет онлайн
```

## object_class_id

```c
uint32_t object_class_id(GwpObjectId id, char* out, uint32_t cap);
```

Класс объекта **текстом**, до 8 символов: тот, под которым движок зарегистрировал класс, — значение `class` в ltx-секции объекта и третий аргумент `cs_register` в `class_registrator.script`. Например, `"AI_STL_S"` — сталкер, `"SM_DOG_S"` — слепой пёс, `"AI_RAT"` — крыса. Это форма, которую принимает `binder_register` (группа "[Биндеры объектов](../binders/)").

- Текст без концевых пробелов, которыми движок дополняет короткий id до 8 символов: `"AI_RAT"`, а не `"AI_RAT  "`.
- Копируется в `out` с завершающим нулём и обрезается до `cap - 1` символов. Возвращает **полную** длину текста без нуля, как все функции API, которые заполняют буфер (правило "[Имена функций](../conventions/#имена-функций)"). Буфер размера `GWP_CLASS_ID_SIZE` (9 байт: 8 символов и ноль) вмещает любой id класса, поэтому одного вызова достаточно.
- `0` (и пустая строка в `out`) — объекта нет онлайн. `out` может быть `NULL` при `cap == 0`: так узнают только длину.
- Текст один и тот же в любой сборке и с любым набором модов. Числового `clsid` (`obj:clsid()` в Lua) в Plugin API нет: это индекс в списке классов фабрики, и он сдвигается, когда классы добавляются. Функция `object_clsid`, которая отдавала это число, удалена до релиза 1.0 — класс объекта узнают только через `object_class_id`.
- Класс серверного объекта, в том числе офлайн, в той же форме даёт `alife_object_class_id` группы "[Серверные объекты](../alife/)".

```cpp
// Класс объекта текстом: сравнивать можно с константой прямо в коде, ничего узнавать заранее не нужно.
// GWP_CLASS_ID_SIZE вмещает любой id класса с завершающим нулём, поэтому обрезки не бывает
// и повторный вызов с буфером побольше не нужен.
char cls[GWP_CLASS_ID_SIZE];
if (api->object_class_id(id, cls, sizeof(cls)) == 0)
    return;                                        // объекта нет онлайн, cls - пустая строка
const bool is_stalker = std::strcmp(cls, "AI_STL_S") == 0;
```

## object_visual

```c
const char* object_visual(GwpObjectId id);
```

Модель (визуал) объекта — то, что в Lua возвращает `obj:get_visual_name()`, например `"dynamics\box\box_wood_01"`. `NULL`, если объекта нет онлайн. Строка живёт, пока объект онлайн.

По визуалу скрипт `axr_npc_vs_box.script` (и его натив в `gw_npc`) узнаёт деревянный ящик, который НПС может разбить.

```cpp
// Ящик ли это: сравниваем модель с известными, как is_box в axr_npc_vs_box.script.
const char* visual = api->object_visual(id);
const bool is_box = visual != nullptr &&
    (std::strcmp(visual, "dynamics\\box\\box_wood_01") == 0 || std::strcmp(visual, "dynamics\\box\\box_wood_02") == 0);
```

## object_position

```c
int object_position(GwpObjectId id, float out_xyz[3]);
```

Записывает в `out_xyz` мировые координаты объекта (x, y, z) и возвращает ненулевое значение. Если объекта нет или `out_xyz == NULL`, возвращает `0` и массив не трогает.

```cpp
float actor_pos[3];               // сюда движок запишет координаты актора
float npc_pos[3];                 // и координаты НПС
if (!api->object_position(api->actor_id(), actor_pos) || !api->object_position(npc_id, npc_pos))
    return;                       // кого-то из двоих нет онлайн: сравнивать нечего

// Расстояние между актором и НПС. Координаты в метрах, ось y направлена вверх.
const float dx = npc_pos[0] - actor_pos[0];
const float dy = npc_pos[1] - actor_pos[1];
const float dz = npc_pos[2] - actor_pos[2];
const float distance = std::sqrt(dx * dx + dy * dy + dz * dz);
```

## object_direction

```c
int object_direction(GwpObjectId id, float out_xyz[3]);
```

Записывает в `out_xyz` направление взгляда объекта — единичный вектор, тот же, что `game_object:direction()` в Lua, — и возвращает ненулевое значение. Например, чтобы пустить от объекта луч вперёд через `level_ray_pick`. Если объекта нет онлайн или `out_xyz == NULL`, возвращает `0` и массив не трогает. Функция объявлена позже основной группы, проверка наличия — `GWP_API_HAS(api, object_direction)`.

## object_is_alive

```c
int object_is_alive(GwpObjectId id);
```

Ненулевое значение, если объект — живое существо (сталкер, монстр, актор) и он жив. Для мёртвых, для объектов, которые не бывают живыми (предметы, физобъекты), и для отсутствующих объектов — `0`.

```cpp
// 0 не отличает "мёртв" от "не существо" и от "нет объекта". Если это важно, спрашиваем по отдельности.
if (!api->object_exists(id))
    return;                            // объекта нет онлайн
if (api->object_is_alive(id))
{
    // ... живое существо ...
}
else
{
    // ... труп или предмет: различайте по object_class_id ...
}
```

## actor_id

```c
GwpObjectId actor_id(void);
```

Id актора (игрока), если уровень загружен и актор существует, иначе `GWP_INVALID_OBJECT_ID`. Тот же id приходит в событиях `actor_on_spawn` и `actor_on_destroy`.

```cpp
// Отличаем актора от НПС среди аргументов события, например в npc_on_hit_callback(obj, amount, dir, who, bone).
const gwp::EventView event(raw);
const GwpObjectId who = event.object(3);  // кто нанёс хит; GWP_INVALID_OBJECT_ID, если там не game_object
if (who != GWP_INVALID_OBJECT_ID && who == api->actor_id())
{
    // ... НПС получил урон от игрока ...
}
```

## object_level_vertex

```c
uint32_t object_level_vertex(GwpObjectId id);
```

Вершина AI-графа, которую движок держит за объектом, — `obj:level_vertex_id()` в Lua. Это не обязательно вершина под текущей позицией: ту даёт `level_vertex_at_position(xyz)` группы "[Уровень и мир](../level/#вершины-ai-графа)". `GWP_INVALID_LEVEL_VERTEX`, если объекта нет онлайн. Вершину глобального графа того же объекта даёт `object_game_vertex` группы "[Движение и тело НПС](../npc_body/)".

Суффикса `_id`, как у Lua-метода, в имени нет: функция, которая отвечает вершину чего-то, оканчивается на `_level_vertex` / `_game_vertex` (правило "[Имена функций](../conventions/#имена-функций)").

Менеджер состояний берёт её, чтобы отправить НПС к ближайшей доступной вершине (`state_mgr.script`) и выбрать смарт-укрытие (`state_mgr_smartcover.script`).

## object_hit

```c
GwpResult object_hit(const GwpPlugin* self, GwpObjectId id, const GwpHit* hit);

typedef struct GwpHit
{
    uint32_t size;       /* sizeof(GwpHit) плагина */
    uint32_t hit_type;   /* GWP_HIT_* */
    GwpObjectId who;     /* кто бьёт */
    uint16_t reserved;   /* 0 */
    float power;
    float impulse;
    float direction[3];
    const char* bone;
} GwpHit;
```

Хит `hit` по онлайн-объекту `id` — `obj:hit(h)` в Lua с заполненным `hit()`. `self` — хэндл плагина из `gwp_plugin_init`: функция меняет игру, и по нему отказ в логе называет плагин. Поля `GwpHit`:

| Поле | Поле `hit()` в Lua |
|---|---|
| `size` | нет: `sizeof(GwpHit)` заголовка, с которым собран плагин |
| `hit_type` | `h.type`, `GWP_HIT_*` (таблица ниже) |
| `who` | `h.draftsman` — кто бьёт, онлайн-объект; для хита себе — сам `id` |
| `reserved` | нет: всегда `0` |
| `power` | `h.power`, конечное число |
| `impulse` | `h.impulse`, конечное число |
| `direction` | `h.direction` — конечный ненулевой вектор |
| `bone` | `h:bone(name)`; `NULL` или `""` — кость `0` |

Структуру **обнуляйте целиком** (`GwpHit hit{};`) и ставьте `size = sizeof(GwpHit)`. Движок читает `min(hit->size, sizeof(GwpHit))` байт своей версии: поля, которые добавит следующая версия, у плагина, собранного раньше, считаются нулями. `size` меньше `GWP_HIT_MIN_SIZE` (размер структуры первой версии, до конца поля `bone`) и ненулевой `reserved` — отказ.

Хит уходит сетевым событием `GE_HIT`, как из Lua: объект получает его не сразу, а когда движок разбирает события. Имя кости не проверяется: движок ищет его в скелете так же, как для Lua.

| Возврат | Когда |
|---|---|
| `GWP_OK` | хит отправлен |
| `GWP_ERROR_NOT_MAIN_THREAD` | вызов не с главного потока |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL`, `hit == NULL`, `hit->size` меньше `GWP_HIT_MIN_SIZE`, `reserved != 0`, `hit_type` больше `GWP_HIT_PHYSIC_STRIKE`, нулевое или не конечное `direction`, не конечные `power` или `impulse`, имя кости у объекта без скелета |
| `GWP_ERROR_NOT_FOUND` | нет онлайн-объекта `id` или `who` |

Метод движка под `obj:hit(h)` без `draftsman` останавливается на проверке `Where is hit initiator??!` (в релизной сборке — обращается по пустому указателю), а имя кости ищет в скелете, не проверяя, что скелет есть; функция в этих случаях отказывает заранее.

| Константа | Значение | Lua |
|---|---|---|
| `GWP_HIT_BURN` | 0 | `hit.burn` |
| `GWP_HIT_SHOCK` | 1 | `hit.shock` |
| `GWP_HIT_CHEMICAL_BURN` | 2 | `hit.chemical_burn` |
| `GWP_HIT_RADIATION` | 3 | `hit.radiation` |
| `GWP_HIT_TELEPATIC` | 4 | `hit.telepatic` |
| `GWP_HIT_WOUND` | 5 | `hit.wound` |
| `GWP_HIT_FIRE_WOUND` | 6 | `hit.fire_wound` |
| `GWP_HIT_STRIKE` | 7 | `hit.strike` |
| `GWP_HIT_EXPLOSION` | 8 | `hit.explosion` |
| `GWP_HIT_WOUND_2` | 9 | нет в таблице Lua (второй удар ножом) |
| `GWP_HIT_LIGHT_BURN` | 10 | `hit.light_burn` |
| `GWP_HIT_PHYSIC_STRIKE` | 11 | `hit.physic_strike` |

Числа — те же, что у движка и у таблицы `hit` в Lua: их можно передавать без перевода. Значения заморожены; `hit_type` больше `GWP_HIT_PHYSIC_STRIKE` функция отвергает с `GWP_ERROR_INVALID_ARGUMENT` — тип, который добавит следующая версия, старый движок не истолкует по-своему (правило "[Значения констант](../conventions/#значения-констант)").

```cpp
// Хит себе, как в state_mgr_animation.script (поле sh анимации): h.type = hit.wound, h.impulse = 200,
// h.draftsman = self.npc. dir - направление хита, посчитанное заранее (в Lua - повёрнутое направление НПС).
// self - хэндл плагина из gwp_plugin_init: object_hit меняет игру, и отказ в логе назовёт наш плагин.
const float dir[3] = { 1.0f, 0.0f, 0.0f };

GwpHit hit{};                   // обнуляем всё: reserved и поля, которые мы не задаём, должны быть 0
hit.size = sizeof(GwpHit);        // размер структуры нашего заголовка: движок прочтёт столько, сколько знает сам
hit.hit_type = GWP_HIT_WOUND;     // h.type = hit.wound
hit.who = npc;                    // h.draftsman: хит себе - бьёт сам НПС (без бьющего движок хит не примет)
hit.power = power;                // h.power - сила, посчитанная заранее
hit.impulse = 200.0f;             // h.impulse
hit.direction[0] = dir[0];        // h.direction: конечный ненулевой вектор, иначе отказ
hit.direction[1] = dir[1];
hit.direction[2] = dir[2];
hit.bone = nullptr;               // без h:bone(): кость 0

const GwpResult r = api->object_hit(self, npc, &hit);
if (r == GWP_ERROR_NOT_FOUND)
    return;                       // НПС уже не онлайн - обычная ситуация, не ошибка
if (r != GWP_OK)
    g_log.error("object_hit({}) failed: {}", npc, r); // INVALID_ARGUMENT / NOT_MAIN_THREAD - ошибка в коде плагина
```

## object_bone_position

```c
int object_bone_position(GwpObjectId id, const char* bone, float out_xyz[3]);
```

Мировая позиция кости онлайн-объекта — `obj:bone_position(bone)` в Lua, например `"bip01_head"` у НПС. Считается так же, как в Lua: матрица кости модели, какой движок посчитал её последний раз, умноженная на матрицу объекта. `NULL` или `""` — корневая кость, как пустое имя в Lua.

Возвращает `1` и координаты в `out_xyz`. `0`, и массив не меняется: объекта нет онлайн, у него нет скелета (у Lua-метода тогда обращение по пустому указателю), в скелете нет такой кости (Lua тогда читает за концом списка костей), `out_xyz == NULL`.

```cpp
// Куда целиться или откуда смотреть: голова НПС, а если кости нет - позиция объекта плюс рост.
float head[3];
if (!api->object_bone_position(npc, "bip01_head", head) && api->object_position(npc, head))
    head[1] += 1.7f;
```

## object_parent

```c
GwpObjectId object_parent(GwpObjectId id);
```

Онлайн-объект, в котором лежит этот, — `obj:parent()` в Lua: владелец предмета в инвентаре (сталкер, актор, ящик). `GWP_INVALID_OBJECT_ID` — у объекта нет родителя (лежит в мире) или объекта нет онлайн.

```cpp
// Предмет из визуальной памяти, который уже кто-то подобрал, - не цель для сбора.
if (api->object_parent(item) != GWP_INVALID_OBJECT_ID)
    return; // в чьём-то инвентаре
```

## object_death_time

```c
uint32_t object_death_time(GwpObjectId id);
```

Когда существо умерло — `obj:death_time()` в Lua, в базе `level_time_ms()` (группа "[Уровень и мир](../level/#время-уровня-level_time_ms)"): сколько прошло — `level_time_ms() - object_death_time(id)`. Существо, которое вышло в онлайн уже мёртвым (загрузка сейва, труп пришёл из офлайна), получает время своего выхода в онлайн, а не настоящей смерти: у Lua то же.

`0` — существо живо, или объект не онлайн-существо (сталкер, монстр, актор). Lua-метод у объекта, который не существо, пишет ошибку скрипта и тоже возвращает `0`.

```cpp
// Свежий труп: умер меньше минуты назад.
const uint32_t died = api->object_death_time(id);
const bool fresh_corpse = died != 0 && api->level_time_ms() - died < 60000;
```

## Пример: отчёт о смерти НПС

```cpp
#include <gwp/gwp.hpp>

#include <cmath>   // std::sqrt
#include <string>  // std::string - копии строк движка

namespace
{
struct PluginState
{
    const GwpEngineApi* api = nullptr;
    const GwpPlugin* self = nullptr;
    gwp::Logger log;
};
PluginState g_state;

// npc_on_death_callback(victim, who). Внимание: у события два источника (см. events_list.md):
// при онлайн-смерти аргументы - game_object (GWP_T_OBJECT), при офлайн-смерти лидера фракции - серверные
// объекты (GWP_T_SERVER_OBJECT). Функции objects работают только с онлайн-объектами, поэтому второй случай
// отсеивается автоматически: event.object() вернёт GWP_INVALID_OBJECT_ID.
void GWP_CALL on_npc_death(void* user, const GwpEvent* raw)
{
    auto* s = static_cast<PluginState*>(user);
    const gwp::EventView event(raw);

    const GwpObjectId victim = event.object(0);  // жертва
    const GwpObjectId killer = event.object(1);  // убийца; может быть не game_object
    if (victim == GWP_INVALID_OBJECT_ID)
        return;                                  // не онлайн-смерть - пропускаем

    // Секцию и имя копируем в std::string сразу: строки движка живут, пока объект онлайн,
    // а труп может скоро исчезнуть.
    const char* section = s->api->object_section(victim);
    const char* name = s->api->object_name(victim);
    const std::string victim_section = section ? section : "?";
    const std::string victim_name = name ? name : "?";

    // Убил ли игрок?
    const bool by_actor = killer != GWP_INVALID_OBJECT_ID && killer == s->api->actor_id();

    // Расстояние до актора в момент смерти (если оба онлайн).
    float victim_pos[3];
    float actor_pos[3];
    float distance = -1.0f;                      // -1: посчитать не удалось
    if (s->api->object_position(victim, victim_pos) && s->api->object_position(s->api->actor_id(), actor_pos))
    {
        const float dx = victim_pos[0] - actor_pos[0];
        const float dy = victim_pos[1] - actor_pos[1];
        const float dz = victim_pos[2] - actor_pos[2];
        distance = std::sqrt(dx * dx + dy * dy + dz * dz);
    }

    s->log.info("{} ({}) died{}, {:.1f} m from actor", victim_name, victim_section,
        by_actor ? " by actor" : "", distance);
}
} // namespace

// В gwp_plugin_init:
//   api->event_subscribe(self, "npc_on_death_callback", &on_npc_death, &g_state);
```

## Функции группы

| Функция | Поток | Нет объекта |
|---|---|---|
| `object_exists(id)` | главный | `0` |
| `object_section(id)` | главный | `NULL` |
| `object_name(id)` | главный | `NULL` |
| `object_class_id(id, out, cap)` | главный | `0`, `out` — пустая строка |
| `object_visual(id)` | главный | `NULL` |
| `object_position(id, out_xyz)` | главный | `0`, `out_xyz` не меняется |
| `object_direction(id, out_xyz)` | главный | `0`, `out_xyz` не меняется |
| `object_is_alive(id)` | главный | `0` |
| `actor_id()` | главный | `GWP_INVALID_OBJECT_ID` |
| `object_level_vertex(id)` | главный | `GWP_INVALID_LEVEL_VERTEX` |
| `object_hit(self, id, hit)` | главный | `GWP_ERROR_NOT_FOUND` |
| `object_bone_position(id, bone, out_xyz)` | главный | `0`, `out_xyz` не меняется |
| `object_parent(id)` | главный | `GWP_INVALID_OBJECT_ID` |
| `object_death_time(id)` | главный | `0` |

Функции — в конце `GwpEngineApi`, версия 0.1. Проверка наличия: `GWP_API_HAS(api, actor_id)`; `object_visual` — `GWP_API_HAS(api, object_visual)`; `object_class_id` — `GWP_API_HAS(api, object_class_id)`; `object_level_vertex` и `object_hit` — `GWP_API_HAS(api, object_hit)`; `object_bone_position`, `object_parent` и `object_death_time` — `GWP_API_HAS(api, object_death_time)`; `object_direction` — `GWP_API_HAS(api, object_direction)`. Константы: `GWP_HIT_*`, `GWP_HIT_MIN_SIZE`, `GWP_CLASS_ID_SIZE`; структура `GwpHit`.
