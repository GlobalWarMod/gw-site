---
title: "Плагины: сборка"
description: "CMake и Ninja берутся из Visual Studio 2022 (компонент \"C++ CMake tools for Windows\"). Скрипт сборки находит студию сам и передаёт полные пути к инструментам. Поэтому другие…"
sidebar:
  label: "Сборка"
  order: 37
importedUpdated: 2026-11-09
---

## Инструменты

| Что | Значение |
|---|---|
| Язык | C++20, как у движка; плагин можно писать и на C (исходники `.c`, только `gwp/gwp_api.h`) |
| Компилятор | MSVC v143 из Visual Studio 2022 — Windows; zig 0.15.2 — Linux и macOS (см. "[Сборка под Linux и macOS](#сборка-под-linux-и-macos)") |
| Описание сборки | CMake |
| Сборщик | Ninja: пересобирает только изменённые файлы |
| CRT | Windows: `/MD` (`/MDd` в Debug), как у движка |

CMake и Ninja берутся из Visual Studio 2022 (компонент "C++ CMake tools for Windows"). Скрипт сборки находит студию сам и передаёт полные пути к инструментам. Поэтому другие `cmake` и `ninja` в `PATH`, например из Strawberry Perl, ему не мешают.

Если у вас стоит и более новая Visual Studio, скрипт всё равно выберет 2022: её тулсет требует солюшен движка.

## Структура папки addons

```
GlobalWar/addons/
  README.md               что лежит в папке, какие аддоны и как собрать
                          под каждую платформу
  CMakeLists.txt          суперсборка: сама находит все папки с addon.ltx
                          и CMakeLists.txt
  CMakePresets.json       пресеты для открытия папки в Visual Studio или VS Code
  cmake/GwPlugin.cmake    функция gw_add_plugin и общие настройки
  cmake/toolchains/zig.cmake
                          toolchain-файл: сборка под Linux и macOS
                          компилятором zig
  sdk/include/gwp/        заголовки Plugin API (gwp_api.h, gwp.hpp):
                          копия из движка, едет с игрой
  ci/build-all.ps1        сборка под все ОС и архитектуры на одной
                          Windows-машине
  ci/sync-sdk.ps1         копирует заголовки Plugin API из движка в sdk/
  ci/pack-bins.ps1        упаковывает собранные библиотеки всех аддонов в один zip
                          (-WithSymbols добавляет отладочные файлы)
  ci/split-debug.sh       CI: выносит отладочную информацию Linux / macOS
                          в .debug / .dSYM
  ci/package.sh           CI: собирает библиотеки всех платформ в один архив
  .gitlab-ci.yml          CI GitLab: сборка под все платформы и архив релиза
  .gitignore              исключает папки bin/, CMakeUserPresets.json
                          и временные папки сборки (build/, .zig/, .sdk/, dist/)
  .gitattributes          исходники хранятся с переносами LF;
                          .dll/.pdb/.so/.dylib - двоичные
  shared/                 общий код плагинов, компилируется внутрь DLL:
                          gw_shared (только заголовки); не аддоны
  examples/               аддоны-образцы; собираются, но в игре грузятся
                          только с -addon_dir
    gw_sample_hello/      минимальный плагин на gwp::Plugin
    gw_sample_events/     события: subscribe, EventView, результат события,
                          пачки subscribe_batch
    gw_sample_save/       данные в сейве с версией формата, шина данных
                          через gw_shared
    gw_sample_timers/     таймеры: постоянный на игровом времени и разовый
                          на времени уровня
    gw_sample_config/     чтение ltx-конфигов аддона и консольные переменные
    gw_sample_world/      уровень вокруг актора, игровое время, инфопоршни
    gw_sample_binders/    биндеры объектов, хранилище db.storage из C++,
                          решения движка, подписка на объект
  gw_npc/                 официальный плагин: логика НПС в C++
  gw_eoc/, gw_release/    остальные официальные аддоны с плагином
  <аддон>/
    addon.ltx             манифест аддона
    CMakeLists.txt        gw_add_plugin(...)
    src/                  исходники плагина
    bin/<ОС>/<арх>/       результат сборки (не в git)
```

