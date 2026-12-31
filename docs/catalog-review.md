# Isolative Electricals publication review

The staging review found 139 private drafts, including 37 services in eight groups. No listings were published. These counts are a snapshot. Use the staff overview for current draft counts and run `npm run check:launch` from `frontend` to inspect the public staging catalog. The command uses the staging project's publishable key, makes read-only requests and never signs in or sends email.

| Section | Drafts | What to check |
| --- | ---: | --- |
| Services | 37 | Confirm equipment scope, ratings and exclusions with an engineer. |
| Equipment | 16 | Confirm model, ownership or availability, photo rights and actual instrument ratings. |
| Projects | 43 | Verify location, scope, voltage, client permission and whether the work can be named. |
| Industries | 8 | Match each entry to work the company offers. |
| Clients | 29 | Get approval to display each name and logo. |
| Job openings | 6 | Publish only roles currently accepting applications. Zero openings is valid. |

## Review the catalog in the staff portal

[Desktop review](design/publication-review.jpg) · [Phone review](design/publication-review-mobile.jpg)

The screenshots use synthetic records. Sign in at `/admin` with editor permission and choose **Website → Publication review**. Opening the screen only reads the catalog. It does not change visibility or send messages.

1. Check the top panel for missing company details, no published services or unfinished published copy. **Review company details** opens the public contact form. Saving a company profile makes those details public immediately.
2. Choose **Needs review** for records with editing notes, known unconditional claims or mismatched transformer ratio tests. A flagged draft can remain private while other records go live. The review counts overlap with **Drafts** and **Published**.
3. Filter by section or search by name, ID or flagged text. Select the listing to edit it. Leave **Published on the website** unchecked when saving a draft. Unchecking the box on an already published listing removes it from the public site when saved.
4. Use **Back to review** to discard unsaved form edits. A successful save or deletion automatically reloads the list. Use **Refresh** to see changes made by another editor.

The screen checks records visible to the signed-in editor. In the PC demo it checks temporary records only. Website library sections appear only when managed content is enabled. A passing result does not establish business approval or public access. Recheck the actual public catalog using the steps below.

## Staging service review

The eight groups after the upgrade were power transformers (6), switchgear (19), protection relays (3), motors (1), generators (1), cables (1), transformer oil (1) and solar (5). The initial category import preserved older copy on existing drafts. A later private update aligned 17 service drafts with the bundled catalog, including eight changes to test lists. All 37 service records matched the bundled content on readback. Run `npm test` in `frontend` to check the service topics from company profile pages 9–10 against the bundled activities. These tests do not certify engineering capability or the separate solar offerings. In particular, check **Current Ratio Test** under current transformers and **Voltage Ratio Test** under potential transformers. The [staff category filters](../supabase/dashboard.md#reviewing-categories) search drafts and published records.

## Company details

The hosted profile was empty at review time. The bundled fallback uses the office address and three telephone numbers from page 12. Separate alternate numbers with a slash in **Other phones** to create individual call links. The office photo caption and copy button follow the saved address.

Confirm the WhatsApp number ending in **78217** separately from the alternate phone ending in **78210**. The enquiry and HR inboxes remain the defaults. Confirm whether to list a separate testing inbox, and verify the Maps pin and LinkedIn page. Keep `frontend/src/data/site.json` in sync with the confirmed details. Saving in the staff portal publishes the company profile immediately.

## Private draft cleanup

The staging update removed copy-editing instructions from projects `substation-bibewadi` and `sugar-jai-hind` and equipment records `scope-trm-104` and `5kv-10kv-insulation-tester`. The service edits also removed the original protection CT and relay guarantees. Matching the original copy and revision before editing kept other fields unchanged. The follow-up scan of 139 records found no remaining flagged phrases. Company approval is still required for technical claims and public use of names and photos.

## Verification sequence

1. In staging, use **View samples** to exercise enquiries, quotations and applications with fictional details. Each test produces two message previews in the browser. These tests create no inbox entries.
2. Keep unapproved items as drafts. Saving company details or publishing listings writes to the real project and makes the record publicly readable. Save only approved details and publish at least one approved service before a hosted release.
3. Open **View published site** from the staging staff workspace. Check the **Published catalog** indicator, current listing counts and phone links. Confirm draft records stay hidden and quote buttons retain their topic.
4. Run `npm run check:launch`. It checks for published services, a saved profile when staff access is enabled and known unfinished phrases. The scan cannot validate business claims or permissions. Review empty pages and either supply approved content or leave them intentionally empty.
5. Follow the [release checklist](release.md). Keep automated delivery disabled until independently approved and tested.
