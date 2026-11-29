import XCTest

/// UI テストでアプリの時計を止める時刻。起動の値 `UI_TEST_NOW` で渡し、アプリのタイムゾーン（`TZ`）の時計の時刻として読ませる。
/// 開いた時刻でテストの結果が変わらないよう、どの UI テストもどれかに止める
enum UITestNow {
    /// 体重の知らせの時刻（いつもの時刻が届いていなければ 8:00）より前の朝。知らせは出ない
    case morningBeforeNotice
    /// 体重の知らせの時刻を過ぎた朝。今日の体重記録が無ければ知らせが出る
    case morningAfterNotice
    /// 見本の人（`ListingScene`）の水曜の朝。撮る画面の状態の表示（9:41）とそろえる
    case listingSampleWednesday
    /// 見本の人の、2回めの見直しをした月曜の、体重を量る 7:00 より前の朝。なぜこの時刻かは `ListingScene.launch()`
    case listingSampleMondayBeforeWeighing
    /// 見本の人が目標を立てる月曜（使い始めた日）。撮る画面の状態の表示（9:41）とそろえる
    case listingSampleGoalSetupDay
    /// 渡した時刻。端末の今のタイムゾーンの時計の時刻として渡すので、TZ を渡さない UI テストで使う。
    /// 回すたびに端末に残る記録（ヘルスケアなど）を、回ごとに見分けるときに使う
    case at(Date)

    /// `UI_TEST_NOW` の値
    var launchValue: String {
        switch self {
        case .morningBeforeNotice: "2026-10-05T06:30"
        case .morningAfterNotice: "2026-10-05T09:00"
        case .listingSampleWednesday: "2026-01-21T09:41"
        case .listingSampleMondayBeforeWeighing: "2026-01-19T06:30"
        case .listingSampleGoalSetupDay: "2026-01-05T09:41"
        case .at(let date): Self.launchValueFormatter(in: .current).string(from: date)
        }
    }

    /// 止めた時刻を、そのタイムゾーンの時刻として読む。テストの側で、アプリと同じ「今日」を数えるため。
    /// アプリの側の `DeviceClock.frozen(atLaunchValue:in:elapsed:)` と同じ形で読む
    func date(in timeZone: TimeZone) throws -> Date {
        try XCTUnwrap(Self.launchValueFormatter(in: timeZone).date(from: launchValue))
    }

    /// `UI_TEST_NOW` の値の形（そのタイムゾーンの時計の時刻）
    private static func launchValueFormatter(in timeZone: TimeZone) -> DateFormatter {
        let formatter = DateFormatter()
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.timeZone = timeZone
        formatter.dateFormat = "yyyy-MM-dd'T'HH:mm"
        return formatter
    }
}
