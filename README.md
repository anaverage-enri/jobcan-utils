<p align="center">
  <img src="docs/icon.svg" width="96" alt="">
</p>

<h1 align="center">Jobcan Utils</h1>

<p align="center">
  Fill a month of <a href="https://jobcan.ne.jp">Jobcan</a> attendance in one click.<br>
  A browser extension for Chrome, Firefox and Safari.
</p>

<p align="center">
  <a href="https://github.com/anaverage-enri/jobcan-utils/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/anaverage-enri/jobcan-utils/actions/workflows/ci.yml/badge.svg?branch=main"></a>
  <a href="https://github.com/anaverage-enri/jobcan-utils/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/anaverage-enri/jobcan-utils"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/github/license/anaverage-enri/jobcan-utils"></a>
</p>

![The panel above Jobcan's table, after filling a month with times that vary by up to 10 minutes](docs/panel.png)

Jobcan's **Edit Attendance** page makes you type clock-in, clock-out and break for every working day. This extension adds a panel above the table that fills them all at once, Monday to Friday. You check the result, then press Jobcan's own **Save**.

- Use the **same times every day**, or let them **vary** by up to a number of minutes you choose.
- Weekends, holidays, sent requests and times you already entered are left alone.
- Filled cells are tinted so they are easy to check, and one click undoes everything.
- It works in every language Jobcan offers, and from any time zone.
- It never saves or sends anything by itself, and it collects no data.

## Contents

- [Install](#install)
- [Use](#use)
- [Which days get filled](#which-days-get-filled)
- [Good to know](#good-to-know)
- [Privacy and permissions](#privacy-and-permissions)
- [Development](#development)
- [Disclaimer](#disclaimer)

## Install

Download the zip for your browser from the [latest release](https://github.com/anaverage-enri/jobcan-utils/releases/latest).

### Chrome, Edge, Brave or Arc

1. Unzip `jobcan-utils-<version>-chrome.zip` into a folder you will keep. The browser loads the extension from there.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and pick the folder.

To update, replace the files in that folder and press the reload button on the extension's card. Your settings are kept.

### Firefox or Zen

Firefox only keeps extensions that Mozilla has signed, and this one isn't signed yet. What you can do depends on your browser. Either way, it needs to be based on Firefox 142 or newer.

**Zen, Firefox Developer Edition, Nightly and ESR** can keep it:

1. Open `about:config` and set `xpinstall.signatures.required` to `false`. This turns off the signature check for every extension, so only install files you trust.
2. Open `about:addons`, click the gear, and choose **Install Add-on From File…**
3. Pick `jobcan-utils-<version>-firefox.zip`. There is no need to unzip it.

To update, install the new zip the same way. Your settings are kept.

**Regular Firefox** can load it until you restart the browser:

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on…** and pick `jobcan-utils-<version>-firefox.zip`.

### Safari

> [!NOTE]
> Safari support is experimental. The extension builds for Safari, but the automated tests only run in Chrome and Firefox.

1. Unzip `jobcan-utils-<version>-safari.zip`.
2. In Safari's settings, open **Advanced** and turn on **Show features for web developers**.
3. Open the **Developer** tab, click **Add Temporary Extension…** and pick the folder.
4. Turn the extension on in the **Extensions** tab, and allow it on `ssl.jobcan.jp` when Safari asks.

Safari [removes temporary extensions](https://developer.apple.com/documentation/safariservices/running-your-safari-web-extension) after 24 hours or when you quit it. Installing it for good takes an Apple Developer Program membership.

## Use

1. Click the extension's icon, or open **Clock Time Edition → Edit Attendance (By month)** in Jobcan. Pick the month you want.
2. Choose **Same times** or **Vary times**, and enter your times.
3. Press **Fill weekdays**. The panel says how many days it filled, and which ones it left alone and why.
4. Check the table, then press Jobcan's **Save**.

Pressing **Fill weekdays** again replaces what was filled before, with new times if they vary. **Undo** puts the table back to how it was.

| Setting | What it does |
|---|---|
| Clock-in, Clock-out | Times on the 24-hour clock. `09:00`, `9:00` and `0900` all work. If you finish after midnight, keep counting: `25:30` is 1:30 the next day. |
| Break | A length, such as `01:00`. Leave it blank to skip the break column. |
| Vary by | Only for **Vary times**. Each day, clock-in and clock-out each move by a random number of minutes, earlier or later, up to this many. The break stays the same. |
| Keep times already entered | Fills blank cells only. Untick it to replace the times that are there. |
| Skip days with a Holiday Type | Leaves out the days Jobcan marks in its Holiday Type column. |

Your last settings are remembered for next month.

## Which days get filled

| Row | Result |
|---|---|
| Saturday or Sunday | Never touched |
| Request already sent, or not editable | Never touched |
| Has a Holiday Type | Skipped, unless you untick the option |
| Some cells already have a time | Those are kept and only the blank cells are filled, unless you untick the option |
| Any other weekday | Filled |

## Good to know

- **Nothing is saved until you press Jobcan's Save.** If you switch months or close the page before that, the filled times are gone. Jobcan asks before it lets you leave.
- **Approved leave** is only skipped if Jobcan shows it in the Holiday Type column. Check those days before you save.
- **Some rows may stay blank on purpose.** If the new times don't fit with ones already in the row, such as a clock-in at 19:30 and a new clock-out at 18:00, the row is left alone. Jobcan saves the whole month in one go, so one impossible day could stop all of it.

## Privacy and permissions

| Permission | Why |
|---|---|
| `ssl.jobcan.jp/employee/attendance/edit` | To show the panel and fill the table. The extension doesn't run on any other page. |
| `storage` | To remember your last settings, on your device. |

There are no analytics and no network requests. What you type goes nowhere except into Jobcan's own table.

## Development

You need the Node version in [`.node-version`](.node-version).

```bash
npm install
npm run dev            # opens Chrome with the extension, and reloads it as you edit
npm run dev:firefox    # the same in Firefox
```

To use another browser, such as Zen instead of Firefox, create `web-ext.config.ts`. Git ignores it.

```ts
import { defineWebExtConfig } from 'wxt'

export default defineWebExtConfig({
  binaries: { firefox: '/Applications/Zen.app/Contents/MacOS/zen' },
})
```

| Command | What it does |
|---|---|
| `npm test` | Unit tests, on a made-up copy of Jobcan's form |
| `npm run test:browsers` | Builds the extension and runs it in real Chrome and Firefox. Run `npx puppeteer browsers install chrome firefox` once first. |
| `npm run typecheck` | Checks the types |
| `npm run build`, `build:firefox`, `build:safari` | Builds into `.output/` |
| `npm run lint:firefox` | Runs Mozilla's add-on linter on the Firefox build |
| `npm run zip` | Packages all three browsers |

### Project structure

Built with [WXT](https://wxt.dev) and TypeScript, with no UI framework.

```
src/
├── entrypoints/
│   ├── attendance.content/   The panel on the page, and its styles
│   └── background.ts         The toolbar icon
└── lib/
    ├── attendance-table.ts   Reads Jobcan's table. The only file that knows its markup.
    ├── fill.ts               The rules, filling and undo
    ├── schedule.ts           Checks the settings and works out one day's times
    ├── settings.ts           Remembered settings
    └── time.ts               Times and weekdays
tests/
├── browser/                  Runs the built extension in real browsers
└── fixtures/                 The made-up copy of Jobcan's form
```

### What to know about Jobcan's page

These aren't obvious, and getting them wrong fails silently:

- **Weekdays have to be worked out in Japan time.** Each row's ID is midnight in Japan, in Unix seconds. West of Japan that moment is still the day before, so local time would skip Mondays and fill Saturdays.
- **Every value needs a `change` event.** That runs Jobcan's own `cellBlur()`, which recalculates the row and marks it to be saved.
- **A row can be edited while its "Send Request" button is showing.** Jobcan's Save uses the same test.
- **Jobcan clears every "changed" mark when the page loads**, so the panel waits for that.
- **Browsers can put unsaved times back**, as Firefox does after a reload. Jobcan doesn't notice, so the extension tells it.

### Releasing

1. Raise the version in a pull request: `npm version minor --no-git-tag-version`.
2. After merging, wait for CI to pass on `main`, then tag that commit: `git tag v<version> && git push origin v<version>`.

The [release workflow](.github/workflows/release.yml) builds the zips and publishes the release.

## Disclaimer

This is an unofficial project. It is not affiliated with DONUTS Co. Ltd., the company behind Jobcan. If Jobcan changes its page, the extension may stop working until it is updated.

You are responsible for the attendance you submit. Check that the times match the hours you worked before you save.

## License

[MIT](LICENSE)

---

Any suggestion or contribution is welcome.
