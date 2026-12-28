public import Foundation

public struct TimelineNavigation: Equatable, Sendable {
    public private(set) var path: [Route] = []
    public private(set) var presentation: Presentation?
    public private(set) var isWeightEntryOnScreen = false

    public init() {}

    public mutating func receive(_ event: Event, on snapshot: TimelineSnapshot) -> [Effect] {
        switch event {
        case .daySummaryRequested(let day):
            presentation = .daySummary(day)
        case .todayIntakeTapped:
            guard opensDayListFromTodayIntake(on: snapshot) else {
                presentation = .daySummary(snapshot.today)
                return []
            }
            presentation = .dayList
            return [.dismissKeyboard]
        case .accountTapped:
            presentation = .account
        case .personalNotesTapped:
            presentation = .personalNotes
        case .mealFeedbackInterestTapped:
            presentation = .mealFeedbackInterest
        case .paywallRequested(let entry):
            hideCameraNotice()
            if let request = snapshot.paywallRequest(from: entry) {
                presentation = .paywall(request)
            }
        case .goalSetupRequested(let entry):
            presentation = nil
            path = []
            return [.openGoalSetup(entry)]
        case .goalScreenRequested(let entry):
            hideCameraNotice()
            guard snapshot.goalOverview != nil else { return [] }
            return push(.goalScreen(entry))
        case .weeklyReviewRequested(let day, let entry):
            return push(.weeklyReview(monday: day.startOfWeek, entry: entry))
        case .weightScreenRequested(let day):
            return push(.weightScreen(day))
        case .mealRequested(let mealId):
            return push(.meal(mealId))
        case .returnedToTimeline:
            path = []
        case .pathChanged(let changed):
            path = changed
        case .daySummaryClosed:
            if case .daySummary = presentation {
                presentation = nil
            }
        case .dismissed(let dismissed):
            guard presentation == dismissed else { return [] }
            presentation = nil
            return dismissed.returnsToTimeline ? [.capture(.screen(.timeline))] : []
        case .weightEntryTapped:
            hideCameraNotice()
            guard !presentation.isWeightEntry else { return [] }
            presentation = .weightEntry(.preparing)
            return [.prepareWeightEntry]
        case .weightEntryPrepared:
            guard presentation == .weightEntry(.preparing) else { return [] }
            presentation = .weightEntry(.showing)
            isWeightEntryOnScreen = true
        case .weightRecordedInEntry:
            guard presentation == .weightEntry(.showing) else { return [] }
            recordedInWeightEntry = true
            presentation = nil
            return [.capture(.screen(.timeline))]
        case .weightEntryDisappeared:
            isWeightEntryOnScreen = presentation == .weightEntry(.showing)
            guard recordedInWeightEntry else { return [] }
            recordedInWeightEntry = false
            return [.requestNotificationPermission]
        case .cameraTapped(let canAddPhoto):
            path = []
            guard canAddPhoto else {
                presentation = nil
                return [.focusComposer]
            }
            guard !presentation.isCamera else { return [] }
            presentation = .camera(.preparing)
            return [.prepareCamera]
        case .mealPhotoRequested:
            path = []
            presentation = nil
            return [.openAddMealMenu]
        case .mealWritingRequested:
            path = []
            presentation = nil
            return [.focusComposer]
        case .cameraReady:
            guard presentation == .camera(.preparing) else { return [] }
            presentation = .camera(.showing)
            return [.dismissKeyboard]
        case .cameraNotPermitted:
            guard presentation == .camera(.preparing) else { return [] }
            presentation = .cameraPermissionNotice
            return [.capture(.cameraPermissionNoticeShown)]
        case .cameraUnavailable:
            guard presentation == .camera(.preparing) else { return [] }
            presentation = nil
        case .photoUsed:
            guard presentation == .camera(.showing) else { return [] }
            presentation = nil
            return [.focusComposer]
        case .cameraCancelled:
            guard presentation == .camera(.showing) else { return [] }
            presentation = nil
            return [.capture(.cameraCancelled)]
        case .photoPickerTapped:
            presentation = .photoPicker
        case .pickedPhotosLanded:
            guard path.isEmpty, presentation == nil else { return [] }
            return [.focusComposer]
        case .usualDishesTapped:
            hideCameraNotice()
            guard snapshot.offersUsualDishes else { return [] }
            presentation = .usualDishes
        case .usualDishMealRecorded:
            guard presentation == .usualDishes else { return [] }
            presentation = nil
            return [.capture(.screen(.timeline))]
        case .composerTapped, .timelineLeft:
            hideCameraNotice()
            closeCamera()
            closeDayList()
        case .composerFocused:
            closeCamera()
            closeDayList()
        case .timelineScrolled:
            hideCameraNotice()
        }
        return []
    }

