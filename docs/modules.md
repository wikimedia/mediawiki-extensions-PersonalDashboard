# Authoring a Personal Dashboard module {#modules}

Personal Dashboard is experimental; the details below will change.

A module is a discrete unit of content on a dashboard (for example ModeratorToolkit's Impact, Active Discussions and Review Changes). Modules render their own content; the module-group registry places them into the page.

Any extension can contribute a module via the `PersonalDashboard.Modules` attribute. This doc uses [BoilerPlate](https://www.mediawiki.org/wiki/Extension:BoilerPlate) as a stand-in; it isn't actually shipping a module. For a real one, GrowthExperiments registers its Mentorship module this way ([T432039](https://phabricator.wikimedia.org/T432039)), extending `BaseModule` rather than implementing `IModule` directly.

Registering a module means one entry in the extension's `./extension.json` and a PHP class. Placing it on a dashboard is a change to the extension that owns that dashboard's module groups, or a new group in your own `./extension.json`.

## Register the module

Add an entry to the `PersonalDashboard.Modules` attribute in BoilerPlate's `./extension.json`. The key is the module name (conventionally `ext.<extensionName>.<moduleName>`); the value is an ObjectFactory spec.

```json
"attributes": {
    "PersonalDashboard": {
        "Modules": {
            "ext.boilerPlate.example": {
                "class": "MediaWiki\\Extension\\BoilerPlate\\ModuleExample"
            }
        }
    }
}
```

If the module needs services, list them under `"services"`:

```json
"ext.boilerPlate.example": {
    "class": "MediaWiki\\Extension\\BoilerPlate\\ModuleExample",
    "services": ["ConnectionProvider"]
}
```

Multiple extensions can contribute entries under `PersonalDashboard.Modules`; MediaWiki merges the attribute across all loaded extensions.

If a group references a name that isn't registered, `PersonalDashboardModuleFactory` logs an error and substitutes `ext.personalDashboard.placeholder`. Broken modules render as empty containers instead of throwing, which is easy to miss in production.

## Write the module class

Modules implement `MediaWiki\Extension\PersonalDashboard\IModule`. Six methods:

- `render()`: returns the module's server-side card frame, one frame regardless of device. The detail level within it (a compact summary versus the full view) is derived client-side from viewport width and never reaches PHP.
- `getJsData()`: return value is packed into `wgPersonalDashboardGroups` on the page for the client to read. It carries what the client needs to mount and coordinate the module (enabled, header, expandable, serverRendered), not the body or footer HTML.
- `getJsConfigVars()`: additional `mw.config` keys the module's client-side code needs.
- `supports()`: return false to skip the module entirely; `render()` and `getJsData()` are then never called.
- `setName($name)`, `setPageURL($url)`: called by the factory and the special page before render; typically empty stubs.

For BoilerPlate, the class lives at `src/ModuleExample.php` under `MediaWiki\Extension\BoilerPlate\`. ModeratorToolkit's `src/Modules/ReturnToHomepage.php` is the smallest working example: no context, no services, `render()` returns a static link.

If the module needs a context or services, the constructor takes an `IContextSource` first, then any services declared in the registry. The dashboard page supplies the context via `getRequestedModule()` in `./src/Specials/AbstractSpecialDashboard.php`; services come from the `"services"` list above.

ModeratorToolkit's modules extend a helper, `MediaWiki\Extension\PersonalDashboard\Modules\BaseModule`, that composes `render()` from a header/subheader/body/footer skeleton so subclasses only supply the pieces. The helper isn't part of the platform contract, but it's a decent example of what a helper can look like. Typical overrides:

- `getHeaderText()`: the card title as a string.
- `getModules()`: ResourceLoader module names to load for this module.
- `getJsConfigVars()`: additional `mw.config` keys the module's client-side code needs.

By default BaseModule emits a module frame whose body is a mount slot; the module's Vue app teleports its content into that slot once it loads. Until then, the slot shows the module's `getLoadingMarkup()`, empty by default. This is an *island* module, the common case. Two overrides opt out of it:

- `serverRendered()`: return true for a module whose whole body is server HTML with no client mount. The client leaves it in place.
- `getBody()`: the server-rendered body HTML. Consulted only when `serverRendered()` is true; override one without the other and the body silently never renders.

Build that server HTML with `$this->getCodex()`, the Codex-PHP component factory BaseModule gives every module, rather than writing Codex class names by hand. Codex-PHP covers presentation and form components only; see [`./render-contract.md`](./render-contract.md) for the ceiling that puts on a server render. `./src/Modules/PoliciesGuidelines.php` builds its accordions this way, and the `FeedLoadingMarkup` trait its cards and progress bar.

A third override adds a second mount slot rather than removing the first:

- `hasHeaderMenu()`: return true for a module that puts an overflow menu at the end of its header row. The frame then emits `#pd-header-slot-<name>` there, and the module's Vue app teleports `ModuleHeaderMenu` (from `ext.personalDashboard.common`) into it, with a `ModulePanel` per item the menu opens. The affordance cannot be server HTML: a menu holds client state, and Codex-PHP has no menu builder. ModeratorToolkit's `ReviewChanges` is the one consumer ([T433725](https://phabricator.wikimedia.org/T433725)).

GrowthExperiments' `includes/PersonalDashboard/Mentorship.php` extends BaseModule from outside this extension and overrides both, so its body is server HTML. ModeratorToolkit's `src/Modules/Impact.php` extends BaseModule but overrides neither, staying an island that queries the database and hands its counts to Vue as config vars.

Client-side (Vue) modules are the island default: BaseModule emits the mount slot, and a matching ResourceLoader module registered under `ResourceModules` in the same extension's `./extension.json` supplies the Vue app the dashboard teleports in. The dashboard app hands it `detail`, `focused`, `active`, `isNarrow` and `headerTarget`, and the module decides its own presentation from those; it needs no PHP beyond the frame. ModeratorToolkit's `src/Modules/ReviewChanges.php` paired with its `resources/ext.moderatorToolkit.reviewChanges/` is the fullest example.

A module that opens a view of its own over the whole screen on a narrow viewport, such as the diff preview of ModeratorToolkit's `ReviewChanges`, gives that view the same header as the focused module view: **`FocusedHeader`**, exported from `ext.personalDashboard.common` ([T440982](https://phabricator.wikimedia.org/T440982)). It draws a back arrow, a title and an optional area for actions, with the divider and the narrow-viewport padding. Pass `title`, and handle `back` to close the view; pass `backHref` instead when the arrow must load a page. Set `backLabel` to name what the arrow goes back to (it defaults to "Return to the dashboard"), `headingLevel` to `h3` when the module's own h2 is still on the page, and `centered` to center the title as the narrow-viewport design does. Put buttons or a menu in the `#actions` slot. `actionsTargetId` is for the dashboard's own focused views, which mint a mount slot there for the module's header menu; a module does not need it.

## Feed modules

A feed module renders a list of items with a loading state, an error state, an empty state, a compact card summary versus a full list, a show more button, and a control that adds the next page to the bottom of the full list. None of that is yours to write: `ext.personalDashboard.common` ships the scaffold, and a feed module supplies its queries, its labels, and the body of one card ([T433900](https://phabricator.wikimedia.org/T433900)).

Four pieces, all exported from `ext.personalDashboard.common`:

- **`useFeedState( loader )`** produces the normalized feed-data contract: `{ items, isLoading, isLoadingMore, hasMore, isIncomplete, error }`, where each item carries a unique `id`. It owns the state transitions a client fetch repeats — flags up, flags down, log and surface the failure — so your loader is just the query. It also owns paging: resolve to a plain array when your feed cannot page, or to `{ items, continuation }` when it can. `loadMore()` then calls your loader again with the same arguments plus the token the last page returned, and adds what comes back below the items already shown. A first load never passes that extra argument, so a loader that cannot page never finds a token in a parameter it declared for something else. A failed page keeps both the items and the token, so the reader can try again. `isIncomplete` is true when the first page reports that a source couldn't be read in full (`{ items, continuation, incomplete }`); only a first load sets it, and `loadMore()` leaves it alone. The contract is what matters, not this helper: a module handed server-normalized data through `getJsData()` satisfies it with a plain object and no fetch layer at all.
- **`FeedPanel`** is the scaffold. Bind the contract to it, pass the label props, then fill its `#item` slot. "Show more" opens the module's route at a narrow viewport, but don't pass that either: a slug belongs to a placement, not to a module, so the dashboard app resolves it and hands it down with the other island props. Pass `showMoreAriaLabel` and `showLessAriaLabel` with your module's name in them (e.g. "Show more active discussions"), so screen readers can tell the show more buttons of different modules apart; `showMoreLabel` defaults to "Show more". Set `expandInPlace` so that "Show more" at a wide viewport shows more items in the card, with a show less button to collapse them, instead of opening the full list. It owns the compact/full derivation: pick the rule with `summaryMode`, either `"card"` or `"viewport"` (see [`./render-contract.md`](./render-contract.md)). Let the island props ride in `$attrs` and forward them, so the derivation lives in one place. `hasMore` lets "Show more" ask for the next page, at the bottom of the full list and in a wide card when the next step needs more items than are loaded; handle its `load-more` event with the pager `useFeedState` gave you. Pass `emptyLabel` to say so when a load succeeds with no items; without it the panel shows nothing. When `isIncomplete` is set and there are no items, the panel shows its own "couldn't load this" message in place of `emptyLabel`. Fill the optional `#loading-card` slot with one empty card (Suggested edits uses a `FeedCard` with an empty large thumbnail) to show `summaryLimit` of them and a disabled "Show more" while the summary loads; without it the panel shows a progress bar. Give the module's server render the same loading state with `getLoadingMarkup()`: use the `FeedLoadingMarkup` trait (`./src/Modules/Trait/`) and return `getFeedLoadingMarkup()` from it, so the page does not change when the island mounts. In the full list on a narrow viewport, every `FeedCard` becomes a row with a divider (`separation="divider"`), with no prop needed.
- **`fetchFeed( sources, limit, continuation )`** is a loader for `useFeedState` over the feed endpoint below: one page of the named sources, resolving to `{ items, continuation, incomplete }`, and rejecting with the wiki's own message for a refused request.
- **`FeedCard`** is the card chrome: the Codex card, the whole-card link to `url`, the opt-in visited state (`markVisited`), and the Codex card slots (`#header-start`, `#title`, `#header-end`, `#description`, `#footer`, `#supporting-text`), plus a `#meta` row above the description. By default the card itself is the link, and Codex draws its focus ring. Set `overlayLink` on a card with links or buttons inside, because a link cannot contain other links or buttons: the card then draws the link as an overlay and lifts the inner links and buttons above it. Pass `ariaLabel` with `overlayLink`, since the overlay link has no text of its own; a card that is itself a link reads its own text and needs no label. `#header` still works as an alias of `#title`, until GrowthExperiments and ModeratorToolkit use `#title` on a train. Your card component fills those slots from your item shape and keeps its own class on the element for anything specific to it.

ModeratorToolkit's `resources/ext.moderatorToolkit.activeDiscussions/` is the smaller of its two consumers and the better one to read first: one composable asking the feed endpoint below for its one source and handing the continuation token back, an `App.vue` that is little more than the labels and the fetch limit, and a `ListCard.vue` that is all slot content. Its `ext.moderatorToolkit.reviewChanges` has the same shape and asks for several sources at once.

## Register a feed source

A feed source is the server half of a feed: one named query that returns items for one viewer. Sources exist so that a feed module makes a single request instead of one per source, and so that the feed can page past its first batch.

Registered sources are served by `GET /personaldashboard/v0/feed?sources=a|b`, a pipe-separated list in the same style the Action API uses. It also takes `limit` (1–50, default 10) and `continue`, and answers with `{ "items": [ … ], "continue": "…" }`, newest first, with items spread evenly across the sources you named. Omit `sources` and you get `recentchanges` alone. The `continue` token is opaque: hand it back unchanged to get the next page, and expect it to be absent once every source is spent. The endpoint is per-viewer and rejects anonymous and temporary accounts with a 401.

Register a source the same way you register a module, as an ObjectFactory spec under an `extension.json` attribute — this time `PersonalDashboard.FeedSources`, keyed by the source's name:

```json
"attributes": {
    "PersonalDashboard": {
        "FeedSources": {
            "watchlist": {
                "class": "MediaWiki\\Extension\\BoilerPlate\\Feed\\WatchlistFeedSource",
                "services": [ "ChangesListQueryFactory" ]
            }
        }
    }
}
```

The attribute merges across extensions, so a source registered from BoilerPlate's own `extension.json` needs no change to Personal Dashboard. `PersonalDashboardFeedSourceFactory` aggregates the declarations and builds each source once per request; an unregistered name returns `null` and logs, so a feed drops the missing source rather than failing.

The class implements [`IFeedSource`](../src/Feed/IFeedSource.php): one `getItems( FeedRequest $request ): FeedSourceResult` method, plus the `setName()` the factory calls for you. Three constraints are worth knowing before you write one:

- **A source is context-free.** It gets an `Authority` on the request, not an `IContextSource`, because the REST endpoint that calls it has none to give. Filter for that authority; don't reach for the global user, and keep message localisation out.
- **A source doesn't merge, sort across sources, or paginate the response.** It returns its own items newest first, up to the limit it was given, resuming from the cursor it was given. The endpoint owns the rest.
- **A short answer says so.** A source that couldn't read part of what it covers returns `complete: false` on its `FeedSourceResult` rather than a silently short answer. The endpoint lists such sources under `incomplete` in the response, and the panel says so when the first page comes back empty.

Personal Dashboard ships five. Four read the recentchanges table: `recentchanges` (recent edits wiki-wide), `watchlist` (edits to pages the viewer watches), `recentlyedited` (other people's edits to pages the viewer worked on) and `mostedited` (edits to pages CirrusSearch relates to the ones the viewer edits most). They share [`ChangesListFeedSource`](../src/Feed/ChangesListFeedSource.php), which owns the query they have in common and keeps the two viewer-relative filters — hiding the viewer's own edits, and showing only unpatrolled edits — as options, so the same class can be registered again with personalization turned off. The fifth, `activediscussions`, reads threads from the talk pages named in `$wgPersonalDashboardActiveDiscussionsPages` through DiscussionTools, and answers empty where DiscussionTools is not installed. See [`ActiveDiscussionsFeedSource`](../src/Feed/Source/ActiveDiscussionsFeedSource.php).

Items implement [`IFeedItem`](../src/Feed/IFeedItem.php), which asks for only what the platform needs: an `id` to key the list on, a `timestamp` to merge on, a `cursor` to resume from, a dedup key, and `toArray()` for whatever your card renders. A source over the `recentchanges` table can return `RecentChangeFeedItem` rather than write its own.

`getDedupKey()` is the one worth a second look, because it decides what "the same thing twice" means for your source. Two sources can legitimately return the same subject — a page you edited that you also watch arrives from both — and the ids won't reveal it, since each source prefixes its own and the revisions may differ too. So return a value naming the subject rather than the item: the recentchanges-backed items return the page title. The merge keeps the first item with a given key and lets the losing source draw its next one instead, so that source doesn't forfeit its share of the feed. Keys also travel, hashed, in the `continue` token, so a source that still holds a copy of something an earlier page showed gets moved past it rather than repeating it. That makes stability part of the contract: the same subject has to produce the same key on the next request.

Return `null` to opt out, and mean it: the item will never be merged away. That's right for something already unique — one discussion thread among many on the same page — and wrong for anything a sibling source might also surface.

## Show it on the dashboard

A module group lives under `PersonalDashboard.ModuleGroups` in the `extension.json` of the extension that registers it. A group contains subgroups, and a subgroup contains modules. For example, ModeratorToolkit's `moderators` group, the layout of Special:PersonalDashboard, has three top-level groups: `utils` (hidden, holds the onboarding module), `main`, and `sidebar`.

Two paths for a BoilerPlate module to appear:

**Add to an existing dashboard.** Submit a change to the extension that owns the group, adding the module to a subgroup, for example the `primary` subgroup inside `main`. Another extension can't add a module to that group itself: MediaWiki merges extension attributes with `array_merge_recursive()`, which appends lists instead of merging them by `name`.

```json
{
    "name": "ext.boilerPlate.example",
    "enabled": true,
    "slug": "example"
}
```

Modules can carry optional per-placement keys such as `"style": "thin"` and `"styleMobile": "minimized"`; see existing entries in Personal Dashboard's `./extension.json` for examples.

### The slug

`slug` is the module's public route: `Special:PersonalDashboard/example` rather than `Special:PersonalDashboard/ext.boilerPlate.example`. It is editorial, so keep it short and readable. Lowercase ASCII letters, digits and hyphens only — a dot is what tells a module name apart from a slug, and a slash would eat the module's own deep sub-path.

Four rules go with it:

- **The module name is unchanged by it.** The full namespaced name stays the ObjectFactory key, the ResourceLoader module the island lazy-loads, the `pd-slot-<name>` DOM id and the card's `data-module-name`. Only the URL takes the slug.
- **The full name still resolves.** A bookmark or a logged URL from before the slug keeps working; nothing redirects.
- **A slug is unique within a group, not globally.** Module names are namespaced per extension, so two teams can both route an `impact` on their own dashboards. Declaring a slug another module in the same group already claimed loses: the first claim keeps the route, the loser keeps its own name, and the dashboard logs it.
- **Give a module the same slug in every group it appears in.** Nothing enforces this across extensions, but an experiment or a `?pdo=` switch moves a reader between groups, and a bookmark that stops resolving is the cost of diverging. [T434346](https://phabricator.wikimedia.org/T434346).

Omit `slug` and the module simply routes at its full name. A module whose card isn't link-wrapped (a banner, the onboarding behavior module) is never routed to and needs none. See [`./routing.md`](./routing.md) for how a segment resolves.

### Localizing a slug

A slug is editorial, so it is translatable, in the style MediaWiki already uses for special page and magic word aliases. The slugs go in BoilerPlate's own `./BoilerPlate.i18n.alias.php`, beside `$specialPageAliases`:

```php
$personalDashboardSlugAliases = [];

/** English (English) */
$personalDashboardSlugAliases['en'] = [
    'example' => [ 'example' ],
];

/** German (Deutsch) */
$personalDashboardSlugAliases['de'] = [
    'example' => [ 'beispiel', 'muster' ],
];
```

The key is the canonical slug from the group config; the value is the slugs that resolve to it in that language, the first being the one the dashboard prefers.

Then point Personal Dashboard at that file in BoilerPlate's `./extension.json`:

```json
"ExtensionMessagesFiles": {
    "BoilerPlateAlias": "BoilerPlate.i18n.alias.php"
},
"attributes": {
    "PersonalDashboard": {
        "SlugAliasFiles": [ "BoilerPlateAlias" ]
    }
}
```

An extension with no alias file of its own simply creates one for this. The `ExtensionMessagesFiles` entry is almost certainly there already, for the special page aliases.

The attribute names the `ExtensionMessagesFiles` *key*, not a path. extension.json attributes are merged verbatim while `ExtensionMessagesFiles` values are rewritten to absolute paths, so the indirection is what finds the file in your extension's directory. The attribute merges across extensions, so registering a file needs no change to Personal Dashboard.

Three things to know:

- **Output is content language, input is every language.** The published route is the content language's first slug, walking its fallback chain — or the next one down, if something else in the group already claimed it. A route is part of a page URL: it has to read the same for every viewer, survive being pasted into a wiki page, and not split one module's analytics across a slug per language. Every slug down the chain still *resolves*, as does the canonical slug and the full module name, so a `?uselang=` visitor's bookmark keeps working and so does a link minted before a translation landed.
- **`LocalisationCache` does not read this global.** `readPHPFile()` keeps only the keys it knows and `$personalDashboardSlugAliases` is not one, so `PersonalDashboardSlugAliasLookup` reads the file itself. Sharing the alias file costs nothing: core already includes it for `$specialPageAliases`.
- **translatewiki does not manage any of this.** A localized slug arrives as a patch, not a translation export. The same is true of `$specialPageAliases`: the `aliasfile` key in translatewiki's group config is parsed into Translate's group config and then read by nothing, and Special:Magic, which used to write these files back, is gone from Translate and disabled in translatewiki's own settings.

**Register a named group.** For an experiment or opt-in preview, register a new group in BoilerPlate's own `./extension.json` under `PersonalDashboard.ModuleGroups`. GrowthExperiments' `home` group is a working example ([T432039](https://phabricator.wikimedia.org/T432039)).

A group can also declare a feedback survey, which puts a Beta chip and a link to that survey above the dashboard:

```json
"betaFeedback": "https://example.com/survey?Q_lang=$1"
```

`$1` becomes the viewer's language code, for a survey tool that takes the language as a parameter; a URL without it is linked as written. The survey belongs to the group, not to the wiki and not to the page, so your group sends your users to your own survey. A group that declares nothing gets no chip. ModeratorToolkit's `moderators` group declares the Moderator Tools survey.

Registering the group is the platform mechanism today. User-facing `?moduleGroup=` routing, which let anyone silently re-target their own dashboard, is gone as part of [T430805](https://phabricator.wikimedia.org/T430805). `?pdo=<ModuleGroupId>` replaces it: a dev/QA-only override gated by the `PersonalDashboardAllowOverride` kill switch. The switch defaults to `false` in the extension's own config, so a third-party install or local dev checkout gets `pdo` disabled out of the box; WMF's deployment config sets it `true`. Setting `pdo` via URL param also sets a session cookie named for the dashboard that wrote it (`pdo-<PageName>`), so a single tagged link keeps routing a QA session across reloads until the browser session ends, and pinning one dashboard never re-targets another. A real TestKitchen enrollment always wins over `pdo`, and PersonalDashboard suppresses its own instrumentation entirely while `pdo` is active, so dev/QA traffic never contaminates analysis data.

`pdo` and TestKitchen's own `?mpo=` solve different problems: `pdo` previews a module group before any TestKitchen experiment exists to validate it, while `mpo` validates a specific variant once a real experiment is live.

## Serve your own dashboard {#serve-your-own-dashboard}

Registering a group puts BoilerPlate's modules on the shelf. To serve them at a page BoilerPlate owns, subclass Personal Dashboard's abstract special page. ModeratorToolkit serves `Special:PersonalDashboard` this way, and GrowthExperiments serves `Special:Home` ([T438582](https://phabricator.wikimedia.org/T438582)).

Register the page in BoilerPlate's own `./extension.json`. It needs exactly one service, and it always will: Personal Dashboard can add a dependency to the bundle without a change here.

```json
"SpecialPages": {
    "BoilerPlateDashboard": {
        "class": "MediaWiki\\Extension\\BoilerPlate\\Specials\\SpecialBoilerPlateDashboard",
        "services": [
            "PersonalDashboardPageDependencies"
        ]
    }
}
```

`PersonalDashboardPageDependencies` must come first in `"services"`, because it is the base constructor's first parameter. List any services of your own after it and take them in your own constructor.

The class extends [`AbstractSpecialDashboard`](../src/Specials/AbstractSpecialDashboard.php), which is `@stable to extend`. Two accessors are abstract:

```php
class SpecialBoilerPlateDashboard extends AbstractSpecialDashboard {
    protected function getPageName(): string {
        return 'BoilerPlateDashboard';
    }

    protected function getBaselineModuleGroup(): string {
        return 'boilerPlate';
    }
}
```

That is a working dashboard. Four more accessors have defaults you may want to change:

- `getStatsComponent()`: the StatsFactory component this dashboard's metrics report under — the server-side render timings, the experiment routing counters behind them, and the client timings (`dashboard_client_seconds`). It defaults to `PersonalDashboard`, so your dashboard's metrics land in Personal Dashboard's. Return your own extension's name to tell them apart in Grafana.
- `getBackLinkTarget()`: the `Title` a focused module's back link returns to. It defaults to your own dashboard. Override it to send the user somewhere else, for example the page your dashboard is reached from.
- `getExperimentManifest()`: the TestKitchen experiments that can reroute your dashboard to another module group. It defaults to none, so leave it alone until you run one. A manifest names module groups, and a module group by convention belongs to one dashboard, so only declare your own experiments here. See [./experiments.md](./experiments.md).
- `requiresNamedUser()`: whether the page refuses anyone who is not logged in. It defaults to `true`, which is what every dashboard wants that reads the viewer's own activity. Return `false` only if yours renders something for a logged-out reader.

Two more things your extension has to supply, because MediaWiki asks every special page for them:

- **An alias.** Add the page to your `$specialPageAliases` file and declare it under `ExtensionMessagesFiles`; ModeratorToolkit's `ModeratorToolkit.i18n.alias.php` is an example. Without one, `SpecialPageFactory` warns on every request and the page has no localised name.
- **A title.** The base does not override `getDescription()`, so core's default applies and asks for the message named after your page, lowercased. Add that message, or override `getDescription()` to return a `Message` of your own. ModeratorToolkit's `SpecialPersonalDashboard::getDescription()` is an example: it passes the user's name into the title.

`isListed()` and `getGroupName()` are yours too, under core's own contract. Personal Dashboard does not decide them. Its own `isListed()` returns `false` because that dashboard is in beta, which is a product decision about that dashboard and not a rule for yours.

What you do not get to change, and why:

- **`execute()` and the render helpers.** `execute()` is `final` and the helpers are `private`. The render sequence is not a contract; Personal Dashboard changes it without notice. See [./decisions.md](./decisions.md).
- **The frontend.** The CSS prefix, the `#personal-dashboard-root` mount point, the ResourceLoader modules and the `wgPersonalDashboard*` config vars are shared. Two dashboards never render on the same page, so one frontend serves all of them.

An accessor must be pure configuration. `getPageName()` runs from the base constructor, so no accessor can read the context, the config, or your own constructor state.

## Serve a group through a TestKitchen experiment

Registering a group puts it on the shelf; a TestKitchen experiment is what serves it to real users, and more than one experiment can be enrolled in the same request. See [./experiments.md](./experiments.md) for registering an experiment, how resolution and exposure work, how to analyze one, and how concurrent experiments are arbitrated.

## Existing modules as reference

Personal Dashboard ships no modules of its own apart from the placeholder. ModeratorToolkit ships the modules of Special:PersonalDashboard, and GrowthExperiments ships the Mentorship module ([T432039](https://phabricator.wikimedia.org/T432039)). Both use the same registration mechanism a third-party extension would.

- ModeratorToolkit's `src/Modules/ReturnToHomepage.php`: smallest server-side module; implements `IModule` directly.
- ModeratorToolkit's `src/Modules/Banner.php`: static content from a wiki message; server-rendered (no client mount), extends `BaseModule`.
- ModeratorToolkit's `src/Modules/Impact.php`: DB-backed island, passes its counts to Vue via `getJsConfigVars()`; extends `BaseModule`.
- `./src/Modules/Placeholder.php`: fallback used when a registered module fails to load; implements `IModule` directly.

## See also

[`./architecture.md`](./architecture.md) covers how registration and module groups fit with the rest of the extension: the server render contract an `IModule` implements, and how a module gets routed to and opened. The [Extension:PersonalDashboard](https://www.mediawiki.org/wiki/Extension:PersonalDashboard) page on mediawiki.org covers the product side: what the dashboard is, which wikis it runs on, deployment history.
