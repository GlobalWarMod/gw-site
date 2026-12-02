---
title: "Аддоны: рецепты"
description: "Четыре частые задачи от пустой папки до каталога. Каждый рецепт — минимальный рабочий путь; подробности — по ссылкам."
sidebar:
  label: "Рецепты: от нуля до каталога"
  order: 5
importedUpdated: 2026-11-15
---

Четыре частые задачи от пустой папки до каталога. Каждый рецепт — минимальный рабочий путь; подробности — по ссылкам.

## Общее для всех рецептов

**Папка разработки.** Держите аддоны в своей папке вне игры, например `D:\work\my_addons\<id>\`, и запускайте игру с ключом `-addon_dir`:

```bat
rem -addon_dir - папка С АДДОНАМИ: движок ищет addon.ltx ровно на уровень
rem ниже неё (D:\work\my_addons\<id>\addon.ltx).
rem Аддоны из неё включены всегда: список лаунчера appdata\addons.ltx
rem на них не действует, ничего вписывать не нужно.
xrEngine.exe -addon_dir "D:\work\my_addons"
```

Если положить аддон прямо в `GlobalWar\addons\`, а лаунчер уже записал `appdata\addons.ltx`, аддон будет `disabled` (`not listed in appdata/addons.ltx`) — включите его в лаунчере или используйте `-addon_dir`.

**Проверка в игре.** Консоль `addon_list` — аддон в состоянии `active` (под списком — легенда состояний). Лог — `GlobalWar\appdata\logs\openxray_<пользователь>.log`, строки с тегом `[addon:<id>]`. Ошибки раскладки движок подсказывает сам: папка контента не в `gamedata\`, `addon.ltx` на уровень глубже, `-addon_dir` на папку самого аддона (см. "[Ограничения и диагностика](../troubleshooting/)").

**Проверка перед публикацией** — одной командой, тем же валидатором, что у CI каталога:

```bat
rem gw_addon_tool.pyz - один файл, Python 3.10+:
rem https://github.com/Global-War-Addons/index/releases/latest/download/gw_addon_tool.pyz
rem Первый аргумент - рабочая папка аддона; --repo - клон его репозитория
rem (addon.ltx + catalog/), если он отдельно.
rem В конце отчёта RESULT: READY - можно публиковать;
rem NOT READY - у каждой находки есть строка fix: что исправить.
rem Код выхода: 0 - READY; 1 - ошибки или остатки шаблона (NOT READY);
rem 2 - сбой самого запуска.
rem Слияние с файлами игры проверяет gw_merge ревизии 3+
rem (<игра>\bin\gw_merge.exe, --gw-merge <путь> или GW_MERGE):
rem без него эти проверки - в NOT CHECKED, остальное проверяется.
python gw_addon_tool.pyz check D:\work\my_addons\my_tex --repo D:\repos\my_tex
```

**Публикация** (подробно — "[Публикация в каталоге](../publishing/)"):

1. Заявка «новый аддон» (Issue) в репозитории `Global-War-Addons/index`; после одобрения бот создаёт репозиторий `Global-War-Addons/<id>` из шаблона и приглашает вас. Заполните в нём карточку `catalog/` (README шаблона).
2. Токен GitHub (fine-grained, `Contents: write` на репозиторий аддона).
3. Лаунчер → «Аддоны» → «Режим автора»: рабочая папка и репозиторий → «Проверить» → «Проверить и упаковать» → токен → «Опубликовать».
4. CI каталога опрашивает организацию каждые 15 минут: версия появляется в каталоге примерно через 15 минут. Первая публикация и новые возможности (`[capabilities]`) — после просмотра модератором.

## Не заменяйте базовые скрипты и конфиги целиком

Копия базового файла в своём аддоне — самый хрупкий путь. Её приходится сливать с другими аддонами и переносить на каждую новую версию игры (`game_version`, дельты), а при слиянии Lua действует строгое правило: если две стороны по-разному изменили одну область кода верхнего уровня (код между функциями), это **конфликт всей области**. Типичный случай — два аддона дописали каждый свой `RegisterScriptCallback(...)` в конец одного базового скрипта: побеждает один, код второго в игру не попадает (см. "[Код верхнего уровня Lua](../files/#код-верхнего-уровня-lua)").

Вместо этого:

| Нужно | Чем | Где описано |
|---|---|---|
| изменить ключи конфига | патч DLTX `mod_<файл>_<id>.ltx` | "[Патчи](../patches/)" |
| изменить узел XML или строку перевода | XMLOverride `mod_<файл>_<id>.xml` | там же |
| изменить поведение функции базы | хук `addons.hook_before` / `hook_after` / `hook` | "[Справочник addons.*](../lua_api/#хуки)" |
| отреагировать на событие игры | `RegisterScriptCallback` из своего модуля | "[Lua-часть аддона](../lua/#события)" |
| своё условие или эффект логики | `addons.register_condition` / `register_effect` | "[Справочник addons.*](../lua_api/)" |

Ошибка в колбэке, переданном через `addons.*` (условие, эффект, хук, опция), не роняет игру: движок ловит её, пишет `! [addon:<id>] ... failed:` со стеком и подставляет безопасное значение (условие — `false`, хук — вызов идёт дальше без него). Подробно — "[Защищённые вызовы колбэков](../lua/#защищённые-вызовы-колбэков)".

## Рецепт 1. Замена текстуры

Аддон кладёт файл с тем же путём и именем, что у файла базы, — игра берёт его вместо базового.

```
D:\work\my_addons\my_tex\
  addon.ltx
  gamedata\                     весь контент аддона - только внутри gamedata\
    textures\wpn\wpn_ak74.dds   тот же путь, что у текстуры базы
                                (относительно gamedata\)
