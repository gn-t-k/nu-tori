import NuToriCore
import SwiftUI
import UIKit

struct ComposerPhotoThumbnail: View {
    let photo: ComposerDraft.Photo
    let loadPhoto: (_ photoId: UUID) async -> UIImage?
    let onRemove: () -> Void

    var body: some View {
        ComposerPhotoFrame {
            if let image {
                Image(uiImage: image)
                    .resizable()
                    .scaledToFill()
            } else {
                ProgressView()
            }
        }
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

struct ComposerLoadingPhotos: View {
    let count: Int

    var body: some View {
        HStack {
            ForEach(0..<count, id: \.self) { _ in
                ComposerPhotoFrame { ProgressView() }
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("写真を読み込んでいます、\(count)枚")
        .accessibilityIdentifier("composer-photos-loading")
    }
}

private struct ComposerPhotoFrame<Content: View>: View {
    @ViewBuilder let content: Content

    var body: some View {
        Color(.tertiarySystemFill)
            .overlay { content }
            .frame(width: 72, height: 72)
            .clipShape(
                RoundedRectangle(
                    cornerRadius: TimelineComposer.boxRadius - TimelineComposer.boxInset))
    }
}
