import SwiftUI

struct FirstMealEntry {
    let sendPhoto: () -> Void
    let write: () -> Void
}

struct FirstMealButtons: View {
    let entry: FirstMealEntry
    let prominence: Prominence

    enum Prominence {
        case primary
        case secondary
    }

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: 12) { buttons }
            VStack(spacing: 12) { buttons }
        }
    }

    @ViewBuilder private var buttons: some View {
        switch prominence {
        case .primary: photoButton.buttonStyle(.borderedProminent)
        case .secondary: photoButton.buttonStyle(.bordered)
        }
        Button(action: entry.write) {
            label("文章で書く", systemImage: "pencil")
        }
        .buttonStyle(.bordered)
        .accessibilityIdentifier("first-meal-write")
    }

    private var photoButton: some View {
        Button(action: entry.sendPhoto) {
            label("写真で送る", systemImage: "camera")
        }
        .accessibilityIdentifier("first-meal-photo")
    }

    private func label(_ title: String, systemImage: String) -> some View {
        Label(title, systemImage: systemImage)
            .lineLimit(1)
            .frame(maxWidth: .infinity)
    }
}
