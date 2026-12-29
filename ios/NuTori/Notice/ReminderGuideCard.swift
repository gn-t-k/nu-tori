import NuToriCore
import SwiftUI

struct ReminderGuideCard: View {
    let topic: ReminderTopic
    let openAccount: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("\(topic.recordName)の記録がないときに、通知でお知らせします。この通知はアカウント画面でオフにできます。")
                .foregroundStyle(.secondary)
                .fixedSize(horizontal: false, vertical: true)
            Button(action: openAccount) {
                Text("アカウントを開く")
                    .fontWeight(.semibold)
                    .frame(minHeight: 44)
                    .contentShape(Rectangle())
            }
            .accessibilityIdentifier("\(identifier)-open-account")
        }
        .font(.subheadline)
        .padding()
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 12)
        )
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier(identifier)
    }

    private var identifier: String { "\(topic.rawValue)-reminder-guide" }
}

extension ReminderTopic {
    fileprivate var recordName: String {
        switch self {
        case .meals: "食事"
        case .weight: "体重"
        }
    }
}
