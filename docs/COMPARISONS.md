# Does a gallery save a revision?

Choose work you would be glad to have made. Those examples are the target. Judge whether you could use a first draft, then judge how closely it belongs alongside the examples. A draft can score well on style yet miss a detail you need.

## Make a small test

1. Take three typical requests before you see any results. If you're comparing posters, use the same sentence and change only the film title. For instance, ask for “Make a movie poster for The Social Network.” A model does not need a style hint or a reminder about the gallery.
2. Open **Compare drafts** inside the project, choose **Image** or **Writing** and paste the first request. Check what matches. Keep the whole checked project if you want to test whether Codex picks the right references.
3. Download and unpack a test for each request. Follow the [project guide](PROJECT-KIT.md) to preview each test and explicitly start each pair. Run them outside other repositories. A three-brief test uses six new Codex sessions. Each runs with your account, tools and configured permissions.
4. Keep the first response from each session. For one round, open its `Review.html`. To score multiple pairs before revealing any labels, follow the steps below.

## Combine complete results

Run `npm run build` in the source checkout once. Give the combiner a **new** HTML filename followed by two to six name and directory pairs. Each directory is a completed test's results folder containing both `Run.json` and `Review.html`. Choose labels that keep the comparison blind.

~~~sh
node scripts/combine.mjs films.html \
  "The Social Network" /path/to/results/social \
  "Whiplash" /path/to/results/whiplash \
  "Arrival" /path/to/results/arrival
~~~

The combiner needs no account or network. It checks each brief and first output against the adjacent run record and requires matching project rules, client, model and runtime settings. It rejects duplicate reports. It uses the renderer in your build folder and leaves each input untouched. It does not verify authorship or that the references were identical across projects. Keep a copy of the kits when that distinction matters.

Treat the resulting HTML as private. It embeds the examples and outputs. It starts an independent review with its own shuffled order. Labels are hidden in the interface until reveal, but a person inspecting the file could read them.

## Judge before you reveal

- Enlarge each image. Look for choices that matter to you, such as the use of empty space, a typographic rhythm or the way a viewer discovers the subject.
- Answer **Use as is?** for both drafts. Both can earn Yes or both can earn No. The optional fit scale goes from 1 for unrelated to 5 for work that belongs.
- Choose **Next brief** until every draft is rated. Use **Review scores → Reveal completed**. The reveal locks the votes. Download your scores to keep an independent copy.
- Check **Session details** after reveal. A successful lookup and a file opened before generation are separate observations. Neither is a human preference.

## Interpret the result

Each pair holds the user message fixed. The treatment adds the local rule, skill and reference gallery together. The agent can write a different image prompt after seeing the examples. A pair therefore measures the whole workflow. It cannot tell you which part mattered most.

Three distinct briefs give you three examples of the workflow, with one first draft per condition per brief. Sampling can change the result. Use new briefs or repeated pairs to check consistency. Retain unfavorable results and technical failures. Report the counts alongside the prompts, including ties. Keep your own judgment separate from checks of what the agent opened.

See the [Sunberry Isle record](../evals/sunberry.json) for a complete pair with source artwork, session evidence and the exact text sent to image generation.
