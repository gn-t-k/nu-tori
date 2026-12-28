import NuToriCore
import SwiftUI

enum PFC: CaseIterable {
    case protein
    case fat
    case carbohydrate

    var nutrient: Nutrient {
        switch self {
        case .protein: .proteinG
        case .fat: .fatG
        case .carbohydrate: .carbohydrateG
        }
    }

    var letter: String {
        switch self {
        case .protein: "P"
        case .fat: "F"
        case .carbohydrate: "C"
        }
    }

    var name: String {
        switch self {
        case .protein: "たんぱく質"
        case .fat: "脂質"
        case .carbohydrate: "炭水化物"
        }
    }

    var color: Color {
        switch self {
        case .protein: Color("Protein")
        case .fat: Color("Fat")
        case .carbohydrate: Color("Carbohydrate")
        }
    }

    func length(in arcs: DayRing.Arcs) -> Double {
        switch self {
        case .protein: arcs.protein
        case .fat: arcs.fat
        case .carbohydrate: arcs.carbohydrate
        }
    }

    func length(in segments: DayIntake.Segments) -> Double {
        switch self {
        case .protein: segments.protein
        case .fat: segments.fat
        case .carbohydrate: segments.carbohydrate
        }
    }

    func grams(in dailyGuide: DailyGuide) -> Int {
        switch self {
        case .protein: dailyGuide.proteinGrams
        case .fat: dailyGuide.fatGrams
        case .carbohydrate: dailyGuide.carbohydrateGrams
        }
    }

    var key: some View {
        RoundedRectangle(cornerRadius: 2)
            .fill(color)
            .frame(width: 9, height: 9)
            .accessibilityHidden(true)
    }
}
