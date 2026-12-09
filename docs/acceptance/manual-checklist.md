# Manual acceptance checklist

Start the app as described in [`startup.md`](startup.md). Use a desktop browser window; step 10 uses a narrow window. Demo password: `Listen-Demo-2026`. Mark each line ✓ or ✗ and note what you saw for every ✗.

Tested by: ______  Date: ______  Commit: ______  Browser: ______

## 1. Accounts

| # | Steps | Expected | ✓/✗ |
|---|---|---|---|
| 1.1 | Sign up with a new username, display name, email and password `Accept-Test1` | You are signed in; your display name is in the top-right menu | |
| 1.2 | Reload the page | You stay signed in | |
| 1.3 | Menu → Log out, then log in with the new username | Log out shows "Log in"/"Sign up"; logging in works | |
| 1.4 | Log in with a wrong password | "That username, email or password is not right."; you stay on the login page | |
| 1.5 | Sign up again with the same username | The username field is marked as taken | |
| 1.6 | Settings: change your display name and bio; open your profile | The profile shows the new name and bio | |

## 2. Search and albums

| # | Steps | Expected | ✓/✗ |
|---|---|---|---|
| 2.1 | Search for `Massive Attack` | Several albums with cover placeholders, year and type | |
| 2.2 | Open "Mezzanine" | Title, artist, release date, genres, community rating, MusicBrainz attribution | |
| 2.3 | Search for `zzzz-nothing` | An empty result message, no error | |

## 3. Ratings, reviews and diary (signed in as your new user)

| # | Steps | Expected | ✓/✗ |
|---|---|---|---|
| 3.1 | On "Mezzanine", choose 4.0 stars | "Your rating: 4.0 out of 5"; the community rating count goes up by one | |
| 3.2 | Write a review with a 4.5-star rating and publish it | The review page opens with your text; the album shows 4.5 as your rating | |
| 3.3 | Edit the review text and save | The new text is shown | |
| 3.4 | Try to write a second review of the same album | "You already reviewed this album" with a link to yours | |
| 3.5 | Delete the review | It disappears from the album's reviews; its old link shows "Page not found" | |
| 3.6 | On an album, "Log a listen" with a date, a note and Public | The dialog closes; the listen appears in your profile's Diary tab | |
| 3.7 | Log the same album again on another day | A second entry (re-listen) appears | |
| 3.8 | Log a listen with Private | It appears in your Diary tab marked Private | |
| 3.9 | Try a date in the future | "That day hasn't happened yet." | |

## 4. Privacy

| # | Steps | Expected | ✓/✗ |
|---|---|---|---|
| 4.1 | Open your private diary entry and copy its address | The entry opens for you | |
| 4.2 | Log out and open that address; open your profile's Diary tab | "Page not found"; only public entries are listed | |
| 4.3 | Log in as `demo_mira` and repeat 4.2 | Same as 4.2 | |
| 4.4 | Log in as `admin` and repeat 4.2 | Same as 4.2: admins cannot see private listens | |
| 4.5 | As a guest, open `/notifications` and `/settings` | You are sent to the login page; after logging in you return to the page | |

## 5. Posts, follows and interactions

| # | Steps | Expected | ✓/✗ |
|---|---|---|---|
| 5.1 | As your user, open Feed and post a text with an attached album | The post is at the top of your feed with the album link | |
| 5.2 | Open the post, edit it, save | The new text is shown | |
| 5.3 | Log in as `demo_oskar` (in a private window), open your profile and Follow | The button changes to "Following" | |
| 5.4 | As `demo_oskar`, open Feed | Your post is in his home feed | |
| 5.5 | As `demo_oskar`, like your post and comment on it | The like count and comment count go up | |
| 5.6 | As `demo_oskar`, open your post's edit address (`/posts/<id>/edit`) | "Only the author can edit a post." | |
| 5.7 | As `demo_oskar`, unfollow you and open Feed | Your new posts no longer appear in his feed | |
| 5.8 | As a guest, open Explore | Public activity from everyone; likes and comments ask you to log in | |

## 6. Notifications

| # | Steps | Expected | ✓/✗ |
|---|---|---|---|
| 6.1 | As your user (after 5.5), look at the Notifications link | It shows the unread count (at least 3: follow, like, comment) | |
| 6.2 | Open Notifications | Follow, like and comment rows marked "New" | |
| 6.3 | Mark one as read | The unread count drops by one | |
| 6.4 | Open a comment notification | It leads to the post and the comment | |
| 6.5 | Mark all as read | "Marked everything up to now as read."; the count disappears | |

## 7. Admin moderation (log in as `admin`)

| # | Steps | Expected | ✓/✗ |
|---|---|---|---|
| 7.1 | Open your user's post, choose Hide, try to confirm without a reason | "Give a reason before continuing." | |
| 7.2 | Hide it with a reason | "Hidden by a moderator: <reason>" is shown to the admin | |
| 7.3 | As `demo_oskar` or a guest, open the post | "Page not found"; it is gone from feeds | |
| 7.4 | As admin, Restore it | The post is visible again to everyone | |
| 7.5 | Admin → Content log | The hide and restore are listed with the reason | |
| 7.6 | Admin → Users, filter by your username, Block with a reason | "Blocked @… Their sessions were ended." | |
| 7.7 | In the window where your user was signed in, reload | You are signed out; logging in says "This account is blocked." | |
| 7.8 | As a guest, open your user's profile | "Page not found" (may take a few seconds) | |
| 7.9 | As admin, filter Status = Blocked and Unblock | "Unblocked @…"; your user can log in again | |
| 7.10 | Admin → Account log | Block and unblock are listed | |
| 7.11 | As `demo_mira`, open `/admin/users` | "You don't have permission" | |

