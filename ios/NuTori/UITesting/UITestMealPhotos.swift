#if DEBUG
    import Foundation
    import UIKit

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
