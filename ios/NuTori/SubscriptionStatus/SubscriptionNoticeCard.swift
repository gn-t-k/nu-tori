import NuToriCore
import SwiftUI

struct SubscriptionNoticeCard: View {
    let notice: SubscriptionNotice
    let openPaywall: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            VStack(alignment: .leading, spacing: 6) {
                Text(notice.title)
                    .font(.subheadline.weight(.semibold))
                Text(notice.body)
                    .font(.footnote)
                    .foregroundStyle(.secondary)
            }
            .fixedSize(horizontal: false, vertical: true)
            if notice.showsSubscriptionButton {
                Button(SubscriptionNotice.subscriptionButtonTitle, action: openPaywall)
                    .buttonStyle(.bordered)
                    .accessibilityIdentifier("subscription-notice-open-paywall")
            }
        }
        .padding()
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 12)
        )
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("subscription-notice")
    }
}