## 8. Demo data

| # | Steps | Expected | ✓/✗ |
|---|---|---|---|
| 8.1 | Log in as `demo_oskar`, open Feed | Posts, reviews, ratings and listens from the other demo users | |
| 8.2 | Log in as `demo_mira`, open Notifications | Likes, comments and follows from other demo users | |
| 8.3 | Open `/u/demo_sofia/diary` as a guest | Only her public listen ("Finally clicked.") | |

## 9. Keyboard

| # | Steps | Expected | ✓/✗ |
|---|---|---|---|
| 9.1 | On any page press Tab once, then Enter | "Skip to main content" appears first and moves focus to the page | |
| 9.2 | On an album, Tab to "Log a listen", press Enter, Tab around, press Escape | Focus stays in the dialog; Escape closes it and returns to the button | |
| 9.3 | Tab to the rating and use the arrow keys | The rating changes in half-star steps | |

## 10. Narrow screen

| # | Steps | Expected | ✓/✗ |
|---|---|---|---|
| 10.1 | Make the window phone-sized (or use the browser's device mode) | A bottom bar with Feed, Search, Log, Notifications, Profile; no sideways scrolling | |
| 10.2 | Open an album and "Log a listen" | The dialog fits the screen and its buttons can be reached | |

## 11. People, artists and rankings (added 2026-12-04)

| # | Steps | Expected | ✓/✗ |
|---|---|---|---|
| 11.1 | Search, choose "People", type `demo` | A paginated list of demo users with avatar, display name and `@username`; no email | |
| 11.2 | Open a person from the list | Their profile page opens | |
| 11.3 | People tab with `d` only, then with a name nobody has | "Type at least 2 characters." hint, then "No people found"; no error | |
| 11.4 | As `admin`, block a demo user, then search for them as a guest and as `admin` | The guest does not see them; `admin` sees them with a "Blocked" label (unblock afterwards) | |
| 11.5 | Open "Mezzanine", click "Massive Attack" in the credit | The artist page lists its Albums and EPs in the local catalog, oldest first, with "View on MusicBrainz" and the MusicBrainz attribution | |
| 11.6 | Click an album on the artist page, then go back | The album page opens; back returns to the artist page | |
| 11.7 | Open `/artists/00000000-0000-0000-0000-000000000000` | The "page not found" view | |
| 11.8 | On Discover, choose "Top rated", then "Popular", then press Back | Top rated lists only rated albums by average (hint about the simple average); Popular is unchanged; Back returns to Top rated | |
| 11.9 | Repeat 11.1, 11.5 and 11.8 in a phone-sized window | No sideways scrolling | |

## 12. New-follower email through Amazon SES (optional, needs the author's SES sandbox)

Run only with the setup in the README section "Email through Amazon SES (optional)". Write no address, credential or region-specific identifier on this sheet; use placeholders such as `demo-recipient@example.com`. *Evidence (author's decision 2026‑12‑08):* a screenshot of the received message with the address hidden, and an anonymised record of the send (job status, time, attempt). A SES message id is recorded only if the SMTP reply provided one. The demonstration account is registered by hand through the UI.

| # | Steps | Expected | ✓/✗ |
|---|---|---|---|
| 12.1 | Start with `NOTIF_EMAIL_ENABLED=false` (the default) and follow someone | In-app notification as before; `/health/ready` of notification is 200; no email | |
| 12.2 | Enable the channel, restart `notification`, and as another user follow the demonstration account | In-app notification as before; the job in `email_jobs` becomes `sent` (**accepted by SES**); `provider_message_id` is filled only if the SMTP reply provided one | |
| 12.3 | Open the demonstration mailbox | The message "… started following you" with the follower's profile link is there (**seen in the mailbox**; record separately from 12.2) | |
| 12.4 | Follow a second account whose address is not on the allow-list | In-app notification; the job is `skipped` with `recipient_not_allowed`; no message anywhere | |
| 12.5 | Set a wrong `NOTIF_SES_SMTP_PASSWORD`, restart, follow the demonstration account from a third user | In-app notification still appears; the job is `failed` with `smtp_535`; logs show no address or password | |
| 12.6 | *(added 2026‑12‑09)* As the demonstration account, turn off "Email me when someone follows me" in Settings, then follow it from a fourth user; turn it on again | In-app notification appears; the job is `skipped` with `recipient_opted_out`; no message arrives. After turning it on, only later follows are emailed | |

## Notes

Known limitations to expect, not defects: no cover art in offline mode; no favourites, comment replies or role changes; artist pages list only albums already in the local catalog; notifications and blocks arrive after a short delay; email is off by default and, when enabled, goes only to allowed addresses. *(Before 2026‑12‑04 this line also listed user search and artist pages as missing.)* See `docs/evaluation/acceptance.md` for the full list. User search, artist pages and the new‑follower email are planned for the target version (`docs/planned-features.md`); this checklist will get steps for them once they are built. *Note (2026‑12‑03):* the planned steps are user search and the artist page (`planned-features.md` §2.5, §3.6) and an SES sandbox demonstration of the email (`planned-features.md` §1.6) that records separately "accepted by SES" and "seen in the mailbox", plus a non‑allowed recipient, an SES error and a start without SES. *Update (2026‑12‑04):* the steps now exist in §11 below; the user search, artist page and ranking steps were exercised by the browser suite, and the SES steps have not been run.
