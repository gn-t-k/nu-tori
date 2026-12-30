#if DEBUG
    import UIKit

    // XCUITest は、UIButton のメニューを起動後に初めて開くと、動きの終わりを受け取れずに60秒待つ（iOS 27.1 のシミュレーター）
    final class UnanimatedFirstMenuButton: UIButton {
        private var hasOpenedMenu = false

        override func contextMenuInteraction(
            _ interaction: UIContextMenuInteraction,
            configurationForMenuAtLocation location: CGPoint
        ) -> UIContextMenuConfiguration? {
            if !hasOpenedMenu {
                UIView.setAnimationsEnabled(false)
            }
            return super.contextMenuInteraction(
                interaction, configurationForMenuAtLocation: location)
        }

        override func contextMenuInteraction(
            _ interaction: UIContextMenuInteraction,
            willDisplayMenuFor configuration: UIContextMenuConfiguration,
            animator: (any UIContextMenuInteractionAnimating)?
        ) {
            super.contextMenuInteraction(
                interaction, willDisplayMenuFor: configuration, animator: animator)
            guard !hasOpenedMenu else { return }
            hasOpenedMenu = true
            animator?.addCompletion { UIView.setAnimationsEnabled(true) }
        }
    }
#endif
