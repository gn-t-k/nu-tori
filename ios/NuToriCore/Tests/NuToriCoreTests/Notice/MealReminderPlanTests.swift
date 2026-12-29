import Foundation
import NuToriCore
import Testing

@Suite("食事の通知の計画")
struct MealReminderPlanTests {
    static func plan(
        mealsAt eatenAts: [String] = [],
        usualMealTimes: UsualMealTimes? = nil,
        settings: AccountSettings? = nil,
        subscriptionStatus: SubscriptionStatus? = nil,
        lastOpenedAt: String? = "2026-09-22T07:00:00+09:00",
        now: String = "2026-09-22T07:00:00+09:00"
    ) throws -> MealReminderPlan {
        MealReminderPlan(
            meals: try eatenAts.map { try .fixture(eatenAt: $0, sentAt: $0) },
            usualMealTimes: usualMealTimes, settings: settings,
            subscriptionStatus: subscriptionStatus,
            history: MealReminderHistory(
                lastOpenedAt: try lastOpenedAt.map { try Date($0, strategy: .iso8601) },
                scheduledFireDates: [], firstNotifiedAt: nil, lastNotifiedAt: nil),
            now: try Date(now, strategy: .iso8601),
            timeZone: try #require(TimeZone(identifier: "Asia/Tokyo")))
    }

    static func fireTimes(_ plan: MealReminderPlan) -> [String] {
        plan.reminders.map {
            "\($0.day.day)日 \($0.clockTime.hour):\($0.clockTime.minute)"
        }
    }

    @Suite("いつもの食事の時刻をまだ学べていないとき")
    struct NotLearned {
        @Test("今日から3日のあいだ、朝の8時に習慣づくりを勧めること")
        func remindsEveryMorning() throws {
            let plan = try MealReminderPlanTests.plan()

            #expect(MealReminderPlanTests.fireTimes(plan) == ["22日 8:0", "23日 8:0", "24日 8:0"])
            #expect(plan.reminders.allSatisfy { $0.kind == .meal(.habit) })
        }

        @Test("文を、正確さより習慣が先だと伝えるものにすること")
        func saysHabitFirst() throws {
            let reminder = try #require(try MealReminderPlanTests.plan().reminders.first)

            #expect(reminder.title == "食事・体重の記録を習慣化しましょう")
            #expect(
                reminder.body
                    == "まずは習慣を身につけるところから始めましょう。「カレー食べた」だけでも大丈夫。記録を正確にするのは、nu-toriがお手伝いできます。"
            )
        }

        @Test("昨日記録した人には、今朝は出さず、今日の記録が無いままなら明日の朝から出すこと")
        func skipsMorningAfterRecording() throws {
            let plan = try MealReminderPlanTests.plan(mealsAt: ["2026-09-21T19:00:00+09:00"])

            #expect(MealReminderPlanTests.fireTimes(plan) == ["23日 8:0", "24日 8:0"])
        }

        @Test("今日記録したら、明日の朝は出さないこと")
        func skipsTomorrowAfterRecordingToday() throws {
            let plan = try MealReminderPlanTests.plan(
                mealsAt: ["2026-09-22T06:30:00+09:00"])

            #expect(MealReminderPlanTests.fireTimes(plan) == ["24日 8:0"])
        }

        @Test("体重の通知を重ねない日として、朝の通知を出す日を挙げること")
        func coversWeight() throws {
            let plan = try MealReminderPlanTests.plan(mealsAt: ["2026-09-21T19:00:00+09:00"])

            #expect(
                plan.daysCoveringWeight == [
                    CalendarDay(year: 2026, month: 9, day: 23),
                    CalendarDay(year: 2026, month: 9, day: 24),
                ])
        }
    }

    @Suite("昼と夜の時刻を学べているとき")
    struct Learned {
        @Test("学べた時間帯だけに、いつもの時刻の1時間あとに出すこと")
        func remindsAnHourLater() throws {
            let plan = try MealReminderPlanTests.plan(usualMealTimes: .lunchAndDinner)

            #expect(
                MealReminderPlanTests.fireTimes(plan) == [
                    "22日 13:0", "22日 20:30", "23日 13:0", "23日 20:30", "24日 13:0", "24日 20:30",
                ])
            #expect(plan.daysCoveringWeight.isEmpty)
        }

        @Test("時間帯の名前で聞き、文だけで記録できると伝えること")
        func asksByName() throws {
            let reminders = try MealReminderPlanTests.plan(usualMealTimes: .lunchAndDinner)
                .reminders

            #expect(reminders.prefix(2).map(\.title) == ["お昼、何を食べましたか？", "晩ごはん、何を食べましたか？"])
            #expect(
                reminders.allSatisfy { $0.body == "写真がなくても大丈夫。「カレー食べた」だけで記録できます。" })
        }

        @Test("昼の時間帯に記録があれば、その日の昼は出さず、夜は出すこと")
        func skipsRecordedSlot() throws {
            let plan = try MealReminderPlanTests.plan(
                mealsAt: ["2026-09-22T11:00:00+09:00"], usualMealTimes: .lunchAndDinner,
                now: "2026-09-22T11:30:00+09:00")

            #expect(MealReminderPlanTests.fireTimes(plan).first == "22日 20:30")
        }

        @Test("朝に食べた記録だけでは、昼の通知を止めないこと")
        func keepsOtherSlot() throws {
            let plan = try MealReminderPlanTests.plan(
                mealsAt: ["2026-09-22T06:30:00+09:00"], usualMealTimes: .lunchAtNoon)

            #expect(MealReminderPlanTests.fireTimes(plan).first == "22日 13:0")
        }

        @Test("最後に開いてから3日を過ぎる通知は、裏で組み直しても足さないこと")
        func stopsThreeDaysAfterLastOpen() throws {
            let plan = try MealReminderPlanTests.plan(
                usualMealTimes: .lunchAtNoon, lastOpenedAt: "2026-09-20T14:00:00+09:00")

            #expect(MealReminderPlanTests.fireTimes(plan) == ["22日 13:0", "23日 13:0"])
        }
    }

    @Suite("通知を出さない人のとき")
    struct Silent {
        @Test("オフにしていたら、出さないこと")
        func turnedOff() throws {
            let plan = try MealReminderPlanTests.plan(
                settings: .fixture(sendsUsageData: true, remindsMeals: false))

            #expect(plan.reminders.isEmpty)
        }

        @Test("この端末でまだ開いていなければ、出さないこと")
        func neverOpened() throws {
            #expect(try MealReminderPlanTests.plan(lastOpenedAt: nil).reminders.isEmpty)
        }

        @Test("無料体験が終わったあとの日には、出さないこと")
        func afterFreeTrial() throws {
            let plan = try MealReminderPlanTests.plan(
                subscriptionStatus: .regular(
                    freeTrial: .available(lastDay: CalendarDay(year: 2026, month: 9, day: 22)),
                    subscription: .none))

            #expect(MealReminderPlanTests.fireTimes(plan) == ["22日 8:0"])
        }
    }

    @Suite("通知センターに残った通知を片付けるとき")
    struct Delivered {
        @Test("今日の昼を記録したら、今日の昼の通知を消し、夜の通知は残すこと")
        func removesAnswered() throws {
            let before = try MealReminderPlanTests.plan(usualMealTimes: .lunchAndDinner)
            let todays = before.reminders.prefix(2).map(\.id)

            let after = try MealReminderPlanTests.plan(
                mealsAt: ["2026-09-22T12:00:00+09:00"], usualMealTimes: .lunchAndDinner,
                now: "2026-09-22T21:00:00+09:00")

            #expect(after.deliveredIdsToRemove(from: todays) == [todays[0]])
        }

        @Test("前の日までの通知は、記録が無くても、何日もあとに開いても全部消すこと")
        func removesStale() throws {
            let delivered = try MealReminderPlanTests.plan().reminders.map(\.id)

            let later = try MealReminderPlanTests.plan(now: "2026-09-30T07:00:00+09:00")

            #expect(later.deliveredIdsToRemove(from: delivered) == delivered)
        }
    }
}
