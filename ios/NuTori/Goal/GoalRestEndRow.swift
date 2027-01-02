import NuToriCore
import SwiftUI

struct GoalRestEndRow: View {
    let resting: GoalOverview.Resting
    let ending: GoalEaseFlow.Ending
    let end: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Button {
                confirmsEnding = true
            } label: {
                HStack(spacing: 8) {
                    Text("休みを終える")
                        .foregroundStyle(ending == .ending ? Color.secondary : Color.accentColor)
                    if ending == .ending {
                        ProgressView()
                    }
                }
                .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
                .padding(.horizontal)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .disabled(ending == .ending)
            .accessibilityIdentifier("goal-rest-end")
            .confirmationDialog(
                "休みを終えますか？", isPresented: $confirmsEnding, titleVisibility: .visible
            ) {
                Button("休みを終える", action: end)
                Button("キャンセル", role: .cancel) {}
            } message: {
                Text(resting.endConfirmation)
            }
            if ending == .failed {
                Text("インターネットにつながると、休みを終えられます。")
                    .font(.footnote)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.horizontal)
                    .padding(.bottom, 12)
                    .accessibilityIdentifier("goal-rest-end-failed")
            }
        }
    }

    @State private var confirmsEnding = false
}
