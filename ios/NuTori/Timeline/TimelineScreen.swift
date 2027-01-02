import AVKit
import Foundation
import NuToriCore
import PhotosUI
import SwiftUI
import UIKit

struct TimelineScreen: View {
    let snapshot: TimelineSnapshot
    let now: () -> Date
    let timeZone: () -> TimeZone
    let capture: (ClientUsageEvent) async -> Void
    let reminderLanding: ReminderLanding?
    let noteReminderLanded: () -> Void
    let quickStart: QuickStart?
    let noteQuickStarted: () -> Void
    let requestNotificationPermission: () async -> Void
    let prepareWeightEntry: () async -> Void
    let performEdit: (UserEdit) async -> UserEdit.Outcome
    let accountActions: AccountActions
    let paywallActions: PaywallActions
    let mealActions: MealActions
    let composerDraft: ComposerDraftKeeper
    let goalSetupFlow: GoalSetupNoticeCard.Flow
    let goalScreenGoalSetupFlow: GoalSetupNoticeCard.Flow
    let openGoalSetupFlow: (GoalSetupObservation.Entry, GoalSetupSession.Place) async -> Void

    var body: some View {
        let loaded = snapshot.timeline
        NavigationStack(path: path) {
            ZStack(alignment: .top) {
                content(loaded: loaded)
                    .frame(
                        maxWidth: .infinity, minHeight: Self.heightKeptBySafeAreaInset,
                        maxHeight: .infinity)
                if let loaded {
                    unansweredNoticeLines(in: loaded)
                }
            }
            .accessibilityHidden(isShowingDayList || (isCameraShowing && isCameraExpanded))
            .overlay {
                ZStack(alignment: .bottom) {
                    dayList
                }
            }
            // 行き先の中身を body に書き並べると、式の型を決めきれずにビルドが止まるので、関数に分ける
            .navigationDestination(for: TimelineNavigation.Route.self) { route in
                destination(route)
            }
            .background(Color(.systemGroupedBackground))
            .safeAreaInset(edge: .bottom, spacing: 0) {
                composerAndCamera
            }
            // 広げた分は safeAreaInset の場所の外に出る。safeAreaInset の中に置くと、そこを押してもタイムラインが受け取る
            .overlay(alignment: .bottom) {
                if isCameraShowing {
                    cameraPanel
                        .transition(reduceMotion ? .opacity : .move(edge: .bottom))
                }
            }
            .background { cameraAreaReader }
            .onAppear {
                Task { await capture(.screen(.timeline)) }
            }
            .onDisappear {
                send(.timelineLeft)
                // 画面ごと替わると、下の onChange は呼ばれない
                closeCamera()
            }
            .navigationTitle(TimelineDayText.label(for: shownDay))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                if let goalLink = snapshot.goalLink {
                    ToolbarItem(placement: .topBarLeading) {
                        GoalLinkCapsuleButton(capsule: goalLink) {
                            send(.goalScreenRequested(.goalLink))
                        }
                    }
                }
                ToolbarItem(placement: .principal) {
                    ZStack {
                        ShownDayLabel(day: shownDay)
                            .hidden()
                        if shownDay < snapshot.today {
                            ShownDayLabel(day: shownDay)
                                .accessibilityShowsLargeContentViewer()
                                .accessibilityIdentifier("shown-day")
                                .transition(.opacity)
                        }
                    }
                    .animation(TimelineMotion.animation, value: shownDay < snapshot.today)
                }
                ToolbarItem(placement: .topBarTrailing) {
                    Button {
                        send(.accountTapped)
                    } label: {
                        Image(systemName: "person.crop.circle")
                    }
                    .accessibilityLabel("アカウント")
                    .accessibilityIdentifier("account")
                }
            }
            .sheet(isPresented: isPresenting(.account)) {
                NavigationStack {
                    AccountScreenContainer(
                        now: now, timeZone: timeZone, undelivered: snapshot.undelivered,
                        actions: accountActions,
                        paywallActions: paywallActions
                    ) {
                        send(.dismissed(.account))
                    }
                }
                .accessibilityIdentifier("account-screen")
            }
            .sheet(isPresented: isPresenting(.personalNotes)) {
                NavigationStack {
                    PersonalNotesScreenContainer(
                        undelivered: snapshot.undelivered, performEdit: performEdit
                    ) {
                        send(.dismissed(.personalNotes))
                    }
                }
            }
            .sheet(isPresented: isPresenting(.mealFeedbackInterest)) {
                mealFeedbackInterestSheet
            }
            .paywallSheet(paywallRequest, actions: paywallActions)
            .sheet(isPresented: summaryPresented) {
                if case .daySummary(let summaryDay) = navigation.presentation, let loaded {
                    daySummarySheet(on: summaryDay, loaded: loaded)
                }
            }
        }
        .sheet(
            isPresented: isPresenting(.weightEntry(.showing)),
            onDismiss: {
                send(.weightEntryDisappeared)
            }
        ) {
            WeightEntrySheet(
                records: snapshot.weightRecords,
                today: snapshot.today,
                now: now,
                timeZone: timeZone,
                capture: capture,
                onRecord: { write in
                    send(.weightRecordedInEntry)
                    Task { await commit(.saveWeight(write)) }
                }
            )
        }
        .sheet(isPresented: isPresenting(.usualDishes)) {
            UsualDishesSheet(
                choices: UsualDishChoices(
                    candidates: snapshot.usualDishCandidates, filter: usualDishFilter)
            ) { selection in
                let recordedAt = now()
                send(.usualDishMealRecorded)
                Task { await commit(.recordUsualDishMeal(selection, recordedAt: recordedAt)) }
            }
        }
        .onChange(of: quickStart, initial: true) { _, start in
            guard let start else { return }
            switch start {
            case .camera: send(.cameraTapped(canAddPhoto: composerDraft.canAddPhoto))
            case .weightEntry: send(.weightEntryTapped)
            case .mealWriting: send(.mealWritingRequested)
            }
            noteQuickStarted()
        }
        .onChange(of: snapshot.hasWrittenMeal) { had, has in
            guard had == false, has == true else { return }
            Task { await requestNotificationPermission() }
        }
        .onChange(of: isCameraShowing) { _, showing in
            cameraShowingChanged(to: showing)
        }
        .onChange(of: composerDraft.usedPhotoCount) { _, _ in
            send(.photoUsed)
        }
        .onChange(of: snapshot.usualDishCandidates) { _, candidates in
            composerDraft.usualDishesChanged(to: candidates)
        }
        .onChange(of: snapshot.meals) { _, meals in
            composerDraft.mealsChanged(to: meals)
        }
        .haptic(writeHaptic)
        .mealEstimationHaptics(for: snapshot.meals)
        .replyHaptics(for: loaded?.days.flatMap(\.items) ?? [])
        .haptic(.writeRejected, trigger: snapshot.rejectedLines) { old, new in
            !Set(new).isSubset(of: old)
        }
        .haptic(.dayScrolled, trigger: shownDay) { [movedByHand = viewport.isMovedByHand] _, _ in
            movedByHand
        }
        .photosPicker(
            isPresented: isPresenting(.photoPicker),
            selection: $pickedPhotos,
            // PHPicker の 0 は、上限が無いことを表す
            maxSelectionCount: max(1, composerDraft.remainingPhotoCount),
            matching: .images,
            preferredItemEncoding: .current
        )
        .onChange(of: pickedPhotos) { _, items in
            guard !items.isEmpty else { return }
            pickedPhotos = []
            send(.dismissed(.photoPicker))
            pickPhotos(count: items.count) { await PickedMealPhotos.originals(of: items) }
        }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("timeline")
    }

    // 大きな文字とキーボードで入力欄が高くなると、safeAreaInset は入力欄を縮めてタイムラインに 60 を残そうとする。
    // 60 より低くなれるままだと、入力欄を縮めた配置と縮めない配置を行き来して固まる
    private static let heightKeptBySafeAreaInset: CGFloat = 60

    @State private var navigation = TimelineNavigation()
    @State private var writeHaptic = HapticPulse()
    @State private var unansweredNoticeLineVisibility = UnansweredNoticeLineVisibility()
    @State private var pickedPhotos: [PhotosPickerItem] = []
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var viewport = TimelineViewport()
    @State private var replyFirstText = ReplyFirstTextWatch()
    @State private var goalSetupScrollRequests = 0
    @State private var composerFocusRequests = 0
    @State private var addMealMenuRequests = 0
    @State private var usualDishFilter = UsualDishFilter(reading: DishNameReading.hiragana(of:))
    @State private var cameraArea: CGFloat = 0
    @State private var keepsEarlierDaysLineSpace = false
    @State private var isCameraExpanded = false

    private func send(_ event: TimelineNavigation.Event) {
        var next = navigation
        let effects = next.receive(event, on: snapshot)
        if next.presentation.panelAroundComposer != navigation.presentation.panelAroundComposer {
            withAnimation(TimelineMotion.animation) { navigation = next }
        } else {
            navigation = next
        }
        for effect in effects {
            switch effect {
            case .prepareWeightEntry:
                Task {
                    await prepareWeightEntry()
                    send(.weightEntryPrepared)
                }
            case .prepareCamera:
                Task {
                    switch await mealActions.camera.prepare() {
                    case .ready: send(.cameraReady)
                    case .notPermitted: send(.cameraNotPermitted)
                    case .noCamera: send(.cameraUnavailable)
                    }
                }
            case .dismissKeyboard:
                dismissKeyboard()
            case .focusComposer:
                composerFocusRequests += 1
            case .openAddMealMenu:
                addMealMenuRequests += 1
            case .openGoalSetup(let entry):
                Task {
                    await openGoalSetupFlow(entry, .timeline)
                    goalSetupScrollRequests += 1
                }
            case .requestNotificationPermission:
                Task { await requestNotificationPermission() }
            case .capture(let event):
                Task { await capture(event) }
            }
        }
    }

    private var path: Binding<[TimelineNavigation.Route]> {
        Binding(
            get: { navigation.path },
            set: { send(.pathChanged($0)) }
        )
    }

    private func isPresenting(_ presentation: TimelineNavigation.Presentation) -> Binding<Bool> {
        Binding(
            get: { navigation.presentation == presentation },
            set: { isPresented in
                if !isPresented {
                    send(.dismissed(presentation))
                }
            }
        )
    }

    private var summaryPresented: Binding<Bool> {
        Binding(
            get: {
                if case .daySummary = navigation.presentation { true } else { false }
            },
            set: { presented in
                if !presented, case .daySummary(let day) = navigation.presentation {
                    send(.dismissed(.daySummary(day)))
                }
            }
        )
    }

    private var paywallRequest: Binding<PaywallRequest?> {
        Binding(
            get: {
                if case .paywall(let request) = navigation.presentation { request } else { nil }
            },
            set: { request in
                if request == nil, case .paywall(let opened) = navigation.presentation {
                    send(.dismissed(.paywall(opened)))
                }
            }
        )
    }

    @ViewBuilder private func content(loaded: Timeline?) -> some View {
        if let loaded {
            timelineList(loaded)
        } else {
            VStack {
                ProgressView()
                Text("記録を読み込んでいます…")
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
            }
        }
    }

    private var earlierDaysLine: some View {
        HStack {
            ProgressView()
            Text("前の記録を読み込んでいます…")
                .font(.subheadline)
                .foregroundStyle(.secondary)
        }
        .frame(maxWidth: .infinity)
        .accessibilityElement(children: .combine)
    }

    private func timelineList(_ timeline: Timeline) -> some View {
        let drawnDays = viewport.drawnDays(of: timeline.days)
        return GeometryReader { geo in
            ScrollViewReader { proxy in
                ScrollView {
                    VStack(alignment: .leading) {
                        Spacer(minLength: 0)
                        VStack(alignment: .leading) {
                            if timeline.awaitsEarlierDays || keepsEarlierDaysLineSpace {
                                earlierDaysLine
                                    .opacity(timeline.awaitsEarlierDays ? 1 : 0)
                                    .accessibilityHidden(!timeline.awaitsEarlierDays)
                            }
                            // 日が無いときに空の入れ物を置くと、下のカードの上に間隔が1つ増えるので置かない
                            if !drawnDays.isEmpty {
                                VStack(alignment: .leading, spacing: Self.dayBoundaryGap) {
                                    ForEach(drawnDays, id: \.day) { day in
                                        daySection(day, in: timeline)
                                            .id(day.day)
                                    }
                                }
                            }
                            restartGoalSetupCard
                        }
                        .padding()
                        .id(Self.contentId)
                    }
                    .frame(maxWidth: .infinity, minHeight: geo.size.height, alignment: .bottom)
                    .contentShape(Rectangle())
                    .onTapGesture {
                        dismissKeyboard()
                    }
                }
                // 中身にだけ掛けると、まわりが先に新しい高さへ跳び、中身があとから動いてピクつく
                .animation(
                    TimelineMotion.animation,
                    value: TimelineMotion.key(
                        of: timeline.days, hasGoal: snapshot.currentGoal != nil,
                        asksFirstMeal: snapshot.asksFirstMeal,
                        amountQuestions: snapshot.amountQuestionsByMealId)
                )
                .onChange(of: timeline.awaitsEarlierDays, initial: true) { _, awaits in
                    if awaits { keepsEarlierDaysLineSpace = true }
                }
                .scrollEdgeEffectStyle(.soft, for: .top)
                .scrollDismissesKeyboard(.never)
                .defaultScrollAnchor(.bottom, for: .initialOffset)
                .defaultScrollAnchor(.bottom, for: .alignment)
                .defaultScrollAnchor(
                    viewport.followsSizeChanges ? .bottom : .top, for: .sizeChanges
                )
                .onScrollGeometryChange(for: TimelineViewport.EndPosition.self) { geometry in
                    // 見えている所（visibleRect）は、下の入力欄に隠れた分（contentInsets.bottom）まで含む
                    TimelineViewport.EndPosition(
                        visibleMaxY: geometry.visibleRect.maxY,
                        hiddenByComposer: geometry.contentInsets.bottom,
                        contentHeight: geometry.contentSize.height)
                } action: { _, position in
                    viewport.endPositionChanged(to: position)
                }
                .onScrollGeometryChange(for: TimelineViewport.StartPosition.self) { geometry in
                    TimelineViewport.StartPosition(
                        contentOffsetY: geometry.contentOffset.y,
                        topInset: geometry.contentInsets.top)
                } action: { _, position in
                    viewport.startPositionChanged(to: position)
                }
                .onScrollGeometryChange(for: CGFloat.self) { geometry in
                    geometry.containerSize.height
                } action: { _, _ in
                    perform(viewport.visibleHeightChanged(), with: proxy)
                }
                .onScrollGeometryChange(for: CGFloat.self) { geometry in
                    geometry.contentSize.height
                } action: { _, _ in
                    perform(viewport.contentHeightChanged(), with: proxy)
                }
                .onScrollPhaseChange { oldPhase, phase in
                    if phase != .idle {
                        send(.timelineScrolled)
                    }
                    perform(
                        viewport.scrollPhaseChanged(
                            from: TimelineViewport.ScrollPhase(oldPhase),
                            to: TimelineViewport.ScrollPhase(phase), in: timeline.days),
                        with: proxy)
                }
                .onChange(of: timeline.days, initial: true) { old, new in
                    perform(viewport.daysChanged(from: old, to: new, now: now()), with: proxy)
                    let events = replyFirstText.note(timeline, at: now())
                    for event in events {
                        Task { await capture(event) }
                    }
                }
                .onChange(of: timeline.hasGrowingReply) { _, growing in
                    viewport.growingReplyChanged(isGrowing: growing)
                }
                .onPreferenceChange(TimelineDayPositionsKey.self) { positions in
                    var moved = viewport
                    moved.dayPositionsChanged(
                        positions, newestDay: timeline.newestDay,
                        viewportHeight: Double(geo.size.height))
                    if moved != viewport {
                        viewport = moved
                    }
                }
                .onPreferenceChange(AwaitingNoticePositionKey.self) { positions in
                    for position in positions {
                        unansweredNoticeLineVisibility.note(position)
                    }
                }
                .onChange(of: viewport.waitingInstructions) { _, instructions in
                    guard !instructions.isEmpty else { return }
                    perform(viewport.takeWaitingInstructions(), with: proxy)
                }
                .onChange(of: goalSetupScrollKey) { _, key in
                    guard key.page != nil else { return }
                    if snapshot.currentGoal != nil {
                        guard viewport.listsNewestDay else {
                            viewport.landingRequested(.end, in: timeline.days)
                            return
                        }
                        withAnimation {
                            proxy.scrollTo(Self.contentId, anchor: .bottom)
                        }
                        return
                    }
                    guard let notice = timeline.goalSetupNotice else { return }
                    perform(
                        viewport.revealItem(
                            Timeline.Item.goalSetupNotice(notice).id, in: timeline.days),
                        with: proxy)
                }
                .onChange(of: reminderLanding, initial: true) { _, landing in
                    guard let landing else { return }
                    perform(viewport.reminderOpened(landing, in: timeline), with: proxy)
                    noteReminderLanded()
                }
            }
        }
        // ScrollView はバーの下まで広がるので、バーの下端を 0 とする外側に付ける
        .coordinateSpace(.named("timeline"))
    }

    private func daySection(_ day: Timeline.Day, in timeline: Timeline) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(TimelineDayText.label(for: day.day))
                .font(.footnote)
                .foregroundStyle(.secondary)
                .frame(maxWidth: .infinity, alignment: .center)
            ForEach(day.items) { item in
                itemView(item, in: timeline)
                    .padding(.top, Self.gap(day.spacing(before: item)))
                    .transition(TimelineMotion.transition(for: item, reduceMotion: reduceMotion))
            }
        }
        // 中の行が自分の識別子を保つよう、区切りは入れ物にしてから名前を付ける
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("day-section-\(TimelineDayText.startedOn(for: day.day))")
        .background {
            GeometryReader { geo in
                Color.clear.preference(
                    key: TimelineDayPositionsKey.self,
                    value: [
                        TimelineViewport.DayPosition(
                            day: day.day, minY: Double(geo.frame(in: .named("timeline")).minY))
                    ]
                )
            }
        }
    }

    private static let contentId = "timeline-content"

    // DESIGN.md（余白は標準に任せる）に従わず、話し手の替わり目と日の区切りを数値の余白で見せる（#449 の解決コメント、#844）
    private static func gap(_ spacing: Timeline.ItemSpacing) -> CGFloat {
        switch spacing {
        case .close: 8
        case .apart: 24
        case .dayStart: dayBoundaryGap
        }
    }

    private static let dayBoundaryGap: CGFloat = 24

    @ViewBuilder private func itemView(_ item: Timeline.Item, in timeline: Timeline) -> some View {
        switch item {
        case .weightRecord(let record):
            NavigationLink(value: TimelineNavigation.Route.weightScreen(record.day)) {
                WeightRecordRow(record: record)
            }
            .buttonStyle(.plain)
            .undeliveredRecord(timeline.isUndelivered(item))
            .accessibilityIdentifier("weight-row")
            .ownRecordTime(record.clockText)
        case .rejectedWeightLine(let line):
            RejectedLineText(text: line.text, subject: .weightRecord)
        case .meal(let card):
            mealItem(card, isUndelivered: timeline.isUndelivered(item))
        case .rejectedMealLine(let line):
            RejectedLineText(text: line.text, subject: .meal)
        case .sentText(let bubble):
            SentTextBubbleView(
                bubble: bubble, isUndelivered: timeline.isUndelivered(item),
                regeneration: replyRegeneration(of: bubble),
                isMealUndelivered: { timeline.isUndelivered(.meal($0)) },
                openMeal: { send(.mealRequested($0.meal.id)) },
                repeatMeal: { repeatMeal(of: $0) },
                amountQuestion: { amountQuestion(of: $0) },
                loadPhoto: mealActions.loadPhoto
            )
        case .rejectedSentTextLine(let line):
            RejectedLineText(text: line.text, subject: .sentText)
        case .reply(let reply):
            ReplyView(
                reply: reply,
                openMeal: { card in
                    send(.mealRequested(card.meal.id))
                    Task { await capture(.replyMealOpened) }
                },
                undoMealCorrections: {
                    await commit(.undoMealCorrections(aiUtteranceId: reply.id))
                },
                loadPhoto: mealActions.loadPhoto
            )
            .id(item.id)
        case .personalNoteReading(let reading):
            PersonalNoteReadingView(
                reading: reading,
                answer: { changeId, remembers in
                    Task {
                        await commit(
                            .answerPersonalNoteQuestion(changeId: changeId, remembers: remembers))
                    }
                },
                undo: { changeId in
                    Task { await commit(.undoPersonalNoteChange(changeId: changeId)) }
                },
                openPersonalNotes: { send(.personalNotesTapped) }
            )
            .id(item.id)
        case .mealFeedback(let feedback):
            MealFeedbackView(
                feedback: feedback,
                answer: { await commit(.answerMealFeedbackQuestion($0)) },
                writeInterest: { send(.mealFeedbackInterestTapped) },
                openAccount: { send(.accountTapped) }
            )
            .id(item.id)
        case .notice(let card):
            WeightNoticeCard(
                card: card,
                records: snapshot.weightRecords,
                today: snapshot.today,
                now: now,
                timeZone: timeZone,
                capture: capture,
                onRecord: { write in
                    Task {
                        await commit(.saveWeight(write))
                        await requestNotificationPermission()
                    }
                }
            )
            .id(item.id)
            .background {
                if card.form == .awaitingAnswer {
                    GeometryReader { geo in
                        Color.clear.preference(
                            key: AwaitingNoticePositionKey.self,
                            value: [
                                UnansweredNoticeLineVisibility.CardPosition(
                                    noticeId: card.notice.id,
                                    maxY: Double(geo.frame(in: .named("timeline")).maxY))
                            ])
                    }
                }
            }
        case .reminderGuide(let guide):
            ReminderGuideCard(topic: guide.topic) { send(.accountTapped) }
                .id(item.id)
        case .appStoreRatingGuide:
            AppStoreRatingGuideCard()
                .id(item.id)
        case .subscriptionNotice(let notice):
            SubscriptionNoticeCard(notice: notice) {
                send(.paywallRequested(.noticeCard))
            }
            .id(item.id)
        case .goalSetupNotice(let notice):
            GoalSetupNoticeCard(
                currentGoal: snapshot.currentGoal,
                flow: goalSetupFlow,
                firstMeal: firstMealEntry,
                timeZone: timeZone,
                open: { entry in send(.goalSetupRequested(entry)) }
            )
            .id(item.id)
            .background {
                if notice.response == nil {
                    GeometryReader { geo in
                        Color.clear.preference(
                            key: AwaitingNoticePositionKey.self,
                            value: [
                                UnansweredNoticeLineVisibility.CardPosition(
                                    noticeId: notice.id,
                                    maxY: Double(geo.frame(in: .named("timeline")).maxY))
                            ])
                    }
                }
            }
        case .weeklyReviewCard(let card):
            WeeklyReviewCardView(card: card) {
                send(.weeklyReviewRequested(weekOf: card.days.lowerBound, .weeklyReviewCard))
            }
            .id(item.id)
        case .dailyGuideChangeNotice(let notice):
            DailyGuideChangeNoticeCard(notice: notice) {
                send(.goalScreenRequested(.dailyGuideChangeNotice))
            }
            .id(item.id)
        case .missingMealQuestion(let question):
            MissingMealQuestionCard(question: question) {
                await commit(.answerMissingMealQuestion(question, $0))
            }
            .id(item.id)
        case .goalNotice(let notice):
            GoalNoticeCard(notice: notice) { entry in
                send(.goalSetupRequested(entry))
            }
            .id(item.id)
        }
    }

    private func mealItem(_ card: MealCard, isUndelivered: Bool) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            NavigationLink(value: TimelineNavigation.Route.meal(card.meal.id)) {
                MealCardView(card: card) { photoId in
                    await mealActions.loadPhoto(card.meal.id, photoId)
                }
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .modifier(RepeatMealMenu(repeatMeal: repeatMeal(of: card)))
            .undeliveredLabel(isUndelivered)
            .accessibilityValue("\(card.sentTimeText)に送った")
            .accessibilityIdentifier("meal-card")
            amountQuestion(of: card)
        }
        .modifier(OwnRecordCard())
        .undeliveredOpacity(isUndelivered)
        .ownRecordTime(card.sentTimeText)
    }

    private func repeatMeal(of card: MealCard) -> (() -> Void)? {
        guard let mealRepeat = snapshot.mealRepeat(of: card) else { return nil }
        return {
            send(.composerTapped)
            Self.animateComposer { composerDraft.attach(mealRepeat) }
        }
    }

    private func amountQuestion(of card: MealCard) -> AmountQuestionView? {
        snapshot.amountQuestionsByMealId[card.meal.id].map { item in
            AmountQuestionView(
                item: item,
                answer: { await commit(.answerAmountQuestion(item.question, grams: $0)) },
                forget: { await commit(.deletePersonalNote($0)) }
            )
        }
    }

    private func unansweredNoticeLines(in timeline: Timeline) -> some View {
        let listedDays = viewport.listedDays(of: timeline.days)
        return VStack(spacing: 0) {
            ForEach(
                timeline.unansweredNoticeLines.filter {
                    unansweredNoticeLineVisibility.shows($0, listedDays: listedDays)
                },
                id: \.self
            ) { line in
                switch line {
                case .missedWeightRecord(let card):
                    unansweredNoticeLine(card, in: timeline.days)
                case .goalSetup:
                    unansweredGoalSetupLine
                }
            }
        }
    }

    private var unansweredGoalSetupLine: some View {
        Button {
            send(.goalSetupRequested(.unansweredNoticeLine))
        } label: {
            UnansweredNoticeLineLabel(text: "目標を立てる") {
                Image(systemName: "chevron.right")
            }
        }
        .buttonStyle(.plain)
        .padding([.horizontal, .top])
        .accessibilityLabel("目標を立てる")
        .accessibilityIdentifier("unanswered-goal-setup-line")
    }

    private func unansweredNoticeLine(_ card: NoticeCard, in days: [Timeline.Day]) -> some View {
        Button {
            viewport.landingRequested(.item(Timeline.Item.notice(card).id), in: days)
            Task { await capture(.unansweredNoticeLineTapped) }
        } label: {
            UnansweredNoticeLineLabel(text: "今日の体重がまだです") {
                Image(systemName: "chevron.right")
            }
        }
        .buttonStyle(.plain)
        .padding([.horizontal, .top])
        .accessibilityLabel("今日の体重がまだです")
        .accessibilityIdentifier("unanswered-notice-line")
    }

    private func composer() -> some View {
        let dishesAwaitingSend = composerDraft.dishesAwaitingSend
        return TimelineComposer(
            draft: composerDraft.draft,
            loadingPhotoCount: composerDraft.loadingPhotoCount,
            canAddPhoto: composerDraft.canAddPhoto,
            canSend: composerDraft.canSend,
            isSending: composerDraft.isSending,
            requiresSubscription: snapshot.requiresSubscription,
            intake: snapshot.todayIntake(adding: dishesAwaitingSend),
            intakeOpensDayList: navigation.opensDayListFromTodayIntake(on: snapshot),
            intakeShowsToday: isShowingDayList || shownDay < snapshot.today,
            intakeShowsDetails: isShowingDayList || !dishesAwaitingSend.isEmpty,
            preparingWeightEntry: navigation.presentation == .weightEntry(.preparing),
            isWeightEntryOnScreen: navigation.isWeightEntryOnScreen,
            showsCameraNotice: navigation.presentation == .cameraPermissionNotice,
            showsUsualDishes: !snapshot.usualDishCandidates.isEmpty,
            focusRequests: composerFocusRequests,
            addMealMenuRequests: addMealMenuRequests,
            row: { draft, fieldFocused in
                ComposerRow(
                    for: draft, fieldFocused: fieldFocused,
                    awaitsPhoto: composerDraft.awaitsPhoto,
                    usualDishes: snapshot.usualDishCandidates, filter: usualDishFilter,
                    requiresSubscription: snapshot.requiresSubscription)
            },
            loadPhoto: loadDraftPhoto,
            onIntake: { send(.todayIntakeTapped) },
            onEdit: { composerDraft.edit($0) },
            onAttachUsualDish: { candidate in
                send(.composerTapped)
                Task {
                    await composerDraft.attach(candidate, animating: Self.animateComposer)
                }
            },
            onRemoveDish: { composerDraft.removeDish(id: $0) },
            onRemovePhoto: { composerDraft.removePhoto(id: $0) },
            onCapture: {
                send(.cameraTapped(canAddPhoto: composerDraft.canAddPhoto))
            },
            onPickPhotos: {
                switch mealActions.photoSelection {
                case .picker:
                    send(.photoPickerTapped)
                #if DEBUG
                    case .fixed(let photoCount, let load):
                        send(.composerTapped)
                        pickPhotos(count: photoCount, load: load)
                #endif
                }
            },
            onWeight: { send(.weightEntryTapped) },
            onUsualDishes: { send(.usualDishesTapped) },
            onFocused: { send(.composerFocused) },
            onSend: {
                // 確かめている途中の写真も、いっしょに送る
                composerDraft.cameraClosed()
                send(.composerTapped)
                let sentAt = now()
                Task {
                    await composerDraft.send(
                        at: sentAt, animating: Self.animateComposer, perform: outcome(of:))
                }
            },
            onOpenPaywall: { send(.paywallRequested(.composerChip)) }
        )
    }

    private var firstMealEntry: FirstMealEntry? {
        guard snapshot.asksFirstMeal else { return nil }
        return FirstMealEntry(
            sendPhoto: { send(.mealPhotoRequested) },
            write: { send(.mealWritingRequested) })
    }

    private static func animateComposer(_ change: () -> Void) {
        withAnimation(TimelineComposer.motion) { change() }
    }

    private var shownDay: CalendarDay {
        snapshot.timeline.flatMap { viewport.shownDay(newestDay: $0.newestDay) }
            ?? snapshot.today
    }

    private var isShowingDayList: Bool { navigation.presentation == .dayList }

    private var isCameraShowing: Bool { navigation.presentation.isShowingCamera }

    private var composerAndCamera: some View {
        VStack(spacing: 0) {
            composer()
            if isCameraShowing {
                Color.clear
                    .frame(height: CGFloat(CameraPanelSize.collapsedHeight(inArea: cameraArea)))
            }
        }
        // 下から滑り込む cameraPanel に付けると、音量ボタンで撮れない
        .onCameraCaptureEvent(isEnabled: isCameraShowing && composerDraft.canTakePhoto) { event in
            if event.phase == .ended {
                takePhoto()
            }
        }
    }

    private func takePhoto() {
        let camera = mealActions.camera
        composerDraft.takePhoto { try await camera.takePhoto() }
    }

    // キーボードが下がりきる前にカメラが出ても、大きさが変わらないようにする
    private var cameraAreaReader: some View {
        Color.clear
            .onGeometryChange(for: CGFloat.self, of: \.size.height) { cameraArea = $0 }
            .ignoresSafeArea(.keyboard)
    }

    private var cameraPanel: some View {
        CameraPanel(
            camera: mealActions.camera,
            capture: composerDraft.capture,
            canTakePhoto: composerDraft.canTakePhoto,
            area: cameraArea,
            loadPhoto: loadDraftPhoto,
            onShutter: takePhoto,
            onRetake: { composerDraft.retake() },
            onUse: { composerDraft.useReviewed() },
            onClose: {
                composerDraft.retake()
                send(.cameraCancelled)
            },
            onExpandedChanged: { isCameraExpanded = $0 }
        )
    }

    private func cameraShowingChanged(to showing: Bool) {
        if showing {
            isCameraExpanded = false
            mealActions.camera.start()
        } else {
            closeCamera()
        }
    }

    private func closeCamera() {
        mealActions.camera.stop()
        composerDraft.cameraClosed()
    }

    private func loadDraftPhoto(_ photoId: UUID) async -> UIImage? {
        guard let file = await composerDraft.photoFile(id: photoId) else { return nil }
        return await MealPhotoImage.thumbnail(at: file, maxPixelSize: 1800)
    }

    private func replyRegeneration(of bubble: SentTextBubble) -> SentTextBubbleView.Regeneration {
        if snapshot.requiresSubscription {
            return .unavailable
        }
        return .available(
            resend: { reason in
                viewport.textResent()
                Task {
                    await commit(.resendReply(sentTextId: bubble.sentText.id, reason: reason))
                }
            },
            resendAsConversation: {
                viewport.textResent()
                Task {
                    await commit(
                        .resendAsConversation(
                            sentTextId: bubble.sentText.id,
                            deletedMealCount: bubble.meals.count))
                }
            },
            recordAsMeal: {
                viewport.textResent()
                Task {
                    await commit(.recordPhotoConversationAsMeal(sentTextId: bubble.sentText.id))
                }
            })
    }

    private func perform(
        _ instructions: [TimelineViewport.Instruction], with proxy: ScrollViewProxy
    ) {
        for instruction in instructions {
            switch instruction {
            case .scroll(let target, let animated):
                if animated {
                    withAnimation {
                        scroll(to: target, with: proxy)
                    }
                } else {
                    scroll(to: target, with: proxy)
                }
            case .dismissKeyboard:
                dismissKeyboard()
            case .closeDaySummary:
                send(.daySummaryClosed)
            }
        }
    }

    private func scroll(to target: TimelineViewport.ScrollTarget, with proxy: ScrollViewProxy) {
        switch target {
        case .end: proxy.scrollTo(Self.contentId, anchor: .bottom)
        case .day(let day): proxy.scrollTo(day, anchor: .top)
        case .item(let itemId): proxy.scrollTo(itemId, anchor: .top)
        case .goalSetupNoticeBottom(let itemId):
            guard goalSetupFlow.expandedPage != nil,
                let notice = snapshot.timeline?.goalSetupNotice,
                Timeline.Item.goalSetupNotice(notice).id == itemId
            else { return }
            proxy.scrollTo(itemId, anchor: .bottom)
        }
    }

    private func dismissKeyboard() {
        UIApplication.shared.sendAction(
            #selector(UIResponder.resignFirstResponder), to: nil, from: nil, for: nil)
    }

    private var goalSetupScrollKey: GoalSetupScrollKey {
        GoalSetupScrollKey(
            requests: goalSetupScrollRequests,
            page: goalSetupFlow.expandedPage)
    }

    private func pickPhotos(
        count: Int, load: @escaping @MainActor () async -> [MealPhotoOriginal]
    ) {
        let landing = composerDraft.pickPhotos(count: count, load: load)
        Task {
            guard await landing.value else { return }
            send(.pickedPhotosLanded)
        }
    }

    @ViewBuilder private var restartGoalSetupCard: some View {
        if snapshot.currentGoal != nil, viewport.listsNewestDay,
            case .expanded(let content, let actions) = goalSetupFlow
        {
            GoalSetupFlowCard(content: content, actions: actions, timeZone: timeZone)
                .padding(.top, 24)
                .transition(.opacity)
        }
    }

    @ViewBuilder private var dayList: some View {
        if isShowingDayList {
            Button {
                send(.dismissed(.dayList))
            } label: {
                Color.black.opacity(0.2)
            }
            .buttonStyle(.plain)
            .ignoresSafeArea(edges: .top)
            .accessibilityLabel("過去の日を閉じる")
            .accessibilityIdentifier("day-list-dismiss")
            .transition(.opacity)
            DayListView(days: snapshot.pastDays, average: snapshot.recentDaysAverage) {
                send(.daySummaryRequested($0))
            }
            .transition(
                reduceMotion ? .opacity : .move(edge: .bottom).combined(with: .opacity))
        }
    }

    private func daySummarySheet(on day: CalendarDay, loaded: Timeline) -> some View {
        let startGoalSetup: (() -> Void)? =
            snapshot.offersGoalSetup ? { send(.goalSetupRequested(.daySummary)) } : nil
        return DaySummarySheet(
            timeline: loaded, day: day, weightRecords: snapshot.weightRecords,
            weightTrend: snapshot.weightTrend, goalRecords: snapshot.goalRecords,
            today: snapshot.today,
            startGoalSetup: startGoalSetup,
            weekRecapTitle: { snapshot.weekRecap(monday: $0.startOfWeek)?.title },
            openWeightScreen: { send(.weightScreenRequested($0)) },
            openGoalScreen: { send(.goalScreenRequested(.daySummary)) },
            openWeeklyReview: { send(.weeklyReviewRequested(weekOf: $0, .daySummary)) },
            openNextGoal: { nextGoal in
                switch nextGoal {
                case .choose: send(.goalSetupRequested(.chooseNextGoal))
                case .set: send(.goalSetupRequested(.setNextGoal))
                }
            },
            onSeeOnTimeline: { chosen in
                send(.daySummaryClosed)
                viewport.dayChosen(chosen, in: loaded.days)
            })
    }

    private var mealFeedbackInterestSheet: some View {
        NavigationStack {
            PersonalNoteEditScreenContainer(
                subject: .mealFeedbackInterest,
                save: { body in
                    send(.dismissed(.mealFeedbackInterest))
                    Task {
                        await commit(.answerMealFeedbackQuestion(.interest(.written(body))))
                    }
                },
                cancel: { send(.dismissed(.mealFeedbackInterest)) }
            )
        }
    }

    @ViewBuilder private func destination(_ route: TimelineNavigation.Route) -> some View {
        switch route {
        case .weightScreen(let day):
            weightScreen(on: day)
        case .weightHistory:
            WeightHistoryScreen(rows: snapshot.weightHistory)
        case .meal(let mealId):
            mealScreen(mealId: mealId)
        case .dish(let mealId, let dishId):
            dishScreen(mealId: mealId, dishId: dishId)
        case .goalScreen(let entry):
            GoalScreen(
                overview: snapshot.goalOverview, entry: entry,
                goalSetupFlow: goalScreenGoalSetupFlow,
                timeZone: timeZone, recapTitle: { snapshot.weekRecap(monday: $0)?.title },
                capture: capture,
                openGoalSetup: { entry in
                    Task { await openGoalSetupFlow(entry, .goalScreen) }
                },
                openWeeklyReview: { monday in
                    send(.weeklyReviewRequested(weekOf: monday, .goalScreen))
                },
                openWeightScreen: { send(.weightScreenRequested(snapshot.today)) })
        case .weeklyReview(let monday, let entry):
            WeeklyReviewScreen(
                monday: monday, entry: entry, recap: snapshot.weekRecap(monday:),
                capture: capture,
                openWeightScreen: { send(.weightScreenRequested($0)) },
                returnToTimeline: { day in
                    send(.returnedToTimeline)
                    if let timeline = snapshot.timeline {
                        viewport.dayChosen(day, in: timeline.days)
                    }
                })
        case .dailyGuideCitation:
            DailyGuideCitationScreen()
        }
    }

    private func mealScreen(mealId: UUID) -> some View {
        MealDestination(card: snapshot.mealCard(id: mealId)) { card in
            MealScreen(
                card: card,
                now: now,
                capture: capture,
                actions: mealActions,
                performEdit: commit,
                returnToTimeline: returnToTimelineAfterMealDeletion,
                openPaywall: { send(.paywallRequested(.awaitingMeal)) },
                rejectedLines: snapshot.rejectedLines,
                confirmsDeletion: false,
                confirmsLastDishDeletion: false,
                addingDish: false,
                sentText: snapshot.sentText(of: card)
            )
        }
    }

    private func dishScreen(mealId: UUID, dishId: UUID) -> some View {
        let opened = snapshot.mealCard(id: mealId).flatMap { card in
            MealEditOffer(card: card)
                .dishScreen(dishId: dishId, rejectedLines: snapshot.rejectedLines)
                .map { (card: card, offer: $0) }
        }
        return DishDestination(opened: opened) { card, offer in
            DishScreen(
                offer: offer,
                performEdit: commit,
                deleteMeal: {
                    MealScreen.deleteMealAndReturn(
                        card, now: now, returnToTimeline: returnToTimelineAfterMealDeletion,
                        performEdit: commit)
                },
                confirmsMealDeletion: false)
        }
    }

    private func returnToTimelineAfterMealDeletion() {
        send(.returnedToTimeline)
    }

    private func commit(_ edit: UserEdit) async {
        _ = await outcome(of: edit)
    }

    private func outcome(of edit: UserEdit) async -> UserEdit.Outcome {
        let outcome = await performEdit(edit)
        if let moment = HapticMoment(edit, outcome: outcome) {
            writeHaptic.fire(moment)
        }
        return outcome
    }

    private func weightScreen(on day: CalendarDay) -> some View {
        let startGoalSetup: (() -> Void)? =
            snapshot.offersGoalSetup ? { send(.goalSetupRequested(.weightScreen)) } : nil
        return WeightScreen(
            day: day,
            records: snapshot.weightRecords,
            firstDay: snapshot.firstDay,
            trendChart: snapshot.weightTrendChart,
            rejectedLines: snapshot.rejectedLines,
            capture: capture,
            performEdit: commit,
            startGoalSetup: startGoalSetup,
            openGoalScreen: { send(.goalScreenRequested(.weightScreen)) }
        )
    }
}

