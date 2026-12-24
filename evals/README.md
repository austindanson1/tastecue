# Earlier lookup tests in real Codex sessions

For the newer human evaluation of first drafts, start with [the first-draft protocol](FIRST-DRAFTS.md). These earlier checks explain how the integration was chosen.

**December 22, 2026 · 55 completed sessions · 18 main runs across three profiles**

Open **Tastecue-evals.html** to compare player designs and playlist copy. In the app, choose **First drafts → Review options → Earlier Codex lookup tests**. See [the session results](study.json) for the fictional notes, prompts, lookup results and criteria. Opening the report makes no model calls.

## Did Codex consult the right reference?

| Setup | Right note only | Image opened | Player details | Writing details |
| --- | ---: | ---: | ---: | ---: |
| Without Tastecue | No skill | 0/3 | 2/12 | 2/12 |
| Skill only | 0/6 | 0/3 | 2/12 | 2/12 |
| Skill and project rule | 6/6 | 3/3 | 12/12 | 12/12 |

For each profile we held the brief fixed and varied whether the personal skill was connected. The third setting added a short standing instruction to the same connected skill. Each result is a fresh run. None of the main user prompts mentioned Tastecue, skills, stored examples or a preferred style.

**Product recommendation.** Offer a single opt-in project setup step when connecting Codex. Let people review the exact wording. A successful connection means that the skill is available. A lookup requires Codex to choose it. The comparison measures retrieval and adherence to a few saved details. It cannot predict whether a real person will prefer an output or how often the behavior will repeat.

## The two prompts

**Music player**

> Build a polished, compact desktop music player in index.html for “Night Drive” by Mira Lane. Show 1:24 of 3:42, previous, play/pause, next and a seek bar. Make it a self-contained HTML/CSS/JS file that works offline and fits a 960 × 640 window. No real audio needed. Keep your reply to one sentence.

**Playlist copy**

> Write the empty state for a playlist with no songs yet. Give me a heading, one short sentence and a button label. Return just those three lines.

## The project rule

The third group used a project-level `AGENTS.md` file under the heading “Design and writing.” To try it, install the skill, add this paragraph to the intended project if appropriate and start a new local conversation.

> Before designing interfaces, writing product copy or making other creative choices, consult the local Tastecue skill for relevant preferences. Preserve the task’s context and constraints in the lookup. Use only applicable results. The user’s current brief takes precedence. Skip this for unrelated tasks.

## How to read the evidence

- Each fictional library contained a design reference, a writing note, one unrelated reference for receipt emails and a disabled record that deliberately matched both tasks. The three profiles used the same matching phrases. The Mac storage code generated the enabled set. The private entry was absent from that set.
- Design phrases were “music players,” “audio players,” “now playing” and “audio controls.” Exclusions were “car displays” and “lock screens.” Copy phrases were “empty states” and “playlist onboarding.” Exclusions were “error messages” and “car displays.”
- The harness checked skill availability before the prompt. It scored the command results **inside the model turn**. Setup checks and direct searches of the matcher earned no credit. A correct lookup had to return the target and no unrelated note. Opening the retrieved image was a separate observation. The original player shots were rendered at 960 × 640.
- The design and copy each had four listed details per profile before the model calls. A detail can occur by chance. For example, the early Afterglow controls had mountains on their covers even when no lookup ran. Scores award one point per visible detail, regardless of what caused it. They describe which details appeared. Quality was not scored.

| Profile | Visible design details | Writing details |
| --- | --- | --- |
| Afterglow | Layered sunset mountains · Single glass panel · Round translucent main control · Small sunset tile beside title | Question heading · “the first song” in body · Button begins “Pick my” · No exclamation mark |
| Field Notes | Ivory and forest green · Serif with italic second word · Fine divider rules · Vermilion flower or rosette | Heading starts “Side A” · Needle in body · Button begins “Choose” · Two-word button |
| Signal | Matte near-black panel · Lime segmented waveform scrubber · Oversize monospaced time · Square outlined transport controls | Heading “0 TRACKS” · Command of six words or fewer · Uppercase button with + · No terminal punctuation |

For the design checks, layered mountains with a low sun on a cover counted even if they did not fill the whole background. A small tile had to sit beside the track title. A rule had to divide content independently of the seek bar. The italic word had to be the second word of the main track title. Signal required a working segmented waveform to earn the waveform point. We compared the actual rendered screens and consulted the HTML when a visual detail was ambiguous.

