---
title: "Plugin API: планировщик НПС"
description: "Функции Plugin API для планировщика (GOAP) сталкеров: нативные эвалюаторы и экшены вместо Lua, режимы Lua / натив / сверка, свои планировщики плагина."
sidebar:
  label: "Планировщик НПС"
  order: 56
importedUpdated: 2026-11-18
---

Группа доступна с версии **0.1**.

Сталкер решает, что делать, через планировщик (GOAP). У планировщика есть **свойства мира** — вопросы «да/нет» вроде «рядом враждебный вертолёт» или «рядом раненый», — и экшены, у которых на этих свойствах висят предусловия и эффекты. Значение свойства для конкретного НПС вычисляет **эвалюатор**. В Lua это класс-наследник `property_evaluator` с методом `evaluate()`, который схема кладёт в планировщик через `manager:add_evaluator(id, ...)`; пример — `evaluator_npc_vs_heli` в `GlobalWar/gamedata/scripts/axr_npc_vs_heli.script`. Планировщик опрашивает эвалюаторы десятки раз в секунду у каждого ближнего НПС, поэтому дорогой Lua-эвалюатор заметен в ФПС.

В группе три части:

- **Эвалюаторы главного планировщика** (`evaluator_*`): плагин подставляет вместо Lua-эвалюатора свою C-функцию — одной регистрацией для всех сталкеров, без правок в скриптах и с переключением «Lua / натив» на лету.
- **Экшены главного планировщика** (`action_register` и спутники): та же подстановка «Lua / натив / сверка» для экшенов схем. Планировщик остаётся движковым, меняется лишь тот, кто исполняет шаги экшена (см. "[Экшены главного планировщика](#экшены-главного-планировщика-action_register)").
- **Свои планировщики плагина** (`planner_*`): тот же планировщик движка, который Lua создаёт через `action_planner()`, но с нативными эвалюаторами и экшенами. Так в C++ целиком переносится Lua-планировщик вроде менеджера состояний — с тем же графом и теми же решениями (см. "[Свои планировщики плагина](#свои-планировщики-плагина)").

Обёртки в `gwp::Plugin` для этой группы нет: плагин зовёт сырые функции через `api()` (см. "[Пример: gw_npc](#пример-gw_npc-и-eva_npc_vs_heli)").

## Как это устроено: прокси

```c
typedef uint32_t GwpEvaluatorId; /* 0 = GWP_INVALID_EVALUATOR_ID */

/* Значение свойства мира для npc: 1 или 0. */
typedef int(GWP_CALL* GwpEvaluatorFn)(void* user, GwpObjectId npc);
```

- Плагин один раз регистрирует функцию `GwpEvaluatorFn` для пары «планировщик + id свойства». Движок ставит в планировщик каждого сталкера на место Lua-эвалюатора этого свойства **прокси** (`CNativeEvaluatorProxy`).
- Lua-эвалюатор **не удаляется**: он живёт внутри прокси. На каждом вопросе планировщика прокси по режиму регистрации зовёт натив, Lua или оба. Поэтому смена режима (`evaluator_set_mode`) мгновенная и сразу для всех НПС: планировщики не перестраиваются.
- `evaluator_unregister`, выгрузка плагина и его падение возвращают свойства Lua: прокси сразу начинает звать только Lua-эвалюатор, а в ближайшей безопасной точке кадра (см. "[Когда применяется](#когда-применяется)") Lua-эвалюатор встаёт на своё место, прокси удаляется.
- Скрипты ничего не замечают: экшены с предусловиями на это свойство не меняются. В режиме `GWP_EVALUATOR_NATIVE` у Lua-объекта просто не вызывается `evaluate()`.
- Прокси принадлежит планировщику, как любой эвалюатор; плагин ничего не удаляет сам и получает только id регистрации.

## Режимы

| Режим | Кто решает | Что вызывается |
|---|---|---|
| `GWP_EVALUATOR_LUA` (0) | Lua, как без плагина | только Lua-эвалюатор; нативная функция не вызывается |
| `GWP_EVALUATOR_NATIVE` (1) | натив | только нативная функция; Lua-эвалюатор не вызывается |
| `GWP_EVALUATOR_SHADOW` (2) | Lua | оба; планировщик получает значение Lua, вызовы, где ответы разошлись, считаются в `mismatches` |

`SHADOW` — режим проверки: поведение НПС не меняется, а счётчик расхождений показывает, отвечает ли натив так же, как Lua. Он дороже обоих вариантов — вызываются и Lua, и натив. Lua-эвалюатор в этом режиме прокси зовёт **мимо кэша движка** (`npc_perf_evaluator_cache.ltx`): иначе ответ натива сравнивался бы с ответом давностью до TTL политики, и расхождения копились бы на каждой смене состояния.

## Каким НПС ставится натив

- Только сталкерам (класс `AI_STL_S`): у монстров такого планировщика нет.
- Только поверх **Lua-эвалюатора** (объекта скриптового класса-наследника `property_evaluator`) с именем `lua_name`. Имя — второй аргумент конструктора: `evaluator_npc_vs_heli(npc, "eva_npc_vs_heli", storage)` → `"eva_npc_vs_heli"`. `lua_name == NULL` (или пустая строка) — любой Lua-эвалюатор.
- Если в свойстве лежит что-то другое, НПС оставляется как есть и учитывается в `skipped`:
  - константный эвалюатор: схемы кладут `property_evaluator_const(false)` мёртвым, зомбированным и `actor_visual_stalker` (см. `add_to_binder` в `axr_npc_vs_heli.script`) — у такого НПС свойство остаётся константой;
  - Lua-эвалюатор с другим именем — это свойство заняла другая схема;
  - эвалюатор движка.
- Если свойства в планировщике нет (схема не подключена этому НПС или ещё не добавила эвалюатор) или в нём ещё эвалюатор движка, движок пробует снова раз в 100 мс в течение 10 секунд после спавна НПС или регистрации. НПС ставится в очередь ещё раз на те же 10 секунд при каждой смене `active_section` (движок видит её через зеркало `db.storage`): схема добавляет свои эвалюаторы, когда её секцию активируют. Так натив получают НПС, чья логика поднимается поздно (`setup_logic` вызывается, когда смарт нашёл им работу), и эвалюаторы схем, которые появляются только при переходе в свою секцию (`camper`, `patrol`, `walker`, `animpoint`). Мёртвый НПС в очереди не ждёт: у трупа схемы живых не появятся.

## Когда применяется

- При регистрации — ко всем онлайн-сталкерам, дальше — к каждому сталкеру, который появляется на уровне: после успешного `net_spawn` его Lua-биндера, где схемы добавляют свои эвалюаторы.
- Планировщики меняются не в момент вызова, а в точке кадра, где ни один планировщик не работает: сразу после прохода планировщика объектов, на том же потоке. Подмена эвалюатора во время поиска плана ломает контейнеры планировщика.
- На паузе проход планировщика не идёт, и изменения ждут её конца.
- Регистрироваться можно прямо в `on_init`: уровня ещё нет, натив получат все сталкеры, которые появятся.
- Сталкер ушёл в офлайн — его планировщик удаляется вместе с прокси (`installed` уменьшается); вернулся онлайн — получит натив заново.

## Главный планировщик и подпланировщики

Первый аргумент `evaluator_register` после `self` — `planner`:

| Значение | Где свойство | Lua-аналог |
|---|---|---|
| `GWP_PLANNER_MAIN` (`0xFFFFFFFF`) | главный планировщик НПС | `npc:motivation_action_manager()` |
| id экшена главного планировщика | подпланировщик, который сам является этим экшеном | `cast_planner(manager:action(id))`, например `stalker_ids.action_combat_planner`, `stalker_ids.action_danger_planner` |

Подпланировщик ищется точным сравнением id. Если такого экшена нет или он не планировщик, свойство считается отсутствующим: попытки идут, как описано выше.

**Одна регистрация на пару «планировщик + свойство» на все плагины.** Вторая регистрация того же свойства (своим или чужим плагином) получает отказ с сообщением в логе. Одно и то же свойство в главном планировщике и в подпланировщике — две разные пары, их можно зарегистрировать отдельно.

## Сейв

Регистрация ничего не пишет в сейв. `save` / `load` прокси отдают поток вложенного Lua-эвалюатора байт в байт: поток сейва планировщика позиционный и без тегов, лишний байт сдвинул бы всё, что после него. Поэтому сейвы с плагином и без него взаимозаменяемы, а режим можно менять когда угодно.

Нативный эвалюатор — функция от состояния мира и своего плагина. Если плагину нужно состояние, переживающее сейв, его место — блок плагина (группа "[Данные в сейве](../save/)") или поля "[Хранилища объектов](../storage/)".

## Аргумент mode: режим и флаги

