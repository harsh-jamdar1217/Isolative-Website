# Website library and public images

This feature is disabled by default. The hosted project has the media migration, public bucket and 96 draft entries. No live bucket, user or publication is required to run the isolated tests.

[Website library](../docs/design/staff-library.jpg) · [Mobile library](../docs/design/staff-library-mobile.jpg) · [Equipment editor](../docs/design/staff-equipment.jpg)

## Editorial workflow

Sign in at `/admin` with a site editor account and open **Website library**. Select a section and choose an existing card or create an entry. Use a permanent lowercase ID, a name and a display order. Smaller order numbers appear first unless the visitor selects a different sort. Saving a draft hides the entire entry from the public list. Editing and saving a published entry updates the published version directly. There is no separate pending copy.

| Section | Public result |
| --- | --- |
| Projects | Category, client, location, capacity and scope in the project list and detail view. The photo appears in the detail view. |
| Equipment | Instrument photo, manufacturer, purpose, applications and supported tests. |
| Client logos | The homepage uses your selected logo first, then the company profile logo matched by name, then the client name. Removing an upload restores the matching profile logo. Unpublish the client to hide its card. Confirm permission before publishing either. |
| Industries | Industry image, capabilities, equipment and associated project information. |
| Page banners | Heading, short label, introduction and optional background on About, Services, Equipment, Industries, Projects, Careers and Contact. One override per page. Withdraw it to restore the bundled header. |

Open **Services** to change a service photo. Select a shipped image, browse existing uploads or choose a file from the device. Provide a short description for informative images. Client logos use the client name as alternative text. Page banner backgrounds are decorative.

**Anyone with an uploaded image URL can view it immediately, even on a draft.** Use approved public marketing images only. Keep CVs, customer documents, private site information and personal details out of this bucket. The editor accepts JPEG, PNG or WebP files up to 8 MiB and 32 megapixels. It previews a new WebP at most 1,920 pixels on the longest edge. Review it before selecting **Upload public image**. The bucket accepts WebP up to 2 MiB. Save the entry to associate the uploaded file.

An editor can select another image or delete an entry after confirmation. These actions preserve the file for other entries. The dashboard grants no overwrite or file deletion. For removal, an administrator must check references in both `public.services.image_url` and `public.site_entries.image_path`, replace affected references and remove the object through Storage. Public caches may retain copies.

## Future staging setup

1. Prepare the [hosted catalog](README.md) and [staff dashboard](dashboard.md) on an approved staging project with Storage enabled. Check for overlapping Storage policies and an existing bucket named `ie-public-media` before applying the [migration](migrations/20261227042117_media_and_content.sql) once. Only members of `private.site_editors` should be able to create or list objects. Public file URLs are accessible without a session.
2. From the repository root run `node supabase/content-import.mjs` to generate the ignored `supabase/content-import.sql`. The command makes no network requests. Review the SQL before running it on staging. It adds 43 projects, 16 equipment entries, 29 clients and 8 industries as drafts on an empty table. Repeating it skips existing IDs but recreates deleted seed records as drafts. Banners start with the existing website design.
3. Run the [media permission checks](tests/media.sql) on staging as one transaction. Separately verify real Storage with an approved sample image and test accounts. Verify upload and listing as an editor, rejection for sales and HR without editor rights, rejection of unsupported types and oversized files, and denial of overwrite and deletion. Check the public URL signed out.
4. For the staging frontend, configure the project URL and publishable key from the catalog guide. Set both `VITE_STAFF_PORTAL=true` and `VITE_MANAGED_CONTENT=true`. Build and apply the generated `dist/_headers` on the host. The image policy allows local blob previews and public objects in the configured project bucket. Do not expose secret keys or database credentials.
5. Review the content and rights, publish approved entries, and verify all pages signed out before enabling these flags on a public build. The website refreshes content on reload, tab return and reconnection. Empty managed collections stay empty. A failed request never switches the lists back to sample entries. Banner defaults and other static page copy still come from the frontend. Search metadata is separate.
6. For rollback, revert the frontend to an approved build. Disabling managed content restores the bundled sample lists and stops showing uploaded service images. It does not make uploaded files private or revoke database access.

## Isolated verification

With dependencies and Chromium installed, run `node tests/admin.mjs` inside `frontend`. The test uses simulated Auth, database and Storage responses, checks WebP conversion and confirmation, image reuse, editing, publishing, deletion, visibility, retry, layout and accessibility. Real permissions and delivery over the hosted network still require a staging check.
