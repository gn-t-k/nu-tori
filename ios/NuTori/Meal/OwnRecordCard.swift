import SwiftUI

struct OwnRecordCard: ViewModifier {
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
