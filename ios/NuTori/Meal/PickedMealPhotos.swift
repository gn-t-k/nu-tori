import Foundation
import NuToriCore
import PhotosUI
import SwiftUI

enum PickedMealPhotos {
    static func originals(of items: [PhotosPickerItem]) async -> [MealPhotoOriginal] {
        await withTaskGroup(of: (index: Int, original: Data?).self) { group in
            for (index, item) in items.enumerated() {
                group.addTask {
                    (index, try? await item.loadTransferable(type: Data.self))
                }
            }
            var originals: [Data?] = Array(repeating: nil, count: items.count)
            for await loaded in group {
                originals[loaded.index] = loaded.original
            }
            return originals.compactMap { $0 }.map(PhotoMetadata.mealPhotoOriginal(readingExifOf:))
        }
    }
}
