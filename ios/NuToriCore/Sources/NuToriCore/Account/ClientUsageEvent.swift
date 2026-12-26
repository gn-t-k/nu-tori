public import Foundation

public enum ClientUsageEvent: Sendable, Equatable {
    case weightRecorded(
        method: WeightInputMethod,
        stepperPressCount: Int,
        duration: Duration,
        showedTypoHint: Bool
    )
    case weightCorrected(WeightCorrectionPlace)
    case weightInputCancelled
    case usageDataTurnedOff
    case initialPullDuration(Duration)
    case screen(Screen)
    case mealRecorded(
        entry: MealDraft.Entry, photoCount: Int, mealCount: Int, captioned: Bool)
    case usualDishMealRecorded(filtered: Bool, outsideInitiallyShownCount: Int)
    case cameraCancelled
    case cameraPermissionNoticeShown
    case mealDeleted(status: MealEstimationStatus, sinceRecorded: Duration)
    case mealTimeCorrected
    case dishCorrected
    case dishAdded
    case dishDeleted
    case unansweredNoticeLineTapped
    case missedWeightReminderOpened(hadNotice: Bool)
    case notificationPermissionRequested(granted: Bool)
    case notificationSettingsOpened
    case textSent(preset: TextPreset?, editedPreset: Bool, length: Int)
    case presetTapped(TextPreset)
    case resentAsConversation(deletedMealCount: Int)
    case replyRegenerateTapped(ReplyRegenerateReason)
    case replyFirstTextShown(sinceSent: Duration, watched: Bool)
    case replyMealOpened
    case goalSetup(GoalSetupObservation)
    case weeklyReviewOpened(entry: WeeklyReviewEntry, weeksAgo: Int)
    case goalScreenOpened(entry: GoalScreenEntry, status: GoalScreenStatus)
    case termsAgreementSheetShown
    case termsAgreed
    case signedOut
    case accountDeletionGuideOpened
    case manageSubscriptionsOpened
    case paywallOpened(entry: PaywallEntry, standing: SubscriptionStanding)
    case paywallClosed(PaywallResult)

    public static func mealDeleted(_ card: MealCard, at now: Date) -> ClientUsageEvent {
        .mealDeleted(
            status: card.status ?? .awaitingPhotos,
            sinceRecorded: .seconds(max(now.timeIntervalSince(card.meal.sentAt), 0)))
    }

    public enum ReplyRegenerateReason: Sendable, Equatable {
        case failed(SentTextStatus.FailureReason)
        case halted
    }

    public enum PaywallEntry: Sendable, Equatable, Hashable {
        case accountRow
        case noticeCard
        case composerChip
        case awaitingMeal
    }

    public enum PaywallResult: Sendable, Equatable {
        case purchased
        case cancelled
        case pending
    }

    public enum WeeklyReviewEntry: Sendable, Equatable, Hashable {
        case weeklyReviewCard
        case goalScreen
        case daySummary
    }

    public enum GoalScreenEntry: Sendable, Equatable, Hashable {
        case goalLink
        case dailyGuideChangeNotice
        case daySummary
        case weightScreen
    }

    public enum GoalScreenStatus: Sendable, Equatable {
        case inProgress
        case achievedBeforeDeadline
        case deadlineReached
        case maintainingAfterDeadline

        public init?(_ status: GoalStatus) {
            switch status {
            case .noGoal: return nil
            case .inProgress: self = .inProgress
            case .achievedBeforeDeadline: self = .achievedBeforeDeadline
            case .deadlineReached: self = .deadlineReached
            case .maintainingAfterDeadline: self = .maintainingAfterDeadline
            }
        }
    }

    public enum WeightInputMethod: Sendable, Equatable {
        case stepper
        case keyboard
        case notice
    }

    public enum WeightCorrectionPlace: Sendable, Equatable {
        case daySummary
        case otherRecords
        case recentRecords
    }

    public enum Screen: Sendable, Equatable {
        case timeline
        case weight
        case weightEntry
        case meal
        case nutrientCitation
    }

