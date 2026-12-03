---
title: "Download integrity check (manifest schema 2)"
description: "The launcher computes the SHA-256 of every output file when it packs a release/patch and writes it to manifest.json (files[].sha256). After download, each file is checked by size…"
sidebar:
  order: 901
importedUpdated: 2026-09-26
---

The launcher computes the SHA-256 of every output file when it packs a release/patch and writes it to `manifest.json` (`files[].sha256`). After download, each file is checked by size and hash. If they don't match, the file is downloaded again (3 attempts, counted separately from the 5 network attempts). The provider's hash works as a reference: GitHub (`digest`) and GitLab (`file_sha256`) compute it for the same file they serve on download.

## How it works

- **Packing** (Pack / patches): after each `dataN.zip` is closed, the hash is computed by re-reading the finished file. The progress shows the "Computing SHA-256 hashes..." stage. The manifest gets `"schema": 2`.
- **Upload**: after each asset upload, the launcher asks the provider for the server-side hash and compares it with the manifest. On a mismatch, the asset is deleted on the server and uploaded again (up to 3 attempts), then the `UPLOAD_HASH_MISMATCH` error appears. The upload log has `sha256 verified` lines.
- **Download** (player): the file is checked when it finishes (size → hash by re-reading). Old releases without `sha256` are checked by size only. A file error doesn't stop the queue: the other files keep downloading, the version moves to the "Download error" state, and the file and the version get a "Retry" button (`continue_download_version` downloads only the failed files again).
- **File types**: `kind = zip` (unpack) and `kind = raw` (put as is into `<install folder>/<target>` — for the future engine `.db*`/`.xdb` archives). The patch `manifest.json` is marked `kind = manifest` and isn't downloaded as data.
- **Integrity check of an installed version**: on the "Versions" tab, an installed version has a "Verify integrity" button. Only `raw` files are checked (for zip files the manifest holds the hash of the archive, not of its contents — this limit is written in the tooltip). The reference comes from the release manifest, with the manifests of installed patches on top (stored in `<install>/.patches/<patch name>.manifest.json`). The "Repair" button downloads only the broken or missing files again.

## "Get SHA" — add hashes to an already published release

A tool for releases published before hashes existed (a manifest without `sha256`). No repacking is needed.

1. **Releases** tab → expand the release → **"Get SHA"** button.
2. Copy the JSON from the field under the button (it is also duplicated in the upload log):
   ```json
   [{"name":"data1.zip","sha256":"<hex>"},{"name":"data2.zip","sha256":"<hex>"}]
   ```
   Files without a server-side hash are shown with `"sha256": null` — GitHub sets `digest` only for assets uploaded after the field appeared in the API (2025). You will have to re-upload such files or hash them locally.
3. Open the release's `manifest.json` in the repo (or download the patch's `manifest.json` asset) and add `"sha256"` to each `files[i]`, and set `"schema": 2`. Commit or re-upload it.
4. **Re-publish the index** (the "Re-publish index" button, also on the Releases tab) so that `IndexAsset.sha256` gets filled — the download list is built from the index.

## Compatibility

- The new launcher downloads old releases: without `sha256`, only the size is checked.
- The old launcher reads the new manifest (extra fields are ignored), but it will try to unpack `raw` files as zip. Publish releases with `raw` only after a mandatory launcher update (the launcher updates itself).

Implementation plan: `plans/launcher/download-integrity-plan.md`.
