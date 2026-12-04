# Search and sharing maintenance

## Canonical application URL

The canonical public application URL is:

`https://kaotickj.github.io/fallout-shelter-save-editor/`

Keep the HTML canonical, Open Graph URL, structured-data URL and sitemap entry aligned with that URL. The existing `index.html` and `?view=...` URLs select views of the same application; they are not separate landing pages with independent search metadata. Keep their canonical pointed at the application root unless a future change deliberately introduces distinct, substantive pages.

The legacy `SaveDecrypt.html` and `disclaimer.html` files declare the same canonical root and use immediate meta-refresh redirects into the application. Google recognizes an instant meta refresh as a permanent redirect signal. Their relative `./index.html?view=...` destinations also work in native packages; changing them to directory URLs can break Android's asset loader. See [Google's canonicalization guidance](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls) and [redirect guidance](https://developers.google.com/search/docs/crawling-indexing/301-redirects).

## Sitemap, robots and verification

Keep `sitemap.xml` limited to canonical, publicly accessible pages. Its current `lastmod` is `2026-12-04`, reflecting the updated capability guide; update it only for meaningful content changes. Do not list duplicate `index.html`/query aliases, redirect stubs or private/generated save files.

The applicable robots URL is `https://kaotickj.github.io/robots.txt`, at the hostname root. A `robots.txt` inside this project would be served at `/fallout-shelter-save-editor/robots.txt` and would not control crawling. At the December 3, 2026 audit, both URLs returned 404; Google's documented treatment of a robots 404 is no crawl restrictions. An origin-root change would affect other projects on the hostname and needs its own scope. See [Google's robots location and status-code rules](https://developers.google.com/crawling/docs/robots-txt/robots-txt-spec).

Retain the existing `googleec278e4685e67118.html` verification file. Its presence does not prove current Search Console access, sitemap submission, indexing or rankings. Report those states only when directly verified in the relevant account. [Google's technical requirements](https://developers.google.com/search/docs/essentials/technical) describe eligibility, not a guarantee of indexing.

## Metadata and structured data

Use a clear page title and description that match the visible editor and its compatibility limits. Save processing is local; optional radio makes a connection to the selected station. Do not describe the entire experience as network-free or imply that every mobile save can be extracted and restored.

The title is `Fallout Shelter Save Editor | Advanced Vault Tools`. Keep the description consistent across HTML, Open Graph, Twitter and JSON-LD. The `WebApplication` record uses the stable `#app` identifier and describes the image, supported features, help, license and release notes. Preserve the free price and unofficial status. Do not use the Fallout Shelter game version as the editor version or present an old native release as the current web build.

Position the editor through implemented depth: vault and resident management, pets and recipes, guarded mission operations, seasonal companion tools, exact save handling, optional history and original-file recovery. Keep those capabilities visible in the guide as well as metadata. Avoid unsupported market rankings or implying room planning is the only remaining gap. Seasonal inspection is broader than the supported edits; vault history is session-only, and recovery bundles contain original inputs rather than current edits or saved history.

The page permits large previews with `max-image-preview:large`. Dynamic editor and status containers use `data-nosnippet` so transient form labels and unloaded-vault placeholders are not the intended snippet source. Keep the static guide outside those containers. These presentation controls do not guarantee a particular search appearance; see [Google's robots metadata and snippet rules](https://developers.google.com/search/docs/crawling-indexing/robots-meta-tag).

Do not invent reviews, ratings, download totals, certifications or FAQ content. The project does not manufacture `Review`, `AggregateRating` or `FAQPage` markup to satisfy a validator. A valid `WebApplication` description does not by itself establish eligibility for Google's software-app rich results: the [software-app requirements](https://developers.google.com/search/docs/appearance/structured-data/software-app) include a genuine rating or review. Useful questions and answers can remain ordinary visible HTML. See the [general structured-data guidelines](https://developers.google.com/search/docs/appearance/structured-data/sd-policies).

## Share image contract

The dedicated share image is [`assets/images/social-share.jpg`](../assets/images/social-share.jpg): a 1733 × 907 JPEG, 439,527 bytes. Its public URL is `https://kaotickj.github.io/fallout-shelter-save-editor/assets/images/social-share.jpg`.

The artwork was generated for this project with OpenAI image generation on December 3, 2026. It depicts the editor as a green phosphor terminal with its name and free, local, open-source positioning. It is promotional artwork for this unofficial tool, not an official game screenshot or Bethesda endorsement.

- Use the same absolute HTTPS image URL in Open Graph, Twitter and JSON-LD metadata.
- Preserve the wide card composition and declare the final file's actual width, height and MIME type. Update these values if the asset changes.
- Supply accurate image alternative text. The artwork should describe the editor, without implying official Bethesda endorsement.
- Keep the asset local to this repository and accessible without scripts, login or a loaded save.
- Check that the final image is readable at card size and its published URL returns the expected image type.

The current favicon is already 256 × 256. Google Search's favicon identity applies at hostname level, so project-subdirectory metadata cannot guarantee a separate search favicon. See [Google's favicon guidance](https://developers.google.com/search/docs/appearance/favicon-in-search).

## Static guide and maintenance checks

Keep the getting-started and compatibility guide in the HTML source, readable without JavaScript and outside Angular's `ng-cloak` and `data-nosnippet` containers. It currently includes ten visible questions and answers as ordinary HTML, without `FAQPage` markup. The editor itself still requires JavaScript. Preserve one descriptive main heading, useful subheadings, accessible controls and ordinary links. Describe implemented operations, not planned room-layout tools or unqualified platform support.

For metadata/content updates:

1. Parse the JSON-LD and sitemap; check canonical URLs and actual local image references.
2. Verify useful static guide content with JavaScript disabled, then run the existing browser checks to catch changes to editor state, focus, navigation or native entry points.
3. After deployment, verify the public application, sitemap, share image and legacy redirects. Check HTTP status, canonical tags and any indexing directives in the served response, allowing for GitHub Pages caching.
4. Record what was tested. Do not substitute a successful build or HTTP 200 for Search Console indexing, ranking, rich-result or Core Web Vitals evidence.

SEO-only sitemap documentation does not need native packaging. New linked local HTML pages would require an explicit staging and native-route review. Metadata must never redirect the packaged editor to the public website or replace its local save-processing behavior.
