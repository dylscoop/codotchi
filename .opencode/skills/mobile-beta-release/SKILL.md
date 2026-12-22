---
name: mobile-beta-release
description: Cut a Codotchi mobile (Android) beta for the owner to test, and keep the beta releases tidy — once all the requested work is finished, trigger the mobile-android build (manual only; version 1.2.<patch>), which publishes a private DRAFT release, then archive the APKs of older beta releases locally and delete those releases so at most 3 remain and none is public. Use whenever the user asks for a mobile beta, a new APK, a test build for their phone, or to clean up mobile beta releases.
---

# Mobile beta release

Each beta is a **draft** GitHub release, `Codotchi mobile beta <version> (draft)`,
with one asset, `codotchi-beta-<version>.apk`. The version is **`1.2.<patch>`**
(e.g. `1.2.0`): `MOBILE_VERSION` in `.github/workflows/mobile-android.yml` is
the `1.2`, and the patch is the workflow run number (the build) minus
`MOBILE_PATCH_BASE` (40). Builds up to 39 were `1.1.<build>`. Change
`MOBILE_VERSION` only when the user asks for a new major or minor version, and
set `MOBILE_PATCH_BASE` to the next run number in the same commit so the new
version starts at `.0`. Drafts make no tag
and are visible only to repo admins, so **only the owner can see them**. Never
publish a beta draft, never make a public beta, and never edit the workflow to
publish one.

Use the **dylscoop** gh account (`gh auth switch -u dylscoop` if `gh auth status`
shows another one active). Run everything from the repo root of the current
checkout.

## When to build: once, at the end

APKs are slow to build, so keep rebuilds to a minimum:

- **Build only at the end.** Finish *all* the work the user asked for in this
  request (code, tests, docs, commits) first. Never build after each change or
  commit, and never as a way to check the code: run the mobile tests locally
  (`cd mobile && npm test`) instead.
- **One beta per request.** If the user asks for several changes and a beta,
  that's one build after the last change.
- **Never rebuild for docs-only changes** (changelog, notes, `*.md`): edit the
  draft's notes instead.
- Pushes don't build an APK (the workflow is manual only), so a push never
  costs a build.
- **If the build fails,** read the log, fix the cause and run it once more. If
  that fails too, stop and tell the user; don't keep retrying.

## 1. Build and publish the draft

1. The branch must be pushed: CI builds what's on GitHub. Commit (on a feature
   branch, never `main`, per `git-workflow`) and `git push` first.
2. Trigger the build on that branch:

   ```bash
   gh workflow run mobile-android.yml --ref <branch>
   ```

