# CMS — shared video inventory

Inherits DESIGN.md. Owner interface is Vietnamese, separate from the Myanmar/English learner experience.

- Admin opens on Video library; Analytics and Accounts are peer destinations, not a long combined page.
- Shared inventory is the default. PT assignment is optional inside additional information. PT management
  is collapsed and labelled as preparation for a later stage. No user-facing PT selector yet.
- Primary action: Add video. Search/status filters precede responsive cards. A card shows poster, title,
  linked exercise, shared/PT attribution, readable publication status, Edit and Archive.
- Editor: title + exercise, upload or URL, preview, optional poster/PT, publication status and rights confirmation.
  New exercises require canonical muscle/equipment, level, location, counting mode, instructions and movement tags.
- Draft does not replace the current published video. Publishing updates the selected recording; archiving
  the last published recording removes that movement from new selections. The next remaining published take
  becomes active. Preserve original files and exercise/history identities. Restore by publishing again.
- Phone editor is a bottom sheet; desktop editor is a dialog. Use 48 px controls, visible focus, inline errors,
  no background autoplay, static status/success confirmation under reduced motion. Never use colour alone.
- Uploaded videos use durable server storage, MP4/WebM, maximum 150 MB. Posters: JPEG/PNG/WebP.
- Publication is an explicit owner review, not an AI approval claim; seeded content retains its provenance.