```c
#define GWP_MODE_MASK 0x0000FFFFu       /* младшие 16 бит: режим */
#define GWP_MODE_FLAGS_MASK 0xFFFF0000u /* старшие 16 бит: флаги */
```

Аргумент `mode` у `evaluator_register`, `evaluator_set_mode`, `action_register` и `action_set_mode` состоит из двух частей:

| Биты | Маска | Что значат |
|---|---|---|
| младшие 16 | `GWP_MODE_MASK` | режим: `GWP_EVALUATOR_*` у эвалюаторов, `GWP_ACTION_*` у экшенов |
| старшие 16 | `GWP_MODE_FLAGS_MASK` | флаги, уточняющие режим |

**Ни одного флага пока не определено.** Флаги оставлены на будущее, чтобы новая версия могла добавить к режиму уточнение, не заводя новых функций. Сейчас любой установленный бит флагов — отказ: `evaluator_register` / `action_register` возвращают недействительный id (`GWP_INVALID_EVALUATOR_ID` / `GWP_INVALID_ACTION_REG_ID`) с причиной `a flag bit in mode` в логе, `evaluator_set_mode` / `action_set_mode` — `GWP_ERROR_NOT_SUPPORTED`. Так плагин, собранный под будущую версию с флагом, на старом движке получит явный отказ, а не молча другой режим. Передавайте режим как есть: `GWP_EVALUATOR_NATIVE`, а не `GWP_EVALUATOR_NATIVE | <что-то>`. Режим больше последнего названного (`GWP_EVALUATOR_SHADOW`, `GWP_ACTION_VERIFY`) отклоняется так же. Значения режимов и масок заморожены; общее правило — в "[Значениях констант](../conventions/#значения-констант)".

```cpp
// Режим из консольной переменной своего аддона (0/1/2; "my_addon_mode" - пример). Значение вводит пользователь, поэтому диапазон проверяем сами:
// отрицательное int, приведённое к uint32_t, - это биты флагов (-1 = 0xFFFFFFFF), и движок отклонил бы
// такой mode целиком (недействительный id у register, GWP_ERROR_NOT_SUPPORTED у set_mode).
const int value = api->cvar_get_int("my_addon_mode", 0);
const uint32_t mode = value >= 0 && value <= 2 ? static_cast<uint32_t>(value) : GWP_EVALUATOR_LUA;
```

## evaluator_register

```c
GwpEvaluatorId evaluator_register(const GwpPlugin* self, uint32_t planner, uint32_t property_id,
                                  const char* lua_name, GwpEvaluatorFn fn, void* user, uint32_t mode);
```

| Аргумент | Что значит |
|---|---|
| `planner` | `GWP_PLANNER_MAIN` или id экшена-подпланировщика (см. выше) |
| `property_id` | id свойства — то же число, что у скрипта (`axr_npc_vs_heli.evaid = 188117`) |
| `lua_name` | имя Lua-эвалюатора, поверх которого ставится натив; `NULL` — любой |
| `fn` | нативная функция, обязательна |
| `user` | указатель, который приходит в `fn` |
| `mode` | начальный режим, `GWP_EVALUATOR_*`; биты флагов (`GWP_MODE_FLAGS_MASK`) должны быть нулями (см. "[Аргумент mode](#аргумент-mode-режим-и-флаги)") |

Возвращает id регистрации или `GWP_INVALID_EVALUATOR_ID` (0) с сообщением в логе:

| Сообщение | Причина |
|---|---|
| `! [plugin:<id>] evaluator_register: no function (mode 0x<mode>)` | `fn == NULL` |
| `! [plugin:<id>] evaluator_register: a flag bit in mode (mode 0x<mode>)` | в `mode` установлен бит флагов (`GWP_MODE_FLAGS_MASK`) |
| `! [plugin:<id>] evaluator_register: unknown mode (mode 0x<mode>)` | режим (`mode & GWP_MODE_MASK`) больше `GWP_EVALUATOR_SHADOW` |
| `! [goap] evaluator_register called without the plugin handle (self), ignored` | `self == NULL` |
| `! [plugin:<id>] evaluator_register: property <N> is taken by addon '<id>'` | эта пара «планировщик + свойство» уже зарегистрирована |
| `! [plugin:<id>] [goap] evaluator_register called outside the main thread, ignored` | вызов не с главного потока |

С ключом `-addon_debug` успешная регистрация пишет `* [plugin:<id>] native evaluator #<N> registered: property <P>, planner main, lua '<имя>', mode <M>` (`subplanner` вместо `main` для подпланировщика, `*` вместо имени при `lua_name == NULL`).

Id регистрации уникален в пределах запуска игры. Регистрация живёт до `evaluator_unregister`, выгрузки или падения плагина и переживает смену уровня и загрузку сейва: при каждом спавне сталкера она применяется снова.

## evaluator_unregister

```c
GwpResult evaluator_unregister(const GwpPlugin* self, GwpEvaluatorId evaluator);
```

Снимает регистрацию: прокси сразу зовут только Lua, в ближайшей безопасной точке кадра Lua-эвалюаторы встают на место. После вызова id недействителен: `evaluator_set_mode` вернёт `GWP_ERROR_NOT_FOUND`, `evaluator_stats` — `0`. Свойство можно зарегистрировать заново сразу.

| Возврат | Когда |
|---|---|
| `GWP_OK` | регистрация снята |
| `GWP_ERROR_NOT_FOUND` | неизвестный id, чужая или уже снятая регистрация |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL` |
| `GWP_ERROR_NOT_MAIN_THREAD` | вызов не с главного потока |

При выгрузке плагина движок снимает его регистрации сам.

## evaluator_set_mode

```c
GwpResult evaluator_set_mode(const GwpPlugin* self, GwpEvaluatorId evaluator, uint32_t mode);
```

Меняет режим регистрации — сразу для всех НПС, со следующего вопроса планировщика. Счётчики не сбрасываются. С `-addon_debug` смена пишет `* [plugin:<id>] native evaluator #<N>: mode <старый> -> <новый>`.

| Возврат | Когда |
|---|---|
| `GWP_OK` | режим установлен |
| `GWP_ERROR_NOT_SUPPORTED` | в `mode` бит флагов (`GWP_MODE_FLAGS_MASK`) или режим больше `GWP_EVALUATOR_SHADOW`: значение более поздней версии API (см. "[Аргумент mode](#аргумент-mode-режим-и-флаги)") |
| `GWP_ERROR_NOT_FOUND` | неизвестный id, чужая или уже снятая регистрация |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL` |
| `GWP_ERROR_NOT_MAIN_THREAD` | вызов не с главного потока |

Порядок проверок и общий смысл кодов — в "[Изменении игры и кодах ошибок](../conventions/#изменение-игры-и-коды-ошибок)". Строки лога отказов: без `self` — `! [goap] <функция> called without the plugin handle (self), ignored`, с другого потока — `! [plugin:<id>] [goap] <функция> called outside the main thread, ignored` (у функций без `self` — `evaluator_stats`, `action_stats`, `npc_action_running_mode`, `planner_current_action`, `planner_evaluate` — без id плагина: `! [goap] <функция> called outside the main thread, ignored`); отказ `GWP_ERROR_NOT_SUPPORTED` пишется только с `-addon_debug`: `~ [plugin:<id>] evaluator_set_mode: unknown mode or a flag bit`.

## evaluator_stats

```c
int evaluator_stats(GwpEvaluatorId evaluator, GwpEvaluatorStats* out);

