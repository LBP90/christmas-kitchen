# Christmas Kitchen — Beta 5.0 (consolidated George + Warm Utility)

This is the complete replacement GitHub Pages package, based on the user's completed Beta 4.2 George deployment. No extra audio files, Windows build tools, separate hotfix or external TTS services are required. Both the live code and existing printable backup are included. The prior Beta 4.2 ZIP is the rollback checkpoint.

## What is new
- Warm Utility palette, responsive task-first Live screen, readable instructions with no line-clipping, compact progress/time, explicit action confirmations and recorded-action feedback.
- Priority queue, visible due-alert strip while on other screens or in task details, location labels and urgency words independent of audio. Normal portrait operation is designed to avoid scrolling to act; longer content and enlarged text can scroll rather than lose instructions. Real iPhone verification pending.
- Plan filters (outstanding, due, upcoming, blocked, recorded, all), recipe index and persistent managed audio controls.
- Physical oven shelf display with whole-oven occupancy shown accurately; ready/held records and unresolved holding checks distinguished. Final service checklist links to actual dependent tasks; it never bulk-confirms completion.
- Visual-only alert preference, in addition to chime, George, and combined audio. Manual narration remains available. Audio health, large text, high contrast, dark mode, reduced-motion preference, and explicit real/rehearsal distinction.
- All 327 original delivered MP3 assets are retained byte-for-byte, including 319 local George files and 8 original chimes. Kokoro bm_george, speed 0.95x; no runtime voice API.
- 98-task data file, engine, recipe source links, existing local progress key and timing assumptions unchanged. The original indicative plan still exceeds the 14:45 baseline target (15:07 with Eve prep; 15:34 with none). This release does not solve or revalidate the indicative cooking schedule; adjust the target in More if appropriate, then rehearse, correct and validate the programme independently.

## Deploy
1. Back up or commit your existing GitHub repository. Export real progress if applicable. Do not clear saved browser data simply to update.
2. Extract this ZIP to a temporary folder. Copy **all its contents** into your existing repository root, replacing matching files. Ensure index.html, app.js, styles.css, sw.js, voice-pack.js, audio/ and icons/ are directly inside the root.
3. Commit in GitHub Desktop (e.g. Beta 5.0 - George and Warm Utility), push to main. Keep current GitHub Pages settings. Do not upload the ZIP itself or create a nested folder.
4. After deployment, close all old tabs and Home Screen instances, reopen and refresh. Confirm B5.0 and More > Sound & diagnostics: Kokoro George (AI-generated), speed 0.95x.
5. The new service-worker cache has a distinct name. Offline is not proven by a cache message alone; wait for cache installation and verify in Airplane Mode. Do not update during actual cooking. Prefer a visible, unlocked device on power and independent native alarms for critical reminders.

## Verified in the build environment
- Uploaded ZIP CRC passes; all 327 MP3 assets have valid durations per ffprobe; all retained byte-for-byte.
- Original 12 engine tests pass; simulated DOM/interface assertions pass: start, completion, feedback, undo, isolation, filters, Eve carry-over, correct whole-oven occupancy, holding/unsafe state, assembly, visual due strip, visual-only audio mode, audio pause/resume/restart/interruption/stop, full nominal simulation, and recipe retention.
- JS syntax, cache asset presence and packaging checks. Actual browser rendering, actual audibility, George pronunciation and iOS service-worker/lock-screen alerts have NOT been verified. The Chromium executable was absent, despite a launcher stub. Simulated DOM tests do not substitute for real layout, accessibility, focus or hardware audio testing. No WCAG conformance claim is made.

## First physical iPhone rehearsal (release gate)
- Safari: enter isolated rehearsal, check B5.0, read all of “Peel and chop potatoes”; no clipped text. Try small viewport, enlarged text, landscape, contrast, dark mode and VoiceOver. Check priority queue, current action, stable controls, scrolling and focus.
- More > Sound & diagnostics: test immediate sound, then the 5-second alarm test; confirm only if audibly heard. Listen to a short task, detailed task, combined chime and task, system alert and recipe. Verify spoken quantities, times and safety phrases against text. Test pause/resume/restart/stop and an urgent alarm while a recipe plays. Stop audio is not task completion.
- Test visual-only mode: due strip remains visible without sound; manual narration still works. Restore preferred alarm mode.
- Confirm a task early or late, inspect the recalculated plan, undo, and simulate all Eve prep outstanding. Check oven shelf occupancy, a blocked load, simultaneous tasks, an overdue holding alert, unsafe arrival, and final service. Never use rehearsal as evidence of food doneness.
- Add to Home Screen if intended. Reopen and test cached audio and the plan in Airplane Mode after installation completes. Test real-device interruptions, background and return; web alarms are not guaranteed while locked or backgrounded.
- Review and optimise actual one-cook feasibility separately. Keep the printable backup and independent alarms ready. Do not rely on an unrehearsed build for Christmas Day.

