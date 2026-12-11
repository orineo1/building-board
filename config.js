/*
 * ============================================================
 *  הגדרות לוח המודעות של הבניין
 *  זה הקובץ היחיד שצריך לערוך.
 *  משנים רק את מה שבין המירכאות "..." או את המספרים.
 *  שימו לב לא למחוק פסיקים או מירכאות.
 * ============================================================
 */
const CONFIG = {
  // עיצוב המסך: "dark" (כהה), "light" (בהיר ונקי), "fresh" (טורקיז-ירוק), "warm" (חם), "stone" (אבן ופליז)
  theme: "fresh",

  // עיצוב לילה: בין השעות האלה המסך עובר לעיצוב כהה (קל לעיניים ושומר על המסך).
  // nightTheme ריק ("") = בלי מעבר, אותו עיצוב כל היום.
  nightTheme: "dark",
  nightFrom: 23,
  nightTo: 6,

  // שם הבניין – מוצג בראש המסך
  buildingName: "לוח מודעות - פלדי 1",

  // הקישור לגיליון ההודעות (Google Sheets) בפורמט CSV.
  // מקבלים אותו ב: קובץ > שיתוף > פרסום באינטרנט > CSV
  // כל עוד הקישור ריק, יוצגו הודעות לדוגמה.
  messagesCsvUrl: "https://docs.google.com/spreadsheets/d/e/2PACX-1vQtnEEJqwseucAhM87UrxKru4F_ONHrCiOZAuQDcHT1UHDJsUMpFQ9LwfNXCBuX9Po0EnuxaE3OjMpR/pub?gid=1482648048&single=true&output=csv",

  // זמני שבת (מוצגים רק בשישי ובשבת) וחגים – למשל חנוכייה בחנוכה. false = בלי.
  jewishCalendar: true,

  // קוד QR לפתיחת קריאת שירות (תקלה בבניין). ריק = בלי הקוד.
  // (קישור קריאת השירות של יוני אחזקות: "https://www.oxs.co.il/clientTenant/login")
  serviceQrUrl: "",
  // הטקסט ליד הקוד (ריק = רק הקוד, בלי טקסט). למשל: "תקלה בבניין?" / "סרקו לפתיחת קריאת שירות"
  serviceQrTitle: "",
  serviceQrText: "",

  // מזג האוויר – העיר והמיקום שלה
  weather: {
    city: "רחובות",
    latitude: 31.8928,
    longitude: 34.8113
  },

  // פס החדשות בתחתית המסך: כתובת ה-RSS והכיתוב שמופיע בתווית האדומה
  // (Google News ישראל מרכז כותרות מכל אתרי החדשות; ל-ynet בלבד:
  //  "https://www.ynet.co.il/Integration/StoryRss2.xml")
  newsRssUrl: "https://news.google.com/rss?hl=he&gl=IL&ceid=IL:he",
  newsSourceName: "חדשות",

  // חדשות מקומיות שמשולבות בפס (עם תגית "רחובות"): חיפוש ב-Google News מהשבוע האחרון.
  // ריק = רק חדשות ארציות.
  newsLocalRssUrl: "https://news.google.com/rss/search?q=%22עיריית+רחובות%22+OR+%22ראש+עיריית+רחובות%22+when:7d&hl=he&gl=IL&ceid=IL:he",
  newsLocalTag: "רחובות",
  newsLocalCount: 4,

  // אתרי חדשות שלא יוצגו בפס (לפי שם האתר שמופיע בסוף הכותרת)
  newsBlockedSources: ["הארץ"],

  // עדכוני העירייה מערוץ הטלגרם הציבורי (השם שאחרי t.me/). ריק = בלי התיבה.
  telegramChannel: "rehovotinfo",
  cityUpdatesTitle: "עדכוני העירייה",

  // אם בפיד הראשי אין כותרות – מציגים במקומו את הפיד הזה (ריק = בלי פיד גיבוי)
  newsFallbackRssUrl: "",
  newsFallbackSourceName: "חדשות",
  newsCount: 8,

  // כל כמה דקות לרענן את ההודעות, מזג האוויר והחדשות
  refreshMinutes: 10,

  // כל כמה דקות לטעון מחדש את כל הדף (למשל 60).
  // 0 = רק פעם ביום, אחרי 03:00 בלילה.
  reloadPageMinutes: 0
};
