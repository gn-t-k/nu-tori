public enum UnsentDishWrite: Hashable, Sendable {
    case estimation
    case ingredientAddition(name: String)
    case ingredientEntry
}
