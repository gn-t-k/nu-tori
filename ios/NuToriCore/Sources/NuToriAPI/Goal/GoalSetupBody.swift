public struct GoalSetupBody: Sendable, Equatable {
    public let sex: Sex
    public let heightCentimeters: Double
    public let ageYears: Int
    public let activity: Activity

    public init(sex: Sex, heightCentimeters: Double, ageYears: Int, activity: Activity) {
        self.sex = sex
        self.heightCentimeters = heightCentimeters
        self.ageYears = ageYears
        self.activity = activity
    }

    public enum Sex: Sendable, Equatable {
        case male
        case female
    }

    public enum Activity: Sendable, Equatable {
        case steps([String: Int])
        case level(Level)
    }

    public enum Level: Sendable, Equatable, CaseIterable {
        case sedentary
        case standing
        case active
    }
}
