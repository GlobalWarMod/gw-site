---
title: "Подготовка"
description: "Для совместной разработки мода наша команда использует следующие технологии:"
sidebar:
  order: 22
importedUpdated: 2026-11-09
---

### Подготовка

Для совместной разработки мода наша команда использует следующие технологии:

 - [Git](https://habr.com/ru/articles/541258/)
 - [Git LFS](https://docs.github.com/ru/repositories/working-with-files/managing-large-files/collaboration-with-git-large-file-storage)
 - [GitLab](https://itglobal.com/ru-ru/company/glossary/gitlab/)
 - [VSCode](https://blog.skillfactory.ru/glossary/visual-studio-code/)

Почему и для чего мы их используем можно прочитать в разделе "[Описание проекта](../../)".

Для начала нужно зарегистрироваться на онлайн сервисе [GitLab](https://gitlab.com/users/sign_up). Заполняем форму, регистрируемся и подтверждаем почту. Логин или почту нужно отправить в ЛС Чугунову Роману для того чтобы он добавил Вас в группу проекта на GitLab'е, т.к. группа является приватной.

Теперь необходимо установить все нужные для работы программы. Все устанавливаем на диск C:, пути менять **не рекомендуется**. И так по порядку:

1. Скачиваем и устанавливаем [VSCode](https://code.visualstudio.com/download).
2. Скачиваем и устанавливаем [Git](https://git-scm.com/download/win). Выбираем "64-bit Git for Windows Setup" или "32-bit Git for Windows Setup" если у Вас 32 битная система. Во время установки нужно включить следующие флажки:
   - Use Git and optional Unix tools from the Command Prompt
   - Enable file system caching
   - Enable symbolic links
   - Enable experimental support for psuedo consoles
   - Enable experimental built-in file system monitor
3. Скачиваем и устанавливаем [Git LFS](https://git-lfs.com/). В установщике ничего менять не нужно.

Самое основное что нужно для разработки мы установили. Теперь необходимо это все настроить. Следующая глава: "[Настройка окружения](../setup_env/)".
