import NuToriCore
import SwiftUI

struct DailyGuideCitationLink: View {
    var body: some View {
        NavigationLink(value: TimelineNavigation.Route.dailyGuideCitation) {
            Text("\(DailyGuideCitationScreen.title) ›")
                .goalTextLinkStyle()
        }
        .accessibilityIdentifier("daily-guide-citation-link")
    }
}
