public import Foundation

public struct WeightEntryObservation: Sendable, Equatable {
    public private(set) var method: ClientUsageEvent.WeightInputMethod
    public private(set) var stepperPressCount: Int
    public private(set) var showedTypoHint: Bool
    public let openedAt: Date

    public init(startsWithKeyboard: Bool, openedAt: Date) {
        self.init(method: startsWithKeyboard ? .keyboard : .stepper, openedAt: openedAt)
    }

    public static func inNotice(shownAt: Date) -> WeightEntryObservation {
        WeightEntryObservation(method: .notice, openedAt: shownAt)
    }

    public mutating func stepped() {
        switchMethod(to: .stepper)
        stepperPressCount += 1
    }

    public mutating func typed() {
        switchMethod(to: .keyboard)
    }

    public mutating func noteTypoHintShown() {
        showedTypoHint = true
    }

    public func recordedEvent(at recordedAt: Date) -> ClientUsageEvent {
        let elapsed = max(0, recordedAt.timeIntervalSince(openedAt))
        return .weightRecorded(
            method: method,
            stepperPressCount: stepperPressCount,
            duration: .seconds(elapsed),
            showedTypoHint: showedTypoHint
        )
    }

    private init(method: ClientUsageEvent.WeightInputMethod, openedAt: Date) {
        self.method = method
        stepperPressCount = 0
        showedTypoHint = false
        self.openedAt = openedAt
    }

    private mutating func switchMethod(to sheetMethod: ClientUsageEvent.WeightInputMethod) {
        switch method {
        case .notice:
            return
        case .stepper, .keyboard:
            method = sheetMethod
        }
    }
}
