import Foundation
import NuToriCore
import SwiftUI
import UIKit

struct TimelineComposer: View {
    let draft: ComposerDraft
    let loadingPhotoCount: Int
    let canAddPhoto: Bool
    let canSend: Bool
    let isSending: Bool
    let requiresSubscription: Bool
    let intake: DayIntake?
    let intakeOpensDayList: Bool
    let intakeShowsToday: Bool
    let intakeShowsDetails: Bool
    let preparingWeightEntry: Bool
    let isWeightEntryOnScreen: Bool
    let showsCameraNotice: Bool
    let showsUsualDishes: Bool
    let focusRequests: Int
    let addMealMenuRequests: Int
    let row: (_ draft: ComposerDraft, _ fieldFocused: Bool) -> ComposerRow
    let loadPhoto: (_ photoId: UUID) async -> UIImage?
    let onIntake: () -> Void
    let onEdit: (_ change: (inout TextDraft) -> Void) -> Void
    let onAttachUsualDish: (UsualDishCandidate) -> Void
    let onRemoveDish: (_ dishId: UUID) -> Void
    let onRemovePhoto: (_ photoId: UUID) -> Void
    let onCapture: () -> Void
    let onPickPhotos: () -> Void
    let onWeight: () -> Void
    let onUsualDishes: () -> Void
    let onFocused: () -> Void
    let onSend: () -> Void
    let onOpenPaywall: () -> Void

    var body: some View {
        VStack(spacing: 8) {
            if showsCameraNotice {
                cameraNotice
                    .padding(.horizontal)
            }
            VStack(spacing: 8) {
                if let intake, !hidesIntakeForKeyboard {
                    TodayIntakeButton(
                        intake: intake, opensDayList: intakeOpensDayList,
                        showsToday: intakeShowsToday, showsDetails: intakeShowsDetails,
                        open: onIntake
                    )
                    .transition(.opacity)
                }
                if composerRow == .subscriptionRequired {
                    subscriptionChip
                }
                Group {
                    // 大きな文字では丸が大きく、丸と送るの間に候補を読める幅が残らないので、丸と候補を箱の外に置く
                    if dynamicTypeSize.isAccessibilitySize {
                        HStack(spacing: Self.circleSpacing) {
                            circleButtons
                            suggestions
                        }
                        box {
                            textRow
                        }
                    } else {
                        box {
                            textField
                                .padding(.horizontal)
                                // DESIGN.md（余白は標準に任せる）に従わず、上下を詰める。標準の .padding()（16）では箱が高くなり、タイムラインが狭くなるため
                                .padding(.top, 12)
                                .padding(.bottom, 10)
                            buttonRow
                        }
                    }
                }
                .animation(Self.motion, value: isEmpty)
                if !canAddPhoto {
                    Text("写真は一度に\(ComposerDraft.maxPhotos)枚までです")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .accessibilityIdentifier("composer-photo-limit")
                }
                if let notice = draft.lengthNotice {
                    lengthNoticeText(notice)
                        .font(.footnote)
                        .monospacedDigit()
                        .foregroundStyle(.secondary)
                        .frame(maxWidth: .infinity, alignment: .trailing)
                        .accessibilityIdentifier("composer-remaining")
                }
                if dynamicTypeSize.isAccessibilitySize {
                    aiReplyNote
                }
            }
            .animation(Self.motion, value: intake)
            .animation(Self.motion, value: intakeShowsToday)
            .animation(Self.motion, value: intakeShowsDetails)
            .animation(Self.motion, value: hidesIntakeForKeyboard)
            .animation(Self.motion, value: fieldFocused)
            .animation(Self.motion, value: composerRow == .hidden)
            .animation(Self.motion, value: draft.photos)
            .animation(Self.motion, value: loadingPhotoCount)
            .animation(Self.motion, value: draft.dishes)
            .padding(.horizontal)
            .padding(.vertical, 8)
            // 抜ける行（写真、載せた料理）はバーが縮んだあとも元の位置で薄れるので、バーの外（タイムラインの上）に描かないよう切る。
            .clipped()
            .background(.bar)
        }
        .onChange(of: focusRequests) { _, _ in
            fieldFocused = true
        }
        .onChange(of: fieldFocused) { _, focused in
            if focused {
                onFocused()
            }
        }
    }

    // DESIGN.md の「動き」の「出入り」の既定（0.35 秒）に従わず短くする。1日に何度も触るので、気づかない程度にそろえる
    static let motion: Animation = .smooth(duration: 0.2)

    @FocusState private var fieldFocused: Bool
    @State private var suggestionPosition = ScrollPosition(edge: .leading)

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private var buttonTransition: AnyTransition {
        reduceMotion ? .opacity : .opacity.combined(with: .scale(scale: 0.9))
    }

    @ScaledMetric private var scaledButtonSize: CGFloat = 44
    private var buttonSize: CGFloat { min(scaledButtonSize, 88) }
    private var sendSlotSize: CGFloat { max(44, buttonSize) }
    private static let circleSpacing: CGFloat = 12
    private static let suggestionsFade: CGFloat = 24
    // アセットの画像は SF Symbols と違って文字の大きさを追わないので、本文の文字に合わせて拡げる。24 は、標準の文字で SF Symbols のアイコンと大きさがそろって見える値
    @ScaledMetric(relativeTo: .body) private var weightScaleIconSize: CGFloat = 24
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize
    @Environment(\.openURL) private var openURL

