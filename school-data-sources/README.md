# School data sources

This folder holds files that a person adds by hand so the app's data job can read them. Right now that is one file: the A/B day schedule PDF, saved as `ab-schedule.pdf`.

You do not need to read any code to look after it. This page explains what the job does, when it needs you, and exactly what to do.

## What the job does

A GitHub Actions workflow called **Publish school data** runs once an hour on its own. It reads the school's public calendars and the announcements slides, works out which school days are A days and which are B days, and saves the results to the repository's `data` branch. The app downloads those files, so students see the right A/B day, events and announcements without an app update.

## Where the A/B day letters come from

The job tries these sources in order and uses the first one that works:

1. **The PDF in this folder** (`school-data-sources/ab-schedule.pdf`). A person downloaded it from the school, so the job trusts it most.
2. **A PDF address** set in the repository's Actions variables as `AB_SCHEDULE_PDF_URL`. Optional; most of the time it is not set.
3. **The school's A/B schedule web page.** The school's website usually blocks automated visitors, so this normally fails. That is expected.
4. **The school calendar.** A and B days alternate on every weekday that school is open. The job counts forward from the last known letter, skipping weekends, every day the district calendar marks "Schools Closed" or "No School", Memorial Day and Labor Day. It stops at the high school's last day of classes. Letters made this way are labelled `calendar` in `status.json` on the `data` branch, so the app can show them as estimated.

When a PDF works, the job still counts from the calendar as a cross-check. If the two disagree about an upcoming date, the app uses the PDF's letters and the job asks a person to check.

A PDF from an earlier school year is ignored, so a stale file left here does no harm; the job asks for the new one instead.

## When the job needs a person

The job opens a GitHub issue labelled `school-data` when any of these happens:

- The A/B letters reach fewer than 30 days ahead during the school year, or no letters exist at all.
- The schedule PDF and the school calendar disagree about upcoming dates.
- A new school year started and the job guessed its first day from the district calendar, counting that day as an A day. The guess is usually right but nobody has checked it.
- A new school year has started and the calendar does not show a first day of school, so there are no letters at all.
- The PDF in this folder could not be read.

GitHub emails the people who watch this repository when the issue opens. The issue says what is wrong and how to fix it. If the problem changes, the job adds a comment. When nothing needs a person any more, the job closes the issue by itself.

In summer the issue may appear before the school has posted next year's schedule. That is fine: leave it open and come back when the schedule is up.

## How to fix it: add the schedule PDF

1. Open https://shs.greatneck.k12.ny.us/ab-schedule in a normal web browser.
2. Download the A/B schedule PDF for the current school year (or the coming year, in summer).
3. On GitHub, open this repository, make sure the branch selector shows `master`, and open the `school-data-sources` folder.
4. Choose **Add file**, then **Upload files**. Upload the PDF and make sure it is named exactly `ab-schedule.pdf`. If an old `ab-schedule.pdf` is already there, the upload replaces it.
5. Choose **Commit directly to the `master` branch** and commit.

The next hourly run reads the new PDF. You do not need to change anything else.

## How to run the job right away

1. Open the repository's **Actions** tab.
2. Choose **Publish school data** in the list on the left.
3. Choose **Run workflow**, keep the branch as `master`, and confirm.

The run takes a minute or two. A green check means it finished. A red cross means a source failed; open the run and read the messages at the top of the summary page.
