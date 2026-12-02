---
title: "Plugin API: биндеры объектов"
description: "Биндер — набор колбэков плагина на жизнь каждого онлайн-объекта, чей класс или секция подходят под условие: объект появился на уровне, обновился планировщиком, ушёл в офлайн.…"
sidebar:
  label: "Биндеры объектов"
  order: 54
importedUpdated: 2026-11-18
---

Группа доступна с версии **0.1**.

Биндер — набор колбэков плагина на жизнь каждого онлайн-объекта, чей класс или секция подходят под условие: объект появился на уровне, обновился планировщиком, ушёл в офлайн. Это нативный аналог Lua-биндера (`script_binding` в ltx, `bind_stalker.script`, `motivator_binder` в `xr_motivator.script` с `reinit` / `net_spawn` / `net_destroy` / `update`), но он живёт **рядом** с Lua-биндером, а не вместо него: `script_binding` в конфигах не меняется, Lua-биндер объекта работает как раньше.

C++-плагину на `gwp::Plugin` проще: класс `gwp::Binder` с виртуальными методами `on_reinit` / `on_spawn` / `on_destroy` / `on_update` (и `saves_state` / `on_save` / `on_load` для состояния объекта в сейве) и `bind(class_id, section_mask, binder)` — см. "[Через gwp::Plugin](#через-gwpplugin)". Функции движка ниже описаны как справочник.

## Как это устроено

- Плагин вызывает `binder_register` с условием (класс объекта и/или маска секции) и таблицей колбэков `GwpBinderVTable`. Движок копирует таблицу и возвращает `GwpBinderId`.
- Условие проверяется один раз для каждого объекта — при его спавне (для уже онлайн-объектов — при регистрации биндера). Подошёл — объект «прикреплён» к биндеру и получает его колбэки до ухода в офлайн.
- Объекты передаются по id (`GwpObjectId`). Внутри объекта движка ничего не хранится; состояние по объектам плагин держит у себя (например, `std::unordered_map<GwpObjectId, State>`) и чистит его в `on_destroy`.
- К одному объекту может быть прикреплено сколько угодно биндеров разных плагинов. В каждой точке первым отрабатывает Lua-биндер объекта, затем биндеры плагинов в порядке слотов движка (кроме `on_destroy`, см. ниже). Обычно это порядок регистрации, но слот, освобождённый `binder_unregister`, занимает следующий зарегистрированный биндер, и тот вызывается раньше биндеров, зарегистрированных до него.
- Обновления приходят не по одному на объект, а **пачкой**: один вызов `on_update` на биндер за кадр с массивом `{id, dt_ms}`.
- Все колбэки вызываются на главном потоке. Любой из них может быть `NULL`.

## Кого биндер видит: класс и маска секции

```c
GwpBinderId binder_register(const GwpPlugin* self, const char* class_id, const char* section_mask,
                            const GwpBinderVTable* vtable, void* user);
```

Условие — два аргумента, `NULL` (или пустая строка) означает «любой». Хотя бы один из двух обязателен; если заданы оба, объект должен подходить под оба.

**`class_id`** — класс объекта **текстом**, до 8 символов: тот, под которым движок регистрирует класс. Это значение `class` в ltx-секции объекта (`class = AI_STL_S` в `m_person.ltx`) и третий аргумент `cs_register` в `GlobalWar/gamedata/scripts/class_registrator.script`. Сравнение точное, регистр как в конфигах (там заглавные). Число `obj:clsid()` из Lua сюда не подходит: это индекс в списке классов фабрики, он меняется от набора модов.

| Класс | Кто это | Где зарегистрирован |
|---|---|---|
| `AI_STL_S` | сталкер (НПС) | `class_registrator.script`, `creatures/m_person.ltx` |
| `S_ACTOR` | актор в одиночной игре | `class_registrator.script`, `creatures/actor.ltx` |
| `SMRTTRRN` | смарт-террейн | `class_registrator.script`, `system.ltx` |
| `SM_RAT`, `SM_DOG_P`, `SM_DOG_F`, `SM_DOG_S`, `SM_BLOOD`, `SM_BOARW`, `SM_FLESH`, `SM_P_DOG`, `SM_BURER`, `SM_CAT_S`, `SM_CHIMS`, `SM_CONTR`, `SM_IZLOM`, `SM_POLTR`, `SM_GIANT`, `SM_ZOMBI`, `SM_SNORK`, `SM_TUSHK` | монстры (крыса (`CTushkano`), пси-собака, фантом пси-собаки, слепой пёс, кровосос, кабан, плоть, псевдособака, бюрер, кошка, химера, контролёр, излом, полтергейст, псевдогигант, зомби, снорк, тушкан) | `class_registrator.script` |

`O_ACTOR` — встроенный класс актора движка; в GlobalWar он используется только в мультиплеере (`mp/mp_actor.ltx`). Класс любого другого объекта: `object_class_id(id, out, cap)` (группа "[Игровые объекты](../objects/#object_class_id)") у онлайн-объекта или строка `class` в его ltx-секции. Короткий id движок дополняет пробелами до 8 символов, поэтому для `binder_register` (и фильтра `alife_objects`) `"S_ACTOR"` и `"S_ACTOR "` — один и тот же класс. `object_class_id` же всегда отдаёт текст без пробелов в конце: сравнивайте его с `"S_ACTOR"`, `strcmp` с `"S_ACTOR "` не совпадёт.

**`section_mask`** — маска ltx-секции объекта (`object_section`): `*` — любая последовательность символов, в том числе пустая; `?` — ровно один символ; регистр не важен (секции ltx регистронезависимы). Классов символов (`[abc]`) нет. Примеры: `"wpn_*"` — всё оружие, `"stalker_bandit_?"` — секции с одним символом после подчёркивания, `"sim_default_*"` — НПС симуляции. Длина маски — до 64 символов.

## Жизненный цикл: колбэки

