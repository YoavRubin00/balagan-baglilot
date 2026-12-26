# בלגן בגלילות

קוד של משחק עולם פתוח בדפדפן, בעברית, לטלפון ולמחשב. נבנה עם AI. מותר להעתיק, לשנות ולהשתמש לצורך אישי ולימוד.

- **לשחק:** https://glilot-balagan.vercel.app/
- **איך בונים משחק כזה, שלב אחרי שלב:** https://www.yoavrubin.com/kits/falafel/guide#street-game

## להריץ אצלכם

צריך Node 22.

```
npm install
npm run people
npm start
```

אחר כך פותחים http://localhost:5190. הפקודה `npm run people` מורידה את הדמויות והתנועות (Mixamo) מהמאגר הפתוח שממנו המשחק התחיל. קובצי הקול לא כלולים, ולכן שיחות הטלפון במשחק הן בכתב.

## איפה מה

| מה | איפה |
|---|---|
| כל החנויות, שורה לכל חנות. כאן משנים שמות | `src/data/shops.js` |
| הלוגואים, מצוירים בקוד | `src/world/logos.js` |
| המפה | `src/data/site.js` |
| משימות, פקחים ומה שקורה ברחוב | `src/game` |
| הגרפיקה | `src/world`, `src/renderer` |
| משחק משותף: שרת WebSocket קטן | `server`, `api` |

## על מה הוא נשען

- [ocean-drive](https://github.com/StarKnightt/ocean-drive) (MIT)
- [three.js](https://threejs.org) (MIT) ו־[ws](https://github.com/websockets/ws) (MIT)
- המפה: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL)
- טקסטורות הריפוד: Poly Haven (CC0). הפונטים: OFL

הרישיונות המלאים בתיקייה `licenses`. כל החנויות והשמות בדיוניים.
