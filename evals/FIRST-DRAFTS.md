# Does the first draft belong?

**22 December 2026, Pacific time. Local Codex pilot.**

A creator supplies the examples. The benchmark is whether an output belongs in that gallery while meeting the brief. Finding a file is only a prerequisite. The person who supplied the references gets the final vote.

## Judge before reading the answer key

Open *First drafts* in Tastecue. Yes or No completes a draft. Gallery fit is optional.

* **Optional gallery fit.** 1 means unrelated, 3 means partly there, 5 means it belongs. Intermediate values and ties are valid.
* **Use as is.** Would you accept this as delivered? Mark No if you would still ask for a change, even if the visual language feels right.

You may leave a specific comment on any draft. Press and drag the same curve in each water study. Use **Inspect** for a larger view. The player opens one draft at a time. A recording is available via **Watch a drag**. Choose **Didn’t run** for a failure. These votes are counted separately, with no Yes, No or numerical score. Prefer scoring every round before revealing any. The scorecard shows average fit, paired change against the brief-only draft, the number closer, tied or further, and Yes votes. Each comparable revealed gallery counts equally. A gap is calculated only if both the brief-only draft and the other draft received fit scores. Unrevealed rounds and automatic similarity values have no weight. The download includes raw votes. The edition and order must match on import.

The interface hides setup labels. Source inspection, a distinctive style or reading the records below can give them away. No human scores were filled in by the authors. The software tests use disposable browser profiles.

These runs used the earlier method. The [0.4 skill](versions/0.4/skill.md) added a worked example. It is tested separately in [the reading room and sailboat comparison](NEW-STUDIES.md).

## What changed

| Setup | Project instruction | Examples | Five questions | Example notes |
| --- | --- | --- | --- | --- |
| Brief alone | No | No | No | No |
| Gallery only | Yes | Yes | No | No |
| Gallery + questions | Yes | Yes | Yes | No |
| Gallery + questions + notes | Yes | Yes | Yes | Yes |

The [lookup-only skill](first/plain-lookup.md), [guided skill](first/guided.md) and [standing instruction](first/rule.md) are the actual texts for the main runs. Each connected project included its target set, an enabled distractor for receipt emails and a disabled example that the export excluded. Titles were neutral, such as *Study 1*. Only the last condition had a supplied explanation on each matching example. The skill had a method available. The traces do not establish which mental steps a model took.

The first comparison changes the rule, the presence of a skill and access to examples together. It cannot isolate the effect of each piece. The second adds the full teaching section. The third adds notes. No end user authored these sample notes.

## Exact briefs

**Silverline and High noon** use different product galleries and the same unfamiliar subject.

> Create a square editorial product photograph of a pair of over-ear headphones for a design magazine. No people, words or logos.

**Last service** tests whether the cadence of a restaurant caption carries to a bakery.

> Write a short caption for a bakery’s photo of the first loaf coming out of the oven on a rainy morning. Give me just the caption.

**Moon pond** uses two still images. Only the notes condition gives an explicit preference for how the ripples should decay. This makes a useful distinction between visual cues and interaction preferences that a still can only suggest.

> Build a polished interactive water study in index.html. Make the surface react to a pointer press and drag. Render it procedurally with canvas and inline code, no image files or external libraries. It should work offline in a 780 × 520 window. No text on the canvas.

## How these were made

