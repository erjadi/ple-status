# PLE Status Fieldbook

A static map of how research, cheaper diagnostics, run admission, execution, and independent review inform the next decision. This is not a run ledger or a live host monitor. The private ledger remains authoritative. Neither a replay nor a mentor solve is a new blind run, and no dashboard action starts a run or promotes a candidate.

The production Fieldbook uses the Lovable UI, packaged by its static-export draft (`78ea9d66ad4d4cd7ab1618376128747ecde3b355`). The same components, stylesheet, icons and local fonts are in `fieldbook/`. No Lovable hosting runtime, demo fixtures, old UI assets, or backend is shipped. For a UI update, review and refresh the export as a unit rather than rebuilding the layout here.

The dashboard opens on Brief (`#brief`). `#plan` shows the foldable workflow map or mobile list; `#plan/<milestone>` opens a step. `#runs` shows attempts, filterable history, and evidence. Legacy section URLs redirect to the closest current view and select a matching step or evidence record where available. `scripts/fieldbook-data.mjs` projects verified status, phase records and cleared inventory into `fieldbook.json` at build time. An exploratory phase is not a sealed run or an approval.

The Plan includes Mentor Development, planned Mentor-Guided Harness Development, and planned Domain & Task Coverage. `scripts/loop-plan.mjs` defines the stage order and separate feedback/evidence links. Return links do not participate in prerequisite layout or clearance. The sealed-readiness path appears once, separately from the loops. **All items** and search expose the task inventory in the Plan without drawing every phase as an always-visible card.

The Decision Brain card uses only owner-cleared public copy in `site/decision-brief.json`. Keep it `null` until the owner clears the exact wording and verification time. Supply `verifiedAt` in UTC, verified activity in `now`, the recommendation in `next`, evidence and explicitly identified uncertainty in `why`, and the evidence that would change the advice in `evidenceNeeded`. An optional `taskId` must point to a public task. This is a separate advisory projection, never an approval, execution trigger, or transcript feed. The card marks briefs stale after seven days.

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

## Local development

Run `node --test` and `node scripts/build.mjs` with Node 24. Serve `dist` over HTTP for a preview; the site uses relative paths and no backend or external client dependencies.
## Public run inventory

Runs & evidence reads the published projection of `site/runs.json`. It does not infer rows from workflow statuses or provenance aliases. The single writer records only explicitly cleared, verified per-run data and reviews the alias and metadata binding in `site/run-registry.mjs`. No private identifiers, evidence, URLs, task content, model configuration, or diagnostic metrics belong here.

Each row has an opaque `alias`, public `task`, `model`, `type`, public candidate `variant`, `solveStatus`, `scoreStatus`, `score`, `scoringSource`, `identity`, and `coverage`. Use an explicitly approved `Unknown` label where model or variant is not verified. Local blind-attempt scores are percentages converted from the documented normalized scores, not Kaggle leaderboard scores. An unscored attempt has `score: null`, unlike a measured zero; a score on an interrupted run does not imply completion. Diagnostic replays and fictional records do not enter the score series. Regrades update the original alias, never create an additional attempt. Inventory coverage can be incomplete even when an individual record is verified.