    public enum Field: Sendable, Equatable {
        case count(Int)
        case wholeSeconds(Int)
        case flag(Bool)
        case token(String)
    }

    public var name: String {
        switch self {
        case .weightRecorded: "weight_recorded"
        case .weightCorrected: "weight_corrected"
        case .weightInputCancelled: "weight_input_cancelled"
        case .usageDataTurnedOff: "usage_data_turned_off"
        case .initialPullDuration: "initial_pull_duration"
        case .screen: "screen"
        case .mealRecorded: "meal_recorded"
        case .usualDishMealRecorded: "usual_dish_meal_recorded"
        case .cameraCancelled: "camera_cancelled"
        case .cameraPermissionNoticeShown: "camera_permission_notice_shown"
        case .mealDeleted: "meal_deleted"
        case .mealTimeCorrected: "meal_time_corrected"
        case .dishCorrected: "dish_corrected"
        case .dishAdded: "dish_added"
        case .dishDeleted: "dish_deleted"
        case .unansweredNoticeLineTapped: "unanswered_notice_line_tapped"
        case .missedWeightReminderOpened: "missed_weight_reminder_opened"
        case .notificationPermissionRequested: "notification_permission_requested"
        case .notificationSettingsOpened: "notification_settings_opened"
        case .textSent: "text_sent"
        case .presetTapped: "preset_tapped"
        case .resentAsConversation: "resent_as_conversation"
        case .replyRegenerateTapped: "reply_regenerate_tapped"
        case .replyFirstTextShown: "reply_first_text_shown"
        case .replyMealOpened: "reply_meal_opened"
        case .goalSetup(.opened): "goal_setup_opened"
        case .goalSetup(.closed): "goal_setup_closed"
        case .goalSetup(.decided): "goal_decided"
        case .goalSetup(.plansUnavailable): "goal_plans_unavailable"
        case .weeklyReviewOpened: "weekly_review_opened"
        case .goalScreenOpened: "goal_screen_opened"
        case .termsAgreementSheetShown: "terms_agreement_sheet_shown"
        case .termsAgreed: "terms_agreed"
        case .signedOut: "signed_out"
        case .accountDeletionGuideOpened: "account_deletion_guide_opened"
        case .manageSubscriptionsOpened: "manage_subscriptions_opened"
        case .paywallOpened: "paywall_opened"
        case .paywallClosed: "paywall_closed"
        }
    }

    public var screenToken: String? {
        switch self {
        case .weightRecorded, .weightCorrected, .weightInputCancelled, .usageDataTurnedOff,
            .initialPullDuration, .mealRecorded, .usualDishMealRecorded, .cameraCancelled,
            .cameraPermissionNoticeShown,
            .mealDeleted, .mealTimeCorrected, .dishCorrected, .dishAdded, .dishDeleted,
            .unansweredNoticeLineTapped,
            .missedWeightReminderOpened,
            .notificationPermissionRequested, .notificationSettingsOpened, .textSent,
            .presetTapped, .resentAsConversation, .replyRegenerateTapped, .replyFirstTextShown,
            .replyMealOpened, .goalSetup, .weeklyReviewOpened, .goalScreenOpened,
            .termsAgreementSheetShown, .termsAgreed, .signedOut, .accountDeletionGuideOpened,
            .manageSubscriptionsOpened, .paywallOpened, .paywallClosed:
            nil
        case .screen(.timeline):
            "timeline"
        case .screen(.weight):
            "weight"
        case .screen(.weightEntry):
            "weight_entry"
        case .screen(.meal):
            "meal"
        case .screen(.nutrientCitation):
            "nutrient_citation"
        }
    }

