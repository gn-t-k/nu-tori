public import Foundation

/// タイムラインの見える範囲を決める。並べる日の規則と、位置を動かす規則と、題と1日の丸の帯に出す日の規則を持つ。
/// 画面は SwiftUI から来る知らせを出来事として渡し、返った指示をすぐ実行し、待っている指示（`waitingInstructions`）を次に描いたあとで実行する。
/// 並べるのは新しいほうの日だけにして、遡ったら古い日を足す（`listedDays`）。全部の日を遅れて読む並び（LazyVStack）にすると、まだ描いていない日の高さが見積もりになり、日の高さがばらつくと、一番下がその見積もりの端（何も無い所）になって真っ白のまま残る。遅れて読まずに全部を並べると、記録が増えるほど開くのが遅くなる
/// 位置を動かす場面は、次の5つ。自分の操作の結果は見せ、ほかから来たもの（返事、知らせ、同期や取り込みで届いた記録）では読んでいる所から動かさない。
/// - 開く: 一番下から開く（画面が初めの位置を一番下にする）
/// - 追う: 一番下にいるあいだ、中身が伸びても（返事が伸びる、項目や日が足される）一番下に保つ。見える高さが変わったときも保つ（`visibleHeightChanged`）。指で触れたら止める。止まったとき（アプリが動かして着いたときを含む）は、そこが一番下なら追い、違えば止める。伸びる返事が無くなったときと、送り直したときも、一番下にいればまた追う。遡っているときは追わない。返事はほかから来たもので、送り直した吹き出しと返事は元の時刻の位置にあり、いちばん下には足されない（`followsSizeChanges`）
/// - 戻す: ユーザーがアプリの中でいちばん下に項目を足したら、遡っていても一番下へ連れていき、そこから追う（`daysChanged`）。選んだ写真を読んでいるあいだの仮のカードを出したときも同じ（`pickedPhotosLoadingStarted`）
/// - 着く: 選んだ所へ行く。日のまとめで選んだ日、帯の下の1行の知らせ、通知から開いた知らせか一番下（`dayChosen`・`landingRequested`）。並べていない日なら、その日まで並べてから行く
/// - 古い日を足す: 並べたいちばん古い日の上端まで遡って止まったら、その前の日を足し、見ていた日を上端に置き直す（`scrollPhaseChanged`）
public struct TimelineViewport: Equatable, Sendable {
    public init() {}

    /// 並べる日。開いたときは、新しいほうから1回に並べる分（`oldestDay(ofBatchBefore:in:)`）。そこから古いほうへは、遡ったときと、古い日へ着くときに足す
    public func listedDays(of days: [Timeline.Day]) -> ArraySlice<Timeline.Day> {
        let oldest = oldestListedDay ?? Self.oldestDay(ofBatchBefore: nil, in: days)
        return days.drop { day in oldest.map { day.day < $0 } ?? false }
    }

    /// 描く日。並べる日のうち、見出しを描く日（`Timeline.Day.showsHeading`）だけ。描かない日は区切りを置かず、前後の日を詰める。
    /// 区切りが無いので日の位置も届かず、題と1日の丸の帯にも出ない
    public func drawnDays(of days: [Timeline.Day]) -> [Timeline.Day] {
        listedDays(of: days).filter(\.showsHeading)
    }

    /// 次に描いたあとで実行する指示。並べる日を変えた・項目が足されたばかりで、行き先がまだ描かれていないので、すぐには動かせない。
    /// 画面は、変わったら `takeWaitingInstructions()` で受け取って実行する
    public private(set) var waitingInstructions: [Instruction] = []

    /// 中身が伸びたときに、一番下を追うか
    public var followsSizeChanges: Bool {
        followsEnd
    }

    /// 題と1日の丸の帯に出す日。日の位置は遅れて届き、開いた直後に下端へ動いたあとの位置が届かないことがあるので（#442）、一番下にいるかは下端の位置から決める
    /// - Parameter newestDay: いま描いているタイムラインのいちばん新しい日
    public func shownDay(newestDay: CalendarDay?) -> CalendarDay? {
        endPosition == .shown ? newestDay : dayInView ?? newestDay
    }

    /// 使う人が指で動かしているか（指を離したあとの惰性を含む）。アプリが動かしたとき（日を選んだ、一番下へ戻した）は false。
    /// 指で動かして日が変わったときだけ、触覚を鳴らすのに使う
    public private(set) var isMovedByHand = false

    // MARK: 出来事

    /// 描き直したので、待っていた指示を受け取る。受け取った指示は、もう待たない
    public mutating func takeWaitingInstructions() -> [Instruction] {
        defer { waitingInstructions = [] }
        return waitingInstructions
    }

