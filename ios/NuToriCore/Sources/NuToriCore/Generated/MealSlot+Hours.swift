// shared/meal-slots.json から書き出した。直すときは JSON を直し、scripts/check ios --fix で書き出し直す

extension MealSlot {
    /// その時間帯の、0時からの分（終わりを含まない）
    var minutesOfDay: Range<Int> {
        switch self {
        case .breakfast: 240..<630
        case .lunch: 630..<900
        case .dinner: 1020..<1440
        }
    }
}