    public var fields: [String: Field] {
        switch self {
        case .weightRecorded(let method, let stepperPressCount, let duration, let showedTypoHint):
            [
                "method": .token(method.token),
                "stepper_press_count": .count(stepperPressCount),
                "duration_seconds": .wholeSeconds(Self.wholeSeconds(duration)),
                "showed_typo_hint": .flag(showedTypoHint),
            ]
        case .weightCorrected(let place):
            ["place": .token(place.token)]
        case .weightInputCancelled, .usageDataTurnedOff, .screen, .cameraCancelled,
            .cameraPermissionNoticeShown, .mealTimeCorrected, .dishCorrected, .dishAdded,
            .dishDeleted,
            .unansweredNoticeLineTapped,
            .notificationSettingsOpened, .replyMealOpened, .termsAgreementSheetShown, .termsAgreed,
            .signedOut, .accountDeletionGuideOpened, .manageSubscriptionsOpened:
            [:]
        case .resentAsConversation(let deletedMealCount):
            ["deleted_meal_count": .count(deletedMealCount)]
        case .replyRegenerateTapped(let reason):
            ["reason": .token(reason.token)]
        case .replyFirstTextShown(let sinceSent, let watched):
            [
                "seconds_since_sent": .wholeSeconds(Self.wholeSeconds(sinceSent)),
                "watched": .flag(watched),
            ]
        case .missedWeightReminderOpened(let hadNotice):
            ["had_notice": .flag(hadNotice)]
        case .notificationPermissionRequested(let granted):
            ["granted": .flag(granted)]
        case .textSent(.none, let editedPreset, let length):
            ["edited_preset": .flag(editedPreset), "length": .count(length)]
        case .textSent(.some(let preset), let editedPreset, let length):
            [
                "preset": .token(preset.token),
                "edited_preset": .flag(editedPreset),
                "length": .count(length),
            ]
        case .presetTapped(let preset):
            ["preset": .token(preset.token)]
        case .initialPullDuration(let duration):
            ["duration_seconds": .wholeSeconds(Self.wholeSeconds(duration))]
        case .mealRecorded(let entry, let photoCount, let mealCount, let captioned):
            [
                "entry": .token(entry.token),
                "photo_count": .count(photoCount),
                "meal_count": .count(mealCount),
                "has_caption": .flag(captioned),
            ]
        case .usualDishMealRecorded(let filtered, let outsideInitiallyShownCount):
            [
                "filtered": .flag(filtered),
                "outside_initially_shown_count": .count(outsideInitiallyShownCount),
            ]
        case .mealDeleted(let status, let sinceRecorded):
            [
                "estimation_state": .token(status.token),
                "seconds_since_recorded": .wholeSeconds(Self.wholeSeconds(sinceRecorded)),
            ]
        case .goalSetup(.opened(let entry, let isRestart, let resumed)):
            [
                "entry": .token(entry.token), "is_restart": .flag(isRestart),
                "resumed": .flag(resumed),
            ]
        case .goalSetup(.closed(let page)):
            ["page": .token(page.token)]
        case .goalSetup(.decided(let choice, let recalculated)):
            ["choice": .token(choice.token), "recalculated": .flag(recalculated)]
        case .goalSetup(.plansUnavailable(let canBackCalculate)):
            canBackCalculate.map { ["can_back_calculate": .flag($0)] } ?? [:]
        case .weeklyReviewOpened(let entry, let weeksAgo):
            ["entry": .token(entry.token), "weeks_ago": .count(weeksAgo)]
        case .goalScreenOpened(let entry, let status):
            ["entry": .token(entry.token), "goal_status": .token(status.token)]
        case .paywallOpened(let entry, let standing):
            ["entry": .token(entry.token), "standing": .token(standing.token)]
        case .paywallClosed(let result):
            ["result": .token(result.token)]
        }
    }

    private static func wholeSeconds(_ duration: Duration) -> Int {
        let seconds = duration.components.seconds
        return seconds > 0 ? Int(seconds) : 0
    }
}

extension ClientUsageEvent.WeightInputMethod {
    fileprivate var token: String {
        switch self {
        case .stepper: "stepper"
        case .keyboard: "keyboard"
        case .notice: "notice"
        }
    }
}

