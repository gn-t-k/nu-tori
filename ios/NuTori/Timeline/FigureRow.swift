import NuToriCore
import SwiftUI

struct FigureRow<Bar: View>: View {
    let name: Text
    let value: String
    var pfc: PFC?
    @ViewBuilder let bar: Bar

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            ViewThatFits(in: .horizontal) {
                HStack(alignment: .firstTextBaseline) {
                    label
                    Spacer(minLength: 0)
                    valueText
                }
                .lineLimit(1)
                VStack(alignment: .leading) {
                    label
                    valueText
                }
            }
            bar
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
    }

    private var label: some View {
        HStack(alignment: .firstTextBaseline, spacing: 6) {
            pfc?.key
            name
        }
    }

    private var valueText: some View {
        Text(value)
            .foregroundStyle(.secondary)
            .monospacedDigit()
    }
}

extension FigureRow where Bar == EmptyView {
    init(name: String, value: String) {
        self.init(name: Text(name), value: value) {}
    }
}

extension FigureRow {
    init(_ pfc: PFC, value: String, @ViewBuilder bar: () -> Bar) {
        self.init(name: Text("\(pfc.letter) \(pfc.name)"), value: value, pfc: pfc, bar: bar)
    }
}

struct GuideBar: View {
    let filledFraction: Double
    let color: Color

    var body: some View {
        Capsule()
            .fill(Color(.systemGray5))
            .frame(height: 4)
            .overlay(alignment: .leading) {
                GeometryReader { proxy in
                    Capsule()
                        .fill(color)
                        .frame(width: proxy.size.width * filledFraction)
                }
            }
            .accessibilityHidden(true)
    }
}
