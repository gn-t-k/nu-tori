import Foundation

public enum QuantityFieldText {
    public static func text(_ quantity: Double) -> String {
        NutritionText.quantityNumber(quantity)
    }

    /// 打った文字を数として読む。地域の設定で数字のキーボードの小数点が「,」になるので、「.」と同じに読む。
    public static func value(typed text: String) -> Double? {
        var core = text.replacingOccurrences(of: ",", with: ".")
        if core.hasSuffix(".") { core.removeLast() }
        guard !core.isEmpty else { return nil }
        return Double(core)
    }
}
