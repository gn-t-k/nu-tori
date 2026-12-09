public import Foundation

public struct TimelineViewport: Equatable, Sendable {
    public init() {}

    public func listedDays(of days: [Timeline.Day]) -> ArraySlice<Timeline.Day> {
        let oldest = oldestListedDay ?? Self.oldestDay(ofBatchBefore: nil, in: days)
        return days.drop { day in oldest.map { day.day < $0 } ?? false }
    }

    public func drawnDays(of days: [Timeline.Day]) -> [Timeline.Day] {
        listedDays(of: days).filter(\.showsHeading)
    }

    public private(set) var waitingInstructions: [Instruction] = []

    public var followsSizeChanges: Bool {
        followsEnd
    }

    public func shownDay(newestDay: CalendarDay?) -> CalendarDay? {
        endPosition == .shown ? newestDay : dayInView ?? newestDay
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
            return [.dismissKeyboard]
        case .idle:
            followsEnd = endPosition.isAtEnd
            landingOnChosenPlace = false
            let releasedByUser = oldPhase == .interacting || oldPhase == .decelerating
            let stoppedUnderComposer = releasedByUser && endPosition == .underComposer
            let stoppedAtStart = oldPhase != .idle && startPosition == .atStart
            if stoppedAtStart {
                listOlderDays(of: days)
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

    public func visibleHeightChanged() -> [Instruction] {
        followsEnd && !landingOnChosenPlace ? [.scroll(to: .end, animated: false)] : []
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
        guard Timeline.addsItemByUserAtEnd(from: old, to: new, now: now) else { return [] }
        returnToEnd()
        return [.closeDaySummary]
    }

    public mutating func pickedPhotosLoadingStarted() {
        returnToEnd()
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
        let batchItemCount = 30
        let olderDays = days.prefix { candidate in day.map { candidate.day < $0 } ?? true }
        var itemCount = 0
        var oldest: CalendarDay?
        for olderDay in olderDays.reversed() {
            guard itemCount < batchItemCount else { break }
            itemCount += olderDay.items.count
            oldest = olderDay.day
        }
        return oldest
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

    private mutating func list(_ day: CalendarDay, in days: [Timeline.Day]) {
        guard let listedOldest = listedDays(of: days).first?.day else { return }
        oldestListedDay = min(listedOldest, day)
        if isFollowingAtEnd {
            landingDay = day
        }
    }

    private mutating func followAgainIfAtEnd() {
        if endPosition.isAtEnd {
            followsEnd = true
        }
    }

    private mutating func returnToEnd() {
        followsEnd = true
        landingDay = nil
        landingOnChosenPlace = false
        waitingInstructions.append(.scroll(to: .end, animated: false))
    }

    private var isFollowingAtEnd: Bool {
        followsEnd && endPosition.isAtEnd
    }

    private var oldestListedDay: CalendarDay?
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
