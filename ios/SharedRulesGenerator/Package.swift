// swift-tools-version: 6.4
import PackageDescription

let package = Package(
    name: "SharedRulesGenerator",
    platforms: [.macOS(.v26)],
    targets: [
        .executableTarget(name: "SharedRulesGenerator", swiftSettings: strictSettings)
    ],
    swiftLanguageModes: [.v6]
)

var strictSettings: [SwiftSetting] {
    [
        .treatAllWarnings(as: .error),
        .enableUpcomingFeature("ExistentialAny"),
        .enableUpcomingFeature("MemberImportVisibility"),
        .enableUpcomingFeature("InternalImportsByDefault"),
        .enableUpcomingFeature("NonisolatedNonsendingByDefault"),
        .enableUpcomingFeature("InferIsolatedConformances"),
        .enableUpcomingFeature("ImmutableWeakCaptures"),
    ]
}
