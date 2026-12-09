import NuToriCore

extension MealCard {
    var eatenTimeText: String {
        switch eatenTime {
        case .clock(let clock):
            WeightAmountText.clock(clock)
        case .dayAndClock(let day, let clock):
            "\(TimelineDayText.label(for: day))\(WeightAmountText.clock(clock))"
        }
    }

    var sentTimeText: String {
        WeightAmountText.clock(sentTime)
    }
}
