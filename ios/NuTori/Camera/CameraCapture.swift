import AVFoundation
import NuToriCore

// 始める・止める・設定を変える呼び出しは、終わるまで呼んだ側を止める。画面を止めないよう、書き換わる値も含めて1本の列（queue）でだけ触る
nonisolated final class CameraCapture: NSObject, @unchecked Sendable {
    let session = AVCaptureSession()

    static var hasCamera: Bool { backCamera != nil }

    func start() {
        queue.async {
            self.isWanted = true
            self.configureIfNeeded()
            guard self.device != nil, !self.session.isRunning else { return }
            self.session.startRunning()
        }
    }

    func stop() {
        queue.async {
            self.isWanted = false
            self.stopWhenDone()
        }
    }

    func takePhoto() async throws -> MealPhotoOriginal {
        try await withCheckedThrowingContinuation { continuation in
            queue.async {
                self.capturePhoto { continuation.resume(with: $0) }
            }
        }
    }

    func zoom(by scale: CGFloat) {
        queue.async {
            self.changeDevice { device in
                let widest = device.minAvailableVideoZoomFactor
                let closest = min(
                    device.maxAvailableVideoZoomFactor,
                    Self.standardZoom(of: device) * Self.closestZoom)
                device.videoZoomFactor = min(max(device.videoZoomFactor * scale, widest), closest)
            }
        }
    }

    func focus(at devicePoint: CGPoint) {
        queue.async {
            self.focus(
                at: devicePoint, focusMode: .autoFocus, exposureMode: .continuousAutoExposure,
                untilSubjectMoves: true)
        }
    }

    enum Failure: Error {
        case notRunning
        case noPhotoData
    }

    private let queue = DispatchQueue(label: "app.nu-tori.camera")
    private let output = AVCapturePhotoOutput()
    private var isWanted = false
    private var device: AVCaptureDevice?
    private var rotation: AVCaptureDevice.RotationCoordinator?
    // 撮る側は受け取り手を持ち続けないので、撮り終わるまでここで持つ
    private var receivers: [Int64: PhotoReceiver] = [:]
    private static let closestZoom: CGFloat = 10

    private static var backCamera: AVCaptureDevice? {
        AVCaptureDevice.DiscoverySession(
            deviceTypes: [
                .builtInTripleCamera, .builtInDualWideCamera, .builtInDualCamera,
                .builtInWideAngleCamera,
            ],
            mediaType: .video, position: .back
        ).devices.first
    }

    private func configureIfNeeded() {
        guard device == nil, let camera = Self.backCamera,
            let input = try? AVCaptureDeviceInput(device: camera)
        else { return }
        session.beginConfiguration()
        defer { session.commitConfiguration() }
        session.sessionPreset = .photo
        guard session.canAddInput(input) else { return }
        session.addInput(input)
        guard session.canAddOutput(output) else {
            session.removeInput(input)
            return
        }
        session.addOutput(output)
        device = camera
        rotation = AVCaptureDevice.RotationCoordinator(device: camera, previewLayer: nil)
        NotificationCenter.default.addObserver(
            self, selector: #selector(subjectMoved),
            name: AVCaptureDevice.subjectAreaDidChangeNotification, object: camera)
        changeDevice { $0.videoZoomFactor = Self.standardZoom(of: $0) }
    }

    // 超広角を含むまとまりのカメラは、倍率 1 が超広角の画角になる。標準のカメラの 1x にそろえる
    private static func standardZoom(of device: AVCaptureDevice) -> CGFloat {
        guard
            device.constituentDevices.contains(where: { $0.deviceType == .builtInUltraWideCamera }),
            let toWide = device.virtualDeviceSwitchOverVideoZoomFactors.first
        else { return 1 }
        return CGFloat(toWide.doubleValue)
    }

    private func capturePhoto(
        _ finish: @escaping @Sendable (Result<MealPhotoOriginal, any Error>) -> Void
    ) {
        guard session.isRunning, let connection = output.connection(with: .video),
            connection.isActive
        else {
            finish(.failure(Failure.notRunning))
            return
        }
        if let angle = rotation?.videoRotationAngleForHorizonLevelCapture,
            connection.isVideoRotationAngleSupported(angle)
        {
            connection.videoRotationAngle = angle
        }
        let settings = AVCapturePhotoSettings(format: [AVVideoCodecKey: AVVideoCodecType.jpeg])
        if output.supportedFlashModes.contains(.auto) {
            settings.flashMode = .auto
        }
        let id = settings.uniqueID
        let receiver = PhotoReceiver { result in
            finish(result)
            self.queue.async {
                self.receivers[id] = nil
                self.stopWhenDone()
            }
        }
        receivers[id] = receiver
        output.capturePhoto(with: settings, delegate: receiver)
    }

    // 撮っている途中で止めると、写真を受け取れない
    private func stopWhenDone() {
        guard !isWanted, receivers.isEmpty else { return }
        // アプリが裏にいるあいだは isRunning が false でも、止めなければ、前面に戻ったときに iOS がカメラを再び動かす
        session.stopRunning()
    }

    @objc private func subjectMoved() {
        queue.async {
            self.focus(
                at: CGPoint(x: 0.5, y: 0.5), focusMode: .continuousAutoFocus,
                exposureMode: .continuousAutoExposure, untilSubjectMoves: false)
        }
    }

    private func focus(
        at point: CGPoint, focusMode: AVCaptureDevice.FocusMode,
        exposureMode: AVCaptureDevice.ExposureMode, untilSubjectMoves: Bool
    ) {
        changeDevice { device in
            if device.isFocusPointOfInterestSupported, device.isFocusModeSupported(focusMode) {
                device.focusPointOfInterest = point
                device.focusMode = focusMode
            }
            if device.isExposurePointOfInterestSupported,
                device.isExposureModeSupported(exposureMode)
            {
                device.exposurePointOfInterest = point
                device.exposureMode = exposureMode
            }
            device.isSubjectAreaChangeMonitoringEnabled = untilSubjectMoves
        }
    }

    private func changeDevice(_ change: (AVCaptureDevice) -> Void) {
        guard let device, (try? device.lockForConfiguration()) != nil else { return }
        change(device)
        device.unlockForConfiguration()
    }
}

nonisolated private final class PhotoReceiver: NSObject, AVCapturePhotoCaptureDelegate {
    init(finish: @escaping @Sendable (Result<MealPhotoOriginal, any Error>) -> Void) {
        self.finish = finish
    }

    func photoOutput(
        _ output: AVCapturePhotoOutput, didFinishProcessingPhoto photo: AVCapturePhoto,
        error: (any Error)?
    ) {
        if let error {
            received = .failure(error)
        } else if let data = photo.fileDataRepresentation() {
            received = .success(PhotoMetadata.mealPhotoOriginal(readingExifOf: data))
        }
    }

    // 写真を受け取れなかったときも、撮る処理の終わりに必ず1回だけ呼ばれる
    func photoOutput(
        _ output: AVCapturePhotoOutput,
        didFinishCaptureFor resolvedSettings: AVCaptureResolvedPhotoSettings,
        error: (any Error)?
    ) {
        finish(received ?? .failure(error ?? CameraCapture.Failure.noPhotoData))
    }

    private let finish: @Sendable (Result<MealPhotoOriginal, any Error>) -> Void
    private var received: Result<MealPhotoOriginal, any Error>?
}
