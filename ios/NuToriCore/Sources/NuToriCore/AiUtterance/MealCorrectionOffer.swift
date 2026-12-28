import Foundation
public import NuToriAPI

public struct MealCorrectionOffer: Hashable, Sendable {
    public let lines: [Line]

    public init?(lines: [Line]) {
        guard !lines.isEmpty else { return nil }
        self.lines = lines
    }

    public var isApplied: Bool { lines.allSatisfy(\.isApplied) }

    public var applicableCorrections: [MealCorrection] {
        lines.filter { !$0.isApplied }.map(\.correction)
    }

    public struct Line: Hashable, Sendable {
        public let correction: MealCorrection
        public let dishNameOfIngredient: String?
        public let isApplied: Bool

        public init(correction: MealCorrection, dishNameOfIngredient: String?, isApplied: Bool) {
            self.correction = correction
            self.dishNameOfIngredient = dishNameOfIngredient
            self.isApplied = isApplied
        }

        public var text: String {
            switch correction {
            case .dishQuantity(_, let name, let change),
                .ingredientQuantity(_, let name, let change):
                "\(name)  \(change.fromText) → \(change.toText)"
            case .dishName(_, let name, let toName): "\(name) → \(toName)"
            case .dishDeletion(_, let name), .ingredientDeletion(_, let name): "\(name) を消す"
            }
        }

        public var spokenText: String {
            let correctionText =
                switch correction {
                case .dishQuantity(_, let name, let change),
                    .ingredientQuantity(_, let name, let change):
                    "\(name)を\(change.fromText)から\(change.toText)に直す"
                case .dishName(_, let name, let toName): "\(name)を\(toName)に直す"
                case .dishDeletion(_, let name), .ingredientDeletion(_, let name): "\(name)を消す"
                }
            return dishNameOfIngredient.map { "\($0)の\(correctionText)" } ?? correctionText
        }
    }
}

extension MealCorrection.QuantityChange {
    fileprivate var fromText: String { NutritionText.quantity(from, unit: unit) }
    fileprivate var toText: String { NutritionText.quantity(to, unit: unit) }
}
