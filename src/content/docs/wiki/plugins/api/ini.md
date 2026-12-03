---
title: "Plugin API: конфиги"
description: "Группа даёт плагину чтение ltx-конфигов: system.ltx со всеми секциями оружия, монстров и предметов, и собственных файлов аддона. Это тот же источник данных, что у Lua…"
sidebar:
  label: "Конфиги"
  order: 50
importedUpdated: 2026-11-18
---

Группа доступна с версии **0.1**.

Группа даёт плагину чтение `ltx`-конфигов: `system.ltx` со всеми секциями оружия, монстров и предметов, и собственных файлов аддона. Это тот же источник данных, что у Lua (`system_ini()`, `ini_file()`), но читается он **по хэндлам секций**, а не по именам.

## Почему хэндлы

Одно чтение по имени внутри движка — это копия имени секции в нижний регистр, бинарный поиск по всем секциям файла и бинарный поиск по строкам секции. Кэша у движка нет: этот поиск повторяется на каждый запрос (сам файл лежит в памяти, с диска он не перечитывается).

Хэндл секции получают **один раз**, дальше чтение идёт сразу по нужной секции: копии имени и первого поиска больше нет. Для кода, который читает настройки в цикле (по НПС, по предметам, каждый кадр), это главное отличие от Lua-пути.

```c
/* так — один раз при старте */
GwpIniSection weapon = api->ini_section(api->ini_system(), "wpn_ak74");
/* так — сколько угодно раз */
double damage = api->ini_read_number(weapon, "hit_power", 0.0);
```

## Время жизни хэндлов и строк

Конфиги можно перезагрузить прямо в игре (Lua-функция `reload_system_ini`, редактор фракций). При этом старый объект конфига уничтожается: **все хэндлы секций и все строки, полученные из конфига, становятся недействительными**.

- `ini_generation()` возвращает номер поколения конфигов. Он меняется при каждой перезагрузке.
- Плагин запоминает поколение вместе с хэндлами и, увидев другое, получает хэндлы заново.
- Хэндл прошлого поколения не приводит к падению: чтение по нему возвращает значение по умолчанию, а с ключом `-addon_debug` пишет в лог `~ [ini] <функция>: the section handle is stale (its file was closed or the configs were reloaded), resolve it again`.
- Строки, которые вернул `ini_read_string` и `ini_line_at`, указывают внутрь конфига. Они живут до перезагрузки конфигов, строки своего файла (`ini_open`) — ещё и до его `ini_close`; если строка нужна дольше — копируйте её.
- Хэндл файла из `ini_open` перезагрузка не трогает: файл остаётся открытым и не перечитывается, недействительными становятся только хэндлы его секций. Получите их заново по тому же `GwpIni`; чтобы увидеть изменения в самом файле, закройте его и откройте снова.
- `ini_close` (и выгрузка плагина) завершает жизнь хэндла файла **и всех хэндлов его секций**. После закрытия обнулите у себя и хэндл файла, и сохранённые хэндлы секций.

Удобное место, чтобы сбросить свои хэндлы, — событие `engine_on_script_start` или проверка `ini_generation()` перед пачкой чтений.

### Память под хэндлы

Движок держит по записи на каждый открытый файл и на каждую секцию, для которой выдан хэндл. Записи освобождаются:

| что | когда освобождается |
|---|---|
| файл из `ini_open` и хэндлы его секций | `ini_close` этого файла или выгрузка плагина |
| хэндлы секций всех файлов, включая `system.ltx` | перезагрузка конфигов (меняется `ini_generation()`) |
| всё остальное | завершение игры |

Освобождённая запись переиспользуется следующим `ini_open` / `ini_section`, поэтому цикл «открыть — прочитать секции — закрыть» (например, в каждой сессии) память не накапливает. Таблица растёт только до числа одновременно живых файлов и секций.

Хэндл при этом не повторяется: в него зашит номер переиспользования записи (циклический, 4096 значений). Старый хэндл, сохранённый после `ini_close` или перезагрузки, не прочитает чужой файл или секцию, занявшие ту же запись: он ведёт себя как устаревший (значение по умолчанию). Но на эту защиту не рассчитывайте: старые хэндлы не используйте вовсе.

