// swift-tools-version: 6.4
// ターゲットを持たない。NuToriCore に置くと、NuToriCore を解くたびに sentry-cocoa の xcframework（展開して約 3.1GB）を取るため（#606）
import PackageDescription

let package = Package(
    name: "AppDependencies",
    dependencies: [
        .package(url: "https://github.com/PostHog/posthog-ios.git", exact: "4.5.1"),
        .package(url: "https://github.com/getsentry/sentry-cocoa.git", exact: "9.36.1"),
    ],
    targets: []
)
