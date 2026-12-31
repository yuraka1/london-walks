# Report: website, app entry, first screen, Google sign-in

31 December 2026, `develop`. Work done on two documents of the owner: "Integrated Home" with "Restore Google Sign-In", and "Public Website, SEO, App Entry and Integrated Travel Experience". `main`, the live app, its database, Google and DNS were not touched. No live AI was asked.

1. **Architecture.** Two surfaces: plain pages without scripts, and the app where it always was. [WEBSITE.md](WEBSITE.md#two-surfaces)
2. **Addresses.** Recommended: `yuraka1.github.io/any-walks/` for the site, the app stays. A domain can come later. [WEBSITE.md](WEBSITE.md#addresses)
3. **The ten pages.** All built and tested, with London and Prague as the first two destinations: 12 pages. Later added: a page about the app itself (`the-app/`) and, on request, the page for creators. Not published.
4. **From the site to the app.** `?town=`, `?town=&walk=`, `?find=`. Only known towns and walks count. [WEBSITE.md](WEBSITE.md#from-the-site-into-the-app)
5. **Integration map.** [HOME.md](HOME.md#the-integration-map)
6. **Three journeys.** "I'm planning a trip", "I've arrived", "Explore around me" are on the first screen. Tested with no walk, a walk for today, several destinations, and with location refused.
7. **One destination.** Kept on the phone, used by all pages, survives a restart and the way to Google and back. It is not carried to another phone. [HOME.md](HOME.md#one-destination)
8. **Google sign-in.** The button was missing on the test page only, since commit `47b0fa5`: the window for names and passwords was shown in its place. The button is back, names and passwords stand below it. The live app never lost it. Google itself is off in the test project, so the page says so. The real way through Google has not been tested.
9. **Installed app and old links.** The start address, the service worker, `#walk=`, `#trip=`, `#invite=` and `#guide=` are unchanged and tested in a browser.
10. **Files.** New: `site/`, `routes/`, `scripts/build_site.mjs`, `tests/site.mjs`, `tests/site-page.mjs`, `docs/WEBSITE.md`. Changed: `home.js`, `new-walk.js`, `on-the-way.js`, `home.css`, `config.js`, `scripts/build_trial.mjs` and tests.
11. **Tests.** Full run on commit `9f0f074`: 3984 checks passed in 120 runs, one failed. It was a mistake in the test itself (it counted requests of other tabs), corrected in `7e1f076`; that part then passed three times in a row, and a request put in on purpose made it fail as it should. The full run was not repeated after that, because only this test and documents changed. Accessibility: no findings by axe on all 12 pages.
12. **Screenshots.** Sent to the owner in the chat.
13. **What the owner has to set up.** For Google in the **test** project: a Web client in Google Cloud with the redirect address `https://irxwvjjonyzqsvgiycdm.supabase.co/auth/v1/callback`; Google switched on in Supabase with its number and secret; `https://yuraka1.github.io/any-walks-trial/` among the Redirect URLs. For the site: a yes to publish.
14. **Gaps and risks.** The site must wait for version 128 of the live app, which works without an account. Places come from free shared map services that may refuse at busy times. Comparing prices and stories of guides are for testers only, and the site says so. No photographs, English only, no real iPhone checked by Claude. No privacy page is linked, because none is approved. The security work S1 to S7 has not begun.
15. **Commit.** `develop`; the newest code is `7e1f076`, later commits are documents.
