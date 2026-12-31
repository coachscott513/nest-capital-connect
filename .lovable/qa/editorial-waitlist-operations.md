# Editorial waitlist operations and rollback

This is an editorial launch-alert list only. It is not a claim, a property-update subscription, a desk inquiry or a referral. No delivery job, CRM sync, webhook or email sender was added.

## Collection
- `market_submarkets.edition_status`: `none`, `upcoming`, `live`, per municipality. Changing a city to `live` stops new signups and replaces its CTA with Explore. No delivery is triggered.
- `regions.feature_flags.edition_waitlist`: set to `false` to pause collection. Existing rows survive. The server enforces the switch even if a visitor has stale UI.
- `join_edition_waitlist`: validates email, consent version `edition-alert-v1`, active municipality and upcoming status. One row per municipality and normalized email is guaranteed by a unique constraint. Repeats (including withdrawn addresses) get generic success and do not reactivate records.
- A conservative ad-hoc ceiling pauses collection at 60 newly-created signups in ten minutes. It is not an IP-based abuse prevention service. No IP addresses or emails are recorded in analytics or application logs.

## Staff and opt-out
The business pilot administration screen has an Editorial waitlist tab. Only administrators can request unique active/withdrawn counts or run `edition_waitlist_withdraw`. Public and signed-in non-admin users have no table reads/writes. Withdrawal can apply to one city or all cities for an address. A withdrawal request may be sent to the existing privacy contact, team@capitaldistrictnest.com; staff must process it manually. Keep withdrawn status so a repeat signup cannot silently restore delivery eligibility.

## Retention and separate launch mailing
Active records are retained only until the relevant editorial launch and its one-time alert. Before any mailing, review old/unlaunched editions and remove records no longer needed; after the mailing, remove active email records within 30 days. Retain withdrawn records only as needed to prevent accidental reactivation, review at least annually, and honor deletion requests. These are operating instructions, not an installed purge job.

A future mailing needs separate owner authorization, the exact city, approved sender and copy, a privacy/opt-out link, and a frozen list of unique `status='active'` rows with current consent. Re-check withdrawal immediately before sending, record the send separately, send once, never sync to another system and never use the city-status change as a send trigger. No mailing may use withdrawn records.

## Reversible schema change
Immediate safe rollback: switch collection off, keep signups and return to the earlier frontend commit. Do not drop the table while signups exist. After an explicitly approved export/deletion policy, the additive schema can be reversed by removing the new waitlist functions/table, review-flags trigger and columns, and `edition_status`, restoring the previous claim function and retiring seeded municipality rows. No destructive rollback was run.

## Archive impact list
No housing board was unpublished. Direct housing/listing/rental URLs, existing feeds and property order, owner access, brokerage identities/notices and account entitlements remain. Before any future board retirement, inventory its baseline/indexed URLs, inbound/internal links, owner workflows, listing provenance, canonical and redirects, and obtain an explicit per-board release decision. Hiding residential promotions in the business menu is not unpublishing a board.

## Release sequence
Owner publishes separately. Then check live response status, X-Robots-Tag, HTML head, settled DOM and the sitemap files for the three protected examples and the Merriam profile before any recrawl. Google/Bing setup, property selection, import or sitemap submission are separate authorized activities. Compare observed coverage after 7 and 28 days; do not promise indexing.
