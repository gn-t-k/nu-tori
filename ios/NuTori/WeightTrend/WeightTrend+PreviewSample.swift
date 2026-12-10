#if DEBUG
    import NuToriCore

    extension WeightTrend {
        static func sample(
            from first: CalendarDay, through last: CalendarDay, startingAt kilograms: Double,
            perDay change: Double
        ) -> WeightTrend {
            WeightTrend(
                days: (0...first.distance(to: last)).map { offset in
                    WeightTrend.Day(
                        day: first.advanced(by: offset),
                        kilograms: kilograms + change * Double(offset))
                })
        }

        static let sampleWeeklyReviewed = sample(
            from: Goal.sampleWeeklyReviewed.startedDay,
            through: Goal.sampleWeeklyReviewed.startedDay.advanced(by: 9), startingAt: 72.4,
            perDay: -0.05)
    }
#endif
