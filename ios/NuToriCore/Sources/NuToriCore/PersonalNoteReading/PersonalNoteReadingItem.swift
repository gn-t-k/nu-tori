public import Foundation

public struct PersonalNoteReadingItem: Hashable, Sendable {
    public let sentTextId: UUID
    public let lines: [Line]
    public let introducesRemembering: Bool

    public init(sentTextId: UUID, lines: [Line], introducesRemembering: Bool) {
        self.sentTextId = sentTextId
        self.lines = lines
        self.introducesRemembering = introducesRemembering
    }

    static func items(
        _ readings: [PersonalNoteReading], notes: [PersonalNote], sentTexts: [SentText],
        remembering: RememberingSetting
    ) -> [PersonalNoteReadingItem] {
        let readIds = Set(readings.map(\.sentTextId))
        let firstReadId = sentTexts.filter { readIds.contains($0.id) }
            .min { $0.sentAt < $1.sentAt }?.id
        return readings.compactMap {
            PersonalNoteReadingItem(
                $0, notes: notes, introducesRemembering: $0.sentTextId == firstReadId,
                remembering: remembering)
        }
    }

    private init?(
        _ reading: PersonalNoteReading, notes: [PersonalNote], introducesRemembering: Bool,
        remembering: RememberingSetting
    ) {
        let bodies = Dictionary(
            notes.map { ($0.id, $0.body) }, uniquingKeysWith: { _, last in last })
        var lines: [Line] = []
        for change in reading.changes {
            guard
                let content = Line.Content(
                    change.kind, bodies: bodies, remembering: remembering)
            else { continue }
            if case .declined = content, lines.contains(where: { $0.content == content }) {
                continue
            }
            lines.append(Line(changeId: change.id, content: content))
        }
        guard !lines.isEmpty else { return nil }
        self.init(
            sentTextId: reading.sentTextId, lines: lines,
            introducesRemembering: introducesRemembering)
    }

    public struct Line: Hashable, Sendable, Identifiable {
        public let changeId: UUID
        public let content: Content

        public init(changeId: UUID, content: Content) {
            self.changeId = changeId
            self.content = content
        }

        public var id: UUID { changeId }

        public enum Content: Hashable, Sendable {
            case remembered(String)
            case replaced(from: String, to: String)
            case removed(String)
            case question(String)
            case declined(remembersOnlyPreferences: Bool)
            case undone

            init?(
                _ kind: PersonalNoteReading.Kind, bodies: [UUID: String],
                remembering: RememberingSetting
            ) {
                switch kind {
                case .added(let noteId), .replaced(let noteId, nil):
                    guard let body = bodies[noteId] else { return nil }
                    self = .remembered(body)
                case .replaced(let noteId, let previousBody?):
                    guard let body = bodies[noteId] else { return nil }
                    self = .replaced(from: previousBody, to: body)
                case .removed(_, let previousBody):
                    guard let previousBody else { return nil }
                    self = .removed(previousBody)
                case .asked(_, let body): self = .question(body)
                case .declined:
                    self = .declined(
                        remembersOnlyPreferences: remembering.remembersFromConversation
                            && !remembering.remembersHealthConditions)
                case .undone: self = .undone
                }
            }
        }
    }
}