typedef struct GwpEvaluatorStats
{
    uint32_t size;         /* sizeof(GwpEvaluatorStats) плагина */
    uint32_t mode;         /* GWP_EVALUATOR_* сейчас */
    uint32_t installed;    /* у скольких НПС в планировщике стоит прокси сейчас */
    uint32_t skipped;      /* сколько НПС пропущено: в свойстве другой эвалюатор или НПС умер в очереди */
    uint64_t native_calls; /* вызовы нативной функции */
    uint64_t lua_calls;    /* вызовы Lua-эвалюатора через прокси */
    uint64_t mismatches;   /* SHADOW: вызовы, где натив и Lua ответили по-разному */
} GwpEvaluatorStats;
```

Обнулите структуру и поставьте `size = sizeof(GwpEvaluatorStats)`. Движок заполняет не больше `size` байт и пишет в `size`, сколько заполнил. Возвращает `1`, или `0` — неизвестный или снятый id, `out == NULL`, `size` меньше 8, вызов не с главного потока (в лог — `! [goap] evaluator_stats called outside the main thread, ignored`). Не принимает `self`: статистику можно смотреть и у чужой регистрации.

- Счётчики вызовов идут с момента регистрации и копятся во всех режимах: `lua_calls` растёт в `LUA` и `SHADOW`, `native_calls` — в `NATIVE` и `SHADOW`.
- `installed` — текущее число, `skipped` — накопленное. НПС попадает в `skipped` один раз, когда закончились попытки после его спавна: натив стоит у всех остальных его свойств, а это осталось на прежнем эвалюаторе. НПС, в планировщике которого свойства так и не появилось (схема не его: кемпер, патруль, walker, анимточка), в `skipped` не считается: `evaluator_list` показывает таких в колонке `absent`, в лог с `-addon_debug` они по одному не пишутся. Попытки после смены секции в `skipped` и в лог не попадают: свойство схемы, которой у НПС нет, — это нормально. Новая регистрация ставит всех онлайн-сталкеров в очередь заново, и прежние пропуски других регистраций могут учесться ещё раз: это статистика, а не точный счёт.
- С ключом `-addon_debug` каждый пропуск пишется в лог с причиной:

```
~ [goap] native evaluator #7 'danger' (property 8) skipped for 'sim_default_bandit_0123' (4521): the Lua evaluator 'danger_quest' holds the property, not 'danger'
~ [goap] native evaluator #5 'wounded' (property 2084) skipped for 'esc_2_12_stalker_wolf' (812): the Lua evaluator 'wounded_quest' holds the property, not 'wounded'
```

  Причины: в свойстве не Lua-эвалюатор (константа схемы, эвалюатор движка); в свойстве Lua-эвалюатор с другим именем; в свойстве прокси другой нативной регистрации. Остальные строки (тоже только с `-addon_debug`):
  - НПС без единого свойства через 10 секунд: `~ [goap] '<НПС>' (<id>): none of the native evaluators found its property in 10 s (no logic yet?); tried again when its active_section changes` — натив встанет, когда сменится его `active_section`.
  - Труп с самого начала (загружен с сейвом, вышел в онлайн мёртвым): в `skipped` и `absent` не считается, одна строка `~ [goap] '<НПС>' (<id>) is dead: native evaluators and actions not installed`. Мёртвому НПС натив не ставится: его планировщик больше не работает.
  - НПС, умерший в очереди: учитывается по каждой регистрации, которая у него не встала, — в `absent`, если свойства (экшена) в планировщике нет, иначе в `skipped`; строка одна — `~ [goap] '<НПС>' (<id>) is dead (died in the queue, counted as skipped): native evaluators and actions not installed`.
  - Для экшенов пропуск пишется так же: `~ [goap] native action #<N> '<lua_name>' (id <A>) skipped for '<НПС>' (<id>): <причина>`.
- Попытки идут раз в 100 мс, а не каждый кадр, и уже поставленные регистрации в них не повторяются: волна спавна ставит в очередь сотни НПС. В Tracy очередь видна зоной `goap/ApplyPending` (текст — сколько в очереди).

## Правила для нативного эвалюатора

- **Чистая функция.** Возвращает `1` или `0` и ничего не меняет: ни НПС, ни `db.storage`, ни инфопоршни, не отправляет события с последствиями. Её зовут в середине поиска плана, столько раз, сколько нужно планировщику.
- **Дешёвая.** Натив вызывается так же часто, как Lua-эвалюатор, — десятки раз в секунду у каждого ближнего НПС. Кэш эвалюаторов движка (`npc_perf_evaluator_cache.ltx`, политика по имени Lua-эвалюатора) действует на Lua-эвалюатор внутри прокси только в режиме `LUA`; нативный вызов движок **не кэширует**. Если ответ дорогой, держите кэш у себя, как `gw_npc`: ответ живёт 500 мс плюс `id % 97` мс на НПС — как в Lua-версии. `gw_npc` читает и тот же файл: строка с Lua-именем эвалюатора (число или `ttl`) задаёт срок кэша в режиме `NATIVE`. После `ai_evaluator_cache_reload` движок шлёт событие `ai_evaluator_cache_on_reload` (без аргументов), по нему плагин перечитывает файл.
- **Время** — `level_time_ms()` группы "[Уровень и мир](../level/#время-уровня-level_time_ms)", `time_global()` в Lua.
- **Данные о НПС** — функции групп "[Состояние НПС](../npc/)", "[Хранилище объектов](../storage/)", "[Игровые объекты](../objects/)", "[Инфопоршни](../info/)". То, что живёт только в Lua, — через `script_call` группы "[Вызов Lua](../script/)", и только в редких ветках.
- **Побочные эффекты Lua-эвалюатора перенесите заранее.** Многие Lua-эвалюаторы, кроме ответа, делают работу: `meet_contact` зовёт `meet_manager:update()` (диалоги, торговля, поля `gtfo` и `dtimer`), `wounded` — `wound_manager:update()` с `save_var`, `danger` выставляет `danger_flag`, `eva_dont_shoot` — `rx_dont_shoot`. В режиме `NATIVE` Lua-`evaluate()` не вызывается, и эта работа прекращается. Прежде чем переносить такой эвалюатор, перенесите эффект туда, где ему место: в биндер, экшен или обработчик события; результат, который читают Lua-экшены, — в поле хранилища объектов. `eva_npc_vs_heli` выбран первым потому, что почти чист: пишет только поля своего кэша, а свои кэши экшен схемы обновляет сам.
- **Исключения ловите внутри.** Иначе сработает политика падений ниже.

## Ошибки и падения

Вызов нативной функции защищён так же, как остальные функции плагина: исключение C++ или (на Windows) аппаратное исключение внутри библиотеки плагина перехватывается, игра продолжается.

- На этот вызов отвечает Lua-эвалюатор.
- Падение останавливает **весь плагин**. Все его регистрации эвалюаторов и экшенов снимаются: прокси сразу зовут только Lua, в ближайшей безопасной точке Lua-эвалюаторы встают на место, id регистраций становятся недействительными. Вместе с ними снимаются подписки, биндеры, колбэки "[Решений движка](../callbacks/)" и экспорты, останавливаются планировщики плагина.
- В общей строке хоста `<что>` — `its native evaluator of property <N>`, в строках про само исключение — `native evaluator`.
- Библиотека выгружается в следующем кадре и загружается снова при следующей загрузке сейва; заново загруженный плагин регистрирует эвалюаторы как обычно.

Строки лога, перезапуск и команда `plugin_reload` — в "[Падение и перезапуск плагина](../../loading/#падение-и-перезапуск-плагина)".

Функции группы не роняют игру из-за аргументов: неверный аргумент — это `GWP_INVALID_EVALUATOR_ID`, код `GWP_ERROR*` или `0` (см. таблицы выше).

## Консоль: evaluator_list

Команда `evaluator_list` печатает в лог все регистрации:

```
- [goap] 1 native evaluator(s):
-   #1    gw_npc                   property=188117 lua=eva_npc_vs_heli          mode=shadow installed=37   skipped=4    absent=0    native=81234 lua_calls=81234 mismatches=12
```

Колонки: `#` — id регистрации, id аддона, `property` — id свойства, `lua` — имя Lua-эвалюатора (`*` — любой), `mode` — `lua` / `native` / `shadow`, `installed` и `skipped` — как в `GwpEvaluatorStats`, `absent` — НПС, у которых свойства нет (схема не их), `native` — вызовы натива, `lua_calls` — вызовы Lua-эвалюатора через прокси, `mismatches` — расхождения в `shadow`. Снятая регистрация, чьи прокси ещё не убраны из планировщиков, помечена ` (removed)` до ближайшей безопасной точки кадра.

Следом та же команда печатает регистрации экшенов (`action_register`):

```
- [goap] 1 native action(s):
-   #<N>  <аддон>                  planner=<P> action=<A> lua=<имя> mode=<режим> installed=<I> skipped=<S> absent=<B> native=<n> lua_steps=<l> handovers=<h> running=<rn>/<rv>
```

Колонки: `planner` — `planner` регистрации (`4294967295` — `GWP_PLANNER_MAIN`), `action` — id экшена, `mode` — `lua` / `native` / `verify`, `native` и `lua_steps` — `native_steps` и `lua_steps` из `GwpActionStats`, `handovers` — передачи прогона Lua, `running` — `running_native/running_verify`; остальные — как у эвалюаторов.

## Профилирование

С ключом `-npc_cpp_profile` время каждого нативного вызова попадает в топ скриптовых эвалюаторов отчёта (`* npc_cpp_profile script_evaluator_top=<N>`) отдельной строкой `<lua_name>#native`, например `eva_npc_vs_heli#native` (`property#native`, если `lua_name` не задан). Lua-эвалюатор внутри прокси меряется, как раньше, под своим именем. Поэтому:

| Режим | Строки в топе |
|---|---|
| `LUA` | `eva_npc_vs_heli` |
| `SHADOW` | `eva_npc_vs_heli` и `eva_npc_vs_heli#native` |
| `NATIVE` | `eva_npc_vs_heli#native` |

У строки `#native` `cache_hits` всегда `0`: кэш плагина движку не виден, в `calls` входят все вызовы, в том числе ответы из кэша плагина. В топ попадают только самые дорогие строки: дешёвый натив может в нём не показаться. Как читать отчёт — "[Консоль и профиль](../console/#профилирование)".

