import SwiftUI

struct LastDishDeletionConfirmation: ViewModifier {
    @Binding var isPresented: Bool
    let deleteMeal: () -> Void

    func body(content: Content) -> some View {
        content
            .confirmationDialog(
                "最後の料理です。この食事と写真がすべて削除されます。ヘルスケアに書き出した分も削除します。",
                isPresented: $isPresented, titleVisibility: .visible
            ) {
                Button("食事を削除", role: .destructive, action: deleteMeal)
                Button("キャンセル", role: .cancel) {}
            }
    }
}
