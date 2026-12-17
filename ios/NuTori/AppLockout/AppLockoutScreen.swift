import SwiftUI

struct AppLockoutScreen: View {
    init(isOpening: Bool, openUpdate: @escaping () async -> Void) {
        _isOpening = State(initialValue: isOpening)
        self.openUpdate = openUpdate
    }

    let openUpdate: () async -> Void

    var body: some View {
        VStack(spacing: 0) {
            ViewThatFits(in: .vertical) {
                message
                    .frame(maxHeight: .infinity)
                ScrollView {
                    message
                }
            }
            Button {
                guard !isOpening else { return }
                isOpening = true
                Task {
                    await openUpdate()
                    isOpening = false
                }
            } label: {
                HStack {
                    Text("更新する")
                    if isOpening {
                        ProgressView()
                            .tint(.white)
                    }
                }
                .frame(maxWidth: .infinity)
            }
            .buttonStyle(.borderedProminent)
            .controlSize(.large)
            .padding([.horizontal, .bottom])
        }
        .background(Color(.systemGroupedBackground))
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("app-lockout")
    }

    @State private var isOpening: Bool

    private var message: some View {
        VStack(spacing: 12) {
            Image(systemName: "arrow.up.circle")
                .font(.largeTitle)
                .foregroundStyle(.tint)
                .accessibilityHidden(true)
            Text("アップデートしてください")
                .font(.title2.bold())
                .multilineTextAlignment(.center)
            Text("このバージョンの nu-tori は使えなくなりました。最新のバージョンに更新すると、続けて使えます。")
                .font(.body)
                .foregroundStyle(.secondary)
                .multilineTextAlignment(.center)
        }
        .padding()
    }
}
