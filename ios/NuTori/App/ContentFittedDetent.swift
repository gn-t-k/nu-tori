import SwiftUI

// シートの高さを中身に合わせる段。NavigationStack の中の中身に付け、中身の高さと上の帯の高さを測って段にする
struct ContentFittedDetent: ViewModifier {
    enum Measure {
        // 中身が縦に縮まない高さ
        case intrinsic
        // 中身のスクロールの内容の高さ
        case scrollContent
    }

    enum Detents {
        case fittedAndLarge
        case fitted
        // 中身を測るのを止め、large を外れたときに測った高さへ戻る
        case large
    }

    // 測る前の高さ。最初の1枚のあいだだけ使う
    struct Estimate {
        let content: CGFloat
        let bar: CGFloat

        // 体重の入力の丸と数字、題の帯
        static let weightEntryControls = Estimate(content: 130, bar: 60)
        // いつもの料理の数行、題の帯と検索の欄
        static let usualDishesList = Estimate(content: 300, bar: 110)
    }

    let measure: Measure
    let detents: Detents
    @State private var contentHeight: CGFloat
    @State private var barHeight: CGFloat

    init(measure: Measure, detents: Detents, estimate: Estimate) {
        self.measure = measure
        self.detents = detents
        _contentHeight = State(initialValue: estimate.content)
        _barHeight = State(initialValue: estimate.bar)
    }

    func body(content: Content) -> some View {
        measured(content)
            .onGeometryChange(for: CGFloat.self, of: \.safeAreaInsets.top) { barHeight = $0 }
            .presentationDetents(presentationDetents)
    }

    @ViewBuilder
    private func measured(_ content: Content) -> some View {
        switch measure {
        case .intrinsic:
            content
                // シートが低いときに縮めて測ると、低いままになる
                .fixedSize(horizontal: false, vertical: true)
                .onGeometryChange(for: CGFloat.self, of: \.size.height) { contentHeight = $0 }
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
        case .scrollContent:
            content
                .onScrollGeometryChange(for: CGFloat.self, of: \.contentSize.height) { _, height in
                    if detents != .large {
                        contentHeight = height
                    }
                }
        }
    }

    private var presentationDetents: Set<PresentationDetent> {
        let fitted = PresentationDetent.height(contentHeight + barHeight)
        return switch detents {
        case .fittedAndLarge: [fitted, .large]
        case .fitted: [fitted]
        case .large: [.large]
        }
    }
}

extension View {
    func contentFittedDetent(
        measure: ContentFittedDetent.Measure, detents: ContentFittedDetent.Detents,
        estimate: ContentFittedDetent.Estimate
    ) -> some View {
        modifier(ContentFittedDetent(measure: measure, detents: detents, estimate: estimate))
    }
}
