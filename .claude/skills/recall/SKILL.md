---
name: recall
description: Load where the last session left off. Reads obsidian-vault/STATUS.md (written by /docs), checks it against live git and GitHub state, and reports where we are and what to do next. Use at the start of a session, or when the user says "recall", "where were we", "what's the status", or "resume".
allowed-tools: Read Bash Glob Grep
---

Resume from the last saved status. User passed: $ARGUMENTS (optional focus).

All paths are relative to the repository root. This skill changes no file
except through one safe sync (`node scripts/local-sync.js`, step 2): it pulls
GitHub's `main` only on `main` with nothing uncommitted or untracked, as a
fast-forward, and installs only what the pull changed. It never commits,
pushes, stashes or switches branch (Asaf, 2026-11-16: "recall always will pull
the new changes").

**Standing rule for the whole session, not only this skill:** never update
`obsidian-vault/STATUS.md`, `obsidian-vault/Snapshots/` or the agent's private
memory until the user invokes `/docs`, and never edit any other file before the
user says so. No reason overrides it. The user set this on 2026-10-05, and
`/docs` carries the same rule.

**Standing rule for every version check:** "check version" or "what needs
update" means only the infra scope and the tools this repo uses: the repo's
pins (`npm run infra:report`) and the PC's work tools, each by its own winget
id (`winget list --id <id> --exact`): `Hashicorp.Terraform`, `Kubernetes.kind`,
`GrafanaLabs.k6`, `Python.Python.3.12`, `GitHub.cli`, `Git.Git`,
`OpenJS.NodeJS.LTS`, `Derailed.k9s`, `Microsoft.OpenJDK.17`,
`Google.AndroidStudio` (the last two for the phone app, since 2026-12-13).
Never a bare `winget upgrade` or `winget list` (they print
every program on the PC), and never games, launchers, other apps, Windows,
.NET runtimes, drivers or WSL. The user set this on 2026-11-19, after a bare
`winget upgrade` showed him 49 programs, games included.

**Standing rule when building something new:** every new feature (like the infra
bots or the security scan) gets its own private runbook and new terms in the
private glossary, each with a simple example and an "Explain it out loud" part.
It goes in the build plan and is done in the same piece of work, before asking
to push. On recall, mention it whenever the next step is building something new.

**The shape of a new feature's runbook:** besides its usual sections, it always
has:

- an **Explain it out loud** section near the top: **In order** (the steps as an
  arrow chain) → **Say it** (four or five plain sentences someone could say in an
  interview) → **Example** (a real case from this repo) → **If they ask** (the
  likely follow-up question, answered);
- a **Step by step** section for every set of commands: "Step 1, Step 2…", each
  with one plain line on what it does and when to wait, then that one command
  alone in its own PowerShell block, in the order to run them. Start with what
  must be running first, and end with the clean-up.

These sections are added next to what is already there, never written over it.

## 1. Read the saved status

- Read `obsidian-vault/STATUS.md`.
- If it is missing, fall back to the newest file in `obsidian-vault/Snapshots/`
  (by the `YYYY-MM-DD-HHMM` prefix, not modification time) and say so.
- Both are private and gitignored, so a fresh clone or another machine has
  neither. In that case, say there is no saved status on this machine, and work
  from `AGENT_MEMORY.md` and git alone.
- Skim the `Current State` section of `obsidian-vault/AGENT_MEMORY.md` for
  project-wide context. Do not read the whole file.
- If the agent has its own memory (Claude's auto-memory), apply it alongside
  STATUS.md: Obsidian says where the work is, agent memory says how the user
  wants it done. If they conflict on a fact, trust the newer one and say so.

## 2. Check it against reality (parallel)

The status was true when written. Confirm it still is:

- `git rev-parse --abbrev-ref HEAD` and `git status --short`
- `node scripts/local-sync.js`: fetches GitHub, pulls when that is safe,
  installs what changed, and prints one line (pulled or why not; anything it
  skipped; PC programs behind the repo's pins). Put that line in the report
  under **GITHUB**. A skipped `npm ci` names the running server to stop first.
- `git log --oneline -5 origin/main`
- `git log --oneline origin/main..HEAD` (unpushed local commits)
- `gh pr list --state all --limit 5 --json number,title,state,headRefName,mergedAt`
  (skip quietly if `gh` fails)
- **The bots** (since 2026-11-16, after PR #100 sat open for a day). Find them
  in the repository, so a new one shows up by itself: Dependabot when
  `.github/dependabot.yml` exists, and every workflow that
  `grep -lE "^name:.*Bot|bot/" .github/workflows/*.yml` lists, by its `name:`.
  For each: its last run (`gh run list --workflow <file> --limit 1`) and its
  open PRs (`gh pr list --state open --json number,title,url,createdAt,author,headRefName`).
  `npm run infra:report` says which tool updates are waiting (it changes
  nothing). They merge themselves, so a bot is **stuck** only when its PR is
  open for more than a day or its last run failed. For a stuck one, name what
  blocks it (a red gate, a failed cluster canary, files outside `terraform/`),
  and if finishing it by hand needs Docker, run `docker info`; when Docker
  Desktop is off, the report says "Start Docker Desktop" first, never later.

Look for drift: a PR the status calls open that has since merged, a branch that
no longer exists, commits on main the status does not mention, uncommitted files
it does not explain. When the status and live state disagree, trust live state
and say what changed.

## 3. Report in this format

The user's format (Asaf, 2026-12-19). Six titles, in this order, every time, in
short plain lines. Only the titles are fixed: everything under them comes from
`STATUS.md` and the live checks of step 2, never from this file.

```
LAST SESSION (<date>):
<what was done, one line each, and exactly where it stopped>

NOW:
<the plan in progress, how many parts are done, what to continue with>

NEXT:
1. <plan>   <its md file>
2. <plan>   <its md file>

LEFT:
<each skipped or postponed item, with its date or what it waits for>

BOT:
<the bot's name> (<what it updates>): <what is waiting, updated or stuck>

GITHUB:
<the sync's line; what is not committed or not pushed; what changed since the
last session>
```

Each title stands on its own line, its content starts on the line below it, and
an empty line comes before the next title.

- **LAST SESSION:** from STATUS.md. Where it stopped is the exact place (the
  screen, the file, the step), never only "in the middle".
- **NOW:** from STATUS.md, corrected by the live checks, with no file location.
  With nothing in progress, say so and what it waits for. A **Watch out** item
  or a thing needed first (Docker, an emulator) that bears on it goes here.
- **NEXT:** every plan in STATUS.md's order, each with its md file.
- **LEFT:** every item in STATUS.md. One whose date has come goes first, marked
  as due today or overdue.
- **BOT:** one line per bot, by name, also when nothing is waiting. What a bot
  leaves to a person is named too, unless LEFT already has it.
- **GITHUB:** what differs from GitHub or from the saved status. Nothing
  differs: say "up to date".

The standing rules above are followed, never printed in the report.

Then stop and let the user confirm before starting. Recall restores context; it
does not authorize the work.
