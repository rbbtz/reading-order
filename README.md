# Reading Order

**A town has 26 PDFs and a federal accessibility deadline. Only 9 need repair first. That is about 9 hours of work instead of 74.**

**[Open the live demo](https://rbbtz.github.io/reading-order/)**

![Four trays on a blue desk sorting 26 PDFs into fix first, retire, may be excused and check by hand](docs/screenshot.png)

The town is invented. The files were built with real faults and read by this tool.

---

## The problem

State and local governments must make their websites and documents accessible. The deadline is April 26, 2027 for places with 50,000 people or more, and April 26, 2028 for smaller ones and special districts. The Justice Department [extended both by a year](https://www.federalregister.gov/documents/2026/04/20/2026-07663/extension-of-compliance-dates-for-nondiscrimination-on-the-basis-of-disability-accessibility-of-web) in April 2026.

A city site can hold thousands of PDFs. Checkers list the faults in each one. They do not say which files to fix, which to take down and [which the rule may excuse](https://www.ala.org/accessibility/ada-rule-exceptions).

## Who it is for

**Primary user:** the web manager or clerk in a small public office.

**Job to be done:** with a few hours a week and a date coming, tell me which files to fix first and whether I will finish.

## What it does

| Pile | What goes in it |
|---|---|
| Fix first | Forms and files people need to get a service |
| Retire | Files with a newer edition already posted |
| May be excused | Older files that are not part of a current service |
| Check by hand | Files where a machine has found all it can |

It also estimates the hours, sets them against the deadline and makes a worklist to download. You can overrule the sorting on any file.

For a whole website:

```
node bin/reading-order.js ./pdfs report.csv
```

## How it works

[`src/pdf.js`](src/pdf.js) reads each PDF directly in the browser. It looks for tags, a title, a language, image descriptions, form field labels, headings, table headers and pages that are only a scan. On the 21 PDFs I compared, it agreed with pikepdf, an established PDF library.

[`src/triage.js`](src/triage.js) does the sorting. It looks at whether the file is a form, when it was made and whether its name looks like a service or an older edition.

## Why it looks this way

The page is a clerk's desk with four trays. Sorting paper into piles is a job this reader already knows. The typeface is Lexend, which was designed to be easier to read.

The colors come from one set in _A Dictionary of Color Combinations_, which Sanzo Wada began in the 1930s. Every project of mine uses the same set.

## Limits

- **A machine cannot finish this work.** It can find a missing description. It cannot tell whether a description is any good or the reading order makes sense.
- The sorting uses file names and dates, so it will be wrong sometimes. "May be excused" means ask, not skip.
- An excused file still has to be made accessible when someone asks for it.
- The repair times are my guesses. You can change them on the page.
- This is a way to plan the work, not legal advice.

## How I would measure it

These are proposed measures. The project has not been tested with users yet.

- **Outcome:** share of service documents a screen reader user can complete
- **Leading signal:** service files repaired each week, against the pace the deadline needs
- **Guardrail:** files marked excused that someone later asks for

## Run it

Download the folder and open `index.html`. There is nothing to install. Run the tests with Node 20 or later:

```
npm test
```

## About

I'm [Rob Betz](https://github.com/rbbtz), a product manager in Brooklyn. This is an independent project and is not connected to any government.

MIT License.
