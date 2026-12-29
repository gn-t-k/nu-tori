import XCTest

enum UITestNow {
    case morningBeforeNotice
    case morningAfterNotice
    case listingSampleWednesday
    case listingSampleWednesdayBeforeDinner
    case listingSampleMondayBeforeWeighing
    case listingSampleGoalSetupDay
    case at(Date)

    var launchValue: String {
        switch self {
        case .morningBeforeNotice: "2026-10-05T06:30"
        case .morningAfterNotice: "2026-10-05T09:00"
        case .listingSampleWednesday: "2026-01-21T09:41"
        case .listingSampleWednesdayBeforeDinner: "2026-01-21T18:30"
        case .listingSampleMondayBeforeWeighing: "2026-01-19T06:30"
        case .listingSampleGoalSetupDay: "2026-01-05T09:41"
        case .at(let date): Self.launchValueFormatter(in: .current).string(from: date)
        }
    }

    func date(in timeZone: TimeZone) throws -> Date {
        try XCTUnwrap(Self.launchValueFormatter(in: timeZone).date(from: launchValue))
    }

    private static func launchValueFormatter(in timeZone: TimeZone) -> DateFormatter {
        let formatter = DateFormatter()
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.timeZone = timeZone
        formatter.dateFormat = "yyyy-MM-dd'T'HH:mm"
        return formatter
    }
}
