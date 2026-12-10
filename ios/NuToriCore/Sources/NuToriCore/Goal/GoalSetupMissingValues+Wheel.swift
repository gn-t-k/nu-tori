extension GoalSetupMissingValues {
    public static let heightChoices = wholeNumbers(in: AcceptedRange.heightCentimeters.bounds)

    public static let weightWholeChoices =
        acceptedWeightTenths.lowerBound / 10...acceptedWeightTenths.upperBound / 10

    public static func weightTenthChoices(whole: Int) -> ClosedRange<Int> {
        max(
            0, acceptedWeightTenths.lowerBound - whole * 10)...min(
                9, acceptedWeightTenths.upperBound - whole * 10)
    }

    public static func weightTenths(whole: Int, tenth: Int) -> Int {
        let tenths = weightTenthChoices(whole: whole)
        return whole * 10 + min(max(tenth, tenths.lowerBound), tenths.upperBound)
    }

    public static func weightTenths(kilograms: Double) -> Int {
        Int((kilograms * 10).rounded())
    }

    public static func weightKilograms(tenths: Int) -> Double {
        Double(tenths) / 10
    }

    public static func weightWhole(tenths: Int) -> Int {
        tenths / 10
    }

    public static func weightTenth(tenths: Int) -> Int {
        tenths % 10
    }

    public static let initialHeightCentimeters = 170
    public static let initialWeightKilograms = 65.0

    public var initialBirthYear: Int {
        min(max(1990, selectableBirthYears.lowerBound), selectableBirthYears.upperBound)
    }

    private static let acceptedWeightTenths = wholeNumbers(
        in: AcceptedRange.weightKilograms.bounds, scale: 10)

    private static func wholeNumbers(in bounds: AcceptedBounds, scale: Double = 1)
        -> ClosedRange<Int>
    {
        let lower = (bounds.lowerBound * scale).rounded(.up)
        let lowest = Int(bounds.contains(lower / scale) ? lower : lower + 1)
        return lowest...Int((bounds.upperBound * scale).rounded(.down))
    }
}
