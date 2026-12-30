import SwiftUI

struct AppStoreRatingGuideCard: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("改善点はありますか？評価していただけると、開発者の励みになります。")
                .foregroundStyle(.secondary)
                .fixedSize(horizontal: false, vertical: true)
            Button {
                openURL(PublicPages.appStoreReview)
            } label: {
                Text("App Store を開く")
                    .fontWeight(.semibold)
                    .frame(minHeight: 44)
                    .contentShape(Rectangle())
            }
            .accessibilityIdentifier("app-store-rating-guide-open")
        }
        .font(.subheadline)
        .padding()
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 12)
        )
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("app-store-rating-guide")
    }

    @Environment(\.openURL) private var openURL
}
