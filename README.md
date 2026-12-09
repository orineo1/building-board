# Building Notice Board 📋

A web page shown on the TV (or tablet) in the building lobby. It shows:

1. **Messages from the building committee**: edited in an ordinary Google Sheet, no GitHub account needed.
2. **Today's weather in Rehovot**: temperature, description, high and low, and chance of rain.
3. **City updates** from the municipality's Telegram channel ([t.me/rehovotinfo](https://t.me/rehovotinfo)): the latest posts, one at a time, in a box under the weather.
4. **News headlines from Israel** (Google News Israel): in a scrolling ticker along the bottom of the screen.
5. **A QR code for reporting a fault** ("תקלה בבניין?"), at the top of the screen. Residents scan it with their phone to open a service call with the maintenance company.
6. **Shabbat times and holidays**, at the top of the screen: Shabbat entry and exit times for Rehovot (on Friday and Saturday only) and the parasha; on Hanukkah a menorah with tonight's candles and the lighting time; on other holidays a drawing and greeting (sukkah, matzah, mask and so on), with candle-lighting time on a holiday eve and the time the holiday ends.
7. **A clock and today's date**: both Gregorian and Hebrew.

The page itself is in Hebrew and reads right to left.

The screen updates itself every 10 minutes and reloads itself once a day. If one of the sources is briefly unavailable, the last data received stays on screen, so the screen is never blank.

> **The initial setup is done only once** (sections 1–3). After that, all day-to-day work happens in the sheet only (section 4).

---

## 1. Turning on the website (GitHub Pages)

This is done once, by whoever manages the repository on GitHub.

1. Open the repository page on GitHub.
2. Click **Settings** in the repository's top menu.
3. In the side menu, choose **Pages**.
4. Under **Build and deployment** › **Source**, choose **Deploy from a branch**.
5. Under **Branch**, choose **main** and the folder **/ (root)**, then click **Save**.
6. Wait a minute or two and refresh the page. At the top of the Pages page you will see **"Your site is live at …"** with the site address, for example:
   `https://your-username.github.io/building-board/`

   This is the address you open on the lobby screen. Keep it somewhere handy.

---

## 2. Creating the messages sheet in Google Sheets

1. Go to [Google Sheets](https://sheets.google.com) and create a new, blank spreadsheet. You can name it, for example, "Committee messages".
2. In the first row, type exactly these headers, one per cell, from A to E. They must stay in Hebrew:

   | A | B | C | D | E |
   |---|---|---|---|---|
   | תאריך | כותרת | הודעה | חשוב | עד תאריך |

   ⚠️ The headers must be written **exactly** like this, because the screen uses them to know what each column is.

3. Each message is one row. A filled example row:

   | תאריך | כותרת | הודעה | חשוב | עד תאריך |
   |---|---|---|---|---|
   | 01/12/2026 | הפסקת מים | ביום חמישי בין 9:00 ל-13:00 לא יהיו מים בבניין, עקב תיקון צנרת. | כן | 03/12/2026 |

   What each column means:
   - **תאריך** (date): the date of the message, as day/month/year (for example `01/12/2026`). Newer messages appear higher up.
   - **כותרת** (title): a short title, shown in large letters.
   - **הודעה** (message): the full text. Commas, quotation marks and several lines are all fine (on a computer, press Ctrl+Enter inside the cell to start a new line).
   - **חשוב** (important): write `כן` ("yes") to highlight the message in yellow and show it first. Otherwise leave it empty.
   - **עד תאריך** (until date): optional. If you fill in a date, the message is shown until the end of that day and then disappears by itself.

   **Shortcut:** download the ready-made example file [examples/messages-example.csv](examples/messages-example.csv) (14 example messages) and load it with **File › Import › Upload** › *Replace current sheet*, with conversion of text to numbers and dates turned off. Then edit or delete the examples.

4. **Set the region (important for dates):** in the menu **File › Settings**, set **Locale** to **Israel** and save. This keeps dates in day/month/year order rather than the American month/day order.

---

## 3. Publishing the sheet as CSV and connecting it to the site

### a. Getting the link from Google Sheets

1. In the sheet, choose **File › Share › Publish to web**.
2. In the window that opens:
   - In the first list, choose the sheet (tab) that holds the messages, for example **Sheet1**.
   - In the second list, choose **Comma-separated values (.csv)**.
3. Click **Publish** and confirm.
4. Copy the link that appears. It looks roughly like this:
   `https://docs.google.com/spreadsheets/d/e/2PACX-…/pub?gid=0&single=true&output=csv`

> 💡 Publishing lets anyone who has the link **read** the messages (like a notice in the lobby), but **not edit** them. Don't put private information in the sheet (phone numbers, residents' outstanding payments and so on).

### b. Pasting the link into config.js (on the GitHub website)

1. On the repository page on GitHub, click the file **config.js**.
2. Click the pencil icon ✏️ (**Edit this file**) at the top of the file.
3. Find this line:
   ```js
   messagesCsvUrl: "",
   ```
   and paste the link **between the two quotation marks**, like this:
   ```js
   messagesCsvUrl: "https://docs.google.com/spreadsheets/d/e/2PACX-…/output=csv",
   ```
   ⚠️ Don't delete the quotation marks or the comma at the end of the line.
4. In the same file you can also change **buildingName**, the building name shown at the top of the screen.
5. Click **Commit changes…** and then **Commit changes** again to confirm.
6. After a minute or two the site updates. The lobby screen picks up the change by itself at its daily reload, or right away if you refresh it.

While the link is empty, the screen shows 3 example messages and a small note explaining how to connect the sheet.

