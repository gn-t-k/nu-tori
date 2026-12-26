import Foundation
import NuToriCore
import SwiftUI
import UIKit

struct MealCardView: View {
    let card: MealCard
    let loadPhoto: (_ photoId: UUID) async -> UIImage?

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            photos
            HStack(alignment: .center, spacing: 8) {
                VStack(alignment: .leading, spacing: 2) {
                    namePlace
                    Text(eatenTimeText)
                        .font(.caption)
                        .foregroundStyle(.secondary)
                        .monospacedDigit()
                    if let nutritionText {
                        ItemWrappingLayout(spacing: 8, lineSpacing: 0) {
                            Text(nutritionText.kilocalories).fontWeight(.semibold)
                            ForEach(nutritionText.pfc, id: \.self) { Text($0) }
                        }
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                        .monospacedDigit()
                    }
                    if let caption = card.meal.caption {
                        Text(caption)
                            .font(.caption)
                            .foregroundStyle(.secondary)
                            .lineLimit(3)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .fixedSize(horizontal: false, vertical: true)
                Image(systemName: "chevron.right")
                    .font(.caption)
                    .foregroundStyle(.tertiary)
                    .accessibilityHidden(true)
            }
            .padding()
        }
        .modifier(
            MealPhotosLoading(
                photoIds: shownPhotoIds, state: card.state, images: $images, loadPhoto: loadPhoto)
        )
        .accessibilityElement(children: .combine)
        .accessibilityLabel(accessibilityText)
    }

    @State private var images: [UUID: UIImage] = [:]

    @ViewBuilder private var photos: some View {
        switch card.photos {
        case .none:
            EmptyView()
        case .single(let photoId):
            photoTile(photoId, aspectRatio: 4 / 3)
        case .pair(let first, let second, let remaining):
            HStack(spacing: 2) {
                photoTile(first, aspectRatio: 1)
                photoTile(second, aspectRatio: 1)
                    .overlay {
                        if remaining > 0 {
                            remainingCount(remaining)
                        }
                    }
            }
        }
    }

    @ViewBuilder private var namePlace: some View {
        let place = card.namePlace
        if let dishNames = place.dishNames {
            Text(dishNames)
                .font(.subheadline)
                .fontWeight(.semibold)
                .lineLimit(2)
        }
        if let statusLine = place.statusLine {
            HStack(spacing: 6) {
                if card.state == .estimating {
                    ProgressView()
                        .controlSize(.small)
                }
                Text(statusLine)
            }
            .font(.subheadline)
            .foregroundStyle(.secondary)
        }
    }

    private var nutritionText: (kilocalories: String, pfc: [String])? {
        guard case .estimated(let totals) = card.nutrition else { return nil }
        let pfc = PFC.allCases.map { pfc in
            "\(pfc.letter) \(NutritionText.amount(totals[pfc.nutrient], of: pfc.nutrient))"
        }
        return (NutritionText.amount(totals[.energyKcal], of: .energyKcal), pfc)
    }

    private var shownPhotoIds: [UUID] {
        switch card.photos {
        case .none: []
        case .single(let photoId): [photoId]
        case .pair(let first, let second, _): [first, second]
        }
    }

    private var eatenTimeText: String {
        card.eatenTimeText
    }

    private var accessibilityText: String {
        let nutrition = nutritionText.map { ([$0.kilocalories] + $0.pfc).joined(separator: " ") }
        let place = card.namePlace
        return [
            "食事", place.dishNames, place.statusLine, eatenTimeText, nutrition, card.meal.caption,
        ]
        .compactMap(\.self).joined(separator: "、")
    }

    private func photoTile(_ photoId: UUID, aspectRatio: CGFloat) -> some View {
        Color(.tertiarySystemFill)
            .aspectRatio(aspectRatio, contentMode: .fit)
            .overlay {
                if let image = images[photoId] {
                    Image(uiImage: image)
                        .resizable()
                        .scaledToFill()
                } else {
                    ProgressView()
                }
            }
            .clipped()
            .contentShape(Rectangle())
            .accessibilityHidden(true)
    }

    private func remainingCount(_ remaining: Int) -> some View {
        ZStack {
            Color.black.opacity(0.4)
            Text("+\(remaining)")
                .font(.title2)
                .monospacedDigit()
                .foregroundStyle(.white)
        }
        .accessibilityHidden(true)
    }
}