```c
typedef struct GwpBinderVTable
{
    uint32_t size;     /* sizeof(GwpBinderVTable) плагина: поля могут добавляться в следующих версиях */
    uint32_t reserved; /* 0, иначе binder_register откажет */
    void(GWP_CALL* on_reinit)(void* user, GwpObjectId id);
    void(GWP_CALL* on_spawn)(void* user, GwpObjectId id, const char* section);
    void(GWP_CALL* on_destroy)(void* user, GwpObjectId id);
    void(GWP_CALL* on_update)(void* user, uint32_t count, const GwpBinderUpdate* updates, uint32_t stride);
    uint32_t(GWP_CALL* on_save)(void* user, GwpObjectId id, void* out, uint32_t cap);
    void(GWP_CALL* on_load)(void* user, GwpObjectId id, const void* data, uint32_t size);
} GwpBinderVTable;

#define GWP_BINDER_VTABLE_MIN_SIZE /* offsetof(GwpBinderVTable, on_save): таблица до on_update включительно */
#define GWP_BINDER_SAVE_MAX_SIZE 65536u /* предел on_save для одного объекта */
```

Структуру обнулите, заполните `size = sizeof(GwpBinderVTable)` и нужные колбэки; остальные оставьте `NULL`. `user` — указатель из `binder_register`, приходит в каждый колбэк. `reserved` должен быть `0`. `on_save` и `on_load` — сохранение состояния объекта в сейв, см. "[Состояние объекта в сейве](#состояние-объекта-в-сейве)".

| Колбэк | Когда приходит | Что важно |
|---|---|---|
| `on_reinit(user, id)` | объект сброшен перед спавном (`reinit` движка), сразу после `reinit` Lua-биндера | всегда раньше `on_spawn` того же объекта. Объектам, которые были онлайн на момент регистрации биндера, не приходит |
| `on_spawn(user, id, section)` | объект онлайн: `net_spawn` Lua-биндера уже прошёл | `section` — ltx-секция объекта, строка живёт, пока объект онлайн. Объект, который был онлайн при регистрации, получает `on_spawn` сразу, внутри `binder_register`; объект, чей `net_Spawn` ещё идёт (биндер зарегистрирован из `on_reinit` или `npc_on_net_spawn`), — по завершении своего спавна |
| `on_update(user, count, updates, stride)` | раз в кадр после прохода планировщика, только если есть хотя бы одна запись | одна пачка на биндер: все его объекты, обновлённые планировщиком с прошлого вызова; записи идут с шагом `stride` байт. См. "[Пачка обновлений](#пачка-обновлений-и-троттлинг)" |
| `on_destroy(user, id)` | объект уходит в офлайн: **до** `net_destroy` Lua-биндера (`db.storage` объекта ещё есть) | последний вызов для этого id. Приходит и из `binder_unregister` — для каждого прикреплённого объекта |
| `on_save(user, id, out, cap)` | запись сейва (для каждого прикреплённого онлайн-объекта) и прямо перед `on_destroy` | вернуть размер состояния объекта в байтах, `0` — хранить нечего |
| `on_load(user, id, data, size)` | перед `on_spawn` (после `on_reinit`), если для объекта сохранено состояние | приходит один раз; `data` живёт до возврата |

Порядок для одного объекта: `on_reinit` → `on_load` (если есть сохранённое состояние) → `on_spawn` → пачки `on_update`, пока объект в планировщике → `on_save` → `on_destroy`. `on_destroy` приходит только тем объектам, которым пришёл `on_spawn`; объект, чей спавн не удался, не получает ни того, ни другого.

После `on_destroy` id свободен: следующий объект с тем же id — это другой объект, и он начнёт с `on_reinit` / `on_spawn`. Поэтому состояние по id удаляйте в `on_destroy`, а не храните «до следующего спавна».

Все колбэки — на главном потоке, в том же вызове движка, что и Lua-биндер (спавн и уничтожение объекта — внутри `net_Spawn` / `net_Destroy`). Из колбэка можно вызывать `binder_register` и `binder_unregister`, в том числе снять свой же биндер: движок удалит его после выхода из колбэка. Исключение — `on_save` во время записи сейва: там оба вызова отклоняются (см. "[Состояние объекта в сейве](#состояние-объекта-в-сейве)").

## Пачка обновлений и троттлинг

```c
typedef struct GwpBinderUpdate
{
    GwpObjectId id;    /* объект */
    uint16_t reserved;
    uint32_t dt_ms;    /* миллисекунды с предыдущего планового обновления объекта */
} GwpBinderUpdate;
```

- Во время прохода планировщика объектов движок собирает запись `{id, dt_ms}` для каждого прикреплённого объекта, чей `shedule_Update` дошёл до вызова биндера. После прохода, на том же потоке, каждый биндер получает один `on_update` со всеми своими записями. Пустая пачка не доставляется.
- Записи лежат в массиве с шагом `stride` байт (`stride` — размер записи движка, не меньше `sizeof(GwpBinderUpdate)` вашего заголовка). Идите по массиву **с этим шагом**, а не индексом `updates[i]`: в следующей версии запись может вырасти, и движок новой версии передаст старому плагину больший `stride`. Пример — в "[Пример без обёртки](#пример-без-обёртки)".
- Массив `updates` живёт только до возврата из колбэка. Нужно запомнить — копируйте.
- Объекты, ушедшие в офлайн во время прохода, из пачки удаляются: их `on_destroy` был последним вызовом по этому id.
- Троттлинг наследуется от Lua-биндера: запись собирается в том же блоке `run_binder` в `CGameObject::shedule_Update`, где вызывается `update` Lua-биндера. Значит, для нативного биндера действуют те же правила: живые объекты рядом с камерой — не чаще `npc_perf_binder_near_interval_ms` (по умолчанию 180 мс) плюс разброс по id; дальние (дальше `npc_perf_binder_far_dist`, 300 м) — не чаще `npc_perf_binder_far_throttle_ms` (450 мс) и только в своей фазе из `npc_perf_binder_far_phases` (6) слотов по `npc_perf_binder_far_interval_ms` (250 мс); мёртвые НПС и монстры — вдобавок к этим интервалам только каждый шестой кадр, а через `npc_perf_long_dead_skip_binder_ms` (5000 мс) после смерти — вообще нет; смарт-террейны — без троттлинга, на каждом `shedule_Update`. Переменные меняются в консоли и `user.ltx`.
- Интервал, который Lua-биндер просит сам, на нативный биндер **не** действует. Это экспорт движка для Lua-скриптов
  `game_object:set_binder_interval(ms)`, а не Plugin API. Lua-биндер объекта вызывается не чаще раза в `ms` мс
  (не больше 10 000; 0 — на каждом обновлении, как по умолчанию; `game_object:binder_interval()` — текущее значение).
  Сброс — на `net_Spawn`, в сейв не пишется. Пропускается только вызов Lua-биндера: запись `{id, dt_ms}` для нативного
  биндера, `npc_on_update` и `actor_on_update*` идут как раньше. Так делают простаивающие рестрикторы без секции и
  кемпы без рассказа (300 мс): `bind_restrictor.script`, `bind_camp.script`. На движке без экспорта они работают
  по-старому, проверка — `obj.set_binder_interval ~= nil`.
