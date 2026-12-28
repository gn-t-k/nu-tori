#if DEBUG
    import NuToriCore

    extension DayIntake {
        static func sample(
            of food: DayFood, againstGuide: Bool, addingDishCount: Int
        ) -> DayIntake {
            DayIntake(
                food: food,
                dailyGuide: againstGuide
                    ? DailyGuide.sample(for: .sampleLosing(startedOn: .sampleToday)) : nil,
                adding: UsualDishCandidate.samples.prefix(addingDishCount).map(\.contents))
        }
    }

    extension DayFood {
        static func sample(mealCount: Int) -> DayFood {
            DayFood(
                meals: [(7, 40), (12, 10), (19, 30)].prefix(mealCount).map { hour, minute in
                    .sampleEstimated(.sample(on: .sampleToday, at: hour, minute))
                })
        }
    }
#endif
