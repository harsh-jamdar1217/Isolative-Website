# Isolative Electricals publication review

The initial hosted review found 128 drafts and no published listings. The category upgrade grouped the 26 existing service drafts and added 11 new ones. All 37 services were still private after the import. These counts are a snapshot. Use the staff overview for current draft counts and run `npm run check:launch` from `frontend` to inspect the public staging catalog. The command uses the staging project's publishable key, makes read-only requests and never signs in or sends email.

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

The eight groups after the upgrade were power transformers (6), switchgear (19), protection relays (3), motors (1), generators (1), cables (1), transformer oil (1) and solar (5). The original service descriptions and scopes were preserved. Compare them with the company profile before publishing. In particular, check **Current Ratio Test** under current transformers and **Voltage Ratio Test** under potential transformers. The [staff category filters](../supabase/dashboard.md#reviewing-categories) search drafts and published records.

## Company details

The hosted company profile was empty. The website falls back to the bundled contact details until a profile is saved. Confirm the office address, Maps pin, LinkedIn page, phone numbers and both inboxes. The alternate number ends in **78210** and the WhatsApp number ends in **78217**. They may be separate numbers. Verify each before saving. Keep the bundled fallback in sync with approved details in `frontend/src/data/site.json` for first load and network outages.

## Six drafts flagged in the initial review

The following proposed edits use the existing draft material. Confirm the engineering details before publishing. Changes in the bundled preview do not update Supabase records.

| Staff section and ID | Suggested change |
| --- | --- |
| Projects · `substation-bibewadi` | Use “132/33 kV substation pre-commissioning and electrical testing.” for **Scope of work** and clear the optional **Additional details** until verified. |
| Projects · `sugar-jai-hind` | Remove the final sentence about a future capacity update from **Additional details**. |
| Equipment · `scope-trm-104` | Replace **Technical notes** with “The Scope TRM 104 measures winding resistance across phases and tap positions.” |
| Equipment · `5kv-10kv-insulation-tester` | Replace **Technical notes** with “The test voltage depends on the asset rating and the approved test procedure.” |
| Services · `ct-excitation-knee-point` | Use “Measures knee-point voltage and magnetising current to assess the risk of current transformer saturation during faults.” for **Summary**. Replace the linearity promise under **Why it matters** with “Helps identify current transformer characteristics that may affect relay operation during faults.” |
| Services · `protection-relay-testing` | Under **Why it matters**, use “Checks relay operating times against the protection settings for the installation.” |

## Verification sequence

1. In staging, use **View samples** to exercise enquiries, quotations and applications with fictional details. Each test produces two message previews in the browser. These tests create no inbox entries.
2. Keep unapproved items as drafts. Saving company details or publishing listings writes to the real project and makes the record publicly readable. Save only approved details and publish at least one approved service before a hosted release.
3. Open **View published site** from the staging staff workspace. Check the **Published catalog** indicator, current listing counts and phone links. Confirm draft records stay hidden and quote buttons retain their topic.
4. Run `npm run check:launch`. It checks for published services, a saved profile when staff access is enabled and known unfinished phrases. The scan cannot validate business claims or permissions. Review empty pages and either supply approved content or leave them intentionally empty.
5. Follow the [release checklist](release.md). Keep automated delivery disabled until independently approved and tested.