Папка `GlobalWar/addons` — git-сабмодуль репозитория `GlobalWar`: репозиторий `git@gitlab.com:great-war/addons.git`, ветка `master`. После клонирования или `pull` на другой машине выполните в `GlobalWar` команду `git submodule update --init addons`. Собранные `bin/` в git не входят: их нужно собрать самому. Архив релиза и патча несёт эту папку игроку (исходники плагинов, `cmake/`, `shared/` и заголовки `sdk/`), так что аддон собирается и без репозитория движка.

Суперсборка проверяет папки при каждой сборке. Новый аддон с `addon.ltx` и `CMakeLists.txt` подхватится без ручного перезапуска CMake.

**Общие файлы в корне `addons/` при добавлении аддона не меняются.** Они общие для всех аддонов:

| Файл | Зачем нужен | Когда менять |
|---|---|---|
| `CMakeLists.txt` | точка входа сборки: находит все папки с `addon.ltx` и `CMakeLists.txt` и подключает их | почти никогда: только если меняются общие правила обхода папок |
| `cmake/GwPlugin.cmake` | функция `gw_add_plugin` и общие настройки компилятора: C++20, предупреждения, куда класть DLL, путь к заголовкам Plugin API | когда меняются правила сборки для всех плагинов сразу |
| `CMakePresets.json` | пресеты, чтобы открыть `GlobalWar/addons` как CMake-проект в Visual Studio или VS Code без солюшена движка | когда нужна новая конфигурация, например Linux |

Аддоны без плагина (только конфиги, текстуры, скрипты) могут лежать в той же папке: без своего `CMakeLists.txt` сборка их просто пропускает.

Заголовки Plugin API лежат в `sdk/include/gwp/` (`gwp_api.h`, `gwp.hpp`): это копия `xray-16/src/xrAddonHost/include/gwp/`, она едет с игрой вместе с исходниками аддонов, поэтому аддон собирается без клона движка. Источник истины — движок, копию обновляет `ci/sync-sdk.ps1`. В C++-плагине подключайте `#include <gwp/gwp.hpp>`: это C-интерфейс `gwp_api.h` плюс C++-помощники — базовый класс `gwp::Plugin`, `gwp::Logger`, `gwp::EventView`, `gwp::BinaryWriter` / `gwp::BinaryReader`. Путь к заголовкам добавляет `gw_add_plugin`.

## Функция gw_add_plugin

```cmake
gw_add_plugin(<цель>                # имя CMake-цели; по умолчанию это и имя DLL
    SOURCES src/a.cpp src/b.cpp     # исходники плагина (обязательно)
    # необязательно: другое имя DLL, если оно отличается от имени цели
    [OUTPUT_NAME <имя>]
    # необязательно: общий код из addons/shared/, который войдёт в эту DLL
    [LIBRARIES gw_shared ...])
```

| Параметр | Описание |
|---|---|
| `<цель>` | имя CMake-цели |
| `SOURCES` | исходники плагина, обязательно: `.cpp` и/или `.c` (плагин на C подключает только `gwp/gwp_api.h`, пример — "[Без обёртки](../api/entry_point/#без-обёртки-c-и-ручное-управление)") |
| `OUTPUT_NAME` | имя библиотеки, по умолчанию совпадает с целью; должно совпадать с `[plugin] name` в `addon.ltx` |
| `LIBRARIES` | библиотеки общего кода из `addons/shared/` — header-only или статические (см. "[Общий код плагинов](#общий-код-плагинов)"); неизвестное имя — ошибка сборки |

Что делает функция:

- собирает динамическую библиотеку без префикса `lib`;
- кладёт библиотеку (`.dll`, `.so` или `.dylib`) и, у MSVC, `.pdb` в `<аддон>/bin/<ОС>/<архитектура>/`, промежуточные файлы остаются в каталоге сборки;
- скрывает все символы, кроме объявленных `GWP_EXPORT`: точки входа `gwp_plugin_init` и константы `gwp_plugin_api_built` (обе даёт макрос `GWP_PLUGIN_INIT`);
- у MSVC включает `/W4 /utf-8`, для исходников C++ ещё `/permissive- /Zc:__cplusplus /EHsc`, и для не-Debug конфигураций отключает инкрементальную линковку, у clang, gcc и zig — `-Wall -Wextra`;
- добавляет отладочную информацию и в Release (опция `GW_PLUGINS_RELEASE_DEBUG_INFO`, см. "[Настройки и переопределения](#настройки-и-переопределения)");
- проверяет, что имя библиотеки совпадает с `[plugin] name` в манифесте; имя читается так же, как его читает движок (регистр секции и ключа не важен, BOM и комментарии `;` / `//` пропускаются, при повторе ключа берётся первое непустое значение);
- читает `api_min` как движок: `[plugin] api_min`, а если его нет (пусто или `0.0.0`) — `[addon] api_min` (грамматика — "[Секция plugin](../manifest/#секция-plugin)"). При настройке CMake проверяет по заголовку `gwp/gwp_api.h`, с которым собирается плагин, **оба** поля по отдельности: годный `[plugin] api_min` не спасает сломанный или чужой `[addon] api_min`, ведь такой аддон движок не загрузит целиком:
  - значение не по грамматике — ошибка настройки `invalid [<секция>] api_min '...' in <addon.ltx> (expected MAJOR.MINOR.PATCH): the engine rejects this manifest`;
  - короткая запись (`1`, `0.1`) — предупреждение `[<секция>] api_min '...' in <addon.ltx> is not MAJOR.MINOR.PATCH, read as <версия> (the engine reads it so and warns)`, недостающие части — `0`;
  - мажор не тот, что у заголовка (до 1.0 мажор — пара `0.x`), — ошибка настройки `[<секция>] api_min = <версия> is of another major than the Plugin API <версия заголовка> of gwp/gwp_api.h the plugin is built with, so no engine would load it ...` (у `[addon]` — `... would load the addon ...`): такой плагин или аддон не загрузит ни один движок;
  - новее заголовка — предупреждение `[<секция>] api_min = <версия> is newer than the Plugin API <версия заголовка> of gwp/gwp_api.h the plugin is built with: ...` (у `[addon]` — `the addon requires a newer engine than its header, whose functions the plugin cannot call`), сборка идёт;
- передаёт найденный `api_min` в код: определение `GW_PLUGIN_API_MIN=<число>u` — версия, упакованная как `GWP_MAKE_VERSION`, — и одноимённое свойство цели `GW_PLUGIN_API_MIN` с текстом, как он записан в манифесте (`0.1.0`). Без `api_min` в обеих секциях ни определения, ни свойства нет.

Так `api_min` пишется в одном месте — в `addon.ltx`, а описание плагина берёт его оттуда же:

```cpp
// my_plugin.cpp
#include <gwp/gwp.hpp>

class MyPlugin : public gwp::Plugin
{
    // ...
};

// GW_PLUGIN_API_MIN задаёт gw_add_plugin из api_min манифеста
// ([plugin], иначе [addon]).
// Второй аргумент GWP_DEFINE_PLUGIN - минимальная версия движка, которую
// плагин запишет в GwpPluginDesc::api_min и проверит сам
// в gwp::Plugin::init. Так версия в манифесте и в описании плагина
// не разойдутся.
#ifdef GW_PLUGIN_API_MIN
GWP_DEFINE_PLUGIN(MyPlugin, GW_PLUGIN_API_MIN)
#else
// В манифесте api_min нет: по умолчанию плагин требует версию заголовков,
// с которыми собран (GWP_API_VERSION)
GWP_DEFINE_PLUGIN(MyPlugin)
#endif
```

Свойство цели читается обычной командой CMake, например, чтобы вывести версию при настройке:

```cmake
# Текст api_min, как он записан в addon.ltx ("0.1.0"). Если api_min
# не задан, свойства нет и переменная получит значение
# "_my_api_min-NOTFOUND" (так get_target_property сообщает об отсутствии)
get_target_property(_my_api_min my_plugin GW_PLUGIN_API_MIN)
message(STATUS "my_plugin: api_min = ${_my_api_min}")
```