```

```ini
; addon.ltx
[addon]
; a-z 0-9 _, до 64 символов; по нему аддон виден в логе: [addon:my_tex]
id      = my_tex
; MAJOR.MINOR.PATCH; тег релиза будет v1.0.0
version = 1.0.0
; главное назначение: для каталога (фильтр по типу);
; движок от него ничего не меняет
type    = graphics
; api_min не нужен: в аддоне нет кода, его ставят только аддонам
; с [lua], скриптами или плагином
```

Проверка:

- в логе `~ [addon:my_tex] replaces 1 base files (console: addon_files my_tex)`: `~` здесь не ошибка, а пометка «заменяет файлы базы»;
- консоль `addon_resource textures\wpn\wpn_ak74.dds` — какой слой отдаёт файл (так же можно узнать точное имя базовой текстуры: база лежит в архивах `.db`);
- `addon_files my_tex` — список заменённых файлов.

Где спотыкаются: папка `textures\` в корне аддона, а не в `gamedata\` — она не монтируется, движок пишет `~ [addon:my_tex] folder 'textures' at the root of the addon is not mounted: the content of an addon lies in gamedata\ (move it to ...)`; архив распакован в папку с тем же именем (`my_tex\my_tex\addon.ltx`) — подсказка `... move the contents of ... up into ...`. Новые файлы и правки видны после перезапуска игры.

Если текстура нужна только вашей модели, а базовые модели должны остаться как были, — `[private]` и алиас `@<id>` ("[Замена файлов и конфликты](../files/#приватные-файлы-private)").

## Рецепт 2. Правка оружия через DLTX

Патч меняет только нужные ключи секции, не копируя файл. Имя секции ищите в конфигах базы: например, `[wpn_ak74]:wpn_ak74_n` в `configs\weapons\weapons.ltx`.

```
D:\work\my_addons\my_ak\
  addon.ltx                              [addon]: id, version, type = content
                                         (api_min не нужен)
  gamedata\configs\mod_system_my_ak.ltx  патч дерева system.ltx
```

```ini
; gamedata\configs\mod_system_my_ak.ltx
; Имя: mod_<имя цели>_<что угодно>.ltx. Цель - system.ltx в той же
; папке configs\: патч применяется ко всему дереву system.ltx, включая
; файлы из #include (там и лежит weapons.ltx).
; id аддона в имени патча - чтобы в логе и в конфликтах сразу было
; видно, чей он.