extension TimelineNavigation.Presentation? {
    fileprivate var isShowingCamera: Bool { self == .camera(.showing) }

    fileprivate var panelAroundComposer: Self {
        self == .dayList || isShowingCamera ? self : nil
    }
}

extension TimelineViewport.ScrollPhase {
    fileprivate init(_ phase: SwiftUI.ScrollPhase) {
        switch phase {
        case .idle: self = .idle
        case .tracking: self = .tracking
        case .interacting: self = .interacting
        case .decelerating: self = .decelerating
        case .animating: self = .animating
        @unknown default: self = .animating
        }
    }
}

private struct MealDestination: View {
    let card: MealCard?
    let screen: (MealCard) -> MealScreen

    var body: some View {
        if let card {
            screen(card)
        } else {
            Color(.systemGroupedBackground)
                .onAppear {
                    dismiss()
                }
        }
    }

    @Environment(\.dismiss) private var dismiss
}

private struct ShownDayLabel: View {
    let day: CalendarDay

    var body: some View {
        Text(TimelineDayText.label(for: day))
            .lineLimit(1)
            .minimumScaleFactor(0.7)
            .font(.subheadline.weight(.semibold))
            .monospacedDigit()
            .foregroundStyle(.secondary)
            .padding(.horizontal)
            .frame(minHeight: 44)
            .glassEffect()
            .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
    }
}

