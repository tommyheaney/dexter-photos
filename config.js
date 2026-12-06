// ===================== Dexter Photos: site settings =====================
// Everything on the site is built automatically from Dexter's Instagram posts.
// This file only holds a few optional touches.

window.SITE_CONFIG = {
  instagramHandle: "dexheaney",

  // Behold.so feed: this is what keeps the site in sync with Instagram.
  instagramFeedUrl: "https://feeds.behold.so/3G2MxTsWddLp13oxfC7g",

  // Every older post, saved from Dexter's Instagram download (tools/ rebuilds it).
  // Merged with the live feed above, so new posts still appear on their own.
  archive: "data/archive.json?v=1",

  region: "North East England",

  // Same subtle colour grade on every photo (display only, originals untouched).
  grade: true,

  heroSlides: 5,

  // Photo on each Portfolio tile on the home page: post code + photo number
  // (e.g. "DbBM0BDCIpm-1" = 1st photo of instagram.com/p/DbBM0BDCIpm/). Upright photos suit the tiles.
  tiles: {
    cars: "DbBM0BDCIpm-1",
    landscapes: "DKuikw-ocDa-7",
    places: "DLxsRnFsw-7-2"
  },

  // Photos never used for the home slideshow, tiles or banner (still shown in their shoot).
  noFeature: ["Dgk38roANYc-2"],

  // Photo used in the About section. Swap for a picture of Dexter if he wants.
  aboutImage: "photos/ig-1-2.jpg",

  // About text. {gear} is filled in with the cameras he tags on Instagram.
  about: [
    "I'm Dexter, a car and nature photographer from the North East of England.",
    "Cars are my passion. I shoot classics and performance cars at shows, meets and dealerships, and when I'm not chasing cars I'm out capturing the rivers, bridges and waterfalls near home. {gear}",
    "Want your car photographed? Send me a message on Instagram."
  ],

  // Extra detail for cameras in the Gear section (anything not listed still shows).
  cameraInfo: {
    "Canon PowerShot A80": { type: "Compact digital", year: 2003 },
    "iPhone 11": { type: "Smartphone", year: 2019 }
  },

  // Optional tidy titles for individual posts, keyed by the post code in its
  // Instagram link (instagram.com/p/CODE/).
  // New posts don't need an entry: titles, camera, date and category are read
  // from the caption and hashtags automatically.
  shoots: {
    "DglMglfgEt_": { title: "Around Yarm", location: "Yarm", category: "landscapes" },
    "Dgk38roANYc": { title: "AC Cobra", category: "cars",
      // Photo 2 (the badge close-up) swapped for the retouched version.
      edits: { 2: { src: "photos/edited/ac-cobra-badge.jpg", w: 2962, h: 2370, small: "photos/edited/ac-cobra-badge-1200.jpg", smallW: 1200 } } },
    "DgOIPTjkaPM": { title: "Porsche Centre Teesside", location: "Teesside", category: "cars" },
    "Df71wwTxgHM": { title: "Mk2 Ford Escort", category: "cars" },
    "DfsV73dkUEt": { title: "High Force", location: "Teesdale", category: "landscapes" },
    "DfaIfgBob0e": { title: "Darlington Walks", location: "Darlington", category: "landscapes" }
  }
};
