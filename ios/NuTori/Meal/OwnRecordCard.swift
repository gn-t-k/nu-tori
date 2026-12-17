import SwiftUI

struct OwnRecordCard: ViewModifier {
    // 中の secondaryLabel の文字はライトで地と 3.04:1 になり 4.5:1 に届かないが、自分の記録を返事の地と見分けやすくするほうを取る（#452）
    static let tintOpacity = 0.22

    func body(content: Content) -> some View {
        content
            .background(Color.accentColor.opacity(Self.tintOpacity))
            .background(Color(.secondarySystemGroupedBackground))
            .clipShape(RoundedRectangle(cornerRadius: 12))
            .containerRelativeFrame(.horizontal) { width, _ in
                let widthRatio: CGFloat = 0.72
                return width * widthRatio
            }
    }
}
