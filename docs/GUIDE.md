# Tastecue user guide

[Back to Tastecue](../README.md) · [Try the demos](DEMOS.md) · [Download the app](https://github.com/austindanson1/tastecue/releases/latest/download/Tastecue.html) · [Connect an existing project](PROJECT-KIT.md#connect-an-existing-project)

## Watch the walkthrough

In 16 seconds, see both first drafts, switch the preview from a rock to a tree and download the project for Codex. The preview runs locally. The kit still includes all nine checked references.

![Screen recording of Sunberry Isle. See both drafts opens the rock comparison. In Use in Codex, changing the prompt to Paint a tree replaces the three rocks with two trees. Download kit saves the project.](sunberry-walkthrough.webp)

[Open the recording at full size](sunberry-walkthrough.webp) · [Try this project in Codex](../README.md#try-it-in-codex)

## See the rock comparison

Open the downloaded **Tastecue.html** file in a desktop browser. Choose **Sunberry Isle → Rocks → See both drafts**. The prompt is identical on both sides. You can look through the gallery and compare the results before running anything.

![Two first drafts in the Sunberry Isle sample with the prompt and the Use in Codex button.](rocks.png)

Choose **Use in Codex** to see which references a task matches. The sample contains nine images. The prompt below matches three. The preview predicts what the lookup will return. For a live run, check which files Codex actually opened.

![Sunberry Isle’s Use in Codex screen with the three matches, the prompt and the Download kit button.](use-in-codex.png)

## Check the sample locally

[Download the Sunberry Isle kit](https://github.com/austindanson1/tastecue/releases/download/v0.5.0/Tastecue-Sunberry-Isle.zip) or export it using **Download kit**. Unzip it, inspect the files and open a terminal in the **Tastecue** folder. This optional check requires Node.js 18+. It uses the local lookup without contacting a model or changing another project.

~~~sh
echo 'Draw a rock with steps carved into it for my game. Plain background.' | node .agents/skills/tastecue/scripts/lookup.cjs --from 1
~~~

Look for **Sloping slab**, **Twin spires** and **Sea arch** in the result. Replace the prompt with `Paint a tree` for **Windward** and **Orchard**. A request like `Fix the login endpoint` should return zero matches.

For a live drawing, open the same folder in Codex, start a fresh chat and send just the original request. The [recorded pair](../evals/sunberry.json) used the earlier skill. The kit uses the version shipped in 0.5.0. Image generation and other live work use your account and quota.

<details>
<summary>Verify the sample ZIP</summary>

The sample is a direct export from the 0.5.0 app. The name on GitHub identifies the project. Its SHA-256 digest is `262dd52a606e3e6de03ef24df4cc617619b965318312972b5890c9bd5449e2c3`. You can check the downloaded ZIP with `shasum -a 256 Tastecue-Sunberry-Isle.zip` on macOS or `sha256sum Tastecue-Sunberry-Isle.zip` on Linux. A new export will have its own IDs and file timestamps. [Public sample art and hashes](../art/sunberry/project.json)

</details>

## If Codex skips the examples

- Check that you opened the folder containing `AGENTS.md` and `.agents/skills/tastecue/SKILL.md`. Some file managers hide dot folders. Copy the whole folder.
- Check that `node --version` works in the project and that the local lookup above returns the expected examples. Check **Use for**, **Skip for** and the included items in **Use in Codex**.
- Start a new chat after installing or refreshing a kit. An existing project may have its own overrides. Review the [installation instructions](PROJECT-KIT.md) before changing them.

## Start with one gallery

![Gallery with three editable samples, an empty Create project tile and a separate word matching game](library.png)

[Photograph credits and licenses](PHOTOS.md) for the word game thumbnails.

For a first test, keep the unzipped kit in its own folder. Use Node.js 22 or newer for building and comparing drafts. The lookup alone works with Node.js 18 or newer.

1. Select the empty **Create project** tile or open a sample. Give it a gallery such as *Product photos*, *Game assets*, *Editorial*, *Water*, *Writing* or *Interfaces*. A project can have several galleries.
2. Under **Use for**, list phrases that describe the work. Try `editorial photos, product photography, still life`. Add exclusions under **Skip for**. These apply to every reference in that gallery.
3. Drop in images, a folder of images, or a passage of text. Add a note only if something specific matters. **Help me put it into words** asks four short questions and lets you review your words before saving.
4. Check the items for this project. A star breaks ties between equally relevant items. **Use in Codex** previews the matching examples for a task.
5. In the native Mac app choose **Choose folder…** and review the destination and project rule. To use a portable copy, choose **Download kit**, unzip it and open its *Tastecue* folder as a project. The [kit guide](PROJECT-KIT.md) covers existing repositories, updates and removal.

A kit contains actual copies of your checked references. New snapshots include their own Git ignore rule. Review tracked files, changes to `AGENTS.md` and anything you send to an agent. Keep backups, kits and comparison reports private.

Start a fresh local Codex chat in the project. Ask for the work normally.

> Create a square editorial product photograph of a pair of over-ear headphones for a design magazine. No people, words or logos.

The project contains a [standing rule](../evals/first/rule.md) in `AGENTS.md` and the local skill at `.agents/skills/tastecue/`. The lookup needs Node.js 18 or newer on the agent’s path. It uses explicit words, short phrases and simple plural normalization. Exclusions win. The lookup returns every checked reference from each matching gallery. More specific phrases and stars only set reading order. Personal word matches add context without replacing gallery examples. The preview flags overlapping galleries. Try “editorial style photo” in High noon or “water look” in a Water gallery.

**How much gets reviewed?** By default Codex is asked to read every matching passage and note, open every matching image and consider the collection as a whole. It can work through long sets in batches. If you only want two examples, say so in the brief. Uncheck items to keep them outside the kit. Review of a large set uses more time and context. The preview predicts a literal match. Check **Session details** after a comparison to see what was actually retrieved and opened.

**A connection is a snapshot.** Kits made before 0.5 retain their earlier limit until you refresh or re-export them. To refresh it, select the same project folder again. Use **Remove from folder…** before deleting the local project. Export a new kit for another computer. Check version control before sharing a project. Anyone who can read these files can see all checked examples. See [what leaves the library](DATA.md).

## Word matching game

What does *sublime* look like to you? A sky full of northern lights or a wading bird lifting off a misty lake?

![The tutorial for pairing a design word with a photograph](word-game.png)

Choose **Word matching game** from Gallery for a short tutorial. Try all 20 design words, use the list to jump to one like *crispy*, or write your own. Tap a picture you like or swipe toward it. **I don’t like either** and **Skip** both move on without saving a photograph. You can stop at any time.

**Done for now** opens **My words**. Choose **Change photo** to revisit the original pair, keep the current choice, switch sides or remove the match. **Undo** brings back a recent choice. A replacement needs fresh project permission.

The game draws on [twelve first-place photographs](PHOTOS.md). After the first 20 questions it makes new pairings from the same set. Each pick starts private, even if you previously shared other choices. In a project, open **My words** to include individual choices or turn on the project switch to include the current set. When only some choices are selected, **Include all** adds the rest. Switching off removes every word from this project. Disable **Enable My words** in the folder to retain your choices privately and clear all project selections. Refresh or remove existing snapshots separately.

Want to see what a word can change? Open **Try the “sublime” blind test** in the folder or **First drafts → Review options → Two ways to see sublime**. Choose a sailboat for each reference, or pass on all three. The same pictures are available for both decisions. Revealing shows the generation setups and tool prompts. Review choices never become personal preferences.

## The part worth measuring

**First drafts** shows the same request under four conditions. Each round starts with the gallery and the brief. The candidates are shuffled. Choose Yes or No for whether you would use it as delivered. Optionally rate how closely it belongs on a scale from 1 to 5. A draft can be a close fit and still need work. It is fine to reject every draft.

![Four unlabeled headphone photographs judged against a poolside product gallery](first-drafts.png)

Open **Scorecard** when ready. You can reveal a single round or finish every round before seeing any labels. Revealing locks those scores. The scorecard counts galleries where a setup earned a Yes and the brief alone earned a No, the reverse, and the two kinds of tie. Pairs with a failed playback stay out of those counts. The fit table appears only if you give numeric ratings. A score download includes your votes, comments, order and revealed results. It contains no images. Restore it using **Review options** in the same edition.

The original study includes 16 first drafts across four galleries. It retains its fictional caption references and earlier skill so saved scores stay interpretable. The photo rounds use first outputs. In Moon pond, press and drag. The default view plays one live study at a time. Choose **Restart**, **Watch a drag** for a short recording, or **Didn’t run** to exclude a failed interaction from scores.

**First drafts → Reading room** compares short prose and eight-line poems against three passages by William Shakespeare. Its eight first replies and the three sailboat photographs are [separate experiments](../evals/NEW-STUDIES.md). Each study keeps its own scores. [Read the first-draft protocol](../evals/FIRST-DRAFTS.md) for prompts, comparisons, evidence and limitations. The [earlier 55-session study](../evals/README.md) explains why the project rule matters.

### Run a comparison with your own prompt

Choose **Compare drafts** in a project, pick **Image** or **Writing** and type your usual prompt. Inspect the target examples. You can include the rest of the checked project to test selection, or send only the matches. Download the test and unzip it outside other repositories.

From its *Tastecue* folder, preview locally with Node.js 22 or newer.

~~~sh
node Tests/compare.cjs
~~~

Only the following explicit command starts two sessions. Use a trusted kit, Git and a signed-in local Codex CLI with app-server support. Account usage applies. Image tests also need image generation. Your local tools and permissions still apply.

~~~sh
node Tests/compare.cjs --run
~~~

Open `Review.html` in the results folder printed by the command. It includes the matched references, the brief and both first outputs. Anyone with the file can inspect them. A clean comparison requires a baseline without another Tastecue skill. See [the kit guide](PROJECT-KIT.md).

### Review several briefs together

From a built source checkout, combine two to six completed results folders in one private, offline scorecard. The command reads the local run records and checks the prompts and first outputs. It consumes no model calls. Leave the original results in place.

~~~sh
node scripts/combine.mjs My-review.html "First brief" ./results/one "Second brief" ./results/two "Third brief" ./results/three
~~~

Use a different label for each round. Vote on each draft, choose **Next brief**, then **Review scores** and **Reveal completed**. Each pair is shuffled independently. Keep the HTML private because it embeds the reference material. [Read the method and limits](COMPARISONS.md).

## How to teach taste

**Read the skill** in the app shows the complete [SKILL.md](../skills/tastecue/SKILL.md). Start with the impression the whole collection leaves. Which relationships create it? An outlier can show what may change while that feeling survives. Decide which aspects serve the new audience and medium. The six questions start with what the example is and what it is made of. Describe the experience in order, ask why the choices work together for this audience, then ask **What is my version?** for every part. Check the result as a whole against the brief.

In the worked example, an immaculately staged chair makes a small mess startling. Local knowledge may turn the surprise into a joke. A New York launch for a dog chew could put a rat on an immaculate dog bed with the chew. Would a viewer feel included in a local joke, or worry about contamination? That question can change the idea again. Other references might depend on quiet, rhythm or clarity. Start each reading fresh.

On a Mac with a personal 0.4 skill installed, open **Connect agents**, disconnect the earlier skill, then reconnect to install the current version. Your saved references stay in place. Tastecue leaves edited copies alone.

The optional **Library** stores individual references, including links and saved video frames. Personal sharing is separate from project snapshots. Gallery imports start private. The app does no automatic captioning, indexing service calls, telemetry or background model requests.