; "!" - правка существующей секции; без "!" секция заменилась бы целиком
![wpn_ak74]
; задать или заменить ключ (у базы 650 - унаследован от wpn_ak74_n)
rpm           = 700
; остальные ключи секции и её родители остаются как в базе
ammo_mag_size = 45
```

Проверка:

- в логе `* [addon:my_ak] ...mod_system_my_ak.ltx patches ...system.ltx` — патч найден и применён;
- консоль `dltx_conflicts` — кто ещё правит те же ключи и кто победил (`dltx_conflicts all` — все пропатченные ключи, и без конфликтов);
- опечатка в имени патча (`mod_sytem_my_ak.ltx`) или патч не в той папке — `~ [patches] [my_ak] gamedata\configs\mod_sytem_my_ak.ltx: no file of this folder is its target (...) - check the name and the folder`.

Горячей перезагрузки конфигов нет: после правки патча перезапустите игру. Синтаксис (`!key` — удалить ключ, `>key` / `<key` — дописать или убрать элементы списка, смена родителей, `!![sec]`) — "[Патчи конфигов, XML и строк](../patches/#синтаксис)".

## Рецепт 3. Lua-механика с опцией и сохранением

Готовый образец целиком — квест «Охота» аддона [`gwd_quests`](https://github.com/Global-War-Addons/gwd_quests) (в воркспейсе — `addons_gwd\gwd_quests`). Любой торговец группировки игрока предлагает задание: убить за игровые сутки N бойцов ближайшего враждебного отряда, N — опция. Отряд-цель отмечен на карте. Сдать задание и получить награду (10000 и 3 аптечки) можно у любого торговца группировки. Задание разовое. Всё задание — одна Lua-таблица для `addons.register_task`. Секция `task_manager.ltx`, свои условия, функтор задания и `save_state` не нужны: выдачу, диалоги, прогресс, метки, срок, награду и сейв ведёт API заданий, подробно — "[Как сделать: задания (квесты)](../howto/quests/)". `gwd_quests` — пример квестов в аддонах: у каждого квеста свой модуль скрипта и свои строки. Код подробно прокомментирован, в `README.md` аддона — проверка по шагам. Запуск: `-addon_dir "C:\Games\stalker\GW\addons_gwd"` (или папка, куда скопирован `gwd_quests`).

```
gwd_quests\
  addon.ltx
      [addon] + api_min (есть код) + [lua] entry
  gamedata\configs\text\rus\st_gwd_quests.xml, st_gwd_quests_hunt.xml
      строки (rus): общие и квеста; те же id - в text\eng\
  gamedata\scripts\gwd_quests_main.script
      модуль точки входа: on_load - вкладка настроек и register(ctx) квестов
  gamedata\scripts\gwd_quests_hunt.script
      квест «Охота»: register(ctx) - опции и addons.register_task
```

```ini
; addon.ltx (главное)
[addon]
id      = gwd_quests
version = 0.1.0
type    = script           ; геймплей на Lua
api_min = 0.1.0            ; у аддона есть код: минимальная версия Addons API
[lua]
; gamedata\scripts\gwd_quests_main.script; имя начинается с "<id>_",
; чтобы не подменить скрипт базы
entry   = gwd_quests_main
```

```lua
-- gamedata\scripts\gwd_quests_main.script (сокращено; полный код - в образце)
-- on_load: в каждом новом Lua-состоянии, до меню и настроек.
-- Только регистрации - игрового мира ещё нет.
function on_load(ctx)
  -- Вкладка настроек, общая для всех квестов аддона: подпись - строка
  -- ui_mm_<id вкладки> (без неё игрок увидит сырой id)
  addons.options.register_tab({id = "gwd_quests", order = 950})
  -- Модуль квеста - не точка входа: его on_load движок не вызовет. Поэтому
  -- квест регистрирует себя в register(ctx), а зовёт её точка входа - так
  -- владелец регистраций - аддон, чей on_load идёт сейчас
  gwd_quests_hunt.register(ctx)
