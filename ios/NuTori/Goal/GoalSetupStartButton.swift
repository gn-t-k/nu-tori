import SwiftUI

struct GoalSetupStartButton: View {
    let title: String
    let identifier: String
    let isDeciding: Bool
    let decide: () -> Void

    var body: some View {
        Button(action: decide) {
            HStack(spacing: 8) {
                if isDeciding {
                    ProgressView()
                        .tint(.white)
                }
                Text(title)
            }
            .frame(maxWidth: .infinity)
        }
        .buttonStyle(.borderedProminent)
        .controlSize(.large)
        .accessibilityIdentifier(identifier)
    }
}
