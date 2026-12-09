extension TimelineViewport {
    public enum StartPosition: Equatable, Sendable {
        case atStart
        case belowStart

        public init(contentOffsetY: Double, topInset: Double) {
            // 位置は小数で届くので、1 までのずれは上端ちょうどとみなす
            self = contentOffsetY <= 1 - topInset ? .atStart : .belowStart
        }
    }
}
