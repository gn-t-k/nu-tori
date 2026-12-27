import Foundation
import NuToriCore
import SwiftUI
import UIKit

struct MealActions {
    let camera: any CameraHardware
    let photoSelection: MealPhotoSelection
    let loadPhoto: (_ mealId: UUID, _ photoId: UUID) async -> UIImage?
}