Конкретное значение хэндла ничего не означает (кроме `0` — «нет файла» / «нет секции»): не сравнивайте его с числами и не храните между запусками игры. `ini_system()` возвращает один и тот же хэндл всю игру.

Сколько записей сейчас занято, показывает консольная команда `ini_list`: открытые файлы (с владельцем и числом выданных хэндлов секций), живые хэндлы секций и свободные записи.

## Где лежат конфиги плагина

**Стандарт для всех нативных плагинов GlobalWar:** собственные конфиги плагина лежат в папке
`gamedata\configs\plugins\<имя плагина>\`. Имя плагина — `name` из секции `[plugin]` файла `addon.ltx` (оно же
имя библиотеки). Папка заводится сразу, даже если файл пока один: у плагина может появиться несколько конфигов.

```
gamedata\configs\plugins\
    gw_npc\
        relation_guard.ltx      <- конфиг части relation_guard плагина gw_npc
    <другой плагин>\
        <его конфиги>.ltx
    coc_treasure_manager.ltx    <- конфиги Lua-модулей в корне plugins\ остаются как есть
```

Плагин открывает свой файл **относительным** путём от `$game_config$`, с двойными обратными слешами в строке C++:

```cpp
// configs\plugins\gw_npc\relation_guard.ltx
constexpr const char* kConfigFile = "plugins\\gw_npc\\relation_guard.ltx"; // relative: $game_config$
const GwpIni ini = api()->ini_open(self(), kConfigFile);
```

Правила:

- **Имя файла — без префикса плагина.** Чей это файл, говорит папка: `plugins\gw_npc\relation_guard.ltx`, а не
  `plugins\gw_npc\gw_npc_relation_guard.ltx`. Один файл — на часть плагина или на тему.
- **Только свои файлы.** Конфиги движка и чужих систем, которые плагин лишь читает вместе с ними (`system.ltx`, `alife.ltx`,
  `creatures\game_relations.ltx`, `npc_perf_evaluator_cache.ltx`, конфиги редактора фракций), остаются на своих
  местах: правило — про файлы, которые читает только плагин.
- **Комментарии в файле — для того, кто будет подбирать числа.** Что делает каждая строка, единицы (м, с, игровые
  часы), когда файл перечитывается (при старте, загрузке сейва, по команде), что значит отсутствие строки. Кодировка —
  UTF-8 без BOM.
- **Нет файла или строки — работают значения по умолчанию из кода.** Плагин не должен падать или отключаться из-за
  удалённого конфига; отсутствие секции стоит записать в лог предупреждением.
- Чтение файла из папки самого аддона (абсолютный путь через `addon_dir`, см. ниже) движок поддерживает, но плагины
  проекта так конфиги не хранят: моды и патчи правят `gamedata`, а не папки аддонов.

Конфиги плагина, которые вместе с ним читают Lua-скрипты мода, тоже лежат в его папке: так `gw_eoc` хранит
`configs\plugins\gw_eoc\*.ltx`, а Lua открывает их тем же путём `"plugins\\gw_eoc\\<файл>.ltx"`.

## Открытие файла

```c
GwpIni ini_system(void);
GwpIni ini_open(const GwpPlugin* self, const char* path);
void   ini_close(const GwpPlugin* self, GwpIni ini);
```

- `ini_system()` — `system.ltx` игры. Закрывать его не нужно и нельзя.
- `ini_open()` открывает файл только на чтение. **Относительный** путь ищется в `$game_config$` (как в Lua `ini_file("my.ltx")`) — так открываются конфиги плагина из `configs\plugins\<имя плагина>\` (см. [выше](#где-лежат-конфиги-плагина)). **Абсолютный** путь берётся как есть — так плагин может прочитать файл из папки своего аддона:

```c
std::string path = api->addon_dir(self);   /* папка аддона, со слешем на конце */
path += "settings.ltx";
GwpIni ini = api->ini_open(self, path.c_str());
```

- Если файла нет, `ini_open` возвращает `GWP_INVALID_INI` и пишет в лог `! [plugin:<id>] ini_open: file '<путь>' not found`. Слишком длинный путь (не помещается в буфер пути движка) — тоже `GWP_INVALID_INI` и `! [plugin:<id>] ini_open: the path is longer than <N> characters`. `self == NULL`, `NULL` или пустой путь — `GWP_INVALID_INI` без сообщения.
- `ini_close` закрывает только файл этого плагина (`system.ltx`, чужие файлы и уже закрытый хэндл молча пропускает). Хэндлы секций закрытого файла больше не используйте. Незакрытые файлы движок закрывает сам при выгрузке плагина.
- Каждый `ini_open` разбирает файл заново и выдаёт новый хэндл, даже для уже открытого пути: открыли — закройте. Файл, который читается много раз, держите открытым, а не открывайте на каждое чтение.

## Секция

```c
GwpIniSection ini_section(GwpIni ini, const char* name);
```

Возвращает хэндл секции или `GWP_INVALID_INI_SECTION`, если такой секции нет, `name` пустое или длиннее 255 символов. Имя секции регистронезависимо: `"Wpn_AK74"` и `"wpn_ak74"` дают один и тот же хэндл (движок приводит имена секций к нижнему регистру при разборе файла).

Повторный вызов с тем же именем возвращает **тот же** хэндл (пока файл открыт и конфиги не перезагружали), отдельной таблицы у плагина заводить не нужно. Новой записи такой вызов не создаёт, как и запрос несуществующей секции.

Наследование секций (`[wpn_ak74]:wpn_base`) движок разворачивает при загрузке файла: в секции уже лежат все строки родителей, ходить по цепочке не нужно.

## Чтение значений

```c
int         ini_line_exists(GwpIniSection section, const char* line);
const char* ini_read_string(GwpIniSection section, const char* line, const char* def);
double      ini_read_number(GwpIniSection section, const char* line, double def);
int         ini_read_bool  (GwpIniSection section, const char* line, int def);
int         ini_read_vec3  (GwpIniSection section, const char* line, float out_xyz[3]);
```

Каждая функция принимает значение по умолчанию и возвращает его, если секции нет, строки нет или хэндл устарел. **Ошибок и падений здесь не бывает** — в отличие от Lua-методов `ini:r_string`/`ini:r_float`, которые на отсутствующей строке обрывают игру.

- Имена строк **регистрозависимы**: как написано в ltx, так и запрашивайте (движок их в нижний регистр не приводит). Имена секций — наоборот, регистронезависимы.
- `ini_read_bool` считает истиной `on`, `yes`, `true`, `1` (как `r_bool` в движке; регистр значения не важен), остальное — ложь. Значение длиннее 63 символов — ложь.
- `ini_read_vec3` разбирает строку вида `1.0, 2.0, 3.0`; возвращает 1 при успехе, 0 если строки нет или чисел меньше трёх. Без строки `out_xyz` обнулён; если чисел меньше трёх, в нём могут остаться уже разобранные первые компоненты, остальные — нули.
- `ini_read_number` возвращает `double`; для целых значений приводите результат сами. Строка есть, но не число — вернётся `0.0` (разбор как у `atof`: берётся числовое начало строки), а не `def`.

## Перебор строк секции

```c
uint32_t ini_line_count(GwpIniSection section);
int      ini_line_at(GwpIniSection section, uint32_t index, const char** out_name, const char** out_value);
```

Нужны, когда имена строк заранее неизвестны: списки, таблицы соответствий, свои форматы данных. `ini_line_at` возвращает 0, если индекс за пределами секции или `out_name == NULL` (`out_name` обязателен). Строка без значения (`key` без `=`) даёт пустую строку в `out_value`; `out_value` можно передать `NULL`, если нужны только имена. При `0` в `*out_name` и `*out_value` — `NULL`.

## Отличия от Lua

| | Lua | Plugin API |
|---|---|---|
| отсутствующая строка | `ini:r_string` обрывает игру; `r_string_ex` возвращает `def` | всегда `def` |
| адресация | по именам секции и строки каждый раз | секция разрешается в хэндл один раз |
| регистр имени секции | приводится к нижнему | то же |
| регистр имени строки | как в файле | то же |
| кэш | обёртки `r_*_ex` в `_g.script` | адресация по хэндлу; своего кэша значений нет |
| перезагрузка конфигов | таблицы кэша сбрасываются в Lua | меняется `ini_generation()`, хэндлы перевыдаются |
| открытие файла | `ini_file("name.ltx")` — в `$game_config$` | `ini_open` — относительный в `$game_config$`, абсолютный как есть |

## Пример

Плагин читает свою настройку и характеристику оружия, переживая перезагрузку конфигов.

```cpp
#include <gwp/gwp.hpp>

