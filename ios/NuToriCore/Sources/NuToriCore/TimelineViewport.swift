public import Foundation

// 全部の日を LazyVStack で並べると、描いていない日の高さが見積もりになり一番下が真っ白のまま残るので、新しいほうの日だけを並べる
public struct TimelineViewport: Equatable, Sendable {
    public init() {}

    public func listedDays(of days: [Timeline.Day]) -> ArraySlice<Timeline.Day> {
        let oldest = oldestListedDay ?? Self.oldestDay(ofBatchBefore: nil, in: days)
        return days.drop { day in oldest.map { day.day < $0 } ?? false }
            .prefix { day in newestListedDay.map { day.day <= $0 } ?? true }
    }

    public var listsNewestDay: Bool {
        newestListedDay == nil
    }

    public func listsOldestDay(of days: [Timeline.Day]) -> Bool {
        listedDays(of: days).first?.day == days.first?.day
    }

    public func drawnDays(of days: [Timeline.Day]) -> [Timeline.Day] {
        listedDays(of: days).filter(\.showsHeading)
    }

    public private(set) var waitingInstructions: [Instruction] = []

    public var followsSizeChanges: Bool {
        followsEnd
    }

    // 日の位置は遅れて届き、開いた直後に下端へ動いたあとの位置が届かないことがあるので（#442）、一番下にいるかは下端の位置から決める
    public func shownDay(newestDay: CalendarDay?) -> CalendarDay? {
        endPosition == .shown && listsNewestDay ? newestDay : dayInView ?? newestDay
    }

    public private(set) var isMovedByHand = false

    public mutating func takeWaitingInstructions() -> [Instruction] {
        defer { waitingInstructions = [] }
        return waitingInstructions
    }

    public mutating func scrollPhaseChanged(
        from oldPhase: ScrollPhase, to phase: ScrollPhase, in days: [Timeline.Day]
    ) -> [Instruction] {
        switch phase {
        case .interacting, .decelerating: isMovedByHand = true
        case .idle, .animating: isMovedByHand = false
        case .tracking: break
        }
        switch phase {
        case .interacting:
            followsEnd = false
            landingDay = nil
            // 指に合わせて下げる形は、あいだに入力欄があると指がキーボードに届かず下がらない（#450）ので、動かし始めたら下げる
            return [.dismissKeyboard]
        case .idle:
            let stoppedAtListedEnd = oldPhase != .idle && endPosition.isAtEnd && !listsNewestDay
            followsEnd = endPosition.isAtEnd && listsNewestDay
            landingOnChosenPlace = false
            // 下端ちょうどにいないと中身が伸びても追えないので、使う人が入力欄の下に隠れた所で止めたら下端へ動かす（#469）
            let releasedByUser = oldPhase == .interacting || oldPhase == .decelerating
            let stoppedUnderComposer =
                releasedByUser && endPosition == .underComposer && listsNewestDay
            // 開いたときに届く「止まっていた → 止まった」は、まだ並べ終えておらず上端にいるように見えることがあるので足さない
            let stoppedAtStart = oldPhase != .idle && startPosition == .atStart
            if stoppedAtStart {
                listOlderDays(of: days)
            } else if stoppedAtListedEnd {
                listNewerDays(of: days)
            }
            return stoppedUnderComposer ? [.scroll(to: .end, animated: true)] : []
        case .tracking, .decelerating, .animating:
            return []
        }
    }

    public mutating func endPositionChanged(to position: EndPosition) {
        endPosition = position
        if !position.isAtEnd {
            landingDay = nil
        }
    }

    public mutating func startPositionChanged(to position: StartPosition) {
        startPosition = position
    }

    // 画面の下端に合わせる位置は、高さが動きながら変わると保たれず、下端が入力欄の下に隠れたまま残る（#1143、#1298）
    public func visibleHeightChanged() -> [Instruction] {
        followsEnd && !landingOnChosenPlace ? [.scroll(to: .end, animated: false)] : []
    }

