import NuToriCore
import SwiftUI

enum IntakeBarPart: Hashable {
    case macro(PFC)
    case unknown

    static let macros = PFC.allCases.map(Self.macro)
    static let all = macros + [.unknown]

    var letter: String {
        switch self {
        case .macro(let pfc): pfc.letter
        case .unknown: "不明"
        }
    }

    var color: Color {
        switch self {
        case .macro(let pfc): pfc.color
        case .unknown: Color(.systemGray)
        }
    }

    func length(in fractions: DayIntake.WidthFractions) -> Double {
        switch self {
        case .macro(.protein): fractions.protein
        case .macro(.fat): fractions.fat
        case .macro(.carbohydrate): fractions.carbohydrate
        case .unknown: fractions.unknown
        }
    }
}
