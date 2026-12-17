public enum GoalSetupStart: Sendable, Equatable {
    case first(firstUseDay: CalendarDay, hasWeightRecords: Bool)
    case restart(currentGoalStartedDay: CalendarDay)

    public init(
        goals: [Goal], hasWeightRecords: Bool, startedOn: String?, today: CalendarDay
    ) {
        if let current = goals.first(where: { $0.closure == nil }) {
            self = .restart(currentGoalStartedDay: current.startedDay)
        } else {
            self = .first(
                firstUseDay: startedOn.flatMap(CalendarDay.init(yearMonthDay:)) ?? today,
                hasWeightRecords: hasWeightRecords)
        }
    }

    var isFirst: Bool {
        switch self {
        case .first: true
        case .restart: false
        }
    }

    func startDay(today: CalendarDay) -> CalendarDay {
        switch self {
        case .first: today
        case .restart(let currentGoalStartedDay): max(today, currentGoalStartedDay)
        }
    }
}
