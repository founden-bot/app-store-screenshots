lib = File.expand_path("lib", __dir__)
$LOAD_PATH.unshift(lib) unless $LOAD_PATH.include?(lib)
require "fastlane/plugin/app_store_screenshots/version"

Gem::Specification.new do |spec|
  spec.name = "fastlane-plugin-app_store_screenshots"
  spec.version = Fastlane::AppStoreScreenshots::VERSION
  spec.author = "SnapApp"
  spec.email = "hello@snapapp.im"
  spec.summary = "Raw screenshots in, the whole set of App Store and Google Play pictures out, in every size and language, in the folders deliver and supply upload from"
  spec.homepage = "https://github.com/founden-bot/app-store-screenshots"
  spec.license = "Nonstandard"
  spec.metadata = { "homepage_uri" => "https://github.com/founden-bot/app-store-screenshots", "source_code_uri" => "https://github.com/founden-bot/app-store-screenshots/tree/main/fastlane-plugin", "documentation_uri" => "https://github.com/founden-bot/app-store-screenshots/blob/main/fastlane-plugin/README.md", "bug_tracker_uri" => "https://github.com/founden-bot/app-store-screenshots/issues", "rubygems_mfa_required" => "false" }
  spec.files = Dir["lib/**/*"] + %w[README.md LICENSE.md]
  spec.require_paths = ["lib"]
  spec.required_ruby_version = ">= 2.6"
end
