# Contributing to Fair Hours

Thanks for your interest. Small, focused changes are easiest to review.

## Before you start

- Open an issue first for anything larger than a typo or a small bug fix, so the change can be agreed before you spend time on it.
- Keep the app dependency-free. Plain HTML, CSS and JavaScript, no build step, no external fonts or assets.
- Never commit secrets, credentials, personal data or real `.env` files.

## Making a change

1. Fork the repository and create a branch from the default branch.
2. Keep pure logic in `assets/logic.js` so it stays testable in Node, and DOM code in `assets/app.js`.
3. Add or update tests in `tests/logic.test.mjs` for any logic change.
4. Run the tests:

```bash
npm test
```

5. Check the app at phone, tablet and desktop widths, with keyboard navigation, and with reduced motion enabled.
6. Open a pull request describing what changed, why, and how you tested it.

## Standards

- Every control must work end to end, or be honestly labelled enquiry, draft, copy or queue.
- No invented metrics, users or testimonials.
- Escape user text, prefer `textContent` over HTML injection.
- Accessible labels, visible focus and touch targets of at least 44px.
