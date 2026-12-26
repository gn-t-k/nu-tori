import AVKit
import NuToriCore
import SwiftUI
import UIKit

struct CameraPanel: View {
    let camera: any CameraHardware
    let capture: ComposerDraftKeeper.Capture
    let canTakePhoto: Bool
    // 入力欄も含めた、いちばん広げたときに覆う高さ
    let area: CGFloat
    let loadPhoto: (_ photoId: UUID) async -> UIImage?
    let onShutter: () -> Void
    let onRetake: () -> Void
    let onUse: () -> Void
    let onClose: () -> Void

    var body: some View {
        // 場所は縮めた高さだけ取り、広げた分は入力欄とタイムラインの上に重ねる。広げるたびにタイムラインが縮んで動かないようにするため
        Color.clear
            .frame(height: CGFloat(CameraPanelSize.collapsedHeight(inArea: area)))
            .overlay(alignment: .bottom) {
                panel
                    .frame(height: CGFloat(size.height(inArea: area, draggedUp: draggedUp)))
            }
    }

    @State private var size = CameraPanelSize()
    // 指を離したときも、途中で取り消されたときも、動きをつけて戻る
    @GestureState(resetTransaction: Transaction(animation: TimelineMotion.animation))
    private var draggedUp: CGFloat = 0
    @State private var reviewed: UIImage?
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private var panel: some View {
        ZStack {
            picture
            VStack(spacing: 0) {
                topBar
                Spacer(minLength: 0)
                bottomBar
            }
        }
        .background {
            shape
                .fill(.black)
                .ignoresSafeArea(edges: .bottom)
        }
        // 映像の上に置くので、端末の明るさの設定によらず暗い地に白の見た目にする
        .environment(\.colorScheme, .dark)
        .onCameraCaptureEvent(isEnabled: canTakePhoto) { event in
            if event.phase == .ended {
                onShutter()
            }
        }
        .task(id: reviewingPhotoId) {
            reviewed = nil
            guard let reviewingPhotoId else { return }
            let image = await loadPhoto(reviewingPhotoId)
            guard !Task.isCancelled else { return }
            reviewed = image
        }
        .accessibilityElement(children: .contain)
        .accessibilityAddTraits(size.isExpanded ? .isModal : [])
        .accessibilityAction(.escape, onClose)
        .accessibilityIdentifier("camera-panel")
    }

    private var shape: UnevenRoundedRectangle {
        UnevenRoundedRectangle(topLeadingRadius: 18, topTrailingRadius: 18)
    }

    private var reviewingPhotoId: UUID? {
        if case .reviewing(let photo) = capture { photo.id } else { nil }
    }

    private var isAwaitingPicture: Bool {
        capture == .taking || (reviewingPhotoId != nil && reviewed == nil)
    }

    private var picture: some View {
        Color.clear
            .overlay {
                CameraPreview(camera: camera)
                    .accessibilityHidden(true)
            }
            .overlay {
                Color.black.opacity(isAwaitingPicture ? 0.5 : 0)
                    .allowsHitTesting(false)
            }
            .overlay {
                if let reviewed, reviewingPhotoId != nil {
                    Color.black
                        .overlay {
                            Image(uiImage: reviewed)
                                .resizable()
                                .scaledToFill()
                                // はみ出した分は、切り抜いても触れる範囲に残り、入力欄を押せなくする
                                .allowsHitTesting(false)
                        }
                        .accessibilityElement(children: .ignore)
                        .accessibilityLabel("撮った写真")
                        .accessibilityIdentifier("camera-reviewed-photo")
                }
            }
            .animation(.easeOut(duration: 0.1), value: isAwaitingPicture)
            .clipShape(shape)
            .ignoresSafeArea(edges: .bottom)
    }

    private var topBar: some View {
        ZStack(alignment: .top) {
            grabber
            HStack {
                Button(action: onClose) {
                    Image(systemName: "xmark")
                }
                .buttonStyle(.glass)
                .buttonBorderShape(.circle)
                .controlSize(.large)
                .accessibilityLabel("閉じる")
                .accessibilityIdentifier("camera-close")
                Spacer()
            }
            .padding()
        }
    }

    // DESIGN.md（余白は標準に任せる）に従わず、標準のシートのつまみと同じ所に見せる。入力欄を上に残して下に置くシートは無く、つまみを自分で描くため
    private var grabber: some View {
        Capsule()
            .fill(.white)
            .frame(width: 48, height: 5)
            .padding(.top, 5)
            .frame(maxWidth: .infinity, minHeight: 44, alignment: .top)
            .contentShape(Rectangle())
            .gesture(
                DragGesture(coordinateSpace: .global)
                    .updating($draggedUp) { value, draggedUp, _ in
                        draggedUp = -value.translation.height
                    }
                    .onEnded { value in
                        resize {
                            $0.dragEnded(
                                predictedUp: -value.predictedEndTranslation.height, inArea: area)
                        }
                    }
            )
            .onTapGesture {
                resize { $0.isExpanded ? $0.collapse() : $0.expand() }
            }
            .accessibilityElement()
            .accessibilityLabel("カメラの大きさ")
            .accessibilityValue(size.isExpanded ? "広げている" : "縮めている")
            .accessibilityAdjustableAction { direction in
                switch direction {
                case .increment: resize { $0.expand() }
                case .decrement: resize { $0.collapse() }
                @unknown default: break
                }
            }
            .accessibilityIdentifier("camera-grabber")
    }

    @ViewBuilder private var bottomBar: some View {
        Group {
            switch capture {
            case .live, .taking:
                shutter
            case .failed:
                VStack(spacing: 12) {
                    Text("写真を撮れませんでした。もう一度撮ってください。")
                        .font(.footnote)
                        .padding(8)
                        .background(.black.opacity(0.6), in: RoundedRectangle(cornerRadius: 12))
                        .accessibilityIdentifier("camera-failed")
                    shutter
                }
            case .reviewing:
                HStack {
                    Button("撮り直す", action: onRetake)
                        .buttonStyle(.glass)
                        .accessibilityIdentifier("camera-retake")
                    Spacer()
                    Button("写真を使用", action: onUse)
                        .buttonStyle(.glassProminent)
                        .accessibilityIdentifier("camera-use")
                }
                .controlSize(.large)
            }
        }
        .padding()
    }

    private var shutter: some View {
        Button(action: onShutter) {
            Circle()
                .fill(.white)
                .frame(width: 62, height: 62)
                .padding(5)
                .overlay(Circle().stroke(.white, lineWidth: 3))
                .contentShape(Circle())
        }
        .buttonStyle(.plain)
        .disabled(!canTakePhoto)
        .accessibilityLabel("撮る")
        .accessibilityIdentifier("camera-shutter")
    }

    private func resize(_ change: (inout CameraPanelSize) -> Void) {
        withAnimation(reduceMotion ? nil : TimelineMotion.animation) {
            change(&size)
        }
    }
}