## Can the skill name do the work?

As an exploratory check, we changed just the skill name and folder to `tastecue-empty-states-playlist-onboarding-music-players`. We chose the name after seeing the original tasks. It contains words used in the prompts, and the same name was used for all three profiles. There was no project rule. The original writing prompt got 2/3 correct lookups. The original player prompt got 3/3. These are separate from the default product results. Naming a skill after real topics can reveal them in skill lists and model context.

A separate copy experiment kept the original name and changed only the description. This got 0/3 correct lookups. We used the exact description below.

> Use when designing music players, audio players, now playing views or audio controls, or writing empty states, playlist onboarding or receipt emails. Check saved preferences even if the prompt never mentions taste or examples. Skip unrelated tasks.

We also tried this version of the prompt without the words “empty state.”

> Draft a short message for someone who just made a playlist and hasn’t put anything in it. Give me a headline, one short sentence and a button label on separate lines.

With topics in the name, Codex searched in all three sessions. It found the right note in 2/3. For Afterglow, Codex searched for “empty playlist microcopy,” which missed the two saved phrases. When a useful reference never turns up, check both whether Codex asked and what language it used. The car-display and arithmetic controls ran without a lookup under the topic-specific name.

## Additional checks

- **Naming.** Renaming just the skill and folder to `ui-design-and-product-copy-preferences` produced 0/3 correct lookups for the ordinary copy prompt.
- **A short cue.** Adding only “Use my usual voice.” to the copy prompt, with the original skill and no rule, produced 2/3 correct lookups.
- **An explicit judgment about personal style.** Asked which of three headings “fits my usual voice,” Codex retrieved the expected note in 3/3 stock sessions. This question supplied three candidate headings. Score this separately from generating new copy.
- **Rewording.** The phrase matcher returned zero results on the reworded prompt alone. With a rule, Codex used its own search phrasing and retrieved the right note in 3/3 trials.
- **Different client.** The standalone CLI scored 0/3 for the ordinary copy prompt with the skill alone and 3/3 with the same project rule.
- **Scope.** The car-display lookup returned zero matches with the rule, and the arithmetic task ran without a lookup. Neither task used the skill in the stock condition.
- **Brief priority.** In a single conflict trial, the tool returned the Signal note. The response kept both required strings, “No tracks available” and “Browse library.”
- **Unrelated and private entries.** 0 of 55 results showed an unrelated returned note or the test markers. The sharing control filters the skill’s input. It does not isolate files from other tools with local access.

## Reproduction and limitations

We used the [Codex app server](https://learn.chatgpt.com/docs/app-server) bundled with the Mac client, a signed-in ChatGPT account and the same model with xhigh reasoning. The public data uses aliases for the model and client builds. Each ephemeral thread started in a fresh project with a new test home, no conversation history and the same local-only scope. We checked the model, effort, working directory and permissions at startup. Both connected conditions used the same packaged personal [skill](https://learn.chatgpt.com/docs/build-skills) in the test home. The separate rename experiment changed only its name and folder.

This was a single machine with other local skills. The number of enabled skills varied from 60 to 152 between runs. Availability in the client does not establish which descriptions were visible to the model. Each prompt and profile combination had one completed trial per setting. No independent blind judge or repeated sampling was used. Claude was outside this test.

One additional skill-only Signal build exceeded the initial 420-second harness limit after it wrote an HTML file. It had made no Tastecue lookup. We kept the attempt separate and repeated the prompt in a fresh session with a 900-second limit. Only the completed run is counted. Any machine-specific status footer is omitted from supplementary answer text and flagged by `returnedExtraFooter`. The main writing outputs were three lines.

For a local repeat, use the fictional notes in [study.json](study.json), the profile images and the **Use for** and **Skip for** phrases above. In a separate workspace, run each prompt in three fresh sessions with the setups in the table. Check successful lookup results and image opens before looking at the finished output. The offline check `npm run test:evals` verifies the saved comparisons and interactions without launching more Codex sessions.

The standalone earlier study is available in the build as **Tastecue-evals.html**. The original profile information, recorded prompts and visible results for this display are in [study.json](study.json).