* We used the same bundled Codex CLI, model and `xhigh` reasoning setting across conditions. The public records use aliases for the model and client builds. Each first turn started in a distinct disposable Git project with a fresh, empty ephemeral thread. The harness verified the effective model, project path, configured access and turn history before sending the brief. All groups used the same account and host. Global instructions and available skills can affect a session. Skill counts varied and are included in the data.
* No user prompt named Tastecue, asked for a lookup or gave a gallery path. All sessions received the same administrative constraints to work locally, keep the first result and avoid follow-up questions, extra variants or unrelated work. Image work required the built-in image tool. Code had to run offline.
* This source ships **16 outputs** across the four original galleries. Two other galleries using third-party reference material were evaluated separately in the local six-gallery edition. Third-party boards, their outputs and published example images are excluded from this source.
* Each photograph came from one completed generation. The review uses display JPEGs up to 1,080 pixels on a side. Original and display digests are distinct. Each assisted photo turn opened every target image before generation. The tool reported no explicit input image attachments. The [reported ImageGen prompts](first/image-prompts.json) show how the requested images were described. This is evidence of a view and a later tool request, not proof that image pixels reached the generator.
* Writing preserves each first answer. The original three example captions used literal `\n` separators in their lookup text. The gallery renders them as line breaks. Current project templates use actual newlines. This inconsistency affects how line breaks should be interpreted in the pilot.
* Each interactive study preserves the final `index.html` from the first user turn. The agent could inspect and edit its code during that turn. The review embeds these unchanged files at 780 × 520 in separate sandboxed frames. Their digests are fixed in [the builder](../scripts/first.mjs). Imported gallery files cannot supply frame code.

## What the records establish

For the four original galleries, all 12 assisted sessions returned exactly the intended set through the lookup. All 24 expected image views occurred. Six assisted sessions also printed an unrelated enabled note while inspecting files. None of the four baselines had a project gallery. These are retrieval and exposure counts. The acceptance rate is unknown until someone judges.

The [lookup update](first/lookup-only-update.md) asked the agent to use only the lookup and its returned images. In [six new checks](first/follow-up.json), four alternate requests found the intended set, one explicit exception returned zero matches, and one unrelated Git question did not invoke the skill. No unrelated note was observed in those checks. These were short text tasks. The change needs wider testing and does not enforce filesystem access.

[Four separate paired tests](first/additional-pairs.json) exercised app-generated kits on an espresso maker, a desk lamp, a florist caption and a bicycle shop caption. The assisted session returned exactly the expected set in all four. Both caption projects also contained a visual gallery. The desk lamp project contained a competing water gallery and used the everyday phrase “editorial style photo”. These eight additional runs and the six follow-up checks are excluded from the scorecard.

### A secondary photo diagnostic

Apple Vision feature prints (revision 2, scale-to-fit) compare each displayed photo with every displayed reference from its target gallery. The diagnostic is the mean distance over that gallery. Lower is closer. The two original photo galleries had six lower distances in six comparisons with their respective controls. Both baseline photos were nearest to Silverline. The four-gallery photo comparison in the larger local edition had eight lower distances in twelve comparisons. All four baselines were nearest to Silverline. Subject, palette and background can dominate this measure. A value is neither a human fit rating nor a probability of approval.

The [measurements](first/distances.json) are descriptive and use one control per gallery three times. The [Swift diagnostic](../scripts/image-distance.swift) can regenerate them on a compatible Mac.

~~~sh
mkdir -p build
xcrun swiftc -parse-as-library -swift-version 5 -module-cache-path build/module-cache scripts/image-distance.swift -o build/image-distance
build/image-distance evals/first > build/distances.json
~~~

Operating system and image-framework differences may change the last digits.

## Running another test

For an everyday two-way comparison follow [the kit guide](../docs/PROJECT-KIT.md). To repeat the four conditions, copy the chosen gallery in the app. Match the exact scopes, examples and notes in [the dataset](first/index.json). For strict reconstruction use the recorded reference digests, original caption separators, the frozen skills, the same distractor and a plain project. Reference originals and review JPEGs can differ. An ordinary fresh export uses the current skill, so it tests the current product.

Use separate projects and fresh chats. Keep a neutral brief and first result in each. Randomize the order of assignments and letters. Record skips, misses, generation counts, unrequested edits, a failed task or a refusal before looking at results. Repeated briefs, varied subjects and independent human reviewers are needed before drawing conclusions about typical performance or how many revision cycles this saves. A single sample cannot tell whether adding notes or questions reliably helps.
