public import Foundation

public struct TodayGlance: Codable, Hashable, Sendable {
    let day: CalendarDay
    let today: Day
    let nextDay: Day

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
        let glance = { (day: CalendarDay) in
            Day(
                hasWeightRecord: weightRecords.contains { $0.day == day },
                food: DayFood(meals: meals.filter { $0.meal.day == day }),
                dailyGuide: DailyGuideForDay(on: day, goals: goals, dailyGuides: dailyGuides)?
                    .dailyGuide)
        }
        day = today
        self.today = glance(today)
        nextDay = glance(today.advanced(by: 1))
    }

    public func glance(on shownDay: CalendarDay) -> Day? {
        if shownDay == day { return today }
        if shownDay == day.advanced(by: 1) { return nextDay }
        return nil
    }

    public struct Day: Codable, Hashable, Sendable {
        public let remainingKilocalories: Int?
        public let eatenKilocalories: Int?
        public let hasWeightRecord: Bool
        public let macros: Macros?

        public static let empty = Day(
            remainingKilocalories: nil, eatenKilocalories: nil, hasWeightRecord: false, macros: nil)

        public init(
            remainingKilocalories: Int?, eatenKilocalories: Int?, hasWeightRecord: Bool,
            macros: Macros?
        ) {
            self.remainingKilocalories = remainingKilocalories
            self.eatenKilocalories = eatenKilocalories
            self.hasWeightRecord = hasWeightRecord
            self.macros = macros
        }

        public var remainder: EatenAgainstGuide.Remainder {
            EatenAgainstGuide.Remainder(
                remaining: remainingKilocalories,
                eaten: eatenKilocalories.map { .exactly(Double($0)) } ?? .unknown, of: .energyKcal)
        }

        init(hasWeightRecord: Bool, food: DayFood, dailyGuide: DailyGuide?) {
            let eaten = food.eatenKilocalories
            self.init(
                remainingKilocalories: dailyGuide.flatMap {
                    EatenAgainstGuide(eaten: eaten, guide: $0.energyKilocalories, of: .energyKcal)
                        .remaining
                },
                eatenKilocalories: dailyGuide == nil ? eaten.value.map { Int($0.rounded()) } : nil,
                hasWeightRecord: hasWeightRecord,
                macros: Macros(DayIntake(food: food, dailyGuide: dailyGuide).breakdown))
        }
    }

    public struct Macros: Codable, Hashable, Sendable {
        public let protein: Macro
        public let fat: Macro
        public let carbohydrate: Macro

        public init(protein: Macro, fat: Macro, carbohydrate: Macro) {
            self.protein = protein
            self.fat = fat
            self.carbohydrate = carbohydrate
        }

        init(_ breakdown: DayIntake.Breakdown) {
            switch breakdown {
            case .againstGuide(_, let macros):
                self.init(
                    protein: Macro(macros.protein), fat: Macro(macros.fat),
                    carbohydrate: Macro(macros.carbohydrate))
            case .amounts(let eaten, _):
                self.init(
                    protein: Macro(eaten: eaten, of: .proteinG),
                    fat: Macro(eaten: eaten, of: .fatG),
                    carbohydrate: Macro(eaten: eaten, of: .carbohydrateG))
            }
        }
    }

    public struct Macro: Codable, Hashable, Sendable {
        public let figure: EatenAgainstGuide.Remainder
        public let bar: Bar?

        public init(figure: EatenAgainstGuide.Remainder, bar: Bar?) {
            self.figure = figure
            self.bar = bar
        }

        init(_ macro: DayIntake.Macro) {
            self.init(
                figure: macro.remainder,
                bar: Bar(eatenFraction: macro.eatenFraction, guideFraction: macro.guideFraction))
        }

        init(eaten: NutrientTotals, of nutrient: Nutrient) {
            self.init(
                figure: EatenAgainstGuide.Remainder(
                    lead: nil, number: NutritionText.number(eaten[nutrient], of: nutrient),
                    unit: NutritionText.unit(eaten[nutrient], of: nutrient)),
                bar: nil)
        }
    }

    public struct Bar: Codable, Hashable, Sendable {
        public let eatenFraction: Double
        public let guideFraction: Double?

        public init(eatenFraction: Double, guideFraction: Double?) {
            self.eatenFraction = eatenFraction
            self.guideFraction = guideFraction
        }

        public var exceedsGuide: Bool { guideFraction != nil }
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
