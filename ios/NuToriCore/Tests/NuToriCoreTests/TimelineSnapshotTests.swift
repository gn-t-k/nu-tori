import Foundation
import NuToriCore
import Testing

@Suite("タイムラインの表示の値")
struct TimelineSnapshotTests {
    @Suite("初回の取得")
    struct InitialPull {
        @Suite("取りに行っている途中のとき")
        struct InProgress {
            let snapshot: TimelineSnapshot

            init() throws {
                snapshot = try .fixture(
                    weightRecords: [
                        try .manual(72.0, at: "2026-10-28T07:00:00+09:00", in: "Asia/Tokyo")
                    ],
                    initialPull: .inProgress)
            }

            @Test("タイムラインを組まないこと")
            func hasNoTimeline() {
                #expect(snapshot.timeline == nil)
            }

            @Test("今日の残りを出さないこと")
            func hasNoTodayIntake() {
                #expect(snapshot.todayIntake(adding: []) == nil)
            }
        }

        @Suite("取り終えて、使い始めた日がまだ決まっていないとき")
        struct StartedDayUndecided {
            let snapshot: TimelineSnapshot

            init() throws {
                snapshot = try .fixture(
                    weightRecords: [
                        try .manual(72.0, at: "2026-10-28T07:00:00+09:00", in: "Asia/Tokyo")
                    ],
                    initialPull: .completed(startedDay: nil))
            }

