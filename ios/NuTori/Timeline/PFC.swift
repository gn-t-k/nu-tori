import NuToriAPI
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

    func length(in fractions: DayIntake.WidthFractions) -> Double {
        switch self {
        case .protein: fractions.protein
        case .fat: fractions.fat
        case .carbohydrate: fractions.carbohydrate
        }
    }

    func macro(in macros: DayIntake.Macros) -> DayIntake.Macro {
        switch self {
        case .protein: macros.protein
        case .fat: macros.fat
        case .carbohydrate: macros.carbohydrate
        }
    }

    func macro(in average: TwoWeekAverage) -> TwoWeekAverage.Macro {
        switch self {
        case .protein: average.protein
        case .fat: average.fat
        case .carbohydrate: average.carbohydrate
        }
    }

    func macro(in macros: TodayGlance.Macros) -> TodayGlance.Macro {
        switch self {
        case .protein: macros.protein
        case .fat: macros.fat
        case .carbohydrate: macros.carbohydrate
        }
    }

    func againstGuide(in day: DayAgainstGuide) -> EatenAgainstGuide {
        switch self {
        case .protein: day.protein
        case .fat: day.fat
        case .carbohydrate: day.carbohydrate
        }
    }

    func grams(in dailyGuide: DailyGuidePlan) -> Int {
        switch self {
        case .protein: dailyGuide.proteinGrams
        case .fat: dailyGuide.fatGrams
        case .carbohydrate: dailyGuide.carbohydrateGrams
        }
    }

    var key: some View {
        ColorKey(color: color)
    }
}

struct ColorKey: View {
    let color: Color

    var body: some View {
        RoundedRectangle(cornerRadius: 2)
            .fill(color)
            .frame(width: 9, height: 9)
            .accessibilityHidden(true)
    }
}
