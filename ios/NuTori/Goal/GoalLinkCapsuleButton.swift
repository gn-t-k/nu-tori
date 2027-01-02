import NuToriCore
import SwiftUI

struct GoalLinkCapsuleButton: View {
    let capsule: GoalLinkCapsule
    let open: () -> Void

    var body: some View {
        Button(action: open) {
            Text(capsule.text)
                .font(.footnote.weight(.semibold))
                .monospacedDigit()
                .lineLimit(1)
                .foregroundStyle(Color.accentColor)
                // ナビゲーションバーの左は狭く割り当てられるので、1行を縮めずに出す
                .fixedSize()
        }
        .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
        .accessibilityShowsLargeContentViewer()
        .accessibilityLabel("目標、\(capsule.text)")
        .accessibilityValue("進み具合 \(capsule.progressPercent)%")
        .accessibilityHint("目標の画面を開きます")
        .accessibilityIdentifier("goal-link")
    }
}
