# Changelog

All notable changes to this project will be documented in this file.

This project follows Semantic Versioning.

## [Unreleased]
### Added
- Add a switchable homepage test that sends a share of visitors straight to Naver booking (`_data/experiments.yml`, off by default). While it is off, links and events are unchanged.
- Add a Sinjungdong private video-watching guide with an optimized representative image and related guide links.

### Changed
- State next to the 24-hour message on the homepage that inquiries are hard to answer from 11 PM to 6 AM, and show the refund rule (100% until 2 days before, 50% the day before, none on the day) on the booking page (2026-12-28, baseline for the January 26 booking-path test).
- Booking page asks visitors to double-check the date and AM/PM before booking and to contact Naver booking inquiry before cancelling to reschedule (time mis-entry was a recurring cancellation reason).
- Mention weekday-morning 4-hour work and meetings on the homepage meeting card and on the 4-hour cards of the homepage and booking page.
- Convert the 2.2 MB hero PNG of the one-hour-before-appointment post to WebP (97 KB, JPEG for og:image) and remove two unreferenced photos (`images/10.jpeg`, `images/04.jpeg`).
- Record operator-confirmed customer access to the 32-inch movable smart TV in operations data, facilities, contact FAQ, JSON-LD, and AI-facing information.
- Booking page adapts to the visitor's purpose: `?purpose=interview|exam|study_group` shows a recommendation note, renames the hero CTA and highlights the matching duration card (2h for interview/exam, 3h for study). The hero CTA now sits above the live-status box so it is visible without scrolling on mobile.
- Add a mid-article interview practice booking block (`_includes/interview-practice-bridge.html`) to the three highest-traffic interview posts (strengths/weaknesses, interview signals, questions to ask); their existing booking links now pass `purpose=interview`.

### Fixed
- Keep the redirect-only two-hour focus post out of the homepage and blog guide lists; its raw `<!doctype html>` was shown as the card text.
- Hide the site-wide mobile sticky CTA on `/booking/`; it linked back to the same page and covered the page's own Naver booking bar.

## [1.2.0] - 2026-12-08
### Added
- Receive contact inquiries directly: new `contact-inquiry-submit` Edge Function stores them in `contact_inquiries` (service-role only) and emails the operator via Resend, replacing FormSubmit. Privacy policy processor list updated (FormSubmit → Resend).
- Add an opt-in portrait digital signage mode to the space status page for the storefront window: brand wordmark, room rental price, live availability times and an embedded Naver booking QR.
- Add a ring light and a private-use tile to the homepage amenities.
- Add verified hiring cases for November–December 2026 (AI video/competency assessments, PT and live coding interviews), each with source caveats where details are uncertain.

### Changed
- Lead the homepage hero with study/group and meeting/consultation use, keeping interview and exam preparation; CTA ids are unchanged for before/after comparison.
- Match search titles and meta descriptions to real queries on four low-CTR guides (AI competency test, TOEFL Home Edition, interview practice, interview strengths/weaknesses); on-page headlines are unchanged.
- Rank blog guide categories by booking intent first, then search interest, and refresh category ordering from booking attempts and traffic.
- Refine homepage visual hierarchy and booking flow; align 2/3/4-hour cards with 6-hour, 8-hour and custom options across home and booking pages.
- Polish purpose hubs (interview journey, meeting, study, online exam) with consistent card proportions and simpler guide links.
- Clarify search intent and booking bridges on the online aptitude and AI competency guides, and prioritise the tracked exam availability CTA.
- Pause the homepage learning action for repeat interview/presentation demand.
- Refresh the practical-guides ranking weekly from Search Console data.

### Fixed
- Let long related-section titles wrap on phones; the meeting/work series title no longer widens 11 posts beyond the screen (horizontal scroll).
- Keep Korean words intact when wrapping across the whole site (`word-break: keep-all` with `overflow-wrap: anywhere` for long unbroken strings).
- Contact page: hide the mobile sticky booking bar while the hero (with its own booking buttons) is on screen.
- Contact form: submit in-page instead of navigating to FormSubmit; on failure (e.g. FormSubmit 521 outage) keep the typed message and show Naver TalkTalk and email alternatives.
- Contact form: make phone optional, add a required personal-information consent with a privacy policy link, and disable the submit button while sending to prevent duplicate inquiries.
- Remove amenities that are not available (screen connection, whiteboard, capsule coffee) from the homepage, contact page and a seasonal guide.
- Include study and meeting category aliases when building blog guide lists.

## [1.1.8] - 2026-11-03
### Fixed
- Use sanitized first/assist/last query paths as outbound attribution fallbacks when session storage is blocked.
- Record modified and middle-click article/booking actions without blocking native navigation or redirecting the original tab.

## [1.1.7] - 2026-11-03
### Fixed
- Preserve CTA source labels as entry_source and existing query parameters through the booking hub, while keeping source as a page path for automatic ranking; carry article CTA position to the Naver outbound event.
- Use explicit exam-purpose booking links in the online aptitude and home exam guides; retain existing content and automatic guide ranking.
- Prepare attributed booking URLs before clicks so opening in a new tab preserves context.

