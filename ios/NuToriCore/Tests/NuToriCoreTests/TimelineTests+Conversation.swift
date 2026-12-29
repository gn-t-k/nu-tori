import Foundation
import NuToriCore
import Testing

extension TimelineTests {
    @Suite("送った文章と返事の置き場")
    struct PlacingConversation {
        static let day = CalendarDay(year: 2026, month: 9, day: 24)

        static func timeline(
            weightRecords: [WeightRecord] = [],
            meals: [MealCard] = [],
            conversation: Timeline.Conversation,
            firstDay: CalendarDay = day
        ) -> Timeline {
            Timeline(
                input: Timeline.Input(
                    goalRecords: .fixture(weightRecords: weightRecords), rejectedLines: [],
                    meals: meals, notices: [], usualWeighingTime: nil, undelivered: .none,
                    conversation: conversation,
                    subscriptionNotices: [], mealReminderGuide: nil),
                firstDay: firstDay, today: day)
        }

        static func writtenMeal(
            from sentText: SentText, eatenAt: String, sentAt: String
        ) throws -> MealCard {
            MealCard(
                meal: try .fixture(
                    eatenAt: eatenAt, sentAt: sentAt, entry: .written(sentTextId: sentText.id),
                    photoIds: []),
                status: .estimated, recordedOnThisDevice: false)
        }

        @Suite("食事と読み分けた文章")
        struct MealText {
            let sentText: SentText
            let meal: MealCard
            let morning: WeightRecord
            let evening: WeightRecord
            let timeline: Timeline

            init() throws {
                sentText = try .fixture("昼はうどん", sentAt: "2026-09-24T12:11:00+09:00")
                meal = try PlacingConversation.writtenMeal(
                    from: sentText, eatenAt: "2026-09-24T12:11:00+09:00",
                    sentAt: "2026-09-24T12:11:00+09:00")
                morning = try .manual(72.4, at: "2026-09-24T07:12:00+09:00", in: "Asia/Tokyo")
                evening = try .manual(72.8, at: "2026-09-24T21:00:00+09:00", in: "Asia/Tokyo")
                timeline = PlacingConversation.timeline(
                    weightRecords: [evening, morning], meals: [meal],
                    conversation: Timeline.Conversation(
                        sentTexts: [sentText],
                        statuses: [
                            sentText.id: SentTextStatus(classification: .meal, reply: .notRequested)
                        ], replies: [], streams: [:]))
            }

            @Test("送った時刻の位置に、文章の食事をつないだ吹き出しを置くこと")
            func joinsMealToBubble() {
                #expect(
                    timeline.days.map(\.items) == [
                        [
                            .weightRecord(morning),
                            .sentText(
                                SentTextBubble(
                                    sentText: sentText, meals: [meal], replyLine: nil,
                                    rejectedLine: nil)),
                            .weightRecord(evening),
                        ]
                    ])
            }

