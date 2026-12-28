#if DEBUG
    import NuToriCore
    import SwiftUI
    import UIKit

    #Preview("状態ごと", arguments: CameraPanel.Sample.allCases) { sample in
        VStack {
            Spacer()
            CameraPanel(
                camera: UITestCamera(),
                capture: sample.capture,
                canTakePhoto: sample.canTakePhoto,
                area: 700,
                loadPhoto: { photoId in UIImage.sampleMealPhoto(for: photoId) },
                onShutter: {},
                onRetake: {},
                onUse: {},
                onClose: {},
                onExpandedChanged: { _ in }
            )
        }
        .background(Color(.systemGroupedBackground))
    }

    extension CameraPanel {
        fileprivate enum Sample: CaseIterable {
            case live
            case taking
            case reviewing
            case failed

            var capture: ComposerDraftKeeper.Capture {
                switch self {
                case .live: .live
                case .taking: .taking
                case .reviewing:
                    .reviewing(
                        ComposerDraft.Photo(
                            id: UUID(), exif: .none, entry: .captured, addedAt: .now))
                case .failed: .failed
                }
            }

            var canTakePhoto: Bool {
                switch self {
                case .live, .failed: true
                case .taking, .reviewing: false
                }
            }
        }
    }
#endif