    public func opensDayListFromTodayIntake(on snapshot: TimelineSnapshot) -> Bool {
        presentation != .dayList && !snapshot.pastDays.isEmpty
    }

    public enum Route: Hashable, Sendable {
        case weightScreen(CalendarDay)
        case weightHistory
        case meal(UUID)
        case dish(mealId: UUID, dishId: UUID)
        case goalScreen(ClientUsageEvent.GoalScreenEntry)
        case weeklyReview(monday: CalendarDay, entry: ClientUsageEvent.WeeklyReviewEntry)
        case dailyGuideCitation
    }

    public enum Presentation: Equatable, Sendable {
        case daySummary(CalendarDay)
        case dayList
        case account
        case personalNotes
        case mealFeedbackInterest
        case paywall(PaywallRequest)
        case weightEntry(Phase)
        case camera(Phase)
        case photoPicker
        case cameraPermissionNotice
        case usualDishes

        fileprivate var returnsToTimeline: Bool {
            switch self {
            case .weightEntry(.showing), .usualDishes: true
            case .daySummary, .dayList, .account, .personalNotes, .mealFeedbackInterest,
                .paywall, .weightEntry(.preparing), .camera, .photoPicker,
                .cameraPermissionNotice:
                false
            }
        }
    }

    public enum Phase: Equatable, Sendable {
        case preparing
        case showing
    }

    public enum Event: Equatable, Sendable {
        case daySummaryRequested(CalendarDay)
        case todayIntakeTapped
        case accountTapped
        case personalNotesTapped
        case mealFeedbackInterestTapped
        case paywallRequested(ClientUsageEvent.PaywallEntry)
        case goalSetupRequested(GoalSetupObservation.Entry)
        case goalScreenRequested(ClientUsageEvent.GoalScreenEntry)
        case weeklyReviewRequested(weekOf: CalendarDay, ClientUsageEvent.WeeklyReviewEntry)
        case weightScreenRequested(CalendarDay)
        case mealRequested(UUID)
        case returnedToTimeline
        case pathChanged([Route])
        case daySummaryClosed
        case dismissed(Presentation)
        case weightEntryTapped
        case weightEntryPrepared
        case weightRecordedInEntry
        case weightEntryDisappeared
        case cameraTapped(canAddPhoto: Bool)
        case mealPhotoRequested
        case mealWritingRequested
        case cameraReady
        case cameraNotPermitted
        case cameraUnavailable
        case photoUsed
        case cameraCancelled
        case photoPickerTapped
        case pickedPhotosLanded
        case usualDishesTapped
        case usualDishMealRecorded
        case composerTapped
        case composerFocused
        case timelineScrolled
        case timelineLeft
    }

    public enum Effect: Equatable, Sendable {
        case prepareWeightEntry
        case prepareCamera
        case dismissKeyboard
        case focusComposer
        case openAddMealMenu
        case openGoalSetup(GoalSetupObservation.Entry)
        case requestNotificationPermission
        case capture(ClientUsageEvent)
    }

    private var recordedInWeightEntry = false

    // キーボードを出したまま画面を積むと、戻ったときに、入力欄と会話の下のほうがキーボードの裏に隠れる
    private mutating func push(_ route: Route) -> [Effect] {
        presentation = nil
        path.append(route)
        return [.dismissKeyboard]
    }

    private mutating func closeCamera() {
        if presentation.isCamera {
            presentation = nil
        }
    }

    private mutating func closeDayList() {
        if presentation == .dayList {
            presentation = nil
        }
    }

    private mutating func hideCameraNotice() {
        if presentation == .cameraPermissionNotice {
            presentation = nil
        }
    }
}

extension TimelineNavigation.Presentation? {
    fileprivate var isWeightEntry: Bool {
        if case .weightEntry = self { true } else { false }
    }

    fileprivate var isCamera: Bool {
        if case .camera = self { true } else { false }
    }
}
