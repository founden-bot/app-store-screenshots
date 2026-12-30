# app-store-screenshots

Raw screenshots in, the whole set of App Store and Google Play pictures out: every size both stores ask for, in every language they have, each file checked against their rules.

![Five finished Google Play pictures of our own Android app, SnapApp Long Screenshot](https://raw.githubusercontent.com/founden-bot/app-store-screenshots/main/images/long-screenshot-en.webp)

## For your AI coder

```sh
npx skills add founden-bot/app-store-screenshots
```

In Claude Code it is also a plugin:

```
/plugin install app-store-screenshots --marketplace founden-bot/app-store-screenshots
```

Then ask Claude Code, Codex, Cursor or another agent: "Make the store screenshots for this app." It takes the screenshots, writes the words in each language, looks at the result and hands you the files.

As an MCP server, for Claude Desktop, Cursor, VS Code, Windsurf and others, it shows the agent the finished pictures in the chat:

```json
{ "mcpServers": { "app-store-screenshots": { "command": "npx", "args": ["-y", "app-store-screenshots", "mcp"] } } }
```

## Yourself

```sh
npx app-store-screenshots init --screens screenshots --app "Your App" --icon icon.png --languages de,ja,ar
# write the headlines in store-pictures.json
npx app-store-screenshots preview --styles
npx app-store-screenshots make
```

Is the app in a store already, with plain screenshots? Then its link is enough to start:

```sh
npx app-store-screenshots init --from "https://apps.apple.com/us/app/name/id123456789"   # or a Google Play link
```

It takes the pictures, the name and the icon from that page. Look at them first: pictures that already carry a headline cannot be used.

Screenshots from fastlane's `snapshot` and `screengrab` are read as they are: `--screens fastlane`.

Prefer a page to a terminal? The same maker runs in your browser at [snapapp.im/app-store-screenshots](https://snapapp.im/app-store-screenshots), and there it can translate the words for you.

The same set in Arabic, turned around by the tool:

![The same five pictures in Arabic, from right to left](https://raw.githubusercontent.com/founden-bot/app-store-screenshots/main/images/long-screenshot-ar.webp)

## What it makes

| Store | Picture | Pixels |
| --- | --- | --- |
| App Store | iPhone 6.9" | 1320 x 2868 |
| App Store | iPhone Duo, inner and outer display | 2007 x 2853, 1398 x 2034 |
| App Store | iPad 13" | 2064 x 2752 |
| App Store | Mac | 2880 x 1800 |
| Google Play | Phone | 1080 x 1920 |
| Google Play | 7-inch and 10-inch tablet | 1080 x 1920, 1440 x 2560 |
| Google Play | Feature graphic | 1024 x 500 |

- Every language of both stores, with a typeface that has all its letters. Arabic, Hebrew, Persian and Urdu run from right to left, and the whole picture turns with them.
- Lines break where a reader would break them, also in Japanese, Chinese and Thai.
- Six looks, in your color, on their own backgrounds or on yours.
- Files go into fastlane's folders, or plain ones. Google Play's alt texts come along. In a Fastfile, `fastlane add_plugin app_store_screenshots` adds the actions ([its README](https://github.com/founden-bot/app-store-screenshots/tree/main/fastlane-plugin)).
- `check` judges any store pictures by both stores' rules, for free: size, transparency, file type, weight and how many.


## GitHub Actions

Generate and validate all App Store and Google Play screenshots in CI before `fastlane deliver` or `supply`:

```yaml
- uses: actions/setup-node@v4
  with:
    node-version: "22"
- uses: founden-bot/app-store-screenshots@v1
  with:
    command: make
    key: ${{ secrets.STORE_PICTURES_KEY }}
```

Full CI setup and `fastlane` / `deliver` / `supply` pipeline walkthrough: [Automate App Store & Google Play Screenshots in GitHub Actions](https://snapapp.im/blog/app-store-screenshots-github-actions).

Or validate any existing screenshot folder against both stores' size, transparency, file-type and weight rules for free on every pull request:

```yaml
- uses: founden-bot/app-store-screenshots@v1
  with:
    command: check
    dir: fastlane
```

## Your screenshots stay with you

The pictures are drawn on your computer. The tool gets its fonts from jsDelivr, and `buy` opens a checkout at snapapp.im with a fingerprint of your app's name (a short code that tells whether a key fits, not the name itself). Nothing else is sent. There are no analytics.

## Price

Free with a preview mark on the pictures. Without it: $19 once for one app, with every size, language and later version, or $49 once for all your apps. `npx app-store-screenshots buy` opens the payment page. You have 30 days to ask for your money back.

Made by [SnapApp](https://snapapp.im). Questions: hello@snapapp.im

## Build

The pictures are drawn by `src` (TypeScript on a canvas, the same code in the browser and in Node), the commands are in `cli`.

```sh
npm install esbuild
node cli/build.mjs package   # the npm package, in the folder "package"
```

## Homebrew (macOS)

```sh
brew install founden-bot/tap/app-store-screenshots
```
## 2027 Guides & Direct License Keys

- **Direct license keys ($19 once per app / $49 once all apps, no subscription):** [snapapp.im/app-store-screenshots#pricing](https://snapapp.im/app-store-screenshots#pricing)
- **Fastlane `frameit` migration guide (zero ImageMagick):** [snapapp.im/blog/fastlane-frameit-alternative](https://snapapp.im/blog/fastlane-frameit-alternative)
- **2027 App Store & April 2027 iPhone Duo pixel sizes:** [snapapp.im/blog/app-store-screenshot-sizes-2027-iphone-duo](https://snapapp.im/blog/app-store-screenshot-sizes-2027-iphone-duo)
- **Localizing into 80 languages (RTL Arabic/Hebrew & BudouX CJK):** [snapapp.im/blog/localize-app-store-screenshots-80-languages-rtl](https://snapapp.im/blog/localize-app-store-screenshots-80-languages-rtl)

## Partner, Agency & Creator Distribution (30% Commission)

Building an iOS/Mac newsletter, Fastlane/Xcode starter template, indie app course, or dev-tool bundle?

- **Self-serve 30% Creator & Partner Program:** Earn **30%** on every referred website purchase (60-day cookie, instant email-verified link, $25 min payout) across Store Pictures ($19 / $49), SnapApp Pro & Team Packs ($19.99 to $299), and Annotate SDK ($199 to $1,490). Get your trackable link in 60 seconds at [snapapp.im/creators](https://snapapp.im/creators?utm_source=github&utm_medium=readme&utm_campaign=app-store-screenshots-partner).
- **Jan 1-15, 2027 New Year Partner Offer:** Share code `SNAPAPP2027` (35% off Mac Pro Lifetime, $12.99 one-time) or `SNAPAPP2027TEAM` (35% off 5/10/Unlimited Mac Team Packs from $51.35) with your readers or studio team.
- **Co-distribution & Perk Bundles:** For a dedicated co-branded reader deal page (`snapapp.im/deal/<your-name>`) or startup perk bundle, write to `hello@snapapp.im`.
