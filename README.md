# בלגן בגלילות

משחק עולם פתוח בדפדפן, בעברית, לטלפון ולמחשב. נבנה עם AI.

- **לשחק:** https://glilot-balagan.vercel.app/
- **איך בונים משחק כזה, עם בקשות מוכנות ל־Claude Code:** https://www.yoavrubin.com/kits/falafel/guide#street-game

## ממה הוא בנוי

| מה | איפה |
|---|---|
| גרפיקה תלת־ממדית ב־three.js | `src/world`, `src/renderer` |
| המפה, מנתוני OpenStreetMap | `tools/site.py` ← `src/data/site.js` |
| כל החנויות, שורה לכל חנות | `src/data/shops.js` |
| הלוגואים, מצוירים בקוד | `src/world/logos.js` |
| משימות, פקחים ומה שקורה ברחוב | `src/game` |
| משחק משותף: שרת WebSocket קטן ב־Vercel | `server`, `api` |

## מה לא נמצא כאן

הדמויות והתנועות (Mixamo) וקובצי הקול לא כלולים, ולכן הקוד כאן לא ירוץ כמו שהוא. הוא כאן לצפייה וללמידה.

## על מה הוא נשען

- [ocean-drive](https://github.com/StarKnightt/ocean-drive) (MIT): מנוע העולם, המכוניות, הנהיגה והצלילים
- [three.js](https://threejs.org) (MIT) ו־[ws](https://github.com/websockets/ws) (MIT)
- המפה: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL)
- טקסטורות הריפוד: Poly Haven (CC0)
- הפונטים: OFL

הטקסטים המלאים של הרישיונות בתיקייה `licenses`.

כל החנויות והשמות בדיוניים. המשחק עצמאי.