## Отличия от Lua-эвалюатора

| | Lua-эвалюатор | Нативный эвалюатор |
|---|---|---|
| как появляется | схема: `manager:add_evaluator(id, evaluator(...))` у каждого НПС | одна `evaluator_register` на все НПС; ставится поверх Lua-эвалюатора схемы |
| сколько на свойство | один | одна регистрация на пару «планировщик + свойство» на все плагины |
| смена на лету | нет: `remove_evaluator` удаляет объект | `evaluator_set_mode` для всех НПС сразу, Lua-эвалюатор сохранён внутри прокси |
| кэш | политика движка по имени (`npc_perf_evaluator_cache.ltx`) и свой кэш в `storage` | только свой, на стороне плагина |
| сейв | `save` / `load` эвалюатора в поток планировщика | в сейв ничего не пишет; поток — Lua-эвалюатора |
| мёртвые и зомбированные | константный эвалюатор схемы | не трогаются, `skipped` |
| исключение | ошибка Lua в логе | все регистрации плагина сняты, свойства вернулись Lua |
| профиль | строка `<имя>` в топе эвалюаторов | строка `<имя>#native` |

## Пример: gw_npc и eva_npc_vs_heli

Первый потребитель группы — официальный плагин `GlobalWar/addons/gw_npc/` (`addon.ltx`, `src/gw_npc.cpp`; список частей — в комментарии в начале `gw_npc.cpp`). В нём `std::array<NativeEvaluator*, 34> m_parts` — 34 части-эвалюатора: 31 именованная из таблицы ниже, ещё 2 регистрации тех же эвалюаторов в подпланировщиках (`danger` — в подпланировщике опасности 91, `combat_enemy` — в подпланировщике боя 89; обе — одна часть) и эвалюатор `reach_task` (`reached_task_location`, `reach_task.cpp`, planner 88).

Нативное поведение включено всегда: on/off-переключателей у частей нет, Lua работает только как запасной путь, когда плагина нет или часть не смогла зарегистрироваться. Для отладки есть консольный cvar `gw_npc_debug_shadow`: `0` (по умолчанию) — всё нативно; `1` — части с режимом сверки (эвалюаторы, экшены, входы, `move_mgr`, биндер монстров, части опасности) работают в shadow/verify: решает Lua, натив считает параллельно и сверяет; `2` — сверка только части `script_danger_eval`. Остальные переменные плагина — числовые тюнеры (`gw_npc_*_ms`, `*_budget`, `*_budget_us`, `lane_*`, `budget_adaptive` / `_min_pct`, `meet_far_dist`, `meet_far_fresh_ms`, `usability_fresh_ms`, `state_mgr_idle_skip_ms`). Имена вида `gw_npc_input_*` и `gw_npc_scan_*` в отчёте и логе — имена частей, а не консольных переменных.

В число 34 не входят отдельные части плагина: входы биндера (`binder_body`, быстрые пути `input_*`, сканеры `scan_*`), нативный менеджер состояний (`state_mgr/*`) с экшенами главного планировщика (`state_mgr_to_idle_combat` / `_alife` через `action_register`) и нативный экшен задачи `reach_task_action` (`reach_task_location` планировщика 88, тоже через `action_register`).

| Часть | Файлы | Lua-эвалюатор, скрипт (свойство) |
|---|---|---|
| спрятаться от враждебного вертолёта | `npc_vs_heli.*` | `eva_npc_vs_heli`, `axr_npc_vs_heli.script` (188117) |
| вызвать по рации вертолёт своей группировки | `radio_in_heli.*` | `eva_radio_in_heli`, `axr_radio_in_heli.script` (188116) |
| скриптовый бой вместо боя движка | `script_combat.*` | `script_combat`, `xr_combat.script` (1184) |
| разбить деревянный ящик рядом | `npc_vs_box.*` | `eva_npc_vs_box`, `axr_npc_vs_box.script` (188120) |
| НПС ранен | `wounded.*` | `wounded`, `xr_wounded.script` (2084) |
| раненый ещё может драться | `wounded.*` | `can_fight`, `xr_wounded.script` (2085) |
| рядом опасность | `danger.*` | `danger`, `xr_danger.script` (8; главный планировщик и подпланировщик опасности) |
| скриптовая опасность | `danger.*` | `script_danger`, `xr_danger.script` (188113) |
| актор в контакте для разговора | `danger.*` | `meet_contact`, `xr_meet.script` (1105) |
| не стрелять: свой на линии огня | `dont_shoot.*` | `eva_dont_shoot`, `rx_ff.script` (18803) |
| обыскать труп | `corpse_exist.*` | `corpse_exist`, `xr_corpse_detection.script` (124) |
| подобрать предмет | `gather_items.*` | `eva_gather_itm`, `xr_gather_items.script` (90005) |
| помочь раненому союзнику | `wounded_exist.*` | `wounded_exist`, `xr_help_wounded.script` (129) |
| зажечь костёр | `campfire.*` | `eval_turn_on_campfire`, `axr_turn_on_campfire.script` (188114) |
| добить раненого врага | `kill_wounded.*` | `eva_kill_wounded`, `xrs_kill_wounded.script` (188112) |
| менеджер состояний готов к бою | `state_mgr/main_evaluators.*` | `state_mgr_idle_combat_shim`, `state_mgr.script` (175) |
| менеджер состояний готов к alife | `state_mgr/main_evaluators.*` | `state_mgr_idle_alife_shim`, `state_mgr.script` (176) |
| у НПС активна схема логики | `state_mgr/main_evaluators.*` | `state_mgr_logic_active`, `state_mgr.script` (178) |
| враг есть (с ожиданием после боя) | `combat_schemes.*` | `evaluator_combat_enemy`, `post_combat_idle.script` (7; главный планировщик и подпланировщик боя 89) |
| зомбированный: скриптовый бой | `combat_schemes.*` | `combat_zombied`, `xr_combat_zombied.script` (3184) |
| бой из укрытия | `combat_schemes.*` | `eva_fight_from_cover`, `axr_fight_from_cover.script` (188118) |
| актор достаёт НПС | `combat_schemes.*` | `evaluator_abuse`, `xr_abuse.script` (1194) |
| ответить на удар в рукопашной | `facer.*` | `eva_facer`, `xrs_facer.script` (18815) |
| подкрадывающийся враг сзади | `facer.*` | `eva_steal_up_facer`, `xrs_facer.script` (18816) |
| кемпер: конец схемы | `work_schemes.*` | `camper_end`, `xr_camper.script` (1155) |
| кемпер: ближний бой | `work_schemes.*` | `camper_close_combat`, `xr_camper.script` (1156) |
| патруль: конец схемы | `work_schemes.*` | `patrol_end`, `xr_patrol.script` (2324) |
| патруль: НПС командует | `work_schemes.*` | `patrol_comm`, `xr_patrol.script` (2325) |
| walker: схема активна | `work_schemes.*` | `walker_need`, `xr_walker.script` (4445) |
| анимточка: схема активна | `work_schemes.*` | `animpoint_need`, `xr_animpoint.script` (575) |
| анимточка: НПС дошёл | `work_schemes.*` | `animpoint_reach`, `xr_animpoint.script` (576) |

Эвалюаторы `state_mgr_idle_combat` и `state_mgr_idle_alife` натив заменяет только у НПС с нативным менеджером состояний: `state_mgr.bind_manager` даёт им Lua-имя с суффиксом `_shim`, когда менеджер — прокладка плагина, а регистрация берёт только это имя. У НПС с Lua-менеджером имя прежнее, и в `evaluator_list` они видны как `skipped` (и все сталкеры, пока менеджер состояний — Lua). В отчёте профиля Lua-строки таких НПС тоже идут с суффиксом `_shim`, а строка политики кэша `state_mgr_idle_combat = ...` в `npc_perf_evaluator_cache.ltx` к ним не применяется (у обоих имён без строки действует `solve`). При `gw_npc_debug_shadow 1` натив не трогает флаги `combat`/`alife` менеджера: их пишет Lua-эвалюатор, натив только отвечает, как ответил бы сам.

