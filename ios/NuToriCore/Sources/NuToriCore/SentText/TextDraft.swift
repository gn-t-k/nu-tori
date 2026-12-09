import Foundation

public struct TextDraft: Equatable, Sendable {
    public var text: String {
        didSet {
            if text.isEmpty {
                insertedPreset = nil
            }
        }
    }

    public static let empty = TextDraft(text: "")

    public init(text: String) {
        self.text = text
    }

    public var canSend: Bool {
        SentText.acceptedBody(typed: text) != nil
    }

    public var showsPresets: Bool { text.isEmpty }

    public var lengthNotice: LengthNotice? {
        let upperBound = Int(AcceptedRange.sentTextBodyTrimmedLength.bounds.upperBound)
        let remaining = upperBound - trimmedLength
        if remaining < 0 {
            return .over(-remaining)
        }
        return remaining < Self.remainingShownBelow ? .remaining(remaining) : nil
    }

    public var sentEvent: ClientUsageEvent {
        .textSent(
            preset: insertedPreset,
            editedPreset: insertedPreset.map { $0.text != text } ?? false,
            length: trimmedLength)
    }

    public mutating func insert(_ preset: TextPreset) {
        text = preset.text
        insertedPreset = preset
    }

    public enum LengthNotice: Equatable, Sendable {
        case remaining(Int)
        /// 負の数では超えたことが伝わりにくいため、超えた字数を持つ（#454）
        case over(Int)
    }

    private var insertedPreset: TextPreset?

    private static let remainingShownBelow = 50

    private var trimmedLength: Int {
        text.trimmingCharacters(in: .whitespacesAndNewlines).unicodeScalars.count
    }
}
