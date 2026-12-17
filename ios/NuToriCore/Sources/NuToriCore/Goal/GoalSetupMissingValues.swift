public import NuToriAPI

public struct GoalSetupMissingValues: Sendable, Equatable {
    public let asked: [Field]
    public let entry: Entry
    public let selectableBirthYears: ClosedRange<Int>

    public init(health: HealthBodyData, asksCurrentWeight: Bool, today: CalendarDay) {
        self.health = health
        self.today = today
        var asked: [Field] = []
        if health.heightCentimeters.map({ !AcceptedRange.heightCentimeters.bounds.contains($0) })
            ?? true
        {
            asked.append(.height)
        }
        if health.age.map({ !AcceptedRange.ageYears.bounds.contains(Double($0)) }) ?? true {
            asked.append(.birthYear)
        }
        if health.sex == nil {
            asked.append(.sex)
        }
        if health.dailySteps.isEmpty {
            asked.append(.activityLevel)
        }
        if asksCurrentWeight {
            asked.append(.currentWeight)
        }
        self.asked = asked
        entry = Entry(
            heightCentimeters: nil, birthYear: nil, sex: nil, activityLevel: nil,
            currentWeightKilograms: nil)
        let ages = AcceptedRange.ageYears.bounds
        selectableBirthYears =
            (today.year - Int(ages.upperBound))...(today.year - Int(ages.lowerBound))
    }

    private init(replacing values: GoalSetupMissingValues, entry: Entry) {
        asked = values.asked
        selectableBirthYears = values.selectableBirthYears
        health = values.health
        today = values.today
        self.entry = entry
    }

    func entering(_ entry: Entry) -> GoalSetupMissingValues {
        GoalSetupMissingValues(replacing: self, entry: entry)
    }

    public var isComplete: Bool {
        body != nil && (!asked.contains(.currentWeight) || currentWeightKilograms != nil)
    }

    var currentWeightKilograms: Double? {
        entry.currentWeightKilograms.flatMap {
            AcceptedRange.weightKilograms.bounds.contains($0) ? $0 : nil
        }
    }

    var body: GoalSetupBody? {
        let height = asked.contains(.height) ? entry.heightCentimeters : health.heightCentimeters
        let age = asked.contains(.birthYear) ? enteredAge : health.age
        let sex = asked.contains(.sex) ? entry.sex : health.sex.map(GoalSetupBody.Sex.init)
        guard let height, AcceptedRange.heightCentimeters.bounds.contains(height), let age, let sex
        else { return nil }
        let activity: GoalSetupBody.Activity
        if asked.contains(.activityLevel) {
            guard let level = entry.activityLevel else { return nil }
            activity = .level(level)
        } else {
            activity = .steps(
                Dictionary(
                    uniqueKeysWithValues: health.dailySteps.map { ($0.key.yearMonthDay, $0.value) })
            )
        }
        return GoalSetupBody(sex: sex, heightCentimeters: height, ageYears: age, activity: activity)
    }

    private var enteredAge: Int? {
        guard let year = entry.birthYear, selectableBirthYears.contains(year) else { return nil }
        return AgeInYears.approximate(bornInYear: year, on: today)
    }

    public enum Field: Sendable, Equatable {
        case height
        case birthYear
        case sex
        case activityLevel
        case currentWeight
    }

    public struct Entry: Sendable, Equatable {
        public let heightCentimeters: Double?
        public let birthYear: Int?
        public let sex: GoalSetupBody.Sex?
        public let activityLevel: GoalSetupBody.Level?
        public let currentWeightKilograms: Double?

        public init(
            heightCentimeters: Double?,
            birthYear: Int?,
            sex: GoalSetupBody.Sex?,
            activityLevel: GoalSetupBody.Level?,
            currentWeightKilograms: Double?
        ) {
            self.heightCentimeters = heightCentimeters
            self.birthYear = birthYear
            self.sex = sex
            self.activityLevel = activityLevel
            self.currentWeightKilograms = currentWeightKilograms
        }
    }

    private let health: HealthBodyData
    private let today: CalendarDay
}

extension GoalSetupBody.Sex {
    fileprivate init(_ sex: BiologicalSex) {
        switch sex {
        case .male: self = .male
        case .female: self = .female
        }
    }
}