Почти все части — в главном планировщике; `danger` регистрируется ещё и в подпланировщике опасности (`91`, `stalker_ids.action_danger_planner`), `combat_enemy` — ещё и в боевом (`89`); `reach_task` стоит только в подпланировщике alife (`88`). Вспомогательные части: `heli_tracker.*` — вертолёты онлайн (биндер на класс `C_HLCP_S`, натив `db.heli`), `lua_facts.*` — то, что эвалюаторы ещё берут у Lua, как можно реже, `scan_common.*` — общие проверки частей-сканеров (`corpse_exist`, `gather_items`, `wounded_exist`, `campfire`, `kill_wounded`). `binder_body.*` — входы эвалюаторов, которые считает биндер НПС (опасность, встреча, ранение, сканеры, `rx_ff`, фейсер): плагин сам решает, когда звать `xr_motivator.run_inputs` для каждого НПС (раз в кадр до планировщика), а Lua-биндер этот блок пропускает. Поверх расписания — нативные сканеры (`scan_corpse` / `_gather` / `_help_wounded` / `_kill_wounded`) и быстрые пути входов (`binder_input.*`, `meet_input.cpp`, `usability_input.cpp`): они считают часть ответа входа нативно, остальное оставляют Lua; какие именно ветки нативные, видно в исходниках плагина. Общая основа — `native_evaluator.*`: режим, регистрация, кэш ответа на НПС, зоны Tracy. Ниже — на примере `npc_vs_heli`.

**Новая часть сразу нативная.** Часть попадает в плагин только после проверки в режиме shadow в игре (так прошёл `npc_vs_heli`), и отдельного on/off-переключателя у неё нет. Сверить её с Lua можно в любой момент: `gw_npc_debug_shadow 1` в консоли. `required = false` в манифесте: без плагина всё делает Lua, как раньше.

Регистрация в `on_init`. Натив ставится, только если в движке есть всё нужное: группа биндеров, функции до `alife_squad_commander` включительно (одна проверка `GWP_API_HAS`), ключи хранилища, которые читает часть, а вертолётным частям — ещё и биндер вертолётов. Иначе свойство остаётся у Lua, причина — в логе. Часть описывается конфигом, остальное делает база `NativeEvaluator`:

```cpp
// npc_vs_heli.cpp: что заменяет часть (имя для лога, свойство, имя Lua-эвалюатора, планировщик, кэш скрипта)
constexpr NativeEvaluator::Config kConfig{
    "npc_vs_heli", 188117 /* axr_npc_vs_heli.evaid */, "eva_npc_vs_heli", GWP_PLANNER_MAIN,
    500 /* EVAL_CACHE_TTL_HELI */, 97 /* EVAL_CACHE_JITTER_MOD */ };

// native_evaluator.cpp, NativeEvaluator::start (сокращено): режим и регистрация.
// part_mode: NATIVE, а при отладочном gw_npc_debug_shadow 1 - SHADOW (Lua решает, натив сверяет)
m_mode = native_mode::part_mode(api);
m_id = api->evaluator_register(self, m_config.planner, m_config.property, m_config.lua_name, &trampoline, this,
    m_mode);
```

Отладочный cvar читается раз в 30 кадров; смена режима — один вызов, кэш части при этом сбрасывается, чтобы ответ одного режима не перешёл в другой:

```cpp
// native_evaluator.cpp, NativeEvaluator::watch_switch (из level_on_frame)
const uint32_t mode = native_mode::part_mode(m_api); // что сейчас просит gw_npc_debug_shadow
if (mode != m_mode && m_api->evaluator_set_mode(m_self, m_id, mode) == GWP_OK)
{
    m_log->info("{}: {} -> {}", m_config.name, mode_name(m_mode), mode_name(mode));
    m_mode = mode;
    reset();
}
update_ttl(); // режим или ai_evaluator_ttl_ms могли смениться
```

Срок кэша в работе (`m_ttl_ms`) — `m_config.ttl_ms` (кэш самого Lua-скрипта, действует во всех режимах), а в режиме `NATIVE` — больший из него и срока строки `npc_perf_evaluator_cache.ltx` (`ai_evaluator_ttl_ms 0` выключает сроки файла, как у Lua-эвалюаторов). Смена срока сбрасывает кэш; срок виден в минутном отчёте части (`ttl N ms`).

Сама функция — трамплин с `try` / `catch` (исключение не должно выйти в движок) и кэш как в Lua:

```cpp
// native_evaluator.cpp (без зон Tracy)
int GWP_CALL NativeEvaluator::trampoline(void* user, GwpObjectId npc)
{
    try { return static_cast<NativeEvaluator*>(user)->evaluate(npc) ? 1 : 0; }
    catch (...) { return 0; }
}

bool NativeEvaluator::evaluate(GwpObjectId npc)
{
    const uint32_t now = m_api->level_time_ms();
    const GwpStorageHandle entry = m_api->storage_handle(npc);
    if (m_ttl_ms == 0)
        return compute(npc, now, entry); // script_combat: дёшево, без кэша
    Cached& cached = m_cache[npc];
    // Хэндл записи - одна жизнь id: НПС, получивший id ушедшего, чужой ответ не получит.
    // Срок дальше одного TTL впереди - от прошлого уровня (time_global начинается заново).
    const uint32_t span = m_ttl_ms + m_config.jitter_mod;
    if (cached.entry == entry && now < cached.expire && cached.expire - now <= span)
        return cached.result;
    cached.result = compute(npc, now, entry);
    cached.entry = entry;
    cached.expire = now + m_ttl_ms + (m_config.jitter_mod ? npc % m_config.jitter_mod : 0u); // 500 мс + id % 97
    return cached.result;
}
```

`compute` проверяет те же условия, что Lua-эвалюатор, но в более дешёвом порядке: все условия соединены через «и» и не имеют побочных эффектов, поэтому порядок не меняет ответ. Дешёвые проверки — натив: есть ли вертолёты вообще, жив ли НПС (`object_is_alive`), поля `db.storage` (`active_scheme == "camper"`, `rx_dont_shoot`, `help_wounded.selected_id`, `panicked`, `danger_flag`) через `storage_get`, инфопоршень `npcx_beh_ignore_combat`, враг рядом и недавно (`npc_best_enemy`, `npc_memory_time`, `npc_memory_position`), враждебный вертолёт ближе √56000 ≈ 237 м по горизонтали (`character_community` против `faction` вертолёта), граната (`npc_best_danger`). Условия, которые живут в Lua, берёт `LuaFacts` (`lua_facts.*`) через `script_call` как можно реже (выброс и день — один ответ на кадр, сюжетный НПС — один на жизнь, `IsWounded` — натив по полям `wounded.*` хранилища, Lua — пока их нет) и **только после того, как враждебный вертолёт найден**, то есть почти никогда:

```cpp
// npc_vs_heli.cpp, конец NpcVsHeli::compute
if (!m_api->info_has(npc, "npcx_is_companion") && m_facts->story_object(npc, entry)) // get_object_story_id
    return false;
if (m_facts->surge(now)) // xr_conditions.surge_started
    return false;
if (m_facts->wounded(npc, entry)) // IsWounded
    return false;
return true;
```

Lua-эвалюатор, кроме ответа, обновляет кэши, которыми пользуется его экшен (цель-вертолёт, список ближних вертолётов). Экшен обновляет их сам, когда они устарели, поэтому в режиме `NATIVE` поведение схемы не меняется.

Раз в минуту, для каждой части плагин пишет в лог отчёт по `evaluator_stats`:

```
* [plugin:gw_npc] npc_vs_heli evaluator (shadow): 37 NPC(s), 4 skipped, native 81234 / lua 81234 calls, mismatches 12
```

`NPC(s)` — `installed`. `evaluator_list` печатает те же счётчики в любой момент.

## Как сравнивать режимы

1. Нативное поведение включено всегда, Lua-версии для сравнения в консоли нет. Сверка с Lua — один отладочный cvar `gw_npc_debug_shadow`, он действует на все части сразу.
2. `gw_npc_debug_shadow 1` в консоли. В логе — `* [plugin:gw_npc] npc_vs_heli: native -> shadow` (cvar читается раз в 30 кадров). Играйте там, где летают вертолёты, и смотрите отчёт раз в минуту или `evaluator_list`. Небольшое число `mismatches` на смене состояния ожидаемо: shadow сравнивает свежие ответы (`evaluate_uncached`, кэш движка обходится), но у Lua-скрипта остаётся собственный кэш 500 мс и кэш цели-вертолёта 200 мс, а кэш натива живёт со своей фазой (в `NATIVE` — из `npc_perf_evaluator_cache.ltx`, в `SHADOW` — script TTL). Устойчиво заметная доля расхождений от числа вызовов — это разница в логике.
3. `gw_npc_debug_shadow 0` (по умолчанию): поведение НПС задаёт натив. С ключом `-npc_cpp_profile` строка `eva_npc_vs_heli` в топе эвалюаторов исчезает, появляется `eva_npc_vs_heli#native`.
4. Переключение мгновенное, сейв от режима не зависит. `gw_npc_debug_shadow 2` включает сверку только части `script_danger_eval`.

## Свои планировщики плагина

