# Install Tastecue for Codex

Install the offline app and the **Sunberry Isle** example together. Open the app for the user. The example has its own Codex skill and instructions. Leave other projects, global skills and Codex settings alone.

## Install and open

1. Download [Tastecue-offline.zip](https://github.com/austindanson1/tastecue/releases/download/v0.6.0/Tastecue-offline.zip) from the official GitHub release. Check its SHA-256 digest against the value below before extracting. Stop on a mismatch.

   ~~~text
   e7cc96429ec8d97320c709e0b5e8b86efe5573b76d6f66473350c297c6bbe208
   ~~~

2. Extract the archive, including the hidden `.agents` folder, in a fresh user-owned location outside the current repository. Keep the enclosed `Tastecue` directory together. Use the user's usual local apps directory. Reuse a matching install. Preserve existing files and use a separate folder if they differ.
3. From **Tastecue/Sunberry Isle**, run the local check below with Node.js 18 or newer. It should return **Sloping slab**, **Twin spires** and **Sea arch**. No generation, provider key or account sign-in is needed. If Node is missing, set up a supported Node.js LTS for the current user with their version manager or the [official distribution](https://nodejs.org/en/download). Keep system settings and other projects’ defaults intact. The app and recorded demo work even without Node. Report any missing live capability.
4. Open **Tastecue/Tastecue.html** in the user’s default desktop browser. Use the absolute path with `open` on macOS, `Start-Process` on Windows or `xdg-open` on Linux. In a remote workspace without a local browser, provide the verified bundle and local opening steps instead of starting a server.
5. Give the user a link to the local app and the example folder. Leave **Try the demo** and **Add my references** for them to choose. Existing libraries open directly to their saved work. Do not generate an image or connect a personal project during setup.

## Local check

~~~sh
echo 'Draw a rock with steps carved into it for my game. Plain background.' | node .agents/skills/tastecue/scripts/lookup.cjs --from 1
~~~

## After setup

- **Try the demo** shows two recorded Codex first drafts. To run the prompt yourself, open **Sunberry Isle** as a local project in Codex and start a fresh chat. Live runs use your account and quota.
- **Add my references** creates your own project. Choose **Use in Codex** when you’re ready to share checked references. Export a new kit after changes. Keep kits private. Codex can send their contents to the model provider.

[Walkthrough](docs/GUIDE.md) · [Connect an existing project](docs/PROJECT-KIT.md#connect-an-existing-project) · [Build from source](docs/GUIDE.md#build-from-source) · [Data and privacy](docs/DATA.md)
