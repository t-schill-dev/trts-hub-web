# TRTS Hub Mac app: plan for a native wrapper (staff side)

Trauma Responsive Training Solutions LLC · 7 December 2026 · Plan only. Nothing is built, signed or paid for. Prepared for the owner's go-ahead.

> **Owner decision (7 December 2026):** build the wrapper idea for a native Mac app covering the staff side. Google Workspace stays the choice for hub email (see `docs/business-hub-plan.md`, section 5).

## 1. The short version

- **What it is:** a small Mac app that opens the staff side of TRTS Hub (the CRM, Pipeline, Contacts, Today, Messages, Calendar) in its own window. It is a frame around the web app, not a second copy of it.
- **Recommended tool: Tauri 2.** It uses the Mac's own web engine, so the app is about 10 MB, not 150 MB, and the hub keeps working exactly as it does in Safari. Electron also works but is bigger and needs more upkeep (section 3).
- **What you gain:** a Dock icon, red badge counts, native notifications for new client messages and leads, a menu bar item, a sign-in that stays inside the app, and its own window and Cmd+Tab slot.
- **What you do not gain:** no new screens and no offline mode. The staff pages stay web pages. A fix to the hub reaches the app the moment it is deployed, with no new app version.
- **Effort:** about 29 to 41 build hours in total (estimate), in three slices you can stop after. The first slice, about 10 to 14 hours, already gives a working Dock app.
- **Cost:** $99 a year for the Apple Developer Program if the app is shared with anyone else, or if you want it to open without warnings. Nothing else. See section 6.
- **The one decision for you:** pay the Apple fee now (recommended if the assistant will use the app) or start with an app you build and open on your own Mac for $0 (section 6).

## 2. Is a wrapper the right call?

There is also a free option that needs no build: Safari's **Add to Dock** (File menu, "Add to Dock", in macOS Sonoma and later) turns any website into its own app window with a Dock icon. It can also show web notifications. We should try it first, for ten minutes, before spending hours.

| | Safari "Add to Dock" | Tauri app (recommended) | Electron app |
| --- | --- | --- | --- |
| Cost | $0 | $99 a year (or $0 for your own Mac) | $99 a year (or $0 for your own Mac) |
| Build hours | 0 | 29 to 41 | 30 to 42 |
| Dock icon and window | Yes | Yes | Yes |
| Dock badge with unread count | Limited | Yes | Yes |
| Notifications | Safari web notifications, only while Safari's web-app runs and permission is given | Native, from the app | Native, from the app |
| Menu bar item | No | Yes | Yes |
| Own sign-in storage, kept apart from Safari | Shares less cleanly | Yes | Yes |
| Block links to other sites, limit to the hub address | No | Yes | Yes |
| Size on disk | 0 | about 10 MB | about 100 to 200 MB |
| Web engine | Safari's | Safari's (WKWebView) | Its own Chromium, updated by us |

**Honest take:** if all you want is a Dock icon, Add to Dock is enough and we should say so. The wrapper earns its hours only for the badge, reliable notifications while the hub window is closed, the menu bar item, and a controlled, branded app the assistant can install without thinking about a browser.

## 3. Which wrapper tool

**Recommendation: Tauri 2** (v2.tauri.app).

| Question | Tauri 2 | Electron |
| --- | --- | --- |
| Web engine | Mac's own WKWebView (same engine as Safari) | Bundled Chromium |
| App size | about 10 MB | about 100 to 200 MB |
| Language for the shell | A little Rust, mostly settings. Plugins cover notifications, tray, updater and badge | JavaScript, which matches the rest of the hub |
| Security updates | Come with macOS updates to the web engine | We must ship a new app each time Chromium has a security fix |
| Browser quirks | Same as Safari, which we already test | Chrome behavior, a second engine to check |
| Signing and notarization | One app bundle | More parts inside the bundle, more places to go wrong |
| Fit for "open one web address" | Very good | Good, but heavier than the job |

**Why not Electron:** the hub is a Vue 3 app that talks to its own API through a session cookie. A wrapper only has to open that address, so the engine's size and upkeep are cost with no benefit. Electron's one advantage is JavaScript for the shell, and the shell here is small.

**What Rust means for us:** the shell is under about 150 lines (window, tray, a notification bridge). Plugins carry the rest. The code lives in one folder and rarely changes after the first build.

### Where the code lives

- A `desktop/` folder inside this repo (`trts-hub-web`), with its own `package.json` and `src-tauri/`. The unread-count hook the app needs is a small change in the web code, so one repo keeps both changes in one pull request.
- A separate GitHub Actions workflow builds the app only when `desktop/**` changes or a release tag is pushed. The web Worker deploy is untouched.
- This repo is public, so GitHub's macOS build minutes should be free here. Check this before the first release. It would not be free in a private repo, where macOS minutes count ten times. The owner can also build on their own Mac.

### Which address the app opens

