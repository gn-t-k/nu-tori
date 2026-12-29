import NuToriAPI

public enum MealSlot: String, Hashable, Sendable, CaseIterable {
    case breakfast
    case lunch
    case dinner

    public var name: String {
        switch self {
        case .breakfast: "朝ごはん"
        case .lunch: "お昼"
        case .dinner: "晩ごはん"
        }
    }
}

extension MealSlot {
    init(_ synced: SyncedMealSlot) {
        self =
            switch synced {
            case .breakfast: .breakfast
            case .lunch: .lunch
            case .dinner: .dinner
            }
    }
}

extension SyncedMealSlot {
    init(_ slot: MealSlot) {
        self =
            switch slot {
            case .breakfast: .breakfast
            case .lunch: .lunch
            case .dinner: .dinner
            }
    }
}
