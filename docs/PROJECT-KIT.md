# Your Tastecue project

This folder includes a local Codex skill and a project instruction. The gallery is a snapshot of the checked items you exported. The lookup needs Node.js 18 or newer on the agent’s path. Keep the hidden `.agents` folder with the project.

Keep this folder private. It contains copies of checked examples. New snapshots include a `.gitignore` inside `.agents/skills/tastecue` that covers that directory only. This kit also ignores its test plan and brief in Git. These rules cannot protect files that Git already tracks, forced adds, other sync tools or people with access to the folder. Check `git status` and `git ls-files -- .agents/skills/tastecue` before sharing. Inspect the change to `AGENTS.md` separately.

## Try the gallery

Open the unzipped *Tastecue* folder as a local project in Codex. Start a fresh chat and give a normal brief. Look for a lookup and any relevant image views in the activity. You can also check the literal match yourself.

~~~sh
echo 'Make an editorial product photo' | node .agents/skills/tastecue/scripts/lookup.cjs
~~~

Match phrases and exceptions belong to the gallery. Every checked reference in a matching gallery is returned. By default, the skill asks Codex to read all matching text and open all matching images before it drafts. It considers the overall feel of each collection, then adapts the aspects that fit the current brief. The order is a reading order. A lookup alone does not prove an image was opened.

Uncheck items to leave them out of a kit. For a particular request you can also ask Codex to focus on named examples, to look only at the first two, or to skip the gallery. Specify what to leave out before it begins. A request to limit the review does not remove files from a kit.

For long sets, the skill calls the same lookup with `--from 1` and follows `next` until it is null. Each page includes whole entries and the total across all pages. Omit `--from` to print everything. Only use `--limit N` for a user-requested limit. Larger galleries can take more time and context. If part is unavailable, Codex should say what it could inspect.

If you added selections from **My words**, the kit contains each selected word with its photo, credit and source link. Matching word photos supplement all matching project references. An explicit matching gallery exception also suppresses the general word fallback. The lookup uses words and short phrases, with a simple check for negation. Inspect ambiguous cases in the project preview. Changing a selection in the app does not change an existing kit or folder.

## Connect an existing project

With the Mac app, use **Use in Codex → Choose folder…**. Confirm the folder, reference count and exact project rule. Select the same folder again to refresh it.

Or keep this kit outside the project and run a preview from the unzipped folder.

~~~sh
node connect.cjs "/path/to/project"
~~~

Review the target and rule. To make this change, use the following command.

~~~sh
node connect.cjs "/path/to/project" --apply
~~~

The installer adds `.agents/skills/tastecue` and appends the marked rule to `AGENTS.md` once. It checks for a different skill or modified files first. Keep your project’s other instructions. Re-export from the same project to update a snapshot. If the destination uses `AGENTS.override.md`, review the instruction chain with that project’s owner.

A comparison kit with **Pack only the matches** contains a smaller selection. Connecting it can replace a larger snapshot of this same project. Use a full project export to keep the full selection.

## Privacy and removal

Checked images, notes, examples, links and task phrases can reach the model provider. People with access to this directory can see them. Keep them out of shared version control unless you intend to share them. Use material you have permission to use.

On Mac choose **Remove from folder…** in the same Tastecue project. For a manual removal, remove only your verified `.agents/skills/tastecue` snapshot and the corresponding marked block in `AGENTS.md`. Preserve edits and any instructions you added separately. Start a new chat. Earlier copies, chat history and exports keep their own data.

## Run a blind test

This is optional. Use a trusted task, Node.js 22+, Git and a signed-in Codex CLI with app-server support. Photo tests need a client and model with image generation. No key belongs in the kit. Leave global client settings alone. A clean baseline needs a workspace where the CLI does not load a separate Tastecue skill.

If you used **Compare drafts**, preview the included prompt and settings locally from the unzipped *Tastecue* folder.

~~~sh
node Tests/compare.cjs
~~~

A local preview uses the literal brief and reads no account. It prints the target count and new output location. The references used for scoring are all checked examples matching the literal brief. A Codex session can make its own lookup. To run this test once, use the following command.

~~~sh
node Tests/compare.cjs --run
~~~

For a regular project kit without a saved test, put your prompt in a plain UTF-8 file and preview it explicitly.

~~~sh
node Tests/compare.cjs --brief ./brief.txt --format photo --out "/path/to/a/new/folder"
~~~

Use `--format copy` for writing. Add `--run` to the command only when ready. Choose a new output directory outside existing repositories and outside the kit.

The run sends the same brief twice and can send any included reference. It uses your existing Codex account and quota. The two temporary projects share the client’s configured tools and access. They do not contain untrusted work safely. Interactive approvals are unavailable. If a session fails, the command stops without an automatic retry. Check the output folder before starting another paid or quota-consuming attempt.

If either session stops early, look for `Incomplete.json` and `first-outputs`. The incomplete record identifies the interrupted setup and links any completed draft to its setup by file digest. It omits prompts, file paths and answer text. Keep partial runs private and separate from the scores. If you repeat an incomplete test, use a fresh pair and disclose the failure alongside the results.

Open `Review.html` in the new results folder. It includes the brief, matched gallery and both first drafts. Choose Yes or No on each. Give a 1–5 gallery fit score if helpful, then reveal. The labels are hidden in the interface. Anyone inspecting the source can read them. `Run.json` records the client, settings and result digests. Keep this folder private.