    public func contentHeightChanged() -> [Instruction] {
        visibleHeightChanged()
    }

    public mutating func growingReplyChanged(isGrowing: Bool) {
        if !isGrowing {
            followAgainIfAtEnd()
        }
    }

    public mutating func daysChanged(
        from old: [Timeline.Day], to new: [Timeline.Day], now: Date
    ) -> [Instruction] {
        if isFollowingAtEnd {
            let recounted = Self.oldestDay(ofBatchBefore: nil, in: new)
            oldestListedDay = [recounted, landingDay].compactMap { $0 }.min()
        } else {
            oldestListedDay = listedDays(of: old).first?.day
        }
        listThroughNewestIfReached(in: new)
        if !isFollowingAtEnd, !isMovedByHand, startPosition == .atStart,
            let oldFirst = old.first?.day, let newFirst = new.first?.day, newFirst < oldFirst
        {
            listOlderDays(of: new)
        }
        guard Timeline.addsItemByUserAtEnd(from: old, to: new, now: now) else { return [] }
        returnToEnd()
        return [.closeDaySummary]
    }

    public mutating func textResent() {
        followAgainIfAtEnd()
    }

    public mutating func dayChosen(_ day: CalendarDay, in days: [Timeline.Day]) {
        guard let landing = days.first(where: { $0.day >= day && $0.showsHeading })?.day else {
            landingRequested(.end, in: days)
            return
        }
        list(landing, in: days)
        landingOnChosenPlace = true
        waitingInstructions.append(.scroll(to: .day(landing), animated: false))
    }

    public mutating func landingRequested(_ landing: Timeline.Landing, in days: [Timeline.Day]) {
        switch landing {
        case .item(let itemId):
            if let day = days.first(where: { $0.items.contains { $0.id == itemId } }) {
                list(day.day, in: days)
            }
            landingOnChosenPlace = true
            waitingInstructions.append(.scroll(to: .item(itemId), animated: true))
        case .end:
            listNewestDays()
            landingDay = nil
            landingOnChosenPlace = false
            waitingInstructions.append(.scroll(to: .end, animated: false))
        }
    }

    public mutating func reminderOpened(_ reminder: ReminderLanding, in timeline: Timeline)
        -> [Instruction]
    {
        landingRequested(timeline.landing(for: reminder), in: timeline.days)
        return [.closeDaySummary]
    }

    public mutating func revealItem(_ itemId: Timeline.Item.ID, in days: [Timeline.Day])
        -> [Instruction]
    {
        let reveal = Instruction.scroll(to: .goalSetupNoticeBottom(itemId), animated: true)
        landingOnChosenPlace = true
        guard let day = days.first(where: { $0.items.contains { $0.id == itemId } }),
            !listedDays(of: days).contains(where: { $0.day == day.day })
        else { return [reveal] }
        list(day.day, in: days)
        waitingInstructions.append(reveal)
        return []
    }

    public mutating func dayPositionsChanged(
        _ positions: [DayPosition], newestDay: CalendarDay?, viewportHeight: Double
    ) {
        let newestStillVisible = -40.0
        let topEdge = 8.0
        if let newestDay,
            let newest = positions.first(where: { $0.day == newestDay }),
            newest.minY < viewportHeight, newest.minY > newestStillVisible
        {
            dayInView = newestDay
            return
        }
        let atTop = positions.filter { $0.minY <= topEdge }.max { $0.minY < $1.minY }
        dayInView = atTop?.day ?? positions.min { $0.minY < $1.minY }?.day
    }

    private static func oldestDay(
        ofBatchBefore day: CalendarDay?, in days: [Timeline.Day]
    ) -> CalendarDay? {
        lastDay(
            ofBatchAlong: days.prefix { candidate in day.map { candidate.day < $0 } ?? true }
                .reversed())
    }

    private static func newestDay(
        ofBatchFrom day: CalendarDay, in days: [Timeline.Day]
    ) -> CalendarDay? {
        lastDay(ofBatchAlong: days.drop { $0.day < day })
    }

