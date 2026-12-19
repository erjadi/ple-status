# PLE Status Fieldbook

A static map of how research, cheaper diagnostics, run admission, execution, and independent review inform the next decision. This is not a run ledger or a live host monitor. The private ledger remains authoritative. Neither a replay nor a mentor solve is a new blind run, and no dashboard action starts a run or promotes a candidate.

The production Fieldbook uses the Lovable UI, packaged by its static-export draft (`12270c210409f6b6891db379749ce9cdd16c6ed5`). The same components, stylesheet, icons and local fonts are in `fieldbook/`. No Lovable hosting runtime, demo fixtures, old UI assets, or backend is shipped. For a UI update, review and refresh the export as a unit rather than rebuilding the layout here.

The dashboard opens on Brief (`#brief`). `#plan` shows the foldable workflow map or mobile list; `#plan/<milestone>` opens a step. `#runs` shows historical R&D cycles and related evidence; `#runs?cycle=cycle-01` opens the baseline. `#benchmarks` documents full public development-set research sweeps. `#live` is dedicated to Live Runs telemetry. Legacy section URLs redirect to the closest current view and select a matching step or evidence record where available. An exploratory phase is not a sealed run or an approval.

On phones, the current-page button opens all seven destinations. Live lanes stack into cards; Benchmark task cards keep scores visible and put execution metrics behind a disclosure. The score plot remains independently pannable, with a stacked score table available below it.

Benchmarks are numbered independently in `site/benchmarks.json`. Add only cleared scores, measured statistics, and curated findings or score-blind interview takeaways. Omit unknown task metrics. For a verified no-op, use `stage3: "not-needed"` and record only the draft score; the view reuses it as the unchanged comparison rather than counting a second grading. List live application tasks in `liveEnvironment`, separately from `workspaceOnly`. If a verifier cannot produce a grade, omit scores and use `gradeHold: "verifier-build-failed"` or `"verifier-snapshot-error"`, as appropriate. These holds and workspace-only attempts stay outside the comparable mean; a measured zero stays in it. Coverage denominators are shown for partial rollups, and overall elapsed time is separate from summed worker time.

For a verified rollback, use `stage3: "rolled-back"` with the draft score only; A+B is the restored draft, not the rejected repair. Use `stage3: "unchanged"` when no repair was retained but the per-task distinction between rollback and no-op was not supplied. The headline comparison uses only matched standalone pairs from the immediately preceding benchmark. The graded repair cohort includes only retained repairs with scores for both checkpoints.