- `dt_ms` — это `dt` планового обновления объекта, а не интервал между двумя записями: обновления, пропущенные троттлингом, в него не входят.

## Состояние объекта в сейве

Аналог `save` / `load` Lua-биндера: плагин отдаёт движку байты состояния объекта, движок хранит их, пока объект в офлайне, и пишет в сейв игры. Когда объект снова выходит в онлайн (в той же игре или после загрузки сейва), байты возвращаются в `on_load`.

```c
uint32_t on_save(void* user, GwpObjectId id, void* out, uint32_t cap);
void on_load(void* user, GwpObjectId id, const void* data, uint32_t size);
```

**Когда движок зовёт `on_save`:**

- при записи сейва — для каждого прикреплённого онлайн-объекта (внутри записи потока ALife, после события `alife_on_before_save`);
- когда объект уходит в офлайн — прямо перед `on_destroy`;
- из `binder_unregister` — перед `on_destroy` каждого прикреплённого объекта (в том числе при выгрузке плагина через `gwp::Plugin`, который снимает свои биндеры сам: состояние переживает `plugin_reload`).

**`on_save` во время записи сейва не должен менять мир.** Он вызывается внутри сборки потока ALife (после записи объектов, перед блоками плагинов): создание или удаление объекта, смена биндеров сделали бы сейв несогласованным. Поэтому, пока движок опрашивает `on_save` при сейве:

- `binder_register` возвращает `GWP_INVALID_BINDER_ID` (`! [plugin:<id>] binder_register refused: called from on_save while the game is being saved`), `binder_unregister` — `GWP_ERROR_INVALID_STATE` (`! [plugin:<id>] binder_unregister refused: called from on_save while the game is being saved`), биндер остаётся как был;
- функции, меняющие ALife (`alife_create`, `alife_create_ammo`, `alife_release`, телепорт, переключение онлайна, `object_kill`, функции отрядов), возвращают `GWP_ERROR_INVALID_STATE` (`! [plugin:<id>] <функция>: refused inside binder on_save while the game is being saved`);
- Lua-код, который спавнит или удаляет объекты (`alife():create`, `alife():release` через `script_call` и т. п.), движок не перехватывает — не вызывайте его из `on_save`.

`on_save` только отдаёт байты. Нужна реакция на сейв — подпишитесь на `alife_on_before_save`: оно приходит до сборки потока, там всё это разрешено. `on_save` при уходе объекта в офлайн и из `binder_unregister` идёт вне записи сейва, к нему ограничения не относятся.

**Протокол `on_save`.** Запишите состояние в `out` и верните его размер. `0` — хранить нечего: сохранённое ранее состояние объекта удаляется. Если состояние больше `cap`, ничего не пишите и верните нужный размер: движок вызовет `on_save` ещё раз с буфером такого размера. Первый вызов получает 256 байт, так что маленькое состояние укладывается в один вызов. Больше `GWP_BINDER_SAVE_MAX_SIZE` (64 КБ) на объект — не сохраняется.

**`on_load`** приходит перед `on_spawn` (после `on_reinit`), только если для объекта есть сохранённое состояние. Объект, бывший онлайн при регистрации биндера, тоже получает `on_load` перед своим `on_spawn` внутри `binder_register`. Движок отдаёт состояние один раз: пока объект онлайн, его состояние у плагина; движок снова спросит `on_save` при сейве или уходе в офлайн. Биндер с `on_save`, но без `on_load` состояние при выходе объекта в онлайн просто сбрасывает.

**Если биндер исчез без `on_save`.** Плагин упал или выгружен, не сняв биндер (`on_destroy` и `on_save` при этом не приходят). Чтобы состояние онлайн-объектов не пропало, движок держит у себя копию последних байтов каждого прикреплённого объекта биндера с `on_save`: отданных в `on_load` или полученных от `on_save` при последнем сейве. Когда биндер исчезает так, эти байты становятся сохранённым состоянием объекта, как если бы `on_save` отдал их перед `on_destroy`: попадут в следующий сейв (в том числе автосейв при переходе) и в `on_load` биндера, зарегистрированного снова с теми же классом и маской (после `plugin_reload` или загрузки сейва). Изменения после последнего сейва при этом теряются. Копия не воскрешает то, что плагин сам удалил: `on_save`, вернувший `0`, удаляет и её; не переживает она и удаления серверного объекта, и загрузки другого сейва. С `-addon_debug` в логе: `~ [plugin:<id>] binder #<N> is gone without on_save: the last saved state of <K> bound object(s) is kept`.

