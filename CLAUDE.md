## Local setup

`node_modules` is not tracked in git and must never be committed. This repo once
carried it as a symlink to an absolute path on one machine, which overwrote that
folder on every checkout. Install into the repo instead:

```
npm install
```

If you deliberately share one install across sibling projects, make the link
yourself, outside git:

```
ln -s /path/to/shared/node_modules node_modules
```

A shared tree installed on Windows will not run under WSL or CI, because the
native bindings are built per platform.

`package-lock.json` is committed and CI installs with `npm ci`. When you change
a dependency, commit the updated lockfile with it, or CI will fail. Never
regenerate the lockfile wholesale: that silently upgrades every package the
live site is built with.

## Guardrails

Turn on the local commit check once per clone:

```
git config core.hooksPath .githooks
```

It stops a commit that includes `node_modules` or any symlink, a private desk
file (this repo is public), or a `package.json` change without its lockfile.
CI runs the same checks, so skipping the hook only moves the failure to the
pull request.

## Development

When starting the dev server, use background mode:

```
astro dev --background
```

Manage the background server with `astro dev stop`, `astro dev status`, and `astro dev logs`.

## Documentation

Full documentation: https://docs.astro.build

Consult these guides before working on related tasks:

- [Adding pages, dynamic routes, or middleware](https://docs.astro.build/en/guides/routing/)
- [Working with Astro components](https://docs.astro.build/en/basics/astro-components/)
- [Using React, Vue, Svelte, or other framework components](https://docs.astro.build/en/guides/framework-components/)
- [Adding or managing content](https://docs.astro.build/en/guides/content-collections/)
- [Adding styles or using Tailwind](https://docs.astro.build/en/guides/styling/)
- [Supporting multiple languages](https://docs.astro.build/en/guides/internationalization/)

## Creative direction

Before making material decisions for branding, storytelling, motion, music, visual design, generative imagery, or portfolio presentation, read `CREATIVE_IDENTITY.md`. Use it as a thinking reference rather than a rigid visual template.
