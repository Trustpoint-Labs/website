# Industrial device compatibility directory

Astro landing page for `/device-compatibility/`, using a standalone JSON catalogue derived from the supplied V4 endpoint research. The site does not require a database server or a new runtime dependency.

## Files

```text
src/
  pages/device-compatibility.astro     Page, SEO metadata, styles, browser filters
  lib/device-catalogue.mjs             Escaped build-time HTML renderer
  data/device-compatibility.json      Standalone generated public catalogue
scripts/
  build-device-catalogue.py            YAML-to-JSON generator
  requirements.txt                     Maintainer-only Python dependency
data/endpoints/                        V4 YAML research files (editable source)
```

## Integrate into the existing website

1. Copy the three `src/` files to their matching paths in the Trustpoint Labs Astro repository. The page uses the existing `SiteHeader.astro`, `SiteFooter.astro`, favicon, Open Sauce One font imports and `global.css`, just like the other landing pages.
2. Add a link to `/device-compatibility/` in the website navigation and on `/use-cases/`. Do not replace existing navigation components with this package; those components were not supplied.
3. Run the website's normal `npm run dev` or `npm run build`. The page is configured for static prerendering and reads the JSON at build time. Confirm the full site rendering, navigation and source links before deploying.

## Data flow

```text
Vendor YAML files (private maintenance source)
    -> Python generator (manual or CI before Astro build)
    -> src/data/device-compatibility.json (public-data subset)
    -> Astro + HTML renderer at build time
    -> Static HTML + local search/filter script in the visitor's browser
```

The browser makes no catalogue API request. It filters the pre-rendered records and firmware/software scopes using data attributes; 20 records are displayed initially, with progressive loading. Without JavaScript, the complete directory and expandable details remain accessible. Search engines receive the full rendered catalogue. There is no independent database service to host, no SQL migration, and no credentials required.

## Maintain the data

Keep `data/endpoints/` and `scripts/` in a private source repository or a non-public directory. **Do not copy the YAML archive, the full Trustpoint knowledge JSON or the raw research folder into Astro `public/`.** Only the normalized catalogue content is intended for display.

Update or add the appropriate vendor YAML, keeping the existing schema, including `firmware`, `certificate_protocols`, `industrial_certificate_management`, `management`, `evidence` and `trustpoint`. Use explicit firmware/software scopes and at least one source for new findings. From the repository root:

```bash
python -m pip install -r scripts/requirements.txt
python scripts/build-device-catalogue.py
npm run build
```

The generator supports alternate paths:

```bash
python scripts/build-device-catalogue.py --input data/endpoints --output src/data/device-compatibility.json
```

Commit the source changes and the generated JSON together. Do not edit the generated JSON independently if you plan to regenerate it. Alternatively, if maintaining only the standalone JSON manually, retain its schema and treat it as the sole source of truth; do not subsequently regenerate from outdated YAML. A future CI job can generate the JSON and fail if the committed JSON differs.

## Public JSON schema (v1)

- `schemaVersion`, `lastResearchDate`, `methods`, `methodGroups`, `statuses`: display metadata and stable filter keys.
- `records[]`: stable vendor/product identifiers, vendor, product family, model(s), device type and recorded hardware scope. Grouped models remain one record.
- `records[].scopes[]`: independently filterable firmware/software scope, certificate purposes, prerequisites, capabilities, evidence and Trustpoint verification status.
- `capabilities[]`: method, display status, original structured support flags where present, details. Missing/unknown data is never interpreted as positive support.
- `evidence`: documentation status, last recorded review date, source links and notes. Source IDs are resolved against the vendor YAML. Expired signed download links are omitted from public URLs, retaining document names and source descriptions. Links to the permanent vendor pages are retained where supplied.
- `trustpoint`: explicit test flag (`true`, `false` or `null`), recorded support status and limitations. A positive test flag in future data must be backed by actual test evidence and version scope.

Status labels distinguish native protocols, documented workflows, limited operations, manager-mediated and optional software, software/SDK capability, userspace implementations, transport-only access and integration candidates. The generator includes explicit V4 interpretation rules for manager-mediated Rockwell EST/Cisco SCEP, optional Teltonika/Advantech packages, software/SDK-level enrollment and WAGO SFTP as an alternative transfer path. Review those rules when adding new evidence. `unknown` and `not_available` remain in the JSON but are not rendered as supported methods. The filter for a method and status matches both on the same firmware scope, not across unrelated firmware entries.

## Validation and publication notes

V4 input: 138 product/application/SDK records, 64 vendor files, 149 firmware/software scopes; no recorded successful Trustpoint interoperability test. All records were preserved. One legacy inventory-only record (Beckhoff BK5150) has no source in V4; it is marked as such and has no affirmative integration method. The generator resolves source IDs and rejects invalid or duplicate identifiers. Two signed temporary source URLs (B&R, Festo) were excluded; obtain permanent document links before relying on them. Other URLs and the underlying findings were carried over, not newly verified. Review the public data for approval and exact version claims before publication; the original research notes are not a certification or support commitment.

The actual renderer and inline browser script were tested using a standalone HTML preview with approximated shared styles and components: 75 method/status filter combinations, vendor/type/search/firmware filtering, empty state, reset, show more, source expansion, desktop and mobile layouts (1440, 1024, 768, 390, 320 px), and no-JavaScript fallback. The full Astro project, shared stylesheet and components were not available, so an actual project build and integration testing remain outstanding.
