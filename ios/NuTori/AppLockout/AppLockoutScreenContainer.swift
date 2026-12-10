import NuToriCore
import SwiftUI

struct AppLockoutScreenContainer: View {
    var body: some View {
        AppLockoutScreen(
            isOpening: false,
            openUpdate: {
                let resolved: AppUpdateDestination
                if let destination {
                    resolved = destination
                } else {
                    resolved = await AppUpdateDestination.forThisInstall()
                }
                openURL(resolved.url)
            }
        )
        .task {
            destination = await AppUpdateDestination.forThisInstall()
        }
    }

    @Environment(\.openURL) private var openURL
    @State private var destination: AppUpdateDestination?
}
