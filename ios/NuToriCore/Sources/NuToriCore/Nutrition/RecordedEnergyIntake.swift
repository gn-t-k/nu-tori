public struct RecordedEnergyIntake: Hashable, Sendable {
    public let day: CalendarDay
    public let kilocalories: Double
    public let kilocaloriesBySlot: [MealSlot: Double]

    public init(
        day: CalendarDay, kilocalories: Double, kilocaloriesBySlot: [MealSlot: Double]
    ) {
        self.day = day
        self.kilocalories = kilocalories
        self.kilocaloriesBySlot = kilocaloriesBySlot
    }

    init?(day: CalendarDay, meals: [MealCard]) {
        var total = 0.0
        var bySlot: [MealSlot: Double] = [:]
        for card in meals {
            guard let kilocalories = card.wholeKilocalories else { return nil }
            total += kilocalories
            if let slot = MealSlot(at: card.meal.eatenClockTime) {
                bySlot[slot, default: 0] += kilocalories
            }
        }
        self.init(day: day, kilocalories: total, kilocaloriesBySlot: bySlot)
    }

    func omitting(_ slots: [MealSlot]) -> RecordedEnergyIntake {
        RecordedEnergyIntake(
            day: day,
            kilocalories: slots.reduce(kilocalories) { $0 - (kilocaloriesBySlot[$1] ?? 0) },
            kilocaloriesBySlot: kilocaloriesBySlot.filter { !slots.contains($0.key) })
    }
}

extension MealCard {
    fileprivate var wholeKilocalories: Double? {
        guard !state.awaitsPhotoEstimation, state.isSettled || !contents.dishes.isEmpty,
            contents.dishes.allSatisfy(\.hasWholeKilocalories),
            case .exactly(let kilocalories) = contents.totals[.energyKcal]
        else { return nil }
        return kilocalories
    }
}

extension DishContents {
    fileprivate var hasWholeKilocalories: Bool {
        switch progress {
        case .settled: true
        case .noDishes: ingredients.isEmpty
        case .failed, .notSent, .estimating, .deferredToNextDay, .awaitingSubscription,
            .addingIngredient:
            false
        }
    }
}