private struct TimelineDayPositionsKey: PreferenceKey {
    static let defaultValue: [TimelineViewport.DayPosition] = []

    static func reduce(
        value: inout [TimelineViewport.DayPosition],
        nextValue: () -> [TimelineViewport.DayPosition]
    ) {
        value.append(contentsOf: nextValue())
    }
}

private struct AwaitingNoticePositionKey: PreferenceKey {
    static let defaultValue: [UnansweredNoticeLineVisibility.CardPosition] = []

    static func reduce(
        value: inout [UnansweredNoticeLineVisibility.CardPosition],
        nextValue: () -> [UnansweredNoticeLineVisibility.CardPosition]
    ) {
        value.append(contentsOf: nextValue())
    }
}

private struct UnansweredNoticeLineLabel<Action: View>: View {
    let text: String
    @ViewBuilder let action: Action

    var body: some View {
        HStack(spacing: 12) {
            Text(text)
                .foregroundStyle(.primary)
            Spacer()
            action
                .fontWeight(.semibold)
                .foregroundStyle(Color.accentColor)
        }
        .font(.footnote)
        .padding(.horizontal)
        .frame(minHeight: 44)
        .background(Color(.secondarySystemGroupedBackground), in: Capsule())
        .overlay(Capsule().stroke(Color(.separator), lineWidth: 0.5))
        .contentShape(Capsule())
    }
}

private struct GoalSetupScrollKey: Equatable {
    let requests: Int
    let page: GoalSetupPage?
}
