#if DEBUG
    import Foundation
    import NuToriCore

    extension Meal {
        static func sample(
            on day: CalendarDay, at hour: Int, _ minute: Int, photoCount: Int = 1
        ) -> Meal {
            let eatenAt = sampleInstant(on: day, at: hour, minute)
            return Meal(
                id: UUID(),
                eatenAt: eatenAt,
                eatenUtcOffsetSeconds: sampleTimeZone.secondsFromGMT(for: eatenAt),
                sentAt: eatenAt.addingTimeInterval(60),
                sentTimeZone: sampleTimeZone,
                entry: .captured(sentTextId: nil),
                photoIds: (0..<photoCount).map { _ in UUID() }
            )
        }

        static func samplePicked(
            eatenOn day: CalendarDay, at hour: Int, _ minute: Int, sentOn: CalendarDay,
            photoCount: Int
        ) -> Meal {
            let eatenAt = sampleInstant(on: day, at: hour, minute)
            return Meal(
                id: UUID(),
                eatenAt: eatenAt,
                eatenUtcOffsetSeconds: sampleTimeZone.secondsFromGMT(for: eatenAt),
                sentAt: sampleInstant(on: sentOn, at: 8, 0),
                sentTimeZone: sampleTimeZone,
                entry: .picked(sentTextId: nil),
                photoIds: (0..<photoCount).map { _ in UUID() }
            )
        }

        static func sampleCaptured(with sentText: SentText) -> Meal {
            Meal(
                id: UUID(),
                eatenAt: sentText.sentAt,
                eatenUtcOffsetSeconds: sampleTimeZone.secondsFromGMT(for: sentText.sentAt),
                sentAt: sentText.sentAt,
                sentTimeZone: sentText.timeZone,
                entry: .captured(sentTextId: sentText.id),
                photoIds: [UUID()]
            )
        }

        static func sampleWritten(
            from sentText: SentText, eatenOn day: CalendarDay, at hour: Int, _ minute: Int
        ) -> Meal {
            let eatenAt = sampleInstant(on: day, at: hour, minute)
            return Meal(
                id: UUID(),
                eatenAt: eatenAt,
                eatenUtcOffsetSeconds: sampleTimeZone.secondsFromGMT(for: eatenAt),
                sentAt: sentText.sentAt,
                sentTimeZone: sentText.timeZone,
                entry: .written(sentTextId: sentText.id),
                photoIds: []
            )
        }

        private static let sampleTimeZone = TimeZone(identifier: "Asia/Tokyo")!

        private static func sampleInstant(on day: CalendarDay, at hour: Int, _ minute: Int)
            -> Date
        {
            var calendar = Calendar(identifier: .gregorian)
            calendar.timeZone = sampleTimeZone
            return calendar.date(
                from: DateComponents(
                    year: day.year, month: day.month, day: day.day, hour: hour, minute: minute))!
        }
    }
#endif