**Ключ хранения** — аддон плагина, класс и маска биндера (`binder_register(self, "AI_STL_S", NULL, ...)` → `<аддон>`, `AI_STL_S`, любая секция; маска без учёта регистра), плюс id объекта. Id биндера в ключ не входит: он новый в каждой сессии, а регистрация та же. Поэтому:

- после загрузки сейва состояние получит биндер, зарегистрированный с теми же классом и маской;
- два биндера одного плагина с одинаковыми классом и маской не могут оба иметь `on_save` / `on_load` — второй `binder_register` откажет;
- состояние аддона, который сейчас не установлен или не загружен, не теряется: оно переписывается в следующие сейвы как есть.

**Id чужого объекта.** Id объекта освобождается, когда его серверный объект удаляется из ALife (`alife():release`, смерть с уборкой трупа и т. п.), и потом может достаться другому объекту. Сохранённое состояние такого объекта движок удаляет в момент удаления серверного объекта, а для онлайн-объекта, которого удаляют, `on_save` не зовётся. Дополнительно состояние хранится вместе с секцией объекта: если объект с этим id выходит в онлайн с другой секцией, состояние отбрасывается (с `-addon_debug`: `~ [plugin:<id>] binder #<N>: the saved state of object <id> was kept for section '<секция>', the object is '<секция>' now: dropped`).

**Сейвы.** Состояние лежит в отдельном чанке потока ALife. Сейв без этого чанка (сделанный до появления `on_save`) грузится как обычно — сохранённых состояний просто нет. Новая игра сбрасывает всё сохранённое.

Пример: биндер сталкера, который помнит, сколько раз сталкер выходил в онлайн, и переносит это число через офлайн и сейв.

```c
#include <gwp/gwp_api.h>

#include <string.h>

/* Состояние одного сталкера на стороне плагина. В сейв пишем его байтами, поэтому в структуре нет
   указателей, а версия формата - первым полем: так плагин сможет прочитать и старые сейвы, если
   формат поменяется. */
typedef struct StalkerState
{
    uint32_t format;  /* 1 - текущий формат байтов */
    uint32_t spawns;  /* сколько раз сталкер выходил в онлайн */
} StalkerState;

static StalkerState g_stalkers[65536]; /* по id объекта; format == 0 - записи нет */

/* Байты из сейва (или из прошлого ухода в офлайн) приходят ДО on_spawn: здесь только восстанавливаем
   запись, а считать спавн будет on_spawn. Размер проверяем всегда: байты могли прийти от другой версии
   плагина. */
static void GWP_CALL on_load(void* user, GwpObjectId id, const void* data, uint32_t size)
{
    StalkerState state;
    (void)user;
    if (size != sizeof(state))
        return; /* чужой или испорченный формат: начинаем с чистого листа */
    memcpy(&state, data, sizeof(state));
    if (state.format == 1)
        g_stalkers[id] = state;
}

static void GWP_CALL on_spawn(void* user, GwpObjectId id, const char* section)
{
    (void)user;
    (void)section;
    g_stalkers[id].format = 1;
    ++g_stalkers[id].spawns;
}

/* Сейв или уход в офлайн. Состояние маленькое, 256 байт первого вызова хватает всегда; но протокол
   соблюдаем: если места мало - ничего не пишем и возвращаем нужный размер. */
static uint32_t GWP_CALL on_save(void* user, GwpObjectId id, void* out, uint32_t cap)
{
    (void)user;
    if (g_stalkers[id].format == 0)
        return 0; /* нечего хранить: движок удалит старое состояние объекта, если оно было */
    if (cap < sizeof(StalkerState))
        return sizeof(StalkerState);
    memcpy(out, &g_stalkers[id], sizeof(StalkerState));
    return sizeof(StalkerState);
}

/* on_save уже отдал состояние движку (on_save всегда идёт прямо перед on_destroy), поэтому запись
   плагина можно удалять: id скоро может достаться другому объекту. */
static void GWP_CALL on_destroy(void* user, GwpObjectId id)
{
    (void)user;
    memset(&g_stalkers[id], 0, sizeof(g_stalkers[id]));
}

static GwpBinderId register_stalkers(const GwpEngineApi* api, const GwpPlugin* self)
{
    GwpBinderVTable vtable;
    memset(&vtable, 0, sizeof(vtable)); /* reserved и ненужные колбэки - нули */
    vtable.size = sizeof(vtable);
    vtable.on_spawn = &on_spawn;
    vtable.on_destroy = &on_destroy;
    vtable.on_save = &on_save;
    vtable.on_load = &on_load;
    /* Ключ хранения - (аддон, "AI_STL_S", любая секция): после загрузки сейва состояние получит биндер,
       зарегистрированный так же. */
    return api->binder_register(self, "AI_STL_S", NULL, &vtable, NULL);
}
```

Состояние, которое не относится к конкретному объекту (настройки, счётчики плагина), храните в блоке плагина — группа "[Данные в сейве](../save/)".

## binder_register

```c
GwpBinderId binder_register(const GwpPlugin* self, const char* class_id, const char* section_mask,
                            const GwpBinderVTable* vtable, void* user);
```

Регистрирует биндер и прикрепляет его ко всем подходящим объектам, которые уже онлайн: каждый из них получает `on_spawn` прямо внутри вызова (без `on_reinit`). Исключения: объект, который сейчас внутри своего `net_Spawn` (регистрация из `on_reinit`, `npc_on_net_spawn`), прикрепляется без вызова, и `on_spawn` приходит ему по завершении спавна; объект, который сейчас рассылает `on_destroy` (регистрация из `on_destroy`), не прикрепляется. Таблица `vtable` копируется — её можно держать на стеке. Копируется только та часть, которую плагин знает по `size`: плагин со старой, более короткой таблицей получит `NULL` в колбэках, которых у него нет; поле, которое `size` покрывает лишь частично, тоже не берётся. Наименьший `size` — `GWP_BINDER_VTABLE_MIN_SIZE` (таблица до `on_update` включительно, версия 0.1); `reserved` обязан быть `0` — так это поле сможет получить смысл в следующих версиях.

