#if DEBUG
    import NuToriAPI

    nonisolated enum ListingSampleMicronutrients {
        static func of(_ source: SyncedIngredient.NutrientSource) -> [String: Double] {
            guard case .foodComposition(let foodNumber) = source else { return [:] }
            return foodCompositionPer100Grams[foodNumber] ?? [:]
        }

        private static let foodCompositionPer100Grams: [String: [String: Double]] = [
            "01088": micronutrients(
                fiber: 1.5, salt: 0, calcium: 3, iron: 0.1, zinc: 0.6, potassium: 29, magnesium: 7,
                vitaminA: 0, vitaminB1: 0.02, vitaminB2: 0.01, vitaminC: 0, vitaminD: 0),
            "02020": micronutrients(
                fiber: 3.1, salt: 0, calcium: 4, iron: 0.8, zinc: 0.4, potassium: 660,
                magnesium: 35, vitaminA: 0, vitaminB1: 0.12, vitaminB2: 0.06, vitaminC: 40,
                vitaminD: 0),
            "06153": micronutrients(
                fiber: 1.5, salt: 0, calcium: 17, iron: 0.3, zinc: 0.2, potassium: 150,
                magnesium: 9, vitaminA: 0, vitaminB1: 0.04, vitaminB2: 0.01, vitaminC: 7,
                vitaminD: 0),
            "06214": micronutrients(
                fiber: 2.8, salt: 0.1, calcium: 24, iron: 0.2, zinc: 0.2, potassium: 300,
                magnesium: 9, vitaminA: 630, vitaminB1: 0.04, vitaminB2: 0.03, vitaminC: 4,
                vitaminD: 0),
            "09004": micronutrients(
                fiber: 36, salt: 1.3, calcium: 280, iron: 11, zinc: 3.6, potassium: 2400,
                magnesium: 300, vitaminA: 2300, vitaminB1: 0.69, vitaminB2: 2.33, vitaminC: 210,
                vitaminD: 0),
            "11115": micronutrients(
                fiber: 0, salt: 0.1, calcium: 4, iron: 0.5, zinc: 2.7, potassium: 320,
                magnesium: 21, vitaminA: 5, vitaminB1: 0.66, vitaminB2: 0.23, vitaminC: 2,
                vitaminD: 0.2),
            "11221": micronutrients(
                fiber: 0, salt: 0.2, calcium: 5, iron: 0.6, zinc: 1.6, potassium: 290,
                magnesium: 21, vitaminA: 40, vitaminB1: 0.1, vitaminB2: 0.15, vitaminC: 3,
                vitaminD: 0.4),
            "11289": micronutrients(
                fiber: 0.8, salt: 2.5, calcium: 11, iron: 1, zinc: 2.1, potassium: 430,
                magnesium: 32, vitaminA: 28, vitaminB1: 0.12, vitaminB2: 0.23, vitaminC: 2,
                vitaminD: 0.2),
            "12004": micronutrients(
                fiber: 0, salt: 0.4, calcium: 46, iron: 1.5, zinc: 1.1, potassium: 130,
                magnesium: 10, vitaminA: 210, vitaminB1: 0.06, vitaminB2: 0.37, vitaminC: 0,
                vitaminD: 3.8),
            "14006": micronutrients(
                fiber: 0, salt: 0, calcium: 0, iron: 0, zinc: 0, potassium: 0, magnesium: 0,
                vitaminA: 0, vitaminB1: 0, vitaminB2: 0, vitaminC: 0, vitaminD: 0),
            "15116": micronutrients(
                fiber: 3.9, salt: 0.2, calcium: 240, iron: 2.4, zinc: 1.6, potassium: 440,
                magnesium: 74, vitaminA: 66, vitaminB1: 0.19, vitaminB2: 0.41, vitaminC: 0,
                vitaminD: 1),
            "16006": micronutrients(
                fiber: 0, salt: 0, calcium: 3, iron: 0, zinc: 0, potassium: 34, magnesium: 7,
                vitaminA: 0, vitaminB1: 0, vitaminB2: 0.02, vitaminC: 0, vitaminD: 0),
            "16037": micronutrients(
                fiber: nil, salt: 0, calcium: 3, iron: 0.2, zinc: 0, potassium: 27, magnesium: 2,
                vitaminA: 0, vitaminB1: 0, vitaminB2: 0.05, vitaminC: 6, vitaminD: 0),
            "17051": micronutrients(
                fiber: 6.4, salt: 10.6, calcium: 90, iron: 3.5, zinc: 0.5, potassium: 320,
                magnesium: 31, vitaminA: 6, vitaminB1: 0.09, vitaminB2: 0.06, vitaminC: 0,
                vitaminD: 0),
            "17125": micronutrients(
                fiber: 3.5, salt: 33.8, calcium: 72, iron: 2.1, zinc: 0.9, potassium: 560,
                magnesium: 55, vitaminA: 180, vitaminB1: 0.16, vitaminB2: 0.29, vitaminC: 12,
                vitaminD: 8.3),
            "18002": micronutrients(
                fiber: 1.5, salt: 1.2, calcium: 22, iron: 0.6, zinc: 0.6, potassium: 170,
                magnesium: 16, vitaminA: 10, vitaminB1: 0.14, vitaminB2: 0.07, vitaminC: 4,
                vitaminD: 0.1),
        ]

        private static func micronutrients(
            fiber: Double?, salt: Double, calcium: Double, iron: Double, zinc: Double,
            potassium: Double, magnesium: Double, vitaminA: Double, vitaminB1: Double,
            vitaminB2: Double, vitaminC: Double, vitaminD: Double
        ) -> [String: Double] {
            [
                "fiber_g": fiber,
                "salt_equivalent_g": salt,
                "calcium_mg": calcium,
                "iron_mg": iron,
                "zinc_mg": zinc,
                "potassium_mg": potassium,
                "magnesium_mg": magnesium,
                "vitamin_a_ug": vitaminA,
                "vitamin_b1_mg": vitaminB1,
                "vitamin_b2_mg": vitaminB2,
                "vitamin_c_mg": vitaminC,
                "vitamin_d_ug": vitaminD,
            ].compactMapValues(\.self)
        }
    }
#endif
