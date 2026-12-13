import Foundation
import NuToriCore
import SwiftUI
import UIKit

struct TimelineComposer: View {
    let requiresSubscription: Bool
    let preparingWeightEntry: Bool
    let showsCameraNotice: Bool
    let showsUsualDishes: Bool
    let onCapture: () -> Void
    let onPickPhotos: () -> Void
    let onWeight: () -> Void
    let onUsualDishes: () -> Void
    let onPresetTapped: (TextPreset) -> Void
    let onSendText: (TextDraft) -> Void
    let onOpenPaywall: () -> Void

    init(
        requiresSubscription: Bool,
        preparingWeightEntry: Bool,
        showsCameraNotice: Bool,
        showsUsualDishes: Bool,
        initialDraft: TextDraft,
        onCapture: @escaping () -> Void,
        onPickPhotos: @escaping () -> Void,
        onWeight: @escaping () -> Void,
        onUsualDishes: @escaping () -> Void,
        onPresetTapped: @escaping (TextPreset) -> Void,
        onSendText: @escaping (TextDraft) -> Void,
        onOpenPaywall: @escaping () -> Void
    ) {
        self.requiresSubscription = requiresSubscription
        self.preparingWeightEntry = preparingWeightEntry
        self.showsCameraNotice = showsCameraNotice
        self.showsUsualDishes = showsUsualDishes
        self.onCapture = onCapture
        self.onPickPhotos = onPickPhotos
        self.onWeight = onWeight
        self.onUsualDishes = onUsualDishes
        self.onPresetTapped = onPresetTapped
        self.onSendText = onSendText
        self.onOpenPaywall = onOpenPaywall
        _draft = State(initialValue: initialDraft)
    }

