---
title: "Plugin API: файлы в профиле пользователя"
description: "Группа userdata: файлы аддона вне gamedata и вне сейвов. У каждого аддона своя папка <корень>/addons/<id аддона>/. Корень по умолчанию — папка appdata самой игры (<папка…"
sidebar:
  label: "Файлы в профиле пользователя"
  order: 71
importedUpdated: 2026-11-27
---

Группа `user_data`: файлы аддона вне `gamedata` и вне сейвов. У каждого аддона своя папка `<корень>/addons/<id аддона>/`. Корень по умолчанию — папка appdata самой игры (`<папка игры>\appdata\`, там же логи и сейвы), поэтому она своя у каждой копии игры. Папка общая для всех сейвов этой копии и для всех одновременно запущенных экземпляров одной копии. Подходит для того, что должно пережить удаление сейвов: статистика за все прохождения, настройки аддона «на пользователя».

Lua-аддоны получают то же через `addons.user_data` — "[Файлы аддона (папка appdata игры)](../../../addons/lua_api/#файлы-аддона-папка-appdata-игры)". Папка одна: плагин и Lua-часть одного аддона видят одни и те же файлы.

| Функция | Поток | Что делает |
|---|---|---|
| `user_data_dir(self, out, cap)` | любой | абсолютный путь папки аддона (создаёт её) |
| `user_data_read(self, name, out, cap, size)` | любой | прочитать файл целиком |
| `user_data_write(self, name, data, size)` | любой | заменить файл атомарно |
| `user_data_remove(self, name)` | любой | удалить файл |
| `user_data_list(self, out, cap)` | любой | имена файлов папки |
| `user_data_lock(self, name, timeout_ms, out_lock)` | любой | взять блокировку имени между процессами и потоками |
| `user_data_unlock(self, lock)` | любой | снять блокировку |

Помощники `gwp::Plugin` (все — любой поток):

| Метод | Что делает |
|---|---|
| `bool has_user_data() const noexcept` | есть ли группа в движке; на движке без неё остальные помощники отвечают `GWP_ERROR_NOT_SUPPORTED` или пустым результатом |
| `std::string user_data_dir() const` | путь папки аддона (UTF-8, с разделителем в конце), папка создаётся; пустая строка — нет папки (причина в логе движка) |
| `GwpResult user_data_read(const char* name, std::string& out) const` | весь файл в `out`; `GWP_ERROR_NOT_FOUND` — файла нет (`out` пустой), иначе коды `user_data_read`. Размер узнаёт сам; если файл вырос между вызовами (другая копия игры), повторяет чтение до 4 раз |
| `GwpResult user_data_write(const char* name, std::string_view data) const` | заменить файл атомарно; данные больше `GWP_USER_DATA_MAX_FILE_SIZE` — `GWP_ERROR_NOT_SUPPORTED` без вызова движка |
| `GwpResult user_data_remove(const char* name) const` | удалить файл; `GWP_ERROR_NOT_FOUND` — файла нет |
| `std::vector<std::string> user_data_list() const` | имена файлов по алфавиту; пустой — нет файлов или ошибка (в логе движка) |
| `GwpResult user_data_update(const char* name, F&& fn, uint32_t timeout_ms = GWP_USER_DATA_LOCK_TIMEOUT_DEFAULT) const` | блокировка → чтение → `fn` → запись → снятие блокировки (см. ниже). `fn(const std::string* old) -> std::optional<std::string>`: `old == nullptr` — файла ещё нет, `std::nullopt` — файл не трогать. `GWP_ERROR_INVALID_STATE` — блокировку не дождались; иначе первый код ошибки (чтение, запись). `fn` выполняется на вызывающем потоке под блокировкой: держите её короткой; исключение из `fn` снимает блокировку и уходит вызывающему |

Проверка наличия: `GWP_API_HAS(api, user_data_list)` (или `has_user_data()`).

## Где лежат файлы

Корень определяет движок: по умолчанию это `$app_data_root$` из `fsgame.ltx` — папка appdata игры:

| Где | Корень | Папка аддона `my_addon` |
|---|---|---|
| по умолчанию (все ОС) | `<папка игры>\appdata\` | `<папка игры>\appdata\addons\my_addon\` |
| ключ `-user_data <папка>` | `<папка>` (относительный путь — от рабочей папки игры) | `<папка>/addons/my_addon/` |

Раньше корень лежал рядом с данными лаунчера (Windows `%APPDATA%\com.ruut.stalker\game\`, Linux `~/.config/com.ruut.stalker/game/`, macOS `~/Library/Application Support/com.ruut.stalker/game/`) и был общим для всех копий игры пользователя. Файлы из старого места автоматически не переносятся: при необходимости скопируйте папку `addons\<id аддона>\` вручную.

Исключений нет: все аддоны, включая бывший `gwd_achievements`, хранят данные в этой папке. Достижения стали частью игры; их прогресс хранит сама база в собственном хранилище вне Plugin API (`<папка данных пользователя ОС>/com.ruut.stalker/game/core/achievements/`) — плагин и аддон к нему доступа не имеют. Подробно — "[Достижения](../../../addons/achievements/#где-хранится-прогресс)".

- Ключ `-user_data` нужен для тестов (две копии игры на общей папке, чистый профиль) и портативной установки. Путь с пробелами берите в кавычки: `-user_data "D:\GW data"`.
- Движок сам создаёт недостающие папки: `user_data_dir`, `user_data_write` и `user_data_lock` создают папку аддона, `read`, `remove` и `list` — нет (без папки файла просто нет).
- Пути внутри — UTF-8, в ОС на Windows они уходят широкими строками: путь с любым именем (кириллица на английской Windows) работает.
- Корень пишется в лог один раз за запуск: `* [addons] user data: the root is <путь> ($app_data_root$ of the game)` или `... (-user_data)`. Если в файловой системе нет `$app_data_root$`: `! [addons] user data: no $app_data_root$ in the file system: ...`, функции группы отвечают ошибкой; запустите игру с `-user_data <папка>`.
- Плагин видит только папку своего аддона: аддон определяется по `self`. Чужой `self` (не плагин известного аддона) — `GWP_ERROR_INVALID_ARGUMENT`.
- Аддон с id `core` папки не получает: `core` — папка скриптов базы, а загрузчик такой id не запрещает. Его плагину `user_data_read`, `_write`, `_lock` и `_remove` отвечают `GWP_ERROR_INVALID_ARGUMENT`, `user_data_dir` и `user_data_list` — `0`; Lua-часть получает `nil, "access_denied"`. В лог один раз за запуск: `! [addon:core] user_data: the id 'core' is the folder of the scripts of the base - an addon with this id gets no user data (rename the addon)`. Решение — другой id.
- Разделение папок защищает от ошибок, а не от намеренного обхода. Плагин — нативный код с правами процесса игры, и прочитать чужие файлы напрямую ему ничто не мешает. Lua-сторона определяет владельца по стеку вызовов, и её тоже можно обойти — "[Файлы аддона (папка appdata игры)](../../../addons/lua_api/#файлы-аддона-папка-appdata-игры)". Не храните там секреты.

## Имена и пределы

| Правило | Значение |
|---|---|
| символы имени | `a-z`, `0-9`, `_`, `.`, `-` (только нижний регистр: одно и то же имя на Windows и Linux) |
| длина имени | 1–`GWP_USER_DATA_MAX_NAME` (64) |
| запрещено | точка в начале или в конце, `..`, окончания `.tmp` и `.lock` (файлы движка), имена устройств Windows `con`, `prn`, `aux`, `nul`, `com0`–`com9`, `lpt0`–`lpt9` с любым расширением |
| размер файла | до `GWP_USER_DATA_MAX_FILE_SIZE` (4 МиБ); больше — `GWP_ERROR_NOT_SUPPORTED` |
| ожидание блокировки | `GWP_USER_DATA_LOCK_TIMEOUT_DEFAULT` (500 мс) у помощника по умолчанию, не больше `GWP_USER_DATA_LOCK_TIMEOUT_MAX` (10 с) |

Плохое имя — всегда `GWP_ERROR_INVALID_ARGUMENT`: разделителей пути в имени нет, выйти из папки аддона нельзя. Подпапок нет.

## Атомарная запись

`user_data_write` не пишет в сам файл. Данные уходят во временный файл той же папки `<имя>.<pid>.<n>.tmp`, сбрасываются на диск, затем одним шагом заменяют старый файл: на Windows `MoveFileExW(MOVEFILE_REPLACE_EXISTING | MOVEFILE_WRITE_THROUGH)`, на Linux и macOS `rename` и `fsync` папки. Читатель, другая копия игры, вылет или отключение питания видят старый файл или новый, но не часть.

- Временный файл, оставшийся после вылета, старше суток удаляется при первом обращении к папке аддона за запуск (`~ [addon:<id>] user_data: removed <файл>, left by a write that did not finish`).
- Читатель открывает файл с общим доступом на запись и удаление, поэтому замену из другой копии игры он не задерживает. Если файл на мгновение держит другая программа (антивирус, индексатор), замена повторяется несколько раз.
- Запись сбрасывает данные на диск — это миллисекунды. Не пишите файл каждый кадр или на каждое событие: копите изменения в памяти и сбрасывайте их редко (раз в минуту, при сохранении, по важному событию).

## Блокировка: прочитать, слить, записать

Две копии игры могут одновременно прочитать файл, изменить каждая свою копию и записать — тогда одно изменение пропадёт. Для «прочитать — изменить — записать» возьмите блокировку имени:

- `user_data_lock` ждёт до `timeout_ms` и возвращает дескриптор блокировки. Пока блокировка у одного держателя (другой процесс, другой поток, Lua того же аддона), остальные ждут.
- Реализация: Windows — файл `<имя>.lock`, открытый без общего доступа и удаляемый при закрытии; Linux и macOS — `flock` файла `<имя>.lock` (файл остаётся, это нормально). Блокировку снимает и ОС, если процесс упал.
- Блокировка не реентерабельна: второй `user_data_lock` того же имени, даже из того же потока, ждёт первую и отвечает `GWP_ERROR_INVALID_STATE` по таймауту.
- Сама по себе блокировка ничего не защищает: она работает, только если все, кто меняют файл, берут её. Обычной `user_data_write` блокировка не нужна.
- Поток, вызвавший `user_data_lock`, ждёт вместе с ней. На игровом потоке держите таймаут коротким (сотни миллисекунд) и при отказе откладывайте запись до следующей попытки.
- Если плагин выгружается или падает с блокировкой, движок снимает её: `~ [addon:<id>] user_data: the lock of '<имя>' was still held when the plugin stopped - released`.

Помощник `user_data_update(name, fn, timeout_ms)` делает всё сразу: блокировка → чтение → `fn(old)` → запись → снятие блокировки, в том числе при исключении из `fn`.

## Пример: счётчик на gwp::Plugin

```cpp
#include <gwp/gwp.hpp>

#include <optional>
#include <string>

class StatsPlugin : public gwp::Plugin
{
protected:
    GwpResult on_init() override
    {
        // Старый движок без группы user_data: работаем без файла, а не падаем
        if (!has_user_data())
        {
            log().warn("no user_data in this engine: the totals are not kept");
            return GWP_OK;
        }
        // Полный путь папки аддона - только для лога и диагностики.
        // В логе (Windows; в конце пути ещё разделитель - здесь он не показан: "\" в конце
        // однострочного комментария C++ склеил бы его со следующей строкой):
        // * [plugin:my_addon] totals live in C:\Games\GW\appdata\addons\my_addon
        log().info("totals live in {}", user_data_dir());

        // Прочитать прошлый итог: файла может ещё не быть (первый запуск)
        std::string text;
        const GwpResult read = user_data_read("totals.txt", text);
        if (read == GWP_OK)
            m_saved_total = std::stoll(text);       // файл наш, формат знаем
        else if (read != GWP_ERROR_NOT_FOUND)
            log().warn("totals.txt is not read: code {}", read); // причина уже в логе движка

        // Сбрасывать накопленное раз в минуту (время уровня, без пауз), а не на каждое событие
        timer_start("flush_totals", 60.0, 60.0, GWP_TIMER_REAL_TIME);
        subscribe("npc_on_death_callback", [this](const gwp::EventView&) { ++m_pending; });
        return GWP_OK;
    }

    void on_timer(std::string_view name) override
    {
        if (name != "flush_totals" || m_pending == 0)
            return;
        const long long add = m_pending;
        // Прочитать - прибавить - записать под блокировкой имени: вторая копия игры,
        // которая делает то же самое, своё прибавление не потеряет.
        // fn получает старый текст (nullptr - файла нет) и возвращает новый;
        // std::nullopt - оставить файл как есть.
        const GwpResult result = user_data_update("totals.txt",
            [add](const std::string* old) -> std::optional<std::string> {
                const long long before = old ? std::stoll(*old) : 0;
                return std::to_string(before + add);
            },
            200); // ждать блокировку не больше 200 мс: игровой поток стоит, пока ждёт
        if (result == GWP_OK)
            m_pending = 0;                          // записано: начинаем копить заново
        else if (result == GWP_ERROR_INVALID_STATE)
            log().debug("totals.txt is locked by another copy: next minute"); // накопленное не теряется
        else
            log().warn("totals.txt is not written: code {}", result);
    }

private:
    long long m_saved_total = 0; // итог из файла на момент запуска
    long long m_pending = 0;     // убийства с последнего сброса
};

GWP_DEFINE_PLUGIN(StatsPlugin)
```

- `user_data_update` здесь вызывается с игрового потока (таймер). С рабочего потока (`task_*`) функции группы тоже можно звать: они не трогают состояние игры.
- Что будет при ошибке: строка `! [addon:my_addon] user_data: cannot write ...` от движка с текстом ошибки ОС, код `GWP_ERROR`; накопленное остаётся в `m_pending` до следующей попытки.

## Пример: сырой C-интерфейс

```c
/* Буфер под файл: размер узнаём вызовом с cap = 0 */
uint32_t size = 0;
GwpResult r = api->user_data_read(self, "progress.ltx", NULL, 0, &size);
if (r == GWP_ERROR_NOT_FOUND) {
    /* файла ещё нет - начинаем с пустого прогресса */
} else if (r == GWP_OK || (r == GWP_ERROR_INVALID_ARGUMENT && size > 0)) {
    /* GWP_OK при cap = 0 - файл пустой; иначе size - сколько нужно места */
    char* text = (char*)malloc(size ? size : 1);
    r = api->user_data_read(self, "progress.ltx", text, size, &size);
    /* r == GWP_OK: в text ровно size байт, без завершающего нуля.
       r == GWP_ERROR_INVALID_ARGUMENT: файл вырос между вызовами - повторить с новым size */
    free(text);
}

/* Прочитать - изменить - записать под блокировкой */
GwpUserDataLock lock = GWP_INVALID_USER_DATA_LOCK;
if (api->user_data_lock(self, "progress.ltx", 300, &lock) == GWP_OK) {
    /* ... прочитать, слить со своей копией ... */
    const char data[] = "[meta]\nformat = 1\n";
    api->user_data_write(self, "progress.ltx", data, (uint32_t)(sizeof(data) - 1));
    api->user_data_unlock(self, lock); /* всегда снимать, иначе остальные ждут до выгрузки плагина */
}

/* Имена файлов папки: через '\n', по алфавиту */
char names[1024];
const uint32_t length = api->user_data_list(self, names, sizeof(names));
/* length > sizeof(names) - 1: список обрезан, нужен буфер length + 1 */
```

## Функции

```c
uint32_t  user_data_dir(const GwpPlugin* self, char* out, uint32_t cap);
GwpResult user_data_read(const GwpPlugin* self, const char* name, void* out, uint32_t cap, uint32_t* size);
GwpResult user_data_write(const GwpPlugin* self, const char* name, const void* data, uint32_t size);
GwpResult user_data_lock(const GwpPlugin* self, const char* name, uint32_t timeout_ms, GwpUserDataLock* out_lock);
GwpResult user_data_unlock(const GwpPlugin* self, GwpUserDataLock lock);
GwpResult user_data_remove(const GwpPlugin* self, const char* name);
uint32_t  user_data_list(const GwpPlugin* self, char* out, uint32_t cap);
```

**`user_data_dir`, `user_data_list`.** Строка копируется в `out` с завершающим нулём и обрезается до `cap - 1`; результат — полная длина без нуля (`out` может быть `NULL` при `cap = 0`, чтобы узнать длину). Путь папки заканчивается разделителем (`\` на Windows, `/` на других ОС). Список — имена с допустимым именем (без временных и `.lock`-файлов и чужих имён вроде `Notes.TXT`) через `\n`, по алфавиту, без `\n` в конце. `0` — нет папки или корня, нет файлов, ошибка ОС (в логе).

**Коды результата:**

| Код | Функции | Когда |
|---|---|---|
| `GWP_OK` | все | сделано |
| `GWP_ERROR_NOT_FOUND` | `read`, `remove` | файла нет (это не ошибка) |
| `GWP_ERROR_NOT_FOUND` | `unlock` | такой блокировки нет (уже снята) |
| `GWP_ERROR_INVALID_ARGUMENT` | все | плохое имя, `self` не плагин известного аддона (у `read`, `write`, `lock`, `remove` — и плагин аддона с id `core`), `NULL` вместо обязательного указателя (`size`, `out_lock`, `data` при `size > 0`, `out` при `cap > 0`) |
| `GWP_ERROR_INVALID_ARGUMENT` | `read` | `cap` меньше файла: ничего не скопировано, в `*size` — нужный размер |
| `GWP_ERROR_NOT_SUPPORTED` | `read`, `write` | файл или данные больше `GWP_USER_DATA_MAX_FILE_SIZE` (у `read` в `*size` — размер файла) |
| `GWP_ERROR_INVALID_STATE` | `lock` | время ожидания вышло: блокировку держит другой |
| `GWP_ERROR_ACCESS_DENIED` | `unlock` | блокировка другого плагина |
| `GWP_ERROR` | все | ошибка ОС: нет корня, нет прав, диск полон; текст ошибки в логе `! [addon:<id>] user_data: cannot ...` |

`*size` у `user_data_read` заполняется всегда, когда файл существует. После успешного чтения в `out` ровно `*size` байт без завершающего нуля: файл может быть двоичным.

## Что попадает в лог

| Строка | Когда |
|---|---|
| `* [addons] user data: the root is <путь> (<откуда>)` | первое обращение к группе за запуск (Lua или плагин) |
| `! [addons] user data: no folder of the user (...)` | корня нет; группа не работает до перезапуска с `-user_data` |
| `! [addon:<id>] user_data: cannot read / write / replace / remove / lock / list <путь>: <ошибка ОС>` | ошибка ОС |
| `! [addon:core] user_data: the id 'core' is the folder of the scripts of the base - ...` | аддон с id `core` обратился к группе (Lua или плагин); один раз за запуск |
| `~ [addon:<id>] user_data: removed <файл>, left by a write that did not finish` | удалён старый временный файл |
| `~ [addon:<id>] user_data: the lock of '<имя>' was still held when the plugin stopped - released` | плагин выгружен с блокировкой |
| `  [addon:<id>] user_data: wrote <имя> (<N> bytes)`, `removed <имя>` | только с `-addon_debug` |
