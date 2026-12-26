import NuToriCore
import SwiftUI

struct AiMessageText: View {
    let text: String
    let shownCount: Int?
    let isMenuEnabled: Bool
    let identifier: String

    var body: some View {
        if isSelecting {
            SelectableText(text: .reply(ReplyText(text)), tint: nil) {
                isSelecting = false
            }
        } else {
            ReplyTextView(text: ReplyText(String(text.prefix(shownCount ?? text.count))))
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(text)
                .accessibilityIdentifier(identifier)
                .contentShape(Rectangle())
                .modifier(
                    MessageTextMenu(
                        copyText: { ReplyText(text).plainText }, isEnabled: isMenuEnabled,
                        isSelecting: $isSelecting))
        }
    }

    @State private var isSelecting = false
}

extension View {
    func aiMessageWidth() -> some View {
        containerRelativeFrame(.horizontal, alignment: .leading) { width, _ in
            let widthRatio: CGFloat = 0.92
            return width * widthRatio
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

private struct ReplyTextView: View {
    let text: ReplyText

    var body: some View {
        VStack(alignment: .leading) {
            ForEach(Array(text.lines.enumerated()), id: \.offset) { _, line in
                if let marker = line.marker {
                    item(marker: marker, runs: line.runs)
                } else {
                    Text(Self.attributed(line.runs))
                }
            }
        }
        .font(.body)
        .foregroundStyle(.primary)
        .fixedSize(horizontal: false, vertical: true)
    }

    private func item(marker: String, runs: [ReplyText.Run]) -> some View {
        HStack(alignment: .firstTextBaseline) {
            Text(marker)
                .monospacedDigit()
            Text(Self.attributed(runs))
        }
    }

    private static func attributed(_ runs: [ReplyText.Run]) -> AttributedString {
        runs.reduce(into: AttributedString()) { text, run in
            switch run {
            case .plain(let part):
                text += AttributedString(part)
            case .bold(let part):
                var bold = AttributedString(part)
                bold.inlinePresentationIntent = .stronglyEmphasized
                text += bold
            }
        }
    }
}
