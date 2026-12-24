# Contributing to Tastecue

A good issue gives someone else a way to see the same behavior. Describe the platform, the version, the shortest steps to reproduce it, what you expected and what happened. Use made-up content. For sensitive bugs, [report privately](SECURITY.md).

## Make a change

Use a clean checkout, Node.js 22 or newer, npm and Git. No Codex login is needed for the main test suite.

~~~sh
npm ci --ignore-scripts
npm run build
npx playwright-core install chromium --only-shell
npm run check
~~~

Open `build/Tastecue.html` to try the change. The [test guide](docs/CHECKS.md) covers the Mac app, media imports and additional browsers. A change to the local skill should include a realistic request that should match, one that should miss and a check for what reaches the agent. Keep earlier experiment files unchanged when changing the current skill. Document a new experiment separately.

## Send a pull request

- Describe the user-visible change and how you checked it. For a visual change, show the result using a sample gallery.
- Check `git diff --cached` and `git status --short`. Keep personal galleries, image libraries, generated kits, reviews, chat logs, local paths and credentials out of contributions.
- Include the source and license for any new media. Only submit material you have permission to share.
- The code and documentation are [MIT licensed](LICENSE). Keep third-party attributions with their files.

Live comparisons are optional. They start real Codex sessions, can send checked references to your provider and count against your account. Never run a stranger’s kit or a live comparison as part of reviewing an untrusted pull request.