class ConfigPlugin : public gwp::Plugin
{
    GwpResult on_init() override
    {
        subscribe("actor_on_spawn", [this](const gwp::EventView&) { read(); });
        return GWP_OK;
    }

    void on_unload() override
    {
        if (m_ini != GWP_INVALID_INI)
            api()->ini_close(self(), m_ini); // свои файлы закрываем сами
    }

    void read()
    {
        // Конфиги могли перезагрузить: тогда старые хэндлы секций недействительны.
        const uint32_t generation = api()->ini_generation();
        if (generation != m_generation)
        {
            m_generation = generation;
            // Свой файл остаётся открытым, его хэндл действителен: заново получаем только секции.
            // (Обнулить m_ini - значит открыть файл ещё раз, не закрыв прежний.)
            m_weapon = GWP_INVALID_INI_SECTION;
            m_settings = GWP_INVALID_INI_SECTION;
        }

        // Секция system.ltx: разрешаем один раз, читаем сколько угодно.
        if (m_weapon == GWP_INVALID_INI_SECTION)
            m_weapon = api()->ini_section(api()->ini_system(), "wpn_ak74");
        if (m_weapon != GWP_INVALID_INI_SECTION)
            log().info("hit_power = {:.3f}", api()->ini_read_number(m_weapon, "hit_power", 0.0));

        // Свой файл. Стандарт - configs\plugins\<имя плагина>\ (см. выше),
        // путь относительный, от $game_config$:
        //   m_ini = api()->ini_open(self(),
        //       "plugins\\gw_sample_config\\settings.ltx");
        // Здесь, как в образце gw_sample_config, - файл рядом с addon.ltx:
        // путь абсолютный, поэтому берётся как есть.
        if (m_ini == GWP_INVALID_INI)
        {
            std::string path = api()->addon_dir(self());
            path += "settings.ltx";
            m_ini = api()->ini_open(self(), path.c_str());
        }
        if (m_settings == GWP_INVALID_INI_SECTION)
            m_settings = api()->ini_section(m_ini, "settings"); // с недействительным ini вернёт 0
        if (m_settings != GWP_INVALID_INI_SECTION)
        {
            const int verbose = api()->ini_read_bool(m_settings, "verbose", 0);
            // Строка живёт до перезагрузки конфигов: если нужна дольше - копируем.
            const std::string greeting = api()->ini_read_string(m_settings, "greeting", "");
            log().info("verbose = {}, greeting = '{}'", verbose != 0, greeting);
        }
    }

