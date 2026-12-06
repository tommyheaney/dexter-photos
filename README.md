# Dexter Photos

Car and landscape photography portfolio: https://tommyheaney.github.io/dexter-photos/

## How it updates
The site reads Dexter's Instagram (@dexheaney) through a Behold.so feed every time it loads.
Each post becomes a **shoot**, and the site sorts it into Cars or Landscapes, labels the camera and
updates the Gear section and counts automatically. Nothing needs editing when he posts.

**Tip for Dexter:** put the camera in the caption, e.g. `📸: Canon PowerShot A80` or `Camera: iPhone 11`,
and use car hashtags (#porsche, #classiccars, …) on car posts so they land in the right gallery.

## Optional tweaks (config.js)
- `shoots`: tidy title, location or category for a specific post (by Instagram post id).
- `about`: the About text. `aboutImage`: the About photo.
- `cameraInfo`: type and year shown for each camera.
- `grade`: turn the site-wide colour grade on or off.

`data/snapshot.json` + `photos/` are a saved copy used only if the Instagram feed can't be reached.
