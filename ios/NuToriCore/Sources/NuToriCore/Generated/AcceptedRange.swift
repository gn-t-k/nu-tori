// shared/accepted-ranges.json から書き出した。直すときは JSON を直し、scripts/check ios --fix で書き出し直す

public enum AcceptedRange {
    case ageYears
    case bodyFatPercentage
    case dishNameTrimmedLength
    case dishQuantity
    case enteredNutrientAmount
    case heightCentimeters
    case ingredientAmountTrimmedLength
    case ingredientNameTrimmedLength
    case ingredientQuantity
    case ingredientUnitTrimmedLength
    case mealPhotoCount
    case mealUtcOffsetSeconds
    case personalNoteBodyTrimmedLength
    case personalNoteCount
    case personalNoteTotalLength
    case readDishIngredientCount
    case readFoodGrams
    case sentTextBodyTrimmedLength
    case usualDishMealDishCount
    case weightKilograms

    public var bounds: AcceptedBounds {
        switch self {
        case .ageYears:
            AcceptedBounds(
                lowerBound: 10.0, includesLowerBound: true, upperBound: 120.0)
        case .bodyFatPercentage:
            AcceptedBounds(
                lowerBound: 1.0, includesLowerBound: true, upperBound: 75.0)
        case .dishNameTrimmedLength:
            AcceptedBounds(
                lowerBound: 1.0, includesLowerBound: true, upperBound: 100.0)
        case .dishQuantity:
            AcceptedBounds(
                lowerBound: 0.0, includesLowerBound: false, upperBound: .infinity)
        case .enteredNutrientAmount:
            AcceptedBounds(
                lowerBound: 0.0, includesLowerBound: true, upperBound: .infinity)
        case .heightCentimeters:
            AcceptedBounds(
                lowerBound: 100.0, includesLowerBound: true, upperBound: 250.0)
        case .ingredientAmountTrimmedLength:
            AcceptedBounds(
                lowerBound: 1.0, includesLowerBound: true, upperBound: 50.0)
        case .ingredientNameTrimmedLength:
            AcceptedBounds(
                lowerBound: 1.0, includesLowerBound: true, upperBound: 100.0)
        case .ingredientQuantity:
            AcceptedBounds(
                lowerBound: 0.0, includesLowerBound: false, upperBound: .infinity)
        case .ingredientUnitTrimmedLength:
            AcceptedBounds(
                lowerBound: 1.0, includesLowerBound: true, upperBound: 100.0)
        case .mealPhotoCount:
            AcceptedBounds(
                lowerBound: 1.0, includesLowerBound: true, upperBound: 4.0)
        case .mealUtcOffsetSeconds:
            AcceptedBounds(
                lowerBound: -43200.0, includesLowerBound: true, upperBound: 50400.0)
        case .personalNoteBodyTrimmedLength:
            AcceptedBounds(
                lowerBound: 1.0, includesLowerBound: true, upperBound: 500.0)
        case .personalNoteCount:
            AcceptedBounds(
                lowerBound: 0.0, includesLowerBound: true, upperBound: 50.0)
        case .personalNoteTotalLength:
            AcceptedBounds(
                lowerBound: 0.0, includesLowerBound: true, upperBound: 5000.0)
        case .readDishIngredientCount:
            AcceptedBounds(
                lowerBound: 1.0, includesLowerBound: true, upperBound: 50.0)
        case .readFoodGrams:
            AcceptedBounds(
                lowerBound: 0.0, includesLowerBound: false, upperBound: 10000.0)
        case .sentTextBodyTrimmedLength:
            AcceptedBounds(
                lowerBound: 1.0, includesLowerBound: true, upperBound: 500.0)
        case .usualDishMealDishCount:
            AcceptedBounds(
                lowerBound: 1.0, includesLowerBound: true, upperBound: 20.0)
        case .weightKilograms:
            AcceptedBounds(
                lowerBound: 20.0, includesLowerBound: true, upperBound: 300.0)
        }
    }
}

/// 下限を含むかは範囲ごとに決まる。上限は含み、無い範囲では無限大
public struct AcceptedBounds: Sendable {
    public let lowerBound: Double
    public let includesLowerBound: Bool
    public let upperBound: Double

    public func contains(_ value: Double) -> Bool {
        (includesLowerBound ? lowerBound <= value : lowerBound < value) && value <= upperBound
    }
}
