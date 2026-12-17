import SwiftUI

struct GoalSetupWheelSheet<Wheels: View>: View {
    let title: String
    let confirm: () -> Void
    @ViewBuilder let wheels: () -> Wheels
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            HStack(spacing: 0) {
                wheels()
            }
            .padding(.horizontal)
            .navigationTitle(title)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("キャンセル") { dismiss() }
                        .accessibilityIdentifier("goal-setup-wheel-cancel")
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("完了") {
                        confirm()
                        dismiss()
                    }
                    .accessibilityIdentifier("goal-setup-wheel-confirm")
                }
            }
        }
        .presentationDetents([.medium])
    }
}
