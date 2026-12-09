import Foundation
import NuToriCore

extension UserEdit {
    static func recordingCapturedAtLunch(_ original: Data) -> UserEdit {
        .recordCapturedMeal(
            MealPhotoOriginal(
                data: original,
                exif: .takenAt(
                    PhotoExif.WallClock(
                        year: 2026, month: 9, day: 22, hour: 12, minute: 10, second: 0),
                    utcOffsetSeconds: 32_400)),
            sentAt: Date(timeIntervalSince1970: 1_790_046_660))
    }
}
