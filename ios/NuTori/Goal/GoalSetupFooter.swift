import NuToriCore
import SwiftUI

struct GoalSetupFooter<Primary: View>: View {
    let page: GoalSetupPage
    let goBack: () -> Void
    @ViewBuilder let primary: () -> Primary

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: 12) {
                backButton
                Spacer(minLength: 0)
                primary()
            }
            VStack(alignment: .leading, spacing: 12) {
                backButton
                primary()
                    .frame(maxWidth: .infinity, alignment: .trailing)
            }
        }
    }

    @ViewBuilder private var backButton: some View {
        if page != .direction {
            Button("戻る", action: goBack)
                .buttonStyle(.bordered)
                .accessibilityIdentifier("goal-setup-back")
        }
    }
}