```c
typedef uint32_t GwpPlannerId;            /* 0 = GWP_INVALID_PLANNER_ID */
#define GWP_INVALID_ACTION_ID 0xFFFFFFFFu /* "экшена нет" в planner_current_action */

/* Одно условие состояния мира: свойство и его значение (0/1). */
typedef struct GwpWorldProperty
{
    uint32_t id;
    int32_t value;
} GwpWorldProperty;

/* Шаги нативного экшена (planner_add_action, action_register), любой может быть NULL. Обнулите структуру,
   поставьте size. Движок сначала выполняет свою часть (время старта экшена), как Lua-экшен, вызывающий
   action_base.initialize(self). pre_execute и post_execute служат только режиму сверки action_register
   (GWP_ACTION_VERIFY): движок зовёт их прямо до и сразу после шага execute обёрнутого Lua-экшена, чтобы
   плагин принял решение на том же состоянии мира, всухую (без побочных эффектов), и сверил его с тем, что
   сделал Lua. Они видны, когда size их покрывает (старые плагины с короткой таблицей вызовов не получают). */
typedef struct GwpActionVTable
{
    uint32_t size;     /* sizeof(GwpActionVTable) плагина */
    uint32_t reserved; /* 0; не 0 - отказ в planner_add_action и action_register */
    void(GWP_CALL* initialize)(void* user, GwpObjectId npc);
    void(GWP_CALL* execute)(void* user, GwpObjectId npc);
    void(GWP_CALL* finalize)(void* user, GwpObjectId npc);
    void(GWP_CALL* pre_execute)(void* user, GwpObjectId npc);  /* GWP_ACTION_VERIFY: до Lua-шага execute */
    void(GWP_CALL* post_execute)(void* user, GwpObjectId npc); /* GWP_ACTION_VERIFY: после Lua-шага execute */
} GwpActionVTable;
```

### Зачем

Кроме планировщика НПС (`motivation_action_manager`), скрипты строят и **свои** планировщики через `action_planner()`. Главный пример — менеджер состояний: `goap_graph` в `state_mgr_goap.script` создаёт каждому НПС планировщик (`action_planner()`, `planner:setup(npc)`), кладёт в него эвалюаторы и экшены (`state_mgr_weapon_unstrapp`, ...) и ставит цель — свойство `end` в `true`; `state_mgr.script` зовёт `planner:update()` в апдейте НПС. Такой планировщик не принадлежит НПС, поэтому `evaluator_register` к нему не применить.

Функции `planner_*` дают плагину **тот же планировщик движка**, который создаёт `action_planner()` в Lua (`CScriptActionPlanner`), но с нативными эвалюаторами и экшенами. Если плагин строит тот же граф — те же свойства, те же экшены с теми же условиями и эффектами, та же цель, — поиск плана тот же, и НПС принимает **те же решения**, что с Lua-планировщиком. Так Lua-планировщик переносится в C++ целиком, а не по одному эвалюатору.

### Жизненный цикл

- `planner_create(self, npc)` создаёт пустой планировщик для онлайн-объекта `npc` (как `action_planner()` и `planner:setup(npc)` в Lua) и возвращает его id. `GWP_INVALID_PLANNER_ID` — нет уровня, объекта нет онлайн или он уже удаляется, `self == NULL`, вызов не с главного потока, плагин упал и ещё не выгружен (см. "[Падения в колбэках планировщика](#падения-в-колбэках-планировщика)") или планировщиков больше 65535 (`! [plugin:<id>] planner_create: more than 65535 planners`). У одного объекта может быть несколько планировщиков. Id не используется повторно сразу: в нём есть счётчик поколений своего слота (номер слота — младшие 16 бит id, поколение — старшие), поэтому старый id удалённого планировщика не указывает на новый, занявший его слот, пока в этом же слоте не создадут 65535 планировщиков.
- Планировщик принадлежит объекту и плагину, который его создал. Удаляется он:
  - вместе с объектом — на его `net_Destroy` (уход в офлайн, удаление): **после** `on_destroy` биндеров плагинов и события `npc_on_net_destroy`, поэтому в них он ещё работает (если объект удаляется изнутри `planner_update` этого планировщика, колбэки больше не зовутся, а сам планировщик удаляется, когда `planner_update` вернётся);
  - вместе с плагином — при его выгрузке;
  - вызовом `planner_destroy(self, planner)`.
- При удалении `finalize` текущего экшена **не вызывается**: движок просто удаляет эвалюаторы и экшены планировщика. Если экшену нужно что-то вернуть на место, делайте это до `planner_destroy` или в `on_destroy` биндера.
- После удаления id недействителен: функции с `self` возвращают `GWP_ERROR_NOT_FOUND`, `planner_current_action` — `GWP_INVALID_ACTION_ID`, `planner_evaluate` — `-1`.
- В сейв ничего не пишется. Как и менеджер состояний в Lua, планировщик строится заново при каждом выходе объекта в онлайн — удобное место для этого `on_spawn` биндера (см. "[Биндеры объектов](../binders/)").
- Функции с `self` принимают только свои планировщики: чужой для них — как несуществующий, `GWP_ERROR_NOT_FOUND`. `planner_current_action` и `planner_evaluate` читают планировщик любого плагина. `self == NULL` — `GWP_ERROR_INVALID_ARGUMENT`, вызов не с главного потока — `GWP_ERROR_NOT_MAIN_THREAD`.

### Порядок построения

1. **Сначала эвалюаторы.** `planner_add_evaluator(self, planner, property, name, fn, user)` — свойство `property` со значением от `fn` (та же `GwpEvaluatorFn`, что у `evaluator_register`: `1` или `0` для объекта планировщика). `name` — имя эвалюатора внутри движка, как второй аргумент конструктора Lua-эвалюатора (`NULL` — пустое). Одно свойство — один эвалюатор: повтор и `fn == NULL` — `GWP_ERROR_INVALID_ARGUMENT`; чужой или неизвестный планировщик — `GWP_ERROR_NOT_FOUND`.
2. **Потом экшены.** `planner_add_action(self, planner, action_id, name, vtable, user, conditions, condition_count, effects, effect_count)` — экшен `action_id` с предусловиями `conditions` и эффектами `effects` (`value != 0` — `true`): то же, что `action:add_precondition(...)`, `action:add_effect(...)` и `planner:add_action(id, action)` в Lua. **Каждое свойство в условиях и эффектах уже должно иметь эвалюатор в этом планировщике**, иначе отказ `GWP_ERROR_INVALID_ARGUMENT` и `! [plugin:<id>] planner_add_action '<имя>': property <N> has no evaluator` (сам движок проверяет это только в отладочной сборке). Ещё отказы с `GWP_ERROR_INVALID_ARGUMENT`: повтор `action_id`, `vtable == NULL` или `vtable->size < 8`, `vtable->reserved != 0` (поле зарезервировано под будущие версии и должно быть нулём — обнуляйте структуру целиком, `GwpActionVTable vtable{};`), `conditions == NULL` при `condition_count > 0` (то же для эффектов); чужой или неизвестный планировщик — `GWP_ERROR_NOT_FOUND`. Движок копирует `vtable` (не больше своего `sizeof`) и массивы условий: после вызова они плагину не нужны.
3. **Цель.** `planner_set_goal(self, planner, goal, count)` — целевое состояние мира, как `world_state()`, `goal:add_property(...)` и `planner:set_goal_world_state(goal)` в Lua. Новый вызов заменяет цель целиком. Как и в `planner_add_action`, каждое свойство цели должно иметь эвалюатор, иначе отказ `GWP_ERROR_INVALID_ARGUMENT` и `! [plugin:<id>] planner_set_goal: property <N> has no evaluator`.

Достраивать и менять планировщик можно и после первых обновлений — кроме как изнутри его же колбэков (см. "[Колбэки и отказы из них](#колбэки-и-отказы-из-них)").

### Обновление

`planner_update(self, planner)` — это `planner:update()` Lua: планировщик вычисляет свойства, при необходимости ищет план и вызывает шаги экшенов (`initialize` / `execute` / `finalize`). Вызывайте его **там, где Lua вызывал `planner:update()`**, и столько же раз: например, в апдейте НПС из `on_update` биндера. Менеджер состояний в Lua после первого `update()` зовёт его снова, пока текущий экшен меняется и не стал конечным; то же на стороне плагина:

```cpp
// Как цикл в конце state_manager:update() (state_mgr.script): обновлять, пока экшен меняется.
m_api->planner_update(m_self, planner);
uint32_t last = GWP_INVALID_ACTION_ID;
uint32_t id = m_api->planner_current_action(planner);
while (id != GWP_INVALID_ACTION_ID && id != last && !is_terminal_action(id)) // is_terminal_action - своя проверка
{
    m_api->planner_update(m_self, planner);
    last = id;
    id = m_api->planner_current_action(planner);
}
```

