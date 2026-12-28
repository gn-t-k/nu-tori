import Foundation
import NuToriCore
import Testing

@Suite("タイムラインの画面の移り方")
struct TimelineNavigationTests {
    @Suite("今日の残りを押したとき")
    struct TodayIntakeTapped {
        @Suite("過去の日があるとき")
        struct WithPastDays {
            var navigation: TimelineNavigation
            let snapshot: TimelineSnapshot
            let effects: [TimelineNavigation.Effect]

            init() throws {
                snapshot = try .fixture()
                navigation = TimelineNavigation()
                effects = navigation.receive(.todayIntakeTapped, on: snapshot)
            }

            @Test("過去の日の一覧を出し、キーボードを下げること")
            func showsDayList() {
                #expect(navigation.presentation == .dayList)
                #expect(effects == [.dismissKeyboard])
            }

            @Test("もう一度押すと、今日のまとめを出すこと")
            mutating func showsTodaySummary() {
                _ = navigation.receive(.todayIntakeTapped, on: snapshot)
                #expect(navigation.presentation == .daySummary(snapshot.today))
            }

            @Test("一覧の日を押すと、その日のまとめを出すこと")
            mutating func showsChosenDaySummary() {
                let day = snapshot.today.advanced(by: -3)
                _ = navigation.receive(.daySummaryRequested(day), on: snapshot)
                #expect(navigation.presentation == .daySummary(day))
            }

            @Test("閉じると、タイムラインを見たことを送り直さずに戻ること")
            mutating func dismisses() {
                let effects = navigation.receive(.dismissed(.dayList), on: snapshot)
                #expect(navigation.presentation == nil)
                #expect(effects.isEmpty)
            }

            @Test("書く欄に移ると、一覧を閉じること")
            mutating func closesOnComposerFocus() {
                _ = navigation.receive(.composerFocused, on: snapshot)
                #expect(navigation.presentation == nil)
            }
        }

        @Suite("使い始めた日のとき")
        struct OnFirstDay {
            @Test("一覧を挟まずに、今日のまとめを出すこと")
            func showsTodaySummary() throws {
                let today = try TimelineSnapshot.fixture().today
                let snapshot = try TimelineSnapshot.fixture(
                    initialPull: .completed(startedDay: today))
                var navigation = TimelineNavigation()
                _ = navigation.receive(.todayIntakeTapped, on: snapshot)
                #expect(navigation.presentation == .daySummary(today))
            }
        }
    }

    @Suite("日のまとめを出しているとき")
    struct FromDaySummary {
        @Suite("目標があるとき")
        struct WithGoal {
            var navigation: TimelineNavigation
            let snapshot: TimelineSnapshot
            let day: CalendarDay

            init() throws {
                day = CalendarDay(year: 2026, month: 10, day: 29)
                snapshot = try .fixture(goals: [try Goal.losing()])
                navigation = TimelineNavigation()
                _ = navigation.receive(.daySummaryRequested(day), on: snapshot)
            }

            @Test("目標の画面を求めると、日のまとめを閉じて目標の画面へ潜ること")
            mutating func opensGoalScreen() {
                _ = navigation.receive(.goalScreenRequested(.daySummary), on: snapshot)
                #expect(navigation.presentation == nil)
                #expect(navigation.path == [.goalScreen(.daySummary)])
            }

            @Test("週の振り返りを求めると、日のまとめを閉じてその週の月曜の振り返りへ潜ること")
            mutating func opensWeeklyReview() {
                _ = navigation.receive(
                    .weeklyReviewRequested(weekOf: day, .daySummary),
                    on: snapshot)
                #expect(navigation.presentation == nil)
                #expect(
                    navigation.path == [
                        .weeklyReview(
                            monday: CalendarDay(year: 2026, month: 10, day: 26), entry: .daySummary)
                    ])
            }

            @Test("体重の画面を求めると、日のまとめを閉じてその日の体重の画面へ潜ること")
            mutating func opensWeightScreen() {
                _ = navigation.receive(
                    .weightScreenRequested(day), on: snapshot)
                #expect(navigation.presentation == nil)
                #expect(navigation.path == [.weightScreen(day)])
            }
        }

        @Suite("目標がないとき")
        struct NoGoal {
            var navigation: TimelineNavigation
            let snapshot: TimelineSnapshot
            let day: CalendarDay

