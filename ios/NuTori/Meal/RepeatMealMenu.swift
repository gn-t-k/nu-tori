import SwiftUI

struct RepeatMealMenu: ViewModifier {
    let repeatMeal: (() -> Void)?

    func body(content: Content) -> some View {
        content
            .ownRecordGround()
            .contentShape(.contextMenuPreview, RoundedRectangle(cornerRadius: 12))
            .contextMenu {
                if let repeatMeal {
                    Button(
                        "同じものを記録", systemImage: "plus.square.on.square", action: repeatMeal)
                }
            }
    }
}
