import Foundation
import NuToriAPI
import NuToriCore
import Testing

@MainActor
@Suite("きついときに、休むかペースをゆるめる流れ")
struct GoalEaseFlowTests {
    static func opened(_ answers: [String: [GoalSetupServerStub.Answer]]) async
        -> GoalEaseFlowHarness
    {
        let harness = GoalEaseFlowHarness(
            answers: answers.merging(["ease-options": [.json(GoalEaseJSON.options())]]) {
                given, _ in given
            })
        await harness.session.openEase()
        return harness
    }

    static func offer(_ flow: GoalEaseFlow) throws -> GoalEaseOffer {
        switch flow.stage {
        case .choosing(let offer), .deciding(let offer), .undecided(let offer): return offer
        case .closed, .loading, .unreachable, .unavailable:
            return try #require(nil as GoalEaseOffer?, "選べるものが出ていない: \(flow.stage)")
        }
    }

    @MainActor
    @Suite("減量で開いたとき")
    struct LosingOpened {
        let offer: GoalEaseOffer

        init() async throws {
            offer = try GoalEaseFlowTests.offer(await GoalEaseFlowTests.opened([:]).flow)
        }

        @Test("休みから並べ、1週間休むを選んでおくこと")
        func listsRestsFirst() {
            #expect(offer.choices.map(offer.title(of:)) == ["1週間休む", "2週間休む", "ペースをゆるめる"])
            #expect(
                offer.choices.map(offer.note(of:)) == ["体重を保つ量にする", "体重を保つ量にする", "減らす速さを半分に"])
            #expect(
                offer.choices.map(offer.differenceText(of:)) == [
                    "+350 kcal", "+350 kcal", "+150 kcal",
                ])
            #expect(offer.selected.id == .rest(days: 7))
        }

        @Test("選んだ休みの目安・期限・目標の体重を出すこと")
        func showsRestDetails() {
            #expect(offer.dailyGuideText == ["1月8日まで 2,200 kcal", "1月9日から 1,850 kcal"])
            #expect(offer.currentDeadlineText == "3月6日")
            #expect(offer.deadlineText == "3月13日")
            #expect(offer.extensionText == "7日延びます")
            #expect(offer.targetWeightText == "66.5 kg のまま")
            #expect(offer.decideTitle == "今日から1週間休む")
        }
    }

    @MainActor
    @Suite("増量で開いたとき")
    struct GainingOpened {
        @Test("ペースをゆるめるから並べて選んでおき、期限の上限で半分にならないときは半分と書かないこと")
        func listsSlowerPaceFirst() async throws {
            let harness = await GoalEaseFlowTests.opened([
                "ease-options": [
                    .json(
                        GoalEaseJSON.options(
                            direction: "gain", currentKcal: 2500,
                            slowerPace: ("2027-04-30", 2400)))
                ]
            ])
            let offer = try GoalEaseFlowTests.offer(harness.flow)

            #expect(offer.choices.map(\.id) == [.slowerPace, .rest(days: 7), .rest(days: 14)])
            #expect(offer.selected.id == .slowerPace)
            #expect(offer.note(of: offer.selected) == "増やす速さを落とす")
            #expect(offer.differenceText(of: offer.selected) == "−100 kcal")
            #expect(offer.dailyGuideText == ["今日から 2,400 kcal"])
            #expect(offer.decideTitle == "このペースに変える")
        }
    }

    @MainActor
    @Suite("選べるものが無いとき")
    struct NothingToChoose {
        @Test("期限が近くて休めず、ゆるめても楽にならないなら、そのことを出すこと")
        func explainsDeadlineTooClose() async {
            let harness = await GoalEaseFlowTests.opened([
                "ease-options": [.json(GoalEaseJSON.options(restDays: [], slowerPace: nil))]
            ])

            #expect(harness.flow.stage == .unavailable(.deadlineTooClose))
        }

        @Test("今の目標が緩められないなら、そのことを出すこと")
        func explainsGoalNotEasable() async {
            let harness = await GoalEaseFlowTests.opened([
                "ease-options": [.json(GoalEaseJSON.notEasable)]
            ])

            #expect(harness.flow.stage == .unavailable(.goalNotEasable))
        }
    }

    @MainActor
    @Suite("選べるものを取りに行けなかったとき")
    struct Unreachable {
        @Test("もう一度試すと、取り直して選べること")
        func retriesLoading() async throws {
            let harness = await GoalEaseFlowTests.opened([
                "ease-options": [.offline, .json(GoalEaseJSON.options())]
            ])
            #expect(harness.flow.stage == .unreachable)

            await harness.flow.reload()

            #expect(try GoalEaseFlowTests.offer(harness.flow).selected.id == .rest(days: 7))
        }

        @Test("取りに行くあいだに閉じたら、答えが届いても開かないこと")
        func staysClosed() async throws {
            let gate = GoalSetupServerStub.Gate()
            let harness = GoalEaseFlowHarness(answers: [
                "ease-options": [.held(gate, json: GoalEaseJSON.options())]
            ])
            let session = harness.session
            let opening = Task { await session.openEase() }
            while harness.flow.stage != .loading { await Task.yield() }
            harness.flow.close()
            gate.open()
            await opening.value

            #expect(harness.flow.stage == .closed)
        }
    }

    @MainActor
    @Suite("休みを決めたとき")
    struct RestDecided {
        let harness: GoalEaseFlowHarness

        init() async {
            harness = await GoalEaseFlowTests.opened(["rests": [.json(GoalSetupJSON.decided)]])
            harness.flow.select(.rest(days: 14))
            await harness.flow.decide()
        }

        @Test("見せていた値を送り、届いた目標をキャッシュに入れて閉じること")
        func appliesAndCloses() throws {
            let body = try #require(try harness.sentBodies("rests").first)
            let shown = try #require(body["shown"] as? [String: Any])

            #expect(body["startedOn"] as? String == "2027-01-02")
            #expect(body["days"] as? Int == 14)
            #expect(shown["deadlineOn"] as? String == "2027-03-20")
            #expect((shown["dailyGuide"] as? [String: Any])?["energyKcal"] as? Int == 2200)
            #expect(harness.records.calls.count == 1)
            #expect(harness.flow.stage == .closed)
        }
    }

    @MainActor
    @Suite("決めているあいだ")
    struct Deciding {
        @Test("もう一度決めても、閉じても、要求は1回で、決まるまで続けること")
        func sendsOnce() async throws {
            let gate = GoalSetupServerStub.Gate()
            let harness = await GoalEaseFlowTests.opened([
                "rests": [.held(gate, json: GoalSetupJSON.decided)]
            ])
            let flow = harness.flow
            let deciding = Task { await flow.decide() }
            while try harness.sentBodies("rests").isEmpty { await Task.yield() }

            await flow.decide()
            flow.close()
            flow.select(.slowerPace)
            guard case .deciding(let offer) = flow.stage else {
                Issue.record("決めている途中でなくなった: \(flow.stage)")
                return
            }
            #expect(offer.selected.id == .rest(days: 7))
            gate.open()
            await deciding.value

            #expect(try harness.sentBodies("rests").count == 1)
            #expect(flow.stage == .closed)
        }
    }

    @MainActor
    @Suite("決める要求が届かなかったとき")
    struct DecisionUnreachable {
        @Test("同じものを送り直すと要求の ID を変えず、別のものを選ぶと変えること")
        func reusesRequestId() async throws {
            let harness = await GoalEaseFlowTests.opened(["rests": [.offline]])
            await harness.flow.decide()
            guard case .undecided = harness.flow.stage else {
                Issue.record("決められなかったことになっていない: \(harness.flow.stage)")
                return
            }

            await harness.flow.decide()
            harness.flow.select(.rest(days: 14))
            await harness.flow.decide()

            let ids = try harness.sentBodies("rests").map { $0["requestId"] as? String }
            try #require(ids.count == 3)
            #expect(ids[0] != nil)
            #expect(ids[0] == ids[1])
            #expect(ids[2] != ids[0])
        }
    }

    @MainActor
    @Suite("決める前に値が変わっていたとき")
    struct Recalculated {
        @Test("新しい選べるものを、選んでいたもののまま見せること")
        func showsNewOptions() async throws {
            let harness = await GoalEaseFlowTests.opened([
                "rests": [
                    .json(
                        GoalEaseJSON.recalculated(
                            GoalEaseJSON.options(startedOn: "2027-01-03", currentKcal: 1800)))
                ]
            ])
            harness.flow.select(.rest(days: 14))
            await harness.flow.decide()

            let offer = try GoalEaseFlowTests.offer(harness.flow)
            #expect(offer.isRecalculated)
            #expect(offer.selected.id == .rest(days: 14))
            #expect(offer.differenceText(of: offer.selected) == "+400 kcal")
            #expect(harness.records.calls.isEmpty)
        }
    }

    @MainActor
    @Suite("ペースをゆるめると決めたとき")
    struct SlowerPaceDecided {
        @Test("今の目標体重のまま、延ばした期限で自分で決めた目標として送ること")
        func decidesCustomGoal() async throws {
            let harness = await GoalEaseFlowTests.opened([
                "decisions": [.json(GoalSetupJSON.decided)]
            ])
            harness.flow.select(.slowerPace)
            await harness.flow.decide()

            let body = try #require(try harness.sentBodies("decisions").first)
            let choice = try #require(body["choice"] as? [String: Any])
            let shown = try #require(body["shown"] as? [String: Any])
            #expect(choice["type"] as? String == "custom")
            #expect(choice["direction"] as? String == "lose")
            #expect(choice["deadlineOn"] as? String == "2027-05-09")
            #expect(choice["targetWeightKg"] as? Double == 66.5)
            #expect((shown["dailyGuide"] as? [String: Any])?["energyKcal"] as? Int == 2000)
            #expect(harness.flow.stage == .closed)
        }

        @Test("計算し直されたら、選べるものを取り直して見せること")
        func reloadsOptions() async throws {
            let harness = await GoalEaseFlowTests.opened([
                "decisions": [.json(GoalSetupJSON.recalculated(GoalSetupJSON.loseProposals()))]
            ])
            harness.flow.select(.slowerPace)
            await harness.flow.decide()

            let offer = try GoalEaseFlowTests.offer(harness.flow)
            #expect(offer.isRecalculated)
            #expect(offer.selected.id == .slowerPace)
            #expect(try harness.sentBodies("ease-options").count == 2)
        }
    }

    @MainActor
    @Suite("休みを終えるとき")
    struct EndingRest {
        static let restId = UUID(uuidString: "00000000-0000-4000-8000-0000000000b1")!

        @Test("休みの ID を送り、届いた目標をキャッシュに入れること")
        func appliesEnding() async throws {
            let harness = GoalEaseFlowHarness(answers: [
                "rest-endings": [.json(GoalEaseJSON.ended)]
            ])

            await harness.flow.endRest(id: Self.restId)

            #expect(
                try harness.sentBodies("rest-endings").first?["restId"] as? String
                    == "00000000-0000-4000-8000-0000000000b1")
            #expect(harness.records.calls == [.applyGoalDecision([])])
            #expect(harness.flow.ending == .idle)
        }

        @Test("始めた答えが届かなかった休みを終えてから、もう一度休むと、別の要求の ID で送ること")
        func sendsNewRequestAfterEnding() async throws {
            let harness = await GoalEaseFlowTests.opened([
                "rests": [.offline, .json(GoalSetupJSON.decided)],
                "rest-endings": [.json(GoalEaseJSON.ended)],
            ])
            await harness.flow.decide()
            await harness.flow.endRest(id: Self.restId)
            #expect(harness.flow.stage == .closed)
            await harness.session.openEase()
            await harness.flow.decide()

            let ids = try harness.sentBodies("rests").map { $0["requestId"] as? String }
            try #require(ids.count == 2)
            #expect(ids[0] != ids[1])
        }

        @Test("送れなければ、終えられなかったことを残し、もう一度終えられること")
        func retriesEnding() async {
            let harness = GoalEaseFlowHarness(answers: [
                "rest-endings": [.offline, .json(GoalEaseJSON.ended)]
            ])
            await harness.flow.endRest(id: Self.restId)
            #expect(harness.flow.ending == .failed)

            await harness.flow.endRest(id: Self.restId)

            #expect(harness.flow.ending == .idle)
        }
    }

    @MainActor
    @Suite("目標の設定の流れと")
    struct Exclusive {
        @Test("決められないまま画面を離れて開き直すと、選べるものを取り直すこと")
        func reloadsWhenReopened() async throws {
            let harness = await GoalEaseFlowTests.opened(["rests": [.offline]])
            harness.flow.select(.rest(days: 14))
            await harness.flow.decide()

            await harness.session.openEase()

            guard case .choosing(let offer) = harness.flow.stage else {
                Issue.record("選ぶところから始まっていない: \(harness.flow.stage)")
                return
            }
            #expect(offer.selected.id == .rest(days: 7))
            #expect(try harness.sentBodies("ease-options").count == 2)
        }

        @Test("きついときの流れを開くと目標の設定を閉じ、目標の設定を開くときついときの流れを閉じること")
        func opensOnlyOne() async {
            let harness = GoalEaseFlowHarness(answers: [
                "ease-options": [.json(GoalEaseJSON.options())]
            ])
            let session = harness.session
            await session.open(from: .switchGoal, on: .goalScreen)

            await session.openEase()
            #expect(session.flow?.isOpen == false)
            #expect(session.ease.stage != .closed)

            await session.open(from: .switchGoal, on: .goalScreen)
            #expect(session.flow?.isOpen == true)
            #expect(session.ease.stage == .closed)
        }
    }
}