    GwpIni m_ini = GWP_INVALID_INI;
    GwpIniSection m_settings = GWP_INVALID_INI_SECTION;
    GwpIniSection m_weapon = GWP_INVALID_INI_SECTION;
    uint32_t m_generation = 0;
};

GWP_DEFINE_PLUGIN(ConfigPlugin)
```

Готовый аддон-образец — `GlobalWar/addons/examples/gw_sample_config` (плюс его `settings.ltx`). Образец держит файл в папке аддона; для своего плагина берите стандартный путь `gamedata\configs\plugins\<имя плагина>\` (см. "[Где лежат конфиги плагина](#где-лежат-конфиги-плагина)"): такой файл лежит в `gamedata` аддона и читается через слои игры, как конфиги Lua. Слои аддонов монтируются после загрузки плагинов на старте игры, поэтому файл из `gamedata` аддона читайте по событию `addons_content_applied` или в `on_game_start`, а не в `on_init` (абсолютный путь через `addon_dir` доступен сразу).

## Файлы gamedata: fs_stat, fs_read, fs_list

```c
GwpResult fs_stat(const char* path, uint32_t* out_size, int64_t* out_mtime);
GwpResult fs_read(const char* path, void* out, uint32_t cap, uint32_t* size);
uint32_t  fs_list(const char* folder, const char* mask, uint32_t flags, char* out, uint32_t cap);
```

Чтение **любых** файлов игровых данных, не только `ltx`: JSON, таблицы, бинарные данные. Файлы берутся из виртуальной файловой системы движка (`$game_data$`) — `gamedata\` игры, архивы `.db` и `gamedata` активных аддонов, ровно как их видит сам движок. Только чтение: записи в `gamedata` нет (свои файлы плагин пишет в папку appdata игры, см. [Файлы в профиле пользователя](../user_data/)).

- **Путь** — относительно `gamedata`, папки через `\` или `/`: `"configs\\plugins\\my_addon\\cache.json"`. Абсолютный путь, диск (`c:`), `..`, алиас `$...$` или пустой путь — `GWP_ERROR_INVALID_ARGUMENT`. Имена — UTF-8, регистр латиницы не важен.
- **Только главный поток**: из другого потока `fs_stat` / `fs_read` возвращают `GWP_ERROR_NOT_MAIN_THREAD`, `fs_list` — `0`.

**`fs_stat`** — есть ли файл, его размер и время изменения. `out_size` — размер в байтах, `out_mtime` — время изменения, секунды с 1970 года UTC; для файла внутри архива, время которого движку неизвестно, — `0`. Любой из `out` можно передать `NULL`.

**`fs_read`** — весь файл в буфер `out`, по схеме `user_data_read`: в `*size` всегда пишется размер файла (если он есть). Не хватило `cap` — `GWP_ERROR_INVALID_ARGUMENT` без копирования: вызовите ещё раз с буфером в `*size` байт; `cap == 0` просто спрашивает размер. Файлы больше `GWP_FS_MAX_FILE_SIZE` (64 МиБ) не читаются.

**`fs_list`** — имена в папке `folder` (`""` или `NULL` — сам `gamedata`), подходящие под маску `mask` (`NULL` или `""` — `"*"`; шаблоны `*` и `?`, регистр не важен; маска проверяется по последней части имени). Имена отсортированы и разделены `\n`, у папок в конце `\`. Результат копируется в `out` с нулём на конце и обрезается до `cap - 1`; функция возвращает **полную** длину списка (`out = NULL`, `cap = 0` — спросить длину). `0` — ничего нет (нет папки, неверный аргумент или неизвестный бит во `flags`). Список — проход по индексу файловой системы, это миллисекунды: не вызывайте его каждый кадр.

| Флаг `fs_list` | Значение |
|---|---|
| `GWP_FS_LIST_FILES` | файлы (так и без флагов) |
| `GWP_FS_LIST_FOLDERS` | папки (имя кончается на `\`) |
| `GWP_FS_LIST_RECURSIVE` | и подпапки; имена — относительно запрошенной папки |

Коды:

| Функция | Код | Когда |
|---|---|---|
| `fs_stat` | `GWP_OK` | файл есть |
| | `GWP_ERROR_NOT_FOUND` | файла нет |
| | `GWP_ERROR_INVALID_ARGUMENT` | неверный путь |
| `fs_read` | `GWP_OK` | файл прочитан, `*size` — его размер |
| | `GWP_ERROR_NOT_FOUND` | файла нет |
| | `GWP_ERROR_INVALID_ARGUMENT` | неверный путь, `size == NULL`, `out == NULL` при `cap > 0`, `cap < *size` (ничего не скопировано) |
| | `GWP_ERROR_NOT_SUPPORTED` | файл больше `GWP_FS_MAX_FILE_SIZE` |

### Кэш разобранного файла

Плагин, который разбирает свой большой файл данных, не должен разбирать его заново на каждую загрузку: достаточно сравнить размер и время изменения из `fs_stat` с запомненными. Конфиги `ltx` движок перезагружает сам — это видно по смене `ini_generation()` (см. [Время жизни хэндлов и строк](#время-жизни-хэндлов-и-строк)).

```cpp
// Плагин держит в памяти разобранную таблицу из своего файла gamedata и перечитывает её,
// только если файл поменялся (правка мода, другой набор аддонов).
class TablePlugin : public gwp::Plugin
{
    // Путь относительно gamedata: файл может лежать в gamedata игры, в архиве или в gamedata аддона -
    // движок сам выберет тот, что победил по слоям.
    static constexpr const char* kFile = "configs\\plugins\\my_addon\\table.json";