Дополнительные настройки цели задаются обычными командами CMake после вызова, например:

```cmake
# Сначала объявляем плагин - получаем обычную CMake-цель my_plugin...
gw_add_plugin(my_plugin SOURCES src/my_plugin.cpp)

# ...а дальше донастраиваем её стандартными командами CMake,
# как любую другую цель.
# свой #define для исходников плагина
target_compile_definitions(my_plugin PRIVATE MY_FEATURE=1)
# дополнительная папка с заголовками
target_include_directories(my_plugin PRIVATE src/third_party)
```

## Общий код плагинов

Хелперы, нужные нескольким плагинам (типизированные обёртки над API движка, математика, строки), выносятся в общую библиотеку в папке `GlobalWar/addons/shared/`. Плагин подключает её параметром `LIBRARIES`, и код библиотеки **компилируется внутрь DLL плагина**: у header-only библиотеки плагин получает путь к заголовкам, у статической — ещё и её объектные файлы при линковке.

- во время игры плагины друг от друга не зависят: порядок загрузки не важен, удаление одного аддона не ломает другие;
- внутри библиотеки можно свободно использовать C++-классы, шаблоны и STL: всё собирается одним компилятором с одинаковыми настройками вместе с плагином;
- у каждого плагина своя копия кода и своих статических переменных. Общего состояния между плагинами через такую библиотеку нет: для обмена данными есть [шина данных](../api/data/) и [события](../api/events/).

Двоичные буферы для блока сейва — `gwp::BinaryWriter` / `gwp::BinaryReader` — часть SDK (`gwp.hpp`), общая библиотека для них не нужна. Заголовок `binary_io.hpp` оставлен для старого кода: он содержит алиасы `gw::shared::BinaryWriter` / `BinaryReader` на классы SDK. В новом коде используйте `gwp::` напрямую — см. "[Данные в сейве](../api/save/#binarywriter-и-binaryreader)".

Устройство папки:

```
GlobalWar/addons/shared/
  CMakeLists.txt              подключает каждую подпапку со своим CMakeLists.txt
  gw_shared/                  библиотека общих хелперов, namespace gw::shared;
                              только заголовки (header-only)
    CMakeLists.txt            gw_add_shared_library(gw_shared
                              INCLUDE_DIR include) - без SOURCES
    include/gw/shared/        заголовки: #include <gw/shared/...>
      binary_io.hpp           алиасы gw::shared::BinaryWriter / BinaryReader
                              на gwp::BinaryWriter / BinaryReader
      data_bus.hpp            gw::shared::data: get_number / set_number / ...
                              поверх data_get / data_set
```

Подключение в плагине — так сделано в образце `GlobalWar/addons/examples/gw_sample_save`:

```cmake
# CMakeLists.txt аддона
gw_add_plugin(my_plugin
    SOURCES src/my_plugin.cpp
    # путь к заголовкам gw_shared добавится сам; компилировать в ней нечего
    LIBRARIES gw_shared)
```

```cpp
// gwp::Plugin, gwp::BinaryWriter / gwp::BinaryReader - всё в SDK
#include <gwp/gwp.hpp>
// gw::shared::data::* - хелперы проекта поверх data_get / data_set
#include <gw/shared/data_bus.hpp>

class MyPlugin : public gwp::Plugin
{
    uint32_t deaths = 0;

    // Данные в сейве: буферы BinaryWriter / BinaryReader создаёт сам класс
    // gwp::Plugin (save.md), подключать для них gw_shared не нужно.
    void on_save(gwp::BinaryWriter& out) override { out.write(deaths); }
    void on_load(gwp::BinaryReader& in, uint32_t /*version*/) override
    {
        deaths = in.read_or<uint32_t>(0); // 0, если данные обрезаны
        publish();
    }

    // Шина данных: хелпер сам добавляет префикс "<id нашего аддона>/"
    // к имени ключа; без префикса data_set вернул бы
    // GWP_ERROR_ACCESS_DENIED (плагин пишет только свои ключи).
    // api() и self() - сырые указатели движка из базового класса,
    // хелперы принимают именно их.
    // ключ "<addon id>/deaths"
    void publish()
    {
        gw::shared::data::set_number(api(), self(), "deaths", deaths);
    }
};

GWP_DEFINE_PLUGIN(MyPlugin)
```

