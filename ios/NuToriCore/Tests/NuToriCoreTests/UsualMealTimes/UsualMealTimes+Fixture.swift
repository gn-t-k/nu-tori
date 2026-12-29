import NuToriCore

extension UsualMealTimes {
    static let lunchAtNoon = UsualMealTimes(times: [.lunchAtNoon])

    static let lunchAndDinner = UsualMealTimes(times: [
        .lunchAtNoon,
        UsualMealTime(slot: .dinner, minuteOfDay: 19 * 60 + 30, slotMinutes: 17 * 60..<24 * 60),
    ])
}

extension UsualMealTime {
    static let lunchAtNoon = UsualMealTime(
        slot: .lunch, minuteOfDay: 12 * 60, slotMinutes: 10 * 60 + 30..<15 * 60)
}
