import Foundation
import NuToriCore
import SwiftUI
import UIKit

struct MealCardView: View {
    let card: MealCard
    let loadPhoto: (_ photoId: UUID) async -> UIImage?

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            MealPhotoTiles(photos: card.photos, state: card.state, loadPhoto: loadPhoto)
                .accessibilityHidden(true)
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
        .accessibilityElement(children: .combine)
        .accessibilityLabel(accessibilityText)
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
                if card.state == .estimating || card.state == .retrying {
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

    private var eatenTimeText: String {
        card.eatenTimeText
    }

    private var accessibilityText: String {
        let nutrition = nutritionText.map { ([$0.kilocalories] + $0.pfc).joined(separator: " ") }
        let place = card.namePlace
        return [
            "食事", place.dishNames, place.statusLine, eatenTimeText, nutrition,
        ]
        .compactMap(\.self).joined(separator: "、")
    }
}
