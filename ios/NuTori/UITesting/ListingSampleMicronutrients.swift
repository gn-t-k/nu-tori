#if DEBUG
    import NuToriAPI

    // 値は成分表（`server/src/domain/food-composition/food-composition-table.json`）の食品番号の可食部 100 g あたり
    nonisolated enum ListingSampleMicronutrients {
        static func of(_ source: SyncedIngredient.NutrientSource) -> [String: Double] {
            guard case .foodComposition(let foodNumber) = source else { return [:] }
            return table[foodNumber] ?? [:]
        }

        private static let keys = [
            "fiber_g", "salt_equivalent_g", "calcium_mg", "iron_mg", "zinc_mg", "potassium_mg",
            "magnesium_mg", "vitamin_a_ug", "vitamin_b1_mg", "vitamin_b2_mg", "vitamin_c_mg",
            "vitamin_d_ug",
        ]

        private static let table: [String: [String: Double]] = [
            "01088": micronutrients(1.5, 0, 3, 0.1, 0.6, 29, 7, 0, 0.02, 0.01, 0, 0),
            "02020": micronutrients(3.1, 0, 4, 0.8, 0.4, 660, 35, 0, 0.12, 0.06, 40, 0),
            "06153": micronutrients(1.5, 0, 17, 0.3, 0.2, 150, 9, 0, 0.04, 0.01, 7, 0),
            "06214": micronutrients(2.8, 0.1, 24, 0.2, 0.2, 300, 9, 630, 0.04, 0.03, 4, 0),
            "09004": micronutrients(36, 1.3, 280, 11, 3.6, 2400, 300, 2300, 0.69, 2.33, 210, 0),
            "11115": micronutrients(0, 0.1, 4, 0.5, 2.7, 320, 21, 5, 0.66, 0.23, 2, 0.2),
            "11221": micronutrients(0, 0.2, 5, 0.6, 1.6, 290, 21, 40, 0.1, 0.15, 3, 0.4),
            "11289": micronutrients(0.8, 2.5, 11, 1, 2.1, 430, 32, 28, 0.12, 0.23, 2, 0.2),
            "12004": micronutrients(0, 0.4, 46, 1.5, 1.1, 130, 10, 210, 0.06, 0.37, 0, 3.8),
            "14006": micronutrients(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0),
            "15116": micronutrients(3.9, 0.2, 240, 2.4, 1.6, 440, 74, 66, 0.19, 0.41, 0, 1),
            "16006": micronutrients(0, 0, 3, 0, 0, 34, 7, 0, 0, 0.02, 0, 0),
            "16037": micronutrients(nil, 0, 3, 0.2, 0, 27, 2, 0, 0, 0.05, 6, 0),
            "17051": micronutrients(6.4, 10.6, 90, 3.5, 0.5, 320, 31, 6, 0.09, 0.06, 0, 0),
            "17125": micronutrients(3.5, 33.8, 72, 2.1, 0.9, 560, 55, 180, 0.16, 0.29, 12, 8.3),
            "18002": micronutrients(1.5, 1.2, 22, 0.6, 0.6, 170, 16, 10, 0.14, 0.07, 4, 0.1),
        ]

        private static func micronutrients(_ amounts: Double?...) -> [String: Double] {
            Dictionary(
                uniqueKeysWithValues: zip(keys, amounts).compactMap { key, amount in
                    amount.map { (key, $0) }
                })
        }
    }
#endif
