---
title: "Клонирование проекта (Получение всех игровых файлов)"
description: "Как склонировать игровые файлы мода и другие репозитории проекта."
sidebar:
  label: "Клонирование проекта"
  order: 24
importedUpdated: 2026-11-09
---

Внимание! Требуется около 70 ГБ свободного места на диске.

## Игровые файлы

Откройте терминал в папке, куда нужно склонировать проект. Команда сама создаст папку **GlobalWar**:

```bash
git clone --recurse-submodules git@gitlab.com:great-war/engine.git ./GlobalWar
```

`gamedata`, `utils` и `addons` лежат в подмодулях, поэтому ключ `--recurse-submodules` обязателен. Первое клонирование долгое и требует стабильного интернета. Дальше вы будете получать и отправлять только небольшие изменения, это быстро.

## Другие репозитории

Клонируйте только то, что нужно для вашей задачи. Всё лежит рядом с `GlobalWar` в общей папке воркспейса.

| Папка | Что это | Команда |
|---|---|---|
| `xray-16` | Наш движок (ветка `globalwar`, форк OpenXRay) | `git clone --recurse-submodules -b globalwar git@github.com:ChugunovRoman/xray-16.git` |
| `launcher-new` | Лаунчер (Rust + Tauri + Svelte) | `git clone git@gitlab.com:global-war-releases/test-launcher-ci-2.git launcher-new` |
| `plans` | Планы, спеки и заметки по задачам | `git clone git@gitlab.com:great-war/plans.git` |
| `catalog/index` | Индекс каталога аддонов | `git clone git@github.com:Global-War-Addons/index.git catalog/index` |
| `catalog/template` | Заготовка репозитория аддона | `git clone git@github.com:Global-War-Addons/template.git catalog/template` |

Сайт и вики лежат в папке `gw-site` (Astro + Starlight): статьи вики — `gw-site/src/content/docs/wiki/`. Отдельного удалённого репозитория у сайта пока нет. Правила оформления статей — в `gw-site/README.md`, раздел «Вики».
