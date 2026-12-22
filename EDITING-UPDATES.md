# How to update banners, announcements, and the calendar

Edit one file: **`updates.json`** in the main folder of this repository.

After you save that file on GitHub, every page of the site reads it. You do not need to edit the HTML pages for these day-to-day changes.

If `updates.json` is missing or has a typing mistake (a missing comma, quote, or bracket), the site keeps showing the last content that was written into the pages. Fix the file and save it again.

The Thursday 8:00 PM net reminder still turns itself on and off. You do not need to edit that each week.

## Quick rules

- Keep the quote marks and commas.
- Use `true` or `false` with no quotes for on/off switches.
- Times use this shape: `2026-12-24T06:00:00-06:00` (the `-06:00` is Central Standard Time).
- In announcement and calendar text you can use:
  - `**bold words**`
  - `` `462.700 MHz` `` for radio settings
  - `[QSL Card tab](qsl-card.html)` for a link

Do not put passwords or private account details in this file.

## New weather alert

In `alertBanner`:

1. Set `"show"` to `true`.
2. Change `"title"` (example: `⚠ Active warning:`).
3. Change `"text"` to the short banner sentence.
4. Change `"ends"` to when the banner should hide itself.
5. Update `"weatherDetails"` so the Weather page matches: `name`, `until`, and `headline`.

To turn the alert off before the end time, set `"show"` to `false`.

Example:

```json
"alertBanner": {
  "show": true,
  "title": "⚠ Active warning:",
  "text": "Winter Storm Warning — midnight Tuesday night to Thu, Dec 24, 6:00 AM CT · 3 to 7 inches of snow",
  "ends": "2026-12-24T06:00:00-06:00",
  "weatherDetails": {
    "name": "Winter Storm Warning",
    "until": "Midnight Tuesday night to 6:00 AM CST Thursday, Dec 24.",
    "headline": "Heavy snow expected. Total snow accumulations 3 to 7 inches."
  }
}
```

## Event banner

Use `eventBanner` for a one-time reminder, such as a special net, class, or public-service event. This is separate from the automatic Thursday net reminder.

1. Set `"show"` to `true`.
2. Set `"title"` and `"text"`.
3. Set `"href"` to the page the banner should open, usually `calendar.html`.
4. Optional: set `"ends"` if the banner should hide itself after a certain time.

To hide it, set `"show"` to `false`.

Example:

```json
"eventBanner": {
  "show": true,
  "title": "Event reminder:",
  "text": "Antenna-building class this Saturday at 10:00 AM — all members welcome.",
  "href": "calendar.html",
  "ends": "2027-03-14T12:00:00-05:00"
}
```

## Announcement

Announcements appear on the About page. Each item has:

- `when` — the date or “Every Thursday”
- `title` — the heading
- `paragraphs` — one or more sentences
- `largeText` — optional; set to `true` for the nightly QSL log

To replace last night’s QSL log, edit the first announcement. To add news, copy an existing announcement, paste it in the list, and change the words.

Example:

```json
{
  "when": "Tuesday, Dec 22, 2026",
  "title": "Yesterday's QSL log",
  "largeText": true,
  "paragraphs": [
    "**2 contacts logged**",
    "Log your call on the [QSL Card tab](qsl-card.html) and your contact could be on tomorrow's list!"
  ]
}
```

## Calendar entry

Calendar events are in three lists:

- `standing` — weekly net and monthly siren validation
- `ares` — dated ARES races and public-service events
- `comingSoon` — events with no firm date yet

Each event has:

- `dateTop` — small line on the date tile, such as `Jan 2027` or `Every`
- `dateMain` — big line, such as `31` or `Thursday`
- `title`
- `details`
- `tag` — short label, such as `ARES event`
- `amberDate` — optional; set to `true` for a TBA date tile

Example of a new ARES event:

```json
{
  "dateTop": "Dec 2027",
  "dateMain": "5",
  "title": "Jingle Bell Run",
  "details": "Sunday, December 5, 2027 · Des Moines",
  "tag": "ARES event"
}
```

Paste new events into the matching list, in date order.
