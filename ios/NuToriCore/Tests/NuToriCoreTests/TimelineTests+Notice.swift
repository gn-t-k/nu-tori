import Foundation
import NuToriCore
import Testing

extension TimelineTests {
    @Suite("体重の知らせ")
    struct PlacingNotices {
        static let today = CalendarDay(year: 2026, month: 9, day: 24)

        @Suite("今日の答えていない知らせがあるとき")
        struct UnansweredToday {
            let morning: WeightRecord
            let notice: Notice
            let meal: MealCard
            let timeline: Timeline

            init() throws {
                morning = try .imported(72.4, at: "2026-09-23T07:12:00+09:00", in: "Asia/Tokyo")
                notice = try .missedWeightRecord(issuedAt: "2026-09-24T08:15:00+09:00")
                meal = MealCard(
                    meal: try .fixture(
                        eatenAt: "2026-09-24T07:40:00+09:00", sentAt: "2026-09-24T07:40:00+09:00"),
                    status: .estimated, recordedOnThisDevice: true)
                timeline = Timeline(
                    input: Timeline.Input(
                        goalRecords: .fixture(weightRecords: [morning]), rejectedLines: [],
                        meals: [meal], notices: [notice], usualWeighingTime: nil,
                        undelivered: .none, conversation: .none,
                        subscriptionNotices: [], mealReminderGuide: nil),
                    firstDay: CalendarDay(year: 2026, month: 9, day: 23),
                    today: PlacingNotices.today
                )
            }

            @Test("出した時刻の位置に、答えていない形で置くこと")
            func placesAwaitingAnswerAtIssuedTime() {
                #expect(
                    timeline.days.last?.items == [
                        .meal(meal),
                        .notice(
                            NoticeCard(
                                notice: notice, form: .awaitingAnswer, usualWeighingTime: nil)),
                    ])
            }

            @Test("答えていない知らせの1行で示す知らせになること")
            func showsUnansweredLine() {
                #expect(
                    timeline.noticeAwaitingAnswer
                        == NoticeCard(notice: notice, form: .awaitingAnswer, usualWeighingTime: nil)
                )
            }

            @Test("文に、出したときのタイムゾーンの時計の時刻を書くこと")
            func bodyHasClockTimeInIssuedTimeZone() throws {
                let card = try #require(timeline.days.last?.noticeCards.first)
                #expect(card.body == "いつもは 8:15 までに記録しています。")
            }
        }

        @Suite("今日の体重を記録して、知らせに答える書き込みがまだ届いていないとき")
        struct RecordedBeforeAnswer {
            let record: WeightRecord
            let timeline: Timeline

            init() throws {
                record = try .imported(72.4, at: "2026-09-24T09:00:00+09:00", in: "Asia/Tokyo")
                let notice = try Notice.missedWeightRecord(issuedAt: "2026-09-24T08:15:00+09:00")
                timeline = Timeline(
                    input: Timeline.Input(
                        goalRecords: .fixture(weightRecords: [record]), rejectedLines: [],
                        meals: [], notices: [notice], usualWeighingTime: nil, undelivered: .none,
                        conversation: .none,
                        subscriptionNotices: [], mealReminderGuide: nil),
                    firstDay: PlacingNotices.today,
                    today: PlacingNotices.today
                )
            }

            @Test("知らせを並べず、体重の行だけを置くこと")
            func placesOnlyWeightRecord() {
                #expect(timeline.days.last?.items == [.weightRecord(record)])
            }
        }

        @Suite("今日の知らせに答えたとき")
        struct AnsweredToday {
            let notice: Notice
            let timeline: Timeline

            init() throws {
                notice = try Notice.missedWeightRecord(issuedAt: "2026-09-24T08:15:00+09:00")
                    .responded(
                        Notice.Response(
                            respondedAt: try Date("2026-09-24T09:00:00+09:00", strategy: .iso8601),
                            timeZone: try #require(TimeZone(identifier: "Asia/Tokyo"))))
                timeline = Timeline(
                    input: Timeline.Input(
                        goalRecords: .fixture(), rejectedLines: [], meals: [],
                        notices: [notice], usualWeighingTime: nil, undelivered: .none,
                        conversation: .none,
                        subscriptionNotices: [], mealReminderGuide: nil),
                    firstDay: PlacingNotices.today,
                    today: PlacingNotices.today
                )
            }

            @Test("並べないこと")
            func doesNotPlaceAnswered() {
                #expect(timeline.days.last?.items == [])
            }

            @Test("記録忘れの通知から、タイムラインのいちばん下に着くこと")
            func landsOnEndFromReminder() {
                #expect(
                    timeline.landing(for: .notice(id: notice.id)) == .end)
            }

            @Test("答えていない知らせの1行を出さないこと")
            func hidesUnansweredLine() {
                #expect(timeline.noticeAwaitingAnswer == nil)
            }
        }

        @Suite("前の日の答えていない知らせがあるとき")
        struct UnansweredPastDay {
            let notice: Notice
            let timeline: Timeline
            let card: NoticeCard

            init() throws {
                notice = try .missedWeightRecord(issuedAt: "2026-09-23T08:15:00+09:00")
                timeline = Timeline(
                    input: Timeline.Input(
                        goalRecords: .fixture(), rejectedLines: [], meals: [],
                        notices: [notice], usualWeighingTime: nil, undelivered: .none,
                        conversation: .none,
                        subscriptionNotices: [], mealReminderGuide: nil),
                    firstDay: CalendarDay(year: 2026, month: 9, day: 23),
                    today: PlacingNotices.today
                )
                card = try #require(timeline.days.first?.noticeCards.first)
            }

            @Test("その日に、前の日の形で置くこと")
            func placesPastDayForm() {
                #expect(
                    timeline.days.map(\.items) == [
                        [
                            .notice(
                                NoticeCard(
                                    notice: notice,
                                    form: .unansweredPastDay(
                                        targetDay: CalendarDay(year: 2026, month: 9, day: 23)),
                                    usualWeighingTime: nil))
                        ], [],
                    ])
            }

            @Test("答えていない知らせの1行を出さないこと")
            func hidesUnansweredLine() {
                #expect(timeline.noticeAwaitingAnswer == nil)
            }

            @Test("今日の知らせと同じ文にすること")
            func bodySameAsToday() {
                #expect(card.body == "いつもは 8:15 までに記録しています。")
            }
        }

        @Suite("使い始めの8:00に出した、答えていない知らせがあるとき")
        struct IssuedAtFirstUseTime {
            static func body(
                issuedOn day: Int, usualMinuteOfDay: Int?
            ) throws -> String {
                let timeline = Timeline(
                    input: Timeline.Input(
                        goalRecords: .fixture(), rejectedLines: [], meals: [],
                        notices: [
                            try .missedWeightRecord(issuedAt: "2026-09-\(day)T08:00:00+09:00")
                        ],
                        usualWeighingTime: usualMinuteOfDay.map {
                            UsualWeighingTime(id: UUID(), minuteOfDay: $0)
                        },
                        undelivered: .none, conversation: .none, subscriptionNotices: [],
                        mealReminderGuide: nil),
                    firstDay: CalendarDay(year: 2026, month: 9, day: 23),
                    today: PlacingNotices.today
                )
                return try #require(timeline.days.flatMap(\.noticeCards).first).body
            }

            @Test("いつもの時刻がまだ無ければ、今日の知らせに、ここで記録できることを書くこと")
            func todayWithoutUsualTime() throws {
                #expect(
                    try Self.body(issuedOn: 24, usualMinuteOfDay: nil) == "量ったら、ここで記録できます。")
            }

            @Test("いつもの時刻がまだ無ければ、前の日の知らせに、記録が無いことだけを書くこと")
            func pastDayWithoutUsualTime() throws {
                #expect(try Self.body(issuedOn: 23, usualMinuteOfDay: nil) == "この日の記録はありません。")
            }

            @Test("あとから別の時刻を学んでも、いつもの時刻に8:00を書かないこと")
            func learnedAnotherTimeLater() throws {
                #expect(try Self.body(issuedOn: 23, usualMinuteOfDay: 435) == "この日の記録はありません。")
            }

            @Test("学んだいつもの時刻も朝7時なら、いつもの時刻を書くこと")
            func usualTimeIsSeven() throws {
                #expect(
                    try Self.body(issuedOn: 24, usualMinuteOfDay: 420)
                        == "いつもは 8:00 までに記録しています。")
            }
        }
    }
}

