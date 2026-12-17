import Foundation
import NuToriCore
import Testing

extension TimelineViewportTests {
    @Suite("過去の不具合の場面")
    struct PastBugs {
        @Suite("開いた直後で、日の区切りの位置が、下端へ動く前のものしか届いていないとき（#442）")
        struct StaleDayPositionsJustAfterOpening {
            var viewport: TimelineViewport

            init() {
                viewport = TimelineViewportTests.opened()
                viewport.dayPositionsChanged(
                    [
                        TimelineViewport.DayPosition(day: TimelineViewportTests.yesterday, minY: 0),
                        TimelineViewport.DayPosition(day: TimelineViewportTests.today, minY: 900),
                    ], newestDay: TimelineViewportTests.today, viewportHeight: 468)
                viewport.endPositionChanged(to: .shown)
            }

            @Test("題と1日の丸の帯が、前の日ではなく、いちばん新しい日を示すこと")
            func showsNewestDay() {
                #expect(
                    viewport.shownDay(newestDay: TimelineViewportTests.today)
                        == TimelineViewportTests.today)
            }
        }

        @Suite("文章を送ってキーボードが残っているときに、タイムラインを指で動かし始めたとき（#450）")
        struct ScrollingWithKeyboardShown {
            var viewport: TimelineViewport

            init() {
                viewport = TimelineViewportTests.opened()
                _ = viewport.scrollPhaseChanged(from: .idle, to: .tracking, in: [])
            }

            @Test("指がキーボードに届くのを待たずに、キーボードを下げること")
            mutating func dismissesKeyboard() {
                #expect(
                    viewport.scrollPhaseChanged(from: .tracking, to: .interacting, in: [])
                        == [.dismissKeyboard])
            }
        }

        @Suite("一番下を見ている状態で、「写真」で食事を続けて足したとき（#467）")
        struct PickingPhotosInRow {
            var viewport: TimelineViewport
            var instructions: [[TimelineViewport.Instruction]] = []

            init() throws {
                let added = try ReturningToEnd.MealAdditions(count: 5)
                viewport = TimelineViewportTests.opened()
                for index in 0..<5 {
                    _ = viewport.daysChanged(
                        from: added.days[index], to: added.days[index + 1],
                        now: added.sentAt[index].addingTimeInterval(1))
                    instructions.append(viewport.takeWaitingInstructions())
                    _ = viewport.scrollPhaseChanged(from: .idle, to: .animating, in: [])
                    viewport.endPositionChanged(to: .shown)
                    _ = viewport.scrollPhaseChanged(from: .animating, to: .idle, in: [])
                }
            }

            @Test("毎回、いちばん新しい日の下端ではなく、下の余白まで含めた中身の下端へ動かすこと")
            func scrollsToContentEndEveryTime() {
                #expect(
                    instructions
                        == Array(repeating: [.scroll(to: .end, animated: false)], count: 5))
            }

            @Test("5枚目のあとも、足されるカードを追うこと")
            func keepsFollowing() {
                #expect(viewport.followsSizeChanges)
            }
        }

        @Suite("一番下を追っているときに、入力欄のプリセットの行が動きながら出て、見える高さが縮んだとき（#1143）")
        struct VisibleHeightShrinkingWhileFollowing {
            var viewport: TimelineViewport

            init() {
                viewport = TimelineViewportTests.opened()
                viewport.endPositionChanged(to: .underComposer)
            }

            @Test("一番下へ動かし直すこと")
            func scrollsToEnd() {
                #expect(viewport.visibleHeightChanged() == [.scroll(to: .end, animated: false)])
            }
        }

        @Suite("一番下を追っているときに、送った文章が食事のカードに変わって、中身が伸びたとき（#1298）")
        struct ContentGrowingWhileFollowing {
            var viewport: TimelineViewport

            init() {
                viewport = TimelineViewportTests.opened()
                viewport.endPositionChanged(to: .offscreen)
            }

            @Test("一番下へ動かし直すこと")
            func scrollsToEnd() {
                #expect(viewport.contentHeightChanged() == [.scroll(to: .end, animated: false)])
            }
        }

        @Suite("遡っているときに、中身の高さが変わったとき（#1298）")
        struct ContentHeightChangingWhileScrolledAway {
            let viewport = TimelineViewportTests.scrolledAway()

            @Test("読んでいる所から動かさないこと")
            func doesNotScroll() {
                #expect(viewport.contentHeightChanged() == [])
            }
        }

        @Suite("遡っているときに、見える高さが変わったとき（#1143）")
        struct VisibleHeightChangingWhileScrolledAway {
            let viewport = TimelineViewportTests.scrolledAway()

            @Test("読んでいる所から動かさないこと")
            func doesNotScroll() {
                #expect(viewport.visibleHeightChanged() == [])
            }
        }

        @Suite("選んだ所へ着くあいだに、見える高さが変わったとき（#1143）")
        struct VisibleHeightChangingWhileLanding {
            @Suite("知らせのカードへ動いているとき")
            struct LandingOnItem {
                var viewport: TimelineViewport

                init() {
                    viewport = TimelineViewportTests.opened()
                    viewport.landingRequested(.item("notice-1"), in: [])
                    _ = viewport.scrollPhaseChanged(from: .idle, to: .animating, in: [])
                }

                @Test("一番下へ引き戻さないこと")
                func doesNotScroll() {
                    #expect(viewport.visibleHeightChanged() == [])
                }
            }

            @Suite("日のまとめで選んだ日へ動かし、止まったと届く前のとき")
            struct DayChosen {
                var viewport: TimelineViewport

                init() throws {
                    let days = try ListedDays.days(recordCounts: [1, 0])
                    viewport = TimelineViewportTests.opened()
                    viewport.dayChosen(TimelineViewportTests.yesterday, in: days)
                }

                @Test("一番下へ引き戻さないこと")
                func doesNotScroll() {
                    #expect(viewport.visibleHeightChanged() == [])
                }
            }

            @Suite("着いて止まった所が一番下のとき")
            struct LandedAtEnd {
                var viewport: TimelineViewport

                init() {
                    viewport = TimelineViewportTests.opened()
                    viewport.landingRequested(.item("notice-1"), in: [])
                    _ = viewport.scrollPhaseChanged(from: .idle, to: .animating, in: [])
                    _ = viewport.scrollPhaseChanged(from: .animating, to: .idle, in: [])
                }

                @Test("また一番下に保つこと")
                func scrollsToEnd() {
                    #expect(viewport.visibleHeightChanged() == [.scroll(to: .end, animated: false)])
                }
            }

            @Suite("着く途中で、一番下へ連れていったとき")
            struct ReturnedToEnd {
                var viewport: TimelineViewport

                init() {
                    viewport = TimelineViewportTests.opened()
                    viewport.landingRequested(.item("notice-1"), in: [])
                    viewport.landingRequested(.end, in: [])
                }

                @Test("また一番下に保つこと")
                func scrollsToEnd() {
                    #expect(viewport.visibleHeightChanged() == [.scroll(to: .end, animated: false)])
                }
            }
        }
    }
}
