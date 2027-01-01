// shared/daily-guide-band.json から書き出した。直すときは JSON を直し、scripts/check ios --fix で書き出し直す

/// 食べた kcal を「目安どおり」とみなす、1日の目安のまわりの幅
public enum DailyGuideBand {
    /// 1日の目安からの幅（±%、両端を含む）
    public static let percent = 10
    /// 1日の目安の下限。幅の下の端も、目安がこれより低い日を除いて、これを割らない
    public static let minimumEnergyKilocalories = 1200
}
