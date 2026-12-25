# Install Tastecue for Codex

Install **Tastecue 0.6.1** and its **Sunberry Isle** example, then open the right edition for this computer. Choose one download. Leave other projects, global skills, and Codex settings alone.

## Choose the download

Detect the local desktop OS. On **macOS 14 or later**, install the signed **Tastecue.app** even if the browser edition is already present. On **Windows, Linux, or another desktop OS**, use the offline HTML edition. On older Macs, explain the minimum version and offer the browser edition. In a remote session, identify the user's desktop before choosing. Never claim the app opened if you can only supply the download.

Download the matching ZIP from this release to a new temporary directory. Verify its SHA-256 **before** extracting. Stop on a mismatch. Use `shasum -a 256` on Mac, `sha256sum` on Linux or `Get-FileHash -Algorithm SHA256` in PowerShell.

### macOS 14+ · Apple silicon and Intel

[Tastecue-macOS.zip](https://github.com/austindanson1/tastecue/releases/download/v0.6.1/Tastecue-macOS.zip)

~~~text
ade48e1ed52278295a2d42ca024890da660f0c104c35a0d6136df00ac84ac4fc
~~~

1. Extract with `ditto -x -k`. Inside `Tastecue-macOS` are **Tastecue.app** and **Sunberry Isle**. No build tools are needed.
2. Verify the bundle with `codesign --verify --deep --strict` and `spctl --assess --type execute --verbose=2`. Expect a notarized Developer ID from **SPRIN GAME, LLC** and bundle ID `app.tastecue.mac`. Keep macOS security checks enabled. Stop and report any verification failure.
3. Install the complete app at `~/Applications/Tastecue.app` or the user's equivalent, and the editable example at `~/Applications/Tastecue Examples/Sunberry Isle`. Preserve the hidden `.agents` folder. Keep the project outside the signed app. Reuse an identical verified install. If a copy differs, install alongside it in a new folder. Preserve existing libraries, projects and browser files.
4. Run the [example check](#check-the-example), then use `open` on the **absolute path of the installed Tastecue.app**. Verify that the running process belongs to that bundle and has a window. Leave it open. Do not open an HTML file on this path, including one inside the bundle. Report launch problems instead of silently switching editions.

### Windows, Linux and other desktops

[Tastecue-offline.zip](https://github.com/austindanson1/tastecue/releases/download/v0.6.1/Tastecue-offline.zip)

~~~text
5904380e59595515256a7427f9c2818876e32b113fa03c0210a2740e415ac798
~~~

1. Extract the whole **Tastecue** folder to a new user-owned location outside the current repository. Keep the **Sunberry Isle** folder and its hidden `.agents` directory. Reuse a matching install and preserve differing files in place.
2. Run the [example check](#check-the-example), then open the installed **Tastecue/Tastecue.html** in the default desktop browser. Use the absolute path with `Start-Process` on Windows or `xdg-open` on Linux. Verify that the page loaded. No server is required.

## Check the example

From the installed **Sunberry Isle** directory, use Node.js 18+ to run this local check. Expect **Sloping slab**, **Twin spires** and **Sea arch**.

~~~sh
echo 'Draw a rock with steps carved into it for my game. Plain background.' | node .agents/skills/tastecue/scripts/lookup.cjs --from 1
~~~

If Node is missing, set up a supported Node.js LTS for the current user with their version manager or the [official distribution](https://nodejs.org/en/download). Keep system settings and other projects’ defaults intact. Both editions and the recorded demo can open without Node. Report any unavailable live lookup.

## Finish

Give the user links to the local app and example folder. Leave **Try the demo** and **Add my references** for them to choose. Existing libraries may open to saved work. Setup does not require image generation, a provider key, or connecting a personal project.

To run the prompt yourself, open **Sunberry Isle** as a local project in Codex and start a fresh chat. Live runs use your account and quota.

[Walkthrough](docs/GUIDE.md) · [Connect an existing project](docs/PROJECT-KIT.md#connect-an-existing-project) · [Build from source](docs/GUIDE.md#build-from-source) · [Data and privacy](docs/DATA.md)
