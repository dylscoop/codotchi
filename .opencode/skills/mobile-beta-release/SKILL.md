---
name: mobile-beta-release
description: Cut a Codotchi mobile (Android) beta for the owner to test, and keep the beta releases tidy — trigger the mobile-android build, which publishes a private DRAFT release, then archive the APKs of older beta releases locally and delete those releases so at most 3 remain and none is public. Use whenever the user asks for a mobile beta, a new APK, a test build for their phone, or to clean up mobile beta releases.
---

# Mobile beta release

Each beta is a **draft** GitHub release, `Codotchi mobile beta <build> (draft)`,
with one asset, `codotchi-beta-<build>.apk`. Drafts make no tag and are visible
only to repo admins, so **only the owner can see them**. Never publish a beta
draft, never make a public beta, and never edit `.github/workflows/mobile-android.yml`
to publish one.

Use the **dylscoop** gh account (`gh auth switch -u dylscoop` if `gh auth status`
shows another one active). Run everything from the repo root of the current
checkout.

## 1. Build and publish the draft

1. The branch must be pushed: CI builds what's on GitHub. Commit (on a feature
   branch, never `main`, per `git-workflow`) and `git push` first.
2. Trigger the build on that branch. A plain push only keeps a workflow
   artifact; the manual run is what publishes the draft:

   ```bash
   gh workflow run mobile-android.yml --ref <branch>
   ```

3. Find the run and wait for it. It appears within seconds; it's the newest
   `workflow_dispatch` run on the branch. (`gh run list --event` doesn't
   filter reliably here, so check the `event` field instead.)

   ```bash
   gh run list --workflow mobile-android.yml --branch <branch> --limit 3 --json databaseId,number,event,status,headSha
   gh run watch <databaseId> --exit-status
   ```

   If it fails, read `gh run view <databaseId> --log-failed`, fix the cause and
   start again. Don't prune anything after a failed build.

4. Check the draft exists, with its APK (`<number>` is the run number):

   ```bash
   gh release view mobile-beta-<number> --json name,isDraft,assets
   ```

5. **Summarise what changed since the previous beta** in the draft's notes.
   The previous beta is the newest other `Codotchi mobile beta` release; its
   commit is in its notes ("Beta build N from <branch> (<sha>)"). Read
   `git log <prev sha>..<new sha>` and the diff of `mobile/`, `packages/core/`
   and `vscode/media/`, then write a short, plain-English list of what a tester
   will notice (no internal names). If the app code is unchanged, say so.

   ```bash
   gh release edit mobile-beta-<number> --notes-file <notes.md>
   ```

   Notes layout: the first line stays `Beta build <number> from <branch>
   (<sha>).`, then `## Since build <prev>` with the bullets, then the install
   line (`Android only. Install codotchi-beta-<number>.apk on your phone: see
   mobile/BETA_TESTING.md.`). Check the release is still a draft afterwards.

6. **Add the build to `mobile/CHANGELOG.md`**, the full history of every APK
   build. Put the new entry at the top, in the same layout: `## Build N:
   <short title>`, then a line with the date, branch, short sha and where to
   get it (**Draft**), then the player-facing bullets (the same summary as the
   notes). Also add entries for any builds since the last one: automatic push
   builds (artifact only), failed builds and builds from other branches, each
   in a line or two. Get them from `gh run list --workflow mobile-android.yml
   --limit 30 --json number,headSha,headBranch,event,conclusion,createdAt`.
   Keep it plain, as for players: no tuning values or internal names.
   Commit it on the feature branch (`docs(mobile): changelog for beta build N`)
   and push. That push touches `mobile/`, so CI also builds an artifact-only
   APK; that's expected, and it goes in the next changelog entry.

## 2. Prune to at most 3, archiving the APKs

**Beta releases** are the releases whose name starts with `Codotchi mobile beta`.
Never touch any other release: the IDE version releases (`vX.Y.Z - ...`) are
not betas. Each beta's tag is unique (`mobile-beta-<build>`; an older draft
used `mobile-beta-next`), so work by tag.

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
   gh release view <tag> --json body --jq .body   # "Beta build N from ..."
   mv "$T/<asset>" "$ARCHIVE/codotchi-beta-<build>.apk"
   ```

   Name the file `codotchi-beta-<build>.apk`, taking the build from the
   release body (the old fixed-name asset `codotchi-beta.apk` needs the
   rename). Check it's a real APK (over 1 MB, starts with `PK`:
   `head -c 2`) before going on. If it isn't, stop and tell the user; don't
   delete that release.

4. Then delete the release. Without `--cleanup-tag` no tag is touched (the
   old public release's `mobile-beta` tag stays, as the tag ruleset wants):

   ```bash
   gh release delete <tag> --yes
   ```

5. List the beta releases again and confirm: at most 3, all drafts.

6. In `mobile/CHANGELOG.md`, change each removed build's **Draft** to
   **Archived** (`codotchi-beta-<build>.apk`), and commit that with the step 1.6
   entry.

## 3. Tell the user

- the new build number, branch and commit, and the "since build N" summary;
- how to install: on the phone, signed in to github.com, open
  <https://github.com/dylscoop/codotchi/releases>, find
  **Codotchi mobile beta <build> (draft)** and tap `codotchi-beta-<build>.apk`
  (see `mobile/BETA_TESTING.md`);
- which releases were archived (with the archive path) and deleted, and which
  3 remain.

Pushes still build APKs on their own (kept 90 days as workflow artifacts,
`codotchi-beta-<build>`); only this skill's manual run makes a release.