- The app opens the **staff address** only. Today that is the combined portal address. After the TRTS Hub rename (see `docs/phases/naming-and-hostnames-2026-12-05.md`) it is `hub.` plus the business domain.
- The address is **a build setting, never written into the code**, following the portal's no-hardcoded-URLs rule. One setting for UAT, one for production, so a test build can point at UAT.
- The client side (`portal.`) is never opened in this app. A client address typed or clicked there opens in the normal browser.

## 4. What the app gains, and how

### 4.1 Dock icon, window and Cmd+Tab
A normal Mac app with the TRTS Hub name and icon. Window size and position are remembered. Cmd+W hides the window and keeps the app running, so notifications keep coming (section 4.3).

### 4.2 Sign-in kept in the app
The app has its own cookie store, separate from Safari and Chrome. The hub's httpOnly session cookie works because the app loads the real hub address as the top-level page. It must not be placed in an iframe: the hub's security header (`frame-ancestors 'none'`) forbids that on purpose, and we keep it.

- **Sign in once in the app.** The email code works as today. The authenticator code is asked once per 24 hours per "browser" (the trusted-device cookie). The app counts as its own browser, so the first sign-in in the app asks for the authenticator code even if Safari already has a trusted device. That is expected, and then it stays quiet for a day at a time.
- The 15-minute session that renews while you are active works unchanged. If the Mac sleeps and the session ends, the app shows the normal sign-in screen.
- **Sign out clears the app's cookies.** The assistant's laptop leaves nothing behind after sign-out.
- No password, key or token is stored by the wrapper. It never reads the cookie (it cannot, the cookie is httpOnly).

### 4.3 Notifications and the Dock badge
The hub already counts unread client messages and notifications (`src/stores/teamUnread.ts` and `src/stores/notificationCount.ts`, which poll the API). The wrapper reuses them:

