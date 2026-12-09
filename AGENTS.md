# AGENTS.md

## Platform compatibility

`@audako/core` must support audako platform versions back to **4.12**. Do not
rely on APIs or model fields newer than 4.12 without a fallback for older
platforms. **4.23** is the last v4 release; later v4 versions are hotfixes
that never change APIs or models, so treat 4.12–4.23 as the whole v4 range.

## Publishing

There is no CI. Agents may publish to the Gitea npm registry
(`publishConfig.registry`), which `npm publish` uses by default:

1. Commit `chore(release): X.Y.Z` that bumps `package.json` and the
   lockfile (`npm version X.Y.Z --no-git-tag-version`). Minor for new
   features, patch for fixes.
2. Push `master` to GitHub.
3. `npm publish`. `prepublishOnly` runs the tests and the build.

Then bump `@audako/core` in `audako-core-components` and publish it the
same way, if its consumers need the new version.
