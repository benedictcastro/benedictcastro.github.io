# Using Personal Fitness 2027

Read the [mobile upgrade guide](REDESIGN.md) for the latest controls.

## First session

Open the installed icon, choose **Get started**, and enter your own information. This version estimates energy for adults only. Select an activity multiplier that reflects your routine. Use the free-text injury fields for history, side, diagnosis if known, treatment and restrictions. Enter explicit movement restrictions separately under Coach → Movement safety. Text cannot enforce restrictions. If uncertain, do not train until assessed.

Review the initial estimates and edit the targets. You can choose an editable home starter, an empty plan, or no plan. Use Coach → Profile for later changes. Changing your weight or activity updates the displayed estimate. Target changes take effect today and remain separate from estimates. Log measurements separately in Progress for trend analysis.

## Safety

- Shoulder-loading exercises remain locked by default. An unknown custom movement cannot be performed. Classify the variation in Train → Exercises and record specific clinical permission under Coach → Movement safety. Never use a different exercise ID to work around a restriction.
- Record the permitted movement, maximum external kg, range and conditions, recorded date and review date. Permission ends after the review date. The app checks matching ID, load and dates. You must verify range, equipment, setup and technique yourself. Use Restrict to revoke permission. A different variation requires its own assessment.
- Before each workout, answer all five questions. Any positive answer holds training. Pain during training is a stop signal. Stop and seek appropriate assessment. Seek prompt assessment for new severe pain, sudden weakness or inability to raise the arm. Seek emergency help when indicated. Clicking alone does not establish a diagnosis.
- Record symptoms in the daily check-in. After assessment, review the symptom flag in Profile → Movement safety. A positive check-in for the current day continues to block training. Keep the record accurate. A stopped workout can be finished and saved. Do not resume a painful movement. Clinician-provided rehab can be recorded as a custom movement and gets no progression suggestions.

## Plans and sessions

1. In Train → My plans create a plan, pick a template, or import a plan. Edit the name, goals, repeat interval and optional end date. Repeat 1 means weekly. Repeat 2 uses every other week starting with the activation week. Days without sessions are rest days.
2. Add a training day, location, estimated duration, type and exercises. Search by name, group or equipment. Expand a prescription to move, edit, substitute or remove it. Enter seconds or metres for timed or distance exercises. Use a separate warm-up item when needed. RIR means remaining repetitions in reserve. Each confirmed builder step saves locally. Only one unfinished editor is retained at a time.
3. Review the draft, then choose **Activate this version** from its details. Resolve any locks and verify equipment first. Review the schedule before confirming the effective date. A new switch supersedes any pending switch. Train shows the pending switch and its cancellation action. A pause takes effect like a switch to rest. Resume from plan details.
4. Today → View or change session → Edit workout offers today only, future occurrences, new version without changing the current schedule, and separate plan. For today only keep a session on today’s weekday. Other edits in that scope are discarded. An in-session substitution only changes the actual session. Moving a session requires an empty date in the same activation. You cannot move logged sessions.
5. Choose Start workout or Train → Quick workout. Confirm safety, log each set and actual kg, RIR, technique and symptoms. Edit the inline row and tap the check again to correct saved sets, or use Set details to remove them before finishing. The latest removal can be undone until finishing or changing the movement. Use additional sets, skip or substitute as appropriate. Rest resumes from its deadline. Session pause and rest controls are separate.
6. Return via Train to resume an interrupted session. Finish confirms the session even if some sets were missed. A finished workout counts toward adherence. Missing sets prevent affected progression. History shows the frozen prescription and performance. Completed records are read-only except for explicit deletion, which recalculates records and adherence.
7. Use Experiments for hypotheses, trial windows and outcomes. Compare plans uses activation windows even when trial dates differ. Review coverage, comparable movements, recovery, symptoms, schedule fit and enjoyment before changing plans. There is no winner score. Weeks and plan names never unlock exercises.

## Food, sleep and daily life

- Select a diary date. Add food, search an entry and choose a serving count or grams where known. Enter 1.5 for one and a half cups of cooked rice. The unit is tied to the selected food. Use the meal field to select or type a category. Tap the category to edit entries or copy a meal to another day. Mark reasonably complete intake days. Changes to the diary reopen the affected day.
- Foods and recipes lets you set nutrients from a label, record your prices and combine ingredients into a saved meal with a yield. Approximate entries are starting points. Missing values show a dash or Unknown. Use a recipe for variable dishes. Consumption costs use the snapshot recorded at logging time.
- Use Plan meal for future portions. Groceries aggregates those portions for a selected range. Edit each estimated price or substitute an item, then mark purchased and record the actual total. Compare cost per 10 g protein after entering prices. The actual grocery budget is separate from the diary. Avoid counting both as spending.
- Add water from Today or open Hydration to correct amounts. Adjust targets for individual needs, heat and clinician advice. Fasting is off by default. Enable the optional overnight timer only if appropriate, and stop if unwell. It never changes calorie targets.
- Log sleep by wake date in Manila. Check in for energy, soreness, fatigue, symptoms, manual steps, movement breaks and active minutes. Schedule habits under Today → Manage. Optional reminders appear only in the foreground during the chosen minute. Use iPhone Reminders for dependable notifications.
- Use Progress to add measurements, inspect a multi-range chart and compare two photo entries. Stored images are resized and re-encoded. Review weekly and monthly reports for the selected date. Saved reports preserve the text at the time of saving. A personal assessment may contain sensitive information. Read the entire preview before sharing.

## Coach, export and recovery

Local coach uses explicit rules. Select Guided for food context, Brief for training only or Manual to suppress progression proposals. Open ChatGPT review for an editable, redacted prompt. Paste manually into an external chat only after checking the content. See [import contracts](IMPORTS.md).

Use Settings for a JSON snapshot, optional photos, CSV, storage estimates, theme, restore and clear. Files are unencrypted. Verify the restore preview before relying on a backup. Restoring replaces the whole database, including photos omitted from the backup. Back up the current database first. Recheck all movement permissions after restore. Clear all requires typing ERASE. It does not delete copies already exported. If another tab changed data, reload before saving again.
