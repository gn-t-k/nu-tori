#if DEBUG
    import NuToriCore
    import UIKit

    struct UITestCamera: CameraHardware {
        func prepare() async -> CameraReadiness { .ready }

        func start() {}

        func stop() {}

        func takePhoto() async throws -> MealPhotoOriginal {
            MealPhotoOriginal(data: Self.dish, exif: .none)
        }

        func makePreview() -> UIView {
            let view = UIImageView(image: UIImage(data: Self.dish))
            view.contentMode = .scaleAspectFill
            view.clipsToBounds = true
            // 写真の大きさがそのまま View の大きさにならないようにする
            view.setContentHuggingPriority(.defaultLow, for: .horizontal)
            view.setContentHuggingPriority(.defaultLow, for: .vertical)
            view.setContentCompressionResistancePriority(.fittingSizeLevel, for: .horizontal)
            view.setContentCompressionResistancePriority(.fittingSizeLevel, for: .vertical)
            return view
        }

        // 机に置いた、ご飯と梅干しの茶碗
        private static let dish: Data = {
            let size = CGSize(width: 1200, height: 1600)
            let format = UIGraphicsImageRendererFormat()
            format.scale = 1
            return UIGraphicsImageRenderer(size: size, format: format)
                .jpegData(withCompressionQuality: 0.8) { context in
                    UIColor(red: 0.62, green: 0.45, blue: 0.30, alpha: 1).setFill()
                    context.fill(CGRect(origin: .zero, size: size))
                    let circles: [(radius: CGFloat, color: UIColor)] = [
                        (420, UIColor(red: 0.20, green: 0.32, blue: 0.48, alpha: 1)),
                        (370, UIColor(red: 0.97, green: 0.96, blue: 0.93, alpha: 1)),
                        (70, UIColor(red: 0.75, green: 0.16, blue: 0.20, alpha: 1)),
                    ]
                    for circle in circles {
                        circle.color.setFill()
                        context.cgContext.fillEllipse(
                            in: CGRect(
                                x: size.width / 2 - circle.radius,
                                y: size.height / 2 - circle.radius,
                                width: circle.radius * 2, height: circle.radius * 2))
                    }
                }
        }()
    }
#endif