    /// - Parameter days: いまのタイムラインの日の並び。上端で止まったら、ここから古い日を足す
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
            // 触っているあいだは追わない
            followsEnd = false
            landingDay = nil
            // 指に合わせて下げる形は、指がキーボードに届くまで下がらず、あいだに入力欄があるとふつうに動かしても届かない（#450）ので、動かし始めたら下げる
            return [.dismissKeyboard]
        case .idle:
            followsEnd = endPosition.isAtEnd
            landingOnChosenPlace = false
            // 下端ちょうどにいないと、中身が伸びても追えないので、使う人が入力欄の下に隠れた所で止めたら下端へ動かす（#469）。
            // アプリが動かして止まったとき（知らせのカードへ着いた、ここで下端へ動かした）は、着いた所に置く
            let releasedByUser = oldPhase == .interacting || oldPhase == .decelerating
            let stoppedUnderComposer = releasedByUser && endPosition == .underComposer
            // 何で動いたか（指、ステータスバーを押した、VoiceOver で送った）は問わず、動いて上端で止まったら古い日を足す。
            // 足さないのは、開いたときに届く「止まっていた → 止まった」だけ。まだ並べ終えておらず、上端にいるように見えることがある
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

    /// 見える高さが変わった（入力欄の行やキーボードが出入りした）。
    /// 画面の下端に合わせる位置（`followsSizeChanges`）は、高さが動きながら変わると保たれず、下端が入力欄の下に隠れたまま残る（#1143）
    /// 選んだ所へ着くあいだは、着く前の追う状態が残っていても動かさない
    public func visibleHeightChanged() -> [Instruction] {
        followsEnd && !landingOnChosenPlace ? [.scroll(to: .end, animated: false)] : []
    }

    public mutating func growingReplyChanged(isGrowing: Bool) {
        if !isGrowing {
            followAgainIfAtEnd()
        }
    }

    /// 開いて日の並びが届いた（`old` と `new` が同じ）、または、タイムラインの日の並びが変わった
    public mutating func daysChanged(
        from old: [Timeline.Day], to new: [Timeline.Day], now: Date
    ) -> [Instruction] {
        // 一番下にいるあいだは、新しい並びで数え直す（開いたあとに同期で届いた古い日を並べ、遡って足した日を片づける）。上の日が出入りしても、一番下からは見えない。
        // ただし、着く先の日は外さない。着くと決めてから動くまでは、まだ一番下にいる。
        // 遡っているあいだは、並べていた日のままにする。上の日が出入りすると、読んでいる所がずれる
        if isFollowingAtEnd {
            let recounted = Self.oldestDay(ofBatchBefore: nil, in: new)
            oldestListedDay = [recounted, landingDay].compactMap { $0 }.min()
        } else {
            oldestListedDay = listedDays(of: old).first?.day
        }
        guard Timeline.addsItemByUserAtEnd(from: old, to: new, now: now) else { return [] }
        returnToEnd()
        // 日のまとめを開いていても、足した項目を見せる
        return [.closeDaySummary]
    }

    /// 写真を選ぶ画面が閉じ、選んだ写真を読んでいるあいだの仮のカードを、タイムラインの一番下に出した
    public mutating func pickedPhotosLoadingStarted() {
        returnToEnd()
    }

    /// 文章を送り直した・会話として送り直した
    public mutating func textResent() {
        followAgainIfAtEnd()
    }

    /// 日のまとめで日を選んだ。見出しを描かない日は区切りを置かないので、その次の見出しを描く日の区切りに着き、後ろに無ければ一番下に着く
    public mutating func dayChosen(_ day: CalendarDay, in days: [Timeline.Day]) {
        guard let landing = days.first(where: { $0.day >= day && $0.showsHeading })?.day else {
            landingRequested(.end, in: days)
            return
        }
        list(landing, in: days)
        landingOnChosenPlace = true
        waitingInstructions.append(.scroll(to: .day(landing), animated: false))
    }

    /// 答えていない知らせの1行を押した、または記録忘れの通知を押して開いた（`reminderOpened`）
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

    /// 記録忘れの通知を押して開き、着き先が決まった。その日の知らせがあればその位置に、無ければ一番下に着く
    public mutating func reminderOpened(_ reminder: ReminderLanding, in timeline: Timeline)
        -> [Instruction]
    {
        landingRequested(timeline.landing(for: reminder), in: timeline.days)
        // 日のまとめを開いていても、着いた所を見せる
        return [.closeDaySummary]
    }

    /// 目標の設定のカードを広げた・ページを送った。カードの下端（塗ったボタン）が入力欄の上に見えるところまで送るので、上端に着く `landingRequested` とは分ける。
    /// カードの日が並んでいればすぐ送る。並んでいなければ、その日まで並べ、並んでから送る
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

