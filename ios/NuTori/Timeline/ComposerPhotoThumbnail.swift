import NuToriCore
import SwiftUI
import UIKit

struct ComposerPhotoThumbnail: View {
    let photo: ComposerDraft.Photo
    let loadPhoto: (_ photoId: UUID) async -> UIImage?
    let onRemove: () -> Void

    var body: some View {
        Color(.tertiarySystemFill)
            .overlay {
                if let image {
                    Image(uiImage: image)
                        .resizable()
                        .scaledToFill()
                } else {
                    ProgressView()
                }
            }
            .frame(width: Self.side, height: Self.side)
            .clipShape(RoundedRectangle(cornerRadius: 10))
            .contentShape(Rectangle())
            .accessibilityElement(children: .ignore)
            .accessibilityLabel("これから送る写真")
            .accessibilityAddTraits(.isImage)
            .accessibilityIdentifier("composer-photo")
            .overlay(alignment: .topTrailing) {
                removeButton
            }
            .task(id: photo.id) {
                image = await loadPhoto(photo.id)
            }
    }

    @State private var image: UIImage?

    private static let side: CGFloat = 72

    private var removeButton: some View {
        Button(action: onRemove) {
            Image(systemName: "xmark.circle.fill")
                .symbolRenderingMode(.palette)
                .foregroundStyle(.white, .black.opacity(0.6))
                .padding(4)
                .frame(width: 44, height: 44, alignment: .topTrailing)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel("写真を外す")
        .accessibilityIdentifier("composer-photo-remove")
    }
}
