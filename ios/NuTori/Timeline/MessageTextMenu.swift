import SwiftUI
import UIKit

struct MessageTextMenu: ViewModifier {
    let copyText: () -> String
    let isEnabled: Bool
    @Binding var isSelecting: Bool

    func body(content: Content) -> some View {
        content.contextMenu {
            if isEnabled && !isSelecting {
                Button("コピー", systemImage: "doc.on.doc") {
                    UIPasteboard.general.string = copyText()
                }
                Button("テキストを選択", systemImage: "character.cursor.ibeam") {
                    isSelecting = true
                }
            }
        }
    }
}
