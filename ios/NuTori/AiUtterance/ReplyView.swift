import Foundation
import NuToriCore
import SwiftUI
import UIKit

struct ReplyView: View {
    let reply: TimelineReply
    let openMeal: (MealCard) -> Void
    let loadPhoto: (_ mealId: UUID, _ photoId: UUID) async -> UIImage?

    init(
        reply: TimelineReply,
        openMeal: @escaping (MealCard) -> Void,
        loadPhoto: @escaping (_ mealId: UUID, _ photoId: UUID) async -> UIImage?
    ) {
        self.reply = reply
        self.openMeal = openMeal
        self.loadPhoto = loadPhoto
        _shownCount = State(initialValue: reply.isGrowing ? 0 : nil)
    }

    var body: some View {
        VStack(alignment: .leading) {
            if isSelecting {
                SelectableText(text: .reply(ReplyText(reply.body)), tint: nil) {
                    isSelecting = false
                }
            } else {
                replyText
                    .contentShape(Rectangle())
                    .modifier(
                        MessageTextMenu(
                            copyText: { ReplyText(reply.body).plainText }, isEnabled: !isRevealing,
                            isSelecting: $isSelecting))
            }
            ForEach(Array(reply.referencedMeals.enumerated()), id: \.offset) { _, card in
                ReferencedMealRow(card: card, open: openMeal, loadPhoto: loadPhoto)
            }
        }
        .containerRelativeFrame(.horizontal, alignment: .leading) { width, _ in
            let widthRatio: CGFloat = 0.92
            return width * widthRatio
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .task(id: reply.body) {
            await reveal()
        }
    }

    @State private var shownCount: Int?
    @State private var isSelecting = false

    private var isRevealing: Bool {
        reply.isGrowing || shownCount.map { $0 < reply.body.count } ?? false
    }

    private var replyText: some View {
        ReplyTextView(
            text: ReplyText(String(reply.body.prefix(shownCount ?? reply.body.count)))
        )
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(reply.body)
        .accessibilityIdentifier("reply")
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

private struct ReplyTextView: View {
    let text: ReplyText

    var body: some View {
        VStack(alignment: .leading) {
            ForEach(Array(text.lines.enumerated()), id: \.offset) { _, line in
                if let marker = line.marker {
                    item(marker: marker, runs: line.runs)
                } else {
                    Text(Self.attributed(line.runs))
                }
            }
        }
        .font(.body)
        .foregroundStyle(.primary)
        .fixedSize(horizontal: false, vertical: true)
    }

    private func item(marker: String, runs: [ReplyText.Run]) -> some View {
        HStack(alignment: .firstTextBaseline) {
            Text(marker)
                .monospacedDigit()
            Text(Self.attributed(runs))
        }
    }

    private static func attributed(_ runs: [ReplyText.Run]) -> AttributedString {
        runs.reduce(into: AttributedString()) { text, run in
            switch run {
            case .plain(let part):
                text += AttributedString(part)
            case .bold(let part):
                var bold = AttributedString(part)
                bold.inlinePresentationIntent = .stronglyEmphasized
                text += bold
            }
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
            // DESIGN.md の Layout（余白は標準に任せる）に従わず、縮小（40）を入れた行を押せる高さ（44）に近づけるため、標準の .padding()（16）より詰める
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
