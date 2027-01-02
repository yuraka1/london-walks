# Every way in, and how all of it could come out of one repository

Checked on 2 January 2027, version 134 (test app: 13401).

| What | Main app, live database | Test app, test database |
|---|---|---|
| The app | <https://yuraka1.github.io/london-walks/> | <https://yuraka1.github.io/any-walks-trial/> |
| [Admin](ADMIN_PAGE.md) | [`admin.html`](https://yuraka1.github.io/london-walks/admin.html), with Google | [`admin.html`](https://yuraka1.github.io/any-walks-trial/admin.html), with a name and a password; Google is not set up there |
| A child, only with a link of a parent | `child.html` | `child.html` |
| Demo earnings of a guide | not shown there | [`earnings.html`](https://yuraka1.github.io/any-walks-trial/earnings.html) |
| A link to a walk or a trip | `#walk=…`, `#trip=…` | the same |
| From the website to a town | `?town=…`, `?walk=…` | the same |
| The old address of the numbers | `numbers.html`, leads to Admin | the same |

The website, hidden from search engines, leads to the test app: <https://yuraka1.github.io/any-walks/>, for creators <https://yuraka1.github.io/any-walks/creators/>, the draft notice <https://yuraka1.github.io/any-walks/privacy-notice/>.

## One repository: a proposal, not decided

On 2 January 2027 the owner said “not yet” to the move and then asked how it would be done. **Nothing of this is prepared or switched on.**

The code is in one repository already. The other two hold what the two scripts make out of it, because GitHub Pages gives one website to one repository. One website can have folders, though:

| Part | Made from | Address after the move |
|---|---|---|
| Main app | `main` | `…/london-walks/`, unchanged |
| Test app | `develop` | `…/london-walks/test/` |
| Website | `develop` | `…/london-walks/site/` |

1. A workflow makes all three out of `main` and `develop` after green tests and hands them to Pages as one website. A push to `develop` must not change the main app: its part always comes from `main`.
2. The service worker of the main app covers everything under its folder, so it has to leave `test/` and `site/` alone. A test for that comes first.
3. The owner switches Settings → Pages → Source to “GitHub Actions”. Once. Back is the same switch.
4. Look at all three, on a phone too.
5. The old test address and the old website become one small page each that leads to the new address and keeps what stands after `?` and `#`. A test app on a home screen has to be added again.
6. When nobody needs the old addresses, the two repositories can be archived. That is a yes of its own.

The databases stay two. Walks kept on a phone stay there, because all addresses are on `yuraka1.github.io`.

What it costs: the two apps share one publication, so a broken workflow stops updates of both (what is out stays out). What it gives: one place, no copies by hand.
