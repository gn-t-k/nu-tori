#if DEBUG
    import Foundation
    import NuToriCore

    extension PersonalNoteList {
        static let sample = sample(bodies: ["えびは食べられない", "夕飯はコンビニで買うことが多い", "お酒は週末だけ飲む"])

        static func sampleOfLongBodies(_ count: Int) -> PersonalNoteList {
            sample(
                bodies: Array(
                    repeating: String(
                        repeating: "夕飯は家族と食べるので、量は減らさずに品目で調整したい。", count: 17
                    ), count: count))
        }

        static func sample(bodies: [String], undeliveredCount: Int = 0) -> PersonalNoteList {
            let notes = bodies.enumerated().map { index, body in
                PersonalNote(
                    id: UUID(), body: body,
                    addedAt: Date(timeIntervalSince1970: Double(1_792_368_000 + index)))
            }
            return PersonalNoteList(
                notes: notes,
                undelivered: UndeliveredRecords(
                    records: notes.suffix(undeliveredCount).map {
                        UndeliveredRecords.Record(kind: .personalNote, id: $0.id)
                    }))
        }
    }
#endif
