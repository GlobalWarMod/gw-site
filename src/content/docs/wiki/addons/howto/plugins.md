---
title: "Как сделать: аддон с плагином"
description: "Короткие ответы для автора, которому мало Lua: плагин — библиотека на C/C++ (.dll / .so / .dylib) внутри обычного аддона. Всё о Plugin API — в разделе \"Плагины\"."
sidebar:
  label: "Аддон с плагином"
  order: 91
importedUpdated: 2026-11-09
---

Короткие ответы для автора, которому мало Lua: плагин — библиотека на C/C++ (`.dll` / `.so` / `.dylib`) внутри обычного аддона. Всё о Plugin API — в разделе "[Плагины](../../../plugins/)".

## Когда нужен плагин, а когда хватит Lua?

Плагин нужен, когда Lua не хватает по скорости (горячий код на каждый кадр или каждого НПС: логика НПС, симуляция) или по доступу к движку. Сюжет, диалоги, интерфейс, контент, правки конфигов удобнее и проще на Lua и DLTX — их можно публиковать в каталоге, а плагины туда пока не принимаются.

| Задача | Чем |
|---|---|
| новые предметы, правки конфигов, XML, строки | файлы и патчи, без кода |
| механика, задания, кнопки меню, опции, реакция на события | Lua (`[lua] entry`, `addons.*`) |
| тяжёлый расчёт на каждый кадр, своя логика НПС, нативные эвалюаторы | плагин (+ Lua для интерфейса) |

- Плагин работает с полными правами процесса игры: игроку придётся ему доверять (см. ниже про согласие).