end
```

```lua
-- gamedata\scripts\gwd_quests_hunt.script (сокращено; полный код - в образце)
function register(ctx)
  -- Опции на вкладке аддона: подписи - строки ui_mm_<id> и ui_mm_<id>_hint.
  -- Значение читается так: addons.options.get("<вкладка>:<id опции>")
  addons.options.register("gwd_quests", {
    id = "gwd_quests_hunt_enabled", typ = "check", default = true
  })
  addons.options.register("gwd_quests", {
    id = "gwd_quests_hunt_kills", typ = "track", default = 3, min = 1, max = 10
  })

  -- Задание целиком - одна таблица. Имя начинается с id аддона: это id
  -- задания в ПДА и ключ его состояния в сейве
  addons.register_task("gwd_quests_hunt", {
    -- Тексты - id строк (литералом текст не пишем) или функция, которая
    -- вернёт текст: API зовёт её раз в 0.5-1 с и сам обновляет ПДА.
    -- task:progress("kill") -> сколько убито, сколько нужно
    title = function(task)
      local n, need = task:progress("kill")
      return task:text("st_gwd_quests_hunt_title", n, need) -- "Охота: 1 из 3"
    end,
    icon = "ui_inGame2_Nochnaya_ohota",

    -- Кто предлагает: любой торговец той группировки, за которую сейчас
    -- играет игрок (диалог «Есть работа?»). Сдать и отменить задание по
    -- умолчанию можно у тех же НПС - у любого торговца группировки
    givers = {role = "trader", faction = "actor"},
    -- Предлагать, пока опция включена. Уже взятое или выполненное задание
    -- API не предлагает само: repeatable = false (по умолчанию) - после
    -- успешной сдачи задание больше не предлагается
    available = function(task)
      return addons.options.get("gwd_quests:gwd_quests_hunt_enabled") and true or false
    end,
    -- Реплика торговца с предложением: %s в строке - число целей, срок (ч) и
    -- награда (деньги, аптечки) - те же числа, что в time_limit и reward ниже
    -- (в образце - константы модуля: реплика не разойдётся с наградой)
    offer_text = function(task, npc)
      return task:text("st_gwd_quests_hunt_job",
        addons.options.get("gwd_quests:gwd_quests_hunt_kills"), 24, 10000, 3)
    end,

    -- «Берусь»: task.data - данные этой выдачи. В сейв они попадут сами
    -- (числа, строки, bool, таблицы), свой save_state не нужен
    on_give = function(task)
      task.data.need = addons.options.get("gwd_quests:gwd_quests_hunt_kills")
      task.data.squad_id = find_target_squad() -- ближайший враждебный отряд
    end,

    -- Цель с прогрессом: под описанием в ПДА - строка «Бойцы отряда-цели: 1/3»
    objectives = {
      {
        id = "kill",
        text = "st_gwd_quests_hunt_obj",
        -- число целей известно только после выдачи - функция
        count = function(task) return task.data.need end,
        -- метка задания на карте ПДА следует за отрядом-целью
        target = function(task) return task.data.squad_id end
      }
    },

    -- Подписка на событие шины: обработчик зовётся, только пока задание
    -- выдано, первым аргументом - task
    events = {
      squad_on_npc_death = function(task, squad, se_npc, killer)
        -- засчитываем бойцов отряда-цели, убитых игроком (id актора - 0)
        if squad.id == task.data.squad_id and killer and killer.id == 0 then
          -- прогресс дошёл до count - API сам переведёт задание в «готово
          -- к сдаче» и поставит метку «вернитесь» на торговца
          task:add_progress("kill", 1)
        end
      end
    },

    time_limit = 24 * 60 * 60,                    -- игровые сутки на охоту
    reward = {money = 10000, items = {medkit = 3}} -- при сдаче любому торговцу
  })