    /// - Parameters:
    ///   - positions: 描かれている日の区切りの上端。見えている所の上端からの距離
    ///   - newestDay: いま描いているタイムラインのいちばん新しい日
    ///   - viewportHeight: 見えている所の高さ
    public mutating func dayPositionsChanged(
        _ positions: [DayPosition], newestDay: CalendarDay?, viewportHeight: Double
    ) {
        // 開いた位置は下端。いちばん新しい日が少し上にはみ出していても、その日を題にする
        let newestStillVisible = -40.0
        let topEdge = 8.0
        if let newestDay,
            let newest = positions.first(where: { $0.day == newestDay }),
            newest.minY < viewportHeight, newest.minY > newestStillVisible
        {
            dayInView = newestDay
            return
        }
        // 遡っているときは、上端にかかっている日
        let atTop = positions.filter { $0.minY <= topEdge }.max { $0.minY < $1.minY }
        dayInView = atTop?.day ?? positions.min { $0.minY < $1.minY }?.day
    }

    // MARK: 内部

    /// `day` の前の日から古いほうへ、1回に並べる分を数えた、いちばん古い日。`day` が nil なら、いちばん新しい日から数える。数える日が無ければ nil。
    /// 項目の数だけで数える。見出しを描かない日は区切りを置かないので、続いても画面は伸びず、数えずに越える。
    /// 越えた先の、見出しを描く日を必ず1日は含むので、遡って足した分が全部空の日で上端から動かず、次が足されない、ということは起きない
    private static func oldestDay(
        ofBatchBefore day: CalendarDay?, in days: [Timeline.Day]
    ) -> CalendarDay? {
        // 1回に並べる日の、項目の数の目安。画面の数倍になり、開くのが遅くならない数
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

    /// 並べたいちばん古い日の前の日を足す。足した分だけ中身が下へずれるので、足した日が並んでから、見ていた日（並べていた日のうち、見出しを描くいちばん古い日。描かない日は区切りが無く、そこへは動けない）を上端に置き直す。足す日が無ければ何もしない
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

    /// その日が並んでいなければ、その日まで並べる。一番下を追っているなら、着く先の日（`landingDay`）として持つ
    private mutating func list(_ day: CalendarDay, in days: [Timeline.Day]) {
        guard let listedOldest = listedDays(of: days).first?.day else { return }
        oldestListedDay = min(listedOldest, day)
        // 遡っているあいだは、並べていた日のままにする（`daysChanged`）ので、持たなくても外れない
        if isFollowingAtEnd {
            landingDay = day
        }
    }

    /// 一番下にいれば、また追う。遡っているときに追うと、そのあと中身が伸びたときに、読んでいる所がずれる（#510）
    private mutating func followAgainIfAtEnd() {
        if endPosition.isAtEnd {
            followsEnd = true
        }
    }

    /// 遡っていても一番下へ連れていき、そこから追う
    private mutating func returnToEnd() {
        followsEnd = true
        landingDay = nil
        landingOnChosenPlace = false
        // 足した項目は、並んでからでないと着けない
        waitingInstructions.append(.scroll(to: .end, animated: false))
    }

    /// 指で動かしている途中は、一番下でも、並べる日を数え直さない
    private var isFollowingAtEnd: Bool {
        followsEnd && endPosition.isAtEnd
    }

    /// 並べたいちばん古い日。開いて日の並びが届くまでは決めず、そのつど数える
    private var oldestListedDay: CalendarDay?
    /// 一番下から着く先の日。一番下が画面の外に出るか、指で触れるか、一番下へ連れていくまで持つ
    private var landingDay: CalendarDay?
    /// 選んだ所（日・知らせのカード・目標の設定のカード）へ着くと決めてから、止まるか一番下へ連れていくまで
    private var landingOnChosenPlace = false
    private var startPosition = StartPosition.belowStart
    /// 追うか。立てる場面と下ろす場面は、型のコメントの「追う」と「戻す」
    private var followsEnd = true
    private var endPosition = EndPosition.shown
    /// 日の位置から決めた、見えている日
    private var dayInView: CalendarDay?
}

extension TimelineViewport {
    public enum Instruction: Equatable, Sendable {
        case scroll(to: ScrollTarget, animated: Bool)
        case dismissKeyboard
        /// 日のまとめを開いていれば閉じる
        case closeDaySummary
    }

    public enum ScrollTarget: Equatable, Sendable {
        /// 下の余白まで含めた、中身全体の下端。いちばん新しい日の下端（余白の手前）に着くと、そのあと中身が伸びても追えない（#467）
        case end
        /// その日の区切りの上端
        case day(CalendarDay)
        /// そのカードの上端
        case item(Timeline.Item.ID)
        /// 目標の設定のカードの下端。画面は、送る前に目標の設定が開いていて同じカードかを確かめる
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

    /// SwiftUI の ScrollPhase の写し
    public enum ScrollPhase: Equatable, Sendable {
        case idle
        case tracking
        case interacting
        case decelerating
        case animating
    }
}
