import SwiftUI

extension View {
    func goalTextLinkStyle() -> some View {
        font(.footnote)
            .multilineTextAlignment(.leading)
            .fixedSize(horizontal: false, vertical: true)
            .frame(minHeight: 44)
            .contentShape(Rectangle())
    }
}
