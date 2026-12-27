public import Foundation

public struct TodayGlance: Codable, Hashable, Sendable {
    let day: CalendarDay
    let today: Ring
    let nextDay: Ring

    public static let appGroup = "group.app.nu-tori"
    public static let widgetKind = "TodayGlance"

    public static var sharedFile: URL? {
        #if canImport(Darwin)
            FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: appGroup)?
                .appending(path: "today-glance.json")
        #else
            nil
        #endif
    }

    public init(
        today: CalendarDay, weightRecords: [WeightRecord], meals: [MealCard], goals: [Goal],
        dailyGuides: [DailyGuide]
    ) {
        let ring = { (day: CalendarDay) in
            Ring(
                DayRing(
                    hasWeightRecord: weightRecords.contains { $0.day == day },
                    food: DayFood(meals: meals.filter { $0.meal.day == day }),
                    dailyGuide: DailyGuideForDay(on: day, goals: goals, dailyGuides: dailyGuides)?
                        .dailyGuide))
        }
        day = today
        self.today = ring(today)
        nextDay = ring(today.advanced(by: 1))
    }

    public func ring(on shownDay: CalendarDay) -> Ring? {
        if shownDay == day { return today }
        if shownDay == day.advanced(by: 1) { return nextDay }
        return nil
    }

    public struct Ring: Codable, Hashable, Sendable {
        public let arcs: DayRing.Arcs?
        public let exceedsDailyGuide: Bool
        public let remainingKilocalories: Int?
        public let eatenKilocalories: Int?
        public let hasWeightRecord: Bool

        public static let empty = Ring(
            arcs: nil, exceedsDailyGuide: false, remainingKilocalories: nil, eatenKilocalories: nil,
            hasWeightRecord: false)

        public init(
            arcs: DayRing.Arcs?, exceedsDailyGuide: Bool, remainingKilocalories: Int?,
            eatenKilocalories: Int?, hasWeightRecord: Bool
        ) {
            self.arcs = arcs
            self.exceedsDailyGuide = exceedsDailyGuide
            self.remainingKilocalories = remainingKilocalories
            self.eatenKilocalories = eatenKilocalories
            self.hasWeightRecord = hasWeightRecord
        }

        public var remainder: EatenAgainstGuide.Remainder {
            guard let remainingKilocalories else {
                return EatenAgainstGuide.Remainder(
                    lead: eatenKilocalories.map { _ in "食べた" },
                    number: eatenKilocalories.map {
                        NutritionText.number(.exactly(Double($0)), of: .energyKcal)
                    } ?? "—",
                    unit: Nutrient.energyKcal.unit)
            }
            let isOver = remainingKilocalories < 0
            return EatenAgainstGuide.Remainder(
                lead: isOver ? "超過" : "あと",
                number: NutritionText.number(
                    .exactly(Double(abs(remainingKilocalories))), of: .energyKcal),
                unit: Nutrient.energyKcal.unit)
        }

        init(_ dayRing: DayRing) {
            let eaten: NutrientAmount =
                switch dayRing.food {
                case .noMeals: .exactly(0)
                case .figures(let figures): figures.totals[.energyKcal]
                case .allPending, .unavailable: .unknown
                }
            self.init(
                arcs: dayRing.arcs, exceedsDailyGuide: dayRing.exceedsDailyGuide,
                remainingKilocalories: dayRing.dailyGuide.flatMap {
                    EatenAgainstGuide(eaten: eaten, guide: $0.energyKilocalories, of: .energyKcal)
                        .remaining
                },
                eatenKilocalories: dayRing.dailyGuide == nil
                    ? eaten.value.map { Int($0.rounded()) } : nil,
                hasWeightRecord: dayRing.hasWeightRecord)
        }
    }
}

extension TodayGlance {
    init(
        reading cache: any RecordCacheReading, today: CalendarDay,
        unsentDishWrites: [UUID: UnsentDishWrite]
    )
        async throws
    {
        let records = TimelineRecords(
            meals: try await cache.meals(),
            mealEstimationStatuses: try await cache.read(MealEstimationStatusSyncing.self) {
                try $0.all()
            },
            dishes: try await cache.dishes(),
            dishEstimationStatuses: try await cache.read(DishEstimationStatusSyncing.self) {
                try $0.all()
            },
            ingredients: try await cache.ingredients(),
            sentTexts: [], sentTextStatuses: [], replies: [])
        self.init(
            today: today,
            weightRecords: try await cache.weightRecords(),
            meals: records.mealCards(recordedOnThisDevice: [], unsentDishWrites: unsentDishWrites),
            goals: try await cache.goals(),
            dailyGuides: try await cache.dailyGuides())
    }
}
