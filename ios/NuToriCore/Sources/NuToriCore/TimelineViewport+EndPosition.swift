extension TimelineViewport {
    /// 見えている所の下は入力欄に隠れるので、下端がそこにあると足したカードや伸びる返事が隠れる（#469）
    public enum EndPosition: Equatable, Sendable {
        case shown
        case underComposer
        case offscreen

        public init(visibleMaxY: Double, hiddenByComposer: Double, contentHeight: Double) {
            // 位置は小数で届くので、1 までのずれは下端ちょうどとみなす
            let end = contentHeight - 1
            if visibleMaxY - hiddenByComposer >= end {
                self = .shown
            } else if visibleMaxY >= end {
                self = .underComposer
            } else {
                self = .offscreen
            }
        }

        public var isAtEnd: Bool {
            switch self {
            case .shown, .underComposer: true
            case .offscreen: false
            }
        }
    }
}