end
```

Что ещё в образце: отряд-цель кончился — колбэк `on_update` (`update_period = 3000`, раз в 3 с; `update_when = "active"` — только пока задание не готово к сдаче) ищет следующий враждебный отряд в `SIMBOARD.squads` (враждебность — `game_relations.get_squad_goodwill_to_actor_by_id`), см. `find_target_squad` и `check_target`. В описании — подпись цели и оставшееся время (`task:time_left()`, `addons.tasks.format_time`). `return_target = "nearest_any"` ставит метку «вернитесь» на ближайшего торговца группировки (онлайн или его отряд на любой локации), а не на выдавшего. Что выдано в награду — `on_reward(task, given, npc)`. Свои реплики сдачи и отказа — `complete_text`, `abandon_reason`, `abandon_reply`. Провал при гибели игрока — `fail`. Данные вне задания (свои счётчики, время) аддон хранит сам: `save_state` / `load_state` под ключом с id аддона, время — через `utils.CTime_to_table`, см. "[Сейвы](../saves/)".

Проверка: `addon_list` — `gwd_quests active`, `lua=gwd_quests_main`. В логе — строки `[addon:gwd_quests]` образца (с `-logs`). «Настройки» → вкладка «Квесты». У торговца своей группировки «Есть работа?» — предложение «Охоты». Lua можно перезагрузить без перезапуска игры: `addon_reload gwd_quests` (для аддонов из `-addon_dir`), взятое задание при этом продолжается. Перед публикацией `gw_addon_tool check` заодно проверит `[capabilities]`: если код пишет файлы (`io.open` на запись), использует `ffi` или `os.execute`, это нужно объявить. Подробно — "[Как сделать: задания (квесты)](../howto/quests/)", "[Lua-часть аддона](../lua/)", "[Справочник addons.*](../lua_api/)".

## Рецепт 4. Нативный плагин

Плагин — библиотека C/C++ (`.dll` / `.so` / `.dylib`), когда Lua не хватает по скорости или по доступу к движку. Путь целиком — "[Плагины: быстрый старт](../../plugins/quick_start/)"; коротко:

1. Своя папка с аддонами `D:\work\my_addons\` с копиями `CMakeLists.txt` и `cmake\` из `GlobalWar\addons\`; в ней папка аддона: `addon.ltx` (`[addon]` с `api_min`, `[plugin] name = <имя библиотеки>`), `CMakeLists.txt` с `gw_add_plugin(...)`, `src\*.cpp` с классом-наследником `gwp::Plugin` и `GWP_DEFINE_PLUGIN`.
2. Сборка: `xray-16\src\gw_plugins\build_plugins.cmd Mixed x64 build D:\work\my_addons` — библиотека ляжет в `<аддон>\bin\windows\x64\`.
3. Запуск: `xrEngine.exe -addon_dir "D:\work\my_addons"`. Строка `~ ... plugin '<имя>' is loaded unchecked` в логе — норма для `-addon_dir`: плагин из папки разработки грузится без сверки хеша и без согласия игрока, поэтому пересобирать его можно сколько угодно (`plugin_reload <id>` подхватит новую сборку без перезапуска).
4. Не вписывайте аддон в `appdata\addons.ltx` вручную: там он `local`, плагину нужно согласие игрока, и оно сбрасывается при каждой пересборке.

**Распространение.** В официальный каталог плагины пока не принимаются (`package_bin`: папка `bin/` в пакете — ошибка). Раздавайте zip с `addon.ltx`, `bin/<ОС>/<архитектура>/` и `gamedata/`; игрок ставит его в лаунчере («Установить из zip») и разрешает плагин — подробно "[Как распространять плагин сейчас](../../plugins/quick_start/#как-распространять-плагин-сейчас)".

## Рецепт 5. Своя вкладка в редакторе фракций

Аддон добавляет в редактор фракций вкладку со своими настройками для каждой фракции — здесь одна галочка «Ночные рейды» на фракцию. Редактор сам кладёт кнопку в ряд вкладок, показывает и прячет контролы, зовёт `refresh` при смене фракции, `save` — по «Сохранить», `discard` — при выходе без сохранения, а после «Создать», «Копировать», «Удалить», «Сбросить» и «Сбросить всё» — `on_faction_*` / `on_reset_all`, чтобы данные вкладки шли за фракциями. Справочник полей и `ctx` — "[Вкладки редактора фракций](../lua_api/#вкладки-редактора-фракций)". Полный тестовый аддон (галочка, строка, кнопка из шаблона редактора, вкладка с намеренной ошибкой, листание) — `GlobalWar\addons\tests\test_fe_tab`.

```
D:\work\my_addons\my_raids\
  addon.ltx
      [addon] (id = my_raids, type = script, api_min) + [lua] entry
  gamedata\configs\ui\my_raids_fe.xml
      шаблоны контролов вкладки
  gamedata\configs\text\rus\st_my_raids.xml
      строки (rus); те же id - в text\eng\
  gamedata\scripts\my_raids_main.script
      модуль точки входа: on_load регистрирует вкладку
