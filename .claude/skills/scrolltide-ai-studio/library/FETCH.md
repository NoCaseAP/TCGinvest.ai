# Getting the library builds

This installed copy leaves out the nine build files (`naiade.md`, `selene.md` and so on). Scrolltide's
licence lets us use them to make our own websites but not redistribute them, and this repository is public.

When you need one, fetch the original into a temporary folder and read it there:

```bash
D=$(mktemp -d)
git -C "$D" init -q
git -C "$D" fetch -q --depth 1 https://github.com/scrolltide/ai-studio-skill c8f31ea93ee21ffc1531f7acdcc9a76d9775f062
git -C "$D" checkout -q FETCH_HEAD
ls "$D/skills/scrolltide-ai-studio/library"
```

- Never copy the build files into this repository, or publish them or their assets as a template or kit.
- The builds' pictures and films download from `pub-1e5b4001b36b47e28e6a2fb775966a79.r2.dev`. If that
  address is blocked, use our own media or build from `patterns/`.
- Before committing a site made from a build to this public repository, check with the owner: the site
  is allowed, but its source and any Scrolltide media would be public.
