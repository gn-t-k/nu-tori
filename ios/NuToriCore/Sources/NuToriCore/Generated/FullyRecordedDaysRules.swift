// shared/fully-recorded-days.json から書き出した。直すときは JSON を直し、scripts/check ios --fix で書き出し直す

/// 食事を全部書けた日の見分けの係数
enum FullyRecordedDaysRules {
    /// いつもの食事を知るために比べる、見分ける週の次の月曜からさかのぼる日数
    static let comparedDaysBefore = 28
    /// 記録のある日がこの数に満たなければ、少ない日も外さない
    static let minimumDaysToExclude = 7
    /// いつもの食事とみなすのに要る、その時間帯に記録のある日の数
    static let minimumDaysToLearn = 3
}
