# Fair Hours

A micro-tool that scores who carries the early or late pain in a distributed team call, and balances a fair 4-week rotation so the same region does not always suffer.

**Live Interactive Demo: [Launch App](https://fairhours.productbyronee.me)**

**Full Executive Portfolio: [productbyronee.me](https://productbyronee.me)**

![Fair Hours desktop preview](docs/preview-desktop.png)

![Fair Hours phone preview](docs/preview-phone.png)

## Overview

Overlap viewers such as World Time Buddy and Every Time Zone show when people are awake. They do not show who keeps paying for the meeting.

Fair Hours is for remote founders, ops leads and distributed teams. Pick 2 to 6 cities and a date, and it scores every hourly UTC slot by how painful the local start time is in each city. It then builds a 4-week rotation that moves the early and late starts around, instead of repeating the single "best" slot that quietly burdens one region every week.

## Key Capabilities

- 18 preset cities with real IANA time zones, so daylight saving is handled correctly on the chosen date.
- Pain score per city based on local start time, 0 inside 9am to 4pm up to 10 in the middle of the night, plus 3 for a local weekend.
- Top 5 slots ranked by total pain, then worst-city pain, then spread, each with per-city local times and a plain-English verdict.
- Greedy 4-week rotation that minimises the highest cumulative pain for any city each week, with cumulative pain shown per city.
- Copyable rotation summary, a real .ics calendar file for the week 1 slot, and a downloadable rotation text file.
- Selected cities and duration persist in local storage and are sanitised on load.
- Light and dark themes with a saved choice, system preference on first visit, WCAG AA text and 48px controls in both themes.
- No accounts, no payments, no tracking. A custom remote-ops setup is enquiry only via LinkedIn.

## Tech Stack

Plain HTML, CSS and JavaScript with no dependencies and no build step. Pure logic lives in `assets/logic.js` as an ES module and is tested with the Node test runner. Local times use `Intl.DateTimeFormat` with IANA time zones.

## Quickstart

```bash
npm test
```

To try it in a browser, serve the folder with any static server, for example:

```bash
npx serve .
```

Or open `index.html` directly in a browser. The app script is an ES module, so a static server is the reliable route.

## Examples

Default team, San Francisco, London, Bengaluru and Singapore, on a weekday. The fairest slots still ask someone to stretch, and the rotation table shows cumulative pain evening out across the four weeks rather than one city absorbing every awkward start.

Pain scale, local start hour: 9 to 16 scores 0, 8 or 17 scores 1, 7 or 18 scores 2, 6 or 19 scores 4, 5 or 20 scores 6, 4 or 21 scores 8, anything else scores 10. A local Saturday or Sunday adds 3.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Bug reports and small, focused pull requests are welcome.

## Licence

MIT, see [LICENSE](LICENSE).

## Status and honest limits

Version 1.1.0 is prepared in a pull request and is not live until Ronee approves that deployment. Version 1.0.0 remains live. The rotation keeps the same weekday each week, scores are based on local start time only, and public holidays and personal availability need checking separately. Pain scores are a planning guide, not a measure of anyone's actual availability.
