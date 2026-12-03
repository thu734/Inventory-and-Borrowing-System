# BorrowBase — Option E design review package

**Status:** Proposed visual baseline for teammate approval, not a replacement for the existing BorrowBase application or approved requirements.

## Open the prototype

1. Extract the ZIP.
2. Open `prototype/borrowbase-preview.html` in a browser (or `prototype/index.html` with its accompanying CSS and JS). No Node, npm, dependency installation, API server or database is required.
3. Use the top navigation to explore dedicated pages. Use **Preview role** at the bottom to switch between the Borrower and Custodian examples. You can also switch roles from the sign-in preview.
4. Use **Reset demo** to restore the original example records. Changes are simulated locally; where supported, browser local storage retains them across reloads.

If your browser restricts local HTML, run `python3 -m http.server 8000 --bind 127.0.0.1` from the `prototype` directory and open `http://127.0.0.1:8000/`.

Do not enter actual credentials. Login, authorization, transactions, validation and persistence in this prototype are illustrative only. It does not connect to BorrowBase or any external service.

## Review the visual design

- `mockups/desktop/` — 18 screenshots from the prototype at 1280px width, including create/edit pages and confirmation dialogs.
- `mockups/mobile/` — 14 screenshots at 360px and one supplemental tablet screenshot at 768px.
- `design-references.md` — selected hybrid patterns and exclusions.
- `screen-map.md` — page organization and feature mapping.
- `ui-spec.md` — review-ready design contract, including production behavior that the static prototype does not simulate.
- `ui-verification-plan.md` — proposed real-stack verification plan plus the limited prototype checks actually executed.

## Give this to the coding agent

Review the visual baseline with your teammate. Place only the approved design assets and revised specification in the appropriate documentation location in the real repository. The prototype is an illustrative reference, not production source code. Preserve current React/API logic and existing tests; do not copy the synthetic data, local storage, mock authentication or simulated mutations into the application. Reconcile field and API mappings with the current reviewed feature contracts before implementing. Keep F-10 and all final-delivery verification work on the critical path.

This package deliberately uses standalone HTML/CSS/JavaScript so design review does not require a framework migration. Bootstrap CSS/utilities remain an implementation choice to review against the real repository, not an installed dependency in this package.
