public struct HealthBodyData: Sendable, Equatable {
    public let heightCentimeters: Double?
    public let age: Int?
    public let sex: BiologicalSex?
    public let dailySteps: [CalendarDay: Int]

    public init(
        heightCentimeters: Double?,
        age: Int?,
        sex: BiologicalSex?,
        dailySteps: [CalendarDay: Int]
    ) {
        self.heightCentimeters = heightCentimeters
        self.age = age
        self.sex = sex
        self.dailySteps = dailySteps
    }
}
