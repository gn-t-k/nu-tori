import Foundation
import NuToriTestSupport
import Testing

@testable import NuToriAPI

extension FakeSyncServerTests {
    @Suite("目標の休み")
    struct GoalEase {
        let client: NuToriAPIClient
        let rest: GoalEaseOptions.Rest
        let tokyo: TimeZone

        init() throws {
            tokyo = try #require(TimeZone(identifier: "Asia/Tokyo"))
            let guide = DailyGuidePlan(
                energyKilocalories: 2200, proteinGrams: 106, fatGrams: 61, carbohydrateGrams: 307)
            let rest = GoalEaseOptions.Rest(
                days: 7, resumesOn: "2027-01-09", deadlineOn: "2027-03-13", dailyGuide: guide)
            self.rest = rest
            let now = try Date("2027-01-02T09:00:00+09:00", strategy: .iso8601)
            let goal = SyncedGoal(
                id: UUID(), startedOn: "2026-12-01", startingWeightTrendKilograms: 71,
                targetWeightKilograms: 66.5, decidedAt: now, timeZone: tokyo,
                direction: .lose(.init(deadlineOn: "2027-03-06", pacePlan: .standard)),
                achievement: nil, deadlineConfirmation: nil, closure: nil)
            client = NuToriAPIClient(
                serverURL: URL(string: "https://api.example")!,
                transport: FakeSyncServer(
                    .init(
                        records: [.goal(goal)], startedOn: "2026-12-01",
                        goalSetup: .init(
                            preview: .init(canBackCalculate: true, canOfferLoseProposals: true),
                            proposals: { _ in
                                GoalProposals(
                                    startedOn: "2027-01-02", expenditureKilocalories: 2200,
                                    expenditureSource: .current, startingWeightTrendKilograms: 69,
                                    lastWeightRecordedOn: "2027-01-02",
                                    plan: .maintenance(
                                        .init(targetWeightKilograms: 69, dailyGuide: guide)))
                            },
                            assessCustomTargetWeight: { _, _ in
                                .rejected(
                                    reason: .paceTooFast, nearestAcceptedTargetWeightKilograms: nil)
                            },
                            ease: GoalEaseOptions(
                                startedOn: "2027-01-02",
                                currentGoal: .init(
                                    direction: .lose, targetWeightKilograms: 66.5,
                                    deadlineOn: "2027-03-06", dailyGuide: guide),
                                rests: [rest], slowerPace: nil),
                            now: { now }))),
                appBuildGate: .sample,
                sessionToken: { FakeSyncServer.sessionToken })
        }

        @Test("始めると休みと延びた期限を持ち、同じ日に終えると期限が戻ること")
        func startsAndEnds() async throws {
            guard
                case .answered(.decided(let started)) = try await client.startGoalRest(
                    rest, startedOn: "2027-01-02", requestId: UUID(), timeZone: tokyo),
                case .goal(let resting)? = started.first
            else {
                Issue.record("休みが始まっていない")
                return
            }
            #expect(resting.rests.map(\.resumesOn) == ["2027-01-09"])
            #expect(resting.direction.weightChange?.deadlineOn == "2027-03-13")

            let restId = try #require(resting.rests.first?.id)
            guard
                case .answered(let changes) = try await client.endGoalRest(
                    id: restId, timeZone: tokyo),
                case .goal(let ended)? = changes.first
            else {
                Issue.record("休みが終わっていない")
                return
            }
            #expect(ended.rests.map(\.resumesOn) == ["2027-01-02"])
            #expect(ended.direction.weightChange?.deadlineOn == "2027-03-06")
        }

        @Test("選べるものを、渡した値のまま答えること")
        func answersOptions() async throws {
            guard
                case .answered(let options) = try await client.goalEaseOptions(timeZone: tokyo)
            else {
                Issue.record("選べるものが返っていない")
                return
            }
            #expect(options.rests == [rest])
            #expect(options.currentGoal?.direction == .lose)
            #expect(options.slowerPace == nil)
        }
    }
}
