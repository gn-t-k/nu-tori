import SwiftUI
import UIKit

// SwiftUI の Menu はコードから開けないので、UIButton のメニューを使う
struct AddMealMenuButton: UIViewRepresentable {
    let size: CGFloat
    let canAddPhoto: Bool
    let showsUsualDishes: Bool
    let openRequests: Int
    let onCapture: () -> Void
    let onPickPhotos: () -> Void
    let onUsualDishes: () -> Void

    func makeCoordinator() -> Coordinator {
        Coordinator(handledOpenRequests: openRequests)
    }

    func makeUIView(context: Context) -> UIButton {
        #if DEBUG
            let button =
                UITestLaunch.current == nil
                ? UIButton(configuration: .filled())
                : UnanimatedFirstMenuButton(configuration: .filled())
        #else
            let button = UIButton(configuration: .filled())
        #endif
        button.showsMenuAsPrimaryAction = true
        button.preferredMenuElementOrder = .fixed
        button.accessibilityLabel = "食事を追加"
        button.accessibilityIdentifier = "composer-add-meal"
        return button
    }

    func updateUIView(_ button: UIButton, context: Context) {
        var configuration = UIButton.Configuration.filled()
        configuration.image = UIImage(systemName: "plus")
        configuration.preferredSymbolConfigurationForImage = .init(textStyle: .body)
        configuration.cornerStyle = .capsule
        configuration.contentInsets = .zero
        button.configuration = configuration
        button.tintColor = UIColor(Color.accentColor)
        button.isEnabled = context.environment.isEnabled
        button.menu = menu

        guard context.coordinator.handledOpenRequests != openRequests else { return }
        context.coordinator.handledOpenRequests = openRequests
        openMenuAfterViewUpdate(button)
    }

    private func openMenuAfterViewUpdate(_ button: UIButton) {
        Task { @MainActor in button.performPrimaryAction() }
    }

    func sizeThatFits(
        _ proposal: ProposedViewSize, uiView: UIButton, context: Context
    ) -> CGSize? {
        CGSize(width: size, height: size)
    }

    final class Coordinator {
        var handledOpenRequests: Int

        init(handledOpenRequests: Int) {
            self.handledOpenRequests = handledOpenRequests
        }
    }

    private var menu: UIMenu {
        var items = [
            item(
                "写真を撮る", systemImage: "camera", identifier: "composer-capture",
                isEnabled: canAddPhoto, action: onCapture),
            item(
                "写真を選ぶ", systemImage: "photo.on.rectangle", identifier: "composer-photos",
                isEnabled: canAddPhoto, action: onPickPhotos),
        ]
        if showsUsualDishes {
            items.append(
                item(
                    "いつもの料理を選ぶ", systemImage: "clock.arrow.circlepath",
                    identifier: "composer-usual-dishes", action: onUsualDishes))
        }
        return UIMenu(children: items)
    }

    private func item(
        _ title: String, systemImage: String, identifier: String, isEnabled: Bool = true,
        action: @escaping () -> Void
    ) -> UIAction {
        let item = UIAction(
            title: title, image: UIImage(systemName: systemImage),
            attributes: isEnabled ? [] : .disabled
        ) { _ in action() }
        item.accessibilityIdentifier = identifier
        return item
    }
}
