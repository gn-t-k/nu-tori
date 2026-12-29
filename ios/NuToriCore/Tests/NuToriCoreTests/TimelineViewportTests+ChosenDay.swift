import NuToriCore
import Testing

extension TimelineViewportTests {
    @Suite("並べていない日を選んだとき")
    struct ChosenDay {
        static func landed(on index: Int, in days: [Timeline.Day]) -> TimelineViewport {
            var viewport = ListedDays.opened(with: days)
            viewport.dayChosen(days[index].day, in: days)
            _ = viewport.takeWaitingInstructions()
            viewport.endPositionChanged(to: .offscreen)
            return viewport
        }

        static func stopAtListedEnd(_ viewport: inout TimelineViewport, in days: [Timeline.Day]) {
            TimelineViewportTests.touch(&viewport)
            viewport.endPositionChanged(to: .shown)
            _ = viewport.scrollPhaseChanged(from: .interacting, to: .idle, in: days)
        }

        @Suite("遠い日のとき")
        struct FarDay {
            let days: [Timeline.Day]
            var viewport: TimelineViewport

            init() throws {
                days = try ListedDays.fortyDays()
                viewport = ListedDays.opened(with: days)
                viewport.dayChosen(days[5].day, in: days)
            }

            @Test("今日までを並べず、選んだ日から項目が30個たまる3日を並べること")
            func listsBatchFromChosenDay() {
                #expect(Array(viewport.listedDays(of: days)) == Array(days[5...7]))
                #expect(!viewport.listsNewestDay)
            }

            @Test("並べた分の下端は一番下ではないので、追わず、今日にいるとみなさないこと")
            mutating func doesNotTreatListedEndAsNewest() {
                viewport.endPositionChanged(to: .shown)
                viewport.dayPositionsChanged(
                    [TimelineViewport.DayPosition(day: days[6].day, minY: 0)],
                    newestDay: days.last?.day, viewportHeight: 700)

                #expect(!viewport.followsSizeChanges)
                #expect(viewport.visibleHeightChanged().isEmpty)
                #expect(viewport.shownDay(newestDay: days.last?.day) == days[6].day)
            }
        }

        @Suite("並べている日のすぐ前の日のとき")
        struct NearDay {
            let days: [Timeline.Day]
            var viewport: TimelineViewport

            init() throws {
                days = try ListedDays.fortyDays()
                viewport = ListedDays.opened(with: days)
                viewport.dayChosen(days[35].day, in: days)
            }

            @Test("選んだ日から今日までを並べること")
            func listsThroughNewest() {
                #expect(Array(viewport.listedDays(of: days)) == Array(days.suffix(5)))
                #expect(viewport.listsNewestDay)
            }
        }

        @Suite("着いたあと、並べた分の下端まで進んで止めたとき")
        struct StoppedAtListedEnd {
            let days: [Timeline.Day]
            var viewport: TimelineViewport

            init() throws {
                days = try ListedDays.fortyDays()
                viewport = ChosenDay.landed(on: 5, in: days)
                ChosenDay.stopAtListedEnd(&viewport, in: days)
            }

            @Test("次の3日を下に足し、動かさないこと")
            func listsNewerBatch() {
                #expect(Array(viewport.listedDays(of: days)) == Array(days[5...10]))
                #expect(viewport.waitingInstructions.isEmpty)
                #expect(!viewport.followsSizeChanges)
            }
        }

        @Suite("着いたあと、下端まで進むのを今日までくり返したとき")
        struct ReachedNewest {
            let days: [Timeline.Day]
            var viewport: TimelineViewport

            init() throws {
                days = try ListedDays.fortyDays()
                viewport = ChosenDay.landed(on: 30, in: days)
                for _ in 0..<3 {
                    ChosenDay.stopAtListedEnd(&viewport, in: days)
                }
            }

            @Test("今日まで並べ、足した日を読み終えるまでは追わないこと")
            func listsThroughNewest() {
                #expect(Array(viewport.listedDays(of: days)) == Array(days.suffix(10)))
                #expect(viewport.listsNewestDay)
                #expect(!viewport.followsSizeChanges)
            }

            @Test("そこから一番下まで進んで止めたら、また追うこと")
            mutating func followsAgainAtEnd() {
                ChosenDay.stopAtListedEnd(&viewport, in: days)
                #expect(viewport.followsSizeChanges)
            }
        }

        @Suite("着いたあと、使う人が入力欄から項目を足したとき")
        struct ItemAddedByUser {
            let added: [Timeline.Day]
            var viewport: TimelineViewport

            init() throws {
                let days = try ListedDays.fortyDays()
                added = try ListedDays.days(recordCounts: Array(repeating: 10, count: 39) + [11])
                viewport = ChosenDay.landed(on: 5, in: days)
                _ = viewport.daysChanged(from: days, to: added, now: try ListedDays.addedAt(added))
            }

            @Test("新しいほうの3日だけに並べ直し、一番下へ動かすこと")
            func returnsToNewestBatch() {
                #expect(Array(viewport.listedDays(of: added)) == Array(added.suffix(3)))
                #expect(viewport.waitingInstructions == [.scroll(to: .end, animated: false)])
            }
        }

        @Suite("着いたあと、並べた分より新しい日を選んだとき")
        struct NewerDayChosen {
            let days: [Timeline.Day]
            var viewport: TimelineViewport

            init() throws {
                days = try ListedDays.fortyDays()
                viewport = ChosenDay.landed(on: 5, in: days)
            }

            @Test("遠い日なら、選んだ日からの3日に並べ直すこと")
            mutating func listsBatchFromNewerDay() {
                viewport.dayChosen(days[20].day, in: days)
                #expect(Array(viewport.listedDays(of: days)) == Array(days[20...22]))
            }

            @Test("今日なら、新しいほうの3日に並べ直すこと")
            mutating func listsNewestBatch() {
                viewport.dayChosen(days[39].day, in: days)
                #expect(Array(viewport.listedDays(of: days)) == Array(days.suffix(3)))
            }
        }
    }
}
