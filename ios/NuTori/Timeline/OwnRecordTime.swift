import SwiftUI

struct OwnRecordTime: View {
    let text: String

    var body: some View {
        Text(text)
            .font(.caption2)
            .foregroundStyle(.secondary)
            .monospacedDigit()
            .accessibilityHidden(true)
    }
}

extension View {
    func ownRecordTime(_ text: String) -> some View {
        HStack(alignment: .bottom, spacing: 6) {
            OwnRecordTime(text: text)
            self
        }
        .frame(maxWidth: .infinity, alignment: .trailing)
    }
}
