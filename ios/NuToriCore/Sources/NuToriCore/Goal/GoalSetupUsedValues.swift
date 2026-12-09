public import NuToriAPI

public enum GoalSetupUsedValues: Equatable, Sendable {
    case backCalculated(expenditureKilocalories: Int)
    case formula(GoalSetupBody, weightKilograms: Double)
    case current(expenditureKilocalories: Int)
}
