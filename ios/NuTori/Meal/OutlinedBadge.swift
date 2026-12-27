import SwiftUI

struct OutlinedBadge: View {
    let text: String

    static let estimate = OutlinedBadge(text: "推定")
    static let nutritionLabel = OutlinedBadge(text: "表示")
    static let entered = OutlinedBadge(text: "入力")

    var body: some View {
        Text(text)
            .font(.caption2)
            .foregroundStyle(.secondary)
            .padding(.horizontal, 4)
            .padding(.vertical, 1)
            .overlay {
                RoundedRectangle(cornerRadius: 4)
                    .strokeBorder(.secondary, lineWidth: 1)
            }
    }
}