Вызывать можно в любой момент с главного потока: в `gwp_plugin_init` / `on_init` (уровня ещё нет, прикреплять некого) или позже, например в `actor_on_spawn`. Id биндера уникален в пределах сессии игры.

Возвращает `GWP_INVALID_BINDER_ID` (0) с сообщением в логе:

| Сообщение | Причина |
|---|---|
| `! [plugin:<id>] binder_register: vtable is missing` | `vtable == NULL` |
| `! [plugin:<id>] binder_register: vtable size <N> is below <M>, set size = sizeof(GwpBinderVTable)` | `size` меньше `GWP_BINDER_VTABLE_MIN_SIZE` (обычно — не заполнен) |
| `! [plugin:<id>] binder_register: vtable reserved field is <N>, must be 0` | `reserved != 0` (таблица не обнулена) |
| `! [plugin:<id>] binder_register: binder #<N> of this plugin has the same class id and mask and saves its objects too (on_save / on_load): the saved state would be shared` | у плагина уже есть биндер с тем же классом и маской и с `on_save` / `on_load` (см. "[Состояние объекта в сейве](#состояние-объекта-в-сейве)") |
| `! [plugin:<id>] binder_register: a class id or a section mask is required` | оба условия `NULL` или пустые |
| `! [plugin:<id>] binder_register: class id '<класс>' is longer than 8 characters` | класс длиннее 8 символов |
| `! [plugin:<id>] binder_register: section mask is longer than 64 characters` | маска длиннее 64 символов |
| `! [plugin:<id>] binder_register refused: the plugin crashed in a binder callback earlier` | плагин упал в колбэке биндера и ещё не выгружен (см. "[Ошибки и падения](#ошибки-и-падения)") |
| `! [plugin:<id>] binder_register: all 64 binder slots are taken` | занято 64 биндера на всех плагинах |
| `! [plugin:<id>] binder_register refused: called from on_save while the game is being saved` | вызов из `on_save` во время записи сейва (см. "[Состояние объекта в сейве](#состояние-объекта-в-сейве)") |
| `! [binders] binder_register called outside the main thread, ignored` | вызов не с главного потока |
| `! [addon:<id>] plugin '<имя>' crashed in binder on_spawn and is stopped, ...` | падение в `on_spawn` при прикреплении к уже онлайн-объектам; плагин остановлен целиком. Внутри `gwp_plugin_init` этой строки нет: плагин не загружается, причина — `crashed in binder on_spawn during gwp_plugin_init` |

При `self == NULL` — тоже `GWP_INVALID_BINDER_ID`, без сообщения.

С ключом `-addon_debug` успешная регистрация пишет `* [plugin:<id>] binder #<N> registered: class '<класс>', mask '<маска>', <K> object(s) online` (`*` вместо незаданного условия).

## binder_unregister

```c
GwpResult binder_unregister(const GwpPlugin* self, GwpBinderId binder);
```

Снимает биндер: каждый прикреплённый объект получает `on_save` (если он есть) и `on_destroy` (плагин удаляет своё состояние по id), затем биндер забывается. Снимать можно только свой биндер.

| Возврат | Когда |
|---|---|
| `GWP_OK` | биндер снят (с `-addon_debug`: `* [plugin:<id>] binder #<N> unregistered`) |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL` или `binder == GWP_INVALID_BINDER_ID` |
| `GWP_ERROR_NOT_FOUND` | нет такого биндера: неизвестный id или уже снятый (с `-addon_debug`: `~ [plugin:<id>] binder_unregister: no binder #<N>`) |
| `GWP_ERROR_ACCESS_DENIED` | биндер другого плагина (с `-addon_debug`: `~ [plugin:<id>] binder_unregister: binder #<N> belongs to another plugin`) |
| `GWP_ERROR_INVALID_STATE` | вызов из `on_save` во время записи сейва: биндер не снят (`! [plugin:<id>] binder_unregister refused: called from on_save while the game is being saved`) |
| `GWP_ERROR_CRASHED` | плагин упал в `on_save` / `on_destroy`, которые рассылал этот вызов: биндер всё равно снят, вместе со всеми биндерами плагина (см. "[Ошибки и падения](#ошибки-и-падения)") |
| `GWP_ERROR_NOT_MAIN_THREAD` | вызов не с главного потока |

Результат сравнивайте с `GWP_OK`: следующая версия может вернуть код, которого нет в вашем заголовке.

Каждый прикреплённый объект получает свои `on_save` и `on_destroy` ровно один раз, в том числе объект, который уже помечен на уничтожение в этом кадре, но ещё не прошёл `net_Destroy`, и объект, который сейчас рассылает `on_destroy` (снятие из его `on_destroy` другого биндера).

При выгрузке плагина движок снимает его биндеры сам, **молча**: `on_save` и `on_destroy` при этом не приходят, а сохранённым состоянием онлайн-объектов становятся их последние известные движку байты (см. "[Если биндер исчез без on_save](#состояние-объекта-в-сейве)"). Если состояние по объектам нужно освободить через `on_destroy` или отдать движку свежее через `on_save`, снимите биндеры в `on_unload` (`gwp::Plugin` делает это сам, см. ниже).

## binder_object_count

```c
uint32_t binder_object_count(GwpBinderId binder);
```

К скольким онлайн-объектам биндер прикреплён сейчас; `0` для неизвестного биндера. Не принимает `self`: ответ не зависит от того, кто спрашивает.

## Ошибки и падения

Колбэки биндера защищены так же, как остальные функции плагина: исключение C++ или (на Windows) аппаратное исключение внутри библиотеки плагина перехватывается, игра продолжается. Падение в колбэке останавливает **весь плагин** — снимаются не только его биндеры, но и подписки, колбэки движка, эвалюаторы, экспорты; библиотека выгружается в следующем кадре и загружается снова при следующей загрузке сейва. Подробно, со строками лога, — "[Падение и перезапуск плагина](../../loading/#падение-и-перезапуск-плагина)".

