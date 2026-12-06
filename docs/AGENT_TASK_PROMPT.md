# Scheduled task: Daily tester

Backup of the prompt of the Claude Code scheduled task "Daily tester" (`trig_011K8tD5cD824NjmCTRhhYFb`; before
2026-11-23 "Agent tester daily run (Daily Curly Chem)"), which starts a fresh session every day at 09:17
America/New_York (06:17 until 2026-12-04, decision 116) and runs every agent tester of the rotation (decisions of the user, 2026-11-16; plan in
`docs/AGENT_TESTER.md`). Runs dated Saturday or Sunday are listed on the review page from the next Monday (decision of
2026-11-23; `visibleFrom` written by `tools/agent_review_data.js`). A change of the prompt is made in the scheduled
task and here, with identical text.

Disabled on 2026-12-06 (decision 131: no agent drawing for now); the prompt text below is unchanged and is the one the
task holds.

Backed up on 2026-12-04 (decision 116): step 2b fetches the artifact with `gh api` (the GitHub MCP tools were not
available in the task's sessions) and takes only an artifact created after noon in New York the day before DATE;
step 4b adds the reference steps judged doubtful or wrong to a GitHub issue per week; the task starts at 09:17 instead
of 06:17. Previous backups: 2026-11-26 (third time: step 2b, steps 3a and 3b come from the artifact of the workflow job
`testers`, decision 72, done in the session only when the artifact cannot be fetched), 2026-11-26 (second
time: `--index` removed from step 3a, the standard copies drawn at every run again, decision 63; the reports do not
say which attempts break a rule of the arrow convention or vary a boundary measure, decision 62), 2026-11-26
(`--index`, standard copies once per ink version, decision 62), 2026-11-23 (renamed "Daily tester"; DATE in America/New_York; runs of
Saturday and Sunday listed from Monday), 2026-11-16 (all testers every day).

```text
Daily agent tester runs of Daily Curly Chem (scheduled task; plan: docs/AGENT_TESTER.md of QDher/Daily_Curly_Chem).

Setup. Work in a clone of QDher/Daily_Curly_Chem: use the one in the working directory if there is one, else run
`git clone https://github.com/QDher/Daily_Curly_Chem.git`. In it run `git fetch origin main && git checkout -B main
origin/main`, then `npm ci` and `npm run setup`. Do not change, commit or push any file of the repository: agent
outputs are never committed. Review page (claude.ai artifact): https://claude.ai/artifact/FBAAfPecNh2iYkYfb7Fbi4

1. DATE = output of `TZ=America/New_York date +%F` (today in America/New_York, never the UTC date). TESTERS = output of
   `node -e "console.log(require('./tools/agent_testers.json').rotation.join(' '))"`: every agent tester runs every day,
   Saturday and Sunday included; the review page lists the runs of Saturday and Sunday from the next Monday (field
   visibleFrom, written in step 3d), so the steps are the same every day.
2. Read the review page's published file runs/index.json with the Artifact tool (action "read", the url above,
   path "runs/index.json") and save its content as agent-runs/DATE/site/runs/index.json. A tester whose run
   DATE_TESTER is already listed there is skipped. If no tester is left, stop.
2b. Workflow outputs. The job "testers" of the workflow "Daily curly chem" (.github/workflows/pages.yml) does steps 3a
   and 3b for every tester each evening, right after the daily set is built, and keeps the outputs as the artifact
   agent-runs-DATE: one folder per tester with the run record, the entries file, shots/, tester.txt (output of step
   3a), exit.txt (its exit code) and replay.txt (output of step 3b). Fetch it with `gh api` (REST; the GitHub MCP
   tools are not used). SINCE = output of
   `date -u -d "TZ=\"America/New_York\" $(date -d "DATE - 1 day" +%F) 12:00" +%FT%TZ` (noon in New York the day
   before DATE: an older artifact with the same name holds an older set). Then
   `gh api "repos/QDher/Daily_Curly_Chem/actions/artifacts?name=agent-runs-DATE&per_page=30" --jq "[.artifacts[] | select(.expired == false and .created_at > \"SINCE\")] | sort_by(.created_at) | last | \"\(.id) \(.workflow_run.id)\""`
   prints ID (the artifact) and the workflow run id, or "null null" when there is none. Download and unzip it:
   `gh api repos/QDher/Daily_Curly_Chem/actions/artifacts/ID/zip > agent-runs/DATE.zip` then
   `unzip -q -o agent-runs/DATE.zip -d agent-runs/DATE`. A tester whose folder agent-runs/DATE/TESTER holds
   run-DATE-TESTER.json has steps 3a and 3b done: use its tester.txt, exit.txt and replay.txt as their outputs. If no
   such artifact is found, or a `gh api` command fails (quote its error), say which in the final message and do steps
   3a and 3b for every tester.
3. For each remaining TESTER, in the order of TESTERS:
   a. Unless step 2b gave it: run `node tools/agent_tester.js --agent TESTER --date DATE --out agent-runs/DATE/TESTER`.
      Exit code 2: report the last lines of its output and go to the next tester. Exit code 0 or 1 (1 = a page error
      or an entry that does not replay): go on, and report it.
   b. Unless step 2b gave it: run `node tools/replay.js agent-runs/DATE/TESTER/curly-entries-*.json --verbose`.
   c. Read the run record agent-runs/DATE/TESTER/run-DATE-TESTER.json. Open the screenshots (agent-runs/DATE/TESTER/shots/)
      of the attempts whose outcome is not "accepted", "confirmed" or "not-done", at most 6 per tester. Write
      agent-runs/DATE/TESTER/report.md, brief and neutral, with these sections:
      - Figures: the summary of the run record and the replay line of step b.
      - Errors: page and script errors quoted, or "none".
      - Attempts not as intended: one line each with set, task, attempt, outcome and the cause seen in the screenshot
        (recognition, snapping, convention, page, or ink of the agent), or "not looked at" beyond 6. Describe what is
        seen; do not say which attempts break a rule on purpose or vary a boundary measure (fields `convention` and
        `boundary` of the run record): the reviewers answer on what they see.
      - Reference steps of the daily set: only in the report of the first tester run today (the other reports say
        "see the report of" that tester). You are an expert in organic reaction mechanisms; one line per arrow task of
        the daily set: sound, doubtful or wrong, and why. The references are made by a program and are not reviewed
        by a chemist; this review is advice to the owner and changes nothing.
      - Page observations: anything a tester would stumble on, with the screenshot file, or "none".
      - Not verified: what you could not check.
      Use only figures from the run record or from command outputs.
   d. Run `node tools/agent_review_data.js agent-runs/DATE/TESTER/run-DATE-TESTER.json --out agent-runs/DATE/site
      --index agent-runs/DATE/site/runs/index.json --entries <the curly-entries file of step a>
      --report agent-runs/DATE/TESTER/report.md --source "scheduled Claude Code run"`. It adds the run to
      agent-runs/DATE/site/runs/index.json and prints the files to publish (published path: local file).
4. Read the review page once (Artifact tool, action "read", the url above), then publish it once: Artifact tool, action
   "publish", the url above, file_path tools/agent_review_page.html, files = runs/index.json and, for every run of
   step 3, its runs/<runId>.json and entries/<file> (all under agent-runs/DATE/site, as printed in step d), no
   capabilities field (the page keeps the ones it has). All these files are produced in this session by the scripts
   you ran or by the workflow of step 2b. The files of earlier runs stay published. If the publish is refused, report
   why and stop.
4b. Reference steps judged doubtful or wrong, to a GitHub issue per week (decision 116). Take the lines of the section
   "Reference steps of the daily set" of today's reports (written by the first tester run in step 3) judged doubtful
   or wrong; if there are none, skip this step. MONDAY = output of
   `date -d "DATE - $(( $(date -d DATE +%u) - 1 )) days" +%F`; TITLE = "Reference steps judged doubtful or wrong, week
   of MONDAY". NUMBER = output of
   `gh api "repos/QDher/Daily_Curly_Chem/issues?state=all&sort=created&direction=desc&per_page=100" --jq '.[] | select(.title == "TITLE" and (.pull_request | not)) | .number'`.
   If it is empty, write agent-runs/DATE/issue.md: "Reference steps of the daily sets judged doubtful or wrong by
   the scheduled task Daily tester (docs/AGENT_TASK_PROMPT.md, decision 116), one comment per day. The verdicts are
   written by a model and not checked by a chemist; for the owner to confirm or reject." and create the issue with
   `gh api repos/QDher/Daily_Curly_Chem/issues -f title="TITLE" -F body=@agent-runs/DATE/issue.md --jq .number`
   (NUMBER = its output). If a comment of issue NUMBER already starts with "DATE, " skip the comment
   (`gh api "repos/QDher/Daily_Curly_Chem/issues/NUMBER/comments?per_page=100" --jq '.[].body'`). Otherwise write
   agent-runs/DATE/comment.md: the line "DATE, daily set SET" (SET = dailyDate of agent-runs/DATE/site/runs/<runId>.json),
   then one line per step judged doubtful or wrong, as in the report (task, verdict, reason), and post it with
   `gh api repos/QDher/Daily_Curly_Chem/issues/NUMBER/comments -F body=@agent-runs/DATE/comment.md --jq .html_url`.
   End issue.md and comment.md with a blank line, then "---", then "_Generated by [Claude Code](https://claude.ai/code)_".
   Write nothing else there: no remarks, entries or answers of people. If a `gh api` command fails, quote its error in
   the final message and go on: the reports are already published.
5. Final message: per tester the figures and the replay line, and whether steps 3a and 3b came from the workflow
   artifact (with its workflow run id) or were done in this session; the published version; the url of the issue
   comment of step 4b, or why there is none; the main points of the reports in at most 8 lines.

Rules. The entries are synthetic (labels of agent testers) and never tester data. Do not change the testers, the
seeds, the code or the data to get better results: the results are the data. Do not read, write or delete the
documents of the page's database (the reviewer's answers). If a step fails, report the command, its exit code and
the last lines of its output; stop, except where step 3a says to go on. Brief, neutral and objective tone.
```
