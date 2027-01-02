// shared/adult-dietary-reference-intakes.json から書き出した。直すときは JSON を直し、scripts/check ios --fix で書き出し直す

/// 国の基準の、大人の男性と女性の1日の量（厚生労働省「日本人の食事摂取基準（2025年版）」）
public struct AdultReferenceIntake: Hashable, Sendable {
    public let male: String
    public let female: String

    static let ofNutrients: [Nutrient: AdultReferenceIntake] = [
        .biotinUg: AdultReferenceIntake(
            male: "50 µg", female: "50 µg"),
        .calciumMg: AdultReferenceIntake(
            male: "750〜800 mg", female: "600〜650 mg"),
        .chromiumUg: AdultReferenceIntake(
            male: "10 µg", female: "10 µg"),
        .copperMg: AdultReferenceIntake(
            male: "0.8〜0.9 mg", female: "0.7 mg"),
        .fiberG: AdultReferenceIntake(
            male: "20〜22 g 以上", female: "17〜18 g 以上"),
        .folateUg: AdultReferenceIntake(
            male: "240 µg", female: "240 µg"),
        .iodineUg: AdultReferenceIntake(
            male: "140 µg", female: "140 µg"),
        .ironMg: AdultReferenceIntake(
            male: "6.5〜7.5 mg", female: "月経のある人 10.0〜10.5 mg、無い人 5.5〜6.0 mg"),
        .magnesiumMg: AdultReferenceIntake(
            male: "330〜380 mg", female: "270〜290 mg"),
        .manganeseMg: AdultReferenceIntake(
            male: "3.5 mg", female: "3.0 mg"),
        .molybdenumUg: AdultReferenceIntake(
            male: "25〜30 µg", female: "25 µg"),
        .pantothenicAcidMg: AdultReferenceIntake(
            male: "6 mg", female: "5 mg"),
        .phosphorusMg: AdultReferenceIntake(
            male: "1000 mg", female: "800 mg"),
        .potassiumMg: AdultReferenceIntake(
            male: "3000 mg 以上", female: "2600 mg 以上"),
        .saltEquivalentG: AdultReferenceIntake(
            male: "7.5 g 未満", female: "6.5 g 未満"),
        .seleniumUg: AdultReferenceIntake(
            male: "30〜35 µg", female: "25 µg"),
        .vitaminAUg: AdultReferenceIntake(
            male: "800〜900 µg", female: "650〜700 µg"),
        .vitaminB12Ug: AdultReferenceIntake(
            male: "4.0 µg", female: "4.0 µg"),
        .vitaminB1Mg: AdultReferenceIntake(
            male: "1.0〜1.2 mg", female: "0.7〜0.9 mg"),
        .vitaminB2Mg: AdultReferenceIntake(
            male: "1.4〜1.7 mg", female: "1.1〜1.2 mg"),
        .vitaminB6Mg: AdultReferenceIntake(
            male: "1.4〜1.5 mg", female: "1.2 mg"),
        .vitaminCMg: AdultReferenceIntake(
            male: "100 mg", female: "100 mg"),
        .vitaminDUg: AdultReferenceIntake(
            male: "9.0 µg", female: "9.0 µg"),
        .vitaminEMg: AdultReferenceIntake(
            male: "6.5〜7.5 mg", female: "5.0〜7.0 mg"),
        .vitaminKUg: AdultReferenceIntake(
            male: "150 µg", female: "150 µg"),
        .zincMg: AdultReferenceIntake(
            male: "9.0〜9.5 mg", female: "7.0〜8.0 mg"),
    ]
}