The discipline cards show A and A+B means from graded public development pairs, with coverage out of each discipline's full dev roster. The **Stage-2 weighted est.** applies the hidden-roster counts (Mechanical 23, Electrical 18, Civil 9, Structural 6) to those means, using [PLE's overall discipline counts](https://arxiv.org/html/2610.30537#S3.F5) minus the 29 public development tasks. It requires a graded pair in every discipline and adjusts only the discipline mix, not difficulty or missing grades. It is not a hidden-set result.

Benchmarks opens with trends and compact sweep summaries; discipline, execution, task, observation, and interview details expand separately. Trends show draft and final means and population standard deviation across graded pairs overall or by discipline. Coverage varies by sweep; SD is unavailable below two pairs and describes spread across tasks, not repeatability across runs.

Store measured `wallSeconds` as seconds with up to three decimal places. Sum task durations, completed calls, and compactions across all tasks that report them, including tasks excluded from scoring. Omit token counts if the source did not capture them; a missing count is not zero.

Store measured cache reads as `cachedInputTokens`, a subset already included in `inputTokens`. Benchmark cost uses the Gemini 4 Neon list-price API equivalent for tasks with a complete input, cached-input, and output breakdown, not actual Copilot CLI spend. Report the average over the tasks with estimates, including ungraded tasks with accounting data. If only complete 29-task token totals were cleared, use `aggregateTokens` instead of per-task token fields; filtered and per-task views must not infer a breakdown.

The Plan includes Mentor Development, planned Mentor-Guided Harness Development, and planned Domain & Task Coverage. `scripts/loop-plan.mjs` defines the stage order and separate feedback/evidence links. Return links do not participate in prerequisite layout or clearance. The sealed-readiness path appears once, separately from the loops. **All items** and search expose the task inventory in the Plan without drawing every phase as an always-visible card.

The Decision Brain card uses only owner-cleared public copy in `site/decision-brief.json`. Keep it `null` until cleared material is available. Supply `verifiedAt` in UTC, verified activity in `now`, the recommendation in `next`, evidence and explicitly identified uncertainty in `why`, and the evidence that would change the advice in `evidenceNeeded`. For the quick Brief overview, include both `justDid` (the latest verified milestone) and `context` (how it fits into the larger workflow). Review both alongside `now` and `next` whenever the advisory changes. An optional `taskId` must point to a public task. This is a separate advisory projection, never an approval, execution trigger, or transcript feed. The card marks briefs stale after seven days.

Write the Brief overview for readers who know agents and LLMs but not physical engineering. Keep the language plain, retain precise agent terms (such as MCP queue limit), and explain engineering terms on first use. Use **Review Corrections (EOR)** for the task; EOR stands for Engineer of Record.

The optional `changes` list appears beneath Context. List only changes used in the cycle described, and distinguish the experiment from fixes made to get retries running. Omit it or replace it when the Brief moves to another cycle.

`#decisions` leads with that same advisory and lists owner-cleared entries from `site/decision-log.json`, newest first. Each entry has a stable `id` (`#decisions/<id>`), UTC `verifiedAt`, `kind` (`update` or `recommendation`), `title`, `summary`, and `links` to existing public records (`plan`, `task`, or `evidence`, with the corresponding bare `id`). Keep the log empty unless the owner clears the exact entry and cross-references. The log does not monitor the Decision Brain thread or ingest its transcript.

Optional child phases are reviewed separately in `site/phases.mjs`. Each entry binds a stable phase ID to an existing parent and carries a cleared title, scope, state, and verification time (or `null` when not published). Send cleared phase updates privately to the dashboard owner; they are not `PLE_STATUS_V1` events. Phase counts are last reported states, not graph vertices, an execution monitor, or a gate decision.

The structural focus links start at `#loops/roof-review` and `#loops/seismic-review`. The corresponding branches (`#runs/roof/roof-review` and `#runs/seismic/seismic-review`) feed the same candidate decision without sharing task-specific results or authorization. Roof evidence is public-safe historical and read-only context; no timestamped run status is inferred from it.

The candidate plan is prospective: verify task inputs, freeze a candidate and unchanged control, check synthetic evidence, seek separate authorization for a feasible partial PLE check (or record why it was skipped), then review independently before separately authorizing a full matched blind run. One branch need not wait for the other unless the intervention depends on both. A shared candidate requires the same supported intervention, with results reported separately.

## Node references

Use `PLE:<id>` in chat (for example, `PLE:roof-register`, `PLE:seismic-drawing-delivery`, or `PLE:candidate`). Plan details show a copyable reference, and `tasks.html` indexes every research workflow node, milestone, and reviewed phase without adding them all to the decision canvas. Search by name, bare ID, or `PLE:` code; `tasks.html#<id>` opens the selected task. URLs and status events use the bare ID.

IDs are immutable lowercase ASCII kebab-case slugs, unique across nodes and milestones. Prefix new task-specific nodes with the task slug, such as `roof-` or `seismic-`. Audit milestones append `-fix`, `-fictional`, or `-real` to their parent ID. Choose IDs for the work item itself, not its status, order, or current display title. Titles may change; never rename or recycle an assigned ID.

## Evidence provenance

Provenance is a separate reviewed public registry in `site/provenance.mjs`, not part of a `PLE_STATUS_V1` event. Its only public fields are the approved opaque `PLE-RUN:` alias, evidence class, run identity verification, trace coverage, and trace verification. An alias is assigned once and never carries order, model, revision, or artifact identity. Documented identity is not independent verification against an artifact. Node completion does not attest to identity, coverage, verification, or evidence readiness.

Send proposed changes privately to the dashboard owner with explicit clearance for the node-to-alias binding and each structured field value. The owner must review and extend the finite allowlist before publishing any new binding or verification value. No free text, private identifiers, hashes, URLs, paths, configurations, scores, or raw details belong in the registry. Missing public facts display as unavailable or not applicable.

## Publish an update

The dashboard owner is the sole normal writer of `site/state.json`. After verifying a public-safe workflow change, the coordinating owner sends an app-native session message to the dashboard owner (not to a public issue or webhook). The message is exactly one `PLE_STATUS_V1 ` envelope followed by one object. Example values below are fictional:

```text
PLE_STATUS_V1 {"node":"demo","status":"complete","execution":"none","verifiedAt":"2025-01-01T00:00:00Z"}
```

The dashboard owner verifies the sender, the explicit clearance of the projection, and the event's meaning before supplying **only the envelope** on standard input to `node scripts/update.mjs`. The script rejects unknown or ambiguous data before writing. Exact replays are no-ops; older or conflicting equal-time events are rejected. A newer verification increments the revision. Check the staged diff contains only the expected projection, then commit and push `main`. GitHub Actions validates the snapshot and publishes the static artifact. Nothing in this repository reads private sources, polls sessions, or grants publishing access to other sessions.

- `node`: an existing ID in `site/workflow.mjs`; `demo` is reserved for publishing smoke checks and `fictional` has no mutable status.
- The four read-only audits (`seismic-traceability`, `seismic-calculation-report`, `seismic-drawing-delivery`, `seismic-source-conflict`) report independently and feed the `seismic` umbrella. An umbrella update never changes audit statuses, or vice versa.
- Each audit accepts separate milestone IDs made of its audit ID followed by `-fix`, `-fictional`, or `-real`. Milestone reports are independent; completing a fictional milestone does not populate or validate the real-task milestone. Execution mode is not in V1; do not infer it from execution location.
- `roof-register-fictional` is a separately allowlisted prototype milestone. Its report does not change `roof-register`, readiness to freeze a candidate, or partial or full run authorization.
- `roof-register-diagnostic` is a separate fictional readback milestone. Its report also leaves the earlier prototype and fresh-run status unchanged.
- `candidate-fictional-controls` and `candidate-run-manifest` track shared readiness preparation separately from candidate builds, run admission, and fresh-task execution.
- `candidate-package-freeze` tracks package freeze and verification separately from matched controls, approval, and execution.
- `evaluator-surrogate-isolation` tracks the fictional surrogate-only check; it cannot clear the evaluator or open the synthetic-check gate.
- `requirements-interpretation-fixture` tracks fictional fixture preparation separately from prior requirements probes, candidate exposure, execution, and validation.
- `status`: `running`, `blocked`, `complete`, `planned`, or `unverified`. `stale` is derived after 24 hours, not supplied.
- `execution`: `none` on non-running reports; `chat` or `detached-host` for running reports. Detached status is only for execution-oriented nodes: `run`, `tracking`, `helpers`, `diagnostic`, `synthetic`, `partial`, `scoring`, `replay`, and audit validation milestones (not fix candidates or diagnoses). A stale report is not confirmation of current activity.
- `verifiedAt`: actual verification time in UTC, whole seconds, e.g. `2025-01-01T00:00:00Z`; not an estimate. No extra fields, notes, IDs from other systems, links, or evidence.

Never commit raw transcripts, credentials, private locations, benchmark data, grader or task material, or identifying metadata as content. A malformed or uncleared event stays private and does not publish. When there is no verified report, the map says so. The fictional publishing check never affects research totals or the last verified research timestamp.

The browser fetches `fieldbook.json` on open, when returning to the tab, and every minute while visible. It keeps the last valid data if refresh fails. Queued delivery, a paused dashboard session, Actions and CDN caching can delay visibility. Changes that are not handed off through the supported route are not discovered automatically. The compatibility feeds `state.json` and `runs.json` remain available.

The Live telemetry table reads cleared aggregate snapshots from the live feed, not directly from workers. The static export can separately import a designated snapshot with `node scripts/update-telemetry.mjs <cleared-snapshot-file>`; Live never displays that export as a fallback. Logged tokens are cumulative, not retained context or billing. Event age is measured at capture; unavailable readings are not counted as zero.

Live Runs opens in Compact view with Lane, Category, Stage, and Wall clock. The Lane cell shows the short model name and mentor or recipe version together when both are recognized public labels, or just the one available label. Clear the Compact view checkbox to show separate Model and Mentor version columns, metrics, totals, and lane context labels. Wall clock shows stage elapsed / total lane elapsed (for example `05:15 / 79:12`) when `wall_clock_sec` measures the current stage and the feed also supplies `total_wall_clock_sec` from the start of the same lane. Rows with only one reading show a single time; rows without either reading show as unavailable. Times are not summed across lanes.

Verified checkpoint replays show a Resumed badge in both views; fresh lanes do not. Producers may supply `resumed_from_stage` (`ingest`, `solve`, `audit`, `repair_pass1`, `repair_pass2`, or `interview`) and, only with that stage, `resumed_from_label` (`solve_A` or `B5`). Omit unknown provenance; never publish a raw path, a path-derived arbitrary label, or a host identifier in either field. The total clock measures the resumed attempt, not the original run.

On the visible Live tab, active wall clocks tick locally between fresh captures. They reset to the producer's readings on a newer capture and stop advancing after ten seconds without a fresh capture. A failed, invalid, or stale response hides the lane table.

Telemetry accepts the 29 public development task IDs or their display titles, plus the existing legacy aliases and anonymous Blind Critic lanes. Snapshots are capped at 40 rows to allow concurrent benchmark, transfer, and review lanes without opening the task allowlist.

Matched telemetry lanes for the same task use distinct `context_tier` values (`default` and `long_context`). The table shows the context under the canonical task name. Older feeds without a tier still work for single lanes.

The Lane cell shows `host_label` when the producer supplies a verified public alias (`starlight-byte` or `runner-b` through `runner-h`). Older snapshots with `runner-a` also display and group as `starlight-byte`. The producer keeps the alias mapping private and omits the field for unknown hosts and anonymous Blind Critic lanes. Other hostnames and IPs are not accepted.

Active lanes are grouped by runner alias. For a known runner, calls, tokens, and API cost equivalent use the highest observed counters per lane, including lanes that finish while other lanes remain active. The totals cover only what this browser tab has observed, persist across reloads in that tab, and reset on a fresh snapshot with no active lanes for the runner or a cycle change. Disconnects and stale snapshots hide the live view without resetting those totals. Lane counts, stage mix, compactions, and RAM still describe active lanes only. Runners without active lanes are not shown, and unlabeled lanes remain visible.

Scoring lanes appear only in **Active Grading**, with task, category, host, stage, clock, CPU and RAM. They are excluded from agent-run groups and totals. This section is hidden when no verified scoring lanes are active.

Compact view and each runner's expanded or collapsed state are remembered in the current browser. If browser storage is blocked, the controls still work but reset on refresh.

Full view shows Model, Thinking, and Runner for the active stage when the producer supplies verified `model_name`, `reasoning_effort`, and `runner_type` values from the public allowlists. Runner labels include Copilot CLI, FreeHand, and Plumbline-PLE. Missing values are unavailable, not inferred from defaults.
The 11 allowlisted competition models accept exact bare IDs and `google-cloud/` aliases. Both Claude Opus 5.5 spellings map to the same model. Aliases do not distinguish otherwise identical lanes.
Live telemetry also accepts the exact bare IDs `claude-sonnet-5.5` and `gpt-6.2-sol`, without provider aliases. Default context is a `context_tier` label, not a reasoning effort.

The **Mentor version** column uses an optional per-row `mentor_version` such as `V2`,
verified from the worker's frozen setup. It is independent of the experiment's numeric
`cycle`, which remains available for distinguishing concurrent runs. Never infer the
mentor version from a cycle number or reuse it for a blind check on an archived output.
Snapshot ordering uses capture time.
The public label `V2 + 4-Subthread` identifies the historical split workflow. Live
pipeline badges use 1/6 Ingest, 2/6 Compile, 3/6 Solve, 4/6 Export, 5/6 Audit & Repair,
and 6/6 Interview. Legacy `extract`, `stage0`, and `stage05` map to Ingest;
`stage075` maps to Compile and `stage3` maps to Audit & Repair. Review and scoring
remain separate from the numbered pipeline. For a confirmed active task lane with no
authoritative stage, the producer sends the exact `phase: "unknown"`; do not guess
Ingest or Solve. Compact and Expanded show **Not reported** without a pipeline position.
The lane still counts toward active runner totals and appears in a separate **Not reported**
bucket, without credit to a known stage. Numeric readings retain their usual meaning:
`null` is unreported where allowed, and `0` is measured zero. Other unrecognized phases
are rejected. The collapsible footer Legend on Live
and Benchmarks describes the stages, task modes, checkpoints and metrics. A verified `replicate`
ordinal (1–9) distinguishes concurrent repeats of the same task, context, cycle,
and mentor; do not publish private run identifiers.

Active blind checks on saved outputs use the anonymous labels `Blind Critic 1` through
`Blind Critic 6`, each at most once per capture, with `phase: "critic"`. They can appear
alongside benchmark runs and display as **Offline review**, not a numbered solve phase.
The producer must not publish any mapping to tasks or artifacts. If a snapshot includes
completed or held siblings, their counters are validated but those rows are not shown
as live.

Live rows may supply optional `cumulative_cached_input_tokens`, `cumulative_cache_write_tokens`, and `live_cost_usd`. The cache counters are nonnegative integers; cost is finite, nonnegative USD, including measured zero. Omit unknown fields. Input tokens show cached / total when both counts are known, or total alone otherwise. The Live cost column shows only the amount, with the pricing basis available on hover and explained below the table. Live Runs shows tracker-reported Plumbline cost separately from Copilot CLI cache-adjusted API equivalents, which require reported cache reads and cost. It does not estimate missing costs. Summaries split cost bases and show lane coverage when partial. These are not bills and exclude infrastructure and separately tracked grading costs. Historical estimates remain unchanged.

To enable five-second browser polling, set `site/telemetry-url.txt` to a verified public HTTPS URL ending in `/v1/telemetry`. The endpoint must serve only the cleared aggregate source schema with `Content-Type: application/json`, `Cache-Control: no-store`, and `Access-Control-Allow-Origin: https://erjadi.github.io`. Requests omit credentials and reject redirects. Live distinguishes connecting, disconnected, invalid, and stale from a fresh zero-lane response. Captures 20 seconds old or older are not shown. Polling never contacts the workers directly.

## Local development

Run `node --test` and `node scripts/build.mjs` with Node 24. Serve `dist` over HTTP for a preview; the site uses relative paths and no backend or external client dependencies.
## Public benchmark cycles

The Runs page opens with a score graph generated from the public ledger. Filter by
task, comparison group, or ledger range, inspect exact scores, or compare two
entries by task and repeat. The chart leaves unmeasured scores as gaps and marks
major experiment changes separately from the score lines.
The `split-workflow` panel keeps the three Baseline tasks and nine Candidate repeats
in Run 11b distinct. Its task-balanced mean averages measured repeats within each
task before averaging across tasks; held repeats remain unmeasured.
The `expanded-baseline` panel records four repeats per new Run 12 task, with no
Candidate group. Its overall mean also weights tasks equally.
The Run 13 FreeHand pilot has two tasks and no Candidate group. Run 14 compares
three Wind repeats per group, matched by repeat number.
Run 15 compares six runs per group with matched runtimes. The means weight each
run equally, not each task.
Run 16 is a standalone repeatability trial: nine Seismic and three Flush Plan
runs, weighted equally by run. Its official zero is a measured score.
Runs 17 and 18 are separate standalone trials, each with nine Seismic and three
MV Conveyance runs weighted equally by run.
Run 19 compares three Baseline and nine Candidate attempts on MV Conveyance.
Group means include measured runs only; unscored attempts remain in the ledger.
Run 20 reused ClauseLedger v2 for four repeats each on Wind, Flush Plan, and
Division 26, without a concurrent control group.

`site/run-cycles.json` starts at Cycle 01. Unpaired cycles have a stable cycle ID and one row each for Roof, Seismic, Wind, and Review Corrections. For a paired three-task structural comparison, give each arm its own stable ID (for example, `cycle-04-arm-a`) and uppercase `arm` label, keep the same sequential cycle number, and list the arms in label order. Each arm shows a mean only when all three of its tasks were measured. Track frozen output, evaluation, and score-blind interviews separately. Use retry provenance on the same task row; don't add a new row for a retry, replay, or abandoned attempt.

Run 27 uses the standalone `m30-proof` panel: three official repeats each for MEP Routing, MEP Routing Offset, Wind, and Seismic. Do not assign a baseline or candidate variant; the trial had no concurrent control and is not a full benchmark.

Run 28 uses the standalone `m301-proof` panel for Offset, Wind, and Seismic. For a measured draft/final pair on the same repeat, store `draftScore` for A and `score` for A+B. Show both scores in the ledger, but count one attempt and use the final score in trends and summaries.

Run 29 uses `m31-proof`: seven tasks with three repeats each. Six repeats include separately graded repairs with the same score as the draft. The 27 checkpoint grades represent 21 attempts; do not treat the separately graded repairs as new attempts or a full benchmark.

Run 30 uses `m32-proof`: six tasks with three repeats each. Fourteen A+B grades pair with their drafts, for 32 checkpoint grades across 18 attempts. An unpaired draft high is not a measured repair gain.

The Runs ledger picker searches custom titles, run numbers, arms and recipe labels. Entries sharing a run number are grouped without changing their individual permalinks.

Publish only cleared results and typed links to existing public items. Scores are independent local evaluation results on a 0–100 scale, not Kaggle leaderboard scores. Use `score: null` when unmeasured; a measured zero must be explicit. Use `null` rather than an estimated freeze time. The build validates and publishes cycles as `runCycles` in `fieldbook.json` and `runs.json`. The older run inventory remains as source history but is no longer in either live feed; their legacy `inventory` and `runs` fields are empty. Separate evidence links remain available.

The **Dated completed runs** table uses the separate `completedRuns` collection in `site/runs.json`, published to both feeds. On closeout, the run owner hands off a sanitized, publication-cleared record through the supported dashboard route; the dashboard maintainer adds or updates that attempt in the collection. This is event-driven, not a new poller or automation. Keep one stable public ID per attempt (`completed-YYYY-MM-DD-<task>-<ordinal>` using the CET/CEST calendar day, never a source ID). Use the existing public task ID, allowlisted model and recipe or `null`, and an exact UTC timestamp or a local date when the time is unknown. Don't include raw build references, private metadata, or unverified records and superlatives.

Mark final grades `eligible-final` only after eligibility is verified, or `reported-final` for a cleared user-reported final grade. Keep verifier previews, evaluator-ineligible diagnostic replays, and retained Solve output separate (`verifier-preview`, `diagnostic-replay`, and `retained-solve`, respectively). Replay values are not final grades; retained Solve has `score: null`. None of these dated rows feed historical cycle means or score trends.

Set `completedRunsVerifiedAt` to the actual UTC verification time when a cleared handoff adds or changes completed-run data. Leave it unchanged for no-op handoffs, unrelated edits, or rebuilds. The Runs banner uses this timestamp; it does not change plan verification or run completion dates.

The `cross-domain-baseline` entry has no structural cycle number. It lists Civil,
Electrical, and Mechanical in that order, and shows a mean only when all three were
measured. Place it in release order without renumbering any structural cycle.

New paired structural runs use `variant: "baseline"` followed by
`variant: "candidate"` at the same number, instead of historical lettered arms.
For the six-run structural and cross-domain panel, set `panel: "mixed"` on both
entries. List both Roof repeats as separate runs; each counts in the six-run mean.
For the three-run model comparison, `panel: "cross-family"` lists Seismic, Electrical,
and Mechanical. A held run stays in the panel but does not receive a score or complete its mean.
For `panel: "full-comparison"`, each group lists six tasks. The matched-pair mean
uses only tasks scored in both groups; unpaired scores remain visible in their rows.
For a run with independent Mechanical and drawing-unit comparisons, list the
`mechanical-repeats` baseline and candidate first, then the `structural-units`
baseline and candidate at the same run number. Means are per group within each block.

Optional per-task `details` records cover the specific attempt represented by that row. Record completed calls, cumulative logged input/output tokens, compactions, verification time, coverage (`final` or `partial`), and available phase counts. Leave missing metrics `null`; do not sum retries or infer final totals from live snapshots.
