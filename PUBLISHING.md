# Publishing

Releases are automated by `.github/workflows/release.yml` with [Changesets](https://github.com/changesets/changesets) and npm trusted publishing.

## Flow

1. **Describe the change.** In your branch, run `pnpm cs`, pick the bump (patch / minor / major) and write a summary. Commit the generated `.changeset/*.md` with your change.
2. **Merge to `main`.** The `check` job runs lint, format check, tests and build on every push and pull request. The `version` job opens (or updates) a **"Version Packages"** pull request that bumps `package.json` and writes `CHANGELOG.md` from the pending changesets.
3. **Merge the "Version Packages" PR.** The `version` job then pushes a `v<version>` tag.
4. **Publish a GitHub release** from that tag. The `publish` job checks the tag matches `package.json`, runs tests and build, and publishes to npm with provenance. Mark the release as a pre-release to publish under the `next` dist-tag instead of `latest`.

## One-time setup

- **npm:** on npmjs.com, open `use-storage-hook` → Settings → Trusted publisher → GitHub Actions, with repository `ok-98/use-storage-hook` and workflow `release.yml`. No npm token is needed. Don't rename the workflow file: the trusted publisher is bound to it.
- **GitHub:** Settings → Actions → General → Workflow permissions → enable **"Allow GitHub Actions to create and approve pull requests"**, so the `version` job can open the "Version Packages" PR.

## Manual fallback

```bash
pnpm cs:version   # apply pending changesets: bump version, update CHANGELOG
git commit -am "Version Packages"
pnpm release      # build and publish to npm (needs `npm login`)
```
