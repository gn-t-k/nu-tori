#if DEBUG
    import Foundation
    import ImageIO
    import UIKit
    import UniformTypeIdentifiers

    enum UITestMealPhotos {
        static func jpegs(count: Int) -> [Data] {
            let size = CGSize(width: 600, height: 800)
            return (0..<count).map { index in
                UIGraphicsImageRenderer(size: size).jpegData(withCompressionQuality: 0.8) {
                    context in
                    UIColor(
                        hue: CGFloat(index) / CGFloat(max(count, 1)), saturation: 0.4,
                        brightness: 0.85, alpha: 1
                    )
                    .setFill()
                    context.fill(CGRect(origin: .zero, size: size))
                }
            }
        }

        static func jpegs(takenAt exifDateTimes: [String]) -> [Data] {
            zip(jpegs(count: exifDateTimes.count), exifDateTimes).map { jpeg($0, takenAt: $1) }
        }

        private static func jpeg(_ jpeg: Data, takenAt exifDateTime: String) -> Data {
            let output = NSMutableData()
            guard let source = CGImageSourceCreateWithData(jpeg as CFData, nil),
                let destination = CGImageDestinationCreateWithData(
                    output as CFMutableData, UTType.jpeg.identifier as CFString, 1, nil)
            else {
                preconditionFailure("UI テストの写真に撮影時刻を書けない")
            }
            let properties: [CFString: Any] = [
                kCGImagePropertyExifDictionary: [
                    kCGImagePropertyExifDateTimeOriginal: exifDateTime
                ]
            ]
            CGImageDestinationAddImageFromSource(
                destination, source, 0, properties as CFDictionary)
            guard CGImageDestinationFinalize(destination) else {
                preconditionFailure("UI テストの写真に撮影時刻を書けない")
            }
            return output as Data
        }

        static func jpegs(contentsOf files: [URL]) -> [Data] {
            files.map { file in
                guard let image = UIImage(contentsOfFile: file.path(percentEncoded: false)),
                    let jpeg = image.jpegData(compressionQuality: 0.8)
                else {
                    preconditionFailure("UI テストの写真 \(file.path(percentEncoded: false)) を読めない")
                }
                return jpeg
            }
        }
    }
#endif
