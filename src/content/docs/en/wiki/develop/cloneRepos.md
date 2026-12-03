---
title: "Cloning the project (getting all game files)"
description: "How to clone the mod's game files and the other project repositories."
sidebar:
  label: "Cloning the project"
  order: 24
importedUpdated: 2026-11-09
---

Warning! You need about 70 GB of free disk space.

## Game files

Open a terminal in the folder where you want to clone the project. The command creates the **GlobalWar** folder itself:

```bash
git clone --recurse-submodules git@gitlab.com:great-war/engine.git ./GlobalWar
```

`gamedata`, `utils`, and `addons` are in submodules, so the `--recurse-submodules` flag is required. The first clone takes a long time and needs a stable internet connection. After that, you only fetch and push small changes, which is fast.

## Other repositories

Clone only what you need for your task. Everything sits next to `GlobalWar` in the shared workspace folder.

| Folder | What it is | Command |
|---|---|---|
| `xray-16` | Our engine (`globalwar` branch, an OpenXRay fork) | `git clone --recurse-submodules -b globalwar git@github.com:ChugunovRoman/xray-16.git` |
| `launcher-new` | Launcher (Rust + Tauri + Svelte) | `git clone git@gitlab.com:global-war-releases/test-launcher-ci-2.git launcher-new` |
| `plans` | Plans, specs, and notes on tasks | `git clone git@gitlab.com:great-war/plans.git` |
| `catalog/index` | Addon catalog index | `git clone git@github.com:Global-War-Addons/index.git catalog/index` |
| `catalog/template` | Addon repository template | `git clone git@github.com:Global-War-Addons/template.git catalog/template` |

The site and the wiki are in the `gw-site` folder (Astro + Starlight): wiki articles are in `gw-site/src/content/docs/wiki/`. The site has no separate remote repository yet. The article formatting rules are in `gw-site/README.md`, in the "Wiki" section.
