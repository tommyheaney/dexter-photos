# Dexter Photos: how to update

## Add portfolio photos
1. Put the photo in the `photos` folder (JPG, about 2000px wide is plenty).
2. Add a line to `photos.json`, e.g.
   `{"src": "photos/m3-sunset.jpg", "category": "cars", "title": "BMW M3 at sunset"}`
   category is `cars` or `nature`. The first photo is also the big background at the top.

## Instagram auto-feed
1. Dexter switches his Instagram to a Creator account (free; Instagram settings).
2. Sign up at https://behold.so (free plan), connect @dexheaney (he logs in there himself).
3. Create a JSON feed and copy its URL into `instagramFeedUrl` in `config.js`.
After that, new Instagram posts appear on the site automatically.
