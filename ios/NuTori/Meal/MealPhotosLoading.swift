import Foundation
import NuToriCore
import SwiftUI
import UIKit

struct MealPhotosLoading: ViewModifier {
    let photoIds: [UUID]
    let state: MealCardState?
    @Binding var images: [UUID: UIImage]
    let loadPhoto: (_ photoId: UUID) async -> UIImage?

    func body(content: Content) -> some View {
        content.task(id: Request(photoIds: photoIds, state: state)) {
            for photoId in photoIds where images[photoId] == nil {
                if let image = await loadPhoto(photoId) {
                    images[photoId] = image
                }
            }
        }
    }

    private struct Request: Equatable {
        let photoIds: [UUID]
        let state: MealCardState?
    }
}
