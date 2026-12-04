// Run with:  node tests/csv.test.js
const assert = require("assert");
const { parseCSV, parseDate, messagesFromCSV, hebrewNumeral, weatherInfo, stripLinks } = require("../app.js");

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log("ok -", name);
}

test("quoted field with comma, escaped quotes and a line break", () => {
  const csv =
    'תאריך,כותרת,הודעה,חשוב,עד תאריך\r\n' +
    '01/12/2026,"מים, חשמל","הודעה עם ""מירכאות"", פסיק\nושורה שנייה",כן,\r\n';
  const rows = parseCSV(csv);
  assert.strictEqual(rows.length, 2);
  assert.deepStrictEqual(rows[1], [
    "01/12/2026",
    "מים, חשמל",
    'הודעה עם "מירכאות", פסיק\nושורה שנייה',
    "כן",
    ""
  ]);
});

test("BOM, LF endings and no trailing newline", () => {
  const rows = parseCSV('﻿a,b\n1,"2\r\n3"');
  assert.deepStrictEqual(rows, [["a", "b"], ["1", "2\r\n3"]]);
});

test("empty fields are kept", () => {
  assert.deepStrictEqual(parseCSV(",,\n"), [["", "", ""]]);
});

test("parseDate", () => {
  assert.strictEqual(parseDate("05/12/2026").getTime(), new Date(2026, 11, 5).getTime());
  assert.strictEqual(parseDate("5.1.27").getTime(), new Date(2027, 0, 5).getTime());
  assert.strictEqual(parseDate("2026-12-05").getTime(), new Date(2026, 11, 5).getTime());
  assert.strictEqual(parseDate("31/02/2026"), null);
  assert.strictEqual(parseDate(""), null);
});

test("messages: drops expired and empty rows, important first, then newest", () => {
  const now = new Date(2026, 11, 1, 12, 0);
  const csv = [
    "תאריך,כותרת,הודעה,חשוב,עד תאריך",
    "20/11/2026,ישנה,הודעה ישנה,,",
    "28/11/2026,חדשה,הודעה חדשה,,",
    "10/11/2026,חשובה,\"שימו לב, \"\"חשוב\"\"\nמאוד\",כן,",
    "29/11/2026,פגה,זו כבר פגה,,30/11/2026",
    "29/11/2026,היום אחרון,עדיין מוצגת היום,,01/12/2026",
    ",,,,",
    "01/12/2026,,,כן,"
  ].join("\r\n");
  const list = messagesFromCSV(csv, now);
  assert.deepStrictEqual(list.map((m) => m.title), ["חשובה", "היום אחרון", "חדשה", "ישנה"]);
  assert.strictEqual(list[0].important, true);
  assert.strictEqual(list[0].body, 'שימו לב, "חשוב"\nמאוד');
  assert.strictEqual(list[0].date, "10/11/2026");
});

test("headers in a different column order", () => {
  const csv = "כותרת,חשוב,הודעה,תאריך\nא,כן,גוף,01/12/2026\n";
  const list = messagesFromCSV(csv, new Date(2026, 11, 1));
  assert.strictEqual(list[0].title, "א");
  assert.strictEqual(list[0].body, "גוף");
  assert.strictEqual(list[0].important, true);
});

test("hebrew numerals", () => {
  assert.strictEqual(hebrewNumeral(1), "א׳");
  assert.strictEqual(hebrewNumeral(15), "ט״ו");
  assert.strictEqual(hebrewNumeral(16), "ט״ז");
  assert.strictEqual(hebrewNumeral(5787), "תשפ״ז");
});

test("weather codes", () => {
  assert.strictEqual(weatherInfo(0, 1).text, "בהיר");
  assert.strictEqual(weatherInfo(61, 1).text, "גשם");
  assert.strictEqual(weatherInfo(0, 0).icon, "moon");
});

test("telegram posts lose link lines and the channel footer", () => {
  const post = [
    "אירועי חנוכה ברחובות!",
    "פרטים נוספים בקישור https://www.rehovot.muni.il/1628/ ותודה",
    "לחוברת האירועים המלאה >>> https://www.calameo.com/read/0065",
    "להרשמה מראש >>  https://www.rehovot.muni.il/1628/",
    "https://www.facebook.com/share/r/1DEjyu5GtE/",
    "",
    "חג שמח!",
    "",
    "🚨 לקבלת עדכוני חירום ברחובות, הצטרפו לקבוצה השקטה >> https://did.li/9dqDN",
    "",
    "📢 כל מה שקורה ברחובות - בקבוצות השקטות לבחירתך 👈🏼 ב\"מידע'לה\" >> https://did.li/ubFOf",
  ].join("\n");
  assert.strictEqual(stripLinks(post), "אירועי חנוכה ברחובות!\nפרטים נוספים בקישור  ותודה\n\nחג שמח!");
});

console.log(`\n${passed} tests passed`);
