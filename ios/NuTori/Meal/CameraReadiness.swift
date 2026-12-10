import AVFoundation
import UIKit

enum CameraReadiness {
    case ready
    case notPermitted
    case noCamera

    static func prepare() async -> CameraReadiness {
        guard UIImagePickerController.isSourceTypeAvailable(.camera) else {
            return .noCamera
        }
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
}