    private static func lastDay(ofBatchAlong days: some Sequence<Timeline.Day>) -> CalendarDay? {
        let batchItemCount = 30
        var itemCount = 0
        var last: CalendarDay?
        for day in days {
            guard itemCount < batchItemCount else { break }
            itemCount += day.items.count
            last = day.day
        }
        return last
    }

    private mutating func listOlderDays(of days: [Timeline.Day]) {
        let listed = listedDays(of: days)
        guard let listedOldest = listed.first?.day,
            let oldest = Self.oldestDay(ofBatchBefore: listedOldest, in: days)
        else { return }
        oldestListedDay = oldest
        if let kept = listed.first(where: \.showsHeading)?.day {
            waitingInstructions.append(.scroll(to: .day(kept), animated: false))
        }
    }

    private mutating func listNewerDays(of days: [Timeline.Day]) {
        guard let newestListedDay,
            let next = days.first(where: { $0.day > newestListedDay })?.day
        else { return }
        self.newestListedDay = Self.newestDay(ofBatchFrom: next, in: days)
        listThroughNewestIfReached(in: days)
    }

    private mutating func listThroughNewestIfReached(in days: [Timeline.Day]) {
        guard let newestListedDay,
            !days.contains(where: { $0.day > newestListedDay && $0.showsHeading })
        else { return }
        self.newestListedDay = nil
    }

    private mutating func listNewestDays() {
        guard !listsNewestDay else { return }
        newestListedDay = nil
        oldestListedDay = nil
    }

    private mutating func list(_ day: CalendarDay, in days: [Timeline.Day]) {
        if let newestListedDay, day > newestListedDay {
            listNewestDays()
        }
        guard let listedOldest = listedDays(of: days).first?.day else { return }
        if let nearbyNewest = Self.newestDay(ofBatchFrom: day, in: days),
            nearbyNewest < listedOldest
        {
            oldestListedDay = day
            newestListedDay = nearbyNewest
            followsEnd = false
            return
        }
        oldestListedDay = min(listedOldest, day)
        if isFollowingAtEnd {
            landingDay = day
        }
    }

    // 遡っているときに追うと、そのあと中身が伸びたときに、読んでいる所がずれる（#510）
    private mutating func followAgainIfAtEnd() {
        if endPosition.isAtEnd && listsNewestDay {
            followsEnd = true
        }
    }

    private mutating func returnToEnd() {
        listNewestDays()
        followsEnd = true
        landingDay = nil
        landingOnChosenPlace = false
        waitingInstructions.append(.scroll(to: .end, animated: false))
    }

    private var isFollowingAtEnd: Bool {
        followsEnd && endPosition.isAtEnd
    }

    private var oldestListedDay: CalendarDay?
    private var newestListedDay: CalendarDay?
    private var landingDay: CalendarDay?
    private var landingOnChosenPlace = false
    private var startPosition = StartPosition.belowStart
    private var followsEnd = true
    private var endPosition = EndPosition.shown
    private var dayInView: CalendarDay?
}

extension TimelineViewport {
    public enum Instruction: Equatable, Sendable {
        case scroll(to: ScrollTarget, animated: Bool)
        case dismissKeyboard
        case closeDaySummary
    }

    public enum ScrollTarget: Equatable, Sendable {
        // いちばん新しい日の下端（余白の手前）に着くと、そのあと中身が伸びても追えない（#467）
        case end
        case day(CalendarDay)
        case item(Timeline.Item.ID)
        case goalSetupNoticeBottom(Timeline.Item.ID)
    }

    public struct DayPosition: Equatable, Sendable {
        public let day: CalendarDay
        public let minY: Double

        public init(day: CalendarDay, minY: Double) {
            self.day = day
            self.minY = minY
        }
    }

    public enum ScrollPhase: Equatable, Sendable {
        case idle
        case tracking
        case interacting
        case decelerating
        case animating
    }
}
