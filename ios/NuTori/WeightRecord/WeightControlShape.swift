import SwiftUI

nonisolated struct WeightControlShape: Shape {
    func path(in rect: CGRect) -> Path {
        RoundedRectangle(cornerRadius: 10).path(in: rect)
    }
}
