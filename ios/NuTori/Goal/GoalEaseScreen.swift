import NuToriCore
import SwiftUI

struct GoalEaseScreen: View {
    let easing: GoalOverview.Ease?
    let ease: GoalEaseInteraction
    let end: () -> Void

    var body: some View {
        ScrollView {
            GoalEaseCard(ease: ease)
                .padding()
                .animation(reduceMotion ? nil : .default, value: ease.stage)
        }
        .background(Color(.systemGroupedBackground))
        .navigationTitle("きついとき")
        .navigationBarTitleDisplayMode(.inline)
        .onAppear {
            guard !hasOpened else { return }
            hasOpened = true
            ease.open()
        }
        .onChange(of: easing) { _, easing in
            if easing != .offered { end() }
        }
        .onChange(of: ease.stage) { previous, stage in
            if case .deciding = previous, stage == .closed { end() }
        }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("goal-ease-screen")
    }

    @State private var hasOpened = false
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
}
