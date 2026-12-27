import SwiftUI

struct FirstMealCard: View {
    let entry: FirstMealEntry

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("食べたものを送る")
                .font(.subheadline.weight(.semibold))
            line("写真か文章で送ると、カロリーと栄養が出ます。")
            example
            FirstMealButtons(entry: entry, prominence: .secondary)
            line("「夜なに食べよう？」と聞くこともできます。")
        }
        .padding()
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 12)
        )
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("first-meal")
    }

    private var example: some View {
        HStack(spacing: 12) {
            Image(.curryRice)
                .resizable()
                .scaledToFill()
                .frame(width: 64, height: 64)
                .clipShape(RoundedRectangle(cornerRadius: 8))
                .accessibilityHidden(true)
            VStack(alignment: .leading) {
                Text("例")
                    .font(.caption)
                    .foregroundStyle(.secondary)
                Text("カレーライス")
                    .font(.subheadline.weight(.semibold))
                Text("554 kcal　P 16 g　F 12 g　C 89 g")
                    .font(.footnote)
                    .monospacedDigit()
            }
            .fixedSize(horizontal: false, vertical: true)
        }
        .padding(12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            Color(.tertiarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 12)
        )
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier("first-meal-example")
    }

    private func line(_ text: String) -> some View {
        Text(text)
            .font(.subheadline)
            .fixedSize(horizontal: false, vertical: true)
    }
}