    GwpResult on_init() override
    {
        // fs_* появились в одном шаге с task_async: старый движок их не знает.
        if (!GWP_API_HAS(api(), task_async))
            return GWP_ERROR_NOT_SUPPORTED;
        // Слои аддонов монтируются после загрузки плагинов, поэтому читаем не в on_init,
        // а когда содержимое аддонов уже подключено.
        subscribe("addons_content_applied", [this](const gwp::EventView&) { reload_if_changed(); });
        return GWP_OK;
    }

    void reload_if_changed()
    {
        uint32_t size = 0;
        int64_t mtime = 0;
        if (api()->fs_stat(kFile, &size, &mtime) != GWP_OK)
        {
            log().warn("{} not found, defaults are used", kFile); // нет файла - работаем на значениях по умолчанию
            return;
        }
        // Размер и время те же - разобранные данные ещё верны. Время у файла в архиве бывает 0,
        // поэтому сравниваем оба поля, а не одно время.
        if (m_loaded && size == m_size && mtime == m_mtime)
            return;

        // Буфер ровно под размер из fs_stat. Если файл успели поменять и он вырос,
        // fs_read вернёт INVALID_ARGUMENT и новый размер в size - тогда просто повторяем.
        std::vector<char> data(size);
        GwpResult result = api()->fs_read(kFile, data.data(), size, &size);
        if (result == GWP_ERROR_INVALID_ARGUMENT)
        {
            data.resize(size);
            result = api()->fs_read(kFile, data.data(), size, &size);
        }
        if (result != GWP_OK)
        {
            log().error("fs_read {}: {}", kFile, static_cast<int>(result));
            return;
        }
        data.resize(size);
        parse(data); // свой разбор
        m_size = size;
        m_mtime = mtime;
        m_loaded = true;
    }