## [1.1.6] - 2026-10-18
### Changed
- Restore the previous homepage flow by removing the added plain-text space information section between use cases and contact.

## [1.1.5] - 2026-10-18
### Changed
- Use the approved Bareunjari interview practice composite for the preparation roadmap hero, Editor’s Pick card and social previews; align dimensions, alt text and caption.

## [1.1.4] - 2026-10-12
### Changed
- Restore the original regular study guide image across article, card and social previews; align alt text and caption.

## [1.1.3] - 2026-10-12
### Changed
- Balance the nine gallery photographs with deterministic color and tonal adjustments, retaining original objects and lettering.
- Trim excess margin on three detail/night photos and serve versioned WebP files up to 1920px; keep original assets unchanged.

## [1.1.2] - 2026-10-12
### Added
- Add the new sofa lounge photograph to the homepage gallery as an optimized WebP, preserving the full portrait image in the lightbox.
- Update gallery labels from eight to nine photos.

## [1.1.1] - 2026-10-10
### Fixed
- Synchronize the customer meeting SEO description with the updated post instead of retaining the stale override.
- Update the meeting hub metadata to reflect its private conversation guidance.

## [1.1.0] - 2026-10-10
### Added
- Add private conversation examples and booking links to the meeting hub, including customer meetings, one-to-one consultations, and personal discussions.
- Clarify space rental and soundproofing expectations in the existing FAQ design.

### Changed
- Strengthen the existing customer meeting guide and its hub description around exclusive use, planned meetings, and reviewing proposals together.

## [1.0.2] - 2026-10-09
### Fixed
- Publish Naver blog updates from the hourly RSS sync using the existing validated Pages deployment workflow.
- Read a same-origin blog snapshot instead of stale third-party RSS proxies; preserve the embedded fallback.
- Refresh the Naver blog data, including the heating guide published on October 9.

## [1.0.1] - 2026-07-29
### Added
- `docs/weekly-publishing-workflow.md` with weekly cadence, publishing SOP, copy-paste article template, and weekly KPI retrospective template.
- `interview-prep-checklist.html` added as an onsite Jekyll article for interview preparation (non-Naver content).
- `_posts/2026-07-13-interview-prep-checklist-12.md` added as the first `_posts`-based onsite article.
- `study.html` added as a dedicated study-room hub page connected from the main blog guide.

### Changed
- `_includes/header.html` now supports dedicated navigation for `page_id: interview` pages.
- `_data/navigation.yml` includes `interview` navigation items and a new `blog-onsite` anchor for `blog` navigation.
- `blog.html` now contains an onsite-published article section linking to `interview-prep-checklist.html`.
- `blog.html` now auto-renders onsite articles from `site.posts` for `_posts`-based publishing.
- `_includes/header.html` and `_data/navigation.yml` now support a dedicated navigation set for post pages (`page.collection == "posts"`).
- Shared links and asset paths in `_includes/head.html`, `_includes/header.html`, and `_includes/footer.html` were made root-relative to prevent 404 issues on nested post URLs.
- `index.html` video interview panel now auto-renders related interview posts from `_posts` and links to the onsite blog list.
- Added a global breadcrumb component (`Home > ...`) via `_includes/breadcrumb.html`, rendered from `_layouts/default.html` for non-home pages.
- Breadcrumb placement moved from global header area to directly below each page hero section on key pages (`about`, `blog`, `interview`, and current `_posts` article).
- Enhanced `_posts/2026-07-13-interview-prep-checklist-12.md` with practical interview prep content including answer frameworks, common mistakes, final check routine, and 1-minute self-introduction examples.
- Expanded `_posts/2026-07-13-interview-prep-checklist-12.md` with a dedicated AI interview practice guide (practice routine, delivery tips, and self-scoring criteria).
- Improved post SEO in `_includes/head.html` with dynamic `robots`, `og:type=article` for posts, and post-specific JSON-LD include.
- Added `_includes/jsonld-post.html` for `BlogPosting` structured data on `_posts` content.
- Canonicalized `interview-prep-checklist.html` to `/posts/interview-prep-checklist/` and marked it `noindex` to reduce duplicate indexing risk.
- Study-related navigation, breadcrumbs, related-post routing, filters, and homepage cards now use `스터디룸` consistently.
- Study posts and hub copy were updated to align visible labels, category names, and SEO keywords with the `스터디룸` positioning.

## [1.0.0] - 2026-07-11
### Added
- Baseline versioning policy introduced.
- `VERSION` file added for explicit release tracking.
- `scripts/new-page.sh` workflow established for page generation.
- Data-driven navigation via `_data/navigation.yml`.

### Changed
- Project release management restarted from a clean baseline (`1.0.0`).

### Fixed
- N/A
