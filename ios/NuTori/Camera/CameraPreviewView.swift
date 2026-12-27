import AVFoundation
import UIKit

final class CameraPreviewView: UIView {
    init(capture: CameraCapture) {
        self.capture = capture
        super.init(frame: .zero)
        previewLayer?.videoGravity = .resizeAspectFill
        previewLayer?.session = capture.session
        addGestureRecognizer(
            UITapGestureRecognizer(target: self, action: #selector(tapped(_:))))
        addGestureRecognizer(
            UIPinchGestureRecognizer(target: self, action: #selector(pinched(_:))))
        focusMark.layer.borderColor = UIColor.systemYellow.cgColor
        focusMark.layer.borderWidth = 1
        focusMark.isUserInteractionEnabled = false
        focusMark.alpha = 0
        addSubview(focusMark)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) {
        nil
    }

    override class var layerClass: AnyClass { AVCaptureVideoPreviewLayer.self }

    private let capture: CameraCapture
    private let focusMark = UIView(frame: CGRect(x: 0, y: 0, width: 72, height: 72))

    private var previewLayer: AVCaptureVideoPreviewLayer? { layer as? AVCaptureVideoPreviewLayer }

    @objc private func tapped(_ recognizer: UITapGestureRecognizer) {
        guard let previewLayer else { return }
        let point = recognizer.location(in: self)
        capture.focus(at: previewLayer.captureDevicePointConverted(fromLayerPoint: point))
        focusMark.center = point
        focusMark.alpha = 1
        UIView.animate(withDuration: 0.35, delay: 0.8, options: [.allowUserInteraction]) {
            self.focusMark.alpha = 0
        }
    }

    @objc private func pinched(_ recognizer: UIPinchGestureRecognizer) {
        capture.zoom(by: recognizer.scale)
        recognizer.scale = 1
    }
}