    void parse(const std::vector<char>& data) { (void)data; }

    uint32_t m_size = 0;
    int64_t m_mtime = 0;
    bool m_loaded = false;
};
```

Список файлов папки — например, все таблицы, которые положили другие аддоны:

```cpp
// Сначала спрашиваем длину (out = NULL, cap = 0), потом копируем весь список одним вызовом.
const char* folder = "configs\\plugins\\my_addon\\tables";
const uint32_t length = api()->fs_list(folder, "*.json", GWP_FS_LIST_FILES, nullptr, 0);
std::string names(length + 1, '\0'); // +1 под завершающий ноль
api()->fs_list(folder, "*.json", GWP_FS_LIST_FILES, names.data(), length + 1);
names.resize(length);
// Имена разделены '\n' и даны относительно folder: путь для fs_read собираем сами.
size_t begin = 0;
while (begin < names.size())
{
    size_t end = names.find('\n', begin);
    if (end == std::string::npos)
        end = names.size();
    const std::string path = std::string(folder) + "\\" + names.substr(begin, end - begin);
    log().info("table: {}", path);
    begin = end + 1;
}
```

## Функции группы

| Функция | Поток | Описание |
|---|---|---|
| `ini_system()` | главный | `system.ltx`; закрывать не нужно |
| `ini_open(self, path)` | главный | открыть файл на чтение; относительный путь — в `$game_config$` |
| `ini_close(self, ini)` | главный | закрыть свой файл |
| `ini_generation()` | главный | номер поколения конфигов; меняется при перезагрузке |
| `ini_section(ini, name)` | главный | хэндл секции; 0 — секции нет |
| `ini_line_exists(section, line)` | главный | есть ли строка |
| `ini_read_string(section, line, def)` | главный | строка или `def` |
| `ini_read_number(section, line, def)` | главный | число или `def` |
| `ini_read_bool(section, line, def)` | главный | `on/yes/true/1` — истина; иначе ложь; нет строки — `def` |
| `ini_read_vec3(section, line, out)` | главный | вектор из `x, y, z`; 0 при неудаче |
| `ini_line_count(section)` | главный | число строк в секции |
| `ini_line_at(section, index, name, value)` | главный | строка по индексу |
| `fs_stat(path, out_size, out_mtime)` | главный | есть ли файл `gamedata`, размер и время изменения |
| `fs_read(path, out, cap, size)` | главный | весь файл `gamedata` в буфер (до 64 МиБ) |
| `fs_list(folder, mask, flags, out, cap)` | главный | имена файлов и папок `gamedata` по маске |

Функции — в `GwpEngineApi` с версии 0.1. Наличие проверяйте так: группа конфигов — `GWP_API_HAS(api, ini_line_at)`; `fs_stat`, `fs_read`, `fs_list` — `GWP_API_HAS(api, task_async)` (шаг группы plugin, см. "[Версии и совместимость](../versioning/)").
