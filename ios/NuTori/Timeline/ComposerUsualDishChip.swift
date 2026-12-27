import NuToriCore
import SwiftUI

struct ComposerUsualDishChip: View {
    let dish: ComposerDraft.AttachedUsualDish
    let onRemove: () -> Void

    var body: some View {
        HStack(spacing: 0) {
            Text("\(name) \(quantity)")
                // DESIGN.md（余白は標準に任せる）に従わず、候補のチップと同じ高さ 32、左の余白 12 にそろえる
                .padding(.vertical, 6 + Self.capsuleInset)
                .padding(.leading, 12)
                .accessibilityLabel("これから記録する料理、\(name)、\(quantity)")
                .accessibilityIdentifier("composer-usual-dish")
            removeButton
        }
        .font(.footnote)
        .frame(minHeight: 44)
        .background {
            Capsule()
                .fill(Color.accentColor.opacity(OwnRecordCard.tintOpacity))
                .padding(.vertical, Self.capsuleInset)
        }
    }

    private static let capsuleInset: CGFloat = 6

    private var name: String { dish.candidate.dish.name }

    private var quantity: String { dish.candidate.row.quantity }

    private var removeButton: some View {
        Button(action: onRemove) {
            Image(systemName: "xmark.circle.fill")
                .imageScale(.large)
                .foregroundStyle(.secondary)
                .frame(minWidth: 44, minHeight: 44)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel("\(name)を外す")
        .accessibilityIdentifier("composer-usual-dish-remove")
    }
}
