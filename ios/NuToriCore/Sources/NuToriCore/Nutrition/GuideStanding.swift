public enum GuideStanding: String, Codable, Hashable, Sendable {
    case below
    case met
    case over

    init(kilocalories eaten: Int, guide: Int, bandPercent: Int, minimum: Int) {
        let hundredfold = eaten * 100
        let lowerEnd = min(guide * 100, max(guide * (100 - bandPercent), minimum * 100))
        if hundredfold > guide * (100 + bandPercent) {
            self = .over
        } else if hundredfold < lowerEnd {
            self = .below
        } else {
            self = .met
        }
    }
}
