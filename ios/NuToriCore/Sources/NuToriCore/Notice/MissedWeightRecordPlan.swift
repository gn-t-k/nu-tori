public import Foundation

public struct MissedWeightRecordPlan: Sendable {
    public init(
        weightRecords: [WeightRecord],
        notices: [Notice],
        usualWeighingTime: UsualWeighingTime?,
        now: Date,
        timeZone: TimeZone
    ) {
        let recordedDays = Set(weightRecords.map(\.day))
        let clockTime = Self.clockTime(after: usualWeighingTime)
        let today = CalendarDay(containing: now, in: timeZone)
        let body =
            usualWeighingTime == nil ? "量ったら、アプリで記録できます。" : "いつもはこの時間までに記録しています。"
        let week = (0...6).compactMap {
            Self.reminder(on: today.advanced(by: $0), at: clockTime, in: timeZone, body: body)
        }
        let unrecordedWeek = week.filter { !recordedDays.contains($0.day) }

        noticesToRespond = notices.filter {
            Self.isToRespond($0, recordedDays: recordedDays)
        }
        if let todays = unrecordedWeek.first(where: { $0.day == today }),
            todays.fireDate <= now,
            !notices.contains(where: { $0.id == todays.id })
        {
            noticeToIssue = Notice(
                id: todays.id,
                kind: .missedWeightRecord(targetDay: today),
                issuedAt: todays.fireDate,
                timeZone: timeZone,
                response: nil
            )
        } else {
            noticeToIssue = nil
        }
        reminders = unrecordedWeek.filter { $0.fireDate > now }
        recordedDayIds = Set(recordedDays.map(Self.id(on:)))
    }

    public let noticesToRespond: [Notice]

    public static func isToRespond(_ notice: Notice, recordedDays: Set<CalendarDay>) -> Bool {
        guard notice.response == nil, let targetDay = notice.targetDay else { return false }
        return recordedDays.contains(targetDay)
    }

    public let noticeToIssue: Notice?

    public let reminders: [MissedWeightRecordReminder]

    public var nextNoticeTime: Date? { reminders.first?.fireDate }

    public func deliveredIdsToRemove(from delivered: [UUID]) -> [UUID] {
        delivered.filter(recordedDayIds.contains)
    }

    private let recordedDayIds: Set<UUID>

    private static func id(on day: CalendarDay) -> UUID {
        Notice.id(of: .missedWeightRecord(targetDay: day))
    }

    private static func reminder(
        on day: CalendarDay, at clockTime: ClockTime, in timeZone: TimeZone, body: String
    ) -> MissedWeightRecordReminder? {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = timeZone
        // 夏時間で飛んだ時計の時刻は、Calendar がそのあとの時刻に寄せる
        guard
            let fireDate = calendar.date(
                from: DateComponents(
                    year: day.year, month: day.month, day: day.day,
                    hour: clockTime.hour, minute: clockTime.minute))
        else {
            return nil
        }
        return MissedWeightRecordReminder(
            id: id(on: day), day: day, clockTime: clockTime, fireDate: fireDate, body: body)
    }

    static func clockTime(after usualWeighingTime: UsualWeighingTime?) -> ClockTime {
        let firstUseMinuteOfDay = 7 * 60
        let minuteOfDay = (usualWeighingTime?.minuteOfDay ?? firstUseMinuteOfDay) + 60
        guard minuteOfDay < 24 * 60 else {
            return ClockTime(hour: 23, minute: 59)
        }
        return ClockTime(hour: minuteOfDay / 60, minute: minuteOfDay % 60)
    }
}