Новая общая библиотека — новая подпапка в `shared/` со своим `CMakeLists.txt`:

```cmake
# addons/shared/my_utils/CMakeLists.txt
gw_add_shared_library(my_utils   # имя цели: его указывают в LIBRARIES плагинов
    # есть .cpp - статическая библиотека: её объекты линкуются в каждый
    # плагин; без SOURCES - header-only (INTERFACE): плагин получает только
    # путь к заголовкам
    [SOURCES src/a.cpp]
    # папка публичных заголовков, по умолчанию include
    INCLUDE_DIR include)
```

| Вид | Как объявить | Когда подходит |
|---|---|---|
| header-only (`INTERFACE`) | `gw_add_shared_library(имя INCLUDE_DIR include)` без `SOURCES` | всё в заголовках: `inline`-функции, шаблоны, классы с методами в теле. Ничего не компилируется отдельно, так устроена `gw_shared` |
| статическая | `gw_add_shared_library(имя SOURCES src/a.cpp ... INCLUDE_DIR include)` | есть `.cpp` с реализацией. Собирается с теми же настройками компилятора, что и плагины: C++20, `/MD`, скрытые символы, код для DLL |

Папки `shared/` движок не читает: в ней нет `addon.ltx`, это только исходники для сборки.

Отдельный плагин-библиотеку, который вызывают другие плагины, делать не стоит: плагины начнут зависеть друг от друга (порядок загрузки, версии, отсутствие нужного аддона у игрока), а передавать C++-классы между DLL разных сборок небезопасно. Если другому плагину нужны функции с состоянием провайдера, тот публикует C-интерфейс через "[Сервисы плагинов](../api/services/)".

## Сборка из Visual Studio

В `xray-16/src/engine.sln` есть проект `gw_plugins`. Проект `XR_3DA` зависит от него, поэтому:

- **F5** собирает плагины, затем движок, затем запускает игру;
- ошибки компиляции плагинов появляются в Error List в формате `файл(строка): error Cxxxx`, по ним можно перейти в исходник, а сборка движка не начинается;
- **Build / Rebuild / Clean** проекта `gw_plugins` работают только с плагинами.

Конфигурации движка соответствуют конфигурациям CMake:

| Движок | Плагины |
|---|---|
| Debug | Debug |
| Mixed | RelWithDebInfo |
| Release, Release Master Gold | Release |

Платформы `x64` и `Win32` поддерживаются, ARM пропускается.

Перед сборкой плагинов (кроме Clean) `build_plugins.cmd` пересобирает две страницы вики прямо в `gw-site/src/content/docs/wiki/plugins/api/`: "[Полный список API](../api/all/)" из заголовков Plugin API (`gen_plugin_api_index.py`) и "[Список событий](../api/events_list/)" из исходников движка, `axr_main.script` и описаний в `xray-16/src/gw_plugins/events_meta.json` (`gen_events_list.py`). Для этого нужен Python (`python` или `py -3` в `PATH`): без него шаг пропускается с предупреждением, а без папки `gw-site` рядом с `xray-16` (например, на CI движка) страницу пропускает сам генератор. Функция API без тегов `@group` / `@thread` или событие без описания в `events_meta.json` останавливают сборку с ошибкой `GWPDOC`, см. "[Справочник Plugin API](../api/)".

Шаг сборки плагинов выполняется при каждом F5. Если ничего не менялось, он занимает пару секунд: Ninja отвечает `no work to do`.

Исходники, манифесты и CMake-файлы плагинов видны в Solution Explorer внутри проекта `gw_plugins`. IntelliSense знает путь к `gwp_api.h`.

## Сборка из консоли