- A tiny hook in the web code tells the app "unread is now N" and "new item: title and link". It runs only when the page is inside the app (detected by a marker in the app's user agent) and does nothing in a normal browser.
- The app shows a native macOS notification with the client's name and a short line, and sets the Dock badge to N. Clicking opens the right hub page.
- **Respect for the owner's rule that private notes never leave the hub:** a notification shows only a title the page already shows on screen (for example "New message from Test Client Co"), never message bodies or private notes.
- **Limit that must be stated plainly:** notifications arrive only while the app is running, because the hub polls. The app keeps running when you close the window (it lives in the menu bar). If you quit the app, or restart the Mac and have not opened it, nothing arrives. "Open at login" is a setting, off by default, one click to turn on.
- True push (a notification while the app is not running) would need Apple's push service and a server job. That is a separate, later piece (about 12 to 20 more hours, estimate) and is not in this plan.

### 4.4 Menu bar item
A small icon with: Open TRTS Hub, the unread count, "New message" and "Today" shortcuts, Open at login, Quit. The shortcuts are plain links to existing hub pages, so there is nothing new to maintain.

### 4.5 Links and safety
- Only the hub address opens inside the app. Every other link (Cal.com, Ledgerline, LinkedIn, Documenso, client sites) opens in the default browser. This matches the sites' rule that links to another site open outside, and it keeps the signed-in window to one trusted address.
- The page gets **no extra powers** from the shell except the one notification message above. In Tauri this is a short allowlist (capability) naming the hub address and that single command.
- File downloads (client files) use the Mac's normal download flow into Downloads.
- Edit menu, copy and paste, text size (Cmd plus and minus), Cmd+F and Cmd+Q work as in any Mac app.

## 5. What it cannot do

- **The staff pages stay web.** There are no native screens, no offline use and no local copy of any client data. If the hub is down, the app shows the hub's error page.
- **No iPhone or Windows app.** This plan covers the Mac only. Tauri 2 can also target other systems later, but that is not scoped here.
- **No app-store listing.** It is a direct download, which suits a two-person team. The Mac App Store adds review, sandbox rules and extra work for no gain.
- **Notifications need the app running** (section 4.3).
- **It does not replace the hub's sign-in rules.** The authenticator rule and the sign-in timing stay as built.
- **The admin hub is not tuned for screen readers** (owner rule of 6 December 2026). The wrapper adds no new accessibility work for the staff side. It uses the Mac's standard window and menus, so VoiceOver still works for them. The client side is not part of this app.
- **Accessibility:** a Mac wrapper cannot make the hub more accessible than the web version.

## 6. Signing, notarization and cost

macOS will not open a downloaded app unless it is **signed** with a Developer ID certificate and **notarized** (scanned and approved) by Apple. Without both, the person sees a "cannot be opened" warning and needs extra steps in System Settings.

### What it costs

| Item | Cost | Notes |
| --- | --- | --- |
| Apple Developer Program | **$99 a year** | The only fee. It includes the Developer ID certificate and notarization |
| Notarization | $0 | Free with the program |
| Tauri, GitHub Actions, GitHub Releases | $0 | Public repo (see section 3). Downloads can sit on GitHub Releases or on Cloudflare R2 |
| Update service | $0 | Tauri's updater reads a small JSON file we host with the release |

Confirm the price on Apple's site when enrolling, since fees change.

### Steps (about 3 to 5 hours of the owner's time, spread over days)

1. **Enroll in the Apple Developer Program** at developer.apple.com/programs. For the **LLC (organization)** Apple asks for a D-U-N-S number (free to request, often a few days to a few weeks) and checks the legal entity. The alternative is enrolling as an **individual**: faster, but the app shows the owner's personal name as the developer, not the business. Recommend the organization route so the app shows Trauma Responsive Training Solutions LLC. (Details to be confirmed during enrollment.)
2. **Create a "Developer ID Application" certificate** in the Apple Developer account and export it as a `.p12` file with a password.
3. **Create an app-specific password** (or an App Store Connect API key) for notarization.
4. **Put the secrets in GitHub** (repository secrets for the certificate, its password, the Apple ID or API key, and the Tauri update-signing key). Per the owner's rule, **secrets are set by the owner in GitHub and Cloudflare, never pasted in chat.**
5. **The release workflow** (about 6 to 9 build hours, section 7) builds the app, signs it, sends it to Apple's notarization service, staples the result and attaches a `.dmg` and the update files to a GitHub Release. Tauri 2 does the signing and notarization itself when those secrets are present.
6. **Install:** the assistant opens the `.dmg`, drags the app to Applications, and it opens with no warning.

### The cheaper path for the first weeks

If only the owner uses the app, **build it on your own Mac and run it from there**. A program you build yourself does not carry the downloaded-file mark, so macOS opens it without notarization. It costs $0, but it has three limits: you rebuild by hand for each app change, it cannot be handed to the assistant without warnings, and there is no auto-update. This is the right way to try the app before paying.

### Updates
The Tauri updater checks a small file for newer versions, downloads the signed update and installs it. It needs its own update-signing key (free, separate from Apple's). Because the staff pages are web pages, **most hub changes need no app update at all**. The app updates only when the shell changes, perhaps a few times a year.

### Risks to watch
- **Apple enrollment can stall** on the D-U-N-S check. Start it first if the answer is yes.
- **A lapsed $99 membership** stops new notarized builds. Already installed apps keep working, but new downloads show a warning. Put the yearly renewal in the calendar.
- **Secrets** (certificate and password) are the most sensitive part of this work. They go only in GitHub secrets, never in the repo.

## 7. Effort

All figures are estimates in build hours, written to let you stop after any slice.

| Slice | What you get | Hours |
| --- | --- | --- |
| **A. Working Dock app** | Tauri project in `desktop/`, opens the staff address (a setting), sign-in kept, other links open in the browser, icon from the TRTS Hub logo, window memory, a local unsigned build with a short README | 10 to 14 |
| **B. Alive in the background** | Unread hook in the web code, native notifications, Dock badge, menu bar item with shortcuts, open at login, sign-out clears cookies | 9 to 12 |
| **C. Ready to hand out** | Release workflow with signing and notarization, `.dmg`, GitHub Release, updater with its own key, install note for the assistant, a manual test on a second Mac | 10 to 15 |
| **Total** | | **29 to 41** |

Owner time: Apple enrollment and the certificate steps (3 to 5 hours spread over days), setting the GitHub secrets, a test on the assistant's Mac.

Where the slices fit: the app is not needed for any hub phase, so it can wait until the hub is stable. The sensible place is **after the TRTS Hub rename and the `hub.` address exist** (so the app points at its final address), and after the admin pages settle. Starting Slice A earlier, pointing at UAT, is harmless.

**Not in this plan:** push notifications while the app is closed, iPhone or Windows apps, any change to the sign-in rules, any database migration. This plan needs **no migration**.

## 8. Proposed order

1. Owner tries Safari **Add to Dock** on the UAT hub (10 minutes) to see if that is enough.
2. If not enough: start Apple enrollment (D-U-N-S for the LLC) in parallel, since it has waiting time.
3. Build Slice A, owner tries it on their Mac.
4. Build Slice B, owner uses it for a week with Messages.
5. Build Slice C once Apple enrollment is done, then hand it to the assistant.

## 9. Decision for the owner

**Pay the $99 a year Apple Developer fee?**

- **Yes, now (recommended if the assistant will use the app):** start enrollment as the LLC, build A to C, hand out a clean signed app.
- **Not yet:** build A and B for your own Mac only, $0. Decide on C when the assistant needs it.

Other open items, none blocking: (a) show the app under the business name (LLC enrollment) or the owner's name (individual enrollment); (b) "Open at login" default off or on.

## 10. Sources checked (7 December 2026)

- Tauri 2 macOS code signing and notarization: https://v2.tauri.app/distribute/sign/macos/
- Tauri 2 documentation: https://v2.tauri.app
- Apple Developer Program: https://developer.apple.com/programs/

Prices and Apple's enrollment rules should be confirmed on Apple's site at the moment of enrolling.