extension TimelineTests {
    @Suite("記録忘れの通知から着く先")
    struct ReminderLandings {
        static let today = CalendarDay(year: 2026, month: 9, day: 24)

        @Suite("その知らせが並んでいるとき")
        struct NoticeListed {
            let notice: Notice
            let timeline: Timeline

            init() throws {
                notice = try .missedWeightRecord(issuedAt: "2026-09-24T08:15:00+09:00")
                timeline = Timeline(
                    input: Timeline.Input(
                        goalRecords: .fixture(), rejectedLines: [], meals: [],
                        notices: [notice], usualWeighingTime: nil, undelivered: .none,
                        conversation: .none,
                        subscriptionNotices: [], mealReminderGuide: nil),
                    firstDay: CalendarDay(year: 2026, month: 9, day: 23),
                    today: ReminderLandings.today)
            }

            @Test("そのカードに着くこと")
            func landsOnNoticeCard() {
                #expect(
                    timeline.landing(for: .notice(id: notice.id))
                        == .item(
                            Timeline.Item.notice(
                                NoticeCard(
                                    notice: notice, form: .awaitingAnswer, usualWeighingTime: nil)
                            )
                            .id))
            }
        }

        @Suite("知らせが無いと決まって開いたとき")
        struct TimelineEnd {
            let timeline: Timeline

            init() throws {
                timeline = Timeline(
                    input: Timeline.Input(
                        goalRecords: .fixture(), rejectedLines: [], meals: [],
                        notices: [try .missedWeightRecord(issuedAt: "2026-09-24T08:15:00+09:00")],
                        usualWeighingTime: nil,
                        undelivered: .none, conversation: .none, subscriptionNotices: [],
                        mealReminderGuide: nil),
                    firstDay: CalendarDay(year: 2026, month: 9, day: 23),
                    today: ReminderLandings.today)
            }

            @Test("並んでいる知らせがあっても、タイムラインのいちばん下に着くこと")
            func landsOnEnd() {
                #expect(timeline.landing(for: .timelineEnd) == .end)
            }
        }

        @Suite("その知らせが並んでいないとき")
        struct NoticeNotListed {
            let noticeId: UUID
            let timeline: Timeline

            init() {
                noticeId = UUID()
                timeline = Timeline(
                    input: Timeline.Input(
                        goalRecords: .fixture(), rejectedLines: [], meals: [],
                        notices: [], usualWeighingTime: nil, undelivered: .none,
                        conversation: .none,
                        subscriptionNotices: [], mealReminderGuide: nil),
                    firstDay: CalendarDay(year: 2026, month: 9, day: 23),
                    today: ReminderLandings.today)
            }

            @Test("タイムラインのいちばん下に着くこと")
            func landsOnEnd() {
                #expect(
                    timeline.landing(for: .notice(id: noticeId)) == .end)
            }
        }
    }
}

extension Timeline.Day {
    fileprivate var noticeCards: [NoticeCard] {
        items.compactMap { item in
            if case .notice(let card) = item { card } else { nil }
        }
    }
}