    // 大きな文字で残りを出したままキーボードが出ると、タイムラインの高さがほとんど残らず、配置の計算が止まらなくなって固まる
    private var hidesIntakeForKeyboard: Bool {
        dynamicTypeSize.isAccessibilitySize && (fieldFocused || isWeightEntryOnScreen)
    }

    @ViewBuilder private var circleButtons: some View {
        AddMealMenuButton(
            size: buttonSize,
            canAddPhoto: canAddPhoto,
            showsUsualDishes: showsUsualDishes,
            openRequests: addMealMenuRequests,
            onCapture: onCapture,
            onPickPhotos: onPickPhotos,
            onUsualDishes: onUsualDishes
        )
        .disabled(requiresSubscription)
        if !fieldFocused {
            Button(action: onWeight) {
                WeightCircleLabel(size: buttonSize, icon: weightScaleIcon)
            }
            .buttonStyle(.plain)
            .disabled(preparingWeightEntry)
            .accessibilityLabel("体重を記録")
            .accessibilityIdentifier("composer-weight")
            .transition(buttonTransition)
        }
    }

    private var composerRow: ComposerRow { row(draft, fieldFocused) }

    @ViewBuilder private var suggestions: some View {
        if case .usualDishes(let candidates) = composerRow {
            suggestions(candidates)
                .transition(.opacity)
        } else {
            Spacer(minLength: 0)
        }
    }

