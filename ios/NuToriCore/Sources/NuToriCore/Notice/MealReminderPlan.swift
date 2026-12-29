public import Foundation

public struct MealReminderPlan: Sendable {
    public init(
        meals: [Meal],
        usualMealTimes: UsualMealTimes?,
        settings: AccountSettings?,
        subscriptionStatus: SubscriptionStatus?,
        history: ReminderHistory,
        now: Date,
        timeZone: TimeZone
    ) {
        let today = CalendarDay(containing: now, in: timeZone)
        let recorded = RecordedMeals(meals)
        let times = usualMealTimes?.times ?? []

        settledIds = Set(
            (-Self.daysDeliveredRemindersLinger...0).flatMap { offset in
                let day = today.advanced(by: offset)
                return MealReminderPrompt.allCases.filter { prompt in
                    day < today
                        || recorded.answers(prompt, on: day, usualTimes: times)
                }.map { Self.id(of: $0, on: day) }
            })

        let habitNotifiedDay: CalendarDay? =
            times.isEmpty
            ? history.meals.lastNotifiedAt.map { CalendarDay(containing: $0, in: timeZone) } : nil

        guard let lastOpenedAt = history.lastOpenedAt, AccountSettings.remindsMeals(settings) else {
            reminders = []
            daysCoveringWeight = Set([habitNotifiedDay].compactMap(\.self))
            return
        }
        let lastFireDate = lastOpenedAt.addingTimeInterval(
            TimeInterval(Self.daysAfterLastOpen * 24 * 60 * 60))
        let planned = (0...Self.daysAfterLastOpen)
            .flatMap { offset -> [RecordReminder] in
                let day = today.advanced(by: offset)
                guard !times.isEmpty else {
                    return [Self.habitReminder(on: day, recorded: recorded, in: timeZone)]
                        .compactMap(\.self)
                }
                return times.compactMap {
                    Self.mealTimeReminder(at: $0, on: day, recorded: recorded, in: timeZone)
                }
            }
            .filter { reminder in
                let standing = subscriptionStatus.map {
                    SubscriptionStanding(
                        status: $0, now: reminder.fireDate, timeZone: timeZone)
                }
                return reminder.fireDate > now && reminder.fireDate <= lastFireDate
                    && standing?.isExpired != true
            }
            .sorted { $0.fireDate < $1.fireDate }
        reminders = planned
        daysCoveringWeight = Set(
            planned.filter { $0.kind == .meal(.habit) }.map(\.day)
                + [habitNotifiedDay].compactMap(\.self))
    }

    public let reminders: [RecordReminder]

    public let daysCoveringWeight: Set<CalendarDay>

    public func deliveredIdsToRemove(from delivered: [UUID]) -> [UUID] {
        delivered.filter(settledIds.contains)
    }

    private let settledIds: Set<UUID>

    private static let daysAfterLastOpen = 3
    private static let daysDeliveredRemindersLinger = 30
    private static let habitClockTime = ClockTime(hour: 8, minute: 0)

    private struct RecordedMeals {
        init(_ meals: [Meal]) {
            minutesByDay = Dictionary(grouping: meals, by: \.day).mapValues { meals in
                meals.map { $0.eatenClockTime.hour * 60 + $0.eatenClockTime.minute }
            }
        }

        func has(on day: CalendarDay) -> Bool {
            minutesByDay[day] != nil
        }

        func has(in minutes: Range<Int>, on day: CalendarDay) -> Bool {
            minutesByDay[day]?.contains(where: minutes.contains) ?? false
        }

        func answers(
            _ prompt: MealReminderPrompt, on day: CalendarDay, usualTimes: [UsualMealTime]
        ) -> Bool {
            guard let time = usualTimes.first(where: { MealReminderPrompt($0.slot) == prompt })
            else { return has(on: day) }
            return has(in: time.slotMinutes, on: day)
        }

        private let minutesByDay: [CalendarDay: [Int]]
    }

    private static func id(of prompt: MealReminderPrompt, on day: CalendarDay) -> UUID {
        let namespace = UUID(uuidString: "5B0E3C0B-8C0D-4C55-9C0C-2F1B6A2D7E41")!
        return NameBasedUUID.version5(
            namespace: namespace, name: "\(day.yearMonthDay)/\(prompt.rawValue)")
    }

    private static func habitReminder(
        on day: CalendarDay, recorded: RecordedMeals, in timeZone: TimeZone
    ) -> RecordReminder? {
        guard !recorded.has(on: day.advanced(by: -1)), !recorded.has(on: day) else { return nil }
        return reminder(
            .habit, on: day, at: habitClockTime, in: timeZone,
            title: "食事・体重の記録を習慣化しましょう",
            body:
                "まずは習慣を身につけるところから始めましょう。「カレー食べた」だけでも大丈夫。記録を正確にするのは、nu-toriがお手伝いできます。"
        )
    }

    private static func mealTimeReminder(
        at time: UsualMealTime, on day: CalendarDay, recorded: RecordedMeals,
        in timeZone: TimeZone
    ) -> RecordReminder? {
        guard !recorded.has(in: time.slotMinutes, on: day) else { return nil }
        return reminder(
            MealReminderPrompt(time.slot), on: day,
            at: ClockTime(anHourAfterMinuteOfDay: time.minuteOfDay), in: timeZone,
            title: "\(time.slot.name)、何を食べましたか？",
            body: "写真がなくても大丈夫。「カレー食べた」だけで記録できます。")
    }

    private static func reminder(
        _ prompt: MealReminderPrompt, on day: CalendarDay, at clockTime: ClockTime,
        in timeZone: TimeZone, title: String, body: String
    ) -> RecordReminder? {
        day.instant(at: clockTime, in: timeZone).map {
            RecordReminder(
                id: id(of: prompt, on: day), kind: .meal(prompt), day: day,
                clockTime: clockTime, fireDate: $0, title: title, body: body)
        }
    }
}

extension MealSlot {
    fileprivate var name: String {
        switch self {
        case .breakfast: "朝ごはん"
        case .lunch: "お昼"
        case .dinner: "晩ごはん"
        }
    }
}