3. Find the run and wait for it. It appears within seconds; it's the newest
   run on the branch. Its `number` is the build, so the version is
   `1.2.<number - 40>`.

   ```bash
   gh run list --workflow mobile-android.yml --branch <branch> --limit 3 --json databaseId,number,event,status,headSha
   gh run watch <databaseId> --exit-status
   ```

   If it fails, read `gh run view <databaseId> --log-failed` (see "When to
   build" for retries). Don't prune anything after a failed build.

4. Check the draft exists, with its APK:

   ```bash
   gh release view mobile-beta-<version> --json name,isDraft,assets
   ```

5. **Summarise what changed since the previous beta** in the draft's notes.
   The previous beta is the newest other `Codotchi mobile beta` release; its
   commit is in its notes ("Beta <version> (build N) from <branch> (<sha>)",
   "Beta <version> from <branch> (<sha>)" before 1.2, or "Beta
   build N from ..." for builds up to 24). Read `git log <prev sha>..<new sha>`
   and the diff of `mobile/`, `packages/core/` and `vscode/media/`, then write
   a short, plain-English list of what a tester will notice (no internal
   names). If the app code is unchanged, say so.

   ```bash
   gh release edit mobile-beta-<version> --notes-file <notes.md>
   ```

   Notes layout: the first line stays `Beta <version> from <branch> (<sha>).`,
   then `## Since <previous version>` with the bullets, then the install line
   (`Android only. Install codotchi-beta-<version>.apk on your phone: see
   mobile/BETA_TESTING.md.`). Check the release is still a draft afterwards.

6. **Add the build to `mobile/CHANGELOG.md`**, the full history of every APK
   build. Put the new entry at the top, in the same layout: `## 1.2.N: <short
   title>`, then a line with the date, branch, short sha and where to get it
   (**Draft**), then the player-facing bullets (the same summary as the notes).
   If a run failed before it (see "When to build"), add a one-line entry for it
   too, so the numbers have no gaps. Keep it plain, as for players: no tuning
   values or internal names. Commit it on the feature branch
   (`docs(mobile): changelog for beta 1.2.N`) with the step 2.6 changes, and
   push. That push doesn't build anything.

## 2. Prune to at most 3, archiving the APKs

**Beta releases** are the releases whose name starts with `Codotchi mobile beta`.
Never touch any other release: the IDE version releases (`vX.Y.Z - ...`) are
not betas. Each beta's tag is unique (`mobile-beta-<version>`; older ones used
`mobile-beta-<build>` and `mobile-beta-next`), so work by tag.

1. List them, newest first. Use `gh release list`: the REST
   `/releases` endpoint doesn't return drafts for this token.

   ```bash
   gh release list --limit 100 --json name,isDraft,tagName,createdAt \
     --jq '[.[] | select(.name | startswith("Codotchi mobile beta"))] | sort_by(.createdAt) | reverse | .[] | [.tagName, .isDraft, .createdAt, .name] | @tsv'
   ```

2. **Keep** the 3 newest drafts. **Remove** every other beta release: older
   drafts, and any beta that isn't a draft (public), whatever its age.

3. For each release to remove, archive its APK first. The archive is the
   **main checkout's** `mobile/archive/apk/` (the first worktree), so it
   survives worktrees being deleted. It's gitignored (`archive/`): never
   `git add` it.

   ```bash
   ARCHIVE="$(git worktree list --porcelain | head -1 | sed 's/^worktree //')/mobile/archive/apk"
   mkdir -p "$ARCHIVE"
   T="$(mktemp -d)"
   gh release download <tag> -D "$T"
   mv "$T/<asset>" "$ARCHIVE/<asset>"
   ```

   Keep the asset's name (`codotchi-beta-<version>.apk`, or
   `codotchi-beta-<build>.apk` for builds up to 24). Check it's a real APK
   (over 1 MB, starts with `PK`: `head -c 2`) before going on. If it isn't,
   stop and tell the user; don't delete that release.

   **Keep its notes too.** Save the release's notes beside the APK as
   `codotchi-beta-<version>.md` (a title line, the archive date, then
   `gh release view <tag> --json body --jq .body`). After step 6, refresh
   `README.md` in the archive folder: a list of every archived APK, newest
   first, each with its `mobile/CHANGELOG.md` entry and a pointer to its `.md`
   file if it has one.

4. Then delete the release. Without `--cleanup-tag` no tag is touched (the
   old public release's `mobile-beta` tag stays, as the tag ruleset wants):

   ```bash
   gh release delete <tag> --yes
   ```

5. List the beta releases again and confirm: at most 3, all drafts.

6. In `mobile/CHANGELOG.md`, change each removed build's **Draft** to
   **Archived** (with its APK's file name), and commit that with the step 1.6
   entry.

## 3. Tell the user

- the new version, branch and commit, and the "since" summary;
- how to install: on the phone, signed in to github.com, open
  <https://github.com/dylscoop/codotchi/releases>, find
  **Codotchi mobile beta <version> (draft)** and tap
  `codotchi-beta-<version>.apk` (see `mobile/BETA_TESTING.md`);
- which releases were archived (with the archive path) and deleted, and which
  3 remain.
