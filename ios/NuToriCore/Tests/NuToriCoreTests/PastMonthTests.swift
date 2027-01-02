import NuToriCore
import Testing

@Suite("過去の日の一覧")
struct PastMonthTests {
    @Test("今日を入れずに、月ごとに、新しい月と新しい日から並べること")
    func ordersNewestFirst() throws {
        let months = try TimelineSnapshot.fixture(
            initialPull: .completed(startedDay: CalendarDay(year: 2026, month: 10, day: 30))
        ).pastMonths

        #expect(months.map(\.firstDay.month) == [11, 10])
        #expect(months.map { $0.days.map(\.day.day) } == [[1], [31, 30]])
    }

    @Test("使い始めた日は、空であること")
    func isEmptyOnFirstDay() throws {
        let snapshot = try TimelineSnapshot.fixture(
            initialPull: .completed(startedDay: TimelineSnapshot.fixtureToday))

        #expect(snapshot.pastMonths.isEmpty)
    }
}
