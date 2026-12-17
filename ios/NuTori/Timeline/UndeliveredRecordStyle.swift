import SwiftUI

private struct UndeliveredRecordStyle: ViewModifier {
    let undelivered: Bool

    func body(content: Content) -> some View {
        content
            .animation(.easeInOut(duration: 0.25)) {
                $0.opacity(undelivered ? 0.55 : 1)
            }
            .accessibilityLabel { label in
                label
                if undelivered {
                    Text("送信待ち")
                }
            }
    }
}

extension View {
    func undeliveredRecord(_ undelivered: Bool) -> some View {
        modifier(UndeliveredRecordStyle(undelivered: undelivered))
    }
}
