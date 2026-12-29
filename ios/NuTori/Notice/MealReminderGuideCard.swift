import SwiftUI

struct MealReminderGuideCard: View {
    let openAccount: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("食事の記録がないときに、通知でお知らせします。この通知はアカウント画面でオフにできます。")
                .foregroundStyle(.secondary)
                .fixedSize(horizontal: false, vertical: true)
            Button(action: openAccount) {
                Text("アカウントを開く")
                    .fontWeight(.semibold)
                    .frame(minHeight: 44)
                    .contentShape(Rectangle())
            }
            .accessibilityIdentifier("meal-reminder-guide-open-account")
        }
        .font(.subheadline)
        .padding()
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 12)
        )
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("meal-reminder-guide")
    }
}
