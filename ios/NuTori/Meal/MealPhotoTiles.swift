import Foundation
import NuToriCore
import SwiftUI
import UIKit

struct MealPhotoTiles: View {
    let photos: MealCard.Photos
    let state: MealCardState?
    let loadPhoto: (_ photoId: UUID) async -> UIImage?

    var body: some View {
        tiles
            .modifier(
                MealPhotosLoading(
                    photoIds: shownPhotoIds, state: state, images: $images, loadPhoto: loadPhoto))
    }

    @State private var images: [UUID: UIImage] = [:]

    @ViewBuilder private var tiles: some View {
        switch photos {
        case .none:
            EmptyView()
        case .single(let photoId):
            photoTile(photoId, aspectRatio: 4 / 3)
        case .pair(let first, let second, let remaining):
            HStack(spacing: 2) {
                photoTile(first, aspectRatio: 1)
                photoTile(second, aspectRatio: 1)
                    .overlay {
                        if remaining > 0 {
                            remainingCount(remaining)
                        }
                    }
            }
        }
    }

    private var shownPhotoIds: [UUID] {
        switch photos {
        case .none: []
        case .single(let photoId): [photoId]
        case .pair(let first, let second, _): [first, second]
        }
    }

    private func photoTile(_ photoId: UUID, aspectRatio: CGFloat) -> some View {
        Color(.tertiarySystemFill)
            .aspectRatio(aspectRatio, contentMode: .fit)
            .overlay {
                if let image = images[photoId] {
                    Image(uiImage: image)
                        .resizable()
                        .scaledToFill()
                } else {
                    ProgressView()
                }
            }
            .clipped()
            .contentShape(Rectangle())
    }

    private func remainingCount(_ remaining: Int) -> some View {
        ZStack {
            Color.black.opacity(0.4)
            Text("+\(remaining)")
                .font(.title2)
                .monospacedDigit()
                .foregroundStyle(.white)
        }
    }
}
