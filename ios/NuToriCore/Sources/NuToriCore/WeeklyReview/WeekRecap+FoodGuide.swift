public import NuToriAPI

extension WeekRecap {
    public enum FoodGuide: Hashable, Sendable {
        case same(DailyGuidePlan)
        case includingRest(average: DailyGuidePlan, days: [Day])

        public struct Day: Hashable, Sendable {
            public let day: CalendarDay
            public let amounts: DailyGuidePlan

            public init(day: CalendarDay, amounts: DailyGuidePlan) {
                self.day = day
                self.amounts = amounts
            }
        }

        public var label: String {
            switch self {
            case .same: "1日の目安"
            case .includingRest: "1日の目安の平均"
            }
        }

        public var amounts: DailyGuidePlan {
            switch self {
            case .same(let amounts), .includingRest(let amounts, _): amounts
            }
        }

        init?(days: [WeekRecap.Day], guideOfWeek: DailyGuideForDay, records: GoalRecords) {
            let guides = days.compactMap { day in
                DailyGuideForDay(
                    on: day.day, goals: records.goals, dailyGuides: records.dailyGuides
                ).map { (day: day, guide: $0) }
            }
            guard guides.contains(where: { $0.guide.rest != nil }) else {
                guard let amounts = guideOfWeek.dailyGuide?.amounts else { return nil }
                self = .same(amounts)
                return
            }
            let recorded = guides.filter { $0.day.food.figures != nil }
            let averaged = (recorded.isEmpty ? guides : recorded).compactMap(\.guide.amounts)
            guard !averaged.isEmpty else { return nil }
            func average(_ amount: KeyPath<DailyGuidePlan, Int>) -> Int {
                let sum = averaged.reduce(0) { $0 + $1[keyPath: amount] }
                return Int((Double(sum) / Double(averaged.count)).rounded())
            }
            self = .includingRest(
                average: DailyGuidePlan(
                    energyKilocalories: average(\.energyKilocalories),
                    proteinGrams: average(\.proteinGrams), fatGrams: average(\.fatGrams),
                    carbohydrateGrams: average(\.carbohydrateGrams)),
                days: guides.compactMap { day, guide in
                    guide.amounts.map { Day(day: day.day, amounts: $0) }
                })
        }
    }
}
