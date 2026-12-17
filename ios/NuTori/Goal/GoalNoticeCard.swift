import NuToriCore
import SwiftUI

struct GoalNoticeCard: View {
    let notice: GoalNotice
    let open: (GoalSetupObservation.Entry) -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(notice.headline)
                .font(.subheadline.weight(.semibold))
                .fixedSize(horizontal: false, vertical: true)
            Text(notice.body)
                .font(.subheadline)
                .monospacedDigit()
                .fixedSize(horizontal: false, vertical: true)
            VStack(alignment: .trailing, spacing: 6) {
                Button(notice.actionTitle) {
                    open(notice.setupEntry)
                }
                .buttonStyle(.borderedProminent)
                .disabled(notice.unavailableText != nil)
                .accessibilityIdentifier("goal-notice-action")
                if let unavailableText = notice.unavailableText {
                    Text(unavailableText)
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                        .multilineTextAlignment(.trailing)
                        .fixedSize(horizontal: false, vertical: true)
                        .accessibilityIdentifier("goal-notice-unavailable")
                }
            }
            .frame(maxWidth: .infinity, alignment: .trailing)
        }
        .padding()
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 12)
        )
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("goal-notice")
    }
}