            @Test("会話として送り直す操作を出すこと")
            func offersConversationResend() {
                #expect(
                    SentTextBubble(
                        sentText: sentText, meals: [meal], replyLine: nil, rejectedLine: nil
                    ).offersConversationResend)
            }
        }

        @Suite("文を添えた写真の食事")
        struct PhotoMealWithText {
            let sentText: SentText
            let meal: MealCard
            let bubble: SentTextBubble
            let timeline: Timeline

            init() throws {
                sentText = try .fixture("ご飯は半分残した", sentAt: "2026-09-24T12:11:00+09:00")
                meal = MealCard(
                    meal: try .fixture(
                        eatenAt: "2026-09-24T12:10:00+09:00", sentAt: "2026-09-24T12:11:00+09:00",
                        entry: .captured(sentTextId: sentText.id)),
                    status: .estimated, recordedOnThisDevice: true)
                bubble = SentTextBubble(
                    sentText: sentText, meals: [meal], replyLine: nil, rejectedLine: nil)
                timeline = PlacingConversation.timeline(
                    meals: [meal],
                    conversation: Timeline.Conversation(
                        sentTexts: [sentText],
                        statuses: [
                            sentText.id: SentTextStatus(classification: .meal, reply: .notRequested)
                        ], replies: [], streams: [:]))
            }

            @Test("文章の吹き出し1つに食事をつなぎ、返事を待つ行を出さないこと")
            func joinsMealToBubble() {
                #expect(timeline.days.map(\.items) == [[.sentText(bubble)]])
            }

            @Test("会話として送り直す操作を出さないこと")
            func offersNoConversationResend() {
                #expect(!bubble.offersConversationResend)
            }
        }

        @Suite("2食に分かれた写真に、同じ文を添えたとき")
        struct SplitPhotoMealsWithText {
            let sentText: SentText
            let breakfast: MealCard
            let lunch: MealCard
            let bubble: SentTextBubble

            init() throws {
                sentText = try .fixture("どちらも半分残した", sentAt: "2026-09-24T12:11:00+09:00")
                breakfast = MealCard(
                    meal: try .fixture(
                        eatenAt: "2026-09-24T07:10:00+09:00", sentAt: "2026-09-24T12:11:00+09:00",
                        entry: .picked(sentTextId: sentText.id)),
                    status: .estimated, recordedOnThisDevice: true)
                lunch = MealCard(
                    meal: try .fixture(
                        eatenAt: "2026-09-24T12:10:00+09:00", sentAt: "2026-09-24T12:11:00+09:00",
                        entry: .captured(sentTextId: sentText.id)),
                    status: .estimated, recordedOnThisDevice: true)
                bubble = SentTextBubble(
                    sentText: sentText, meals: [breakfast, lunch], replyLine: nil,
                    rejectedLine: nil)
            }

            @Test("選んだ写真の食事も撮った写真の食事も、文章の吹き出し1つにつなぐこと")
            func joinsBothMealsToOneBubble() {
                let timeline = PlacingConversation.timeline(
                    meals: [lunch, breakfast],
                    conversation: Timeline.Conversation(
                        sentTexts: [sentText],
                        statuses: [
                            sentText.id: SentTextStatus(classification: .meal, reply: .notRequested)
                        ], replies: [], streams: [:]))

                #expect(timeline.days.map(\.items) == [[.sentText(bubble)]])
            }

            @Test("会話として送り直す操作を出さないこと")
            func offersNoConversationResend() {
                #expect(!bubble.offersConversationResend)
            }
        }

        @Suite("文章の食事の時刻が送った時刻と違うとき")
        struct MealAtDifferentTime {
            let sentText: SentText
            let breakfast: MealCard
            let dinnerOfPreviousDay: MealCard
            let lunch: MealCard
            let morning: WeightRecord
            let timeline: Timeline

            init() throws {
                sentText = try .fixture(
                    "昨日の夜はカレー、朝はパン、昼はうどん", sentAt: "2026-09-24T12:11:00+09:00")
                dinnerOfPreviousDay = try PlacingConversation.writtenMeal(
                    from: sentText, eatenAt: "2026-09-23T19:00:00+09:00",
                    sentAt: "2026-09-24T12:11:00+09:00")
                breakfast = try PlacingConversation.writtenMeal(
                    from: sentText, eatenAt: "2026-09-24T08:00:00+09:00",
                    sentAt: "2026-09-24T12:11:00+09:00")
                lunch = try PlacingConversation.writtenMeal(
                    from: sentText, eatenAt: "2026-09-24T12:11:00+09:00",
                    sentAt: "2026-09-24T12:11:00+09:00")
                morning = try .manual(72.4, at: "2026-09-24T07:12:00+09:00", in: "Asia/Tokyo")
                timeline = PlacingConversation.timeline(
                    weightRecords: [morning], meals: [lunch, breakfast, dinnerOfPreviousDay],
                    conversation: Timeline.Conversation(
                        sentTexts: [sentText],
                        statuses: [
                            sentText.id: SentTextStatus(classification: .meal, reply: .notRequested)
                        ], replies: [], streams: [:]),
                    firstDay: CalendarDay(year: 2026, month: 9, day: 23))
            }

            @Test("食べた時刻（前の日を含む）にかかわらず、すべての食事を食べた時刻の順に吹き出しへつなぐこと")
            func joinsAllMealsToBubble() {
                #expect(
                    timeline.days.map(\.items) == [
                        [],
                        [
                            .weightRecord(morning),
                            .sentText(
                                SentTextBubble(
                                    sentText: sentText,
                                    meals: [dinnerOfPreviousDay, breakfast, lunch],
                                    replyLine: nil, rejectedLine: nil)),
                        ],
                    ])
            }

            @Test("日の食べた量を、食べた時刻の日で数えること")
            func countsFoodOnEatenDay() {
                #expect(timeline.days.map(\.food) == [.allPending, .allPending])
            }

            @Test("前の日に食べた食事には、食べた日を添えて時刻を出すこと")
            func showsEatenDay() {
                #expect(
                    dinnerOfPreviousDay.eatenTime
                        == .dayAndClock(
                            CalendarDay(year: 2026, month: 9, day: 23),
                            ClockTime(hour: 19, minute: 0)))
            }
        }

        @Suite("文章の食事の、送った文章がまだ届いていないとき")
        struct MealWithoutSentText {
            let meal: MealCard
            let morning: WeightRecord
            let timeline: Timeline

            init() throws {
                let sentText = try SentText.fixture("朝はパン", sentAt: "2026-09-24T12:11:00+09:00")
                meal = try PlacingConversation.writtenMeal(
                    from: sentText, eatenAt: "2026-09-24T08:00:00+09:00",
                    sentAt: "2026-09-24T12:11:00+09:00")
                morning = try .manual(72.4, at: "2026-09-24T07:12:00+09:00", in: "Asia/Tokyo")
                timeline = PlacingConversation.timeline(
                    weightRecords: [morning], meals: [meal], conversation: .none)
            }

            @Test("送った時刻の位置に、食事を単独のカードで置くこと")
            func placesMealCardAtSentTime() {
                #expect(timeline.days.map(\.items) == [[.weightRecord(morning), .meal(meal)]])
            }
        }

        @Suite("返事が届いたとき")
        struct Replied {
            let sentText: SentText
            let next: SentText
            let reply: AiUtterance
            let timeline: Timeline

            init() throws {
                sentText = try .fixture("次は何を食べたらいい？", sentAt: "2026-09-24T12:11:00+09:00")
                next = try .fixture("ありがとう", sentAt: "2026-09-24T12:30:00+09:00")
                reply = AiUtterance(
                    id: UUID(), body: "野菜の多い定食はどうでしょう。", sentTextId: sentText.id, mealIds: [])
                timeline = PlacingConversation.timeline(
                    conversation: Timeline.Conversation(
                        sentTexts: [next, sentText],
                        statuses: [
                            sentText.id: SentTextStatus(
                                classification: .conversation, reply: .replied),
                            next.id: SentTextStatus(
                                classification: .conversation, reply: .halted(.dailyLimit)),
                        ],
                        replies: [reply], streams: [:]))
            }

            @Test("返事を、応える文章のすぐあとに並べること")
            func placesReplyRightAfterSentText() {
                #expect(
                    timeline.days.map { $0.items.map(\.id) } == [
                        [
                            "sent-text-\(sentText.id.uuidString)",
                            "reply-\(reply.id.uuidString)",
                            "sent-text-\(next.id.uuidString)",
                        ]
                    ])
            }
        }

        @Suite("送った文章より先に返事が届いたとき")
        struct ReplyBeforeSentText {
            let timeline: Timeline

            init() {
                timeline = PlacingConversation.timeline(
                    conversation: Timeline.Conversation(
                        sentTexts: [],
                        statuses: [:],
                        replies: [
                            AiUtterance(id: UUID(), body: "どうぞ", sentTextId: UUID(), mealIds: [])
                        ], streams: [:]))
            }

            @Test("送った文章が届くまで、返事を出さないこと")
            func hidesReply() {
                #expect(timeline.days.map(\.items) == [[]])
            }
        }
    }
}
