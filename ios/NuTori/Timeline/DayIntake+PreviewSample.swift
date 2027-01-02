#if DEBUG
    import NuToriCore

    extension DayIntake {
        static func sample(
            of food: DayFood, againstGuide: Bool, addingDishCount: Int
        ) -> DayIntake {
            sample(
                of: food, againstGuide: againstGuide,
                adding: UsualDishCandidate.samples.prefix(addingDishCount).map(\.contents))
        }

        static func sample(
            of food: DayFood, againstGuide: Bool, adding dishes: [DishContents]
        ) -> DayIntake {
            DayIntake(
                food: food,
                dailyGuide: againstGuide
                    ? DailyGuide.sample(for: .sampleLosing(startedOn: .sampleToday)).amounts : nil,
                adding: dishes)
        }
    }

    extension DayFood {
        static func sample(mealCount: Int) -> DayFood {
            DayFood(
                meals: [(7, 40), (12, 10), (19, 30), (21, 0)].prefix(mealCount).map {
                    hour, minute in
                    .sampleEstimated(.sample(on: .sampleToday, at: hour, minute))
                })
        }

        static let sampleKilocaloriesOnly = DayFood(meals: [.sampleKilocaloriesOnly])

        static let sampleWithKilocaloriesOnlyMeal = DayFood(meals: [
            .sampleEstimated(.sample(on: .sampleToday, at: 7, 40)), .sampleKilocaloriesOnly,
        ])
    }
#endif
