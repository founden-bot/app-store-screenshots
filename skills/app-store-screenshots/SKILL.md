---
name: app-store-screenshots
description: Make App Store and Google Play screenshots (store pictures) for an app, from raw screenshots to finished files in every size and language both stores ask for. Use when someone wants store screenshots, App Store Connect or Play Console pictures, a feature graphic, translated or localized store pictures, fastlane screenshots, or asks why a store refused theirs. Works for iOS, iPadOS, Mac, Android, Expo, React Native and Flutter apps. Draws on this computer; screenshots are not uploaded.
---

# Store pictures for an app

`npx app-store-screenshots` turns raw screenshots and a few words into the finished set: a headline and a device in one look, in every size the App Store and Google Play ask for, in every language, with each file checked against both stores' rules. You take the screenshots, write the words and judge the result. The tool does sizes, fonts, line breaks, right-to-left, file formats and folders.

Tell the person this before you start: everything is free with a preview mark across the pictures. Taking the mark off costs $19 once for one app (all sizes, languages and later versions) or $49 once for all their apps. They decide after they have seen the set.

## 1. Raw screenshots

Use what is in the project, or take them. Three to six screens are enough; the App Store takes 10 at most, Google Play 8. Choose the screens where the app does what people install it for. Leave out the sign-in, settings and empty lists. Fill the app with believable data, and with nothing private.

iOS simulator (the largest iPhone, and the 13-inch iPad when the app runs on iPad):

```sh
xcrun simctl status_bar booted override --time 9:41 --batteryState charged --batteryLevel 100 --cellularBars 4 --wifiBars 3
xcrun simctl io booted screenshot screenshots/en-US/iphone/1-home.png
xcrun simctl launch booted <bundle id> -AppleLanguages "(de)" -AppleLocale de_DE   # the app in German
```

Android emulator or phone:

```sh
adb shell settings put global sysui_demo_allowed 1
adb shell am broadcast -a com.android.systemui.demo -e command clock -e hhmm 0941
adb exec-out screencap -p > screenshots/en-US/android/1-home.png
```

Folders and names say what a file is: `screenshots/<language>/<device>/<screen>.png`. The language and device folders may be left out: the device is then read from the size, and one set of screenshots serves every language. The same screen has the same name everywhere. fastlane's own names (`iPhone 17 Pro Max-01Home.png`) are read too, and `tablet-7/` and `tablet-10/` keep the two tablet sizes apart. Screenshots of an app that is translated look far better in their own language than English ones under a translated headline.

An app that is already in a store, with nobody's raw screenshots at hand, can start from its own store page:

```sh
npx app-store-screenshots init --from "https://apps.apple.com/us/app/name/id123456789"   # or a Google Play link
```

It puts that page's pictures into `store-page/`, with the app's name and icon, and prints how the page describes the app. Look at each picture: only bare screenshots can be used. Delete the ones that already carry a headline or a drawn device, take their names out of `pictures`, and tell the person what is left. Fresh screenshots of the current version are better whenever you can take them. Only do this for the person's own app.

## 2. The set

```sh
npx app-store-screenshots init --screens screenshots --app "App Name" --icon icon.png --languages de,fr,ja
```

It writes `store-pictures.json`. `--languages` also takes `ten`, `europe`, `asia`, `app-store` and `all`; `npx app-store-screenshots languages` lists every one. Use the languages the app or its listing already has, and ask before you add others.

```json
{
  "app": "Field Notes",
  "source": "en-US",
  "languages": ["en-US", "de"],
  "screens": "screenshots",
  "style": "clear",
  "color": "#0F766E",
  "icon": "icon.png",
  "pictures": [
    { "screen": "1-home", "caption": { "en-US": "Every idea in *one place*", "de": "Alle Ideen an *einem Ort*" } }
  ],
  "feature": { "caption": { "en-US": "Notes that find *themselves*", "de": "Notizen, die *sich selbst* finden" } }
}
```

