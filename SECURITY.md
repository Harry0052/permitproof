# Security

The offline CLI keeps its rule data in the repository and does not send an application to a network service. Reports are written only under the `--out` directory you name, and that directory must stay inside the working tree.

The public demo is different. A live check sends the ten-digit PIN to Seattle's public OPCD FeatureServer. It does not send a name, an address, or the prior-use note. If that request fails, the page uses a pinned snapshot for five published PINs or stops. The snapshot is a static file. The demo has no account and no server-side store.

## Reporting a vulnerability

Open a private security advisory on the GitHub repository [Harry0052/permitproof](https://github.com/Harry0052/permitproof/security/advisories). Please include the version or commit, the command you ran, and what you expected to happen. Do not include real street addresses, parcel numbers, or other personal data in the report.

There is no private email address for reports.

## Supported use

The CLI accepts the synthetic fixtures described in the README. Do not point it at a file of customer addresses. Those fixtures reject parcel ids that do not start with `SYN-`.

The web demo accepts a ten-digit PIN and sends it only to the City endpoint named in `web/checklist.mjs`. Do not add a proxy, an analytics call, or a store for submitted PINs.
