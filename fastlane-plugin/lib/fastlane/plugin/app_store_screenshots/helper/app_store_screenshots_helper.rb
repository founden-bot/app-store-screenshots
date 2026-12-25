require "fastlane_core/ui/ui"

module Fastlane
  UI = FastlaneCore::UI unless Fastlane.const_defined?(:UI)

  module Helper
    # Runs the npm package app-store-screenshots, which does the drawing.
    class AppStoreScreenshotsHelper
      TOOL = "app-store-screenshots@1".freeze

      def self.node!
        version = `node --version 2>/dev/null`.strip
        UI.user_error!("app_store_screenshots needs Node.js 20 or newer: https://nodejs.org") if version.empty? || version.delete("v").to_i < 20
      end

      # The key goes in through the environment, so it never stands in fastlane's log.
      def self.run(arguments, key: nil)
        node!
        before = ENV["STORE_PICTURES_KEY"]
        ENV["STORE_PICTURES_KEY"] = key if key
        Fastlane::Actions.sh("npx", "--yes", TOOL, *arguments)
      ensure
        ENV["STORE_PICTURES_KEY"] = before if key
      end
    end
  end
end
