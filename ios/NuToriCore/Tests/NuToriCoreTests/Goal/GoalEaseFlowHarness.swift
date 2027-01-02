import Foundation
import NuToriAPI
import NuToriCore
import NuToriTestSupport

@MainActor
struct GoalEaseFlowHarness {
    let flow: GoalEaseFlow
    let server: GoalSetupServerStub
    let records: GoalSetupRecordsMock

    init(
        answers: [String: [GoalSetupServerStub.Answer]] = [:],
        records: GoalSetupRecordsMock = .ok()
    ) {
        let server = GoalSetupServerStub(answers)
        self.server = server
        self.records = records
        flow = GoalEaseFlow(
            client: NuToriAPIClient(
                serverURL: URL(string: "https://api.example")!,
                transport: server.transport,
                appBuildGate: .sample,
                sessionToken: { "session-1" }),
            records: records,
            timeZone: { GoalSetupHealthReader.fixtureTimeZone },
            errorReporting: ErrorReportingSessionMock.ok())
    }

    var session: GoalSetupSession {
        GoalSetupSession(
            today: { CalendarDay(year: 2027, month: 1, day: 2) },
            start: { _ in
                .first(
                    firstUseDay: CalendarDay(year: 2026, month: 12, day: 1), hasWeightRecords: true)
            },
            makeFlow: { GoalSetupFlowHarness(start: $0, answers: [:]).flow },
            ease: flow)
    }

    func sentBodies(_ endpoint: String) throws -> [[String: Any]] {
        try server.bodies(endpoint).map {
            try JSONSerialization.jsonObject(with: Data($0.utf8)) as? [String: Any] ?? [:]
        }
    }
}

enum GoalEaseJSON {
    static func options(
        direction: String = "lose", startedOn: String = "2027-01-02",
        deadlineOn: String = "2027-03-06", currentKcal: Int = 1850, restDays: [Int] = [7, 14],
        slowerPace: (deadlineOn: String, kcal: Int)? = ("2027-05-09", 2000)
    ) -> String {
        let resumes = [7: "2027-01-09", 14: "2027-01-16"]
        let deadlines = [7: "2027-03-13", 14: "2027-03-20"]
        let rests = restDays.map {
            """
            {"days":\($0),"resumesOn":"\(resumes[$0] ?? "")","deadlineOn":"\(deadlines[$0] ?? "")",
            "dailyGuide":\(GoalSetupJSON.dailyGuide(2200))}
            """
        }
        let slower =
            slowerPace.map {
                """
                ,"slowerPace":{"targetWeightKg":66.5,"deadlineOn":"\($0.deadlineOn)",
                "dailyGuide":\(GoalSetupJSON.dailyGuide($0.kcal))}
                """
            } ?? ""
        return """
            {"startedOn":"\(startedOn)","currentGoal":{"direction":"\(direction)",
            "targetWeightKg":66.5,"deadlineOn":"\(deadlineOn)",
            "dailyGuide":\(GoalSetupJSON.dailyGuide(currentKcal))},
            "rests":[\(rests.joined(separator: ","))]\(slower)}
            """
    }

    static let notEasable = #"{"startedOn":"2027-01-02","rests":[]}"#

    static func recalculated(_ options: String) -> String {
        #"{"status":"recalculated","options":"# + options + "}"
    }

    static let ended = #"{"changes":[]}"#
}
