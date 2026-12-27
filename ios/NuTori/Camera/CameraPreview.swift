import SwiftUI
import UIKit

struct CameraPreview: UIViewRepresentable {
    let camera: any CameraHardware

    func makeUIView(context: Context) -> UIView {
        camera.makePreview()
    }

    func updateUIView(_ view: UIView, context: Context) {}
}