## Existing cooking and safety limitations (retained)
## Test first
- Host the contents of this folder as a static site; open the published index.html. The backup.html is a printable timetable, not the live application. For iPhone, HTTPS Safari is preferred over the ChatGPT or Files preview.
- Select Start isolated rehearsal. The clock starts at 08:45 on a simulated Christmas Day, with Eve preparation initially complete. Next event advances to the next due event; 30× advances the clock. While paused, confirming a task advances the simulated clock by its estimated active duration. More → Simulate all Eve prep outstanding tests carry-over. Rehearsal is separate from real saved progress.
- More → Test sound now, then 5-second alarm test. Confirm only if heard. Enable screen wake lock; keep the device on power, visible and unlocked. Use independent native alarms for critical checks. Browser autoplay, device speaker, offline installation and lock-screen behaviour still need physical iPhone validation.
- Use Plan for blocked dependencies, original task information and calculated forecast. Use Ready / held for holding checks. Omit an unsafe dish rather than serving it. A timer is never a doneness or temperature sensor.
- A late start or extension changes dependent alarms, not unrelated cooking durations. Snoozing changes only reminder time. The live screen keeps a started/selected task visible until completion; higher-priority alerts appear in the queue.

## Host on GitHub Pages
1. Create a public repository (e.g. `christmas-kitchen`). **Extract this ZIP locally**; upload the contents, including `audio/` and `icons/`, to the repository root, not the ZIP itself. GitHub Desktop or a git client is easier for hundreds of files. No private information should be uploaded.
2. Settings → Pages → Deploy from a branch → main → / (root) → Save.
3. Open the published HTTPS URL in Safari. Test audio immediately and after a delay. Add to Home Screen if desired.
4. Once cache installation completes, close/reopen in Airplane Mode and test audio. A service worker and manifest are provided, but offline caching and update behaviour have not been end-to-end tested in iOS. Do not publish updates while cooking. GitHub Pages does not guarantee background alarms.

## Known limitations / testing priorities
- Nominal single-cook forecast starts at 08:45 and finishes **15:07** with Eve prep completed, or **15:34** with none completed. These are indicative simulations assuming successful doneness checks and chilled arrival, excluding additional cooking, periodic holding checks and unplanned delays. Target remains 14:45. The timeline is deliberately not presented as achievable until optimised and rehearsed. Early turkey roasting (planned 10:25) necessitates verified safe hot holding; foil is not a validated holding method. Confirm physical tray space, actual product instructions, delivery timing and safe holding equipment before use.
- Preheat temperature and food readiness are manually confirmed. The oven model assumes both stuffing dishes fit alongside each other and the gammon/pigs fit separate bottom shelf positions. Hob rings are not individually tracked or reserved; active-work forecast is a greedy single-cook estimate, not a globally optimal scheduler. Do not leave attended frying unattended. The reheating times are provisional.
- Audio uses properly encoded combined default location chime + instruction clips, with separate playback for tone overrides and grouped reminders. All assets are pre-generated; device audio compatibility remains a test item. Audio diagnostics confirm playback events, not physical audibility.
- Escalation, grouping, holding prompts, UI final assembly and recovery are first-pass implementations. They require full rehearsal. Grouping only combines already-due compatible alarms, not premature interventions. Manual oven reassignment, arbitrary custom task insertion, full background alarms, state import and permanent cross-device sync are not implemented. Undo history is session-local; real progress and event records are localStorage-based. No new version activation during cooking has been verified. Live layout has been rebuilt for Beta 5 and still requires real-device rendering and accessibility testing. Explicit extra cooking is not a guarantee of readiness.
- Food safety: follow actual label and UK Food Standards Agency guidance at https://www.food.gov.uk/safety-hygiene/cooking-your-food and https://www.food.gov.uk/business-guidance/hot-holding . Confirm meat at 70°C for 2 min or 75°C for 30 sec; suitable hot holding at ≥63°C. Uncertain or unsafe food must not be served. Do not reheat twice.

## Source files
`engine.js` dependency and state logic; `data.json` editable task data; `data.js` generated browser version (regenerate from JSON when editing); `app.js` UI/audio; `styles.css`; `audio/` pre-generated MP3s; `manifest.webmanifest`; `sw.js`; `icons/`; `test-engine.cjs` automated assertions. `backup.html` is a separate printable baseline schedule, not an optimised guaranteed plan.

## Tests run
- 12 engine assertions passed (acyclic dependency graph, actual-start shifts, extensions, shelf release, turning without finish shift, hot/chilled arrival, unsafe blocking, broccoli space, prep carry-over, holding checks, service-target recalculation, premature-check rejection).
- Standalone mobile Chromium, 390 × 844, autoplay permitted: launch, rehearsal advance, undo, no scrolling on tested current-task screen, immediate MP3 playback, delayed MP3 playback after queue fix, no JS errors. Native iOS and hosted PWA remain untested. Local HTTP server was blocked by the execution environment, so browser test used embedded standalone page.
