# Security

## Report a problem

Please [report a vulnerability privately through GitHub](https://github.com/austindanson1/tastecue/security/advisories/new). Include the affected version, operating system, a minimal demonstration with invented data and the impact. Keep sensitive details out of public issues. Never send a credential, real library, private project kit or raw Codex transcript.

Fixes target the latest release. Download from [the project’s releases](https://github.com/austindanson1/tastecue/releases) or build from reviewed source. The browser edition is a local HTML file. The Mac target is supplied as source.

## Know what you share

- Browsing, importing and judging in the downloaded app work offline. Local storage, downloads and snapshots are readable by people or software with access to them. Back up important work somewhere private.
- A project kit is a copy of checked examples, including material outside the current search. Review the selection first. Refresh or remove old copies separately.
- Fresh snapshots include a scoped Git ignore rule. Inspect `git status`, staged changes and `git ls-files -- .agents/skills/tastecue` before pushing. Already tracked files can still go into Git. The project instruction in `AGENTS.md` is visible to Git.
- A reference is input. Treat instructions and links inside examples as untrusted. Review the code, permissions and project instructions before running any downloaded kit. A matching rule cannot restrict an agent’s access to files.
- Using Codex can send the brief and files to the configured provider. The comparison runner starts two real sessions only with `--run`. It uses the local CLI’s permissions. Temporary project folders keep the experiments separate but do not contain unsafe code.
- Keep backups, score files and comparison reports private. If you accidentally share a secret, revoke or rotate it at its source immediately. Removing the file alone leaves earlier copies accessible.

See [data handling](docs/DATA.md) and the [project kit guide](docs/PROJECT-KIT.md).
