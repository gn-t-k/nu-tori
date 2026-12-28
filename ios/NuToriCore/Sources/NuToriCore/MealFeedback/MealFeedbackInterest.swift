public enum MealFeedbackInterest: Hashable, Sendable {
    case energy
    case balance
    case micronutrients
    case written(String)

    var personalNoteBody: String {
        switch self {
        case .energy: "食後は、どれくらい食べていいかを知りたい"
        case .balance: "食後は、たんぱく質・脂質・炭水化物のバランスを知りたい"
        case .micronutrients: "食後は、体調や腸活、ビタミンなどの細かい栄養について知りたい"
        case .written(let body): body
        }
    }
}
