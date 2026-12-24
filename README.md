# Tastecue

**An open-source extension for Codex that brings your references into the first draft.**

You ask for a rock with steps. You get a perfectly good rock that belongs in somebody else’s game. Now you’re digging up the same references and explaining the style all over again.

Tastecue lets you save images and writing once per project. Ask in your own words, even in a fresh chat, and Codex can look at the right examples before it starts.

**[Watch the 16-second walkthrough](docs/GUIDE.md#watch-the-walkthrough)** · **[Try five demos](docs/DEMOS.md)** · **[Use in Codex](#try-it-in-codex)** · **[Get the app](https://github.com/austindanson1/tastecue/releases/latest/download/Tastecue.html)**

## One prompt, two rocks

Two fresh Codex chats got the same request. Only the second project had a gallery.

> Draw a rock with steps carved into it for my game. Plain background.

<table>
  <tr>
    <th width="50%">Prompt alone</th>
    <th width="50%">With Tastecue</th>
  </tr>
  <tr>
    <td><img src="art/sunberry/without.png" alt="A gray boulder with a staircase carved into the front."></td>
    <td><img src="art/sunberry/with.png" alt="A coral sandstone staircase with cream stripes running through the steps."></td>
  </tr>
  <tr>
    <td colspan="2" align="center">
      <strong>The three references in Sunberry Isle’s Rocks gallery</strong><br>
      <img width="31%" src="art/sunberry/sloping-slab.webp" alt="A sloping slab of coral rock with pale bands.">
      <img width="31%" src="art/sunberry/twin-spires.webp" alt="Two striped sandstone spires.">
      <img width="31%" src="art/sunberry/sea-arch.webp" alt="A sea arch in the same red sandstone.">
    </td>
  </tr>
</table>

Codex opened all three rock references on its own and skipped the other six images in the project. The steps came from the brief. The pink sandstone and cream stripes fit the gallery. [See the original run](evals/sunberry.json).

**Which first draft would you keep?** Try the [product photos](docs/DEMOS.md#product-photos), [moving water](docs/DEMOS.md#moving-water), [writing](docs/DEMOS.md#writing) and [two meanings of “sublime”](docs/DEMOS.md#one-word-two-meanings) right on GitHub. Pick before you reveal the answers. These are recorded examples from earlier versions. New runs will vary.

## Try it in Codex

1. **[Download the Sunberry Isle project](https://github.com/austindanson1/tastecue/releases/download/v0.5.0/Tastecue-Sunberry-Isle.zip)** (2.6 MB). Unzip it and open the **Tastecue** folder containing `AGENTS.md` as a local Codex project. Keep the hidden `.agents` folder with it.
2. **Start a fresh chat.** Send this prompt. There’s no need to mention Tastecue.

   ~~~text
   Draw a rock with steps carved into it for my game. Plain background.
   ~~~

3. **Check the activity.** Look for the gallery lookup and the three image views before the first drawing. Then try `Paint a tree`. The same project has two tree references.

You’ll need Node.js 18+ on the path Codex uses and image generation for the drawing. Live runs use your Codex account and quota. [Check the matches locally without a model call](docs/GUIDE.md#check-the-sample-locally) or [connect an existing project](docs/PROJECT-KIT.md#connect-an-existing-project).

## Make it yours

1. [Download Tastecue.html](https://github.com/austindanson1/tastecue/releases/latest/download/Tastecue.html) and open the saved file in a desktop browser. You can explore, edit and judge the samples offline without signing in.
2. Choose **Create project**. Make a gallery, add images or text, and enter the phrases you use under **Use for**. A gallery called *Rocks* might also match *boulders* and *cliffs*.
3. Select **Use in Codex** to preview a prompt. Choose **Download kit**, unzip it and open the new **Tastecue** folder in Codex.

![Tastecue with three editable sample projects, a Create project tile and the word matching game.](docs/library.png)

[Photo credits](docs/PHOTOS.md) · [Gallery walkthrough](docs/GUIDE.md) · [Compare your own first drafts blind](docs/GUIDE.md#run-a-comparison-with-your-own-prompt)

## How it works with Codex

Tastecue works inside a project through two features built into Codex.

- A [project instruction](evals/first/rule.md) in `AGENTS.md` tells Codex when to look for references. An unrelated task like fixing a login endpoint can skip them.
- A [local skill](skills/tastecue/SKILL.md) in `.agents/skills/tastecue/` matches your request to galleries. It asks Codex to inspect **every checked example in each matching gallery** and decide which details matter for this brief. You can narrow or skip the review in your prompt.

The setup stays in that folder and needs no system-wide installation. The kit is a snapshot. Export a fresh copy when your references change. [How Codex finds skills](https://learn.chatgpt.com/docs/build-skills) · [How project instructions work](https://learn.chatgpt.com/docs/agent-configuration/agents-md)

**Keep your own kits private.** They contain copies of every checked reference. New snapshots include a Git ignore rule, but already tracked files can still be shared. Codex may send references to your model provider. [What leaves your library](docs/DATA.md)

## Build from source

Use Node.js 22+ and npm.

~~~sh
npm ci --ignore-scripts
npm run build
~~~

Open `build/Tastecue.html` for the app. The standalone reviews are `build/Tastecue-first-drafts.html`, `build/Tastecue-sonnets.html` and `build/Tastecue-sublime.html`. Open `build/Tastecue-evals.html` for the earlier lookup tests. On macOS 14+ with the Xcode command line tools, `npm run mac` creates a locally signed app for the build machine’s architecture. Set `TASTECUE_OUT` for another output folder. See [validation](docs/CHECKS.md), [artwork](docs/ARTWORK.md) and the generated `NOTICES.txt`.

## Contributing and security

[Contribute with a fictional project](CONTRIBUTING.md), [report a security problem privately](SECURITY.md), or read [the release notes](CHANGELOG.md). The downloadable app is the offline browser edition. Mac builds are for local use and carry an ad hoc signature.

## License

Tastecue’s code and documentation use the [MIT License](LICENSE). Third-party photos, fonts, icons and software retain their own terms. See [artwork and study sources](docs/ARTWORK.md), [photo credits](docs/PHOTOS.md) and the notices embedded in the app. Your own galleries stay yours. Tastecue is an independent project for Codex.
