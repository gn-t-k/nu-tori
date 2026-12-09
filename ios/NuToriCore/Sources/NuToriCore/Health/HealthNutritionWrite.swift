public import Foundation

/// ヘルスケアに書く、料理1つ分の食品の組。同じ同期 ID で書くと、版が大きいほうで置き換わる
public struct HealthNutritionWrite: Sendable, Equatable {
    public let syncId: UUID
    public let syncVersion: Int
    public let foodName: String
    public let instant: Date
    public let timeZoneName: String
    public let values: [Value]

    public struct Value: Sendable, Equatable {
        public let nutrient: HealthNutrient
        public let amount: Double

        public init(nutrient: HealthNutrient, amount: Double) {
            self.nutrient = nutrient
            self.amount = amount
        }
    }

    public init(
        syncId: UUID,
        syncVersion: Int,
        foodName: String,
        instant: Date,
        timeZoneName: String,
        values: [Value]
    ) {
        self.syncId = syncId
        self.syncVersion = syncVersion
        self.foodName = foodName
        self.instant = instant
        self.timeZoneName = timeZoneName
        self.values = values
    }

    public init?(dish contents: DishContents, of meal: Meal, authorized: Set<HealthNutrient>) {
        let values = HealthNutrient.allCases.compactMap { nutrient -> Value? in
            guard authorized.contains(nutrient),
                let shown = contents.totals[nutrient.source].value
            else {
                return nil
            }
            return Value(nutrient: nutrient, amount: nutrient.writtenAmount(fromShown: shown))
        }
        guard !values.isEmpty else { return nil }
        self.init(
            syncId: contents.dish.id,
            syncVersion: contents.dish.version,
            foodName: contents.dish.name,
            instant: meal.eatenAt,
            timeZoneName: Self.timeZoneName(utcOffsetSeconds: meal.eatenUtcOffsetSeconds),
            values: values
        )
    }

    public static func timeZoneName(utcOffsetSeconds: Int) -> String {
        let minutes = abs(utcOffsetSeconds) / 60
        guard minutes > 0 else { return "GMT" }
        let sign = utcOffsetSeconds < 0 ? "-" : "+"
        return "GMT\(sign)\(twoDigits(minutes / 60))\(twoDigits(minutes % 60))"
    }

    private static func twoDigits(_ value: Int) -> String {
        value < 10 ? "0\(value)" : "\(value)"
    }
}
