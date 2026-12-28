import SwiftUI

private struct UndeliveredRecordStyle: ViewModifier {
    let undelivered: Bool

    func body(content: Content) -> some View {
        content
            .undeliveredOpacity(undelivered)
            .undeliveredLabel(undelivered)
    }
}

extension View {
    func undeliveredRecord(_ undelivered: Bool) -> some View {
        modifier(UndeliveredRecordStyle(undelivered: undelivered))
    }

    func undeliveredOpacity(_ undelivered: Bool) -> some View {
        animation(.easeInOut(duration: 0.25)) {
            $0.opacity(undelivered ? 0.55 : 1)
        }
    }

    func undeliveredLabel(_ undelivered: Bool) -> some View {
        accessibilityLabel { label in
            label
            if undelivered {
                Text("送信待ち")
            }
        }
    }
}
