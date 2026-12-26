# Data exchange contracts

Use only files you trust. No external AI provider is called. A ChatGPT subscription does not supply an API key.

## Plans

Use Train → My plans → Import plan. Paste raw JSON without code fences or choose a JSON file. See [schema](../plan.schema.json) and [synthetic sample](../tests/fictional-plan.json). Runtime checks additionally require unique weekdays, nonblank names, a real end date or null, minimum ≤ maximum, at most 100 reps, and known local IDs. Plan ID identifies the source. Each import generates a new independent program and version, even on a name collision. There is no automatic activation. Unclassified or restricted movements require resolution before activation. Unknown IDs must be replaced with valid local exercise IDs before retrying. No file can supply a new clearance.

- Monday is 0, Sunday is 6. Sessions are Strength or Recovery. The plan repeats every 1–8 weeks. Up to seven sessions, one per weekday. Up to 30 prescriptions each.
- IDs using seconds are walk, bike and plank. Metre IDs are distance and carry. Repetition IDs are chair, bridge, calf, taps, lunge, hinge, march, squat, press (leg press), curl (leg curl), extend, push, pull, ohp, row, back and dip. Custom exercise IDs require the same local library. Exported plans do not carry custom exercise definitions. Treat plan titles, session text and notes as shareable only after review.
- Use sets 1–10, nonnegative external kg up to 500, rest 0–900 seconds, RIR 0–10, warm true or false and one of Double, Reps, Resistance, Sets, Duration or Manual. These are validation bounds, not personal safety limits.
- Text must contain no angle brackets. Plan/profile/adjustment input is capped at one million characters. No HTML, scripts, extra properties, clearance overrides or arbitrary JSON patches.

## Imported suggestions

Coach → Import adjustments accepts the following restricted subset. An active plan and symptom-free status are required.

```json
{
  "schemaVersion": 1,
  "period": {"start":"2030-03-04","end":"2030-03-10"},
  "recommendations": [
    {"type":"reduceSets","exerciseId":"chair","proposedChange":"-1","rationale":"Review a shorter session.","safetyNotes":"Only if comfortable and permitted."}
  ],
  "warnings":[]
}
```

Only a one-set reduction of the first matching non-warm-up prescription with at least two sets is allowed. Restricted and custom movements are excluded. Review each proposed difference. Reimport remaining items after a decision to validate against the current plan. Use a full draft for more complex changes. Imported text is untrusted advice. The app cannot determine its medical validity.

## Private profile

Coach → Profile → Export private profile produces a JSON object containing exactly the keys from basics, lifestyle and safety in profile.js. It includes health information and omits clearances, goals history, photos and logs. The budget in this file is in pesos. Reuse it privately from the first setup step, then confirm all fields and targets. A full JSON backup has a separate format and replacement flow.
