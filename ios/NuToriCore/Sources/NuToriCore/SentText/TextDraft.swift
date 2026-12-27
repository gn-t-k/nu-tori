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
        let remaining = Self.maximumLength - trimmedLength
        if isOverLimit {
            return .over(-remaining)
        }
        return remaining < Self.remainingShownBelow ? .remaining(remaining) : nil
    }

    var isOverLimit: Bool { trimmedLength > Self.maximumLength }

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

    func left(afterSending sent: TextDraft) -> TextDraft {
        guard !sent.text.isEmpty, text.hasPrefix(sent.text) else { return self }
        return TextDraft(text: String(text.dropFirst(sent.text.count)))
    }

    public enum LengthNotice: Equatable, Sendable {
        case remaining(Int)
        // 負の数では超えたことが伝わりにくいため、超えた字数を持つ（#454）
        case over(Int)
    }

    private var insertedPreset: TextPreset?

    private static let remainingShownBelow = 50
    private static let maximumLength = Int(
        AcceptedRange.sentTextBodyTrimmedLength.bounds.upperBound)

    private var trimmedLength: Int {
        text.trimmingCharacters(in: .whitespacesAndNewlines).unicodeScalars.count
    }
}
