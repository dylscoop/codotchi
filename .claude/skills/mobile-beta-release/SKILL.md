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

3. Find the run (it can take a few seconds to appear) and wait for it:

   ```bash
   gh run list --workflow mobile-android.yml --branch <branch> --event workflow_dispatch --limit 1 --json databaseId,number,status
   gh run watch <databaseId> --exit-status
   ```

   If it fails, read `gh run view <databaseId> --log-failed`, fix the cause and
   start again. Don't prune anything after a failed build.

4. Check the draft exists, with its APK:

   ```bash
   gh release view mobile-beta-<number> --json name,isDraft,assets
   ```

## 2. Prune to at most 3, archiving the APKs

**Beta releases** are the releases whose name starts with `Codotchi mobile beta`
(older ones were `Codotchi mobile beta (draft)`, tag `mobile-beta-next`, and the
public `Codotchi mobile beta`, tag `mobile-beta`). Never touch any other release.
The IDE version releases (`vX.Y.Z - ...`) are not betas.

1. List them, newest first, by id (draft tags aren't unique, so always use ids):

   ```bash
   gh api "repos/dylscoop/codotchi/releases?per_page=100" --paginate \
     --jq '.[] | select(.name | startswith("Codotchi mobile beta")) | [.id, .draft, .created_at, .tag_name, .name] | @tsv' \
     | sort -t$'\t' -k3 -r
   ```

2. **Keep** the 3 newest drafts. **Remove** every other beta release: older
   drafts, and any beta that isn't a draft (public), whatever its age.

3. For each release to remove, archive its APK first. The archive is the
   **main checkout's** `mobile/archive/apk/` (the first path in
   `git worktree list`), so it survives worktrees being deleted. It's
   gitignored (`archive/`): never `git add` it.

   ```bash
   ARCHIVE="$(git worktree list | head -1 | awk '{print $1}')/mobile/archive/apk"
   mkdir -p "$ARCHIVE"
   gh api "repos/dylscoop/codotchi/releases/<id>" --jq '.assets[] | [.id, .name] | @tsv'
   gh api -H "Accept: application/octet-stream" "repos/dylscoop/codotchi/releases/assets/<asset id>" > "$ARCHIVE/<file>"
   ```

   Name the file `codotchi-beta-<build>.apk`. The build number is in the
   release body ("Beta build N from ..."); for the old fixed-name asset
   `codotchi-beta.apk`, rename it with that number. Check the download is a
   real APK (over 1 MB, starts with `PK`) before going on. If it isn't, stop
   and tell the user; don't delete that release.

4. Then delete the release by id. This doesn't delete any tag, and the
   `mobile-beta` tag of the old public release stays, as the tag ruleset wants:

   ```bash
   gh api -X DELETE "repos/dylscoop/codotchi/releases/<id>"
   ```

5. List the beta releases again and confirm: at most 3, all drafts.

## 3. Tell the user

- the new build number, branch and commit;
- how to install: on the phone, signed in to github.com, open
  <https://github.com/dylscoop/codotchi/releases>, find
  **Codotchi mobile beta <build> (draft)** and tap `codotchi-beta-<build>.apk`
  (see `mobile/BETA_TESTING.md`);
- which releases were archived (with the archive path) and deleted, and which
  3 remain.

Pushes still build APKs on their own (kept 90 days as workflow artifacts,
`codotchi-beta-<build>`); only this skill's manual run makes a release.
