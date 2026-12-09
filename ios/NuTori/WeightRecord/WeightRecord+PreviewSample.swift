#if DEBUG
    import Foundation
    import NuToriCore

    extension WeightRecord {
        static func sample(
            _ kilograms: Double, on day: CalendarDay, at hour: Int, _ minute: Int,
            from inputSource: InputSource
        ) -> WeightRecord {
            let timeZone = TimeZone(identifier: "Asia/Tokyo")!
            var calendar = Calendar(identifier: .gregorian)
            calendar.timeZone = timeZone
            let components = DateComponents(
                year: day.year, month: day.month, day: day.day, hour: hour, minute: minute)
            return WeightRecord(
                id: UUID(),
                kilograms: kilograms,
                instant: calendar.date(from: components)!,
                timeZone: timeZone,
                inputSource: inputSource,
                version: 1
            )
        }

        static let sampleWeeklyReviewedWeek: [WeightRecord] = [2, 4, 5].map {
            .sample(
                72.2 - Double($0) * 0.1,
                on: Goal.sampleWeeklyReviewed.startedDay.advanced(by: $0), at: 7, 0,
                from: .manual)
        }
    }

    extension WeightRecord.InputSource {
        static let sampleScaleApp = WeightRecord.InputSource.imported(
            WeightRecord.ImportedSource(
                appName: "体重計アプリ",
                bundleId: "com.example.scale",
                healthKitSampleId: UUID(),
                bodyFat: nil
            )
        )
    }
#endif
