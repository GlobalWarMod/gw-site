---
title: "Environment setup"
description: "Set up Git, an SSH key, and a GitLab token to work with the project repositories."
sidebar:
  order: 23
importedUpdated: 2026-11-09
---

After you install Git, the context menu gets an "Open Git Bash here" item. It opens a bash terminal:

![Screenshot of the context menu with the item](../../../../../assets/wiki/git.1.jpg)

You type commands in this window. Enter a command or paste it (Shift+Insert) and press Enter. A command has finished when the terminal shows the input prompt again. If a command prints nothing, it ran successfully. Some utilities print messages to the terminal. This is normal: just tell an informational message from an error.

## Git setup

Enter these commands one by one:

1. `git config --global user.name "ВАШ_ЛОГИН_НА_ГИТЛАБЕ"` — your login on `gitlab.com`.
2. `git config --global user.email "ВАША_ПОЧТА_НА_ГИТЛАБЕ"` — the email you used to register on `gitlab.com`.
3. `ssh-keygen -t rsa -C ВАША_ПОЧТА_НА_ГИТЛАБЕ` — creates an SSH key. Press Enter for all questions.
4. `eval "$(ssh-agent -s)"` — starts the ssh agent, which supplies the key when you work with GitLab.

The first two commands tell Git who you are. You need the key so you don't have to enter a login and password every time you contact GitLab.

## Adding the SSH key to GitLab

1. Open the folder `C:/users/ИМЯ_ВАШЕГО_ПОЛЬЗОВАТЕЛЯ/.ssh`. It has two files:
   - **id_rsa** — the private part of the key. Only you should have it. Don't lose it, or you will have to create a new key.
   - **id_rsa.pub** — the public part. Open it in a text editor and copy its contents.
2. On `gitlab.com`, click your avatar → **Preferences** → **SSH Keys** → **Add new key**. Paste the contents of `id_rsa.pub` into the **Key** field, clear the **Expiration date** (the cross next to the calendar icon), and click **Add key**.

## GitLab access token

The token is needed by the Perl scripts in the `GlobalWar/gamedata/helpers/` folder (they call the GitLab API through the `GITLAB_COM_TOKEN` environment variable).

1. On `gitlab.com`, open **Access Tokens** in your profile settings and click **Add new token**.
2. In the **Name** field, enter a name, for example `Api token`. Clear the **Expiration date**, select **api** in **Scopes**, and click **Create personal access token**.
3. The token is shown only once. Copy it and store it in a safe place.
4. Add the token to your environment variables. In Git Bash, run this (replace `ВАШ_ТОКЕН` with your token):

   ```bash
   echo "test -f ~/.bashrc && . ~/.bashrc" > ~/.bash_profile && echo "export GITLAB_COM_TOKEN='ВАШ_ТОКЕН'" >> ~/.bashrc
   ```

Now you can close Git Bash. Next chapter: "[Cloning the project](../clonerepos/)".
