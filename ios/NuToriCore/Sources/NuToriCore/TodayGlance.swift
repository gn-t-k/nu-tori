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
                intake: DayIntake(
                    food: DayFood(meals: meals.filter { $0.meal.day == day }),
                    dailyGuide: DailyGuideForDay(
                        on: day, goals: goals, dailyGuides: dailyGuides)?.dailyGuide))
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
        public let remainder: EatenAgainstGuide.Remainder
        public let hasWeightRecord: Bool
        public let macros: Macros?

        public static let empty = Day(
            remainder: EatenAgainstGuide.Remainder(eatenWithoutGuide: .unknown, of: .energyKcal),
            hasWeightRecord: false, macros: nil)

        public init(
            remainder: EatenAgainstGuide.Remainder, hasWeightRecord: Bool, macros: Macros?
        ) {
            self.remainder = remainder
            self.hasWeightRecord = hasWeightRecord
            self.macros = macros
        }

        init(hasWeightRecord: Bool, intake: DayIntake) {
            self.init(
                remainder: intake.remainder, hasWeightRecord: hasWeightRecord,
                macros: Macros(intake.breakdown))
        }

        public init(from decoder: any Decoder) throws {
            let container = try decoder.container(keyedBy: CodingKeys.self)
            self.init(
                remainder: try container.decodeIfPresent(
                    EatenAgainstGuide.Remainder.self, forKey: .remainder)
                    ?? KilocaloriesBeforeRemainder(from: decoder).remainder,
                hasWeightRecord: try container.decode(Bool.self, forKey: .hasWeightRecord),
                macros: try container.decodeIfPresent(Macros.self, forKey: .macros))
        }

        private struct KilocaloriesBeforeRemainder: Decodable {
            let remainingKilocalories: Int?
            let eatenKilocalories: Int?

            var remainder: EatenAgainstGuide.Remainder {
                if let remainingKilocalories {
                    return EatenAgainstGuide.Remainder(
                        standing: remainingKilocalories < 0 ? .over : .below,
                        amount: abs(remainingKilocalories), of: .energyKcal)
                }
                return EatenAgainstGuide.Remainder(
                    standing: nil, amount: eatenKilocalories, isBound: false, of: .energyKcal)
            }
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
                    eatenWithoutGuide: eaten[nutrient], of: nutrient),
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
