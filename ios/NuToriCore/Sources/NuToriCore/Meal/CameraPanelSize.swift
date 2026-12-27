public struct CameraPanelSize: Equatable, Sendable {
    public private(set) var isExpanded = false

    public init() {}

    public static func collapsedHeight(inArea area: Double) -> Double {
        area * 0.42
    }

    public func height(inArea area: Double, draggedUp: Double) -> Double {
        min(area, max(Self.collapsedHeight(inArea: area), settledHeight(inArea: area) + draggedUp))
    }

    public mutating func dragEnded(predictedUp: Double, inArea area: Double) {
        let middle = (Self.collapsedHeight(inArea: area) + area) / 2
        isExpanded = settledHeight(inArea: area) + predictedUp > middle
    }

    public mutating func expand() {
        isExpanded = true
    }

    public mutating func collapse() {
        isExpanded = false
    }

    private func settledHeight(inArea area: Double) -> Double {
        isExpanded ? area : Self.collapsedHeight(inArea: area)
    }
}