Что касается биндеров:

- в общей строке хоста `<что>` — `binder on_spawn` (или `binder on_reinit`, `binder on_destroy`, `binder on_update`, `binder on_save`, `binder on_load`);
- **все** биндеры этого плагина снимаются без `on_save` и `on_destroy`; недоставленные пачки отбрасываются; состояние онлайн-объектов в сейве не пропадает — остаются последние байты, известные движку (см. "[Состояние объекта в сейве](#состояние-объекта-в-сейве)");
- до выгрузки упавшего плагина `binder_register` ему отказывает: `binder_register refused: the plugin crashed in a binder callback earlier`; после повторной загрузки биндеры регистрируются как обычно;
- биндеры других плагинов и Lua-биндер объекта продолжают работать.

Это мягче политики движка для Lua-биндера: `CScriptBinder` при исключении делает `clear()` и навсегда отвязывает объект. Ловите исключения внутри колбэков; `gwp::Binder` делает это за вас.

Функции группы никогда не роняют игру из-за аргументов: неверный аргумент — это `GWP_INVALID_BINDER_ID` или код `GWP_ERROR*` и строка в логе (см. таблицы выше).

## Ограничения

| Что | Предел |
|---|---|
| биндеров в движке (все плагины вместе) | 64 |
| длина `class_id` | 8 символов |
| длина `section_mask` | 64 символа |
| состояние одного объекта из `on_save` | `GWP_BINDER_SAVE_MAX_SIZE` = 64 КБ; больше — не сохраняется, в логе `! [plugin:<id>] binder #<N> on_save of object <id>: <размер> bytes, more than 65536, not kept` |

## Через gwp::Plugin

Класс `gwp::Binder` из `gwp.hpp` — виртуальные методы с той же семантикой, что колбэки `GwpBinderVTable`; переопределяйте нужные:

```cpp
namespace gwp
{
class Binder
{
public:
    virtual ~Binder() = default;
    virtual void on_reinit(GwpObjectId id) {}
    virtual void on_spawn(GwpObjectId id, std::string_view section) {}
    virtual void on_destroy(GwpObjectId id) {}
    virtual void on_update(std::span<const GwpBinderUpdate> updates) {}

    // Состояние объекта в сейве (см. "Состояние объекта в сейве" выше). Включается только когда
    // saves_state() возвращает true: bind() читает его один раз и тогда ставит в таблицу on_save / on_load.
    virtual bool saves_state() const { return false; }
    virtual void on_save(GwpObjectId id, BinaryWriter& out) {}
    virtual void on_load(GwpObjectId id, BinaryReader& in) {}
};
}
```

Методы `gwp::Plugin`:

| Метод класса | Что делает |
|---|---|
| `bind(class_id, section_mask, binder)` | `binder_register` с трамплинами на методы `binder` (`gwp::Binder&`); возвращает `GwpBinderId`, `GWP_INVALID_BINDER_ID` — движок без биндеров или отказал (причина в логе) |
| `unbind(id)` | `binder_unregister`: `on_save` (у биндера с `saves_state()`) и `on_destroy` для прикреплённых объектов, биндер забыт; `false` — нет такого биндера у плагина или движок отказал (вызов не с главного потока или из `on_save` во время записи сейва), тогда биндер остаётся |
| `bound_count(id)` | `binder_object_count`; `0` для неизвестного биндера и на движке без биндеров |
| `has_binders()` | есть ли группа биндеров в таблице движка (`GWP_API_HAS(api, binder_object_count)`) |

- Объект `gwp::Binder` должен жить, пока биндер привязан: до `unbind` или до выгрузки плагина. Естественное место — поле класса плагина.
- Перед `on_unload` класс снимает все свои биндеры (`unbind_all`): каждый прикреплённый объект получает `on_destroy`, пока поля плагина ещё живы. Без этого движок снял бы биндеры молча уже после `on_unload`.
- Исключение из метода `gwp::Binder` ловит трамплин класса: в лог уходит `! [plugin:<id>] binder on_spawn failed: <текст>` (или `on_reinit` / `on_destroy` / `on_update` / `on_save` / `on_load`), движок падения не видит, биндеры остаются.
- `section` в `on_spawn` — `std::string_view` на строку движка: действителен, пока объект онлайн; `updates` — `std::span` на массив движка: действителен до выхода из метода. Шаг записей (`stride`) трамплин учитывает сам: если запись движка другого размера, он копирует пачку в записи заголовка плагина.
- Состояние в сейве: `saves_state()` → `true`, `on_save(id, out)` пишет байты через `gwp::BinaryWriter` (ничего не записано — состояние объекта удаляется; больше `GWP_BINDER_SAVE_MAX_SIZE` — строка в лог, ничего не хранится), `on_load(id, in)` получает их перед `on_spawn`. Протокол «буфер мал — вызов ещё раз» трамплин выполняет сам, `on_save` при этом вызывается один раз. Биндер без `saves_state()` таблицу сейва не регистрирует, поэтому несколько таких биндеров на один класс и маску в одном плагине допустимы, а хранящий состояние — один на класс и маску.

Пример: счётчик обновлений сталкеров.