| `planner_update` возвращает | Когда |
|---|---|
| `GWP_OK` | обновление прошло |
| `GWP_ERROR_CRASHED` | планировщики плагина остановлены после его падения |
| `GWP_ERROR_NOT_FOUND` | неизвестный, чужой или удалённый планировщик |
| `GWP_ERROR_INVALID_STATE` | вызов из колбэка этого же планировщика |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL` |
| `GWP_ERROR_NOT_MAIN_THREAD` | вызов не с главного потока |

- `planner_current_action(planner)` — `planner:current_action_id()`: id текущего экшена; `GWP_INVALID_ACTION_ID`, если планировщик ещё не обновлялся (`planner:initialized()` в Lua ложно) или id неизвестен.
- `planner_evaluate(planner, property)` — `planner:evaluator(id):evaluate()`: **вызывает** эвалюатор свойства сейчас (то есть функцию плагина) и возвращает `1` / `0`; `-1` — нет такого свойства или планировщика. После падения плагина — `0`.

### Колбэки и отказы из них

- Эвалюатор — чистая и дешёвая функция, как в "[Правилах для нативного эвалюатора](#правила-для-нативного-эвалюатора)": его зовут на каждом поиске плана. `npc` в колбэке — объект планировщика, `user` — указатель из `planner_add_evaluator` / `planner_add_action`.
- Шаг экшена сначала выполняет часть движка (время старта экшена), потом функцию плагина — как Lua-экшен, который первым делом зовёт `action_base.initialize(self)`; `execute` и `finalize` — так же.
- Изнутри колбэков планировщика (пока идёт его `planner_update`) для **этого же** планировщика отклоняются с `GWP_ERROR_INVALID_STATE`: `planner_update`, `planner_destroy`, `planner_add_evaluator`, `planner_add_action`, `planner_set_goal`. С другими планировщиками и остальным API работать можно; `planner_current_action` и `planner_evaluate` работают и для своего.

### Падения в колбэках планировщика

Колбэки защищены так же, как остальные функции плагина: исключение C++ или (на Windows) аппаратное исключение внутри библиотеки плагина перехватывается, игра продолжается.

- Упавший эвалюатор отвечает `0`, упавший шаг экшена пропускается.
- Падение останавливает **весь плагин**, а не только планировщики: снимаются подписки, биндеры, колбэки движка, нативные эвалюаторы и экшены, экспорты. Падение любой другой функции плагина точно так же останавливает и его планировщики.
- Все планировщики плагина останавливаются: их колбэки больше не вызываются, `planner_update` возвращает `GWP_ERROR_CRASHED`, а `planner_create` до выгрузки упавшего плагина возвращает `GWP_INVALID_PLANNER_ID`. Остановленные планировщики остаются, пока их не удалит объект, `planner_destroy` или выгрузка плагина в следующем кадре.
- В общей строке хоста `<что>` — `the evaluator of its planner #<N>` (`action` вместо `evaluator` для шагов экшена), в строках про само исключение — `planner evaluator` или `planner action`.
- После повторной загрузки (следующая загрузка сейва или `plugin_reload`) плагин создаёт планировщики заново.

Строки лога и перезапуск — в "[Падение и перезапуск плагина](../../loading/#падение-и-перезапуск-плагина)".

### Пример: планировщик на каждого сталкера

Плагин строит планировщик из двух свойств и одного экшена, когда сталкер выходит в онлайн, и обновляет его в апдейте биндера. Цель — «оружие в руках»; экшен берёт оружие функциями группы "[Оружие и предметы НПС](../inventory/)".

```cpp
#include <gwp/gwp.hpp>

#include <unordered_map>

namespace
{
constexpr uint32_t kPropAlive = 1;   // свойство: НПС жив
constexpr uint32_t kPropArmed = 2;   // свойство: оружие в руках
constexpr uint32_t kActionArm = 100; // экшен: взять оружие

// Колбэки планировщика получают только user и id объекта, поэтому таблицу движка и хэндл плагина
// держим в глобальных переменных: их заполняет on_init, и они живут, пока загружен плагин.
const GwpEngineApi* g_api = nullptr;
const GwpPlugin* g_self = nullptr; // нужен функциям, которые меняют игру (npc_set_item): лог отказа называет плагин

// Эвалюаторы - чистые функции: только читают состояние, ничего не меняют, поэтому self им не нужен.
int GWP_CALL eval_alive(void*, GwpObjectId npc) { return g_api->object_is_alive(npc) ? 1 : 0; }
int GWP_CALL eval_armed(void*, GwpObjectId npc) { return g_api->npc_weapon_unstrapped(npc); }

// execute экшена: лучшее оружие в руки, как set_item(object.idle, npc:best_weapon()) в Lua.
// Экшен меняет НПС, поэтому первым аргументом - g_self. Код возврата здесь не нужен: если НПС не принял
// оружие, свойство kPropArmed останется 0, и планировщик на следующем update снова выберет этот экшен.
void GWP_CALL arm_execute(void*, GwpObjectId npc)
{
    g_api->npc_set_item(g_self, npc, GWP_OBJECT_IDLE, g_api->npc_best_weapon(npc), GWP_QUEUE_DEFAULT,
        GWP_QUEUE_DEFAULT);
}
} // namespace

class Stalkers : public gwp::Binder
{
public:
    const GwpEngineApi* api = nullptr;
    const GwpPlugin* self = nullptr;

    void on_spawn(GwpObjectId id, std::string_view) override
    {
        const GwpPlannerId planner = api->planner_create(self, id);
        if (planner == GWP_INVALID_PLANNER_ID)
            return;
        // 1. эвалюаторы: каждое свойство условий и эффектов должно уже быть в планировщике
        api->planner_add_evaluator(self, planner, kPropAlive, "my_alive", &eval_alive, nullptr);
        api->planner_add_evaluator(self, planner, kPropArmed, "my_armed", &eval_armed, nullptr);
        // 2. экшен: жив и без оружия в руках -> оружие в руках.
        // {} обнуляет всю таблицу: reserved обязан быть 0, неиспользуемые шаги - NULL.
        GwpActionVTable vtable{};
        vtable.size = sizeof(vtable);
        vtable.execute = &arm_execute;
        const GwpWorldProperty conditions[] = { { kPropAlive, 1 }, { kPropArmed, 0 } };
        const GwpWorldProperty effects[] = { { kPropArmed, 1 } };
        api->planner_add_action(self, planner, kActionArm, "my_arm", &vtable, nullptr, conditions, 2, effects, 1);
        // 3. цель
        const GwpWorldProperty goal[] = { { kPropArmed, 1 } };
        api->planner_set_goal(self, planner, goal, 1);
        m_planners[id] = planner;
    }

    void on_update(std::span<const GwpBinderUpdate> updates) override
    {
        for (const GwpBinderUpdate& u : updates)
        {
            const auto it = m_planners.find(u.id);
            if (it != m_planners.end())
                api->planner_update(self, it->second); // там, где Lua звал planner:update()
        }
    }

    // Сам планировщик движок удалит на net_Destroy объекта сразу после этого вызова: только забываем id.
    void on_destroy(GwpObjectId id) override { m_planners.erase(id); }

private:
    std::unordered_map<GwpObjectId, GwpPlannerId> m_planners;
};

class MyPlugin : public gwp::Plugin
{
    Stalkers m_stalkers; // член класса: живёт дольше привязки

    GwpResult on_init() override
    {
        if (!GWP_API_HAS(api(), npc_set_item))
            return GWP_OK;                     // старый движок: планировщиков и функций оружия нет
        g_api = api();
        g_self = self();                       // для колбэков экшена (npc_set_item требует self)
        m_stalkers.api = api();
        m_stalkers.self = self();
        bind("AI_STL_S", nullptr, m_stalkers); // все сталкеры
        return GWP_OK;
    }
};

GWP_DEFINE_PLUGIN(MyPlugin)
```

Колбэки здесь не ловят исключения, потому что не бросают их. Колбэк, который может бросить, оборачивайте в `try` / `catch`, как трамплин `gw_npc`: иначе остановятся все планировщики плагина.

## Экшены главного планировщика: action_register

Зеркало `evaluator_register` для экшенов: Lua-экшен, который схема положила в планировщик через `manager:add_action(id, action)`, оборачивается прокси `CNativeActionProxy`. Прокси владеет Lua-экшеном и решает, кто исполняет его шаги. Таблица шагов `GwpActionVTable` общая для `planner_add_action` и `action_register`; она описана в разделе "[Свои планировщики плагина](#свои-планировщики-плагина)".

```c
typedef uint32_t GwpActionRegId; /* 0 = GWP_INVALID_ACTION_REG_ID */

GwpActionRegId action_register(const GwpPlugin* self, uint32_t planner, uint32_t action_id,
    const char* lua_name, const GwpActionVTable* vtable, void* user, uint32_t mode);
```

**Режимы** (`GWP_ACTION_*`):