**Other settings in config.js** (usually there is no need to change them):

| Setting | What it does |
|---|---|
| `theme` | The day design: `fresh` (green), `light`, `warm`, `stone` or `dark` |
| `nightTheme`, `nightFrom`, `nightTo` | The design used at night and its hours (default: `dark` from 23 to 6). `nightTheme: ""` = the same design all day |
| `jewishCalendar` | `true` = show Shabbat times (Friday and Saturday) and holidays at the top. `false` = hide them |
| `serviceQrUrl` | The link inside the QR code for fault reports. Leave it empty (`""`) to remove the QR box |
| `serviceQrTitle`, `serviceQrText` | The two lines of text beside the QR code. Leave both empty (`""`) to show only the code |
| `weather` | The city and its location (latitude/longitude) for the forecast |
| `newsRssUrl` | The address of the news feed (RSS). Default: Google News Israel |
| `newsSourceName` | The text on the red label of the news ticker |
| `newsFallbackRssUrl`, `newsFallbackSourceName` | A second feed (and its label) shown when the main feed has no headlines, e.g. on a quiet day for local news |
| `telegramChannel` | The public Telegram channel for the "עדכוני העירייה" box (the name after `t.me/`). Default: `rehovotinfo`. Leave it empty (`""`) to remove the box |
| `cityUpdatesTitle` | The title of that box |
| `newsLocalRssUrl`, `newsLocalTag`, `newsLocalCount` | Local headlines mixed into the ticker, each with a small tag (default: this week's Rehovot news, tag "רחובות", up to 4). Empty address = national news only |
| `newsBlockedSources` | News sites never shown in the ticker, by the name at the end of the headline. Default: `["הארץ"]` |
| `newsCount` | How many news headlines to show (default: 8) |
| `refreshMinutes` | How often, in minutes, to refresh the data (default: 10) |
| `reloadPageMinutes` | Reload the whole page every this many minutes (for example `60`). `0` = only once a day, after 03:00 (default) |

---

## 4. Adding, editing or removing a message

**There is no need to go to GitHub at all.** Work in the sheet only:

- **New message**: add a new row anywhere in the sheet. The order on screen is set by "חשוב" (important) and by date.
- **Edit**: change the text in the cell.
- **Remove**: delete the row, or fill in **עד תאריך** (until date) so it disappears by itself.
- **Highlight**: write `כן` in the **חשוב** (important) column.

Google saves changes automatically. **The lobby screen updates within about 10 minutes** (sometimes a little longer, because Google refreshes the published version every few minutes).

If there are more messages than fit on the screen, they scroll slowly down and then return to the top.

---

## 5. Who gets edit access to the sheet

- Click **Share** in the top corner of the sheet.
- Add **only committee members**, by their email address, with **Editor** access.
- Do **not** choose "Anyone with the link can edit". Anyone who can edit the sheet can change what appears on the lobby screen.
- Residents don't need access to the sheet: they see the messages on the screen.

---

## 6. Showing the page full screen on the lobby TV or tablet

**On a computer connected to the TV (Chrome or Edge):**
1. Open the site address (from section 1).
2. Press **F11** for full screen. Press F11 again to leave full screen.

**Kiosk mode (opens full screen by itself; recommended for a dedicated lobby computer):**
Create a shortcut to Chrome and add this to the end of its **Target** field:
```
--kiosk https://your-username.github.io/building-board/
```
You can put the shortcut in the Windows **Startup** folder so the board opens by itself when the computer turns on. To leave kiosk mode, press Alt+F4.

**On a tablet (Android / iPad):**
1. Open the address in the browser.
2. In the browser menu, choose **Add to Home Screen**, and open the board from the icon it creates (it then opens almost full screen).
3. In the settings, turn off **automatic screen lock** and keep the tablet plugged in.
   - On an iPad you can also use **Guided Access** to lock the screen to the board.

**On a smart TV:** open the address in the TV's browser and choose full screen in its menu.

---

## Frequently asked questions

**The messages don't update.**
Check that the sheet is still published (File › Share › Publish to web), that the link in config.js ends with `output=csv`, and that the headers in the first row are written exactly as in section 2. Remember that updates take up to about 10 minutes.

**The "עד תאריך" (until date) column doesn't work.**
Make sure the date is written as day/month/year (`15/12/2026`) and that the sheet's locale is set to Israel (section 2, step 4).

**The "עדכוני העירייה" box disappeared.**
It is hidden when the channel has had no posts in the last 2 weeks, or when the outside service that reads it has never answered. Otherwise the last posts received stay on screen.

**The news ticker disappeared.**
The news comes through a free outside service. If it's unavailable, the ticker is hidden until the service is back. The rest of the screen keeps working as usual.

---

### For technical people

- A static site (HTML, CSS, JS) with no build step and no server. All settings are in `config.js`.
- Weather: [Open-Meteo](https://open-meteo.com) (free, no API key). News: the Google News Israel RSS feed through `api.rss2json.com`, falling back to `api.allorigins.win` if that fails. City updates: the Telegram channel as RSS via RSSHub (`rsshub.app`) through `api.rss2json.com`, falling back to the public `t.me/s/<channel>` page through `api.allorigins.win`.
- The last good data is saved in localStorage, so even after a reload with no network the screen is never blank.
- The QR code is drawn in the browser by `vendor/qrcode.js` ([qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator), MIT licence), so it needs no outside service.
- Shabbat and holiday times: [Hebcal](https://www.hebcal.com) (free, no API key), for the location in `weather`.
- Tests for the CSV parser: `node tests/csv.test.js`
