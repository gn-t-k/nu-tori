import AVFoundation
import NuToriCore
import UIKit

final class BuiltInCamera: CameraHardware {
    func prepare() async -> CameraReadiness {
        guard CameraCapture.hasCamera else { return .noCamera }
        switch AVCaptureDevice.authorizationStatus(for: .video) {
        case .authorized:
            return .ready
        case .notDetermined:
            return await AVCaptureDevice.requestAccess(for: .video) ? .ready : .notPermitted
        case .denied, .restricted:
            return .notPermitted
        @unknown default:
            return .notPermitted
        }
    }

    func start() {
        capture.start()
    }

    func stop() {
        capture.stop()
    }

    func takePhoto() async throws -> MealPhotoOriginal {
        try await capture.takePhoto()
    }

    func makePreview() -> UIView {
        CameraPreviewView(capture: capture)
    }

    // 起動のたびに作ると、カメラを使わない起動まで重くなる
    private lazy var capture = CameraCapture()
}