    private func suggestions(_ candidates: [UsualDishCandidate]) -> some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 12) {
                ForEach(candidates, id: \.dish.id) { candidate in
                    let name = candidate.dish.name
                    let quantity = candidate.row.quantity
                    Button {
                        onAttachUsualDish(candidate)
                    } label: {
                        Text(name)
                            .font(.footnote)
                            .chipPadding()
                            .background(Color(.tertiarySystemFill), in: Capsule())
                            .frame(minHeight: 44)
                            .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("\(name)、\(quantity)")
                    .accessibilityHint("いつもの料理を入力欄に載せます")
                    .accessibilityIdentifier("composer-usual-dish-suggestion")
                }
            }
        }
        .contentMargins(.trailing, Self.suggestionsFade, for: .scrollContent)
        .mask {
            HStack(spacing: 0) {
                Rectangle()
                LinearGradient(
                    colors: [.black, .clear], startPoint: .leading, endPoint: .trailing
                )
                .frame(width: Self.suggestionsFade)
            }
        }
        .scrollPosition($suggestionPosition)
        .keepsKeyboardWhileScrolling()
        .onChange(of: draft.text.text) { _, _ in
            suggestionPosition.scrollTo(edge: .leading)
        }
        .disabled(isSending)
    }

    private var subscriptionChip: some View {
        Button(action: onOpenPaywall) {
            HStack(spacing: 4) {
                Text(PaywallContent.subscriptionRequired)
                    .fixedSize(horizontal: false, vertical: true)
                Image(systemName: "chevron.right")
            }
            .font(.footnote)
            // 課金画面を開くので、ほかの画面を開く文字のボタンと同じ Primary の文字と › で見分けさせる
            .foregroundStyle(Color.accentColor)
            .chipPadding()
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

    private func box(@ViewBuilder content: () -> some View) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            VStack(alignment: .leading, spacing: 0) {
                if !draft.dishes.isEmpty {
                    attachedDishes
                        .transition(.opacity)
                }
                if showsPhotos {
                    photos
                        .transition(.opacity)
                }
            }
            .clipShape(
                .rect(topLeadingRadius: Self.boxRadius, topTrailingRadius: Self.boxRadius))
            content()
        }
        .background {
            boxShape
                .fill(Color(.secondarySystemGroupedBackground))
                .onTapGesture { fieldFocused = true }
                .disabled(requiresSubscription)
                .accessibilityHidden(true)
        }
        .overlay(boxShape.stroke(Color(.separator), lineWidth: 0.5))
    }

    private var attachedDishes: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 12) {
                ForEach(draft.dishes) { dish in
                    ComposerDishChip(dish: dish) {
                        onRemoveDish(dish.id)
                    }
                    .disabled(isSending)
                    .transition(.opacity)
                }
            }
            // DESIGN.md（余白は標準に任せる）に従わず、下に並ぶ写真と左右の端をそろえる
            .padding(.horizontal, 8)
        }
        .defaultScrollAnchor(.trailing, for: .sizeChanges)
        .keepsKeyboardWhileScrolling()
    }

    private var photos: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack {
                ForEach(draft.photos) { photo in
                    ComposerPhotoThumbnail(photo: photo, loadPhoto: loadPhoto) {
                        onRemovePhoto(photo.id)
                    }
                    .disabled(isSending)
                    .transition(.opacity)
                }
                if loadingPhotoCount > 0 {
                    ComposerLoadingPhotos(count: loadingPhotoCount)
                        .transition(.opacity)
                }
            }
            // DESIGN.md（余白は標準に任せる）に従わず、写真の角と箱の角の丸みの間をそろえる
            .padding([.horizontal, .top], Self.boxInset)
        }
        .defaultScrollAnchor(.trailing, for: .sizeChanges)
        .keepsKeyboardWhileScrolling()
    }

    private var textRow: some View {
        HStack(alignment: .bottom, spacing: 8) {
            textField
                // DESIGN.md（余白は標準に任せる）に従わず、上下を詰める。大きな文字では、標準の余白だとタイムラインの高さがほとんど残らないため
                .padding(.vertical, 7)
            if !isEmpty {
                sending(
                    Button(action: onSend) {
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
                )
            }
        }
        // DESIGN.md（余白は標準に任せる）に従わず、左右を詰める。大きな文字では1行に入る字が少ないため
        .padding(.leading, 14)
        .padding(.trailing, isEmpty ? 14 : 0)
    }

    private var buttonRow: some View {
        HStack(spacing: Self.circleSpacing) {
            circleButtons
            suggestions
            if !isEmpty {
                sending(
                    Button(action: onSend) {
                        SendCircleLabel(size: buttonSize)
                    }
                    // DESIGN.md（主な操作は .borderedProminent）に従わない。大きさを決められず、並ぶ丸より小さくなるため
                    .buttonStyle(.plain)
                )
                .frame(width: sendSlotSize, height: sendSlotSize)
            }
        }
        .frame(minHeight: sendSlotSize)
        // DESIGN.md（余白は標準に任せる）に従わず、丸と箱の縁の間を、上に並ぶ写真とそろえる
        .padding([.horizontal, .bottom], Self.boxInset)
    }

    private var textField: some View {
        TextField(
            showsPhotos ? "例：ご飯300g" : Self.prompt,
            text: Binding(
                get: { draft.text.text }, set: { text in onEdit { $0.text = text } }),
            axis: .vertical
        )
        .font(.body)
        .lineLimit(1...5)
        .focused($fieldFocused)
        .disabled(requiresSubscription)
        .accessibilityIdentifier("composer-field")
    }

    // Anthropic の Usage Policy（2026-12-08 発効の版。消費者向けのチャットボットは、AI であることを、少なくとも各チャットセッションの始めか製品の画面の中で伝える。https://www.anthropic.com/legal/aup ）のための文で、「AI」を消さない（ADR-0018）
    // swiftlint:disable:next ui_forbidden_words - Anthropic の Usage Policy で AI であることを伝える文のため
    private static let prompt = "食べたものを書く、AI に聞く"

    private func sending(_ button: some View) -> some View {
        button
            .disabled(!canSend || requiresSubscription)
            .accessibilityLabel("送る")
            .accessibilityIdentifier("composer-send")
            .transition(buttonTransition)
    }

    static let boxRadius: CGFloat = 26
    static let boxInset: CGFloat = 8

    private var boxShape: RoundedRectangle {
        RoundedRectangle(cornerRadius: Self.boxRadius)
    }

    // 大きな文字では、書く欄の案内の文が切れて「AI」まで読めないので、読める1行を別に出す（ADR-0018、#412 の6）
    private var aiReplyNote: some View {
        // swiftlint:disable:next ui_forbidden_words - Anthropic の Usage Policy で AI であることを伝える1行のため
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

    private var showsPhotos: Bool { draft.hasPhotos || loadingPhotoCount > 0 }

    private var isEmpty: Bool { draft.isBlank && loadingPhotoCount == 0 }

    private var weightScaleIcon: some View {
        Image("WeightScale")
            .resizable()
            .scaledToFit()
            .frame(width: weightScaleIconSize, height: weightScaleIconSize)
    }
}

extension View {
    // DESIGN.md（余白は標準に任せる）に従わず、チップを高さ 32、左右 12 にする。標準の .padding()（16）では高さが 32 を超えるため
    fileprivate func chipPadding() -> some View {
        padding(.horizontal, 12)
            .padding(.vertical, 6)
    }

    fileprivate func keepsKeyboardWhileScrolling() -> some View {
        scrollDismissesKeyboard(.never)
    }
}

private struct WeightCircleLabel<Icon: View>: View {
    let size: CGFloat
    let icon: Icon

    var body: some View {
        icon
            .frame(width: size, height: size)
            .background(Color(.tertiarySystemFill), in: Circle())
            .foregroundStyle(isEnabled ? Color.accentColor : Color(.tertiaryLabel))
    }

    @Environment(\.isEnabled) private var isEnabled
}

private struct SendCircleLabel: View {
    let size: CGFloat

    var body: some View {
        Image(systemName: "arrow.up")
            .fontWeight(.semibold)
            .frame(width: size, height: size)
            .background(isEnabled ? Color.accentColor : Color(.tertiarySystemFill), in: Circle())
            .foregroundStyle(isEnabled ? Color.white : Color(.tertiaryLabel))
    }

    @Environment(\.isEnabled) private var isEnabled
}