```

```xml
<!-- gamedata\configs\ui\my_raids_fe.xml. Корень <w>, как у UI-файлов игры.
     Координаты - внутри контейнера вкладки (ctx.parent, ширина 680 px):
     (0, 0) - левый верхний угол области прокрутки.
     Файла _16 нет: для 16:9 движок возьмёт этот же, область прокрутки
     редактора в обоих режимах одинаковая. -->
<w>
    <my_raids>
        <!-- заголовок; текст - id строки, движок переводит его сам -->
        <caption x="16" y="30" width="600" height="24">
            <text r="190" g="190" b="190" font="graffiti22" align="l"
                  vert_align="c">st_my_raids_caption</text>
        </caption>
        <!-- галочка: текстура штатной галочки игры -->
        <raids x="16" y="70" width="35" height="29" stretch="1">
            <texture>ui_inGame2_checkbox</texture>
        </raids>
        <!-- подпись справа от галочки -->
        <raids_label x="56" y="74" width="500" height="20">
            <text r="190" g="190" b="190" font="arial_14" align="l"
                  vert_align="c">st_my_raids_flag</text>
        </raids_label>
    </my_raids>
</w>
```

```lua
-- gamedata\scripts\my_raids_main.script
-- своя секция в axr_options.ltx: ключи <фракция> = true/false
local SECTION = "my_raids"

-- Сохранённое значение фракции. axr_main.config - общий объект
-- axr_options.ltx (ini_file_ex): r_value(секция, ключ, 1 = boolean,
-- по умолчанию). Писать в тот же объект, а не открывать файл второй раз -
-- иначе кэши разойдутся.
local function stored(faction)
  return axr_main.config:r_value(SECTION, faction, 1, false)
end

-- build(ctx): редактор строит окно (первое открытие, после «Сохранить»,
-- смены разрешения или языка).
-- Ошибка Lua здесь не роняет редактор: движок пишет её в лог
-- "[addon:my_raids] ... build (the tab is not shown) failed" со стеком,
-- а вкладки просто нет в этом окне.
local function build(ctx)
  -- правки до «Сохранить»: фракция -> true/false; ctx.data живёт с окном
  ctx.data.pending = {}
  -- свой CScriptXmlInit; ctx.editor_xml (шаблоны редактора)
  -- ParseFile не трогать
  ctx.xml:ParseFile("my_raids_fe.xml")
  -- контейнер вкладки: прячется и показывается вместе с ней
  local p = ctx.parent
  -- ctx.add - запомнить контрол (ctx.get вернёт его)
  ctx.add("caption", ctx.xml:InitStatic("my_raids:caption", p))
  ctx.add("label", ctx.xml:InitStatic("my_raids:raids_label", p))
  local check = ctx.add("raids", ctx.xml:InitCheck("my_raids:raids", p))
  -- ctx.on: Register в окне под уникальным именем "gw_fe_my_raids_raids"
  -- + колбэк. fn(ctx) зовётся защищённо:
  -- ошибка в нём - строка в логе, кнопка просто ничего не сделала.
  ctx.on("raids", check, ui_events.BUTTON_CLICKED, function(c)
    -- галочка уже переключилась, читаем новое значение
    c.data.pending[c.faction()] = c.get("raids"):GetCheck()
    -- без этого «Сохранить» не позовёт save,
    -- а «Отмена» не спросит подтверждения
    c.mark_edited()
  end)
end

-- refresh(ctx, faction): вкладку показали или в списке выбрали другую
-- фракцию. Может прийти несколько раз подряд, поэтому только выставляем
-- контролы по данным.
local function refresh(ctx, faction)
  local v = ctx.data.pending[faction]
  if v == nil then
    -- несохранённой правки нет - берём сохранённое
    v = stored(faction)
  end
  ctx.get("raids"):SetCheck(v)
end

-- save(ctx): игрок нажал «Сохранить», а вкладка звала mark_edited.
-- Пишем только изменённые фракции.
-- Упадёт - вкладка останется «изменённой»: «Отмена» спросит подтверждение,
-- следующее «Сохранить» позовёт save снова.
local function save(ctx)
  for faction, v in pairs(ctx.data.pending) do
    axr_main.config:w_value(SECTION, faction, v and "true" or "false")
  end
  axr_main.config:save()
  ctx.data.pending = {}