extension ClientUsageEvent.WeightCorrectionPlace {
    fileprivate var token: String {
        switch self {
        case .daySummary: "day_summary"
        case .otherRecords: "other_records"
        case .recentRecords: "recent_records"
        }
    }
}

extension ClientUsageEvent.ReplyRegenerateReason {
    fileprivate var token: String {
        switch self {
        case .failed(.retriesExhausted): "retries_exhausted"
        case .failed(.badRequest): "bad_request"
        case .halted: "halted"
        }
    }
}

extension TextPreset {
    fileprivate var token: String {
        switch self {
        case .mealFeedbackSoFar: "meal_feedback_so_far"
        case .nextMealAdvice: "next_meal_advice"
        }
    }
}

extension MealDraft.Entry {
    fileprivate var token: String {
        switch self {
        case .captured: "captured"
        case .picked: "picked"
        }
    }
}

extension MealEstimationStatus {
    fileprivate var token: String {
        switch self {
        case .awaitingPhotos: "awaiting_photos"
        case .estimating: "estimating"
        case .estimated: "estimated"
        case .noDishes: "no_dishes"
        case .deferredToNextDay: "deferred_to_next_day"
        case .awaitingSubscription: "awaiting_subscription"
        case .failed: "failed"
        }
    }
}

extension ClientUsageEvent.WeeklyReviewEntry {
    fileprivate var token: String {
        switch self {
        case .weeklyReviewCard: "weekly_review_card"
        case .goalScreen: "goal_screen"
        case .daySummary: "day_summary"
        }
    }
}

extension GoalSetupObservation.Entry {
    fileprivate var token: String {
        switch self {
        case .noticeCard: "notice_card"
        case .unansweredNoticeLine: "unanswered_notice_line"
        case .daySummary: "day_summary"
        case .weightScreen: "weight_screen"
        case .chooseNextGoal: "choose_next_goal"
        case .setNextGoal: "set_next_goal"
        case .switchGoal: "switch_goal"
        }
    }
}

extension ClientUsageEvent.GoalScreenEntry {
    fileprivate var token: String {
        switch self {
        case .goalLink: "goal_link"
        case .dailyGuideChangeNotice: "daily_guide_change_notice"
        case .daySummary: "day_summary"
        case .weightScreen: "weight_screen"
        }
    }
}

extension ClientUsageEvent.GoalScreenStatus {
    fileprivate var token: String {
        switch self {
        case .inProgress: "in_progress"
        case .achievedBeforeDeadline: "achieved_before_deadline"
        case .deadlineReached: "deadline_reached"
        case .maintainingAfterDeadline: "maintaining_after_deadline"
        }
    }
}

extension GoalSetupObservation.Page {
    fileprivate var token: String {
        switch self {
        case .direction: "direction"
        case .deadline: "deadline"
        case .missingValues: "missing_values"
        case .proposals: "proposals"
        case .customTargetWeight: "custom_target_weight"
        case .maintenance: "maintenance"
        case .loseUnavailable: "lose_unavailable"
        case .stopped: "stopped"
        case .awaitingPreview: "awaiting_preview"
        }
    }
}

extension GoalSetupObservation.Choice {
    fileprivate var token: String {
        switch self {
        case .gentle: "gentle"
        case .standard: "standard"
        case .hard: "hard"
        case .custom: "custom"
        case .maintain: "maintain"
        }
    }
}

extension ClientUsageEvent.PaywallEntry {
    fileprivate var token: String {
        switch self {
        case .accountRow: "account_row"
        case .noticeCard: "notice_card"
        case .composerChip: "composer_chip"
        case .awaitingMeal: "awaiting_meal"
        }
    }
}

extension ClientUsageEvent.PaywallResult {
    fileprivate var token: String {
        switch self {
        case .purchased: "purchased"
        case .cancelled: "cancelled"
        case .pending: "pending"
        }
    }
}

extension SubscriptionStanding {
    fileprivate var token: String {
        switch self {
        case .testUser: "test_user"
        case .freeTrial: "free_trial"
        case .subscribed: "subscribed"
        case .expired: "expired"
        }
    }
}
