public import Foundation

public struct GoalSetupInputs: Sendable, Equatable {
    public let timeZone: TimeZone
    public let preUseEnergyIntakes: [String: Double]?
    public let body: GoalSetupBody?

    public init(timeZone: TimeZone, preUseEnergyIntakes: [String: Double]?, body: GoalSetupBody?) {
        self.timeZone = timeZone
        self.preUseEnergyIntakes = preUseEnergyIntakes
        self.body = body
    }
}
