public struct NutrientSourceLine: Hashable, Sendable {
    public let entries: [Entry]

    public struct Entry: Hashable, Sendable {
        public let kind: NutrientSource.Kind
        public let count: Int

        public init(kind: NutrientSource.Kind, count: Int) {
            self.kind = kind
            self.count = count
        }
    }

    public var showsCounts: Bool { entries.count > 1 }

    init?(ingredients: [Ingredient]) {
        entries = NutrientSource.Kind.allCases.compactMap { kind in
            let count = ingredients.filter { $0.nutrientSource.kind == kind }.count
            return count > 0 ? Entry(kind: kind, count: count) : nil
        }
        guard !entries.isEmpty else { return nil }
    }
}