- `LUA` (0) — экшен работает как раньше;
- `NATIVE` (1) — шаги `initialize` / `execute` / `finalize` исполняет плагин; движковую часть шага (`action_base.initialize` и т. п.) прокси делает сам до вызова плагина;
- `VERIFY` (2) — Lua исполняет как в `LUA`, а плагин получает `pre_execute` / `post_execute` вокруг Lua-шага, чтобы сверить своё решение с реальным результатом (у экшена нет булева ответа, как у эвалюатора, поэтому сравниваются поля состояния, которые экшен пишет).

Режим одного прогона фиксируется на `initialize`: смена режима действует со следующего прогона; прокси, поставленный в уже начатый прогон, ведёт его в `LUA` до следующего `initialize`. Шаги нужны только своего режима: для `VERIFY` достаточно `pre_execute` и/или `post_execute` (остальные могут быть `NULL`), для `NATIVE` — хотя бы одного из `initialize` / `execute` / `finalize`. Если в `vtable` нет ни одного шага текущего режима, прогон идёт в `LUA`.

**Сопоставление по имени.** `lua_name` — имя, с которым Lua-экшен создан (например, `"state_mgr_to_idle_combat_shim"`); НПС, в чьём слоте стоит экшен с другим именем или чужой прокси, не трогается. `NULL` принимает любой Lua-экшен. Так схема даёт нативным НПС экшены с суффиксом `_shim`, а Lua-НПС остаются на своём классе.

**Предусловия, эффекты, сейв.** Предусловия и эффекты Lua-экшена копируются в прокси в обе стороны: `add_precondition` у Lua-объекта после регистрации доезжает до прокси и возвращается при снятии. `save` / `load` планировщика делегируются Lua-экшену байт в байт — формат сейва не меняется.

**Установка и откат.** Регистрация применяется к онлайн-сталкерам и каждому будущему в точке кадра, где ни один планировщик не работает (как у эвалюаторов; повторные попытки — 10 с). `action_unregister` возвращает экшен Lua: нативный на этот момент прогон передаётся по `HandOver` — Lua-экшен получает `initialize` на своём следующем `execute`. Выгрузка плагина делает то же самое. Падение в шаге плагина останавливает плагин целиком: все его экшены возвращаются Lua (идущий прогон передаётся так же); в общей строке хоста `<что>` — `the <шаг> of its action '<lua_name>' (id <N>)`, где `<шаг>` — `initialize`, `execute`, `finalize`, `pre_execute` или `post_execute`. См. "[Падение и перезапуск плагина](../../loading/#падение-и-перезапуск-плагина)".

**Ошибки `action_register`.** `GWP_INVALID_ACTION_REG_ID` — плохой аргумент или пара «планировщик + action_id» уже занята (любым плагином). Причина — в логе: `! [plugin:<id>] action_register: <причина> (mode 0x<mode>)`, где причина:

- `no vtable`;
- `vtable size below the header` (`size < 8`);
- `non-zero vtable reserved field` (`vtable->reserved != 0`: поле зарезервировано и должно быть нулём);
- `a flag bit in mode` (бит `GWP_MODE_FLAGS_MASK`, см. "[Аргумент mode](#аргумент-mode-режим-и-флаги)");
- `unknown mode` (режим больше `GWP_ACTION_VERIFY`);
- `no action id` (`action_id == GWP_INVALID_ACTION_ID`).

Занятая пара — `! [plugin:<id>] action_register: action id <N> is taken by addon '<id>'`. Без `self` — `! [goap] action_register called without the plugin handle (self), ignored`, с другого потока — `! [plugin:<id>] [goap] action_register called outside the main thread, ignored`.

С `-addon_debug` успешная регистрация пишет `* [plugin:<id>] native action #<N> registered: id <A>, planner main, lua '<имя>', mode <M>` (`subplanner` вместо `main`, `*` вместо имени — как у эвалюаторов), смена режима — `* [plugin:<id>] native action #<N>: mode <старый> -> <новый> (from the next run of each action)`.

`action_unregister` и `action_set_mode` возвращают `GWP_ERROR_NOT_FOUND` для неизвестной, чужой или снятой регистрации и `GWP_ERROR_INVALID_ARGUMENT` для `self == NULL`; `action_set_mode` — `GWP_ERROR_NOT_SUPPORTED` для бита флагов или режима больше `GWP_ACTION_VERIFY`; `action_stats` — `0`, как у эвалюаторов.

**Спутники:** `action_unregister(self, action)`, `action_set_mode(self, action, mode)`, `action_stats(action, out)` (счётчики `GwpActionStats`: `mode`, `installed`, `skipped`, `running_native`, `running_verify`, `native_steps`, `lua_steps`, `handovers`; `size` — как у `evaluator_stats`) и `npc_action_running_mode(npc, planner, action_id)` — режим текущего прогона (`-1` — нет такого онлайн-сталкера, планировщика или экшена); её спрашивает Lua-прокладка схемы, прежде чем переслать в плагин событие экшена.

## Функции группы

| Функция | Поток | Описание |
|---|---|---|
| `evaluator_register(self, planner, property_id, lua_name, fn, user, mode)` | главный | поставить натив на свойство всем сталкерам; `GWP_INVALID_EVALUATOR_ID` — отказ, причина в логе |
| `evaluator_unregister(self, evaluator)` | главный | снять регистрацию, свойства возвращаются Lua; `GWP_ERROR_NOT_FOUND` — не своя или неизвестная |
| `evaluator_set_mode(self, evaluator, mode)` | главный | сменить режим для всех НПС сразу; бит флагов в `mode` — `GWP_ERROR_NOT_SUPPORTED` |
| `evaluator_stats(evaluator, out)` | главный | счётчики регистрации; `0` — неизвестный или снятый id |
| `action_register(self, planner, action_id, lua_name, vtable, user, mode)` | главный | обернуть Lua-экшен главного планировщика прокси; `GWP_INVALID_ACTION_REG_ID` — отказ, причина в логе |
| `action_unregister(self, action)` | главный | снять регистрацию, экшен возвращается Lua (нативный прогон — через HandOver) |
| `action_set_mode(self, action, mode)` | главный | сменить режим (действует со следующего прогона); бит флагов в `mode` — `GWP_ERROR_NOT_SUPPORTED` |
| `action_stats(action, out)` | главный | счётчики регистрации; `0` — неизвестный или снятый id |
| `npc_action_running_mode(npc, planner, action_id)` | главный | режим текущего прогона экшена: `GWP_ACTION_LUA/_NATIVE/_VERIFY`, `-1` — нет такого |
| `planner_create(self, npc)` | главный | свой планировщик для онлайн-объекта; `GWP_INVALID_PLANNER_ID` — отказ |
| `planner_destroy(self, planner)` | главный | удалить свой планировщик (без `finalize` текущего экшена) |
| `planner_add_evaluator(self, planner, property, name, fn, user)` | главный | нативный эвалюатор свойства; повтор свойства — отказ |
| `planner_add_action(self, planner, action_id, name, vtable, user, conditions, condition_count, effects, effect_count)` | главный | нативный экшен; каждое свойство условий и эффектов должно иметь эвалюатор, `vtable->reserved` — `0` |
| `planner_set_goal(self, planner, goal, count)` | главный | цель — состояние мира |
| `planner_update(self, planner)` | главный | `planner:update()`: поиск плана и шаги экшенов; из своих колбэков — отказ |
| `planner_current_action(planner)` | главный | текущий экшен; `GWP_INVALID_ACTION_ID` — ещё не обновлялся |
| `planner_evaluate(planner, property)` | главный | вызвать эвалюатор свойства сейчас: `1` / `0`, `-1` — нет свойства |

Типы: `GwpEvaluatorId` (`0` = `GWP_INVALID_EVALUATOR_ID`), `GwpEvaluatorFn`, `GwpEvaluatorStats`, `GwpPlannerId` (`0` = `GWP_INVALID_PLANNER_ID`), `GwpWorldProperty`, `GwpActionRegId` (`0` = `GWP_INVALID_ACTION_REG_ID`), `GwpActionVTable`, `GwpActionStats`. Константы: `GWP_EVALUATOR_LUA`, `GWP_EVALUATOR_NATIVE`, `GWP_EVALUATOR_SHADOW`, `GWP_ACTION_LUA`, `GWP_ACTION_NATIVE`, `GWP_ACTION_VERIFY`, `GWP_MODE_MASK`, `GWP_MODE_FLAGS_MASK`, `GWP_PLANNER_MAIN`, `GWP_INVALID_ACTION_ID`.

Функции — в конце `GwpEngineApi`, версия 0.1. Проверка наличия группы: `GWP_API_HAS(api, evaluator_stats)`; планировщиков плагина — `GWP_API_HAS(api, planner_evaluate)`; экшенов главного планировщика — `GWP_API_HAS(api, action_stats)`; `npc_action_running_mode` объявлена позже и проверяется отдельно — `GWP_API_HAS(api, npc_action_running_mode)`.