end

-- discard(ctx): редактор закрыли без сохранения («Отмена» / Esc) -
-- правки пропадают.
local function discard(ctx)
  ctx.data.pending = {}
end

-- Действия редактора над фракциями. Без них галочка удалённого слота
-- faction_N досталась бы новой фракции в этом слоте, а «Сбросить» /
-- «Сбросить всё» не сбрасывали бы вкладку.

-- Убрать значение фракции. Удаление слота и сбросы редактор уже записал
-- на диск (выход без сохранения их не отменяет), поэтому пишем сразу,
-- а не по «Сохранить».
local function forget(ctx, faction)
  ctx.data.pending[faction] = nil
  axr_main.config:remove_line(SECTION, faction)
  axr_main.config:save()
end

-- «Копировать фракцию»: слот to - копия from.
-- Это правка до «Сохранить», как любая другая
local function on_faction_copied(ctx, from, to)
  local v = ctx.data.pending[from]
  if v == nil then
    v = stored(from)
  end
  ctx.data.pending[to] = v
  ctx.mark_edited()
end

-- «Удалить фракцию»: freed = true - слот пользователя стёрт и свободен;
-- freed = false - базовая фракция только выключена (галочка в списке
-- вернёт её как была), её значение оставляем
local function on_faction_deleted(ctx, faction, freed)
  if freed then
    forget(ctx, faction)
  end
end

-- «Сбросить» выбранную фракцию и «Сбросить всё»
local function on_faction_reset(ctx, faction)
  forget(ctx, faction)
end

local function on_reset_all(ctx)
  for faction in pairs(axr_main.config:collect_section(SECTION)) do
    axr_main.config:remove_line(SECTION, faction)
  end
  axr_main.config:save()
  ctx.data.pending = {}
end

function on_load(ctx)
  -- Регистрация - в on_load: он идёт до главного меню, и окно редактора
  -- при первом открытии уже видит вкладку.
  -- Регистрация позже тоже работает: окно перестроится при следующем
  -- открытии редактора.
  addons.register_faction_editor_tab{
    -- буквы, цифры, "_"; по нему имена контролов в окне: gw_fe_my_raids_*
    id       = "my_raids",
    -- id строки текста кнопки (кнопка 68 px - подпись короткая)
    caption  = "st_my_raids_tab",
    -- место среди вкладок аддонов слева направо
    order    = 100,
    -- высота области прокрутки вкладки
    scroll_height = 300,
    build    = build,
    refresh  = refresh,
    save     = save,
    discard  = discard,
    -- необязательные колбэки действий над фракциями; зовутся для вкладки,
    -- даже когда она не открыта.
    -- on_faction_created(ctx, faction) здесь не нужен: значение слота убрал
    -- on_faction_deleted, stored() даст false
    on_faction_copied  = on_faction_copied,
    on_faction_deleted = on_faction_deleted,
    on_faction_reset   = on_faction_reset,
    on_reset_all       = on_reset_all
  }
end

-- Читать настройку в игре - тем же stored(): например, в своей механике рейдов
function raids_enabled(faction)
  return stored(faction)
end
```

Проверка:

- в логе нет `gw_registry.register_faction_editor_tab: ...` (отказ пишет причину: повтор id, id базовой вкладки, нет `build` ...);
- «Редактор фракций» — в ряду вкладок после «События» кнопка вашей вкладки; при смене фракции в списке галочка показывает её значение;
- поставить галочку → «Отмена» спрашивает подтверждение; «Сохранить» → в `gamedata\configs\axr_options.ltx` секция `[my_raids]`;
- создать свою фракцию, поставить ей галочку, сохранить, удалить фракцию и создать новую в том же слоте — галочки у новой нет; «Сбросить всё» убирает секцию `[my_raids]`;
- ошибка в своём коде — строка `! [addon:my_raids] faction editor tab 'my_raids' ... failed:` со стеком, редактор работает.

Lua вкладки можно править без перезапуска игры: `addon_reload my_raids` в главном меню, затем снова открыть редактор — окно перестроится с новым кодом. XML и строки перечитываются только после перезапуска.