    var body: some View {
        VStack(spacing: 8) {
            if showsCameraNotice {
                cameraNotice
                    .padding(.horizontal)
            }
            VStack(spacing: 8) {
                if requiresSubscription {
                    subscriptionChip
                } else if draft.showsPresets {
                    presets
                        .transition(.opacity)
                }
                Group {
                    if dynamicTypeSize.isAccessibilitySize {
                        HStack(spacing: Self.circleSpacing) {
                            circleButtons
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                    } else {
                        HStack(alignment: .bottom, spacing: Self.circleSpacing) {
                            circleButtons
                            field
                                .padding(.bottom, max(0, (buttonSize - Self.fieldMinHeight) / 2))
                        }
                    }
                    // DESIGN.md の入力欄（書く欄は丸の右の残りの幅）に従わない。大きな文字では丸が大きく、丸の右には1文字ぶんの幅しか残らないため（#447）
                    if dynamicTypeSize.isAccessibilitySize {
                        field
                    }
                }
                .modifier(ButtonsMotion(writing: writing, hasText: !draft.text.isEmpty))
                if let notice = draft.lengthNotice {
                    lengthNoticeText(notice)
                        .font(.footnote)
                        .monospacedDigit()
                        .foregroundStyle(.secondary)
                        .frame(maxWidth: .infinity, alignment: .trailing)
                        .accessibilityIdentifier("composer-remaining")
                }
                aiReplyNote
            }
            // 丸の行がはみ出すと中身の幅で広がり、丸を縮める元の幅にならないので、渡された幅に留めてから測る
            .frame(minWidth: 0, maxWidth: .infinity)
            .onGeometryChange(for: CGFloat.self) {
                $0.size.width
            } action: {
                rowWidth = $0
            }
            .padding(.horizontal)
            .padding(.vertical, 8)
            // 抜けるプリセットの行はバーが縮んだあとも元の位置で薄れるので、バーの外（タイムラインの上）に描かないよう切る。
            .clipped()
            .background(.bar)
        }
    }

    @State private var draft: TextDraft
    @FocusState private var fieldFocused: Bool

    private var writing: Bool { fieldFocused || !draft.text.isEmpty }

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private var buttonTransition: AnyTransition {
        reduceMotion ? .opacity : .opacity.combined(with: .scale(scale: 0.9))
    }

    @ScaledMetric private var scaledButtonSize: CGFloat = 44
    private var unfittedButtonSize: CGFloat { min(scaledButtonSize, 88) }
    // 大きな文字で丸が大きくなっても、書いていないときの丸が1行に収まるよう縮める（4つの 88 は、多くの iPhone の幅に収まらない）
    private var buttonSize: CGFloat {
        guard let rowWidth else { return unfittedButtonSize }
        let count: CGFloat = showsUsualDishes ? 4 : 3
        return min(unfittedButtonSize, (rowWidth - Self.circleSpacing * (count - 1)) / count)
    }
    private static let circleSpacing: CGFloat = 12
    @State private var rowWidth: CGFloat?
    // アセットの画像は SF Symbols と違って文字の大きさを追わないので、本文の文字に合わせて拡げる。24 は、標準の文字で「撮る」「写真」のアイコンと大きさがそろって見える値
    @ScaledMetric(relativeTo: .body) private var weightScaleIconSize: CGFloat = 24
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(\.openURL) private var openURL

    @ViewBuilder private var circleButtons: some View {
        Button(action: onCapture) {
            circle(systemName: "camera.fill", filled: true)
        }
        .buttonStyle(.plain)
        .disabled(requiresSubscription)
        .accessibilityLabel("撮る")
        .accessibilityIdentifier("composer-capture")
        Button(action: onPickPhotos) {
            circle(systemName: "photo.on.rectangle", filled: false)
        }
        .buttonStyle(.plain)
        .disabled(requiresSubscription)
        .accessibilityLabel("写真")
        .accessibilityIdentifier("composer-photos")
        if !writing {
            Button(action: onWeight) {
                circle(filled: false) { weightScaleIcon }
            }
            .buttonStyle(.plain)
            .disabled(preparingWeightEntry)
            .accessibilityLabel("体重")
            .accessibilityIdentifier("composer-weight")
            .transition(buttonTransition)
            if showsUsualDishes {
                Button(action: onUsualDishes) {
                    circle(systemName: "clock.arrow.circlepath", filled: false)
                }
                .buttonStyle(.plain)
                .disabled(requiresSubscription)
                .accessibilityLabel("いつもの料理")
                .accessibilityIdentifier("composer-usual-dishes")
                .transition(buttonTransition)
            }
        }
    }

    private var presets: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 12) {
                ForEach(TextPreset.allCases, id: \.self) { preset in
                    Button {
                        updateDraft { $0.insert(preset) }
                        fieldFocused = true
                        onPresetTapped(preset)
                    } label: {
                        presetChipLabel(preset.title)
                    }
                    .buttonStyle(.plain)
                    .accessibilityIdentifier("preset-chip")
                }
            }
        }
        .scrollClipDisabled()
    }

    private func presetChipLabel(_ title: String) -> some View {
        Text(title)
            .font(.footnote)
            .foregroundStyle(.primary)
            // DESIGN.md の Layout（余白は標準に任せる）に従わず、チップを preset-chip（高さ 32、左右 12）にそろえる。標準の .padding()（16）では高さが 32 を超えるため
            .padding(.horizontal, 12)
            .padding(.vertical, 6)
            .background(Color(.secondarySystemGroupedBackground), in: Capsule())
            .overlay(Capsule().stroke(Color(.separator), lineWidth: 0.5))
            .frame(minHeight: 44)
            .contentShape(Rectangle())
    }

    private var subscriptionChip: some View {
        Button(action: onOpenPaywall) {
            HStack(spacing: 4) {
                Text(PaywallContent.subscriptionRequired)
                    .fixedSize(horizontal: false, vertical: true)
                Image(systemName: "chevron.right")
            }
            .font(.footnote)
            // DESIGN.md の preset-chip の文字の色（on-surface）に従わない。プリセットと違って課金画面を開くので、ほかの画面を開く文字のボタンと同じ Primary の文字と › で見分けさせる
            .foregroundStyle(Color.accentColor)
            // DESIGN.md の Layout（余白は標準に任せる）に従わず、プリセットと同じ preset-chip（高さ 32、左右 12）にそろえる
            .padding(.horizontal, 12)
            .padding(.vertical, 6)
            .background(Color(.secondarySystemGroupedBackground), in: Capsule())
            .overlay(Capsule().stroke(Color(.separator), lineWidth: 0.5))
            .frame(minHeight: 44)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityLabel(PaywallContent.subscriptionRequired)
        .accessibilityIdentifier("composer-subscription-chip")
    }

    private var field: some View {
        HStack(alignment: .bottom, spacing: 8) {
            TextField(
                "書く",
                text: Binding(get: { draft.text }, set: { text in updateDraft { $0.text = text } }),
                axis: .vertical
            )
            .font(.body)
            .lineLimit(1...5)
            .focused($fieldFocused)
            // DESIGN.md の Layout（余白は標準に任せる）に従わず、1行の欄の高さを composer-field の 36 にする（Body の1行に上下 7）。標準の余白では 36 にならないため
            .padding(.vertical, 7)
            .disabled(requiresSubscription)
            .accessibilityIdentifier("composer-field")
            if !draft.text.isEmpty {
                Button(action: send) {
                    Image(systemName: "arrow.up")
                        .fontWeight(.semibold)
                }
                .buttonStyle(.borderedProminent)
                .buttonBorderShape(.circle)
                .controlSize(.small)
                .padding(4)
                .padding(4)
                .contentShape(Rectangle())
                .padding(-4)
                .disabled(!canSend)
                .accessibilityLabel("送る")
                .accessibilityIdentifier("composer-send")
                .transition(buttonTransition)
            }
        }
        // DESIGN.md の Layout（余白は標準に任せる）に従わず、文字を角の丸み（18）の内側に収める。標準の .padding()（16）は角の丸みと合わないため
        .padding(.leading, 14)
        .padding(.trailing, draft.text.isEmpty ? 14 : 0)
        .frame(minHeight: Self.fieldMinHeight)
        .background(Color(.secondarySystemGroupedBackground), in: fieldShape)
        .overlay(fieldShape.stroke(Color(.separator), lineWidth: 0.5))
    }

    private static let fieldMinHeight: CGFloat = 36

    private var fieldShape: RoundedRectangle {
        RoundedRectangle(cornerRadius: 18)
    }

    // Anthropic の Usage Policy（消費者向けのチャットボットは、少なくとも各チャットセッションの始めに AI であることを伝える）のための1行で、消したり … で切ったりしない（ADR-0018、#29、#412 の6）。
    private var aiReplyNote: some View {
        Text("AI が読んで返事をします")
            .font(.caption)
            .foregroundStyle(.secondary)
            .multilineTextAlignment(.center)
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity)
            .accessibilityIdentifier("composer-ai-reply-note")
    }

    private var cameraNotice: some View {
        VStack(alignment: .trailing, spacing: 12) {
            Text("カメラを許可していないため、撮れません。iPhone の設定で許可すると撮れます。")
                .font(.subheadline)
                .frame(maxWidth: .infinity, alignment: .leading)
            Button("設定を開く") {
                if let settings = URL(string: UIApplication.openSettingsURLString) {
                    openURL(settings)
                }
            }
            .buttonStyle(.borderedProminent)
        }
        .padding()
        .background(
            Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 12)
        )
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("camera-permission-notice")
    }

    private func lengthNoticeText(_ notice: TextDraft.LengthNotice) -> Text {
        switch notice {
        case .remaining(let count): Text("残り \(count)")
        case .over(let count): Text("\(count) 字多い")
        }
    }

    private var canSend: Bool { draft.canSend && !requiresSubscription }

    private func send() {
        guard canSend else { return }
        onSendText(draft)
        clearField()
    }

    // 一度に空にしない。日本語のキーボードでひらがなを確定した直後に空にすると、欄に文字が残る（SwiftUI の TextField の不具合、FB16817300）。
    // 空でない別の文に置き換えてから次の回で空にすると残らない。空白にするのは、「送る」が押せない文のため。
    // 知られた回避策の「最後の1文字を消してから空にする」は、1文字の文でその場で空になり、残る
    private func clearField() {
        draft.text = " "
        Task { updateDraft { $0 = TextDraft.empty } }
    }

    private func updateDraft(_ change: (inout TextDraft) -> Void) {
        var next = draft
        change(&next)
        guard next.showsPresets != draft.showsPresets else {
            draft = next
            return
        }
        withAnimation(composerMotion) { draft = next }
    }

    // 丸を縮めたら、体重計の絵も同じ割合で縮める
    private var weightScaleIconFittedSize: CGFloat {
        weightScaleIconSize * buttonSize / unfittedButtonSize
    }

    private var weightScaleIcon: some View {
        Image("WeightScale")
            .resizable()
            .scaledToFit()
            .frame(width: weightScaleIconFittedSize, height: weightScaleIconFittedSize)
    }

    private func circle(systemName: String, filled: Bool) -> some View {
        circle(filled: filled) { Image(systemName: systemName) }
    }

    private func circle(filled: Bool, @ViewBuilder icon: () -> some View) -> some View {
        CircleButtonLabel(filled: filled, size: buttonSize, icon: icon())
    }
}

private struct CircleButtonLabel<Icon: View>: View {
    let filled: Bool
    let size: CGFloat
    let icon: Icon

    var body: some View {
        icon
            .frame(width: size, height: size)
            .background(
                filled && isEnabled ? Color.accentColor : Color(.tertiarySystemFill), in: Circle()
            )
            .foregroundStyle(foreground)
    }

    @Environment(\.isEnabled) private var isEnabled

    private var foreground: Color {
        if !isEnabled { return Color(.tertiaryLabel) }
        return filled ? Color.white : Color.accentColor
    }
}

// DESIGN.md の Motion の「出入り」の既定（0.35 秒）に従わず短くする。1日に何度も触るので、気づかない程度にそろえる
private let composerMotion: Animation = .smooth(duration: 0.2)

private struct ButtonsMotion: ViewModifier {
    let writing: Bool
    let hasText: Bool

    func body(content: Content) -> some View {
        content
            .animation(composerMotion, value: writing)
            .animation(composerMotion, value: hasText)
    }
}