```cpp
#include <gwp/gwp.hpp>

#include <span>
#include <string_view>
#include <unordered_map>

// Состояние по объектам живёт в биндере, ключ - id объекта. on_destroy - последний вызов по id,
// после него id может достаться другому объекту, поэтому запись удаляем сразу.
struct StalkerCounter : gwp::Binder
{
    std::unordered_map<GwpObjectId, uint32_t> updates;

    void on_spawn(GwpObjectId id, std::string_view /*section*/) override { updates[id] = 0; }
    void on_destroy(GwpObjectId id) override { updates.erase(id); }
    void on_update(std::span<const GwpBinderUpdate> batch) override
    {
        // Одна пачка на кадр: все сталкеры этого биндера, обновлённые планировщиком с прошлого вызова.
        for (const GwpBinderUpdate& u : batch)
            ++updates[u.id];
    }
};

class BindersPlugin : public gwp::Plugin
{
    StalkerCounter m_stalkers; // должен пережить биндер: поле плагина подходит
    GwpBinderId m_binder = GWP_INVALID_BINDER_ID;

    GwpResult on_init() override
    {
        // Регистрировать можно сразу: уровня ещё нет, объекты придут через on_reinit / on_spawn.
        // "AI_STL_S" - класс сталкера (class в m_person.ltx); nullptr - любая секция.
        m_binder = bind("AI_STL_S", nullptr, m_stalkers);
        if (m_binder == GWP_INVALID_BINDER_ID)
            log().warn("binders are not available"); // движок без группы или отказ, причина в логе

        subscribe("actor_on_spawn", [this](const gwp::EventView&) {
            log().info("stalkers online: {}", bound_count(m_binder));
        });
        return GWP_OK;
    }

    // Биндеры снимать не нужно: класс делает unbind_all перед on_unload, и m_stalkers
    // получит on_destroy для каждого сталкера, пока поле ещё живо.
    void on_unload() override { log().info("tracked {} stalkers at exit", m_stalkers.updates.size()); }
};

GWP_DEFINE_PLUGIN(BindersPlugin)
```

Готовый аддон-образец — `GlobalWar/addons/examples/gw_sample_binders`: счётчик сталкеров по классу `AI_STL_S`, наблюдатель оружия по маске `wpn_*`, переменная консоли `gw_sample_binders_enabled` для отвязки и привязки на лету и отчёт раз в 10 секунд, где число сталкеров у плагина сверяется с `bound_count` движка.

Пример: состояние сталкера, которое переживает уход в офлайн и сохранение игры.

```cpp
// Сколько раз сталкер был обновлён за всё время, а не только за текущий онлайн.
struct StalkerMemory : gwp::Binder
{
    std::unordered_map<GwpObjectId, uint32_t> updates;

    // Без этого движок не спросит on_save / on_load: трамплины сейва ставятся только по true.
    bool saves_state() const override { return true; }

    // Перед on_spawn: то, что on_save записал раньше (в этой игре или в загруженном сейве).
    // Блок с тегом: следующая версия плагина сможет дописать свои теги, а эта их пропустит.
    void on_load(GwpObjectId id, gwp::BinaryReader& in) override
    {
        uint32_t tag = 0;
        gwp::BinaryReader body;
        while (in.next_chunk(tag, body))
            if (tag == gwp::make_tag("UPDS"))
                updates[id] = body.read_or<uint32_t>(0);
    }

    // on_spawn приходит после on_load: не затираем восстановленное значение.
    void on_spawn(GwpObjectId id, std::string_view) override { updates.try_emplace(id, 0u); }

    // Вызывается при записи сейва и перед on_destroy (офлайн, unbind): движок хранит байты сам.
    void on_save(GwpObjectId id, gwp::BinaryWriter& out) override
    {
        const auto it = updates.find(id);
        if (it == updates.end() || it->second == 0)
            return; // ничего не записано - движок удалит прежнее состояние объекта
        out.chunk(gwp::make_tag("UPDS"), [&](gwp::BinaryWriter& w) { w.write<uint32_t>(it->second); });
    }

    // on_destroy идёт после on_save: память плагина освобождаем, состояние уже у движка.
    void on_destroy(GwpObjectId id) override { updates.erase(id); }

    void on_update(std::span<const GwpBinderUpdate> batch) override
    {
        for (const GwpBinderUpdate& u : batch)
            ++updates[u.id];
    }
};
```

## Пример без обёртки

Тот же счётчик на C: таблица колбэков заполняется вручную, состояние — в структуре, которую движок возвращает через `user`.

```c
#include <gwp/gwp_api.h>

#include <stdio.h>
#include <string.h>

/* Состояние плагина: функции движка, дескриптор и счётчик по id объекта (id - 16 бит). */
typedef struct PluginState
{
    const GwpEngineApi* api;
    const GwpPlugin* self;
    GwpBinderId binder;
    uint32_t updates[65536]; /* 0 - объект не прикреплён */
} PluginState;

static PluginState g_state;

static void log_info(const PluginState* s, const char* text) { s->api->log(s->self, GWP_LOG_INFO, text); }

/* Объект онлайн. section живёт, пока объект онлайн, - здесь только печатаем. */
static void GWP_CALL on_spawn(void* user, GwpObjectId id, const char* section)
{
    PluginState* s = (PluginState*)user;
    char text[128];
    s->updates[id] = 1;
    snprintf(text, sizeof(text), "stalker %u (%s) online", (unsigned)id, section);
    log_info(s, text);
}

/* Последний вызов по этому id: сбрасываем счётчик, id скоро достанется другому объекту. */
static void GWP_CALL on_destroy(void* user, GwpObjectId id)
{
    PluginState* s = (PluginState*)user;
    s->updates[id] = 0;
}

/* Одна пачка на кадр. Массив updates действителен только до возврата.
   Шагаем по массиву с шагом stride, а не updates[i]: stride - размер записи движка. Движок следующей
   версии может передать запись длиннее нашей GwpBinderUpdate, и индекс updates[i] попал бы в середину
   чужой записи. Поля, которые знает наш заголовок, в начале записи любой версии. */
static void GWP_CALL on_update(void* user, uint32_t count, const GwpBinderUpdate* updates, uint32_t stride)
{
    PluginState* s = (PluginState*)user;
    const unsigned char* record = (const unsigned char*)updates;
    uint32_t i;
    for (i = 0; i < count; ++i, record += stride)
        ++s->updates[((const GwpBinderUpdate*)record)->id];
}

GWP_EXPORT GwpResult GWP_CALL gwp_plugin_init(const GwpEngineApi* api, const GwpPlugin* self, GwpPluginDesc* out)
{
    GwpBinderVTable vtable;
    if (api == NULL || out == NULL || api->abi_major != GWP_API_VERSION_MAJOR)
        return GWP_ERROR_VERSION_MISMATCH;

    memset(&g_state, 0, sizeof(g_state));
    g_state.api = api;
    g_state.self = self;

    out->abi_major = GWP_API_VERSION_MAJOR;
    out->size = sizeof(GwpPluginDesc);
    out->api_min = GWP_API_VERSION;   /* версия заголовков, с которыми собран плагин */
    out->api_built = GWP_API_VERSION;
    out->reserved = 0;
    out->on_unload = NULL;
    out->user = &g_state;

    /* Группа могла отсутствовать в старом движке: проверяем по последней функции группы. */
    if (!GWP_API_HAS(api, binder_object_count))
        return GWP_OK;

    /* Таблицу обнуляем, заполняем size и нужные колбэки; on_reinit не нужен - остаётся NULL.
       Движок копирует таблицу, поэтому она может быть на стеке. */
    memset(&vtable, 0, sizeof(vtable));
    vtable.size = sizeof(vtable);
    vtable.on_spawn = &on_spawn;
    vtable.on_destroy = &on_destroy;
    vtable.on_update = &on_update;

    /* Класс "AI_STL_S" - сталкеры, секция любая. Уже онлайн-объекты получили бы on_spawn прямо здесь. */
    g_state.binder = api->binder_register(self, "AI_STL_S", NULL, &vtable, &g_state);
    if (g_state.binder == GWP_INVALID_BINDER_ID)
        log_info(&g_state, "binder_register refused, see the log above");
    return GWP_OK;
}
```