```bat
xray-16\src\gw_plugins\build_plugins.cmd <Конфигурация> <Платформа> ^
  [build|rebuild|clean] [папка_плагинов]
```

Примеры:

```bat
rem Обычная сборка для разработки: пересобирает только изменённые файлы.
xray-16\src\gw_plugins\build_plugins.cmd Mixed x64

rem Полная пересборка Debug-версии: сначала удаляет результаты прошлой сборки.
xray-16\src\gw_plugins\build_plugins.cmd Debug x64 rebuild

rem Release-сборка плагинов из другой папки, например из рабочей копии вне игры.
xray-16\src\gw_plugins\build_plugins.cmd Release x64 build D:\work\my_plugins
```

Скрипт сам поднимает окружение MSVC, поэтому запускать его можно из обычной консоли. Каталог сборки: `xray-16/build/plugins/<арх>-<Конфигурация>/`. Если сменить папку плагинов, каталог сборки пересоздаётся автоматически.

`[папка_плагинов]` — папка **с аддонами**, и в её корне должны лежать `CMakeLists.txt` и папка `cmake` из `GlobalWar\addons` (суперсборка). Без корневого `CMakeLists.txt` скрипт:

- завершается ошибкой `[gw_plugins] error: "<папка>" is an addon folder, not a folder of addons: pass the folder that holds it`, если указана сама папка аддона (в ней `addon.ltx`);
- завершается ошибкой `[gw_plugins] error: "<папка>" holds addons with plugins, but has no CMakeLists.txt: copy the CMakeLists.txt and the cmake folder of GlobalWar\addons into it`, если в ней есть аддон с `CMakeLists.txt` или с секцией `[plugin]`;
- пишет `[gw_plugins] no plugins at "<папка>", skipping` и завершается успешно, только если плагинов в ней нет.

## Открыть папку плагинов как CMake-проект

`GlobalWar/addons` можно открыть в Visual Studio (File → Open → Folder) или в VS Code с расширением CMake Tools. В `CMakePresets.json` есть пресеты `x64-debug`, `x64-relwithdebinfo`, `x64-release`. Так удобно работать с плагинами, не открывая солюшен движка.

## Сборка под Linux и macOS

