import NuToriCore
import UIKit

// シミュレーターにカメラが無いので、UI テストと Preview で差し替える境目
protocol CameraHardware {
    func prepare() async -> CameraReadiness
    func start()
    func stop()
    func takePhoto() async throws -> MealPhotoOriginal
    // ズームとピントの操作も、映像の View が受ける
    func makePreview() -> UIView
}
