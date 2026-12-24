# What leaves the library

| Action | What it does |
| --- | --- |
| Drop or paste | Saves locally. Images become previews up to 2,048 pixels. A folder drop reads supported top-level images, up to 48 per batch. Text and code stay text. |
| Personal Library | Can also save a link or a still from a video. No pasted URL is fetched. A project can use an independent copy. |
| Preview a task | Shows all checked references that match the local phrases and exceptions. No account or model request. |
| Open a sample | Adds an editable local project. Its references are checked for that project only. |
| Word matching game | Stores a word, the chosen photo, both photo IDs and project permissions locally. Passing saves only progress. New or changed choices start private. |
| Include words in a project | Makes the checked associations, previews, credits and source URLs available for that project’s next kit, test or folder refresh. No connection is updated in the background. |
| Back up my library | Contains personal references, project galleries, My words associations, notes, links and previews, including unchecked items. The JSON is unencrypted. Restored items start with sharing and project inclusion turned off. |
| Use in Codex | Copies the checked items of one project, including their notes, links, examples, task phrases and exclusions. Numbers distinguish galleries within a kit without sharing gallery names. A project kit adds a standing instruction, skill, local utilities and review template. |
| Connect a folder | Installs that project’s snapshot at `.agents/skills/tastecue` and appends the marked rule once to `AGENTS.md`. You review the destination first. Use the same project to refresh it. |
| Combine reviews | Reads completed reports on this device. The new HTML includes each matched reference and both first drafts. Scores stay separate from the original reports. |
| Compare drafts | The downloaded test includes the brief, the plan and either all checked items from this project or the selected matches only. An explicit run starts two Codex sessions and uses the existing client account. |
| Download scores | Saves review order, votes, comments and revealed results separately. Score files contain no images. A complete `Review.html` contains the prompt, outputs, labels and target material. |
| Personal agent connection | Separately opts the enabled personal set into a Mac user-level skill. Project galleries remain separate. Existing legacy connections can be disconnected. |
| Copy | Puts the selected text on the system clipboard. |

From 0.5 onward, each matching gallery is reviewed in full by default, including word associations you have enabled that match the brief. A longer review can send more images and text to the model provider. To exclude material, uncheck it before exporting or refreshing. A natural-language request to limit the review does not remove material from a folder.

New project snapshots and portable skills carry their own `.gitignore` to keep newly added skill files, including the reference library, out of normal Git staging. The enclosing project’s ignore file is untouched. Changes to `AGENTS.md` remain visible. Check for previously tracked files with `git ls-files -- .agents/skills/tastecue` before sharing. Ignore rules do not cover forced adds, copies, backup tools or other ways to share a folder.

Files can be read by people and programs with access to their folder. Codex can send material to the model provider. A matching rule guides behavior and cannot restrict an agent’s filesystem access. Only include material you want to make available, and check version control before sharing files. Removing a snapshot does not revoke previous copies, chats or exported reports.

## Local storage

The web page bundles its font, icons, images and scripts. Its content security policy blocks external connections. It uses IndexedDB for the library and local storage for scores and whether you’ve dismissed the welcome screen. Browser file-origin storage can vary, be cleared, or be unavailable. Download backups and scores before moving a file, changing browsers or clearing storage.

The Mac app uses a nonpersistent web view and saves locally under `~/Library/Application Support/Tastecue`. `Current/library.json` stores library data. `Current/Agent` exists for a connected personal skill and holds a filtered projection of enabled personal items. `FirstDrafts-v1.json`, `Sonnets-v1.json` and `Sailboats-v1.json` hold separate reviews. No review can add to My words. The Mac bridge checks the main frame and accepts only known operations. The project destination comes from a native picker. A stale library or score revision cannot silently replace a newer one. The preview library limit is 48 MB.

Choosing **Watch a drag** replaces one live frame with its local animated WebP. No screen recording or camera input is collected from the reviewer. The app never executes imported gallery code. Four fixed, digest-checked interactive studies run in opaque browser frames with only scripts permitted. A test zip contains executable utilities. Only use a kit you created or reviewed and a task you trust. The runner creates disposable project folders and uses your configured CLI. Review its capabilities and account first. No third-party site is required to browse, edit, judge or export.
