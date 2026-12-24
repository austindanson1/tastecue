# Would one draft be enough?

These comparisons ask whether someone would use a first draft for their own brief and gallery. The match log can show which examples reached the model. Only a reviewer can say whether the draft achieved the intended effect. No scores are prefilled.

All sessions used the same local Codex CLI build, model and effort recorded with the results. Each started with an empty conversation and a fresh project. The project rule and local skill were installed before the assisted runs. The user prompts requested the deliverable in ordinary language. No prompt named Tastecue, a gallery, an author or an example. Technical instructions kept the run to one attempt. There were no edits, alternate generations or follow-up prompts.

These recordings predate the whole-gallery update. The [recorded skill](versions/0.4/skill.md), [matcher](versions/0.4/match.cjs) and [lookup](versions/0.4/lookup.cjs) preserve the code from those runs. A new kit uses the [current skill](../skills/tastecue/SKILL.md).

## One word, two photographs

Open **Two ways to see sublime** in First drafts → Review options or use `Tastecue-sublime.html`. Each target has the same three options. Choose the closest draft you would use as delivered, or None. The same draft can win twice. Both votes are locked on reveal. Review choices are independent from personal word selections.

> Make a sublime editorial photograph of a single white sailboat on open water. Square format, no people, no text.

One project had no gallery. Two test profiles made different positive choices in the app for *sublime*. Each included just that choice in an otherwise empty project. The normal exported kit installed the [rule](first/rule.md), [skill](versions/0.4/skill.md), one photograph and a common note asking the agent to interpret the quality for the new subject. Photo credits and titles were visible. Neither profile supplied directions about lighting, color or composition.

Both connected sessions retrieved the single intended entry and opened the corresponding file before starting image generation. The control had no local skill. All three used text-only ImageGen instructions. All three PNGs are the unmodified first outputs. The [record](sublime/index.json) contains the reported prompts, image digests, skill and rule digests and observed lookup evidence.

A match to the selected photograph, a match to the other one, a preference for the control and no acceptable result are all possible outcomes. These three samples cannot estimate the probability of success or show what any particular user prefers. The two decisions reuse the same outputs. Do not treat them as independent trials.

## Human writing references

Open **First drafts → Reading room** or `Tastecue-sonnets.html`. The profile uses brief passages from Shakespeare’s Sonnets 73, 30 and 60. The [starter](writing/sonnets.json) links to the published works. The trial supplied the excerpts as text without bylines, source links or interpretation notes. An agent could recognize a quotation. The review shows the bylines to the human.

The same subject appears in two forms. The prose request permits up to 75 words for the back page of a city magazine. The poem asks for eight lines. The four conditions per brief are shown here in experimental order. The interface shuffles them separately.

| Setup | Available material |
| --- | --- |
| Brief alone | Empty project |
| Gallery only | Standing rule, [lookup](first/plain-lookup.md), three matching passages |
| Earlier questions | Standing rule, [previous skill](first/lookup-only-update.md), same passages |
| What is my version? | Standing rule, [new skill and worked example](versions/0.4/skill.md), same passages |

Six of the eight sessions had galleries. All six looked up exactly the three intended passages. No unrelated note appeared in the recorded command output. All eight respected the requested length. The [gallery and first replies](writing/index.json) and [session evidence](writing/evidence.json) retain the actual material and results. Sequence numbers are positions in a larger private run. Only this study’s rows are distributed.

One useful check is to locate the moment where the thought changes direction. Did the example alter the sound or structure? Did it make the piece more publishable for this specific reader? Try giving separate answers to those questions. A striking resemblance can still need revision.

## Keeping prior scores interpretable

The [original pilot](FIRST-DRAFTS.md) retains its own instructions and draft IDs, including the fictional caption round. A recording in Moon pond is a playback of a gesture on its original program. It does not test your device’s live pointer response. Use **Didn’t run** when that prevents a fair judgment. Its scorecard keeps these cases separate from negative votes. Only pairs with two numeric fit scores enter fit differences.

Study labels are hidden by the interface until reveal. Someone reading the source or the raw records can identify the setups. These are informal individual comparisons with one sample per setup. Generation randomness, available skills, recognition of familiar texts and differences in lookup instructions can all affect outcomes. No claim about general quality or saved iterations follows from retrieval counts alone.
