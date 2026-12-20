# Humbug: notes for working on this project

- `GAME_LOGIC.md` is the source of truth for the rules. Change it first, then engine and tests;
  section 5 lists choices that are the owner's to make.
- Engines are pure: `apply` never changes its input. `viewFor` is the only source of data for clients
  and bots, so nothing secret may go into a view (tests check this).
- The server runs any game through `GameModule` and must not contain game rules.
- Every text is in `src/i18n/de.json` and `en.json`; a test checks that the keys match.
- Colours come from `[data-game]` in `src/index.css`. Titles and card indices use Grenze Gotisch,
  everything else Schibsted Grotesk. Table codes stay in the UI font: blackletter capitals are hard to read.
- Check UI changes at phone size (390 px) as well. After `npm run build`, restart the server.
