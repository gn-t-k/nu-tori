import Foundation
import NuToriCore
import Testing

@Suite("端末の利用状況の出来事")
struct ClientUsageEventTests {
    @Suite("キーボードで体重を記録したとき")
    struct WeightRecordedFromKeyboard {
        let event: ClientUsageEvent

        init() {
            event = .weightRecorded(
                method: .keyboard,
                stepperPressCount: 2,
                duration: .seconds(9),
                showedTypoHint: true
            )
        }

        @Test("値ではなく手数だけを載せること")
        func omitsTheValue() {
            #expect(event.name == "weight_recorded")
            #expect(
                event.fields == [
                    "method": .token("keyboard"),
                    "stepper_press_count": .count(2),
                    "duration_seconds": .wholeSeconds(9),
                    "showed_typo_hint": .flag(true),
                ])
        }
    }

    @Suite("上のまとまりで直したとき")
    struct CorrectedFromDaySummary {
        let event: ClientUsageEvent

        init() {
            event = .weightCorrected(.daySummary)
        }

        @Test("場所を day_summary にすること")
        func namesThePlace() {
            #expect(event.fields == ["place": .token("day_summary")])
        }
    }

    @Suite("ほかの記録で直したとき")
    struct CorrectedFromOtherRecords {
        let event: ClientUsageEvent

        init() {
            event = .weightCorrected(.otherRecords)
        }

        @Test("場所を other_records にすること")
        func namesThePlace() {
            #expect(event.fields == ["place": .token("other_records")])
        }
    }

    @Suite("最近の記録で直したとき")
    struct CorrectedFromRecentRecords {
        let event: ClientUsageEvent

        init() {
            event = .weightCorrected(.recentRecords)
        }

        @Test("場所を recent_records にすること")
        func namesThePlace() {
            #expect(event.fields == ["place": .token("recent_records")])
        }
    }

    @Suite("選んだ写真で食事を記録したとき")
    struct MealRecordedFromPickedPhotos {
        let event: ClientUsageEvent

        init() {
            event = .mealRecorded(entry: .picked, photoCount: 7, mealCount: 3, captioned: false)
        }

        @Test("入口と写真の枚数と、まとめてできた食事の数を載せること")
        func carriesCounts() {
            #expect(event.name == "meal_recorded")
            #expect(
                event.fields == [
                    "entry": .token("picked"),
                    "photo_count": .count(7),
                    "meal_count": .count(3),
                    "has_caption": .flag(false),
                ])
        }
    }

    @Suite("いつもの料理から食事を記録したとき")
    struct UsualDishMealRecorded {
        let event: ClientUsageEvent

        init() {
            event = .usualDishMealRecorded(filtered: true, outsideInitiallyShownCount: 2)
        }

        @Test("名前で絞ったかと、初めに出す候補の外から選んだ数だけを載せること")
        func carriesFilterUsage() {
            #expect(event.name == "usual_dish_meal_recorded")
            #expect(
                event.fields == [
                    "filtered": .flag(true),
                    "outside_initially_shown_count": .count(2),
                ])
        }
    }

    @Suite("撮って食事を記録したとき")
    struct MealRecordedFromCamera {
        let event: ClientUsageEvent

        init() {
            event = .mealRecorded(entry: .captured, photoCount: 1, mealCount: 1, captioned: true)
        }

        @Test("入口を captured にし、添えたかの旗を載せること")
        func namesTheEntry() {
            #expect(event.fields["entry"] == .token("captured"))
            #expect(event.fields["has_caption"] == .flag(true))
        }
    }

    @Suite("カメラを開いてやめたとき")
    struct CameraCancelled {
        @Test("中身を持たない出来事にすること")
        func hasNoFields() {
            let event = ClientUsageEvent.cameraCancelled

            #expect(event.name == "camera_cancelled")
            #expect(event.fields.isEmpty)
            #expect(event.screenToken == nil)
        }
    }

    @Suite("規約への同意のシート")
    struct TermsAgreement {
        @Test("シートを出したことを、中身を持たない出来事にすること")
        func sheetShownHasNoFields() {
            let event = ClientUsageEvent.termsAgreementSheetShown

            #expect(event.name == "terms_agreement_sheet_shown")
            #expect(event.fields.isEmpty)
            #expect(event.screenToken == nil)
        }

        @Test("同意したことを、中身を持たない出来事にすること")
        func agreedHasNoFields() {
            let event = ClientUsageEvent.termsAgreed

            #expect(event.name == "terms_agreed")
            #expect(event.fields.isEmpty)
            #expect(event.screenToken == nil)
        }
    }

    @Suite("サインアウト")
    struct SignOut {
        @Test("サインアウトしたことを、中身を持たない出来事にすること")
        func signedOutHasNoFields() {
            let event = ClientUsageEvent.signedOut

            #expect(event.name == "signed_out")
            #expect(event.fields.isEmpty)
            #expect(event.screenToken == nil)
        }
    }

    @Suite("退会の案内のシート")
    struct AccountDeletionGuide {
        @Test("シートを出したことを、中身を持たない出来事にすること")
        func guideOpenedHasNoFields() {
            let event = ClientUsageEvent.accountDeletionGuideOpened

            #expect(event.name == "account_deletion_guide_opened")
            #expect(event.fields.isEmpty)
            #expect(event.screenToken == nil)
        }

        @Test("解約の画面を開いたことを、中身を持たない出来事にすること")
        func manageSubscriptionsOpenedHasNoFields() {
            let event = ClientUsageEvent.manageSubscriptionsOpened

            #expect(event.name == "manage_subscriptions_opened")
            #expect(event.fields.isEmpty)
            #expect(event.screenToken == nil)
        }
    }

    @Suite("答えていない知らせの1行を押したとき")
    struct UnansweredNoticeLineTapped {
        @Test("中身を持たない出来事にすること")
        func hasNoFields() {
            let event = ClientUsageEvent.unansweredNoticeLineTapped

            #expect(event.name == "unanswered_notice_line_tapped")
            #expect(event.fields.isEmpty)
            #expect(event.screenToken == nil)
        }
    }

    @Suite("カメラの許可の知らせを出したとき")
    struct CameraPermissionNoticeShown {
        @Test("中身を持たない出来事にすること")
        func hasNoFields() {
            let event = ClientUsageEvent.cameraPermissionNoticeShown

            #expect(event.name == "camera_permission_notice_shown")
            #expect(event.fields.isEmpty)
            #expect(event.screenToken == nil)
        }
    }

    @Suite("記録忘れの通知を押して開き、体重の知らせがあったとき")
    struct MissedWeightReminderOpenedWithNotice {
        let event: ClientUsageEvent

        init() {
            event = .missedWeightReminderOpened(hadNotice: true)
        }

        @Test("知らせがあったかの旗だけを載せること")
        func carriesTheFlag() {
            #expect(event.name == "missed_weight_reminder_opened")
            #expect(event.fields == ["had_notice": .flag(true)])
            #expect(event.screenToken == nil)
        }
    }

    @Suite("通知の許可を求め、許可しなかったとき")
    struct NotificationPermissionDenied {
        let event: ClientUsageEvent

        init() {
            event = .notificationPermissionRequested(granted: false)
        }

        @Test("許可したかの旗だけを載せること")
        func carriesTheFlag() {
            #expect(event.name == "notification_permission_requested")
            #expect(event.fields == ["granted": .flag(false)])
            #expect(event.screenToken == nil)
        }
    }

    @Suite("アカウントの通知の行から設定を開いたとき")
    struct NotificationSettingsOpened {
        @Test("中身を持たない出来事にすること")
        func hasNoFields() {
            let event = ClientUsageEvent.notificationSettingsOpened

            #expect(event.name == "notification_settings_opened")
            #expect(event.fields.isEmpty)
            #expect(event.screenToken == nil)
        }
    }

    @Suite("プリセットの文面を書き換えて文章を送ったとき")
    struct TextSentFromEditedPreset {
        let event: ClientUsageEvent

        init() {
            event = .textSent(preset: .mealFeedbackSoFar, editedPreset: true, length: 28)
        }

        @Test("本文を載せず、プリセットの種類と書き換えたかと字数だけを載せること")
        func omitsTheBody() {
            #expect(event.name == "text_sent")
            #expect(
                event.fields == [
                    "preset": .token("meal_feedback_so_far"),
                    "edited_preset": .flag(true),
                    "length": .count(28),
                ])
            #expect(event.screenToken == nil)
        }
    }

    @Suite("プリセットを使わずに文章を送ったとき")
    struct TextSentWithoutPreset {
        let event: ClientUsageEvent

        init() {
            event = .textSent(preset: nil, editedPreset: false, length: 6)
        }

        @Test("プリセットの種類を載せないこと")
        func omitsThePreset() {
            #expect(
                event.fields == [
                    "edited_preset": .flag(false),
                    "length": .count(6),
                ])
        }
    }

    @Suite("プリセットを押したとき")
    struct PresetTapped {
        let event: ClientUsageEvent

        init() {
            event = .presetTapped(.nextMealAdvice)
        }

        @Test("プリセットの種類だけを載せること")
        func carriesThePreset() {
            #expect(event.name == "preset_tapped")
            #expect(event.fields == ["preset": .token("next_meal_advice")])
            #expect(event.screenToken == nil)
        }
    }

    @Suite("食事の画面で時刻を直したとき")
    struct MealTimeCorrected {
        @Test("回数だけを数え、時刻を載せないこと")
        func hasNoFields() {
            let event = ClientUsageEvent.mealTimeCorrected

            #expect(event.name == "meal_time_corrected")
            #expect(event.fields.isEmpty)
            #expect(event.screenToken == nil)
        }
    }

    @Suite("料理の画面で料理の名前・量か材料の量を直したとき")
    struct DishCorrected {
        @Test("回数だけを数え、名前と量を載せないこと")
        func hasNoFields() {
            let event = ClientUsageEvent.dishCorrected

            #expect(event.name == "dish_corrected")
            #expect(event.fields.isEmpty)
            #expect(event.screenToken == nil)
        }
    }

    @Suite("食事の画面で料理を足したとき")
    struct DishAdded {
        @Test("回数だけを数え、名前を載せないこと")
        func hasNoFields() {
            let event = ClientUsageEvent.dishAdded

            #expect(event.name == "dish_added")
            #expect(event.fields.isEmpty)
            #expect(event.screenToken == nil)
        }
    }

    @Suite("料理を消したとき")
    struct DishDeleted {
        @Test("回数だけを数え、名前を載せないこと")
        func hasNoFields() {
            let event = ClientUsageEvent.dishDeleted

            #expect(event.name == "dish_deleted")
            #expect(event.fields.isEmpty)
            #expect(event.screenToken == nil)
        }
    }

    @Suite("推定できた食事を、送ってから 30 分 30 秒後に消したとき")
    struct EstimatedMealDeleted {
        let event: ClientUsageEvent

        init() throws {
            let card = try MealCard.fixture(
                eatenAt: "2026-09-24T12:10:00+09:00", sentAt: "2026-09-24T12:11:00+09:00",
                status: .estimated, nutrients: [.energyKcal: 510])
            event = .mealDeleted(
                card, at: try Date("2026-09-24T12:41:30+09:00", strategy: .iso8601))
        }

        @Test("推定の状態と、送ってから消すまでの秒を載せること")
        func carriesStateAndAge() {
            #expect(event.name == "meal_deleted")
            #expect(
                event.fields == [
                    "estimation_state": .token("estimated"),
                    "seconds_since_recorded": .wholeSeconds(1830),
                ])
            #expect(event.screenToken == nil)
        }
    }

    @Suite("送った端末で、推定の状態がまだ届いていない食事を消したとき")
    struct MealDeletedBeforeStatusArrives {
        let event: ClientUsageEvent

        init() throws {
            let card = try MealCard.fixture(status: nil, recordedOnThisDevice: true)
            event = .mealDeleted(card, at: card.meal.sentAt)
        }

        @Test("カードの状態でなく、推定の状態の写真を待っているを載せること")
        func namesTheStatus() {
            #expect(event.fields["estimation_state"] == .token("awaiting_photos"))
        }
    }

    @Suite("ほかの端末で、写真を待っている食事を消したとき")
    struct MealDeletedAwaitingPhotos {
        let event: ClientUsageEvent

        init() throws {
            let card = try MealCard.fixture(status: .awaitingPhotos, recordedOnThisDevice: false)
            event = .mealDeleted(card, at: card.meal.sentAt)
        }

        @Test("写真を待っているを載せること")
        func namesTheStatus() {
            #expect(event.fields["estimation_state"] == .token("awaiting_photos"))
        }
    }

    @Suite("推定中の食事を消したとき")
    struct MealDeletedWhileEstimating {
        let event: ClientUsageEvent

        init() throws {
            let card = try MealCard.fixture(status: .estimating)
            event = .mealDeleted(card, at: card.meal.sentAt)
        }

        @Test("推定中を載せること")
        func namesTheStatus() {
            #expect(event.fields["estimation_state"] == .token("estimating"))
        }
    }

    @Suite("料理なしの食事を消したとき")
    struct MealDeletedWithoutDishes {
        let event: ClientUsageEvent

        init() throws {
            let card = try MealCard.fixture(status: .noDishes)
            event = .mealDeleted(card, at: card.meal.sentAt)
        }

        @Test("料理なしを載せること")
        func namesTheStatus() {
            #expect(event.fields["estimation_state"] == .token("no_dishes"))
        }
    }

    @Suite("翌日に推定する食事を消したとき")
    struct MealDeletedDeferred {
        let event: ClientUsageEvent

        init() throws {
            let card = try MealCard.fixture(status: .deferredToNextDay)
            event = .mealDeleted(card, at: card.meal.sentAt)
        }

        @Test("翌日に推定を載せること")
        func namesTheStatus() {
            #expect(event.fields["estimation_state"] == .token("deferred_to_next_day"))
        }
    }

    @Suite("推定できなかった食事を消したとき")
    struct MealDeletedFailed {
        let event: ClientUsageEvent

        init() throws {
            let card = try MealCard.fixture(status: .failed)
            event = .mealDeleted(card, at: card.meal.sentAt)
        }

        @Test("推定できなかったを載せること")
        func namesTheStatus() {
            #expect(event.fields["estimation_state"] == .token("failed"))
        }
    }

    @Suite("端末の時計が送った時刻より前のとき")
    struct MealDeletedBeforeSentAt {
        @Test("消すまでの秒を 0 にすること")
        func clampsToZero() throws {
            let card = try MealCard.fixture(status: .estimating)

            let event = ClientUsageEvent.mealDeleted(
                card, at: card.meal.sentAt.addingTimeInterval(-90))

            #expect(event.fields["seconds_since_recorded"] == .wholeSeconds(0))
        }
    }

    @Suite("食事の画面と栄養の出典を開いたとき")
    struct MealScreens {
        @Test("画面の名前を送ること")
        func namesTheScreen() {
            #expect(ClientUsageEvent.screen(.meal).screenToken == "meal")
            #expect(ClientUsageEvent.screen(.nutrientCitation).screenToken == "nutrient_citation")
        }
    }
}