Движок и плагин общаются только через C-интерфейс `gwp_api.h`: объекты C++ через него не передаются. Поэтому компилятор плагина не обязан совпадать с компилятором движка. Под Linux и macOS плагины собираются компилятором [zig](https://ziglang.org) 0.15.2 — это clang со своими libc++ и заголовками libc. Он собирает под эти ОС с любой машины, без их SDK.

| Цель | Чем | Результат |
|---|---|---|
| `windows-x64`, `windows-x86` | MSVC (Visual Studio 2022) | `bin/windows/<арх>/<имя>.dll` + `.pdb` |
| `linux-x64`, `linux-x86`, `linux-arm64` | zig, glibc 2.31+ (Ubuntu 20.04, Debian 11 и новее) | `bin/linux/<арх>/<имя>.so` |
| `macos-arm64`, `macos-x64` | zig, macOS 11+ | `bin/macos/<арх>/<имя>.dylib` |

**Все цели на одной Windows-машине** — скрипт `GlobalWar/addons/ci/build-all.ps1`, он собирает то же, что CI:

```bat
rem Запускать из папки GlobalWar\addons. Без -Targets собираются
rem все семь целей из таблицы выше.
powershell -ExecutionPolicy Bypass -File ci\build-all.ps1

rem Только нужные цели - через запятую.
powershell -ExecutionPolicy Bypass -File ci\build-all.ps1 ^
  -Targets linux-x64,macos-arm64

rem Свой zig вместо найденного в PATH или скачанного; -Clean удаляет
rem каталоги сборки и настраивает их заново.
powershell -ExecutionPolicy Bypass -File ci\build-all.ps1 ^
  -Zig D:\tools\zig\zig.exe -Clean
```

- Windows-цели собираются MSVC через генератор Visual Studio 2022 (для `windows-x86` нужны x86-инструменты MSVC). CMake и Ninja скрипт берёт из `PATH`, иначе из Visual Studio 2022 (компонент "C++ CMake tools for Windows").
- zig берётся из `-Zig`, затем из `PATH`; если его нет, скрипт скачивает zig 0.15.2 в `.zig\` и проверяет SHA-256 архива.
- `-SdkInclude <папка>` — где лежит `gwp\gwp_api.h`. По умолчанию сборка берёт заголовки из комплекта (`sdk\include`); свой путь нужен, чтобы собрать под другую ревизию Plugin API. `-BuildDir` — свой каталог сборки, по умолчанию `build\ci\<цель>\` (не в git).
- Всё собирается в `Release` с отладочной информацией. У Linux и macOS она остаётся внутри библиотеки: в отдельные файлы её выносит только CI (`ci/split-debug.sh`).
- Ошибка одной цели не останавливает остальные: в конце скрипт пишет `Failed: <цели>` и завершается с кодом 1.

**Одна цель через CMake** — с любой машины (Windows, Linux, macOS), где есть zig, CMake 3.25+ и Ninja:

```sh
# Release-сборка под Linux arm64 из папки GW (рядом лежат GlobalWar и xray-16).
# CMAKE_TOOLCHAIN_FILE подключает zig: CMake ищет относительный путь
# и в папке исходников (GlobalWar/addons).
# GW_ZIG_TARGET - цель zig; число в конце - самая старая версия glibc
# (или macOS), на которой запустится библиотека.
cmake -S GlobalWar/addons -B build/plugins/linux-arm64 -G Ninja \
      -DCMAKE_BUILD_TYPE=Release \
      -DCMAKE_TOOLCHAIN_FILE=cmake/toolchains/zig.cmake \
      -DGW_ZIG_TARGET=aarch64-linux-gnu.2.31
cmake --build build/plugins/linux-arm64
```

Цели zig: `x86_64-linux-gnu.2.31`, `x86-linux-gnu.2.31`, `aarch64-linux-gnu.2.31`, `aarch64-macos.11.0`, `x86_64-macos.11.0`. Если zig нет в `PATH`, путь к нему — `-DGW_ZIG=<путь>`. Папка `bin/<ОС>/<арх>/` выбирается по цели zig, а не по машине, на которой идёт сборка: toolchain-файл задаёт по цели систему и процессор.

Особенности сборки zig:

- libc++ zig линкуется в библиотеку статически: у плагина своя среда выполнения C++, со средой движка она не пересекается;
- Linux — только glibc: под musl (Alpine) такие библиотеки не годятся.

Сборка родным компилятором Linux (GCC 13+ / Clang 17+) и macOS (Apple Clang), а также состояние проверки этих платформ описаны в `GlobalWar/addons/README.md`, разделы "Linux" и "macOS".

## CI: сборка релиза

В репозитории `addons` (`GlobalWar/addons`) есть `.gitlab-ci.yml`: он собирает плагины под все платформы на раннерах GitLab.com и складывает их в один архив.

Когда запускается:

- вручную: Build → Pipelines → Run pipeline, на любой ветке;
- по тегу релиза вида `1.2.3` (`MAJOR.MINOR.PATCH`, регулярное выражение `^[0-9]+\.[0-9]+\.[0-9]+$`).

Обычные push, merge request'ы и другие теги CI не запускают.

| Задача | Где | Что делает |
|---|---|---|
| `build:windows` | раннер `saas-windows-medium-amd64` | MSVC: `windows/x64`, `windows/x86` |
| `build:zig` | раннер `saas-linux-small-amd64`, образ `ubuntu:24.04`, пять параллельных задач | zig: `linux/x64`, `linux/x86`, `linux/arm64`, `macos/arm64`, `macos/x64`; затем `ci/split-debug.sh` выносит отладочную информацию в `.so.debug` / `.dylib.dSYM` |
| `package` | образ `alpine:3.20` | `ci/package.sh`: один архив из библиотек всех задач |

Заголовки Plugin API CI берёт из репозитория движка: переменные `XRAY_REPO` (по умолчанию `https://github.com/ChugunovRoman/xray-16.git`) и `XRAY_REF` (по умолчанию ветка `globalwar`); скачивается только папка `src/xrAddonHost/include`. Чтобы собрать плагины под другую ветку движка, задайте `XRAY_REF` при ручном запуске: подойдёт ветка, тег или полный хеш коммита. Копию заголовков в `GlobalWar/addons/sdk/include/gwp` CI не использует: она для сборки из архива игры, её обновляет `ci/sync-sdk.ps1` (см. "Сборка из консоли").

Архив — артефакт задачи `package` (хранится год, артефакты задач сборки — неделю):

```
dist/
  addons/<аддон>/bin/<ОС>/<арх>/<имя>.dll|so|dylib   распаковать поверх
                                                      GlobalWar/addons: каждая
                                                      библиотека ляжет рядом
                                                      со своим addon.ltx
  symbols/<аддон>/bin/<ОС>/<арх>/...                  .pdb, .so.debug,
                                                      .dylib.dSYM - для разбора
                                                      падений, игрокам не нужны
  BUILD.txt                                           версия (тег или короткий
                                                      хеш коммита), коммит,
                                                      ревизия SDK движка,
                                                      список файлов
```

Образцы из `examples/` собираются для проверки, но в архив не попадают. Ссылка на последний архив ветки или тега — в `GlobalWar/addons/README.md`, раздел "CI: сборка релиза".

## Настройки и переопределения

В файле `xray-16/src/xray.user.props` (он не попадает в git):

```xml
<!-- xray-16/src/xray.user.props: личные настройки сборки,
     в git не попадают. -->
<Project xmlns="http://schemas.microsoft.com/developer/msbuild/2003">
  <PropertyGroup>
    <!-- false - F5 собирает только движок, шаг сборки плагинов пропускается.
         Удобно, если вы сейчас не трогаете плагины и хотите сэкономить
         пару секунд. -->
    <GwBuildPlugins>false</GwBuildPlugins>

    <!-- Собирать плагины из другой папки вместо GlobalWar\addons.
         Слеш на конце не обязателен: проект добавит его сам. -->
    <GwPluginsDir>D:\work\my_plugins\</GwPluginsDir>
  </PropertyGroup>
</Project>
```

Папку плагинов можно задать и переменной окружения `GW_PLUGINS_DIR`.

Если папки плагинов нет, например на сборочном сервере движка, шаг печатает `no plugins ..., skipping` и завершается успешно.

Опции CMake суперсборки (`-D<опция>=<значение>` при настройке каталога сборки; значение запоминается в нём):

| Опция | По умолчанию | Что делает |
|---|---|---|
| `GW_PLUGINS_BUILD_EXAMPLES` | `ON` | собирать и образцы из `examples/` |
| `GW_PLUGINS_RELEASE_DEBUG_INFO` | `ON` | отладочная информация и в `Release`, как у движка: у MSVC — `.pdb` (`/DEBUG` вместе с `/OPT:REF /OPT:ICF`, чтобы не терять удаление неиспользуемого кода), у clang, gcc и zig — `-g`. `OFF` — Release без символов |
| `GW_PLUGINS_COMPILER_CACHE` | `OFF` | кэш компиляции `sccache` / `ccache`, см. "[Кэш компиляции](#кэш-компиляции)" |
| `GWP_SDK_INCLUDE_DIR` | `sdk/include` (в `addons/`) | папка, в которой лежит `gwp/gwp_api.h` |

## Кэш компиляции

Ninja и так пересобирает только изменённое. Кэш нужен, чтобы ускорить сборку после Clean или смены ветки. Поддерживаются `sccache` и `ccache`, по умолчанию выключено. Включается опцией CMake:

```bat
rem -S - папка с исходниками плагинов, -B - каталог сборки
rem (например xray-16\build\plugins\x64-Mixed).
rem Опция запоминается в каталоге сборки: включить достаточно один раз.
cmake -S GlobalWar\addons -B <каталог_сборки> -DGW_PLUGINS_COMPILER_CACHE=ON
```

Опция сама переключает формат отладочной информации MSVC на встроенный (`/Z7`), который нужен этим инструментам.
