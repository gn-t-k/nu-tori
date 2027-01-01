import Foundation
import NuToriCore
import SwiftUI
import UIKit

struct SentTextBubbleView: View {
    let bubble: SentTextBubble
    let isUndelivered: Bool
    let regeneration: Regeneration
    let isMealUndelivered: (MealCard) -> Bool
    let openMeal: (MealCard) -> Void
    let repeatMeal: (MealCard) -> (() -> Void)?
    let amountQuestion: (MealCard) -> AmountQuestionView?
    let loadPhoto: (_ mealId: UUID, _ photoId: UUID) async -> UIImage?

    var body: some View {
        VStack(alignment: .trailing, spacing: 8) {
            if bubble.offersMealRecording {
                photoConversation
            } else if bubble.meals.isEmpty {
                HStack(alignment: .bottom, spacing: 6) {
                    Spacer(minLength: 0)
                    OwnRecordTime(text: sentClock)
                    text
                        .background(Color.accentColor, in: RoundedRectangle(cornerRadius: 18))
                        .contentShape(.contextMenuPreview, RoundedRectangle(cornerRadius: 18))
                        .modifier(textMenu)
                        .undeliveredRecord(isUndelivered)
                        .accessibilityValue(sentClock)
                        .accessibilityIdentifier("sent-text-bubble")
                }
                .modifier(BubbleWidth())
                .frame(maxWidth: .infinity, alignment: .trailing)
            } else {
                joinedMeals
            }
            if let rejected = bubble.rejectedLine {
                RejectedLineText(text: rejected.text, subject: .sentText)
            }
            if let line = bubble.replyLine {
                replyLine(line)
            }
        }
    }

    enum Regeneration {
        case available(
            resend: (ClientUsageEvent.ReplyRegenerateReason) -> Void,
            resendAsConversation: () -> Void,
            recordAsMeal: () -> Void)
        case unavailable
    }

    @State private var isSelecting = false

    private var textMenu: MessageTextMenu {
        MessageTextMenu(
            copyText: { bubble.sentText.body }, isEnabled: true, isSelecting: $isSelecting)
    }

    private var text: some View {
        Group {
            if isSelecting {
                SelectableText(text: .sentText(bubble.sentText.body), tint: .white) {
                    isSelecting = false
                }
            } else {
                Text(bubble.sentText.body)
                    .font(.body)
                    .foregroundStyle(.white)
            }
        }
        // DESIGN.md（余白は標準に任せる）に従わず、吹き出しの内側を 12 にする。標準の .padding()（16）では、短い文の吹き出しが大きすぎるため
        .padding(12)
    }

    @ViewBuilder private var joinedText: some View {
        if !bubble.sentText.body.isEmpty {
            text
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(Color.accentColor)
                .modifier(textMenu)
                .undeliveredRecord(isUndelivered)
                .accessibilityValue(sentClock)
                .accessibilityIdentifier("sent-text-bubble")
        }
    }

    private var photoConversation: some View {
        VStack(alignment: .leading, spacing: 0) {
            MealPhotoTiles(photos: bubble.photos, state: nil) { photoId in
                await loadPhoto(bubble.sentText.id, photoId)
            }
            .undeliveredRecord(isUndelivered)
            .accessibilityElement(children: .ignore)
            .accessibilityLabel("送った写真、\(bubble.sentText.photoIds.count)枚")
            .accessibilityValue(sentClock)
            .accessibilityIdentifier("sent-photos")
            joinedText
            if !isUndelivered, case .available(_, _, let recordAsMeal) = regeneration {
                Button("食事として記録", action: recordAsMeal)
                    .font(.footnote)
                    .frame(maxWidth: .infinity, minHeight: 44, alignment: .leading)
                    .contentShape(Rectangle())
                    .padding(.horizontal)
                    .ownRecordGround()
                    .accessibilityIdentifier("record-as-meal")
            }
        }
        .clipShape(RoundedRectangle(cornerRadius: 18))
        .modifier(BubbleWidth())
        .ownRecordTime(sentClock)
    }

    private var joinedMeals: some View {
        VStack(alignment: .leading, spacing: 0) {
            joinedText
            VStack(alignment: .leading, spacing: 0) {
                ForEach(Array(bubble.meals.enumerated()), id: \.element.meal.id) { index, card in
                    if index > 0 {
                        Divider()
                            .padding(.leading)
                    }
                    mealRow(card)
                    amountQuestion(card)
                        .undeliveredOpacity(isMealUndelivered(card))
                }
                if bubble.offersConversationResend,
                    case .available(_, let resendAsConversation, _) = regeneration
                {
                    Divider()
                        .padding(.leading)
                    Button("会話として送り直す", action: resendAsConversation)
                        .font(.footnote)
                        .frame(minHeight: 44)
                        .contentShape(Rectangle())
                        .padding(.horizontal)
                        .accessibilityIdentifier("resend-as-conversation")
                }
            }
            .ownRecordGround()
        }
        .clipShape(RoundedRectangle(cornerRadius: 18))
        .modifier(BubbleWidth())
        .ownRecordTime(sentClock)
    }

    private var sentClock: String {
        WeightAmountText.clock(
            ClockTime(containing: bubble.sentText.sentAt, in: bubble.sentText.timeZone))
    }

    private func mealRow(_ card: MealCard) -> some View {
        Button {
            openMeal(card)
        } label: {
            MealCardView(card: card) { photoId in
                await loadPhoto(card.meal.id, photoId)
            }
            // 行の地はかたまりの側に付くので、地の無いラベルは文字のところしか押せない。› と余白も押せるよう、ラベルの全体を押せる形にする
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .modifier(RepeatMealMenu(repeatMeal: repeatMeal(card)))
        .undeliveredRecord(isMealUndelivered(card))
        .accessibilityIdentifier("meal-card")
    }

    @ViewBuilder private func replyLine(_ line: SentTextBubble.ReplyLine) -> some View {
        switch line {
        case .reading:
            HStack(spacing: 8) {
                ProgressView()
                    .controlSize(.small)
                Text(line.text)
            }
            .font(.footnote)
            .foregroundStyle(.secondary)
            .frame(maxWidth: .infinity, alignment: .leading)
            .accessibilityElement(children: .combine)
            .accessibilityIdentifier("reply-reading")
        case .halted, .failed:
            if let reason = line.resendReason, case .available(let resend, _, _) = regeneration {
                resendLine(line.text) { resend(reason) }
            } else {
                failedLineText(line.text)
                    .frame(maxWidth: .infinity, alignment: .trailing)
            }
        }
    }

    private func resendLine(_ text: String, resend: @escaping () -> Void) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 12) {
            failedLineText(text)
            Button("送り直す", action: resend)
                .font(.subheadline)
                .fontWeight(.semibold)
                .frame(minHeight: 44)
                .contentShape(Rectangle())
                .accessibilityIdentifier("reply-resend")
        }
        .frame(maxWidth: .infinity, alignment: .trailing)
    }

    private func failedLineText(_ text: String) -> some View {
        Text(text)
            .font(.footnote)
            .foregroundStyle(.secondary)
            .multilineTextAlignment(.trailing)
            .accessibilityIdentifier("reply-failed-line")
    }
}

private struct BubbleWidth: ViewModifier {
    func body(content: Content) -> some View {
        content
            .containerRelativeFrame(.horizontal) { width, _ in
                let widthRatio: CGFloat = 0.78
                return width * widthRatio
            }
    }
}
