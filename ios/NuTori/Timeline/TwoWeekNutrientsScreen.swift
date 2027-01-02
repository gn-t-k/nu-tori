import NuToriCore
import SwiftUI

struct TwoWeekNutrientsScreen: View {
    let nutrients: TwoWeekAverage.Micronutrients

    var body: some View {
        List {
            section("食物繊維・食塩", nutrients.fiberAndSalt)
            if nutrients.hasKnownAmounts {
                section("ミネラル", nutrients.minerals)
                section("ビタミン", nutrients.vitamins)
            } else {
                Section("ミネラル・ビタミン") {
                    Text("材料の分からない料理が多く、この2週間の量は出せません。")
                        .foregroundStyle(.secondary)
                }
            }
            Section {
                ForEach(nutrients.foods, id: \.name) { food in
                    FigureRow(name: food.name, value: food.text)
                }
            } header: {
                Text("食べたもの")
            } footer: {
                Text("ビタミンDは、食べる日と食べない日の差が大きく、2週間の平均ではふだんの量が分かりません。代わりに、多く含む魚介を食べた日の数を出しています。")
            }
            Section {
                Link(
                    "日本人の食事摂取基準（2025年版）",
                    destination: URL(string: "https://www.mhlw.go.jp/stf/newpage_44138.html")!)
            } header: {
                Text("大人の基準")
            } footer: {
                VStack(alignment: .leading, spacing: 4) {
                    Text(
                        "厚生労働省が示す、18歳以上の人の1日の量です。年齢で幅があり、妊娠中と授乳中の人は別の量になります。"
                    )
                    if let note = nutrients.note {
                        Text(note)
                    }
                }
            }
        }
        .navigationTitle("2週間の栄養")
        .navigationBarTitleDisplayMode(.inline)
        .accessibilityIdentifier("two-week-nutrients")
    }

    private func section(_ title: String, _ rows: [TwoWeekAverage.Row]) -> some View {
        Section(title) {
            ForEach(rows, id: \.nutrient) { row in
                if row.topDishes.isEmpty {
                    AverageNutrientRow(row: row)
                } else {
                    DisclosureGroup {
                        ForEach(row.topDishes, id: \.name) { dish in
                            FigureRow(name: dish.name, value: dish.text)
                                .font(.subheadline)
                        }
                    } label: {
                        AverageNutrientRow(row: row)
                    }
                    .accessibilityHint("多くとれた料理を開きます")
                }
            }
        }
    }
}

struct AverageNutrientRow: View {
    let row: TwoWeekAverage.Row

    var body: some View {
        FigureRow(name: Text(row.name), value: row.text) {
            if let reference = row.reference {
                Text("大人の基準 男性 \(reference.male)、女性 \(reference.female)")
                    .font(.footnote)
                    .foregroundStyle(.secondary)
                    .monospacedDigit()
            }
        }
        .accessibilityIdentifier("average-\(row.nutrient.rawValue)")
    }
}
