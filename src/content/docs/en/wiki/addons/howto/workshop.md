---
title: "How to: publish an addon with the Workshop"
description: "The path of a new addon in the launcher from an empty folder to the catalog: setup, creating from the template, testing in the game, the request to the official catalog and publishing a version."
sidebar:
  label: "Publish with the Workshop"
  order: 96
---

The Workshop is the section of the launcher for addon authors, open to every player. There an addon is created from a template, tested in the game and published to the catalog without working with git and GitHub by hand.

## What is needed once

Open the Workshop: the launcher checks the environment and tells what is missing.

- **git** — installed, with a name and an email for commits (they can be entered right in the launcher).
- **GitHub token** — a classic token with the `public_repo` and `workflow` scopes (the launcher has a link to create one). `workflow` is needed because the repo of an addon has `.github/workflows` files. A fine-grained token works too: Contents and Workflows — Read and write (for “Own GitHub” also Administration), but the launcher cannot read its permissions.
- **Two-factor authentication (2FA) on GitHub** — the organization of the official catalog requires it: without 2FA the invitation to the addon repo cannot be accepted. Not needed for “Own GitHub”.
- **Addons folder** — where your addons live. Not inside the game folder.

## Creating an addon

“Create addon”: id, type, name, authors, short summary. The launcher creates the folder from the built-in template: `addon.ltx`, the `catalog/` card, a README and the service files of the repo.

## Developing and testing in the game

- Put your files into `gamedata\` of the addon folder. Only the card goes to git (`addon.ltx`, `catalog/`, README and the service files); the `gamedata\` files stay with you.
- Name, description, icon, screenshots, tags and license — the “Card” tab; version, type and dependencies — the “Manifest” tab.
- The icon is optional. If you add one, the Workshop saves it as `catalog/icon.webp` at 256 × 256 px with WebP quality 90. The file limit is 256 KiB.
- When you save a card, Workshop converts legacy PNG icons and screenshots to WebP. Check the image links in the description after filenames change.
- “Connect to game” and “Play with the addon” — the addon is connected to an installed game version right from its folder, without copying. Changes show up at the next launch.
- “Check” shows errors and warnings by the same rules as the catalog.

## Request to the official catalog

1. “Repository” tab → “Official catalog” → “Apply”. A GitHub form opens, already filled in from the card.
2. A moderator approves the request, the bot creates the repo `Global-War-Addons/<id>` and invites you to it.
3. Accept the invitation with the “Accept the invitation” button in the launcher. The launcher links the repo and pushes the card to it.

The request is submitted once per addon.

The other way is “Own GitHub”: the launcher creates a public repo on your account, with no request and no moderator. Such an addon is not in the official catalog; players add it as a third-party source.

## Publishing a version

The “Publish” tab, step by step:

1. Check.
2. Version and release notes (what changed; whether the version breaks saves; beta or not).
3. Packing into a zip.
4. Sending the card to the repo.
5. Release plan — what will be uploaded, nothing changed yet.
6. Upload.

The catalog CI picks up the release on its next scheduled check. GitHub may delay a run. A moderator also looks at the first publication. After that the addon appears in the launcher catalog for all players; the release status is shown in the Workshop.

## Next versions

Edit the files → raise the version on the “Manifest” tab (“+patch”, “+minor” or “+major”) → the “Publish” tab. No second request is needed.

More about the catalog, the token and the check: "[Publishing to the catalog](../../publishing/)", "[Installation and publishing](../publish_install/)".
