require "fastlane/action"
require_relative "../helper/app_store_screenshots_helper"

module Fastlane
  module Actions
    class CheckAppStoreScreenshotsAction < Action
      def self.run(params)
        path = File.expand_path(params[:path])
        UI.user_error!("There is no folder #{params[:path]}") unless File.exist?(path)
        Helper::AppStoreScreenshotsHelper.run(["check", path])
        UI.success("Both stores take every one of these pictures")
      end

      def self.description
        "Judges any App Store and Google Play pictures by both stores' rules before you upload them"
      end

      def self.details
        "Sizes, transparency, file type, weight and how many there are. Works for pictures made with any tool, free, and stops the lane when a store would refuse one."
      end

      def self.authors
        ["SnapApp"]
      end

      def self.available_options
        [FastlaneCore::ConfigItem.new(key: :path, env_name: "STORE_PICTURES_CHECK_PATH", description: "Folder with the pictures", default_value: "fastlane", optional: true, type: String)]
      end

      def self.example_code
        ["check_app_store_screenshots"]
      end

      def self.category
        :screenshots
      end

      def self.is_supported?(platform)
        [:ios, :mac, :android].include?(platform)
      end
    end
  end
end
