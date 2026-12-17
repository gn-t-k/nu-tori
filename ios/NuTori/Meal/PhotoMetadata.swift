import Foundation
import ImageIO
import NuToriCore

nonisolated enum PhotoMetadata {
    static func exif(ofImageData data: Data) -> PhotoExif {
        // ImageIO は付帯情報を CFDictionary で返すので、確かめて Swift の辞書にする
        guard let source = CGImageSourceCreateWithData(data as CFData, nil),
            let properties = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [String: Any]
        else {
            return PhotoExif.none
        }
        return exif(fromProperties: properties)
    }

    static func mealPhotoOriginal(readingExifOf data: Data) -> MealPhotoOriginal {
        MealPhotoOriginal(data: data, exif: exif(ofImageData: data))
    }

    static func exif(fromProperties properties: [String: Any]) -> PhotoExif {
        let exif = properties[kCGImagePropertyExifDictionary as String] as? [String: Any]
        return PhotoExif(
            dateTimeOriginal: exif?[kCGImagePropertyExifDateTimeOriginal as String] as? String,
            offsetTimeOriginal: exif?[kCGImagePropertyExifOffsetTimeOriginal as String] as? String
        )
    }
}