            @Test("一番古い体重記録の日からタイムラインを並べること")
            func startsFromOldestWeightRecord() throws {
                #expect(
                    try #require(snapshot.timeline).dayRange.lowerBound
                        == CalendarDay(year: 2026, month: 10, day: 28))
            }
        }
    }

    @Suite("日のまとめと体重の画面の「目標を立てる」")
    struct GoalSetupStarter {
        @Suite("目標がなく、目標を立てる知らせのカードがあるとき")
        struct NoGoalWithNotice {
            let snapshot: TimelineSnapshot

            init() throws {
                snapshot = try .fixture(notices: [
                    try Notice.goalSetup(issuedAt: "2026-10-01T09:00:00+09:00")
                ])
            }

            @Test("置くこと")
            func offers() {
                #expect(snapshot.offersGoalSetup)
            }
        }

        @Suite("目標を立てる知らせのカードがまだ無いとき")
        struct NoNotice {
            let snapshot: TimelineSnapshot

            init() throws {
                snapshot = try .fixture()
            }

            @Test("置かないこと")
            func doesNotOffer() {
                #expect(!snapshot.offersGoalSetup)
            }
        }

        @Suite("今の目標があるとき")
        struct WithGoal {
            let snapshot: TimelineSnapshot

            init() throws {
                snapshot = try .fixture(
                    notices: [
                        try Notice.goalSetup(
                            issuedAt: "2026-10-01T09:00:00+09:00")
                    ],
                    goals: [try Goal.losing()])
            }

            @Test("置かないこと")
            func doesNotOffer() {
                #expect(!snapshot.offersGoalSetup)
            }
        }
    }

    @Suite("通知の切り方の案内")
    struct ReminderGuidance {
        let history: ReminderHistory
        let timeZone: TimeZone

        init() throws {
            history = ReminderHistory(
                lastOpenedAt: nil,
                meals: try Self.notified(at: "2026-11-02T13:00:00+09:00"),
                weight: try Self.notified(at: "2026-11-02T08:00:00+09:00"))
            timeZone = try #require(TimeZone(identifier: "Asia/Tokyo"))
        }

        private static func notified(at time: String) throws -> ReminderHistory.Notifications {
            ReminderHistory.Notifications(
                scheduledFireDates: [], firstNotifiedAt: try Date(time, strategy: .iso8601),
                lastNotifiedAt: nil)
        }

        @Test("食事と体重それぞれの、最初の通知が届いた時刻の所に、1つずつ並べること")
        func placesAtNotifiedTime() throws {
            let guides = ReminderGuide.guides(history: history, settings: nil, timeZone: timeZone)
            let meals = try #require(guides.first { $0.topic == .meals })
            let weight = try #require(guides.first { $0.topic == .weight })
            let lunch = try MealCard.fixture(
                eatenAt: "2026-11-02T11:50:00+09:00", status: .estimated)
            let snapshot = try TimelineSnapshot.fixture(meals: [lunch], reminderGuides: guides)

            #expect(
                snapshot.timeline?.days.flatMap(\.items) == [
                    .reminderGuide(weight), .meal(lunch), .reminderGuide(meals),
                ])
        }

        @Test("まだ届いていないあいだは、出さないこと")
        func hidesBeforeFirstNotification() {
            #expect(
                ReminderGuide.guides(history: .empty, settings: nil, timeZone: timeZone).isEmpty)
        }

        @Test("片方をオフにすると、もう片方の案内だけが残ること")
        func hidesOnlyTurnedOff() {
            func topics(_ settings: AccountSettings) -> [ReminderTopic] {
                ReminderGuide.guides(history: history, settings: settings, timeZone: timeZone)
                    .map(\.topic)
            }

            #expect(topics(.fixture(sendsUsageData: true, remindsMeals: false)) == [.weight])
            #expect(topics(.fixture(sendsUsageData: true, remindsWeight: false)) == [.meals])
        }
    }

    @Suite("無料体験とサブスクリプション")
    struct Subscription {
        @Suite("昨日で無料体験が終わったとき")
        struct FreeTrialEnded {
            let snapshot: TimelineSnapshot

            init() throws {
                snapshot = try .fixture(
                    subscriptionStatus: .regular(
                        freeTrial: .available(lastDay: CalendarDay(year: 2026, month: 11, day: 1)),
                        subscription: .none))
            }

            @Test("今日の先頭に、無料体験が終わった知らせを置くこと")
            func placesNoticeToday() throws {
                #expect(
                    try #require(snapshot.timeline?.days.last).items.first
                        == .subscriptionNotice(
                            SubscriptionNotice(
                                kind: .freeTrialEnded, day: TimelineSnapshot.fixtureToday)))
            }

            @Test("入力欄にサブスクリプションを求めること")
            func requiresSubscription() {
                #expect(snapshot.requiresSubscription)
            }

            @Test("開いたところを添えて、課金画面を開く求めを作ること")
            func makesPaywallRequest() {
                #expect(snapshot.paywallRequest(from: .composerChip)?.entry == .composerChip)
            }
        }

        @Suite("テストユーザーのとき")
        struct TestUser {
            let snapshot: TimelineSnapshot

            init() throws {
                snapshot = try .fixture(subscriptionStatus: .testUser)
            }

            @Test("課金画面を開く求めを作らないこと")
            func makesNoPaywallRequest() {
                #expect(snapshot.paywallRequest(from: .composerChip) == nil)
            }
        }

        @Suite("状態がまだ届いていないとき")
        struct NotYetSynced {
            let snapshot: TimelineSnapshot

            init() throws {
                snapshot = try .fixture()
            }

            @Test("入力欄を押せるままにし、課金画面を開く求めを作らないこと")
            func neitherRequiresNorRequests() {
                #expect(!snapshot.requiresSubscription)
                #expect(snapshot.paywallRequest(from: .composerChip) == nil)
            }
        }
    }

    @Suite("今日の残り")
    struct TodayIntake {
        let snapshot: TimelineSnapshot

        init() throws {
            let goal = try Goal.losing()
            let todaysMeal = try MealCard.fixture(
                eatenAt: "2026-11-02T08:00:00+09:00", status: .estimated,
                nutrients: [.energyKcal: 600])
            snapshot = try .fixture(
                meals: [
                    try .fixture(
                        eatenAt: "2026-11-01T12:00:00+09:00", status: .estimated,
                        nutrients: [.energyKcal: 700]),
                    todaysMeal,
                ],
                usualDishes: NuToriCore.UsualDishes(
                    dishIds: todaysMeal.contents.dishes.map(\.dish.id)),
                goals: [goal],
                dailyGuides: [
                    DailyGuide(
                        id: UUID(), goalId: goal.id, expenditureEstimateId: UUID(),
                        effectiveDay: goal.startedDay, energyKilocalories: 1850,
                        proteinGrams: 130, fatGrams: 50, carbohydrateGrams: 220, limitHits: [])
                ])
        }

        @Test("今日の食事だけを、今日の目安から引くこと")
        func subtractsTodaysMeals() {
            #expect(
                snapshot.todayIntake(adding: [])?.remainder
                    == .init(lead: "あと", number: "1,250", unit: "kcal"))
        }

        @Test("いつもの料理を足すと、足したあとの残りを添えること")
        func addsUsualDishes() {
            let addition = snapshot.todayIntake(
                adding: snapshot.usualDishCandidates.map(\.contents))?.addition

            #expect(addition?.kilocalories == .exactly(600))
            #expect(addition?.remainder == .init(lead: "あと", number: "650", unit: "kcal"))
        }
    }

    @Suite("最初の食事をたずねるか")
    struct AsksFirstMeal {
        @Test("食事の記録が1件も無ければ、たずねること")
        func asksWithoutMeals() throws {
            #expect(try TimelineSnapshot.fixture().asksFirstMeal)
        }

        @Test("推定を待っている食事でも、1件あればたずねないこと")
        func doesNotAskWithMeal() throws {
            let snapshot = try TimelineSnapshot.fixture(
                meals: [try MealCard.fixture(status: .estimating)])
            #expect(!snapshot.asksFirstMeal)
        }

        @Test("サブスクリプションが要るあいだは、食事を送れないのでたずねないこと")
        func doesNotAskWhenSubscriptionRequired() throws {
            let snapshot = try TimelineSnapshot.fixture(
                subscriptionStatus: .regular(
                    freeTrial: .available(lastDay: CalendarDay(year: 2026, month: 11, day: 1)),
                    subscription: .none))
            #expect(!snapshot.asksFirstMeal)
        }
    }

    @Suite("いつもの料理")
    struct UsualDishes {
        @Suite("推定できた料理がいつもの料理に届いているとき")
        struct Learned {
            let card: MealCard
            let usualDishes: NuToriCore.UsualDishes

            init() throws {
                card = try MealCard.fixture(status: .estimated, nutrients: [.energyKcal: 100])
                usualDishes = NuToriCore.UsualDishes(dishIds: card.contents.dishes.map(\.dish.id))
            }

            @Test("シートに並べる候補を出し、シートを開けること")
            func offersCandidates() throws {
                let snapshot = try TimelineSnapshot.fixture(
                    meals: [card], usualDishes: usualDishes)

                #expect(
                    snapshot.usualDishCandidates.map(\.dish.id)
                        == card.contents.dishes.map(\.dish.id))
                #expect(snapshot.offersUsualDishes)
            }

            @Test("サブスクリプションを求めているあいだは、シートを開けないこと")
            func withholdsSheetWhileSubscriptionRequired() throws {
                let snapshot = try TimelineSnapshot.fixture(
                    meals: [card], usualDishes: usualDishes,
                    subscriptionStatus: .regular(
                        freeTrial: .available(lastDay: CalendarDay(year: 2026, month: 11, day: 1)),
                        subscription: .none))

                #expect(!snapshot.offersUsualDishes)
            }
        }

        @Suite("いつもの料理がまだ届いていないとき")
        struct NotLearned {
            @Test("候補が無く、シートを開けないこと")
            func offersNothing() throws {
                let snapshot = try TimelineSnapshot.fixture(
                    meals: [try MealCard.fixture(status: .estimated, nutrients: [.energyKcal: 100])]
                )

                #expect(snapshot.usualDishCandidates.isEmpty)
                #expect(!snapshot.offersUsualDishes)
            }
        }
    }

    @Suite("過去の食事と同じものを記録する操作")
    struct RepeatingMeal {
        let card: MealCard

        init() throws {
            card = try MealCard.fixture(status: .estimated, nutrients: [.energyKcal: 100])
        }

        @Test("全部の料理を写せる食事に出すこと")
        func offersForCopyableMeal() throws {
            let snapshot = try TimelineSnapshot.fixture(meals: [card])

            #expect(
                snapshot.mealRepeat(of: card)?.dishes == card.contents.dishes)
        }

        @Test("サブスクリプションを求めているあいだは、出さないこと")
        func withholdsWhileSubscriptionRequired() throws {
            let snapshot = try TimelineSnapshot.fixture(
                meals: [card],
                subscriptionStatus: .regular(
                    freeTrial: .available(lastDay: CalendarDay(year: 2026, month: 11, day: 1)),
                    subscription: .none))

            #expect(snapshot.mealRepeat(of: card) == nil)
        }
    }
}