            init() throws {
                day = CalendarDay(year: 2026, month: 10, day: 29)
                snapshot = try .fixture(notices: [
                    try Notice.goalSetup(issuedAt: "2026-10-01T09:00:00+09:00")
                ])
                navigation = TimelineNavigation()
                _ = navigation.receive(.daySummaryRequested(day), on: snapshot)
            }

            @Test("目標の画面を求めても、日のまとめを出したまま潜らないこと")
            mutating func staysOnDaySummary() {
                _ = navigation.receive(.goalScreenRequested(.daySummary), on: snapshot)
                #expect(navigation.presentation == .daySummary(day))
                #expect(navigation.path.isEmpty)
            }

            @Test("目標を立てると、日のまとめを閉じ、目標の設定をタイムラインで広げること")
            mutating func opensGoalSetup() {
                let effects = navigation.receive(.goalSetupRequested(.daySummary), on: snapshot)
                #expect(navigation.presentation == nil)
                #expect(effects == [.openGoalSetup(.daySummary)])
            }
        }
    }

    @Suite("体重の画面から目標の画面へ潜っているとき")
    struct Deep {
        var navigation: TimelineNavigation
        let snapshot: TimelineSnapshot
        let day: CalendarDay

        init() throws {
            day = CalendarDay(year: 2026, month: 10, day: 29)
            snapshot = try .fixture(goals: [try Goal.losing()])
            navigation = TimelineNavigation()
            _ = navigation.receive(
                .pathChanged([.weightScreen(day)]), on: snapshot)
            _ = navigation.receive(.goalScreenRequested(.weightScreen), on: snapshot)
        }

        @Test("体重の画面の上に目標の画面を積むこと")
        func stacksGoalScreen() {
            #expect(
                navigation.path == [
                    .weightScreen(day), .goalScreen(.weightScreen),
                ])
        }

        @Test("目標を立てると、タイムラインまで戻ること")
        mutating func returnsToTimelineForGoalSetup() {
            _ = navigation.receive(.goalSetupRequested(.chooseNextGoal), on: snapshot)
            #expect(navigation.path.isEmpty)
        }
    }

    @Suite("入力欄の体重を押したとき")
    struct WeightEntry {
        var navigation: TimelineNavigation
        let snapshot: TimelineSnapshot
        let effects: [TimelineNavigation.Effect]

        init() throws {
            snapshot = try .fixture()
            navigation = TimelineNavigation()
            effects = navigation.receive(.weightEntryTapped, on: snapshot)
        }

        @Test("シートを出す前に、用意を頼むこと")
        func preparesFirst() {
            #expect(effects == [.prepareWeightEntry])
            #expect(navigation.presentation == .weightEntry(.preparing))
        }

        @Test("用意しているあいだにもう一度押しても、用意を頼み直さないこと")
        mutating func ignoresSecondTap() {
            #expect(navigation.receive(.weightEntryTapped, on: snapshot).isEmpty)
        }

        @Test("用意し終えたら、シートを出すこと")
        mutating func showsSheet() {
            _ = navigation.receive(.weightEntryPrepared, on: snapshot)
            #expect(navigation.presentation == .weightEntry(.showing))
        }

        @Test("用意しているあいだにアカウントを開いたら、用意し終えても体重のシートを出さないこと")
        mutating func keepsAccountOpen() {
            _ = navigation.receive(.accountTapped, on: snapshot)
            _ = navigation.receive(.weightEntryPrepared, on: snapshot)
            #expect(navigation.presentation == .account)
        }
    }

    @Suite("体重のシートを出しているとき")
    struct WeightEntryShowing {
        var navigation: TimelineNavigation
        let snapshot: TimelineSnapshot

        init() throws {
            snapshot = try .fixture()
            navigation = TimelineNavigation()
            _ = navigation.receive(.weightEntryTapped, on: snapshot)
            _ = navigation.receive(.weightEntryPrepared, on: snapshot)
        }

        @Test("記録すると、閉じてタイムラインを見たことを送り、シートが消えてから通知の許可を求めること")
        mutating func recordsThenAsksPermission() {
            let recorded = navigation.receive(.weightRecordedInEntry, on: snapshot)
            let disappeared = navigation.receive(.weightEntryDisappeared, on: snapshot)
            #expect(navigation.presentation == nil)
            #expect(recorded == [.capture(.screen(.timeline))])
            #expect(disappeared == [.requestNotificationPermission])
        }

        @Test("記録せずに下へ送って閉じると、タイムラインを見たことを送り、通知の許可は求めないこと")
        mutating func dismissesWithoutRecording() {
            let dismissed = navigation.receive(
                .dismissed(.weightEntry(.showing)), on: snapshot)
            let disappeared = navigation.receive(.weightEntryDisappeared, on: snapshot)
            #expect(navigation.presentation == nil)
            #expect(dismissed == [.capture(.screen(.timeline))])
            #expect(disappeared.isEmpty)
        }

        @Test("閉じても、消え終えるまでは画面にあるとみなすこと")
        mutating func staysOnScreenUntilDisappeared() {
            #expect(navigation.isWeightEntryOnScreen)
            _ = navigation.receive(.dismissed(.weightEntry(.showing)), on: snapshot)
            #expect(navigation.isWeightEntryOnScreen)
            _ = navigation.receive(.weightEntryDisappeared, on: snapshot)
            #expect(!navigation.isWeightEntryOnScreen)
        }

        @Test("消え終える前に開き直したら、前のシートが消えても画面にあるとみなすこと")
        mutating func staysOnScreenWhenReopened() {
            _ = navigation.receive(.dismissed(.weightEntry(.showing)), on: snapshot)
            _ = navigation.receive(.weightEntryTapped, on: snapshot)
            _ = navigation.receive(.weightEntryPrepared, on: snapshot)
            _ = navigation.receive(.weightEntryDisappeared, on: snapshot)
            #expect(navigation.isWeightEntryOnScreen)
        }
    }

    @Suite("入力欄のいつもの料理を押したとき")
    struct UsualDishes {
        @Suite("いつもの料理の候補があるとき")
        struct Offered {
            var navigation: TimelineNavigation
            let snapshot: TimelineSnapshot

            init() throws {
                let card = try MealCard.fixture(status: .estimated, nutrients: [.energyKcal: 100])
                snapshot = try .fixture(
                    meals: [card],
                    usualDishes: NuToriCore.UsualDishes(
                        dishIds: card.contents.dishes.map(\.dish.id)))
                navigation = TimelineNavigation()
                _ = navigation.receive(.cameraTapped(canAddPhoto: true), on: snapshot)
                _ = navigation.receive(.cameraNotPermitted, on: snapshot)
                _ = navigation.receive(.usualDishesTapped, on: snapshot)
            }

            @Test("カメラを許可していない知らせに替えて、シートを出すこと")
            func showsSheet() {
                #expect(navigation.presentation == .usualDishes)
            }

            @Test("記録すると、閉じてタイムラインを見たことを送ること")
            mutating func closesAfterRecording() {
                let recorded = navigation.receive(.usualDishMealRecorded, on: snapshot)
                #expect(navigation.presentation == nil)
                #expect(recorded == [.capture(.screen(.timeline))])
            }

            @Test("キャンセルで閉じると、タイムラインを見たことを送ること")
            mutating func closesOnDismiss() {
                let dismissed = navigation.receive(.dismissed(.usualDishes), on: snapshot)
                #expect(navigation.presentation == nil)
                #expect(dismissed == [.capture(.screen(.timeline))])
            }
        }

        @Suite("いつもの料理の候補が無いとき")
        struct NotOffered {
            @Test("シートを出さないこと")
            func staysOnTimeline() throws {
                var navigation = TimelineNavigation()
                _ = navigation.receive(.usualDishesTapped, on: try .fixture())
                #expect(navigation.presentation == nil)
            }
        }
    }

    @Suite("入力欄のカメラを押したとき")
    struct Camera {
        var navigation: TimelineNavigation
        let snapshot: TimelineSnapshot
        let effects: [TimelineNavigation.Effect]

        init() throws {
            snapshot = try .fixture()
            navigation = TimelineNavigation()
            effects = navigation.receive(.cameraTapped(canAddPhoto: true), on: snapshot)
        }

        @Test("カメラを開く前に、許可を確かめるよう頼むこと")
        func preparesFirst() {
            #expect(effects == [.prepareCamera])
            #expect(navigation.presentation == .camera(.preparing))
        }

        @Test("用意できたら、カメラを出してキーボードを下げること")
        mutating func showsCamera() {
            let ready = navigation.receive(.cameraReady, on: snapshot)
            #expect(navigation.presentation == .camera(.showing))
            #expect(ready == [.dismissKeyboard])
        }

        @Test("許可されていなければ、開かずに知らせを出し、出したことを送ること")
        mutating func showsNoticeWhenNotPermitted() {
            let notPermitted = navigation.receive(.cameraNotPermitted, on: snapshot)
            #expect(navigation.presentation == .cameraPermissionNotice)
            #expect(notPermitted == [.capture(.cameraPermissionNoticeShown)])
        }
    }

    @Suite("タイムラインから食事の画面を開いたとき")
    struct MealRequested {
        var navigation = TimelineNavigation()
        let snapshot: TimelineSnapshot

        init() throws {
            snapshot = try .fixture()
        }

        @Test("キーボードを閉じること")
        mutating func dismissesKeyboard() {
            #expect(
                navigation.receive(.mealRequested(UUID()), on: snapshot) == [.dismissKeyboard])
        }
    }

    @Suite("選んだ写真が入力欄に載ったとき")
    struct PickedPhotosLanded {
        var navigation = TimelineNavigation()
        let snapshot: TimelineSnapshot

        init() throws {
            snapshot = try .fixture()
        }

        @Test("選ぶ画面を閉じてタイムラインに戻っていれば、書く欄へ移るよう頼むこと")
        mutating func focusesComposer() {
            _ = navigation.receive(.photoPickerTapped, on: snapshot)
            _ = navigation.receive(.dismissed(.photoPicker), on: snapshot)

            #expect(navigation.receive(.pickedPhotosLanded, on: snapshot) == [.focusComposer])
        }

        @Test("読み込んでいるあいだに食事の画面を開いていれば、そのままにすること")
        mutating func staysOnMeal() {
            _ = navigation.receive(.mealRequested(UUID()), on: snapshot)

            #expect(navigation.receive(.pickedPhotosLanded, on: snapshot).isEmpty)
            #expect(navigation.path.count == 1)
        }

        @Test("読み込んでいるあいだにカメラを開いていれば、開いたままにすること")
        mutating func keepsCamera() {
            _ = navigation.receive(.cameraTapped(canAddPhoto: true), on: snapshot)
            _ = navigation.receive(.cameraReady, on: snapshot)

            #expect(navigation.receive(.pickedPhotosLanded, on: snapshot).isEmpty)
            #expect(navigation.presentation == .camera(.showing))
        }
    }

    @Suite("最初の食事を写真で送るとき")
    struct MealPhotoRequested {
        @Test("カメラの知らせを隠して、食事を追加するメニューを開くよう頼むこと")
        func opensAddMealMenu() throws {
            let snapshot = try TimelineSnapshot.fixture()
            var navigation = TimelineNavigation()
            _ = navigation.receive(.cameraTapped(canAddPhoto: true), on: snapshot)
            _ = navigation.receive(.cameraNotPermitted, on: snapshot)

            let effects = navigation.receive(.mealPhotoRequested, on: snapshot)

            #expect(navigation.presentation == nil)
            #expect(effects == [.openAddMealMenu])
        }
    }

    @Suite("最初の食事を文章で書くとき")
    struct MealWritingRequested {
        @Test("カメラの知らせを隠して、書く欄へ移るよう頼むこと")
        func focusesComposer() throws {
            let snapshot = try TimelineSnapshot.fixture()
            var navigation = TimelineNavigation()
            _ = navigation.receive(.cameraTapped(canAddPhoto: true), on: snapshot)
            _ = navigation.receive(.cameraNotPermitted, on: snapshot)

            let effects = navigation.receive(.mealWritingRequested, on: snapshot)

            #expect(navigation.presentation == nil)
            #expect(effects == [.focusComposer])
        }
    }

    @Suite("食事の画面を開いているあいだに、ホーム画面の「撮る」から来たとき")
    struct CameraFromHome {
        var navigation: TimelineNavigation
        let snapshot: TimelineSnapshot

        init() throws {
            snapshot = try .fixture()
            navigation = TimelineNavigation()
            _ = navigation.receive(.mealRequested(UUID()), on: snapshot)
        }

        @Test("タイムラインまで戻って、カメラを用意すること")
        mutating func returnsToTimeline() {
            let effects = navigation.receive(.cameraTapped(canAddPhoto: true), on: snapshot)
            #expect(navigation.path.isEmpty)
            #expect(effects == [.prepareCamera])
        }

        @Test("入力欄の写真がもう増やせなければ、カメラを出さずに書く欄へ戻すこと")
        mutating func returnsToFullDraft() {
            let effects = navigation.receive(.cameraTapped(canAddPhoto: false), on: snapshot)
            #expect(navigation.path.isEmpty)
            #expect(navigation.presentation == nil)
            #expect(effects == [.focusComposer])
        }
    }

    @Suite("カメラを許可していない知らせを出しているとき")
    struct CameraPermissionNotice {
        var navigation: TimelineNavigation
        let snapshot: TimelineSnapshot
        let day: CalendarDay

        init() throws {
            day = CalendarDay(year: 2026, month: 10, day: 29)
            snapshot = try .fixture()
            navigation = TimelineNavigation()
            _ = navigation.receive(.cameraTapped(canAddPhoto: true), on: snapshot)
            _ = navigation.receive(.cameraNotPermitted, on: snapshot)
        }

        @Test("タイムラインを動かすと、知らせを消すこと")
        mutating func hidesOnScroll() {
            _ = navigation.receive(.timelineScrolled, on: snapshot)
            #expect(navigation.presentation == nil)
        }

        @Test("今日の残りを押すと、知らせを消して日のまとめを出すこと")
        mutating func replacedByDaySummary() {
            _ = navigation.receive(.daySummaryRequested(day), on: snapshot)
            #expect(navigation.presentation == .daySummary(day))
        }
    }

    @Suite("カメラを開いているとき")
    struct CameraShowing {
        var navigation: TimelineNavigation
        let snapshot: TimelineSnapshot

        init() throws {
            snapshot = try .fixture()
            navigation = TimelineNavigation()
            _ = navigation.receive(.cameraTapped(canAddPhoto: true), on: snapshot)
            _ = navigation.receive(.cameraReady, on: snapshot)
        }

        @Test("取り消すと、閉じて取り消したことを送ること")
        mutating func cancels() {
            let cancelled = navigation.receive(.cameraCancelled, on: snapshot)
            #expect(navigation.presentation == nil)
            #expect(cancelled == [.capture(.cameraCancelled)])
        }

        @Test("写真を使うと、閉じて書く欄に移ること")
        mutating func movesToComposerAfterUsing() {
            let used = navigation.receive(.photoUsed, on: snapshot)
            #expect(navigation.presentation == nil)
            #expect(used == [.focusComposer])
        }

        @Test("書く欄に移ると、閉じること")
        mutating func closesOnComposerFocus() {
            _ = navigation.receive(.composerFocused, on: snapshot)
            #expect(navigation.presentation == nil)
        }

        @Test("ほかの画面へ潜ると、閉じること")
        mutating func closesOnLeaving() {
            _ = navigation.receive(.timelineLeft, on: snapshot)
            #expect(navigation.presentation == nil)
        }

        @Test("食後のフィードバックの「自分で書く」を押すと、カメラを閉じて書くシートを出し、キャンセルでタイムラインに戻ること")
        mutating func replacedByMealFeedbackInterest() {
            _ = navigation.receive(.mealFeedbackInterestTapped, on: snapshot)
            #expect(navigation.presentation == .mealFeedbackInterest)

            _ = navigation.receive(.dismissed(.mealFeedbackInterest), on: snapshot)
            #expect(navigation.presentation == nil)
        }

        @Test("タイムラインを動かしても、開いたままにすること")
        mutating func staysOnScroll() {
            _ = navigation.receive(.timelineScrolled, on: snapshot)
            #expect(navigation.presentation == .camera(.showing))
        }
    }

    @Suite("課金画面を求めたとき")
    struct Paywall {
        @Suite("無料体験が終わっているとき")
        struct Expired {
            var navigation: TimelineNavigation
            let snapshot: TimelineSnapshot
            let request: PaywallRequest

            init() throws {
                snapshot = try .fixture(
                    subscriptionStatus: .regular(
                        freeTrial: .available(lastDay: CalendarDay(year: 2026, month: 11, day: 1)),
                        subscription: .none))
                request = try #require(snapshot.paywallRequest(from: .noticeCard))
                navigation = TimelineNavigation()
            }

            @Test("開いたところを添えた求めで、課金画面を出すこと")
            mutating func opens() {
                _ = navigation.receive(.paywallRequested(.noticeCard), on: snapshot)
                #expect(navigation.presentation == .paywall(request))
            }
        }

        @Suite("テストユーザーのとき")
        struct TestUser {
            var navigation: TimelineNavigation
            let snapshot: TimelineSnapshot

            init() throws {
                snapshot = try .fixture(subscriptionStatus: .testUser)
                navigation = TimelineNavigation()
            }

            @Test("課金画面を出さないこと")
            mutating func doesNotOpen() {
                _ = navigation.receive(.paywallRequested(.noticeCard), on: snapshot)
                #expect(navigation.presentation == nil)
            }
        }
    }
}
