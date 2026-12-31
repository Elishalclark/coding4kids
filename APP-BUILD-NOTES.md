# Building the KidVibers iPhone app

- Open `ios/App/App.xcodeproj` in Xcode. The scheme is **App**.
- Bundle ID `com.cxelerate.kidvibers`, version 1.0, build 1. iPhone and iPad, iOS 15 or later.
- In Signing & Capabilities, choose your own team. The one saved there now is `AVL86S9GQ3`.
- The first open needs internet, because Xcode downloads Capacitor 8.5.2 from GitHub.
- To rebuild the helper files from scratch: `npm install`, then `npx cap sync ios`.
- The app shows the live site, kidvibers.com, plus a few native parts: offline puzzles, daily
  reminders and Apple in-app purchase code. Nothing is for sale right now.
- Google sign-in is hidden in the app, so there is no Google bundle ID to update. Reminders are
  scheduled on the phone, so there is no push notification setup either.

Left out of the zip on purpose: `admin_config.json` (admin settings), `data.db` (local database),
`server.log`, Git history, and most of `node_modules`. The app doesn't need them to build.
Server keys (email, Stripe, Cloudflare) are not in this project.
Store text, privacy answers and review notes are in `marketing/app-store-listing.md`.