Подробнее: [Зачем нужны плагины](../../../plugins/#зачем-нужны-плагины)

## Как сделать минимальный плагин?

Скопируйте образец `GlobalWar\addons\examples\gw_sample_hello` или повторите его: своя папка с аддонами, в её корне — копии `CMakeLists.txt` и `cmake\` из `GlobalWar\addons\` (суперсборка), внутри — папка аддона.

```
D:\work\my_addons\                 папка С АДДОНАМИ: её передают
                                   в -addon_dir и в скрипт сборки
  CMakeLists.txt  cmake\           копии из GlobalWar\addons\
                                   (функция gw_add_plugin)
  my_scan\
    addon.ltx
    CMakeLists.txt
    src\my_scan.cpp
    bin\windows\x64\my_scan.dll    появится после сборки; в git не кладут
```

```ini
; my_scan\addon.ltx
[addon]
id       = my_scan
version  = 0.1.0
type     = script      ; геймплейный мод; для плагина-утилиты - library
; у аддона есть код; [plugin] без своего api_min берёт это значение
api_min  = 0.1.0

[plugin]
name     = my_scan     ; bin\<ОС>\<архитектура>\my_scan.dll рядом с addon.ltx
; false: не загрузился - аддон работает без него; true - аддон failed
required = false
```

```cmake
# my_scan\CMakeLists.txt: gw_add_plugin собирает DLL, читает api_min
# из addon.ltx и кладёт результат в bin\<ОС>\<архитектура>\.
# Имя цели = [plugin] name, иначе CMake остановится с ошибкой.
gw_add_plugin(my_scan SOURCES src/my_scan.cpp)
```

```cpp
// my_scan\src\my_scan.cpp
#include <gwp/gwp.hpp> // весь Plugin API + базовый класс gwp::Plugin

class MyScan : public gwp::Plugin
{
    // При загрузке плагина: до главного меню, игры ещё нет -
    // только подписки и подготовка
    GwpResult on_init() override
    {
        // в логе: * [plugin:my_scan] ...
        log().info("loaded, version {}", api()->addon_version(self()));
        // другой код - движок выгрузит DLL
        return GWP_OK;
    }
};

// Точка входа gwp_plugin_init; GW_PLUGIN_API_MIN подставляет gw_add_plugin
// из api_min манифеста
GWP_DEFINE_PLUGIN(MyScan, GW_PLUGIN_API_MIN)
```

```bat
rem Сборка (из папки GW, где рядом xray-16 и GlobalWar) и запуск
xray-16\src\gw_plugins\build_plugins.cmd Mixed x64 build D:\work\my_addons
xrEngine.exe -addon_dir "D:\work\my_addons"
```

- В логе `~ ... plugin 'my_scan' is loaded unchecked` — норма для `-addon_dir`, не ошибка.
- Нужна Visual Studio 2022 с C++ и CMake tools и репозитории `xray-16` (ветка `globalwar`) и `GlobalWar` рядом.

Подробнее: [Быстрый старт](../../../plugins/quick_start/), [Сборка](../../../plugins/build/)

## Что писать в api_min?

Версию Plugin API, функции которой нужны плагину, тремя числами — сейчас `0.1.0`. Пишите один раз в `[addon]`: `[plugin]` без своего `api_min` берёт его, сборка тоже. Свой `[plugin] api_min` нужен, только если плагину нужна версия новее, чем остальному аддону.

- Плагин грузится, если у `api_min` тот же «мажор», что у движка (до 1.0 мажор — пара `0.x`), и `api_min` не новее движка: `0.1.0` работает на движке `0.1.x`, но не на `0.2.x`.
- Несовместимый `[addon] api_min` движок проверяет первым: весь аддон `failed` (`needs Addons API ...` или `built for Addons API ...`). Несовместим только свой `[plugin] api_min` — `plugin requires Plugin API ...` (нужна игра новее) или `plugin built for Plugin API ...` (нужна версия аддона под этот движок), дальше решает `required`. Addons API и Plugin API — одна и та же версия.

Подробнее: [Секция plugin](../../../plugins/manifest/#секция-plugin), [Версии и совместимость](../../../plugins/api/versioning/)

## Как вызвать Lua-функцию из плагина?

`script_call(self, "модуль.функция", argc, argv, &result)`. Аргументы — массив `GwpValue`, результат — первое возвращённое значение. Ошибка Lua не роняет плагин: приходит код возврата, текст — в логе.

```cpp
// Спросить у Lua, идёт ли выброс: xr_conditions.surge_started() без аргументов
GwpValue result{};
if (api()->script_call(self(), "xr_conditions.surge_started",
                       0, nullptr, &result) == GWP_OK)
{
    // "Истинно" в духе Lua: всё, кроме nil и false
    const bool surge = result.type != GWP_T_NIL
                    && !(result.type == GWP_T_BOOL && !result.u.b);
    log().debug("surge: {}", surge); // debug виден только с ключом -addon_debug
}
```

- Только с главного потока. Вызов стоит порядка микросекунды плюс время Lua — не зовите на каждый кадр каждого НПС.
- Строка или массив результата живут до следующего `script_call` этого плагина: копируйте сразу.

Подробнее: [Вызов Lua](../../../plugins/api/script/#script_call)

## Как вызвать функцию плагина из Lua?

Плагин регистрирует функцию `script_export(self, "имя", fn, user)`, Lua зовёт её `plugins.call("<id аддона>.<имя>", ...)`. Есть ли функция сейчас — `plugins.has(...)`: плагин может быть не собран, отключён или упасть.

```cpp
// В классе MyScan: считаем смерти онлайн-НПС и отдаём счётчик в Lua
static GwpResult GWP_CALL kills(void* user, uint32_t, const GwpValue*,
                                GwpValue* result)
{
    *result = gwp::Value::number(static_cast<MyScan*>(user)->m_kills);
    // только при GWP_OK Lua получит *result
    return GWP_OK;
}

GwpResult on_init() override // вместо on_init из примера выше
{
    subscribe("npc_on_death_callback",
              [this](const gwp::EventView&) { ++m_kills; });
    // в Lua: "my_scan.kills"
    api()->script_export(self(), "kills", &kills, this);
    return GWP_OK;
}

double m_kills = 0; // с момента загрузки плагина
```

```lua
-- Lua: результат или nil и текст ошибки ("not_found", "crashed" ...)
local n, err = plugins.call("my_scan.kills")
```

- Экспорт живёт до выгрузки плагина, через все перезапуски Lua; экспортировать можно прямо в `on_init`.
- Аргументов из Lua — не больше 16.

Подробнее: [Функции плагина для Lua](../../../plugins/api/script/#функции-плагина-для-lua)

## Как сделать интерфейс к плагину?

Интерфейс пишите на Lua в том же аддоне: `[lua] entry` рядом с `[plugin]`. К вызову `on_load` плагин аддона уже загружен. Lua регистрирует бинд, кнопку или опцию через `addons.*` и зовёт плагин через `plugins.call`, а без плагина работает запасной путь.

```ini
; my_scan\addon.ltx - дописать к примеру выше
[lua]
entry = my_scan_main               ; gamedata\scripts\my_scan_main.script
```

```lua
-- my_scan\gamedata\scripts\my_scan_main.script
function on_load(ctx)
  -- Бинд в «Настройки» -> «Управление», группа «Аддоны»;
  -- label - id строки подписи. Бинды работают в игре
  addons.register_keybind("my_scan_show", "kCUSTOM12", function(state)
    if state ~= 1 or not plugins.has("my_scan.kills") then
      -- не нажатие или плагина нет (required = false): ничего не делаем
      return
    end
    local n = plugins.call("my_scan.kills") or 0
    -- Текст - строка перевода с %s, а не литерал в скрипте
    news_manager.send_tip(db.actor,
      strformat(game.translate_string("st_my_scan_kills"), n))
  end, { label = "st_my_scan_kb_show" })
end
```

```xml
<?xml version="1.0" encoding="utf-8"?>
<!-- my_scan\gamedata\configs\text\rus\st_my_scan.xml (и text\eng\) -->
<string_table>
	<string id="st_my_scan_kills">
		<text>Погибло НПС: %s</text>
	</string>
	<string id="st_my_scan_kb_show">
		<text>Показать счётчик смертей</text>
	</string>
</string_table>
```

- Конфиги плагина кладите в `gamedata\configs\plugins\<имя плагина>\`, плагин открывает их путём `"plugins\\<имя плагина>\\<файл>.ltx"`.
- Свои консольные переменные плагина (`my_scan_*`) игрок меняет в консоли, значения сохраняются в `appdata\plugins.ltx`.

Подробнее: [Секция lua](../../../plugins/manifest/#секция-lua), [Справочник addons.*](../../lua_api/), [Где лежат конфиги плагина](../../../plugins/api/ini/#где-лежат-конфиги-плагина), [Консоль и профиль](../../../plugins/api/console/)

## Как раздать плагин игрокам?

Пока только zip, не каталог: пакет с папкой `bin/` валидатор каталога отклоняет (`package_bin`), а плагины аддонов из каталога (`trust = index`) движок не загружает. Соберите библиотеки под нужные платформы и упакуйте аддон так, чтобы `addon.ltx` лежал в корне архива.

```
my_scan_0.1.0.zip
  addon.ltx
  bin\windows\x64\my_scan.dll  по папке на платформу: движок берёт только свою
  bin\linux\x64\my_scan.so     (сборка под все платформы -
                               GlobalWar\addons\ci\build-all.ps1)
  gamedata\...                 скрипты, строки, конфиги;
                               исходники и CMakeLists.txt не нужны
```

Игрок ставит архив в лаунчере («Аддоны» → «Установленные» → «Установить из zip») и отвечает «Разрешить плагин» / «Без плагина». Лаунчер записывает согласие — SHA-256 именно этой библиотеки — в `appdata\addons.ltx` (`plugin_consent`).

- **Новая сборка — новое согласие:** другой хеш не совпадает с записанным, лаунчер спросит игрока снова. Раздавайте только готовые сборки.
- Без согласия плагин не грузится (`the player did not agree to load the plugin of a local addon`); аддон с `required = false` работает без него.

Подробнее: [Как распространять плагин сейчас](../../../plugins/quick_start/#как-распространять-плагин-сейчас), [Проверка библиотеки](../../../plugins/loading/#проверка-библиотеки-plugin_sha256-и-plugin_consent)

## Почему у меня после пересборки плагин перестал грузиться?

Аддон вписан в `appdata\addons.ltx` (поставлен лаунчером): у него `trust = local`, и согласие привязано к хешу старой библиотеки — причина `the plugin library changed after the player agreed` или `plugin hash mismatch`. Для разработки держите аддон в своей папке и подключайте ключом `-addon_dir`: такие плагины грузятся без сверки хеша.

- Испорченный `appdata\addons.ltx` (не читается) выключает **все** плагины, даже из `-addon_dir`: исправьте или удалите файл.

Подробнее: [Как движок загрузит ваш плагин](../../../plugins/quick_start/#как-движок-загрузит-ваш-плагин)

## Как отлаживать плагин?

Запускайте игру из Visual Studio (F5, конфигурация Debug или Mixed) с `-addon_dir` в аргументах и ставьте точки останова в коде плагина: движок грузит копию DLL из `appdata\cache\plugins\`, символы находятся по зашитому пути к PDB. Пересобранный плагин подхватывается без перезапуска игры командой `plugin_reload <id>`.

```
-addon_dir "D:\work\my_addons" -addon_debug
                       аргументы запуска: -addon_debug включает
                       log().debug и отладку хоста
addon_list             консоль: состояние аддона и плагина, причина отказа
plugin_reload my_scan  консоль: выгрузить и загрузить пересобранную DLL
script_call_list       консоль: вызовы плагин -> Lua и Lua -> плагин
```

- Лог: `GlobalWar\appdata\logs\openxray_<пользователь>.log`, читайте от последней строки `========== Game started:`. Ищите `[addon:<id>]`, `[plugin:<id>]`, `[crash]`.
- Падение функции плагина не закрывает игру: плагин останавливается целиком (Lua получает `nil, "crashed"`) и загружается снова при следующем старте игры, не больше 2 раз за запуск.

Подробнее: [Отладка и пересборка](../../../plugins/quick_start/#отладка-и-пересборка), [Диагностика и ошибки](../../../plugins/troubleshooting/)
