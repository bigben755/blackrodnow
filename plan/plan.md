# Blackrod Now — Admin controls, easier org claiming, newsletter clarity & tidy org pages

Four improvements to how organisations are managed and shown on Blackrod Now: admins can
remove organisations, claiming your organisation becomes a simple reviewed request, the
newsletter sign-up clearly explains how favouriting works, and finished events tidy
themselves away on organisation pages.

## Who it's for
- **Residents** browsing the site and signing up for the weekly digest.
- **Organisation admins** who want to claim and manage their own page.
- **The super admin** (you) who moderates organisations and approves claims.

## Core features and experience

### 1. Admin can remove an organisation (two ways)
In the admin organisations area, each organisation gets two actions:
- **Hide (reversible):** the organisation and everything it shows publicly (its events and
  listings) disappear from the live site immediately, but it stays in the admin area marked
  "Hidden" with a **Restore** button to bring it back.
- **Delete permanently:** the organisation and all of its events, claim records and
  uploaded documents/images are erased for good. This cannot be undone, so it asks you to
  confirm by typing the organisation's name first.
Both actions are available only to the super admin.

### 2. Easier organisation claiming (reviewed by you, no code to chase)
Claiming a page becomes a short, friendly request instead of a verification-code hurdle:
- The person clicks **Claim this page**, enters their name, email, phone and a short note
  about their connection to the organisation, and submits.
- The request lands in your **admin claims queue** with all their details. You approve or
  decline it.
- On approval, the claimant automatically receives an email with a clear
  **"set your password and sign in"** link, so they can start managing their page straight
  away — no guessing which email or login to use (the confusion Anna hit).
- The claim page gets plain guidance explaining what happens next.

### 3. Newsletter sign-up explains favouriting (and it reliably works)
- The weekly-digest sign-up clearly states that **favouriting (following) an organisation
  means its events appear in your weekly newsletter**, and the follow/heart control says the
  same.
- Favouriting now reliably feeds the digest: if someone favourites an organisation **after**
  they've already subscribed, their newsletter updates automatically (today it only picks up
  follows made before subscribing).

### 4. Finished events tidy away on organisation pages
- On an organisation's public page, **upcoming events show first**, and events that have
  already finished move into an expandable **"Past events"** section that's collapsed by
  default (and hidden entirely when there are none). For repeating events, past dates fold
  away while future dates stay in the upcoming list.

## User flow
- **Removing an org:** Admin → Organisations → choose Hide (reversible) or Delete
  permanently → confirm → the public site updates immediately.
- **Claiming an org:** Visitor opens an organisation page → Claim this page → fills the short
  form → sees a "we'll review and email you" confirmation → you approve in the claims queue →
  they get a set-password link and sign in to manage the page.
- **Newsletter:** Visitor favourites organisations → sign-up block explains these will appear
  in their digest → they subscribe → the Friday digest features those organisations' events;
  favouriting more later keeps updating it.
- **Org page events:** Visitor sees current/upcoming events; can expand "Past events" to see
  what the group has run before.

## UI/UX feel
Consistent with the current Blackrod Now admin and public styling. Destructive actions look
and feel distinct (clear warning styling and a typed confirmation for permanent delete).
Claiming feels welcoming and reassuring rather than like a security gate. Past-events
collapsing is quiet and unobtrusive.

## Implementation phases

### Phase 1 — built now (all four asks)
- Admin **Hide/Restore** and **Delete permanently** for organisations (with cascade to their
  events/listings/claims/uploads and a typed confirmation for permanent delete).
- Reviewed claim flow: simple request form → admin claims queue → approve → set-password/sign-in
  email for the new org admin; declined requests notify the claimant.
- Newsletter sign-up and follow control copy explaining favourites → digest, plus
  auto-updating a subscriber's followed organisations when they favourite after subscribing.
- Organisation pages split events into upcoming and a collapsed "Past events" section.

### Phase 2 — later
- Bulk admin actions (hide/restore/delete several organisations at once) and merging duplicate
  organisations.
- Approved org admins can invite their own additional team members.
- A "what your next digest will contain" preview for subscribers, and a follow prompt inside
  the emails.

### Phase 3 — later
- Optional self-service claim verification (e.g. via the organisation's official website or
  social account) to reduce manual approvals.
- A richer per-organisation "past events" archive with photos and recaps.
- Automatic flagging/auto-hiding of long-dormant organisations.

## Assumptions
- Hiding an organisation also hides its events and listings from the public site; restoring
  brings them back. Permanent delete removes the organisation and all its events, claim
  records and uploaded documents/images irreversibly.
- Permanent delete and hide, and claim approval/decline, are super-admin only; residents'
  anonymous browsing and favouriting are unchanged.
- With "always admin-approved" claiming, there is no automatic email code; every claim is
  reviewed by you, and approval is what grants the claimant management access.
- The approval email's set-password link is time-limited and single-use.
- "Past" means the event's end time is in the past (UK local time). The Past events section
  is collapsed by default and omitted when empty.
- The newsletter copy change applies to the main sign-up block (and the follow control);
  matching of later favourites to an existing subscriber is done via their device/subscription
  on this site.
- These changes are made in preview and reach the live site only after a redeploy (and are
  saved to the code repository only via Save to GitHub).
