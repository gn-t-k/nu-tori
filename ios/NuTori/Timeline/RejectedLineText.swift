import SwiftUI

struct RejectedLineText: View {
    let text: String
    let subject: Subject

    var body: some View {
        Text(text)
            .font(.footnote)
            .foregroundStyle(.secondary)
            .multilineTextAlignment(.trailing)
            .frame(maxWidth: .infinity, alignment: .trailing)
            .accessibilityIdentifier(subject.accessibilityIdentifier)
    }

    enum Subject {
        case weightRecord
        case meal
        case sentText

        var accessibilityIdentifier: String {
            switch self {
            case .weightRecord: "rejected-weight-line"
            case .meal: "rejected-meal-line"
            case .sentText: "rejected-sent-text-line"
            }
        }
    }
}
