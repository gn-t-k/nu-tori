import Foundation
import NuToriAPI
import NuToriCore
import SwiftUI
import UIKit

struct ReplyView: View {
    let reply: TimelineReply
    let openMeal: (MealCard) -> Void
    let applyMealCorrections: ([MealCorrection]) async -> Void
    let loadPhoto: (_ mealId: UUID, _ photoId: UUID) async -> UIImage?

    init(
        reply: TimelineReply,
        openMeal: @escaping (MealCard) -> Void,
        applyMealCorrections: @escaping ([MealCorrection]) async -> Void,
        loadPhoto: @escaping (_ mealId: UUID, _ photoId: UUID) async -> UIImage?
    ) {
        self.reply = reply
        self.openMeal = openMeal
        self.applyMealCorrections = applyMealCorrections
        self.loadPhoto = loadPhoto
        _shownCount = State(initialValue: reply.isGrowing ? 0 : nil)
        _showsMealCorrections = State(initialValue: !reply.isGrowing)
    }

    var body: some View {
        VStack(alignment: .leading) {
            AiMessageText(
                text: reply.body, shownCount: shownCount, isMenuEnabled: !isRevealing,
                identifier: "reply")
            if showsMealCorrections, let offer = reply.mealCorrections {
                MealCorrectionView(offer: offer) {
                    await applyMealCorrections(offer.applicableCorrections)
                }
                .transition(.opacity)
            }
            ForEach(Array(reply.referencedMeals.enumerated()), id: \.offset) { _, card in
                ReferencedMealRow(card: card, open: openMeal, loadPhoto: loadPhoto)
            }
        }
        .aiMessageWidth()
        .task(id: reply.body) {
            await reveal()
        }
        .onChange(of: isRevealing) { _, isRevealing in
            withAnimation(TimelineMotion.animation) {
                showsMealCorrections = !isRevealing
            }
        }
    }

    @State private var shownCount: Int?
    @State private var showsMealCorrections: Bool

    private var isRevealing: Bool {
        reply.isGrowing || shownCount.map { $0 < reply.body.count } ?? false
    }

    private func reveal() async {
        while let shown = shownCount, shown < reply.body.count {
            do {
                try await Task.sleep(for: .milliseconds(30))
            } catch {
                return
            }
            let behind = reply.body.count - shown
            let catchUpSteps = 10
            shownCount = shown + max(1, behind / catchUpSteps)
        }
    }
}

private struct ReferencedMealRow: View {
    let card: MealCard
    let open: (MealCard) -> Void
    let loadPhoto: (_ mealId: UUID, _ photoId: UUID) async -> UIImage?

    var body: some View {
        Button {
            open(card)
        } label: {
            HStack(spacing: 12) {
                if let photoId = card.meal.photoIds.first {
                    thumbnail(mealId: card.meal.id, photoId: photoId)
                }
                VStack(alignment: .leading, spacing: 2) {
                    Text(card.namePlace.dishNames ?? card.namePlace.statusLine ?? "食事")
                        .font(.subheadline)
                        .fontWeight(.semibold)
                        .lineLimit(2)
                    Text(card.eatenTimeText)
                        .font(.caption)
                        .foregroundStyle(.secondary)
                        .monospacedDigit()
                }
                Spacer(minLength: 0)
                Image(systemName: "chevron.right")
                    .font(.caption)
                    .foregroundStyle(.tertiary)
                    .accessibilityHidden(true)
            }
            // DESIGN.md（余白は標準に任せる）に従わず、縮小（40）を入れた行を押せる高さ（44）に近づけるため、標準の .padding()（16）より詰める
            .padding(8)
            .frame(minHeight: 44)
            .background(
                Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 12)
            )
            .contentShape(RoundedRectangle(cornerRadius: 12))
        }
        .buttonStyle(.plain)
        .accessibilityIdentifier("reply-meal")
    }

    @ScaledMetric private var thumbnailSize: CGFloat = 40
    @State private var image: UIImage?

    private func thumbnail(mealId: UUID, photoId: UUID) -> some View {
        Color(.tertiarySystemFill)
            .frame(width: thumbnailSize, height: thumbnailSize)
            .overlay {
                if let image {
                    Image(uiImage: image)
                        .resizable()
                        .scaledToFill()
                }
            }
            .clipShape(RoundedRectangle(cornerRadius: 8))
            .accessibilityHidden(true)
            .task(id: photoId) {
                image = await loadPhoto(mealId, photoId)
            }
    }
}
