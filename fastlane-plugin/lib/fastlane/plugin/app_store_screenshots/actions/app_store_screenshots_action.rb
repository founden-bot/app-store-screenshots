require "fastlane/action"
require_relative "../helper/app_store_screenshots_helper"

module Fastlane
  module Actions
    class AppStoreScreenshotsAction < Action
      def self.run(params)
        project = File.expand_path(params[:project])
        UI.user_error!("There is no #{params[:project]}. Make it once with: npx app-store-screenshots init --screens <folder> --app <name>") unless File.exist?(project)
        arguments = ["make", "--file", project, "--folders", "fastlane"]
        arguments += ["--out", File.expand_path(params[:output])] if params[:output]
        arguments << "--jpeg" if params[:jpeg]
        arguments << "--allow-missing" if params[:allow_missing_words]
        Helper::AppStoreScreenshotsHelper.run(arguments, key: params[:key])
        UI.success("The store pictures are in fastlane/screenshots and fastlane/metadata/android")
        File.join(params[:output] ? File.expand_path(params[:output]) : File.dirname(project), "fastlane")
      end

      def self.description
        "Makes the whole set of App Store and Google Play pictures from raw screenshots, in every size and language"
      end

      def self.details
        "Reads store-pictures.json (made once with `npx app-store-screenshots init`), draws every picture on this computer, checks each file against both stores' rules and writes them where deliver and supply upload from. Free with a preview mark; a key ($19 once per app) takes it off. Needs Node.js 20 or newer."
      end

      def self.authors
        ["SnapApp"]
      end

      def self.return_value
        "Path of the fastlane folder the pictures were written into"
      end

      def self.available_options
        [
          FastlaneCore::ConfigItem.new(key: :project, env_name: "STORE_PICTURES_PROJECT", description: "Path of store-pictures.json", default_value: "store-pictures.json", optional: true, type: String),
          FastlaneCore::ConfigItem.new(key: :key, env_name: "STORE_PICTURES_KEY", description: "The key that takes the preview mark off; left out, store-pictures.key beside the project is used", sensitive: true, optional: true, type: String),
          FastlaneCore::ConfigItem.new(key: :output, env_name: "STORE_PICTURES_OUTPUT", description: "Folder to write the fastlane folder into; left out, the project's own", optional: true, type: String),
          FastlaneCore::ConfigItem.new(key: :jpeg, env_name: "STORE_PICTURES_JPEG", description: "Write JPEG files instead of PNG", default_value: false, optional: true, type: Boolean),
          FastlaneCore::ConfigItem.new(key: :allow_missing_words, env_name: "STORE_PICTURES_ALLOW_MISSING", description: "Use the first language's words where a translation is missing, instead of stopping", default_value: false, optional: true, type: Boolean)
        ]
      end

      def self.example_code
        ['app_store_screenshots', 'app_store_screenshots(project: "marketing/store-pictures.json", jpeg: true)']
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
