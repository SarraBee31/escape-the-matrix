# Escape the matrix ✨

A pink dream board for saved Instagram reels: every save becomes a next step.

- **App:** static site on GitHub Pages (`index.html`, `app.js`, `style.css`)
- **Data:** Supabase (`supabase/schema.sql`). Row-level security means only the owner's email can read or change reels. The list never lives in this repo.
- **Adding reels:** the "+ reel" box in the app, or an iPhone Shortcut from the Share sheet that calls the `add_reel` function with a private token.
- **Sorting:** a daily scheduled Claude task reads new reels (caption via Apify, transcript when there's no caption) and files them into Do / Learn / Keep / Let go.
