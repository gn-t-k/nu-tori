public enum MealCorrectionsUndo: String, Sendable {
    case available
    case unavailable
    case undone

    public init(serverName: String?) {
        self = serverName.flatMap(Self.init(rawValue:)) ?? .unavailable
    }
}