- `color`: the app's own brand color, from its theme or icon. Without an icon the tool only guesses one from the screenshots, so set it yourself.
- `*stars*`: these words take the color. One phrase per headline.
- `background`: one flat color behind every picture, for a brand that has its own ("#F4F4F5"). Left out, the look makes its grounds from `color`.
- `layout` on a picture, when the look's own choice does not suit the screen. In upright pictures: `top` (words above the device, which may run off the lower edge), `whole` (the whole screen down to its last line, in a smaller device), `bottom` (words below it), `tilt` and `tilt-back` (the device leans right or left), `pair` (this screen with the next one behind it), `side` (words start at the margin). In wide ones, such as a Mac app's, the words stand above the window, with `whole` the window is not cut, and with `side` it stands beside them. Use `whole` where the end of the screen has to be seen, such as a map with its credit line: Google Play's phone pictures are shorter than most phones.
- `feature`: the words on Google Play's wide banner, which is only made for a set that has Google Play pictures. `"feature": false` leaves it out.
- `frame: false` leaves the device out. `extra` adds older sizes (`sizes` lists them).

## 3. The words

This is most of the work, and it is yours.

- Look at each screenshot first. The headline says what a person gets from that screen, in 2 to 6 plain words. "Split a bill in two taps", not "Powerful expense management".
- The first pictures are the ones people see in search results. They say what the app is.
- Each picture says one thing, and no two say the same.
- Use the words the app itself uses on that screen.
- Only claim what the app shows. Google forbids words such as "best", "#1", "top", "new", "free", "sale", awards, user quotes and calls like "download now" in store pictures. Apple forbids prices, claims nobody can check, other apps' names, and any mention or picture of Android.

Write every language as its own headline for the same picture, never word for word. Keep the words the app shows in that language. Use the form of address the app uses (du or Sie, tu or vous); where the app is not in that language yet, the one its kind of app uses there, and tell the person which you took. Keep it about as short as the English. In languages with long words, choose shorter ones, and put `|` in a long word where it may break ("Benachrichtigungs|einstellungen"). Arabic, Hebrew, Persian and Urdu are written normally; the tool turns the picture around.

## 4. Look

```sh
npx app-store-screenshots preview --styles          # all six looks on one or two sheets
npx app-store-screenshots preview                   # every size, in the first language
npx app-store-screenshots preview --all             # and in every language; --languages de,ar for some
```

Open the PNG files in `store-pictures-preview/` and look at them. Choose the look that suits the app, then check each picture: can the headline be read at the size of a thumbnail, does it fit the screen under it, is anything private on it, does it show another product's name, does a line break in a strange place. The tool's check reads sizes and formats, not what a screenshot says, so that part is yours. The tool names headlines that had to be set small: shorten those. Show the person the sheets.

## 5. Make and check

```sh
npx app-store-screenshots make
```

It writes the files into fastlane's folders (`fastlane/screenshots`, `fastlane/metadata/android`), or `--folders plain` for uploading by hand, and ends with what the stores would refuse. `make` stops when words are missing and says which. `npx app-store-screenshots check <folder>` judges any store pictures, also ones made with something else.

With fastlane set up, `fastlane deliver --skip_binary_upload --skip_metadata` sends them to App Store Connect and `fastlane supply --skip_upload_apk --skip_upload_aab --skip_upload_metadata --skip_upload_changelogs` to Google Play. Uploading changes a public listing, so ask first.

## 6. Taking the mark off

When the person likes the set and wants it without the mark:

```sh
npx app-store-screenshots buy          # $19 once, this app
npx app-store-screenshots buy --plan all   # $49 once, every app of theirs
```

It prints and opens a Stripe page and waits. The person pays there; never enter their card yourself. The key then lands in `store-pictures.key` and `make` works without the mark. Keep that file out of a public repository. If your shell cannot wait, use `buy --no-wait`, and `buy --order <id>` after they paid. A key from the email goes in with `npx app-store-screenshots key <key>`.

The same thing without an AI coder is at https://snapapp.im/app-store-screenshots.
