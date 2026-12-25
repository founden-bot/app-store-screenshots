# app_store_screenshots plugin for fastlane

[![fastlane Plugin Badge](https://rawcdn.githack.com/fastlane/fastlane/master/fastlane/assets/plugin-badge.svg)](https://rubygems.org/gems/fastlane-plugin-app_store_screenshots)

Raw screenshots in, the whole set of App Store and Google Play pictures out: a headline and a device in one look, in every size both stores ask for, in every language, each file checked against their rules. The files land where `deliver` and `supply` upload from.

![Five finished Google Play pictures of our own Android app, SnapApp Long Screenshot](https://raw.githubusercontent.com/founden-bot/app-store-screenshots/main/images/long-screenshot-en.webp)

## Getting started

```sh
fastlane add_plugin app_store_screenshots
npx app-store-screenshots init --screens screenshots --app "Your App" --icon icon.png --languages de,ja,ar
```

The second line writes `store-pictures.json`: the look, the color and the words of each picture. Write the words there once, or let your AI coder do it (`npx skills add founden-bot/app-store-screenshots`).

## In your Fastfile

```ruby
lane :store_pictures do
  app_store_screenshots                                   # draws and checks every picture
  deliver(skip_binary_upload: true, skip_metadata: true)  # App Store Connect
  supply(skip_upload_apk: true, skip_upload_aab: true, skip_upload_metadata: true, skip_upload_changelogs: true)  # Google Play
end
```

`check_app_store_screenshots` judges pictures made with any other tool, frameit included, and stops the lane when a store would refuse one.

| Option | Environment | What it does |
| --- | --- | --- |
| `project` | `STORE_PICTURES_PROJECT` | Path of `store-pictures.json` |
| `key` | `STORE_PICTURES_KEY` | Takes the preview mark off |
| `output` | `STORE_PICTURES_OUTPUT` | Folder to write the `fastlane` folder into |
| `jpeg` | `STORE_PICTURES_JPEG` | JPEG files instead of PNG |
| `allow_missing_words` | `STORE_PICTURES_ALLOW_MISSING` | Uses the first language's words where a translation is missing |

The pictures are drawn on your computer or build machine with Node.js 20 or newer; no screenshot is uploaded. Free with a preview mark. Without it: $19 once for one app, every size, language and later version ([snapapp.im/app-store-screenshots](https://snapapp.im/app-store-screenshots)).

Made by [SnapApp](https://snapapp.im). Questions: hello@snapapp.im