При выгрузке плагина движок снимет биндер сам (без `on_destroy`). Если `on_destroy` при выгрузке нужен, вызовите `api->binder_unregister(self, g_state.binder)` в `on_unload`.

## Отличия от Lua-биндера

| | Lua-биндер (`script_binding`) | Биндер плагина |
|---|---|---|
| сколько на объект | один слот: повторная привязка затирает прежний биндер | сколько угодно, у разных плагинов |
| как привязывается | строка `script_binding` в ltx-секции, класс-наследник `object_binder` | `binder_register` по классу и/или маске секции; конфиги не меняются |
| порядок | первым | после Lua-биндера в `reinit`, `net_spawn`, `update`; `on_destroy` — **до** Lua `net_destroy` |
| обновление | `update(delta)` на каждый объект | одна пачка `{id, dt_ms}` на биндер за кадр после прохода планировщика |
| троттлинг | правила `run_binder` в `shedule_Update` | те же правила, запись собирается в том же блоке |
| исключение в обработчике | `CScriptBinder::clear()`: объект навсегда отвязан от своего биндера | снимаются все биндеры этого плагина; Lua-биндер и другие плагины работают, `binder_register` плагину больше не даётся |
| состояние объекта | `db.storage[id]` и поля биндера | на стороне плагина по id; удалять в `on_destroy` |
| сейв объекта | `save` / `load` биндера в поток `net_Save` объекта | `on_save` / `on_load`: байты хранит движок по (аддон, класс, маска, id объекта), в своём чанке сейва |
| сколько живёт привязка | до `net_destroy` объекта | до `on_destroy`, `binder_unregister` или выгрузки плагина |

## Консоль: binder_list

Команда `binder_list` печатает в лог все биндеры:

```
- [binders] 2 binder(s), 62 slot(s) free, saved state kept for 12 object(s):
-   #1    gw_sample_binders        class=AI_STL_S mask=*                        bound=37    spawns=41 updates=1184 batches=296
-   #2    my_addon                 class=*        mask=wpn_*                    bound=512   spawns=530 updates=0 batches=0
```

В заголовке — сколько объектов сейчас имеют сохранённое состояние у движка (`on_save` в офлайне, из загруженного сейва и ещё не отданное в `on_load`, или оставшееся от биндера, исчезнувшего без `on_save`); копии байтов онлайн-объектов, которые держат живые биндеры, сюда не входят. Колонки: `#` — id биндера, id аддона, `class` и `mask` — условие (`*` — не задано), `bound` — сколько онлайн-объектов прикреплено сейчас, `spawns` — сколько `on_spawn` отправлено за сессию, `updates` — сколько записей `{id, dt_ms}` доставлено, `batches` — сколько вызовов `on_update` было.

## Профилирование

Доставка пачек — стадия `addon/binder_update` в отчёте `-npc_cpp_profile` (см. "[Консоль и профиль](../console/#профилирование)"): это суммарное время всех `on_update` всех плагинов за интервал. `on_reinit`, `on_spawn` и `on_destroy` в неё не входят: они идут внутри спавна и уничтожения объекта. Свои замеры внутри колбэков — через `profile_stage` / `profile_add` той же группы.

## Функции группы

| Функция | Поток | Описание |
|---|---|---|
| `binder_register(self, class_id, section_mask, vtable, user)` | главный | зарегистрировать биндер; `GWP_INVALID_BINDER_ID` — отказ, причина в логе |
| `binder_unregister(self, binder)` | главный | снять биндер: `on_save` и `on_destroy` для прикреплённых объектов; `GWP_ERROR_NOT_FOUND` — неизвестный, `GWP_ERROR_ACCESS_DENIED` — чужой |
| `binder_object_count(binder)` | главный | к скольким онлайн-объектам прикреплён; `0` — неизвестный биндер |

Класс объекта текстом для `class_id` — `object_class_id` из группы "[Игровые объекты](../objects/#object_class_id)". Типы: `GwpBinderId` (`0` = `GWP_INVALID_BINDER_ID`), `GwpBinderVTable`, `GwpBinderUpdate`; константы `GWP_BINDER_VTABLE_MIN_SIZE`, `GWP_BINDER_SAVE_MAX_SIZE`.

Функции — в `GwpEngineApi` после `object_direction`, версия 0.1. Проверка наличия группы: `GWP_API_HAS(api, binder_object_count)`.
