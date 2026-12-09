public import Foundation

public struct MealPhotoOriginal: Sendable {
    public let data: Data
    public let exif: PhotoExif

    public init(data: Data, exif: PhotoExif) {
        self.data = data
        self.exif = exif
    }
}
