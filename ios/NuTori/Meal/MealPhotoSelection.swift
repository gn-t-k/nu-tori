import Foundation

enum MealPhotoSelection {
    case picker
    #if DEBUG
        case fixed(photoCount: Int, record: (_ pickedAt: Date) async -> Void)
    #endif
}
